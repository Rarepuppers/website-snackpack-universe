/**
 * app.js -- input, loop, HUD and menus for the phase 0 prototype.
 *
 * Controls are two phases, never both at once:
 *   AIM  (ball in the launcher): drag anywhere to aim, let go to drop.
 *   SHOT (ball live):            left/right half = flipper, swipe up = nudge.
 * A gesture belongs to the phase it STARTED in, so a finger still holding a
 * flipper when the ball drains can never fire the next shot by accident.
 */

import { createWorld, advance, drainEvents, tracePath, nudge, popLit, LAUNCH } from './engine.js';
import { createRun, takeShot, applyEvents, beginRush, useNudge } from './rules.js';
import { STAGES, stageById } from './stages.js';
import { createRenderer } from './render3d.js';
import { createAudio, haptic } from './audio.js';

const qs = new URLSearchParams(location.search);
const SPEED = Math.max(1, Math.min(8, Number(qs.get('speed')) || 1)); // QA only: run the sim faster
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const R = createRenderer(canvas, { quality: qs.get('q') || 'high' });
const audio = createAudio();

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

const KEY = 'pp_progress_v1';
const progress = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const save = () => localStorage.setItem(KEY, JSON.stringify(progress));
const unlocked = (i) => qs.has('all') || i === 0 || (progress[STAGES[i - 1].id]?.stars || 0) > 0;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const S = {
  screen: 'menu',
  stage: STAGES[0],
  world: null,
  run: null,
  aim: 0,
  guide: null,
  guideDirty: true,
  aiming: false,
  keys: { left: false, right: false },
  pointers: new Map(), // id -> { kind: 'aim'|'flip', side, x0, y0, t0, nudged }
  timeScale: 1,
  hitStop: 0,
  slowmo: null,        // { t, x, y } during the last-gold moment
  resultShown: false,
  frames: [],
};

function input() {
  const flip = { left: S.keys.left, right: S.keys.right };
  for (const p of S.pointers.values()) if (p.kind === 'flip' && !p.nudged) flip[p.side] = true;
  return flip;
}

// ---------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------

function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

function renderMenu() {
  const ol = $('stages');
  ol.innerHTML = '';
  STAGES.forEach((st, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    const pr = progress[st.id];
    b.className = st.boss ? 'boss' : '';
    b.disabled = !unlocked(i);
    b.innerHTML = `<b>${st.n}</b><small>${st.name}</small><span class="st">${starText(pr?.stars || 0)}</span>`;
    b.addEventListener('click', () => { audio.unlock(); startStage(st); });
    li.append(b);
    ol.append(li);
  });
  $('sound').textContent = audio.muted ? 'Sound off' : 'Sound on';
}

function show(id, on = true) { $(id).hidden = !on; }

function goMenu() {
  S.screen = 'menu';
  show('menu'); show('paused', false); show('result', false); show('hud', false);
  $('touch-hint').hidden = true;
  renderMenu();
}

$('sound').addEventListener('click', () => { audio.unlock(); audio.toggle(); renderMenu(); });
$('pause').addEventListener('click', () => { if (S.screen === 'play') { S.screen = 'paused'; show('paused'); } });
$('resume').addEventListener('click', () => { S.screen = 'play'; show('paused', false); });
$('restart').addEventListener('click', () => startStage(S.stage));
$('quit').addEventListener('click', goMenu);
$('retry').addEventListener('click', () => startStage(S.stage));
$('to-menu').addEventListener('click', goMenu);
$('next').addEventListener('click', () => {
  const i = STAGES.indexOf(S.stage);
  if (i < STAGES.length - 1 && unlocked(i + 1)) startStage(STAGES[i + 1]); else goMenu();
});

// ---------------------------------------------------------------------------
// Stage flow
// ---------------------------------------------------------------------------

let hintTimer = 0;
function hint(text, ms = 3200) {
  const el = $('hint');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('show'), ms);
}

