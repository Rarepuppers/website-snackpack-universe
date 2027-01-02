import {requests,visits,offer,resolveTrip,watchPuffer} from "./visits.mjs";
import {swipeBack} from "./swipe.mjs";
import {autoQuality,visitors,observe,remember,landed,canInvite} from "./polish.mjs";
import {tip} from "./locals.mjs";
/* Lilyhook Bay (phase 2): game flow, input, sheets, saves, sound, haptics and
 * the native bridge. Rules live in engine.js (window.LilyhookBay); drawing
 * lives in render3d.js.
 *
 * Web: saves to localStorage. The Lily Pond is free; ?full opens everything
 * for testing on the unlisted labs page.
 * App: the Expo shell (apps/lilyhook-bay) loads this page from its bundle,
 * sets window.LilyhookNative and talks through window.LilyhookHost:
 *   start(saveJson|null, unlocked, version, review)   boot
 *   access(unlocked)    Full Game changed
 *   lifecycle(active)   app foreground/background or a native sheet
 *   back()              Android back
 *   motion(x, y, z)     gravity for optional tilt steering
 * On the web, /play/lilyhook-bay/ shows this page in a frame. It uses the same
 * host for lifecycle, plus sound(on) and onSound, so its own Pause button and
 * sound setting control the game.
 * The app receives posts: ready, painted, save, haptic, store, privacy,
 * picture, motion (on/off), exit. */
import { furnishings } from "./aquarium.js";
import { createRenderer } from "./render3d.js";

const BB = window.LilyhookBay;
const $ = (s) => document.querySelector(s);
const localTest=["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const params = new URLSearchParams(localTest?location.search:"");
const NATIVE = false;
const FRAMED = !NATIVE && window.parent !== window;
const SAVE_KEY = params.has("habitats") ? "lilyhook_habitat_preview" : "bobberbay_save_v1";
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

import {soundscape} from "./sound.js";
let active=true;
const sfx=soundscape(()=>active && save.settings.sound);
for(const event of ["pointerdown","keydown"])addEventListener(event,sfx.wake,true);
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
  // WKWebView does not expose deviceMemory. Start within the standard
  // pixel budget rather than inferring a high-end device from missing data.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1)) return "standard";
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  return mem <= 3 || cores <= 4 ? "low" : mem <= 4 ? "standard" : "high";
}
let R = null, adapt=null;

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
/* Tutorial tips: on for the first three casts (or three more after turning
 * them back on in Settings). One line at a time, never blocking play. */
const tipsOn = () => save.settings.tips && save.casts - (save.settings.tipsFrom || 0) < 3;
function coach(text) { const el = $("#drag-hint"); if (text && tipsOn()) { el.innerHTML=`<img alt="" src="${R.thumb("host-lily",false)}">${esc(text)}`; show(el, true); } else show(el, false); }
const STEER_TIP = () => tilt.on ? "Tilt or drag to dodge fish on the way down." : "Drag sideways to dodge fish on the way down.";
const REEL_TIP = () => (tilt.on?"Tilt or drag":"Drag")+" left and right through fish to catch more!";

/* ---------- optional tilt steering (drag always works) ----------
 * The app sends gravity through LilyhookHost.motion(x, y, z) (Android's
 * PixelGravity module at about 30 Hz, Core Motion on iOS). The web uses
 * deviceorientation. x is the display-right component: + is tilted right.
 * A steady hold calibrates once. The grip survives casts and drag overrides. */
const TILT_RANGE=.42;
const tilt={on:false,x:null,zero:null,web:false,at:0,samples:[]};
function recenter(){
  tilt.samples.length=0;tilt.zero=null;tilt.x=null;
}
function motion(x){
  if(mode==="tank" || !active || !tilt.on || !Number.isFinite(x) || Math.abs(x)>1.05)return;
  tilt.x=x;tilt.at=performance.now();
  if(tilt.zero==null){
    const samples=tilt.samples;
    if(samples.length && Math.abs(x-samples[0])>.035)samples.length=0;
    samples.push(x);
    if(samples.length>=5)tilt.zero=samples.reduce((a,b)=>a+b,0)/samples.length;
  }
}
function onOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  const b = e.beta * Math.PI / 180, gm = e.gamma * Math.PI / 180;
  const x = Math.cos(b) * Math.sin(gm), y = -Math.sin(b);
  const a = (screen.orientation && screen.orientation.angle) || 0;
  motion(a === 90 ? -y : a === 270 ? y : a === 180 ? -x : x);
}
async function wantTilt(on) {
  tilt.on = on; recenter();
  if (!on) tilt.x = null;
  if (NATIVE) { post("motion", on); return true; }
  if (!on) { removeEventListener("deviceorientation", onOrientation); tilt.web = false; return true; }
  const D = window.DeviceOrientationEvent;
  if (!D) {tilt.on=false;return false;}
  if (typeof D.requestPermission === "function") { try { if (await D.requestPermission() !== "granted")throw Error(); } catch { tilt.on=false;return false; } }
  if (!tilt.web) { addEventListener("deviceorientation", onOrientation); tilt.web = true; }
  return true;
}
function tiltSteer(dt) {
  if (!tilt.on || drag || tilt.zero==null || tilt.x==null)return;
  if(performance.now()-tilt.at>350){input={x:g.hook.x};return;}
  const cur = input ? input.x : g.hook.x;

  const target = Math.max(-1, Math.min(1, (tilt.x - tilt.zero) / TILT_RANGE)) * BB.HALF;
  input = { x: cur + (target - cur) * Math.min(1, dt * 12) };
}

/* Comfort settings: reduce motion (no shake, softer bursts, still hints)
 * and larger text in sheets. */
function applyComfort() {
  document.body.classList.toggle("calm", !!save.settings.calm);
  document.body.classList.toggle("big", !!save.settings.big);
  if (R) R.setCalm(!!save.settings.calm);
}
const toasts = [];
let toastTimer;
function toast(html, cls = "", ms = 1400) { toasts.push([html, cls, ms]); if (toasts.length === 1) nextToast(); }
function nextToast() {
  if (!toasts.length) return;
  const [html, cls, ms] = toasts[0], t = $("#toast");
  t.innerHTML = html; t.className = "toast show " + cls;
  toastTimer=setTimeout(() => { t.className = "toast " + cls; toastTimer=setTimeout(() => { toasts.shift(); nextToast(); }, 220); }, ms);
}
function tankCount(id) { return save.tanks[id].fish.length; }
const capacity=id=>BB.capacity(save,id);
const tankName=id=>id==="bowl"&&capacity(id)===BB.TANK_BY_ID.bowl.expanded?"Large Bowl":BB.TANK_BY_ID[id].name;
function tankRoom(id) { return capacity(id) - tankCount(id); }
let pinned=null;
const castsLeft=key=>NATIVE && !review && !full ? BB.remaining(save,key) : 0;
const currentTrip=()=>castsLeft(save.trip) ? BB.activeTrip(save) : null;
const destination=key=>BB.SPOTS[key]||BB.WATER_BY_ID[key];
// Side spots and waters share one request system, keyed by place.
const placeHere=()=>spotFor(save.water)||save.water;
const placeOpen=key=>BB.SPOTS[key]?BB.spotOpen(save,key,full):waterOpen(key);
const BONUS=[BB.BY_ID.bass,...Object.values(BB.SPOTS).flatMap(s=>s.fish.map(id=>BB.BY_ID[id]))];
const countLabel=n=>n+" cast"+(n===1?"":"s");
function spotFor(id){
  if(save.spot && currentTrip()===save.spot && id===save.water)return save.spot;
  return BB.spotOpen(save,save.spot,full) && BB.SPOTS[save.spot].water===id ? save.spot : null;
}
function dailyLine(ds){
  const min=BB.BY_ID[ds.sp].min;
  const line=BB.UPGRADES.line.levels.find(n=>n>=min);
  return min>BB.lineDepth(save.up) ? " · needs a "+line+" m Line" : "";
}
let hudDay, nextDayCheck=0;
function refreshHud() {
  hudDay=dayKey();
  if(booted && mode==="dock" && dockSeed!=null)prepareSchool();
  $("#pearl-count").textContent = save.pearls.toLocaleString();
  $("#pearls").setAttribute("aria-label",save.pearls.toLocaleString()+" pearls");
  $("#pearls").disabled=mode!=="dock";
  const w = W();
  $("#water-name").textContent = BB.SPOTS[spotFor(w.id)]?.name || w.name;
  $("#spot-label").textContent = `${w.dark ? "Always dark" : BB.WEATHER.find((x) => x.id === save.weather).name} · ${BB.LURE_BY_ID[save.lure].name}`;
  $("#guide-count").textContent = `${BB.guideCount(save, save.water)}/10`;
  const t = save.tank;
  $("#tank-count").textContent = `${tankCount(t)}/${capacity(t)}`;
  const ord = BB.orderOf(save.water, save.orders[save.water]);
  $("#orders-count").textContent = ord ? `${save.orders[save.water] + 1}/6` : "Done";
  const canBuy = ["line", "hook", "lantern"].some((k) => { const c = BB.upgradeCost(save.up, k); return c != null && c <= save.pearls && (full || !BB.upgradeNeedsFull(save.up, k)); });
  show($("#gear-dot"), canBuy);
  const ds = BB.dailyFor(dayKey(),full), done = save.daily.last === ds.day;
  const dw = BB.WATER_BY_ID[ds.water];
  $("#daily").removeAttribute("data-trips");
  $("#daily").innerHTML = `<b>Daily Spot</b> ${done ? "✓ done · " : ""}${esc(dw.name)}${dw.dark ? "" : " · " + BB.WEATHER.find((x) => x.id === ds.weather).name} · ${esc(BB.BY_ID[ds.sp].name)}${dailyLine(ds)}`;
  if(pinned && (!waterOpen(pinned.water)||save.guide[pinned.id]?.n>pinned.atCount))pinned=null;
  if(pinned)$("#daily").innerHTML=`<b>Book pin</b> ${destination(pinned.spot||pinned.water).name} · ${pinned.min}–${pinned.max} m`;
  const trip=currentTrip();
  if(trip)$("#daily").innerHTML=`<b>Free trip</b> ${countLabel(castsLeft(trip))} left · Map`;
  $("#daily").classList.toggle("done", !trip && !pinned && done && waterOpen(ds.water));
}
function setMode(m) {
  if(m!=="dock"){dismissInvitation();hideGuest();}
  if(m!=="tank" && rotated)turnRoom(false);
  if(mode==="tank"||m==="tank"){tilt.x=null;drag=null;}
  mode = m; view.mode = m === "fishing" || m === "flying" ? "fishing" : m;
  show($("#dock-ui"), m === "dock");
  show($("#meter"), m === "meter");
  show($("#wildlife"),false);
  show($("#depth-pill"), m === "fishing" || m === "flying");
  show($("#slots"), m === "fishing");
  show($("#reel-now"), false);
  show($("#tank-ui"), m === "tank");
  show($("#drag-hint"), false);
  show($("#btn-settings"), m === "dock");
  if (m !== "tank") { document.body.classList.remove("relax"); R.setRelax(false); }
  refreshHud();
}

