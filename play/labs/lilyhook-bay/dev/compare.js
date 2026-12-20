// Bundled only by --cove-review. Local and disposable, no player saves.
if(location.protocol==="file:"||localTest){
  const bar=document.createElement("div");
  bar.id="compare";
  bar.innerHTML=`<style>
  #compare{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:min(100%,460px);z-index:30;color:#fff8dc;text-align:center;background:#092d3aeb;border-radius:22px 22px 0 0;padding:10px 6px max(10px,env(safe-area-inset-bottom));font-size:13px}
  #compare button{padding:10px 7px;min-height:42px;border-radius:13px;font-weight:900;background:#275061;color:white}
  #compare button[aria-pressed=true]{color:#173642;background:#ffd28a}
  #compare #play{background:#a5f2cf;color:#10434c;min-width:60px}
  #compare section{display:flex;gap:4px;justify-content:center;margin-top:7px}
  #compare #which{min-width:74px}#compare~*{pointer-events:none}
  .toast{top:15%}.reel-now{bottom:110px}.drag-hint{display:none!important}
  </style><b id="label"></b><section><button>12 m</button><button>54 m</button><button>108 m</button><button id="which">New</button><button id="play">Play</button></section>`;
  document.body.append(bar);
  const buttons=[...bar.querySelectorAll("button")];
  const labels={
    kelp:["Sunlit shelf","Kelp forest","Broken mast"],
    lily:["Lily canopy","Willow roots","Hollow log"],
    lantern:["Lotus garden","Lantern steps","Bridge pool"],
    deep:["Basalt cliffs","Sunken arch","Sponge canyon"]
  };
  const menu=document.createElement("select");
  menu.setAttribute("aria-label","Water");
  menu.style.cssText="font:inherit;color:#fff;background:#214959;border:0;border-radius:9px;padding:5px;margin-right:6px;max-width:44%";
  for(const w of BB.WATERS)menu.add(new Option(w.name,w.id));
  menu.value=BB.WATER_BY_ID[params.get("water")]?.id||"kelp";
  bar.insertBefore(menu,$("#label"));
  menu.onchange=()=>start(buttons.findIndex(b=>b.getAttribute("aria-pressed")==="true"));
  review=true;full=true;
  function start(i){
    if(sheetOpen()){veil.onclose=null;veil.hidden=true;}
    clearTimeout(toastTimer);toasts.length=0;$("#toast").className="toast";
    toDock();save.water=menu.value;save.weather=["night","rain"].includes(params.get("sky"))?params.get("sky"):"clear";save.lure="plain";save.settings.tips=false;
    Object.assign(save.up,{line:save.water==="kelp"?5:8,hook:3,lantern:2});
    R.setWater(save.water,save.weather);debug.seed=20261217;
    beginMeter();meterT=.62;releaseCast();
    setMode("fishing");view.flight=0;show($("#reel-now"),true);
    g.start=g.hook.d=[6,27,54][i];view.hookY=-g.hook.d;view.hookD=g.hook.d;
    if(save.water==="kelp"&&params.has("mail"))g.sighting={kind:"maris",depth:g.hook.d+4,side:1};
    view.hookX=g.hook.x;view.bobberX=.5;view.bobberY=.05;
    $("#depth").textContent=g.hook.d*g.scale;
    debug.timeScale=0;doneT=0;
    R.renderPond(view,0);
    buttons.forEach((b,j)=>{if(j<3){b.textContent=[6,27,54][j]*g.scale+" m";b.setAttribute("aria-pressed",j===i);}});
    $("#label").textContent=labels[save.water][i];
    $("#play").textContent="Play";$("#play").disabled=false;
  }
  buttons.slice(0,3).forEach((b,i)=>b.onclick=()=>start(i));
  $("#which").onclick=()=>{view.classic=!view.classic;$("#which").textContent=view.classic?"Old":"New";};
  $("#play").onclick=()=>{
    if(mode!=="fishing"){start(buttons.findIndex(b=>b.getAttribute("aria-pressed")==="true"));return;}
    debug.timeScale=debug.timeScale?0:1;
    $("#play").textContent=debug.timeScale?"Pause":"Play";
  };
  function monitor(){
    if(mode==="results"||mode==="dock")$("#play").textContent="Reset";
    requestAnimationFrame(monitor);
  }
  start(0);monitor();
}
