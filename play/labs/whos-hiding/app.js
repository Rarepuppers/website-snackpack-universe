// Bakery Hills browser game. The hunt engine and touch controller share the prototype path.
import { BAKERY_HILLS as place, DISTRICTS, HUNTS } from './data/bakery-hills.js';
import { makeHunt, dailySeed, cardFor } from './crowd.js';
import { createHunt, saveHunt, tap as ruleTap, tray, stars, compass, compassReady, COMPASS_MS } from './engine.js';
import { resolvePick, tapRadius } from './pick.js';
import { createView, FX } from './render3d.js';
import { loadGeometryBank } from './glb.js';
import { keyOf } from './fairness.js';
import { CAST } from './data/kit.js';
import {
  dailyScreen, districtOpen, districtScreen, homeScreen, noticeScreen, outfits,
  pauseScreen, placeScreen, resultScreen, seekerScreen, settingsScreen, stickerScreen, totalStars,
} from './ui.js';

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search);
const KEY = 'whoshiding_save_v1';
const CONTENT_REV = 3;
const defaults = {
  rev: 1, contentRev: CONTENT_REV, savedAt: 0, best: {}, now: null, stickers: [], secrets: [], daily: {}, outfit: 0, shuffle: 0,
  settings: { large:false, calm:matchMedia('(prefers-reduced-motion: reduce)').matches, safe:false, left:false, kid:false, haptic:true, music:55, sound:85 },
};
let save = defaults;
try {
  const raw = JSON.parse(localStorage.getItem(KEY));
  if (raw?.rev === 1) {
    save = { ...defaults, ...raw, contentRev:CONTENT_REV, settings:{...defaults.settings,...raw.settings} };
    if (raw.contentRev !== CONTENT_REV) {
      // Legacy snapshots contain positional figure IDs from the old spot map.
      save.now = null;
      if (typeof raw.settings?.sound === 'boolean') save.settings.sound = raw.settings.sound ? 85 : 0;
    }
  }
} catch {}
const store = () => {
  save.savedAt = Date.now();
  const data = JSON.stringify(save);
  try { localStorage.setItem(KEY, data); } catch {}
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type:'save',data }));
};
const haptic = pattern => {
  if (!save.settings.haptic) return;
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type:'haptic',kind:pattern.length>1?'success':'selection' }));
  else navigator.vibrate?.(pattern);
};
const testCount = [150,300,600].includes(Number(params.get('count'))) ? Number(params.get('count')) : null;
const countFor = id => testCount ?? DISTRICTS[id-1]?.count ?? 600;
const bank = await loadGeometryBank();
const view = createView($('view'), place, bank);
let made, hunt, huntId, clock = 0, playing = false, portraits = {}, compassAim = null, loupe = null, bubbles = [], elapsed = 0;

