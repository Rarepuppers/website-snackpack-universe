// Tiny Tracks prototype: build phase, run phase, stars, hints and saves.
// The engine decides every result; this file only plays the recorded run back.
import { icon, stops, route } from './ui.js';
import { loadTrain, portraits, rewards } from './train.js';
import { Diorama } from './render.js';
import * as sfx from './audio.js';

const TT = window.TT, LEVELS = window.TT_LEVELS;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
if (window.TT_REGION?.map) document.querySelector('.map').style.backgroundImage = `url("${window.TT_REGION.map}")`;
const SAVE_KEY = window.TT_REGION?.saveKey || 'tinytracks.v1';
const HINTS_PER_REGION = 3;

const save = (() => {
  try { return Object.assign({ stars: {}, layouts: {}, hints: HINTS_PER_REGION, sound: true, seenOrder: {} }, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); }
  catch (e) { return { stars: {}, layouts: {}, hints: HINTS_PER_REGION, sound: true, seenOrder: {} }; }
})();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
sfx.setEnabled(save.sound);
sfx.setMusic(save.music !== false);

const view = new Diorama($('view'));
view.onSplash = () => sfx.splash();
view.onBump = () => sfx.bump();

const S = {
  index: 0, def: null, L: null, layout: {}, selected: null, erase: false,
  running: false, run: null, playT: 0, evIndex: 0, chuffT: 0, finished: false,
  lastLayout: null, solution: null
};

