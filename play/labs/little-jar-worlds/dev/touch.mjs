// Run the guide through the actual controls of an isolated offline preview.
// Only the camera projection, pedestal position and progress are read from
// the game. All construction uses pointer input.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const browser = await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const p = await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  await p.waitForFunction(() => window.__ljw);
  const project = (x,z,y) => p.evaluate(([x,z,y])=>{
    const {stage,ground} = window.__ljw;
    const point = stage.orbit.target.clone().set(x,y ?? ground.heightAt(x,z),z);
    point.project(stage.camera);
    return [(point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2];
  },[x,z,y]);
  const choose = async (x,z,y) => {
    await p.tap("#coach");
    await p.touchscreen.tap(...await project(x,z,y));
    await p.waitForTimeout(450);
  };
  const stamp = async n => {
    await p.tap("#order");
    assert.equal(await p.textContent("#claim"),"Stamp postcard",await p.textContent("#sheet"));
    await p.tap("#claim");
    assert.equal(await p.evaluate(()=>window.__ljw.saveState.stamps.length),n);
    console.log("Stamped",n);
  };
  await choose(-.23,0); // soil
  await choose(-.23,0); // moss
  await choose(-.23,0); // fern
  await choose(.17,.12); // lantern
  await p.waitForFunction(()=>window.__ljw.saveState.stamps.length===1);
  await choose(.27,-.25); // log
  await choose(.28,0); await choose(.48,.08); await stamp(2);
  await choose(-.55,-.04); await choose(-.51,.19); await stamp(3);
  await choose(.2,.4);
  const [x,y,z] = await p.evaluate(()=>[...window.__ljw.props.values()]
    .find(({rec})=>rec.t==="stump").obj.position.toArray());
  await choose(x,z,y+.14);
  await p.tap("#mood"); await p.tap('[data-mood="2"]'); await stamp(4);
  await choose(.51,.34); await choose(.51,.34); await stamp(5);
  await p.tap("#mood"); await p.tap('[data-mood="3"]');
  await p.tap("[data-tab=ground]"); await p.tap("[data-tool=soil]");
  await p.mouse.move(...await project(-.27,.41,.06));
  await p.mouse.down(); await p.waitForTimeout(850); await p.mouse.up();
  await p.waitForTimeout(600);
  await choose(-.27,.41);
  await choose(.47,0,2.1);
  await stamp(6);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
