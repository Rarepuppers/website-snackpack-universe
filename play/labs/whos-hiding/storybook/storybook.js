import {compass, compassReady, createHunt, saveHunt, tap, tray} from '../engine.js';
import {WIDTH, HEIGHT, targets, golden, secret, contains} from './targets.js';

const $ = id => document.getElementById(id);
const key = 'whoshiding_storybook_harvest_fair_v1';
const scene = $('scene'), world = $('world'), result = $('result');
const required = new Map(targets.map(target=>[target.id,target]));
const allTargets = [...targets,golden,secret];
const brief = {targets:[...required.keys()],golden:golden.id};
let saved;
try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
let hunt = createHunt(brief,saved?.hunt);
let zoom = saved?.camera?.zoom;
let x = saved?.camera?.x ?? .5, y = saved?.camera?.y ?? .5;
let scale, regionTimer, noticeTimer, saveTimer;
let lastShown = [];
const points = new Map();
let moved = false;
const clamp = (n,min,max) => Math.max(min,Math.min(n,max));

function persist() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(key,JSON.stringify({hunt:saveHunt(hunt),camera:{zoom,x,y}})); } catch {}
}
function drawScene() {
  const w=scene.clientWidth, h=scene.clientHeight;
  if (!w || !h) return;
  const fit=Math.min(w/WIDTH,h/HEIGHT);
  zoom ??= Math.min(2.3,w/(WIDTH*fit));
  scale=fit*zoom;
  const halfW=Math.min(.5,w/(2*scale*WIDTH)), halfH=Math.min(.5,h/(2*scale*HEIGHT));
  x=clamp(x,halfW,1-halfW); y=clamp(y,halfH,1-halfH);
  world.style.transform=`translate(${w/2-x*WIDTH*scale}px,${h/2-y*HEIGHT*scale}px) scale(${scale})`;
  $('zoom-out').disabled=zoom<=1;
  $('zoom-in').disabled=zoom>=3.4;
}
function canvasPoint(clientX,clientY) {
  const r=world.getBoundingClientRect();
  return [(clientX-r.left)/r.width,(clientY-r.top)/r.height];
}
function pan(dx,dy) {
  x-=dx/(WIDTH*scale); y-=dy/(HEIGHT*scale);
  drawScene();
}
function zoomAt(multiplier,clientX,clientY) {
  const [beforeX,beforeY]=canvasPoint(clientX,clientY);
  zoom=clamp(zoom*multiplier,1,3.4);
  const rect=scene.getBoundingClientRect();
  const nextScale=Math.min(rect.width/WIDTH,rect.height/HEIGHT)*zoom;
  x=beforeX-(clientX-rect.left-rect.width/2)/(WIDTH*nextScale);
  y=beforeY-(clientY-rect.top-rect.height/2)/(HEIGHT*nextScale);
  drawScene();
}
function centre() {
  const rect=scene.getBoundingClientRect();
  return [rect.left+rect.width/2,rect.top+rect.height/2];
}
function zoomCentre(multiplier) {
  zoomAt(multiplier,...centre());
  persist();
}
function announce(message) {
  $('notice').textContent=message;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').textContent='',3500);
}
function mark(target, text, bonus=false) {
  const {left,top,right,bottom}=target.bounds, marker=document.createElement('span');
  marker.className=bonus?'marker golden':'marker';
  marker.style.left=(left+right)/2+'px';
  marker.style.top=(top+bottom)/2+'px';
  marker.textContent=text;
  $('markers').append(marker);
}
function renderProgress() {
  $('count').textContent=`${hunt.found.length} / ${targets.length}`;
  $('gold').textContent=hunt.goldenFound?'★':'☆';
  $('gold').setAttribute('aria-label',hunt.goldenFound?'Golden snack found':'Golden snack clue');
  $('hint').disabled=hunt.doneAt!==null;
  const current=tray(hunt);
  if (current.join()===lastShown.join()) return;
  lastShown=current;
  $('tray').replaceChildren(...current.map(id=>{
    const card=required.get(id);
    const {left,top,right,bottom}=card.bounds, side=Math.max(right-left,bottom-top)+14;
    const cropX=clamp((left+right-side)/2,0,WIDTH-side), cropY=clamp((top+bottom-side)/2,0,HEIGHT-side);
    const item=document.createElement('li'), button=document.createElement('button'), image=document.createElement('span');
    button.type='button';
    button.setAttribute('aria-label',`${card.name}. ${card.clue}`);
    image.style.backgroundSize=`${WIDTH/side*100}% ${HEIGHT/side*100}%`;
    image.style.backgroundPosition=`${cropX/(WIDTH-side)*100}% ${cropY/(HEIGHT-side)*100}%`;
    button.append(image);
    button.onclick=()=>announce(`${card.name}. ${card.clue}`);
    item.append(button);
    return item;
  }));
}
function showResult() {
  $('summary').textContent=`${targets.length} of ${targets.length} found${hunt.goldenFound?' · Golden snack found':''}.`;
  if (!result.open) result.showModal();
}
function search(clientX,clientY) {
  if (hunt.doneAt!==null) return;
  const [u,v]=canvasPoint(clientX,clientY);
  const hit=allTargets.find(target=>contains(target.polygon,u,v));
  if (!hit) return;
  const event=tap(hunt,hit.id,performance.now());
  if (event.type==='found' || event.type==='golden') {
    mark(hit,event.type==='golden'?'★':'✓',event.type==='golden');
    $('region').hidden=true;
    announce(event.type==='golden'?'Golden snack found':`${hunt.found.length} of ${targets.length} found`);
    renderProgress();
    persist();
    if (event.done) showResult();
  } else if (event.type==='gag' && event.fresh) {
    mark(hit,'✿'); announce('Secret found. '+secret.clue); persist();
  }
}
scene.addEventListener('pointerdown',event=>{
  if (event.button!==0 || points.size>=2) return;
  scene.setPointerCapture(event.pointerId);
  const position={x:event.clientX,y:event.clientY};
  points.set(event.pointerId,{...position,start:position});
  moved=points.size===2;
});
scene.addEventListener('pointermove',event=>{
  const old=points.get(event.pointerId);
  if (!old) return;
  const current={...old,x:event.clientX,y:event.clientY};
  if (points.size===2) {
    const other=[...points.entries()].find(([id])=>id!==event.pointerId)[1];
    const distance=Math.hypot(old.x-other.x,old.y-other.y);
    const next=Math.hypot(current.x-other.x,current.y-other.y);
    zoomAt(next/Math.max(12,distance),(old.x+other.x)/2,(old.y+other.y)/2);
    pan((current.x-old.x)/2,(current.y-old.y)/2);
  } else if (moved || Math.hypot(current.x-current.start.x,current.y-current.start.y)>8) {
    moved=true;
    pan(current.x-old.x,current.y-old.y);
  }
  points.set(event.pointerId,current);
});
function finishPointer(event) {
  if (!points.delete(event.pointerId)) return;
  if (!moved && event.type==='pointerup') search(event.clientX,event.clientY);
  if (!points.size) persist();
}
scene.addEventListener('pointerup',finishPointer);
scene.addEventListener('pointercancel',finishPointer);
scene.addEventListener('lostpointercapture',finishPointer);
scene.addEventListener('wheel',event=>{
  event.preventDefault();
  zoomAt(Math.exp(-event.deltaY*.003),event.clientX,event.clientY);
  clearTimeout(saveTimer);
  saveTimer=setTimeout(persist,200);
},{passive:false});
scene.addEventListener('keydown',event=>{
  const direction={ArrowLeft:[55,0],ArrowRight:[-55,0],ArrowUp:[0,55],ArrowDown:[0,-55]}[event.key];
  if (direction) { pan(...direction); persist(); }
  else if (event.key==='+'||event.key==='=') zoomCentre(1.3);
  else if (event.key==='-') zoomCentre(1/1.3);
  else if (event.key==='Enter') search(...centre());
  else return;
  event.preventDefault();
});
$('zoom-out').onclick=()=>zoomCentre(1/1.3);
$('zoom-in').onclick=()=>zoomCentre(1.3);
$('gold').onclick=()=>announce(hunt.goldenFound?'Golden snack found':golden.clue);
$('hint').onclick=()=>{
  const now=performance.now();
  if (!compassReady(hunt,now)) return announce('The compass is resting. You can still tap a card for its clue.');
  const hint=compass(hunt,now);
  const card=required.get(hint.id), {left,right,top,bottom}=card.bounds;
  const centreX=(left+right)/2, centreY=(top+bottom)/2;
  const east=centreX>WIDTH/2, south=centreY>HEIGHT/2;
  const label=`${south?'lower':'upper'} ${east?'right':'left'} of the picture`;
  const area=hint.narrow
    ? [clamp(centreX-150,0,WIDTH-300),clamp(centreY-120,0,HEIGHT-240),300,240]
    : [east?WIDTH/2:0,south?HEIGHT/2:0,WIDTH/2,HEIGHT/2];
  const region=$('region');
  [region.style.left,region.style.top,region.style.width,region.style.height]=area.map(n=>n+'px');
  region.hidden=false;
  clearTimeout(regionTimer);
  regionTimer=setTimeout(()=>region.hidden=true,5000);
  announce(`${card.name}. ${card.clue} Try the ${label}.`);
  persist();
};
$('explore').onclick=()=>result.close();
$('replay').onclick=()=>{
  hunt=createHunt(brief);
  $('markers').replaceChildren();
  $('region').hidden=true;
  result.close();
  renderProgress(); persist();
};
window.addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {
    points.clear();
    persist();
  }
});
new ResizeObserver(drawScene).observe(scene);
for (const id of hunt.found) mark(required.get(id),'✓');
if (hunt.goldenFound) mark(golden,'★',true);
if (hunt.gags.includes('waterwheel')) mark(secret,'✿');
renderProgress();
if (hunt.doneAt!==null) showResult();
else if (!hunt.found.length) announce('Tap a card for a clue. Drag to explore and pinch to zoom.');
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('./offline.js').catch(()=>{});
