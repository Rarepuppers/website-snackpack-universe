// Scribble Parade: colour a page, press Play, and the drawing hops out as a 3D toy.
import * as THREE from "three";
import { Page, N, wearable } from "./paint.js";
import { dress } from "./toy.js";
import { World } from "./world.js";
import { kit, model } from "./kits.js";
import { json, url } from "./assets.js";
import { STICKERS } from "./stickers.js";
import * as store from "./store.js";
import * as sound from "./sound.js";
import * as host from "./host.js";

const { sfx } = sound, $ = id => document.getElementById(id), body = document.body, wait = ms => new Promise(r => setTimeout(r, ms));
const GUESTS = 4, IDLE = 9000;
const PALETTES = [
  ["#ff8a2b", "#ffd23f", "#f0424f", "#ff8fb8", "#7cc84a", "#2fa8e0", "#8b5cd6", "#8a5633", "#fff4dc", "#40312b"],   // Snack Village
  ["#d6245e", "#ff6f91", "#a03bd1", "#6a5cff", "#3d2a8c", "#ff9f68", "#ffc6de", "#4ec4c1", "#fff0f5", "#5b1f43"],   // Berry Burst
  ["#2f8f4e", "#9bcf53", "#e6b64c", "#b5622e", "#6b8f9c", "#f08a5d", "#cde8a2", "#7a4b2a", "#f7efd5", "#29433a"],   // Great Oak Meadow
  ["#1c7ed6", "#4ad2e8", "#ffcf4a", "#ff7043", "#0b4f8a", "#8ce0c3", "#ff9aa2", "#c98b4e", "#eefaff", "#22344f"],   // Honey Harbour
  ["#ff3b3b", "#ff9500", "#ffe600", "#28d45a", "#00c8ff", "#3f5bff", "#a63bff", "#ff4fd0", "#ffffff", "#2b2b3a"],   // Rainbow Sparkle
];
// Read aloud by screen readers.
const NAMES = ["orange yellow red pink green blue purple brown cream black", "raspberry rose violet indigo navy peach blush turquoise white plum", "forest lime gold rust slate coral mint chestnut ivory pine", "ocean aqua honey sunset deep-blue seafoam salmon caramel foam midnight", "red orange yellow green sky-blue blue purple pink white charcoal"].map(n => n.split(" ").map(c => c.replace("-", " ")));
let page, world, list, index, tool = "crayon", palette = 0, colour = 0, brush = "crayon", sticker = 0, busy = true, saving = null, lastTouch = performance.now();
const guests = new Map();                          // picture id -> { kit, art }
const current = () => index.pics.find(p => p.id === index.current);
const known = p => list.pals.some(q => q.id === p.pal);
const can = item => item.free || host.owned();

// ---------- colours, tools and stickers
function showChoices() {
  const stick = tool === "sticker", items = stick ? STICKERS : PALETTES[palette], picked = stick ? sticker : colour;
  $("colours").classList.toggle("stickers", stick);
  $("colours").setAttribute("aria-label", stick ? "Stickers" : "Colours");
  $("colours").replaceChildren(...items.map((c, i) => {
    const b = document.createElement("button");
    if (stick) { const im = new Image(); im.src = c.src; im.alt = ""; b.append(im); b.setAttribute("aria-label", c.id + " sticker"); }
    else { b.style.setProperty("--c", c); b.setAttribute("aria-label", NAMES[palette][i]); }
    b.setAttribute("aria-pressed", i === picked);
    b.onclick = () => { if (stick) sticker = i; else { colour = i; if (tool === "rubber") setTool(brush); } showChoices(); sfx.colour(i); host.buzz("tick"); };
    return b;
  }));
  document.documentElement.style.setProperty("--tint", PALETTES[palette][colour]);
  const next = PALETTES[(palette + 1) % PALETTES.length];
  $("palette").hidden = stick; $("palette").querySelectorAll("i").forEach((e, i) => (e.style.background = next[i]));
}
function setTool(t) { if (t !== "rubber" && t !== "sticker") brush = t; tool = t; document.querySelectorAll(".tool").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === t)); showChoices(); }

function changed() {
  $("undo").disabled = !page.history.length; $("play").classList.toggle("ready", page.touched.size > 3);
  if (page.touched.size) $("hand").classList.add("gone");
  clearTimeout(saving); saving = setTimeout(save, 700);
}

