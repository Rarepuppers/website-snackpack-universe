import {compass, compassReady, createHunt, saveHunt, tap, tray} from '../engine.js?v=7';
import {WIDTH as STANDARD_WIDTH, HEIGHT as STANDARD_HEIGHT, contains} from './targets.js?v=7';
import {chapters} from './chapters.js?v=7';
import {layout} from './layout.js?v=7';

document.body.innerHTML=layout;

const $ = id => document.getElementById(id);
const native=document.body.dataset.edition==='native' && window.ReactNativeWebView;
const postNative=(type,data)=>native?.postMessage(JSON.stringify({type,data}));
const params=new URLSearchParams(location.search);
const id=location.pathname.split('/').pop().replace(/\.html$/,'');
const query=params.get('place');
const chapter=chapters.find(place=>place.id===id) ?? chapters.find(place=>place.id===query) ?? chapters[0];
const {targets,golden,secrets,saveKey:chapterKey,width:WIDTH=STANDARD_WIDTH,height:HEIGHT=STANDARD_HEIGHT}=chapter;
const trial = !native && chapter.id==='honey-harbour-grand' && params.get('art')==='1';
const key = trial ? chapterKey+'_art_review' : chapterKey;
const art=$('art');
const imageURL=async file=>native ? (await import('./'+file+'.js')).default : file;
let detailReady=false, loadingDetail=false;
function showArt(src) {
  art.src=src;
  $('lens').style.backgroundImage=`url(${src})`;
  for (const card of $('tray').querySelectorAll('span')) card.style.backgroundImage=`url(${src})`;
}
art.alt=chapter.alt;
if (native) {
  document.querySelector('.exit').href='../index.html';
} else showArt(chapter.image);
$('world').style.width=WIDTH+'px';
$('world').style.height=HEIGHT+'px';
$('fit-page').hidden=!chapter.detail;
if (chapter.detail) document.body.dataset.grand='';
document.title=chapter.title+' · Who’s Hiding? Storybook';
document.querySelector('h1 .place').textContent=chapter.title;
const next=chapters.find(place=>place!==chapter && Boolean(place.detail)===Boolean(chapter.detail));
$('next-chapter').href=native && next.href==='./' ? 'index.html' : next.href;
$('next-chapter').textContent=next.title;
for (const place of chapters) {
  const entry=document.createElement('a');
  entry.className='button';
  entry.href=native && place.href==='./' ? 'index.html' : place.href;
  entry.textContent=place.title;
  if (place===chapter) entry.setAttribute('aria-current','page');
  $('chapter-list').append(entry);
}
$('places').onclick=()=>$('chapters').showModal();
const scene = $('scene'), world = $('world'), result = $('result');
const required = new Map(targets.map(target=>[target.id,target]));
const allTargets = [...targets,golden,...secrets];
// Keep polygons and persistent target IDs independent of the trial card order.
const opening = trial ? [1,2,3,10,13] : [];
const brief = {targets:[...opening,...[...required.keys()].filter(id=>!opening.includes(id))],golden:golden.id};
const initial=native && new Promise(resolve=>{
  window.whosHidingStorybookInitialize=({key:loadedKey,value})=>{
    if (loadedKey!==key) return;
    delete window.whosHidingStorybookInitialize;
    resolve(value);
  };
  postNative('storybook-hydrate',key);
});
let saved;
try { saved=JSON.parse(native ? await initial : localStorage.getItem(key)); } catch {}
let hunt = createHunt(brief,saved?.hunt);
let zoom = saved?.camera?.zoom ?? chapter.start?.zoom;
let x = saved?.camera?.x ?? chapter.start?.x ?? .5, y = saved?.camera?.y ?? chapter.start?.y ?? .5;
let scale, regionTimer, noticeTimer, saveTimer, holdTimer, reactionTimer;
let centreLens=false, heldLens=null;
let lastShown = [];
const points = new Map();
let moved = false;
const clamp = (n,min,max) => Math.max(min,Math.min(n,max));

