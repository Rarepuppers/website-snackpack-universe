const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");

const all = [...TH.LEVELS,...TH.PAID_LEVELS.harbour,...TH.PAID_LEVELS.ridge];
const byId = id => all.find(level => level.id === id);

test("every campaign table hides its Golden Croissant somewhere different", () => {
  const seen = new Set();
  for (const level of all) {
    const golden = TH.createGame({level}).props.filter(p => p.t.special === "golden");
    assert.equal(golden.length,1,level.id);
    const [g] = golden, spot = g.stage + ":" + g.x.toFixed(1) + "," + g.y.toFixed(1);
    assert.ok(!seen.has(spot),level.id + " shares " + spot);
    seen.add(spot);
  }
});

test("hand-placed pieces fit on the table and don't start inside each other", () => {
  for (const level of all) {
    const g = TH.createGame({level});
    // Circles only, so long thin pieces are judged by their short side.
    const pieces = g.props.filter(p => !p.hidden && p.rides == null && !(p.stackIndex > 0) && p.stage === 0 && !p.drift);
    const size = p => p.t.shape === "circle" ? p.t.r : Math.min(p.t.w,p.t.h) / 2;
    for (const p of pieces) {
      assert.ok(Math.abs(p.x) + size(p) <= level.table.w / 2 + .01 && Math.abs(p.y) + size(p) <= level.table.h / 2 + .01,`${level.id} ${p.type} off the table`);
      for (const q of pieces) if (q.i > p.i) assert.ok(Math.hypot(p.x-q.x,p.y-q.y) > (size(p) + size(q)) * .9,`${level.id} ${p.type} and ${q.type} overlap`);
    }
  }
});

test("popcorn stays in the crates until a soda knocks them over", () => {
  const g = TH.createGame({level: byId("ridge-popcorn-order")});
  const boxed = g.props.filter(p => p.boxedIn);
  assert.equal(boxed.length,32);
  assert.ok(boxed.every(p => !g.fits(p)));
  const soda = g.props.find(p => p.type === "soda");
  Object.assign(g.hole,{tier:2,r:TH.tierRadius(2)},soda.body.getPosition());
  g.step({});
  assert.equal(g.props.filter(p => p.boxedIn).length,16,"only the stack in range");
  assert.ok(boxed.filter(p => !p.boxedIn).every(p => p.body.isActive()));
});

test("a loading crate takes its cargo down with it", () => {
  const g = TH.createGame({level: byId("harbour-last-loading")});
  const crate = g.props.find(p => p.cargo === "honeypot");
  const load = g.props.find(p => p.rides === crate.i);
  for (let i = 0; i < 90; i++) g.step({});
  g.sync();
  assert.deepEqual([load.x,load.y],[crate.x,crate.y]);
  assert.equal(g.fits(load),false);
  Object.assign(g.hole,{tier:4,r:TH.tierRadius(4)},crate.body.getPosition());
  g.step({});
  assert.equal(crate.alive,false);
  assert.equal(load.alive,false);
  assert.equal(g.goal.collected.honeypot,1);
});

test("the Whisk doubles the pull, Shrink Syrup fits bigger bites, and both run out", () => {
  const fs = require("node:fs"), path = require("node:path");
  const g = TH.createGame({level: byId("bakery-rush")}), before = g.reach();
  const eat = (game,type,tier) => {
    const p = game.props.find(item => item.type === type);
    Object.assign(game.hole,{tier,r:TH.tierRadius(tier)},p.body.getPosition());
    game.step({});
    assert.equal(p.alive,false,type);
  };
  eat(g,"pickup_whisk",1);
  g.hole.r = TH.BALANCE.r0;
  assert.ok(Math.abs(g.reach() - before * 2) < 1e-9);
  for (let i = 0; i < 361; i++) g.step({});
  assert.equal(g.power,null);

  const tea = TH.createGame({level: byId("harbour-honey-tea")}), pot = tea.props.find(p => p.type === "teapot");
  Object.assign(tea.hole,{tier:4,r:TH.tierRadius(4)});
  assert.equal(tea.fits(pot),false);
  eat(tea,"pickup_syrup",4);
  assert.equal(tea.fits(pot),true);
  for (let i = 0; i < 361; i++) tea.step({});
  assert.equal(tea.power,null);
  for (const level of all) {
    const pickups = TH.createGame({level}).props.filter(p => p.type.startsWith("pickup_"));
    assert.ok(pickups.length <= 2,level.id);
    for (const type of Object.keys(level.order || {})) assert.ok(fs.existsSync(path.join(__dirname,`../assets/ui/ingredient_${type}.webp`)),type + " needs a picture");
  }
});

test("the hole measures 5 cm at the start and keeps its scale through a reveal", () => {
  const g = TH.createGame({level: byId("counter-2")});
  assert.equal(g.width(),5);
  g.mass = 6;
  g.step({});
  assert.equal(g.stage,1);
  assert.ok(Math.abs(g.width(0) - 5 / .3) < 1e-9);
});
