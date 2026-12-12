// History in the app's More (review fixes, round 4, item 19): what DinerAI did and what
// was decided, by type, newest first. Pure, unit-tested in tests/app-review-r4.test.ts.
export const HISTORY_GROUPS = ["rotas", "emails", "posts", "replies", "expired", "other"] as const;
export type HistoryGroup = (typeof HISTORY_GROUPS)[number];
export const GROUP_TITLES: Record<HistoryGroup, string> = {
  rotas: "Rotas",
  emails: "Emails, offers and deals",
  posts: "Google posts",
  replies: "Review replies",
  expired: "Expired",
  other: "Everything else",
};

// The statuses History shows: decided, sent or expired (never what's still waiting).
export const HISTORY_STATUSES = ["sent", "approved", "queued", "skipped", "expired", "blocked", "answered"] as const;

export function groupOf(kind: string, status: string): HistoryGroup {
  if (status === "expired") return "expired";
  if (kind === "rota") return "rotas";
  if (kind === "email_campaign" || kind === "promotion" || kind === "import_welcome") return "emails";
  if (kind === "google_post") return "posts";
  if (kind === "review_reply") return "replies";
  return "other";
}

// What happened, in the owner's words.
export function statusWords(kind: string, status: string): string {
  if (status === "expired") return "Not sent: expired";
  if (status === "skipped") return "Deleted";
  if (status === "blocked") return "Stopped by a safety rule";
  if (status === "answered") return "Answered";
  if (status === "queued") return "Approved, waiting for sending hours";
  if (status === "approved") return kind === "rota" ? "Published" : "Approved";
  return kind === "google_post" ? "Posted" : kind === "review_reply" ? "Replied" : kind === "rota" ? "Published" : "Sent";
}
