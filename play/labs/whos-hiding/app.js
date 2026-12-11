// Screen flow, touch, sound and save for the phase 0 prototype.
import { BAKERY_HILLS as place, HUNTS } from './data/bakery-hills.js';
import { makeHunt, dailySeed, cardFor } from './crowd.js';
import { createHunt, saveHunt, tap as ruleTap, tray, stars, compass, compassReady, COMPASS_MS } from './engine.js';
import { resolvePick, tapRadius } from './pick.js';
import { createView, FX } from './render3d.js';

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search);
const KEY = 'whoshiding_save_v1';
let save = { rev: 1, savedAt: 0, count: 600, best: {}, now: null, settings: { large: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: true } };
try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw?.rev === 1) save = { ...save, ...raw, settings: { ...save.settings, ...raw.settings } }; } catch {}
const store = () => { save.savedAt = Date.now(); const data = JSON.stringify(save); try { localStorage.setItem(KEY, data); } catch {} window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'save', data })); };
const haptic = pattern => { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'haptic', kind: pattern.length > 1 ? 'success' : 'selection' })); else navigator.vibrate?.(pattern); };

const view = createView($('view'), place);
let made, hunt, huntId, clock = 0, playing = false, portraits = {}, compassAim = null, loupe = null, bubbles = [], elapsed = 0;

// ---------- sound: placeholder blips, Codex supplies the real set ----------
let audio;
function note(freq, at = 0, len = .12, type = 'triangle', vol = .12) {
  if (!save.settings.sound) return;
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.12, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
const babble = id => { for (let i = 0; i < 3 + id % 3; i++) note(260 + (id * 37 + i * 91) % 320, i * .085, .08, 'square', .03); };
const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .2));

