// Pure rules for Today's "Finish setting up" tiles (lib/app/setup-tiles.ts). Unit-tested.
export type SetupTile = { key: string; title: string; step: string; left: number; status: string };

export const TILE_WORDS: Record<string, string> = { partial: "Half done", skipped: "Skipped", in_progress: "In progress", not_started: "To do" };

// Pure: which chapters get a tile, and what each says.
export function tilesFrom(chapters: { key: string; title: string; status: string; left: string[] }[], firstStep: Map<string, string>): SetupTile[] {
  return chapters
    .filter((c) => !["done", "waiting"].includes(c.status))
    .map((c) => ({ key: c.key, title: c.title, step: firstStep.get(c.key) ?? "hello", left: c.left.length, status: TILE_WORDS[c.status] ?? c.status }));
}

