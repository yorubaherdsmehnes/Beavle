-- 20260901000004_ad_creatives_storage.sql
--
-- Storage bucket for advertiser-uploaded ad images, mirroring the same
-- posture as `avatars` (see useAvatarUpload.ts): public-read bucket,
-- but with NO insert/update/delete policies for anon or authenticated
-- roles. All writes go through the service-role client from
-- /api/admin/ads/upload-image, which bypasses RLS entirely — same
-- "everything goes through service-role server code" rule the ads
-- system tables already follow (see 20260831000000_ads_system.sql).
--
-- Why not let the admin page upload straight from the browser like
-- useAvatarUpload.ts does: that hook works because a logged-in
-- Supabase user is uploading to their OWN path under an authenticated
-- policy. The admin ads page has no Supabase auth session at all (it's
-- gated by the x-admin-secret header, not auth.users) — so there's no
-- RLS identity to write a safe per-user policy against. Routing through
-- a service-role API route sidesteps that rather than inventing one.

insert into storage.buckets (id, name, public)
values ('ad-creatives', 'ad-creatives', true)
on conflict (id) do nothing;

-- Public read (so the image_url stored on ad_creatives resolves for
-- anyone — the same rows already power public-facing PDF/in-app ads).
create policy "ad-creatives public read"
  on storage.objects for select
  using (bucket_id = 'ad-creatives');

-- Deliberately no insert/update/delete policy for anon/authenticated —
-- only the service-role key (used server-side in
-- /api/admin/ads/upload-image) can write to this bucket.
