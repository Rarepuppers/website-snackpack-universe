// QA only. Attach after the test hooks in a development WebView or localhost.
async function measureLilyhook(cove=false){
  const b=window.__bb, lib=window.LilyhookBay, rows=[];
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  while(!b.R)await wait(100);
  document.querySelector("#fps").hidden=false;
  b.setFull(true);
  Object.assign(b.save.up,{line:8,hook:5,lantern:5});
  await b.wantTilt(true);
  const bands=["shelf","forest","wreck"];
  const tour=cove==="waters";
  for(let i=0;i<(tour?9:cove?bands.length:8);i++){
    let fixture;
    const band=tour?i%3:i;
    const t=lib.TANKS[i-4], w=lib.WATERS[tour?[0,2,3][Math.floor(i/3)]:cove?1:i];
    const id=tour?w.id+[6,27,54][band]*w.scale:cove?bands[i]:(w||t).id;
    if(w){
      b.setWater(w.id,["clear","rain","night","clear"][band]);
      const d=cove?[6,27,54][band]:54;
      fixture=b.benchmark(w.id,d);
      if(cove)for(const f of fixture.fish)if(f.id>=10000)f.d=d-5+(f.id-10000)*.45;
    }else{
      const tank=b.save.tanks[id];
      tank.fish=Array.from({length:t.size},(_,j)=>({sp:lib.SPECIES[(j*7+3)%40].id,size:j%4,pers:j%6,rare:j%3===0}));
      tank.deco=lib.DECOS.slice(i*3,i*3+t.spots).map(d=>d.id);
      b.toDock();b.openTank(id);
    }
    await wait(2000);
    if(i===1)await b.wantTilt(false);
    const started=Date.now(),start=performance.now();
    let calls=0,triangles=0,n=0,end=start;
    while(end-start<6000){
      end=await new Promise(resolve=>requestAnimationFrame(resolve));n++;
      if(fixture)for(const fish of fixture.fish)fish.x=4.5*Math.sin(end*.00042+fish.id*1.9);
      const stats=b.R.stats();
      calls=Math.max(calls,stats.calls);triangles=Math.max(triangles,stats.tris);
    }
    const row={id,started,fps:+(1000*n/(end-start)).toFixed(1),calls,triangles,
      geometry:b.R.renderer.info.memory.geometries,textures:b.R.renderer.info.memory.textures,
      ratio:b.R.renderer.getPixelRatio(),sensor:b.tilt.zero!=null};
    rows.push(row);
    window.ReactNativeWebView?.postMessage(JSON.stringify({type:"g4",data:rows}));
  }
  b.toDock();
  const output=document.createElement("pre");
  output.style.cssText="position:fixed;inset:12% 2%;padding:14px;background:#043448;color:white;z-index:999;font-size:14px";
  output.textContent="G4   fps   calls   triangles\n\n"+rows.map(r=>[r.id,r.fps,r.calls,r.triangles].join("   ")).join("\n\n")+"\n\nTap to return";
  document.body.append(output);output.onclick=()=>output.remove();
  return rows;
}

// QA WebView only. Run the matched nine-view pass then twenty one-minute
// windows. Keep the camera travelling across both habitat blends.
async function soakLilyhook(){
  const rows=await measureLilyhook("waters"), b=window.__bb;
  document.querySelector("pre")?.remove();
  const display=document.createElement("pre");
  display.style.cssText="position:fixed;top:8%;left:2%;padding:10px;background:#043448ef;color:white;z-index:999;font:12px monospace";
  document.body.append(display);
  for(let minute=0;minute<20;minute++){
    const water=["deep","lantern","lily","kelp"][minute%4];
    b.setWater(water,water==="lantern"?"rain":"clear");
    const g=b.benchmark(water,6);
    const start=performance.now(),started=Date.now();
    let frames=0,t=start,gap=0,calls=0,triangles=0;
    while(t-start<60000){
      const next=await new Promise(resolve=>requestAnimationFrame(resolve));
      gap=Math.max(gap,next-t);t=next;frames++;
      const d=30-24*Math.cos((t-start)*Math.PI/10000);
      b.panBenchmark(d);
      for(const f of g.fish)if(f.id>=10000){
        f.d=d-5+(f.id-10000)*.45;f.x=4.5*Math.sin(t*.00042+f.id*1.9);
      }
      const stats=b.R.stats();
      calls=Math.max(calls,stats.calls);triangles=Math.max(triangles,stats.tris);
    }
    rows.push({id:water+(minute+1),started,fps:+(1000*frames/(t-start)).toFixed(1),calls,triangles,gap:Math.round(gap)});
    window.qareport=rows;
    display.textContent="Scene    fps   calls tris  max gap ms\n"+rows.map(r=>[r.id.padEnd(10),String(r.fps).padEnd(6),r.calls,r.triangles,r.gap||""].join(" ")).join("\n");
  }
  b.toDock();display.textContent+="\n20 minutes complete";
}
