import {activeClock,selectedSlot,webKey} from '../playtime.js';
import {mountWorld} from '../world-map.js';
import {adventure,soundPlayer} from './adventure.js?v=10';
import {compass, compassReady, createHunt, saveHunt, tap, tray} from '../engine.js?v=10';
import {WIDTH as STANDARD_WIDTH, HEIGHT as STANDARD_HEIGHT, pickTarget} from './targets.js?v=10';
import {chapters,previewLimit} from './chapters.js?v=16';
import {mountFair} from './fair-view.js';
import {layout} from './layout.js?v=16';

document.body.innerHTML=layout;

const $ = id => document.getElementById(id);
const native=document.body.dataset.edition==='native' && window.ReactNativeWebView;
const postNative=(type,data)=>native?.postMessage(JSON.stringify({type,data}));
const params=new URLSearchParams(location.search);
const id=location.pathname.split('/').pop().replace(/\.html$/,'');
const query=params.get('place');
const chapter=chapters.find(place=>place.id===id) ?? chapters.find(place=>place.id===query) ?? chapters[0];
const {targets,golden,secrets,saveKey:chapterKey,width:WIDTH=STANDARD_WIDTH,height:HEIGHT=STANDARD_HEIGHT}=chapter;
const maxZoom=chapter.panels ? 4 : chapter.districts ? 6 : 3.4;
if(chapter.districts) document.body.classList.add('festival');
const trial = !native && chapter.id==='honey-harbour-grand' && params.get('art')==='1';
const key = chapterKey;
const art=$('art');

// Native exports keep each image in a lazy module so a suspended WebView
// can redraw the page without a second loopback request.
async function imageURL(file) {
  if (!native) return file;
  const {default:src}=await import('./'+file+'.js');
  // Both native content policies allow local images but block fetching data URLs.
  const bytes=Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
}
let detailReady=false, loadingDetail=false;
function showArt(src) {
  art.src=src;
  $('souvenir').style.backgroundImage='linear-gradient(transparent,#183423bf), url("'+src+'")';
  $('lens').style.backgroundImage=`url(${src})`;
  if(chapter.panels)return;
  for (const card of $('tray').querySelectorAll('span')) card.style.backgroundImage=`url(${src})`;
}
art.alt=chapter.alt;
art.onerror=()=>{
  if (detailReady) { detailReady=false; loadingDetail=true; void imageURL(chapter.image).then(showArt); }
  else announce('Picture unavailable. Open Places or try again online.',true);
};
if (native) {
  document.querySelector('.exit').href='../index.html';
} else showArt(chapter.image);
$('world').style.width=WIDTH+'px';
$('world').style.height=HEIGHT+'px';
$('fit-page').hidden=!chapter.detail && !chapter.panels;
if (chapter.detail || chapter.panels) document.body.dataset.grand='';
document.title=chapter.title+' · Who’s Hiding? Storybook';
document.querySelector('h1 .place').textContent=chapter.title;
const href=place=>native && place.href==='./' ? 'index.html' : place.href;
const links=new Map();
for (const place of chapters) {
  const entry=document.createElement('a');
  entry.className='button';
  entry.href=href(place);
  links.set(place,entry);
  entry.textContent=place.title;
  const label=document.createElement('small');
  entry.append(label);
  if (place===chapter) entry.setAttribute('aria-current','page');
  $('chapter-list').append(entry);
}
const region=page=>page.id.startsWith('honey-harbour')?'honey-harbour':'bakery-hills';
const map=document.createElement('dialog');
map.className='wm';
map.setAttribute('aria-label','World Map');
document.body.append(map);
function chapterMenu(town){
  map.close();
  for(const [page,a] of links) a.hidden=!visible(page) || Boolean(town && region(page)!==town);
  $('chapters-title').textContent=town?(town==='honey-harbour'?'Honey Harbour':'Bakery Hills'):'Storybook places';
  $('chapters').showModal();
}
$('chapters').addEventListener('close',()=>{
  for(const [page,a] of links)a.hidden=!visible(page);
  $('chapters-title').textContent='Storybook places';
});
function showMap(){
  $('chapters').close();
  mountWorld(map,{
    current:region(chapter),calm:settings.calm,back:()=>map.close(),list:()=>chapterMenu(),
    action:(id,here)=>chapters.some(c=>visible(c) && region(c)===id)?(here?'Chapters':'Travel'):'Crowd Hunt',
    travel:id=>{
      if(chapters.some(c=>visible(c) && region(c)===id))return chapterMenu(id);
      persist();
      location.assign('../index.html?world='+id);
    },
  });
  map.showModal();
}
const worldButton=document.createElement('button');
worldButton.className='button';
worldButton.textContent='World Map';
worldButton.onclick=showMap;
$('chapters').querySelector('form').prepend(worldButton);
worldButton.type='button';
$('places').onclick=showMap;
const scene = $('scene'), world = $('world'), result = $('result');
const required = new Map(targets.map(target=>[target.id,target]));
const allTargets = [...targets,golden,...secrets];
// Keep polygons and persistent target IDs independent of the trial card order.
const opening = trial ? [1,2,3,10,13] : [];
const brief = {targets:[...opening,...[...required.keys()].filter(id=>!opening.includes(id))],golden:golden.id};
const initial=native && new Promise(resolve=>{
  window.whosHidingStorybookInitialize=({key:loadedKey,book,settings,fullGame,benchmark})=>{
    if (loadedKey!==key) return;
    delete window.whosHidingStorybookInitialize;
    resolve({book,settings,fullGame,benchmark});
  };
  postNative('storybook-hydrate',key);
});
const host=await initial;
const slot=native?0:selectedSlot();
if(!native){
  const checkSlot=()=>{if(selectedSlot()!==slot)location.reload()};
  addEventListener('pageshow',checkSlot);
  addEventListener('storage',checkSlot);
}
const read=k=>{
  try { return JSON.parse(native ? host.book?.[k]??null : localStorage.getItem(webKey(slot,k))); } catch { return null; }
};
const settings=host?.settings ?? read('whoshiding_save_v1')?.settings ?? {};
const paid=chapters.filter(c=>!c.free);
const locked=c=>!c.free && !host?.fullGame;
const visible=c=>!locked(c) || !(settings.kid || host?.benchmark);
function leaveLockedPicture(){
  location.replace('index.html?places');
}
// A deep link in Kid Mode must never start a paid save.
if(!visible(chapter)){
  leaveLockedPicture();
  await new Promise(()=>{});
}
document.body.classList.toggle('calm',Boolean(settings.calm));
const play=soundPlayer(settings);
let saved=read(key);
if (saved && (!Array.isArray(saved.hunt?.found) || !Array.isArray(saved.hunt.gags))) saved=null;
if (saved && (
    ![saved.camera?.x,saved.camera?.y,saved.camera?.zoom].every(Number.isFinite) ||
    saved.camera.zoom<1 || saved.camera.zoom>maxZoom || saved.camera.x<0 || saved.camera.x>1 || saved.camera.y<0 || saved.camera.y>1)) delete saved.camera;