/* ---------- casting ---------- */
function beginMeter() { if (sheetOpen() || !booted) return; sfx.wake(); setMode("meter"); meterT = 0; }
// Roll once per dock visit. Power affects the drop corridor, not the
// species, size or colour. Keep the same seed when changing tackle.
let dockSeed, previewKey;
function castOptions(power) {
  return {
    spot:spotFor(save.water),calm:save.settings.calm,request:visits(save).active===placeHere(),
    protectedFish:[pinned?.id,BB.orderOf(save.water,save.orders[save.water])?.sp,BB.dailyFor(dayKey(),full).sp],
    casts:save.casts,cleanup:save.cleanup,tutorial:tipsOn(),scatter:!!save.settings.scatter,
    seed: debug.seed ?? dockSeed, water:save.water, weather:save.weather,
    lure:save.lure, upgrades:BB.tripGear(save,currentTrip()), relics:save.relics, power, x:.6
  };
}
function prepareSchool(){
  const o=castOptions(0);
  const key=JSON.stringify([o.seed,o.water,o.weather,o.lure,o.upgrades,o.scatter,o.spot]);
  if(key===previewKey)return;
  R.previewSchool(BB.createCast(o));
  previewKey=key;
}
function releaseCast() {
  const power = meterValue();
  if(!save.cleanup.seed){save.cleanup.seed=Math.floor(Math.random()*2147483646)+1;store();}
  g = BB.createCast(castOptions(power));
  g.trip=currentTrip();
  view.castNumber=save.casts;
  const variant=(save.casts+(dockSeed>>>5)%2)%3;
  const flex=(.68+power*.45)*[.86,1,1.1][variant];
  view.stroke={flex,arc:save.settings.calm?1.6:1.25+power*.85+variant*.22};
  view.entry=0;
  $("#depth").textContent="0";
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
    if(ev.type==="peek"){
      const clue=ev.kind==="cave"?"cave":"peek";
      if(save.settings.tips && !save.journal.memories[clue]){
        save.journal.memories[clue]=dayKey();
        toast(ev.bait?"Bait draws it out · sweep on the way up":ev.kind==="cave"?"Watch the cave · sweep when the goby emerges":ev.kind==="grass"?"Watch the grass · sweep when it emerges":"Eyes in the sand · wait for the turn","",1800);
      }
    }else if(ev.type==="cleanup"){
      sfx.tap();buzz(10);toast(esc(BB.FINDS[ev.id].name)+" · crew notified","",1100);
    }else if (ev.type === "catch" || ev.type === "snag") {
      const sp = BB.BY_ID[ev.sp], fresh = !save.guide[ev.sp] && !g.caught.slice(0, -1).some((f) => f.sp === ev.sp);
      R.dip(); sfx.catch(g.caught.length);
      if(sp.rarity==="legend")sfx.legend();else if(ev.rare)sfx.rare();
      if(sp.rarity==="legend" || BB.SIZES[ev.size]?.id==="crown")R.celebrate(hx,hy); buzz(ev.rare ? [20, 40, 30] : 18);
      R.burst(hx, hy, ev.rare ? 40 : 18, ev.rare ? 3.5 : 2.4);
      if (ev.type === "snag") { sfx.snag(); R.shake(0.35); toast(`Snagged a ${esc(sp.name)}!<small>Reeling in</small>`, "", 1300); }
      else if (ev.rare) toast(`✦ ${BB.FINISHES[ev.finish]||"Rare colour"} · ${esc(sp.name)}!`, "rare", 1600);
      else if (sp.rarity === "legend") toast(`${esc(sp.name)}!!<small>The legend of ${esc(W().name)}</small>`, "rare", 2200);
      else if (fresh) toast(`New! ${esc(sp.name)}`, "", 1200);
      renderSlots();
      if (g.caught.length >= g.slots) toast("Line full!", "", 900);
    } else if (ev.type === "turtle") { sfx.turtle(); buzz(30); R.shake(0.25); toast("Bonk! Slow turtle", "", 800); }
    else if (ev.type === "log" || ev.type === "pillar") { sfx.bonk(); buzz(12); }
    else if (ev.type === "puffer") { sfx.puff(); buzz(30); R.shake(0.3); toast("Puff!", "", 700); }
    else if(ev.type==="rush") {
      const label=ev.kind==="eel"?"Passing eel · just visiting":ev.chase?
        (BB.tripGear(save,g.trip).line?"Bass chase · catch either fish!":"Aim for the minnow · bass need the 30 m Line"):"Fast fish · sweep across its path!";
      $("#wildlife").textContent=label;
      show($("#wildlife"),true);
      g.rushUntil=g.t+1.9;
    }
    else if(ev.type==="weakRod"){
      $("#wildlife").textContent="Bass slipped free · upgrade Line to 30 m";
      g.rushUntil=g.t+1.5;
    }
    else if (ev.type === "shock") {
      sfx.zap(); buzz([15, 30, 15]); R.shake(0.3);
      toast(ev.sp ? `Zap! A ${esc(BB.BY_ID[ev.sp].name)} wriggled free` : "Zap! Eel", "", 1100); renderSlots();
    }
    else if (ev.type === "bubble") { sfx.bubble(); buzz(6); }
    else if (ev.type === "relic") { sfx.chime(); buzz([20, 30, 20]); R.burst(hx, hy, 30, 3); toast(`Found: ${esc(g.water.relics.find((r) => r.id === ev.id).name)}`, "rare", 1600); }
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
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    if(wideRoom()){
      drag={id:e.pointerId,wide:true,start:rotated?e.clientY:e.clientX,pan:R.pan,x:nx,y:ny};
      canvas.setPointerCapture(e.pointerId);return;
    }
    if (R.ripple(nx, ny)) {
      sfx.ripple(); buzz(6); show($("#tank-hint"), false);
      drag = { id: e.pointerId, tank: true, ripple: true, t: performance.now() };
      canvas.setPointerCapture(e.pointerId); return;
    }
    const hit = R.tankTap(nx, ny);
    if (hit.glass || hit.fish >= 0) { sfx.glass(); buzz(8); show($("#tank-hint"), false); }
    if (hit.fish >= 0) tapFish();
    drag = { id: e.pointerId, x0: e.clientX, tank: true };
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if(drag.wide){
    const dx=(rotated?e.clientY:e.clientX)-drag.start;
    if(Math.abs(dx)>7)drag.moved=true;
    if(drag.moved)viewAt(drag.pan-2*dx/canvas.clientWidth);
    return;
  }
  if (drag.ripple) {
    const now = performance.now(); if (now - drag.t < 90) return; drag.t = now;
    const r = canvas.getBoundingClientRect();
    R.ripple(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); return;
  }
  if (drag.tank) { R.yaw(-(e.clientX - drag.x0) * 0.004); drag.x0 = e.clientX; return; }
  const target = drag.hx0 + ((e.clientX - drag.x0) / R.pxPerMetre()) * 1.35;
  input = { x: Math.max(-BB.HALF, Math.min(BB.HALF, target)) };
  if (Math.abs(e.clientX - drag.x0) > 20 && g && g.phase === "drop") show($("#drag-hint"), false);
});
const endDrag = (e) => {
  if (mode === "meter") { releaseCast(); return; }
  if (drag && drag.id === e.pointerId) {
    if(drag.wide&&!drag.moved&&e.type==="pointerup"&&mode==="tank"){
      const [x,y]=rotated?[-drag.y,drag.x]:[drag.x,drag.y];
      if(R.ripple(x,y))sfx.ripple();
      else{
        const hit=R.tankTap(x,y);
        if(hit.fish>=0)tapFish();
        if(hit.glass)sfx.glass();
      }
    }
    drag = null;
  }
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
addEventListener("keydown", (e) => {
  if(sheetOpen())return;
  if (e.key === "ArrowLeft") keys.left = true;
  if (e.key === "ArrowRight") keys.right = true;
  if (e.target.closest?.("button,select,input"))return;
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
let previousFocus,refreshSheet,storeTarget;
let swipeUntil=0;
const resetSwipe=swipeBack(sheet,()=>{
  if(!["dock","tank"].includes(mode) || editing || !sheetOpen())return;
  swipeUntil=performance.now()+320;
  sfx.tap();closeSheet();
});
function menu(html,onClose){
  openSheet('<div class="swipe-strip" aria-hidden="true"></div>'+html,onClose);
  sheet.setAttribute("data-swipe","");
}
function openSheet(html,onClose){
  refreshSheet=null;
  resetSwipe();
  sheet.removeAttribute("data-swipe");
  hideGuest();
  dismissInvitation();
  if(veil.hidden)previousFocus=document.activeElement;
  const old=sheet.contains(document.activeElement)?document.activeElement:null;
  const index=old?[...sheet.querySelectorAll("button,select")].indexOf(old):-1;
  const scroll=sheet.scrollTop, title=sheet.querySelector("h2")?.textContent;
  sheet.innerHTML=html;veil.hidden=false;veil.onclose=onClose||null;
  const heading=sheet.querySelector("h2")?.textContent;
  sheet.setAttribute("aria-label",heading||"Lilyhook Bay");
  const target=title===heading && index>=0?sheet.querySelectorAll("button,select")[index]:null;
  sheet.scrollTop=target?scroll:0;
  (target&&!target.disabled?target:sheet).focus({preventScroll:true});
}
addEventListener("keydown",e=>{
  if(e.key==="Escape"){back();return;}
  if(e.key!=="Tab"||veil.hidden)return;
  const items=[...sheet.querySelectorAll("button:enabled,select:enabled,a[href]")];
  if(!items.length)return;
  const i=items.indexOf(document.activeElement);
  if(i<0 || (e.shiftKey?i===0:i===items.length-1)){
    e.preventDefault();items[e.shiftKey?items.length-1:0].focus();
  }
});
function closeSheet() { resetSwipe();sheet.removeAttribute("data-swipe"); veil.hidden = true; const f = veil.onclose; veil.onclose = null; if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true}); if (f) f(); refreshHud(); }
veil.addEventListener("pointerdown", (e) => { if (e.target === veil && mode !== "results") closeSheet(); });
sheet.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) { sfx.tap(); closeSheet(); } });
const closeRow = '<div class="row"><button class="ghost" data-close>Close</button></div>';
const pearl = '<i class="pearl" aria-hidden="true"></i>';

/* The Full Game sheet. In the app the shell shows the store sheet (with the
 * current store controls); on the web it explains where to get it. */
const lockIcon='<svg aria-hidden="true" width="14" height="16" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8V5a4 4 0 0 1 8 0v3"/><rect x="2" y="8" width="12" height="9" rx="2"/></svg>';
const lockedLabel=`<span class="paid">${lockIcon} Full Game</span>`;
function openStore(preview) {
  if(!NATIVE){window.top.location.href="/apps/lilyhook-bay/";return;}
  dismissInvitation();
  if(NATIVE)storeTarget={refresh:sheetOpen()?refreshSheet:null,scroll:sheet.scrollTop};
  sfx.tap();
  if (NATIVE) { post("store", preview || null); return; }
  openSheet(`<h2>Full Game</h2>
    <p class="sub">Explore Kelp Cove, Lantern Garden and Midnight Deep, plus Coral Atoll and River Bend. Find 40 more fish, earn four more tanks and unlock 21 decorations.</p>
    <p class="lockline">One purchase · no ads · no subscription</p>
    <p class="sub">Play Lily Pond free here. <a href="/apps/lilyhook-bay/" target="_top">Find the mobile game</a> for the other waters.</p>${closeRow}`);
}

// Size and rarity tags carry a shape as well as a colour.
const SIZE_MARK = ["•", "••", "•••", "♛"];
const sizeTag = (f) => `<span class="tag ${BB.SIZES[f.size].id}"><i aria-hidden="true">${SIZE_MARK[f.size]}</i> ${BB.SIZES[f.size].name}</span>`;
const persTag = (f) => `<span class="tag">${BB.PERSONALITIES[f.pers].name}</span>`;
function orderLine(o) {
  const bits = [];
  if (o.size) bits.push(BB.SIZES[o.size].name + "+");
  if (o.pers) bits.push(BB.PERSONALITIES[BB.PERS_BY_ID[o.pers]].name);
  bits.push(BB.BY_ID[o.sp].name);
  return bits.join(" ");
}

// Persist only settlement inputs. Reopening never chooses or banks a catch.
function checkpoint(cast){
  const fields=["caught","lost","deepest","scale","pearls","weather","spot","trip","perfect",
    "relic","find","sighting","observed","calmPass"];
  return {id:Date.now()+"-"+Math.random(),water:cast.water.id,started:!!cast.run?.started,
    ...Object.fromEntries(fields.map(key=>[key,cast[key]]))};
}
function resumeResults(){
  const p=save.pending;
  if(p==null)return;
  const w=BB.WATER_BY_ID[p.water];
  if(typeof p.id!=="string" || !p.id || !Object.hasOwn(BB.WATER_BY_ID,p.water)
    || !BB.WEATHER.some(x=>x.id===p.weather)
    || ![p.deepest,p.scale,p.pearls].every(x=>Number.isFinite(x)&&x>=0) || !p.scale
    || !Array.isArray(p.lost) || !Array.isArray(p.caught) || p.caught.length>8
    || !p.caught.every(f=>f && Object.hasOwn(BB.BY_ID,f.sp) && Number.isInteger(f.size)
      && BB.SIZES[f.size] && Number.isInteger(f.pers) && BB.PERSONALITIES[f.pers]
      && (f.finish==null || Number.isInteger(f.finish)&&BB.FINISHES[f.finish]))
    || (p.trip!=null&&!Object.hasOwn(BB.TRIPS,p.trip))
    || (p.spot!=null&&!Object.hasOwn(BB.SPOTS,p.spot))
    || (p.relic!=null&&!w.relics.some(r=>r.id===p.relic.id))
    || (p.find!=null&&(!Object.hasOwn(BB.FINDS,p.find.id)||p.find.letter&&!Object.hasOwn(BB.LETTERS,p.find.letter)))){
    save.pending=null;store();return;
  }
  g={...p,water:w,run:{started:p.started},phase:"done",banked:false};
  showResults();
}
function showResults() {
  if(!save.pending){save.pending=checkpoint(g);store();}
  setMode("results");
  const water = g.water, ord = (!g.trip || waterOpen(water.id)) ? BB.orderOf(water.id, save.orders[water.id]) : null;
  const trial=g.trip && g.trip===currentTrip() ? g.trip : null;
  const found=g.find?.got?BB.FINDS[g.find.id]:null;
  const cleanup=found?`<div class="orderbox"><b>Harbour cleanup +${found.value} pearls · ${esc(found.name)}</b><br>${g.find.letter?`<details><summary>Open note · saved in Book</summary>${esc(BB.LETTERS[g.find.letter])}</details>`:esc(found.text)}</div>`:"";
  const choice = {};           // i -> "keep" | "release" | "give"
  const seen = {};
  const target = save.tank;
  // Give the player the new spaces in the very haul that earns them.
  // Only finishCast writes progress, even if this sheet redraws many times.
  const grows = !BB.largeEarned(save) &&
    BB.WATER_BY_ID.lily.species.every(id=>save.guide[id] || g.caught.some(f=>f.sp===id));
  const limitOf = (id) => id==="bowl" && grows ? BB.TANK_BY_ID.bowl.expanded : capacity(id);
  const limit = limitOf(target);
  // A kept fish goes to the current tank unless the player picks another tank
  // or a resident to replace. Nothing leaves a tank until finishCast.
  const dest = {}, swap = {};
  const filled = (id, skip) => tankCount(id) + Object.keys(choice)
    .filter((i) => i !== String(skip) && choice[i] === "keep" && !swap[i] && (dest[i] || target) === id).length;
  const room = (id = target, skip) => limitOf(id) - filled(id, skip);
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
      if (swap[i]) total += BB.fishValue(swap[i]);
      const blocked = c !== "keep" && room() <= 0;
      const where = swap[i] ? `Replaces ${esc(BB.BY_ID[swap[i].sp].name)}` : dest[i] ? `Goes to ${esc(tankName(dest[i]))}` : "";
      const canGive = BB.matchesOrder(ord, f) && (given < 0 || given === i);
      return `<div class="card"><img alt="" src="${R.thumb(f.sp, f.finish??f.rare)}"><div><div class="name">${esc(sp.name)}</div>
        <div class="tags">${f.isNew ? '<span class="tag new">New</span>' : ""}${sizeTag(f)}${persTag(f)}${finishLabel(f)}</div>${where?`<div class="where">${where}</div>`:""}</div>
        <div class="choice">${canGive ? `<button data-c="give" aria-pressed="${c==="give"}" data-i="${i}" class="${c === "give" ? "on order" : ""}">Give to ${esc(water.local.name)}</button>` : ""}
        <button aria-label="${blocked?"Make room for":where?"Change where to keep":"Keep"} ${esc(sp.name)}" aria-pressed="${c==='keep'}" data-c="keep" data-i="${i}" class="${c === "keep" ? "on" : ""}">${blocked?"Make room":where?"Keep · Change":"Keep"}</button>
        <button aria-label="Release ${esc(sp.name)} for ${val} pearls" aria-pressed="${c==='release'}" data-c="release" data-i="${i}" class="${c === "release" ? "on" : ""}">Release +${val.toLocaleString()} ${pearl}</button></div></div>`;
    }).join("");
    const relic = g.relic && g.relic.got ? water.relics.find((r) => r.id === g.relic.id) : null;
    const lost = g.lost.length ? ` · ${g.lost.length} wriggled free` : "";
    openSheet(`<h2>${g.caught.length ? `${g.caught.length} fish caught` : "Nothing this time"}</h2>
      <p class="sub">Deepest ${Math.round(g.deepest * g.scale)} m${g.pearls ? ` · ${g.pearls} pearls from bubbles` : ""}${relic ? ` · found the ${esc(relic.name)}` : ""}${lost}</p>
      ${trial?`<p class="sub">Free trip · Cast ${BB.TRIP_CASTS-castsLeft(trial)+1} of ${BB.TRIP_CASTS}</p>`:""}
      ${cleanup}
      ${ord && given >= 0 ? `<p class="orderbox"><b>${esc(water.local.name)}:</b> “${esc(ord.text)}”</p>` : ""}
      ${tipsOn() && g.caught.length ? `<p class="tip">Keep sends a fish to your tank. Release it for pearls. Every catch fills the Guide either way. <button class="linkish" id="skip-tips">Skip tips</button></p>` : ""}
      <div class="cards">${cards || '<p class="sub">Steer around fish on the way down, then sweep through them on the way up.</p>'}</div>
      <p class="total">${grows&&target==="bowl"?"Large Bowl earned!":esc(tankName(target))} ${filled(target)}/${limit} · release the rest for <span class="payout"><b>${total.toLocaleString()}</b> ${pearl}</span><br><small>Every fish you catch goes in the Guide, kept or not.</small></p>
      <div class="row"><button class="primary" id="res-done">${trial && castsLeft(trial)===1?"Return to Lily Pond":"Back to the pier"}</button></div>`);
    sheet.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => {
      const i = +b.dataset.i, c = b.dataset.c;
      if (c === "keep" && (choice[i] === "keep" ? swap[i] || dest[i] : room() <= 0)) { sfx.tap(); makeRoom(i); return; }
      delete dest[i]; delete swap[i];
      if (c === "give") given = i;
      else if (choice[i] === "give") given = -1;
      choice[i] = c; sfx.tap(); draw();
    });
    const resultCast=g;
    $("#res-done").onclick = () => {
      if(g===resultCast && !g.banked)finishCast(choice,given,total,relic,ord,dest,swap);
    };
    const skip = $("#skip-tips"); if (skip) skip.onclick = () => { save.settings.tips = false; sfx.tap(); draw(); };
  };
  const place = (i, tank, resident) => {
    if (given === i) given = -1;
    choice[i] = "keep"; delete dest[i]; delete swap[i];
    if (resident) swap[i] = resident;
    else if (tank !== target) dest[i] = tank;
    sfx.tap(); draw();
  };
  // Every tank is full, or only another one has space: offer that space first,
  // then the residents here. Favourites stay, and fish already leaving are gone.
  function makeRoom(i) {
    const f = g.caught[i], name = esc(BB.BY_ID[f.sp].name);
    const spaces = BB.TANKS.filter((t) => BB.tankOpen(save, t.id, full) && room(t.id, i) > 0);
    const leaving = Object.keys(swap).filter((k) => +k !== i).map((k) => swap[k]);
    const residents = save.tanks[target].fish.filter((r) => !leaving.includes(r));
    const loose = residents.filter((r) => !r.favourite && knownFish(r));
    openSheet(`<h2>Make room for ${name}</h2>
      ${spaces.length ? `<p class="sub">Another tank has space.</p><div class="spots">${spaces.map((t) => `<button class="spot" data-space="${t.id}"><b>Keep in ${esc(tankName(t.id))}</b><span>${room(t.id, i)} ${room(t.id, i) === 1 ? "space" : "spaces"} left</span></button>`).join("")}</div>` : ""}
      <p class="sub">${loose.length ? `${spaces.length ? "Or choose" : "Choose"} a fish to release from ${esc(tankName(target))}. Its Fish Book record stays.` : `Every fish in ${esc(tankName(target))} is a favourite or already leaving.`}${loose.length && loose.length < residents.length ? " Favourites are safe and not shown." : ""}</p>
      <div class="cards">${loose.map((r, k) => `<div class="card"><img alt="" src="${R.thumb(r.sp, r.finish??r.rare)}"><div><div class="name">${esc(BB.BY_ID[r.sp].name)}</div><div class="tags">${sizeTag(r)}${persTag(r)}${finishLabel(r)}</div></div>
        <div class="choice"><button data-out="${k}" aria-label="Release ${esc(BB.BY_ID[r.sp].name)} for ${BB.fishValue(r)} pearls">Release +${BB.fishValue(r).toLocaleString()} ${pearl}</button></div></div>`).join("")}</div>
      <div class="row"><button class="ghost" id="room-back">Back</button></div>`);
    $("#room-back").onclick = () => { sfx.tap(); draw(); };
    sheet.querySelectorAll("[data-space]").forEach((b) => b.onclick = () => place(i, b.dataset.space));
    sheet.querySelectorAll("[data-out]").forEach((b) => b.onclick = () => {
      const r = loose[+b.dataset.out];
      if (!(r.rare || r.finish >= 2)) { place(i, target, r); return; }
      sfx.tap();
      openSheet(`<h2>Release your ${BB.FINISHES[r.finish ?? 2]} ${esc(BB.BY_ID[r.sp].name)}?</h2>
        <p class="sub">${name} takes its place. Its Fish Book record stays.</p>
        <div class="row"><button class="ghost" id="room-back">Back</button><button class="primary" id="confirm-swap">Release for ${BB.fishValue(r)} ${pearl}</button></div>`);
      $("#room-back").onclick = () => { sfx.tap(); makeRoom(i); };
      $("#confirm-swap").onclick = () => place(i, target, r);
    });
  }
  draw();
}

