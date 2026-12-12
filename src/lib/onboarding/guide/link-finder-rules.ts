// Finding the owner's ordering, booking and Instagram links for them (review fixes,
// round 2; the owner's call, 12 Dec 2026: their website and Google only, no searching
// the platforms). Plain code, unit-tested with saved pages (tests/link-finder.test.ts).
//
// A link only counts when it is the restaurant's own page on that platform (a menu,
// store, venue or booking page, never the platform's home page) and its address
// carries every distinctive word of the restaurant's name. Anything else is left out, so
// the owner is only ever asked "is that right?" about a likely match.

export type FoundLinks = { ordering: { site: string; url: string }[]; booking: { site: string; url: string } | null; instagram: string | null };

type Platform = { site: string; kind: "ordering" | "booking"; host: RegExp; page: RegExp };
const PLATFORMS: Platform[] = [
  { site: "Deliveroo", kind: "ordering", host: /(^|\.)deliveroo\.co\.uk$/, page: /^\/menu\/[^/]+\/[^/]+\/[^/?#]+/ },
  { site: "Uber Eats", kind: "ordering", host: /(^|\.)ubereats\.com$/, page: /^\/(gb\/)?store\/[^/?#]+/ },
  { site: "Just Eat", kind: "ordering", host: /(^|\.)just-eat\.co\.uk$/, page: /^\/restaurants-[^/?#]+/ },
  { site: "OpenTable", kind: "booking", host: /(^|\.)opentable\.(co\.uk|com)$/, page: /^\/(r\/[^/?#]+|restref\/)/ },
  { site: "Resy", kind: "booking", host: /(^|\.)resy\.com$/, page: /\/venues\/[^/?#]+/ },
  { site: "SevenRooms", kind: "booking", host: /(^|\.)sevenrooms\.com$/, page: /^\/(reservations|explore)\/[^/?#]+/ },
  { site: "DesignMyNight", kind: "booking", host: /(^|\.)designmynight\.com$/, page: /\/(venues|book)\/[^?#]*[a-z]/ },
];
const INSTAGRAM_NOT_PROFILES = new Set(["p", "reel", "reels", "explore", "stories", "accounts", "tv", "about", "direct", "developer", "legal"]);
const NAME_FILLER = new Set(["the", "and", "restaurant", "restaurants", "cafe", "kitchen", "grill", "bar", "house", "london", "ltd", "limited", "co", "of", "at", "takeaway", "food", "uk"]);

// The words of a name that tell it apart: "Ember & Spice Grill" -> ["ember", "spice"].
export function nameWords(name: string): string[] {
  const words = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => w.length >= 3 && !NAME_FILLER.has(w));
  return kept.length ? kept : words.filter((w) => w.length >= 3);
}

// Does this address carry the restaurant's name? Its path with dashes and the like
// removed has to contain every distinctive word of the name ("emberandspice" has
// "ember" and "spice"; "spice-palace" isn't Ember & Spice).
export function addressNamesRestaurant(path: string, name: string) {
  const squashed = decodeURIComponent(path).toLowerCase().replace(/[^a-z0-9]+/g, "");
  const words = nameWords(name);
  return words.length > 0 && words.every((w) => squashed.includes(w));
}

export function hrefsIn(html: string, pageUrl: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href\s*=\s*["']([^"'#][^"']*)["']/gi)) {
    try {
      out.add(new URL(m[1].replace(/&amp;/g, "&"), pageUrl).toString());
    } catch {
      // not a link
    }
  }
  return [...out];
}

// One address, sorted: a platform page of this restaurant, an Instagram handle, or nothing.
export function classifyLink(url: string, name: string): { kind: "ordering" | "booking"; site: string; url: string } | { kind: "instagram"; handle: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (/(^|\.)instagram\.com$/.test(host)) {
    const first = u.pathname.split("/").filter(Boolean)[0]?.toLowerCase() ?? "";
    if (!first || INSTAGRAM_NOT_PROFILES.has(first) || !/^[a-z0-9._]{1,30}$/.test(first)) return null;
    return addressNamesRestaurant(first, name) ? { kind: "instagram", handle: first } : null;
  }
  const p = PLATFORMS.find((x) => x.host.test(host));
  if (!p || !p.page.test(u.pathname) || !addressNamesRestaurant(u.pathname, name)) return null;
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(k)) u.searchParams.delete(k);
  return { kind: p.kind, site: p.site, url: u.toString() };
}

// Everything on the page (and the website address itself: some restaurants give a
// Just Eat or Deliveroo page as their website on Google).
export function findLinks(input: { html: string; pageUrl: string; website: string | null; name: string }): FoundLinks {
  const found: FoundLinks = { ordering: [], booking: null, instagram: null };
  const urls = [...(input.website ? [input.website] : []), ...(input.html ? hrefsIn(input.html, input.pageUrl) : [])];
  for (const url of urls) {
    const c = classifyLink(url, input.name);
    if (!c) continue;
    if (c.kind === "instagram") found.instagram ??= c.handle;
    else if (c.kind === "booking") found.booking ??= { site: c.site, url: c.url };
    else if (!found.ordering.some((o) => o.site === c.site)) found.ordering.push({ site: c.site, url: c.url });
  }
  return found;
}

// "Deliveroo and Uber Eats"
export const siteList = (sites: string[]) => (sites.length <= 1 ? (sites[0] ?? "") : `${sites.slice(0, -1).join(", ")} and ${sites[sites.length - 1]}`);
