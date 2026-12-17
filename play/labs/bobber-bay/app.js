/* Bobber Bay phase 0: game flow, input, sheets, saves, sound and haptics.
 * Rules live in engine.js (window.BobberBay); drawing lives in render3d.js. */
import { createRenderer } from "./render3d.js";

const BB = window.BobberBay;
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const SAVE_KEY = "bobberbay_save_v1";
const BOWL_SIZE = 5;

/* ---------- save ---------- */
function freshSave() { return { v: 1, pearls: 0, up: { line: 0, hook: 0 }, guide: {}, relics: {}, bowl: [], casts: 0, sound: true, buzz: true }; }
let save;
try { save = Object.assign(freshSave(), JSON.parse(localStorage.getItem(SAVE_KEY) || "null") || {}); } catch { save = freshSave(); }
if (params.has("fresh")) save = freshSave();
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }

/* ---------- sound (tiny synth, no files) ---------- */
let ac = null;
function audio() { if (!ac && save.sound) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } } return ac; }
function tone(f0, f1, dur, type = "sine", vol = 0.12, delay = 0) {
  const a = audio(); if (!a || !save.sound) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 900) {
  const a = audio(); if (!a || !save.sound) return;
  const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  n.buffer = b; n.connect(f).connect(g).connect(a.destination); n.start();
}
const sfx = {
  whoosh: () => noise(0.35, 0.08, 2400),
  plop: () => { tone(420, 90, 0.18, "sine", 0.2); noise(0.25, 0.12, 700); },
  catch: (i) => tone(520 + i * 90, 900 + i * 120, 0.12, "triangle", 0.14),
  snag: () => { tone(180, 70, 0.25, "square", 0.08); },
  bonk: () => tone(240, 120, 0.15, "square", 0.07),
  bubble: () => tone(700, 1500, 0.08, "sine", 0.08),
  relic: () => [0, 0.08, 0.16, 0.24].forEach((d, i) => tone(660 * [1, 1.25, 1.5, 2][i], 660 * [1, 1.25, 1.5, 2][i], 0.18, "triangle", 0.1, d)),
  surface: () => { noise(0.4, 0.14, 1200); tone(300, 600, 0.2, "sine", 0.08); },
  tick: () => tone(1800, 1600, 0.02, "square", 0.015),
  tap: () => tone(900, 700, 0.05, "sine", 0.05)
};
function buzz(ms) { if (save.buzz && navigator.vibrate) navigator.vibrate(ms); }

/* ---------- renderer ---------- */
const canvas = $("#view");
const R = createRenderer(canvas, { quality: params.get("q") || "high" });
R.resize(); addEventListener("resize", () => R.resize());

/* ---------- state ---------- */
let mode = "dock";       // dock | meter | flying | fishing | results | bowl
let g = null, input = null, acc = 0, meterT = 0, power = 0, flyT = 0, doneT = 0, evIndex = 0, tickT = 0;
const view = {
  mode: "dock", g: null, hookX: 2.3, hookY: 0.4, hookD: 0, bobberX: 2.3, bobberY: 3.6,
  lerpX: (f) => f.px == null ? f.x : f.px + (f.x - f.px) * acc / BB.STEP,
  lerpD: (f) => f.pd == null ? f.d : f.pd + (f.d - f.pd) * acc / BB.STEP
};
const debug = { auto: params.has("auto"), skill: 1 };

function show(el, on) { el.hidden = !on; }
function toast(html, cls = "", ms = 1400) {
  const t = $("#toast"); t.innerHTML = html; t.className = "toast show " + cls;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = "toast " + cls; }, ms);
}
function refreshHud() {
  $("#pearl-count").textContent = save.pearls;
  $("#guide-count").textContent = `${Object.keys(save.guide).length}/${BB.SPECIES.length}`;
  $("#bowl-count").textContent = `${save.bowl.length}/${BOWL_SIZE}`;
  const canBuy = ["line", "hook"].some((k) => { const c = BB.upgradeCost(save.up, k); return c != null && c <= save.pearls; });
  show($("#gear-dot"), canBuy);
}
function setMode(m) {
  mode = m; view.mode = m === "fishing" || m === "flying" ? "fishing" : m;
  show($("#dock-ui"), m === "dock");
  show($("#meter"), m === "meter");
  show($("#depth-pill"), m === "fishing" || m === "flying");
  show($("#slots"), m === "fishing");
  show($("#reel-now"), false);
  show($("#bowl-ui"), m === "bowl");
  show($("#drag-hint"), false);
  if (m !== "bowl") document.body.classList.remove("relax");
  refreshHud();
}

