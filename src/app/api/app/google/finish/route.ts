import type { NextRequest } from "next/server";
import { appJson, withOwner } from "@/lib/app-api";
import { logAction } from "@/lib/audit";
import { listAccounts, listLocations } from "@/lib/google/api";
import { APP_GOOGLE_PROBLEMS, appStateProblem } from "@/lib/google/app-connect-rules";
import { getConnection, saveConnection } from "@/lib/google/connections";
import { linkAndImport } from "@/lib/google/link-flow";
import { addressText } from "@/lib/google/mapping";
import { exchangeCode, idTokenIdentity, readState } from "@/lib/google/oauth";

export const maxDuration = 60;

// POST { code, state } (or { error }): the app finishes "Connect Google" with its own
// login. The Google login is saved; one Business Profile is linked straight away,
// several come back as choices for the app to show (then /api/app/google/link).
export async function POST(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const body = (await req.json().catch(() => null)) as { code?: unknown; state?: unknown; error?: unknown } | null;
    const fail = (why: string) => appJson({ status: "error", message: APP_GOOGLE_PROBLEMS[why] ?? why });
    if (body?.error) return fail(body.error === "access_denied" ? "cancelled" : `Google said: ${String(body.error).slice(0, 100)}`);
    const state = readState(typeof body?.state === "string" ? body.state : null);
    const problem = appStateProblem(state, owner);
    if (problem) return fail(problem);
    const r = state!.r!;
    try {
      const tokens = await exchangeCode(typeof body?.code === "string" ? body.code : "");
      if (!tokens.scope?.includes("business.manage")) return fail("no_permission");
      const who = idTokenIdentity(tokens.id_token);
      if (!who) return fail("no_identity");
      const connectionId = await saveConnection({ restaurantId: r, kind: "owner", sub: who.sub, email: who.email, tokens, connectedBy: owner.email });
      await logAction({ restaurantId: r, actor: owner.isBuilder ? "builder" : "owner", action: "google", detail: `Signed in to Google as ${who.email ?? "a Google account"}, from the app` });
      const conn = (await getConnection(connectionId))!;
      const rows: { account: string; location: string; title: string; address: string | null }[] = [];
      for (const a of await listAccounts(conn)) for (const l of await listLocations(conn, a.name)) rows.push({ account: a.name, location: l.name, title: l.title ?? l.name, address: addressText(l.storefrontAddress) || null });
      if (!rows.length) return fail("no_locations");
      if (rows.length > 1) return appJson({ status: "pick", connectionId, locations: rows });
      const done = await linkAndImport(r, conn, rows[0].account, { name: rows[0].location, title: rows[0].title }, owner.isBuilder ? "builder" : "owner");
      return appJson({ status: "linked", title: rows[0].title, importError: done.importError });
    } catch (err) {
      console.error("Connect Google from the app failed", err);
      return fail(err instanceof Error ? err.message.slice(0, 200) : "Google sign-in failed");
    }
  });
}
