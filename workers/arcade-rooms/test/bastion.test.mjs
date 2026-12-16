import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { bastion } from "../src/bastion.js";

test("Last Bastion checks revisions, isolates accounts, preserves backups and cascades deletion", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('a'),('b');");
  sql.exec(readFileSync(new URL("../migrations/0008_bastion.sql", import.meta.url), "utf8"));
  const db = {
    prepare: (query) => ({
      bind: (...args) => ({
        first: async () => sql.prepare(query).get(...args),
        run: async () => ({ meta: sql.prepare(query).run(...args) }),
      }),
    }),
  };
  const call = (input, id = "a") => bastion(db, { id }, input, (data, status = 200) => ({ ...data, status }));
  const read = { action: "read" };
  const snapshot = {
    version: 17,
    progress: { runsFinished: 2, victories: 1 },
    expedition: null,
    runHistory: [],
  };
  const first = { action: "write", revision: null, snapshot };
  assert.equal((await call({ ...first, snapshot: { ...snapshot, settings: {} } })).status, 400);
  assert.equal((await call({ ...first, snapshot: { ...snapshot, version: 18 } })).status, 400);
  const { revision } = await call(first);
  assert.ok(revision);
  assert.equal((await call(first)).status, 409);
  assert.equal((await call(read, "b")).snapshot, null);
  const next = await call({
    ...first,
    revision,
    snapshot: { ...snapshot, progress: { runsFinished: 3, victories: 2 } },
  });
  assert.deepEqual((await call(read)).previous, snapshot);
  assert.equal((await call({ ...first, revision })).status, 409);
  assert.equal((await call({ action: "delete", revision })).status, 409);
  assert.equal((await call({ action: "delete", revision: next.revision })).deleted, true);
  await call(first);
  sql.exec("DELETE FROM users WHERE id='a'");
  assert.equal((await call(read)).snapshot, null);
  sql.close();
});
