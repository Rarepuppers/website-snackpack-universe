// Check upgrade and free access in actual offline HTML with a synthetic host.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 const p=await browser.newPage({offline:true,viewport:{width:320,height:568},isMobile:true,hasTouch:true});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>{
   window.messages=[];
   window.ReactNativeWebView={postMessage:s=>messages.push(JSON.parse(s))};
 });
 await p.goto(pathToFileURL(process.argv[2]).href);
 for(const owned of [false,true]){
   await p.reload();
   const result=await p.evaluate(owned=>{
     const stamps=["welcome","crossing","sun","picnic","pond","evening"];
     const jars=["woodland","build","nook","bakery","hollow","stillwater","sunstone","cloud"]
       .map(worldId=>({log:[],worldId,stamps:worldId==="build"?[]:stamps,name:worldId+" garden"}));
     jars[0].portrait="old-photo";
     const legacy={jars,v:3,slot:0,stamps,pondAlbum:[{name:"Clover"}],journal:{ladybird:"old-print"},savedAt:Date.now()+10000,post:{rain:{bits:1}}};
     localStorage.clear();
     localStorage.setItem("ljw_v3","{damaged");
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=()=>{throw new DOMException("No space","QuotaExceededError")};
     try{JarHost.start(JSON.stringify(legacy),owned,"1.2.0");}
     finally{Storage.prototype.setItem=write}
     const click=id=>document.getElementById(id).click();
     const items=()=>["curlslide","thimble","podlamp"].every(id=>document.querySelector('[data-prop="'+id+'"]'));
     const ready=items();
     click("menu");click("life");click("walk");
     document.querySelector('[data-leaf-step="dismiss"]').click();
     document.querySelector("#sheet [data-close]").click();
     click("home");document.querySelector('[data-slot="1"]').click();
     JarHost.lifecycle(false);JarHost.lifecycle(true);
     const s=messages.findLast(m=>m.type==="save").data;
     return [ready,items(),s.jars[0].walkQuiet,s.jars[0].portrait,s.pondAlbum[0].name,s.journal.ladybird,
       s.jars[7].name,s.post.rain.bits,s.slot,localStorage.getItem("ljw_v3"),messages.some(m=>m.type==="store")];
   },owned);
   assert.deepEqual(result,[true,true,true,"old-photo","Clover","old-print","cloud garden",1,1,"{damaged",false]);
 }
 assert.deepEqual(errors,[]);
 console.log("Free and owned upgrade, damaged local copy, full disk, stamps, photos, favourite and pending mail passed");
}finally{await browser.close()}
