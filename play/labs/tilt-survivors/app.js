// Tilt Survivors page: menus, Drag and Tilt input, the fixed-step loop,
// hit-stop, sound, vibration and saved bests.
// ?bot=1 lets the test bot play (for screenshots and quick checks).
import { Renderer } from "./render3d.js";

const TS = window.TiltSurvivors;
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const BOT = query.get("bot") === "1";
const DEV = query.get("dev") === "1";   // ?dev=1: frame rate, level, crumb speed and crowd on screen

// ════ Save ════════════════════════════════════════════════════════
const SAVE_KEY = "sp_tiltsurvivors_v1";
function blankSave() {
  return { v: 1, control: "drag", controlChosen: false, difficulty: "standard", bests: {}, mute: false, reduceMotion: false, sens: 1, invert: false, calib: null, runs: 0 };
}
const save = (() => {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === 1) return Object.assign(blankSave(), d); } catch (e) { /* fresh */ }
  const d = blankSave();
  d.reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return d;
})();
// Tilt is the game's name, so phones with a motion sensor start on Tilt.
// Drag stays one tap away; desktops start on Drag. A player's own pick sticks.
if (!save.controlChosen) {
  const phone = matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window;
  save.control = phone ? "tilt" : "drag";
}
// Bests are kept per control and difficulty: Drag is easier, so they never share a board.
for (const k of ["cozy", "standard"]) if (save.bests[k]) { save.bests["drag:" + k] ??= save.bests[k]; delete save.bests[k]; }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }

// ════ Sound ═══════════════════════════════════════════════════════
// Synthesized placeholders until phase 2 audio lands. Every sound has a voice
// cap, so ten kills in one frame never stack into a roar.
const Sound = (() => {
  let ctx = null, sfx = null, noise = null;
  const playing = {};
  const caps = { pop: 4, blast: 2, tray: 2, hit: 1, mult: 1, dash: 2, soda: 1 };
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    sfx = ctx.createGain(); sfx.gain.value = 0.5; sfx.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function voice(name, len) {
    if (!ctx || save.mute) return false;
    const now = ctx.currentTime;
    playing[name] = (playing[name] || []).filter((t) => t > now);
    if (playing[name].length >= (caps[name] || 2)) return false;
    playing[name].push(now + len);
    return true;
  }
  function tone(type, f0, f1, len, vol) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(len, freq, vol, q = 1) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t); s.stop(t + len);
  }
  return {
    init,
    resume() { if (ctx && ctx.state === "suspended") ctx.resume(); },
    pop() { if (voice("pop", 0.08)) { tone("triangle", 700 + Math.random() * 500, 260, 0.08, 0.18); } },
    blast() { if (voice("blast", 0.5)) { hiss(0.5, 300, 0.9, 0.6); tone("sine", 140, 40, 0.4, 0.6); } },
    tray() { if (voice("tray", 0.2)) { tone("square", 440, 990, 0.15, 0.12); } },
    hit() { if (voice("hit", 0.4)) { tone("sawtooth", 420, 90, 0.35, 0.25); } },
    shield() { if (voice("hit", 0.3)) { tone("sine", 900, 300, 0.3, 0.3); } },
    mult() { if (voice("mult", 0.25)) { tone("sine", 660, 1320, 0.2, 0.18); } },
    dash() { if (voice("dash", 0.2)) { hiss(0.18, 2400, 0.25, 2); } },
    soda() { if (voice("soda", 0.5)) { hiss(0.5, 3200, 0.35, 0.8); } }
  };
})();

function buzz(ms) { if (navigator.vibrate && !BOT) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }

