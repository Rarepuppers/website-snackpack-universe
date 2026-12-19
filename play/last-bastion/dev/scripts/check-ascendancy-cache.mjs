import {chromium} from "@playwright/test";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const live=process.argv.includes("--live");
const port=44568;
const origin=live?"https://www.snackpackuniverse.com":"http://127.0.0.1:"+port;
const host=live?null:spawn(process.execPath,["scripts/serve-static.mjs"],{cwd:"../../..",env:{...process.env,PORT:String(port)},windowsHide:true,stdio:"ignore"});
const expected=/const LAST_BASTION_RELEASE = "([^"]+)"/.exec(await readFile("../../../sw.js","utf8"))[1];
const name="last-bastion-"+expected;
let browser;
try{
  if(host){
    for(let i=0;i<100;i++){
      if(host.exitCode!==null)throw Error("Local server exited");
      if(await fetch(origin+"/play/last-bastion/",{method:"HEAD"}).then(r=>r.ok,()=>false))break;
      await new Promise(done=>setTimeout(done,100));
    }
  }
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.url().includes("/last-bastion/game-assets/")&&r.status()>=400)errors.push(r.url())});
  await page.goto(origin+"/play/last-bastion/",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
  const keys=await page.evaluate(()=>caches.keys());
  console.log(origin,keys);
  assert.ok(keys.includes(name));
  await page.getByRole("button",{name:/AFTERMATH/}).click({timeout:15000});
  await page.getByRole("button",{name:"Deploy",exact:true}).waitFor({timeout:10000});
  await page.getByRole("heading",{name:/Aftermath/i}).waitFor();
  await page.screenshot({path:"../.qa-runtime/ex-"+(live?"hosted":"local")+".png"});
  console.log("Aftermath bridge reached from main menu");
  await page.getByRole("button",{name:"Deploy",exact:true}).click();
  for(const name of [/^Escort the families/,/^Pass the signal/,/^Horde/]){
    await page.getByRole("button",{name}).click({timeout:10000});
  }
  await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined,null,{timeout:30000});
  await page.waitForTimeout(1000);
  await page.screenshot({path:"../.qa-runtime/ex-"+(live?"livefight":"localfight")+".png"});
  console.log("First Aftermath Horde loaded");
  await page.goto(origin+"/play/last-bastion/?screen=game&seed=616&debug=1",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__combatAccessibilityAudit!==undefined);
  for(let n=0;n<10;n++){
    await page.keyboard.press("1");
    await page.waitForTimeout(170);
    await page.keyboard.press("i");
    if(await page.locator("[data-id=book]").isVisible())break;
  }
  await page.locator("[data-id=book]").click({timeout:5000});
  await page.locator("[data-id=tab-8]").click({timeout:5000});
  assert.equal(await page.locator(".lb-book article").count(),72);
  await page.screenshot({path:"../.qa-runtime/asc-"+(live?"hosted":"local")+".png"});
  const files=await page.evaluate(async name=>(await (await caches.open(name)).keys()).map(r=>r.url.split("/").at(-1)),name);
  for(const file of ["game.js","PrototypeScene.js","CombatSimulation.js","reforged-arms-0.webp","reforged-brood.webp","reforged-suits.webp","Bridge.js","Bridge.css","ReforgedIcons.js"])assert.ok(files.includes(file),file);
  console.log("Legends 72, cached files",files.length);
  assert.deepEqual(errors,[]);
}finally{await browser?.close();host?.kill()}
