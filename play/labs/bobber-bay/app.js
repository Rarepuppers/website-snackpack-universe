/* Bobber Bay (phase 2): game flow, input, sheets, saves, sound, haptics and
 * the native bridge. Rules live in engine.js (window.BobberBay); drawing
 * lives in render3d.js.
 *
 * Web: saves to localStorage. The Lily Pond is free; ?full opens everything
 * for testing on the unlisted labs page.
 * App: the Expo shell (apps/bobber-bay) loads this page from its bundle,
 * sets window.BobberNative and talks through window.BobberHost:
 *   start(saveJson|null, unlocked, version, review)   boot
 *   access(unlocked)    Full Game changed
 *   lifecycle(active)   app foreground/background or a native sheet
 *   back()              Android back
 * and receives posts: ready, painted, save, haptic, store, privacy,
 * picture, exit. */
import { createRenderer } from "./render3d.js";

const BB = window.BobberBay;
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const NATIVE = !!window.BobberNative;
const SAVE_KEY = "bobberbay_save_v1";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function post(type, data) { try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type, data })); } catch { /* no host */ } }

/* ---------- save and access ---------- */
let save = BB.freshSave();
let full = !NATIVE && params.has("full");
let review = false, booted = false;
function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function store() {
  if (review) return;
  save.savedAt = Math.max(Date.now(), (save.savedAt || 0) + 1);
  if (NATIVE) post("save", save);
  else try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
}
function loadWebSave() {
  try { return BB.migrateSave(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); } catch { return BB.freshSave(); }
}
const waterOpen = (id) => full || BB.WATER_BY_ID[id].free;

/* ---------- sound (tiny synth, no files) ---------- */
let ac = null, active = true;
function audio() { if (!ac && save.settings.sound) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } } return ac; }
function tone(f0, f1, dur, type = "sine", vol = 0.12, delay = 0) {
  const a = audio(); if (!a || !save.settings.sound || !active) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 900) {
  const a = audio(); if (!a || !save.settings.sound || !active) return;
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
  snag: () => tone(180, 70, 0.25, "square", 0.08),
  bonk: () => tone(240, 120, 0.15, "square", 0.07),
  puff: () => { tone(300, 900, 0.18, "sine", 0.12); noise(0.2, 0.08, 1600); },
  zap: () => { tone(1200, 200, 0.2, "sawtooth", 0.06); tone(900, 1500, 0.08, "square", 0.04, 0.05); },
  bubble: () => tone(700, 1500, 0.08, "sine", 0.08),
  chime: () => [0, 0.08, 0.16, 0.24].forEach((d, i) => tone(660 * [1, 1.25, 1.5, 2][i], 660 * [1, 1.25, 1.5, 2][i], 0.18, "triangle", 0.1, d)),
  surface: () => { noise(0.4, 0.14, 1200); tone(300, 600, 0.2, "sine", 0.08); },
  tick: () => tone(1800, 1600, 0.02, "square", 0.015),
  tap: () => tone(900, 700, 0.05, "sine", 0.05),
  coin: () => { tone(1320, 1320, 0.06, "triangle", 0.07); tone(1760, 1760, 0.1, "triangle", 0.07, 0.06); }
};
function buzz(ms) {
  if (!save.settings.buzz) return;
  if (NATIVE) { post("haptic", typeof ms === "number" ? ms : 20); return; }
  try { navigator.userActivation && navigator.userActivation.hasBeenActive && navigator.vibrate && navigator.vibrate(ms); } catch { /* no vibration */ }
}

/* ---------- renderer ---------- */
const canvas = $("#view");
function qualityFor(q) {
  if (params.get("q")) return params.get("q");
  if (q && q !== "auto") return q;
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  return mem <= 3 || cores <= 4 ? "low" : mem <= 4 ? "standard" : "high";
}
let R = null;

/* ---------- state ---------- */
let mode = "dock";       // dock | meter | flying | fishing | results | tank
let g = null, input = null, acc = 0, meterT = 0, flyT = 0, doneT = 0, evIndex = 0, tickT = 0, plopped = false;
const view = {
  mode: "dock", g: null, hookX: 2.3, hookY: 0.4, hookD: 0, bobberX: 2.3, bobberY: 3.6,
  lerpX: (f) => f.px == null ? f.x : f.px + (f.x - f.px) * acc / BB.STEP,
  lerpD: (f) => f.pd == null ? f.d : f.pd + (f.d - f.pd) * acc / BB.STEP
};
const debug = { auto: params.has("auto"), skill: 1, seed: null, timeScale: 0 };
const W = () => BB.WATER_BY_ID[save.water];

