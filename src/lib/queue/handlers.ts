import "server-only";
import { loadRestaurantContext } from "@/lib/assistant";
import { AGENT_HANDLERS } from "@/lib/agents/handlers";
import { agentQueueHandler } from "@/lib/agents/jobs";
import { gmMode } from "@/lib/agents/gm";
import { releaseAlerts } from "@/lib/agents/gm-brief";
import { alertBuilder } from "@/lib/builder-alerts";
import { londonWeekday, londonYmd } from "@/lib/clock";
import { runFeedbackJob } from "@/lib/feedback";
import { ownerChannel } from "@/lib/followups";
import { runReviewCheck } from "@/lib/google-jobs";
import { runMorningStep, type MorningCarry } from "@/lib/morning";
import { messageOwner } from "@/lib/notify";
import { backfillJob } from "@/lib/feeds/backfill";
import { clearFeedCache, FEED_JOB_HANDLERS } from "@/lib/feeds/jobs";
import { checkFeedHealth } from "@/lib/feeds/status";
import { REVIEW_HANDLERS } from "@/lib/review/job";
import { processQueue } from "@/lib/send";
import { OwnerToldError, SORRY } from "@/lib/sorry";
import { getSupabase, type Restaurant } from "@/lib/supabase";
import { checkLateBriefs, checkQueueHealth } from "./health";
import { PermanentJobError, type JobHandler } from "./registry";
import { enqueueMorningStep } from "./dispatch";
import { isMorningStep, nextMorningStep } from "./rules";
import { cleanup, type QueueJob } from "./store";

// Every job type the app's workers run, and what runs it. To add a type (e.g.
// forecast, rota, finance): add its row to job_types in a numbered SQL file,
// then register it here. Types run by the Python service have runner
// 'external' in job_types and no handler here.

async function restaurantFor(job: QueueJob) {
  if (!job.restaurant_id) throw new PermanentJobError("This job has no restaurant");
  const { data, error } = await getSupabase().from("restaurants").select("*").eq("id", job.restaurant_id).maybeSingle<Restaurant>();
  if (error) throw new Error(error.message);
  return data;
}

// A WhatsApp message to answer. kind: owner (or an owner still setting up) or staff.
export type OwnerMessagePayload = {
  kind: "owner" | "staff";
  owner: string; // who sent it (the owner's or staff member's number)
  sandbox: string; // our number they wrote to
  body: string;
  buttonPayload?: string;
  // A row picked from a list message (Dina's setup chat).
  listId?: string;
  // Twilio's id for the message: Dina saves it, so a repeat is answered once.
  messageSid?: string;
  media?: { url: string; contentType: string }[];
};

const ownerMessage: JobHandler = {
  run: async (job) => {
    const p = job.payload as OwnerMessagePayload;
    const restaurantId = job.restaurant_id!;
    const media = p.media ?? [];
    if (p.kind === "staff") {
      const { handleStaffMessage } = await import("@/lib/sales/whatsapp");
      await handleStaffMessage({ restaurantId, staffNumber: p.owner, sandbox: p.sandbox, body: p.body, media: media[0] ?? null });
      return { handled: "staff" };
    }
    // A restaurant setting up gets Dina. One still on the older (retired) setup is
    // moved into Dina's chapters first (lib/onboarding/retire-old.ts).
    const { dinaSetupInProgress, handleDinaWhatsApp } = await import("@/lib/onboarding/dina/whatsapp-turn");
    const { onboardingInProgress } = await import("@/lib/onboarding/whatsapp-flow");
    if ((await onboardingInProgress(restaurantId)) && !(await dinaSetupInProgress(restaurantId))) {
      const { moveOldSetupToDina } = await import("@/lib/onboarding/retire-old");
      await moveOldSetupToDina(restaurantId);
    }
    if (await dinaSetupInProgress(restaurantId)) {
      await handleDinaWhatsApp({ restaurantId, owner: p.owner, sandbox: p.sandbox, body: p.body, buttonPayload: p.buttonPayload, listId: p.listId, media, messageSid: p.messageSid });
      return { handled: "dina" };
    }
    const { handleMessage } = await import("@/lib/bot");
    await handleMessage({ restaurantId, owner: p.owner, sandbox: p.sandbox, body: p.body, buttonPayload: p.buttonPayload, media: media[0] ?? null });
    return { handled: "owner" };
  },
  // One try only: a retry could answer the owner twice. If it died without the
  // owner hearing anything (a crash, a timeout), they get the usual "Sorry" now,
  // once. The builder is told by the worker either way.
  onDead: async (job, err) => {
    if (err instanceof OwnerToldError) return;
    const p = job.payload as OwnerMessagePayload;
    if (!job.restaurant_id || !p?.owner || !p?.sandbox) return;
    // The owner number may have moved since the message came in (scripts/demo-numbers.mjs):
    // the old number isn't this restaurant's any more, so it hears nothing.
    if (p.kind === "owner" && (await restaurantFor(job))?.owner_whatsapp !== p.owner) return;
    await messageOwner({ restaurantId: job.restaurant_id, from: p.sandbox, to: p.owner }, SORRY);
  },
};