// ---------- saving
const thumb = () => { const c = document.createElement("canvas"); c.width = c.height = 300; page.frame(0, performance.now()); c.getContext("2d").drawImage($("page"), 0, 0, 300, 300); return store.blob(c, "image/jpeg"); };
// Small album pictures, read once and kept.
const thumbs = new Map();
async function small(id) { if (!thumbs.has(id)) { const t = await store.get("thumb-" + id); if (!t) return ""; if (!thumbs.has(id)) thumbs.set(id, URL.createObjectURL(t.image)); } return thumbs.get(id); }
const forget = id => { URL.revokeObjectURL(thumbs.get(id)); thumbs.delete(id); };
const saveIndex = () => store.put("index", index);
let writing = Promise.resolve();
const save = () => (writing = writing.then(saveNow, saveNow));
async function saveNow() {
  clearTimeout(saving); saving = null; page.finishFills();
  const me = current(), points = page.points.slice(), touched = [...page.touched];
  me.used = touched.length > 0; if (me.used) me.at = Date.now();
  const [paint, glitter, decal, mini] = await Promise.all([...page.layers.map(c => store.blob(c)), thumb()]);
  const ok = await store.put("pic-" + me.id, { paint, glitter, decal, points, touched, pal: me.pal, at: me.at }) && await store.put("thumb-" + me.id, { image: mini }) && await saveIndex();
  forget(me.id); thumbs.set(me.id, URL.createObjectURL(mini)); if (!ok) host.send("unsaved"); return ok;
}
const settle = () => (saving ? save() : writing);
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const newPicture = pal => { const p = { id: newId(), pal, at: Date.now(), used: false, out: true }; index.pics.push(p); index.current = p.id; return p; };
async function readPicture(id) {
  const s = await store.get("pic-" + id); if (!s) return null;
  const [paint, glitter, decal] = await Promise.all([s.paint, s.glitter, s.decal].map(store.picture)); return { paint, glitter, decal, points: s.points, touched: s.touched };
}

// ---------- who comes to the picnic: up to four other pictures, chosen in the album
const invited = () => index.pics.filter(p => p.used && p.out && known(p) && p.id !== index.current).sort((a, b) => b.at - a.at).slice(0, GUESTS);
async function gather() {
  const want = invited(); for (const id of [...guests.keys()]) if (!want.some(p => p.id === id)) guests.delete(id);
  for (const p of want) if (!guests.has(p.id)) try { const k = await kit(p.pal), s = await readPicture(p.id); if (s) guests.set(p.id, { kit: k, art: wearable(s, k, 512) }); } catch (e) { console.warn("A pal could not come", e); }
  return want.map(p => guests.get(p.id)).filter(Boolean);
}

// ---------- drawing
function painting() {
  const c = $("page"); let id = null, last = 0, still = null;
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  const art = () => STICKERS[sticker].art;
  c.addEventListener("pointerdown", e => {
    if (busy) return; e.preventDefault(); lastTouch = performance.now();
    // A resting palm must not block the drawing finger: a newer touch takes over from one that has not moved.
    if (id !== null) { if (!still || Math.hypot(e.clientX - still.x, e.clientY - still.y) < 60) return; if (page.ghost) page.hover(null); else page.cancel(); sound.scribble(0); }
    sound.wake(); const [x, y] = at(e), k = PALETTES[palette][colour];
    if (tool === "bucket") { id = null; page.fill(x, y, k); sfx.fill(); host.buzz("tick"); return; }
    id = e.pointerId; still = { x: e.clientX, y: e.clientY }; last = e.timeStamp; try { c.setPointerCapture(id); } catch {}
    if (tool === "sticker") { page.hover(art(), x, y); sfx.tap(); return; }
    page.begin(x, y, tool, k); if (tool === "sparkle") sfx.sparkle();
  });
  c.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return; if (still && Math.hypot(e.clientX - still.x, e.clientY - still.y) > 8) still = null;
    if (page.ghost) { page.hover(art(), ...at(e)); return; }
    const s = page.stroke; if (!s) return; const some = e.getCoalescedEvents?.() || [], x0 = s.x, y0 = s.y;
    for (const q of some.length ? some : [e]) page.move(...at(q));
    const v = Math.hypot(s.x - x0, s.y - y0) / Math.max(8, e.timeStamp - last); last = e.timeStamp;
    if (tool === "sparkle") { if (Math.random() < .22) sfx.sparkle(); } else sound.scribble(v / (tool === "marker" ? 2.4 : 1.4));
  });
  const up = e => { if (e.pointerId !== id) return; id = null; still = null; lastTouch = performance.now(); sound.scribble(0); if (page.ghost) { if (e.type === "pointercancel") page.hover(null); else { page.stick(); sfx.stick(); host.buzz("tick"); } } else page.end(); };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
}
// Nobody has to read: if a child stops for a while, the hand points at what to do next.
function nudge(now) {
  const h = $("hand"), ready = page.touched.size >= 3, idle = !busy && !$("desk").hidden && $("shelf").hidden && !page.stroke && now - lastTouch > IDLE;
  if (page.touched.size) h.classList.toggle("gone", !(idle && ready));
  const go = idle && ready; if (go === h.classList.contains("go")) return; h.classList.toggle("go", go);
  if (go) { const r = $("play").getBoundingClientRect(); h.style.left = r.left + r.width * .45 + "px"; h.style.top = r.top + r.height * .5 + "px"; } else h.style.left = h.style.top = "";
}

