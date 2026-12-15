// Observe the production bundle's own frame counter, on a GPU-equipped Mac.
// node dev/pacing-browser.mjs /path/to/game-dist-ios/index.html
import assert from "node:assert/strict";
import {chromium,devices} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
  const p=await browser.newPage({...devices["iPhone 12"],defaultBrowserType:"chromium"});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(process.argv[2]).href+"?fps=1");
  await p.evaluate(()=>{
    const counter=document.querySelector("#fps");
    window.samples=[];
    new MutationObserver(()=>samples.push(parseFloat(counter.textContent)))
      .observe(counter,{childList:true});
    window.JarHost.start(null,false,"1.0.0");
  });
  const sample=async (label,n)=>{
    await p.waitForFunction(n=>samples.length>=n,n);
    const values=await p.evaluate(()=>samples.splice(0));
    console.log(label,values);
    return values;
  };
  const watching=await sample("launch and watching",11);
  await p.locator("#menu").click();
  const menu=await sample("touch and menu",6);
  await p.locator("#sheet [data-close]").first().click();
  const resume=await sample("return",3);
  assert.deepEqual(errors,[]);
  assert.ok(watching.slice(-3).every(f=>f>0&&f<=32));
  assert.ok(menu.slice(-3).every(f=>f>0&&f<=22));
  if(Math.max(...watching.slice(0,5))>40)
    assert.ok(Math.max(...resume)>30,"touch should release the cap");
}finally{await browser.close()}