let bannerTimer = 0;
function banner(html, ms = 1200) {
  const el = $('banner');
  el.innerHTML = html;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function startStage(stage) {
  S.stage = stage;
  S.world = createWorld(stage, (Date.now() & 0xffff) + 1);
  S.run = createRun(stage);
  S.aim = 0;
  S.guideDirty = true;
  S.timeScale = 1;
  S.slowmo = null;
  S.resultShown = false;
  S.pointers.clear();
  R.buildStage(S.world, stage);
  R.setZoom(0);
  S.screen = 'play';
  show('menu', false); show('paused', false); show('result', false); show('hud');
  $('stage-name').textContent = `${stage.n} · ${stage.name}`;
  hint(stage.hint, 4200);
  updateHud(true);
}

function shoot() {
  if (!S.run || S.screen !== 'play') return;
  if (takeShot(S.run, S.world, S.aim)) {
    audio.fire();
    haptic('flip');
    $('touch-hint').hidden = (progress._shots || 0) > 12;
    progress._shots = (progress._shots || 0) + 1;
  }
}

function doNudge(dx) {
  const w = S.world;
  if (!S.run || !w || S.screen !== 'play' || w.phase !== 'shot') return;
  if (!useNudge(S.run)) { hint('No nudges left for this ball', 1400); return; }
  nudge(w, dx * 0.7, -1);
  R.nudgeCam(dx, -1);
  audio.nudge();
  haptic('nudge');
}

function finishStage() {
  const run = S.run;
  S.resultShown = true;
  const won = run.outcome === 'won';
  const prev = progress[S.stage.id] || { stars: 0, best: 0 };
  if (won) {
    progress[S.stage.id] = { stars: Math.max(prev.stars, run.stars), best: Math.max(prev.best, run.score) };
    save();
  }
  setTimeout(() => {
    if (S.screen !== 'play') return;
    S.screen = 'result';
    $('result-kicker').textContent = `Bakery Hills · ${S.stage.n}`;
    $('result-title').textContent = won ? (S.stage.boss ? 'Oven conquered!' : 'Fresh out of the oven!') : 'Out of balls';
    $('result-stars').innerHTML = [0, 1, 2].map((i) => (i < run.stars ? '<b>★</b>' : '☆')).join('');
    $('result-score').textContent = `${run.score.toLocaleString()} points${won && run.score > prev.best && prev.best ? ' · new best' : ''}`;
    $('star-rules').innerHTML = [
      ['Light every gold peg', won],
      [`Score ${S.stage.target.toLocaleString()}`, won && run.score >= S.stage.target],
      ['Finish with 2+ balls left', won && run.balls >= 2],
    ].map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${t}</li>`).join('');
    const i = STAGES.indexOf(S.stage);
    $('next').hidden = !won || i >= STAGES.length - 1;
    show('result');
  }, won ? 900 : 700);
}

// ---------------------------------------------------------------------------
// Effects from rules
// ---------------------------------------------------------------------------

function floater(x, y, text, cls = '') {
  const p = R.boardToScreen(x, y, 0.3);
  const el = document.createElement('span');
  el.textContent = text;
  el.className = cls;
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  $('floaters').append(el);
  setTimeout(() => el.remove(), 950);
}

function handleFx(fx) {
  const w = S.world;
  for (const f of fx) {
    switch (f.type) {
      case 'peg': {
        R.flash(f.id);
        audio.peg(f.chain, f.kind);
        haptic(f.kind === 'gold' ? 'gold' : 'peg');
        floater(f.x, f.y, `+${f.pts}`, f.kind === 'gold' ? 'gold' : '');
        break;
      }
      case 'crack': audio.crack(); R.burst(f.x, f.y, 0xb86a3c, 8); floater(f.x, f.y, 'crack!'); break;
      case 'bumper':
        audio.bumper(); haptic('bumper'); R.kickBumper(f.id);
        if (S.run.shotHits >= 5) S.hitStop = 0.025;
        break;
      case 'flip': audio.flip(); haptic('flip'); break;
      case 'saves-out': if (!w.rush) hint('No flips left for this ball', 1600); break;
      case 'pop': {
        f.ids.forEach((id, i) => {
          const p = w.pegs[id];
          setTimeout(() => R.burst(p.x, p.y, p.kind === 'gold' ? 0xf2b630 : p.kind === 'green' ? 0x7fcf8a : 0x5f9fd8, p.kind === 'gold' ? 12 : 6), i * 30);
          audio.pop(i);
        });
        break;
      }
      case 'mult':
        audio.mult(f.mult);
        $('mult').classList.add('bump');
        setTimeout(() => $('mult').classList.remove('bump'), 220);
        banner(`×${f.mult}<small>Score multiplier</small>`, 900);
        break;
      case 'combo': banner(`Crumb Combo!<small>+${f.pts}</small>`, 900); break;
      case 'power':
        audio.power(); R.burst(f.x, f.y, 0x7fcf8a, 16, 1.4); banner(`${f.name}!<small>Mabel splits the ball</small>`, 900);
        break;
      case 'free-ball': audio.freeBall(); banner('Free ball!', 1000); break;
      case 'miss': hint('Missed every peg. Aim for the gold!'); break;
      case 'drain': audio.drain(); break;
      case 'last-gold':
        audio.lastGold(); haptic('rush');
        S.slowmo = { t: 0, x: f.x, y: f.y };
        banner('Last gold peg!', 1300);
        break;
      case 'basket':
        audio.basket(f.value); haptic('basket'); R.burst(f.x, 860, 0xffd35a, 40, 1.8); R.shake(0.7);
        banner(`×${f.value}<small>Snack Rush basket</small>`, 1400);
        break;
      case 'rush-bonus': break;
      case 'finish':
        if (f.outcome === 'won') popLit(w, 'finale'); else audio.lose();
        finishStage();
        break;
      default: break;
    }
  }
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

const hudCache = {};
function updateHud(force) {
  const run = S.run;
  if (!run) return;
  const set = (k, v, fn) => { if (force || hudCache[k] !== v) { hudCache[k] = v; fn(v); } };
  set('score', run.score, (v) => { $('score').textContent = v.toLocaleString(); });
  set('mult', run.mult, (v) => { $('mult').textContent = `×${v}`; });
  const total = S.stage.balls + run.freeBallsEarned;
  set('balls', `${run.balls}/${total}`, () => {
    $('balls').innerHTML = Array.from({ length: Math.min(total, 10) }, (_, i) => `<i class="${i < run.balls ? '' : 'spent'}"></i>`).join('');
  });
  set('gold', `${run.goldDone}/${run.goldTotal}`, () => {
    $('gold').textContent = `${run.goldTotal - run.goldDone}`;
    $('gold-bar').style.width = `${(100 * run.goldDone) / run.goldTotal}%`;
  });
  set('flips', `${run.savesLeft}/${run.nudgesLeft}/${S.world.flippersDown}`, () => {
    const live = S.world.phase === 'shot' && !S.world.rush;
    $('flips').innerHTML = Array.from({ length: run.saves }, (_, i) => `<i class="${live && i >= run.savesLeft ? 'spent' : ''}"></i>`).join('')
      + `<span class="nudge">Nudge ${run.nudgesLeft}</span>`;
  });
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

function aimAt(cx, cy) {
  const p = R.screenToBoard(cx, cy);
  if (!p) return;
  const a = Math.atan2(p.x - LAUNCH.x, Math.max(1, p.y - LAUNCH.y));
  const clamped = Math.max(LAUNCH.minAngle, Math.min(LAUNCH.maxAngle, a));
  if (Math.abs(clamped - S.aim) > 0.002) { S.aim = clamped; S.guideDirty = true; }
}

canvas.addEventListener('pointerdown', (e) => {
  if (S.screen !== 'play') return;
  audio.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  const w = S.world;
  if (w.phase === 'aim' && !S.slowmo) {
    S.pointers.set(e.pointerId, { kind: 'aim', x0: e.clientX, y0: e.clientY, t0: performance.now() });
    S.aiming = true;
    aimAt(e.clientX, e.clientY);
  } else {
    const side = e.clientX < innerWidth / 2 ? 'left' : 'right';
    S.pointers.set(e.pointerId, { kind: 'flip', side, x0: e.clientX, y0: e.clientY, t0: performance.now(), nudged: false });
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = S.pointers.get(e.pointerId);
  if (!p) return;
  if (p.kind === 'aim') aimAt(e.clientX, e.clientY);
  else if (!p.nudged && p.y0 - e.clientY > 46 && performance.now() - p.t0 < 350) {
    p.nudged = true;
    doNudge(Math.max(-1, Math.min(1, (e.clientX - p.x0) / 60)));
  }
});

function endPointer(e) {
  const p = S.pointers.get(e.pointerId);
  if (!p) return;
  S.pointers.delete(e.pointerId);
  if (p.kind === 'aim') {
    S.aiming = false;
    if (e.type === 'pointerup' && S.world.phase === 'aim') shoot();
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

const LEFT_KEYS = ['ArrowLeft', 'KeyZ', 'ShiftLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyM', 'ShiftRight', 'KeyL', 'Slash'];
addEventListener('keydown', (e) => {
  if (S.screen !== 'play' || e.repeat) {
    if (e.code === 'Escape' && S.screen === 'paused') $('resume').click();
    return;
  }
  audio.unlock();
  const aimPhase = S.world.phase === 'aim';
  if (LEFT_KEYS.includes(e.code)) { if (aimPhase) S.aimKey = -1; else S.keys.left = true; e.preventDefault(); }
  if (RIGHT_KEYS.includes(e.code)) { if (aimPhase) S.aimKey = 1; else S.keys.right = true; e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'Enter') && aimPhase) { shoot(); e.preventDefault(); }
  if ((e.code === 'ArrowUp' || e.code === 'Space') && !aimPhase) { doNudge(0); e.preventDefault(); }
  if (e.code === 'Escape' || e.code === 'KeyP') $('pause').click();
});
addEventListener('keyup', (e) => {
  if (LEFT_KEYS.includes(e.code)) { S.keys.left = false; if (S.aimKey === -1) S.aimKey = 0; }
  if (RIGHT_KEYS.includes(e.code)) { S.keys.right = false; if (S.aimKey === 1) S.aimKey = 0; }
});

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------

function fitView() { R.fit(innerWidth, innerHeight); }
addEventListener('resize', fitView);
fitView();

let last = performance.now();
let fpsAcc = 0;
let fpsN = 0;
const showFps = qs.has('fps');
$('fps').hidden = !showFps;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  const realDt = (now - last) / 1000;
  last = now;
  S.frames.push(realDt);
  if (S.frames.length > 600) S.frames.shift();
  if (showFps) {
    fpsAcc += dt; fpsN += 1;
    if (fpsAcc > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; }
  }

  const w = S.world;
  if (w && (S.screen === 'play' || S.screen === 'result')) {
    if (S.screen === 'play') {
      // Keyboard aiming.
      if (S.aimKey && w.phase === 'aim') {
        S.aim = Math.max(LAUNCH.minAngle, Math.min(LAUNCH.maxAngle, S.aim + S.aimKey * dt * 0.9));
        S.guideDirty = true;
      }

      // The last gold peg: slow motion and a push-in, then the Snack Rush.
      if (S.slowmo) {
        S.slowmo.t += dt;
        const k = S.slowmo.t;
        S.timeScale = 0.16;
        R.zoomTo(S.slowmo.x, S.slowmo.y, Math.min(1, k * 2.2) * (k < 1.15 ? 1 : Math.max(0, 1 - (k - 1.15) * 3)));
        if (k > 1.15 && !S.run.rushStarted) {
          beginRush(S.run, w);
          audio.rush(); haptic('rush');
          banner('Snack Rush!<small>Nudge into the ×5 basket</small>', 1600);
        }
        if (k > 1.5) { S.slowmo = null; S.timeScale = 1; R.setZoom(0); }
      }

      if (S.hitStop > 0) S.hitStop -= dt;
      else advance(w, input(), dt * SPEED, S.timeScale);

      const fx = applyEvents(S.run, w, drainEvents(w));
      if (fx.length) handleFx(fx);
      updateHud();

      if (w.phase === 'aim' && S.guideDirty) {
        S.guide = tracePath(w, S.aim);
        S.guideDirty = false;
      }
      if (w.phase !== 'aim') S.guideDirty = true;
      w.aim = S.aim;
      $('touch-hint').hidden = w.phase !== 'shot' || (progress._shots || 0) > 12;
    }
    R.render(w, dt, { aim: S.aim, guide: w.phase === 'aim' && !S.run.outcome ? S.guide : null });
  } else if (w) {
    R.render(w, 0, { aim: S.aim });
  } else {
    // Menu backdrop: an attract layout of stage 1.
    S.world = createWorld(STAGES[0], 1);
    R.buildStage(S.world, STAGES[0]);
  }
  requestAnimationFrame(frame);
}

renderMenu();
if (qs.get('stage')) startStage(stageById(qs.get('stage')));
requestAnimationFrame(frame);

// Test and QA hooks (shots.mjs, Pixel fps reads).
window.__pp = {
  S, R, STAGES, startStage, shoot,
  aim(a) { S.aim = a; S.guideDirty = true; },
  hold(side, on) { S.keys[side] = on; },
  nudge: doNudge,
  frames: () => S.frames.slice(),
  // QA bot aim: the guide path that passes the most idle gold pegs.
  bestAim() {
    const w = S.world;
    let best = 0;
    let bestS = -1;
    for (let i = 0; i <= 30; i += 1) {
      const a = LAUNCH.minAngle + ((LAUNCH.maxAngle - LAUNCH.minAngle) * i) / 30;
      const { pts } = tracePath(w, a, { afterHits: 3, maxTime: 1.8 });
      let sc = Math.random() * 0.5;
      for (const p of w.pegs) if (p.state === 'idle' && pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 24)) sc += p.kind === 'gold' ? 10 : 1;
      if (sc > bestS) { bestS = sc; best = a; }
    }
    return best;
  },
  state: () => ({ screen: S.screen, phase: S.world?.phase, rush: S.world?.rush, outcome: S.run?.outcome, score: S.run?.score, balls: S.run?.balls, gold: S.run ? S.run.goldTotal - S.run.goldDone : null }),
};
