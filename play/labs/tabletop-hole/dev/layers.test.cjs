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

test("Eat It All reaches four places, clears packed props in Zen and keeps the bonus out of the campaign", () => {
  assert.equal(TH.LEVELS.length + Object.values(TH.PAID_LEVELS).flat().length,36);
  const classic = play(TH.EAT_IT_ALL,null,g => g.targetAt != null);
  assert.equal(classic.stage,3);
  assert.equal(classic.place(),"Bakery Hills");
  assert.ok(classic.targetAt != null);
  assert.ok(classic.canFinish());
  classic.finish();
  assert.equal(classic.result.place,"Bakery Hills");
  const zen = play(TH.EAT_IT_ALL,"zen");
  assert.equal(zen.stage,3);
  assert.equal(zen.result?.eaten,zen.props.length);
  assert.ok(zen.props.every(p => !p.packed));
});

test("a reveal never leaves the hole under the miniature", () => {
  for (const level of [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat(),TH.EAT_IT_ALL].filter(item => item.layers)) {
    for (const corner of [[0,1],[0,-1],[1,0],[-1,0],[0,0]]) {
      const game = TH.createGame({level});
      level.layers.forEach((layer,index) => {
        const was = index ? level.layers[index-1] : level.table;
        Object.assign(game.hole,{x:corner[0]*(game.bounds.w-.5),y:corner[1]*(game.bounds.h-.5)});
        game.mass = layer.opensAt;
        for (let i=0; i<3 && game.stage === index; i++) game.step({x:0,y:0});
        if (game.stage === index) {
          for (let i=0; i<600 && game.stage === index; i++) game.step(TH.botInput(game,"careful",TH.rng(3),{}));
        }
        assert.equal(game.stage,index+1,level.id);
        const dx = Math.abs(game.hole.x-layer.at.x)-was.w*layer.at.scale/2;
        const dy = Math.abs(game.hole.y-layer.at.y)-was.h*layer.at.scale/2;
        assert.ok(Math.max(dx,dy) > game.hole.r,`${level.id} place ${index+2}: ${dx} ${dy}`);
      });
    }
  }
});

test("every Snack-opedia entry has a line from its host", async () => {
  const { SNACK_LINES } = await import("../snacks.js");
  for (const [id,prop] of Object.entries(TH.PROPS)) {
    if (prop.special !== "model") assert.ok(SNACK_LINES[id],id);
  }
  const lines = Object.values(SNACK_LINES);
  assert.equal(new Set(lines).size,lines.length);
});
