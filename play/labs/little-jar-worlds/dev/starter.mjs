// node dev/starter.mjs /path/to/dev/preview-output.html
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(90000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  await page.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  const tap=selector=>page.tap(selector);
  const state=()=>page.evaluate(()=>window.__ljw.saveState);
  const step=async n=>{
    await page.waitForFunction(n=>document.querySelector("#coach").textContent.startsWith(n+"/5"),n);
    console.log(await page.textContent("#coach"));
  };
  const place=async()=>{
    const ring=page.locator("#seed-spot");
    await ring.waitFor({state:"visible"});
    const {x,y,width,height}=await ring.boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  const shot=async name=>{if(process.env.LJW_SHOTS)await page.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"});};
  await page.waitForSelector("#first-jar");
  await shot("start");
  await tap("#first-jar"); await tap("#pause-jar");
  assert.equal((await state()).firstJar,"paused");
  await tap("#menu"); await tap("#m-first"); await tap("#begin-jar");
  await step(1); await shot("ring"); await place(); await step(2);
  await tap("#undo"); await step(1); await place(); await step(2);
  await tap("#coach"); await place(); await step(3);
  await tap("#first-jar"); await page.reload(); await page.waitForSelector("#coach");
  assert.equal((await state()).firstJar,"paused");
  await tap("#menu"); await tap("#m-first"); await tap("#begin-jar");
  await step(3);
  await page.reload(); await step(3);
  await tap("#coach"); await place(); await step(4);
  await tap("#coach"); await place(); await step(5);
  await tap("#coach"); await tap("[data-mood='2']");
  await page.waitForFunction(()=>window.__ljw.saveState.firstJar==="done");
  await page.waitForSelector("#rain-note");
  assert.match(await page.textContent("#rain-note"),/snail/);
  await tap("#rain-dismiss");
  await page.waitForSelector("#visitor");
  assert.deepEqual((await state()).jars[0].stamps,["welcome"]);
  await page.waitForTimeout(1800); await shot("snail");
  await tap("#menu"); await tap("#m-first");
  assert.match(await page.textContent("#sheet"),/Life in Woodland/);
  assert.deepEqual(errors,[]);
  console.log("First jar, decline, undo, pause, resume, reload and snail passed");
} finally { await browser.close(); }
