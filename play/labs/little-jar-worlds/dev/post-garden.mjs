import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true});
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.log(e.message.slice(0,200));});
  await p.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  await p.waitForFunction(()=>window.__ljw);
  const data=await p.evaluate(()=>{
    const g=window.__ljw,s=g.saveState;
    const click=(...ids)=>ids.forEach(id=>{
      const el=document.getElementById(id);if(!el)throw Error(id+" missing: "+document.getElementById("sheet").innerText);
      el.click();
    });
    const dismiss=()=>{
      const veil=document.getElementById("veil");
      if(veil.hidden)throw Error("No sheet to dismiss");
      for(const event of ["pointerdown","pointerup"]){
        veil.dispatchEvent(new PointerEvent(event,{bubbles:true,pointerType:"touch"}));
        if(veil.hidden)throw Error("Backdrop exposed the garden before click");
      }
      veil.click();
      if(!veil.hidden)throw Error("Backdrop click did not dismiss the sheet");
    };
    const add=(t,x,z)=>{g.groupUp();g.push({k:"add",t,x,z,id:g.nextId()});};
    s.reduced=true;s.firstJar="done";s.stamps.push("welcome","crossing","sun","picnic","pond","evening");
    s.jars.find(j=>j.worldId==="bakery").stamps=["shop"];
    g.updateOrder();
    click("journal","journal-post","mail-rain","form-0","use-leafplate");
    click("menu");document.querySelector("#sheet [data-close]").click();
    for(let i=0;i<24;i++)g.push({k:"pour",x:0,z:0,m:"moss"});
    add("leafplate",.27,0);add("cupbell",0,0);
    g.clock(12);g.updateOrder();
    if(g.props.get(2).rec.form!==0)throw Error("No moss form");
    click("journal","journal-post","mail-rain","form-0","post-watch","post-keep");
    click("post-back","mail-stars","form-0","post-visit");
    dismiss();
    add("startin",-.3,0);add("coolingsill",.3,0);add("sugarstar",0,0);
    g.clock(12);g.updateOrder();
    click("journal","journal-post","mail-stars","form-1","post-adapt");
    const second=g.props.get(3).rec.form;
    dismiss();
    click("undo");const undo=g.props.get(3).rec.form;
    click("redo");const redo=g.props.get(3).rec.form;
    click("retry");
    return [s.post.rain.bits,second,undo,redo];
  });
  assert.deepEqual(data,[1,1,0,1]);
  await p.reload();await p.waitForFunction(()=>window.__ljw);
  assert.equal(await p.evaluate(()=>__ljw.props.get(3).rec.form),1);
  assert.deepEqual(errors,[]);
  console.log("Live moss form, growth, overlapping anchors, encounter, switch, Undo, Redo and reload passed");
}finally{await browser.close()}