function show(el, on) { el.hidden = !on; }
const toasts = [];
function toast(html, cls = "", ms = 1400) { toasts.push([html, cls, ms]); if (toasts.length === 1) nextToast(); }
function nextToast() {
  if (!toasts.length) return;
  const [html, cls, ms] = toasts[0], t = $("#toast");
  t.innerHTML = html; t.className = "toast show " + cls;
  setTimeout(() => { t.className = "toast " + cls; setTimeout(() => { toasts.shift(); nextToast(); }, 220); }, ms);
}
function tankCount(id) { return save.tanks[id].fish.length; }
function tankRoom(id) { return BB.TANK_BY_ID[id].size - tankCount(id); }
function refreshHud() {
  $("#pearl-count").textContent = save.pearls.toLocaleString();
  const w = W();
  $("#water-name").textContent = w.name;
  $("#spot-label").textContent = `${w.dark ? "Always dark" : BB.WEATHER.find((x) => x.id === save.weather).name} · ${BB.LURE_BY_ID[save.lure].name}`;
  $("#guide-count").textContent = `${BB.guideCount(save, save.water)}/10`;
  const t = save.tank;
  $("#tank-count").textContent = `${tankCount(t)}/${BB.TANK_BY_ID[t].size}`;
  const ord = BB.orderOf(save.water, save.orders[save.water]);
  $("#orders-count").textContent = ord ? `${save.orders[save.water] + 1}/6` : "Done";
  const canBuy = ["line", "hook", "lantern"].some((k) => { const c = BB.upgradeCost(save.up, k); return c != null && c <= save.pearls && (full || !BB.upgradeNeedsFull(save.up, k)); });
  show($("#gear-dot"), canBuy);
  const ds = BB.dailySpot(dayKey()), done = save.daily.last === ds.day;
  const dw = BB.WATER_BY_ID[ds.water];
  $("#daily").innerHTML = `<b>Daily Spot</b> ${done ? "✓ done · " : ""}${esc(dw.name)}${dw.dark ? "" : " · " + BB.WEATHER.find((x) => x.id === ds.weather).name} · ${esc(BB.BY_ID[ds.sp].name)}${!waterOpen(ds.water) ? " · Full Game" : ""}`;
  $("#daily").classList.toggle("done", done);
}
function setMode(m) {
  mode = m; view.mode = m === "fishing" || m === "flying" ? "fishing" : m;
  show($("#dock-ui"), m === "dock");
  show($("#meter"), m === "meter");
  show($("#depth-pill"), m === "fishing" || m === "flying");
  show($("#slots"), m === "fishing");
  show($("#reel-now"), false);
  show($("#tank-ui"), m === "tank");
  show($("#drag-hint"), false);
  show($("#btn-settings"), m === "dock");
  if (m !== "tank") document.body.classList.remove("relax");
  refreshHud();
}

/* ---------- casting ---------- */
function beginMeter() { if (sheetOpen() || !booted) return; audio(); setMode("meter"); meterT = 0; }
function releaseCast() {
  const power = meterValue();
  g = BB.createCast({
    seed: debug.seed != null ? debug.seed : (Date.now() ^ (save.casts * 7919)) >>> 0,
    water: save.water, weather: save.weather, lure: save.lure, upgrades: save.up, relics: save.relics, power, x: 0.6
  });
  R.setCast(g); view.g = g; evIndex = 0; acc = 0; input = { x: g.hook.x };
  flyT = 0; plopped = false; setMode("flying"); sfx.whoosh(); buzz(10);
  if (g.perfect) toast("Perfect cast!", "", 900);
  renderSlots();
}
function meterValue() { const p = (meterT / 1.1) % 2; return p < 1 ? p : 2 - p; }
function renderSlots() {
  const el = $("#slots"); el.innerHTML = "";
  for (let i = 0; i < g.slots; i++) { const d = document.createElement("i"); if (i < g.caught.length) d.className = "on"; el.appendChild(d); }
  el.classList.toggle("full", g.caught.length >= g.slots);
  $("#limit").textContent = `/ ${Math.round(g.limit * g.scale)} m`;
}

function handleEvents() {
  while (evIndex < g.events.length) {
    const ev = g.events[evIndex++];
    const hx = g.hook.x, hy = -g.hook.d;
    if (ev.type === "catch" || ev.type === "snag") {
      const sp = BB.BY_ID[ev.sp], fresh = !save.guide[ev.sp] && !g.caught.slice(0, -1).some((f) => f.sp === ev.sp);
      sfx.catch(g.caught.length); buzz(ev.rare ? [20, 40, 30] : 18);
      R.burst(hx, hy, ev.rare ? 40 : 18, ev.rare ? 3.5 : 2.4);
      if (ev.type === "snag") { sfx.snag(); R.shake(0.35); toast(`Snagged a ${esc(sp.name)}!<small>Reeling in</small>`, "", 1300); }
      else if (ev.rare) toast(`✦ Rare colour ${esc(sp.name)}!`, "rare", 1600);
      else if (sp.rarity === "legend") toast(`${esc(sp.name)}!!<small>The legend of ${esc(W().name)}</small>`, "rare", 2200);
      else if (fresh) toast(`New! ${esc(sp.name)}`, "", 1200);
      renderSlots();
      if (g.caught.length >= g.slots) toast("Line full!", "", 900);
    } else if (ev.type === "turtle") { sfx.bonk(); buzz(30); R.shake(0.25); toast("Bonk! Slow turtle", "", 800); }
    else if (ev.type === "log" || ev.type === "pillar") { sfx.bonk(); buzz(12); }
    else if (ev.type === "puffer") { sfx.puff(); buzz(30); R.shake(0.3); toast("Puff!", "", 700); }
    else if (ev.type === "shock") {
      sfx.zap(); buzz([15, 30, 15]); R.shake(0.3);
      toast(ev.sp ? `Zap! A ${esc(BB.BY_ID[ev.sp].name)} wriggled free` : "Zap! Eel", "", 1100); renderSlots();
    }
    else if (ev.type === "bubble") { sfx.bubble(); buzz(6); }
    else if (ev.type === "relic") { sfx.chime(); buzz([20, 30, 20]); R.burst(hx, hy, 30, 3); toast(`Found: ${esc(W().relics.find((r) => r.id === ev.id).name)}`, "rare", 1600); }
    else if (ev.type === "bottom") { buzz(15); R.shake(0.15); show($("#reel-now"), false); }
    else if (ev.type === "surface") { sfx.surface(); buzz(20); R.burst(hx, 0.1, 26, 3, 2.5); }
  }
}

