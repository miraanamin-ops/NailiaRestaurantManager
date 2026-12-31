import "server-only";
import { waitingSummary, takingsLine } from "@/lib/app/cards";
import { londonYmd } from "@/lib/clock";
import { sendOwnerEmail } from "@/lib/email";
import { appStoreLinks } from "@/lib/app-stores";
import { ALERT_EMAILS_PER_DAY, alertEmail, briefEmail } from "@/lib/email-backup-rules";
import { resolveOpener, URGENT_OPENERS, type OpenerRequest } from "@/lib/openers";
import { DAY, limitKey, overLimit } from "@/lib/rate-limit";
import { appUrl, getSupabase, type Restaurant } from "@/lib/supabase";

// Sends the email back-up (rules in email-backup-rules.ts). Never throws: a failed
// email is logged and the message stays where it was (the app's Chat or the outbox).

const approvalsUrl = (r: Pick<Restaurant, "id">) => `${appUrl()}/approvals?r=${r.id}`;

// The morning brief by email. Called once a day by the morning job's brief step.
export async function emailBrief(r: Restaurant, now: Date) {
  try {
    const { waitingDrafts } = await import("@/lib/brief");
    const day = (offset: number) => londonYmd(new Date(now.getTime() - offset * 86_400_000));
    const [waiting, sales] = await Promise.all([
      waitingDrafts(r.id),
      getSupabase().from("sales_days").select("day, net_sales").eq("restaurant_id", r.id).in("day", [day(1), day(8)]).returns<{ day: string; net_sales: number }[]>(),
    ]);
    const amount = (d: string) => {
      const row = (sales.data ?? []).find((s) => s.day === d);
      return row ? Number(row.net_sales) : null;
    };
    const email = briefEmail({
      restaurantName: r.name,
      ownerName: r.owner_name,
      waiting: waitingSummary(waiting),
      takings: takingsLine(amount(day(1)), amount(day(8))),
      approvalsUrl: approvalsUrl(r),
      stores: appStoreLinks(),
    });
    if (!email) return "nothing to email";
    const sent = await sendOwnerEmail(r, { ...email, kind: "brief_backup" });
    return sent.delivery === "email" ? "emailed" : `email ${sent.delivery}${sent.reason ? ` (${sent.reason})` : ""}`;
  } catch (err) {
    console.error("Couldn't email the brief", err);
    return "email failed";
  }
}

// An urgent alert by email, for a 1 to 3 star review or poor feedback only, at most
// ALERT_EMAILS_PER_DAY a day per restaurant. True if it went.
export async function emailAlert(restaurantId: string, text: string, request: OpenerRequest) {
  try {
    const { data: r } = await getSupabase().from("restaurants").select("*").eq("id", restaurantId).maybeSingle<Restaurant>();
    if (!r) return false;
    const kind = resolveOpener(request, text, { ownerName: r.owner_name, restaurantName: r.name })?.kind;
    if (!kind || !URGENT_OPENERS.has(kind)) return false;
    if (await overLimit([{ key: limitKey("owner-alert-email", r.id), max: ALERT_EMAILS_PER_DAY, windowMs: DAY }])) return false;
    const sent = await sendOwnerEmail(r, { ...alertEmail({ restaurantName: r.name, text, kind: kind as "review" | "feedback", approvalsUrl: approvalsUrl(r), stores: appStoreLinks() }), kind: "alert_backup" });
    return sent.delivery === "email";
  } catch (err) {
    console.error("Couldn't email the alert", err);
    return false;
  }
}
