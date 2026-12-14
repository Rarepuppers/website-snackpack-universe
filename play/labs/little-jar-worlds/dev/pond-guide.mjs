// Pass an isolated HTML build from dev/preview.mjs.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const p=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  p.setDefaultTimeout(90000);
  await p.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  const tap=s=>p.tap(s);
  const shot=async name=>{if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"});};
  const ring=async()=>{
    const r=p.locator("#seed-spot");
    await r.waitFor({state:"visible"});
    const b=await r.boundingBox();
    return [b.x+b.width/2,b.y+b.height/2];
  };
  await tap("#home");await tap('[data-slot="1"]');await tap("#first-jar");await tap("#pond-start");
  await p.mouse.move(...await ring());await p.mouse.down();
  await p.waitForFunction(()=>window.__ljw.ground.maxHeight()>.09);
  await p.mouse.up();
  await p.waitForFunction(()=>document.querySelector("#coach").textContent.startsWith("2/3"));
  await tap("#coach");await p.touchscreen.tap(...await ring());
  await p.waitForFunction(()=>window.__ljw.pond.cells.length>0);
  await tap("#undo");
  await p.waitForFunction(()=>!window.__ljw.pond.cells.length);
  await p.touchscreen.tap(...await ring());await tap("#coach");await tap('[data-mood="3"]');
  await p.waitForFunction(()=>window.__ljw.saveState.jars[1].pondGuide==="done");
  console.log("Pond, undo, firefly passed");
  await shot("pond");
  await tap("#journal");
  assert.match(await p.textContent('[data-visit="firefly"]'),/Visiting now/);
  await shot("habitats");
  await tap("#journal-soil");
  assert.match(await p.textContent("#sheet"),/six letters/);
  await tap("#sheet [data-close]");
  await p.evaluate(()=>{
    const g=window.__ljw;
    g.saveState.jars[0].stamps.push("welcome","crossing","sun","picnic","pond","evening");
    for(const [t,x] of [["fern",-.3],["litter",.1]]){
      g.groupUp();g.push({k:"add",id:g.nextId(),t,x,z:0});
    }
    g.updateOrder();
  });
  await tap("#journal");await tap("#journal-soil");
  await p.waitForSelector("#worm-focus");await p.waitForTimeout(650);await shot("underground");
  await tap("#worm-focus");await tap("#photo-done");await tap("#home");
  assert.match(await p.textContent('[data-slot="1"]'),/Fern matures/i);
  assert.equal(await p.locator('[data-slot="2"] .habitat-state').count(),0);
  await shot("next-growth");
  await tap('[data-slot="1"]');await p.evaluate(()=>window.__ljw.clock(5));await tap("#home");
  assert.match(await p.textContent('[data-news="1"]'),/fern grew/i);
  assert.deepEqual(errors,[]);
  console.log("Journal, worm, macro and shelf passed");
} finally {await browser.close();}