/* ---------- casting ---------- */
function beginMeter() { if (sheetOpen()) return; audio(); setMode("meter"); meterT = 0; }
function releaseCast() {
  power = meterValue();
  g = BB.createCast({ seed: debug.seed != null ? debug.seed : (Date.now() ^ (save.casts * 7919)) >>> 0, upgrades: save.up, relics: save.relics, power, x: 0.6 });
  R.setCast(g); view.g = g; evIndex = 0; acc = 0; input = { x: g.hook.x };
  flyT = 0; setMode("flying"); sfx.whoosh(); buzz(10);
  if (g.perfect) toast("Perfect cast!", "", 900);
  renderSlots();
}
function meterValue() { const p = (meterT / 1.1) % 2; return p < 1 ? p : 2 - p; }
function renderSlots() {
  const el = $("#slots"); el.innerHTML = "";
  for (let i = 0; i < g.slots; i++) { const d = document.createElement("i"); if (i < g.caught.length) d.className = "on"; el.appendChild(d); }
  el.classList.toggle("full", g.caught.length >= g.slots);
  $("#limit").textContent = `/ ${g.limit} m`;
}

function handleEvents() {
  while (evIndex < g.events.length) {
    const ev = g.events[evIndex++];
    const hx = g.hook.x, hy = -g.hook.d;
    if (ev.type === "catch" || ev.type === "snag") {
      const sp = BB.BY_ID[ev.sp], fresh = !save.guide[ev.sp] && !g.caught.slice(0, -1).some((f) => f.sp === ev.sp && f.id !== ev.id);
      sfx.catch(g.caught.length); buzz(ev.rare ? [20, 40, 30] : 18);
      R.burst(hx, hy, ev.rare ? 40 : 18, ev.rare ? 3.5 : 2.4);
      if (ev.type === "snag") { sfx.snag(); R.shake(0.35); toast(`Snagged a ${sp.name}!<small>Reeling in</small>`, "", 1300); }
      else if (ev.rare) toast(`✦ Rare colour ${sp.name}!`, "rare", 1600);
      else if (sp.rarity === "legend") toast(`${sp.name}!!<small>The legend of the Lily Pond</small>`, "rare", 2200);
      else if (fresh) toast(`New! ${sp.name}`, "", 1200);
      renderSlots();
      if (g.caught.length >= g.slots) toast("Line full!", "", 900);
    } else if (ev.type === "turtle") { sfx.bonk(); buzz(30); R.shake(0.25); toast("Bonk! Slow turtle", "", 800); }
    else if (ev.type === "log") { sfx.bonk(); buzz(12); }
    else if (ev.type === "bubble") { sfx.bubble(); buzz(6); }
    else if (ev.type === "relic") { sfx.relic(); buzz([20, 30, 20]); R.burst(hx, hy, 30, 3); toast(`Found: ${BB.WATERS[0].relics.find((r) => r.id === ev.id).name}`, "rare", 1600); }
    else if (ev.type === "bottom") { buzz(15); R.shake(0.15); show($("#reel-now"), false); }
    else if (ev.type === "surface") { sfx.surface(); buzz(20); R.burst(hx, 0.1, 26, 3, 2.5); }
  }
}

/* ---------- input ---------- */
let drag = null;
const keys = { left: false, right: false };
canvas.addEventListener("pointerdown", (e) => {
  if (sheetOpen()) return;
  if (mode === "dock") { beginMeter(); canvas.setPointerCapture(e.pointerId); return; }
  if (mode === "fishing" || mode === "flying") {
    drag = { id: e.pointerId, x0: e.clientX, hx0: input ? input.x : g.hook.x };
    canvas.setPointerCapture(e.pointerId);
  }
  if (mode === "bowl") {
    const r = canvas.getBoundingClientRect();
    if (R.bowlTap(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)) { sfx.tap(); buzz(8); show($("#bowl-hint"), false); }
    drag = { id: e.pointerId, x0: e.clientX, bowl: true };
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.bowl) { R.yaw(-(e.clientX - drag.x0) * 0.004); drag.x0 = e.clientX; return; }
  const target = drag.hx0 + ((e.clientX - drag.x0) / R.pxPerMetre()) * 1.35;
  input = { x: Math.max(-BB.HALF, Math.min(BB.HALF, target)) };
  if (Math.abs(e.clientX - drag.x0) > 20) show($("#drag-hint"), false);
});
const endDrag = (e) => {
  if (mode === "meter") { releaseCast(); return; }
  if (drag && drag.id === e.pointerId) drag = null;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") keys.left = true;
  if (e.key === "ArrowRight") keys.right = true;
  if (e.key === " " && mode === "dock" && !e.repeat) beginMeter();
});
addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft") keys.left = false;
  if (e.key === "ArrowRight") keys.right = false;
  if (e.key === " " && mode === "meter") releaseCast();
});
$("#reel-now").addEventListener("click", () => { if (g && g.phase === "drop") { g.phase = "reel"; g.events.push({ t: g.t, type: "bottom" }); } });

