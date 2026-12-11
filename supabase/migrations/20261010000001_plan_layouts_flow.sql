-- 20261010000001_plan_layouts_flow.sql
--
-- Mobile saves keep the House and Shape choices and the view they were
-- made in, so a saved project reopens on the right step.
--   flow: { beds, build, shape } as in PlanSession.flow
--   view: 'mobile' | 'desktop'

ALTER TABLE plan_layouts
  ADD COLUMN IF NOT EXISTS flow jsonb,
  ADD COLUMN IF NOT EXISTS view text;

ALTER TABLE plan_layouts
  DROP CONSTRAINT IF EXISTS plan_layouts_view_check;

ALTER TABLE plan_layouts
  ADD CONSTRAINT plan_layouts_view_check
  CHECK (view IS NULL OR view IN ('mobile', 'desktop'));
