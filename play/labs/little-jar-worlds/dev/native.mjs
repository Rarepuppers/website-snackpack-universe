// Test the actual offline HTML without a store, a network or a dev unlock.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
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
  const result=await page.evaluate(()=>{
    const click=id=>document.getElementById(id).click(),slot=i=>document.querySelector('[data-slot="'+i+'"]').click();
    const state=()=>messages.findLast(m=>m.type==="save").data;
    const items=()=>document.querySelectorAll("[data-prop]").length;
    const stamp={v:3,jars:[{log:[]},{log:[]},{log:[],name:"Saved Pip"},{log:[]},{log:[]},{name:"Legacy wide",log:[{k:"pour",m:"soil",x:0,z:0,g:1}],wide:true,shrimpBrood:{elapsed:3600000,since:null,seen:0}}],pin:5,slot:5,stamps:[],savedAt:1000,clock:0};
    localStorage.setItem("ljw_v3",JSON.stringify({...stamp,savedAt:10,jars:[{log:[]},{log:[]}]}));
    JarHost.start(JSON.stringify(stamp),false,"1.0.0");
    const free=items(),fromNative=state().jars[2].name;
    click("home");slot(2);
    if(messages.at(-1).type!=="store"||state().slot!==0)throw Error("Locked story");
    slot(6);
    if(messages.at(-1).type!=="store"||state().slot!==0)throw Error("Locked pond");
    slot(1);
    if(items()!==free)throw Error("Free Build leaked paid pieces");
    click("home");click("all-pieces");
    if(messages.at(-1).type!=="store")throw Error("Full tray");
    JarHost.access(true);
    click("home");click("all-pieces");slot(1);
    const all=items();
    click("home");slot(2);
    if(state().slot!==2)throw Error("Locked after ownership update");
    click("home");slot(5);
    const legacy=state().jars[5];
    if(legacy.worldId!=="build"||!legacy.wide||legacy.log.length!==1||legacy.shrimpBrood.elapsed!==3600000||state().pin!==5)throw Error("Changed legacy build");
    click("home");slot(6);
    if(state().jars[6].worldId!=="stillwater"||!document.querySelector('[data-prop="reed"]'))throw Error("Missing pond");
    JarHost.access(false);
    JarHost.lifecycle(false);
    JarHost.lifecycle(true);
    return [free,all,fromNative,state().slot,state().jars[2].name,state().savedAt>1000,!!window.__ljw];
  });
  assert.deepEqual(result,[13,200,"Saved Pip",0,"Saved Pip",true,false]);
  assert.deepEqual(errors,[]);
  console.log("Native save precedence, access, restore/relock, offline resources passed");
}finally{await browser.close()}
