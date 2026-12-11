-- Marketer self-serve onboarding.
--
-- Lets a signed-in user declare themselves "regular" or "marketer" once,
-- right after signup, and, for the marketer path, sign the Letter of
-- Engagement themselves and land in `marketers` as `pending`, without an
-- admin having to hand-create the row first. An admin still has to flip
-- `status` to `active` before the referral/webhook/commission machinery
-- (referral/attach, both payment webhooks) treats them as live, those
-- paths already only match on `status = 'active'`, so a pending row is
-- inert everywhere except this onboarding flow and your future admin
-- view. Nothing about the existing admin-only update/delete story changes.

-- profiles.account_type is intentionally separate from profiles.role
-- (2026071900000_profiles_add_role.sql). `role` belongs to the Risk
-- Engine's realtor/developer/neither selector, reusing it here would
-- make choosing "marketer" during onboarding silently clobber whatever
-- the Risk Engine had stored, or vice versa. These are two different
-- questions about the same user and get two different columns.
alter table profiles
  add column if not exists account_type text
    check (account_type in ('user', 'marketer'));

comment on column profiles.account_type is
  'Chosen once during post-signup onboarding: "user" (regular) or "marketer". Null means onboarding has not been completed yet, the onboarding page checks this to decide whether to show the flow. Distinct from profiles.role, which is the unrelated Risk Engine persona selector.';

-- Was promised in the original file-list breakdown but missed when this
-- migration was first written, adding it now, before anything downstream
-- (PlanTierStep.tsx, useUserHooks.ts) depends on it existing.
--
-- This is the regular-user path's own choice of tier during onboarding —
-- NOT the same thing as entitlements.tier / the derived UserTier a user
-- actually has live access to (see entitlements.types.ts). A user can
-- pick 'pro' here and immediately abandon checkout, leaving plan_tier
-- out of sync with their real (free) access, that's expected. This
-- column exists to record intent and drive onboarding UI/analytics, not
-- to gate anything. Actual access always derives from the entitlements
-- table, never from this column.
alter table profiles
  add column if not exists plan_tier text
    check (plan_tier in ('free', 'pro', 'enterprise'));

comment on column profiles.plan_tier is
  'Regular-user onboarding''s own tier choice: free, pro, or enterprise. Null until chosen. Records intent only, never used for access gating, which always derives from the entitlements table (see entitlements.types.ts). A user can show plan_tier=''pro'' here and still be on free access if they abandoned checkout.';

-- `marketers.status` currently only allows active/suspended (admin-only
-- writes, see 20260724000000_marketers.sql). Adding `pending` as a third
-- value so a self-signed row has somewhere honest to sit before an admin
-- approves it, it must NOT default to `active`, or self-serve signup
-- would silently bypass the approval step this migration exists to add.
alter table marketers
  drop constraint if exists marketers_status_check;

alter table marketers
  add constraint marketers_status_check
    check (status in ('pending', 'active', 'suspended'));

-- Where the signed Letter of Engagement lives, and what was signed.
-- letter_version_hash lets you prove later exactly which wording a given
-- marketer agreed to, even if the template copy changes for future
-- signups, see letterTemplate.ts, which is hashed at sign time.
alter table marketers
  add column if not exists letter_pdf_path text,
  add column if not exists signed_name text,
  add column if not exists signed_at timestamptz,
  add column if not exists signed_ip text,
  add column if not exists letter_version_hash text;

-- Self-serve insert: a user may create their OWN marketers row, and only
-- as `pending`. They can never insert as active/suspended, and (per the
-- existing policy set below, untouched) can never update commission_rate,
-- status, or payout_details afterward, approval and rate changes stay
-- service-role-only, same trust boundary as before this migration.
create policy "user can self-insert as pending marketer"
  on marketers
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'pending'
  );

-- Signed letters are sensitive (a name, a signature, an IP), private
-- bucket, not public like avatars. Read is scoped to the owning marketer
-- and to the service role (admin tooling reads via service-role, which
-- bypasses storage RLS entirely, so no separate admin policy is needed
-- here).
insert into storage.buckets (id, name, public)
values ('marketer-letters', 'marketer-letters', false)
on conflict (id) do nothing;

create policy "marketer can read own signed letter"
  on storage.objects for select
  using (
    bucket_id = 'marketer-letters'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- No insert/update/delete policy for authenticated/anon on this bucket,
-- on purpose, the PDF is generated and uploaded server-side only (see
-- /api/marketer/sign, which uses the service-role client), the same way
-- the marketers row it accompanies is written. A user's browser never
-- gets to construct the "official" copy of what they signed.