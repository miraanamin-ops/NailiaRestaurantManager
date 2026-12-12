// App review fixes, rounds 2 to 4 (12 Dec 2026): setup tiles on Today, tab badges, History.
import { describe, expect, test } from "vitest";
import { lastBriefAt, showDot } from "@/lib/app/badges-rules";
import { groupOf, statusWords } from "@/lib/app/history-rules";
import { londonTimeOn } from "@/lib/clock";
import { availableChapters, CHAPTERS } from "@/lib/onboarding/guide/chapters";
import { catalogById, catalogRecap, catalogValue, DATE_OPTIONS } from "@/lib/onboarding/guide/catalog";
import type { Facts } from "@/lib/onboarding/guide/questions";

describe("Finish setting up on Today", () => {
  test("a tile per unfinished chapter, opening its first step", async () => {
    const { tilesFrom } = await import("@/lib/app/setup-tiles-rules");
    const tiles = tilesFrom(
      [
        { key: "restaurant", title: "You and your restaurant", status: "done", left: [] },
        { key: "google", title: "Google", status: "waiting", left: [] },
        { key: "menu", title: "Your menu and margins", status: "partial", left: ["Allergens", "Dish costs"] },
        { key: "calendar", title: "Your calendar", status: "not_started", left: [] },
      ],
      new Map([["menu", "menu"], ["calendar", "languages_dates"]]),
    );
    expect(tiles).toEqual([
      { key: "menu", title: "Your menu and margins", step: "menu", left: 2, status: "Half done" },
      { key: "calendar", title: "Your calendar", step: "languages_dates", left: 0, status: "To do" },
    ]);
  });
});

describe("tab badges", () => {
  test("a dot only for something newer than the last look", () => {
    expect(showDot("2026-12-12T09:00:00Z", null)).toBe(true);
    expect(showDot("2026-12-12T09:00:00Z", "2026-12-12T10:00:00Z")).toBe(false);
    expect(showDot("2026-12-12T11:00:00Z", "2026-12-12T10:00:00Z")).toBe(true);
    expect(showDot(null, null)).toBe(false);
  });
  test("Today's brief: today's once its hour has passed, else yesterday's", () => {
    expect(lastBriefAt(new Date("2026-12-12T10:30:00Z"), 9, londonTimeOn)).toBe("2026-12-12T09:00:00.000Z");
    expect(lastBriefAt(new Date("2026-12-12T08:30:00Z"), 9, londonTimeOn)).toBe("2026-12-11T09:00:00.000Z");
  });
});

describe("History", () => {
  test("grouped by type; expired wins; the owner's words for what happened", () => {
    expect(groupOf("rota", "approved")).toBe("rotas");
    expect(groupOf("email_campaign", "sent")).toBe("emails");
    expect(groupOf("google_post", "sent")).toBe("posts");
    expect(groupOf("review_reply", "sent")).toBe("replies");
    expect(groupOf("rota", "expired")).toBe("expired");
    expect(statusWords("rota", "expired")).toBe("Not sent: expired");
    expect(statusWords("google_post", "sent")).toBe("Posted");
    expect(statusWords("email_campaign", "skipped")).toBe("Deleted");
  });
});

describe("setup's chapters and dates (round 2)", () => {
  test("hours and common questions come straight after Google; 10 chapters", () => {
    expect(availableChapters().map((c) => c.key).slice(0, 4)).toEqual(["restaurant", "google", "hours", "look_voice"]);
    expect(availableChapters()).toHaveLength(10);
    expect(CHAPTERS.customers.steps).not.toContain("hours_faqs");
  });
  test("dates in groups; the calendar's own values kept; Something else saved as other:", () => {
    const q = catalogById.get("calendar.dates")!;
    const f: Facts = { r: {}, confirmed: new Set(), state: {} };
    expect(new Set(DATE_OPTIONS.map((o) => o.group))).toEqual(new Set(["Religious and cultural", "Sport", "School holidays", "Local events", "Paydays and seasons"]));
    for (const known of ["muslim", "hindu_sikh", "chinese_east_asian", "football"]) expect(DATE_OPTIONS.some((o) => o.value === known)).toBe(true);
    expect(catalogValue(q, f, ["muslim", "own"], "Our street fair")).toEqual({ value: ["muslim", "other:Our street fair"] });
    expect(catalogRecap(q, { ...f, r: { event_audiences: ["muslim", "cricket", "other:Our street fair"] } })).toBe("Ramadan and Eid, Cricket, Our street fair");
  });
});