// ---------------------------------------------------------------- icons
for (const button of document.querySelectorAll('[data-icon]')) {
  button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon));
}
$('route-line').setAttribute('d',route());
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const totalStars = () => LEVELS.reduce((sum,d) => sum+(save.stars[d.id] || 0),0);
function runControls(on) {
  $('run-tools').hidden = !on;
  $('tray-wrap').inert = on;
  $('details').disabled = on;
  S.fast = false;
  $('speed').setAttribute('aria-pressed','false');
  $('go').setAttribute('aria-label',on ? 'Stop train' : 'Go! Pull the lever');
}
function resetCamera() {
  S.follow = false;
  view.runFocus = 0;
  view.yaw = view.homeYaw;
  view.zoom = 1;
  view.updateCamera();
}
function showOptions() {
  $('sound').innerHTML = icon(save.sound?'sound':'mute')+'<span>Sound</span><b>'+(save.sound?'On':'Off')+'</b>';
  $('sound').setAttribute('aria-pressed',save.sound);
  const music = save.music !== false;
  $('music').innerHTML = icon(music?'sound':'mute')+'<span>Music</span><b>'+(music?'On':'Off')+'</b>';
  $('music').setAttribute('aria-pressed',music);
  $('music').disabled = !save.sound;
  const follow = !motion.matches && save.follow!==false;
  $('follow').innerHTML = icon('play')+'<span>Follow train</span><b>'+(follow?'On':'Off')+'</b>';
  $('follow').setAttribute('aria-pressed',follow);
  $('follow').disabled = motion.matches;
  $('motion-note').hidden = !motion.matches;
  $('reset-view').hidden = !$('levels').hidden;
  sfx.hold(true);
  if (!$('settings').open) $('settings').showModal();
}
$('options').onclick = $('map-settings').onclick = showOptions;
$('settings').addEventListener('close', () => sfx.hold(false));
$('done').onclick = () => $('settings').close();
$('reset-view').onclick = () => {resetCamera();$('settings').close();};
$('overview').onclick = resetCamera;
$('speed').onclick = () => {
  S.fast = !S.fast;
  $('speed').setAttribute('aria-pressed',S.fast);
};
$('follow').onclick = () => {
  save.follow = save.follow===false;
  if (!save.follow) resetCamera();
  persist(); showOptions();
};
motion.addEventListener('change',()=> {
  if (motion.matches) resetCamera();
  if ($('settings').open) showOptions();
});
$('details').onclick = () => {
  clearTimeout(S.orderTimer);
  $('order').classList.toggle('tucked');
};
function sheet(active) {
  for (const id of ['levels','result']) {
    $(id).hidden = active!==id;
  }
  for (const id of ['view','top','order','go','run-tools']) $(id).inert = !!active;
  $('tray-wrap').inert = !!active || S.running;
}
// ---------------------------------------------------------------- level flow
function unlocked(i) {
  if (params.has('all') || i === 0) return true;
  return (save.stars[LEVELS[i - 1].id] || 0) > 0;
}
function earned() {
  return rewards(totalStars(),S.index);
}
function loadLevel(i) {
  sfx.setRunning(false);
  S.index = i; S.def = LEVELS[i]; S.L = TT.parseLevel(S.def);
  S.layout = Object.assign({}, save.layouts[S.def.id] || {});
  // Drop saved pieces that no longer fit (levels can change during the prototype).
  for (const k in S.layout) { const [x, y] = k.split(',').map(Number); if (!TT.canPlace(S.L, x, y, S.layout[k].p)) delete S.layout[k]; }
  S.selected = null; S.erase = false; S.running = false; S.finished = false; S.run = null; S.lastLayout = null; S.solution = null;
  view.reward = earned();
  view.build(S.L);
  view.setLayout(S.layout);
  view.setHint(null);
  $('lvl-num').textContent = (window.TT_REGION?.offset || 0) + i + 1;
  $('lvl-name').textContent = S.def.name;
  const cargo = TT.CARGO[S.L.cargo];
  $('host').textContent = S.def.host;
  const portrait = $('portrait');
  portrait.hidden = true;
  portrait.onload = () => { portrait.hidden = false; };
  portrait.onerror = () => { portrait.hidden = true; };
  const face=portraits[S.def.host] || window.TT_REGION?.portraits?.[S.def.host];
  if (face) portrait.src = face;
  else portrait.removeAttribute('src');
  $('order-text').textContent = S.def.order;
  $('order-need').textContent = S.L.pickups.length
    ? `Collect ${S.L.total} ${cargo.plural} on the way. Deliver at least ${S.L.need}.`
    : `${S.L.total} ${cargo.plural} on board. Deliver at least ${S.L.need}.`;
  $('order-tip').textContent = S.def.tip || '';
  $('order').classList.remove('tucked');
  clearTimeout(S.orderTimer);
  S.orderTimer = setTimeout(() => $('order').classList.add('tucked'), save.seenOrder[S.def.id] ? 3500 : 9000);
  save.seenOrder[S.def.id] = 1;
  sheet(null); runControls(false);
  $('go').classList.remove('pulled');
  $('go-label').textContent = 'Go!';
  renderGoal(); buildTray(); refresh();
  insets();
}
function renderGoal() {
  const n = save.stars[S.def.id] || 0;
  [...$('goal').children].forEach((el, i) => el.classList.toggle('on', i < n));
  $('goal').setAttribute('aria-label', `${n} of 3 stars`);
}
function buildTray() {
  const tray = $('tray'); tray.innerHTML = '';
  for (const p of TT.ORDER) {
    if (!S.L.tray[p]) continue;
    const b = document.createElement('button');
    b.className = 'piece'; b.dataset.p = p;
    b.innerHTML = icon(p) + `<span class="n"></span><span class="lbl">${TT.PIECES[p].name}</span>`;
    b.addEventListener('pointerdown', e => trayDown(e, p));
    tray.appendChild(b);
  }
}
function placedCount(p) { let n = 0; for (const k in S.layout) if (!p || S.layout[k].p === p) n++; return n; }
function remaining(p) { return (S.L.tray[p] || 0) - placedCount(p); }
function refresh() {
  for (const b of $('tray').children) {
    const p = b.dataset.p, n = remaining(p);
    b.querySelector('.n').textContent = n;
    b.classList.toggle('empty', n <= 0);
    b.classList.toggle('sel', S.selected === p && !S.erase);
    b.setAttribute('aria-label', `${TT.PIECES[p].name}, ${n} left`);
  }
  $('erase').setAttribute('aria-pressed', S.erase ? 'true' : 'false');
  $('hint-count').textContent = save.hints;
  $('hint').disabled = save.hints <= 0;
  const used = placedCount();
  $('placed').textContent = `${used} / par ${S.L.par}`;
  $('placed').setAttribute('aria-label', `${used} pieces placed, par ${S.L.par}`);
  const trace = TT.tracePath(S.L, S.layout);
  S.trace = trace;
  if (!S.running && !S.finished) view.setPreview(trace);
  $('go').classList.toggle('ready', trace.end === 'dock' && !S.running);
  save.layouts[S.def.id] = S.layout; persist();
}