/* ---------- sheets ---------- */
const veil = $("#veil"), sheet = $("#sheet");
function sheetOpen() { return !veil.hidden; }
function openSheet(html, onClose) { sheet.innerHTML = html; veil.hidden = false; veil.onclose = onClose || null; }
function closeSheet() { veil.hidden = true; const f = veil.onclose; veil.onclose = null; if (f) f(); refreshHud(); }
veil.addEventListener("pointerdown", (e) => { if (e.target === veil && mode !== "results") closeSheet(); });

const sizeTag = (f) => `<span class="tag ${BB.SIZES[f.size].id}">${BB.SIZES[f.size].name}</span>`;
function showResults() {
  setMode("results");
  const kept = new Set();
  const seen = {};
  const room = () => BOWL_SIZE - save.bowl.length - kept.size;
  g.caught.forEach((f, i) => {
    const isNew = !save.guide[f.sp] && !seen[f.sp]; seen[f.sp] = 1;
    f.isNew = isNew;
    // Suggest keeping only a species the bowl doesn't have yet; the rest pay pearls.
    if (isNew && !save.bowl.some((b) => b.sp === f.sp) && room() > 1) kept.add(i);
  });
  const draw = () => {
    let total = g.pearls;
    const cards = g.caught.map((f, i) => {
      const sp = BB.BY_ID[f.sp], keep = kept.has(i), val = BB.fishValue(f);
      if (!keep) total += val;
      return `<div class="card"><img alt="" src="${R.thumb(f.sp, f.rare)}"><div><div class="name">${sp.name}</div>
        <div class="tags">${f.isNew ? '<span class="tag new">New</span>' : ""}${sizeTag(f)}<span class="tag">${BB.PERSONALITIES[f.pers].name}</span>${f.rare ? '<span class="tag rare">✦ Rare colour</span>' : ""}</div></div>
        <div class="choice"><button data-k="${i}" class="${keep ? "on" : ""}" ${!keep && room() <= 0 ? "disabled" : ""}>Keep</button><button data-r="${i}" class="${keep ? "" : "on"}">+${val} <i class="pearl"></i></button></div></div>`;
    }).join("");
    const relic = g.relic && g.relic.got ? BB.WATERS[0].relics.find((r) => r.id === g.relic.id) : null;
    openSheet(`<h2>${g.caught.length ? `${g.caught.length} fish caught` : "Nothing this time"}</h2>
      <p class="sub">Deepest ${g.deepest.toFixed(0)} m${g.pearls ? ` · ${g.pearls} pearls from bubbles` : ""}${relic ? ` · found the ${relic.name}` : ""}</p>
      <div class="cards">${cards || '<p class="sub">Steer around fish on the way down, then sweep through them on the way up.</p>'}</div>
      <p class="total">Bowl ${save.bowl.length + kept.size}/${BOWL_SIZE} · release the rest for <b>${total}</b> <i class="pearl"></i><br><small>Every fish you catch goes in the Guide, kept or not.</small></p>
      <div class="row"><button class="primary" id="res-done">Back to the pier</button></div>`);
    sheet.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => { kept.add(+b.dataset.k); draw(); });
    sheet.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { kept.delete(+b.dataset.r); draw(); });
    $("#res-done").onclick = () => {
      save.pearls += total; save.casts++;
      g.caught.forEach((f, i) => {
        const e = save.guide[f.sp] || (save.guide[f.sp] = { n: 0, best: 0, rare: false });
        e.n++; e.best = Math.max(e.best, f.size); e.rare = e.rare || f.rare;
        if (kept.has(i)) save.bowl.push({ sp: f.sp, size: f.size, pers: f.pers, rare: f.rare });
      });
      if (relic) save.relics[relic.id] = 1;
      store();
      const finished = Object.keys(save.guide).length === BB.SPECIES.length && !save.done;
      if (finished) { save.done = 1; store(); }
      closeSheet(); toDock();
      if (finished) setTimeout(() => toast("Lily Pond Guide complete!<small>Thank you for playing the prototype</small>", "rare", 3500), 400);
    };
  };
  draw();
}