function persist() {
  clearTimeout(saveTimer);
  if (!scale) return;
  const value=JSON.stringify({hunt:saveHunt(hunt),camera:{zoom,x,y}});
  if (native) postNative('storybook-save',{key,value});
  else try { localStorage.setItem(key,value); } catch {}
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
  renderLens();
  revealDetail();
}
function canvasPoint(clientX,clientY) {
  const r=world.getBoundingClientRect();
  return [(clientX-r.left)/r.width,(clientY-r.top)/r.height];
}
function revealDetail() {
  if (!chapter.detail || detailReady || loadingDetail || !art.complete || !art.naturalWidth ||
      (zoom<1.45 && !heldLens && !centreLens)) return;
  loadingDetail=true;
  const detail=new Image();
  void imageURL(chapter.detail).then(src=>{
    detail.src=src;
    return detail.decode().then(()=>{
      detailReady=true;
      showArt(src);
    });
  }).catch(()=>{}).finally(()=>{loadingDetail=false;});
}
art.addEventListener('load',revealDetail);
window.addEventListener('online',revealDetail);

function renderLens() {
  const lens=$('lens');
  const point=heldLens??(centreLens?centre():null);
  lens.hidden=!point||!scale;
  if (lens.hidden) return;
  const [clientX,clientY]=point, [u,v]=canvasPoint(clientX,clientY);
  const frame=scene.getBoundingClientRect(), size=lens.offsetWidth, ratio=2.25;
  const offset=heldLens && clientY-frame.top>size+12?-size*.63:0;
  lens.style.left=clamp(clientX-frame.left,size/2,frame.width-size/2)+'px';
  lens.style.top=clamp(clientY-frame.top+offset,size/2,frame.height-size/2)+'px';
  lens.style.backgroundSize=`${WIDTH*scale*ratio}px ${HEIGHT*scale*ratio}px`;
  lens.style.backgroundPosition=`${size/2-u*WIDTH*scale*ratio}px ${size/2-v*HEIGHT*scale*ratio}px`;
  revealDetail();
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
  const count=$('count');
  count.textContent=`${hunt.found.length} / ${targets.length}`;
  count.disabled=hunt.doneAt===null;
  count.setAttribute('aria-label',hunt.doneAt===null ? count.textContent : 'View hunt results');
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
    const source=art.getAttribute('src');
    if (source) image.style.backgroundImage=`url(${source})`;
    image.style.backgroundSize=`${WIDTH/side*100}% ${HEIGHT/side*100}%`;
    image.style.backgroundPosition=`${cropX/(WIDTH-side)*100}% ${cropY/(HEIGHT-side)*100}%`;
    button.append(image);
    button.onclick=()=>announce(`${card.name}. ${card.clue}`);
    item.append(button);
    return item;
  }));
}
function showResult() {
  const discoveries=` · ${hunt.gags.length} of ${secrets.length} secrets found`;
  $('summary').textContent=`${targets.length} of ${targets.length} found${hunt.goldenFound?' · Golden snack found':''}${discoveries}.`;
  $('explore').textContent=!hunt.goldenFound || hunt.gags.length<secrets.length
    ? 'Keep exploring for bonuses' : 'Keep exploring';
  if (!result.open) result.showModal();
}
function reactToSecret(hit, fresh) {
  const {left,right,top,bottom}=hit.bounds;
  const reaction=document.createElement('div');
  reaction.className='reaction';
  reaction.dataset.kind=hit.id.slice(4);
  reaction.style.left=(left+right)/2+'px';
  reaction.style.top=(top+bottom)/2+'px';
  $('reactions').replaceChildren(reaction);
  clearTimeout(reactionTimer);
  reactionTimer=setTimeout(()=>reaction.remove(),1800);
  if (fresh) mark(hit,'✿');
  announce((fresh?'Secret found. ':'')+hit.clue);
}

