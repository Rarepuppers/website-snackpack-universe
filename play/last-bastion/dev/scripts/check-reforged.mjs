import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const port=44569;
const host=spawn(process.execPath,["scripts/serve-static.mjs"],{env:{...process.env,PORT:String(port)},cwd:"../../..",windowsHide:true,stdio:"ignore"});
let browser;
try{
  for(let n=0;n<100;n++){
    if(host.exitCode!==null)throw Error("Local server stopped");
    if(await fetch("http://127.0.0.1:"+port+"/play/last-bastion/",{method:"HEAD"}).then(r=>r.ok,()=>false))break;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:"block"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/game-assets/game.js",async route=>{
    const response=await route.fetch();
    const body=await response.text();
    await route.fulfill({response,body:body.replace(/postBoot:([\w$]+)=>\{/,(_,arg)=>"postBoot:"+arg+"=>{window.__qaGame="+arg+";")});
  });

  page.on('pageerror',err=>console.log(err.message));
  if(process.argv.includes("--cap")){
    await page.goto("http://127.0.0.1:"+port+"/play/last-bastion/?scenario=density-capacity&debug=1");
    await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
    await page.evaluate(()=>window.__qaGame.scene.getScenes(true).find(s=>s.simulation).saveStore.updateSettings({combatResolution:"540p"}));
  }
  if(process.argv.includes("--sectors")){
    for(const [index,theme] of ["bastion-standard","arctic-relay","bastion-logistics","machine-foundry","science-wing","toxic-bloom","alien-hive","void-approach"].entries()){
      await page.goto("http://127.0.0.1:"+port+"/play/last-bastion/?scenario=brood-warden&debug=1&seed=61061&theme="+theme+(index===7?"&effects=low&flash=0":""));
      await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
      const keys=await page.evaluate(()=>window.__qaGame.textures.getTextureKeys());
      console.log(theme,keys.filter(k=>k.startsWith("reforged-ground")));
      assert.ok(keys.includes("reforged-ground-"+index));
      if(index===7)assert.ok(keys.includes("ascendancy-contacts")&&!keys.includes("reforged-siege"));
      await page.waitForTimeout(380);
      await page.screenshot({path:"../.qa-runtime/ref-sector"+index+".png"});
    }
    await page.evaluate(()=>window.__qaGame.scene.getScenes(true).find(s=>s.simulation).saveStore.updateSettings({effectQuality:"auto",reducedFlashEnabled:false}));
  }
  for(const width of process.argv.includes('--menus')?[]:[1920,3840]){
    await page.setViewportSize({width,height:width*9/16});
    const theme=width===1920?'bastion-standard':'arctic-relay';
    await page.goto("http://127.0.0.1:"+port+"/play/last-bastion/?scenario=density-capacity&debug=1&seed=61061&theme="+theme);
    await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
    const sample=await page.evaluate(()=>{
      const scene=window.__qaGame.scene.getScenes(true).find(s=>s.simulation);
      const sim=scene.simulation;
      const a=sim.playerPosition;
      const roles=[0,3,2,14,15,11];
      for(const [i,role] of roles.entries()){
        const id=sim.spawnEnemy("scuttler",{x:a.x-6+2*i,y:a.y+3});
        const e=sim.enemies.find(v=>v.id===id);
        e.broodIndex=role;e.mutationTimer=2.4;e.health=e.maxHealth=100;
      }
      sim.spawnEnemy('brood-warden',{x:a.x+4,y:a.y-2});
      return [sim.enemies.length,scene.settings.combatResolution,scene.game.canvas.width,scene.textures.getTextureKeys().filter(k=>k.startsWith('reforged'))];
    });
    console.log(width,sample);
    await page.waitForTimeout(950);
    await page.screenshot({path:'../.qa-runtime/ref-'+width+'.png'});
    await page.waitForFunction(()=>window.__displayPresentationAudit?.framePacing?.ready,null,{timeout:60000});
    console.log(await page.evaluate(()=>window.__displayPresentationAudit.framePacing.p95FrameMilliseconds));
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto("http://127.0.0.1:"+port+"/play/last-bastion/?seed=616&debug=1");
  await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
  const id=await page.evaluate(()=>{
    const scene=window.__qaGame.scene.getScenes(true).find(s=>s.simulation);
    const sim=scene.simulation;
    const index=sim.weaponInventory.rack.findIndex(s=>s.tile);
    const tile=sim.weaponInventory.rack[index].tile;
    tile.weaponId="marauder-ar";
    sim.decisionQueue.length=0;
    sim.securedScrap=1000;
    for(let n=0;n<14;n++)sim.field.level();
    sim.openField(true);
    for(let n=0;n<3;n++)if(!sim.chooseOption("tune-"+index))throw Error("Tune "+n);
    return index;
  });
  const click=name=>page.locator('[data-id="'+name+'"]').click({timeout:6000});
  await click("gear-"+id);
  await page.locator(".lb-demo img").evaluateAll(async imgs=>{
    await Promise.all(imgs.map(img=>img.decode()));
    if(imgs.length!==4)throw Error("Expected four inspection poses");
    for(const [pose,t] of [100,835,945,1040].entries()){
      for(const img of imgs)for(const a of img.getAnimations()){a.pause();a.currentTime=t}
      const shown=imgs.filter(i=>Number(getComputedStyle(i).opacity)>0);
      if(shown.length!==1||shown[0]!==imgs[pose])throw Error("Inspection pose "+pose);
    }
    for(const img of imgs)for(const a of img.getAnimations())a.currentTime=0;
  });
  await page.screenshot({path:"../.qa-runtime/ref-detail.png"});
  await click("cancel");
  await click("book");
  await click("tab-8");
  await page.screenshot({path:"../.qa-runtime/ref-book.png"});
  for(const [tab,total] of [[8,72],[9,38],[7,16],[10,10],[1,null]]){
    if(tab!==8)await click("tab-"+tab);
    if(total)assert.equal(await page.locator(".lb-book article").count(),total);
    await page.screenshot({path:"../.qa-runtime/ref-tab"+tab+".png"});
  }
  assert.deepEqual(errors,[]);
}finally{await browser?.close();host.kill()}
