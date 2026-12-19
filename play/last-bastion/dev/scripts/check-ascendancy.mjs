import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const port=44567;
const host=spawn(process.execPath,["scripts/serve-static.mjs"],{env:{...process.env,PORT:String(port)},cwd:"../../..",windowsHide:true,stdio:"ignore"});
let browser;
try{
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:"block"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/game-assets/game.js",async route=>{
    const response=await route.fetch();
    const body=await response.text();
    await route.fulfill({response,body:body.replace(/postBoot:([\w$]+)=>\{/,(_,arg)=>"postBoot:"+arg+"=>{window.__qaGame="+arg+";")});
  });
  await page.goto("http://127.0.0.1:"+port+"/play/last-bastion/?seed=616&debug=1");
  await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
  const sheets=await page.evaluate(async()=>{
    const sizes={foundry:[256,144],contacts:[128,432],colonies:[96,384],"foundry-life":[96,512],siege:[128,640],brood:[96,512]};
    const reforged={"arms-0":[256,144],"arms-1":[128,144],"arms-2":[128,144],"arms-3":[128,144],suits:[256,60],
      colonies:sizes.colonies,"foundry-life":sizes["foundry-life"],siege:sizes.siege,brood:sizes.brood};
    const results={};
    for(const [prefix,grids] of [["ascendancy",sizes],["reforged",reforged]])
    for(const [key,[size,count]] of Object.entries(grids)){
      const image=new Image();
      image.src="./game-assets/"+prefix+"-"+key+".webp";
      await image.decode();
      const columns=image.width/size;
      if(!Number.isInteger(columns)||columns*image.height/size!==count)throw Error("Grid "+key);
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      for(let i=0;i<count;i++){
        ctx.clearRect(0,0,size,size);
        ctx.drawImage(image,i%columns*size,Math.floor(i/columns)*size,size,size,0,0,size,size);
        const pixels=ctx.getImageData(0,0,size,size).data;
        let opaque=0;
        for(let a=3;a<pixels.length;a+=4)if(pixels[a]>128)opaque++;
        if(opaque<size*size*.025)throw Error("Empty frame "+key+" "+i);
      }
      results[prefix+"-"+key]=count;
    }
    return results;
  });
  console.log(sheets);
  const id=await page.evaluate(()=>{
    const scene=window.__qaGame.scene.getScenes(true).find(s=>s.simulation);
    const sim=scene.simulation;
    const index=sim.weaponInventory.rack.findIndex(s=>s.tile);
    const tile=sim.weaponInventory.rack[index].tile;
    sim.decisionQueue.length=0;
    sim.securedScrap=1000;
    for(let n=0;n<14;n++)sim.field.level();
    sim.openField(true);
    for(let n=0;n<3;n++)if(!sim.chooseOption("tune-"+index))throw Error("Tune "+n);
    return index;
  });
  const click=name=>page.locator('[data-id="'+name+'"]').click({timeout:6000});
  await click("gear-"+id);
  await click("tune-"+id);
  await click("yes");
  await page.locator(".lb-forged").waitFor({timeout:3000});
  await page.waitForTimeout(850);
  await page.screenshot({path:"../.qa-runtime/asc-forge.png"});
  await click("cancel");
  await click("book");
  await click("tab-8");
  assert.equal(await page.locator(".lb-book article").count(),72);
  assert.match(await page.locator(".lb-field strong").innerText(),/^1 \/ 72/);
  await page.screenshot({path:"../.qa-runtime/asc-collection.png"});
  await click("cancel");
  await click("exit");
  await page.waitForTimeout(900);
  assert.deepEqual(errors,[]);
  console.log("Tier V Tune, transformation, collection and return to combat passed");
}finally{await browser?.close();host.kill()}
