import {frogs,look,treat,feed,jobs,waterPiece} from "./pond-life.js";
import {broodNext,broodStage} from "./neighbours.js";

const stages=["Frogspawn","Tadpole","Leggy tadpole","Tree frog"];
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const button=(id,label,style="ghost")=>`<button class="${style}" id="pl-${id}">${label}</button>`;
function illustration(i,step=3,pose=false){
  const c=frogs[i][3],gold="#ffe7a5",black="#352735";
  const oval=(x,y,a,b,color)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${color}"/>`;
  const pair=draw=>[-1,1].map(d=>draw(d)).join("");
  const head=pair(d=>oval(d*33,55,16,21,c))+oval(0,46,i===2?35:43,36,c)+
    oval(0,61,i===4&&pose?34:28,20,gold)+pair(d=>
      oval(d*24,23,17,19,c)+oval(d*24,23,13,14,i===4?black:"#fff6dd")+oval(d*24,23,10,11,black)+
      oval(d*24-3,19,3,3,"white")+oval(d*31,43,7,4,"#ff9979")+
      oval(d*21,78,i===3?16:13,6,c)+
      (i===1?oval(d*13,36,3,2,gold)+oval(d*19,38,2,2,gold)+oval(d*40,14,6,12,"#aaca56"):
       i===2?oval(d*7,22,2,11,gold):
       i===3?oval(d*36,56,9,9,gold)+oval(d*33,53,8,8,c):""))+
    '<path d="M-9 45Q0 54 9 45" stroke="#352735" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const art=step===3?head:step===0?[-2,-1,0,1,2].map(k=>oval(k*16,48+k%2*14,14,13,"#e4f7d7")+oval(k*16,48+k%2*14,6,6,black)).join(""):
    '<path d="M-8 47 Q-38 22 -66 56 Q-35 41 -13 63" fill="#537667"/>'+oval(11,48,27,21,"#42665d")+oval(22,42,6,6,"#fff")+oval(24,42,4,4,black)+
    (step===2?'<path d="M0 56L-12 66L-26 72 M-5 41L-15 26L-29 22" fill="none" stroke="#42665d" stroke-width="7" stroke-linecap="round"/>':"");
  return `<svg viewBox="-110 -6 220 118" aria-hidden="true"><rect x="-110" y="-6" width="220" height="118" rx="22" fill="${i===3?"#343c66":"#cce9df"}"/>${oval(0,87,96,15,"#75b5b2")}${oval(0,83,68,12,"#93bf55")}${oval(-75,19,10,10,"#fff1bb")}${pair(d=>oval(d*83,72,6,15,"#639c72"))}<g transform="rotate(${pose?(i%2?-8:8):0} 0 55)">${art}</g></svg>`;
}

