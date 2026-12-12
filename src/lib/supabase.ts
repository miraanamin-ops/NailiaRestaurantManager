import "server-only";
import { createClient } from "@supabase/supabase-js";
import { LIVE_APP_URL } from "@/lib/hosts";
import { assertNotLiveByAccident } from "@/lib/live-guard";
import { simulationOn } from "@/lib/simulation-rules";
import { testToolsOn } from "@/lib/test-mode";

// Server-side Supabase client. Uses the secret key, so it must never be
// imported into browser code ("server-only" makes the build fail if it is).
export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable.",
    );
  }
  // On this computer: the dev project, never live by accident (lib/live-guard.ts).
  assertNotLiveByAccident();
  return createClient(url, key, { auth: { persistSession: false } });
}

// allergens are only shown to customers (or used in their messages) once confirmed.
// id: the dish's id (ops/menu.ts menuWithIds), only while the settings page edits the menu; never in restaurants.menu.
export type MenuItem = { name: string; price: number; description: string | null; allergens?: string[]; allergens_confirmed?: boolean; id?: string };
export type MenuCategory = { category: string; items: MenuItem[]; id?: string };

export type Restaurant = {
  id: string;
  name: string;
  cuisine: string | null;
  address: string | null;
  phone: string | null;
  opening_hours: Record<string, string>;
  menu: MenuCategory[];
  brand_voice: string | null;
  // Safety-rule settings (added in step 4)
  discount_cap_percent: number;
  // Menu engineering: the least profit a dish may make after an offer (%; null = the recommended 50). Migration 059.
  min_margin_pct?: number | null;
  // Asked in setup's chapters (061, 7 Nov 2026).
  venue_types?: string[] | null;
  goals?: string[] | null;
  instagram?: string | null;
  ordering_url?: string | null;
  // Every ordering site (073): Deliveroo, Uber Eats, their own site... ordering_url is the first.
  ordering_links?: string[] | null;
  booking_url?: string | null;
  seats?: string | null;
  avg_spend?: string | null;
  customer_types?: string[] | null;
  no_discount_days?: string[] | null;
  weekly_sales_target?: number | null;
  quiet_days?: string[] | null;
  busy_days?: string[] | null;
  customer_languages?: string[] | null;
  closures_note?: string | null;
  message_style?: string | null;
  send_window_start: string; // "09:00:00"
  send_window_end: string; // "21:00:00"
  paused: boolean;
  paused_at: string | null;
  fake_now: string | null;
  owner_whatsapp: string | null;
  whatsapp_from: string | null;
  // Customer sign-up page (added in step 5)
  slug: string | null;
  signup_reward: string | null;
  brand_color: string;
  brand_dark: string;
  tagline: string | null;
  // Email campaigns (added in step 6)
  owner_email: string | null;
  email_test_mode: boolean;
  last_birthday_campaign_on: string | null;
  // Google posts (added in step 7)
  last_post_draft_on: string | null;
  // Morning brief and Monday report (added in step 8)
  last_brief_on: string | null;
  last_brief_at: string | null;
  brief_waiting_since: string | null;
  last_opener_at?: string | null; // supabase/062
  referral_code?: string | null; // supabase/063
  referred_by?: string | null;
  referral_credited_at?: string | null;
  last_report_on: string | null;
  // Morning job retries (added in step 9)
  morning_lock_until: string | null;
  morning_failures: number;
  morning_failed_on: string | null;
  // A demo restaurant: everything belonging to it is dummy data (step 10).
  is_demo: boolean;
  // A test site (048; always a demo too): never emails customers or writes to
  // live Google, whatever the switches say (lib/gate-rules.ts). Missing before 048 ran.
  is_test?: boolean;
  // Answers to customers' common questions, by topic, in the owner's words (053; Dina's step 6).
  faqs?: Record<string, string> | null;
  // Scheduled jobs only run for active restaurants (step 11).
  active: boolean;
  // Billing (025_billing.sql, lib/billing/). Optional so older rows and test fixtures still fit.
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  subscription_status?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  payment_failed_at?: string | null;
  billing_event_at?: string | null;
  // An App Store / Google Play subscription, from RevenueCat (067, lib/billing/store-events.ts).
  store_status?: string | null;
  store_platform?: string | null;
  store_product_id?: string | null;
  store_period_end?: string | null;
  store_cancel_at_period_end?: boolean | null;
  store_environment?: string | null;
  store_event_at?: string | null;
  // Uses the DinerAI app (067): without WhatsApp, its messages go to the app.
  app_since?: string | null;
  // Which app notifications the owner wants (068; lib/app/settings-rules.ts alertPrefs).
  app_alerts?: Record<string, boolean> | null;
  billing_exempt?: boolean;
  pilot_invite_code?: string | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  // The privacy notice and data processing agreement accepted with the terms (048).
  privacy_version?: string | null;
  dpa_version?: string | null;
  // Show forecasts from runs that didn't pass, labelled TEST (042; demo restaurants with TEST_TOOLS only).
  forecast_unvalidated?: boolean;
  // The owner's labour target, % of sales; the builder's forecast error limit, % (046).
  labour_target_pct?: number | string | null;
  brief_hour?: number | null; // 7 to 11, the morning brief's hour (054); 9 if unset
  forecast_error_limit_pct?: number | string | null;
  // Found or chosen during onboarding (step 12).
  owner_name: string | null;
  website: string | null;
  google_place_id: string | null;
  google_rating: number | null;
  google_rating_count: number | null;
  photos: string[];
  // Real customer email (step 13).
  logo_url: string | null;
  reply_to_email: string | null;
  feedback_emails: boolean;
  // Sales and weather (step 15).
  latitude: number | null;
  longitude: number | null;
  benchmark_opt_out?: boolean; // left out of nearby comparisons (and gets none); migration 057
  weather_backfilled_at: string | null;
  last_weather_on: string | null;
  // Agent organisation, phase 1 (017, 018): each agent's mode, and profile v1.
  agent_modes: Record<string, string> | null;
  sign_off_name: string | null;
  greeting: string | null;
  complaint_contact: string | null;
  halal_statement: string | null;
  allergen_statement: string | null;
  recovery_offers: string[] | null;
  words_to_avoid: string[] | null;
  emoji_allowed: EmojiAllowed | null;
  profile_version: number | null;
  // Per-task trust levels (019): draft_only / approve / auto. Only the builder sets them.
  trust_levels: Record<string, string> | null;
  // When the owner was last asked for the go-live fields (020), at most once a day.
  pilot_prompted_at: string | null;
  // Phase 3a (021): special hours by date, and the photo library.
  special_hours: Record<string, { label?: string | null; hours: string }> | null;
  photo_library: PhotoItem[] | null;
  // Live Google (044): the login and location used, and what was imported on connect.
  google_connection_id?: string | null;
  google_account_id?: string | null;
  google_location_id?: string | null;
  google_location_title?: string | null;
  google_linked_at?: string | null;
  google_import?: import("@/lib/google/mapping").GoogleImport | null;
  google_imported_at?: string | null;
  // Pilot Zero (056): the builder's own pilot restaurant, and its Google dry run
  // switches (lib/gate-rules.ts googleDryRun). Set only in the admin console.
  pilot_zero?: boolean | null;
  google_dry_run?: boolean | null;
  google_profile_writes?: boolean | null;
  // The simulation in progress: when it started and the markers to put back (lib/simulation.ts).
  simulation?: import("@/lib/simulation-rules").SimulationState | null;
  // The review replies the owner picked during onboarding (026, lib/onboarding/reply-examples.ts).
  profile_examples?: import("@/lib/onboarding/reply-examples").ProfileExamples | null;
  // Phase 3b (022): the owner's language and quiet hours (UK time, "23:00:00" to "09:00:00").
  owner_language: string | null;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  // Phase 3c (023): the kinds of offer the owner is happy to run (lib/offers.ts), and the birthday offer.
  approved_offer_types: string[] | null;
  birthday_offer: string | null;
  // The business review (058): the Google profile dummy and simulated Google use,
  // and the community dates the owner said to plan for (null = not asked yet:
  // only dates for everyone).
  dummy_google_profile?: Record<string, unknown> | null;
  event_audiences?: string[] | null;
};

