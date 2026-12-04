import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";

export const sessions = sqliteTable(
  "practice_sessions",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    finished: integer("finished").notNull(),
    data: text("data").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    index("sessions_by_date").on(t.owner, t.finished),
  ],
);

export const stageChanges = sqliteTable(
  "stage_changes",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    level: integer("level").notNull(),
    at: integer("at").notNull(),
    reason: text("reason").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    index("stages_by_owner_date").on(t.owner, t.at),
  ],
);

export const players = sqliteTable("arena_players", {
  owner: text("owner").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});
export const friendships = sqliteTable(
  "arena_friends",
  {
    low: text("low").notNull(),
    high: text("high").notNull(),
    sender: text("sender").notNull(),
    status: text("status").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.low, t.high] }),
    index("friends_by_high").on(t.high),
  ],
);
export const duels = sqliteTable(
  "arena_duels",
  {
    id: text("id").primaryKey(),
    creator: text("creator").notNull(),
    opponent: text("opponent").notNull(),
    seed: text("seed").notNull(),
    level: integer("level").notNull(),
    created: integer("created").notNull(),
    first: text("first").notNull().default("[]"),
    second: text("second").notNull().default("[]"),
  },
  (t) => [
    index("duels_by_creator").on(t.creator, t.created),
    index("duels_by_opponent").on(t.opponent, t.created),
  ],
);
export const lessonJournal = sqliteTable(
  "lesson_journal",
  {
    owner: text("owner").notNull(),
    lesson: text("lesson").notNull(),
    pick: integer("pick"),
    note: text("note").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.owner, t.lesson] })],
);

export const races = sqliteTable(
  "arena_races",
  {
    id: text("id").primaryKey(),
    creator: text("creator").notNull(),
    opponent: text("opponent").notNull(),
    mode: text("mode").notNull(),
    level: integer("level").notNull(),
    seconds: integer("seconds").notNull(),
    seed: text("seed").notNull(),
    created: integer("created").notNull(),
    active: text("active").unique(),
    recorded: integer("recorded").notNull().default(0),
    extra_ms: integer("extra_ms").notNull().default(0),
    first_start: integer("first_start"),
    second_start: integer("second_start"),
    first: text("first").notNull().default("[]"),
    second: text("second").notNull().default("[]"),
  },
  (t) => [
    index("races_by_creator").on(t.creator, t.created),
    index("races_by_opponent").on(t.opponent, t.created),
  ],
);

export const familyRooms = sqliteTable(
  "family_rooms",
  {
    id: text("id").primaryKey(),
    revision: integer("revision").notNull().default(0),
    purge_at: integer("purge_at").notNull(),
    data: text("data").notNull(),
  },
  (t) => [index("family_expiry").on(t.purge_at)],
);
export const familyMembers = sqliteTable(
  "family_members",
  {
    owner: text("owner").notNull(),
    room: text("room")
      .notNull()
      .references(() => familyRooms.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.room] }),
    index("family_room_members").on(t.room),
  ],
);
