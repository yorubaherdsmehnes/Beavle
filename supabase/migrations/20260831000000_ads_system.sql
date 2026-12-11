-- 20260831000000_ads_system.sql
--
-- Ad system schema. Three concerns kept as separate tables on purpose:
--
--   ad_creatives  — what gets shown (rotates per selectWeighted() logic,
--                   client/server pick from here, NOT from the local
--                   src/config/constants/ads.json array at runtime).
--                   `id` is the stable key scripts/sync-ads-to-db.mjs
--                   upserts against — see that script's own header for
--                   why a stable id is required.
--   advertisers   — who's buying. Deliberately NOT `auth.users` (Q7: no
--                   advertiser login exists yet, admin adds these by
--                   hand; self-serve is future work per that same
--                   answer, and this table's shape shouldn't need to
--                   change when that lands, just gain a nullable
--                   `user_id` FK).
--   ad_purchases  — one row per Paystack payment for ad inventory,
--                   independent of whether a creative was ever attached
--                   (an advertiser can pay before the creative asset
--                   exists — Q10: activation is a separate manual step,
--                   never automatic on payment).
--
-- placement enum matches AdUnit's existing `variant` values PLUS the
-- non-AdUnit surfaces from the rate card / codebase inventory (Q13/Q14
-- conversation): sim in-game (AdUnit's 3 variants), sim PNG export
-- (share-card route), Homes PDF printout (new, Q12), and the pre-existing
-- generic engine-report PDF ads (sponsorCredits/adBannerCopy — folded in
-- per Q14, replacing PromoBanner/PromoStripBanner's separate untracked
-- pool with real advertiser-linked inventory).
--
-- Auto-deactivation (Q11, 30 days from activation) is NOT a cron job —
-- computed at read time via `is_currently_active()` below, comparing
-- `activated_at` to now(). Simpler than a scheduled job, and the 30-day
-- boundary only actually matters at the moment something reads the row.
-- admin_action_log (Q15) is the audit trail: /admin is local-only (no
-- deployed login), so this isn't gating access, it's just "who did what"
-- — each admin types their name/email once per session in the UI, it's
-- stored per action, not tied to a real auth identity.

create type ad_placement as enum (
  'sim_ingame',           -- AdUnit variant: mobile-bar / desktop-rail / desktop-inline
  'sim_png_export',       -- share-card route.tsx soft credit footer
  'homes_pdf_printout',   -- new (Q12) — generateBrandReportPdf.ts etc.
  'engine_pdf_credit',    -- generic Viability/Risk/Funding PDF, drawSponsorCredit (last page, text)
  'engine_pdf_banner'     -- generic Viability/Risk/Funding PDF, drawAdBannerStrip (every page)
);

create type ad_purchase_status as enum ('pending', 'paid', 'failed', 'refunded');

-- ── advertisers ──────────────────────────────────────────────────────────
create table if not exists public.advertisers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_whatsapp text,
  contact_email text,
  -- Nullable FK reserved for the future self-serve migration (Q7) — an
  -- advertiser who signs up directly gets a user_id, an admin-added one
  -- (today's only path) doesn't.
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ── ad_creatives ─────────────────────────────────────────────────────────
create table if not exists public.ad_creatives (
  -- Stable, human-assigned id (e.g. "homes-pdf-eazybuild-01"), NOT a
  -- gen_random_uuid() default — this is exactly the key
  -- scripts/sync-ads-to-db.mjs upserts on, and what an admin sees/edits
  -- in the JSON/admin UI. See ads.json's own header comment.
  id text primary key,
  placement ad_placement not null,
  advertiser_id uuid references public.advertisers(id) on delete set null,
  image_url text,
  click_url text not null,
  advertiser_name text,
  copy_text text, -- for text-only placements (engine_pdf_credit, engine_pdf_banner, sim_png_export)
  -- Relative weight, integer 1-10 inclusive, same convention as every
  -- other weighted pool in this codebase (promoImages.ts etc.) —
  -- enforced by the check constraint below, not just app-level.
  weight smallint not null default 5 check (weight between 1 and 10),
  active boolean not null default false, -- Q10: manual activation only, never auto-true
  activated_at timestamptz, -- set when active flips true; drives the 30-day auto-expiry below
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ad_creatives_placement_active_idx
  on public.ad_creatives (placement, active);

-- Q11: "active" alone isn't enough to know if a creative should serve —
-- it also has to be within 30 days of activation. Centralized here so
-- every read path (API route, admin page) agrees on the same rule
-- instead of each re-deriving "now() - activated_at < 30 days" itself.
create or replace function public.ad_creative_is_live(c public.ad_creatives)
returns boolean
language sql
stable
as $$
  select c.active
    and c.activated_at is not null
    and c.activated_at > (now() - interval '30 days');
$$;

-- ── ad_purchases ─────────────────────────────────────────────────────────
create table if not exists public.ad_purchases (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references public.advertisers(id) on delete restrict,
  -- Nullable: a purchase can exist before a creative is built/attached
  -- (Q10 — payment and activation are separate steps).
  ad_creative_id text references public.ad_creatives(id) on delete set null,
  placement ad_placement not null,
  slots integer not null default 1 check (slots >= 1),
  amount_ngn integer not null, -- kobo/naira convention matches TIER_AMOUNTS_NGN (whole naira, see tierPricing.ts)
  paystack_reference text not null unique,
  status ad_purchase_status not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists ad_purchases_advertiser_idx on public.ad_purchases (advertiser_id);
create index if not exists ad_purchases_placement_idx on public.ad_purchases (placement);

-- Q9: enforce the rate card's "10 slots per channel" cap at the DB
-- level, not just a sales-side rule nobody codes against. Counts PAID,
-- non-refunded slots per placement; a pending/failed/refunded purchase
-- doesn't consume inventory.
create or replace function public.ad_slots_sold(p_placement ad_placement)
returns integer
language sql
stable
as $$
  select coalesce(sum(slots), 0)::integer
  from public.ad_purchases
  where placement = p_placement and status = 'paid';
$$;

create or replace function public.ad_purchases_enforce_slot_cap()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'paid' and (old is null or old.status is distinct from 'paid') then
    if public.ad_slots_sold(new.placement) + new.slots > 10 then
      raise exception 'ad_purchases: placement % is sold out (10 slot cap)', new.placement;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ad_purchases_slot_cap on public.ad_purchases;
create trigger ad_purchases_slot_cap
  before insert or update on public.ad_purchases
  for each row execute function public.ad_purchases_enforce_slot_cap();

-- ── ad_impressions ───────────────────────────────────────────────────────
-- Q6: counts only, admin-page display only — no analytics UI/exports
-- beyond that for this pass. One row per impression/click event rather
-- than a running counter column, so this can be aggregated by day/
-- placement/creative later without having modeled that up front.
create table if not exists public.ad_impressions (
  id bigint generated always as identity primary key,
  ad_creative_id text not null references public.ad_creatives(id) on delete cascade,
  kind text not null check (kind in ('impression', 'click')),
  occurred_at timestamptz not null default now()
);

create index if not exists ad_impressions_creative_idx on public.ad_impressions (ad_creative_id, kind, occurred_at);

-- ── admin_action_log ─────────────────────────────────────────────────────
-- Q15: /admin is local-only, this is an audit trail not an access
-- control — admin_name is free-text typed once in the UI, not tied to a
-- real auth identity (no such system exists for /admin yet, same
-- posture as admin-auth.ts's shared-secret note).
create table if not exists public.admin_action_log (
  id bigint generated always as identity primary key,
  admin_name text not null,
  action text not null, -- e.g. "ad_creative.activate", "ad_creative.update", "ad_purchase.refund"
  target_id text,
  detail jsonb,
  occurred_at timestamptz not null default now()
);

alter table public.advertisers enable row level security;
alter table public.ad_creatives enable row level security;
alter table public.ad_purchases enable row level security;
alter table public.ad_impressions enable row level security;
alter table public.admin_action_log enable row level security;

-- All access to these tables goes through service-role server code
-- (API routes, the sync script, the webhook) — same posture as
-- entitlements — so no public/anon policies are added here on purpose.
