// Email back-up for owners the app and WhatsApp can't reach (launch checklist item 31).
// Pure, tested in tests/email-backup.test.ts.
//
// The morning brief and urgent alerts (a 1 to 3 star review, poor private feedback)
// go to the owner's phone as a notification when they have the app. When they don't
// (no phone registered) and the message would otherwise only be logged in the app's
// Chat, or held for WhatsApp's 24-hour window, the owner gets an email instead, with a
// button to their Approvals page on the website. Nothing else is emailed this way.

import { plainText } from "@/lib/app/chat-rules";

export const ALERT_EMAILS_PER_DAY = 6;

// Whether a message that didn't reach a phone needs the email.
//   pushed: a notification went to at least one phone (or the owner switched that kind
//           of notification off in the app: then it waits there, no email either)
//   route:  "app" = no WhatsApp, logged in the app's Chat only; "held" = waiting for
//           WhatsApp's 24-hour window; "whatsapp" = sent on WhatsApp now; "none" = no channel
export function needsEmailBackup(s: { pushed: boolean; route: "app" | "held" | "whatsapp" | "none" }) {
  if (s.pushed) return false;
  return s.route !== "whatsapp";
}

// WhatsApp's *bold* and _italic_ marks go (the app's Chat does the same).
export { plainText };

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type Store = { label: string; href: string };

function shell(lines: string[], button: { label: string; url: string }, footer: string, stores: Store[] = []) {
  const body = lines.map((l) => `<p style="margin:0 0 12px">${esc(l).replace(/\n/g, "<br>")}</p>`).join("");
  const storeLinks = stores.length ? ` ${stores.map((l) => `<a href="${esc(l.href)}" style="color:#78716c">${esc(l.label)}</a>`).join(" · ")}` : "";
  return `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;line-height:1.5;color:#1c1917">${body}<p style="margin:20px 0"><a href="${esc(button.url)}" style="background:#c8f03c;color:#0b0c0a;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:600">${esc(button.label)}</a></p><p style="margin:24px 0 0;font-size:13px;color:#78716c">${esc(footer)}${storeLinks}</p></div>`;
}

// The app's store links under the footer, once it's in a store (lib/app-stores.ts).
function storeText(stores: Store[] = []) {
  return stores.length ? `\n${stores.map((l) => `${l.label}: ${l.href}`).join("\n")}` : "";
}

const FOOTER = "You're getting this by email because DinerAI couldn't reach you in the app. Install the DinerAI app and turn on notifications to get these on your phone instead.";

export type BriefEmailInput = {
  restaurantName: string;
  ownerName: string | null;
  waiting: { count: number; line: string };
  takings: { amount: string; change: string | null } | null;
  approvalsUrl: string;
  stores?: Store[];
};

// The brief as an email: who it's for, yesterday's takings, what's waiting. Null on a
// quiet day (nothing waiting and no takings), as the brief itself would be.
export function briefEmail(b: BriefEmailInput): { subject: string; text: string; html: string } | null {
  if (!b.waiting.count && !b.takings) return null;
  const first = (b.ownerName ?? "").trim().split(/\s+/)[0];
  const lines = [
    `Good morning${first ? ` ${first}` : ""}, here's ${b.restaurantName} today.`,
    ...(b.takings ? [`Yesterday: ${b.takings.amount}${b.takings.change ? ` (${b.takings.change})` : ""}.`] : []),
    b.waiting.count
      ? `${b.waiting.count} ${b.waiting.count === 1 ? "thing is" : "things are"} waiting for you: ${b.waiting.line}. Nothing goes out until you approve it.`
      : "Nothing is waiting for you today.",
  ];
  const button = { label: b.waiting.count ? "Open your approvals" : "Open DinerAI", url: b.approvalsUrl };
  const subject = b.waiting.count ? `${b.restaurantName}: ${b.waiting.count} to approve this morning` : `${b.restaurantName}: yesterday's takings`;
  return { subject, text: `${lines.join("\n\n")}\n\n${button.label}: ${button.url}\n\n${FOOTER}${storeText(b.stores)}`, html: shell(lines, button, FOOTER, b.stores) };
}

// An urgent alert as an email: the alert's own words, without WhatsApp's marks.
export function alertEmail(a: { restaurantName: string; text: string; kind: "review" | "feedback"; approvalsUrl: string; stores?: Store[] }) {
  const words = plainText(a.text);
  const subject = a.kind === "review" ? `${a.restaurantName}: a poor review needs you` : `${a.restaurantName}: a customer wasn't happy`;
  const button = { label: "Open your approvals", url: a.approvalsUrl };
  return { subject, text: `${words}\n\n${button.label}: ${button.url}\n\n${FOOTER}${storeText(a.stores)}`, html: shell(words.split(/\n{2,}/), button, FOOTER, a.stores) };
}
