-- Slot one remains readable by existing clients. Deletion cascades through all five.
CREATE TABLE keeping_slots (
 user_id TEXT NOT NULL REFERENCES keeping_saves(user_id) ON DELETE CASCADE,
 slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 5),
 label INTEGER, snapshot TEXT, previous TEXT, updated INTEGER,
 PRIMARY KEY(user_id,slot)
);
INSERT INTO keeping_slots(user_id,slot,snapshot,updated)
 SELECT user_id,1,snapshot,updated FROM keeping_saves WHERE snapshot IS NOT NULL;
-- An outer UPSERT can override OR IGNORE in the legacy trigger. Use explicit deduplication.
DROP TRIGGER keeping_finish;
CREATE TRIGGER keeping_finish AFTER UPDATE OF snapshot ON keeping_saves
WHEN NEW.snapshot IS NOT OLD.snapshot
BEGIN
 INSERT INTO keeping_results(user_id,run_id,setup,challenge,score,win_week)
 SELECT NEW.user_id,json_extract(NEW.snapshot,'$.runId'),json_extract(NEW.snapshot,'$.result.setup'),
 json_extract(NEW.snapshot,'$.result.challenge'),json_extract(NEW.snapshot,'$.result.score'),
 json_extract(NEW.snapshot,'$.result.winWeek') WHERE json_extract(NEW.snapshot,'$.result') IS NOT NULL
 ON CONFLICT(user_id,run_id) DO NOTHING;
 -- Mirror an older worker write during rollout. A slot-originated write already matches.
 INSERT INTO keeping_slots(user_id,slot,snapshot,updated)
 SELECT NEW.user_id,1,NEW.snapshot,NEW.updated
 WHERE NEW.snapshot IS NOT (SELECT snapshot FROM keeping_slots WHERE user_id=NEW.user_id AND slot=1)
 ON CONFLICT(user_id,slot) DO UPDATE SET previous=keeping_slots.snapshot,snapshot=excluded.snapshot,updated=excluded.updated;
END;
CREATE TRIGGER keeping_slot_insert AFTER INSERT ON keeping_slots BEGIN
 UPDATE keeping_saves SET revision=revision+1, updated=NEW.updated,
 snapshot=CASE WHEN NEW.slot=1 THEN NEW.snapshot ELSE snapshot END WHERE user_id=NEW.user_id;
 INSERT INTO keeping_results(user_id,run_id,setup,challenge,score,win_week)
 SELECT NEW.user_id,json_extract(NEW.snapshot,'$.runId'),json_extract(NEW.snapshot,'$.result.setup'),
 json_extract(NEW.snapshot,'$.result.challenge'),json_extract(NEW.snapshot,'$.result.score'),
 json_extract(NEW.snapshot,'$.result.winWeek') WHERE json_extract(NEW.snapshot,'$.result') IS NOT NULL ON CONFLICT(user_id,run_id) DO NOTHING;
END;
CREATE TRIGGER keeping_slot_update AFTER UPDATE ON keeping_slots BEGIN
 UPDATE keeping_saves SET revision=revision+1, updated=NEW.updated,
 snapshot=CASE WHEN NEW.slot=1 THEN NEW.snapshot ELSE snapshot END WHERE user_id=NEW.user_id;
 INSERT INTO keeping_results(user_id,run_id,setup,challenge,score,win_week)
 SELECT NEW.user_id,json_extract(NEW.snapshot,'$.runId'),json_extract(NEW.snapshot,'$.result.setup'),
 json_extract(NEW.snapshot,'$.result.challenge'),json_extract(NEW.snapshot,'$.result.score'),
 json_extract(NEW.snapshot,'$.result.winWeek') WHERE json_extract(NEW.snapshot,'$.result') IS NOT NULL ON CONFLICT(user_id,run_id) DO NOTHING;
END;