// ---------------------------------------------------------------- building
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  $('order').classList.add('tucked');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms || 2200);
}
function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms || 8); } catch (e) { /* ignore */ } }
function nudgeTray(p) {
  for (const b of $('tray').children) if (!p || b.dataset.p === p) { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
}
function resetRunState() {
  if (!S.running && !S.finished) return;
  S.running = false; S.finished = false; S.run = null;
  sfx.setRunning(false);
  view.clearFx(); view.derailed = null; view.placeTrainAtStart();
  runControls(false);
  $('go').classList.remove('pulled'); $('go-label').textContent = 'Go!';
}
function place(x, y, p) {
  if (!TT.canPlace(S.L, x, y, p)) {
    const c = TT.cell(S.L, x, y);
    if (c?.feature?.kind==='landing') toast('Land on a straight after the spring.');
    else if (S.def.region && c?.t==='water') toast('Fit a bridge between the two marked banks.');
    else toast(c && c.t === 'water' ? 'Only bridges go on water.' : p === 'B' ? 'Bridges go on water.' : 'Nothing can go there.');
    sfx.tick(); return false;
  }
  if (remaining(p) <= 0) { toast(`No ${TT.PIECES[p].name.toLowerCase()} pieces left.`); nudgeTray(p); sfx.tick(); return false; }
  resetRunState();
  S.layout[TT.key(x, y)] = { p, r: TT.bestRotation(S.L, S.layout, x, y, p) };
  view.setLayout(S.layout); view.setHint(null);
  sfx.clack(1); buzz(10);
  refresh(); return true;
}
function rotate(x, y) {
  const k = TT.key(x, y), pc = S.layout[k];
  resetRunState();
  const c = TT.cell(S.L,x,y);
  const r = (pc.r + 1) % TT.PIECES[pc.p].rots.length;
  if (!TT.allowed(c,pc.p,r)) { toast('This crossing lines up with the two banks.'); return; }
  pc.r = r;
  view.setLayout(S.layout); sfx.turn(); buzz(6); refresh();
}
function removeAt(x, y) {
  const k = TT.key(x, y);
  if (!S.layout[k]) return;
  resetRunState();
  delete S.layout[k]; view.setLayout(S.layout); sfx.lift(); buzz(12); refresh();
}
function tapCell(x, y) {
  if (S.running) return;
  const k = TT.key(x, y);
  const feature = TT.cell(S.L,x,y)?.feature;
  if (feature?.kind==='portal' || feature?.kind==='bore') {
    view.signals?.highlight(feature.id);
    toast('These arches connect under the hill.'); return;
  }
  if (S.L.locked[k] || TT.isStart(S.L, x, y) || TT.isDock(S.L, x, y)) { sfx.tick(); return; }
  if (S.erase) { removeAt(x, y); return; }
  if (S.layout[k]) { rotate(x, y); return; }
  let p = S.selected;
  if (!p || remaining(p) <= 0) {
    const c = TT.cell(S.L, x, y);
    const fits = TT.ORDER.filter(q => S.L.tray[q] && remaining(q) > 0 && TT.canPlace(S.L,x,y,q));
    if (fits.length === 1) p = fits[0];
    else if (!fits.length) { if (c && (c.t === 'land' || c.t === 'water')) toast('No pieces left for that spot.'); else sfx.tick(); return; }
    else { toast('Pick a piece from the tray first.'); nudgeTray(); return; }
  }
  if (place(x, y, p)) { S.selected = p; refresh(); }
}

// Pointer input on the island: tap places or turns, long press removes, drag orbits, pinch zooms.
const touches = new Map();
let gesture = null;
$('view').addEventListener('pointerdown', e => {
  sfx.unlock();
  $('view').setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { const [a, b] = [...touches.values()]; gesture = { pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom }; return; }
  gesture = { x0: e.clientX, y0: e.clientY, yaw: view.yaw, moved: false, t: performance.now(), cell: view.pickCell(e.clientX, e.clientY) };
  const g = gesture;
  g.timer = setTimeout(() => {
    if (!g.moved && g.cell && S.layout[TT.key(g.cell.x, g.cell.y)] && !S.running) { g.long = true; removeAt(g.cell.x, g.cell.y); }
  }, 450);
});
$('view').addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.pinch) {
    const [a, b] = [...touches.values()]; if (!b) return;
    view.zoom = Math.min(1.6, Math.max(0.75, gesture.zoom * Math.hypot(a.x - b.x, a.y - b.y) / gesture.pinch));
    view.updateCamera(); return;
  }
  const dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
  if (!gesture.moved && Math.hypot(dx, dy) > 9) { gesture.moved = true; clearTimeout(gesture.timer); }
  if (gesture.moved) { view.yaw = Math.max(-0.8, Math.min(0.8, gesture.yaw - dx * 0.006)); view.updateCamera(); }
});
function endPointer(e) {
  touches.delete(e.pointerId);
  if (!gesture) return;
  const g = gesture;
  if (g.pinch) { if (!touches.size) gesture = null; return; }
  clearTimeout(g.timer);
  if (!g.moved && !g.long && g.cell && e.type === 'pointerup') tapCell(g.cell.x, g.cell.y);
  gesture = null;
}
$('view').addEventListener('pointerup', endPointer);
$('view').addEventListener('pointercancel', endPointer);
$('view').addEventListener('wheel', e => { e.preventDefault(); view.zoom = Math.min(1.6, Math.max(0.75, view.zoom * (e.deltaY > 0 ? 0.93 : 1.07))); view.updateCamera(); }, { passive: false });

