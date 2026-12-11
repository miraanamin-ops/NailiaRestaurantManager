-- 072: drafts can expire (app review fixes, round 1, 11 Dec 2026).
-- Anything whose moment has passed (a rota for a week that has started, an offer
-- whose dates have gone, last week's birthday emails, an idea not used in 7 days)
-- is marked 'expired' instead of waiting in the Inbox for ever (lib/expiry-rules.ts).
-- Same list of statuses as 020_reputation.sql, plus 'expired'. Safe to re-run.

alter table drafts drop constraint if exists drafts_status_check;
alter table drafts add constraint drafts_status_check
  check (status in ('pending', 'approved', 'queued', 'sent', 'blocked', 'skipped', 'superseded', 'rejected', 'withdrawn', 'answered', 'expired'));

insert into schema_migrations (name) values ('072_draft_expiry.sql') on conflict (name) do nothing;
