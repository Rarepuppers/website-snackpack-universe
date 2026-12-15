// Exercise the native bundle with the Pixel user agent, including first touch.
import assert from "node:assert/strict";
import {chromium,devices} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
  const page=await browser.newPage({...devices["Pixel 7"],reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(process.argv[2]).href+"?fps=1");
  await page.evaluate(()=>{
    const counter=document.querySelector("#fps");
    window.samples=[];
    new MutationObserver(()=>samples.push(parseFloat(counter.textContent))).observe(counter,{childList:true});
    window.JarHost.start(null,false,"1.0.0");
  });
  await page.waitForFunction(()=>samples.length>=12);
  const idle=await page.evaluate(()=>samples.splice(0));
  console.log("launch and reduced motion",idle);
  assert.ok(idle.slice(-3).every(n=>n>=4&&n<=8));
  await page.locator("#menu").click();
  await page.waitForFunction(()=>samples.length>=3);
  const wake=await page.evaluate(()=>samples.splice(0));
  console.log("menu touch",wake);
  assert.ok(Math.max(...wake)>10);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
