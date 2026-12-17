const assert = require("node:assert/strict");
const test = require("node:test");

test("first visit holds, pulls back, settles and releases, then repeats faster", async () => {
  const {createReveal} = await import("../reveal.js");
  const cue = createReveal();
  assert.equal(cue.open,1);
  cue.begin("bakery/1",false);
  cue.advance(.3);
  assert.equal(cue.open,0);
  cue.advance(.75);
  assert.ok(Math.abs(cue.open - .5) < .001);
  cue.advance(.76);
  assert.equal(cue.open,1);
  assert.ok(cue.active);
  cue.advance(1);
  assert.ok(!cue.active);
  cue.begin("bakery/1",false);
  cue.advance(1);
  assert.ok(!cue.active);
  cue.begin("bakery/2",false);
  cue.advance(1);
  assert.ok(cue.active);
});

test("skip and changing motion preferences both settle without restarting", async () => {
  const {createReveal} = await import("../reveal.js");
  const cue = createReveal();
  cue.begin("town",true);
  assert.ok(!cue.active);
  cue.begin("market",false);
  cue.advance(.5,true);
  assert.ok(!cue.active);
  cue.begin("pier",false);
  cue.skip();
  assert.equal(cue.open,1);
  assert.ok(!cue.active);
});