// ---------- the desk, the picnic and the shelf
async function play() {
  if (busy) return; busy = true;
  try { await popUp(); } catch (e) { console.warn("Could not start the picnic", e); const p = $("paper"); p.style.transition = "none"; p.style.transform = ""; body.classList.remove("out"); $("desk").hidden = false; $("desk").classList.remove("clear"); $("outside").hidden = true; world.live = visible = busy = false; tell(); }
}
async function popUp() { sound.wake(); sfx.tap(); page.finishFills(); page.dirty = [0, 0, N, N]; page.frame(0, performance.now()); save();
  const mine = dress(page.kit.toy, page.art(), world.uTime), friends = await gather();
  world.live = false; if (world.night) setNight(false); world.setPals([mine, ...friends.map(f => dress(f.kit.lite, f.art, world.uTime))]); world.pals.forEach(p => (p.group.visible = false));
  const old = $("paper").getBoundingClientRect(), to = world.paperRect(), paper = $("paper"); body.classList.add("out"); $("desk").classList.add("clear"); visible = true;
  const quick = matchMedia("(prefers-reduced-motion:reduce)").matches; paper.style.transition = quick ? "none" : "transform .5s cubic-bezier(.5,-.2,.3,1.1)"; paper.style.transform = `translate(${to.x - old.left}px,${to.y - old.top}px) scale(${to.size / old.width})`; await wait(quick ? 30 : 520);
  const burst = world.popOut(mine, $("page"), page.kit.toy.ids); $("desk").hidden = true; await burst;
  world.pals.forEach((p, i) => { if (i) setTimeout(() => { p.group.visible = true; p.bump(-3); p.do("hop"); sfx.pop(); }, 700 + i * 160); });
  await wait(900); world.live = true; $("parade").hidden = world.pals.length < 2; $("outside").hidden = false; busy = false; tell();
}
// The camera keeps a photo of the picnic in the album. It never leaves the device.
async function snap() {
  if (busy || !world.live) return; busy = true; sfx.camera(); host.buzz("reward");
  try {
    const night = body.classList.contains("night"), c = world.photo(night ? ["#141c4a", "#34407f", "#6a5b98"] : skies), side = Math.min(c.width, c.height), t = Object.assign(document.createElement("canvas"), { width: 300, height: 300 }); t.getContext("2d").drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, 300, 300);
    const p = { id: newId(), at: Date.now() }, [image, mini] = await Promise.all([store.blob(c, "image/jpeg"), store.blob(t, "image/jpeg")]), shown = $("flash"); thumbs.set(p.id, URL.createObjectURL(mini)); shown.querySelector("img").src = thumbs.get(p.id); shown.classList.remove("go"); void shown.offsetWidth; shown.classList.add("go");
    index.photos.push(p); const ok = await store.put("photo-" + p.id, { image, at: p.at }) && await store.put("thumb-" + p.id, { image: mini }) && await saveIndex(); if (!ok) { index.photos = index.photos.filter(q => q !== p); host.send("unsaved"); }
  } finally { busy = false; }
}
let open = null;
async function view(p) { if (busy) return; busy = true; try { const s = await store.get("photo-" + p.id); if (!s) throw new Error("missing"); open = { id: p.id, src: URL.createObjectURL(s.image) }; $("photo").src = open.src; sfx.pop(); $("viewer").hidden = false; } catch (e) { console.warn("Photo not opened", e); sfx.knock(); } finally { busy = false; } }
function unview() { if (!open) return; URL.revokeObjectURL(open.src); open = null; $("photo").removeAttribute("src"); $("viewer").hidden = true; }
async function binPhoto() { const id = open.id; sfx.tear(); unview(); index.photos = index.photos.filter(q => q.id !== id); await saveIndex(); await store.drop("photo-" + id); await store.drop("thumb-" + id); forget(id); await drawShelf(); }
async function back() {
  if (busy) return; busy = true; sfx.tap(); if (world.marching) toggleParade(); if (world.night) setNight(false);
  world.live = false; $("outside").hidden = true; $("desk").hidden = false; $("desk").classList.remove("clear"); lastTouch = performance.now();
  const p = $("paper"); p.style.transition = "none"; p.style.transform = "translateY(110vh)"; p.getBoundingClientRect(); p.style.transition = "transform .45s cubic-bezier(.3,1.3,.5,1)"; p.style.transform = ""; body.classList.remove("out");
  await wait(460); visible = false; busy = false; tell();
}
// Finished pictures always stay in the album. A blank page is reused.
async function startPage(pal) {
  await settle(); const k = await kit(pal), me = current();
  if (page.touched.size) newPicture(pal); else me.pal = pal;
  page.use(k); $("hand").classList.remove("gone"); await save();
}
async function openPicture(id) {
  await settle(); const p = index.pics.find(q => q.id === id), [k, s] = await Promise.all([kit(p.pal), readPicture(id).catch(e => console.warn("Picture not opened", e))]); if (!s) { sfx.knock(); return false; }
  const old = current(); if (!old.used && old.id !== id) { index.pics = index.pics.filter(q => q !== old); store.drop("pic-" + old.id); store.drop("thumb-" + old.id); }
  index.current = id; guests.delete(id); page.use(k); page.load(s); page.history = []; changed(); await saveIndex(); return true;
}
async function fresh() { const only = list.pals.length === 1; if (busy) return; if (only) { await startPage(list.pals[0].id); return back(); } await back(); return openShelf(); }
const toggleParade = () => { const on = !world.marching; if (on && world.night) setNight(false); world.parade(on); $("parade").setAttribute("aria-pressed", on); };
function setNight(on) { world.sleep(on); body.classList.toggle("night", on); $("night").setAttribute("aria-pressed", on); if (on) $("parade").setAttribute("aria-pressed", false); }

