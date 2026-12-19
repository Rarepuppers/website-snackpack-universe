// node --test workers/arcade-rooms/test/rooms.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { canBeat, identifyCombo, pass, play } from "../src/thirteen.js";
import { CPU_DELAY_MS, RECONNECT_GRACE_MS, TURN_LIMIT_MS, createRoom, join, leave, passTurn, playCards, start, tick, viewFor } from "../src/room-logic.js";

const C = (value, suit) => ({ value, suit, id: `${value}-${suit}` });

test("rules match the page", () => {
  assert.equal(identifyCombo([C(5, 0), C(6, 1), C(7, 2)], "standard").type, "sequence");
  assert.equal(identifyCombo([C(1, 0), C(2, 1), C(3, 2)], "standard"), null);
  const two = identifyCombo([C(2, 3)], "standard");
  assert.ok(canBeat(identifyCombo([C(8, 0), C(8, 1), C(8, 2), C(8, 3)], "standard"), two, "standard"));
  assert.ok(!canBeat(identifyCombo([C(1, 3)], "standard"), two, "standard"));
});

test("a pass lasts for the whole trick, as on the page and in the rules guide", () => {
  const single = (v, s = 0) => identifyCombo([C(v, s)], "standard");
  const hand = (...values) => values.map((v) => C(v, 0)).concat(C(1, 1));
  const game = { mode: "standard", hands: [hand(4, 9), hand(5), hand(6), hand(7, 8)], turn: 0, lastCombo: null, lastSeat: null, passed: [], firstTurn: false, winner: null };
  play(game, 0, single(4));
  pass(game, 1);
  play(game, 2, single(6));
  assert.deepEqual(game.passed, [1]);
  play(game, 3, single(7));
  play(game, 0, single(9));
  assert.equal(game.turn, 2); // seat 1 passed, so it stays out
  pass(game, 2);
  pass(game, 3);
  assert.equal(game.turn, 0); // everyone else is out: seat 0 leads a new trick
  assert.equal(game.lastCombo, null);
  assert.deepEqual(game.passed, []);
});

test("lobby: fifth player is refused, host moves on leaving", () => {
  const room = createRoom(0);
  ["a", "b", "c", "d"].forEach((t) => assert.ok(join(room, t, 0).seat >= 0));
  assert.match(join(room, "e", 0).error, /full/);
  leave(room, "a", 1);
  assert.equal(room.host, 1);
  assert.match(start(room, "c", "standard", 2).error, /host/);
});

test("nobody joins a running game; seat holders can return", () => {
  const room = createRoom(0);
  join(room, "a", 0);
  start(room, "a", "standard", 1);
  assert.match(join(room, "z", 2).error, /started/);
  leave(room, "a", 3);
  assert.equal(join(room, "a", 4).seat, 0);
  assert.equal(room.seats[0].connected, true);
});

test("views never show another player's cards", () => {
  const room = createRoom(0);
  join(room, "a", 0); join(room, "b", 0);
  start(room, "a", "standard", 1);
  const a = viewFor(room, "a", "ABCDEF"), b = viewFor(room, "b", "ABCDEF");
  assert.equal(a.hand.length, 13);
  assert.ok(a.hand.every((card) => !b.hand.some((x) => x.id === card.id)));
  assert.ok(!JSON.stringify(a).includes('"hands"'));
  assert.ok(!JSON.stringify(a).includes('"token"'));
  assert.deepEqual(a.counts, [13, 13, 13, 13]);
});

for (const scoring of ["wins", "cards"]) {
  test(`friend series records three ${scoring} scores across reconnects`, () => {
    const room = createRoom(0);
    join(room, "a", 0);
    join(room, "b", 0);
    let now = 1;
    assert.deepEqual(start(room, "a", "standard", now, scoring, 0), {});
    const scores = [0, 0, 0, 0];
    for (let deal = 1; deal <= 3; deal++) {
      const openingView = viewFor(room, "b", "ABCDEF");
      assert.equal(openingView.series.deal, deal);
      assert.ok(openingView.playing);
      assert.equal(openingView.hand.length, 13);
      for (let turns = 0; room.game.winner === null; turns++) {
        assert.ok(turns < 400, "deal terminates");
        now = room.deadline;
        tick(room, now);
      }
      if (scoring === "wins") scores[room.game.winner]++;
      else room.game.hands.forEach((hand, seat) => { scores[seat] += hand.length; });
      leave(room, "b", ++now);
      assert.equal(join(room, "b", ++now).seat, 1);
      const result = viewFor(room, "b", "ABCDEF");
      assert.equal(result.series.finished, deal === 3);
      assert.deepEqual(result.series.points, scores);
      if (deal === 1) {
        leave(room, "a", ++now);
        assert.equal(room.host, 1);
      }
      if (deal < 3) {
        const revision = result.revision;
        // The old start action can advance a new server's series as well.
        assert.deepEqual(start(room, "b", "classic", ++now, undefined, revision), {});
        assert.equal(room.game.mode, "standard");
        assert.match(start(room, "b", "standard", ++now, undefined, revision).error, /moved on/);
      }
    }
    assert.equal(room.series.results.length, 3);
  });
}

