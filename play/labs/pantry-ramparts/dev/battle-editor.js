import { BATTLE_IDS } from '../data/content.js';

const battle=document.querySelector('#battle');
const canvas=document.querySelector('#layout');
const details=document.querySelector('#details');
const feedback=document.querySelector('#status');
const context=canvas.getContext('2d');
const center=[425,275], scale=90;
let draft, grabbed=null;

function view(point) {
  return [center[0]+point.x*scale,center[1]+point.z*scale];
}

function draw() {
  context.fillStyle='#393020';
  context.fillRect(0,0,850,550);
  context.fillStyle='#747b42';
  context.fillRect(center[0]-4.35*scale,center[1]-2.95*scale,8.7*scale,5.9*scale);
  for (const path of draft.paths) {
    context.strokeStyle=path.flying?'#dbeff5':path.id==='bridge'?'#94ebca':'#ffde95';
    context.setLineDash(path.flying?[9,9]:[]);
    context.lineWidth=4;
    context.beginPath();
    path.points.forEach((point,i)=>i?context.lineTo(...view(point)):context.moveTo(...view(point)));
    context.stroke();
    for (const point of path.points) {
      context.beginPath();
      context.arc(...view(point),7,0,Math.PI*2);
      context.fillStyle=context.strokeStyle;
      context.fill();
    }
  }
  for (const plot of draft.plots) {
    context.beginPath();
    context.arc(...view(plot),12,0,Math.PI*2);
    context.fillStyle='#2c6043';
    context.fill();
    const [x,y]=view(plot);
    context.fillStyle='#fff4d8';
    context.font='13px system-ui';
    context.textAlign='center';
    context.fillText(plot.id,x,y+4);
  }
}

function sync() {
  details.value=JSON.stringify(draft,null,2);
  draw();
}

function coordinates(event) {
  const bounds=canvas.getBoundingClientRect();
  return [(event.clientX-bounds.left)*canvas.width/bounds.width,(event.clientY-bounds.top)*canvas.height/bounds.height];
}

canvas.addEventListener('pointerdown',event=>{
  if(!draft) return;
  const [x,y]=coordinates(event);
  const points=[...draft.plots,...draft.paths.flatMap(path=>path.points.slice(0,-1)),draft.keep];
  grabbed=points.find(point=>{
    const [px,py]=view(point);
    return Math.hypot(px-x,py-y)<15;
  });
  if(grabbed) canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove',event=>{
  if (!grabbed) return;
  const [x,y]=coordinates(event);
  grabbed.x=+(Math.max(-4.3,Math.min(4.3,(x-center[0])/scale))).toFixed(2);
  grabbed.z=+(Math.max(-2.85,Math.min(2.85,(y-center[1])/scale))).toFixed(2);
  if (grabbed===draft.keep) for (const path of draft.paths) Object.assign(path.points.at(-1),grabbed);
  sync();
});

for (const type of ['pointerup','pointercancel']) canvas.addEventListener(type,()=>{grabbed=null});

async function load() {
  const response=await fetch(`../data/battles/${battle.value}.json`);
  if (!response.ok) {
    feedback.textContent='Unable to load the battle.';
    return;
  }
  draft=await response.json();
  feedback.textContent='';
  sync();
}

battle.innerHTML=BATTLE_IDS.map(id=>`<option>${id}</option>`).join('');
battle.addEventListener('change',load);
document.querySelector('#apply').addEventListener('click',()=>{
  try {
    const value=JSON.parse(details.value);
    const points=[value.keep,...value.plots,...value.paths.flatMap(path=>path.points)];
    if (!points.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.z)) ||
        !value.paths.every(path=>path.points.length>=2) || !Array.isArray(value.waves)) throw new Error();
    draft=value;
    feedback.textContent='Draft applied. Validate the downloaded file before playing.';
    sync();
  } catch {
    feedback.textContent='The draft needs valid JSON, paths, plot coordinates, a Keep and waves.';
  }
});
document.querySelector('#download').addEventListener('click',()=>{
  if (!draft) return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));
  link.download=`${battle.value}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});
await load();
