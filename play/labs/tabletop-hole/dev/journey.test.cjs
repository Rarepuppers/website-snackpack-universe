const assert = require("node:assert/strict");
const test = require("node:test");
const TH = require("../engine.js");

test("the journey streams physics, counts items once and resumes every entrance", async () => {
  const {journey,capture,valid} = await import("./journey.mjs");
  const level = journey(TH);
  const run = checkpoint => TH.createGame({level,mode:"zen",checkpoint,validate:valid});
  const original = run();
  assert.equal(original.props.length,775);
  const snapshots = [];
  const clear = g => {
    const rand=TH.rng(3), mem={};
    while (g.status==="playing" && g.time<1200) {
      g.remember();
      g.step(TH.botInput(g,"careful",rand,mem));
      for (const e of g.drain()) if (e.type==="stage") {
        g.sync();
        assert.ok(g.props.filter(p=>p.body).length <= 420);
        assert.ok(g.props.every(p=>Boolean(p.body)===(p.alive && p.stage<=g.stage+1)));
        if (g===original) snapshots.push(JSON.parse(JSON.stringify(capture(g))));
      }
    }
    assert.equal(g.stage,17);
    assert.equal(g.eaten,g.props.length);
    assert.equal(g.goal.progress,g.eaten);
    assert.equal(g.status,"over");
  };
  clear(original);
  assert.equal(snapshots.length,17);
  assert.ok(JSON.stringify(snapshots).length < 15000);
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
  while (g.status==="playing" && g.time<1200) {
    const stage=g.stage;
    g.step(TH.botInput(g,"expert",rand,mem));
    if (g.stage===stage) continue;
    const entry=capture(g);
    while (g.eaten===entry.eaten && g.time<1200) g.step(TH.botInput(g,"expert",rand,mem));
    const event=g.drain().find(e=>e.type==="stage");
    assert.deepEqual(event.checkpoint,entry);
    assert.ok(valid(fresh,event.checkpoint));
    assert.ok(!valid(fresh,{...entry,hole:{...entry.hole,tier:TH.BALANCE.tiers}}));
    count++;
  }
  assert.equal(count,17);
});

test("cosmic areas have increasing widths, four classes, a catchable prize and a miniature", async () => {
  const {study:{journey,guide,distance}} = await import("./journey.mjs");
  const level=journey(TH), g=TH.createGame({level,mode:"zen"});
  let width=0;
  for(const [index,layer] of level.layers.entries()) {
    if (!layer.entryWidth) continue;
    assert.ok(layer.entryWidth>width);
    width=layer.entryWidth;
    const items=g.props.filter(p=>p.stage===index+1);
    assert.equal(items.length,30);
    assert.equal(items.filter(p=>p.t.special==="model").length,1);
    assert.equal(items.find(p=>p.traffic).t.name,layer.prize);
    assert.equal(new Set(items.map(p=>p.type)).size,5);
    for (const p of items) {
      assert.ok(Math.abs(p.x)+p.t.reachR < layer.w/2);
      assert.ok(Math.abs(p.y)+p.t.reachR < layer.h/2);
    }
  }
  assert.equal(distance(width),"100 Mly");
  const last={...g,stage:16,hole:{x:0,y:0},fits:()=>true,
    props:[{stage:16,x:0,y:-4,alive:true,t:{name:"Spiral galaxy"}}]};
  assert.match(guide(last,true),/^→ Spiral galaxy/);
  assert.match(guide(last,false),/^↑ Spiral galaxy/);
});

test("free sample stops at kitchen and a full clear takes the singularity last", async ()=>{
  const {journey}=await import("./journey.mjs");
  const {journeyLevel,discover}=await import("../journey-rewards.js");
  const route=journey(TH);
  for(const owns of [false,true]){
    const g=TH.createGame({level:journeyLevel(route,owns),mode:"zen"});
    const save={},r=TH.rng(3),memory={},rewards=[];
    let last;
    while(g.status==="playing" && g.time<1200) {
      g.step(TH.botInput(g,"expert",r,memory));
      for(const e of g.drain()) {
        if(e.type==="swallow") last=e.prop;
        if(e.type==="stage") {
          const earned=discover(save,e.stage+1);
          if(earned) rewards.push(earned.name);
          assert.equal(discover(save,e.stage+1),undefined);
        }
      }
    }
    assert.equal(g.status,"over");
    assert.equal(g.eaten,g.props.length);
    assert.equal(g.layers.length,owns?17:2);
    assert.equal(rewards.length,owns?3:1);
    if(owns) {
      assert.equal(TH.PROPS[last].name,"Singularity");
      assert.equal(discover(save,19).name,"Mabel’s Mocha");
    } else assert.equal(g.place(),"Kitchen");
  }
});
