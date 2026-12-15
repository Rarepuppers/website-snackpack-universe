import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try{
 const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
 const errors=[];
 page.on("pageerror",e=>{console.error(e);errors.push(e.message)});
 page.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(-500))});
 page.setDefaultTimeout(90000);
 await page.goto(pathToFileURL(process.argv[2]).href+"?q="+(process.env.TIER||"low"));
 await page.waitForFunction(()=>window.__ljw);
 const {rainTest}=await import("./rain-test.mjs");
 await rainTest(page,process.argv[3]);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
