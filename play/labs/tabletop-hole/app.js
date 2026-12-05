// Tabletop Hole phase 0: menus, one-thumb stick, HUD, results, save and settings.
// URL options: ?level=1..3 starts that level, ?bot=careful|expert|lazy plays it
// for you, ?all=1 unlocks every level, ?fps=1 shows the frame meter,
// ?perf=1 = fps meter plus frame timings in window.__th.perf (dev/perf.mjs).
import { View, autoTier } from "./render3d.js";

const TH = window.TabletopHole;
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const SAVE_KEY = "th_proto_v1";

// ---------- save ----------
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.v === 1) return s;
  } catch { /* fresh save */ }
  return { v: 1, rules: TH.RULES_VERSION, stars: {}, best: {}, plays: 0, settings: { sound: true, vibe: true, gfx: "auto", fps: false } };
}
const save = load();
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }

// ---------- sound (synthesised, no files) ----------
let ac = null, lastPop = 0;
// Browsers only allow sound and vibration after the player has tapped.
const tapped = () => (navigator.userActivation ? navigator.userActivation.hasBeenActive : true);
function audio() {
  if (!save.settings.sound || !tapped()) return null;
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
function tone(freq, dur, type = "sine", gain = 0.12, slide = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  // Smaller props pop higher; big ones thunk.
  pop(size) { const now = performance.now(); if (now - lastPop < 35) return; lastPop = now; tone(900 - Math.min(1, size) * 620 + Math.random() * 60, 0.09, "sine", 0.1, 0.55); },
  big() { tone(160, 0.3, "triangle", 0.2, 0.5); },
  tier() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.1), i * 60)); },
  frenzy() { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.1, "square", 0.05), i * 45)); },
  soda() { tone(1400, 0.25, "sawtooth", 0.05, 0.2); tone(300, 0.2, "triangle", 0.12, 0.4); },
  golden() { [988, 1319, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.22, "sine", 0.1), i * 90)); },
  end(win) { (win ? [523, 659, 784, 1047] : [392, 330, 262]).forEach((f, i) => setTimeout(() => tone(f, 0.25, "triangle", 0.12), i * 120)); }
};
let lastBuzz = 0;
function buzz(ms) {
  if (!save.settings.vibe || !navigator.vibrate || !tapped()) return;
  const now = performance.now();
  if (now - lastBuzz < 70 && !Array.isArray(ms)) return;
  lastBuzz = now;
  try { navigator.vibrate(ms); } catch { /* not allowed */ }
}

// ---------- view ----------
const tierSetting = () => Q.get("gfx") || (save.settings.gfx === "auto" ? autoTier() : save.settings.gfx);
const view = new View($("view"), tierSetting());
let game = null, bot = null, botMem = {}, botRand = TH.rng(7);
let acc = 0, last = performance.now(), paused = true, levelIndex = 0, ended = false;
const perf = [], perfSeconds = Number(Q.get("perf")) || 20;
// ?perf=N: after N seconds of play, freeze a frame-time summary on screen.
function summarise() {
  const f = perf.slice(30), dts = f.map((x) => x.dt).sort((a, b) => a - b), ms = f.map((x) => x.ms).sort((a, b) => a - b);
  const at = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  const mean = dts.reduce((a, b) => a + b, 0) / dts.length;
  const s = { frames: f.length, fps: 1000 / mean, low1: 1000 / at(dts, 0.99), over20: f.filter((x) => x.dt > 20).length / f.length,
    mainMedian: at(ms, 0.5), mainP95: at(ms, 0.95), alive: game.props.filter((p) => p.alive).length, total: game.props.length, tier: view.tier,
    calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles,
    ua: navigator.userAgent, size: innerWidth + "x" + innerHeight + "@" + devicePixelRatio };
  window.__th.perfSummary = s;
  $("fps").dataset.summary = `avg ${s.fps.toFixed(1)} fps · 1% low ${s.low1.toFixed(0)} · ${(s.over20 * 100).toFixed(1)}% >20ms\nmain ${s.mainMedian.toFixed(1)}/${s.mainP95.toFixed(1)} ms · ${s.alive}/${s.total} props · ${s.tier}`;
  console.log("perf", JSON.stringify(s));
}
window.__th = { TH, view, perf, get game() { return game; }, start: (i) => start(i) };

// A quiet table behind the menu.
game = TH.createGame({ level: 0 });
view.build(game);