// ---------- sound ----------
function soundAsset(name) {
  const element = new Audio();
  const ext = element.canPlayType('audio/ogg; codecs=opus') ? 'ogg' : 'm4a';
  element.src = `./assets/audio/${name}.${ext}`;
  return element;
}
const music = soundAsset('harvest-theme');
music.loop = true;
music.preload = 'none';
const findSound = soundAsset('find');
findSound.preload = 'none';
function syncMusic() {
  music.volume = save.settings.music / 100;
  if (!playing || document.hidden || !save.settings.music || perf) music.pause();
  else music.play().catch(()=>{});
}
let audio;
function note(freq, at = 0, len = .12, type = 'triangle', vol = .12) {
  if (!save.settings.sound) return;
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.12, t + len);
  g.gain.setValueAtTime(vol * save.settings.sound / 100, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
const babble = id => { for (let i = 0; i < 3 + id % 3; i++) note(260 + (id * 37 + i * 91) % 320, i * .085, .08, 'square', .03); };
const fanfare = () => {
  if (!save.settings.sound) return;
  findSound.volume = save.settings.sound / 100;
  findSound.currentTime = 0;
  findSound.play().catch(()=>{});
};

// ---------- hunts ----------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function start(id, { seed = id === 'daily' ? dailySeed(today()) : 0, resume, dailyDate = id==='daily'?today():null } = {}) {
  huntId = id;
  currentDailyDate = dailyDate;
  made = makeHunt(place, id, seed, resume?.count ?? countFor(id));
  hunt = createHunt(made, resume?.hunt);
  const district = DISTRICTS[id-1];
  view.bounds(made.bounds);
  const [x,z] = district?.start ?? [0,0];
  clock = resume ? resume.clock + 20000 : 0; elapsed = resume?.clock ?? 0;
  if (!perf && totalStars(save.best)>=3) dressSeeker();
  view.setCrowd(made.figures); portraits = {};
  for (const t of [...made.targets, made.golden]) portraits[t] = view.portrait(made.figures[t]);
  for (const t of hunt.found) view.fx(t, FX.found);
  Object.assign(view.view,{ x:resume?.camera?.x??x, z:resume?.camera?.z??z, scale:resume?.camera?.scale??56 });
  view.clampView();
  compassAim = null; loupeMode = false; $('loupe-button').setAttribute('aria-pressed','false');
  playing = true; $('veil').hidden = true; $('hud').hidden = false; drawTray(); drawTop();
  applySettings();
  keep();
  syncMusic();
  if (!resume && !perf) say(id === 1 ? 'Find everyone on your cards. Pinch to zoom, hold to magnify.' : 'Find everyone on your cards.', 4000);
}
let shown = [];
function dressSeeker() {
  const outfit=outfits[save.outfit];
  const targets=new Set([...made.targets,made.golden]);
  const looks=new Set(made.targets.map(id=>keyOf(made.figures[id])));
  for (const figure of made.figures) {
    if (figure.kind!=='npc'||targets.has(figure.id)||Math.abs(figure.x-view.view.x)>7) continue;
    const dressed={...figure,head:outfit.head,held:outfit.held,shirt:outfit.shirt};
    if (looks.has(keyOf(dressed))) continue;
    Object.assign(figure,dressed,{seeker:true});
    return;
  }
}
function drawTray() {
  const now = tray(hunt);
  $('tray').replaceChildren(...now.map(id => {
    const li = document.createElement('li'), b = document.createElement('button'), img = document.createElement('img'), c = cardFor(made.figures[id]);
    img.src = portraits[id]; img.alt = ''; b.setAttribute('aria-label', save.settings.kid ? c.name : `${c.name}. ${c.clue}`);
    b.append(img);
    if (save.settings.safe && !save.settings.kid) {
      const name = document.createElement('span');
      name.textContent = c.name;
      b.append(name);
    }
    b.onclick = () => { if (!save.settings.kid) say(`${c.name}: ${c.clue}`, 3500); };
    li.append(b); if (!shown.includes(id)) li.className = 'new'; return li;
  })); shown = now;
}
function drawTop() { $('count').textContent = `${hunt.found.length} / ${hunt.targets.length}`; $('gold').textContent = hunt.goldenFound ? '★' : '☆'; $('gold').classList.toggle('on', hunt.goldenFound); $('secrets').textContent = `Secrets ${hunt.gags.length}/${place.gags.length}`; }
let sayTimer; function say(text, ms = 2200) { $('clue').textContent = text; $('clue').classList.add('on'); clearTimeout(sayTimer); sayTimer = setTimeout(() => $('clue').classList.remove('on'), ms); }