// The most emojis allowed per kind of customer message.
export type EmojiAllowed = { review_replies: number; posts: number; campaigns: number };

// One photo in the library: from Google at onboarding, or sent by the owner or staff.
export type PhotoItem = { id: string; url: string; source: "google" | "owner" | "staff"; caption: string | null; added_at: string };

// The app's address, used for every link we make (emails, QR codes, rewards,
// reports, login links): the APP_URL setting (https://app.dinerai.co.uk on the live
// site). Without it: the app domain on the live site, the deployment's own address
// on a Vercel preview, localhost when running locally.
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production") return LIVE_APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

// The same address inside a web request. On the live site (or with APP_URL set) it's
// always appUrl(), so a visit through an old vercel.app link still makes app.dinerai.co.uk
// links. Otherwise (local, previews) it's whatever address the request came to.
export function baseUrlFrom(headers: Headers) {
  if (process.env.APP_URL || process.env.VERCEL_ENV === "production") return appUrl();
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost:3000";
  const proto = headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// The clock the rules use: the fake test time if one is set (TEST_TOOLS on, and
// only for a demo restaurant) or the Pilot Zero simulation's clock (set only from
// the admin console, lib/simulation-rules.ts), otherwise now.
export function restaurantNow(restaurant: Pick<Restaurant, "fake_now" | "is_demo"> & { pilot_zero?: boolean | null; owner_whatsapp?: string | null }) {
  return restaurant.fake_now && (testToolsOn(restaurant) || simulationOn(restaurant)) ? new Date(restaurant.fake_now) : new Date();
}

export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  visit_count: number;
  last_visit: string | null;
  marketing_opt_in: boolean;
  notes: string | null;
};

export type Message = {
  id: string;
  direction: "inbound" | "outbound";
  from_number: string;
  to_number: string;
  body: string;
  status: "received" | "sent" | "failed";
  error: string | null;
  created_at: string;
};

export type Review = {
  id: string;
  author_name: string;
  rating: number;
  text: string | null;
  review_date: string;
  replied: boolean;
};
