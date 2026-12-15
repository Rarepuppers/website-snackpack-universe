import assert from "node:assert/strict";
export async function rainTest(page,out){
 await page.evaluate(()=>{
   const {push,nextId,saveState,rebuild,updateOrder}=window.__ljw;
   saveState.firstJar="done";
   saveState.stamps.push("welcome");
   saveState.jars[0].sky="manual";
   for(const m of ["soil","moss"])for(let i=0;i<10;i++)push({k:"pour",m,x:-.23,z:0});
   push({k:"add",id:nextId(),t:"fern",x:-.23,z:0});
   push({k:"add",id:nextId(),t:"lantern",x:.2,z:.12});
   push({k:"mood",v:2});
   rebuild();updateOrder();window.__ljw.wildlife.wait=0;
 });
 await page.waitForFunction(()=>window.__ljw.wildlife.models.snail.visible);
 const shot=async name=>page.screenshot({path:out+"-"+name+".png"});
 await shot("wide");
 await page.evaluate(()=>{
   const {wildlife:w}=window.__ljw;
   if(w.current.id!=="snail")w.swap();
   document.querySelector("#visitor").click();
   document.querySelector('[data-guest="0"]')?.click();
 });
 await page.waitForSelector("#photo-done");
 await shot("look");
 const click=async(...ids)=>page.evaluate(ids=>{
   for(const id of ids){
     const b=document.querySelector(id);
     if(!b)throw Error("Missing "+id+" in "+document.querySelector("#sheet").dataset.kind);
     b.click();
   }
 },ids);
 const state=()=>page.evaluate(()=>window.__ljw.saveState);
 await click("#photo-save");
 assert.ok((await state()).journal.snail,"Snail must be visible in portrait");
 await click("#photo-save");
 await page.waitForSelector("#replace-photo");
 const prior=(await state()).journal.snail;
 await click("#sheet [data-close]");
 assert.equal((await state()).journal.snail,prior);
 await page.evaluate(()=>{
   const storage=Storage.prototype.setItem;
   try{
     Storage.prototype.setItem=()=>{throw new DOMException("Quota","QuotaExceededError")};
     document.querySelector("#photo-save").click();
     document.querySelector("#replace-photo").click();
   }finally{Storage.prototype.setItem=storage}
 });
 assert.equal((await state()).journal.snail,prior);
 await click("#retry","#photo-done","#menu","#life","#rain-book");
 await shot("book");
 await click('[data-story="0"]','[data-rain="0"]',"#photo-done");
 assert.ok(!(await state()).rainBook?.[0],"An interrupted trail grants nothing");
 if(!process.env.ANIMATE)await page.evaluate(()=>window.__ljw.saveState.reduced=true);
 await click("#menu","#life","#rain-book",'[data-story="0"]','[data-rain="0"]');
 await page.waitForFunction(()=>window.__ljw.saveState.rainBook?.[0]);
 await shot("trail");
 await click("#photo-done","#menu","#life","#pin-view");
 await page.evaluate(()=>{
   const l=window.__ljw;
   l.clock(12);l.updateOrder();
 });
 await click("#menu","#life","#rain-book",'[data-story="2"]','[data-rain="0"]',"#other-jar");
 assert.equal((await state()).slot,1);
 const [x,y]=await page.evaluate(()=>[innerWidth*.5,innerHeight*.56]);
 await page.mouse.click(x,y);
 assert.ok((await state()).jars[1].log.some(e=>e.rainOrigin),"Cutting planted");
 await click("#undo");
 assert.ok(!(await state()).jars[1].log.some(e=>e.rainOrigin));
 await click("#redo");
 await page.evaluate(()=>window.__ljw.clock(12));
 await click("#menu","#life","#change-0");
 await page.waitForSelector("#curl-look");
 await shot("curls");
 await click("#curl-look","#photo-done","#home",'[data-slot="0"]');
 await page.evaluate(()=>{
   const l=window.__ljw;
   l.saveState.stamps.push("crossing","sun","picnic","pond");
   l.groupUp();l.push({k:"water",x:.47,z:0});
   l.groupUp();l.push({k:"banks",x:.47,z:0});
   for(const [t,x,z] of [["lily_pad",.47,0],["stone",.725,0]]){
     l.groupUp();l.push({k:"add",t,x,z,id:l.nextId()});
   }
   l.updateOrder();
 });
 await page.waitForFunction(()=>window.__ljw.wildlife.fern.visible);
 await click("#menu","#life","#rain-book",'[data-story="1"]','[data-rain="0"]');
 await page.waitForFunction(()=>window.__ljw.saveState.rainBook?.[1]);
 await shot("bank");
 await click("#photo-done","#menu","#life","#compare","#make-pair");
 await page.waitForSelector("#pair-drops");
 await shot("postcard");
 await click("#pair-text","#pair-drops","#sheet [data-close]");
 const book=(await state()).rainBook;
 assert.equal(Object.keys(book).length,3);
 await page.reload();
 await page.waitForFunction(()=>window.__ljw);
 assert.deepEqual((await state()).rainBook,book);
 assert.equal((await state()).stamps.length,5);
 await page.evaluate(()=>{
   const L=window.__ljw;
   L.clock(720);
   L.groupUp();L.push({k:"del",id:1});L.updateOrder();
 });
 await click("#home",'[data-slot="1"]',"#menu","#life","#rain-book",'[data-story="2"]','[data-rain="0"]');
 assert.equal(await page.textContent("#origin-name"),"Mossy Woodland");
 assert.deepEqual((await state()).rainBook,book);
 console.log("Rain stories, cancellation, portraits, cross-jar cutting, Undo, pair and reload passed");
}
