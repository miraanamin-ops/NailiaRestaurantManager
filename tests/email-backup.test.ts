// Email back-up for owners the app can't reach (launch checklist item 31): the brief and
// urgent alerts go by email when no phone got a notification and WhatsApp can't carry
// them now; nothing else is emailed; at most 6 alert emails a day.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { alertEmail, briefEmail, needsEmailBackup, plainText } from "@/lib/email-backup-rules";
import { memoryDb } from "./support/memory-db";

const A = "a0000000-0000-4000-8000-00000000000a";

describe("when the email goes", () => {
  test("only when no phone got it and WhatsApp can't send it now", () => {
    expect(needsEmailBackup({ pushed: true, route: "app" })).toBe(false);
    expect(needsEmailBackup({ pushed: true, route: "held" })).toBe(false);
    expect(needsEmailBackup({ pushed: false, route: "whatsapp" })).toBe(false);
    expect(needsEmailBackup({ pushed: false, route: "app" })).toBe(true);
    expect(needsEmailBackup({ pushed: false, route: "held" })).toBe(true);
    expect(needsEmailBackup({ pushed: false, route: "none" })).toBe(true);
  });
});

describe("what the emails say", () => {
  const base = { restaurantName: "Ember & Spice", ownerName: "Sam Khan", approvalsUrl: "https://app.test/approvals?r=1" };

  test("the brief: takings, what's waiting, a button to the approvals page", () => {
    const e = briefEmail({ ...base, waiting: { count: 3, line: "2 review replies, 1 Google post" }, takings: { amount: "£2,340", change: "+8% vs last week" } })!;
    expect(e.subject).toBe("Ember & Spice: 3 to approve this morning");
    expect(e.text).toContain("Good morning Sam, here's Ember & Spice today.");
    expect(e.text).toContain("Yesterday: £2,340 (+8% vs last week).");
    expect(e.text).toContain("3 things are waiting for you: 2 review replies, 1 Google post.");
    expect(e.text).toContain("Open your approvals: https://app.test/approvals?r=1");
    expect(e.html).toContain('href="https://app.test/approvals?r=1"');
    expect(e.html).toContain("Ember &amp; Spice");
    expect(e.html).not.toContain("Ember & Spice");
  });

  test("a quiet day sends nothing; takings alone still go", () => {
    expect(briefEmail({ ...base, waiting: { count: 0, line: "" }, takings: null })).toBeNull();
    const e = briefEmail({ ...base, ownerName: null, waiting: { count: 0, line: "" }, takings: { amount: "£900", change: null } })!;
    expect(e.subject).toBe("Ember & Spice: yesterday's takings");
    expect(e.text).toContain("Good morning, here's");
    expect(e.text).toContain("Nothing is waiting for you today.");
  });

  test("an alert keeps its words, without WhatsApp's marks", () => {
    expect(plainText("⭐⭐ *A 2-star review* from _Sara_: cold food")).toBe("⭐⭐ A 2-star review from Sara: cold food");
    const e = alertEmail({ ...base, text: "⭐⭐ *A 2-star review* just came in.\n\nCold food.", kind: "review" });
    expect(e.subject).toBe("Ember & Spice: a poor review needs you");
    expect(e.text.startsWith("⭐⭐ A 2-star review just came in.\n\nCold food.")).toBe(true);
    expect(alertEmail({ ...base, text: "Private feedback: 2★", kind: "feedback" }).subject).toBe("Ember & Spice: a customer wasn't happy");
  });
});

describe("the wiring", () => {
  let emails: { to: string | null; subject: string; kind?: string }[];
  let pushed: boolean;
  let mem: ReturnType<typeof memoryDb>;

  beforeEach(() => {
    vi.resetModules();
    emails = [];
    pushed = false;
    mem = memoryDb({
      restaurants: [{ id: A, name: "Rose & Thyme", owner_name: "Sam", owner_email: "sam@rose.test", owner_whatsapp: null, whatsapp_from: null, app_since: "2026-11-12T10:00:00Z" }],
      messages: [],
      rate_limits: [],
    });
    vi.doMock("@/lib/supabase", async (orig) => ({ ...(await orig<object>()), getSupabase: () => mem.client }));
    vi.doMock("@/lib/push", () => ({ pushInsteadOfWhatsApp: async () => pushed }));
    vi.doMock("@/lib/email", () => ({
      sendOwnerEmail: async (r: { owner_email: string }, e: { subject: string; kind?: string }) => (emails.push({ to: r.owner_email, subject: e.subject, kind: e.kind }), { delivery: "email", id: "x", to: [r.owner_email] }),
    }));
  });
  afterEach(() => {
    vi.doUnmock("@/lib/supabase");
    vi.doUnmock("@/lib/push");
    vi.doUnmock("@/lib/email");
  });

  const channel = { restaurantId: A, from: "app", to: "app" };

  test("an owner without the app gets a poor review by email; with the app, only the notification", async () => {
    const { messageOwner } = await import("@/lib/notify");
    await messageOwner(channel, "⭐⭐ A 2-star review just came in", false, { opener: "alert" });
    expect(emails).toEqual([{ to: "sam@rose.test", subject: "Rose & Thyme: a poor review needs you", kind: "alert_backup" }]);
    pushed = true;
    await messageOwner(channel, "⭐ A 1-star review just came in", false, { opener: "alert" });
    expect(emails).toHaveLength(1);
  });

  test("only urgent alerts, never updates or replies, and at most 6 a day", async () => {
    const { messageOwner } = await import("@/lib/notify");
    await messageOwner(channel, "Your rota for next week is ready", false, { opener: "rota" });
    await messageOwner(channel, "Noted.");
    await messageOwner(channel, "Something changed", false, { opener: "alert" });
    expect(emails).toEqual([]);
    for (let i = 0; i < 8; i++) await messageOwner(channel, `⭐⭐ A 2-star review just came in (${i})`, false, { opener: "alert" });
    expect(emails).toHaveLength(6);
  });
});