/* Apply a cast: Guide, pearls, tank, order, relics, Daily Spot, rewards. */
function finishCast(choice, given, total, relic, ord, dest = {}, swap = {}) {
  save.pending=null;
  const water = g.water, notes = [];
  recordTrip(water);
  const q=visits(save);
  const newPass=g.calmPass&&!q.puffer;
  const complete=resolveTrip(save,g,dayKey());
  if(complete)notes.push(["Postcard in Orders · "+complete.title,"rare",2200]);
  else if(newPass)notes.push(["Room to breathe · saved in your Book","",1900]);
  if(g.caught.length>=2 && tipsOn())save.settings.swept=true;
  const completedBefore=BB.completedWaters(save);
  const before = BB.guideCount(save, water.id);
  save.pearls += total+BB.bankFind(save,g); save.casts++;
  // tipsOn() expires first-trip coaching. Keep the preference for discovery clues.
  g.caught.forEach((f, i) => {
    const e = save.guide[f.sp] || (save.guide[f.sp] = { n: 0, best: 0, rare: false });
    if(!e.n)e.first=dayKey();
    e.last=dayKey(); e.weather=g.weather;
    if (f.finish != null) {
      e.finishes ??= BB.FINISHES.map(()=>0);
      e.finishes[f.finish]++;
      e.latestFinish = f.finish;
    }
    if(f.rare)e.colours=(e.colours||0)+1;
    e.n++; e.best = Math.max(e.best, f.size); e.rare = e.rare || f.rare;
  });
  for(const c of BB.awardGravel(save,full))notes.push([c.name+" complete!<small>"+c.reward+" gravel earned</small>","rare",2200]);
  // Commit the complete Guide first so catch order cannot affect capacity.
  g.caught.forEach((f,i)=>{
    if(choice[i] !== "keep")return;
    const newcomer=()=>({uid:BB.nextResident(save), sp:f.sp, size:f.size, pers:f.pers, rare:f.rare, finish:f.finish});
    const here=save.tanks[save.tank].fish, old=swap[i], at=old && !old.favourite ? here.indexOf(old) : -1;
    if(at>=0){here[at]=newcomer();return;}
    if(old)save.pearls-=BB.fishValue(old);   // its tank closed, so it stays
    const id=dest[i] && BB.tankOpen(save,dest[i],full) ? dest[i] : save.tank;
    if(tankRoom(id)>0)save.tanks[id].fish.push(newcomer());
    else save.pearls+=BB.fishValue(f);
  });
  if (given >= 0 && ord) {
    R.thanks(); sfx.thanks();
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
  if(water.id==="lily" && before<5 && after>=5)notes.push(["Reed Inlet opened!<small>Find two bonus fish on the map.</small>","rare",2400]);
  if(before<water.species.length && after===water.species.length && water.id==="lily")
    notes.push(["Large Bowl earned!<small>Room for eight fish, free at home.</small>","rare",2600]);
  if(full && completedBefore<2 && BB.completedWaters(save)>=2)
    notes.push(["Panorama earned!<small>Visit Tanks to meet your new 24-fish aquarium.</small>","rare",2600]);
  const prize=BB.spotReward(save,g.spot);
  if(prize){
    save.decos[prize]=1;
    notes.push([`Every ${esc(BB.SPOTS[g.spot].name)} fish found!<small>${esc(BB.DECO_BY_ID[prize].name)} for your tank</small>`,"rare",2400]);
  }
  const tank = BB.TANKS.find((t) => t.water === water.id && !t.free);
  if (tank && full && before < 5 && after >= 5) notes.push([`${esc(tank.name)} unlocked!<small>A new tank for your fish</small>`, "rare", 2200]);
  if (after === 10 && !save.done[water.id]) {
    save.done[water.id] = 1; save.bobbers[water.id] = 1; save.frames[water.id] = 1;
    if (water.id === "lily") save.decos.pebbles = 1;
    notes.push([`${esc(water.name)} Guide complete!<small>New bobber and photo frame${water.id === "lily" ? ", plus Zen Pebbles" : ""}</small>`, "rare", 2800]);
  }
  // Daily Spot: catch the day's fish in its water and weather.
  const ds = BB.dailyFor(dayKey(),full);
  if (BB.stampDaily(save,g,ds)) {
    const bonus = Math.round(80 * water.pay); save.pearls += bonus;
    let extra = `+${bonus} pearls · stamp ${save.daily.stamps}`;
    const d = BB.DAILY_REWARDS[save.daily.stamps];
    if (d) { save.decos[d] = 1; extra += ` · ${BB.DECO_BY_ID[d].name}`; }
    notes.push([`Daily Spot done!<small>${esc(extra)}</small>`, "rare", 2400]);
  }
  // Commit one use in the same save as the haul, including a settled miss.
  // The result button already guards both cast identity and banked state.
  const trip=currentTrip();
  const ended=trip && g.trip===trip && castsLeft(trip)===1;
  if(trip && g.trip===trip){
    save.freeTrip=trip;
    save.tripUses[trip]=(save.tripUses[trip]||0)+1;
    if(ended){
      save.trip=null;save.water="lily";save.spot=null;save.weather="clear";
    }
  }
  const propose=!trip && !review && !guestShown && !g.run?.started && !notes.length && !g.find?.got && !g.sighting && !tipsOn()
    && !canInvite(save,{native:NATIVE,review,full,confirmed,online:navigator.onLine})
    && offer(save,BB.mulberry32(BB.hashSeed("guest:"+dockSeed+":"+save.casts))(),placeHere());
  if(propose)q.next=save.casts+5;
  if(NATIVE && !review && !full){
    const offers=save.journal.offers;
    if(ended&&!offers.trip)offers.tripDue=trip;
    if(!offers.page && BB.guideCount(save,"lily")===10)offers.pageDue=true;
  }
  store();
  if(ended)R.setWater("lily","clear");
  closeSheet(); toDock();
  if(propose){guestShown=true;guestWater=placeHere();showGuest();}
  invitePending=!trip && !propose && NATIVE && !save.journal.invited && !full && !review && !notes.length;
  offerReady=performance.now()+350+notes.length*50;
  notes.forEach((n, i) => setTimeout(() => { sfx.chime(); toast(...n); }, 300 + i * 50));
}

function toDock() {
  if(g || dockSeed==null) dockSeed=(Date.now() ^ (save.casts * 7919)) >>> 0;
  view.entry=1;
  g = null; view.g = null; view.flight=0; setMode("dock");
  view.hookX = R.ROD_TIP.x; view.hookY = 0.6; view.bobberX = R.ROD_TIP.x; view.bobberY = R.ROD_TIP.y - 0.6;
  if(deferredAccess!==null){const next=deferredAccess;deferredAccess=null;setAccess(next);}
  $("#cast-hint").textContent = save.casts ? "Hold anywhere to cast" : "Hold anywhere, release to cast";
}

// Selection is a preview until Fish here. No travel fee, no forced store.
const landmarks={
  lily:["Reed beds","Mossy ledges","Catfish arch"],
  kelp:["Shell banks","Sea fans","The broken mast"],
  lantern:["Lotus roots","Garden terraces","Stone grotto"],
  deep:["Violet shelves","Basalt ridge","Sunken ribs"]
};
const chart=`<svg class="chart" viewBox="0 0 380 260" preserveAspectRatio="none" aria-hidden="true">
 <defs>
  <pattern id="waves" width="38" height="22" patternUnits="userSpaceOnUse"><path d="M2 5q5 5 10 0t10 0" fill="none" stroke="#b7eece" stroke-width="2" opacity=".48"/></pattern>
  <g id="isle"><path d="M-67 7Q-90-12-47-20T-9-43Q14-55 36-24T72-4Q94 22 35 28T-67 7" fill="#91c084" stroke="#fce3ac" stroke-width="7"/><path d="M-49-4Q-22-12-8-33Q13-48 34-10" fill="#639e77"/></g>
  <g id="pine"><path d="M0 0v-25" stroke="#824d36" stroke-width="4"/><path d="M-11-8L0-43 11-8" fill="#206354"/><path d="M-6-14L0-40 1-14" fill="#459472"/></g>
 </defs>
 <rect width="380" height="260" fill="#57b8bc"/><rect width="380" height="260" fill="url(#waves)"/>
 <path d="M82 66 Q215 158 294 58 Q185 148 296 185 Q185 102 85 195 Q184 127 82 66" fill="none" stroke="#fff2ce" stroke-width="3" stroke-dasharray="5 6"/>
 <g transform="translate(90 59)"><use href="#isle"/><use href="#pine" x="-36"/><use href="#pine" x="-17" y="-9"/><ellipse cx="16" cy="-6" rx="29" ry="12" fill="#a2e3da"/></g>
 <g transform="translate(289 59)"><use href="#isle"/><path d="M-41-5l8-36h13l7 36" fill="#fff5d5"/><path d="M-40-16h24M-35-31h17M-37-44h21" stroke="#d95d40" stroke-width="7"/><use href="#pine" x="30"/></g>
 <g transform="translate(90 189)"><use href="#isle"/><path d="M-30-5v-24M23-5v-24M-40-31H35" stroke="#883b34" stroke-width="7"/><path d="M-45-39Q-6-32 40-39" stroke="#443d50" fill="none" stroke-width="7"/><circle cy="-21" r="8" fill="#ff966c"/></g>
 <g transform="translate(290 189)"><ellipse rx="76" ry="38" fill="#407e9f"/><path d="M-58 9l28-49 16 23 23-40 31 39 9-8 18 35" fill="#48557a"/><path d="M-11-23l20-34 17 22-17-5" fill="#a4b2ce"/></g>
 </svg>`;
const hosts={lily:"maple-pier",kelp:"captain-brine",lantern:"old-juniper",deep:"professor-pip"};
function fishingTip(w,fish,reach,wx){
  if(fish.min>reach)return "Your line stops at "+Math.round(reach)+" m. Try at least "+fish.min+" m for this one.";
  if(fish.only && fish.only!==wx)return "Choose "+fish.only+" for this fish. Even my best bait can’t change the weather.";
  if(w.dark)return "The Glow lure widens your lantern beam by 60%. Look for fish inside the light.";
  if(wx==="rain")return "Rain doubles the chance of a rare colour. A Shiny lure triples it again.";
  if(w.id==="kelp")return "A sprat asked for directions. Turns out it was one school over. Watch for puffers on the way down!";
  if(w.id==="lantern")return "The Raindrop Tetra only visits in rain. I put the kettle on when the clouds roll in.";
  return "Slip past the school on the way down. Sweep through it on the way up.";
}
function trialButton(key){
  const n=castsLeft(key);
  if(!n)return "";
  return `<button class="trial" data-trial="${key}"><span>${destination(key).name}</span>
    <b>${n===BB.TRIP_CASTS?"Try":"Resume"} ${countLabel(n)} free</b></button>`;
}
function openSpot(id=save.water,wx=save.weather,list=false,parent=null){
  const w=BB.WATER_BY_ID[id], open=waterOpen(id), reach=BB.reach(w,save.up)*w.scale;
  const pins=BB.WATERS.map(a=>`<button data-w="${a.id}" aria-pressed="${id===a.id}">
    <b>${a.name}</b><small>${waterOpen(a.id)?(a.id===save.water?"Here · ":"")+BB.guideCount(save,a.id)+"/10":castsLeft(a.id)?countLabel(castsLeft(a.id))+" free":lockedLabel}</small></button>`).join("");
  const chips=BB.WEATHER.map(x=>`<button data-x="${x.id}" class="${x.id===wx?"on":""}" aria-pressed="${x.id===wx}">${x.name}</button>`).join("");
  const available=w.species.map(k=>BB.BY_ID[k]).filter(s=>s.min<=reach&&(!s.only||s.only===wx));
  const clue=available.find(s=>!save.guide[s.id])||available[0];
  const note=w.dark?"Always dark · Bring a lantern":BB.WEATHER.find(x=>x.id===wx).note||"Clear skies";
  const target=pinned?.water===id?pinned:null;
  const aim=target?.spot && BB.spotOpen(save,target.spot,full)?target.spot:null;
  const hint=target ? `Book pin · ${aim?BB.SPOTS[aim].name+" · ":""}${target.min}–${target.max} m${target.only?" · "+target.only+" only":""}${target.min>reach?" · Upgrade your line":""}` :
    `Look for <b>${save.guide[clue.id]?clue.name:"a new fish"}</b> · ${clue.min}–${clue.max} m`;
  const again=()=>openSpot(id,wx,list,parent);
  const routes=Object.entries(BB.SPOTS).filter(([key,s])=>s.water===id &&
    (s.paid || BB.spotOpen(save,key,full)));
  const routeButtons=routes.filter(([key])=>open || !castsLeft(key)).map(([key,s])=>{
    const here=spotFor(id)===key,available=BB.spotOpen(save,key,full);
    const detail=available?(here?"Here · ":"")+s.fish.filter(k=>save.guide[k]).length+"/"+s.fish.length:lockedLabel;
    return `<button class="ghost" data-trip="${key}" aria-pressed="${here}">${s.name} · ${detail}</button>`;
  }).join("");
  menu(`<div class="sheet-head"><h2>Bay chart</h2><button class="ghost" id="layout">${list?"Map":"List"}</button></div>
    <div class="places ${list?"as-list":""}">${list?"":chart}${pins}</div>
    <div class="route"><b>${w.name}</b> · ${w.depth} m<br>${landmarks[id].join(" · ")}</div>
    ${open?`<div class="chips">${w.dark?"":chips}</div>
      <p class="sub small">${note} · Line reaches ${Math.round(reach)} m</p>
      <div class="clue">${hint}${target?'<button class="ghost" id="unpin">Unpin</button>':""}</div>${tip(hosts[id],fishingTip(w,target||clue,reach,wx))}`:castsLeft(id)?'':'<p class="sub">Included in Full Game</p>'}
    ${trialButton(id)}
    ${routes.map(([key])=>trialButton(key)).join("")}
    ${full && routes.some(([key])=>key==="river")?'<p class="sub small">River Bend · Trout and sockeye near the logs. Something bigger along the gravel.</p>':""}
    ${full && routes.some(([key])=>key==="reef")?'<p class="sub small">Coral Atoll · Try the sandy channel for clownfish, the wall for tangs and the coral tips for hawkfish.</p>':""}
    ${routeButtons?`<div class="row">${routeButtons}</div>`:""}
    ${id==="lily" && !BB.spotOpen(save,"inlet",full)?'<p class="sub small">Discover five pond species to visit Reed Inlet.</p>':""}
    <div class="row"><button class="ghost" data-close>${parent?"Book":"Back"}</button><button class="ghost" id="stall">Tackle</button>
    <button class="primary" id="travel">${open?(aim?"Fish "+BB.SPOTS[aim].name:"Fish here"):lockedLabel}</button></div>`,parent);
  refreshSheet=again;
  if($("#unpin"))$("#unpin").onclick=()=>{pinned=null;again();};
  $("#layout").onclick=()=>openSpot(id,wx,!list,parent);
  $("#stall").onclick=()=>openGear("gear",again);
  for(const b of sheet.querySelectorAll("[data-w]"))b.onclick=()=>{sfx.tap();openSpot(b.dataset.w,wx,list,parent);};
  for(const b of sheet.querySelectorAll("[data-x]"))b.onclick=()=>{sfx.tap();openSpot(id,b.dataset.x,list,parent);};
  for(const b of sheet.querySelectorAll("[data-trip]"))b.onclick=()=>travel(b.dataset.trip);
  $("#travel").onclick=()=>travel(aim);
  for(const button of sheet.querySelectorAll("[data-trial]"))button.onclick=()=>{
    const key=button.dataset.trial,n=castsLeft(key);
    if(!n)return again();
    const kit=BB.tripGear(save,key);
    menu(`<h2>${destination(key).name}</h2>
      <p class="sub">${save.freeTrip?"Free trip · "+countLabel(n)+" left":"Pick one place for your free trip. "+destination(key).name+" will be yours for three casts."}</p>
      <div class="clue">${BB.TRIPS[key].tip}<br>Trip gear · ${BB.lineDepth(kit)} m line${w.dark?" and lantern":""}</div>
      <p>Keep fish in your bowl or release them for pearls. When it is full, Make room lets a new fish swap in. Every catch stays in your Book.</p>
      <p>Each finished cast counts, even a miss. Leave and resume anytime. After this trip, return with Full Game.</p>
      <div class="row"><button class="ghost" data-close>Back</button><button class="primary" id="begin-trip">Fish free</button></div>`,again);
    $("#begin-trip").onclick=()=>travel(BB.SPOTS[key]?key:null,key);
  };
  function travel(spot,trip=null){
    if(trip && (trip!==(spot||id) || !castsLeft(trip)))return again();
    if(!trip && (!waterOpen(id) || (spot && !BB.spotOpen(save,spot,full)))){openStore(id);if(!NATIVE)veil.onclose=again;return;}
    save.trip=trip;
    if(trip)save.journal.invited=true;
    save.spot=spot;save.water=id;save.weather=w.dark?"clear":wx;
    R.setWater(id,save.weather,spot);store();sfx.tap();veil.onclose=null;closeSheet();
  }
}
function goDaily() {
  if(currentTrip() || $("#daily").hasAttribute("data-trips"))return openSpot();
  if(pinned)return openSpot(pinned.water,pinned.only||save.weather);
  const ds = BB.dailyFor(dayKey(),full);
  save.spot=null;save.water = ds.water; save.weather = ds.weather; R.setWater(save.water, save.weather); store(); sfx.tap(); refreshHud();
  const dw = BB.WATER_BY_ID[ds.water];
  toast(`${esc(dw.name)}${dw.dark ? "" : " · " + BB.WEATHER.find((x) => x.id === ds.weather).name}<small>Catch a ${esc(BB.BY_ID[ds.sp].name)} today${dailyLine(ds)}</small>`, "", 2000);
}

function journalCard(w) {
  const j=save.journal, list=Object.entries(visitors);
  const records=list.map(([id,label])=>{
    const seen=j.visitors[id];
    if(!seen)return '<li class="unknown">Undiscovered visitor</li>';
    return `<li><b>${label} × ${seen.n|0}</b><br>${esc(BB.WATER_BY_ID[seen.water]?.name||"Bay")} · ${seen.depth|0} m<br>First ${esc(seen.first)} · Last ${esc(seen.day)}</li>`;
  });
  const n=list.filter(([id])=>j.visitors[id]).length;
  const max=Math.max(0,...BB.WATERS.map(x=>j.depths[x.id]|0));
  const milestones=[["perfect","First perfect cast"],["harmony","First Harmony"],["cleanup","First cleanup"],["passage","Safe Passage · Sharks swim free"]];
  return `<details class="orderbox logbook"><summary>My fishing log · ${n}/${list.length} visitors</summary>
    <p>${landed(save)} landed · ${save.casts} casts · ${max?max+" m record":"Depth unrecorded"}</p>
    <p>${BB.SPECIES.filter(s=>save.guide[s.id]).length}/40 core species · ${BONUS.filter(s=>save.guide[s.id]).length}/${BONUS.length} bonus fish · ${Object.values(save.orders).reduce((a,b)=>a+b,0)}/24 orders · ${Object.keys(save.relics).length}/12 relics · ${save.daily.stamps} daily stamps</p>
    <h3>Visitors</h3><ul>${records.join("")}</ul>
    ${visits(save).puffer?tip("captain-brine","Room to breathe · You gave a puffer space to settle."):""}
    <h3>Memories</h3>${milestones.map(([k,label])=>`<p>${label} · ${esc(j.memories[k]||"—")}</p>`).join("")}
    <small>Depth, dates and sightings begin with this journal update.</small></details>`;
}
let guideFilter="all";
function guideControls(w,open) {
  if(!open)return "";
  const goal=pinned?.water===w.id?pinned:BB.BY_ID[BB.orderOf(w.id,save.orders[w.id])?.sp] ||
    w.species.map(id=>BB.BY_ID[id]).find(s=>!save.guide[s.id] && s.min<=BB.lineDepth(save.up)) ||
    BONUS.find(s=>s.spot && s.water===w.id && !save.guide[s.id] && s.min<BB.lineDepth(save.up) && BB.spotOpen(save,s.spot,full));
  const action=goal?`<button class="ghost goal" data-pin="${goal.id}">${goal===pinned?"Pinned":"Next trip"} · ${goal.spot?BB.SPOTS[goal.spot].name+" · ":""}${save.guide[goal.id]?esc(goal.name):"Mystery fish"} · ${goal.min}–${goal.max} m${goal.only?" · "+goal.only:""}${goal.min>BB.lineDepth(save.up)?" · Longer line needed":""} →</button>`:"";
  return action+'<div class="chips filters">'+Object.entries({all:"All",missing:"Missing",now:"In reach",tank:"In tank",rare:"Rare colour"}).map(([id,name])=>`<button class="${guideFilter===id?"on":""}" data-filter="${id}" aria-pressed="${guideFilter===id}">${name}</button>`).join("")+'</div>';
}
function homes(id){
  return BB.TANKS.filter(t=>save.tanks[t.id].fish.some(f=>f.sp===id)).map(t=>tankName(t.id));
}
function matchesFilter(s,e){
  switch(guideFilter){
    case "missing":return !e;
    case "now":return (s.id!=="bass" || save.up.line>=1) && s.min<=BB.lineDepth(save.up) && (!s.only||s.only===save.weather);
    case "rare":return e?.rare;
    case "tank":return homes(s.id).length>0;
    default:return true;
  }
}
function recordTrip(water){
  if(FRAMED) host.onTrip?.({score:g.caught.length,fish:g.caught.length,perfect:+!!g.perfect});
  const j=save.journal;
  j.depths[water.id]=Math.max(j.depths[water.id]||0,Math.round(g.deepest*g.scale));
  if(g.caught.length)j.returns++;
  if(g.perfect)j.memories.perfect??=dayKey();
  if(g.find?.got)j.memories.cleanup??=dayKey();
}
let guestShown=false, guestWater=null;
const guest=$("#guest");
function hideGuest(){
  guest.hidden=true;
  guestWater=null;
}
function showGuest(){
  const id=guestWater;
  if(!id || id!==placeHere() || mode!=="dock" || !invitation.hidden || review)return hideGuest();
  const r=requests[id];
  guest.innerHTML=tip(r.host,"Got a minute for a little fishing challenge?")+
    '<div class="actions"><button class="primary" id="listen">Hear more</button><button id="later">Later</button></div>';
  guest.hidden=false;
  $("#listen").onclick=()=>{
    hideGuest();
    openSheet(`<h2>${r.title}</h2>${tip(r.host,r.ask)}
      <p class="sub">Optional · No time limit · Earn a postcard</p>
      <div class="row"><button class="ghost" data-close>Later</button><button class="primary" id="accept-task">Take request</button></div>`);
    $("#accept-task").onclick=()=>{
      if(!placeOpen(id))return;
      const q=visits(save);
      q.active=id;q.tries=0;store();closeSheet();
      toast("Request saved in Orders");
    };
  };
  $("#later").onclick=()=>{hideGuest();$("#btn-orders").focus({preventScroll:true});};
}
function requestPanel(){
  const q=visits(save),id=q.active,r=requests[id];
  const cards=Object.keys(requests).filter(k=>q.cards[k]).map(k=>
    tip(requests[k].host,`<strong>${requests[k].title}</strong><br>${requests[k].card}<br><small>${requests[k].clue}</small>`));
  let task="";
  if(r){
    const goal=q.tries>=3?"Try an easier route · bring up any fish at "+destination(id).name+".":r.ask;
    task=`<section class="local-task"><h3>Local request · ${r.title}</h3>
      ${tip(r.host,placeOpen(id)?goal:"Paused until this water is available again.")}
      <button class="ghost" id="drop-task">Set aside</button></section>`;
  }
  return task+(cards.length?`<details class="orderbox"><summary>Postcards · ${cards.length}/${Object.keys(requests).length}</summary>${cards.join("")}</details>`:"");
}

let invitePending=false,confirmed=false,inviteWater="kelp",offerReady=0;
const invitation=$("#invitation");
function dismissInvitation(){
  invitePending=false;
  show(invitation,false);
}
function checkInvitation(){
  if(!active || mode!=="dock" || sheetOpen() || toasts.length || !invitation.hidden ||
     !guest.hidden || !confirmed || !navigator.onLine || review || full || !NATIVE || performance.now()<offerReady)return;
  const offers=save.journal.offers;
  const trip=offers.tripDue,page=offers.pageDue;
  invitePending=false;
  if(!trip&&!page){
    if(save.freeTrip || pinned || !canInvite(save,{native:NATIVE,review,full,confirmed,online:navigator.onLine}))return;
    save.journal.invited=true;
    store();
    $("#daily").setAttribute("data-trips","");
    $("#daily").innerHTML="<b>Free trip</b> Pick a place · Open map";
    $("#daily").classList.remove("done");
    return;
  }
  inviteWater=page?"kelp":BB.SPOTS[trip]?.water||trip;
  const more=Object.values(BB.BY_ID).filter(s=>s.spot?BB.SPOTS[s.spot].paid:!BB.WATER_BY_ID[s.water].free).length;
  $("#invite-copy").textContent=page?`Lily Pond complete! ${more} more fish live around the bay.`:
    `Trip complete! Your fish are in the Book. Full Game opens ${destination(trip).name} and the rest of the bay.`;
  $("#stay").textContent=page?"Keep fishing":"Back to Lily Pond";
  show(invitation,true);
  if(page)offers.page=true;
  if(trip)offers.trip=true;
  delete offers.pageDue;delete offers.tripDue;
  store();
}
$("#explore").onclick=()=>openStore(inviteWater);
$("#stay").onclick=dismissInvitation;
window.addEventListener("offline",dismissInvitation);

let guideWater = null;
function finishLabel(f) {
  if (f.finish == null) return f.rare ? '<span class="tag rare">Rare</span>' : "";
  return '<span class="tag rare">' + BB.FINISHES[f.finish] + ' finish</span>';
}
function finishLog(id,e) {
  const older = e.n - e.finishes.reduce((a,b)=>a+b,0);
  // Legacy rare sightings remain visible, without inventing a finish count.
  const legacyRare = older > 0 && e.rare && e.finishes.slice(2).every(n=>!n);
  const note = older > 0 ? `<p>Earlier catches without finish records · ${older}</p>` : "";
  return note + '<div class="finish-log">' + e.finishes.map((n,k)=>{
    const seen = k === 2 && legacyRare;
    const portrait = n || seen ? `<img alt="" src="${R.thumb(id,k)}">` : "";
    return `<div>${portrait}${BB.FINISHES[k]} · ${seen ? "seen" : n}</div>`;
  }).join("") + '</div>';
}
function collections(){
  const all=BB.COLLECTIONS;
  const visible=all.filter(c=>full||!c.paid||c.id==="legends"||save.gravel[c.id]);
  const earned=all.filter(c=>save.gravel[c.id]).length;
  const rows=visible.map(c=>{
    const n=c.fish.filter(id=>save.guide[id]).length;
    const locked=c.paid&&!full&&!save.gravel[c.id];
    const fish=c.fish.map(id=>{
      const e=save.guide[id];
      return `<span><img class="${e?"":"secret"}" alt="" src="${R.thumb(id,e?.latestFinish||0)}">${e?BB.BY_ID[id].name:"???"}</span>`;
    }).join("");
    return `<section><b>${c.name} · ${n} of ${c.fish.length}</b><div class="set-fish">${fish}</div>
      ${c.reward} gravel${save.gravel[c.id]?" ✓":""}
      ${locked?`<button data-store="kelp">${lockedLabel}</button>`:""}</section>`;
  }).join("");
  return `<details class="orderbox sets"><summary>Collections · ${earned} of ${all.length}</summary>${rows}
    ${visible.length<all.length?`<button class="lockbar" data-store="kelp">${all.length-visible.length} more with ${lockedLabel}</button>`:""}</details>`;
}
function openGuide(wid) {
  guideWater = wid || guideWater || save.water;
  const w = BB.WATER_BY_ID[guideWater], open = waterOpen(w.id);
  const tabs = BB.WATERS.map((x) => `<button class="${x.id === w.id ? "on" : ""}" data-gw="${x.id}" aria-pressed="${x.id===w.id}">${esc(x.name)}</button>`).join("");
  const named={kelp:["wrasse","sunfish"],lantern:["betta","sculpin"],deep:["angler","comet"]};
  const caught=w.species.filter(id=>save.guide[id]);
  const samples=open?[]:[...named[w.id],w.species.find(id=>BB.BY_ID[id].rarity==="legend")].filter(id=>id&&!save.guide[id]);
  const remaining=w.species.length-caught.length-samples.length;
  const side=!full && ({lily:"river",kelp:"reef"})[w.id];
  const entries = (open?w.species.filter(id=>matchesFilter(BB.BY_ID[id],save.guide[id])):[...caught,...samples]).map((id) => {
    const s = BB.BY_ID[id], e = save.guide[id];
    const where = `${s.min}–${s.max} m · ${s.rarity}${s.only ? " · " + s.only + " only" : ""}`;
    if(!open&&!e){
      const hidden=s.rarity==="legend";
      return `<button class="entry sample ${hidden?"locked":""}" data-store="${w.id}"><img alt="" src="${R.thumb(id,false)}"><b>${hidden?"??? · A legend":esc(s.name)}</b>${lockedLabel}</button>`;
    }
    if (!e) return `<div class="entry locked"><img alt="" src="${R.thumb(id, false)}"><b>???</b><span class="hint">${where}</span>
      ${open?`<button class="pin" data-pin="${id}" aria-label="Pin ${where} on map">Pin on map</button>`:""}</div>`;
    return `<div class="entry"><button class="specimen" data-fish="${id}" aria-label="Inspect ${esc(s.name)}"><img alt="" src="${R.thumb(id, e.latestFinish??e.rare)}"></button><b>${esc(s.name)}</b><span class="hint">Caught ${e.n} · best ${BB.SIZES[e.best].name}${e.rare ? " · ✦" : ""}</span><div class="hint">${esc(s.note)}</div>${open?`<button class="pin" data-pin="${id}">Pin again</button>`:""}</div>`;
  }).join("");
  const relics = w.relics.map((r) => `<div class="relic ${save.relics[r.id] ? "" : "locked"}"><b>${save.relics[r.id] ? esc(r.name) : "???"}</b><br>${save.relics[r.id] ? esc(r.note) : `Somewhere near ${r.d} m`}</div>`).join("");
  const count = BB.guideCount(save, w.id), relicN = w.relics.filter((r) => save.relics[r.id]).length;
  const bob = BB.BOBBERS.find((b) => b.water === w.id);
  menu(`<div class="tabs">${tabs}</div><h2>${esc(w.name)} Guide</h2>
    <p class="sub">${count} of 10 fish · ${Object.keys(BB.BY_ID).filter(id=>save.guide[id]).length} of ${Object.keys(BB.BY_ID).length} in your Book<br>Relics ${relicN}/3 · finish it for the ${esc(bob.name)} bobber</p>

    ${open && w.id==="lily" ? `<p class="sub">${BB.largeEarned(save)?"Large Bowl earned · eight spaces":"Find all ten species to expand your free bowl"}</p>` : ""}
    ${open && full ? `<p class="sub">Panorama · ${BB.completedWaters(save)>=2?"earned":"complete two waters ("+BB.completedWaters(save)+"/2)"}</p>` : ""}
    ${collections()}${journalCard(w)}${guideControls(w,open)}
    ${Object.values(BB.BY_ID).filter(s=>(s.spot || s.id==="bass") && s.water===w.id && save.guide[s.id] && matchesFilter(s,save.guide[s.id])).map(s=>`<button class="orderbox bonus" data-fish="${s.id}"><img alt="" width="68" src="${R.thumb(s.id,save.guide[s.id].latestFinish)}">${s.spot?BB.SPOTS[s.spot].name:"Bonus"} · ${s.name} × ${save.guide[s.id].n}</button>`).join("")}
    ${save.cleanup.count?`<details class="orderbox"><summary>Harbour cleanup · ${save.cleanup.count} finds · ${save.cleanup.letters.length} notes</summary>${save.cleanup.letters.filter(k=>Object.hasOwn(BB.LETTERS,k)).map(k=>`<p>${esc(BB.LETTERS[k])}</p>`).join("")}</details>`:""}
    <div class="guide">${entries||"<p>No matches. Try All.</p>"}</div>
    ${!open&&remaining?`<button class="lockbar" data-store="${w.id}">${remaining} more to discover in ${w.name} · ${lockedLabel}</button>`:""}
    ${side?`<button class="orderbox bonus" data-store="kelp"><img alt="" width="56" src="${R.thumb(side==="reef"?"clown":"sturgeon",false)}">${BB.SPOTS[side].name} · ${BB.SPOTS[side].fish.length} bonus fish ${lockedLabel}</button>`:""}
    <div class="relics">${relics}</div>${closeRow}`);
  refreshSheet=()=>{
    const expanded=sheet.querySelector(".sets").open;
    openGuide(w.id);
    sheet.querySelector(".sets").open=expanded;
  };
  for(const b of sheet.querySelectorAll("[data-filter]"))b.onclick=()=>{
    guideFilter=b.dataset.filter;
    openGuide(w.id);
  };
  for(const b of sheet.querySelectorAll("[data-pin]"))b.onclick=()=>{
    if(!waterOpen(w.id))return;
    pinned={...BB.BY_ID[b.dataset.pin],atCount:save.guide[b.dataset.pin]?.n||0};
    const y=sheet.scrollTop;
    openSpot(w.id,pinned.only||save.weather,false,()=>{
      openGuide(w.id);sheet.scrollTop=y;
      sheet.querySelector('[data-pin="'+b.dataset.pin+'"]')?.focus({preventScroll:true});
    });
  };
  sheet.querySelectorAll("[data-fish]").forEach(button=>button.onclick=()=>{
    const id=button.dataset.fish, s=BB.BY_ID[id], e=save.guide[id];
    const scroll=sheet.scrollTop;
    menu(`<h2>${esc(s.name)}</h2><canvas class="turn" width="256" height="176"></canvas>
      <p class="sub">${esc(BB.SPOTS[s.spot]?.name||w.name)} · ${s.min}–${s.max} m · ${s.rarity}${s.only?" · "+s.only+" only":""}</p>
      <p>Caught ${e.n} · best ${BB.SIZES[e.best].name}${e.rare?" · Rare or higher found":""}</p>
      ${e.finishes?finishLog(id,e):e.rare?`<div class="pair"><figure><img src="${R.thumb(id,false)}"><figcaption>Standard</figcaption></figure><figure><img src="${R.thumb(id,true)}"><figcaption>Rare · ${e.colours||0} logged</figcaption></figure></div>`:""}
      ${e.last?`<p>${e.first?"First "+esc(e.first)+" · ":""}Last ${esc(e.last)} · ${esc(w.dark?"dark":e.weather)}</p>`:""}
      <p>${homes(id).join(" · ")}</p>
      <p>${esc(s.note)}</p><button class="ghost" data-close>Back to Guide</button>`,()=>{
        openGuide(w.id);sheet.scrollTop=scroll;
        sheet.querySelector('[data-fish="'+id+'"]').focus({preventScroll:true});
    });
    const canvas=sheet.querySelector(".turn");
    const start=performance.now();
    let last=-Infinity;
    function turn(now){
      if(veil.hidden||!canvas.isConnected)return;
      if(now-last>75){
        R.thumb(id,e.latestFinish??e.rare,save.settings.calm?-.35:(now-start)*Math.PI/1000-.35,canvas);
        last=now;
      }
      if(!save.settings.calm)requestAnimationFrame(turn);
    }
    turn(start);
  });
  sheet.querySelectorAll("[data-gw]").forEach((b) => b.onclick = () => { sfx.tap(); openGuide(b.dataset.gw); });
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore(b.dataset.store));
}