// ════ Tilt ════════════════════════════════════════════════════════
// Device orientation gives the same angles on Android and iOS. Calibrate
// stores how the player holds the phone, and tilt is measured from there.
const Tilt = {
  beta: null, gamma: null, listening: false, seen: false, keys: { x: 0, y: 0 },
  start() {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener("deviceorientation", (e) => {
      if (e.beta == null || e.gamma == null) return;
      this.beta = e.beta; this.gamma = e.gamma; this.seen = true;
    });
  },
  async permission() {
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === "function") {
      try { return (await D.requestPermission()) === "granted"; } catch (e) { return false; }
    }
    return true;
  },
  calibrate() {
    if (!this.seen) return false;
    save.calib = { beta: this.beta, gamma: this.gamma };
    persist();
    return true;
  },
  read() {
    // Keyboard arrows stand in for tilt on a desktop.
    if (this.keys.x || this.keys.y) return { x: this.keys.x, y: this.keys.y };
    if (!this.seen || !save.calib) return { x: 0, y: 0 };
    const max = 22 / save.sens, dead = 2;
    const shape = (deg) => { const a = Math.abs(deg); return a < dead ? 0 : Math.sign(deg) * Math.min(1, (a - dead) / (max - dead)); };
    let dg = this.gamma - save.calib.gamma, db = this.beta - save.calib.beta;
    if (db > 180) db -= 360; if (db < -180) db += 360;
    return { x: shape(dg), y: shape(-db) * (save.invert ? -1 : 1) };
  }
};
const keyMap = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["y", 1], ArrowDown: ["y", -1], a: ["x", -1], d: ["x", 1], w: ["y", 1], s: ["y", -1] };
const held = new Set();
function syncKeys() {
  Tilt.keys.x = 0; Tilt.keys.y = 0;
  for (const k of held) { const m = keyMap[k]; if (m) Tilt.keys[m[0]] += m[1]; }
}
window.addEventListener("keydown", (e) => {
  if (keyMap[e.key]) { held.add(e.key); syncKeys(); if (state === "play") e.preventDefault(); }
  if ((e.key === "Escape" || e.key === "p") && state === "play") pause();
});
window.addEventListener("keyup", (e) => { held.delete(e.key); syncKeys(); });

// ════ Drag ════════════════════════════════════════════════════════
// Relative drag: the hero moves by how far the finger moves, from wherever it
// touches down. Lifting the finger leaves the hero where it was heading.
const Drag = { id: null, sx: 0, sy: 0, ax: 0, ay: 0, tx: null, ty: null, gain: 1.3 };
const canvas = $("view");
canvas.addEventListener("pointerdown", (e) => {
  Sound.init(); Sound.resume();
  if (state !== "play" || Drag.id !== null) return;
  Drag.id = e.pointerId; Drag.sx = e.clientX; Drag.sy = e.clientY;
  Drag.ax = game.player.x; Drag.ay = game.player.y;
  Drag.tx = Drag.ax; Drag.ty = Drag.ay;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== Drag.id) return;
  const ppu = renderer.pxPerUnit() / Drag.gain;
  const rx = Drag.ax + (e.clientX - Drag.sx) / ppu, ry = Drag.ay - (e.clientY - Drag.sy) / ppu;
  const { w, h } = TS.ARENA, r = game.player.r;
  const cx = Math.min(w - r, Math.max(r, rx)), cy = Math.min(h - r, Math.max(r, ry));
  // Pushing past a wall moves the anchor, so turning back responds at once.
  if (cx !== rx) Drag.sx += (rx - cx) * ppu;
  if (cy !== ry) Drag.sy -= (ry - cy) * ppu;
  Drag.tx = cx; Drag.ty = cy;
});
const endDrag = (e) => { if (e.pointerId === Drag.id) Drag.id = null; };
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

// ════ Game loop ═══════════════════════════════════════════════════
const renderer = new Renderer(canvas);
window.addEventListener("resize", () => renderer.resize());
let game = TS.createGame({ seed: 1, difficulty: save.difficulty });
let state = "menu";            // menu | calibrate | play | paused | over
let acc = 0, last = performance.now(), hitStop = 0;

function input() {
  if (BOT) return TS.botInput(game, 1);
  if (save.control === "tilt") { const t = Tilt.read(); return { kind: "tilt", x: t.x, y: t.y }; }
  if (Drag.tx == null) return null;
  return { kind: "steer", tx: Drag.tx, ty: Drag.ty };
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === "play") {
    if (hitStop > 0) hitStop -= dt;
    else {
      acc += dt;
      let steps = 0;
      const events = [];
      while (acc >= TS.DT && steps < 5) {
        game.step(input());
        for (const e of game.events) events.push(e);
        acc -= TS.DT; steps++;
        if (game.status !== "playing") break;
      }
      if (steps === 5) acc = 0;
      if (DEV) devLine();
      if (events.length) react(events);
    }
    hud();
  } else if (state === "calibrate") {
    meter();
  }
  renderer.render(game, dt, { reduceMotion: save.reduceMotion, alpha: state === "play" && hitStop <= 0 ? Math.min(1, acc / TS.DT) : 1 });
  if (DEV) devFps(dt);
  tickPops(dt);
  requestAnimationFrame(frame);
}

