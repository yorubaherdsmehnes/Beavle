-- 20260805120001_challenge_stakes_text.sql
--
-- QuESTT spec v1 §1b, custom stakes line ("Loser buys lunch") shown
-- in share-card copy. Text only, never enforced or settled, see spec's
-- explicit boundary against a "confirm lunch was paid" mechanic. Nullable:
-- attaching a stakes line is optional at challenge-creation time.

alter table challenges
  add column if not exists stakes_text text;

alter table challenges
  add constraint challenges_stakes_text_length
  check (stakes_text is null or char_length(stakes_text) <= 80);
