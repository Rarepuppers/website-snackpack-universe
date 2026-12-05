const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");

function play(level, mode, band, seed) {
  const game = TH.createGame({ level, mode });
  const random = TH.rng(seed);
  const memory = {};
  while (game.status === "playing" && game.time < 200) {
    game.step(TH.botInput(game,band,random,memory));
    game.drain();
  }
  assert.equal(game.status,"over",level.id + " " + (mode || band));
  return game.result;
}

test("the 24 paid Classic tables have unique saves and can earn stars and mastery", () => {
  const levels = [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()];
  assert.equal(levels.length,36);
  assert.equal(new Set(levels.map(level=>level.id)).size,36);
  for (const chapter of Object.values(TH.PAID_LEVELS)) {
    assert.equal(chapter.length,12);
    for (const level of chapter) {
      assert.ok(play(level,undefined,"careful",3).stars >= 1,level.id);
      assert.equal(play(level,undefined,"expert",3).stars,3,level.id);
    }
  }
});

test("Zen clears every actual prop, including the finale payloads and stacked crates", () => {
  for (const level of Object.values(TH.PAID_LEVELS).flat()) {
    const result = play(level,"zen","expert",3);
    assert.equal(result.eaten,result.total,level.id);
    assert.equal(result.goal.progress,result.goal.total,level.id);
    if (level.town) assert.ok(result.finale,level.id);
  }
});

test("each new Blitz arena has a repeatable 90-second start and distinct score", () => {
  const { harbour,ridge } = TH.BLITZ;
  for (const level of [harbour,ridge]) {
    assert.equal(TH.createGame({level}).left,90);
    const first = play(level,undefined,"expert",3);
    const second = play(level,undefined,"expert",3);
    assert.ok(first.score > 5000,level.id);
    assert.deepEqual(first,second,level.id);
  }
});