const GEAR_TEXT = { line: "How deep the hook can go", hook: "How many fish one cast carries, and a quicker drop", lantern: "How far you can see in the dark and at night" };
function openGear(tab="gear",parent=null) {
  const redraw=()=>openGear(tab,parent);
  const choices=BB.LURES.filter(l=>save.lures[l.id]).map(l=>
    `<button class="lure ${l.id===save.lure?"on":""}" data-l="${l.id}" aria-pressed="${l.id===save.lure}"><b>${l.id===save.lure?"✓ ":""}${l.name}</b><span>${l.note}</span></button>`).join("");
  const advice=tab==="gear"?"The 30 m Line reinforces your rod for Willow Bass. Hooks carry more fish.":
    !save.lures.shiny?"Maple’s third order earns Shiny. It triples odds of Rare or higher, even in rain.":
    ["Sweet attracts Sleepy fish. The bait is awake, though.","Big bait favours larger fish, with fewer around.","Lucky brings more pearl bubbles and helps you find relics.","Shiny triples odds of Rare or higher. It won’t summon a particular species."][save.casts%4];
  const header=`<div class="sheet-head"><h2>Pier stall</h2><b>${save.pearls.toLocaleString()} ${pearl}</b></div>
    <div class="tabs">${["gear","bait"].map((k,i)=>`<button data-tab="${k}" class="${tab===k?"on":""}" aria-pressed="${tab===k}">${i?"Bait & lures":"Tackle"}</button>`).join("")}</div>${tip("tansy-tackle",advice)}`;
  const exit=`<div class="row"><button class="primary" data-close>Back to ${parent?"chart":"dock"}</button></div>`;
  function wire(){
    refreshSheet=redraw;
    for(const b of sheet.querySelectorAll("[data-tab]"))b.onclick=()=>openGear(b.dataset.tab,parent);
  }
  if(tab==="bait"){
    menu(header+`<p class="sub">Choose one reusable rig. Earn more through orders.</p><div class="lures">${choices}</div>
      <button id="scatter" class="lure ${save.settings.scatter?"on":""}" aria-pressed="${!!save.settings.scatter}"><b>Free bait scatter · ${save.settings.scatter?"On":"Off"}</b><span>Once per cast, crumbs draw up to two nearby fish on the way back. Your lure stays equipped.</span></button>`+exit,parent);
    wire();
    $("#scatter").onclick=()=>{save.settings.scatter=!save.settings.scatter;store();sfx.tap();redraw();};
    for(const b of sheet.querySelectorAll("[data-l]"))b.onclick=()=>{save.lure=b.dataset.l;store();sfx.tap();redraw();};
    return;
  }
  const item = (k) => {
    const U = BB.UPGRADES[k], lv = save.up[k], cost = BB.upgradeCost(save.up, k), locked = !full && BB.upgradeNeedsFull(save.up, k);
    const levels = U.levels.map((_, i) => `<i class="${i <= lv ? "on" : ""}"></i>`).join("");
    const val = (i) => k === "lantern" ? `Level ${i + 1}` : `${U.levels[i]} ${U.unit}`;
    let btn = "<b>Max</b>";
    if (cost != null) btn = locked ? `<button class="buy locked" data-store="${k}">${lockedLabel}</button>` : `<button class="buy" data-buy="${k}" ${cost > save.pearls ? "disabled" : ""}>${cost.toLocaleString()} ${pearl}</button>`;
    return `<div class="item"><div><b>${U.name}</b> · ${val(lv)}${cost != null ? ` → ${val(lv + 1)}` : ""}<div class="sub" style="margin:2px 0">${GEAR_TEXT[k]}</div><div class="levels">${levels}</div></div>${btn}</div>`;
  };
  const bobbers = BB.BOBBERS.filter((b) => save.bobbers[b.id]).map((b) => `<button class="bob ${save.bobber === b.id ? "on" : ""}" data-bob="${b.id}" aria-pressed="${save.bobber===b.id}" aria-label="${esc(b.name)} bobber"><i style="background:linear-gradient(${b.colours[0]} 50%, ${b.colours[1]} 50%)"></i>${esc(b.name)}</button>`).join("");
  menu(`${header}
    <div class="gear">${item("line")}${item("hook")}${item("lantern")}</div>
    <h3>Bobber</h3><div class="bobs">${bobbers}</div><p class="sub small">Finish a water's Guide for its bobber.</p>${exit}`,parent);
  wire();
  sheet.querySelectorAll("[data-buy]").forEach((b) => b.onclick = () => {
    const k = b.dataset.buy, c = BB.upgradeCost(save.up, k);
    if (c == null || c > save.pearls) return;
    if(BB.upgradeNeedsFull(save.up,k)&&!full)return;
    const level=save.up[k];
    menu(`<h2>Upgrade ${BB.UPGRADES[k].name}</h2><p>Spend ${c.toLocaleString()} pearls? You will have ${(save.pearls-c).toLocaleString()} left.</p>
      <div class="row"><button class="ghost" data-close>Cancel</button><button class="primary purchase" id="confirm-buy">Upgrade</button></div>`,redraw);
    $("#confirm-buy").onclick=()=>{
      if(save.up[k]!==level||save.pearls<c||(!full&&BB.upgradeNeedsFull(save.up,k)))return;
      save.pearls-=c;save.up[k]++;store();sfx.coin();buzz(20);redraw();refreshHud();
    };
  });
  sheet.querySelectorAll("[data-bob]").forEach((b) => b.onclick = () => { save.bobber = b.dataset.bob; R.setBobber(BB.BOBBERS.find((x) => x.id === save.bobber).colours); store(); sfx.tap(); redraw(); });
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore(b.dataset.store==="lantern"?"deep":"kelp"));
}

