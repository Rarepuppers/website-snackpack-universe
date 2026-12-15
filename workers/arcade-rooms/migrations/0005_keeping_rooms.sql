-- D1 applies the migration atomically. Preserve IDs, invitations, revisions,
-- both seats and every replay while replacing the one-seat unique indexes.
CREATE TABLE keeping_rooms_next (
 id TEXT PRIMARY KEY, code TEXT UNIQUE, revision INTEGER NOT NULL DEFAULT 0,
 host TEXT NOT NULL REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 guest TEXT REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 data TEXT NOT NULL, updated INTEGER NOT NULL, CHECK (host <> guest)
);
INSERT INTO keeping_rooms_next(id,code,revision,host,guest,data,updated)
 SELECT id,code,revision,host,guest,data,updated FROM keeping_rooms;
DROP TABLE keeping_rooms;
ALTER TABLE keeping_rooms_next RENAME TO keeping_rooms;
CREATE INDEX keeping_rooms_host ON keeping_rooms(host);
CREATE INDEX keeping_rooms_guest ON keeping_rooms(guest);
