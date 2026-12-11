-- supabase/migrations/20260726000000_marketer_invite_requests_add_source_channel.sql
--
-- Manifest 3.1, free-text sourcing-channel tag, set from the ?src=
-- query param on /become-a-marketer at submit time (see
-- api/marketer/interest/route.ts). Not shown to the prospect; purely
-- for conversion-by-channel reporting.

alter table marketer_invite_requests
  add column if not exists source_channel text;

comment on column marketer_invite_requests.source_channel is
  'Free-text tag for where this prospect came from, e.g.
   "linkedin-2026-08", "campus-unn", "marketer-<code>". Set by the
   ?src= query param on the /become-a-marketer link at submit time, or
   left null for organic/unlisted-link finds. Not shown to the prospect;
   purely for your own conversion-by-channel reporting.';