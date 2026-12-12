import "server-only";
import { getSupabase, type Restaurant } from "@/lib/supabase";

// "Finish setting up" on the app's Today (review fixes, round 4, item 16): one tile
// per chapter of setup that isn't finished, each opening setup at that chapter. The
// same chapters and words as the website dashboard's card (lib/dashboard/data.ts
// dinaSetup). Gone once every chapter is done. Never in the way of the rest of Today.
import { tilesFrom, type SetupTile } from "./setup-tiles-rules";

export async function setupTilesFor(restaurant: Restaurant): Promise<SetupTile[]> {
  try {
    const { data: session } = await getSupabase().from("onboarding_sessions").select("restaurant_id").eq("restaurant_id", restaurant.id).maybeSingle();
    if (!session) return [];
    const [{ chatSources }, { progressFrom, factsFromSources }, { availableChapters }] = await Promise.all([
      import("@/lib/onboarding/dina/chat"),
      import("@/lib/onboarding/dina/view"),
      import("@/lib/onboarding/guide/chapters"),
    ]);
    const sources = await chatSources(restaurant.id);
    const progress = progressFrom(sources.state, null, factsFromSources(sources));
    return tilesFrom(progress.chapters ?? [], new Map(availableChapters().map((c) => [c.key, c.steps[0]])));
  } catch (err) {
    console.error("Setup tiles failed", err);
    return [];
  }
}