/* ---------- input ---------- */
let drag = null;
const keys = { left: false, right: false };
canvas.addEventListener("pointerdown", (e) => {
  if (sheetOpen() || !booted) return;
  if (mode === "dock") { beginMeter(); canvas.setPointerCapture(e.pointerId); return; }
  if (mode === "fishing" || mode === "flying") {
    drag = { id: e.pointerId, x0: e.clientX, hx0: input ? input.x : g.hook.x };
    canvas.setPointerCapture(e.pointerId);
  }
  if (mode === "tank") {
    const r = canvas.getBoundingClientRect();
    const hit = R.tankTap(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (hit.glass || hit.fish >= 0) { sfx.tap(); buzz(8); show($("#tank-hint"), false); }
    if (hit.fish >= 0) tapFish();
    drag = { id: e.pointerId, x0: e.clientX, tank: true };
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.tank) { R.yaw(-(e.clientX - drag.x0) * 0.004); drag.x0 = e.clientX; return; }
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
  if (e.key === "Escape") back();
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
function openSheet(html, onClose) { sheet.innerHTML = html; veil.hidden = false; veil.onclose = onClose || null; sheet.scrollTop = 0; }
function closeSheet() { veil.hidden = true; const f = veil.onclose; veil.onclose = null; if (f) f(); refreshHud(); }
veil.addEventListener("pointerdown", (e) => { if (e.target === veil && mode !== "results") closeSheet(); });
sheet.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) { sfx.tap(); closeSheet(); } });
const closeRow = '<div class="row"><button class="ghost" data-close>Close</button></div>';
const pearl = '<i class="pearl" aria-hidden="true"></i>';

/* The Full Game sheet. In the app the shell shows the store sheet (with the
 * grown-up check on Android); on the web it explains where to get it. */
function openStore(preview) {
  sfx.tap();
  if (NATIVE) { post("store", preview || null); return; }
  openSheet(`<h2>Full Game</h2>
    <p class="sub">Kelp Cove, Lantern Garden and Midnight Deep: 30 more fish to find, three more tanks, 25 decorations, and the deep lines and lanterns to reach them.</p>
    <p class="lockline">One purchase · no ads · no subscription</p>
    <p class="sub">Bobber Bay is coming to the App Store and Google Play. This web version is the free Lily Pond.</p>${closeRow}`);
}

const sizeTag = (f) => `<span class="tag ${BB.SIZES[f.size].id}">${BB.SIZES[f.size].name}</span>`;
const persTag = (f) => `<span class="tag">${BB.PERSONALITIES[f.pers].name}</span>`;
function orderLine(o) {
  const bits = [];
  if (o.size) bits.push(BB.SIZES[o.size].name + "+");
  if (o.pers) bits.push(BB.PERSONALITIES[BB.PERS_BY_ID[o.pers]].name);
  bits.push(BB.BY_ID[o.sp].name);
  return bits.join(" ");
}

function showResults() {
  setMode("results");
  const water = W(), ord = BB.orderOf(water.id, save.orders[water.id]);
  const choice = {};           // i -> "keep" | "release" | "give"
  const seen = {};
  const target = save.tank;
  const room = () => tankRoom(target) - Object.values(choice).filter((c) => c === "keep").length;
  let given = -1;
  g.caught.forEach((f, i) => {
    f.isNew = !save.guide[f.sp] && !seen[f.sp]; seen[f.sp] = 1;
    choice[i] = "release";
    if (given < 0 && BB.matchesOrder(ord, f)) { choice[i] = "give"; given = i; }
    else if (f.isNew && !Object.values(save.tanks).some((t) => t.fish.some((b) => b.sp === f.sp)) && room() > 1) choice[i] = "keep";
  });
  const draw = () => {
    let total = g.pearls;
    const cards = g.caught.map((f, i) => {
      const sp = BB.BY_ID[f.sp], c = choice[i], val = BB.fishValue(f);
      if (c === "release") total += val;
      const canGive = BB.matchesOrder(ord, f) && (given < 0 || given === i);
      return `<div class="card"><img alt="" src="${R.thumb(f.sp, f.rare)}"><div><div class="name">${esc(sp.name)}</div>
        <div class="tags">${f.isNew ? '<span class="tag new">New</span>' : ""}${sizeTag(f)}${persTag(f)}${f.rare ? '<span class="tag rare">✦ Rare colour</span>' : ""}</div></div>
        <div class="choice">${canGive ? `<button data-c="give" data-i="${i}" class="${c === "give" ? "on order" : ""}">Give to ${esc(water.local.name)}</button>` : ""}
        <button data-c="keep" data-i="${i}" class="${c === "keep" ? "on" : ""}" ${c !== "keep" && room() <= 0 ? "disabled" : ""}>Keep</button>
        <button data-c="release" data-i="${i}" class="${c === "release" ? "on" : ""}">+${val.toLocaleString()} ${pearl}</button></div></div>`;
    }).join("");
    const relic = g.relic && g.relic.got ? water.relics.find((r) => r.id === g.relic.id) : null;
    const lost = g.lost.length ? ` · ${g.lost.length} wriggled free` : "";
    openSheet(`<h2>${g.caught.length ? `${g.caught.length} fish caught` : "Nothing this time"}</h2>
      <p class="sub">Deepest ${Math.round(g.deepest * g.scale)} m${g.pearls ? ` · ${g.pearls} pearls from bubbles` : ""}${relic ? ` · found the ${esc(relic.name)}` : ""}${lost}</p>
      ${ord && given >= 0 ? `<p class="orderbox"><b>${esc(water.local.name)}:</b> “${esc(ord.text)}”</p>` : ""}
      <div class="cards">${cards || '<p class="sub">Steer around fish on the way down, then sweep through them on the way up.</p>'}</div>
      <p class="total">${esc(BB.TANK_BY_ID[target].name)} ${tankCount(target) + Object.values(choice).filter((c) => c === "keep").length}/${BB.TANK_BY_ID[target].size} · release the rest for <b>${total.toLocaleString()}</b> ${pearl}<br><small>Every fish you catch goes in the Guide, kept or not.</small></p>
      <div class="row"><button class="primary" id="res-done">Back to the pier</button></div>`);
    sheet.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => {
      const i = +b.dataset.i, c = b.dataset.c;
      if (c === "give") given = i;
      else if (choice[i] === "give") given = -1;
      choice[i] = c; sfx.tap(); draw();
    });
    $("#res-done").onclick = () => finishCast(choice, given, total, relic, ord);
  };
  draw();
}