function toDock() {
  g = null; view.g = null; setMode("dock");
  view.hookX = R.ROD_TIP.x; view.hookY = 0.6; view.bobberX = R.ROD_TIP.x; view.bobberY = R.ROD_TIP.y - 0.6;
  $("#cast-hint").textContent = save.casts ? "Hold anywhere to cast" : "Hold anywhere, release to cast";
}

function openGuide() {
  const entries = BB.SPECIES.map((s) => {
    const e = save.guide[s.id];
    if (!e) return `<div class="entry locked"><img alt="" src="${R.thumb(s.id, false)}"><b>???</b><span class="hint">${s.min}–${s.max} m · ${s.rarity}</span></div>`;
    return `<div class="entry"><img alt="" src="${R.thumb(s.id, false)}"><b>${s.name}</b><span class="hint">Caught ${e.n} · best ${BB.SIZES[e.best].name}${e.rare ? " · ✦" : ""}</span><div class="hint">${s.note}</div></div>`;
  }).join("");
  const relics = BB.WATERS[0].relics.map((r) => `<div class="relic ${save.relics[r.id] ? "" : "locked"}"><b>${save.relics[r.id] ? r.name : "???"}</b><br>${save.relics[r.id] ? r.note : `Somewhere near ${r.d} m`}</div>`).join("");
  openSheet(`<h2>Lily Pond Guide</h2><p class="sub">${Object.keys(save.guide).length} of ${BB.SPECIES.length} species · relics ${Object.keys(save.relics).length}/3</p>
    <div class="guide">${entries}</div><div class="relics">${relics}</div><div class="row"><button class="ghost" id="close">Close</button></div>`);
  $("#close").onclick = closeSheet;
}

function openGear() {
  const item = (k, desc) => {
    const U = BB.UPGRADES[k], lv = save.up[k], cost = BB.upgradeCost(save.up, k);
    const levels = U.levels.map((_, i) => `<i class="${i <= lv ? "on" : ""}"></i>`).join("");
    return `<div class="item"><div><b>${U.name}</b> · ${U.levels[lv]} ${U.unit}${cost != null ? ` → ${U.levels[lv + 1]} ${U.unit}` : ""}<div class="sub" style="margin:2px 0">${desc}</div><div class="levels">${levels}</div></div>
      ${cost != null ? `<button class="buy" data-buy="${k}" ${cost > save.pearls ? "disabled" : ""}>${cost} <i class="pearl"></i></button>` : "<b>Max</b>"}</div>`;
  };
  openSheet(`<h2>Gear</h2><p class="sub">You have ${save.pearls} pearls. Release fish to earn more.</p>
    <div class="gear">${item("line", "How deep the hook can go")}${item("hook", "How many fish one cast can carry, and a quicker drop")}</div>
    <div class="row"><button class="ghost" id="close">Close</button></div>`);
  sheet.querySelectorAll("[data-buy]").forEach((b) => b.onclick = () => {
    const k = b.dataset.buy, c = BB.upgradeCost(save.up, k);
    if (c == null || c > save.pearls) return;
    save.pearls -= c; save.up[k]++; store(); sfx.relic(); buzz(20); openGear(); refreshHud();
  });
  $("#close").onclick = closeSheet;
}

function openBowl() { setMode("bowl"); R.setBowl(save.bowl); show($("#bowl-hint"), save.bowl.length > 0); $("#bowl-hint").textContent = save.bowl.length ? "Tap the glass" : "Your bowl is empty. Keep a fish after a cast."; if (!save.bowl.length) show($("#bowl-hint"), true); }
function openBowlList() {
  const rows = save.bowl.map((f, i) => `<div class="card"><img alt="" src="${R.thumb(f.sp, f.rare)}"><div><div class="name">${BB.BY_ID[f.sp].name}</div><div class="tags">${sizeTag(f)}<span class="tag">${BB.PERSONALITIES[f.pers].name}</span>${f.rare ? '<span class="tag rare">✦</span>' : ""}</div></div>
    <div class="choice"><button data-rel="${i}">Release +${BB.fishValue(f)} <i class="pearl"></i></button></div></div>`).join("");
  openSheet(`<h2>In the bowl</h2><p class="sub">${save.bowl.length}/${BOWL_SIZE} fish. Bigger tanks come with the full game.</p><div class="cards">${rows || '<p class="sub">No fish yet.</p>'}</div><div class="row"><button class="ghost" id="close">Close</button></div>`);
  sheet.querySelectorAll("[data-rel]").forEach((b) => b.onclick = () => {
    const f = save.bowl.splice(+b.dataset.rel, 1)[0]; save.pearls += BB.fishValue(f); store(); R.setBowl(save.bowl); openBowlList();
  });
  $("#close").onclick = closeSheet;
}

