CREATE TABLE practice_sessions (
  owner text NOT NULL, id uuid NOT NULL, finished bigint NOT NULL, data text NOT NULL,
  PRIMARY KEY (owner, id)
);
CREATE INDEX practice_recent ON practice_sessions (owner, finished DESC, id DESC);
CREATE TABLE stage_changes (
  owner text NOT NULL, id uuid NOT NULL, at bigint NOT NULL, level smallint NOT NULL, reason text NOT NULL,
  PRIMARY KEY (owner, id)
);
CREATE TABLE lesson_journal (
  owner text NOT NULL, lesson text NOT NULL, pick smallint, note text NOT NULL DEFAULT '',
  PRIMARY KEY (owner, lesson)
);
CREATE TABLE arena_players (owner text PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL);
CREATE TABLE arena_friends (
  low text NOT NULL REFERENCES arena_players(owner), high text NOT NULL REFERENCES arena_players(owner),
  sender text NOT NULL, status text NOT NULL, PRIMARY KEY (low, high)
);
CREATE INDEX friends_by_high ON arena_friends (high);
CREATE TABLE arena_duels (
  id text PRIMARY KEY, creator text NOT NULL REFERENCES arena_players(owner), opponent text NOT NULL REFERENCES arena_players(owner),
  level smallint NOT NULL, seed text NOT NULL, created bigint NOT NULL,
  first text NOT NULL DEFAULT '[]', second text NOT NULL DEFAULT '[]'
);
CREATE UNIQUE INDEX one_open_match_per_pair ON arena_duels
  (least(creator, opponent), greatest(creator, opponent))
  WHERE jsonb_array_length(first::jsonb) < 8 OR jsonb_array_length(second::jsonb) < 8;
CREATE INDEX duels_by_creator ON arena_duels (creator, created DESC);
CREATE INDEX duels_by_opponent ON arena_duels (opponent, created DESC);