function search(clientX,clientY) {
  const [u,v]=canvasPoint(clientX,clientY);
  const hit=allTargets.find(target=>contains(target.polygon,u,v));
  if (!hit) return;
  const event=tap(hunt,hit.id,performance.now(),true);
  if (event.type==='found' || event.type==='golden') {
    mark(hit,event.type==='golden'?'★':'✓',event.type==='golden');
    $('region').hidden=true;
    announce(event.type==='golden'?'Golden snack found':`${hunt.found.length} of ${targets.length} found`);
    renderProgress();
    persist();
    if (event.done) showResult();
  } else if (event.type==='gag') {
    reactToSecret(hit,event.fresh);
    if (event.fresh) persist();
  }
}
scene.addEventListener('pointerdown',event=>{
  if (event.button!==0 || points.size>=2) return;
  scene.setPointerCapture(event.pointerId);
  const position={x:event.clientX,y:event.clientY};
  points.set(event.pointerId,{...position,start:position});
  moved=points.size===2;
  clearTimeout(holdTimer);
  heldLens=null;
  if (!moved && !centreLens) holdTimer=setTimeout(()=>{
    if (!points.has(event.pointerId)) return;
    heldLens=[event.clientX,event.clientY];
    renderLens();
  },380);
  else renderLens();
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
  } else if (heldLens) {
    heldLens=[current.x,current.y];
    renderLens();
  } else if (moved || Math.hypot(current.x-current.start.x,current.y-current.start.y)>8) {
    moved=true;
    clearTimeout(holdTimer);
    pan(current.x-old.x,current.y-old.y);
  }
  points.set(event.pointerId,current);
});
function finishPointer(event) {
  if (!points.delete(event.pointerId)) return;
  clearTimeout(holdTimer);
  const inspected=Boolean(heldLens);
  heldLens=null;
  renderLens();
  if (!moved && !inspected && event.type==='pointerup') search(event.clientX,event.clientY);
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
$('loupe').onclick=()=>{
  centreLens=!centreLens;
  $('loupe').setAttribute('aria-pressed',String(centreLens));
  renderLens();
  announce(centreLens?'Pan the picture beneath the magnifier.':'Magnifier off.');
};
$('fit-page').onclick=()=>{
  zoom=1; x=y=.5;
  drawScene();
  persist();
};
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
$('count').onclick=showResult;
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
    clearTimeout(holdTimer);
    heldLens=null;
    renderLens();
    persist();
  }
});
new ResizeObserver(drawScene).observe(scene);
for (const id of hunt.found) mark(required.get(id),'✓');
if (hunt.goldenFound) mark(golden,'★',true);
for (const secret of secrets) if (hunt.gags.includes(secret.id.slice(4))) mark(secret,'✿');
renderProgress();
if (hunt.doneAt!==null) showResult();
else if (!hunt.found.length) announce(chapter.start?.notice ??
  'Tap a card for a clue. Drag to explore or hold a spot for a closer look.');
if (native) {
  window.whosHidingVisibility=visible=>{
    if (!visible) {
      points.clear();
      clearTimeout(holdTimer);
      heldLens=null;
      renderLens();
      persist();
    } else revealDetail();
  };
  window.whosHidingBack=()=>{
    const places=$('chapters');
    if (places.open) places.close();
    else if (result.open) result.close();
    else location.assign('../index.html');
  };
  if (params.has('places')) {
    if (result.open) result.close();
    $('chapters').showModal();
  }
  void imageURL(chapter.image).then(showArt).catch(()=>{
    announce('The picture couldn’t open. Go back and try the hunt again.');
  });
  postNative('storybook-ready',key);
} else if ('serviceWorker' in navigator) {
  const worker='./offline.js?v=7';
  void navigator.serviceWorker.register(worker).then(()=>{
    if (!chapter.detail) return;
    const prepare=()=>{
      const controller=navigator.serviceWorker.controller;
      if (!controller?.scriptURL.endsWith('/offline.js?v=7')) return;
      navigator.serviceWorker.removeEventListener('controllerchange',prepare);
      controller.postMessage('cache-grand-art');
    };
    navigator.serviceWorker.addEventListener('controllerchange',prepare);
    prepare();
  }).catch(()=>{});
}