// ---------- hunts ----------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function start(id, { seed = id === 'daily' ? dailySeed(today()) : id === 'shuffle' ? Math.floor(Math.random() * 1e9) : 0, resume } = {}) {
  huntId = id; made = makeHunt(place, id, seed, save.count); hunt = createHunt(made, resume?.hunt);
  clock = resume ? resume.clock + 20000 : 0; elapsed = resume?.clock ?? 0;
  view.setCrowd(made.figures); portraits = {};
  for (const t of [...made.targets, made.golden]) portraits[t] = view.portrait(made.figures[t]);
  for (const t of hunt.found) view.fx(t, FX.found);
  Object.assign(view.view, { x: 0, z: 0, scale: 56 }); view.clampView();
  compassAim = null; playing = true; $('veil').hidden = true; $('hud').hidden = false; drawTray(); drawTop();
  if (!resume && !perf) say(id === 1 ? 'Find everyone on your cards. Pinch to zoom, hold to magnify.' : 'Find everyone on your cards.', 4000);
}
let shown = [];
function drawTray() {
  const now = tray(hunt);
  $('tray').replaceChildren(...now.map(id => {
    const li = document.createElement('li'), b = document.createElement('button'), img = document.createElement('img'), c = cardFor(made.figures[id]);
    img.src = portraits[id]; img.alt = ''; b.setAttribute('aria-label', `${c.name}. ${c.clue}`); b.append(img); b.onclick = () => say(`${c.name}: ${c.clue}`, 3500);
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
  if (r.type === 'gag') { const i = place.gags.findIndex(g => g.id === r.id), [, x, z] = place.gags[i].prop, p = view.toScreen(x, .6, z); view.gagFx(i); bubble(place.gags[i].line, { x, y: 0, z }, 1.1); if (r.fresh || r.id === 'tractor') confetti(p.x, p.y); note(180, 0, .25, 'sawtooth', .07); haptic([15]); if (r.fresh) say('You found a secret!'); drawTop(); keep(); }
  else if (r.type === 'found' || r.type === 'golden') {
    const p = view.toScreen(f.x, f.y + .4, f.z); view.fx(r.id, FX.found); confetti(p.x, p.y); fanfare(); haptic([20, 50, 20]);
    if (r.type === 'found') { fly(r.id); babble(r.id); bubble(FOUND[r.id % FOUND.length], f); if (compassAim?.id === r.id) compassAim = null; } else say('You found the golden snack!', 3000);
    drawTray(); drawTop(); keep(); if (r.done) finish();
  } else { view.fx(r.id, r.type === 'again' ? FX.found : FX.wobble); note(220, 0, .09); haptic([8]); if (r.rest) say('Slow down and take a closer look!', 1500); else if (r.bubble) { bubble(WRONG[(r.id + hunt.wrong) % WRONG.length], f); babble(r.id); } }
  return r;
}
function keep() { save.now = hunt.doneAt === null ? { huntId, seed: made.seed, count: save.count, clock: elapsed, hunt: saveHunt(hunt) } : null; store(); }

// ---------- sheets ----------
function sheet(html, actions) { $('sheet').innerHTML = html; for (const [id, fn] of Object.entries(actions)) $('sheet').querySelectorAll(`[data-a="${id}"]`).forEach(b => { b.onclick = () => fn(b); }); $('veil').hidden = false; $('sheet').querySelector('button')?.focus({ preventScroll: true }); }
const mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
function home() {
  playing = false; $('hud').hidden = true;
  const b = (id, name) => `<button data-a="go" data-id="${id}">${name}${save.best[id] ? ' ' + '★'.repeat(save.best[id]) : ''}</button>`;
  sheet(`<h1 id="title">Who’s Hiding?</h1><p>Bakery Hills Harvest Fair <small>(prototype, placeholder art)</small></p>
    ${save.now ? '<div class="row"><button class="go" data-a="resume">Carry on</button></div>' : ''}
    <div class="row">${b(1, 'Hunt 1')}${b(2, 'Hunt 2')}${b(3, 'Hunt 3')}${b(4, 'Hunt 4')}</div><div class="row">${b('daily', 'Daily Hunt')}${b('shuffle', 'Shuffle')}</div>
    <p><small>Crowd size (phase 0 test)</small></p><div class="row">${[150, 300, 600].map(n => `<button data-a="count" data-n="${n}" aria-pressed="${save.count === n}">${n}</button>`).join('')}</div>
    <div class="row">${[['large', 'Large targets'], ['calm', 'Reduce motion'], ['sound', 'Sound']].map(([k, n]) => `<button data-a="set" data-k="${k}" aria-pressed="${save.settings[k]}">${n}</button>`).join('')}</div>`, {
    go: el => start(isNaN(el.dataset.id) ? el.dataset.id : +el.dataset.id), count: el => { save.count = +el.dataset.n; save.now = null; store(); home(); },
    resume: () => { const n = save.now; save.count = n.count; start(n.huntId, { seed: n.seed, resume: n }); },
    set: el => { const k = el.dataset.k; save.settings[k] = !save.settings[k]; view.motion(!save.settings.calm); store(); home(); } });
}
function pause() { if (!playing) return; playing = false; keep(); sheet('<h1 id="title">Paused</h1><div class="row"><button class="go" data-a="on">Keep looking</button><button data-a="home">Home</button></div>', { on: () => { playing = true; $('veil').hidden = true; }, home }); }
function finish() {
  const s = stars(hunt), n = s.clear + s.sharp + s.golden; save.best[huntId] = Math.max(save.best[huntId] || 0, n); save.now = null; store(); playing = false;
  setTimeout(() => sheet(`<h1 id="title">You found everyone!</h1><div class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</div>
    <p>${mmss(elapsed)} · ${hunt.hints} ${hunt.hints === 1 ? 'hint' : 'hints'}${s.golden ? '' : ' · the golden snack is still out there'}</p><div class="row"><button class="go" data-a="next">${huntId < 4 ? 'Next hunt' : 'Shuffle hunt'}</button><button data-a="home">Home</button></div>`, { next: () => start(huntId < 4 ? huntId + 1 : 'shuffle'), home }), 1300);
}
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
const perf = params.has('perf') ? { s: Math.max(2, Math.min(60, +params.get('perf') || 20)), frames: [], t0: null, calls: 0, tris: 0 } : null;
if (params.has('count')) save.count = [150, 300, 600].includes(+params.get('count')) ? +params.get('count') : 600;
if (params.get('lines') === '0') view.outlines(false);
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last, dt = Math.min(100, gap); last = now;
  view.time(now / 1000 % 10000);
  if (playing && hunt) { clock += dt; elapsed += dt; }
  if (!drag && !pinch && Math.hypot(fling.x, fling.y) > .3) { panBy(fling.x, fling.y); const k = Math.pow(.93, dt / 16.7); fling.x *= k; fling.y *= k; }
  if (perf) { const v = view.view; v.scale = view.minScale() * (perf.t0 && now - perf.t0 > perf.s * 600 ? 1.8 : 1); v.x = Math.sin(now / 1500) * 8; v.z = Math.cos(now / 1100) * 4; view.clampView(); }
  view.render(loupe);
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
      if (now - perf.t0 > perf.s * 1000) { const f = perf.frames.sort((a, b) => a - b), at = q => f[Math.min(f.length - 1, Math.floor(f.length * q))]; perf.done = { hunt: made.huntId, figures: save.count, medianMs: +at(.5).toFixed(1), p95Ms: +at(.95).toFixed(1), worstMs: +f.at(-1).toFixed(1), drawCalls: perf.calls, triangles: perf.tris, pixelRatio: Math.min(devicePixelRatio, 2), size: `${view.view.w}x${view.view.h}` }; $('perf').textContent = JSON.stringify(perf.done, null, 1); console.log('WHPERF', JSON.stringify(perf.done)); }
      else $('perf').textContent = `measuring ${save.count} figures…`;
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
  start(requestedHunt, params.has('seed') ? { seed: +params.get('seed') } : {});
} else home();
requestAnimationFrame(frame);
// Test hooks for dev/check-hunts.mjs.
window.WhosHiding = { view, place, makeHunt, dailySeed, state: () => ({ made, hunt, clock, playing }) };