let picked = null;
const icon = (id, label, run) => { const b = document.createElement("button"); b.className = "small"; b.append($(id).content.cloneNode(true)); b.setAttribute("aria-label", label); if (run) b.onclick = e => { e.stopPropagation(); run(b); }; return b; };
function holdable(b, ms, run) {
  let timer; const drop = () => { if (!timer) return; clearTimeout(timer); timer = null; b.classList.remove("hold", "nudge"); void b.offsetWidth; b.classList.add("nudge"); };
  const hold = () => { sound.wake(); clearTimeout(timer); b.style.setProperty("--ms", ms + "ms"); b.classList.add("hold"); timer = setTimeout(() => { timer = null; b.classList.remove("hold"); run(); }, ms); };
  b.addEventListener("pointerdown", hold); for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) b.addEventListener(e, drop);
  b.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) hold(); }); b.addEventListener("keyup", drop);
}
async function openShelf() {
  if (busy) return; busy = true; sfx.tap(); await settle(); picked = null; await drawShelf(); $("shelf").hidden = false; busy = false; tell();
}
function closeShelf() { unview(); $("shelf").hidden = true; $("album").replaceChildren(); lastTouch = performance.now(); tell(); }
async function drawShelf() {
  const pages = await Promise.all(list.pals.map(async p => {
    const b = document.createElement("button"), im = new Image(), open = can(p); im.alt = ""; im.src = await url("pals/" + p.id, "ink.png"); b.className = "sheet"; b.append(im);
    const tag = document.createElement("span"); tag.className = "tag"; tag.append($(open ? "i-new" : "i-lock").content.cloneNode(true)); b.append(tag); b.classList.toggle("locked", !open); b.setAttribute("aria-label", open ? "New page: " + p.name : p.name + ", locked");
    b.onclick = async () => { if (busy) return; if (!can(p)) { sfx.knock(); host.send("unlock", p.id); return; } busy = true; sfx.pop(); try { await startPage(p.id); closeShelf(); } finally { busy = false; } }; return b;
  }));
  $("pages").replaceChildren(...pages);
  $("places").hidden = list.places.length < 2;
  if (list.places.length > 1) $("places").replaceChildren(...await Promise.all(list.places.map(async p => {
    const b = document.createElement("button"), im = new Image(), open = can(p); im.alt = ""; im.src = await url("places/" + p.id, "card.webp"); b.className = "sheet place"; b.append(im); b.setAttribute("aria-label", open ? p.name : p.name + ", locked"); b.setAttribute("aria-pressed", p.id === index.place);
    if (!open) { b.classList.add("locked"); const tag = document.createElement("span"); tag.className = "tag"; tag.append($("i-lock").content.cloneNode(true)); b.append(tag); }
    b.onclick = async () => { if (busy) return; if (!can(p)) { sfx.knock(); host.send("unlock", p.id); return; } busy = true; sfx.pop(); try { await setPlace(p.id); await saveIndex(); await drawShelf(); } finally { busy = false; } }; return b;
  })));
  const mine = index.pics.filter(p => p.used && known(p)).sort((a, b) => b.at - a.at), going = new Set([...(current().used ? [index.current] : []), ...invited().map(p => p.id)]);
  $("album").replaceChildren(...await Promise.all(mine.map(async p => {
    const d = document.createElement("div"), b = document.createElement("button"), im = new Image(); d.className = "pic"; d.dataset.id = p.id; im.alt = ""; small(p.id).then(u => { if (u) im.src = u; }).catch(() => {});
    b.className = "sheet"; b.append(im); b.setAttribute("aria-label", "Your picture of " + (list.pals.find(q => q.id === p.pal)?.name || "a pal")); b.onclick = () => { picked = picked === p.id ? null : p.id; sfx.tap(); drawShelf(); }; d.append(b);
    if (going.has(p.id)) { const f = document.createElement("span"); f.className = "tag"; f.append($("i-flag").content.cloneNode(true)); b.append(f); }
    if (picked === p.id) {
      const acts = document.createElement("div"); acts.className = "acts";
      acts.append(icon("i-pencil", "Colour this again", async () => { if (busy) return; busy = true; sfx.pop(); try { if (await openPicture(p.id)) closeShelf(); } finally { busy = false; } }));
      if (p.id !== index.current) acts.append(icon("i-flag", going.has(p.id) ? "Stay home" : "Come to the picnic", () => invite(p, !going.has(p.id))));
      const bin = icon("i-bin", "Hold to throw away"); bin.classList.add("bin"); holdable(bin, 1300, () => remove(p.id)); acts.append(bin); d.append(acts);
    }
    return d;
  })));
  $("photos").replaceChildren(...[...index.photos].reverse().map(p => { const b = document.createElement("button"), im = new Image(); b.className = "sheet place"; im.alt = ""; small(p.id).then(u => { if (u) im.src = u; }).catch(() => {}); b.append(im); b.setAttribute("aria-label", "Photo of the picnic"); b.onclick = () => view(p); return b; }));
}
async function invite(p, yes) { if (yes) { const full = invited(); if (full.length >= GUESTS) full.at(-1).out = false; for (const q of index.pics) if (q.used && q.out && q.id !== index.current && !full.includes(q)) q.out = false; } p.out = yes; sfx[yes ? "yip" : "undo"](); await saveIndex(); await drawShelf(); }
async function remove(id) {
  sfx.tear(); picked = null; index.pics = index.pics.filter(p => p.id !== id); guests.delete(id);
  if (index.current === id) { clearTimeout(saving); saving = null; const pal = page.kit.id; newPicture(pal); page.use(page.kit); await save(); } else await saveIndex();
  await store.drop("pic-" + id); await store.drop("thumb-" + id); forget(id); await drawShelf();
}

