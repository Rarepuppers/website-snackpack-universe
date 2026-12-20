import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";
const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_HOME||"../../..","package.json"))("playwright");
const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({reducedMotion:process.argv.includes("--small")?"reduce":"no-preference",viewport:process.argv.includes("--small")?{width:320,height:568}:process.argv.includes("--wide")?{width:844,height:390}:{width:390,height:844}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 p.on("console",m=>{if(m.type()==="error"){console.log(m.text().slice(0,300));errors.push(m.text())}});
 const out=process.argv[3];fs.mkdirSync(out,{recursive:true});
 await p.goto(pathToFileURL(resolve(process.argv[2])).href+(process.argv.includes("--small")?"?q=low&sky=rain":""));
 await p.waitForTimeout(1600);
 for(const [id,scale] of Object.entries({lily:1,lantern:3,deep:5,kelp:2})){
  await p.selectOption("#compare select",id);
  for(const d of [6,27,54].map(n=>n*scale)){
   await p.locator("#compare button").filter({hasText:d+" m"}).click({timeout:6000});
   for(const label of ["new","old"]){
     await p.waitForTimeout(400);
     await p.screenshot({path:resolve(out,id+"-"+d+"-"+label+".png")});
     await p.click("#which");
   }
   await p.click("#play");await p.mouse.move(180,332);await p.mouse.down();await p.mouse.move(75,350,{steps:4});await p.mouse.up();
   await p.waitForFunction(start=>document.querySelector("#depth").textContent!==start,String(d),{timeout:6000});
   assert.notEqual(await p.locator("#depth").textContent(),String(d));
 }
  console.log(id,"OK");
 }
 assert.deepEqual(errors,[]);
 console.log("Playable comparisons OK");
}finally{await browser.close()}
