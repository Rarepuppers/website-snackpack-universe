import assert from "node:assert/strict";
import path from "node:path";

// Draw each example from its earned tray. Keep existing letters' furniture
// in place so later cards exercise overlaps, switches and multiple sockets.
export async function chapters(page,out,woodland=0) {
  const run = fn=>page.evaluate(fn);
  const shot = name=>page.screenshot({path:path.join(out,name+".png")});
  await run(()=>{
    const L=window.__ljw;
    window.click=id=>document.getElementById(id).click();
    window.edit=ev=>{L.groupUp(); L.push(ev);L.updateOrder();};
    window.build=(t,x,z,extra={})=>{
      if (!document.querySelector('[data-prop="'+t+'"]')) throw Error("Locked "+t);
      const id=L.nextId();
      edit({k:"add",id,t,x,z,r:0,...extra}); return id;
    };
    window.onTop=(t,p,s=0)=>build(t,0,0,{p,s});
    window.mood=v=>edit({k:"mood",v});
    window.act=()=>click("coach");
    window.switchTo=i=>{click("menu"); click("shelf");document.querySelector('[data-slot="'+i+'"]').click();};
    window.check=n=>{
      const j=L.saveState.jars[L.saveState.slot];
      if(n>1) {
        click("order");
        if(document.querySelector("#claim")?.textContent!=="Stamp postcard") throw Error(document.querySelector("#sheet").textContent);
        click("claim");
      }
      if(j.stamps.length!==n) throw Error("Expected "+n+" got "+j.stamps);
    };
  });
  const inspect = async (id,name)=>{
    await page.waitForFunction(()=>window.__ljw.wildlife.friend.visible);
    await run(()=>{document.querySelector("#reward").hidden=true;});
    await page.waitForFunction(()=>window.__ljw.stage.moodT===1,null,{timeout:90000});
    await shot(name);
    assert.equal(await page.evaluate(i=>window.__ljw.saveState.jars[i].stamps.length,id),6);
    console.log(name,"completed");
  };
  await run(()=>{
    switchTo(2);
    const chair=build("armchair",-.16,.02);
    build("books",.38,.1);build("lamp",-.51,-.18);mood(2);check(1);
    const table=build("table",-.44,.32);onTop("mug",table);check(2);
    const shelf=build("shelf",.21,-.36);build("rug",.19,.04);onTop("books",shelf);check(3);
    build("ivy",-.38,-.41);mood(0);check(4);
    build("player",.51,-.14);act();check(5);
    onTop("throw",chair);act();check(6);
  });
  await inspect(2,"nook");
  await run(()=>{
    switchTo(3);
    const counter=build("counter",-.29,-.23);onTop("bread",counter);onTop("bell",counter,1);act();check(1);
    const oven=build("oven",.32,-.34);onTop("dough",oven);act();check(2);
    const rack=build("rack",-.37,.14);onTop("loaf",rack);onTop("butter",rack,1);check(3);
    onTop("jam",oven,1);act();
    const stand=build("stand",.1,.08);onTop("loaf",stand);onTop("tart",stand,1);mood(1);check(4);
    build("mug",.3,.36);build("coffee",.53,.22);act();check(5);
    build("awning",0,0,{p:"jar",s:7}); build("board",-.26,.47);mood(3);act();check(6);
  });
  await inspect(3,"bakery");
  await run(()=>{
    for(const i of [3,4]){
      click("menu");click("kitchen");document.querySelector('[data-kitchen="'+i+'"]').click();
      if(document.getElementById("serve").textContent!=="Serve")throw Error("Wrong recipe match");
      click("serve");
    }
    if(!window.__ljw.saveState.jars[3].recipes.includes("toast"))throw Error("Toast missing");
  });
  await run(()=>{
    const toast=document.getElementById("toast");
    const previous=toast.textContent;
    switchTo(4);
    if(previous && toast.textContent===previous && toast.classList.contains("on"))
      throw Error("Bakery message followed us into Firefly Hollow: "+previous);
    build("roots",-.48,-.29);build("moonflower",.4,-.23);mood(3);check(1);
    for (const x of [-.26,.26]) for(let i=0;i<16;i++) edit({k:"pour",m:"soil",x,z:0});
    edit({k:"water",x:0,z:0});
    build("reed",.26,0);build("perch",.52,.12);check(2);
    build("paper",0,0,{p:"jar",s:2});check(3);
    build("bridge",0,0);check(4);
    build("fairy",0,0,{p:"jar",s:7});build("chime",0,0,{p:"jar",s:5});mood(2);act();check(5);
    build("geode",-.42,.24);act();mood(3);act();act();check(6);
  });
  await inspect(4,"hollow");
  await run(()=>{click("menu");click("shelf");});
  if(woodland===6){
    await page.waitForSelector("#save-shelf[href]");
    assert.ok(await run(()=>document.querySelector("#save-shelf").href.length>50000));
  }
  await page.waitForFunction(()=>[...document.querySelectorAll("[data-live]")].filter(c=>c.getContext("2d").getImageData(0,0,1,1).data[3]).length>=3);
  await shot("shelf");
  await run(()=>{click("all-pieces");document.querySelector('[data-slot="1"]').click();});
  assert.equal(await page.locator("[data-prop]").count(),224);
  await page.reload();
  await page.waitForFunction(()=>window.__ljw);
  assert.deepEqual(await run(()=>window.__ljw.saveState.jars.map(j=>j.stamps.length)),[woodland,0,6,6,6,0,0,0]);
}