// Drag a piece from the tray onto the island (a tap just selects it).
let drag = null;
function trayDown(e, p) {
  e.preventDefault(); sfx.unlock();
  if (S.running || drag) return;
  drag = { p, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
  window.addEventListener('pointermove', trayMove);
  window.addEventListener('pointerup', trayUp);
  window.addEventListener('pointercancel', trayUp);
}
function trayMove(e) {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 10) { drag.moved = true; S.erase = false; S.selected = drag.p; refresh(); }
  if (!drag.moved) return;
  const c = view.pickCell(e.clientX, e.clientY);
  if (c && !S.layout[TT.key(c.x, c.y)]) {
    const ok = TT.canPlace(S.L, c.x, c.y, drag.p) && remaining(drag.p) > 0;
    view.setGhostPiece(c.x, c.y, drag.p, ok ? TT.bestRotation(S.L, S.layout, c.x, c.y, drag.p) : 0, ok);
  } else view.setGhostPiece(0, 0, null);
}
function trayUp(e) {
  if (!drag || drag.id !== e.pointerId) return;
  window.removeEventListener('pointermove', trayMove);
  window.removeEventListener('pointerup', trayUp);
  window.removeEventListener('pointercancel', trayUp);
  view.setGhostPiece(0, 0, null);
  const drop = drag;
  drag = null;
  if (e.type === 'pointercancel' || S.running) return;
  // WebView may coalesce the last move before release.
  if (drop.moved || Math.hypot(e.clientX - drop.x0, e.clientY - drop.y0) > 10) {
    const c = view.pickCell(e.clientX, e.clientY);
    if (c && !S.layout[TT.key(c.x, c.y)]) place(c.x, c.y, drop.p);
  } else {
    S.erase = false;
    S.selected = S.selected === drop.p ? null : drop.p;
    if (remaining(drop.p) <= 0) { toast('All used. Tap a placed piece to turn it, or hold to lift it.'); }
    sfx.tick(); refresh();
  }
}