function react(events) {
  renderer.handle(events, save.reduceMotion);
  let pops = 0;
  for (const e of events) {
    switch (e.type) {
      case "kill":
        Sound.pop();
        if (pops++ < 6) pop(e.x, e.y, "+" + e.pts);
        break;
      case "tray":
        Sound.tray();
        toast(TS.TRAYS[e.kind].name + "!", e.kind);
        break;
      case "blast": case "implode":
        Sound.blast(); buzz(25);
        if (!save.reduceMotion) hitStop = Math.max(hitStop, 0.045);
        break;
      case "soda": Sound.soda(); break;
      case "dash": Sound.dash(); break;
      case "mult":
        Sound.mult(); toast("Graze x" + e.mult + "!");
        $("mult").classList.add("up"); setTimeout(() => $("mult").classList.remove("up"), 200);
        break;
      case "shield":
        Sound.shield(); buzz(40); toast("Lucky shield popped!");
        if (!save.reduceMotion) hitStop = 0.08;
        break;
      case "hit":
        Sound.hit(); buzz(80);
        if (!save.reduceMotion) hitStop = 0.1;
        if (e.hearts > 0) toast(e.hearts === 1 ? "Last heart!" : e.hearts + " hearts left");
        break;
      case "level":
        if (e.level > 1) toast(`Level ${e.level}: ${e.text}`, "level");
        break;
      case "chain":
        toast(`Chain ${e.n}! +${e.bonus}`);
        break;
      case "ring":
        Sound.dash();
        break;
      case "over":
        setTimeout(gameOver, 700);
        break;
    }
  }
}

// ════ HUD, toasts and pops ════════════════════════════════════════
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
let lastHud = "";
function hud() {
  const g = game;
  const key = `${Math.floor(g.score)}|${Math.floor(g.time)}|${g.hearts}|${g.shield}|${g.mult}|${g.graze.toFixed(2)}`;
  if (key === lastHud) return;
  lastHud = key;
  $("score").textContent = Math.floor(g.score).toLocaleString();
  $("clock").textContent = `${mmss(g.time)} · Level ${g.level}`;
  $("mult").textContent = "x" + g.mult;
  $("graze-fill").style.width = (g.mult >= 5 ? 100 : (g.graze % 1) * 100) + "%";
  let h = "";
  for (let i = 0; i < g.maxHearts; i++) h += `<span class="${i < g.hearts ? "" : "gone"}">♥</span>`;
  if (g.shield) h += `<span class="shield" title="Lucky shield">◆</span>`;
  $("hearts").innerHTML = h;
  $("hearts").setAttribute("aria-label", `${g.hearts} of ${g.maxHearts} hearts${g.shield ? ", shield up" : ""}`);
}

let toastTimer = 0;
function toast(text, kind = "") {
  const t = $("toast");
  t.textContent = text; t.className = "toast on " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast"; }, 1100);
}

function coach(text, ms = 3500) {
  const c = $("coach");
  c.textContent = text; c.classList.add("on");
  setTimeout(() => c.classList.remove("on"), ms);
}

const popPool = Array.from({ length: 24 }, () => { const s = document.createElement("span"); $("pops").appendChild(s); return { el: s, t: 1, life: 0.7, x: 0, y: 0 }; });
let popNext = 0;
function pop(x, y, text) {
  const p = popPool[popNext]; popNext = (popNext + 1) % popPool.length;
  const s = renderer.project(x, y);
  p.x = s.x; p.y = s.y; p.t = 0; p.el.textContent = text;
}
function tickPops(dt) {
  for (const p of popPool) {
    if (p.t >= p.life) { if (p.el.style.opacity !== "0") p.el.style.opacity = "0"; continue; }
    p.t += dt;
    const k = p.t / p.life;
    p.el.style.opacity = String(1 - k * k);
    p.el.style.transform = `translate(${p.x - 14}px, ${p.y - 30 - k * 36}px)`;
  }
}

// ════ Screens ═════════════════════════════════════════════════════
const veil = $("veil"), sheet = $("sheet");
function show(html) { sheet.innerHTML = html; veil.classList.remove("off"); const b = sheet.querySelector(".primary"); if (b) b.focus({ preventScroll: true }); }
function hide() { veil.classList.add("off"); }

const boardKey = (control, diff) => `${control}:${diff}`;
function bestFor(control, diff) { return save.bests[boardKey(control, diff)] || null; }
let runControl = save.control;

