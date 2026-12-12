import type { NextRequest } from "next/server";
import { appError, appJson, restaurantFor, withOwner } from "@/lib/app-api";
import { reviewPageFor } from "@/lib/review/page-data";
import { appUrl } from "@/lib/supabase";

// GET ?r=: the business review for the app's own screen (review fixes, round 4, item 17):
// the same as the website's /review/<slug> page (lib/review/page-data.ts), as data.
export async function GET(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const r = restaurantFor(owner, req.nextUrl.searchParams.get("r"));
    if (!r) return appError(404, "no_restaurant");
    const page = await reviewPageFor(owner, r);
    if (!page) return appError(404, "not_found");
    const { restaurant, review, lines, profile, themes, backlog, rivals, planned, poster } = page;
    const running = Boolean(review && ["queued", "running", "sending"].includes(review.status));
    return appJson({
      status: !review ? "none" : running ? "running" : "ready",
      name: restaurant.name,
      lines,
      backlog,
      profile: profile ? { score: profile.score, items: profile.items ?? [], steps: profile.steps ?? [], asks: profile.asks ?? [] } : null,
      themes: themes && !themes.skipped ? { summary: themes.summary ?? null, praises: themes.praises ?? [], complaints: themes.complaints ?? [], action: themes.action ?? null } : null,
      rivals: rivals ? { ours: rivals.ours ?? null, list: rivals.list.map((x) => ({ id: x.id, name: x.name, rating: x.rating ?? null, count: x.count ?? null })) } : null,
      planned: planned.map((d) => ({ id: d.id, kind: d.kind, status: d.status, content: d.content, audience: d.audience })),
      posters: poster && restaurant.slug ? (["A4", "A5"] as const).map((size) => ({ size, url: `${appUrl()}/r/${restaurant.slug}/poster?size=${size}` })) : [],
    });
  });
}