describe("the morning brief", () => {
  let briefEmails: string[];
  let pushed: boolean;
  let mem: ReturnType<typeof memoryDb>;
  const restaurant = { id: A, name: "Rose & Thyme", owner_email: "sam@rose.test", owner_whatsapp: "whatsapp:+447700900123", whatsapp_from: "whatsapp:+14155238886", last_brief_on: null, fake_now: null };

  beforeEach(() => {
    vi.resetModules();
    briefEmails = [];
    pushed = false;
    mem = memoryDb({ restaurants: [{ ...restaurant }] });
    vi.doMock("@/lib/supabase", async (orig) => ({ ...(await orig<object>()), getSupabase: () => mem.client }));
    vi.doMock("@/lib/assistant", async (orig) => ({ ...(await orig<object>()), loadRestaurantContext: async () => ({ restaurantId: A, restaurant: { ...(mem.tables.restaurants[0] as object) } }) }));
    vi.doMock("@/lib/push", () => ({ pushBrief: async () => pushed }));
    vi.doMock("@/lib/brief", async (orig) => ({ ...(await orig<object>()), canMessageFreely: async () => false, markBriefWaiting: async () => {}, waitingDrafts: async () => [] }));
    vi.doMock("@/lib/outbox", () => ({ sendBriefOpener: async () => false }));
    vi.doMock("@/lib/email-backup", () => ({ emailBrief: async (r: { id: string }) => (briefEmails.push(r.id), "emailed") }));
  });
  afterEach(() => {
    for (const m of ["@/lib/supabase", "@/lib/assistant", "@/lib/push", "@/lib/brief", "@/lib/outbox", "@/lib/email-backup"]) vi.doUnmock(m);
  });

  test("held for WhatsApp and no app on a phone: it's emailed, once; with the app, it isn't", async () => {
    const { runMorningStep } = await import("@/lib/morning");
    const out = await runMorningStep({ ...restaurant } as never, "brief", new Date("2026-12-29T09:05:00Z"));
    expect(out).toMatchObject({ brief: "waiting for the owner to message (24h rule)", email: "emailed" });
    expect(briefEmails).toEqual([A]);
    // Already sent today: no second email.
    const again = await runMorningStep({ ...restaurant } as never, "brief", new Date("2026-12-29T10:05:00Z"));
    expect(again.done).toBe("brief: already sent today");
    expect(briefEmails).toHaveLength(1);
    pushed = true;
    const app = await runMorningStep({ ...restaurant } as never, "brief", new Date("2026-12-30T09:05:00Z"));
    expect(app.brief).toBe("sent to the app");
    expect(briefEmails).toHaveLength(1);
  });
});

describe("the app's store links (launch checklist item 25)", () => {
  const stores = [{ label: "App Store (iPhone)", href: "https://apps.apple.com/gb/app/id1" }];

  test("only https addresses count, and nothing shows until one is set", async () => {
    const { appStoreLinks } = await import("@/lib/app-stores");
    expect(appStoreLinks({})).toEqual([]);
    expect(appStoreLinks({ APP_STORE_URL: "http://x", PLAY_STORE_URL: "https://play.google.com/store/apps/details?id=uk.co.dinerai.app" })).toEqual([
      { label: "Google Play (Android)", href: "https://play.google.com/store/apps/details?id=uk.co.dinerai.app" },
    ]);
  });

  test("the welcome email: none until the app is in a store, then a button per store", async () => {
    const { welcomeEmail } = await import("@/lib/app-stores");
    const w = { ownerName: "Sam Khan", restaurantName: "Rose & Thyme", setupUrl: "https://app.test/onboarding" };
    expect(welcomeEmail({ ...w, links: [] })).toBeNull();
    const e = welcomeEmail({ ...w, links: stores })!;
    expect(e.subject).toBe("Welcome to DinerAI: get the app");
    expect(e.text).toContain("Welcome to DinerAI, Sam.");
    expect(e.text).toContain("App Store (iPhone): https://apps.apple.com/gb/app/id1");
    expect(e.html).toContain('href="https://apps.apple.com/gb/app/id1"');
    expect(e.html).toContain("Rose &amp; Thyme");
  });

  test("the brief and alert emails list the stores under the footer when set", () => {
    const base = { restaurantName: "Ember", ownerName: "Sam", approvalsUrl: "https://app.test/approvals" };
    const b = briefEmail({ ...base, waiting: { count: 1, line: "1 Google post" }, takings: null, stores })!;
    expect(b.text.endsWith("App Store (iPhone): https://apps.apple.com/gb/app/id1")).toBe(true);
    expect(b.html).toContain('href="https://apps.apple.com/gb/app/id1"');
    expect(briefEmail({ ...base, waiting: { count: 1, line: "1 Google post" }, takings: null })!.text).not.toContain("App Store");
    expect(alertEmail({ ...base, text: "⭐ A 1-star review", kind: "review", stores }).text).toContain("App Store (iPhone): https://apps.apple.com/gb/app/id1");
  });
});
