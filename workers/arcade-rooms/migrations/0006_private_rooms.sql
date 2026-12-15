-- Persistent membership is separate from live connections and solo saves.
CREATE TABLE private_rooms (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL CHECK (game IN ('thirteen','atlas')),
  host TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL DEFAULT 0,
  expires INTEGER NOT NULL,
  state TEXT,
  version INTEGER NOT NULL DEFAULT 0,
  locked INTEGER NOT NULL DEFAULT 0,
  timed INTEGER NOT NULL DEFAULT 0,
  due INTEGER,
  winner INTEGER,
  modified INTEGER,
  allow_guests INTEGER NOT NULL DEFAULT 0,
  invite_hash TEXT UNIQUE,
  invite_until INTEGER,
  CHECK ((invite_hash IS NULL) = (invite_until IS NULL))
);
CREATE INDEX private_rooms_by_host ON private_rooms(host, game, expires);
CREATE INDEX private_rooms_expiry ON private_rooms(expires);

CREATE TABLE private_members (
  room TEXT NOT NULL REFERENCES private_rooms(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat BETWEEN 0 AND 7),
  guest_hash TEXT,
  controller TEXT,
  seen INTEGER,
  CHECK ((guest_hash IS NULL) <> (user_id IS NULL)),
  UNIQUE (room,guest_hash),
  UNIQUE (room,user_id),
  UNIQUE (room, seat)
);
CREATE INDEX private_members_by_user ON private_members(user_id);

CREATE TRIGGER private_owner AFTER INSERT ON private_rooms
BEGIN
  INSERT INTO private_members(room,user_id,seat) VALUES (NEW.id,NEW.host,0);
END;
CREATE TRIGGER private_joined AFTER INSERT ON private_members
BEGIN
  UPDATE private_rooms SET revision=revision+1, state=CASE WHEN locked=0 THEN NULL ELSE state END WHERE id=NEW.room;
END;
CREATE TRIGGER private_left AFTER DELETE ON private_members
BEGIN
  UPDATE private_rooms SET revision=revision+1, state=CASE WHEN locked=0 THEN NULL ELSE state END WHERE id=OLD.room;
END;

CREATE INDEX private_due ON private_rooms(due) WHERE due IS NOT NULL;
CREATE TABLE private_live (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  room TEXT NOT NULL REFERENCES private_rooms(id) ON DELETE CASCADE
);
CREATE TRIGGER private_timer AFTER UPDATE OF timed ON private_rooms
WHEN NEW.timed <> OLD.timed
BEGIN
  DELETE FROM private_live WHERE room=NEW.id;
  INSERT INTO private_live(user_id,room)
    SELECT user_id,room FROM private_members WHERE room=NEW.id AND user_id IS NOT NULL AND NEW.timed=1;
END;

CREATE TABLE thirteen_backups (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  generation TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  data TEXT, updated INTEGER
);

CREATE TRIGGER private_win AFTER UPDATE OF version ON private_rooms
WHEN NEW.game='thirteen' AND NEW.winner IS NOT NULL
BEGIN
  UPDATE users SET online_wins=online_wins+1 WHERE id=(
    SELECT user_id FROM private_members WHERE room=NEW.id AND seat=NEW.winner);
  INSERT INTO stats(user_id,game,wins,last_win)
    SELECT user_id,'thirteen',1,NEW.modified FROM private_members
    WHERE room=NEW.id AND seat=NEW.winner AND user_id IS NOT NULL
    ON CONFLICT(user_id,game) DO UPDATE SET wins=wins+1,last_win=excluded.last_win;
END;

-- A retained summary contains no hands, answers, nicknames or invitations.
CREATE TABLE private_results (
  room TEXT NOT NULL REFERENCES private_rooms(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  finished INTEGER NOT NULL,
  summary TEXT NOT NULL,
  PRIMARY KEY(room,version)
);
CREATE INDEX private_results_expiry ON private_results(finished);
CREATE TRIGGER private_result AFTER UPDATE OF locked ON private_rooms
WHEN OLD.locked=1 AND NEW.locked=0
BEGIN
  INSERT INTO private_results(room,version,finished,summary)
    VALUES(NEW.id,NEW.version,NEW.modified,json_extract(NEW.state,'$.summary'));
  DELETE FROM private_results WHERE room=NEW.id AND version NOT IN
    (SELECT version FROM private_results WHERE room=NEW.id ORDER BY version DESC LIMIT 20);
END;
