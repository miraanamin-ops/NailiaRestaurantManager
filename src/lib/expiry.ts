import "server-only";
import { logAction } from "@/lib/audit";
import { londonYmd } from "@/lib/clock";
import { check, type Draft } from "@/lib/drafts";
import { getSupabase } from "@/lib/supabase";
import { expiryReason, type ExpiryInput } from "./expiry-rules";

// Expires one restaurant's waiting drafts whose moment has passed (lib/expiry-rules.ts).
// Run by the morning job (before the brief) and when the app's Inbox loads. Never
// throws: if it can't (e.g. migration 072 not run yet), the Inbox shows as before.
export async function expirePast(restaurantId: string, now = new Date()): Promise<number> {
  try {
    const today = londonYmd(now);
    const drafts =
      check(
        await getSupabase()
          .from("drafts")
          .select("id, kind, created_at")
          .eq("restaurant_id", restaurantId)
          .eq("status", "pending")
          .in("kind", ["rota", "special_idea", "email_campaign", "promotion"])
          .returns<Pick<Draft, "id" | "kind" | "created_at">[]>(),
      ) ?? [];
    if (!drafts.length) return 0;
    const ids = drafts.map((d) => d.id);
    const [weeks, campaigns] = await Promise.all([
      drafts.some((d) => d.kind === "rota")
        ? getSupabase().from("rota_weeks").select("draft_id, week_start").eq("restaurant_id", restaurantId).in("draft_id", ids).returns<{ draft_id: string; week_start: string }[]>()
        : null,
      drafts.some((d) => d.kind === "email_campaign" || d.kind === "promotion")
        ? getSupabase().from("campaigns").select("draft_id, segment, is_birthday, offer_details").eq("restaurant_id", restaurantId).in("draft_id", ids).returns<{ draft_id: string; segment: string | null; is_birthday: boolean | null; offer_details: { valid_to?: string } | null }[]>()
        : null,
    ]);
    const weekOf = new Map((check(weeks ?? { data: [], error: null }) ?? []).map((w) => [w.draft_id, w.week_start]));
    const campaignOf = new Map((check(campaigns ?? { data: [], error: null }) ?? []).map((c) => [c.draft_id, c]));
    const expired: { id: string; kind: string; why: string }[] = [];
    for (const d of drafts) {
      const c = campaignOf.get(d.id);
      const input: ExpiryInput = {
        id: d.id,
        kind: d.kind,
        createdYmd: londonYmd(new Date(d.created_at)),
        rotaWeekStart: weekOf.get(d.id) ?? null,
        offerValidTo: typeof c?.offer_details?.valid_to === "string" ? c.offer_details.valid_to : null,
        birthday: Boolean(c?.is_birthday || c?.segment === "birthdays_7d"),
      };
      const why = expiryReason(input, today);
      if (why) expired.push({ id: d.id, kind: d.kind, why });
    }
    if (!expired.length) return 0;
    const at = new Date().toISOString();
    check(
      await getSupabase()
        .from("drafts")
        .update({ status: "expired", waiting_for: null, updated_at: at })
        .eq("restaurant_id", restaurantId)
        .eq("status", "pending")
        .in(
          "id",
          expired.map((e) => e.id),
        ),
    );
    for (const e of expired) await logAction({ restaurantId, draftId: e.id, actor: "system", action: "expired", detail: `Expired, not sent: ${e.why.toLowerCase()}` });
    return expired.length;
  } catch (err) {
    console.error("Expiring past drafts failed", err);
    return 0;
  }
}