/* Apply a cast: Guide, pearls, tank, order, relics, Daily Spot, rewards. */
function finishCast(choice, given, total, relic, ord) {
  const water = W(), notes = [];
  const before = BB.guideCount(save, water.id);
  save.pearls += total; save.casts++;
  g.caught.forEach((f, i) => {
    const e = save.guide[f.sp] || (save.guide[f.sp] = { n: 0, best: 0, rare: false });
    e.n++; e.best = Math.max(e.best, f.size); e.rare = e.rare || f.rare;
    if (choice[i] === "keep" && tankRoom(save.tank) > 0) save.tanks[save.tank].fish.push({ sp: f.sp, size: f.size, pers: f.pers, rare: f.rare });
  });
  if (given >= 0 && ord) {
    save.orders[water.id]++; save.pearls += ord.pearls;
    let reward = `+${ord.pearls} pearls`;
    if (ord.deco) { save.decos[ord.deco] = 1; reward += ` · ${BB.DECO_BY_ID[ord.deco].name}`; }
    if (ord.lure) { save.lures[ord.lure] = 1; reward += ` · ${BB.LURE_BY_ID[ord.lure].name}`; }
    notes.push([`Order done for ${esc(water.local.name)}!<small>${esc(reward)}</small>`, "rare", 2200]);
  }
  if (relic) {
    save.relics[relic.id] = 1;
    if (water.relics.every((r) => save.relics[r.id])) {
      const d = BB.RELIC_DECO[water.id];
      if (d && !save.decos[d]) { save.decos[d] = 1; notes.push([`All ${esc(water.name)} relics!<small>${esc(BB.DECO_BY_ID[d].name)} for your tank</small>`, "rare", 2200]); }
      else if (!d) { save.pearls += 500; notes.push([`All ${esc(water.name)} relics!<small>+500 pearls</small>`, "rare", 2200]); }
    }
  }
  const after = BB.guideCount(save, water.id);
  const tank = BB.TANKS.find((t) => t.water === water.id && !t.free);
  if (tank && full && before < 5 && after >= 5) notes.push([`${esc(tank.name)} unlocked!<small>A new tank for your fish</small>`, "rare", 2200]);
  if (after === 10 && !save.done[water.id]) {
    save.done[water.id] = 1; save.bobbers[water.id] = 1;
    if (water.id === "lily") save.decos.pebbles = 1;
    notes.push([`${esc(water.name)} Guide complete!<small>New bobber${water.id === "lily" ? " and Zen Pebbles" : ""}</small>`, "rare", 2800]);
  }
  // Daily Spot: catch the day's fish in its water and weather.
  const ds = BB.dailySpot(dayKey());
  if (save.daily.last !== ds.day && ds.water === water.id && (water.dark || ds.weather === g.weather) && g.caught.some((f) => f.sp === ds.sp)) {
    save.daily.last = ds.day; save.daily.stamps++;
    const bonus = Math.round(80 * water.pay); save.pearls += bonus;
    let extra = `+${bonus} pearls · stamp ${save.daily.stamps}`;
    const d = BB.DAILY_REWARDS[save.daily.stamps];
    if (d) { save.decos[d] = 1; extra += ` · ${BB.DECO_BY_ID[d].name}`; }
    notes.push([`Daily Spot done!<small>${esc(extra)}</small>`, "rare", 2400]);
  }
  store();
  closeSheet(); toDock();
  notes.forEach((n, i) => setTimeout(() => { sfx.chime(); toast(...n); }, 300 + i * 50));
}

function toDock() {
  g = null; view.g = null; setMode("dock");
  view.hookX = R.ROD_TIP.x; view.hookY = 0.6; view.bobberX = R.ROD_TIP.x; view.bobberY = R.ROD_TIP.y - 0.6;
  $("#cast-hint").textContent = save.casts ? "Hold anywhere to cast" : "Hold anywhere, release to cast";
}

/* Spot: water, weather and lure. */
function openSpot() {
  const ds = BB.dailySpot(dayKey());
  const waters = BB.WATERS.map((w) => {
    const open = waterOpen(w.id), on = save.water === w.id;
    return `<button class="spot ${on ? "on" : ""} ${open ? "" : "locked"}" data-w="${w.id}"><b>${esc(w.name)}</b><span>${w.depth} m · ${BB.guideCount(save, w.id)}/10 fish${ds.water === w.id ? " · Daily" : ""}</span>${open ? "" : "<em>Full Game</em>"}</button>`;
  }).join("");
  const wx = W().dark ? '<p class="sub">The Midnight Deep is always dark. Your Lantern lights the way.</p>' : `<div class="chips">${BB.WEATHER.map((x) => `<button class="${save.weather === x.id ? "on" : ""}" data-x="${x.id}">${x.name}</button>`).join("")}</div><p class="sub small">${esc(BB.WEATHER.find((x) => x.id === save.weather).note || "Calm water, golden light.")}</p>`;
  const lures = BB.LURES.filter((l) => save.lures[l.id]).map((l) => `<button class="lure ${save.lure === l.id ? "on" : ""}" data-l="${l.id}"><b>${esc(l.name)}</b><span>${esc(l.note)}</span></button>`).join("");
  const missing = 7 - Object.keys(save.lures).length;
  openSheet(`<h2>Choose a spot</h2><div class="spots">${waters}</div>
    <h3>Weather</h3>${wx}
    <h3>Lure</h3><div class="lures">${lures}</div>${missing ? `<p class="sub small">${missing} more lure${missing > 1 ? "s" : ""} to earn from orders.</p>` : ""}
    <div class="row"><button class="primary" data-close>Go fishing</button></div>`);
  sheet.querySelectorAll("[data-w]").forEach((b) => b.onclick = () => {
    const id = b.dataset.w;
    if (!waterOpen(id)) { openStore(id); return; }
    save.water = id; R.setWater(save.water, save.weather); store(); sfx.tap(); openSpot();
  });
  sheet.querySelectorAll("[data-x]").forEach((b) => b.onclick = () => { save.weather = b.dataset.x; R.setWater(save.water, save.weather); store(); sfx.tap(); openSpot(); });
  sheet.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => { save.lure = b.dataset.l; store(); sfx.tap(); openSpot(); });
}
function goDaily() {
  const ds = BB.dailySpot(dayKey());
  if (!waterOpen(ds.water)) { openStore(ds.water); return; }
  save.water = ds.water; save.weather = ds.weather; R.setWater(save.water, save.weather); store(); sfx.tap(); refreshHud();
  const dw = BB.WATER_BY_ID[ds.water];
  toast(`${esc(dw.name)}${dw.dark ? "" : " · " + BB.WEATHER.find((x) => x.id === ds.weather).name}<small>Catch a ${esc(BB.BY_ID[ds.sp].name)} today</small>`, "", 2000);
}

