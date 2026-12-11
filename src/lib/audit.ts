import "server-only";
import { recordColumnChange } from "@/lib/profile/versions";
import { getSupabase } from "@/lib/supabase";

// The audit log: one row for every action, saying who did what and when.
// UNDO (lib/undo.ts) reads it; the log page (/log) shows it.

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export type Actor = "owner" | "assistant" | "safety rules" | "system" | "hourly job" | "scheduled job" | "builder" | "customer" | "staff" | "stripe" | "app store" | "founder" | AgentActor;
// An agent acting on its own (e.g. the checker recording a verdict).
export type AgentActor = "checker" | "reputation" | "growth" | "visibility" | "insights" | "gm" | "profile keeper";
export type AuditAction =
  | "founder_viewed" // the founder opened this client on /admin (never shown to the owner)
  | "created" // a draft was written (and checked)
  | "edited"
  | "approved"
  | "skipped"
  | "expired" // its moment passed before the owner decided (lib/expiry-rules.ts)
  | "blocked" // a safety rule stopped a send
  | "queued" // held: outside sending hours or paused
  | "sent"
  | "setting" // PAUSE, RESUME, CAP, TIME, reward, email
  | "undone"
  | "data_deleted" // a customer used "delete my data"
  | "exported" // the owner downloaded (or was sent a link to) their customer list
  | "customers_imported" // the owner imported a customer list (basis and declaration in data; UNDO removes it)
  | "import_removed" // a whole imported list removed (UNDO or Customers > Imports)
  | "staff_added" // ADD STAFF: a number that can send till reports and sales files
  | "staff_removed"
  | "sales_saved" // a till report was saved (by the owner or staff)
  | "sales_imported" // a POS file was imported
  | "checked" // an agent checked a draft (shadow mode: recorded only)
  | "agent_drafted" // an agent wrote a draft in shadow mode (recorded only, the owner never sees it)
  | "answered" // the owner answered a question about a review (Reply publicly / Handle privately / Both)
  | "agent_failed" // an agent job failed (the builder was alerted)
  | "profile_changed" // a profile field changed (a new profile version)
  | "profile_reverted" // Revert on one profile change
  | "job_retried" // the builder retried a dead job from /log
  | "builder_command" // a BUILDER ... WhatsApp command from BUILDER_WHATSAPP
  | "business_review" // the business review after onboarding: started (by setup or the builder), sent, its guided flow
  | "demo_phone" // the builder sent a message as a demo restaurant's owner (/onboarding/admin/phone)
  | "closure" // closing a restaurant's account: requested, confirmed, cancelled (/onboarding/admin/close)
  | "sales_removed" // the builder removed imported sales from the Pilot Zero restaurant (/onboarding/admin/pilot-zero)
  | "simulation" // the Pilot Zero simulation: date set, something injected, Run day, cleared (/onboarding/admin/pilot-zero)
  | "outside_data" // the builder changed outside data on /feeds (a confirmed date, term dates, a timetable...)
  | "google" // Google connected, location linked, imported, disconnected, a login needing reconnecting, or an UNDO Google could not do
  | "rota_staff" // someone added to, changed on or removed from the rota team (WhatsApp or /staff)
  | "rota_settings" // the rota rules or settings changed (/staff)
  | "billing"; // a Stripe event (trial, subscription, payment), or billing switching the restaurant on or off

export type AuditEntry = {
  id: string;
  restaurant_id: string | null;
  draft_id: string | null;
  batch_id: string | null;
  actor: Actor;
  action: AuditAction;
  detail: string | null;
  data: Record<string, unknown> | null;
  undone_at: string | null;
  created_at: string;
  // Agent work: which job, agent and version did it, and its verdict.
  job_id?: string | null;
  agent?: string | null;
  agent_version?: string | null;
  verdict?: string | null;
};

// The owner's own decisions that UNDO can reverse.
export const UNDOABLE: AuditAction[] = ["approved", "skipped", "edited", "setting", "staff_added", "staff_removed", "customers_imported"];

// Never throws: a failed log line mustn't stop the action itself.
export async function logAction(entry: {
  // null: a system job (the health check, the clean-up), not one restaurant's.
  restaurantId: string | null;
  draftId?: string | null;
  batchId?: string | null;
  actor: Actor;
  action: AuditAction;
  detail: string;
  data?: Record<string, unknown>;
  job?: { jobId: string | null; agent: string; agentVersion: string | null; verdict?: string | null };
}) {
  const { error } = await getSupabase().from("audit_log").insert({
    restaurant_id: entry.restaurantId,
    draft_id: entry.draftId ?? null,
    batch_id: entry.batchId ?? null,
    actor: entry.actor,
    action: entry.action,
    detail: entry.detail,
    data: entry.data ?? null,
    // Only written for agent work, so other log lines are unchanged.
    ...(entry.job
      ? { job_id: entry.job.jobId, agent: entry.job.agent, agent_version: entry.job.agentVersion, verdict: entry.job.verdict ?? null }
      : {}),
  });
  if (error) console.error("Failed to write the audit log", error);

  // A profile field changed (from settings, a message, a command, onboarding,
  // UNDO or Revert): record it as a new profile version too.
  if (entry.restaurantId && (entry.action === "setting" || entry.action === "profile_reverted") && typeof entry.data?.field === "string") {
    await recordColumnChange({
      restaurantId: entry.restaurantId,
      column: entry.data.field,
      before: entry.data.before,
      after: entry.data.after,
      by: entry.actor,
      evidence: { detail: entry.detail, ...(entry.batchId ? { batch_id: entry.batchId } : {}) },
      reverts: typeof entry.data.reverts === "string" ? entry.data.reverts : null,
    });
  }
}

// Setting changes, with the old value so UNDO can put it back.
export function logSetting(restaurantId: string, field: string, before: unknown, after: unknown, detail: string) {
  return logAction({ restaurantId, actor: "owner", action: "setting", detail, data: { field, before, after } });
}

// The owner's most recent action that can be undone (all of it, if it was a batch
// like APPROVE ALL), from the last 24 hours.
export async function lastUndoable(restaurantId: string, now: Date) {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const [latest] =
    check(
      await getSupabase()
        .from("audit_log")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("actor", "owner")
        .in("action", UNDOABLE)
        .is("undone_at", null)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .returns<AuditEntry[]>(),
    ) ?? [];
  if (!latest?.batch_id) return latest ? [latest] : [];
  return (
    check(
      await getSupabase()
        .from("audit_log")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("batch_id", latest.batch_id)
        .eq("actor", "owner")
        .in("action", UNDOABLE)
        .is("undone_at", null)
        .order("created_at")
        .returns<AuditEntry[]>(),
    ) ?? []
  );
}

export async function markUndone(ids: string[]) {
  if (ids.length) check(await getSupabase().from("audit_log").update({ undone_at: new Date().toISOString() }).in("id", ids));
}

export async function recentLog(restaurantId: string, limit = 200) {
  return (
    check(
      await getSupabase()
        .from("audit_log")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(limit)
        .returns<AuditEntry[]>(),
    ) ?? []
  );
}
