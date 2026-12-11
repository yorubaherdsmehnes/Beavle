-- Same gap as game_careers: 20260726000007 created a select policy for
-- game_economy but never granted the underlying table privilege, so
-- gameStorageGet("economy"/"currentMarketCycle" style reads, shared=true)
-- would 42501 for the same reason NCID's autosave did.

grant select on game_economy to authenticated;
