-- 20260901000005_ad_creatives_add_contact_and_archive.sql
--
-- ad_creatives was missing three columns the API/admin UI already
-- assume exist: contact_phone/contact_email (CONTACT_ONLY_PLACEMENTS —
-- see adTypes.ts) and archived_at (soft-delete, used by GET's
-- includeArchived filter and PATCH/DELETE). The original
-- 20260831000000_ads_system.sql migration only added
-- contact_whatsapp/contact_email to `advertisers`, never to
-- `ad_creatives` itself — this backfills the gap.

alter table public.ad_creatives
  add column if not exists contact_phone text,
  add column if not exists contact_email text,
  add column if not exists archived_at timestamptz;

create index if not exists ad_creatives_archived_at_idx
  on public.ad_creatives (archived_at);
