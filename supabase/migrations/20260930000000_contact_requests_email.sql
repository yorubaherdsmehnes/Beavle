-- Reserve-a-place requests (payment unavailable) collect an email instead of
-- a phone number, so contact_requests needs an email column, and phone can no
-- longer be required. Safe to re-run.

alter table if exists contact_requests
  add column if not exists email text;

alter table if exists contact_requests
  alter column phone drop not null;
