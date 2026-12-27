// QA only. Append to the local test-hook bundle in an isolated WKWebView
// or Android WebView host. Never load this script on a public page.
(async()=>{
  const send=row=>{
    if(window.LilyQA)window.LilyQA.report(row);
    else window.webkit.messageHandlers.metrics.postMessage(row);
  };
  const b=window.__bb,B=window.LilyhookBay;
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const click=q=>document.querySelector(q).click();
  async function measure(label,run,ms){
    const start=await frame(),gaps=[];
    let prev=start;
    run();
    while(prev-start<ms){
      const time=await frame();
      gaps.push(time-prev);prev=time;
    }
    gaps.sort((a,b)=>a-b);
    const memory=b.R.renderer.info.memory;
    send([label,Math.round(1000*gaps.length/(prev-start)),Math.round(gaps[Math.floor(.95*gaps.length)]),
      Math.round(gaps.at(-1)),b.R.stats().calls,memory.geometries,memory.textures,b.R.stats().tris].join(" "));
  }
  b.setFull(true);
  Object.assign(b.save.up,{line:8,hook:3,lantern:3});
  b.save.settings.tips=false;b.save.settings.sound=false;b.debug.seed=2334;
  for(const water of ["lily","kelp","lantern","deep","kelp"]){
    b.toDock();b.setWater(water,"clear");await pause(1700);
    await measure(water,()=>b.cast(.9),3800);
  }
  b.toDock();
  await measure("book",()=>b.openGuide("lily"),1200);
  b.closeSheet();
  for(const sp of B.SPECIES)b.save.guide[sp.id]={n:1,best:1};
  for(const tank of B.TANKS){
    const species=B.WATER_BY_ID[tank.water].species;
    b.save.tanks[tank.id].fish=Array.from({length:B.capacity(b.save,tank.id)},(_,i)=>({uid:B.nextResident(b.save),sp:species[i%10],finish:i%6,rare:i%6>=2,size:i%3,pers:i%3}));
  }
  for(let i=0;i<20;i++){
    const id=B.TANKS[i%4].id;
    b.save.settings.evening=!!(i%8>=4);
    if(i===8){
      for(const item of B.DECOS)b.save.decos[item.id]=1;
      for(const [j,t] of B.TANKS.entries()){
        const tank=b.save.tanks[t.id];
        tank.deco=Array.from({length:t.spots},(_,k)=>B.DECOS[(j*7+k)%B.DECOS.length].id);
        tank.display={fern:true,lamp:true,mist:true,stand:true,tin:true,chart:true};
      }
    }
    await measure("swap-"+id,()=>b.openTank(id),i<4?1700:700);
    if(i>=16)await measure("swim-"+id,()=>click("#tank-feed"),3200);
  }
  await measure("editor",()=>click("#tank-decorate"),1000);
  await measure("change",()=>click("[data-item=anchor]"),1000);
  click("#cancel-edit");
  b.toDock();
  await measure("first-panorama",()=>b.openTank("panorama"),1700);
  await measure("panorama-feed",()=>click("#tank-feed"),3200);
  await measure("pan-right",()=>click("#pan-right"),1100);
  await measure("turn",()=>click("#pan-turn"),1300);
  await measure("upright",()=>click("#pan-turn"),1300);
  b.toDock();
  if(window.LilySoak){
    const start=performance.now();
    for(let i=0;performance.now()-start<1200000;i++){
      const id=B.TANKS[i%B.TANKS.length].id;
      const water=B.WATERS[i%B.WATERS.length].id;
      b.save.settings.evening=!!(i%10>=5);
      await measure("switch-"+id,()=>b.openTank(id),1100);
      if(id==="panorama"||id==="galleon")click(i%2?"#pan-left":"#pan-right");
      await measure("feed-"+id,()=>click("#tank-feed"),8500);
      b.toDock();b.setWater(water,"clear");await pause(900);
      await measure("cast-"+water,()=>b.cast(.90),8500);
      b.toDock();
    }
  }
  send("COMPLETE");
})().catch(e=>console.error("Aquarium benchmark failed",String(e)));
