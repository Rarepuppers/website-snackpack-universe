import * as T from "../vendor/three.module.min.js";
import {landscape,wharf,garden,fishingRod} from "../shoreline.js";
export function installPierReview(api,state){
  const bar=document.createElement("div");
  bar.id="pier-study";
  bar.innerHTML=`<style>
    #pier-study{position:fixed;top:calc(env(safe-area-inset-top) + 9px);left:50%;transform:translateX(-50%);z-index:16;display:flex;background:#173c45ca;border-radius:24px;padding:3px;gap:2px}
    #pier-study[hidden]{display:none}
    #pier-study button{font:700 14px system-ui;background:none;color:white;border:0;box-shadow:none;border-radius:22px;width:38px;height:38px;min-height:0;padding:0}
    #pier-study button[aria-pressed=true]{background:#ffcc65;color:#123b45}
    #pearls span{display:none}body.pier-label #pearls span{display:inline;font-size:12px}
    @media(max-width:380px){#pier-study button{width:32px}body.pier-label #pearls{font-size:12px;padding:7px;gap:3px}body.pier-label #pearls:after{font-size:10px}}
    @media(max-width:365px){#pier-study{left:calc(50% - 18px)}.cast-hint{font-size:12px}.title b{font-size:29px}.daily{font-size:11px!important}}
    @media(orientation:landscape){#pier-study{top:70px;left:12px;transform:none}.daily{display:none!important}}
  </style>`+["Original","New pier and lilies","Full shoreline"].map((s,i)=>`<button aria-label="${s}" title="${s}">${"ABC"[i]}</button>`).join("");
  document.body.append(bar);
  let choice=2;
  function select(i){
    choice=i;
    [...bar.querySelectorAll("button")].forEach((b,k)=>b.setAttribute("aria-pressed",String(i===k)));
  }
  bar.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>select(i));
  for(const event of ["pointerdown","pointerup","touchstart","touchend"])bar.addEventListener(event,e=>e.stopPropagation());
  select(choice);
  const renderer=api.renderer,render=renderer.render.bind(renderer);
  const layers=new T.Group(),deck=wharf(),flowers=garden(),bank=landscape();
  layers.add(deck,flowers,bank,fishingRod());
  const motes=new T.BufferGeometry();
  const rng=window.LilyhookBay.mulberry32(451),pts=[];
  for(let j=0;j<34;j++)pts.push(rng()*11-4,.33+Math.pow(rng(),2)*3.8,-2-rng()*4);
  motes.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  const pollen=new T.Points(motes,new T.PointsMaterial({color:"#fff0a8",size:.052,transparent:true,opacity:.82,depthWrite:false}));
  layers.add(pollen);
  const hostScale=new T.Vector3(), hostPos=new T.Vector3();
  let host,dock,original;
  const before=new Map();
  renderer.render=(scene,camera)=>{
    const {mode,sheet,save}=state();
    const idle=mode==="dock"&&!sheet;
    bar.hidden=!idle;
    document.body.classList.toggle("pier-label",idle&&choice!==0);
    if(!host && (host=scene.getObjectByName("host-lily"))){
      host=host.parent;
      dock=host.parent;
      scene.add(layers);
      hostScale.copy(host.scale);hostPos.copy(host.position);
      original=dock.children.filter(o=>["Pier","Rod","Pads","Flowers","Reeds","FarTrees","Shore","Hills","Lamp"].includes(o.name));
      for(const m of original)before.set(m,m.visible);
    }
    if(host && scene===layers.parent){
      // This study is for clear Lily Pond. Other weather keeps its own light kit.
      const on=choice>0 && dock.visible && save.water==="lily" && save.weather==="clear";
      layers.visible=on;
      bank.visible=choice===2;
      for(const m of original){
        const background=["FarTrees","Shore","Hills"].includes(m.name);
        m.visible=before.get(m)&&(!on || (background && !bank.visible));
      }
      host.scale.copy(hostScale).multiplyScalar(on?1.24:1);
      host.position.copy(hostPos);
      if(on)host.position.y+=.14;
      const t=save.settings.calm?0:performance.now()*.001;
      pollen.visible=bank.visible&&!save.settings.calm;
      pollen.position.set(.3*Math.cos(t*.49),.13*Math.sin(t*.65),0);
      flowers.position.y=.013*Math.sin(t*1.35);
    }
    return render(scene,camera);
  };
}