// ---------------------------------------------------------------- tools
$('erase').addEventListener('click', () => { S.erase = !S.erase; if (S.erase) S.selected = null; sfx.tick(); refresh(); if (S.erase) toast('Tap a piece to lift it back into the tray.'); });
$('clear').addEventListener('click', () => {
  if (S.running || !placedCount()) return;
  resetRunState();
  S.lastLayout = Object.assign({}, S.layout);
  S.layout = {}; view.setLayout(S.layout); view.setHint(null); sfx.lift(); refresh();
});
$('hint').addEventListener('click', () => {
  if (S.running || save.hints <= 0) return;
  if (!S.solution) S.solution = TT.solve(S.L).best;
  const best = S.solution; if (!best) return;
  // First cell along the best route that is wrong or empty.
  const L = S.L, trace = TT.tracePath(L, best);
  for (const st of trace.steps) {
    if (st.kind !== 'piece') continue;
    const k = TT.key(st.x, st.y), have = S.layout[k], want = best[k];
    if (!want) continue;
    if (!have || have.p !== want.p || have.r !== want.r) {
      // A wrong piece elsewhere could block it; lift anything sitting where the hint goes.
      view.setHint({ x: st.x, y: st.y, p: want.p, r: want.r });
      save.hints--; persist(); refresh();
      toast(have ? 'This spot needs a different piece.' : `Try a ${TT.PIECES[want.p].name.toLowerCase()} here.`, 2600);
      return;
    }
  }
  toast('Your track matches the best route. Pull the lever!');
});
$('music').addEventListener('click', () => {
  save.music = save.music === false;
  sfx.setMusic(save.music); persist(); showOptions();
  if (save.music) sfx.unlock();
});
$('sound').addEventListener('click', () => {
  save.sound = !save.sound; sfx.setEnabled(save.sound); persist();
  showOptions();
  if (save.sound) {sfx.unlock(); sfx.tick();}
});
$('order').addEventListener('click', () => $('order').classList.add('tucked'));
$('back').addEventListener('click', () => { resetRunState(); showLevels(); });

