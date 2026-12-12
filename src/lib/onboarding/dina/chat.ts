import "server-only";
import { check } from "@/lib/drafts";
import { getSupabase } from "@/lib/supabase";
import { getSession, loadFlow, startOnboarding } from "../sessions";
import { getRestaurant } from "../store";
import { setupExtras } from "./setup-config";
import { chatFrom, factsFromSources, progressFrom, skippableNow, type CardSources, type StoredMessage } from "./view";

// The web chat's state for one restaurant, from what's saved: the conversation,
// the choices made, the step list, and whether "Skip for now" shows.

// The last messages shown when the chat opens (older ones are kept, just not drawn).
const SHOWN = 200;

export async function chatSources(restaurantId: string): Promise<CardSources & { focus: Awaited<ReturnType<typeof getSession>> }> {
  const [restaurant, { state, session }, setup, versions] = await Promise.all([
    getRestaurant(restaurantId),
    loadFlow(restaurantId),
    setupExtras(restaurantId),
    getSupabase().from("profile_versions").select("field").eq("restaurant_id", restaurantId).returns<{ field: string }[]>(),
  ]);
  // The takings already in (the sales target and quiet days questions offer them).
  const { salesHintFor } = await import("../guide/sales-hint");
  const sales = state.sales && state.sales.status !== "not_started" ? await salesHintFor(getSupabase(), restaurantId) : null;
  return { restaurant: { ...restaurant, _sales: sales } as typeof restaurant, state, focus: session, setup, confirmed: versions.error ? [] : [...new Set((versions.data ?? []).map((v) => v.field))] };
}

export async function loadChat(restaurantId: string) {
  if (!(await getSession(restaurantId))) await startOnboarding(restaurantId, { channel: "web" });
  const [sources, rows] = await Promise.all([
    chatSources(restaurantId),
    getSupabase()
      .from("onboarding_messages")
      .select("id, role, body, parts, created_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false })
      .limit(SHOWN)
      .returns<(StoredMessage & { created_at: string })[]>(),
  ]);
  const saved = (check(rows) ?? []).reverse();
  const { messages, chosen } = chatFrom(saved, sources);
  const focus = sources.focus?.current_step ?? null;
  return {
    restaurantName: sources.restaurant.name ?? "",
    messages,
    chosen,
    progress: progressFrom(sources.state, focus, factsFromSources(sources)),
    skippable: skippableNow(focus),
    needsStart: saved.length === 0,
    // For "Before you start, Amina".
    ownerFirst: typeof sources.restaurant.owner_name === "string" ? (sources.restaurant.owner_name.trim().split(/\s+/)[0] ?? null) : null,
  };
}
export type ChatState = Awaited<ReturnType<typeof loadChat>>;