let guideWater = null;
function openGuide(wid) {
  guideWater = wid || guideWater || save.water;
  const w = BB.WATER_BY_ID[guideWater], open = waterOpen(w.id);
  const tabs = BB.WATERS.map((x) => `<button class="${x.id === w.id ? "on" : ""}" data-gw="${x.id}">${esc(x.name)}</button>`).join("");
  const entries = w.species.map((id) => {
    const s = BB.BY_ID[id], e = save.guide[id];
    const where = `${s.min}–${s.max} m · ${s.rarity}${s.only ? " · " + s.only + " only" : ""}`;
    if (!e) return `<div class="entry locked"><img alt="" src="${R.thumb(id, false)}"><b>???</b><span class="hint">${open ? where : "Full Game"}</span></div>`;
    return `<div class="entry"><img alt="" src="${R.thumb(id, e.rare)}"><b>${esc(s.name)}</b><span class="hint">Caught ${e.n} · best ${BB.SIZES[e.best].name}${e.rare ? " · ✦" : ""}</span><div class="hint">${esc(s.note)}</div></div>`;
  }).join("");
  const relics = w.relics.map((r) => `<div class="relic ${save.relics[r.id] ? "" : "locked"}"><b>${save.relics[r.id] ? esc(r.name) : "???"}</b><br>${save.relics[r.id] ? esc(r.note) : `Somewhere near ${r.d} m`}</div>`).join("");
  const count = BB.guideCount(save, w.id), relicN = w.relics.filter((r) => save.relics[r.id]).length;
  const bob = BB.BOBBERS.find((b) => b.water === w.id);
  openSheet(`<div class="tabs">${tabs}</div><h2>${esc(w.name)} Guide</h2>
    <p class="sub">${count} of 10 fish · relics ${relicN}/3 · finish it for the ${esc(bob.name)} bobber</p>
    ${open ? "" : `<button class="lockbar" data-store="${w.id}">Full Game opens ${esc(w.name)}</button>`}
    <div class="guide">${entries}</div><div class="relics">${relics}</div>${closeRow}`);
  sheet.querySelectorAll("[data-gw]").forEach((b) => b.onclick = () => { sfx.tap(); openGuide(b.dataset.gw); });
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore(b.dataset.store));
}

const GEAR_TEXT = { line: "How deep the hook can go", hook: "How many fish one cast carries, and a quicker drop", lantern: "How far you can see in the dark and at night" };
function openGear() {
  const item = (k) => {
    const U = BB.UPGRADES[k], lv = save.up[k], cost = BB.upgradeCost(save.up, k), locked = !full && BB.upgradeNeedsFull(save.up, k);
    const levels = U.levels.map((_, i) => `<i class="${i <= lv ? "on" : ""}"></i>`).join("");
    const val = (i) => k === "lantern" ? `Level ${i + 1}` : `${U.levels[i]} ${U.unit}`;
    let btn = "<b>Max</b>";
    if (cost != null) btn = locked ? `<button class="buy locked" data-store="gear">Full Game</button>` : `<button class="buy" data-buy="${k}" ${cost > save.pearls ? "disabled" : ""}>${cost.toLocaleString()} ${pearl}</button>`;
    return `<div class="item"><div><b>${U.name}</b> · ${val(lv)}${cost != null ? ` → ${val(lv + 1)}` : ""}<div class="sub" style="margin:2px 0">${GEAR_TEXT[k]}</div><div class="levels">${levels}</div></div>${btn}</div>`;
  };
  const bobbers = BB.BOBBERS.filter((b) => save.bobbers[b.id]).map((b) => `<button class="bob ${save.bobber === b.id ? "on" : ""}" data-bob="${b.id}" aria-label="${esc(b.name)} bobber"><i style="background:linear-gradient(${b.colours[0]} 50%, ${b.colours[1]} 50%)"></i>${esc(b.name)}</button>`).join("");
  openSheet(`<h2>Gear</h2><p class="sub">You have ${save.pearls.toLocaleString()} pearls. Release fish and fill orders to earn more.</p>
    <div class="gear">${item("line")}${item("hook")}${item("lantern")}</div>
    <h3>Bobber</h3><div class="bobs">${bobbers}</div><p class="sub small">Finish a water's Guide for its bobber.</p>${closeRow}`);
  sheet.querySelectorAll("[data-buy]").forEach((b) => b.onclick = () => {
    const k = b.dataset.buy, c = BB.upgradeCost(save.up, k);
    if (c == null || c > save.pearls) return;
    save.pearls -= c; save.up[k]++; store(); sfx.coin(); buzz(20); openGear(); refreshHud();
  });
  sheet.querySelectorAll("[data-bob]").forEach((b) => b.onclick = () => { save.bobber = b.dataset.bob; R.setBobber(BB.BOBBERS.find((x) => x.id === save.bobber).colours); store(); sfx.tap(); openGear(); });
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore("kelp"));
}