function openOrders() {
  const rows = BB.WATERS.filter(w=>waterOpen(w.id)).map((w) => {
    const i = save.orders[w.id], o = BB.orderOf(w.id, i), open = waterOpen(w.id);
    const reward = o ? [o.pearls.toLocaleString() + " pearls", o.deco && BB.DECO_BY_ID[o.deco].name, o.lure && BB.LURE_BY_ID[o.lure].name].filter(Boolean).join(" · ") : "";
    return `<div class="order ${open ? "" : "locked"}" style="--who:${w.local.colour}"><div class="who"><img class="portrait" alt="" src="${R.thumb('host-'+w.id,false)}"><b>${esc(w.local.name)}</b> ${esc(w.local.role)} · ${esc(w.name)}</div>
      ${o ? `<p>“${esc(o.text)}”</p><div class="want"><img alt="" src="${R.thumb(o.sp, false)}"><span><b>${esc(orderLine(o))}</b><br><small>Reward: ${esc(reward)}</small></span></div>` : "<p>All six orders done. Thank you!</p>"}
      <div class="pips">${[0, 1, 2, 3, 4, 5].map((k) => `<i class="${k < i ? "on" : ""}"></i>`).join("")}</div></div>`;
  }).join("");
  menu(`<h2>Orders</h2>${requestPanel()}${tip("captain-comb",["From Honey Harbour, welcome aboard! Catch a match and choose Give after the cast.","A fish went missing. I checked the school register. Present, but swimming backwards.","The ferry has room for one more sole. Brine insists that’s a shoe joke."][save.casts%3])}<div class="orders">${rows}${full?"":`<button class="lockbar" data-store="kelp">3 more locals · 18 orders · ${lockedLabel}</button>`}</div>${closeRow}`);
  refreshSheet=openOrders;
  const drop=$("#drop-task");
  if(drop)drop.onclick=()=>{
    const q=visits(save);
    q.active=null;q.next=save.casts+5;q.tries=0;store();openOrders();
  };
  sheet.querySelectorAll("[data-store]").forEach((b) => b.onclick = () => openStore(b.dataset.store));
}

