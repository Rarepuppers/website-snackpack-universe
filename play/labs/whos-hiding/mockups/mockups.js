import { BAKERY_HILLS } from '../data/bakery-hills.js';
import { cardFor, dailySeed, makeHunt } from '../crowd.js';
import { compass, compassReady, createHunt, stars, tap, tray } from '../engine.js';
import { resolvePick, tapRadius } from '../pick.js';
import { createView, FX } from '../render3d.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#overlay');
const directions = {
  back: '<path d="m14 6-6 6 6 6M8 12h13"/>',
  forward: '<path d="m10 6 6 6-6 6M3 12h13"/>',
  play: '<path d="m9 5 11 7-11 7z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  star: '<path d="m12 3 2.8 5.9 6.5.9-4.7 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.7-4.5 6.5-.9z"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 1 1 6 0v3"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4m-9.5-13v7M7 10.5h7"/>',
  day: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16m-10 5h4"/>',
  book: '<path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zm0 0v14"/>',
  person: '<circle cx="12" cy="7" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2z"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle fill="currentColor" cx="9" cy="6" r="2"/><circle fill="currentColor" cx="15" cy="12" r="2"/><circle fill="currentColor" cx="9" cy="18" r="2"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${directions[name]}</svg>`;
const button = (label, action, { style = '', symbol = '', data = '' } = {}) => `<button type="button" class="button ${style}" data-action="${action}" ${data}>${symbol ? icon(symbol) : ''}${label}</button>`;
const iconButton = (label, action, symbol) => `<button type="button" class="icon-button" aria-label="${label}" data-action="${action}">${icon(symbol)}</button>`;
const hero = './assets/bakery-hills.webp';
const art = '../../snack-haul/assets/art/';
const places = [
  { id:'bakery', name:'Bakery Hills Harvest Fair', short:'Bakery Hills', host:'Mabel Crumb', image:hero, free:true, districts:['Village green','The orchard','Barn and pens','Judging tent'] },
  { id:'harbour', name:'Honey Harbour Boardwalk', short:'Honey Harbour', host:'Captain Comb', image:'./assets/honey-harbour.webp', districts:['The jetty','Sandcastle beach','Boardwalk shops','The lighthouse'] },
  { id:'ridge', name:'Chilli Ridge Night Market', short:'Chilli Ridge', host:'Pepper Pete', image:'./assets/chilli-ridge.webp', districts:['Market lanes','Cook-off stage','Popcorn stand','Rooftop lanterns'] },
  { id:'snackville', name:'Snackville Street Party', short:'Snackville', host:'Postie Pam', image:'./assets/snackville.webp', districts:['Corner shop','School fete','The parade','The bandstand'] },
];
const [bakery, harbour] = places;
const stickers = [
  { name:'Mabel Crumb', art:art+'customer_mabel.webp', note:'Bakery Hills host', detail:'The Harvest Fair’s baker always has a pie cooling nearby.' },
  { name:'Corgi-on-the-Cob', art:art+'customer_corgi.webp', note:'Bakery Hills', detail:'Short legs and a big appetite for adventure.' },
  { name:'Captain Comb', art:art+'customer_comb.webp', note:'Honey Harbour', detail:'Earn this sticker in Honey Harbour Boardwalk.', locked:true },
  { name:'Pepper Pete', art:art+'customer_pepper.webp', note:'Chilli Ridge', detail:'Earn this sticker in Chilli Ridge Night Market.', locked:true },
];
const outfits = [
  { name:'Harvest Explorer', type:'straw', held:'basket', stars:0, shirt:2 },
  { name:'Boardwalk Scout', type:'cap', held:'flag', stars:3, shirt:8 },
  { name:'Lantern Finder', type:'beanie', held:'apple', stars:6, shirt:5 },
  { name:'Parade Helper', type:'party', held:'balloon', stars:9, shirt:4 },
];
const settings = {
  large:false, calm:matchMedia('(prefers-reduced-motion: reduce)').matches,
  safe:false, left:false, kid:false, haptic:true, music:65, sound:85,
};
const scenes = new Set(['home','places','districts','daily','hunt','result','stickers','seeker','settings','kit']);
const demoParams = new URLSearchParams(location.search);
const previewScreen = demoParams.get('screen');
const stack = [{ screen:'home' }];
let route = stack[0];
let openModal;
let checkoutTimer;
let owned = false;
let outfitIndex = 0;
const progress = new Map(places.map(place=>[place.id,{ unlockedThrough:1, earned:{} }]));
const progressFor = place => progress.get(place.id);
let dailyResult;
let recentPlace = bakery;
let lastHunt;
const playClock = () => performance.now() - lastHunt.started;

function nav(screen, data = {}, replace = false) {
  closeModal();
  route = { screen, ...data };
  if (replace) stack[stack.length - 1] = route;
  else stack.push(route);
  render();
}
function back() {
  closeModal();
  if (stack.length > 1) stack.pop();
  route = stack.at(-1);
  render();
}
function home() {
  stack.splice(1);
  route = stack[0];
  closeModal();
  render();
}
function navbar(title, suffix = '') {
  return `<header class="topbar"><div class="left">${iconButton('Back','back','back')}<h1>${title}</h1></div>${suffix}</header>`;
}
function page(title, content, suffix = '') {
  return `<section class="page">${navbar(title, suffix)}${content}</section>`;
}
function starsText(value, total = 3) {
  return `<span class="stars" aria-label="${value} of ${total} stars">${'★'.repeat(value)}${'☆'.repeat(total-value)}</span>`;
}
const starTotal = (place) => {
  const regions = place?[progressFor(place)]:[...progress.values()];
  return regions.flatMap(region=>Object.values(region.earned)).reduce((total,value)=>total+value,0);
};
const isLocked = place => !place.free && !owned;
const placeAt = id => places.find(place => place.id === id) || bakery;
const districtName = (place, hunt) => place.districts[(hunt-1)%place.districts.length];

function homeScreen() {
  return `<section class="home">
    <div class="home-menu">
      <h1 class="home-title">Who’s <span>Hiding?</span><small>Seek &amp; Find</small></h1>
      <div class="home-actions">
        ${button('Choose a place','places',{ style:'primary',symbol:'play' })}
        ${button('Daily Hunt','daily',{ style:'honey',symbol:'day' })}
        ${button('Sticker Book','stickers',{symbol:'book'})}
      </div>
      <nav class="home-links" aria-label="Seeker and settings">
        ${button('My Seeker','seeker',{symbol:'person'})}
        ${button('Settings','settings',{symbol:'settings'})}
      </nav>
    </div>
    <figure class="hero">
      <img src="${hero}" alt="A wooden toy diorama of a bakery fair with bunting and a crowd of tiny figures">
      <figcaption><span>First place</span>Bakery Hills Harvest Fair</figcaption>
    </figure>
  </section>`;
}
function placeScreen() {
  return page('Choose a place', `<div class="place-grid">${places.map(place => `
    <button class="place-card" data-action="place" data-place="${place.id}">
      <img src="${place.image}" alt="">
      <span class="badge ${isLocked(place)?'locked':''}">${isLocked(place)?icon('lock')+' Full Game':place.free?'Free place':'Unlocked'}</span>
      <span><span class="card-title">${place.name}</span><small>${place.free?`${starTotal()} / 12 stars`:`Hosted by ${place.host}`}</small></span>
    </button>`).join('')}</div>`);
}
function districtsScreen(place) {
  const { unlockedThrough, earned } = progressFor(place);
  return page(place.short,`<div class="section-heading"><p>Hosted by ${place.host}</p><span class="badge">${icon('star')} ${place.free?starTotal():0} / 12 stars</span></div>
    <div class="district-grid">${place.districts.map((name,index) => {
      const hunt = index + 1;
      const locked = hunt > unlockedThrough;
      return `<button class="district-card" data-action="hunt" data-hunt="${hunt}" ${locked?'disabled':''}>
        <img src="${place.image}" class="district-img" style="--crop:${30+index*14}%" alt="">
        <span class="badge ${locked?'locked':''}">${locked?icon('lock')+' Locked':`Hunt ${hunt}`}</span>
        <span><span class="card-title">${name}</span><small>${locked?`Clear hunt ${index}`:starsText(earned[hunt]||0)}</small></span>
      </button>`;
    }).join('')}</div>
    <div class="actions">${button('Shuffle Hunt','shuffle',{style:'honey',data:unlockedThrough < 5?'disabled':''})}
      ${unlockedThrough < 5?'<small>Clear hunt 4 to open Shuffle.</small>':''}</div>`);
}
const dailyLabel = () => new Intl.DateTimeFormat('en-AU',{dateStyle:'long'}).format(new Date());
function dailyScreen() {
  return page('Daily Hunt',`<article class="feature panel">
      <div class="feature-copy"><span class="label">${dailyLabel()}</span><h2>${harbour.name}</h2>
      <p>${dailyResult?'You’ve finished today’s hunt. A new crowd arrives tomorrow.':'Today’s hunt is free, even in a locked place.'}</p>
      ${dailyResult?button('See today’s result','daily-result'):button('Play Daily Hunt','start-daily',{style:'primary',symbol:'play'})}</div>
      <img src="${harbour.image}" alt="Honey Harbour with buildings and a walkway beside the water">
    </article>`);
}
function stickersScreen() {
  return page('Sticker Book', `<div class="sticker-grid">${stickers.map((sticker,index) => `
    <button class="sticker-card" data-action="sticker" data-index="${index}">
      ${sticker.locked?`<div class="seal">${icon('lock')}</div>`:`<img src="${sticker.art}" alt="">`}
      <span><span class="card-title">${sticker.name}</span><small>${sticker.note}</small></span>
    </button>`).join('')}</div>`, `<span class="badge">${stickers.filter(sticker=>!sticker.locked).length} / ${stickers.length} in this spread</span>`);
}
function outfitPortrait(outfit) {
  if (!outfitPortraits.has(outfit.name)) {
    const figure = {...sampleFigure(),pose:'stand',head:outfit.type,held:outfit.held,shirt:outfit.shirt};
    outfitPortraits.set(outfit.name,getView().portrait(figure));
  }
  return outfitPortraits.get(outfit.name);
}
function seekerScreen() {
  return page('My Seeker',`<div class="sticker-grid">${outfits.map((outfit,index) => `
    <button class="sticker-card" data-action="outfit" data-index="${index}" aria-pressed="${outfitIndex===index}">
      <img src="${outfitPortrait(outfit)}" alt="">
      <span><span class="card-title">${outfit.name}</span><small>${starTotal()<outfit.stars?`Unlocks at ${outfit.stars} stars`:outfitIndex===index?'Wearing':'Try on'}</small></span>
    </button>`).join('')}</div>`, `<span class="badge">${icon('star')} ${starTotal()} stars</span>`);
}
const setting = (key,label,detail = '') => `<label class="setting"><span>${label}${detail?`<small>${detail}</small>`:''}</span>
  <input type="checkbox" data-setting="${key}" ${settings[key]?'checked':''}></label>`;
const volume = (key,label) => `<label class="setting">${label}<input type="range" min="0" max="100" data-setting="${key}" value="${settings[key]}"></label>`;
function settingsScreen() {
  return page('Settings',`<div class="settings-grid">
    <section class="panel settings-group"><h3>Play your way</h3>
      ${setting('large','Large Targets')}${setting('calm','Reduce Motion')}${setting('safe','Colour-blind Safe')}
      ${setting('left','Left-handed tray')}${setting('kid','Kid Mode')}
    </section>
    <section class="panel settings-group"><h3>Sound and touch</h3>
      ${volume('music','Music')}${volume('sound','Sound effects')}${setting('haptic','Haptics')}
      <div class="setting">${button('Restore Purchases','restore')}</div>
    </section></div>`);
}
function resultScreen(result) {
  const { place, hunt, mode, checks, secrets, elapsed } = result;
  const count = Object.values(checks).filter(Boolean).length;
  const next = hunt < 4 && mode === 'hunt';
  const offer = !owned && ((place.free && hunt === 4 && mode === 'hunt') || (mode === 'daily' && isLocked(place)));
  return page('Hunt complete',`<article class="feature panel">
    <div class="feature-copy"><span class="label">${mode==='daily'?'Daily Hunt':place.short}</span>
      <h2>${mode==='hunt'?districtName(place,hunt):place.name}</h2>
      <div class="result-stars">${starsText(count)}</div>
      <div class="result-summary">
        <span>${checks.clear?'✓':'○'} Hunt cleared</span><span>${checks.sharp?'✓':'○'} At most one hint</span>
        <span>${checks.golden?'✓':'○'} Golden snack</span>
      </div>
      <p>${elapsed} · ${secrets} secrets${mode==='hunt'?' · Sticker Book updated':''}</p>
      <div class="actions">
        ${next?button('Next hunt','next',{style:'primary',symbol:'forward'}):button(mode==='daily'?'Daily Hunt':'Place map','result-parent',{style:'primary'})}
        ${offer?button(mode==='daily'?'Play this place’s hunts':'Explore more places','unlock-result',{style:'honey',symbol:'lock'}):button('Sticker Book','stickers',{symbol:'book'})}
      </div>
    </div><img src="${place.image}" alt=""></article>`);
}
function kitScreen() {
  const tokens = [['Paper','--paper'],['Spruce','--spruce','white'],['Honey','--honey'],['Berry','--berry','white'],['Plum','--plum','white']];
  return page('UI kit',`<div class="review-grid">
    <section class="panel"><h2>Colour and type</h2><div class="swatches">${tokens.map(([name,colour,ink])=>`<span class="swatch" style="--swatch:var(${colour});--swatch-text:${ink||'var(--ink)'}">${name}</span>`).join('')}</div>
      <p>Fraunces for titles. DM Sans for controls and clues. Icon, text and shape carry status as well as colour.</p>
      <div class="actions">${button('Primary','places',{style:'primary'})}${button('Secondary','daily')}${button('Locked','review-unlock',{symbol:'lock'})}</div>
    </section>
    <section class="panel"><h2>Screen states</h2>
      <div class="actions">${button('Hunt HUD','review-hunt')}${button('Hunt result','review-result')}${button('Daily result','review-daily')}${button('Unlock sheet','review-unlock')}${button('Store unavailable','review-store')}${button('Purchase success','review-success')}</div>
      <p>These review links open representative states. Store actions are simulated.</p>
    </section>
    <section class="panel"><h2>Bakery Hills sound</h2><label for="theme">Harvest Fair theme sketch</label><audio id="theme" controls preload="none"><source src="./assets/harvest-theme.ogg" type="audio/ogg; codecs=opus"><source src="./assets/harvest-theme.m4a" type="audio/mp4"></audio>
      <label for="find">Find cue</label><audio id="find" controls preload="none"><source src="./assets/find.ogg" type="audio/ogg; codecs=opus"><source src="./assets/find.m4a" type="audio/mp4"></audio>
    </section>
    <section class="panel"><h2>Bakery Hills art direction</h2><p>Carved toy shapes, flour-painted shopfronts, warm woods and spruce awnings. The hunt uses the existing 3D crowd for readability checks.</p>
      ${button('View Bakery Hills','review-bakery')}</section>
  </div>`);
}

const canvas = document.createElement('canvas');
const sampleFigure = () => makeHunt(BAKERY_HILLS,1,0,150).figures.find(f=>f.kind==='npc');
const outfitPortraits = new Map();
canvas.id = 'scene';
canvas.setAttribute('aria-label','Harvest Fair. Drag to look around and tap the figures on your cards.');
let view;
const getView = () => (view ??= createView(canvas,BAKERY_HILLS));
let frame;
let loupe;
let loupeEnabled = false;
let hint;
let messageTimer;
let pressed;
let holdTimer;
const fingers = new Map();
function huntMarkup() {
  const side = settings.left?'left-handed':'';
  const kid = settings.kid?'kid':'';
  return `<section class="hunt ${side} ${kid} ${settings.safe?'colour-safe':''}">
    <div class="hunt-toolbar">${iconButton('Pause','pause','pause')}
      <span class="hunt-pill" id="hunt-count"></span><span class="hunt-pill" id="hunt-gold" aria-label="Golden snack">☆</span>
      <span class="hunt-pill" id="hunt-secrets"></span>
    </div>
    <div class="hud-tools">${button('Hint','hint',{symbol:'compass'})}${iconButton('Toggle magnifier','loupe','loupe')}</div>
    <div class="target-tray" id="targets" aria-label="Who to find"></div>
    <div class="glow" id="hint-glow" hidden aria-hidden="true"></div>
    <p class="hunt-message" id="hunt-message" role="status" hidden></p>
  </section>`;
}
function render() {
  cancelAnimationFrame(frame);
  clearTimeout(holdTimer);
  fingers.clear();
  pressed = null;
  loupe = null;
  const screens = {
    home:homeScreen, places:placeScreen, districts:()=>districtsScreen(route.place), daily:dailyScreen,
    stickers:stickersScreen, seeker:seekerScreen, settings:settingsScreen, kit:kitScreen,
    hunt:huntMarkup, result:()=>resultScreen(route.result),
  };
  app.innerHTML = screens[route.screen]();
  if (route.screen === 'hunt') {
    app.querySelector('.hunt').prepend(canvas);
    const renderer = getView();
    renderer.resize();
    renderer.motion(!settings.calm);
    updateHunt();
    app.querySelector('[data-action=loupe]').setAttribute('aria-pressed',String(loupeEnabled));
    tick();
  }
  window.scrollTo(0,0);
  const landmark = app.querySelector('h1');
  if (landmark) {
    landmark.tabIndex = -1;
    landmark.focus({preventScroll:true});
  }
}
function startHunt(place,hunt,mode = 'hunt',replace = false) {
  const date = new Date();
  const day = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const id = mode === 'hunt'?hunt:mode;
  const seed = mode === 'daily'?dailySeed(day):mode === 'shuffle'?Math.floor(performance.now()):0;
  const made = makeHunt(BAKERY_HILLS,id,seed,300);
  const renderer = getView();
  renderer.setCrowd(made.figures);
  Object.assign(renderer.view,{x:0,z:0,scale:56});
  renderer.clampView();
  hint = undefined;
  loupeEnabled = false;
  lastHunt = { place,hunt,mode,made,state:createHunt(made),portraits:new Map(),started:performance.now(),paused:0 };
  recentPlace = place;
  nav('hunt',{},replace);
}
function updateHunt() {
  const {state,made,portraits} = lastHunt;
  app.querySelector('#hunt-count').textContent = `${state.found.length} / ${state.targets.length}`;
  app.querySelector('#hunt-gold').textContent = state.goldenFound?'★':'☆';
  app.querySelector('#hunt-secrets').textContent = `Secrets ${state.gags.length} / ${BAKERY_HILLS.gags.length}`;
  const cards = tray(state).map(id => {
    const entry = cardFor(made.figures[id]);
    if (!portraits.has(id)) portraits.set(id,getView().portrait(made.figures[id]));
    const card = document.createElement('button');
    card.textContent = '';
    card.dataset.action = 'clue';
    card.dataset.id = id;
    card.setAttribute('aria-label',settings.kid?entry.name:`${entry.name}. ${entry.clue}`);
    const img = new Image();
    img.alt = '';
    img.src = portraits.get(id);
    card.append(img);
    if (settings.safe&&!settings.kid) {
      const label = document.createElement('span');
      label.textContent = entry.name;
      card.append(label);
    }
    return card;
  });
  app.querySelector('#targets').replaceChildren(...cards);
}
function say(message) {
  const line = app.querySelector('#hunt-message');
  if (!line) return;
  clearTimeout(messageTimer);
  line.textContent = message;
  line.hidden = false;
  messageTimer = setTimeout(()=>{line.hidden = true},2800);
}
function tick(now = performance.now()) {
  const renderer = getView();
  if (!dialog.open) {
    renderer.time(now/1000%10000);
    renderer.render(loupe);
    const ready = compassReady(lastHunt.state,playClock());
    const hintButton = app.querySelector('[data-action=hint]');
    if (hintButton.disabled === ready) hintButton.disabled = !ready;
    const glow = app.querySelector('#hint-glow');
    glow.hidden = !hint || now > hint.until;
    if (!glow.hidden) {
      const target = lastHunt.made.figures[hint.id];
      const p = renderer.toScreen(target.x,target.y+.4,target.z);
      const offscreen = p.x < 0 || p.x > view.view.w || p.y < 0 || p.y > view.view.h;
      glow.classList.toggle('offscreen',offscreen);
      const angle = Math.atan2(p.y-view.view.h/2,p.x-view.view.w/2);
      glow.style.left = Math.max(26,Math.min(renderer.view.w-26,p.x))+'px';
      glow.style.top = Math.max(73,Math.min(renderer.view.h-65,p.y))+'px';
      glow.textContent = offscreen?'➤':'';
      glow.style.rotate = offscreen?angle+'rad':'none';
    }
  }
  frame = requestAnimationFrame(tick);
}
function finishHunt() {
  const {state,place,hunt,mode} = lastHunt;
  const checks = stars(state);
  if (mode === 'hunt') {
    const score = Object.values(checks).filter(Boolean).length;
    const region = progressFor(place);
    region.earned[hunt] = Math.max(region.earned[hunt]||0,score);
    region.unlockedThrough = Math.max(region.unlockedThrough,hunt+1);
  }
  const seconds = Math.round(playClock()/1000);
  const result = {place,hunt,mode,checks,secrets:state.gags.length, elapsed:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`};
  if (mode === 'daily') dailyResult = result;
  nav('result',{result},true);
}
function activateAt(x,y) {
  const renderer = getView();
  const {state} = lastHunt;
  const key = resolvePick(renderer.around(x,y,loupe?8:tapRadius(renderer.view.scale,settings.large)),id=>id===state.golden?!state.goldenFound:state.targets.includes(id)&&!state.found.includes(id));
  const picked = tap(state,key,playClock());
  if (picked.type === 'found') {
    renderer.fx(picked.id,FX.found);
    playFind();
    if(settings.haptic)navigator.vibrate?.([20,45,20]);
    say(`${cardFor(lastHunt.made.figures[picked.id]).name} found!`);
    if (picked.done) setTimeout(()=>{if(route.screen==='hunt')finishHunt()},650);
  } else if (picked.type === 'wrong') {
    renderer.fx(picked.id,FX.wobble);
    if (picked.bubble) say('Try another figure.');
  } else if (picked.type === 'golden') {
    renderer.fx(picked.id,FX.found);
    playFind();
    say('Golden snack found!');
  } else if (picked.type === 'gag' && picked.fresh) {
    const index = BAKERY_HILLS.gags.findIndex(gag=>gag.id===picked.id);
    renderer.gagFx(index);
    say(BAKERY_HILLS.gags[index].line);
  }
  updateHunt();
}
function playFind() {
  if (!settings.sound) return;
  findSound.volume = settings.sound/100;
  findSound.currentTime = 0;
  findSound.play().catch(()=>{});
}
const findSound = new Audio();
findSound.src = findSound.canPlayType('audio/ogg; codecs=opus')?'./assets/find.ogg':'./assets/find.m4a';
function moveView(dx,dy) {
  const r = getView(), a = r.toWorld(0,0), b = r.toWorld(dx,dy);
  r.view.x -= b.x-a.x;
  r.view.z -= b.z-a.z;
  r.clampView();
}
function scaleView(mult) {
  const r = getView();
  r.view.scale = Math.max(r.minScale(),Math.min(r.maxScale,r.view.scale*mult));
  r.clampView();
}
function showLoupe(x,y) {
  loupe = {x,y};
}
canvas.addEventListener('pointerdown',event=>{
  canvas.setPointerCapture(event.pointerId);
  fingers.set(event.pointerId,[event.offsetX,event.offsetY]);
  if (fingers.size > 1) {
    clearTimeout(holdTimer);
    pressed = null;
    loupe = null;
    return;
  }
  pressed = {x:event.offsetX,y:event.offsetY,dx:0,dy:0};
  if (loupeEnabled) showLoupe(pressed.x,pressed.y);
  else holdTimer = setTimeout(()=>{if(pressed)showLoupe(pressed.x,pressed.y)},250);
});
canvas.addEventListener('pointermove',event=>{
  const previous = fingers.get(event.pointerId);
  if (!previous) return;
  const point = [event.offsetX,event.offsetY];
  fingers.set(event.pointerId,point);
  if (fingers.size === 2) {
    const other = [...fingers.entries()].find(([id])=>id!==event.pointerId)[1];
    const oldDistance = Math.hypot(previous[0]-other[0],previous[1]-other[1]);
    if(oldDistance>6)scaleView(Math.hypot(point[0]-other[0],point[1]-other[1])/oldDistance);
    return;
  }
  if (!pressed) return;
  const dx = point[0]-previous[0], dy = point[1]-previous[1];
  pressed.dx += dx;
  pressed.dy += dy;
  if (loupe) showLoupe(...point);
  else if (Math.hypot(pressed.dx,pressed.dy)>10) {
    clearTimeout(holdTimer);
    moveView(dx,dy);
  }
});
canvas.addEventListener('pointerup',event=>{
  fingers.delete(event.pointerId);
  clearTimeout(holdTimer);
  if (pressed && (loupe || Math.hypot(pressed.dx,pressed.dy)<=10)) activateAt(event.offsetX,event.offsetY);
  pressed = null;
  loupe = null;
});
canvas.addEventListener('pointercancel',event=>{
  fingers.delete(event.pointerId);
  clearTimeout(holdTimer);
  pressed = null;
  loupe = null;
});
canvas.addEventListener('wheel',event=>{
  event.preventDefault();
  scaleView(Math.exp(-event.deltaY*.002));
},{passive:false});
window.addEventListener('resize',()=>{if(route.screen==='hunt')view.resize()});

function modal(kind, data = {}) {
  clearTimeout(checkoutTimer);
  openModal = {...data,kind};
  const {place=recentPlace,source='buy',index=0} = openModal;
  const heads = {
    unlock:'Unlock the Full Game', adult:'Grown-up check', waiting:'Connecting to the store',
    unavailable:'The store is unavailable', success:source==='restore'?'Purchases restored':'You’re all set!',
    pause:'Hunt paused', sticker:stickers[index]?.name, outfit:outfits[index]?.name,
  };
  const contents = {
    unlock:()=>`<p>Open Honey Harbour, Chilli Ridge and Snackville, including their Shuffle Hunts and stickers.</p>
      <span class="badge">One purchase · no ads · no subscription</span>
      <div class="actions">${button('Unlock · US$2.99','adult',{style:'primary'})}${button('Restore Purchases','restore')}</div>`,
    adult:()=>`<p>Ask a grown-up to answer before ${source==='restore'?'restoring purchases':'continuing to the store'}.</p>
      <form id="grown-up"><label for="answer">What is 17 + 8?</label><div class="actions"><input required id="answer" inputmode="numeric" pattern="[0-9]+" autocomplete="off" size="5">${button('Continue','answer',{style:'primary'})}</div><p class="feedback" role="status" id="feedback"></p></form>`,
    waiting:()=>'<p role="status">Checking the store…</p>',
    unavailable:()=>`<p>Check your connection and try again.</p><div class="actions">${button('Try again','retry',{style:'primary'})}${button('Close','dismiss')}</div>`,
    success:()=>`<p>All four places are ready to explore.</p><div class="actions">${button('Done','dismiss',{style:'primary'})}</div>`,
    pause:()=>`<p>${recentPlace.name} · ${lastHunt.mode==='hunt'?'Hunt '+lastHunt.hunt:lastHunt.mode==='daily'?'Daily Hunt':'Shuffle Hunt'}</p>
      <div class="actions">${button('Resume','dismiss',{style:'primary',symbol:'play'})}${button('Restart','restart')}${button('Leave hunt','leave')}</div>`,
    sticker:()=>`<p>${stickers[index].detail}</p>`,
    outfit:()=>`<p>Earn ${outfits[index].stars} stars to wear this outfit.</p>`,
  };
  dialog.innerHTML = `${kind==='unlock'?`<img class="dialog-hero" src="${place.image}" alt="">`:''}
    <div class="dialog-content"><div class="topbar"><h2 id="dialog-title">${heads[kind]}</h2>${iconButton('Close','dismiss','close')}</div>
    ${contents[kind]()}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('#answer')?.focus();
}
function closeModal() {
  clearTimeout(checkoutTimer);
  if (dialog.open) dialog.close();
  openModal = undefined;
  if(lastHunt?.paused) {
    lastHunt.started += performance.now()-lastHunt.paused;
    lastHunt.paused = 0;
  }
}
function dismiss() {
  const refresh = openModal?.kind === 'success' && route.screen === 'places';
  closeModal();
  if (refresh) render();
}
function pause() {
  lastHunt.paused = performance.now();
  modal('pause');
}
function checkout() {
  const data = {...openModal};
  modal('waiting',data);
  checkoutTimer = setTimeout(()=>{
    if (demoParams.get('store') === 'unavailable' || data.forceUnavailable) modal('unavailable',data);
    else {
      owned = true;
      modal('success',data);
    }
  },demoParams.get('store') === 'unavailable'||data.forceUnavailable?6000:650);
}
function answer() {
  const input = dialog.querySelector('#answer');
  if (input.value.trim() === '25') checkout();
  else {
    dialog.querySelector('#feedback').textContent = 'Please try again.';
    input.focus();
  }
}
const exampleResult = mode => ({
  place:mode==='daily'?harbour:bakery, hunt:mode==='daily'?2:1, mode,
  checks:{clear:true,sharp:true,golden:false}, secrets:2, elapsed:'3:41',
});
function placeClick(place) {
  recentPlace = place;
  if (isLocked(place)) modal('unlock',{place});
  else nav('districts',{place});
}
const handlers = {
  back, home, places:()=>nav('places'), daily:()=>nav('daily'), stickers:()=>nav('stickers'),
  seeker:()=>nav('seeker'), settings:()=>nav('settings'), place:button=>placeClick(placeAt(button.dataset.place)),
  hunt:button=>startHunt(route.place,Number(button.dataset.hunt)),
  shuffle:()=>startHunt(route.place,4,'shuffle'),
  'start-daily':()=>startHunt(harbour,2,'daily'),
  'daily-result':()=>nav('result',{result:dailyResult}),
  'result-parent':back,
  next:()=>startHunt(route.result.place,route.result.hunt+1,'hunt',true),
  'unlock-result':()=>modal('unlock',{place:route.result.mode==='daily'?route.result.place:harbour}),
  sticker:button=>modal('sticker',{index:Number(button.dataset.index)}),
  outfit:button=>{
    const index = Number(button.dataset.index);
    if (starTotal()<outfits[index].stars) modal('outfit',{index});
    else {outfitIndex = index;render()}
  },
  pause, dismiss, restart:()=>startHunt(lastHunt.place,lastHunt.hunt,lastHunt.mode,true), leave:back,
  hint:button=>{
    const clue = compass(lastHunt.state,playClock());
    if (!clue) return;
    button.disabled = true;
    hint = {...clue,until:performance.now()+3200};
    say('Look where the compass points.');
  },
  loupe:button=>{
    loupeEnabled = !loupeEnabled;
    button.setAttribute('aria-pressed',String(loupeEnabled));
    say(loupeEnabled?'Touch the crowd to magnify.':'Magnifier off.');
  },
  clue:button=>{
    if(settings.kid)return;
    const clue = cardFor(lastHunt.made.figures[Number(button.dataset.id)]);
    say(`${clue.name} · ${clue.clue}`);
  },
  adult:()=>modal('adult',{place:openModal.place}), restore:()=>modal('adult',{source:'restore',place:openModal?.place}), answer, retry:checkout,
  'review-bakery':()=>nav('districts',{place:bakery}), 'review-hunt':()=>startHunt(bakery,1),
  'review-result':()=>nav('result',{result:exampleResult('hunt')}),
  'review-daily':()=>nav('result',{result:exampleResult('daily')}),
  'review-unlock':()=>modal('unlock',{place:harbour}),
  'review-store':()=>modal('unavailable',{place:harbour,forceUnavailable:true}),
  'review-success':()=>modal('success',{place:harbour}),
};
document.addEventListener('click',event=>{
  const target = event.target.closest('[data-action]');
  if (target) handlers[target.dataset.action]?.(target);
});
document.addEventListener('change',event=>{
  const {setting:key} = event.target.dataset;
  if (key) settings[key] = event.target.type === 'checkbox'?event.target.checked:Number(event.target.value);
});
dialog.addEventListener('cancel', event=>{event.preventDefault();dismiss()});
dialog.addEventListener('submit',event=>{event.preventDefault();answer()});
document.addEventListener('keydown',event=>{
  if (route.screen!=='hunt'||dialog.open) return;
  if (event.key==='Escape') pause();
  if (event.key==='+'||event.key==='=') scaleView(1.2);
  if (event.key==='-') scaleView(1/1.2);
  const shifts = {ArrowLeft:[26,0],ArrowRight:[-26,0],ArrowUp:[0,26],ArrowDown:[0,-26]};
  if (shifts[event.key]) {event.preventDefault();moveView(...shifts[event.key])}
});
render();
if (scenes.has(previewScreen) && previewScreen !== 'home') {
  if (previewScreen==='hunt') startHunt(bakery,1);
  else if (previewScreen==='result') nav('result',{result:exampleResult('hunt')});
  else nav(previewScreen,{place:bakery});
}
