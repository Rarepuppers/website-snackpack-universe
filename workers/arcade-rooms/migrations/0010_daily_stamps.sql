CREATE TABLE arcade_daily (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 game TEXT NOT NULL, day TEXT NOT NULL,
 PRIMARY KEY(user_id,day,game)
);
CREATE INDEX arcade_stamps_expiry ON arcade_daily(day);
-- Counts only. No stable player, room or device identifiers.
CREATE TABLE night_counts (
 day TEXT NOT NULL, game INTEGER NOT NULL, event TEXT NOT NULL, total INTEGER DEFAULT 0,
 PRIMARY KEY(day,game,event)
);