/* ---------- tanks ---------- */
function lightingLabel(){
  const night=!!save.settings.evening;
  $("#tank-light").textContent=night?"☾ Book nook":"☀ Sunroom";
  $("#tank-light").setAttribute("aria-pressed",String(night));
}
$("#tank-light").onclick=()=>{
  save.settings.evening=!save.settings.evening;
  R.setLighting(save.settings.evening);
  lightingLabel();store();sfx.tap();
};
let rotated=false;
const wideRoom=()=>save.tank==="panorama" || save.tank==="galleon";
function turnRoom(on){
  rotated=on && innerWidth<innerHeight;
  document.body.classList.toggle("turned",rotated);
  drag=null;
  if(R)R.resize();
  if(save.tank==="galleon"&&rotated&&!R.zoomed)viewAt(R.pan,true);
  $("#pan-turn").textContent=rotated?"Upright":"Rotate";
}
function updateNav(){
  show($("#tank-nav"),wideRoom());
  if(!wideRoom())return;
  $("#pan-turn").hidden=innerWidth>=innerHeight;
  $("#pan-zoom").hidden=save.tank==="panorama";
  $("#pan-zoom").textContent=R.zoomed?"Full view":"Closer";
  $("#pan-left").disabled=R.pan<=-1;
  $("#pan-right").disabled=R.pan>=1;
  $("#pan-track i").style.left=(50+R.pan*41)+"%";
}
function viewAt(x,zoom=true){
  R.navigate(x,zoom);updateNav();
}
$("#pan-left").onclick=()=>viewAt(R.pan-1);
$("#pan-right").onclick=()=>viewAt(R.pan+1);
$("#pan-home").onclick=()=>viewAt(0);
$("#pan-zoom").onclick=()=>viewAt(0,!R.zoomed);
$("#pan-turn").onclick=()=>turnRoom(!rotated);
addEventListener("resize",()=>{
  if(mode!=="tank")return;
  if(innerWidth>=innerHeight&&rotated)turnRoom(false);
  updateNav();
});
const knownFish=f=>Object.hasOwn(BB.BY_ID,f.sp);
function openTank(id) {
  if(id && !BB.tankOpen(save,id,full))return;
  if (id) save.tank = id;
  if(rotated&&!wideRoom())turnRoom(false);
  setMode("tank");
  const t = save.tanks[save.tank];
  const { harmony } = R.setTank(save.tank, t.fish.filter(knownFish), t.deco,!!save.settings.evening,t.display,save.tank==="bowl"&&capacity("bowl")===8,t.gravel);
  updateNav();
  lightingLabel();
  if(harmony){sfx.harmony();save.journal.memories.harmony??=dayKey();}
  $("#tank-name").textContent = tankName(save.tank);
  const today = dayKey();
  if (save.day.key !== today) save.day = { key: today, taps: 0, gift: false };
  let hint = t.fish.length ? "Tap a fish to say hello" : "This tank is empty. Keep a fish after a cast.";
  if(wideRoom()&&t.fish.length)hint="Drag to explore · Tap a fish to say hello";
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
  if(tankPreview || editing)return;
  if (save.day.key !== dayKey()) save.day = { key: dayKey(), taps: 0, gift: false };
  if (save.day.taps >= TAP_CAP) return;
  const n = Math.min(R.harmony ? 2 : 1, TAP_CAP - save.day.taps);
  save.day.taps += n; save.pearls += n; sfx.coin(); refreshHud();
  if (save.day.taps >= TAP_CAP) toast("The fish are full of beans.<small>More pearls tomorrow</small>", "", 1600);
  clearTimeout(tapFish.t); tapFish.t = setTimeout(store, 800);
}
let tankPreview=null;
function previewTank(id){
  const model=BB.TANK_BY_ID[id],t=save.tanks[save.tank];
  const earn=model.complete?"Complete two waters":"Meet 5 "+BB.WATER_BY_ID[model.water].name+" fish";
  const hint=$("#tank-hint").textContent;
  tankPreview=id;
  R.setTank(id,t.fish.filter(knownFish).map(f=>({...f})),Array(model.spots).fill(null),!!save.settings.evening);
  $("#tank-name").textContent=model.name;
  $("#tank-hint").textContent="Preview · your fish are still in the "+tankName(save.tank);
  veil.classList.add("previewing");
  const fit=()=>{
    canvas.style.height=Math.ceil(sheet.getBoundingClientRect().top+12)+"px";
    R.resize();
  };
  const observer=new ResizeObserver(fit);
  menu(`<b>Room for ${model.size} fish and ${model.spots} decorations</b>
    <p class="sub">${earn} to earn it</p>
    <div class="row"><button class="ghost" data-close>Back to my bowl</button>
    <button class="primary" id="preview-buy">${lockedLabel}</button></div>`,()=>{
    observer.disconnect();
    canvas.style.removeProperty("height");
    R.resize();
    tankPreview=null;
    veil.classList.remove("previewing");
    R.setTank(save.tank,t.fish.filter(knownFish),t.deco,!!save.settings.evening,t.display,capacity(save.tank)===8,t.gravel);
    $("#tank-name").textContent=tankName(save.tank);
    $("#tank-hint").textContent=hint;
    openTanks();
  });
  fit();observer.observe(sheet);
  $("#preview-buy").onclick=()=>openStore(model.water);
}
function openTanks() {
  const rows = BB.TANKS.map((t) => {
    const open = BB.tankOpen(save, t.id, full), on = save.tank === t.id;
    const why = !open ? (!full ? "Full Game" : t.complete ? `Complete two waters · ${BB.completedWaters(save)}/2` : `Meet 5 fish in ${BB.WATER_BY_ID[t.water].name}`) : `${tankCount(t.id)}/${capacity(t.id)} fish`;
    return `<button class="spot ${on ? "on" : ""} ${open ? "" : "locked"}" data-t="${t.id}" aria-pressed="${on}"><b>${esc(tankName(t.id))}</b><span>${!open&&!full?lockedLabel:esc(why)}</span></button>`;
  }).join("");
  menu(`<h2>Tanks</h2><p class="sub">Kept fish go to the tank you're looking at.</p><div class="spots">${rows}</div>
    ${BB.largeEarned(save)?`<button class="spot" id="resize-bowl" ${tankCount("bowl")>5?"disabled":""}>Use ${capacity("bowl")===8?"Round Bowl · 5":"Large Bowl · 8"}</button>
    ${tankCount("bowl")>5?'<p>Move fish to another tank until five remain to use the smaller bowl.</p>':""}`:`<p class="sub">Large Bowl · ${BB.guideCount(save,"lily")}/10 Lily Pond species. Find all ten for eight spaces in total.</p>`}${closeRow}`);
  refreshSheet=openTanks;
  if($("#resize-bowl"))$("#resize-bowl").onclick=()=>{
    if(tankCount("bowl")>5)return;
    save.tanks.bowl.compact=capacity("bowl")===8;
    closeSheet();openTank("bowl");
  };
  sheet.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    const id = b.dataset.t;
    if (!BB.tankOpen(save, id, full)) { if (!full) previewTank(id); return; }
    sfx.tap(); closeSheet(); openTank(id);
  });
}
function openTankFish() {
  const t = save.tanks[save.tank];
  const others = BB.TANKS.filter((x) => x.id !== save.tank && BB.tankOpen(save, x.id, full));
  const rows = t.fish.map((f, i) => !knownFish(f)?"":`<div class="card"><img alt="" src="${R.thumb(f.sp, f.finish??f.rare)}"><div><div class="name">${esc(BB.BY_ID[f.sp].name)}</div><div class="tags">${sizeTag(f)}${persTag(f)}${finishLabel(f)}</div></div>
    <div class="choice">${wideRoom()?`<button data-find="${i}">Find</button>`:""}${others.map((o) => `<button data-move="${i}" data-to="${o.id}" ${tankRoom(o.id) <= 0 ? "disabled" : ""}>To ${esc(tankName(o.id))}</button>`).join("")}<button data-favourite="${i}" aria-pressed="${!!f.favourite}">${f.favourite?"★ Protected":"☆ Favourite"}</button><button data-rel="${i}" ${f.favourite?"disabled":""}>Release +${BB.fishValue(f).toLocaleString()} ${pearl}</button></div></div>`).join("");
  menu(`<h2>${esc(tankName(save.tank))}</h2><p class="sub">${t.fish.length}/${capacity(save.tank)} fish. Fish here never go hungry and never get ill.</p>${tip("professor-pip","At the harbour aquarium, I match three decorations from one set for Harmony.")}<div class="cards">${rows || '<p class="sub">No fish yet.</p>'}</div>${closeRow}`, () => openTank());
  sheet.querySelectorAll("[data-find]").forEach(b=>b.onclick=()=>{
    const f=t.fish[+b.dataset.find];
    if(!f)return;
    closeSheet();R.locate(f.uid);updateNav();
    toast(esc(BB.BY_ID[f.sp].name),"",1100);
  });
  sheet.querySelectorAll("[data-favourite]").forEach(b=>b.onclick=()=>{
    const fish=t.fish[+b.dataset.favourite];
    fish.favourite=!fish.favourite;
    store();sfx.tap();openTankFish();
  });
  sheet.querySelectorAll("[data-rel]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.rel, fish=t.fish[i];
    if(!fish || fish.favourite)return;
    const value=BB.fishValue(fish);
    openSheet(`<h2>Release ${esc(BB.BY_ID[fish.sp].name)}?</h2>
      <p class="sub">This fish will leave the tank. Its Fish Book record stays.</p>
      <div class="row"><button class="ghost" data-close>Undo</button>
      <button class="primary" id="confirm-release">Release for ${value} ${pearl}</button></div>`,openTankFish);
    $("#confirm-release").onclick=()=>{
      if(t!==save.tanks[save.tank] || t.fish[i]!==fish || fish.favourite)return;
      t.fish.splice(i,1);save.pearls+=value;store();sfx.coin();openTankFish();
    };
  });
  sheet.querySelectorAll("[data-move]").forEach((b) => b.onclick = () => {
    const to = b.dataset.to; if (tankRoom(to) <= 0) return;
    save.tanks[to].fish.push(t.fish.splice(+b.dataset.move, 1)[0]); store(); sfx.tap(); openTankFish();
  });
}
function sourceLabel(d){
  const [type,water,n]=d.from.split(":");
  if(type==="daily")return water+" daily stamps";
  if(type==="spot")return "Every "+BB.SPOTS[water].name+" fish";
  const name=BB.WATER_BY_ID[water].name;
  if(type==="order")return name+" order "+(+n+1);
  return name+(type==="guide"?" Fish Book":" relics");
}
let editing=null;
function openDecorate(prior){
  if(editing)return;
  const tank=save.tanks[save.tank];
  const tray=document.createElement("section"),actions=$(".tank-actions");
  const marker=document.createElement("span");
  const history=prior?.history||[];
  const priorView={pan:R.pan,zoom:R.zoomed,turned:rotated};
  if(rotated)turnRoom(false);
  let gravel=tank.gravel||"",tab="tank",slot=0,draft=tank.deco.slice(),display={...tank.display};
  if(prior){
    ({tab,slot,draft,display,gravel}=prior);
    R.arrange(draft);R.furnish(display);R.setGravel(gravel);
  }
  document.body.classList.add("editing");
  tray.id="tray";
  marker.id="placement";
  marker.setAttribute("aria-hidden","true");
  document.body.append(tray,marker);
  actions.hidden=true;
  // Refit the camera to the exposed area instead of sliding the tray over
  // the gravel and the selected placement on short portrait phones.
  let markerHeight=0,markerLeft=0;
  function fitEditor(){
    const portrait=innerWidth<=innerHeight;
    const visible=portrait?innerHeight-tray.offsetHeight+16:innerHeight;
    markerLeft=portrait?0:tray.offsetLeft+tray.offsetWidth;
    canvas.style.left=markerLeft+"px";
    canvas.style.width=(innerWidth-markerLeft)+"px";
    markerHeight=visible;
    canvas.style.height=visible+"px";
    R.resize();
  }
  const observer=new ResizeObserver(fitEditor);
  observer.observe(tray);
  window.addEventListener("resize",fitEditor);
  editing=()=>{
    if(tab!=="tank")return;
    const [x,y]=R.placement(slot,draft.length);
    const edge=21;   // small phones cut off the end places
    marker.style.left=Math.max(markerLeft+edge,Math.min(innerWidth-edge,markerLeft+x*(innerWidth-markerLeft)/100))+"px";
    marker.style.top=(y*markerHeight/100)+"px";
  };
  editing.refresh=()=>{
    const clean=items=>items.map(id=>id&&!save.decos[id]?null:id);
    const state={tab,slot,gravel,draft:clean(draft),display,history:history.map(x=>({...x,draft:clean(x.draft)}))};
    const scroll=$("#tank-shelf").scrollLeft;
    end(false);
    openDecorate(state);
    $("#tank-shelf").scrollLeft=scroll;
  };
  function price(){
    return furnishings.reduce((n,item)=>n+(display[item.id]&&!save.furniture[item.id]?item.price:0),0);
  }
  function canSpend(){
    return price()===0 || (save.pearls>=price() && (save.up.line>0||save.up.hook>0||save.up.lantern>0));
  }
  function end(commit){
    if(!editing || !tray.isConnected)return;
    if(commit){
      if((gravel&&!save.gravel[gravel])||preview()||!canSpend()||tank!==save.tanks[save.tank])return;
      const cost=price();
      save.pearls-=cost;
      for(const item of furnishings)if(display[item.id])save.furniture[item.id]=true;
      if(cost)sfx.coin();
      tank.display=display;
      tank.deco=draft;
      if(gravel)tank.gravel=gravel;else delete tank.gravel;
    }
    if(!commit){
      if(draft.some((id,i)=>id!==tank.deco[i]))R.arrange(tank.deco);
      R.furnish(tank.display);R.setGravel(tank.gravel);
    }
    observer.disconnect();
    window.removeEventListener("resize",fitEditor);
    canvas.style.removeProperty("height");
    canvas.style.removeProperty("left");
    canvas.style.removeProperty("width");
    R.resize();
    editing=null;
    if(wideRoom()){
      if(priorView.turned)turnRoom(true);
      viewAt(priorView.pan,priorView.zoom);
    }
    document.body.classList.remove("editing");
    actions.hidden=false;tray.remove();marker.remove();
    if(commit){
      if(R.harmony){sfx.harmony();save.journal.memories.harmony??=dayKey();}
      store();refreshHud();
    }
    $("#tank-hint").textContent=R.harmony?"Harmony! Three matching decorations make the fish dance.":"Tap a fish to say hello";
    show($("#tank-hint"),!!tank.fish.length);
    $("#tank-decorate").focus({preventScroll:true});
    if(deferredAccess!==null){const next=deferredAccess;deferredAccess=null;setAccess(next);}
  }
  const owned=d=>!!save.decos[d.id];
  const label=set=>set[0].toUpperCase()+set.slice(1);
  const paid=d=>!/^daily:|:lily(?:$|:)|:inlet$/.test(d.from);
  const priority=["coralarch","chest","pagoda","crystals"];
  const extras=BB.DECOS.filter(d=>!owned(d)&&paid(d));
  const previews=full?[]:[...new Set([...priority.map(id=>BB.DECO_BY_ID[id]),...extras])].filter(d=>!owned(d)).slice(0,4);
  const preview=()=>draft.find(id=>id&&!save.decos[id]);
  const tiles=[...BB.DECOS.filter(owned),...BB.DECOS.filter(d=>!owned(d)&&(full||!paid(d))),...previews].map(d=>
    `<button data-item="${d.id}" ${owned(d)||previews.includes(d)?"":"disabled"}>
      <img alt="" src="${R.thumb(d.id,false)}">${esc(d.name)}${previews.includes(d)?lockedLabel:`<small>${label(d.set)}</small>`}${owned(d)?"":`<small>${sourceLabel(d)}</small>`}</button>`).join("");
  const pieces=furnishings.map(d=>`<button data-room="${d.id}">
    ${d.image?`<img alt="" src="${d.image}">`:`<i class="sample-${d.id}"></i>`}
    ${d.name}<small>${save.furniture[d.id]?"Owned":d.price+" pearls"}</small></button>`).join("");
  const places=draft.map((_,i)=>`<button data-anchor="${i}">${save.tank==="bowl"?["Left","Right","Back"][i]:i+1}</button>`).join("");
  const swatches=BB.COLLECTIONS.filter(c=>full||!c.paid||save.gravel[c.id]);
  const missing=BB.COLLECTIONS.length-swatches.length;
  const gravelTiles=swatches.map(c=>`<button data-gravel="${c.id}" ${save.gravel[c.id]?"":"disabled"}>
    <i style="background:linear-gradient(120deg,${c.colors.join(",")})"></i>${c.reward}<small>${save.gravel[c.id]?"Earned":"Complete "+c.name}</small></button>`).join("");
  // Keep all shelves mounted. Focus and horizontal scroll survive swaps and Undo.
  tray.innerHTML=`<div><button data-tab="tank">In the tank</button><button data-tab="gravel">Gravel</button><button data-tab="room">Room shop</button></div>
    <div class="places-row">${places}</div>
    <p id="edit-hint" aria-live="polite"></p>
    <div class="shelf" id="tank-shelf"><button data-item="">Empty</button>${tiles}${!full&&extras.length>4?`<button id="more-deco">${extras.length-4} more with ${lockedLabel}</button>`:""}</div>
    <div class="shelf" id="gravel-shelf"><button data-gravel="">Original</button>${gravelTiles}
      ${missing?`<button id="more-gravel">${missing} more with ${lockedLabel}</button>`:""}</div>
    <div class="shelf" id="room-shelf">${pieces}</div>
    <div class="edit-footer"><p id="edit-cost" aria-live="polite"><span></span></p>
    <button id="cancel-edit">Cancel</button><button id="undo-edit">Undo</button>
    <button id="save-edit"></button></div>`;
  // Reserve the longest receipt on the shop tab. Reflowing the tray on
  // every tap would reallocate the WebGL drawing buffer on small phones.
  const unowned=furnishings.filter(item=>!save.furniture[item.id]);
  if(unowned.length)$("#edit-cost").dataset.reserve="Room shop · "+unowned.map(d=>d.name).join(", ")+" · Upgrade your gear first";
  function snapshot(){history.push({tab,slot,gravel,draft:draft.slice(),display:{...display}});}
  function draw(){
    const water=tab==="tank",cost=price();
    marker.hidden=!water;
    $("#tank-shelf").hidden=!water;
    $("#room-shelf").hidden=tab!=="room";
    $("#gravel-shelf").hidden=tab!=="gravel";
    for(const b of tray.querySelectorAll("[data-gravel]"))b.setAttribute("aria-pressed",b.dataset.gravel===gravel);
    tray.querySelector(".places-row").hidden=!water;
    for(const b of tray.querySelectorAll("[data-tab]"))b.setAttribute("aria-pressed",b.dataset.tab===tab);
    if(water){
      marker.textContent=String(slot+1);
      const {active,counts}=BB.harmonyState(draft);
      const selected=BB.DECO_BY_ID[draft[slot]]?.set;
      const match=selected||Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
      const progress=match?`${label(match)} · ${Math.min(3,counts[match])} of 3`:"Match 3 from one set for Harmony";
      $("#edit-hint").textContent=active?`Harmony! ${label(active)}${match!==active?" · "+progress:""}`:progress;
      for(const b of tray.querySelectorAll("[data-anchor]"))b.setAttribute("aria-pressed",+b.dataset.anchor===slot);
      for(const b of tray.querySelectorAll("[data-item]")){
        const id=b.dataset.item;
        b.setAttribute("aria-pressed",id===(draft[slot]||""));
        b.classList.toggle("matches",!!match&&!b.disabled&&BB.DECO_BY_ID[id]?.set===match&&!draft.includes(id));
      }
    }else{
      $("#edit-hint").textContent=tab==="gravel"?"Complete collections in your Book to earn gravel":"Preview freely · Buy once for all tanks";
      for(const b of tray.querySelectorAll("[data-room]"))b.setAttribute("aria-pressed",!!display[b.dataset.room]);
    }
    const pending=furnishings.filter(d=>display[d.id]&&!save.furniture[d.id]);
    const balance=save.pearls<cost?`Earn ${cost-save.pearls} more pearls`:!canSpend()?"Upgrade your gear first":`${save.pearls-cost} pearls left`;
    $("#edit-cost").hidden=water&&!cost;
    $("#edit-cost span").textContent=cost?`Room shop · ${pending.map(d=>d.name).join(", ")} · ${balance}`:`${save.pearls.toLocaleString()} pearls available`;
    $("#undo-edit").disabled=!history.length;
    const buy=$("#save-edit");
    buy.className=cost?"purchase":"primary";
    buy.disabled=!preview()&&!canSpend();
    buy.textContent=cost?"Buy · "+cost+" pearls":"Save";
    if(preview()){
      const d=BB.DECO_BY_ID[preview()];
      $("#edit-hint").textContent="Preview · "+d.name+" · "+sourceLabel(d);
      buy.innerHTML=lockedLabel;
    }
  }
  function selectView(){
    draw();
    if(wideRoom())viewAt(tab==="tank"?2*slot/(draft.length-1)-1:0,tab==="tank");
    if(tab==="tank")tray.querySelector('[data-anchor][aria-pressed="true"]').scrollIntoView({block:"nearest",inline:"nearest"});
  }
  tray.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;selectView()});
  tray.querySelectorAll("[data-anchor]").forEach(b=>b.onclick=()=>{slot=+b.dataset.anchor;selectView()});
  tray.querySelectorAll("[data-item]").forEach(b=>b.onclick=()=>{
    const item=b.dataset.item||null;
    if(item===draft[slot] || (item&&!save.decos[item]&&!previews.includes(BB.DECO_BY_ID[item])))return;
    snapshot();
    const other=item?draft.indexOf(item):-1;
    if(other>=0)draft[other]=draft[slot];
    draft[slot]=item;
    R.arrange(draft);
    draw();
  });
  tray.querySelectorAll("[data-room]").forEach(b=>b.onclick=()=>{
    snapshot();
    const key=b.dataset.room;
    display[key]=!display[key];
    R.furnish(display);
    draw();
  });
  if($("#more-gravel"))$("#more-gravel").onclick=()=>openStore("kelp");
  for(const b of tray.querySelectorAll("[data-gravel]"))b.onclick=()=>{
    if(b.disabled||gravel===b.dataset.gravel)return;
    snapshot();gravel=b.dataset.gravel;R.setGravel(gravel);draw();
  };
  $("#undo-edit").onclick=()=>{
    ({tab,slot,draft,display,gravel}=history.pop());
    R.setGravel(gravel);
    if(tab==="tank")R.arrange(draft);
    else R.furnish(display);
    selectView();
  };
  if($("#more-deco"))$("#more-deco").onclick=()=>openStore("kelp");
  $("#save-edit").onclick=()=>{
    const id=preview();
    if(!id)return end(true);
    const key=BB.DECO_BY_ID[id].from.split(":")[1];
    openStore(BB.SPOTS[key]?.water||key);
  };
  $("#cancel-edit").onclick=()=>end(false);
  selectView();fitEditor();

}
/* Photo mode: pick a frame, then take the picture. Frames come with each
 * finished Guide. They are drawn in code; Codex's art replaces the motifs. */
