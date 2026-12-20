import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {routes,conditions,grants} from '../seed-post.js';
import {PROPS,buildProp,setGrowth} from '../props.js';
import {visitorIncluded} from '../access.js';

// buildProp also creates a shared shadow sprite. No rasterization in Node.
globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
const book=Object.fromEntries(routes.map(r=>[r.id,{bits:3}]));
assert.equal(grants("woodland",book,false).length,5);
assert.equal(new Set(grants("build",book,false)).size,20);
for(const r of routes){
  assert.equal(visitorIncluded(r.guest[0],false),!r.to);
  for(const id of r.pieces){
    const obj=buildProp(id);
    for(const form of [0,1]){
      obj.userData.form=form;
      if(id===r.pieces[0])setGrowth(obj,id,2,1);
      const geo=obj.children[0].geometry;
      assert(geo.attributes.position.count>0&&geo.attributes.position.array.every(Number.isFinite),PROPS[id].name);
    }
  }
}
const ground={heightAt:()=>0,topMaterialAt:()=>"moss"};
const pond={at:x=>x>0?.1:0,bank:x=>x<=0&&x>-.2,cells:[{x:.02,z:0}],basin:x=>x>.24?2:1};
const p=(x,t)=>({x,z:0,t});
assert.deepEqual(conditions(routes[0],p(-.3),[p(-.4,"leafplate")],ground,pond),[true,false]);
assert.deepEqual(conditions(routes[0],p(-.1),[],ground,pond),[false,true]);
assert.deepEqual(conditions(routes[1],p(-.1),[p(.3,"corkboat"),p(-.12,"splitdock")],ground,pond),[false,false]);
assert.deepEqual(conditions(routes[1],p(.1),[p(.13,"corkboat"),p(-.12,"splitdock")],ground,pond),[false,true]);
for(const r of routes.slice(2))assert.deepEqual(conditions(r,p(-.1),r.pieces.slice(1,3).map(t=>p(-.1,t)),ground,pond),[true,true]);
const browser=await chromium.launch({args:process.env.LJW_METAL?["--use-angle=metal","--enable-gpu"]:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try{
 const errors=[];
 for(const width of [320,390]){
  const page=await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true});
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message.slice(0,250))});
  await page.addInitScript(()=>{
    window.messages=[];window.ReactNativeWebView={postMessage:s=>messages.push(JSON.parse(s))};
    window.click=(...ids)=>ids.forEach(id=>{
      const b=document.getElementById(id);
      if(!b)throw Error("Missing "+id+" in "+document.getElementById("sheet").innerText);
      b.click();
    });
    window.state=()=>messages.findLast(m=>m.type==="save").data;
  });
  await page.goto(pathToFileURL(process.argv[2]).href+"?q="+(width===320?"low":"high"));
  await page.waitForFunction(()=>window.JarHost);
  const shot=async name=>{if(process.env.LJW_SHOTS)await page.screenshot({path:process.env.LJW_SHOTS+"/"+name+width+".png"});};
  const click=(...ids)=>page.evaluate(ids=>click(...ids),ids);
  await page.evaluate(reduced=>{
    localStorage.setItem("ljw_v3","{bad");
    const jars=["woodland","build","nook","bakery","hollow","stillwater","sunstone","cloud"].map(worldId=>({worldId,stamps:["first"],log:[]}));
    JarHost.start(JSON.stringify({v:3,slot:0,jars,savedAt:91,reduced,stamps:["welcome","crossing","sun","picnic","pond","evening"]}),false,"1.1.0");
    if(localStorage.ljw_v3_unreadable!=="{bad")throw Error("Damaged bytes not preserved");
    const old=state().savedAt;
    click("retry");JarHost.saved(state().savedAt,false);JarHost.saved(old,true);
    if(document.getElementById("retry").hidden)throw Error("Stale acknowledgement");
    click("retry");JarHost.saved(state().savedAt,true);
    if(!document.getElementById("retry").hidden)throw Error("Retry did not recover");
    click("order","album-post","mail-ferry");
    if(messages.at(-1).type!=="store")throw Error("Paid gate");
  },width===320);
  await shot("inbox");
  for(const r of routes){
    if(r.id==="ferry")await page.evaluate(()=>{JarHost.access(true);click("journal","journal-post")});
    await click("mail-"+r.id);
    await shot("letter-"+r.id);
    for(const i of [0,1]){
      await click("form-"+i,"post-sample","post-grow");
      if(!i&&r.id==="rain"){
        await click("post-back");
        assert.equal(await page.evaluate(()=>state().post.rain.bits),0);
        await click("post-sample","post-grow");
      }
      if(await page.textContent("#post-keep")==="See what happened")await click("post-keep");
      await shot(r.id+i);
      assert(await page.evaluate(()=>document.getElementById("sheet").scrollWidth<=document.getElementById("sheet").clientWidth+1));
      await click("post-keep");
      if(!i&&r.to)await click("send-copy");
    }
    await click("post-reply");await shot("reply-"+r.id);
    await click("post-back","post-back");
  }
  await click("post-print");await shot("print");
  assert.deepEqual(await page.evaluate(()=>Object.values(state().post).map(l=>[l.bits,l.sent,l.read])),routes.map(()=>[3,true,true]));
  assert.equal(await page.evaluate(()=>state().jars.flatMap(j=>j.log).length),0);
  await page.evaluate(()=>JarHost.access(false));
  assert.equal(await page.locator("[data-prop]").count(),46);
  await page.reload();
  await page.waitForFunction(()=>window.JarHost);
  await page.evaluate(()=>{JarHost.start('{"unreadable":true}',true,"1.1.0");click("journal","journal-post","post-print")});
  assert.equal(await page.locator("#post-printout").count(),1);
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log("Both sizes, 20 pieces, all eight encounters, receipts, recovery, reloading and relock passed");
}finally{await browser.close()}