// ---------------------------------------------------------------- run
$('go').addEventListener('click', () => {
  sfx.unlock();
  if (S.running || S.finished) { resetRunState(); refresh(); return; }
  go();
});
function go() {
  const res = TT.simulate(S.L, S.layout, { record: true });
  S.run = res; S.running = true; S.finished = false; S.playT = 0; S.evIndex = 0; S.chuffT = 0;
  S.lastLayout = Object.assign({}, S.layout);
  view.clearFx(); view.derailed = null; view.setTrain(S.L);
  runControls(true);
  S.follow = save.follow!==false && params.get('follow') !== '0' && view.zoom === 1 &&
    !motion.matches;
  view.runPath = res.path;
  view.showLoads(S.L.pickups.length ? new Array(S.L.wagons).fill(0) : new Array(S.L.wagons).fill(S.L.per));
  view.setPreview(null); view.setHint(null);
  $('order').classList.add('tucked');
  $('go').classList.add('pulled'); $('go').classList.remove('ready'); $('go-label').textContent = 'Stop';
  sfx.setRunning(true);
  sfx.bell(); buzz(20);
}
function wagonForces(frame) {
  const cargo = TT.CARGO[S.L.cargo], out = [];
  for (let i = 0; i < S.L.wagons; i++) {
    const p = TT.sampleAt(S.run.path, frame.s - (i + 1) * TT.PHYS.gap);
    const v2 = frame.v * frame.v;
    out.push(Math.max(Math.abs(TT.sideForce(p,frame.v)) / cargo.side, v2 * Math.abs(p.dip) / cargo.jolt));
  }
  return out;
}
function stepRun(dt) {
  const r = S.run, frames = r.frames;
  const before = S.playT;
  S.playT += dt;
  if (before < .35 && S.playT >= .35) sfx.whistle();
  const i = Math.min(frames.length - 1, Math.floor(S.playT / TT.DT));
  const f = frames[i];
  const forces = wagonForces(f);
  view.poseTrain(r.path, f.s, f.v, null, forces);
  const engine = TT.sampleAt(r.path, f.s);
  const cell = TT.cell(S.L, Math.round(engine.x), Math.round(engine.z));
  sfx.motion(f.v * (S.fast ? 2 : 1), cell?.t === 'water', !!engine.air,
    forces.some((force,j) => f.loads[j] > 0 && force > .73));
  if (S.follow) view.followRun(S.playT,dt);
  view.showLoads(f.loads);
  S.chuffT -= dt;
  if (S.chuffT <= 0 && view.engine.visible) { S.chuffT = 0.42 / Math.max(0.6, f.v); sfx.chuff(f.v); view.puff(Math.min(1, f.v / 2.4)); }
  while (S.evIndex < r.events.length && r.events[S.evIndex].t <= S.playT) {
    const ev = r.events[S.evIndex++];
    if (ev.kind === 'spill') {
      sfx.spill(ev.why === 'jolt' && ['honey','pottery'].includes(S.L.cargo));
      view.spill(ev, S.L.cargo, S.L); view.mark(ev.x, ev.y, ev.z, '#ffb020'); buzz(25);
    }
    else if (ev.kind === 'pickup') { sfx.clack(1.4); setTimeout(() => { if (S.run === r) sfx.clack(1.6); }, 90); }
    else if (ev.kind === 'derail') {
      sfx.bump(); view.derail(ev);
      view.mark(ev.x, ev.y, ev.z, '#ff5a4a'); buzz(60);
    }
  }
  if (i >= frames.length - 1 && S.evIndex >= r.events.length) finish();
}
function finish() {
  sfx.setRunning(false);
  S.running = false; S.finished = true;
  const r = S.run, L = S.L;
  const prev = save.stars[S.def.id] || 0;
  const delay = r.ok ? 500 : 1400;
  if (r.ok) { sfx.win(r.stars.count); save.stars[S.def.id] = Math.max(prev, r.stars.count); persist(); renderGoal(); }
  else setTimeout(() => { if (S.run === r) sfx.fail(); }, 600);
  runControls(false);
  $('go').setAttribute('aria-label','Reset train');
  $('go-label').textContent = 'Reset';
  const before = view.reward;
  view.reward = earned();
  const reward = view.reward.tier > before.tier ? view.reward.label : null;
  setTimeout(() => { if (S.run === r) showResult(r, reward); }, delay);
  void L;
}
const WHY = {
  landing: 'The spring needs a straight landing in line with the pad.',
  backwards: 'Approach the spring from the coil side.',
  gate: 'Cross the green plate before the striped gate.',
  slow: 'The speed bridge needs a faster approach. Put the downhill ramp closer.',
  broken: 'The cracked planks share one support. Cross only one.',
  gap: 'The track ran out. A red ring shows where the next piece is missing.',
  step: 'That piece is at the wrong height. A ramp sits on the low ground and climbs one step.',
  wrongway: "A piece doesn't join up. Tap it to turn it.",
  off: 'The train rolled off the edge of the island!',
  loop: 'The track runs back into itself.',
  dockside: 'The train has to come into the dock from the open side, not the buffer.',
  tipped: 'Too fast! The whole train tipped over.',
  stuck: 'The train got stuck.'
};
function showResult(r, reward) {
  const L = S.L, cargo = TT.CARGO[L.cargo];
  const lines = $('res-lines'); lines.innerHTML = '';
  const add = (on, text) => { const li = document.createElement('li'); li.className = on ? 'on' : ''; li.textContent = text; lines.appendChild(li); };
  if (r.ok) {
    $('res-title').textContent = r.stars.delivered ? (r.stars.count === 3 ? 'Perfect delivery!' : 'Delivered!') : 'Not enough arrived';
    add(r.stars.delivered, `Delivered ${r.delivered} of ${L.total} ${cargo.plural} (need ${L.need})`);
    add(r.stars.intact, r.stars.intact ? 'Every crate arrived safely' : `${L.total - r.delivered} fell off on the way`);
    add(r.stars.par, `Every crate with par ${L.par} pieces or fewer (you used ${r.placed})`);
    const spills = r.events.filter(e => e.kind === 'spill');
    let why = '';
    if (spills.length) {
      const jolt = spills.some(e => e.why === 'jolt');
      why = jolt && L.cargo==='pottery' ? 'The pots cracked on the drop. Try a higher route.'
        : spills.some(e=>TT.cell(L,Math.round(e.x),Math.round(e.z))?.feature?.kind==='wind') ?
          'The wind pushed the load off the bend. Try straight track beside the flag.'
        : jolt ? 'Honey jars cracked where the track dropped twice in a row. Add a flat piece between drops.'
        : 'Cargo slid off on a bend. Fast bends right after a downhill are too much. Give it a straight first.';
    } else if (!r.stars.par) why = `Can you do it with ${L.par} pieces?`;
    if (reward) add(true, 'You earned '+reward+'!');
    $('res-why').textContent = why;
    $('res-next').hidden = !r.stars.delivered;
    $('res-next').innerHTML = S.index===LEVELS.length-1 ? icon('levels')+'Map' : 'Next'+icon('next');
    $('res-retry').textContent = r.stars.count === 3 ? 'Play again' : 'Keep building';
  } else {
    $('res-title').textContent = r.why === 'tipped' ? 'Whoops!' : 'Not quite!';
    add(false, `${cargo.plural[0].toUpperCase() + cargo.plural.slice(1)} didn't reach the dock`);
    $('res-why').textContent = WHY[r.why] || 'Try again.';
    $('res-next').hidden = true;
    $('res-retry').textContent = 'Fix the track';
  }
  const stars = [...$('res-stars').children];
  stars.forEach(s => s.classList.remove('show', 'on'));
  stars.forEach((s, i) => {
    const earned = r.ok && i < r.stars.count;
    if (earned) s.classList.add('on');
    setTimeout(() => {
      if (S.run !== r) return;
      s.classList.add('show');
      if (earned) sfx.stamp(i);
    }, 120 + i * 180);
  });
  const lost = r.events.some(e=>e.kind==='spill');
  const stamp = !r.ok ? 'Off the rails' : r.stars.intact ? 'Every crate home!' : lost ? 'Splash!' : 'At the dock';
  $('stamp').innerHTML = icon(r.ok && r.stars.intact?'star':!r.ok?'retry':'B')+stamp;
  $('stamp').classList.toggle('perfect',!!r.stars?.intact);
  sheet('result');
  ($('res-next').hidden ? $('res-retry') : $('res-next')).focus({preventScroll:true});
}
$('res-retry').addEventListener('click', () => { sheet(null); resetRunState(); refresh(); });
$('res-next').addEventListener('click', () => { sheet(null); resetRunState(); if (S.index===LEVELS.length-1) showLevels(); else loadLevel(S.index+1); });

