-- Rollback for 20261101000004_seed_catalog.sql (NOT auto-applied).

delete from public.suite_modules
where suite_id in ('eazybuild', 'diaspora', 'developers');

delete from public.suites
where id in ('eazybuild', 'diaspora', 'developers');

delete from public.modules
where id in ('idraw', 'estimos', 'loc8d', 'waves', 'siteos', 'orbitos');
