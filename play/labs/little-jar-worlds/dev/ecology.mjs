import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message.slice(0,280));});
  p.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.log(m.text().slice(0,900));}});
  p.setDefaultTimeout(45000);
  await p.goto(pathToFileURL(process.argv[2]).href+"?q="+(process.env.QUALITY||"low"));
  const click=async(...buttons)=>{for(const s of buttons)await p.locator(s).evaluate(b=>b.click());};
  const close=()=>click("#sheet [data-close]");
  const shot=async name=>{if(process.env.LJW_SHOTS){await p.waitForTimeout(650);await p.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"});}};
  const ready=()=>p.waitForFunction(()=>window.__ljw);
  await ready();
  await p.evaluate(()=>{
    const g=window.__ljw;
    g.groupUp();g.push({k:"pour",x:0,z:0,m:"mud"});
    g.groupUp();g.push({k:"water",x:0,z:0});g.updateOrder();
  });
  await click("#journal","#tiny",'[data-look="shrimp"]');
  await shot("seed-shrimp");
  await close();
  await click('#mood','#studio','#water-looks','[data-tint="2"]');
  await close();
  assert.equal(await p.evaluate(()=>window.__ljw.saveState.jars[0].waterTone),undefined);
  await click('#mood','#studio','#water-looks','[data-tint="1"]','#tint-save');
  await p.evaluate(()=>{const g=window.__ljw;g.groupUp();g.push({k:"water",x:0,z:0,drain:true});g.updateOrder();});
  await click("#home",'[data-slot="0"]');
  await p.reload();await ready();
  assert.equal(await p.evaluate(()=>window.__ljw.pond.cells.length),0);
  await click("#journal","#tiny",'[data-look="shrimp"]');
  assert.match(await p.textContent("#sheet"),/Saved sketch/);
  await close();
  await p.evaluate(()=>{
    const g=window.__ljw;
    g.groupUp();g.push({k:"pour",x:-.35,z:0,m:"moss"});
    g.push({k:"add",t:"litter",x:.28,z:0,id:g.nextId()});g.push({k:"mood",v:2});g.updateOrder();
  });
  for(const id of ["spring","pod"]){
    await click("#journal","#tiny",'[data-look="'+id+'"]');await shot(id);await close();
  }
  assert.equal(await p.evaluate(()=>Object.keys(window.__ljw.saveState.tiny).length),3);
  assert.deepEqual(errors,[]);
  console.log("Mud, drainage, reloaded sketch, tint cancellation and all three sightings passed");
}finally{await browser.close();}