let skies;
async function setPlace(id) {
  const folder = "places/" + id, [m, data] = await Promise.all([model(folder, "place.glb"), json(folder, "place.json")]); world.setPlace(m, data); index.place = id; skies = data.sky;
  data.sky.forEach((c, i) => document.documentElement.style.setProperty("--sky" + i, c));
}

// ---------- the phone app
const screen = () => (!$("shelf").hidden ? "shelf" : $("desk").hidden ? "picnic" : "desk");
const tell = () => host.send("screen", screen());
host.on("back", () => { if (busy) return; if (open) unview(); else if (screen() === "shelf") closeShelf(); else if (screen() === "picnic") back(); });
host.on("access", yes => { host.owned() !== yes && (globalThis.ScribbleHost.fullGame = yes); if (list && screen() === "shelf") drawShelf(); });
let away = false;
function pause(on) { if (away === on) return; away = on; sound.scribble(0); sound.rest(on); if (on && saving) save(); if (!on) { then = performance.now(); lastTouch = then; requestAnimationFrame(loop); } }
host.on("lifecycle", active => pause(!active));

let visible = false, then = 0;
function loop(now) {
  if (away) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - then) / 1000 || .016); then = now;
  if (!$("shelf").hidden) return; if (!$("desk").hidden) { page.frame(dt, now); nudge(now); } if (visible) world.update(dt);
}