function openPhoto() {
  const btns = BB.FRAMES.map((f) => {
    const have = save.frames[f.id], w = f.water && BB.WATER_BY_ID[f.water];
    return `<button class="frame ${save.frame === f.id ? "on" : ""}" data-f="${f.id}" aria-pressed="${save.frame===f.id}" ${have ? "" : "disabled"} aria-label="${esc(f.name)} frame${have ? "" : ", locked"}"><i style="background:${f.colours[0]};border-color:${f.colours[1]}"></i><b>${esc(f.name)}</b><span>${have ? (save.frame === f.id ? "Chosen" : "Tap to use") : `Finish the ${esc(w.name)} Guide`}</span></button>`;
  }).join("");
  menu(`<h2>Photo</h2><p class="sub">Choose a frame for your ${esc(tankName(save.tank))} picture. ${wideRoom()?"Your current view is the crop.":""}</p><div class="frames">${btns}</div>
    <div class="row"><button class="ghost" data-close>Cancel</button><button class="ghost" id="plain-photo">No frame</button><button class="primary" id="snap">Framed photo</button></div>`);
  sheet.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { save.frame = b.dataset.f; store(); sfx.tap(); openPhoto(); });
  $("#plain-photo").onclick=()=>{closeSheet();requestAnimationFrame(()=>takePhoto(true));};
  $("#snap").onclick = () => { closeSheet(); requestAnimationFrame(() => takePhoto()); };
}
function drawFrame(x, W2, H2, pad, foot, f) {
  const [bg, ink] = f.colours, rnd = BB.mulberry32(7);
  x.fillStyle = bg; x.fillRect(0, 0, W2, H2);
  if (f.id === "lily") {
    const pads = [[pad, pad], [W2 - pad, pad], [pad, H2 - foot], [W2 - pad, H2 - foot]];
    for (const [px, py] of pads) {
      x.fillStyle = "#5f9a3e"; x.beginPath(); x.moveTo(px, py); x.arc(px, py, pad * 1.1, 0.3, Math.PI * 2 - 0.2); x.closePath(); x.fill();
      x.fillStyle = "#f7b6d0"; x.beginPath(); x.arc(px + pad * 0.35, py - pad * 0.3, pad * 0.32, 0, Math.PI * 2); x.fill();
    }
  } else if (f.id === "kelp") {
    x.strokeStyle = "rgba(90,55,25,.35)"; x.lineWidth = 3;
    for (let i = 0; i < 18; i++) { const y = rnd() * H2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W2 * 0.3, y + 8, W2 * 0.6, y - 8, W2, y + (rnd() - 0.5) * 10); x.stroke(); }
  } else if (f.id === "lantern") {
    for (let i = 0; i < 7; i++) {
      const lx = pad + (W2 - pad * 2) * (i / 6), ly = pad * 0.55;
      x.strokeStyle = "rgba(255,227,160,.6)"; x.lineWidth = 2; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, ly - 10); x.stroke();
      x.fillStyle = "#ffcf6a"; x.beginPath(); x.ellipse(lx, ly, 9, 12, 0, 0, Math.PI * 2); x.fill();
    }
  } else if (f.id === "deep") {
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(207,232,255,${0.3 + rnd() * 0.7})`; x.beginPath(); x.arc(rnd() * W2, rnd() * H2, 0.8 + rnd() * 1.8, 0, Math.PI * 2); x.fill(); }
  }
  // Enamel medallions stay within the mat, clear of the caption and photo.
  for (const side of [-1,1]) {
    x.save();
    x.translate(side<0?pad*.5:W2-pad*.5,pad*.52);
    x.scale(side*pad*.43,pad*.43);
    const dot=(a,b,r,c)=>{x.beginPath();x.arc(a,b,r,0,2*Math.PI);x.fillStyle=c;x.fill();};
    dot(0,0,1,ink);dot(0,0,.89,"#ffce76");dot(0,0,.76,bg);
    const points={cream:3,lily:6,kelp:5,lantern:8,deep:4}[f.id];
    for(let j=0;j<points;j++){
      x.rotate(2*Math.PI/points);
      x.fillStyle={cream:"#ef7854",lily:"#ffb6cf",kelp:"#9aebe2",lantern:"#ffe3a0",deep:"#bfeaff"}[f.id];
      x.beginPath();x.ellipse(0,.34,.145,.33,0,0,2*Math.PI);x.fill();
    }
    dot(0,0,.194,"#fff8da");x.restore();
  }
  x.strokeStyle = ink; x.globalAlpha = 0.25; x.lineWidth = 2; x.strokeRect(pad - 4, pad - 4, W2 - pad * 2 + 8, H2 - pad - foot + 8); x.globalAlpha = 1;
}
function takePhoto(plain=false) {
  const data = R.photo(view, true);
  if(plain)return sharePhoto(data);
  const f = BB.FRAME_BY_ID[save.frame] || BB.FRAMES[0];
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"), pad = f.id === "cream" ? 28 : 40, foot = 58;
    c.width = img.width + pad * 2; c.height = img.height + pad + foot;
    const x = c.getContext("2d");
    drawFrame(x, c.width, c.height, pad, foot, f);
    x.drawImage(img, pad, pad);
    x.fillStyle = f.colours[1]; x.font = "700 26px Fraunces, Georgia, serif"; x.textAlign = "center";
    x.fillText(`${tankName(save.tank)} · Lilyhook Bay`, c.width / 2, c.height - 20);
    const png = c.toDataURL("image/png");
    sharePhoto(png);
  };
  img.src = data;
}

function sharePhoto(png){
    if (NATIVE) post("picture", png);
    else { const a = document.createElement("a"); a.href = png; a.download = "lilyhook-bay.png"; a.click(); }
    sfx.chime(); toast("Photo taken", "", 900);
}

/* ---------- settings ---------- */
function openSettings() {
  const s = save.settings;
  const q = (v, label) => `<button class="${s.quality === v ? "on" : ""}" aria-pressed="${s.quality===v}" data-q="${v}">${label}</button>`;
  const tg = (k, label) => `<button class="${s[k] ? "on" : ""}" data-t="${k}" aria-pressed="${!!s[k]}"><span>${label}</span><b>${s[k] ? "On" : "Off"}</b></button>`;
  menu(`<header class="bay-header">
      <div><small>${W().name}</small><h2>Settings</h2>
      <div id="build-label">Lilyhook Bay · ${esc(appVersion || "Web")}</div></div>
      <svg viewBox="0 0 90 74" aria-hidden="true">
        <circle cx="51" cy="32" r="26" fill="#ffd382"/>
        <path d="M8 40Q26 33 44 40T88 40V59H8" fill="#50beb0"/>
        <path d="M44 6V45H15Z" fill="#fff7dc"/><path d="M48 18V45H71Z" fill="#ff9166"/>
        <path d="M10 48H79L68 59H20Z" fill="#873d29"/><path d="M16 51H73" stroke="#ffbb73" stroke-width="3"/>
        <path d="M3 58q10 6 20 0t20 0t20 0t20 0M25 67q9 4 18 0t18 0" stroke="#c1f6e6" stroke-width="3" fill="none" stroke-linecap="round"/>
      </svg></header>
    <div class="toggles">${tg("sound", "Sound")}${tg("buzz", "Vibration")}</div>
    <h3>Steering</h3><div class="chips"><button class="${s.tilt ? "" : "on"}" data-steer="drag" aria-pressed="${!s.tilt}">Drag</button><button class="${s.tilt ? "on" : ""}" data-steer="tilt" aria-pressed="${!!s.tilt}">Tilt</button></div>
    <p class="sub small">${s.tilt ? "Tilt your phone left and right to steer. Hold still briefly to set your grip. Drag any time." : "Drag sideways to steer the hook."}</p>
    ${s.tilt?'<button class="ghost" id="recenter">Recenter tilt</button>':""}
    <h3>Comfort</h3><div class="toggles">${tg("calm", "Reduce motion")}${tg("big", "Larger text")}${tg("tips", "Tips")}</div>
    <div class="row"><button id="prefs" class="ghost">Preferences · ${s.quality}</button></div>

    <div class="row"><button class="ghost" id="set-store">${full ? "Restore purchases" : "Full Game"}</button><button class="ghost" id="set-privacy">Privacy policy</button></div>
    <div class="row"><button class="primary" data-close>Back to dock</button></div>`);
  sheet.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    const k = b.dataset.t; s[k] = !s[k];
    if (k === "tips" && s.tips) {s.tipsFrom=save.casts;s.swept=false;}
    store(); applyComfort();
    if(k==="sound"){if(s.sound){sfx.wake();sfx.resume();}else sfx.pause();host.onSound?.(s.sound);}
    sfx.tap(); openSettings();
  });
  if(s.tilt)$("#recenter").onclick=()=>{recenter();toast("Hold still to set your grip");};
  sheet.querySelectorAll("[data-steer]").forEach((b) => b.onclick = async () => {
    const on = b.dataset.steer === "tilt";
    if (on === !!s.tilt) return;
    sfx.tap();
    const ok = await wantTilt(on);
    if (on && !ok) { toast("Tilt isn't available<small>Motion access is off or this device has no sensor</small>", "", 2200); return; }
    s.tilt = on; store(); openSettings();
  });
  $("#prefs").onclick=()=>{
    const y=sheet.scrollTop;
    menu(`<h2>Preferences</h2>
    <h3>Graphics</h3><div class="chips">${q("auto", "Auto")}${q("low", "Low")}${q("standard", "Standard")}${q("high", "High")}</div>
    <p class="sub small">Low saves battery on older phones. Changing this restarts the scene.</p>
    <h3>Fishing tips</h3><p>Steer around fish as you drop. Sweep across them as you reel. Wildlife in the background stays in the bay.</p>
    <p class="sub small">Lilyhook Bay ${esc(appVersion || "web")} · no ads, accounts or tracking.</p>
    <div class="row"><button class="primary" data-close>Back to settings</button></div>`,()=>{openSettings();sheet.scrollTop=y;$("#prefs").focus({preventScroll:true});});
  sheet.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => {
    if (s.quality === b.dataset.q) return;
    s.quality = b.dataset.q; store(); setTimeout(() => location.reload(), 120);
  });
  };
  refreshSheet=openSettings;
  $("#set-store").onclick = () => {openStore(null);if(!NATIVE)veil.onclose=openSettings;};
  $("#set-privacy").onclick = () => { if (NATIVE) post("privacy"); else window.top.location.href = "/privacy/lilyhook-bay/"; };
}

$("#btn-spot").onclick = () => { sfx.tap(); openSpot(); };
$("#daily").onclick = () => goDaily();
$("#pearls").onclick=()=>{
  if(mode!=="dock" || sheetOpen())return;
  sfx.tap();
  menu(`<h2>${save.pearls.toLocaleString()} pearls</h2><p>Release fish, fill orders or help the harbour crew to earn pearls. Spend them on upgrades at the pier stall.</p><div class="row"><button class="ghost" data-close>Back</button><button class="primary" id="to-tackle">Tackle</button></div>`);
  $("#to-tackle").onclick=()=>openGear();
};
$("#btn-guide").onclick = () => { sfx.tap(); guideFilter="all"; openGuide(save.water); };
$("#btn-gear").onclick = () => { sfx.tap(); openGear(); };
$("#btn-orders").onclick = () => { sfx.tap(); openOrders(); };
$("#btn-tank").onclick = () => { sfx.tap(); openTank(); };
$("#btn-settings").onclick = () => { sfx.tap(); openSettings(); };
$("#tank-back").onclick = () => { sfx.tap(); back(true); };
$("#tank-switch").onclick = () => { sfx.tap(); openTanks(); };
$("#tank-feed").onclick = () => { R.feed(); sfx.feed(); buzz(8); };
$("#tank-fish").onclick = () => { sfx.tap(); openTankFish(); };
$("#tank-decorate").onclick = () => { sfx.tap(); openDecorate(); };
$("#tank-photo").onclick = () => { sfx.tap(); openPhoto(); };
$("#tank-relax").onclick = () => { const on = !document.body.classList.contains("relax"); document.body.classList.toggle("relax", on); R.setRelax(on); if (on) toast("Relax mode · tap to wake", "", 1500); };
document.addEventListener("pointerdown", () => { if (document.body.classList.contains("relax") && mode === "tank") setTimeout(() => { document.body.classList.remove("relax"); R.setRelax(false); }, 50); }, true);

function back(explicit = false) {
  if(performance.now()<swipeUntil)return;
  // Only the editor’s visible Save and Cancel controls may end a draft.
  if(editing) { toast("Choose Save or Cancel to finish decorating."); return; }
  if (sheetOpen()) { if (mode !== "results") closeSheet(); else $("#room-back")?.click(); return; }
  if (mode === "tank") { toDock(); return; }
  if (mode === "meter") return;
  if(!invitation.hidden)return dismissInvitation();
  if (mode === "dock") post("exit");
}

/* ---------- loop ---------- */
let last = performance.now(), fpsN = 0, fpsT = 0, painted = false;
const fpsEl = $("#fps"); show(fpsEl, params.has("fps"));
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!booted || !active) return;
  if(mode==="dock" && now>=nextDayCheck){nextDayCheck=now+1000;if(hudDay!==dayKey())refreshHud();}
  const weather=W().dark?"clear":save.weather;
  sfx.mix(mode==="tank"?(document.body.classList.contains("relax")?"room":""):save.water+(weather==="clear"?"":" "+weather));
  if (debug.timeScale) dt *= debug.timeScale;
  if (mode === "meter") { meterT += dt; $("#meter-fill").style.width = (meterValue() * 100).toFixed(1) + "%"; }
  if (mode === "flying" && g) {
    flyT += dt;
    const t = Math.min(1, flyT / 0.55);
    view.flight=t;
    view.entry=Math.min(1,flyT/.9);
    view.bobberX = R.ROD_TIP.x + (g.hook.x - R.ROD_TIP.x) * t;
    view.bobberY = R.ROD_TIP.y * (1 - t) + Math.sin(t * Math.PI) * view.stroke.arc;
    view.hookX = view.bobberX; view.hookY = view.bobberY - 0.4 * (1 - t) - g.hook.d * Math.max(0, (flyT - 0.55) / 0.35);
    view.hookD = -view.hookY;
    if (flyT > 0.55 && !plopped) { plopped = true; sfx.plop(); buzz(15); R.burst(view.bobberX, 0.1, 20, 2.5, 2); }
    if (flyT > 0.9) {
      view.entry=1;
      setMode("fishing"); show($("#reel-now"), true);
      coach(STEER_TIP());
    }
  }
  if (mode === "fishing" && g) {
    tiltSteer(dt);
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
    // The splash can finish before the first 1/60 simulation step. Use
    // the current coordinates until a previous sample exists, as for fish.
    view.hookX = view.lerpX(g.hook);
    view.hookD = view.lerpD(g.hook);
    view.hookY = -view.hookD;
    if(g.rushUntil && g.t>=g.rushUntil){show($("#wildlife"),false);g.rushUntil=0;}
    if(g.sighting && !g.spotted && Math.abs(view.hookD-g.sighting.depth)<3){
      g.spotted=true;
      const names=visitors;
      $("#wildlife").innerHTML=g.sighting.kind==="maris"?tip("maris-post","Sea mail! Oh, wrong current…"):names[g.sighting.kind]+" · Just visiting";
      show($("#wildlife"),true);
    }
    if(g.spotted && Math.abs(view.hookD-g.sighting.depth)>5)show($("#wildlife"),false);
    view.bobberX = g.hook.x * 0.25 + 0.45; view.bobberY = 0.05;
    const depthLabel = $("#depth"), metres = String(Math.round(view.hookD * g.scale));
    if(depthLabel.textContent!==metres)depthLabel.textContent=metres;
    if(g.phase==="reel" && g.tipEnd==null){
      g.tipEnd=g.t+2.6;
      coach(save.settings.swept?null:REEL_TIP());
    }
    if(!$("#drag-hint").hidden && (g.phase==="done" || g.t>=g.tipEnd || g.caught.length>=g.slots))coach(null);

    if (g.phase === "reel") { show($("#reel-now"), false); tickT -= dt; if (tickT <= 0) { sfx.tick(); tickT = 0.12; } }
    if (g.phase === "done") { doneT += dt; if (doneT > 0.7) { doneT = 0; showResults(); } }
  }
  if (mode === "tank") {R.renderTank(dt);editing?.();} else R.renderPond(view, dt);
  if(mode==="fishing" && g && !sheetOpen()){
    const calmPuffer=watchPuffer(g,dt);
    if(calmPuffer)R.settle(calmPuffer,g);
  }
  if(mode==="fishing" && g?.sighting && !sheetOpen()){
    const seen=observe(g,dt,view.visitorVisible,dayKey());
    if(seen){
      const first=!save.journal.memories.passage;
      remember(save.journal,seen);store();
      if(first && save.journal.memories.passage)toast("Safe Passage · Sharks swim free<small>Book stamp earned</small>","rare",1800);
    }
  }
  if(invitePending || save.journal.offers.tripDue || save.journal.offers.pageDue)checkInvitation();
  if (!painted) { painted = true; post("painted"); }
  fpsN++; fpsT += dt;
  if (fpsT > 0.5) {
    const next=adapt?.(fpsN/fpsT,mode,sheetOpen());
    if(next)R.setQuality(next);
    if (!fpsEl.hidden) { const s = R.stats(); fpsEl.textContent = `${Math.round(fpsN / fpsT)} fps · ${s.calls} dc · ${(s.tris / 1000).toFixed(0)}k tris`; } fpsN = 0; fpsT = 0; }
}

/* ---------- boot ---------- */
let appVersion = "";
function awardFromBook(){
  const count=BB.awardGravel(save,full).length;
  if(!count)return;
  store();
  toast(count+" gravel "+(count===1?"colour":"colours")+" earned from your Book","rare",2400);
}
function boot(data) {
  save = data;
  save.trip=currentTrip();
  if (!BB.WATER_BY_ID[save.water] || (!waterOpen(save.water) && !save.trip)) save.water = "lily";
  save.spot=spotFor(save.water);
  if (!BB.tankOpen(save, save.tank, full)) save.tank = "bowl";
  if (!save.lures[save.lure]) save.lure = "plain";
  if (!save.savedAt && !save.casts && matchMedia("(prefers-reduced-motion: reduce)").matches) save.settings.calm = true;
  const quality=qualityFor(save.settings.quality);
  if(save.settings.quality==="auto" && !params.has("q"))adapt=autoQuality(quality);
  R = createRenderer(canvas,{quality});
  applyComfort();
  if (save.settings.tilt) wantTilt(true).then((ok) => { if (!ok) tilt.on = false; });
  // Decode just the saved room and the first Guide page while idle.
  // Retain at most one water of small, local portraits.
  const warmGuide=[];
  function primeBook(){
    if(!active||mode!=="dock"||warmGuide.length>=10)return;
    const id=W().species[warmGuide.length],entry=save.guide[id];
    const img=new Image();
    img.decoding="async";
    img.src=R.thumb(id,entry?.latestFinish??!!entry?.rare);
    warmGuide.push(img);
    img.decode().catch(()=>{}).then(()=>{
      if(warmGuide.length<10)window.requestIdleCallback(primeBook);
    });
  }
  if(window.requestIdleCallback && /Android/i.test(navigator.userAgent))window.requestIdleCallback(primeBook);
  const prime=()=>{if(active && mode==="dock")R.primeTank(save.tank,!!save.settings.evening);};
  if(window.requestIdleCallback)window.requestIdleCallback(prime);
  else setTimeout(prime,650);
  R.resize(); addEventListener("resize", () => R.resize());
  R.setWater(save.water, save.weather, spotFor(save.water));
  R.setBobber((BB.BOBBERS.find((b) => b.id === save.bobber) || BB.BOBBERS[0]).colours);
  booted = true;
  awardFromBook();
  toDock();
  resumeResults();
  requestAnimationFrame(frame);
}
let deferredAccess=null;
function setAccess(unlocked) {
  if(booted && (g || mode==="meter" || (editing && !unlocked && save.tank!=="bowl"))){deferredAccess=!!unlocked;return;}
  if(booted && full===!!unlocked)return;
  const target=storeTarget;
  storeTarget=null;

  if(guestWater && guestWater!=="lily" && !unlocked)hideGuest();
  full = !!unlocked;
  if(full)dismissInvitation();
  if (!booted) return;
  save.trip=currentTrip();
  if (!save.trip && (!waterOpen(save.water) || save.spot!==spotFor(save.water))) {
    save.water="lily";save.spot=null;
    R.setWater(save.water,save.weather);
    if(mode==="dock")toDock();
  }
  if (!BB.tankOpen(save, save.tank, full)) { save.tank = "bowl"; if (mode === "tank") openTank(); }
  refreshHud();
  if(full){
    awardFromBook();
    delete save.journal.offers.pageDue;
    delete save.journal.offers.tripDue;
  }
  if(tankPreview)closeSheet();
  else if(editing)editing.refresh();
  else if(sheetOpen()){
    const scroll=target?.scroll??sheet.scrollTop;
    (target?.refresh||refreshSheet)?.();
    sheet.scrollTop=scroll;
  }
}
const host = {
  insets(edges) {
    for(const side of ["top","right","bottom","left"])
      document.documentElement.style.setProperty("--safe-"+side,(Number(edges[side])||0)+"px");
  },
  start(saveJson, unlocked, version, isReview) {
    dismissInvitation();confirmed=false;
    pinned=null;review = !!isReview; appVersion = version || "";
    if($("#tray"))$("#cancel-edit").click();
    hideGuest();
    full = !!unlocked;
    let data = BB.freshSave();
    if (!review && saveJson) { try { data = BB.migrateSave(typeof saveJson === "string" ? JSON.parse(saveJson) : saveJson); } catch { data = BB.freshSave(); } }
    if (booted) {
      if(sheetOpen())closeSheet();
      save=data;g=null;deferredAccess=storeTarget=null;
      full=!unlocked;mode="dock";setAccess(unlocked);
      R.setWater(save.water,save.weather,spotFor(save.water));toDock();resumeResults();return;
    }
    boot(data);
    if (review) toast("Review session<small>Everything is open. Nothing is saved.</small>", "", 2600);
  },
  promotion(enabled){confirmed=!!enabled;if(!confirmed)dismissInvitation();},
  storeClosed(){storeTarget=null;},
  access: setAccess,
  motion,
  lifecycle(on) {
    active = !!on;
    if(on){sfx.resume();if(booted && mode==="dock")refreshHud();} else {sfx.pause();drag=null;tilt.x=null;tilt.samples.length=0;keys.left=keys.right=false;if(g?.hook)input={x:g.hook.x};}
    last = performance.now();
  },
  sound(on) {
    if(save.settings.sound!==!!on){save.settings.sound=!!on;store();}
    if(!on)sfx.pause(); else if(active){sfx.wake();sfx.resume();}
  },
  back
};
if (NATIVE) {window.LilyhookHost=host;post("ready");}
else {
  const data = params.has("fresh") ? BB.freshSave() : loadWebSave();
  boot(data);
  if (FRAMED) window.LilyhookHost = host;
  else document.addEventListener("visibilitychange", () => host.lifecycle(!document.hidden));
}

/* ---------- test hooks (dev/shots.mjs) ---------- */
if(localTest)window.__bb = {
  panBenchmark(d){if(mode==="benchmark"){view.g.hook.d=view.hookD=d;view.hookY=-d;}},
  benchmark(w,depth=54,kind=null){
    toDock();
    const test=BB.createCast({seed:20261217,water:w,weather:save.weather,lure:"plain",upgrades:save.up,power:.95,x:.6});
    // Hold the camera in the last 10 m. Keep a mixed school visible for the whole sample.
    // Stress every mesh even when normal play would stagger arrivals.
    for(const f of test.fish)delete f.arrival;
    const pool=test.fish.filter(f=>f.d>42);
    if(kind)test.sighting={kind,depth,side:1};
    for(let i=0;!kind && pool.length && i<24;i++){
      const source=pool[i%pool.length];
      test.fish.push({...source,id:10000+i,d:44+i*.62,x:(i*3%11)-5});
    }
    test.hook.d=depth;
    view.entry=1;view.g=test;view.hookD=depth;view.hookY=-depth;view.hookX=0;view.bobberY=.05;
    setMode("benchmark");view.mode="fishing";R.setCast(test);
    return test;
  },
  get mode() { return mode; }, get g() { return g; }, get save() { return save; }, debug, get R() { return R; },
  cast(p = 0.92) { if (mode !== "dock") return false; beginMeter(); meterT = p * 1.1; releaseCast(); return true; },
  setWater(id, wx) { save.spot=null;save.water = id; save.weather = wx || "clear"; R.setWater(save.water, save.weather); refreshHud(); },
  setFull(v) { setAccess(v); },
  openGuide, openGear, openOrders, openSpot, openTank, openTanks, openTankFish, openDecorate, openSettings, openPhoto, toDock, store, closeSheet,
  get tilt() { return tilt; }, motion, wantTilt, ripple: (x, y) => R.ripple(x, y), drawFrame,
  results() { const b = document.querySelector("#res-done"); if (b) b.click(); return !!b; }
};