// One step of the morning job, then the next step is queued (lib/morning.ts).
const morning: JobHandler = {
  alertFirstFailure: true,
  run: async (job) => {
    const step = job.payload.step;
    const day = String(job.payload.day ?? "");
    if (!isMorningStep(step)) throw new PermanentJobError(`Unknown morning step ${String(step)}`);
    const r = await restaurantFor(job);
    if (!r?.active) return { skipped: "restaurant not active" };
    const now = new Date();
    // A step retried past midnight belongs to a day that's over: the new day has its own.
    if (londonYmd(now) !== day) return { skipped: `that morning (${day}) is over` };
    const out = await runMorningStep(r, step, now, (job.payload.carry as MorningCarry) ?? {});
    const next = nextMorningStep(step, londonWeekday(now));
    if (next) await enqueueMorningStep(r.id, day, next, now, out.carry);
    return { step, done: out.done, next, ...(out.brief !== undefined ? { brief: out.brief as Record<string, unknown> } : {}), ...(out.email ? { email: out.email } : {}) };
  },
};

// Hourly: new Google reviews (1 to 3 stars alert the owner; 4 to 5 wait for the brief).
const reviewCheck: JobHandler = {
  run: async (job) => {
    const r = await restaurantFor(job);
    const channel = r?.active ? ownerChannel(r) : null;
    if (!r || !channel) return { skipped: "no owner WhatsApp yet" };
    const ctx = await loadRestaurantContext(r.id, { realTime: true });
    const result = await runReviewCheck(ctx, (text, withButtons) => messageOwner(channel, text, withButtons, { opener: "alert" }));
    // A review whose reply couldn't be drafted isn't marked handled: the retry picks it up.
    if (result.failed) throw new Error(`${result.failed} review(s) couldn't be handled`);
    return result;
  },
};

// Hourly, the GM live: an alert held for quiet hours or the one-an-hour limit, if one is due.
const gmAlerts: JobHandler = {
  run: async (job) => {
    const r = await restaurantFor(job);
    const channel = r?.active ? ownerChannel(r) : null;
    if (!r || !channel || (await gmMode(r)) !== "live") return { skipped: "the GM isn't live" };
    return { released: await releaseAlerts(r, (text, withButtons) => messageOwner(channel, text, withButtons, { opener: "alert" }), new Date()) };
  },
};

// Hourly: "How was your visit?" emails that are due (about 3 hours after a redemption).
const feedback: JobHandler = {
  run: async (job) => {
    const r = await restaurantFor(job);
    if (!r?.active) return { skipped: "restaurant not active" };
    const s = await runFeedbackJob(r, new Date());
    // A failed send isn't retried here (it's marked failed); the builder hears about it.
    if (s.failed) await alertBuilder(`feedback-failed:${r.id}`, `${r.name}: ${s.failed} "How was your visit?" email(s) failed to send.`);
    // Customers imported at setup: their confirm emails, a few each hour (guide/import.ts).
    const { runImportConfirms } = await import("@/lib/onboarding/guide/import");
    const imports = await runImportConfirms(r, new Date()).catch((err) => (console.error("Import confirm emails failed", err), { sent: 0, error: String(err) }));
    // Customer lists imported any time (064): the welcome emails the owner approved, in daily batches.
    const { runImportWelcomes } = await import("@/lib/customer-import");
    const welcomes = await runImportWelcomes(r, new Date()).catch((err) => (console.error("Import welcome emails failed", err), { sent: 0, error: String(err) }));
    return { ...s, imports, welcomes };
  },
};

// Hourly: approved campaigns whose send time has come (and anything else held
// that's now due). Quiet: the results are in the activity log and the next brief.
const releaseSends: JobHandler = {
  run: async (job) => {
    const r = await restaurantFor(job);
    if (!r?.active) return { skipped: "restaurant not active" };
    return { released: (await processQueue(r, new Date())).map((x) => x.outcome) };
  },
};

