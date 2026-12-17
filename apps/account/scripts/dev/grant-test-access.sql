-- Test access without paying. Sign in once first, then run in the Supabase SQL Editor.
-- Change the email. Gives all six modules for 30 days.
insert into public.subscriptions (user_id, suite_id, status, current_period_start, current_period_end, provider)
select id, 'developers', 'active', now(), now() + interval '30 days', 'comp'
from auth.users
where email = 'you@example.com';