function menu() {
  state = "menu";
  $("hud").hidden = true;
  const best = bestFor(save.control, save.difficulty);
  const seg = (name, value, label, sub) =>
    `<button type="button" data-${name}="${value}" aria-pressed="${save[name] === value}">${label}<small>${sub}</small></button>`;
  show(`
    <p class="kicker">SnackPack Studios prototype</p>
    <h1 id="sheet-title">Tilt Survivors</h1>
    <p>The crumbs escaped the Bistro. Weave through them and smash snack trays to clear the table.</p>
    <div class="choose"><span>Controls</span><div class="seg">
      ${seg("control", "drag", "Drag", "Thumb anywhere")}
      ${seg("control", "tilt", "Tilt", "Calibrate first")}
    </div></div>
    <div class="choose"><span>Difficulty</span><div class="seg">
      ${seg("difficulty", "cozy", "Cozy", "3 hearts")}
      ${seg("difficulty", "standard", "Standard", "1 heart + shield")}
    </div></div>
    <button type="button" class="btn primary" id="play">Play</button>
    <p class="note">${best ? `${save.control === "tilt" ? "Tilt" : "Drag"} best ${Math.floor(best.score).toLocaleString()} · ${mmss(best.time)}` : "Graze close to crumbs to raise your multiplier."}</p>
    <div class="toggles">
      <button type="button" id="mute">${save.mute ? "Sound off" : "Sound on"}</button>
      <button type="button" id="motion">${save.reduceMotion ? "Reduce motion on" : "Reduce motion off"}</button>
      ${save.control === "tilt" ? `<button type="button" id="sens">Tilt sensitivity ${save.sens.toFixed(2).replace(/0$/, "")}x</button><button type="button" id="invert">${save.invert ? "Invert on" : "Invert off"}</button>` : ""}
    </div>`);
  sheet.querySelectorAll("[data-control]").forEach((b) => b.onclick = () => { save.control = b.dataset.control; save.controlChosen = true; persist(); menu(); });
  sheet.querySelectorAll("[data-difficulty]").forEach((b) => b.onclick = () => { save.difficulty = b.dataset.difficulty; persist(); menu(); });
  $("play").onclick = () => { Sound.init(); Sound.resume(); save.control === "tilt" && !BOT ? calibrateScreen(start) : start(); };
  $("mute").onclick = () => { save.mute = !save.mute; persist(); menu(); };
  $("motion").onclick = () => { save.reduceMotion = !save.reduceMotion; persist(); menu(); };
  if ($("sens")) $("sens").onclick = () => { const s = [0.75, 1, 1.25, 1.5]; save.sens = s[(s.indexOf(save.sens) + 1) % s.length]; persist(); menu(); };
  if ($("invert")) $("invert").onclick = () => { save.invert = !save.invert; persist(); menu(); };
}

async function calibrateScreen(then) {
  const prev = state;
  state = "calibrate";
  const ok = await Tilt.permission();
  Tilt.start();
  show(`
    <h2 id="sheet-title">Calibrate tilt</h2>
    <p>Hold your phone the way you want to play: upright, lying back or flat on a table. Then tap Calibrate.</p>
    <div class="tilt-meter" aria-hidden="true"><i id="dot"></i></div>
    <button type="button" class="btn primary" id="cal">Calibrate</button>
    <p class="note" id="cal-note">${ok ? "" : "Motion access was not allowed. Use Drag, or allow motion in your browser settings."}</p>
    <button type="button" class="btn" id="cal-back">${prev === "paused" ? "Back" : "Use Drag instead"}</button>`);
  $("cal").onclick = () => {
    if (Tilt.calibrate()) { hide(); then(); return; }
    // No sensor (a desktop): arrow keys still work, so let the player go on.
    if (!save.calib) save.calib = { beta: 0, gamma: 0 };
    $("cal-note").textContent = "No tilt sensor found. Arrow keys work here. Tap again to play.";
    $("cal").onclick = () => { hide(); then(); };
  };
  $("cal-back").onclick = () => {
    if (prev === "paused") { state = "paused"; pause(); return; }
    save.control = "drag"; persist(); hide(); start();
  };
}

function meter() {
  const dot = $("dot");
  if (!dot) return;
  const live = Tilt.seen ? { x: Math.max(-1, Math.min(1, Tilt.gamma / 30)), y: Math.max(-1, Math.min(1, (Tilt.beta - 45) / 45)) } : { x: 0, y: 0 };
  dot.style.transform = `translate(${live.x * 46}px, ${live.y * 46}px)`;
}

