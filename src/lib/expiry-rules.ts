// Things waiting for the owner whose moment has passed (review fixes, round 1,
// item 19; the owner's decision of 11 Dec 2026): they expire on their own instead of
// sitting in the Inbox. Expired drafts keep their row (status "expired") for History.
// Pure, unit-tested in tests/expiry.test.ts.

export const IDEA_DAYS = 7;
export const BIRTHDAY_DAYS = 7;

export type ExpiryInput = {
  id: string;
  kind: string;
  createdYmd: string; // the London day it was made
  rotaWeekStart?: string | null; // a rota draft's week (Monday)
  offerValidTo?: string | null; // an offer's last day
  birthday?: boolean; // a birthday batch (goes to birthdays in the next 7 days)
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

// Why this draft has expired today, in the owner's words, or null if it's still current.
export function expiryReason(d: ExpiryInput, today: string): string | null {
  if (d.kind === "rota" && d.rotaWeekStart && d.rotaWeekStart <= today) return "Its week has started";
  if (d.kind === "special_idea" && daysBetween(d.createdYmd, today) > IDEA_DAYS) return `Not used within ${IDEA_DAYS} days`;
  if (d.kind === "email_campaign" || d.kind === "promotion") {
    if (d.birthday && daysBetween(d.createdYmd, today) >= BIRTHDAY_DAYS) return "Those birthdays have passed";
    if (d.offerValidTo && d.offerValidTo < today) return "The offer's dates have gone";
  }
  return null;
}
