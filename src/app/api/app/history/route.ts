import type { NextRequest } from "next/server";
import { appError, appJson, restaurantFor, withOwner } from "@/lib/app-api";
import { historyFor } from "@/lib/app/history";

// GET ?r=: History in More (lib/app/history.ts), newest first.
export async function GET(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const r = restaurantFor(owner, req.nextUrl.searchParams.get("r"));
    if (!r) return appError(404, "no_restaurant");
    return appJson({ items: await historyFor(r) });
  });
}
