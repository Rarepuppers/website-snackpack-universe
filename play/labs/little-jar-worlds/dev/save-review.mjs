// Run on either 1.0.1 or Seed Post native HTML.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 for(const file of process.argv.slice(2)){
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,offline:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.stack.slice(0,580)));
  await page.addInitScript(()=>{
    window.messages=[];
    window.ReactNativeWebView={postMessage:s=>messages.push(JSON.parse(s))};
    window.click=(...ids)=>ids.forEach(id=>document.getElementById(id).click());
    window.state=()=>messages.findLast(m=>m.type==="save").data;
  });
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(()=>{
    const log=[];
    for(const m of ["soil","moss"])for(let i=0;i<24;i++)log.push({k:"pour",m,x:-.3,z:0,g:1});
    log.push({k:"water",x:.1,z:-.3,g:2},{k:"add",t:"hanglantern",id:1,p:"jar",s:3,g:3},
      {k:"add",t:"glowshrooms",id:2,x:-.3,z:.12,g:4},{k:"mood",v:3,g:5});
    const initial={v:3,jars:[{log},{log:[]}],slot:0,savedAt:100,stamps:["welcome","crossing","sun","picnic","pond"]};
    localStorage.setItem("ljw_v3",JSON.stringify({...initial,jars:[{},{}],savedAt:200}));
    JarHost.start(JSON.stringify(initial),false,"QA");
    click("order","claim");
    window.signed=state().jars[0].portrait;
    if(!signed)throw Error(document.getElementById("sheet").innerText);
    document.querySelector("#sheet [data-close]").click();
    click("undo");
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){throw Error("Full")};
    click("menu","life","pin-view");
    const revision=state().savedAt;
    JarHost.saved(revision,false);JarHost.saved(revision-1,true);
    if(document.getElementById("retry").hidden)throw Error("Lost failed write");
    Storage.prototype.setItem=write;
    click("retry");JarHost.saved(state().savedAt,true);
    if(!document.getElementById("retry").hidden)throw Error("Retry");
  });
  await page.waitForTimeout(2050);
  assert(await page.evaluate(()=>state().jars[0].portrait===signed&&!!state().jars[0].before&&state().jars[0].log.at(-1).g===4));
  await page.reload();
  await page.evaluate(()=>{JarHost.start('{"unreadable":true}',false,"QA");click("order")});
  assert.equal(await page.evaluate(()=>state().stamps.length),6);
  assert.deepEqual(errors,[]);await page.close();
  console.log("Sixth stamp, immediate undo, save failure, retry and recovery passed",file);
 }
}finally{await browser.close()}
