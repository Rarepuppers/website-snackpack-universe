// Test real offline HTML, independently of any store SDK.
import assert from "node:assert/strict";
import {chromium,devices} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:process.platform==="darwin"?["--use-angle=metal","--enable-gpu"]:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({...devices["iPhone 12"],defaultBrowserType:"chromium"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(90000);
  const url=pathToFileURL(process.argv[2]).href;
  async function open(suffix=""){
    await page.goto(url+suffix);
    await page.waitForFunction(()=>window.JarHost);
    await page.evaluate(()=>window.JarHost.start(null,false,"1.0.0"));
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  }
  async function check(mode,change=false){
    const result=await page.evaluate(change=>{
      document.getElementById("menu").click();
      if(change)document.getElementById("m-quality").click();
      const label=document.getElementById("m-quality").textContent;
      document.querySelector("#sheet [data-close]").click();
      return label;
    },change);
    assert.equal(result,"Graphics · "+mode);
  }
  await open();
  await check("fast");
  await check("best",true);
  await open();
  await check("best");
  await open("?q=high");
  await check("best");
  await open("?q=low");
  await check("fast");
  await open();
  await check("best");
  await check("fast",true);
  await open();
  await check("fast");
  assert.deepEqual(errors,[]);
  console.log("Phone default, manual choices, explicit benchmark quality and reload passed");
}finally{await browser.close()}
