import type { NextRequest } from "next/server";
import { appError, appJson, restaurantFor, withOwner } from "@/lib/app-api";
import { historyCard } from "@/lib/app/history";

// GET ?r=: one past item with its full view, only from this owner's restaurant.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withOwner(req, async (owner) => {
    const r = restaurantFor(owner, req.nextUrl.searchParams.get("r"));
    if (!r || !/^[0-9a-f-]{36}$/i.test(id)) return appError(404, "not_found");
    const out = await historyCard(r, id);
    return out ? appJson(out) : appError(404, "not_found");
  });
}
