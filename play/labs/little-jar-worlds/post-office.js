import {routes,ready} from "./seed-post.js";
import {miniature,edge} from "./post-scene.js";

const $=id=>document.getElementById(id);
const button=(id,title,style="ghost")=>`<button class="${style}" id="${id}">${title}</button>`;
const click=(id,fn)=>{if($(id))$(id).onclick=fn;};
const count=bits=>Number(!!(bits&1))+Number(!!(bits&2));
const stamp=(letter,i)=>letter?.bits&(1<<i)?"✓":"○";
const art='<canvas id="post-art" width="512" height="288" aria-label="Miniature garden"></canvas>';
const back=()=>button("post-back","Back","text");
const mailIcon=(r,l)=>`<span class="post-envelope" style="--ink:${r.ink};--paper:${r.paper}"><b>${l?.read?"♥":"✿"}</b></span>`;

export function postOffice(api){
  const {sheet,closeSheet,state,full,save,refresh,show,visit,inspect,plant,focus,adapt,print,store,toast,play}=api;
  let scene,parent,homeBack;
  const current=r=>state().post?.[r.id];
  const allowed=r=>!r.to||full();
  const pending=r=>allowed(r)&&current(r)?.sent&&!current(r).read;
  const unlocked=()=>routes.filter(r=>allowed(r)&&current(r)?.bits===3);
  const dispose=()=>{scene?.dispose();scene=null;};
  function card(r,heading,body,go){
    sheet("post",`<p class="eyebrow">${r.place} · Seed Post</p><h2>${heading}</h2>`+body+back());
    $("sheet").style.setProperty("--post-ink",r.ink);
    $("sheet").style.setProperty("--post-paper",r.paper);
    click("post-back",go);
  }
  function open(from=closeSheet){parent=from;inbox();}
  function printGoal(list){
    if(!full()||!routes.some(r=>r.to&&current(r)))return;
    const stamps=routes.reduce((n,r)=>n+count(current(r)?.bits),0);
    const read=routes.filter(r=>current(r)?.read).length;
    const total=routes.reduce((n,r)=>n+r.forms.length,0);
    if(stamps===total&&read===routes.length)return {complete:true};
    // Finish deliveries before suggesting another planting. Opening a letter
    // never sends it or marks its reply read on the player's behalf.
    const send=list.find(r=>r.to&&current(r)?.bits&&!current(r).sent);
    const reply=list.find(pending);
    const next=send||reply||list.find(r=>current(r)?.bits!==3)||routes.find(r=>!ready(r,state().jars));
    const action=send?"Send a copy":reply?"Read reply":ready(next,state().jars)?"Find a stamp":"Unlock letter";
    const progress=stamps+"/"+total+" stamps · "+read+"/"+routes.length+" replies read";
    return {next,action,progress,delivery:!!(send||reply)};
  }
  function inbox(){
    const list=routes.filter(r=>allowed(r)&&ready(r,state().jars));
    const goal=printGoal(list);
    const goals=list.flatMap(r=>r.forms.map((name,i)=>({r,i,name})));
    const todo=goals.filter(({r,i})=>!(current(r)?.bits&(1<<i)));
    const pick=todo.length?todo:goals;
    const tip=pick[Math.floor(Date.now()/86400000)%pick.length];
    sheet("post",'<p class="eyebrow">Letters between gardens</p><h2>Seed Post</h2>'+
      (goal?.complete?button("post-print","Four letters · Make a print","primary"):
        goal?button("post-progress","Four letters · "+goal.action+"<small>"+goal.progress+"</small><small>"+goal.next.title+" →</small>","ghost post-link"):"")+
      routes.map(r=>{
        const l=current(r);
        const status=!allowed(r)?"🔒 Full Game · View price":!ready(r,state().jars)?
          (r.to?"Stamp "+r.sender+"’s first letter":"Finish Fern’s six letters"):
          pending(r)?"A reply is waiting":!l?"Open letter":
          r.to&&l.bits&&!l.sent?count(l.bits)+" of 2 stamps · Send a copy":
          l.bits===3?"Both stamps · "+r.border+" border":count(l.bits)+" of 2 stamps";
        return button("mail-"+r.id,mailIcon(r,l)+'<span>'+r.title+'<small>'+status+'</small></span>',"post-row");
      }).join("")+
      (tip&&!goal?.delivery?button("post-day","Post Day · "+(todo.length?"Discover ":"Frame a picture of ")+tip.name):"")+
      back());
    for(const r of routes)click("mail-"+r.id,()=>letter(r));
    click("post-day",()=>letter(tip.r,tip.i));
    click("post-progress",()=>letter(goal.next));
    click("post-print",composite);
    click("post-back",()=>parent?.());
  }
  function goHome(r){
    if(visit(r.home))letter(r);
  }
  function letter(r,i){
    if(!allowed(r))return store(r.home);
    if(!ready(r,state().jars)){
      card(r,r.title,'<p>'+ (r.to?"Stamp the first letter from "+r.sender:"Finish all six letters from Fern")+' to open this envelope.</p>'+button("post-visit","Visit "+r.sender,"primary"),inbox);
      click("post-visit",()=>visit(r.home));return;
    }
    const book=state().post||={};
    if(!book[r.id]){book[r.id]={bits:0};save();refresh();}
    const l=book[r.id];
    if(i!=null)return details(r,i);
    const send=l.bits&&!l.sent&&r.to;
    card(r,r.title,'<p class="card-text">'+r.ask+' — '+r.sender+'</p>'+
      (send?button("send-copy","Send a copy · "+r.gift,"primary"):"")+
      (l.sent?button("post-reply",l.read?"Read reply again":"Read reply from "+(r.recipient||"Fern"),"primary"):"")+
      r.forms.map((name,j)=>button("form-"+j,`<b>${stamp(l,j)} ${name}</b><small>${r.clues[j]}</small>`,"post-choice")).join("")+
      '<p class="note">'+count(l.bits)+' of 2 stamps · '+(l.bits===3?r.border+" border earned for Compare":"Try both forms for a postcard border")+'</p>'+
      '<div class="post-kit">'+r.names.map((n,j)=>'<span>'+ (j<3+count(l.bits)?'<img alt="" src="'+show(r.pieces[j])+'">':'<b>?</b>')+n+'</span>').join("")+'</div>',inbox);
    click("send-copy",()=>{l.sent=true;save();play();letter(r);});
    click("post-reply",()=>reply(r));
    for(let j=0;j<2;j++)click("form-"+j,()=>details(r,j));
  }
  function details(r,i){
    const info=inspect(r,i),l=current(r),seen=l.bits&(1<<i);
    const inJar=info.here;
    const status=!inJar?"Visit "+r.sender+" or try the sample garden here.":info.message;
    const form=info.valid&&info.valid.form!==i&&info.mature;
    card(r,r.forms[i],'<p>'+r.clues[i]+(r.id==="ferry"?" Keep the ferry afloat beside a dock on the same bank.":"")+'</p>'+
      (seen?button("post-replay","Replay encounter"):"")+
      '<p class="post-hint">'+status+'</p>'+
      (!inJar?button("post-visit","Visit "+r.sender):
        (form?button("post-adapt","Grow this form · Undo available","primary"):"")+
        (info.valid&&!form?button("post-watch",(info.mature?"Watch":"Preview mature plant")+" · "+info.weather,"primary"):"")+
        (info.target?button("post-find","Take me there · "+r.names[0]):"")+
        '<div class="post-tools">'+info.tools.map(([id,name])=>button("use-"+id,name)).join("")+'</div>')+
      button("post-sample","Try in a sample garden",info.valid?"ghost":"primary")+
      '<p class="note">Samples earn the same stamps. Your garden stays as it is.</p>',()=>letter(r));
    click("post-visit",()=>{if(visit(r.home))details(r,i);});
    click("post-replay",()=>watch(r,i,"replay"));
    click("post-watch",()=>watch(r,i,"jar",info.valid));
    click("post-find",()=>focus(info.target));
    click("post-adapt",()=>{adapt(info.valid,i);details(r,i);});
    click("post-sample",()=>sample(r,i));
    for(const [id] of info.tools)click("use-"+id,()=>plant(id,r,i));
  }
  function draw(r,i,still,reply,done=()=>{}){
    dispose();
    scene=miniature(api.renderer,api.models,r,i,$("post-art"),{still,reply,paused:api.paused,done});
  }
  function sample(r,i){
    card(r,"Sample garden",art+'<p>Choose where to plant your '+r.names[0]+'.</p>'+
      r.forms.map((name,j)=>button("spot-"+j,(j===i?"✓ ":"")+r.clues[j],i===j?"primary":"ghost")).join("")+
      button("post-grow","Plant & try "+inspect(r,i).weather),()=>details(r,i));
    draw(r,i,true,false);
    for(let j=0;j<2;j++)click("spot-"+j,()=>sample(r,j));
    click("post-grow",()=>watch(r,i,"sample"));
  }
  function watch(r,i,mode,anchor){
    const again=()=>details(r,i);
    card(r,r.forms[i],art+'<p class="card-text">'+r.scenes[i]+'</p>'+
      button("post-keep","See what happened","primary")+button("post-photo","Save picture"),again);
    const keep=$("post-keep");
    let ended=false;
    const finish=()=>{
      ended=true;keep.textContent=current(r).bits&(1<<i)?"Return to letter":"Keep this stamp";
    };
    draw(r,i,state().reduced,false,finish);
    function collect(){
      if(!ended){scene.finish();return;}
      if(!allowed(r))return inbox();
      if(mode==="jar"&&inspect(r,i).valid!==anchor){toast("The garden changed");return again();}
      const l=current(r);
      if(!(l.bits&(1<<i))){
        l.bits|=1<<i;
        if(!r.to)l.sent=true;
        save();refresh();play();
        toast("New · "+r.names[2+count(l.bits)]);
      }
      letter(r);
    }
    keep.onclick=collect;
    $("post-art").onclick=collect;
    click("post-photo",()=>print($("post-art")));
  }
  function reply(r){
    const l=current(r);
    l.read=true;save();
    const friend=state().jars.find(j=>j.worldId===r.home)?.friendship?.[0];
    const memory=api.names[friend]?.name;
    card(r,"A letter from "+(r.recipient||"Fern"),art+'<p class="card-text">'+r.reply+'</p>'+
      (memory?'<p>♥ '+r.sender+' still remembers the '+memory.toLowerCase()+'.</p>':"")+
      (r.to?button("post-visit","Visit "+r.recipient):"")+
      button("post-photo","Save picture"),()=>letter(r));
    draw(r,l.bits&1?0:1,true,true);
    click("post-photo",()=>print($("post-art")));
    click("post-visit",()=>{
      const origin=state().slot;
      if(visit(r.to))homeBack=()=>{if(api.switchJar(origin))reply(r);};
    });
  }
  function composite(){
    sheet("post",'<h2>Four letters</h2><canvas id="post-printout" width="1080" height="750"></canvas>'+art+
      button("post-photo","Save print","primary")+back());
    const c=$("post-printout").getContext("2d");
    $("post-art").hidden=true;
    c.fillStyle="#fff7dc";c.fillRect(0,0,1080,750);
    routes.forEach((r,n)=>{
      const x=16+536*(n%2),y=16+366*Math.floor(n/2);
      draw(r,n%2,true,true);
      edge($("post-art"),r);
      c.drawImage($("post-art"),x,y);
      c.fillStyle=r.ink;c.font="bold 29px Georgia";c.fillText(r.title,x+8,y+327);
    });
    click("post-photo",()=>print(c.canvas));click("post-back",inbox);
  }
  function note(){
    if(homeBack)return ["post-return","Return to the letter",goBack];
    const r=routes.find(pending);
    if(r)return ["post-"+r.id,"Reply from "+(r.recipient||"Fern"),()=>{parent=closeSheet;reply(r);}];
  }
  function goBack(){const go=homeBack;homeBack=null;go?.();}
  return {open,dispose,note,unlocked,goBack,returning:()=>!!homeBack,reset:()=>{homeBack=null;dispose();}};
}