// The old hourly weather job: the weather feed (feed_weather, 04:30 and 06:45
// UK) does this now. Kept so jobs queued before the change finish quietly.
const weather: JobHandler = {
  run: async () => ({ skipped: "moved to the weather feed (feed_weather)" }),
};

// 9:31 UK: briefs that haven't gone, and the queue's own health.
const healthCheck: JobHandler = {
  run: async () => {
    const now = new Date();
    return { lateBriefs: await checkLateBriefs(now), queue: await checkQueueHealth(now), feeds: await checkFeedHealth(now) };
  },
};

// Hourly: nudges for restaurants still setting up with Dina (the 24-hour Google nudge).
const setupNudges: JobHandler = {
  run: async (job) => {
    // Owners' Google invitations to our manager account: accepted and linked (lib/google/invitations.ts).
    const { acceptManagerInvitations } = await import("@/lib/google/invitations");
    const invitations = await acceptManagerInvitations().catch(async (err) => {
      await alertBuilder("google-invitations-failed", `Checking our manager account's Google invitations failed: ${err instanceof Error ? err.message : String(err)}`.slice(0, 400));
      return null;
    });
    // The last quick check after "Done, I've invited you" (10 minutes): still nothing,
    // so the owner hears it rather than a silent wait (7 Nov 2026).
    const late = (job as QueueJob).idempotency_key?.match(/^setup_nudges:invite:([0-9a-f-]{36}):10$/);
    if (late) {
      const { inviteNotFound } = await import("@/lib/onboarding/dina/google-step");
      await inviteNotFound(late[1]).catch((err) => console.error("Couldn't tell the owner the invite hasn't arrived", err));
    }
    const { runGoogleNudges } = await import("@/lib/onboarding/dina/google-step");
    const google = await runGoogleNudges(new Date());
    const failed = google.filter((g) => g.error);
    if (failed.length) await alertBuilder("setup-nudges-failed", `${failed.length} setup nudge(s) failed: ${failed.map((f) => f.error).join("; ").slice(0, 300)}`);
    return { google, invitations };
  },
};

// Daily: old finished and dead jobs (lib/queue/config.ts RETENTION).
// Also: closed accounts' exports past their 7 days (lib/closure.ts).
const cleanupJob: JobHandler = {
  run: async () => {
    const { deleteExpiredExports } = await import("@/lib/closure");
    return { removed: await cleanup(), feedCache: await clearFeedCache(), exportsDeleted: await deleteExpiredExports(new Date()) };
  },
};

// Closing an account once it's confirmed and its cooling-off is over (lib/closure.ts).
// Each step is recorded as it's done, so a retry carries on where it stopped.
const accountClose: JobHandler = {
  run: async (job) => {
    const { runClosing } = await import("@/lib/closure");
    return runClosing(String(job.payload.closure ?? ""));
  },
  onDead: async (job, err) => {
    const { closingFailed } = await import("@/lib/closure");
    await closingFailed(String(job.payload.closure ?? ""), err);
  },
};

// Thursday 10am: next week's rota, sent to the owner as a draft (lib/rota/build.ts).
// A week that already has a draft (or is approved) is left alone.
const rotaWeekJob: JobHandler = {
  run: async (job) => {
    const r = await restaurantFor(job);
    const channel = r?.active ? ownerChannel(r) : null;
    if (!r || !channel) return { skipped: "no owner WhatsApp yet" };
    const { suggestRota } = await import("@/lib/rota/build");
    return suggestRota(r, { now: new Date(), send: (text, withButtons = false, mediaUrl = null) => messageOwner(channel, text, withButtons, { mediaUrl, opener: "rota" }), mode: "urgent", actor: "scheduled job", rebuild: false });
  },
};

// Pilot Zero: Run day for a simulated date, queued from the admin console (lib/simulation.ts).
const simDay: JobHandler = {
  run: async (job) => {
    const { runDayStep } = await import("@/lib/simulation");
    return runDayStep(job.restaurant_id!, job.payload as import("@/lib/simulation").DayPayload);
  },
};

export const HANDLERS: Record<string, JobHandler> = {
  owner_message: ownerMessage,
  rota_week: rotaWeekJob,
  morning,
  agent: agentQueueHandler(AGENT_HANDLERS),
  review_check: reviewCheck,
  gm_alerts: gmAlerts,
  feedback,
  release_sends: releaseSends,
  weather,
  health_check: healthCheck,
  cleanup: cleanupJob,
  setup_nudges: setupNudges,
  sim_day: simDay,
  account_close: accountClose,
  ...FEED_JOB_HANDLERS,
  feed_backfill: backfillJob,
  ...REVIEW_HANDLERS,
};
