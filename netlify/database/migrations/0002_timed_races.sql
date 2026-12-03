CREATE TABLE arena_races (
  id text PRIMARY KEY,
  creator text NOT NULL REFERENCES arena_players(owner),
  opponent text NOT NULL REFERENCES arena_players(owner),
  mode text NOT NULL CHECK (mode IN ('live', 'timed')),
  level smallint NOT NULL CHECK (level BETWEEN 1 AND 6),
  seconds smallint NOT NULL CHECK (seconds IN (30, 60, 120)),
  seed text NOT NULL,
  created bigint NOT NULL,
  active text UNIQUE,
  recorded smallint NOT NULL DEFAULT 0,
  first_start bigint,
  second_start bigint,
  first text NOT NULL DEFAULT '[]',
  second text NOT NULL DEFAULT '[]'
);
CREATE INDEX races_by_creator ON arena_races (creator, created DESC);
CREATE INDEX races_by_opponent ON arena_races (opponent, created DESC);
