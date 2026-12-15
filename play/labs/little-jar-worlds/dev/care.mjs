// node dev/care.mjs /absolute/path/to/preview.html /tmp/output-prefix
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 for(const q of ["low","high"]){
  const page=await browser.newPage({offline:true,viewport:q==="low"?{width:320,height:568}:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message.slice(0,180))});
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,240))});
  const click=(...ids)=>page.evaluate(ids=>{for(const id of ids){
    const b=document.querySelector(id);
    if(!b)throw Error("Missing "+id);
    b.click();
  }},ids);
  const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const shot=async name=>{
    if(process.argv[3])await page.screenshot({path:process.argv[3]+"-"+q+"-"+name+".png"});
  };
  const open=()=>click("#menu","#life","#grow-glass");
  const state=()=>page.evaluate(()=>__ljw.saveState.jars[0].glass);
  const count=()=>page.evaluate(()=>__ljw.props.size);
  await page.goto(pathToFileURL(process.argv[2]).href+"?q="+q);
  await page.waitForFunction(()=>window.__ljw);
  await page.evaluate(()=>{
    const l=__ljw;l.saveState.firstJar="done";l.saveState.reduced=true;
    for(const [t,x,z] of [["lantern",.4,.25],["log",-.36,.18],["fern",-.24,-.24]]){
      l.groupUp();l.push({k:"add",t,x,z,id:l.nextId()});
    }
    l.groupUp();l.push({k:"add",id:l.nextId(),p:2,s:0,t:"mug"});
    l.updateOrder();
  });
  await wait();
  const center=id=>page.evaluate(id=>{
    const l=__ljw,o=l.props.get(id).obj,v=o.position.clone();
    o.getWorldPosition(v);if(id===1)v.x+=.1;v.y+=id===1?.285:.06;v.project(l.stage.camera);
    return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2];
  },id);
  await page.tap('[data-tool="remove"]');
  await page.touchscreen.tap(32,180);
  assert.equal(await count(),4);
  const pos=await center(1);
  // A drag or cancelled touch must not delete anything.
  await page.mouse.move(...pos);await page.mouse.down();
  await page.mouse.move(pos[0]+16,pos[1]);await page.mouse.up();
  assert.equal(await count(),4);
  await page.mouse.move(...pos);await page.mouse.down();
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent("pointercancel",{pointerId:1})));
  await page.mouse.up();assert.equal(await count(),4);
  await page.evaluate(()=>{
    window.restoreStorage=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new DOMException("Full","QuotaExceededError")};
  });
  await page.touchscreen.tap(...pos);
  assert.equal(await count(),4);
  await page.evaluate(()=>{Storage.prototype.setItem=window.restoreStorage});
  await click("#retry");await wait();
  await page.waitForFunction(()=>!document.querySelector("#toast").classList.contains("on"));
  await page.waitForTimeout(300);
  await page.mouse.move(...pos);await page.mouse.down();
  await shot("remove");
  await page.mouse.up();
  assert.equal(await count(),3);
  await click("#undo");assert.equal(await count(),4);
  await click("#redo");assert.equal(await count(),3);
  await wait();
  await page.touchscreen.tap(...await center(2));
  await shot("confirm");
  await page.waitForSelector("#lift-confirm");
  await click("#sheet [data-close]");assert.equal(await count(),3);
  await click('[data-tool="remove"]');
  await page.touchscreen.tap(...await center(2));
  await click("#lift-confirm");assert.equal(await count(),1);
  await click("#undo");assert.equal(await count(),3);
  await page.evaluate(()=>{
    const l=__ljw;l.groupUp();l.push({k:"water",x:0,z:0});l.updateOrder();
  });
  await open();assert.equal(await page.locator("#polish").count(),0);
  await click('[data-mode="2"]',"#sheet [data-close]");
  await page.evaluate(()=>__ljw.clock(12));await wait();await open();
  const age=(await state()).patches.film.age;
  await click('[data-view="2"]');assert.equal(await page.locator("#use-cloth").count(),0);
  await click("#show-film","#use-cloth");
  await shot("cloth");
  const rub=async (end,height=.76)=>{
    const r=await page.locator(".cloth-lens canvas").last().boundingBox();
    await page.mouse.move(r.x+.1*r.width,r.y+height*r.height);await page.mouse.down();
    await page.mouse.move(r.x+end*r.width,r.y+height*r.height,{steps:18});await page.mouse.up();
  };
  await rub(.28);await click("#cloth-cancel");
  assert.ok(!(await state()).patches.film.cleared);
  await click("#use-cloth");
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException("Full","QuotaExceededError")}});
  await click("#wipe-now");
  assert.ok(!(await state()).patches.film.cleared);
  await page.evaluate(()=>{Storage.prototype.setItem=window.restoreStorage});
  await click("#use-cloth");await rub(.95);
  if(!await page.locator("#cloth-undo").count())await rub(.95,.46);
  await shot("rubbed");
  await page.waitForSelector("#cloth-undo");
  assert.ok((await state()).patches.film.cleared);
  await click("#cloth-undo");assert.equal((await state()).patches.film.age,age);
  await click("#use-cloth","#wipe-now","#cloth-photo");
  await page.waitForSelector("#photo-done");await click("#photo-done");
  await page.evaluate(()=>__ljw.saveState.stamps.push("welcome","crossing","sun","picnic","pond","shore"));
  await open();await click('[data-tend="plant"]');
  assert.equal(await page.getAttribute("#polish","aria-pressed"),"false");
  await click("#polish");
  await wait();await shot("polish");
  await page.reload();await page.waitForFunction(()=>window.__ljw);
  await wait();
  assert.equal(await page.evaluate(()=>__ljw.stage.glassUniforms.polish.value),1);
  assert.ok(!(await state()).patches.film.cleared);
  await open();await click("#polish");
  assert.equal(await page.getAttribute("#polish","aria-pressed"),"false");
  await click("#sheet [data-close]");
  await page.evaluate(()=>{
    const l=__ljw;
    l.groupUp();l.push({k:"mood",v:2});l.stage.setMood(2,true);l.updateOrder();
  });
  await wait();await shot("rain");
  await open();await click("#polish","#sheet [data-close]");
  await wait();await shot("clear");
  await click("#home",'[data-slot="1"]');await wait();
  assert.equal(await page.evaluate(()=>__ljw.stage.glassUniforms.polish.value),0);
  assert.deepEqual(errors,[]);
  console.log(q,"remove, groups, undo, cloth, photo and polish passed");
  await page.close();
 }
}finally{await browser.close()}