// ---------- input: drag anywhere, keyboard on desktop ----------
const stick = { on: false, ox: 0, oy: 0, x: 0, y: 0, id: null };
const R = 56;
const canvas = $("view");
canvas.addEventListener("pointerdown", (e) => {
  if (paused) return;
  stick.on = true; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
  canvas.setPointerCapture(e.pointerId);
  const el = $("stick"); el.style.left = e.clientX + "px"; el.style.top = e.clientY + "px"; el.classList.add("on");
  audio();
});
canvas.addEventListener("pointermove", (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  // A relative stick: if the finger runs past the ring, the ring follows it.
  if (d > R) { stick.ox += dx * (1 - R / d); stick.oy += dy * (1 - R / d); dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; }
  stick.x = dx / R; stick.y = dy / R;
  const el = $("stick"); el.style.left = stick.ox + "px"; el.style.top = stick.oy + "px";
  el.firstElementChild.style.transform = `translate(${dx * 0.6}px, ${dy * 0.6}px)`;
});
const release = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.x = stick.y = 0; $("stick").classList.remove("on"); };
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
const keys = new Set();
addEventListener("keydown", (e) => { keys.add(e.key.toLowerCase()); if (e.key === "Escape" && !paused) pause(); });
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
function input() {
  if (bot) return TH.botInput(game, bot, botRand, botMem);
  let x = stick.x, y = stick.y;
  if (keys.has("arrowleft") || keys.has("a")) x -= 1;
  if (keys.has("arrowright") || keys.has("d")) x += 1;
  if (keys.has("arrowup") || keys.has("w")) y -= 1;
  if (keys.has("arrowdown") || keys.has("s")) y += 1;
  // A small dead zone, then a curve so small moves stay precise.
  const len = Math.hypot(x, y);
  if (len < 0.12) return { x: 0, y: 0 };
  const k = Math.min(1, (len - 0.12) / 0.88) ** 1.2 / len;
  return { x: x * k, y: y * k };
}

// ---------- HUD ----------
let toastTimer = 0;
function toast(text, cls = "") {
  const t = $("toast");
  t.textContent = text; t.className = "toast on " + cls;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 1500);
}
function hud() {
  const L = game.level, left = Math.ceil(game.left);
  $("clock").textContent = left;
  $("clock").classList.toggle("low", left <= 10);
  const f = Math.min(1, game.mass / L.target);
  $("bar").style.width = (f * 100).toFixed(1) + "%";
  $("bar").classList.toggle("done", f >= 1);
  $("goal-text").textContent = game.targetAt != null ? "Target reached!" : `Eat ${Math.round(f * 100)}% · par ${L.par} s`;
  const nm = game.nextMass(), cur = game.tierMass();
  $("size-label").textContent = "Size " + (game.hole.tier + 1);
  $("sizefill").style.width = nm == null ? "100%" : Math.min(100, ((game.mass - cur) / (nm - cur)) * 100).toFixed(1) + "%";
  $("gold-chip").classList.toggle("got", game.golden);
  $("frenzy").classList.toggle("on", game.frenzy > 0);
  $("frenzy-fill").style.width = Math.min(100, (game.frenzy / 4) * 100) + "%";
}

function onEvents(events) {
  view.fx(events);
  for (const e of events) {
    if (e.type === "swallow") {
      if (e.size > 0.75 || e.mass > 2) { sfx.big(); buzz(18); } else { sfx.pop(e.size); buzz(6); }
    } else if (e.type === "tier") { sfx.tier(); buzz(25); toast("Size up!"); }
    else if (e.type === "frenzy") { sfx.frenzy(); buzz([10, 30, 10]); }
    else if (e.type === "soda") { sfx.soda(); buzz([30, 40, 30]); toast("Fizz! The soda burst"); }
    else if (e.type === "golden") { sfx.golden(); buzz([15, 30, 15]); toast("Golden Croissant!", "gold"); }
    else if (e.type === "target") { toast("Target reached! Keep eating"); }
    else if (e.type === "stage") { toast("Zoom out! The counter sits in a model of Bakery Hills"); buzz([20, 40, 60]); }
    else if (e.type === "end") finish(e.result);
  }
}

