-- A private two-seat backup and a separate invitation-only table per player.
CREATE TABLE keeping_matches (
 user_id TEXT PRIMARY KEY REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 revision INTEGER NOT NULL DEFAULT 0, data TEXT, updated INTEGER
);
CREATE TABLE keeping_rooms (
 id TEXT PRIMARY KEY, code TEXT UNIQUE, revision INTEGER NOT NULL DEFAULT 0,
 host TEXT NOT NULL UNIQUE REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 guest TEXT UNIQUE REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 data TEXT NOT NULL, updated INTEGER NOT NULL, CHECK (host <> guest)
);