function start() {
  hide();
  game = TS.createGame({ seed: (Date.now() & 0x7fffffff) || 1, difficulty: save.difficulty });
  Drag.id = null; Drag.tx = null; Drag.ty = null;
  acc = 0; hitStop = 0; lastHud = "";
  state = "play";
  $("hud").hidden = false;
  runControl = BOT ? "bot" : save.control;
  save.runs++; persist();
  if (!BOT && save.runs <= 3) {
    coach(save.control === "tilt" ? "Tilt to steer. Touch snack trays to clear crumbs." : "Drag anywhere to steer. Touch snack trays to clear crumbs.");
    setTimeout(() => state === "play" && coach("Brush past crumbs without touching to build your Graze multiplier."), 6000);
  }
}

function pause() {
  if (state !== "play" && state !== "paused") return;
  state = "paused";
  Drag.id = null;
  show(`
    <h2 id="sheet-title">Paused</h2>
    <div class="stats"><div><b>${Math.floor(game.score).toLocaleString()}</b><small>Score</small></div><div><b>${mmss(game.time)}</b><small>Time</small></div></div>
    <button type="button" class="btn primary" id="resume">Resume</button>
    ${save.control === "tilt" ? `<button type="button" class="btn" id="recal">Recalibrate tilt</button>` : ""}
    <button type="button" class="btn" id="quit">Quit to menu</button>`);
  $("resume").onclick = () => { hide(); last = performance.now(); state = "play"; };
  if ($("recal")) $("recal").onclick = () => calibrateScreen(() => { last = performance.now(); state = "play"; });
  $("quit").onclick = menu;
}
$("pause").onclick = pause;
document.addEventListener("visibilitychange", () => { if (document.hidden && state === "play" && !BOT) pause(); });

function gameOver() {
  if (state !== "play") return;
  state = "over";
  if (BOT) { setTimeout(start, 1500); return; }
  const g = game, prev = bestFor(runControl, g.difficulty);
  const isBest = !prev || g.score > prev.score;
  if (isBest) { save.bests[boardKey(runControl, g.difficulty)] = { score: Math.floor(g.score), time: Math.floor(g.time), level: g.level }; persist(); }
  show(`
    <p class="kicker">${runControl === "tilt" ? "Tilt" : "Drag"} · ${TS.DIFFICULTY[g.difficulty].name}</p>
    <h2 id="sheet-title">${isBest ? "New best!" : "Table's full!"}</h2>
    <div class="stats">
      <div><b>${Math.floor(g.score).toLocaleString()}</b><small>Score</small></div>
      <div><b>${mmss(g.time)}</b><small>Survived</small></div>
      <div><b>${g.kills}</b><small>Crumbs cleared</small></div>
      <div><b>x${g.bestMult}</b><small>Best graze</small></div>
      <div><b>${g.level}</b><small>Level reached</small></div>
      <div><b>${Math.max(g.bestChain, g.chain)}</b><small>Best chain</small></div>
    </div>
    <p class="note">${isBest ? "" : `Best ${Math.floor(prev.score).toLocaleString()} · ${mmss(prev.time)}`}</p>
    <button type="button" class="btn primary" id="again">Play again</button>
    <button type="button" class="btn" id="tomenu">Menu</button>`);
  $("again").onclick = () => save.control === "tilt" && !save.calib ? calibrateScreen(start) : start();
  $("tomenu").onclick = menu;
}

if (BOT) start(); else menu();
requestAnimationFrame(frame);
// For dev scripts and quick checks in the console.
window.__ts = { get game() { return game; }, get state() { return state; }, renderer, save };

// ════ Dev overlay (?dev=1) ════════════════════════════════════════
let devEl = null, fpsAcc = 0, fpsN = 0, fpsShown = 0;
function devFps(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; devLine(); }
}
function devLine() {
  if (!devEl) { devEl = document.createElement("div"); devEl.className = "dev"; document.body.appendChild(devEl); }
  const g = game, st = g.stats;
  devEl.textContent = `${fpsShown} fps · Lv ${g.level} · crumbs ${g.crumbs.length}/${st.cap} · speed ${st.rollSpeed.toFixed(2)} · spawn ${st.gap.toFixed(2)}s · trays ${g.trays.length}`;
}