// ---------------------------------------------------------------- level select
function showLevels() {
  const grid = $('level-grid'); grid.innerHTML = '';
  const offset=window.TT_REGION?.offset || 0;
  let next = -1;
  LEVELS.forEach((d, i) => {
    const b = document.createElement('button'), n = save.stars[d.id] || 0, open = unlocked(i);
    if (open && !n && next < 0) next = i;
    b.className = 'lvl' + (i === next ? ' next' : '');
    b.disabled = !open;
    const [x,y] = stops[i];
    b.style.left = x+'%'; b.style.top = y+'%';
    b.innerHTML = `${offset+i + 1}<span class="s">${[0, 1, 2].map(k => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
    if (!open) b.innerHTML = icon('lock')+'<small>'+(offset+i+1)+'</small>';
    b.setAttribute('aria-label', `Level ${offset+i + 1}, ${d.name}${open ? `, ${n} stars` : ', locked'}`);
    b.addEventListener('click', () => { sfx.unlock(); sfx.tick(); loadLevel(i); });
    grid.appendChild(b);
  });
  sheet('levels');
  const i = next<0 ? S.index : next;
  const stars = totalStars();
  const tier = Math.floor(stars/5);
  $('score').textContent = stars+' / '+LEVELS.length*3;
  $('destination').textContent = (offset+i+1)+' · '+LEVELS[i].name;
  $('prize').textContent = tier>=6 ? 'Golden engine earned' :
    'Next at '+(tier+1)*5+' stars · '+rewards((tier+1)*5,i).label.replace(/^the /,'');
  $('action').textContent = next<0 ? 'Replay' : stars ? 'Continue' : 'Start';
  $('depart').onclick = () => {sfx.unlock(); sfx.tick(); loadLevel(i);};
  const ocean = $('ocean');
  ocean.scrollTop = grid.children[i].offsetTop-ocean.clientHeight*.62;
  $('order').classList.add('tucked');
}

// ---------------------------------------------------------------- frame
function insets() {
  const top = $('top').getBoundingClientRect().bottom + 6;
  const bottom = window.innerHeight - $('tray-wrap').getBoundingClientRect().top;
  view.setViewInsets(document.body.classList.contains('hide-ui') ? 0 : top, document.body.classList.contains('hide-ui') ? 0 : bottom);
}
window.addEventListener('resize', () => { view.resize(); insets(); });
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!$('levels').hidden || $('settings').open) {
    frame.prev = now;
    requestAnimationFrame(frame);
    return;
  }
  if (S.running) stepRun(Math.min(0.1, (now - (frame.prev || now)) / 1000) * (S.fast ? 2 : 1));
  frame.prev = now;
  view.update(dt, !S.running && !S.finished && !document.hidden);
  view.render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- debug hooks
window.TTDebug = {
  state: S, view, save,
  load: n => loadLevel(n - 1),
  fill: () => { S.layout = Object.assign({}, TT.solve(S.L).best || {}); view.setLayout(S.layout); refresh(); },
  go: () => go(),
  stepTo: t => { while (S.running && S.playT < t) stepRun(1 / 60); },
  levels: showLevels
};
if (params.get('ui') === '0') document.body.classList.add('hide-ui');
if (params.has('tilt')) view.tiltShift = params.get('tilt') !== '0';
if (params.get('train') !== '0' && params.get('baked') !== '0') {
  loadTrain().then(stock => {
    view.pendingStock = stock;
    if (!S.running && !S.finished) view.placeTrainAtStart();
  }).catch(error => console.warn('Using procedural train',error));
}
const startLevel = params.has('level') ? Math.max(0, Math.min(LEVELS.length - 1, +params.get('level') - 1)) : null;
loadLevel(startLevel == null ? 0 : startLevel);
if (params.has('yaw')) { view.yaw = +params.get('yaw'); view.updateCamera(); }
if (params.has('solve')) window.TTDebug.fill();
if (startLevel == null) showLevels();
if (params.has('run')) { go(); if (params.has('t')) window.TTDebug.stepTo(+params.get('t')); }
requestAnimationFrame(frame);