let hunt = createHunt(brief,saved?.hunt);
const fair=chapter.panels ? mountFair(chapter,imageURL,world,$('lens'),settings) : null;
let spot=saved?.spot===1?1:0;
const revealed=new Set(fair && Array.isArray(saved?.revealed) ? saved.revealed.filter(id=>required.has(id)) : []);
function arrange(){
  if(!fair)return;
  chapter.place(spot);
  document.body.dataset.spot=String(spot);
  fair.reset(hunt);
}
arrange();
let lastMiss=-Infinity;
const seen=new Set([...(Array.isArray(saved?.seen)?saved.seen:[]),...hunt.found]);
let activeMs=Number(saved?.activeMs)||0, foreground=true;
let zoom = saved?.camera?.zoom;
let x = saved?.camera?.x ?? chapter.start?.x ?? .5, y = saved?.camera?.y ?? chapter.start?.y ?? .5;
let scale, regionTimer, noticeTimer, saveTimer, holdTimer, reactionTimer;
let centreLens=false, heldLens=null;
let lastShown = [], selected=null, returnView=null, payoffTimer;
let souvenir=Boolean(saved?.souvenir || story()?.earned), cleared=Boolean(saved?.cleared || hunt.doneAt!==null);
function story(){ return adventure(chapter.id,hunt); }
const isClear=place=>{
  if (place===chapter) return cleared;
  const data=read(place.saveKey);
  return data?.cleared || data?.hunt?.doneAt!=null;
};
const foundCount=c=>c===chapter?hunt.found.length:read(c.saveKey)?.hunt?.found?.length??0;
const exhausted=()=>locked(chapter) && hunt.found.length>=previewLimit;
function updateBook(){
  const previewable=c=>visible(c) && locked(c) && foundCount(c)<previewLimit;

  for(const [place,link] of links){
    link.hidden=!visible(place);
    const label=link.querySelector('small');
    label.textContent=locked(place)?(previewable(place)?previewLimit+' free finds':'Full Game')
      :place.targets.length+(place.riddles?' riddles':' finds');
    link.setAttribute('aria-label',place.title+(locked(place)?' · '+label.textContent:''));
    link.classList.toggle('complete',!!isClear(place));
    link.classList.toggle('packed',place===chapter ? souvenir : !!read(place.saveKey)?.souvenir);
  }
  const next=(!host?.fullGame
    ? chapters.find(c=>c.free && !isClear(c)) ?? paid.find(previewable)
    : chapters.find(place=>chapter.id==='festival' && place.riddles && !isClear(place))
    ?? chapters.find(place=>place!==chapter && !isClear(place) && Boolean(place.detail||place.panels)===Boolean(chapter.detail||chapter.panels))
    ?? chapters.find(place=>place!==chapter && !isClear(place)));
  const button=$('next-chapter');
  button.href=next?href(next):'#chapters';
  button.textContent=next?(locked(next)?'Try '+next.title:next.title):'Back to book';
  button.onclick=next?null:event=>{
    event.preventDefault(); result.close(); $('chapters').showModal();
  };
}
function mission(){
  if(locked(chapter)){
    $('mission').textContent=exhausted()?'Preview complete':
      'Preview · Find any '+previewLimit+(chapter.riddles?' · Tap a number for a riddle':'');
    return;
  }
  const quest=story();
  if(hunt.doneAt!==null && !quest) $('mission').textContent='All cards found!';
  else if(chapter.riddles) $('mission').textContent='Tap a number for a riddle. Tap again for a picture.';
  else if(quest) $('mission').textContent=quest.line;
  else $('mission').textContent='Tap a card for a clue · Hold to magnify';
}
function clearHint(){
  $('region').hidden=true;
  $('area').hidden=true;
  returnView=null;
  clearTimeout(regionTimer);
}
function selectCard(id){
  selected=id;
  for(const button of $('tray').querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.id)===id));
    if(Number(button.dataset.id)!==id) button.firstChild.classList.remove('peek');
  }
}

