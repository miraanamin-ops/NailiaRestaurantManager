import type { NextRequest } from "next/server";
import { appError, appJson, ownedRestaurant, withOwner } from "@/lib/app-api";
import { lastBriefAt, type BadgeTimes } from "@/lib/app/badges-rules";
import { APP_ADDRESS } from "@/lib/app/chat-rules";
import { waitingDrafts } from "@/lib/brief";
import { londonTimeOn } from "@/lib/clock";
import { getSupabase } from "@/lib/supabase";

// GET ?r=: what's new on each tab (lib/app/badges-rules.ts). Cheap: counts and times only.
export async function GET(req: NextRequest) {
  return withOwner(req, async (owner) => {
    const r = await ownedRestaurant(owner, req.nextUrl.searchParams.get("r"));
    if (!r) return appError(404, "no_restaurant");
    const db = getSupabase();
    const ownerAddress = r.owner_whatsapp ?? APP_ADDRESS;
    const [drafts, chat, report] = await Promise.all([
      waitingDrafts(r.id).catch(() => []),
      db
        .from("messages")
        .select("created_at")
        .eq("restaurant_id", r.id)
        .eq("direction", "outbound")
        .eq("to_number", ownerAddress)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ created_at: string }>(),
      db.from("reports").select("created_at").eq("restaurant_id", r.id).order("created_at", { ascending: false }).limit(1).maybeSingle<{ created_at: string }>(),
    ]);
    const out: BadgeTimes = {
      inbox: drafts.length,
      chat: chat.data?.created_at ?? null,
      reports: report.data?.created_at ?? null,
      today: lastBriefAt(new Date(), r.brief_hour ?? 9, londonTimeOn),
    };
    return appJson(out);
  });
}
