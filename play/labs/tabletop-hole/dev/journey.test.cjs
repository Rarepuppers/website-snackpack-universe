const assert = require("node:assert/strict");
const test = require("node:test");
const TH = require("../engine.js");

test("the city run streams physics, carries swallowed items once and resumes all five entrances", async () => {
  const {journey,capture,valid} = await import("./journey.mjs");
  const level = journey(TH);
  const run = checkpoint => TH.createGame({level,mode:"zen",checkpoint,validate:valid});
  const original = run();
  assert.ok(original.props.length<=420);
  const snapshots = [];
  const clear = g => {
    const rand=TH.rng(3), mem={};
    while (g.status==="playing" && g.time<420) {
      g.remember();
      g.step(TH.botInput(g,"careful",rand,mem));
      for (const e of g.drain()) if (e.type==="stage") {
        g.sync();
        assert.ok(g.props.every(p=>Boolean(p.body)===(p.alive && p.stage<=g.stage+1)));
        if (g===original) snapshots.push(JSON.parse(JSON.stringify(capture(g))));
      }
    }
    assert.equal(g.stage,5);
    assert.equal(g.eaten,g.props.length);
    assert.equal(g.goal.progress,g.eaten);
    assert.equal(g.status,"over");
  };
  clear(original);
  assert.equal(snapshots.length,5);
  for (const c of snapshots) {
    const restored = run(c);
    assert.equal(restored.stage,c.stage);
    assert.deepEqual(capture(restored),c);
    assert.equal(restored.drain().length,0);
    clear(restored);
    assert.ok(Math.abs(restored.mass-original.mass)<1e-9);
  }
  for(const c of [null,{}, {...snapshots[0],eaten:999},{...snapshots[2],version:0},
      {...snapshots[3],packed:[[9999,0,0,0]]}]) assert.equal(run(c).stage,0);
});

test("traffic runs only in the right area and eventually parks", async () => {
  const {journey} = await import("./journey.mjs");
  const g = TH.createGame({level:journey(TH),mode:"zen"});
  const car = g.props.find(p=>p.traffic);
  assert.equal(car.body,null);
  const rand=TH.rng(11),mem={};
  while(g.stage<4 && g.time<240) g.step(TH.botInput(g,"expert",rand,mem));
  const start=car.body.getPosition().x;
  for(let i=0;i<60;i++) g.step({x:0,y:0});
  assert.ok(Math.abs(car.body.getPosition().x-start)>1);
  for(let i=0;i<60*22;i++) g.step({x:0,y:0});
  assert.ok(Math.abs(car.body.getPosition().x-start)<.001);
});

test("late delivery cannot fold a first bite into an entrance checkpoint", async () => {
  const {journey,capture,valid} = await import("./journey.mjs");
  const level=journey(TH), create=()=>TH.createGame({level,mode:"zen",capture});
  const g=create(), fresh=create(), rand=TH.rng(11), mem={};
  let count=0;
  while (g.status==="playing" && g.time<400) {
    const stage=g.stage;
    g.step(TH.botInput(g,"expert",rand,mem));
    if (g.stage===stage) continue;
    const entry=capture(g);
    while (g.eaten===entry.eaten && g.time<400) g.step(TH.botInput(g,"expert",rand,mem));
    const event=g.drain().find(e=>e.type==="stage");
    assert.deepEqual(event.checkpoint,entry);
    assert.ok(valid(fresh,event.checkpoint));
    assert.ok(!valid(fresh,{...entry,hole:{...entry.hole,tier:TH.BALANCE.tiers}}));
    count++;
  }
  assert.equal(count,5);
});
