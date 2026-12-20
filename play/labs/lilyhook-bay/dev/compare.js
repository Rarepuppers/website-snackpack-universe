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
  review=true;full=true;
  function start(i){
    if(sheetOpen()){veil.onclose=null;veil.hidden=true;}
    toDock();save.water="kelp";save.weather=["night","rain"].includes(params.get("sky"))?params.get("sky"):"clear";save.lure="plain";save.settings.tips=false;
    Object.assign(save.up,{line:5,hook:3,lantern:2});
    R.setWater("kelp",save.weather);debug.seed=20261217;
    beginMeter();meterT=.62;releaseCast();
    setMode("fishing");view.flight=0;show($("#reel-now"),true);
    g.start=g.hook.d=[6,27,54][i];view.hookY=-g.hook.d;view.hookD=g.hook.d;
    if(params.has("mail"))g.sighting={kind:"maris",depth:g.hook.d+4,side:1};
    view.hookX=g.hook.x;view.bobberX=.5;view.bobberY=.05;
    $("#depth").textContent=g.hook.d*2;
    debug.timeScale=0;doneT=0;
    R.renderPond(view,0);
    buttons.forEach((b,j)=>{if(j<3)b.setAttribute("aria-pressed",j===i);});
    $("#label").textContent=["Sunlit shelf","Kelp forest","Broken mast"][i]+" · Drag to steer";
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