test("cheating is refused", () => {
  const room = createRoom(0);
  join(room, "a", 0); join(room, "b", 0);
  start(room, "a", "standard", 1);
  const turnSeat = room.game.turn;
  const human = turnSeat === 0 ? "a" : turnSeat === 1 ? "b" : null;
  const other = human === "a" ? "b" : "a";
  const stolen = room.game.hands[(room.seats.findIndex((s) => s.token === other))][0].id;
  assert.match(playCards(room, other, [stolen], 2).error, /turn/);
  if (human) {
    assert.match(playCards(room, human, [stolen], 2).error, /valid/);
    const first = room.game.hands[turnSeat].find((c) => !(c.value === 3 && c.suit === 0));
    assert.match(playCards(room, human, [first.id], 2).error, /3♠/);
    assert.match(passTurn(room, human, 2).error, /lead/);
    const opening = room.game.hands[turnSeat].find((c) => c.value === 3 && c.suit === 0);
    assert.match(playCards(room, human, [opening.id, opening.id], 2).error, /valid/);
  }
});

test("a disconnected player is covered after the grace period and can return", () => {
  const room = createRoom(0);
  join(room, "a", 0); join(room, "b", 0);
  start(room, "a", "standard", 1);
  let now = 1;
  while (room.game.turn !== 0) { now += CPU_DELAY_MS + TURN_LIMIT_MS; tick(room, now); if (room.game.winner !== null) return; }
  leave(room, "a", now);
  assert.equal(tick(room, now + RECONNECT_GRACE_MS - 1), false);
  assert.equal(room.game.turn, 0);
  assert.equal(tick(room, now + RECONNECT_GRACE_MS), true);
  assert.notEqual(room.game.turn, 0);
  join(room, "a", now + RECONNECT_GRACE_MS + 1);
  assert.equal(room.seats[0].connected, true);
});

test("idle players time out, and full games always finish", () => {
  for (let i = 0; i < 300; i++) {
    const room = createRoom(0);
    ["a", "b"].forEach((t) => join(room, t, 0));
    start(room, "a", i % 2 ? "classic" : "standard", 1);
    let now = 1, steps = 0;
    while (room.game.winner === null && steps < 3000) {
      now = room.deadline;
      assert.ok(Number.isFinite(now), "a running game always has a deadline");
      tick(room, now);
      steps++;
    }
    assert.notEqual(room.game.winner, null, "game finished");
    assert.equal(room.deadline, null);
    assert.equal(room.game.hands[room.game.winner].length, 0);
  }
});

// ── open tables, quick-chat, identities ──
import { OPEN_DEAL_GAP_MS, OPEN_FIRST_DEAL_MS, OPEN_TURN_LIMIT_MS, identify, openStatus, say } from "../src/room-logic.js";

function finishDeal(room, now) {
  for (let steps = 0; room.game.winner === null; steps++) {
    assert.ok(steps < 3000, "deal terminates");
    now = room.deadline;
    tick(room, now);
  }
  return now;
}

