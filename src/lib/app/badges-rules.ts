// The app's tab badges (review fixes, round 4, item 18). Pure, unit-tested in
// tests/app-review-r4.test.ts. The server says when each tab last had something new;
// the phone keeps when the owner last looked at each tab and shows a dot when the new
// thing is newer. Inbox shows its count instead.
export type BadgeTimes = { inbox: number; chat: string | null; reports: string | null; today: string | null };

// The morning brief Today is built around: today's at the brief hour once it's passed,
// else yesterday's (an ISO time; brief hours are whole hours, UK time).
export function lastBriefAt(now: Date, briefHour: number, londonTimeOn: (now: Date, hhmm: string, plusDays: number) => Date) {
  const hhmm = `${String(briefHour).padStart(2, "0")}:00`;
  const today = londonTimeOn(now, hhmm, 0);
  return (today.getTime() <= now.getTime() ? today : londonTimeOn(now, hhmm, -1)).toISOString();
}

// Should a tab show a dot? Something new since the owner last looked (never looked: yes).
export const showDot = (latest: string | null, seen: string | null) => Boolean(latest && (!seen || Date.parse(latest) > Date.parse(seen)));