const points = new Map();
let moved = false;
const clamp = (n,min,max) => Math.max(min,Math.min(n,max));

function persist() {
  clearTimeout(saveTimer);
  if (!visible(chapter) || !scale || !art.naturalWidth) return;
  for(const id of hunt.found)seen.add(id);
  const layoutState=fair?{spot,revealed:[...revealed]}:{};
  const value=JSON.stringify({...layoutState,activeMs,seen:[...seen],hunt:saveHunt(hunt),camera:{zoom,x,y},souvenir,cleared,updated:Date.now()});
  if (native) postNative('storybook-save',{key,value});
  else try { if(slot===selectedSlot())localStorage.setItem(webKey(slot,key),value); } catch { announce('Cannot save. Check device storage.',true); }
}
function drawScene() {
  const w=scene.clientWidth, h=scene.clientHeight;
  if (!w || !h) return;
  const fit=Math.min(w/WIDTH,h/HEIGHT);
  zoom ??= chapter.start
    ? Math.min(maxZoom,Math.max(chapter.start.zoom,h/(HEIGHT*fit)))
    : clamp(w/(WIDTH*fit),1,2.3);
  scale=fit*zoom;
  const halfW=Math.min(.5,w/(2*scale*WIDTH)), halfH=Math.min(.5,h/(2*scale*HEIGHT));
  x=clamp(x,halfW,1-halfW); y=clamp(y,halfH,1-halfH);
  world.style.transform=`translate(${w/2-x*WIDTH*scale}px,${h/2-y*HEIGHT*scale}px) scale(${scale})`;
  $('zoom-out').disabled=zoom<=1;
  $('zoom-in').disabled=zoom>=maxZoom;
  fair?.viewport(x*WIDTH,y*HEIGHT,w/scale,h/scale,zoom,false);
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
  void imageURL(chapter.detail).then(async src=>{
    detail.src=src;
    await detail.decode();
    detailReady=true;
    showArt(src);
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
  if(fair){
    fair.viewport(u*WIDTH,v*HEIGHT,size/scale,size/scale,zoom,true);
    fair.magnify(u*WIDTH,v*HEIGHT,scale*ratio,size);
  }
  lens.style.backgroundSize=`${WIDTH*scale*ratio}px ${HEIGHT*scale*ratio}px`;
  lens.style.backgroundPosition=`${size/2-u*WIDTH*scale*ratio}px ${size/2-v*HEIGHT*scale*ratio}px`;
  revealDetail();
}

function pan(dx,dy) {
  $('edge').hidden=true;
  x-=dx/(WIDTH*scale); y-=dy/(HEIGHT*scale);
  drawScene();
}
function zoomAt(multiplier,clientX,clientY) {
  const [beforeX,beforeY]=canvasPoint(clientX,clientY);
  zoom=clamp(zoom*multiplier,1,maxZoom);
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
function announce(message,sticky=false) {
  $('notice').textContent=message;
  clearTimeout(noticeTimer);
  if(!sticky) noticeTimer=setTimeout(()=>$('notice').textContent='',3500);
}
function mark(target, text, bonus=false) {
  const {left,top,right,bottom}=target.bounds, marker=document.createElement('span');
  marker.className=bonus?'marker golden':'marker';
  marker.style.left=(left+right)/2+'px';
  marker.style.top=(top+bottom)/2+'px';
  marker.textContent=text;
  $('markers').append(marker);
}
function revealCard(id){
  if(!fair || !required.get(id)?.hard)return;
  revealed.add(id);
  const button=$('tray').querySelector('button[data-id="'+id+'"]');
  button?.firstChild.classList.remove('silhouette');
  if(button)button.setAttribute('aria-label',required.get(id).name);
}
function renderProgress() {
  const count=$('count');
  const stopped=exhausted();
  count.textContent=locked(chapter) && hunt.found.length<=previewLimit
    ? hunt.found.length+' / '+previewLimit+' free' : hunt.found.length+' / '+targets.length;
  $('gold').disabled=stopped;
  $('tray').inert=stopped;
  if(stopped)clearHint();
  count.disabled=!stopped && hunt.doneAt===null;
  count.setAttribute('aria-label',stopped?'View Full Game details':hunt.doneAt===null ? count.textContent : 'View hunt results');
  $('gold').textContent=hunt.goldenFound?'★':'☆';
  $('gold').setAttribute('aria-label',hunt.goldenFound?'Golden snack found':'Golden snack clue');
  $('hint').disabled=stopped || hunt.doneAt!==null;
  const current=tray(hunt);
  if (current.join()===lastShown.join()) return;
  lastShown=current;
  if(!current.includes(selected)) selected=null;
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
    if(fair){
      image.removeAttribute('style');
      image.className='fair-card';
      const hidden=card.hard && !revealed.has(id) && !hunt.compassOn[id];
      image.classList.toggle('silhouette',hidden);
      button.setAttribute('aria-label',hidden?'Mystery silhouette '+id+'. Tap for a clue':card.name);
      void fair.source(card.card).then(url=>image.style.backgroundImage='url('+url+')');
    }
    button.append(image);
    if(chapter.riddles){
      const number=targets.indexOf(card)+1;
      image.dataset.number=String(number);
      button.setAttribute('aria-label','Riddle '+number+'. '+card.clue);
    }
    button.dataset.id=id;
    button.setAttribute('aria-pressed',String(selected===id));
    button.onclick=()=>{
      clearHint();
      revealCard(id);
      if(fair && card.hard)persist();
      if(chapter.riddles && selected===id && !image.classList.contains('peek')){
        image.classList.add('peek');
        announce(card.name+'. '+card.clue,true);
        return;
      }
      selectCard(selected===id ? null : id);
      if(chapter.riddles){
        announce(selected ? card.clue : '',true);
        return;
      }
      announce(selected ? card.name+'. '+card.clue : '',true);
    };
    item.append(button);
    return item;
  }));
}
function updateInvitation(){
  const show=native && !settings.kid && !host.benchmark && !host.fullGame &&
    chapter.free && hunt.doneAt!==null && chapters.filter(c=>c.free).every(isClear);
  const invite=$('storybook-offer');
  if(!show){ invite?.remove(); return; }
  if(invite)return;
  const button=document.createElement('button');
  button.type='button';
  button.id='storybook-offer';
  button.className='button';
  button.innerHTML='<img src="../assets/trails/market.webp" alt=""><span>'+paid.length+' more pictures to explore<small>See Full Game and price →</small></span>';
  freshPress(button,()=>postNative('storybook-offer',key));
  result.append(button);
}
function freshPress(button,action){
  // Android can deliver the final find's click to a newly opened dialog.
  let pressed=false;
  button.onpointerdown=()=>{pressed=true};
  button.onpointercancel=()=>{pressed=false};
  button.onclick=event=>{
    const activate=pressed || event.detail===0;
    pressed=false;
    if(activate)action();
  };
}
const preview=$('preview');
function showPreview(){
  if(!exhausted() || !visible(chapter) || document.querySelector('dialog[open]'))return;
  clearTimeout(payoffTimer);
  const summary=hunt.doneAt!==null?'You’ve finished '+chapter.title+'.':
    'You’ve found '+hunt.found.length+' of '+targets.length+' in '+chapter.title+'.';
  $('preview-copy').textContent=summary+(native?' Your progress is saved.':'')+
    ' Full Game opens this picture and '+(paid.length-1)+' more.'+
    (native?'':' Web progress stays in this browser.');
  preview.showModal();
}
if(!native)$('preview-more').textContent='Get the app';
freshPress($('preview-more'),()=>{
  if(!exhausted() || !visible(chapter))return;
  if(native)postNative('storybook-offer',key);
  else location.assign('https://www.snackpackuniverse.com/apps/whos-hiding/');
});
function backToBook(){
  preview.close();
  chapterMenu();
}
freshPress($('preview-back'),backToBook);
preview.oncancel=event=>{event.preventDefault();backToBook()};
function showResult() {
  if(locked(chapter))return showPreview();
  clearTimeout(payoffTimer);
  updateBook();
  updateInvitation();
  $('souvenir').hidden=!souvenir;
  if(souvenir && story()){
    $('souvenir').textContent='✿ '+story().title;
  }
  const discoveries=!secrets.length?'':` · ${hunt.gags.length} of ${secrets.length} secrets found`;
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
  announce(fresh?'Secret found. '+hit.clue:hit.name+' · Already found');
}

