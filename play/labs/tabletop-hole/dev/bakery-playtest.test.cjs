const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");

function play(game, band, seed) {
  const random = TH.rng(seed), memory = {};
  for (let i = 0; i < 120 / TH.STEP && game.status === "playing"; i++) {
    game.step(TH.botInput(game,band,random,memory));
  }
  assert.equal(game.status,"over");
  assert.equal(game.result.goal.progress,game.result.goal.total);
}

test("Bakery Order counts requested ingredients and caps each item", () => {
  for (const band of ["careful","expert"]) {
    for (let seed = 0; seed < 12; seed++) {
      const game = TH.createGame({level:TH.PLAYTESTS.order});
      play(game,band,seed);
      assert.deepEqual(game.result.goal.collected,TH.PLAYTESTS.order.order);
      assert.ok(game.eaten > game.result.goal.progress);
    }
  }
});

test("a soda releases all three locked stack cookies into the playable table", () => {
  const game = TH.createGame({level:TH.PLAYTESTS.chain});
  const cookies = game.props.filter(prop => prop.stacked);
  const soda = game.props.find(prop => prop.type === "soda");
  assert.equal(cookies.length,3);
  game.hole.tier = 1;
  game.hole.r = TH.tierRadius(1);
  assert.ok(cookies.every(prop => !game.fits(prop)));
  Object.assign(game.hole,soda.body.getPosition());
  game.step({});
  assert.ok(game.goal.toppled);
  assert.ok(cookies.every(prop => !prop.stacked && prop.body.isActive()));
  assert.ok(game.drain().some(event => event.type === "soda" && event.toppled));
  for (const band of ["careful","expert"]) {
    for (let seed = 0; seed < 12; seed++) {
      const run = TH.createGame({level:TH.PLAYTESTS.chain});
      play(run,band,seed);
      assert.equal(run.result.goal.progress,3);
    }
  }
});

test("Zen stays open past the original clock and finishes on a true clear", () => {
  const game = TH.createGame({level:TH.PLAYTESTS.zen});
  for (let i = 0; i < 90 / TH.STEP; i++) game.step({});
  assert.equal(game.status,"playing");
  assert.equal(game.left,null);
  play(game,"careful",9);
  assert.equal(game.eaten,game.props.length);
  assert.ok(game.result.time > TH.LEVELS[0].time);
});
