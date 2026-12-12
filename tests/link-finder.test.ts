// Review fixes, round 2: ordering, booking and Instagram links found on the owner's website.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { addressNamesRestaurant, classifyLink, findLinks, nameWords, siteList } from "@/lib/onboarding/guide/link-finder-rules";

const page = (f: string) => readFileSync(`tests/fixtures/websites/${f}`, "utf8");

describe("finding the owner's links", () => {
  test("a real-looking site: each platform once, tracking taken off, the right Instagram", () => {
    const found = findLinks({ html: page("ember-spice.html"), pageUrl: "https://emberandspice.co.uk/", website: "https://emberandspice.co.uk/", name: "Ember & Spice Grill" });
    expect(found.ordering).toEqual([
      { site: "Deliveroo", url: "https://deliveroo.co.uk/menu/london/stratford/ember-and-spice-grill" },
      { site: "Uber Eats", url: "https://www.ubereats.com/gb/store/ember-spice-grill/aBcD123" },
      { site: "Just Eat", url: "https://www.just-eat.co.uk/restaurants-ember-spice-stratford/menu" },
    ]);
    expect(found.booking).toEqual({ site: "OpenTable", url: "https://www.opentable.co.uk/r/ember-and-spice-london" });
    expect(found.instagram).toBe("emberandspice");
  });

  test("near misses are rejected: home pages, other restaurants, lookalike sites, tags, people", () => {
    const found = findLinks({ html: page("near-misses.html"), pageUrl: "https://emberandspice.co.uk/", website: null, name: "Ember & Spice Grill" });
    expect(found).toEqual({ ordering: [], booking: null, instagram: null });
  });

  test("a Just Eat page given as the website on Google counts", () => {
    expect(findLinks({ html: "", pageUrl: "x", website: "https://www.just-eat.co.uk/restaurants-saffron-lane-ilford", name: "Saffron Lane" }).ordering).toEqual([{ site: "Just Eat", url: "https://www.just-eat.co.uk/restaurants-saffron-lane-ilford" }]);
  });

  test("the name check uses the distinctive words", () => {
    expect(nameWords("The Ember & Spice Grill")).toEqual(["ember", "spice"]);
    expect(nameWords("Bar Kitchen")).toEqual(["bar", "kitchen"]);
    expect(addressNamesRestaurant("/menu/london/stratford/emberandspice", "Ember & Spice")).toBe(true);
    expect(addressNamesRestaurant("/menu/london/stratford/spice-palace", "Ember Grill")).toBe(false);
    expect(classifyLink("mailto:hi@ember.co.uk", "Ember")).toBeNull();
    expect(siteList(["Deliveroo", "Uber Eats", "Just Eat"])).toBe("Deliveroo, Uber Eats and Just Eat");
  });
});
