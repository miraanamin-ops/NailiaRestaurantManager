// Review fixes, round 1 (item 19): what's past its moment expires on its own.
import { describe, expect, test } from "vitest";
import { expiryReason } from "@/lib/expiry-rules";

const today = "2026-12-11"; // a Friday
const base = { id: "d1", createdYmd: "2026-12-10" };

describe("expiry", () => {
  test("a rota for a week that has started", () => {
    expect(expiryReason({ ...base, kind: "rota", rotaWeekStart: "2026-11-23" }, today)).toBe("Its week has started");
    expect(expiryReason({ ...base, kind: "rota", rotaWeekStart: "2026-12-07" }, today)).toBe("Its week has started");
    expect(expiryReason({ ...base, kind: "rota", rotaWeekStart: "2026-12-14" }, today)).toBeNull();
    expect(expiryReason({ ...base, kind: "rota", rotaWeekStart: null }, today)).toBeNull();
  });

  test("an offer whose dates have gone (its last day still counts)", () => {
    expect(expiryReason({ ...base, kind: "email_campaign", offerValidTo: "2026-12-10" }, today)).toBe("The offer's dates have gone");
    expect(expiryReason({ ...base, kind: "email_campaign", offerValidTo: "2026-12-11" }, today)).toBeNull();
    expect(expiryReason({ ...base, kind: "email_campaign", offerValidTo: null }, today)).toBeNull();
  });

  test("a birthday batch for a past week", () => {
    expect(expiryReason({ ...base, kind: "email_campaign", birthday: true, createdYmd: "2026-12-04" }, today)).toBe("Those birthdays have passed");
    expect(expiryReason({ ...base, kind: "email_campaign", birthday: true, createdYmd: "2026-12-07" }, today)).toBeNull();
  });

  test("an idea unused for more than 7 days", () => {
    expect(expiryReason({ ...base, kind: "special_idea", createdYmd: "2026-12-03" }, today)).toBe("Not used within 7 days");
    expect(expiryReason({ ...base, kind: "special_idea", createdYmd: "2026-12-04" }, today)).toBeNull();
  });

  test("other kinds never expire on their own", () => {
    for (const kind of ["review_reply", "google_post", "review_question", "hours_update"]) expect(expiryReason({ ...base, kind, createdYmd: "2026-01-01" }, today)).toBeNull();
  });
});
