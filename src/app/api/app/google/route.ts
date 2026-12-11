import type { NextRequest } from "next/server";
import { appError, appJson, withOwner } from "@/lib/app-api";
import { authUrl, oauthConfigured, signState } from "@/lib/google/oauth";

// POST { r }: Google's sign-in link for "Connect Google" in the app
// (lib/google/app-connect-rules.ts has the whole flow). Owner logins only.
export async function POST(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const body = (await req.json().catch(() => null)) as { r?: unknown } | null;
    const r = typeof body?.r === "string" ? body.r : "";
    if (!owner.restaurantIds.includes(r)) return appError(403, "not_yours");
    if (!oauthConfigured()) return appError(503, "not_configured");
    const state = signState({ r, as: "owner", email: owner.email, back: "app", app: true });
    return appJson({ url: authUrl(state, owner.isBuilder ? undefined : owner.email) });
  });
}
