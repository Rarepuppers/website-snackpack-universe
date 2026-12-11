const assert = require("node:assert/strict");
const test = require("node:test");
const TH = require("../engine.js");

function play(style, run, mode, level = TH.CHRISTMAS) {
  const game = TH.createGame({level,mode}), rand = TH.rng(run), mem = {};
  while (game.status === "playing" && game.steps < 40000) game.step(TH.botInput(game,style,rand,mem));
  return game;
}

test("players who steer swallow the tree, and drifting does not", () => {
  for (let run=1; run<=6; run++) {
    assert.ok(play("careful",run).targetAt != null);
    assert.ok(play("expert",run).targetAt < TH.CHRISTMAS.par);
    assert.equal(play("lazy",run).targetAt,null);
  }
});

test("the run ends once the tree has finished falling", () => {
  const game = play("expert",1);
  assert.equal(game.status,"over");
  assert.ok(game.time - game.targetAt >= TH.CHRISTMAS.savour);
});

test("the same inputs give the same game", () => {
  assert.equal(play("expert",4).fingerprint(),play("expert",4).fingerprint());
});

test("Zen clears everything", () => {
  const game = play("careful",2,"zen");
  assert.equal(game.status,"over");
  assert.equal(game.eaten,game.props.length);
});

test("the reveal never leaves the hole under the tray", () => {
  const layer = TH.CHRISTMAS.layers[0], was = TH.CHRISTMAS.table;
  for (const [x,y] of [[0,1],[0,-1],[1,0],[-1,0],[0,0]]) {
    const game = TH.createGame({level:TH.CHRISTMAS});
    Object.assign(game.hole,{x:x*2.5,y:y*3.5});
    game.mass = layer.opensAt;
    for (let i=0; i<3 && !game.stage; i++) game.step({x:0,y:0});
    const dx = Math.abs(game.hole.x-layer.at.x)-was.w*layer.at.scale/2, dy = Math.abs(game.hole.y-layer.at.y)-was.h*layer.at.scale/2;
    assert.ok(Math.max(dx,dy) > game.hole.r,`${dx} ${dy}`);
  }
});

test("it stays out of the campaign", () => {
  assert.ok(!TH.CHRISTMAS.campaign);
  assert.ok(![...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()].some(level => level.id === TH.CHRISTMAS.id));
});

test("rims are earned once, and the season wraps the new year", async () => {
  const { bankChristmas, inSeason } = await import("../christmas.js");
  const save = {started:true};
  assert.deepEqual(bankChristmas(save,90,75),["santa"]);
  assert.deepEqual(bankChristmas(save,60,75),["elf"]);
  assert.deepEqual(bankChristmas(save,50,75),[]);
  assert.equal(save.best,50);
  for (const [day,open] of [["2026-11-30",false],["2026-12-01",true],["2026-12-25",true],["2027-01-10",true],["2027-01-11",false]]) {
    assert.equal(inSeason(new Date(day+"T12:00:00")),open,day);
  }
});