export function pondBook(api){
  const {sheet,back,save,env,jar,state,full,clock,sync,find,snap,play,time,items,shop}=api;
  const on=(id,fn)=>{const b=document.getElementById("pl-"+id);if(b)b.onclick=fn;};
  const draw=(title,html,previous=main)=>{
    sheet("pondlife",`<p class="eyebrow">Pond Life · Lily pool</p><h2>${title}</h2>${html}${button("back","Back","text")}<button class="text" data-close>Back to jar</button>`);
    on("back",previous);
  };
  function sample(i=0,step=0){
    draw("Sample pond",`<div class="poolpic">${illustration(i,step)}</div><b>${stages[step]} · ${[0,2,6,12][step]}h</b>
    <input id="pl-time" aria-label="Preview growth stage" type="range" min="0" max="3" value="${step}">
    <p class="note">Slide through growth. Nothing here changes your jar.</p>
    ${frogs.map(([name,,piece],k)=>button("sample"+k,piece+" · "+name,k===i?"primary":"ghost")).join("")}`);
    document.getElementById("pl-time").oninput=ev=>{
      const s=+ev.target.value;
      document.querySelector(".poolpic").innerHTML=illustration(i,s);
      document.querySelector(".poolpic + b").textContent=stages[s]+" · "+[0,2,6,12][s]+"h";
    };
    frogs.forEach((_,k)=>on("sample"+k,()=>sample(k,3)));
  }
  function profile(i,editing=false){
    const old=state().pondAlbum?.[i],entry=editing?old:null;
    draw(frogs[i][0],`<div class="poolpic">${illustration(i,3,true)}</div>
    <label>Nickname (optional)<input id="pl-name" type="text" autocomplete="off" maxlength="18" value="${esc(entry?.name)}"></label>
    <label>Profile<select id="pl-sex">${["Unspecified","Female","Male"].map((s,k)=>`<option value="${k}" ${entry?.sex===k?"selected":""}>${s}</option>`).join("")}</select></label>
    <p class="note">Only on this device. All frogs have the same abilities.</p>
    ${old&&!editing?`<p>This will replace ${esc(old.name)||frogs[i][0]} in your album.</p>`:""}
    ${button("keep",old&&!editing?"Replace favourite":"Save portrait","primary")}`,editing?album:main);
    on("keep",()=>{
      sync();
      const j=jar(),n=j.nests?.pondFrog;
      if(!editing&&(!n||broodStage(n,clock())!==3||look(n)!==i))return main();
      const a=state().pondAlbum??={};
      a[i]={name:document.getElementById("pl-name").value.trim().replace(/[\u0000-\u001f\u202a-\u202e]/g,""),sex:+document.getElementById("pl-sex").value};
      if(!editing){delete j.nests.pondFrog;j.pondRest=true;j.invited=i;}
      if(!save()){
        if(old)a[i]=old;else delete a[i];
        if(!editing){j.nests.pondFrog=n;delete j.pondRest;delete j.invited;}
        return;
      }
      album();
    });
  }
  function album(){
    const a=state().pondAlbum||{},j=jar();
    draw("My frogs · "+Object.keys(a).length+"/5",
      (j.nests?.pondFrog?'<p class="note">Keep your grown frog before inviting another.</p>':"")+
      frogs.map(([name,,piece, ,action],i)=>{
        const f=a[i];
        return f?`<section class="poolentry">${illustration(i,3,true)}<b>${esc(f.name)||name}</b><small>${name} · ${["Unspecified","Female","Male"][f.sex]}<br>${action}</small>
        ${button("edit"+i,"Edit profile","text")}${!j.nests?.pondFrog?button("invite"+i,j.invited===i?"Visiting · view":"Invite"):""}</section>`:
          `<p class="note">○ ${name} · ${piece}</p>`;
      }).join("")+(!j.nests?.pondFrog?button("new","New clutch","primary"):""));
    frogs.forEach((_,i)=>{
      on("edit"+i,()=>profile(i,true));
      on("invite"+i,()=>{
        if(j.nests?.pondFrog)return main();
        j.pondRest=true;j.invited=i;save();main();
      });
    });
    on("new",restart);
  }
  function restart(){
    const j=jar(),n=j.nests?.pondFrog;
    draw("Start another clutch?",`<p>${n?"This frog has no saved portrait and will leave the pool. Keep it first to visit again.":"Your favourites remain in My frogs. The pool will be ready for eggs."}</p>
      ${n?button("first","Keep this frog","primary"):""}${button("reset",n?"Leave without keeping":"Start new clutch")}`);
    on("first",()=>profile(look(n)));
    on("reset",()=>{
      const invited=j.invited;
      if(n)delete j.nests.pondFrog;
      delete j.pondRest;delete j.invited;delete j.pondRead;
      if(!save()){
        if(n)j.nests.pondFrog=n;
        if(invited!=null){j.invited=invited;j.pondRest=true;}
        return;
      }
      sync();save();main();
    });
  }
  function helpers(index=0){
    sync();
    const s=jar().cleanup||{},age=s.family;
    const hints=["Look for wet Pond mud in the feeding pool.","Place leaf litter on a bank or in rain.","Choose Rainy Night with moss beside damp litter."];
    const family=age==null?"":age<21600000?"Pale youngster":age<43200000?"Juvenile":"Grown isopod";
    const critter=(x,y,size)=>`<g transform="translate(${x} ${y}) scale(${size})">
      ${index===0?'<ellipse rx="17" ry="11" fill="#f3b479"/><path d="M10 0l13 -10M10 0l15 3" stroke="#a66134"/>':
        index===1?'<ellipse rx="22" ry="13" fill="#657381"/><path d="M-10 -10v20 M0 -13v26 M10 -10v20" stroke="#b7d3cf" stroke-width="3"/>':
        '<ellipse rx="14" ry="6" fill="ivory"/><path d="M-9 3l-8 7 M0 3l-5 8 M7 3l3 6" stroke="ivory" stroke-width="2"/>'}
        <circle cx="9" cy="-2" r="2" fill="#352735"/></g>`;
    const done=s.seen&(1<<index);
    draw("Little helpers",`<div class="poolpic"><svg viewBox="0 0 220 90" aria-hidden="true">
      <rect width="220" height="90" rx="18" fill="${["#82cbc8","#d3deaa","#739465"][index]}"/>
      ${critter(39,48,1)}<path d="M64 46l14 -8 8 11 -19 6" fill="#bd7735"/><path d="M94 45h24l-6 -6m6 6l-6 6" stroke="#fff" stroke-width="3" fill="none"/>
      ${critter(150,48,1)}${index===1&&family?critter(194,53,age<21600000?.45:age<43200000?.68:.93):index===2?'<path d="M190 28v36l-8 8m8 -20l10 11" fill="none" stroke="#ffeba8" stroke-width="4"/>':'<circle cx="187" cy="47" r="4" fill="#f9de82"/>'}
      </svg></div><b>${done?jobs[index]:["Flakes → clear water","Leaf → crumbs","Crumbs → roots"][index]}</b>
      <p class="note">${hints[index]} Helpers work in ten minutes. Unclaimed scraps fade on their own.</p>
      ${family?`<p>Isopod family · ${family}${!s.shelter?" · waiting for shelter":""}</p>`:""}
      ${["Seed shrimp","Slate isopods","Springtails"].map((l,i)=>button("job"+i,(s.seen&(1<<i)?"✓ ":"")+l+(i===0&&s.flake?" · flake":i===1&&s.leaf?" · leaf":i===2&&s.crumb?" · crumb":""),i===index?"primary":"ghost")).join("")}
      ${button("show","See tiny neighbours")}`);
    if(s.news){s.news&=~(1<<index);save();}
    jobs.forEach((_,i)=>on("job"+i,()=>helpers(i)));
    on("show",()=>api.tiny(["shrimp","pod","spring"][index]));
  }
  function main(message=""){
    sync();
    const j=jar(),n=j.nests?.pondFrog,e=env(),now=clock();
    const stage=j.invited!=null?3:broodStage(n,now),i=j.invited??look(n);
    const active=!!e.host,credit=treat(n,now),choice=n&&(stage<3||n.legacy);
    const label=stage<0?"Lily pool":stage===3?frogs[i][0]:stages[stage];
    const title=j.invited!=null?esc(state().pondAlbum?.[i]?.name)||frogs[i][0]:label;
    const hint=active?(stage<0?"Start a new clutch.":stage===3?frogs[i][4]:time(broodNext(n,now)-now)+" until "+stages[stage+1].toLowerCase()):"Float a lily pad to "+(n?"resume growth.":"welcome frogs.");
    draw(title,`<div class="poolpic">${illustration(i,Math.max(0,stage))}</div>
      <b>${hint}</b><p class="note">${message||(!active?"Your frog is safe while the pool is dry.":stage===0?"Eggs need no food. Try the sample pond.":stage===3?"Your frog can stay as long as you like.":"Feeding is optional. Your tadpole grows while you’re away.")}</p>
      ${!active&&items().includes("lily_pad")?button("pad","Find a spot · Lily pad","primary"):!active?'<p class="note">Earn a lily pad from Fern in Woodland.</p>':""}
      ${active&&stage>0&&stage<3?`<div class="menu-pair">${button("green","Green wafer")}${button("flakes","Pond flakes")}</div><p class="note">${credit?"Either snack saves "+Math.ceil(credit/60000)+" min this stage.":"Fed · replay the nibble"}</p>`:""}
      ${stage===3&&n?button("first","Keep this frog","primary"):""}
      ${active&&stage===3?button("gnat","Offer a gnat puff"):""}
      ${active&&stage>=0?button("focus","See in jar"):""}
      ${choice?`<p class="eyebrow">${n.choice!=null?"Chosen":n.legacy?"Original look":"Growing into"} · ${frogs[i][0]}</p>
      <div class="poolchoices">${frogs.map(([name,id,piece],k)=>{
        const ready=!k||e.options.includes(k)||k===n.choice;
        const note=ready?k===n.choice?"Selected":"Choose":k>1&&!full()?"Full Game":!items().includes(id)?"Earn in Woodland":waterPiece(k)?"Place in pool":"Place on bank";
        return `<button class="ghost" id="pl-type${k}" aria-pressed="${k===i}">${illustration(k)}${name}<small>${piece} · ${note}</small></button>`;
      }).join("")}</div>`:""}
      ${button("album","My frogs · "+Object.keys(state().pondAlbum||{}).length+"/5")}
      ${button("helpers","Little helpers"+(j.cleanup?.news?" •":""))}
      ${button("sample","Sample pond · replay growth")}
      ${stage===3||j.pondRest?button("new","Start another clutch","text"):""}`,back);
    if(n&&(!j.pondRead||n.seen!==stage)){n.seen=stage;j.pondRead=true;save();}
    on("pad",()=>find("lily_pad"));
    on("first",()=>profile(i));
    on("album",album);on("new",restart);on("helpers",()=>helpers());on("sample",()=>sample(i));on("focus",snap);
    frogs.forEach(([,id],k)=>on("type"+k,()=>{
      sync();
      if(!n.legacy&&broodStage(n,clock())===3)return main();
      if(k>1&&!full())return shop();
      if(k&&!env().options.includes(k)&&k!==n.choice){
        if(!items().includes(id))return main("Open Woodland or Free Build after earning the lily pad.");
        return find(id);
      }
      n.choice=k;n.legacy=false;save();main("Pattern saved. Moving the piece is safe.");
    }));
    ["green","flakes","gnat"].forEach((id,k)=>on(id,()=>{
      sync();
      if(!env().host||stage!==(j.invited!=null?3:broodStage(n,clock())))return main();
      const amount=k===2?0:feed(j,env(),clock());
      sync();save();play(k,amount);
    }));
  }
  return {main,helpers};
}
