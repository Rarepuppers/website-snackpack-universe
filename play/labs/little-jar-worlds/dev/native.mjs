// Test the actual offline HTML without a store, a network or a dev unlock.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:390,height:842},isMobile:true,hasTouch:true});
  const errors=[];
  page.setDefaultTimeout(120000);
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.addInitScript(()=>{
    window.messages=[];
    window.ReactNativeWebView={postMessage:s=>messages.push(JSON.parse(s))};
  });
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>window.JarHost);
  const result=await page.evaluate(async()=>{
    const click=id=>document.getElementById(id).click(),slot=i=>document.querySelector('[data-slot="'+i+'"]').click();
    const state=()=>messages.findLast(m=>m.type==="save").data;
    const items=()=>document.querySelectorAll("[data-prop]").length;
    const stamp={v:3,jars:[{log:[]},{log:[]},{log:[],name:"Saved Pip"},{log:[]},{log:[]},{name:"Legacy wide",log:[{k:"pour",m:"soil",x:0,z:0,g:1}],wide:true,shrimpBrood:{elapsed:3600000,since:null,seen:0}}],pin:5,slot:5,stamps:[],savedAt:1000,clock:0};
    localStorage.setItem("ljw_v3",JSON.stringify({...stamp,savedAt:10,jars:[{log:[]},{log:[]}]}));
    JarHost.start(JSON.stringify(stamp),false,"1.0.0");
    const expect=(el,type,data)=>{
      const n=messages.length;
      el.click();
      const sent=messages.slice(n).filter(m=>["store","restore","privacy","more-game"].includes(m.type));
      if(sent.length!==1||sent[0].type!==type||sent[0].data!==data)throw Error(el.outerHTML.slice(0,120)+" sent "+JSON.stringify(sent));
    };
    const byId=id=>document.getElementById(id);
    click("menu");
    expect(byId("store"),"store","menu");
    byId("preferences").open=true;
    expect(byId("settings-price"),"store","settings");
    expect(byId("restore"),"restore");
    expect(byId("privacy"),"privacy");
    for(const id of ["snack-haul","snack-karts","tabletop-hole"])expect(document.querySelector('[data-game="'+id+'"]'),"more-game",id);
    click("shelf");
    expect(byId("shelf-store"),"store","shelf");
    for(const b of document.querySelectorAll('[data-slot]')){
      const id=state().jars[+b.dataset.slot].worldId;
      if(!["woodland","build"].includes(id))expect(b,"store",id);
    }
    for(const id of ["all-pieces","new-slot"])expect(byId(id),"store","build");
    click("menu");click("life");click("layouts");
    for(const b of document.querySelectorAll("[data-paid-layout]"))expect(b,"store","build");
    click("menu");click("life");click("walks");
    for(const b of document.querySelectorAll("[data-walk]"))if(b.textContent.includes("Full Game"))expect(b,"store","visitors");
    click("journal");
    for(const b of document.querySelectorAll("[data-visit]"))if(b.textContent.includes("Full Game"))expect(b,"store","visitors");
    click("menu");click("kitchen");
    for(const b of document.querySelectorAll("[data-kitchen]"))if(b.textContent.includes("Full Game")){
      expect(b,"store","bakery");
    }
    JarHost.back();
    const free=items(),fromNative=state().jars[2].name;
    click("menu");click("life");click("rain-book");
    if(document.querySelectorAll("[data-story]").length!==3)throw Error("Free rain stories unavailable");
    JarHost.back();
    click("photo");click("export-shot");
    const picture=messages.findLast(m=>m.type==="picture");
    if(!picture?.data?.startsWith("data:image/png;base64,iVBOR"))throw Error("PNG bridge");
    JarHost.back();
    click("home");slot(2);
    if(messages.at(-1).type!=="store"||state().slot!==0)throw Error("Locked story");
    slot(6);
    if(messages.at(-1).type!=="store"||state().slot!==0)throw Error("Locked pond");
    slot(1);
    if(items()!==free)throw Error("Free Build leaked paid pieces");
    click("home");click("all-pieces");
    if(messages.at(-1).type!=="store")throw Error("Full tray");
    JarHost.access(true);
    click("menu");
    if(byId("settings-price"))throw Error("Owner offer");
    expect(byId("store"),"restore");
    click("home");click("all-pieces");slot(1);
    const all=items();
    click("home");slot(2);
    if(state().slot!==2)throw Error("Locked after ownership update");
    click("home");slot(5);
    const legacy=state().jars[5];
    if(legacy.worldId!=="build"||!legacy.wide||legacy.log.length!==1||legacy.shrimpBrood.elapsed!==3600000||state().pin!==5)throw Error("Changed legacy build");
    const choose=id=>document.querySelector('[data-tool="'+id+'"]').click();
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const canvas=document.getElementById("view");
    canvas.setPointerCapture=()=>{};
    const drag=()=>["pointerdown","pointermove","pointerup"].forEach((type,i)=>canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,clientX:195+i*16,clientY:505})));
    choose("look");drag();choose("reset");drag();
    JarHost.lifecycle(false);JarHost.lifecycle(true);
    if(state().jars[5].log.length!==1)throw Error("Camera changed the build");
    choose("scoop");drag();JarHost.lifecycle(false);JarHost.lifecycle(true);
    if(state().jars[5].log.at(-1)?.m!=="scoop")throw Error("Scoop missed ground");
    click("undo");JarHost.lifecycle(false);JarHost.lifecycle(true);
    if(state().jars[5].log.length!==1)throw Error("Undo left a partial stroke");
    click("home");slot(6);
    if(state().jars[6].worldId!=="stillwater"||!document.querySelector('[data-prop="reed"]'))throw Error("Missing pond");
    JarHost.access(false);
    JarHost.lifecycle(false);
    JarHost.lifecycle(true);
    return [free,all,fromNative,state().slot,state().jars[2].name,state().savedAt>1000,!!window.__ljw];
  });
  assert.deepEqual(result,[13,220,"Saved Pip",0,"Saved Pip",true,false]);
  await page.reload();
  await page.evaluate(()=>{
    JarHost.start(JSON.stringify({v:3,slot:0,jars:[{log:[]},{log:[]}],savedAt:Date.now()+1000,
      stamps:["welcome","crossing","sun","picnic","pond","evening"]}),false,"1.0.1");
    const click=id=>document.getElementById(id).click();
    click("order");click("finale-price");
    if(messages.filter(m=>m.type==="store").length!==1||messages.at(-1).data!=="finale")throw Error("Fern finale");
    JarHost.access(true);click("order");
    if(document.getElementById("finale-price"))throw Error("Owner finale");
  });
  await page.reload();
  const saved=await page.evaluate(()=>localStorage.getItem("ljw_v3"));
  const isolated=await page.evaluate(()=>{
    JarHost.start(null,true,"1.0.1",true);
    document.getElementById("menu").click();
    if(document.querySelector("#store,#restore,#settings-price"))throw Error("Review offer");
    document.getElementById("home").click();
    document.querySelector('[data-slot="5"]').click();
    JarHost.lifecycle(false);
    return [!!document.querySelector('[data-prop="reed"]'),messages.some(m=>m.type==="save"),localStorage.getItem("ljw_v3")];
  });
  assert.deepEqual(isolated.slice(0,2),[true,false]);
  assert.ok(isolated[2]===saved,"review changed storage");
  assert.deepEqual(errors,[]);
  console.log("Native save precedence, access, restore/relock, offline resources passed");
}finally{await browser.close()}
