-- marketer_invite_requests / marketer_invites: the invite-only prospect
-- pipeline. A prospect submits interest (POST /api/marketer/interest),
-- you get an email with Approve/Reject links (sendApprovalAlert.ts),
-- and approving mints a 24h signup token for them (sendProspectInvite.ts)
-- that redeems into the *existing* self-serve marketer flow
-- (marketers/pending, /api/marketer/sign, see 20260724000003).
--
-- Deliberately separate from `marketers`: a row here does not mean
-- someone is a marketer yet, only that they asked and were vetted. The
-- `marketers` row only ever gets created when the invite is redeemed
-- and the Letter of Engagement is signed, same as today.
--
-- Same trust boundary as referrals/commissions/rate_limit_hits: no
-- policies for anon/authenticated at all. RLS denies everything by
-- default once enabled with no matching policy, so these tables are
-- invisible to the browser and reachable only via the service-role
-- client the new API routes use.

create table if not exists marketer_invite_requests (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  note        text,
  status      text not null default 'pending'
                check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);

alter table marketer_invite_requests enable row level security;

-- No insert/select/update/delete policy for anon/authenticated, on
-- purpose. The intake route (POST /api/marketer/interest) writes with
-- the service-role client; the approve/reject routes read and update
-- the same way. A prospect never queries their own request row directly
--, they only ever learn the outcome via the email they receive.

create index if not exists marketer_invite_requests_status_idx
  on marketer_invite_requests (status);

-- One invite per approved request, holding the redemption token that
-- was emailed to the prospect. token_hash, never the raw token, is
-- stored, same reasoning as any password/reset-token table: a DB leak
-- shouldn't hand out usable tokens. signedToken.ts verifies the raw
-- token against the HMAC signature it carries and the caller re-derives
-- the hash to look this row up, so the plaintext token is never
-- persisted anywhere.
create table if not exists marketer_invites (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references marketer_invite_requests (id) on delete cascade,
  email       text not null,
  token_hash  text not null,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

alter table marketer_invites enable row level security;

-- No policies for anon/authenticated, same reasoning as above. Redeem
-- (POST /api/marketer/invite/redeem) and validate both run server-side
-- with the service-role client; the token itself (not a DB row) is what
-- the browser holds and presents.

create index if not exists marketer_invites_token_hash_idx
  on marketer_invites (token_hash);

create index if not exists marketer_invites_request_id_idx
  on marketer_invites (request_id);