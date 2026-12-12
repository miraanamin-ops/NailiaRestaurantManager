-- 073: every online ordering site a restaurant uses (app review fixes, round 2, 12 Dec 2026).
-- Setup now finds the owner's Deliveroo, Uber Eats and Just Eat pages on their website,
-- and several are fine. ordering_url stays the main link (the first); this keeps them all.
-- Safe to re-run.

alter table restaurants add column if not exists ordering_links text[];

insert into schema_migrations (name) values ('073_ordering_links.sql') on conflict (name) do nothing;