test("open tables deal by themselves and seat late arrivals at the next deal", () => {
  const room = createRoom(0, true);
  assert.equal(room.turnLimit, OPEN_TURN_LIMIT_MS);
  join(room, "a", 0);
  assert.equal(room.host, null);
  assert.match(start(room, "a", "standard", 1).error, /deal by themselves/);
  assert.equal(room.deadline, OPEN_FIRST_DEAL_MS);
  assert.equal(tick(room, OPEN_FIRST_DEAL_MS), true);
  assert.ok(room.game && room.game.winner === null);

  const late = join(room, "b", OPEN_FIRST_DEAL_MS + 1);
  assert.ok(late.seat > 0);
  const waiting = viewFor(room, "b", "ABCDEF", OPEN_FIRST_DEAL_MS + 1);
  assert.equal(waiting.pending, true);
  assert.deepEqual(waiting.hand, []);
  assert.equal(waiting.seats[late.seat], "joining");
  assert.match(playCards(room, "b", [room.game.hands[late.seat][0].id], OPEN_FIRST_DEAL_MS + 2).error, /turn/);

  const end = finishDeal(room, OPEN_FIRST_DEAL_MS + 2);
  assert.equal(room.deadline, end + OPEN_DEAL_GAP_MS);
  assert.equal(tick(room, end + OPEN_DEAL_GAP_MS), true);
  assert.equal(room.seats[late.seat].pending, false);
  assert.equal(viewFor(room, "b", "ABCDEF").hand.length, 13);
  assert.equal(room.humansAtStart, 2);
});

test("open tables stop dealing when everyone has gone and free their seats", () => {
  const room = createRoom(0, true);
  join(room, "a", 0);
  tick(room, OPEN_FIRST_DEAL_MS);
  leave(room, "a", OPEN_FIRST_DEAL_MS + 1);
  const end = finishDeal(room, OPEN_FIRST_DEAL_MS + 1);
  assert.equal(room.deadline, null);
  assert.equal(tick(room, end + OPEN_DEAL_GAP_MS), false);
  assert.deepEqual(openStatus(room, end + 1), { usable: false, people: 0 });
});

test("open status reports free seats; friend tables are never offered", () => {
  const room = createRoom(0, true);
  join(room, "a", 0);
  assert.deepEqual(openStatus(room, 1), { usable: true, people: 1 });
  ["b", "c", "d"].forEach((t) => join(room, t, 1));
  assert.equal(openStatus(room, 2).usable, false);
  assert.equal(openStatus(createRoom(0), 1).usable, false);
});

test("quick-chat relays only preset lines, not too often", () => {
  const room = createRoom(0);
  join(room, "a", 0);
  assert.deepEqual(say(room, "a", "gg", 10), {});
  assert.deepEqual(say(room, "a", "nice", 11), { ignored: true });
  assert.match(say(room, "a", "<b>free text</b>", 5000).error, /available/);
  assert.match(say(room, "zz", "gg", 5000).error, /available/);
  const view = viewFor(room, "a", "ABCDEF", 20);
  assert.deepEqual(view.says, [{ seat: 0, id: "gg", at: 10 }]);
  assert.deepEqual(viewFor(room, "a", "ABCDEF", 10_000).says, []);
});

test("guests show as Player, computers as Computer, signed-in players by nickname", () => {
  const room = createRoom(0);
  join(room, "a", 0); join(room, "b", 0);
  identify(room, "b", { name: "Jade Tiger 42", icon: "🐯", badge: { icon: "🏅", name: "First win" } }, "user-b");
  const who = viewFor(room, "a", "ABCDEF").who;
  assert.equal(who[0].name, "Player");
  assert.equal(who[0].kind, "guest");
  assert.equal(who[1].name, "Jade Tiger 42");
  assert.equal(who[2].name, "Computer");
  assert.ok(!JSON.stringify(viewFor(room, "a", "ABCDEF")).includes("user-b"), "user IDs never reach browsers");
});

test("a signed-in winner against another person is settled for the server to record", () => {
  for (let i = 0; i < 40; i++) {
    const room = createRoom(0);
    join(room, "a", 0); join(room, "b", 0);
    identify(room, "a", { name: "A", icon: "🦊", badge: null }, "user-a");
    start(room, "a", "standard", 1);
    finishDeal(room, 1);
    if (room.game.winner === 0) assert.deepEqual(room.settle, { userId: "user-a" });
    else assert.equal(room.settle, null);
  }
  const solo = createRoom(0);
  join(solo, "a", 0);
  identify(solo, "a", { name: "A", icon: "🦊", badge: null }, "user-a");
  start(solo, "a", "standard", 1);
  finishDeal(solo, 1);
  assert.equal(solo.settle, null, "beating three computers is not an online win");
});

test("hosts can pick a turn timer for friend tables", () => {
  const room = createRoom(0);
  join(room, "a", 0);
  start(room, "a", "standard", 1, null, undefined, 90_000);
  assert.equal(room.turnLimit, 90_000);
  const other = createRoom(0);
  join(other, "a", 0);
  start(other, "a", "standard", 1, null, undefined, 5);
  assert.equal(other.turnLimit, TURN_LIMIT_MS);
});
