import assert from "node:assert/strict";
import path from "node:path";

export async function story(page,out) {
  const shot = name => page.screenshot({path:path.join(out,name+".png")});
  const run = fn => page.evaluate(fn);
  const click = selector => page.locator(selector).click({ timeout: 45000 });
  const stamps = () => run(()=>window.__ljw.saveState.stamps);
  const stamp = async n => {
    await click("#order");
    assert.equal(await page.textContent("#claim"),"Stamp postcard",await page.textContent("#sheet"));
    await click("#claim");
    assert.equal((await stamps()).length,n);
    console.log("stamped",n);
  };
  await run(()=>{
    const L = window.__ljw;
    window.build = (t,x,z,extra={}) => {
      const id = L.nextId();
      L.groupUp(); L.push({k:"add",t,x,z,r:0,id,...extra}); return id;
    };
    window.edit = ev => { L.groupUp(); L.push(ev); };
    for (const m of ["soil","moss"]) {
      L.groupUp();
      for (let i=0;i<24;i++) L.push({k:"pour",m,x:-.3,z:0});
    }
    build("fern",-.36,-.1); build("lantern",-.1,-.03);
    L.updateOrder();
  });
  assert.deepEqual(await stamps(),["welcome"]);
  await page.waitForFunction(()=>window.__ljw.wildlife.fern.visible);
  await shot("arrival");
  await click("#undo");
  assert.deepEqual(await stamps(),["welcome"]);
  await click("#redo");
  await run(()=>{
    build("log",.33,-.16); build("stone",.28,.08); build("stone",.48,.15);
  });
  await stamp(2);
  await run(()=>{build("flowers",.31,.32);build("flowers",.14,.35);});
  await stamp(3);
  await page.waitForFunction(()=>window.__ljw.wildlife.current?.id==="ladybird",null,{timeout:120000});
  // Hold Fern mid-hop at a pose where approximate bounds put the ray through her.
  await run(()=>{
    const {wildlife:w,habitat,stage}=window.__ljw;
    stage.orbit.az=.35;
    w.place(w.current,habitat,6.51);
    w.celebrate(2);
    w.resident(1,habitat,true,"Fern");
    w.hop=.5;
    w.resident(0,habitat,true,"Fern");
    stage.render();
    document.getElementById("visitor").click();
    document.querySelector('[data-guest="0"]')?.click();
  });
  await shot("guest");
  await run(()=>{
    const {stage}=window.__ljw;
    const target=stage.orbit.target.clone();
    stage.orbit.target.x+=10;
    stage.update(0);
    document.getElementById("photo-save").click();
    stage.orbit.target.copy(target);
    stage.update(0);
  });
  assert.equal(await page.textContent("#toast"),"Move the guest into clear view");
  assert.ok(!await run(()=>window.__ljw.saveState.journal.ladybird));
  await click("#photo-save");
  assert.ok(await run(()=>window.__ljw.saveState.journal.ladybird));
  await click("#photo-done");
  await run(()=>{const p=build("stump",-.46,.27);build("berry_bowl",0,0,{p,s:0});});
  await click("#mood"); await click('[data-mood="2"]');
  await stamp(4);
  assert.ok(await run(()=>window.__ljw.saveState.jars[0].recipes.includes("picnic")));
  await run(()=>{edit({k:"water",x:.1,z:-.3});build("lily_pad",.1,-.3);});
  await stamp(5);
  await run(()=>{
    const L=window.__ljw;
    const cells = Array.from(L.pond.level);
    edit({k:"water",x:.1,z:-.3,drain:true});
    if (L.pond.cells.length) throw Error("Drain failed");
    document.getElementById("undo").click();
    if (!L.pond.level.every((v,i)=>v===cells[i])) throw Error("Water replay drift");
    build("hanglantern",0,0,{p:"jar",s:3});
    build("glowshrooms",-.3,.12);
    edit({k:"mood",v:3});
    L.updateOrder();
  });
  await shot("pond");
  await stamp(6);
  await click("#order");
  await shot("portrait");
  await click("[data-close]");
  assert.equal(await page.locator("[data-prop]").count(),45);
  await run(()=>{
    const L=window.__ljw;
    for(let i=0;i<5;i++) document.getElementById("mist").click();
    if (L.props.get(1).rec.mists[1] !== 3) throw Error("Mist limit");
    L.clock(3);
  });
  await page.waitForFunction(()=>window.__ljw.props.get(1).rec.stage===2);
  await click("#menu"); await click("#shelf"); await shot("shelf");
  await click('[data-slot="1"]');
  assert.equal(await run(()=>window.__ljw.log.length),0);
  await run(()=>{build("tree",0,0);});
  await click("#order"); await click('[data-slot="0"]');
  await page.reload();
  await page.waitForFunction(()=>window.__ljw);
  assert.equal((await stamps()).length,6);
  assert.ok(await run(()=>window.__ljw.saveState.journal.ladybird && window.__ljw.habitat.facts.floatingPad));
  await run(()=>{const L=window.__ljw;L.startReplay();L.stopReplay();});
  assert.equal((await stamps()).length,6);
  if (process.argv.includes("--all")) {
    const {chapters}=await import("./chapters.mjs");
    await chapters(page,out,6);
  }
  // Simulate a previous installation, with one hand-placed Fern.
  await page.addInitScript(() => {
    localStorage.removeItem("ljw_v2");
    localStorage.removeItem("ljw_v3");
    localStorage.setItem("ljw_proto_v1", JSON.stringify({v:1,done:true,log:[
      {k:"add",id:1,t:"frog",x:0,z:0,r:0,g:1}
    ]}));
  });
  await page.reload();
  await page.waitForFunction(()=>window.__ljw && window.__ljw.props.has(1));
  assert.deepEqual(await stamps(),["welcome"]);
  assert.equal(await run(()=>window.__ljw.wildlife.fern.visible),false);
  assert.ok(await run(()=>JSON.parse(localStorage.getItem("ljw_proto_v1")).done));
}
