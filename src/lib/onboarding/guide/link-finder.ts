import "server-only";
import { readWebsitePage } from "../website";
import { patchStepData } from "../sessions";
import { findLinks, type FoundLinks } from "./link-finder-rules";

// Once the owner's website is known: read it and keep what was found on the Hello
// step (data.found_links), for the Instagram, ordering and booking questions that
// follow (guide/catalog.ts). Never throws; finding nothing is fine.
export async function findAndKeepLinks(restaurantId: string, website: string | null, name: string): Promise<FoundLinks | null> {
  try {
    const page = website ? await readWebsitePage(website) : { html: "", url: null };
    const found = findLinks({ html: page.html, pageUrl: page.url ?? website ?? "https://example.invalid/", website, name });
    await patchStepData(restaurantId, "hello", { found_links: found });
    return found;
  } catch (err) {
    console.warn("Finding the restaurant's links failed", err instanceof Error ? err.message : err);
    return null;
  }
}
