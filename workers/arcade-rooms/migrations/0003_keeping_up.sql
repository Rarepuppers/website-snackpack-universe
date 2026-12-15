-- A revision belongs to one generation. Deleting it invalidates all open previews.
CREATE TABLE keeping_saves (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  generation TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  snapshot TEXT,
  updated INTEGER
);
CREATE TABLE keeping_results (
  user_id TEXT NOT NULL REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
  run_id TEXT NOT NULL,
  setup TEXT NOT NULL,
  challenge TEXT,
  score REAL NOT NULL,
  win_week INTEGER,
  PRIMARY KEY(user_id,run_id)
);
-- Commit the first result once, atomically with a successful conditional save.
CREATE TRIGGER keeping_finish AFTER UPDATE OF snapshot ON keeping_saves
WHEN json_extract(NEW.snapshot,'$.result') IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO keeping_results(user_id,run_id,setup,challenge,score,win_week)
  VALUES(NEW.user_id,json_extract(NEW.snapshot,'$.runId'),json_extract(NEW.snapshot,'$.result.setup'),
         json_extract(NEW.snapshot,'$.result.challenge'),json_extract(NEW.snapshot,'$.result.score'),
         json_extract(NEW.snapshot,'$.result.winWeek'));
END;