function openOrders() {
  const rows = BB.WATERS.map((w) => {
    const i = save.orders[w.id], o = BB.orderOf(w.id, i), open = waterOpen(w.id);
    const reward = o ? [o.pearls.toLocaleString() + " pearls", o.deco && BB.DECO_BY_ID[o.deco].name, o.lure && BB.LURE_BY_ID[o.lure].name].filter(Boolean).join(" · ") : "";
    return `<div class="order ${open ? "" : "locked"}" style="--who:${w.local.colour}"><div class="who"><b>${esc(w.local.name)}</b> ${esc(w.local.role)} · ${esc(w.name)}</div>
      ${!open ? `<button class="lockbar" data-store="${w.id}">Full Game</button>` : o ? `<p>“${esc(o.text)}”</p><div class="want"><img alt="" src="${R.thumb(o.sp, false)}"><span><b>${esc(orderLine(o))}</b><br><small>Reward: ${esc(reward)}</small></span></div>` : "<p>All six orders done. Thank you!</p>"}
      <div class="pips">${[0, 1, 2, 3, 4, 5].map((k) => `<i class="${k < i ? "on" : ""}"></i>`).join("")}</div></div>`;
  }).join("");
  openSheet(`<h2>Orders</h2><p class="sub">The harbour folk would love a fish or two. Catch one that fits, then choose “Give” after the cast.</p><div class="orders">${rows}</div>${closeRow}`);
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore(b.dataset.store));
}

/* ---------- tanks ---------- */
function openTank(id) {
  if (id) save.tank = id;
  setMode("tank");
  const t = save.tanks[save.tank];
  const { harmony } = R.setTank(save.tank, t.fish, t.deco);
  $("#tank-name").textContent = BB.TANK_BY_ID[save.tank].name;
  const today = dayKey();
  if (save.day.key !== today) save.day = { key: today, taps: 0, gift: false };
  let hint = t.fish.length ? "Tap a fish to say hello" : "This tank is empty. Keep a fish after a cast.";
  if (harmony) hint = "Harmony! Three matching decorations make the fish dance.";
  $("#tank-hint").textContent = hint; show($("#tank-hint"), true);
  if (!save.day.gift && t.fish.length) {
    save.day.gift = true; const gift = 25; save.pearls += gift; store();
    setTimeout(() => { sfx.coin(); toast(`Morning visit<small>The fish found ${gift} pearls for you</small>`, "", 1800); }, 500);
  } else store();
  refreshHud();
}
const TAP_CAP = 30;
function tapFish() {
  if (save.day.key !== dayKey()) save.day = { key: dayKey(), taps: 0, gift: true };
  if (save.day.taps >= TAP_CAP) return;
  const n = Math.min(R.harmony ? 2 : 1, TAP_CAP - save.day.taps);
  save.day.taps += n; save.pearls += n; sfx.coin(); refreshHud();
  if (save.day.taps >= TAP_CAP) toast("The fish are full of beans.<small>More pearls tomorrow</small>", "", 1600);
  clearTimeout(tapFish.t); tapFish.t = setTimeout(store, 800);
}
function openTanks() {
  const rows = BB.TANKS.map((t) => {
    const open = BB.tankOpen(save, t.id, full), on = save.tank === t.id;
    const why = !open ? (!full ? "Full Game" : `Meet 5 fish in ${BB.WATER_BY_ID[t.water].name}`) : `${tankCount(t.id)}/${t.size} fish`;
    return `<button class="spot ${on ? "on" : ""} ${open ? "" : "locked"}" data-t="${t.id}"><b>${esc(t.name)}</b><span>${esc(why)}</span></button>`;
  }).join("");
  openSheet(`<h2>Tanks</h2><p class="sub">Kept fish go to the tank you're looking at.</p><div class="spots">${rows}</div>${closeRow}`);
  sheet.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    const id = b.dataset.t;
    if (!BB.tankOpen(save, id, full)) { if (!full) openStore(BB.TANK_BY_ID[id].water); return; }
    sfx.tap(); closeSheet(); openTank(id);
  });
}
function openTankFish() {
  const t = save.tanks[save.tank];
  const others = BB.TANKS.filter((x) => x.id !== save.tank && BB.tankOpen(save, x.id, full));
  const rows = t.fish.map((f, i) => `<div class="card"><img alt="" src="${R.thumb(f.sp, f.rare)}"><div><div class="name">${esc(BB.BY_ID[f.sp].name)}</div><div class="tags">${sizeTag(f)}${persTag(f)}${f.rare ? '<span class="tag rare">✦</span>' : ""}</div></div>
    <div class="choice">${others.map((o) => `<button data-move="${i}" data-to="${o.id}" ${tankRoom(o.id) <= 0 ? "disabled" : ""}>To ${esc(o.name)}</button>`).join("")}<button data-rel="${i}">Release +${BB.fishValue(f).toLocaleString()} ${pearl}</button></div></div>`).join("");
  openSheet(`<h2>${esc(BB.TANK_BY_ID[save.tank].name)}</h2><p class="sub">${t.fish.length}/${BB.TANK_BY_ID[save.tank].size} fish. Fish here never go hungry and never get ill.</p><div class="cards">${rows || '<p class="sub">No fish yet.</p>'}</div>${closeRow}`, () => openTank());
  sheet.querySelectorAll("[data-rel]").forEach((b) => b.onclick = () => {
    const f = t.fish.splice(+b.dataset.rel, 1)[0]; save.pearls += BB.fishValue(f); store(); sfx.coin(); openTankFish();
  });
  sheet.querySelectorAll("[data-move]").forEach((b) => b.onclick = () => {
    const to = b.dataset.to; if (tankRoom(to) <= 0) return;
    save.tanks[to].fish.push(t.fish.splice(+b.dataset.move, 1)[0]); store(); sfx.tap(); openTankFish();
  });
}
function openDecorate() {
  const t = save.tanks[save.tank];
  const owned = BB.DECOS.filter((d) => save.decos[d.id]);
  const total = BB.DECOS.length;
  const spots = t.deco.map((cur, i) => `<label class="decospot">Spot ${i + 1}<select data-spot="${i}"><option value="">Empty</option>${owned.map((d) => `<option value="${d.id}" ${cur === d.id ? "selected" : ""} ${cur !== d.id && t.deco.includes(d.id) ? "disabled" : ""}>${esc(d.name)} (${d.set})</option>`).join("")}</select></label>`).join("");
  openSheet(`<h2>Decorate</h2><p class="sub">${owned.length} of ${total} decorations. Orders, relics, Guide pages and Daily Spot stamps give more. Three from one set make a Harmony.</p>
    <div class="decospots">${spots}</div>${closeRow}`, () => openTank());
  sheet.querySelectorAll("[data-spot]").forEach((s) => s.onchange = () => { t.deco[+s.dataset.spot] = s.value || null; store(); sfx.tap(); openDecorate(); });
}
function takePhoto() {
  const data = R.photo(view, true);
  // Frame it: a cream border with the game's name.
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"), pad = 28, foot = 54;
    c.width = img.width + pad * 2; c.height = img.height + pad + foot;
    const x = c.getContext("2d");
    x.fillStyle = "#fff7e8"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, pad, pad);
    x.fillStyle = "#23383d"; x.font = "700 26px Fraunces, Georgia, serif"; x.textAlign = "center";
    x.fillText(`${BB.TANK_BY_ID[save.tank].name} · Bobber Bay`, c.width / 2, c.height - 18);
    const png = c.toDataURL("image/png");
    if (NATIVE) post("picture", png);
    else { const a = document.createElement("a"); a.href = png; a.download = "bobber-bay.png"; a.click(); }
    sfx.chime(); toast("Photo taken", "", 900);
  };
  img.src = data;
}