// The album list can be lost or damaged while the pictures are fine, so it is rebuilt from them.
async function readIndex() {
  try { const i = await store.get("index"); if (Array.isArray(i?.pics)) return i; } catch (e) { console.warn("Album list not read", e); }
  try {
    const keys = (await store.keys()).map(String), of = kind => keys.filter(k => k.startsWith(kind)), when = id => parseInt(id.slice(0, 8), 36) || 0, pics = [];
    for (const k of of("pic-")) { const id = k.slice(4); let s = null; try { s = await store.get(k); } catch {} pics.push({ id, pal: s?.pal || list.pals[0].id, at: s?.at || when(id), used: !s || s.touched?.length > 0, out: true }); }
    const photos = of("photo-").map(k => ({ id: k.slice(6), at: when(k.slice(6)) })).sort((a, b) => a.at - b.at); if (!pics.length && !photos.length) return null;
    pics.sort((a, b) => a.at - b.at); return { pics, photos, place: list.places[0].id, current: pics.at(-1)?.id };
  } catch (e) { console.warn("Playing without saving", e); store.stopSaving(); return null; }
}
async function start() {
  list = await json(".", "catalogue.json"); index = await readIndex();
  if (!host.isApp) for (const k of ["pals", "places"]) list[k] = list[k].filter(p => p.free);      // the web demo shows free ones only
  if (index) { index.photos ||= []; if (!list.pals.some(q => q.id === current()?.pal)) newPicture(list.pals[0].id); } else { index = { pics: [], photos: [], place: list.places[0].id }; newPicture(list.pals[0].id); }
  if (!list.places.some(p => p.id === index.place && can(p))) index.place = list.places[0].id;
  world = new World($("world")); world.lost = async () => { await settle(); location.reload(); }; page = new Page($("page"), $("twinkle"));
  const [k] = await Promise.all([kit(current().pal), setPlace(index.place)]); page.use(k);
  if (current().used) { const s = await readPicture(index.current).catch(() => null); if (s) page.load(s); else newPicture(current().pal); }
  page.listeners.push(changed); setTool("crayon"); changed(); clearTimeout(saving); saving = null; painting();
  document.querySelectorAll(".tool").forEach(b => (b.onclick = () => { sound.wake(); setTool(b.dataset.tool); sfx.tap(); }));
  $("snap").onclick = snap; $("shut").onclick = () => { sfx.tap(); unview(); }; holdable($("bin"), 1300, binPhoto);
  $("undo").onclick = () => { if (page.undo()) sfx.undo(); };
  $("palette").onclick = () => { palette = (palette + 1) % PALETTES.length; showChoices(); [0, 1, 2].forEach(i => setTimeout(() => sfx.colour(i * 2), i * 60)); };
  holdable($("clear"), 1300, () => { page.clear(); sfx.tear(); });
  $("play").onclick = play; $("back").onclick = back; $("fresh").onclick = fresh; $("parade").onclick = toggleParade; $("night").onclick = () => setNight(!world.night);
  $("book").onclick = openShelf; $("close").onclick = () => { sfx.tap(); closeShelf(); };
  $("grown").hidden = !host.isApp; $("grown").onclick = () => host.send("grown-ups");
  const m = $("mute"); m.setAttribute("aria-pressed", sound.enabled()); m.onclick = () => m.setAttribute("aria-pressed", sound.toggle());
  addEventListener("pointerdown", () => (lastTouch = performance.now()), true);
  addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("visibilitychange", () => pause(document.hidden));
  world.renderer.compile(world.scene, world.camera); requestAnimationFrame(loop); await wait(150); body.classList.remove("loading"); busy = false; host.send("ready"); tell();
  if (new URLSearchParams(location.search).has("dev")) window.game = { page, world, index: () => index, list, play, back, openShelf, drawShelf, snap, settle, setPlace, THREE, palettes: PALETTES, idle: () => (lastTouch = performance.now() - IDLE - 1) };
}
start().catch(e => { console.error(e); host.send("fatal"); $("loader").innerHTML = '<button id="again" aria-label="Try again" style="font-size:40px">↻</button>'; $("again").onclick = () => location.reload(); });