// ---------- loop ----------
let fpsFrames = 0, fpsT = performance.now(), fpsShow = 0, slowFor = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t0 = performance.now();
  if (!paused) {
    acc += dt;
    let n = 0;
    while (game.status === "playing" && acc >= TH.STEP && n < 6) { game.step(input()); acc -= TH.STEP; n++; onEvents(game.drain()); }
    if (n === 6) acc = 0;
    onEvents(game.drain());
    if (!ended) hud();
  }
  view.frame(game, dt);
  if (Q.has("perf") && !paused && game.status === "playing") {
    perf.push({ ms: performance.now() - t0, dt: dt * 1000 });
    if (!window.__th.perfSummary && game.time >= perfSeconds) summarise();
  }
  fpsFrames++;
  if (now - fpsT >= 1000) {
    fpsShow = (fpsFrames * 1000) / (now - fpsT);
    fpsFrames = 0; fpsT = now;
    if (save.settings.fps || Q.has("fps") || Q.has("perf")) {
      const alive = game.props.filter((p) => p.alive).length;
      $("fps").hidden = false;
      $("fps").textContent = `${fpsShow.toFixed(0)} fps · ${view.tier}\n${alive}/${game.props.length} props` + ($("fps").dataset.summary ? "\n" + $("fps").dataset.summary : "");
    } else $("fps").hidden = true;
    // Auto graphics: step down a tier if a level runs slow for 4 seconds.
    if (save.settings.gfx === "auto" && !Q.get("gfx") && !paused) {
      slowFor = fpsShow < 48 ? slowFor + 1 : 0;
      if (slowFor >= 4 && view.tier !== "low") { view.setTier(view.tier === "high" ? "mid" : "low"); slowFor = 0; }
    }
  }
}
requestAnimationFrame(frame);

// ---------- sheets ----------
const veil = $("veil"), sheet = $("sheet");
function show(html) { sheet.innerHTML = html; veil.classList.add("on"); $("hud").hidden = true; $("sizebar").hidden = true; $("frenzy").classList.remove("on"); }
function hide() { veil.classList.remove("on"); }
const stars = (n, max = 3) => Array.from({ length: max }, (_, i) => `<span class="${i < n ? "" : "off"}">★</span>`).join("");
const unlocked = (i) => Q.has("all") || i === 0 || (save.stars[TH.LEVELS[i - 1].id] || 0) >= 1;

function home() {
  paused = true; bot = null;
  const cards = TH.LEVELS.map((L, i) => {
    const open = unlocked(i), s = save.stars[L.id] || 0;
    return `<button class="btn level" data-level="${i}" ${open ? "" : "disabled"}>
      <span>${i + 1}. ${L.name}<small>${open ? (save.best[L.id] ? "Best " + Math.round(save.best[L.id] / L.target * 100) + "%" : L.time + " s") : "Earn a star on level " + i + " to open"}</small></span>
      <span class="stars">${stars(s)}</span></button>`;
  }).join("");
  show(`<span class="tag">Prototype</span>
    <h1 id="sheet-title">Tabletop Hole<small>Eat It All</small></h1>
    <p class="host">World 1 · Bakery Hills, hosted by Mabel Crumb</p>
    <div class="stack">${cards}
      <button class="btn" id="settings">Settings</button></div>
    <p class="how">Drag anywhere to move the hole. Swallow what fits, grow, and reach the target before time runs out.</p>`);
  sheet.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => start(Number(b.dataset.level))));
  $("settings").addEventListener("click", settings);
}