/* ---------- settings ---------- */
function openSettings() {
  const s = save.settings;
  const q = (v, label) => `<button class="${s.quality === v ? "on" : ""}" data-q="${v}">${label}</button>`;
  openSheet(`<h2>Settings</h2>
    <div class="toggles"><button class="${s.sound ? "on" : ""}" data-t="sound">Sound ${s.sound ? "on" : "off"}</button><button class="${s.buzz ? "on" : ""}" data-t="buzz">Vibration ${s.buzz ? "on" : "off"}</button></div>
    <h3>Graphics</h3><div class="chips">${q("auto", "Auto")}${q("low", "Low")}${q("standard", "Standard")}${q("high", "High")}</div>
    <p class="sub small">Low saves battery on older phones. Changing this restarts the scene.</p>
    <h3>Full Game</h3><p class="sub small">${full ? "Thank you! Every water is open." : "One purchase opens three more waters, 30 fish and three tanks."}</p>
    <div class="row"><button class="ghost" id="set-store">${full ? "Restore purchases" : "Full Game"}</button><button class="ghost" id="set-privacy">Privacy policy</button></div>
    <p class="sub small">Bobber Bay ${esc(appVersion || "web")} · no ads, no accounts, no tracking. Fish never go hungry, get ill or die.</p>${closeRow}`);
  sheet.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    const k = b.dataset.t; s[k] = !s[k]; store();
    if (k === "sound" && !s.sound && ac) { ac.close(); ac = null; }
    sfx.tap(); openSettings();
  });
  sheet.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => {
    if (s.quality === b.dataset.q) return;
    s.quality = b.dataset.q; store(); setTimeout(() => location.reload(), 120);
  });
  $("#set-store").onclick = () => openStore(null);
  $("#set-privacy").onclick = () => { if (NATIVE) post("privacy"); else location.href = "/privacy/"; };
}

$("#btn-spot").onclick = () => { sfx.tap(); openSpot(); };
$("#daily").onclick = () => goDaily();
$("#btn-guide").onclick = () => { sfx.tap(); openGuide(save.water); };
$("#btn-gear").onclick = () => { sfx.tap(); openGear(); };
$("#btn-orders").onclick = () => { sfx.tap(); openOrders(); };
$("#btn-tank").onclick = () => { sfx.tap(); openTank(); };
$("#btn-settings").onclick = () => { sfx.tap(); openSettings(); };
$("#tank-back").onclick = () => { sfx.tap(); toDock(); };
$("#tank-switch").onclick = () => { sfx.tap(); openTanks(); };
$("#tank-feed").onclick = () => { R.feed(); sfx.bubble(); buzz(8); };
$("#tank-fish").onclick = () => { sfx.tap(); openTankFish(); };
$("#tank-decorate").onclick = () => { sfx.tap(); openDecorate(); };
$("#tank-photo").onclick = () => takePhoto();
$("#tank-relax").onclick = () => { const on = !document.body.classList.contains("relax"); document.body.classList.toggle("relax", on); R.setRelax(on); if (on) toast("Relax mode · tap to wake", "", 1500); };
document.addEventListener("pointerdown", () => { if (document.body.classList.contains("relax") && mode === "tank") setTimeout(() => { document.body.classList.remove("relax"); R.setRelax(false); }, 50); }, true);

