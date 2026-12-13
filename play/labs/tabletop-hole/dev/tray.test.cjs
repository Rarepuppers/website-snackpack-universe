const assert = require("node:assert/strict");
const { test } = require("node:test");
const TH = require("../engine.js");
const fresh = () => TH.createGame({level:TH.TIPPING_TRAY});

function route(ticket) {
  const game = fresh(), events = [];
  let drops = 0;
  for (let i=0;i<60/TH.STEP && game.status === "playing";i++) {
    game.sync();
    const h = game.hole;
    const candidates = game.props.filter(p => p.alive && game.fits(p) &&
      (ticket || !game.level.order[p.type]));
    const cost = p => p.type === "muffin" ? -10 :
      ticket && game.level.order[p.type] ? -5 :
      Math.hypot(p.x-h.x,p.y-h.y) - (p.onTray ? 2 : 0) - p.t.mass;
    const next = candidates.sort((a,b)=>cost(a)-cost(b))[0];
    assert.ok(next);
    game.step({x:(next.x-h.x)*8,y:(next.y-h.y)*8});
    for (const e of game.drain()) {
      if (e.type.startsWith("tray_")) events.push(e.type);
      if (e.type === "swallow" && game.props[e.i].onTray) drops++;
    }
  }
  assert.ok(game.targetAt > 0 && game.targetAt < 60);
  assert.equal(game.goal.progress,1);
  assert.deepEqual(events,ticket ? ["tray_tip","tray_drop"] : []);
  assert.equal(game.tray.released,ticket);
  assert.equal(drops > 0,ticket);
  return game;
}

test("the picnic route can win without the ticket",()=>route(false));
test("the ticket releases edible cookies once and resets on restart",()=>{
  const complete = route(true);
  const retry = fresh();
  assert.equal(retry.tray.tipAt,null);
  assert.equal(retry.props.filter(p=>p.onTray && !retry.fits(p) && !p.body.isActive()).length,6);
  assert.equal(complete.level.campaign,undefined);
  assert.equal(TH.LEVELS[1].order.muffin,1);
});
