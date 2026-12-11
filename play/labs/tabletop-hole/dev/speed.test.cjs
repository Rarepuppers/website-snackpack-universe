const assert = require("node:assert/strict");
const test = require("node:test");
const TH = require("../engine.js");

const own = game => TH.BALANCE.speed + TH.BALANCE.speedPerR * game.hole.r;
const all = [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat(),TH.EAT_IT_ALL];
const longest = game => 2 * Math.max(game.bounds.w,game.bounds.h);

test("opening tables keep the hole's own speed", () => {
  for (const level of all) {
    const game = TH.createGame({level});
    assert.equal(game.speed(),own(game),level.id);
  }
});

test("once a reveal settles, any place can be crossed in seven seconds", () => {
  let boosted = 0;
  for (const level of all.filter(item => item.layers)) {
    const game = TH.createGame({level}), rand = TH.rng(5), mem = {};
    let stage = 0, before = game.speed();
    while (game.status === "playing") {
      game.step(TH.botInput(game,"careful",rand,mem));
      if (game.stage > stage) {
        stage = game.stage;
        // It builds up, so the hole never lurches.
        assert.ok(game.speed() <= Math.max(before,own(game)) + .1,`${level.id} place ${stage+1}`);
      }
      if (!game.slowed && !game.toySlow && !game.boostLeft &&
          (game.stageAt == null || game.time-game.stageAt > TH.BALANCE.crossEase)) {
        assert.ok(longest(game)/game.speed() <= TH.BALANCE.crossTime + 1e-9,level.id);
        if (game.speed() > own(game)) boosted++;
      }
      before = game.speed();
    }
  }
  assert.ok(boosted > 0);
});

test("a big hole keeps its own speed", () => {
  const game = TH.createGame({level:TH.LEVELS.at(-1)});
  game.hole.r = 3;
  assert.equal(game.speed(),own(game));
});

test("BALANCE.md matches the engine", () => {
  const { doc, file } = require("./balance.cjs");
  assert.equal(require("node:fs").readFileSync(file,"utf8"),doc,"run node dev/balance.cjs --write");
});
