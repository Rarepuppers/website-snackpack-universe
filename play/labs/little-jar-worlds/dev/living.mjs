import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const p=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  p.setDefaultTimeout(45000);
  await p.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  const tap=async(...ids)=>{for(const id of ids)await p.tap(id)};
  const shot=async name=>{
    assert(await p.evaluate(()=>{const s=document.querySelector("#sheet");return s.scrollWidth<=s.clientWidth+1;}),name+" overflow");
    if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"});
  };
  await p.waitForFunction(()=>window.__ljw);
  await p.evaluate(()=>{
    const L=window.__ljw;
    for(const [i,t] of ["mint","tree"].entries()){
      L.groupUp();L.push({k:"add",id:L.nextId(),t,x:i*.5-.25,z:0,r:0});
    }
  });
  await tap("#menu","#growth","#sun-hour","#sun-hour");
  await shot("clock");
  assert.match(await p.innerText("#sheet"),/Mature/);
  await tap("[data-close]","#home","#cabinet");
  await shot("cabinet");
  await tap('[data-finish="1"]');
  await shot("shelf");
  await tap("[data-close]","#menu","#m-mix",'[data-sound="playMusic"]','[data-sound="noEffects"]');
  await shot("mix");
  await tap("#back-menu","#m-sound");
  await p.reload();
  await p.waitForFunction(()=>window.__ljw);
  const saved=await p.evaluate(()=>{const s=window.__ljw.saveState;return [s.muted,s.noEffects,s.playMusic,s.naturalist.finish,s.naturalist.grown,s.jars[0].log.map(e=>e.sun?.length)]});
  assert.deepEqual(saved,[true,true,true,1,["mint"],[2,2]]);
  assert.deepEqual(errors,[]);
  console.log("Sunshine, shelf, cabinet, audio settings and reload passed");
}finally{await browser.close()}
