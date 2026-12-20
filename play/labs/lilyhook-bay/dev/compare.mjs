import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";
const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_HOME||"../../..","package.json"))("playwright");
const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:process.argv.includes("--wide")?{width:844,height:390}:{width:390,height:844}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 p.on("console",m=>{if(m.type()==="error"){console.log(m.text().slice(0,300));errors.push(m.text())}});
 const out=process.argv[3];fs.mkdirSync(out,{recursive:true});
 await p.goto(pathToFileURL(resolve(process.argv[2])).href);
 await p.waitForTimeout(1600);
 for(const d of [12,54,108]){
   await p.locator("#compare button").filter({hasText:d+" m"}).click({timeout:6000});
   for(const label of ["new","old"]){
     await p.waitForTimeout(400);
     await p.screenshot({path:resolve(out,d+"-"+label+".png")});
     await p.click("#which");
   }
   await p.click("#play");await p.mouse.move(180,332);await p.mouse.down();await p.mouse.move(75,350,{steps:4});await p.mouse.up();
   await p.waitForTimeout(300);
   assert.notEqual(await p.locator("#depth").textContent(),String(d));
 }
 assert.deepEqual(errors,[]);
 console.log("Playable comparisons OK");
}finally{await browser.close()}
