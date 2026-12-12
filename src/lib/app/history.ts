import "server-only";
import { check, type Draft } from "@/lib/drafts";
import { getSupabase } from "@/lib/supabase";
import { cardsFor } from "./inbox";
import { cardTitle } from "./cards";
import { groupOf, HISTORY_STATUSES, statusWords } from "./history-rules";

export type HistoryItem = { id: string; group: ReturnType<typeof groupOf>; kind: string; title: string; status: string; at: string; preview: string };

// The last 150 decided, sent or expired items, newest first.
export async function historyFor(restaurantId: string): Promise<HistoryItem[]> {
  const drafts =
    check(
      await getSupabase()
        .from("drafts")
        .select("id, kind, status, content, audience, created_at, updated_at, review_id")
        .eq("restaurant_id", restaurantId)
        .in("status", [...HISTORY_STATUSES])
        .order("updated_at", { ascending: false })
        .limit(150)
        .returns<Pick<Draft, "id" | "kind" | "status" | "content" | "audience" | "created_at" | "updated_at" | "review_id">[]>(),
    ) ?? [];
  return drafts.map((d) => ({
    id: d.id,
    group: groupOf(d.kind, d.status),
    kind: d.kind,
    title: cardTitle(d, null).replace(/^Reply to .*/, "Review reply"),
    status: statusWords(d.kind, d.status),
    at: d.updated_at ?? d.created_at,
    preview: (d.content ?? "").replace(/\s+/g, " ").slice(0, 140),
  }));
}

// One past item, as the Inbox's card (its full view: the rota, the email, the post).
export async function historyCard(restaurantId: string, id: string) {
  const draft = check(await getSupabase().from("drafts").select("*").eq("restaurant_id", restaurantId).eq("id", id).maybeSingle<Draft>());
  if (!draft) return null;
  const [card] = await cardsFor(restaurantId, [draft]);
  return card ? { card, status: statusWords(draft.kind, draft.status) } : null;
}