function settings() {
  const s = save.settings;
  const seg = (key, opts) => `<span class="seg" data-key="${key}">${opts.map(([v, label]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? "on" : ""}">${label}</button>`).join("")}</span>`;
  show(`<h2 id="sheet-title">Settings</h2>
    <div class="row">Sound ${seg("sound", [[true, "On"], [false, "Off"]])}</div>
    <div class="row">Vibration ${seg("vibe", [[true, "On"], [false, "Off"]])}</div>
    <div class="row">Graphics ${seg("gfx", [["auto", "Auto"], ["low", "Low"], ["mid", "Mid"], ["high", "High"]])}</div>
    <div class="row">Frame meter ${seg("fps", [[true, "On"], [false, "Off"]])}</div>
    <p class="how">Graphics now: ${view.tier}. Auto picks from your device and steps down if a level runs slow.</p>
    <div class="stack"><button class="btn primary" id="done">Done</button></div>`);
  sheet.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    const key = b.parentElement.dataset.key, raw = b.dataset.v;
    s[key] = raw === "true" ? true : raw === "false" ? false : raw;
    store();
    if (key === "gfx") view.setTier(tierSetting());
    if (key === "vibe" && s.vibe) buzz(20);
    settings();
  }));
  $("done").addEventListener("click", home);
}

function start(i) {
  levelIndex = i;
  const L = TH.LEVELS[i];
  game = TH.createGame({ level: i });
  view.build(game);
  ended = false; acc = 0; botMem = {}; botRand = TH.rng(save.plays * 31 + 7);
  stick.on = false; stick.x = stick.y = 0;
  $("lvlname").textContent = L.name;
  $("parmark").style.left = "100%";
  save.plays++; store();
  show(`<span class="tag">Level ${i + 1}</span><h2 id="sheet-title">${L.name}</h2>
    <p class="host">${L.host}: "${L.line}"</p>
    <ul class="checks"><li>Eat ${L.target >= 100 ? "the town" : "the counter"} to the target in ${L.time} s</li><li>Reach it within ${L.par} s</li><li>Find the Golden Croissant</li></ul>
    <div class="stack"><button class="btn primary" id="go">Start</button><button class="btn" id="back">Back</button></div>`);
  $("go").addEventListener("click", () => { hide(); $("hud").hidden = false; $("sizebar").hidden = false; paused = false; last = performance.now(); hud(); audio(); });
  $("back").addEventListener("click", home);
  if (Q.get("bot")) { bot = Q.get("bot"); $("go").click(); }
}

function pause() {
  if (paused || ended) return;
  paused = true;
  show(`<h2 id="sheet-title">Paused</h2><p>${game.level.name} · ${Math.ceil(game.left)} s left</p>
    <div class="stack"><button class="btn primary" id="resume">Resume</button><button class="btn" id="restart">Restart</button><button class="btn" id="quit">Levels</button></div>`);
  $("resume").addEventListener("click", () => { hide(); $("hud").hidden = false; $("sizebar").hidden = false; paused = false; last = performance.now(); });
  $("restart").addEventListener("click", () => start(levelIndex));
  $("quit").addEventListener("click", home);
}
$("pause").addEventListener("click", pause);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

function finish(r) {
  ended = true; paused = true;
  const L = game.level, prev = save.stars[L.id] || 0;
  save.stars[L.id] = Math.max(prev, r.stars);
  save.best[L.id] = Math.max(save.best[L.id] || 0, r.mass);
  save.rules = TH.RULES_VERSION;
  store();
  sfx.end(r.stars > 0);
  buzz(r.stars > 0 ? [20, 40, 20, 40, 60] : 60);
  const next = levelIndex + 1 < TH.LEVELS.length && unlocked(levelIndex + 1);
  const headline = r.finale ? "You ate Bakery Hills!" : r.stars === 0 ? "Not quite!" : r.cleared >= 0.999 ? "Counter cleared!" : "Time!";
  setTimeout(() => {
    show(`<h2 id="sheet-title">${headline}</h2>
      <div class="big-stars">${[0, 1, 2].map((k) => `<span class="${k < r.stars ? "on" : ""}">★</span>`).join("")}</div>
      <ul class="checks"><li class="${r.targetAt != null ? "ok" : ""}">Target ${Math.round(Math.min(1, r.mass / r.target) * 100)}%</li>
        <li class="${r.targetAt != null && r.targetAt <= r.par ? "ok" : ""}">Within par (${r.targetAt != null ? r.targetAt.toFixed(1) + " s of " : ""}${r.par} s)</li>
        <li class="${r.golden ? "ok" : ""}">Golden Croissant</li></ul>
      <p class="stats">Ate ${r.eaten} of ${r.total} things · size ${r.tier + 1} · ${r.frenzies} frenz${r.frenzies === 1 ? "y" : "ies"}${prev < r.stars && prev > 0 ? " · new best!" : ""}</p>
      <p class="how">Swallowed things drop into Crumb Cellar, under the bakery.</p>
      <div class="stack">${next ? `<button class="btn primary" id="next">Next level</button>` : ""}
        <button class="btn ${next ? "" : "primary"}" id="again">Play again</button><button class="btn" id="menu">Levels</button></div>`);
    $("again").addEventListener("click", () => start(levelIndex));
    $("menu").addEventListener("click", home);
    if (next) $("next").addEventListener("click", () => start(levelIndex + 1));
  }, r.finale ? 1400 : 700);
}

const want = Number(Q.get("level"));
if (want >= 1 && want <= TH.LEVELS.length) start(want - 1);
else home();
