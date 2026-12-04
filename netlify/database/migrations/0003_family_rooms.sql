ALTER TABLE arena_races ADD COLUMN extra_ms bigint NOT NULL DEFAULT 0;
CREATE TABLE family_rooms (
 id text PRIMARY KEY, revision integer NOT NULL DEFAULT 0, purge_at bigint NOT NULL, data text NOT NULL
);
CREATE INDEX family_expiry ON family_rooms(purge_at);
CREATE TABLE family_members (
 owner text NOT NULL, room text NOT NULL REFERENCES family_rooms(id) ON DELETE CASCADE,
 PRIMARY KEY(owner,room)
);
CREATE INDEX family_room_members ON family_members(room);
