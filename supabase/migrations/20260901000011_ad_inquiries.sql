-- advertiser_inquiries: lead intake for prospective advertisers, fed by
-- the public /advertise page (POST /api/ads/inquiry) and managed from
-- the "Advertiser inquiries" section of /admin/ads (GET/PATCH
-- /api/admin/ads/inquiries). Column names match what
-- src/app/admin/ads/page.tsx already reads (InquiryRow) and writes
-- (updateInquiry's PATCH body) -- that admin section was built ahead of
-- this table, this migration is what makes it actually work instead of
-- 500ing against a table that doesn't exist.
--
-- This is a LEAD, not a purchase or a signed ad_creatives row -- it
-- holds no entitlement or inventory reservation by itself. The
-- lifecycle (per the admin page's own copy: "new -> invoiced (send them
-- an invoice by hand) -> paid (then go create + activate the ad) ...
-- nothing here creates an ad automatically") is entirely manual:
-- `status` just tracks where a human is in that process, and a `paid`
-- inquiry doesn't itself become an ad_creatives/ad_purchases row --
-- someone does that by hand in the section above it on the same page.
--
-- `requested_placements` is a text[] rather than one row per placement,
-- an advertiser can tick multiple boxes on one submission. Loosely
-- validated (non-empty array of short strings) rather than a check
-- constraint against a fixed list, so adding a new placement to
-- adTypes.ts later never requires a migration here too.
--
-- Same trust boundary as marketer_invite_requests/referrals/
-- rate_limit_hits: no policies for anon/authenticated at all. RLS
-- denies everything by default once enabled with no matching policy,
-- so this table is invisible to the browser and reachable only via the
-- service-role client the intake route and the admin routes use.

create table if not exists advertiser_inquiries (
  id                     uuid primary key default gen_random_uuid(),
  business_name          text not null,
  contact_email          text not null,
  contact_whatsapp       text,
  ad_details             text not null,
  requested_placements   text[] not null default '{}',
  slots_requested        integer not null default 1
                           check (slots_requested >= 1),
  status                 text not null default 'new'
                           check (status in ('new', 'invoiced', 'paid', 'declined')),
  admin_notes            text,
  created_at             timestamptz not null default now(),
  decided_at             timestamptz
);

alter table advertiser_inquiries enable row level security;

-- No insert/select/update/delete policy for anon/authenticated, on
-- purpose. The public intake route (POST /api/ads/inquiry) writes with
-- the service-role client; the admin routes
-- (GET/PATCH /api/admin/ads/inquiries) read and update the same way. An
-- advertiser never queries their own inquiry row directly, they only
-- ever hear back via the invoice/follow-up sent by hand.

create index if not exists advertiser_inquiries_status_idx
  on advertiser_inquiries (status);

create index if not exists advertiser_inquiries_created_at_idx
  on advertiser_inquiries (created_at desc);