import type { NextRequest } from "next/server";
import { appError, appJson, withOwner } from "@/lib/app-api";
import { listLocations } from "@/lib/google/api";
import { getConnection } from "@/lib/google/connections";
import { linkAndImport } from "@/lib/google/link-flow";

export const maxDuration = 60;

// POST { r, connectionId, account, location }: the Business Profile the owner picked in
// the app, after /api/app/google/finish found several. Only the owner's own Google
// login for this restaurant, and only a location that login really sees.
export async function POST(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const get = (k: string) => (typeof b?.[k] === "string" ? (b[k] as string) : "");
    const r = get("r");
    if (!owner.restaurantIds.includes(r)) return appError(403, "not_yours");
    const conn = await getConnection(get("connectionId"));
    if (!conn || conn.status !== "ok" || conn.kind !== "owner" || conn.restaurant_id !== r) return appError(400, "connection");
    const location = (await listLocations(conn, get("account")).catch(() => [])).find((l) => l.name === get("location"));
    if (!location) return appError(400, "location");
    const done = await linkAndImport(r, conn, get("account"), { name: location.name, title: location.title ?? null }, owner.isBuilder ? "builder" : "owner");
    return appJson({ status: "linked", title: location.title ?? location.name, importError: done.importError });
  });
}