function back() {
  if (sheetOpen()) { if (mode !== "results") closeSheet(); return; }
  if (mode === "tank") { toDock(); return; }
  if (mode === "meter") { setMode("dock"); return; }
  if (mode === "dock") post("exit");
}

/* ---------- loop ---------- */
let last = performance.now(), fpsN = 0, fpsT = 0, painted = false;
const fpsEl = $("#fps"); show(fpsEl, params.has("fps"));
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!booted || !active) return;
  if (debug.timeScale) dt *= debug.timeScale;
  if (mode === "meter") { meterT += dt; $("#meter-fill").style.width = (meterValue() * 100).toFixed(1) + "%"; }
  if (mode === "flying" && g) {
    flyT += dt;
    const t = Math.min(1, flyT / 0.55);
    view.bobberX = R.ROD_TIP.x + (g.hook.x - R.ROD_TIP.x) * t;
    view.bobberY = R.ROD_TIP.y * (1 - t) + Math.sin(t * Math.PI) * 2.2;
    view.hookX = view.bobberX; view.hookY = view.bobberY - 0.4 * (1 - t) - g.hook.d * Math.max(0, (flyT - 0.55) / 0.35);
    view.hookD = -view.hookY;
    if (flyT > 0.55 && !plopped) { plopped = true; sfx.plop(); buzz(15); R.burst(view.bobberX, 0.1, 20, 2.5, 2); }
    if (flyT > 0.9) {
      setMode("fishing"); show($("#reel-now"), true);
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
      const inp = debug.auto ? BB.botInput(g, { skill: debug.skill, want: (f) => !save.guide[f.sp] }) : input;
      BB.step(g, inp);
      handleEvents();
      if (g.phase === "done") break;
    }
    const a = acc / BB.STEP;
    view.hookX = g.hook.px + (g.hook.x - g.hook.px) * a;
    view.hookD = g.hook.pd + (g.hook.d - g.hook.pd) * a;
    view.hookY = -view.hookD;
    view.bobberX = g.hook.x * 0.25 + 0.45; view.bobberY = 0.05;
    $("#depth").textContent = Math.round(view.hookD * g.scale);
    if (g.phase === "reel") { show($("#reel-now"), false); show($("#drag-hint"), false); tickT -= dt; if (tickT <= 0) { sfx.tick(); tickT = 0.12; } }
    if (g.phase === "done") { doneT += dt; if (doneT > 0.7) { doneT = 0; showResults(); } }
  }
  if (mode === "tank") R.renderTank(dt); else R.renderPond(view, dt);
  if (!painted) { painted = true; post("painted"); }
  fpsN++; fpsT += dt;
  if (fpsT > 0.5) { if (!fpsEl.hidden) { const s = R.stats(); fpsEl.textContent = `${Math.round(fpsN / fpsT)} fps · ${s.calls} dc · ${(s.tris / 1000).toFixed(0)}k tris`; } fpsN = 0; fpsT = 0; }
}

/* ---------- boot ---------- */
let appVersion = "";
function boot(data) {
  save = data;
  if (!BB.WATER_BY_ID[save.water] || !waterOpen(save.water)) save.water = "lily";
  if (!BB.tankOpen(save, save.tank, full)) save.tank = "bowl";
  if (!save.lures[save.lure]) save.lure = "plain";
  R = createRenderer(canvas, { quality: qualityFor(save.settings.quality) });
  R.resize(); addEventListener("resize", () => R.resize());
  R.setWater(save.water, save.weather);
  R.setBobber((BB.BOBBERS.find((b) => b.id === save.bobber) || BB.BOBBERS[0]).colours);
  booted = true;
  toDock();
  requestAnimationFrame(frame);
}
function setAccess(unlocked) {
  full = !!unlocked;
  if (!booted) return;
  if (!waterOpen(save.water)) { save.water = "lily"; R.setWater("lily", save.weather); if (mode === "dock") toDock(); }
  if (!BB.tankOpen(save, save.tank, full)) { save.tank = "bowl"; if (mode === "tank") openTank(); }
  refreshHud();
  if (sheetOpen() && mode !== "results") closeSheet();
}
window.BobberHost = {
  start(saveJson, unlocked, version, isReview) {
    review = !!isReview; appVersion = version || "";
    full = !!unlocked;
    let data = BB.freshSave();
    if (!review && saveJson) { try { data = BB.migrateSave(typeof saveJson === "string" ? JSON.parse(saveJson) : saveJson); } catch { data = BB.freshSave(); } }
    if (booted) { save = data; setAccess(unlocked); toDock(); return; }
    boot(data);
    if (review) toast("Review session<small>Everything is open. Nothing is saved.</small>", "", 2600);
  },
  access: setAccess,
  lifecycle(on) {
    active = !!on;
    if (ac) { try { on ? ac.resume() : ac.suspend(); } catch { /* closed */ } }
    last = performance.now();
  },
  back
};
if (NATIVE) post("ready");
else {
  const data = params.has("fresh") ? BB.freshSave() : loadWebSave();
  boot(data);
  document.addEventListener("visibilitychange", () => window.BobberHost.lifecycle(!document.hidden));
}

/* ---------- test hooks (dev/shots.mjs) ---------- */
window.__bb = {
  get mode() { return mode; }, get g() { return g; }, get save() { return save; }, debug, get R() { return R; },
  cast(p = 0.92) { if (mode !== "dock") return false; beginMeter(); meterT = p * 1.1; releaseCast(); return true; },
  setWater(id, wx) { save.water = id; save.weather = wx || "clear"; R.setWater(save.water, save.weather); refreshHud(); },
  setFull(v) { setAccess(v); },
  openGuide, openGear, openOrders, openSpot, openTank, openTanks, openTankFish, openDecorate, openSettings, toDock, store, closeSheet,
  results() { const b = document.querySelector("#res-done"); if (b) b.click(); return !!b; }
};
