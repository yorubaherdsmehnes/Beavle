-- gameStorage.ts (get/set "ncidOverrides", shared=false) has always mapped
-- to a `ncid_overrides` column on game_careers, but 20260726000006 never
-- actually added that column, so every debounced NCID autosave has been
-- failing its upsert ("column ncid_overrides does not exist") since the
-- NCID Console migration into the simulator. Add it now, matching the
-- other per-user JSONB blobs on this table (career_state, active_project,
-- history): null until the player first overrides an indicator, at which
-- point NCIDProvider persists the full 180-indicator array here.

alter table game_careers
  add column if not exists ncid_overrides jsonb;
