// Run against the offline file produced by dev/preview.mjs.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import {skyAt} from "../daylight.js";

assert.deepEqual(skyAt(1439),skyAt(0));
for(const [start,name] of [[300,"predawn"],[360,"sunrise"],[450,"day"],[990,"golden"],[1110,"dusk"],[1260,"moon"]]){
  assert.equal(skyAt(start).from,skyAt(start-1).from);
  assert.equal(skyAt(start+15).mix,.5);
  assert.equal(skyAt(start+30).from,name);
  assert.deepEqual(skyAt(start,true),{from:name,to:name,mix:0});
}
const browser=await chromium.launch({args:process.platform==="darwin"?["--use-angle=metal","--enable-gpu"]:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  for(const quality of ["low","high"]){
    const p=await browser.newPage({viewport:{width:390,height:844},offline:true,timezoneId:"Australia/Sydney"});
    const errors=[];
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    const click=async(...buttons)=>p.evaluate(buttons=>{
      for(const selector of buttons){
        const b=document.querySelector(selector);
        if(!b)throw Error("Missing "+selector);
        b.click();
      }
    },buttons);
    const shot=async name=>{
      if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+quality+"-"+name+".png"});
    };
    const wait=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await p.goto(pathToFileURL(process.argv[2]).href+"?q="+quality);
    await p.waitForFunction(()=>window.__ljw);
    await click("#menu","#life","#layouts","#woods","#create");
    await p.evaluate(()=>{__ljw.saveState.noAmbience=true;__ljw.saveState.reduced=true;});
    await wait();
    for(const [name,selector] of [["day","mood=0"],["golden","mood=1"],["dusk","mood=3"],["rain","mood=2"],["clear","mood=0"],["sunrise","sky=sunrise"],["moon","sky=moon"]]){
      const [key,v]=selector.split("=");
      await click("#mood",`[data-${key}="${v}"]`);
      await p.waitForFunction(()=>__ljw.stage.moodT===1);
      await wait();
      assert.equal(await p.evaluate(()=>__ljw.stage.skyLight.rain),name==="rain"?1:0);
      if(name!=="clear")await shot(name);
    }
    await click("#mood");
    await shot("menu");
    await click("#bright","#mood","[data-sky=clock]");
    await p.clock.setFixedTime(new Date("2026-12-15T23:59:00+11:00"));
    await wait();
    assert.deepEqual(await p.evaluate(()=>[__ljw.stage.night,__ljw.stage.bright,__ljw.stage.moodIndex,__ljw.stage.skyLight.rain]),[true,true,0,0]);
    await p.clock.setFixedTime(new Date("2026-12-16T12:00:00+11:00"));
    await wait();
    assert.equal(await p.evaluate(()=>__ljw.stage.night),false);
    await p.evaluate(()=>{
      const L=__ljw;
      L.groupUp();
      for(const t of ["lamp","lantern","lantern","crystal","glowshrooms","oven"])L.push({k:"add",t,id:L.nextId(),x:.3,z:.2});
    });
    await wait();
    const lights=()=>p.evaluate(()=>[...__ljw.props.values()].filter(p=>p.rec.isLight&&p.rec.on).length);
    const count=await lights();
    assert(count>4);
    assert.equal(await p.evaluate(()=>__ljw.stage.lamps.length),4);
    await click("#mood","#fixtures","[data-globe]");
    await shot("fixtures");
    assert(await p.evaluate(()=>document.querySelector("#sheet").scrollWidth<=document.querySelector("#sheet").clientWidth+1));
    await click("#batch","[data-close]");
    assert.equal(await lights(),0);
    await click("#undo");
    assert.equal(await lights(),count);
    await click("#mood","[data-sky=moon]");
    await p.reload();
    await p.waitForFunction(()=>window.__ljw?.stage.skyMode==="moon");
    assert.equal(await p.evaluate(()=>[...__ljw.props.values()].some(p=>p.rec.globe===1)),true);
    await p.evaluate(()=>{__ljw.saveState.daylight=true});
    await click("#menu","#relax",'[data-min="0"]');
    await wait();
    assert.equal(await p.evaluate(()=>__ljw.stage.skyMode),"clock");
    await p.keyboard.press("Escape");
    await wait();
    assert.equal(await p.evaluate(()=>__ljw.stage.skyMode),"moon");
    await click("#mood",'[data-mood="2"]');
    await wait();
    assert.deepEqual(await p.evaluate(()=>[__ljw.stage.moodIndex,__ljw.stage.skyMode,__ljw.saveState.jars[0].bright]),[2,"manual",undefined]);
    // The same sunny story can be viewed at sunrise in every room without rain.
    await p.evaluate(()=>{
      const s=__ljw.stage;
      s.setMood(0,true);
      window.roomSample=(home,oven=false)=>{
        s.setSky("sunrise",false,home);
        s.ovenActive=oven;
        s.update(0);
        return [s.fill.intensity,s.glassUniforms.sunDir.value.y,s.causticU.k.value,s.sun.intensity,s.skyLight.rain];
      };
    });
    const samples=await p.evaluate(()=>["woodland","build","nook","bakery","hollow","stillwater","sunstone","cloud"].map(id=>window.roomSample(id)));
    const [wood,build,nook,bakery,hollow,pond,desert,cloud]=samples;
    assert.deepEqual(wood,build);
    assert(nook[0]>wood[0] && hollow[0]>wood[0]);
    assert((await p.evaluate(()=>window.roomSample("bakery",true)))[0]>bakery[0]);
    assert(pond[2]>wood[2] && desert[1]<wood[1] && cloud[3]<wood[3]);
    assert(samples.every(s=>s[4]===0));
    assert.deepEqual(errors,[]);
    await p.close();
    console.log(quality,"sky, weather, clock, lights, undo, reload and Relax passed");
  }
} finally {await browser.close();}
