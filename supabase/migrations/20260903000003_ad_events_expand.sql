-- supabase/migrations/20260905000000_ad_events_expand.sql
--
-- Expands ad_impressions from "one row: creative_id + kind + timestamp"
-- into a much richer per-event table, per a direct ask to capture "a lot
-- a lot" of internal-optimization signal (device, browser, geo,
-- referrer, session, page context, timing/viewability, click position)
-- without yet knowing exactly which of it will turn out to matter.
--
-- Design approach: real, indexed columns for anything likely to be
-- filtered/grouped on later (placement, device_type, country, referrer
-- host, session/anon id, kind, occurred_at) + one `meta jsonb` catch-all
-- for longer-tail or speculative fields (connection type, exact UA
-- string, scroll depth, click coordinates, timing breakdowns, etc.) so
-- future additions don't force a migration every time. Table is kept
-- (not renamed) since two live routes already insert/reference
-- "ad_impressions" -- see [placement]/route.ts and click/[id]/route.ts,
-- both updated alongside this migration to populate the new columns.
--
-- Nothing here changes RLS posture: still service-role-only, no anon
-- policies (same note as the original ads_system migration).

alter table public.ad_impressions
  -- Denormalized off ad_creatives so placement-level rollups survive a
  -- creative being edited/archived/deleted later, and don't require a
  -- join for the most common grouping dimension.
  add column if not exists placement ad_placement,

  -- ── identity / continuity (cookie-based, see adEventServerContext.ts) ──
  -- anon_id: long-lived (1yr) device-scoped id, persists across sessions.
  -- session_id: short-lived (30min-ish, refreshed per request) id, so a
  -- single visit's impressions/clicks can be grouped without needing
  -- anon_id to double as both "this device" and "this visit".
  add column if not exists anon_id uuid,
  add column if not exists session_id uuid,
  -- Signed-in user at time of event, if any -- nullable, most ad
  -- surfaces are reachable signed-out.
  add column if not exists user_id uuid references auth.users(id) on delete set null,

  -- ── request-derived (server-side, no client JS required — works for
  -- PDF/PNG export click-throughs same as in-app ones) ──────────────────
  add column if not exists user_agent text,
  add column if not exists device_type text check (device_type in ('mobile', 'tablet', 'desktop', 'bot', 'unknown')),
  add column if not exists browser text,
  add column if not exists browser_version text,
  add column if not exists os text,
  add column if not exists os_version text,
  add column if not exists is_bot boolean not null default false,
  add column if not exists referrer_url text,
  add column if not exists referrer_host text,
  add column if not exists page_path text,
  add column if not exists language text,
  -- Geo, sourced from platform edge headers (Vercel's x-vercel-ip-*) when
  -- present -- best-effort, null in local dev / other hosts.
  add column if not exists country text,
  add column if not exists region text,
  add column if not exists city text,

  -- ── creative-selection context (server already knows this at insert
  -- time, costs nothing extra to capture) ────────────────────────────────
  add column if not exists creative_weight_at_serve smallint,
  add column if not exists excluded_creative_id text,
  add column if not exists select_latency_ms integer,

  -- ── client-reported (optional query params from the browser fetch/
  -- click, see adClientContext.ts -- null wherever the caller has no JS,
  -- e.g. a PDF reader following a printed link) ──────────────────────────
  add column if not exists viewport_w smallint,
  add column if not exists viewport_h smallint,
  add column if not exists dpr numeric(3,2),
  add column if not exists timezone text,
  add column if not exists connection_type text,
  add column if not exists client_referrer text,
  add column if not exists time_since_load_ms integer,
  add column if not exists scroll_depth_pct smallint,
  add column if not exists click_x smallint,
  add column if not exists click_y smallint,

  -- Catch-all for anything not worth a dedicated column yet.
  add column if not exists meta jsonb not null default '{}'::jsonb;

-- Backfill placement on any pre-existing rows from their creative, best
-- effort -- a creative that's since been deleted just leaves it null.
update public.ad_impressions ai
set placement = ac.placement
from public.ad_creatives ac
where ai.ad_creative_id = ac.id and ai.placement is null;

create index if not exists ad_impressions_placement_kind_idx
  on public.ad_impressions (placement, kind, occurred_at);
create index if not exists ad_impressions_device_type_idx
  on public.ad_impressions (device_type);
create index if not exists ad_impressions_country_idx
  on public.ad_impressions (country);
create index if not exists ad_impressions_referrer_host_idx
  on public.ad_impressions (referrer_host);
create index if not exists ad_impressions_session_idx
  on public.ad_impressions (session_id);
create index if not exists ad_impressions_anon_idx
  on public.ad_impressions (anon_id);
create index if not exists ad_impressions_user_idx
  on public.ad_impressions (user_id) where user_id is not null;