// ---------- feedback ----------
const WRONG = ['Not me!', 'Wrong person!', 'Hey, personal space!', 'I’m his cooler cousin!', 'That tickles!', 'Try over there!', 'I’m just here for the pie.'];
const FOUND = ['You found me!', 'Busted!', 'Good eye!', 'Aw, I was hiding!', 'Ta-da!'];
function bubble(text, f, h = .8) { const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; $('bubbles').append(el); bubbles.push({ el, f, h, until: performance.now() + 1500 }); }
function confetti(x, y, n = 18) { if (save.settings.calm) return; for (let i = 0; i < n; i++) { const el = document.createElement('i'); el.className = 'bit'; el.style.cssText = `left:${x}px;top:${y}px;background:${['#e2483d', '#f5c93b', '#3d7bd9', '#3fa35b', '#f285ad'][i % 5]};--x:${Math.cos(i * 2.4) * (40 + i * 4)}px;--y:${Math.sin(i * 2.4) * (40 + i * 3) - 30}px`; $('bubbles').append(el); setTimeout(() => el.remove(), 900); } }
function fly(id) {
  const f = made.figures[id], p = view.toScreen(f.x, f.y + .4, f.z), slot = $('tray').children[tray(hunt).length ? Math.max(0, shown.indexOf(id)) : 0]?.getBoundingClientRect();
  const img = document.createElement('img'); img.className = 'fly'; img.src = portraits[id]; img.style.left = `${p.x - 28}px`; img.style.top = `${p.y - 28}px`; $('bubbles').append(img);
  requestAnimationFrame(() => requestAnimationFrame(() => { img.style.left = `${slot?.left ?? view.view.w - 70}px`; img.style.top = `${slot?.top ?? view.view.h / 2}px`; img.style.opacity = '.2'; })); setTimeout(() => img.remove(), 600);
}
function touch(px, py, radius) {
  if (!playing) return;
  const key = resolvePick(view.around(px, py, radius), k => k === made.golden ? !hunt.goldenFound : hunt.targets.includes(k) && !hunt.found.includes(k));
  const r = ruleTap(hunt, key, clock);
  if (r.type === 'none' || r.type === 'resting') return r;
  const f = made.figures[r.id];
  if (r.type === 'gag') { const i = place.gags.findIndex(g => g.id === r.id), [, x, z] = place.gags[i].prop, p = view.toScreen(x, .6, z); view.gagFx(i); bubble(place.gags[i].line, { x, y: 0, z }, 1.1); if (r.fresh || r.id === 'tractor') confetti(p.x, p.y); note(180+i*47,0,.25,i%2?'triangle':'sine',.10);
    if (r.fresh && !save.secrets.includes(r.id)) save.secrets.push(r.id);
    haptic([15]); if (r.fresh) say('You found a secret!'); drawTop(); keep(); }
  else if (r.type === 'found' || r.type === 'golden') {
    const p = view.toScreen(f.x, f.y + .4, f.z); view.fx(r.id, FX.found); confetti(p.x, p.y); fanfare(); haptic([20, 50, 20]);
    if (r.type === 'found') { const figure = made.figures[r.id];
      if (figure.kind==='cast' && !save.stickers.includes(figure.look)) save.stickers.push(figure.look);
      fly(r.id); babble(r.id); bubble(FOUND[r.id % FOUND.length], f); if (compassAim?.id === r.id) compassAim = null; } else say('You found the golden snack!', 3000);
    drawTray(); drawTop(); keep(); if (r.done) finish();
  } else { view.fx(r.id, r.type === 'again' ? FX.found : FX.wobble); note(220, 0, .09); haptic([8]); if (r.rest) say('Slow down and take a closer look!', 1500); else if (r.bubble) { bubble(WRONG[(r.id + hunt.wrong) % WRONG.length], f); babble(r.id); } }
  return r;
}
function keep() {
  if (perf) return;
  const { x,z,scale } = view.view;
  save.now = hunt.doneAt === null ? { huntId, seed:made.seed, dailyDate:currentDailyDate, count:made.count, camera:{x,z,scale}, clock:elapsed, hunt:saveHunt(hunt) } : null;
  store();
}

