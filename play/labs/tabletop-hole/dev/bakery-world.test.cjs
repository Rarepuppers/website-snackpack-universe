const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");

function play(game,band,seed,maxSeconds=250) {
  const rng = TH.rng(seed), memory = {};
  while (game.status === "playing" && game.time < maxSeconds) {
    game.step(TH.botInput(game,band,rng,memory));
  }
  assert.equal(game.status,"over",game.level.id + " ends");
  return game.result;
}

test("every campaign table can be cleared completely in Zen", () => {
  assert.equal(TH.LEVELS.length,12);
  assert.equal(new Set(TH.LEVELS.map(level => level.id)).size,12);
  for (const level of TH.LEVELS) {
    for (const seed of [3,9,19,42]) {
      const zen = TH.createGame({level,mode:"zen"});
      const result = play(zen,"careful",seed);
      assert.equal(zen.left,null);
      assert.equal(result.eaten,result.total,level.id);
      assert.equal(result.stars,0);
    }
  }
});

test("Blitz plays an exact window when food remains and scores a fast clear", () => {
  const slow = play(TH.createGame({level:TH.BAKERY_BLITZ}),"lazy",42);
  assert.ok(slow.time >= 90 && slow.time < 90 + 2 * TH.STEP);
  assert.equal(slow.score,Math.round(slow.mass * 100));
  const fast = play(TH.createGame({level:TH.BAKERY_BLITZ}),"expert",42);
  assert.equal(fast.eaten,fast.total);
  assert.ok(fast.time < 90);
  assert.ok(fast.score > Math.round(fast.mass * 100));
  assert.equal(fast.stars,0);
});

test("Daily Plate uses seven fixed local-date layouts with isolated score IDs", () => {
  const plates = Array.from({length:8}, (_,day) => TH.dailyPlate(new Date(2026,11,28 + day)));
  assert.equal(new Set(plates.slice(0,7).map(plate => plate.id)).size,7);
  assert.equal(plates[0],plates[7]);
  assert.equal(TH.dailyPlate(new Date(2026,11,28,23,59)),plates[0]);
  for (const plate of plates.slice(0,7)) {
    assert.equal(plate.campaign,false);
    assert.equal(plate.time,60);
    const game = TH.createGame({level:plate});
    assert.equal(game.fingerprint(),TH.createGame({level:plate}).fingerprint());
    const result = play(game,"expert",42);
    assert.ok(result.score > 0);
    assert.equal(result.stars,0);
  }
  assert.equal(TH.BAKERY_BLITZ.time,90);
});