$("#btn-guide").onclick = () => { sfx.tap(); openGuide(); };
$("#btn-gear").onclick = () => { sfx.tap(); openGear(); };
$("#btn-bowl").onclick = () => { sfx.tap(); openBowl(); };
$("#bowl-back").onclick = () => { sfx.tap(); toDock(); };
$("#bowl-feed").onclick = () => { R.feed(); sfx.bubble(); buzz(8); };
$("#bowl-relax").onclick = () => { const on = !document.body.classList.contains("relax"); document.body.classList.toggle("relax", on); R.setRelax(on); if (on) toast("Relax mode · tap to wake", "", 1500); };
document.addEventListener("pointerdown", () => { if (document.body.classList.contains("relax") && mode === "bowl") setTimeout(() => { document.body.classList.remove("relax"); R.setRelax(false); }, 50); }, true);
$("#bowl-list").onclick = openBowlList;

/* ---------- loop ---------- */
let last = performance.now(), fpsN = 0, fpsT = 0;
const fpsEl = $("#fps"); show(fpsEl, params.has("fps"));
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (debug.timeScale) dt *= debug.timeScale;
  if (mode === "meter") { meterT += dt; $("#meter-fill").style.width = (meterValue() * 100).toFixed(1) + "%"; }
  if (mode === "flying" && g) {
    flyT += dt;
    const t = Math.min(1, flyT / 0.55);
    view.bobberX = R.ROD_TIP.x + (g.hook.x - R.ROD_TIP.x) * t;
    view.bobberY = R.ROD_TIP.y * (1 - t) + Math.sin(t * Math.PI) * 2.2;
    view.hookX = view.bobberX; view.hookY = view.bobberY - 0.4 * (1 - t) - g.hook.d * Math.max(0, (flyT - 0.55) / 0.35);
    view.hookD = -view.hookY;
    if (flyT > 0.55 && !releaseCast.plopped) { releaseCast.plopped = true; sfx.plop(); buzz(15); R.burst(view.bobberX, 0.1, 20, 2.5, 2); }
    if (flyT > 0.9) {
      releaseCast.plopped = false; setMode("fishing"); show($("#reel-now"), true);
      if (save.casts < 2) show($("#drag-hint"), true);
    }
  }
  if (mode === "fishing" && g) {
    if (keys.left || keys.right) input = { x: Math.max(-BB.HALF, Math.min(BB.HALF, (input ? input.x : g.hook.x) + (keys.right - keys.left) * 9 * dt)) };
    acc += dt;
    while (acc >= BB.STEP) {
      acc -= BB.STEP;
      g.hook.px = g.hook.x; g.hook.pd = g.hook.d;
      for (const f of g.fish) { f.px = f.x; f.pd = f.d; }
      const inp = debug.auto ? BB.botInput(g, { skill: debug.skill }) : input;
      BB.step(g, inp);
      handleEvents();
      if (g.phase === "done") break;
    }
    const a = acc / BB.STEP;
    view.hookX = g.hook.px + (g.hook.x - g.hook.px) * a;
    view.hookD = g.hook.pd + (g.hook.d - g.hook.pd) * a;
    view.hookY = -view.hookD;
    view.bobberX = g.hook.x * 0.25 + 0.45; view.bobberY = 0.05;
    $("#depth").textContent = Math.round(view.hookD);
    if (g.phase === "reel") { show($("#reel-now"), false); show($("#drag-hint"), false); tickT -= dt; if (tickT <= 0) { sfx.tick(); tickT = 0.12; } }
    if (g.phase === "done") { doneT += dt; if (doneT > 0.7) { doneT = 0; showResults(); } }
  }
  if (mode === "bowl") R.renderBowl(dt); else R.renderPond(view, dt);
  fpsN++; fpsT += dt;
  if (fpsT > 0.5) { if (!fpsEl.hidden) { const s = R.stats(); fpsEl.textContent = `${Math.round(fpsN / fpsT)} fps · ${s.calls} dc · ${(s.tris / 1000).toFixed(0)}k tris`; } fpsN = 0; fpsT = 0; }
}
toDock();
requestAnimationFrame(frame);

/* ---------- test hooks (dev/shots.mjs) ---------- */
window.__bb = {
  get mode() { return mode; }, get g() { return g; }, save, debug, R,
  cast(p = 0.92) { if (mode !== "dock") return false; beginMeter(); meterT = p * 1.1; releaseCast(); return true; },
  openGuide, openGear, openBowl, openBowlList, toDock, store,
  results() { const b = document.querySelector("#res-done"); if (b) b.click(); return !!b; }
};
