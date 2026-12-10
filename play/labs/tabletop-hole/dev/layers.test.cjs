const assert = require("node:assert/strict");
const test = require("node:test");
const TH = require("../engine.js");
const wedding = TH.LEVELS.find(level => level.id === "counter-2");

function play(level, mode, stop = () => false) {
  const game = TH.createGame({ level, mode }), rand = TH.rng(3), mem = {};
  while (game.status === "playing" && game.steps < 30000 && !stop(game)) game.step(TH.botInput(game,"careful",rand,mem));
  return game;
}

test("food in a place not reached yet cannot be eaten or touched", () => {
  const game = play(wedding,null,g => g.steps >= 300);
  assert.equal(game.stage,0);
  for (const p of game.props.filter(p => p.stage > 0)) {
    assert.ok(p.alive && !p.body.isActive());
    assert.equal(game.fits(p),false);
  }
});

test("the reveal packs the leftovers and adds time", () => {
  const game = play(wedding,null,g => g.stage > 0), left = game.left;
  assert.ok(left > wedding.time - game.time);
  assert.ok(game.props.some(p => p.packed));
  assert.equal(game.place(),"Mabel’s counter");
  assert.ok(game.props.every(p => p.stage === 0 || p.body.isActive()));
});

test("eating the miniature eats everything packed on it, so Zen can be cleared", () => {
  const game = play(wedding,"zen");
  assert.equal(game.status,"over");
  assert.equal(game.eaten,game.props.length);
  assert.equal(game.props.filter(p => p.packed).length,0);
});
