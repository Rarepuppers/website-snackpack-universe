import assert from "node:assert/strict";
import path from "node:path";
export async function plus(page,out){
  const click=async(...ids)=>{
    for(const id of ids)await page.evaluate(id=>document.querySelector(id).click(),id);
  };
  const shot=async name=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await page.screenshot({path:path.join(out,name+".png")});
  };
  await page.evaluate(()=>{
    const L=window.__ljw;
    L.saveState.jars[0].stamps.push("welcome");
    L.saveState.reduced=true;
    for(const t of ["moss","water","banks"]){
      L.groupUp();
      if(t==="moss")for(let i=0;i<18;i++)L.push({k:"pour",x:0,z:0,m:t});
      else L.push({k:t,x:0,z:0});
    }
    for(const [t,x,z] of [["log",0,.42],["fern",-.48,.05],["fern",.46,0],["lily_pad",0,-.18],["lantern",-.25,0],["flowers",.25,0]]){
      L.groupUp();L.push({k:"add",id:L.nextId(),t,x,z});
    }
    L.updateOrder();
  });
  await page.waitForFunction(()=>window.__ljw.wildlife.friend.visible);
  await click("#menu","#life","#together","[data-like='0']");
  await shot("fern");
  await click("#menu","#life","#macro");
  await shot("portrait");
  await click("#photo-done","#mood","#studio");
  await page.evaluate(()=>{
    for(const [id,v] of [["season",3],["weather",1],["trim",1]]){
      const el=document.getElementById(id);el.value=v;el.onchange();
    }
  });
  await click("#sheet [data-close]");
  await shot("autumn");
  await click("#menu","#life","#seasons","#album-edit","[data-print='0']");
  await page.waitForFunction(()=>!document.getElementById("print-save").disabled);
  await shot("album");
  await click("#sheet [data-close]","#menu","#life","#nursery");
  await page.evaluate(()=>window.__ljw.clock(24));
  await click("#sheet [data-close]","#menu","#life","#archive","#hosts","[data-host='1']");
  await click("#sheet [data-close]","#home","[data-news='0']");
  await shot("growth");
  await click("#photo-done");
  await page.reload();
  await page.waitForFunction(()=>window.__ljw?.saveState.jars[0].broods);
  assert.deepEqual(await page.evaluate(()=>{
    const j=window.__ljw.saveState.jars[0];
    return [j.broods.length,j.cycle.host,j.panels.length,j.season,j.friendship.length,Object.keys(j.readStages).length];
  }),[1,3,1,3,1,1]);
  await click("#menu","#life","#growth-film");
  await shot("growth-film");
  await page.evaluate(()=>{
    const L=window.__ljw; L.stopReplay();
    for(const [t,x,z] of [["barktube",-.26,0],["fern",-.26,.033],["flowers",.24,.04],["hotel",.24,.11]]){
      L.groupUp();L.push({k:"add",id:L.nextId(),t,x,z});
    }
    L.groupUp();L.push({k:"mood",v:0});L.updateOrder();
    L.wildlife.wait=0;L.wildlife.pin="ladybird";
  });
  await page.waitForFunction(()=>window.__ljw.wildlife.companion && window.__ljw.saveState.jars[0].pollinated);
  await click("#visitor","[data-guest='1']");
  await shot("two-guests");
  assert.equal(await page.evaluate(()=>window.__ljw.wildlife.current.id),"bee");
  await click("#photo-done");
  await page.evaluate(()=>{
    const L=window.__ljw;L.groupUp();L.push({k:"mood",v:2});L.updateOrder();
    if(!L.saveState.jars[0].fed) {
      for(const [t,x,z] of [["litter",-.63,.14],["fern",-.67,.06]]){
        L.groupUp();L.push({k:"add",id:L.nextId(),t,x,z});
      }
      L.groupUp();L.push({k:"water",x:0,z:0,drain:true});L.updateOrder();
    }
  });
  await page.waitForFunction(()=>window.__ljw.saveState.jars[0].fed);
  console.log("Growth film, two simultaneous visitors, pollination and worm bonus passed");
  for(const [slot,t] of [[2,"books"],[3,"counter"],[4,"moonflower"]]){
    await click("#home","[data-slot='"+slot+"']");
    await page.evaluate(t=>{
      const L=window.__ljw;
      L.saveState.jars[L.saveState.slot].stamps.push("welcome");
      L.groupUp();L.push({k:"add",id:L.nextId(),t,x:0,z:0});L.updateOrder();
    },t);
    await page.waitForFunction(()=>window.__ljw.wildlife.friend.visible);
    await click("#menu","#life","#together","[data-like='0']");
    await shot(t);
  }
  console.log("Portrait, seasonal album, nursery archive, shelf focus, restore and four friendships passed");
}
