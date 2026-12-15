import assert from "node:assert/strict";
import path from "node:path";
export async function testLife(page,out){
  const shot=async name=>{await page.waitForTimeout(650);await page.screenshot({path:path.join(out,name+".png")});};
  const click=async id=>page.evaluate(id=>document.getElementById(id).click(),id);
  const actions=async (...ids)=>{for(const id of ids)await click(id);};
  await actions("menu","life","layouts","wetland","create");
  await shot("wetland");
  assert.deepEqual(await page.evaluate(()=>{
    const L=window.__ljw;
    return [L.ground.H.length,L.pond.basin(-.55,.35)!==L.pond.basin(.55,.35),L.props.size];
  }),[5184,true,11]);
  await actions("menu","life","nursery");
  await page.evaluate(()=>{window.__ljw.clock(720);document.querySelector("#sheet [data-close]").click();});
  await actions("menu","life");
  assert.equal(await page.locator("[data-phase]:enabled").count(),4);
  await shot("moth");
  await actions("seen","pin-view","home");
  await shot("shelf");
  await page.reload();await page.waitForFunction(()=>window.__ljw);
  assert.equal(await page.evaluate(()=>window.__ljw.ground.H.length),5184);
  await actions("home");
  await page.evaluate(()=>{
    document.querySelector('[data-slot="0"]').click();
    const L=window.__ljw;
    if(L.ground.H.length!==3136)throw Error("Classic grid changed");
    L.saveState.stamps.push("welcome","crossing","sun","picnic","pond","evening");
    L.saveState.reduced=true;
    const edit=e=>{L.groupUp();L.push(e);};
    edit({k:"water",x:0,z:0});edit({k:"banks",x:0,z:0});
    for(const [t,x,z] of [["branch",-.255,0],["lily_pad",0,0],["litter",.255,0],["curlfern",.24,.06]])edit({k:"add",id:L.nextId(),t,x,z});
    L.updateOrder();
  });
  await actions("menu","life","study");
  await page.waitForFunction(()=>window.__ljw.saveState.jars[0].study.leaves[1]);
  await page.evaluate(()=>{
    const L=window.__ljw;L.groupUp();L.push({k:"mood",v:3});L.updateOrder();
    L.wildlife.pin="firefly";L.wildlife.wait=0;
  });
  await page.waitForFunction(()=>window.__ljw.saveState.jars[0].study.thriving);
  await actions("menu","life");await shot("study");
  await click("soil-window");await shot("soil");
  await page.evaluate(()=>document.querySelector("#sheet [data-close]").click());
  await actions("menu","life","layouts","woods","create");
  await shot("clearing");
  await page.evaluate(()=>{
    const L=window.__ljw;
    const click=id=>document.getElementById(id).click();
    click("home");document.querySelector('[data-slot="3"]').click();
    const j=L.saveState.jars[3];
    j.stamps.push("shop","loaf","slices","display","splash","closing");
    const add=(t,x,z,p,s)=>{
      const id=L.nextId();L.groupUp();L.push({k:"add",id,t,x,z,p,s});return id;
    };
    for(const [index,base,items] of [[5,"teapot",["berry_bowl"]],[6,"dryer",["loaf","mint"]],[7,"dryer",["dough","seed_dish"]]]){
      const p=add(base,(index-6)*.48,0);
      items.forEach((t,s)=>add(t,0,0,p,s));
      L.updateOrder();click("menu");click("kitchen");
      document.querySelector('[data-kitchen="'+index+'"]').click();
      if(document.getElementById("serve").textContent!=="Serve")throw Error("Failed recipe "+index);
      click("serve");
    }
    if(!["tea","herb","crackers"].every(k=>j.recipes.includes(k)))throw Error("Recipes missing");
  });
  await actions("menu","kitchen");await shot("recipes");
  console.log("Wide basin split, long absence, classic return, resident pose and soil window passed");
}