function search(clientX,clientY) {
  if(exhausted())return showPreview();
  const [u,v]=canvasPoint(clientX,clientY);
  const hit=pickTarget(allTargets,u,v,WIDTH*scale,HEIGHT*scale);
  if (!hit) {
    if(fair && performance.now()-lastMiss>=4000 && !selected){
      lastMiss=performance.now();
      announce('Keep looking! Try zooming in.');
    }
    const dot=document.createElement('span'), box=scene.getBoundingClientRect();
    dot.className='tap-dot';
    dot.style.left=clientX-box.left+'px';
    dot.style.top=clientY-box.top+'px';
    scene.append(dot);
    setTimeout(()=>dot.remove(),240);
    return;
  }
  const earned=story()?.earned;
  const event=tap(hunt,hit.id,performance.now(),true);
  if (event.type==='found' || event.type==='golden') {
    fair?.update(hit,true,true);
    mark(hit,event.type==='golden'?'★':'✓',event.type==='golden');
    if(hit.id===selected || !selected) clearHint();
    announce(hit.reply??(event.type==='golden'?'Golden snack found':hit.name+' · '+hunt.found.length+' of '+targets.length));
    if(event.done) cleared=true;
    renderProgress();
    if(story() && hunt.found.length===1 && x<.4 && zoom>1.2) {
      $('edge').textContent=story().landmarks[1]+' →';
      $('edge').hidden=false;
    }
  } else if (event.type==='gag') {
    reactToSecret(hit,event.fresh);
  } else return;
  const quest=story(), reward=!earned && quest?.earned;
  if(reward){
    souvenir=true;
    announce(quest.line);
    const feature=chapter.districts ? null : secrets.find(item=>['gag:orchard','gag:beacon'].includes(item.id));
    if(feature) {
      reactToSecret(feature,false);
      announce(quest.line);
    }
  }
  if(!fair && selected && event.type==='found' && !reward && selected!==hit.id) {
    const card=required.get(selected);
    announce(chapter.riddles ? card.clue : card.name+'. '+card.clue,true);
  }
  play(reward?'reward':String(hit.id));
  mission(); updateBook(); persist();
  if(exhausted())payoffTimer=setTimeout(showPreview,1000);
  else if (event.done) {
    if(reward || fair) payoffTimer=setTimeout(showResult,reward?1600:850);
    else showResult();
  }
}
$('edge').onclick=()=>{
  x=.75; y=.5;
  $('edge').hidden=true; drawScene(); persist();
};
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
// Chromium can suppress the synthetic click immediately after a fast pan.
// Keep click for keyboard and mouse, and handle touch release inside the button.
const fitPage=$('fit-page');
fitPage.onpointerup=e=>{
  if(e.pointerType==='touch' && e.isPrimary && fitPage.contains(document.elementFromPoint(e.clientX,e.clientY)))fitPage.click();
};
fitPage.onclick=()=>{
  if(zoom===1 && x===.5 && y===.5 && $('edge').hidden)return;
  $('edge').hidden=true;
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
  clearHint();
  const hint=compass(hunt,now,selected);
  selectCard(hint.id);
  revealCard(hint.id);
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
  const landmark=card.landmark??chapter.districts?.[Math.floor(4*centreX/WIDTH)] ?? story()?.landmarks[Number(east)];
  announce(card.name+'. '+card.clue+' Try the '+(landmark??label)+'.',true);
  const areaButton=$('area');
  areaButton.hidden=false;
  areaButton.textContent='Show area';
  areaButton.onclick=()=>{
    if(returnView){
      ({x,y,zoom}=returnView);
      clearHint(); announce('');
    } else {
      returnView={x,y,zoom};
      if(fair)zoom=maxZoom;
      else if(chapter.districts) zoom=Math.max(zoom,3);
      x=centreX/WIDTH; y=centreY/HEIGHT;
      areaButton.textContent='Go back';
      region.hidden=false;
      clearTimeout(regionTimer);
      regionTimer=setTimeout(()=>region.hidden=true,5000);
    }
    drawScene(); persist();
  };
  persist();
};
$('count').onclick=showResult;
$('explore').onclick=()=>result.close();
$('replay').onclick=()=>{
  if(locked(chapter))return;
  hunt=createHunt(brief);
  if(fair){spot=1-spot;revealed.clear();arrange();lastMiss=-Infinity;lastShown=[];}
  zoom=undefined; x=chapter.start?.x??.5; y=chapter.start?.y??.5;
  centreLens=false; $('loupe').setAttribute('aria-pressed','false');
  $('reactions').replaceChildren(); $('edge').hidden=true;
  selected=null; clearHint(); announce(''); mission(); drawScene();
  $('markers').replaceChildren();
  $('region').hidden=true;
  result.close();
  renderProgress(); persist();
};
activeClock(()=>foreground && !document.querySelector('dialog[open]'),ms=>activeMs+=ms,persist);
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
if(exhausted())showPreview();
else if (hunt.doneAt!==null) showResult();
mission(); updateBook();
if(params.has('places') && !preview.open){
  result.close();
  chapterMenu();
}
if (native) {
  window.whosHidingEntitlement=unlocked=>{
    if(host.fullGame===unlocked)return;
    if(!unlocked)persist();
    host.fullGame=unlocked;
    if(!visible(chapter))return leaveLockedPicture();
    const resumeCompleted=unlocked && preview.open && hunt.doneAt!==null;
    if(unlocked)preview.close();
    if(locked(chapter))result.close();
    renderProgress(); mission(); updateBook(); updateInvitation();
    if(exhausted())showPreview();
    else if(resumeCompleted)showResult();
  };
  window.whosHidingVisibility=visible=>{
    foreground=visible;
    fair?.visibility(visible);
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
    if(preview.open)backToBook();
    else if (map.open) map.close();
    else if (places.open) places.close();
    else if (result.open) result.close();
    else places.showModal();
  };
  void imageURL(chapter.image).then(showArt).catch(()=>announce('Picture unavailable. Open Places to retry.',true));
  postNative('storybook-ready',key);
} else if ('serviceWorker' in navigator) {
  const worker='./offline.js?v=16';
  void navigator.serviceWorker.register(worker).then(()=>{
    if (!chapter.detail && !fair) return;
    const prepare=()=>{
      const controller=navigator.serviceWorker.controller;
      if (!controller?.scriptURL.endsWith('/offline.js?v=16')) return;
      navigator.serviceWorker.removeEventListener('controllerchange',prepare);
      controller.postMessage('cache-grand-art');
    };
    navigator.serviceWorker.addEventListener('controllerchange',prepare);
    prepare();
  }).catch(()=>{});
}
