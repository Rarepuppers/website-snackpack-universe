-- Additive. Existing stats remain readable without a backfill.
CREATE TABLE arcade_library (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item TEXT NOT NULL, value TEXT NOT NULL, rev INTEGER NOT NULL,
 PRIMARY KEY(user_id,item)
);
CREATE TABLE arcade_turns (
 id TEXT PRIMARY KEY, g INTEGER NOT NULL,
 first TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 second TEXT REFERENCES users(id) ON DELETE CASCADE,
 invite TEXT UNIQUE, expires INTEGER NOT NULL, due INTEGER NOT NULL,
 rev INTEGER NOT NULL DEFAULT 0, engine INTEGER NOT NULL DEFAULT 1,
 state TEXT NOT NULL, finished INTEGER NOT NULL DEFAULT 0, nonce TEXT
);
CREATE INDEX turns_first ON arcade_turns(first,finished);
CREATE INDEX turns_second ON arcade_turns(second,finished);
CREATE INDEX turns_expire ON arcade_turns(expires);
CREATE TABLE arcade_seats (
 ticket TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL
);
CREATE INDEX arcade_ticket_time ON arcade_seats(expires);
CREATE TABLE arcade_results (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 match_id TEXT NOT NULL, game TEXT NOT NULL, outcome TEXT NOT NULL, at INTEGER NOT NULL,
 PRIMARY KEY(user_id,match_id)
);
CREATE INDEX arcade_result_time ON arcade_results(at);
CREATE TABLE arcade_totals (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 game TEXT NOT NULL, finishes INTEGER DEFAULT 0, draws INTEGER DEFAULT 0,
 cooperative INTEGER DEFAULT 0, victories INTEGER DEFAULT 0,
 PRIMARY KEY(user_id,game)
);
CREATE TRIGGER arcade_tally AFTER INSERT ON arcade_results BEGIN
 INSERT INTO arcade_totals(user_id,game,finishes,draws,cooperative,victories)
 VALUES(NEW.user_id,NEW.game,1,NEW.outcome='draw',NEW.outcome='team',NEW.outcome='win')
 ON CONFLICT(user_id,game) DO UPDATE SET finishes=finishes+1,draws=draws+excluded.draws,
 cooperative=cooperative+excluded.cooperative,victories=victories+excluded.victories;
 INSERT INTO stats(user_id,game,starts,wins,last_start,last_win)
 VALUES(NEW.user_id,NEW.game,1,NEW.outcome IN ('win','team'),NEW.at,CASE WHEN NEW.outcome IN ('win','team') THEN NEW.at ELSE 0 END)
 ON CONFLICT(user_id,game) DO UPDATE SET starts=starts+1,wins=wins+excluded.wins,last_start=NEW.at,last_win=max(last_win,excluded.last_win);
END;
CREATE TABLE arcade_blocks (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(user_id,sender)
);
