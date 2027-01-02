// The App Store / Google Play reviewer login (launch checklist item 22): an email and
// password that only sees Ember & Spice, the demo restaurant. Also used by the robot
// tests (mobile/.maestro). Safe to run again: it sets a new password each time.
//   node --env-file=.env.live.local scripts/reviewer-login.mjs --live --out <file>
// The password is written to --out (never printed). No mailbox is needed: the login is
// made with its email already confirmed, and a demo restaurant's emails go to the builder.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { guardLive } from "./lib/live-guard.mjs";

guardLive(process.env, "reviewer-login");
const EMAIL = "review@dinerai.co.uk";
const SLUG = "ember-spice";
const out = process.argv[process.argv.indexOf("--out") + 1];
if (!process.argv.includes("--out") || !out) throw new Error("Pass --out <file> for the password");

const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: r, error } = await s.from("restaurants").select("id, name, is_demo, owner_email").eq("slug", SLUG).single();
if (error) throw error;
if (!r.is_demo) throw new Error(`${SLUG} isn't a demo restaurant: refusing`);
if (r.owner_email && r.owner_email !== EMAIL) throw new Error(`${SLUG} already has owner email ${r.owner_email}: refusing to replace it`);

// Letters and digits only (easy to type on a phone), 20 characters.
const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const password = [...randomBytes(20)].map((b) => abc[b % abc.length]).join("");

const { data: list } = await s.auth.admin.listUsers({ perPage: 1000 });
const existing = list.users.find((u) => u.email === EMAIL);
if (existing) {
  const { error: e } = await s.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
  if (e) throw e;
} else {
  const { error: e } = await s.auth.admin.createUser({ email: EMAIL, password, email_confirm: true, user_metadata: { name: "App reviewer" } });
  if (e) throw e;
}
if (r.owner_email !== EMAIL) {
  const { error: e } = await s.from("restaurants").update({ owner_email: EMAIL }).eq("id", r.id);
  if (e) throw e;
}
writeFileSync(out, `Reviewer login for ${r.name}\nEmail: ${EMAIL}\nPassword: ${password}\n`);
console.log(`${existing ? "New password set" : "Login made"} for ${EMAIL} on ${r.name}; password written to ${out}`);