// ---------- screens ----------
let currentDailyDate, loupeMode = false;
const stack = [{ name:'home' }];
const portraitCache = new Map();
function portraitFor(figure, key) {
  if (!portraitCache.has(key)) portraitCache.set(key,view.portrait(figure));
  return portraitCache.get(key);
}
const samplePose = {kind:'npc',body:'slim',pose:'stand',phase:0,scale:1,legs:'#5b4636',skin:'#e8b48c',hair:'#6b4023'};
function applySettings() {
  $('hud').classList.toggle('left-handed',save.settings.left);
  $('hud').classList.toggle('kid',save.settings.kid);
  $('hud').classList.toggle('colour-safe',save.settings.safe);
  view.motion(!save.settings.calm);
  syncMusic();
}
function sheet(html, overlay = false) {
  $('sheet').innerHTML = html;
  $('veil').classList.toggle('overlay',overlay);
  $('veil').hidden = false;
  $('veil').scrollTop = 0;
  $('sheet').querySelector('button')?.focus({ preventScroll:true });
}
const mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2,'0')}`;
function screen() {
  const {name, data} = stack.at(-1);
  playing = false;
  $('hud').hidden = true;
  syncMusic();
  const pages = {
    home:()=>homeScreen(Boolean(save.now)),
    places:()=>placeScreen(save.best),
    districts:()=>districtScreen(save.best),
    daily:()=>dailyScreen(new Date(),save.daily[today()]),
    result:()=>resultScreen(data,mmss(data.elapsed)),
    stickers:()=>stickerScreen(save.stickers,id=>portraitFor({kind:'cast',look:id},id)),
    seeker:()=>seekerScreen(save.best,save.outfit,outfit=>portraitFor({...samplePose,...outfit},outfit.name)),
    settings:()=>settingsScreen(save.settings),
    locked:()=>noticeScreen(data,'This place will open in the Full Game. Bakery Hills and its Daily Hunt are available now.'),
    detail:()=>noticeScreen(data.title,data.body),
  };
  sheet(pages[name](), name==='locked'||name==='detail');
}
function navigate(name,data) { stack.push({name,data}); screen(); }
function back() { if (stack.length>1) stack.pop(); screen(); }
function home() { stack.splice(1); screen(); }
function pause() {
  if (!playing || perf) return;
  playing = false; keep(); syncMusic(); sheet(pauseScreen(huntId),true);
}
function launch(id, options) {
  if (stack.at(-1).name==='result') stack.pop();
  start(id,options);
}
function finish() {
  const result={ id:huntId, ...stars(hunt), secrets:hunt.gags.length, elapsed };
  const points=Number(result.clear)+Number(result.sharp)+Number(result.golden);
  if (Number.isInteger(huntId)) save.best[huntId]=Math.max(save.best[huntId]||0,points);
  if (huntId==='daily') {
    save.daily[currentDailyDate]=result;
    const dates=Object.keys(save.daily).sort();
    for (const date of dates.slice(0,-60)) delete save.daily[date];
  }
  save.now=null; store(); playing=false; syncMusic();
  setTimeout(()=>navigate('result',result),750);
}
$('sheet').addEventListener('click',event=>{
  const control=event.target.closest('[data-a]');
  if (!control) return;
  const index=Number(control.dataset.index);
  const handlers={
    places:()=>navigate('places'), districts:()=>navigate('districts'), daily:()=>navigate('daily'),
    settings:()=>navigate('settings'), stickers:()=>navigate('stickers'), seeker:()=>navigate('seeker'),
    locked:()=>navigate('locked',['','Honey Harbour Boardwalk','Chilli Ridge Night Market','Snackville Street Party'][index]),
    back, home, leave:screen,
    hunt:()=>{if (districtOpen(save.best,index-1)) launch(index);},
    next:()=>{if (huntId<4&&districtOpen(save.best,huntId)) launch(huntId+1);},
    shuffle:()=>{if (save.best[4]) { save.shuffle++; launch('shuffle',{seed:save.shuffle}); }},
    'start-daily':()=>{if (!save.daily[today()]) launch('daily');},
    'daily-result':()=>navigate('result',save.daily[today()]),
    resume:()=>{
      const snapshot=save.now;
      if (!snapshot) return;
      stack.push(...(snapshot.huntId==='daily'?[{name:'daily'}]:[{name:'places'},{name:'districts'}]));
      launch(snapshot.huntId,{seed:snapshot.seed,resume:snapshot,dailyDate:snapshot.dailyDate});
    },
    on:()=>{playing=true;$('veil').hidden=true;syncMusic();},
    restart:()=>launch(huntId,{seed:made.seed,dailyDate:currentDailyDate}),
    sticker:()=>{
      const c=CAST[index];
      if (save.stickers.includes(c.id)) navigate('detail',{title:c.name,body:c.clue});
      else navigate('detail',{title:'Undiscovered sticker',body:'Find this character at the Harvest Fair to add their sticker.'});
    },
    outfit:()=>{
      const outfit=outfits[index];
      if (totalStars(save.best)>=outfit.stars) {save.outfit=index;store();screen();}
      else navigate('detail',{title:outfit.name,body:`Earn ${outfit.stars} stars to wear this outfit.`});
    },
  };
  handlers[control.dataset.a]?.();
});
$('sheet').addEventListener('input',event=>{
  const {setting}=event.target.dataset;
  if (!setting) return;
  save.settings[setting]=event.target.type==='checkbox'?event.target.checked:Number(event.target.value);
  applySettings();
  store();
});
$('loupe-button').onclick=()=>{
  loupeMode=!loupeMode;
  $('loupe-button').setAttribute('aria-pressed',String(loupeMode));
  say(loupeMode?'Touch the crowd to magnify.':'Magnifier off.');
};
$('menu').onclick = pause;
$('compass').onclick = () => {
  const c = playing && compass(hunt, clock); if (!c) return;
  const f = made.figures[c.id]; compassAim = { id: c.id, until: clock + 5000, narrow: c.narrow, ox: (c.id * 53 % 100 - 50) / 50, oz: (c.id * 31 % 100 - 50) / 50 }; note(660, 0, .25, 'sine'); say(`Somewhere near the glow: ${cardFor(f).name}`, 3500); keep();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- touch ----------
const touches = new Map(); let drag = null, pinch = null, hold, fling = { x: 0, y: 0 }, lastTap = { t: 0, x: 0, y: 0 };
const el = $('view'); el.oncontextmenu = e => e.preventDefault();
function zoomAt(px, py, scale) { const a = view.toWorld(px, py); view.view.scale = scale; view.clampView(); const b = view.toWorld(px, py); view.view.x += a.x - b.x; view.view.z += a.z - b.z; view.clampView(); }
function panBy(dx, dy) { const a = view.toWorld(0, 0), b = view.toWorld(dx, dy); view.view.x -= b.x - a.x; view.view.z -= b.z - a.z; view.clampView(); }
el.addEventListener('pointerdown', e => {
  el.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); fling = { x: 0, y: 0 }; clearTimeout(hold);
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, scale: view.view.scale }; drag = loupe = null; return; }
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: e.timeStamp };
  if (loupeMode && playing) { loupe = { x:drag.x, y:drag.y }; return; }
  hold = setTimeout(() => { if (drag && !drag.moved && playing) { loupe = { x: drag.x, y: drag.y }; haptic([8]); } }, 250);
});
el.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY;
  if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; zoomAt(x, y, pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d)); panBy(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; return; }
  if (loupe) { loupe.x = e.clientX; loupe.y = e.clientY; return; }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) { drag.moved = true; clearTimeout(hold); }
  if (drag.moved) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; panBy(dx, dy); fling = { x: dx, y: dy }; } drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
});
function up(e) {
  touches.delete(e.pointerId); clearTimeout(hold);
  if (pinch) { pinch = null; drag = null; return; }
  const cancelled = e.type === 'pointercancel';
  if (loupe) { if (!cancelled) touch(loupe.x, loupe.y, 8); loupe = null; fling = { x: 0, y: 0 }; }
  else if (drag && !drag.moved && !cancelled) {
    const x = e.clientX, y = e.clientY, r = touch(x, y, tapRadius(view.view.scale, save.settings.large));
    if (r?.type !== 'found' && e.timeStamp - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) { zoomAt(x, y, view.view.scale > 90 ? 45 : view.view.scale * 1.7); lastTap.t = 0; } else lastTap = { t: e.timeStamp, x, y };
  } else if (drag && e.timeStamp - drag.t > 60) fling = { x: 0, y: 0 };
  drag = null;
}
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, view.view.scale * Math.exp(-e.deltaY * .0015)); }, { passive: false });
addEventListener('resize', view.resize);
addEventListener('keydown', e => { if (!playing) return; const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) panBy(...k); else if (e.key === '+' || e.key === '=') zoomAt(view.view.w / 2, view.view.h / 2, view.view.scale * 1.2); else if (e.key === '-') zoomAt(view.view.w / 2, view.view.h / 2, view.view.scale / 1.2); else if (e.key === 'Escape') pause(); });

// ---------- frame ----------
const perf = params.has('perf') ? {
  s:Math.max(2,Math.min(60,+params.get('perf')||20)),
  useLoupe:params.get('loupe')==='1',
  frames:[],t0:null,calls:0,tris:0,
} : null;
if (params.get('lines') === '0') view.outlines(false);
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last, dt = Math.min(100, gap); last = now;
  view.time(now / 1000 % 10000);
  if (playing && hunt) { clock += dt; elapsed += dt; }
  if (!drag && !pinch && Math.hypot(fling.x, fling.y) > .3) { panBy(fling.x, fling.y); const k = Math.pow(.93, dt / 16.7); fling.x *= k; fling.y *= k; }
  if (perf) { const v = view.view; v.scale = view.minScale() * (perf.t0 && now - perf.t0 > perf.s * 600 ? 1.8 : 1); v.x = Math.sin(now / 1500) * 8; v.z = Math.cos(now / 1100) * 4; view.clampView(); }
  if (playing || perf || $('veil').hidden) {
    const stress=perf?.useLoupe?{x:view.view.w*(.52+.23*Math.sin(now/750)),y:view.view.h*.57}:null;
    view.render(stress??loupe);
  }
  bubbles = bubbles.filter(b => { const p = view.toScreen(b.f.x, b.f.y + b.h, b.f.z); b.el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; if (now < b.until) return true; b.el.remove(); return false; });
  if (hunt && playing) {
    $('compass').querySelector('i').style.transform = `scaleX(${compassReady(hunt, clock) ? 0 : 1 - (clock - hunt.compassAt) / COMPASS_MS})`;
    const on = compassAim && clock < compassAim.until && !perf;
    if (on) {
      const f = made.figures[compassAim.id], p = view.toScreen(f.x, f.y + .3, f.z), { w, h } = view.view, off = p.x < 0 || p.x > w || p.y < 0 || p.y > h, r = Math.min(w, h) * (compassAim.narrow ? .06 : .15);
      $('glow').className = off ? '' : compassAim.narrow ? 'on narrow' : 'on'; $('glow').style.left = `${p.x + compassAim.ox * r}px`; $('glow').style.top = `${p.y + compassAim.oz * r}px`;
      $('arrow').className = off ? 'on' : ''; const a = Math.atan2(p.y - h / 2, p.x - w / 2); $('arrow').style.cssText = `left:${Math.max(40, Math.min(w - 110, p.x))}px;top:${Math.max(40, Math.min(h - 40, p.y))}px;transform:rotate(${a}rad)`;
    } else { $('glow').className = ''; $('arrow').className = ''; }
  }
  if (perf && now > 3000) {
    if (perf.t0 === null) perf.t0 = now; else if (!perf.done) {
      perf.frames.push(gap); const s = view.stats(); perf.calls = Math.max(perf.calls, s.calls); perf.tris = Math.max(perf.tris, s.triangles);
      if (now-perf.t0>perf.s*1000) {
        const frames=perf.frames.sort((a,b)=>a-b);
        const at=q=>Number(frames[Math.min(frames.length-1,Math.floor(frames.length*q))].toFixed(1));
        perf.done={
          hunt:made.huntId,figures:made.count,loupe:perf.useLoupe,medianMs:at(.5),p95Ms:at(.95),worstMs:at(1),
          over33Ms:frames.filter(ms=>ms>33.4).length,drawCalls:perf.calls,triangles:perf.tris,
          pixelRatio:Math.min(devicePixelRatio,2),size:`${view.view.w}x${view.view.h}`,
        };
        $('perf').textContent=JSON.stringify(perf.done,null,1);
        console.log('WHPERF',JSON.stringify(perf.done));
      }
      else $('perf').textContent = `measuring ${made.count} figures…`;
    }
  }
}
view.motion(!save.settings.calm);
const huntParam = params.get('hunt');
const requestedHunt = isNaN(huntParam) ? huntParam : +huntParam;
if (perf) {
  $('perf').hidden = false;
  start(Object.hasOwn(HUNTS, requestedHunt) ? requestedHunt : 2);
  $('hud').hidden = true;
} else if (params.has('hunt')) {
  if (Object.hasOwn(HUNTS,requestedHunt)) {
    stack.push(...(requestedHunt==='daily'?[{name:'daily'}]:[{name:'places'},{name:'districts'}]));
    start(requestedHunt, params.has('seed') ? { seed: +params.get('seed') } : {});
  } else home();
} else home();
requestAnimationFrame(frame);
// Test hooks for dev/check-hunts.mjs.
window.WhosHiding = { view, place, makeHunt, dailySeed, state: () => ({ made, hunt, clock, playing }) };
