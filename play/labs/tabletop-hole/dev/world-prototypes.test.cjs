const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");

test("honey slows a small hole and a larger hole clears it", () => {
  const game = TH.createGame({level: TH.WORLD_TESTS["harbour-honey"]});
  const base = game.speed(), patch = game.honey[0];
  Object.assign(game.hole,{x:patch.x,y:patch.y});
  game.step({});
  assert.ok(game.slowed);
  assert.ok(game.speed() < base);
  const tier = 3;
  Object.assign(game.hole,{tier,r:TH.tierRadius(tier)});
  game.step({});
  assert.ok(patch.cleared);
  assert.equal(game.slowed,false);
  assert.equal(game.goal.spills,1);
});

test("floating crates drift and chilli provides a temporary boost", () => {
  const harbour = TH.createGame({level: TH.WORLD_TESTS["harbour-tide"]});
  const crate = harbour.drifters[0];
  const x = crate.body.getPosition().x;
  for (let i=0;i<60;i++) harbour.step({});
  assert.ok(Math.abs(crate.body.getPosition().x - x) > 1);

  const ridge = TH.createGame({level: TH.WORLD_TESTS["ridge-chilli"]});
  const chilli = ridge.props.find(prop => prop.type === "chilli");
  const speed = ridge.speed();
  Object.assign(ridge.hole,chilli.body.getPosition());
  ridge.step({});
  assert.equal(ridge.boostLeft,5);
  assert.ok(ridge.speed() > speed);
  for (let i=0;i<310;i++) ridge.step({});
  assert.equal(ridge.boostLeft,0);
});

test("both bots can complete all six prototypes and both landmark gates", () => {
  const levels = Object.values(TH.WORLD_TESTS);
  assert.equal(levels.length,6);
  for (const level of levels) {
    for (const band of ["careful","expert"]) {
      for (const seed of [1,3,9,21,42,61]) {
        const game = TH.createGame({level}), random = TH.rng(seed), memory = {};
        while (game.status === "playing") {
          game.step(TH.botInput(game,band,random,memory));
          game.drain();
        }
        assert.equal(game.goal.progress,game.goal.total,level.id + " " + band + " seed " + seed);
        if (level.town) {
          assert.equal(game.stage,1);
          assert.equal(game.landmark,true);
          assert.equal(game.finale,true);
        }
      }
    }
  }
});
