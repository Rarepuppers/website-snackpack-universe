// The camera and occupied sockets are read only. Every edit and stamp is a tap.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:.65,hasTouch:true,isMobile:true});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  await page.waitForFunction(()=>window.__ljw);
  const tap=selector=>page.tap(selector);
  const hint=()=>page.textContent("#coach");
  const coach=async()=>{console.log(await hint());await tap("#coach");};
  const point=async(x,z,y)=>page.evaluate(([x,z,y])=>{
    const L=window.__ljw;
    const a=L.stage.orbit.target.clone();
    if(typeof x==="string"){
      const o=[...L.props.values()].find(p=>p.rec.t===x).obj;
      a.copy(o.localToWorld(o.userData.sockets[z].clone()));
    }else a.set(x,y??L.ground.heightAt(x,z),z);
    a.project(L.stage.camera);
    return [(1+a.x)*innerWidth/2,(1-a.y)*innerHeight/2];
  },[x,z,y]);
  const put=async(x,z,y)=>{
    await coach();
    const coords=await point(x,z,y);
    await page.touchscreen.tap(...coords);
    await page.waitForTimeout(240);
  };
  const mood=async n=>{await tap("#mood");await tap('[data-mood="'+n+'"]');};
  const stamp=async n=>{
    if(n!==1){
      await tap("#order");
      if(await page.textContent("#claim")!=="Stamp postcard")console.log(await page.evaluate(()=>[...document.querySelectorAll(".checks li")].map(el=>el.outerHTML)),await page.evaluate(()=>window.__ljw.log.slice(-4)));
      assert.equal(await page.textContent("#claim"),"Stamp postcard",await page.textContent("#sheet"));
      await tap("#claim");
    }
    await page.waitForFunction(n=>{const s=window.__ljw.saveState;return s.jars[s.slot].stamps.length===n;},n);
    console.log("Stamped",n);
  };
  for(const slot of process.argv.slice(3).map(Number)){
    await tap("#home");await tap('[data-slot="'+slot+'"]');
    if(slot===2){
      await put(-.2,.02);await put(.28,-.05);await put(-.55,-.23);await stamp(1);
      await put(-.47,.33);await put("table",0);await stamp(2);
      await put(.34,-.44);await put(.4,.08);await put("shelf",0);await stamp(3);
      await put(-.35,-.38);await mood(0);await stamp(4);
      await put(.53,-.13);await coach();await stamp(5);
      await put("armchair",0);await coach();await stamp(6);
    }
    if(slot===3){
      await put(-.29,-.23);await put("counter",0);await put("counter",1);await coach();await stamp(1);
      await put(.32,-.34);await put("oven",0);await coach();await stamp(2);
      await put(-.37,.22);await put("rack",0);await put("rack",1);await stamp(3);
      await put("oven",1);await coach();await put(.15,.16);await put("stand",0);await put("stand",1);await stamp(4);
      await put(.35,.48);await put(.54,.19);await coach();await stamp(5);
      await put(-.57,0,2.1);await put(-.25,.48);await mood(3);await coach();await stamp(6);
    }
    if(slot===4){
      await put(-.47,-.33);await put(.47,-.21);await stamp(1);
      await put(.3,.35);await put(.27,.07);await put(.51,.3);await stamp(2);
      await put(.57,0,2.1);await stamp(3);
      await coach();await tap("#banks");
      const q=await page.evaluate(()=>{
        const L=window.__ljw,{x,z}=L.log.at(-1);
        return {x,z,y:L.pond.at(x,z)};
      });
      await page.touchscreen.tap(...await point(q.x,q.z,q.y));await stamp(4);
      await put(-.57,0,2.1);await mood(2);await put(.2,-.52,2.1);await coach();await stamp(5);
      await put(-.32,.28);await coach();await mood(3);await coach();await coach();await stamp(6);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
