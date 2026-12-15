import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { keeping } from "../src/keeping.js";
const a = {
  v: 1,
  runId: "a".repeat(64),
  cityId: "fictional-five-districts",
  mode: "quick",
  difficulty: "striver",
  lifePlan: "balanced",
  seed: 1234,
  characterId: "casey-reed",
  actions: [],
  replayHash:
    "replay-sha256:0f978077b4e21c4486891e982cd4b2a3e53f5d75bfd53b1e6188a78cc1df963e",
};
const b = { ...a, runId: "b".repeat(64) };
const pair = { ai: false, seats: [a, b] };
const rest = { type: "rest", timeUnits: 4 },
  end = { type: "endWeek" };
function fixture() {
  const sql = new DatabaseSync(":memory:");
  for (const f of [
    "0001_profiles",
    "0002_atlas",
    "0003_keeping_up",
    "0004_keeping_matches",
    "0005_keeping_rooms","0007_solo_slots",
  ])
    sql.exec(
      readFileSync(
        new URL("../migrations/" + f + ".sql", import.meta.url),
        "utf8",
      ),
    );
  for (const id of ["a", "b", "c"])
    sql
      .prepare(
        "INSERT INTO users VALUES (?,?,'Jade','Tiger',0,'fox','welcome',0,0,0,0)",
      )
      .run(id, id);
  const db = {
    prepare: (q) => ({
      bind: (...v) => ({
        first: async () => sql.prepare(q).get(...v),
        all: async () => ({ results: sql.prepare(q).all(...v) }),
        run: async () => ({ meta: sql.prepare(q).run(...v) }),
      }),
    }),
  };
  const call = (id, op = "check", p = {}, data, code) =>
    keeping(
      db,
      { id, adj: "Jade", noun: "Tiger", num: 0 },
      {
        action: "matches",
        generation: p.generation,
        revision:
          op === "turn" || op === "close" ? p.room.revision : p.revision,
        snapshot: { op, data, code, roomId: p.room?.id, slot: p.slot },
      },
      (value, status = 200) => ({ ...value, status }),
    );
  return { sql, call };
}
test("private match backups cannot overwrite stale, mixed or foreign seats", async () => {
  const { sql, call } = fixture(),
    x = await call("a");
  assert.equal((await call("a", "backup", x, pair)).saved, true);
  assert.equal((await call("a", "backup", x, pair)).status, 409);
  await call("b");
  assert.equal((await call("b", "backup", x, pair)).status, 409);
  assert.equal((await call("b")).backup, null);
  const y = await call("a");
  assert.equal(y.backup.seats[0].seed, 1234);
  for (const patch of [
    { seed: 1 },
    {
      actions: [
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
        { type: "work", timeUnits: 12 },
      ],
    },
    {
      actions: Array(6).fill(end),
      result: { score: 99, winWeek: 6, challenge: null },
    },
  ])
    assert.equal(
      (
        await call("a", "backup", y, {
          ...pair,
          seats: [a, { ...b, ...patch }],
        })
      ).status,
      400,
    );
  assert.equal((await call("a", "clear", y)).saved, true);
  assert.equal((await call("a")).backup, null);
  sql.close();
});
test("online room hides unfinished moves, validates seats and accepts exactly one Friday at a time", async () => {
  const { sql, call } = fixture();
  const x = await call("a"),
    y = await call("b"),
    z = await call("c");
  assert.equal((await call("a", "create", x, pair)).saved, true);
  const { code } = (await call("a")).room;
  assert.equal((await call("a", "join", x, null, code)).status, 409);
  assert.equal((await call("b", "join", y, null, code)).saved, true);
  assert.equal((await call("c", "join", z, null, code)).status, 409);
  assert.equal((await call("b")).rooms.length, 1);
  const host = await call("a"),
    guest = await call("b");
  assert.equal(guest.room.code, null);
  assert.equal((await call("b", "turn", guest, b)).status, 409);
  assert.equal(
    (await call("a", "turn", host, { ...a, actions: [end, end] })).status,
    400,
  );
  assert.equal(
    (await call("a", "turn", host, { ...a, actions: [rest] })).saved,
    true,
  );
  assert.equal((await call("b")).room.data.seats[0].actions.length, 0);
  assert.equal((await call("a", "turn", host, a)).status, 409);
  assert.equal((await call("a", "turn", await call("a"), a)).status, 400);
  assert.equal(
    (await call("a", "turn", await call("a"), { ...a, actions: [rest, end] }))
      .saved,
    true,
  );
  const next = await call("b");
  assert.equal(next.room.active, 1);
  assert.equal(next.room.data.seats[0].actions.length, 0);
  assert.equal(
    (await call("b", "turn", next, { ...b, actions: [end] })).saved,
    true,
  );
  const round = await call("a");
  assert.equal(round.room.round, 1);
  assert.equal(round.room.active, 0);
  assert.equal(round.room.data.seats[1].actions.length, 1);
  assert.equal((await call("b", "close", guest)).status, 409);
  assert.equal((await call("b", "close", await call("b"))).saved, true);
  assert.equal((await call("a")).room, null);
  await call("a", "create", x, pair);
  await call("b", "join", y, null, (await call("a")).room.code);
  sql.exec("DELETE FROM users WHERE id='b'");
  assert.equal((await call("a")).room, null);
  sql.close();
});
test("preserves old room and enforces four combined seats, with independent turns and closure", async () => {
  const { sql, call } = fixture();
  const x = await call("a"),
    y = await call("b");
  const first = await call("a", "create", x, pair);
  assert.equal(
    (await call("b", "join", y, null, (await call("a")).room.code)).saved,
    true,
  );
  for (let i = 0; i < 3; i++)
    assert.equal((await call("b", "create", y, pair)).saved, true);
  assert.equal((await call("b", "create", y, pair)).status, 409);
  const entered = await call("b", "check", { room: { id: first.roomId } });
  assert.equal(entered.rooms.length, 4);
  assert.equal(entered.room.seat, 1);
  assert.equal(
    entered.rooms.filter((r) => "data" in r || "code" in r).length,
    0,
  );
  const z = await call("c");
  const other = await call("c", "create", z, pair);
  const code = (await call("c")).room.code;
  assert.equal((await call("b", "join", y, null, code)).status, 409);
  assert.equal(
    (await call("b", "check", { room: { id: other.roomId } })).room,
    null,
  );
  assert.equal(
    (await call("a", "turn", await call("a"), { ...a, actions: [end] })).saved,
    true,
  );
  const latest = await call("b", "check", { room: { id: first.roomId } });
  assert.equal(latest.room.active, 1);
  assert.equal(latest.rooms.filter((r) => r.waiting).length, 3);
  assert.equal((await call("b", "close", latest)).saved, true);
  assert.equal((await call("b", "join", y, null, code)).saved, true);
  assert.equal((await call("b")).rooms.length, 4);
  sql.exec("DELETE FROM keeping_saves WHERE user_id='b'");
  assert.equal((await call("c")).room, null);
  assert.equal(sql.prepare("SELECT count(*) n FROM keeping_rooms").get().n, 0);
  sql.close();
});
test("upgrade keeps existing invitation, replay and revision intact", () => {
  const sql = new DatabaseSync(":memory:");
  const apply = (f) =>
    sql.exec(
      readFileSync(
        new URL("../migrations/" + f + ".sql", import.meta.url),
        "utf8",
      ),
    );
  for (const f of [
    "0001_profiles",
    "0002_atlas",
    "0003_keeping_up",
    "0004_keeping_matches",
  ])
    apply(f);
  sql.exec(
    "INSERT INTO users VALUES ('a','a','Jade','Tiger',0,'fox','welcome',0,0,0,0); INSERT INTO keeping_saves(user_id,generation) VALUES('a','gen');",
  );
  sql
    .prepare("INSERT INTO keeping_rooms VALUES('id','code',5,'a',NULL,?,10)")
    .run(JSON.stringify(pair));
  const before = sql.prepare("SELECT * FROM keeping_rooms").get();
  apply("0005_keeping_rooms");apply("0007_solo_slots");
  assert.deepEqual(sql.prepare("SELECT * FROM keeping_rooms").get(), before);
  assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(), []);
  sql.close();
});
test("the old pair remains in slot one while other slots save and delete independently", async () => {
  const { sql, call } = fixture();
  const start = await call("a");
  sql
    .prepare("UPDATE keeping_matches SET data=?,updated=5 WHERE user_id='a'")
    .run(JSON.stringify(pair));
  const saved = await call(
    "a",
    "backup",
    { ...start, slot: 2 },
    { ...pair, ai: true, rival: "Ivy" },
  );
  assert.equal(saved.saved, true);
  const x = await call("a");
  assert.deepEqual(x.backup, pair);
  assert.equal(x.backups[2].data.rival, "Ivy");
  assert.equal(x.backups[1], null);
  assert.equal((await call("a", "clear", { ...start, slot: 0 })).status, 409);
  assert.equal((await call("a", "clear", { ...x, slot: 3 })).status, 400);
  assert.equal((await call("a", "clear", x)).saved, true);
  const y = await call("a");
  assert.equal(y.backup, null);
  assert.equal(y.backups[2].data.rival, "Ivy");
  assert.equal(
    (await call("a", "backup", y, { ...pair, rival: "unknown" })).status,
    400,
  );
  sql.close();
});
