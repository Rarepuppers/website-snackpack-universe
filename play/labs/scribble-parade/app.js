import {zoomPaper} from "./zoom.js";
import {shelves,cover,printing,papers,blank as blankPaper} from "./studio.js";
let grid, fit, stickerSheet=0;
const drawing=id=>papers.has(id)?blankPaper(id):drawingKit(id);
import {daily, drawingKit, thumbnail} from "./colouring.js";
import {printInk,setPrintColour} from "./patterns.js";
// Scribble Parade: colour a page, press Play, and the drawing hops out as a 3D toy.
import * as THREE from "three";
import { Page, N, wearable } from "./paint.js";
import { dress } from "./toy.js";
import { World } from "./world.js";
import { kit, model } from "./kits.js";
import { json, url } from "./assets.js";
import { STICKERS, loadStickers } from "./stickers.js";
import { Gift, giftArt, giftKit } from "./gifts.js";
import { MOST_FLAGS } from "./bunting.js";
import { storybook } from "./storybook.js";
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
let mirror = false;
let page, world, list, index, tool = "crayon", palette = 0, colour = 0, brush = "crayon", sticker = 0, busy = true, saving = null, lastTouch = performance.now();
const guests = new Map();                          // picture id -> { kit, art }
const current = () => index.pics.find(p => p.id === index.current);
const known = p => p.drawing ? papers.has(p.drawing) || list.drawings.some(d => d.id === p.drawing) : (p.gift ? list.gifts.some(q => q.id === p.gift) : list.pals.some(q => q.id === p.pal));
// Saved pixel layers belong to the projection they were drawn against.
const loadKit = p => p.drawing ? drawing(p.drawing) : p.gift
  ? giftKit(p.gift, p.edition === 1 && ["kite", "hat", "balloon"].includes(p.gift))
  : kit(p.pal, p.edition < 3 && list.previousPals?.includes(p.pal) ? 2 : p.edition === 1 && p.pal === "corgi");
const newest = (a, b) => b.at - a.at, finished = () => index.pics.filter(p => p.used && known(p)).sort(newest), palPics = () => finished().filter(p => p.pal && !p.drawing);
// The pal at the picnic: the one on the page, or the one a gift is for.
const star = () => { const me = current(); if (me.drawing) return palPics()[0] || null; return me.gift ? index.pics.find(p => p.id === me.for && !p.gift) || palPics()[0] || null : me; };
const shapes = () => Object.keys(page.meta.regions).length - 1, enough = n => page.touched.size >= Math.min(n, shapes());
const can = item => item.free || host.owned();

// ---------- colours, tools and stickers
function showChoices() {
  const stick = tool === "sticker", items = stick ? STICKERS.slice(stickerSheet*8,stickerSheet*8+8) : PALETTES[palette], picked = stick ? sticker%8 : colour;
  $("colours").classList.toggle("stickers", stick);
  $("colours").setAttribute("aria-label", stick ? "Stickers" : "Colours");
  $("colours").replaceChildren(...items.map((c, i) => {
    const b = document.createElement("button");
    if (stick) { const im = new Image(); im.src = c.src; im.alt = ""; b.append(im); b.setAttribute("aria-label", c.id + " sticker"); }
    else { b.style.setProperty("--c", c); b.setAttribute("aria-label", NAMES[palette][i]); }
    b.setAttribute("aria-pressed", i === picked);
    b.onclick = () => { if (stick) sticker = stickerSheet*8+i; else { colour = i; if (tool === "rubber") setTool(brush); } showChoices(); sfx.colour(i); host.buzz("tick"); };
    return b;
  }));
  document.documentElement.style.setProperty("--tint", PALETTES[palette][colour]);
  setPrintColour(PALETTES[palette][colour],()=>setTool("bucket"));
  const next = PALETTES[(palette + 1) % PALETTES.length];
  $("palette").classList.toggle("moreStamps",stick);
  $("palette").dataset.set=(stickerSheet+1)+"/3";
  $("palette").ariaLabel=stick?"Next stickers":"Next colours"; $("palette").querySelectorAll("circle").forEach((e, i) => e.setAttribute("fill", next[i]));
}
function setTool(t) { if (t !== "rubber" && t !== "sticker") brush = t; tool = t;
  $("brushBox").setAttribute("aria-pressed", t === "soft" || t === "rainbow");
  $("brushBox").dataset.current = t;
  $("paper").classList.toggle("mirrored", mirror && !["bucket","sticker"].includes(t));
  document.querySelectorAll(".tool").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === t)); showChoices(); }

function changed() {
  $("play").classList.toggle("finishPage", !!page.kit.flat);
  $("play").setAttribute("aria-label",page.kit.flat ? "Save to my book" : "Bring them to life");
  $("redo").disabled=!page.future.length;
  $("undo").disabled = !page.history.length; $("play").classList.toggle("ready", enough(page.kit.gift ? 2 : 4));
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
const stories = storybook(() => index.pics, saveIndex);
$("seePair").onclick = () => stories.read(current().id);
$("seePair").append($("book").querySelector("svg").cloneNode(true));
let writing = Promise.resolve();
const save = () => (writing = writing.then(saveNow, saveNow));
async function saveNow() {
  clearTimeout(saving); saving = null; page.finishFills();
  const me = current(), points = page.points.slice(), touched = [...page.touched];
  me.used = touched.length > 0 || !!me.played || !!me.spread; const stuck = page.stuck.slice(); if (me.used) me.at = Date.now();
  const [paint, glitter, decal, mini] = await Promise.all([...page.layers.map(c => store.blob(c)), thumb()]);
  const ok = await store.put("pic-" + me.id, { paint, glitter, decal, points, touched, stuck, edition: me.edition, pal: me.pal, gift: me.gift, drawing: me.drawing, duo: me.duo, for: me.for, at: me.at }) && await store.put("thumb-" + me.id, { image: mini }) && await saveIndex();
  forget(me.id); thumbs.set(me.id, URL.createObjectURL(mini)); if (!ok) host.send("unsaved"); return ok;
}
const settle = () => (saving ? save() : writing);
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const newPicture = pal => { const p = { id: newId(), edition: 3, pal, at: Date.now(), used: false, out: true }; index.pics.push(p); index.current = p.id; return p; };
async function readPicture(id) {
  const s = await store.get("pic-" + id); if (!s) return null;
  const [paint, glitter, decal] = await Promise.all([s.paint, s.glitter, s.decal].map(store.picture)); return { paint, glitter, decal, points: s.points, touched: s.touched, stuck: s.stuck };
}

// ---------- who comes to the picnic: up to four other pictures, chosen in the album
const invited = () => { const main = star()?.id; return palPics().filter(p => p.out && p.id !== main).slice(0, GUESTS); };
async function gather() {
  const want = invited(); for (const id of [...guests.keys()]) if (!want.some(p => p.id === id)) guests.delete(id);
  const come = []; for (const p of want) try { if (!guests.has(p.id)) { const g = await sketch(p, 512); if (g) guests.set(p.id, g); } if (guests.has(p.id)) come.push(await wake(p, guests.get(p.id), "lite")); } catch (e) { console.warn("A pal could not come", e); }
  return come;
}
// A saved picture made ready to wear, then a pal wearing it with its gifts.
async function sketch(p, size) { const k = await loadKit(p), s = await readPicture(p.id); return s && { kit: k, art: wearable(s, k, size), stuck: s.stuck || [] }; }
async function wake(p, { kit, art, stuck }, body, skip) { const pal = toy(p, kit, art, stuck, body); pal.give(await giftsFor(p.id, skip)); return pal; }
function toy(p, kit, art, stuck, body) { sound.warmVoice(kit.id); const pal = dress(kit[body], art, world); return Object.assign(pal, { stuck, character: kit.id, pic: p?.id, special: list.pals.find(q => q.id === kit.id)?.special }); }
// The newest hat and the two newest things to hold.
async function giftsFor(id, skip) {
  const out = []; let hats = 0, held = 0;
  const active = skip && index.pics.find(p => p.id === skip);
  const pair = active?.duo && list.combos.find(c => c.id === active.duo);
  const gifts = finished().filter(p => p.gift && p.for === id && p.id !== skip);
  // On a pair reveal only bring the matching first gift. Keep the full album for ordinary play.
  const show = !pair ? gifts : active.gift === pair.gifts[0] ? [] :
    gifts.filter(p => p.duo === active.duo && p.gift === pair.gifts[0]).slice(0, 1);
  for (const p of show) try { const k = await loadKit(p), hat = k.data.use === "wear"; if (hat ? hats > 0 : held > 1) continue; const s = await readPicture(p.id); if (!s) continue; hat ? hats++ : held++; out.push(new Gift(k, giftArt(s, k), world.uTime)); } catch (e) { console.warn("A gift could not come", e); }
  return out;
}
const blank = () => Object.assign(document.createElement("canvas"), { width: 8, height: 8 });
async function starToy(p, skip) { const s = (p && await sketch(p, N).catch(e => console.warn("Picture not opened", e))) || await loadKit(p || { pal: list.pals[0].id }).then(k => ({ kit: k, art: wearable({ paint: blank() }, k), stuck: [] })); return wake(p || {}, s, "toy", skip); }

// ---------- drawing
function painting() {
  const c = $("page"); let id = null, last = 0, still = null;
  let bucketTouch=null;
  fit=zoomPaper(c,()=>{
    if(page.stroke)page.cancel();
    if(page.ghost)page.hover(null);
    id=null;bucketTouch=null;still=null;sound.scribble(0);
  });
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  const art = () => STICKERS[sticker].art;
  c.addEventListener("pointerdown", e => {
    if (busy) return; e.preventDefault(); lastTouch = performance.now();
    // A resting palm must not block the drawing finger: a newer touch takes over from one that has not moved.
    if (id !== null) { if (!still || Math.hypot(e.clientX - still.x, e.clientY - still.y) < 60) return; if (page.ghost) page.hover(null); else page.cancel(); sound.scribble(0); }
    sound.wake(); const [x, y] = at(e), k = PALETTES[palette][colour];
    if (tool === "bucket" && e.pointerType==="touch") {bucketTouch=e.pointerId;return}
    if (tool === "bucket") { id = null; page.fill(x, y, printInk(page.t,k)); sfx.fill(); host.buzz("tick"); return; }
    id = e.pointerId; still = { x: e.clientX, y: e.clientY }; last = e.timeStamp; try { c.setPointerCapture(id); } catch {}
    if (tool === "sticker") { page.hover(art(), x, y, STICKERS[sticker].id); sfx.tap(); return; }
    page.begin(x, y, tool, k, mirror); if (tool === "sparkle") sfx.sparkle();
  });
  c.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return; if (still && Math.hypot(e.clientX - still.x, e.clientY - still.y) > 8) still = null;
    if (page.ghost) { page.hover(art(), ...at(e), STICKERS[sticker].id); return; }
    const s = page.stroke; if (!s) return; const some = e.getCoalescedEvents?.() || [], x0 = s.x, y0 = s.y;
    for (const q of some.length ? some : [e]) page.move(...at(q));
    const v = Math.hypot(s.x - x0, s.y - y0) / Math.max(8, e.timeStamp - last); last = e.timeStamp;
    if (tool === "sparkle") { if (Math.random() < .22) sfx.sparkle(); } else sound.scribble(v / (tool === "marker" ? 2.4 : 1.4), tool === "rainbow" ? "crayon" : tool === "soft" ? "marker" : tool);
  });
  const up = e => {
    if(bucketTouch===e.pointerId){
      bucketTouch=null;
      if(e.type==="pointerup"){page.fill(...at(e),printInk(page.t,PALETTES[palette][colour]));sfx.fill();host.buzz("tick")}
      return;
    }
    if (e.pointerId !== id) return; id = null; still = null; lastTouch = performance.now(); sound.scribble(0); if (page.ghost) { if (e.type === "pointercancel") page.hover(null); else { page.stick(); sfx.stick(); host.buzz("tick"); } } else page.end(); };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
}
// Nobody has to read: if a child stops for a while, the hand points at what to do next.
function nudge(now) {
  const h = $("hand"), ready = enough(page.kit.gift ? 2 : 3), idle = !busy && !$("desk").hidden && $("shelf").hidden && !page.stroke && now - lastTouch > IDLE;
  if (page.touched.size) h.classList.toggle("gone", !(idle && ready));
  const go = idle && ready; if (go === h.classList.contains("go")) return; h.classList.toggle("go", go);
  if (go) { const r = $("play").getBoundingClientRect(); h.style.left = r.left + r.width * .45 + "px"; h.style.top = r.top + r.height * .5 + "px"; } else h.style.left = h.style.top = "";
}

// ---------- the desk, the picnic and the shelf
async function play() {
  fit();
  if (page.kit.flat) {
    if (busy) return;
    busy = true;
    try {
      const me=current();
      me.played=true;
      page.finishFills();page.frame(0,performance.now());
      if (await save() && await stories.add(me,$("page"),null)) {
        sfx.tada();
        await stories.read(me.id);
      } else host.send("unsaved");
    } finally { busy=false; }
    return;
  }
  if (busy) return; busy = true;
  try { await popUp(); } catch (e) { console.warn("Could not start the picnic", e); const p = $("paper"); p.style.transition = "none"; p.style.transform = ""; body.classList.remove("out"); $("desk").hidden = false; $("desk").classList.remove("clear"); $("outside").hidden = true; world.live = visible = busy = false; tell(); }
}
async function popUp() { sound.wake(); sfx.tap(); page.finishFills(); page.dirty = [0, 0, N, N]; page.frame(0, performance.now());
  const me = current(), main = star(), fresh = !strung.has(me.id); if (me.gift) { me.played = true; me.for = main?.id; } save();
  const gift = me.gift && new Gift(page.kit, giftArt(page, page.kit), world.uTime), mine = gift ? await starToy(main, me.id) : toy(me, page.kit, page.art(), page.stuck.slice(), "toy"), friends = await gather();
  hang(me, false, fresh); hush(); playing = world.poked = 0; dreamt = false; world.live = false; if (world.night) setNight(false); world.setPals([mine, ...friends]); world.pals.forEach(p => (p.group.visible = !!gift));
  const old = $("paper").getBoundingClientRect(), to = world.paperRect(), paper = $("paper"); body.classList.add("out"); $("desk").classList.add("clear"); visible = true;
  const quick = matchMedia("(prefers-reduced-motion:reduce)").matches; paper.style.transition = quick ? "none" : "transform .5s cubic-bezier(.5,-.2,.3,1.1)"; paper.style.transform = `translate(${to.x - old.left}px,${to.y - old.top}px) scale(${to.size / old.width})`; await wait(quick ? 30 : 520);
  const burst = gift ? world.present(gift, mine, $("page"), page.kit.toy.ids) : world.popOut(mine, $("page"), page.kit.toy.ids); $("desk").hidden = true; await burst;
  if (page.touched.size || gift) hang(me, true, fresh); if (!gift) world.pals.forEach((p, i) => { if (i) setTimeout(() => { p.group.visible = true; p.bump(-3); p.do("hop"); sfx.pop(); }, 700 + i * 160); });
  await wait(900); if (!gift) { const mineToo = await giftsFor(me.id); mineToo.forEach(g => (g.grow = 0)); if (mineToo.length) { mine.give(mineToo); sfx.pop(); } }
  $("seePair").hidden = true;
  if (page.touched.size || gift) {
    try {
      stories.add(me, $("page"), world.portrait(skies)).then(ok => {
        if (current() === me) $("seePair").hidden = !ok;
      });
    } catch { host.send("unsaved"); }
  }
  const combo = list.combos.find(d => d.id===me.duo && can(d));
  const next = $("comboNext");
  next.hidden = true;
  if (combo && combo.gifts[0] === me.gift) {
    const second = list.gifts.find(g => g.id === combo.gifts[1]);
    if (second && can(second)) {
      const im = new Image(); im.src=(await giftKit(second.id)).preview; im.alt="";
      next.replaceChildren(im,"2 / 2 →");
      next.setAttribute("aria-label","Colour the second gift: "+second.name);
      next.onclick=async()=>{
        if (busy || !can(combo) || !can(second)) return;
        busy=true;
        try { await startGift(second.id,combo.id); } finally { busy=false; }
        await back();
      };
      next.hidden=false;
      dreamt=true;
    }
  } else if (combo) { mine.do("dance"); sfx.tada(); }
  world.live = true; $("parade").hidden = palPics().length < 2; $("outside").hidden = false; busy = false; tell();
}
// Finished pictures hang over the picnic, the newest in the middle.
const strung = new Map();                          // picture id -> small image
async function hang(me, now, fresh) {
  const all = finished().filter(p => p.id !== me.id).slice(0, MOST_FLAGS - 1), pictures = [];
  if (now) { const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }); c.getContext("2d").drawImage($("page"), 0, 0, 128, 128); strung.set(me.id, c); pictures.push(c); } else if (!fresh) pictures.push(strung.get(me.id));
  for (const p of all) try { if (!strung.has(p.id)) { const t = await store.get("thumb-" + p.id); if (!t) continue; strung.set(p.id, await createImageBitmap(t.image)); } pictures.push(strung.get(p.id)); } catch (e) { console.warn("A flag could not hang", e); }
  world.bunting.set(pictures, now && fresh);
}
// After some play a pal dreams of something to colour. Once per visit, and it is fine to ignore it.
let playing = 0, dreamt = false, dream = null;
function hush() { dream = null; $("dream").hidden = true; }
async function wish() {
  const id = world.pals[0].pic, had = finished().filter(p => p.gift && p.for === id).map(p => p.gift), open = list.gifts.filter(can), want = open.find(g => !had.includes(g.id)), pal = list.pals.filter(can).find(q => !palPics().some(p => p.pal === q.id));
  const again = open.filter(g => g.id !== had[0]), next = want ? { gift: want } : pal ? { pal } : again.length ? { gift: again[had.length % again.length] } : null; if (!next) return;
  const src = next.gift ? (await giftKit(next.gift.id)).preview : await url("pals/" + next.pal.id, "ink.png"); if (!world.live || busy || world.night || world.marching) { dreamt = false; return; }
  dream = { ...next, left: 30 }; const b = $("dream"); b.querySelector("img").src = src; b.setAttribute("aria-label", "Colour this for your pal: " + (next.gift || next.pal).name); b.hidden = false; sfx.dream();
}
function think(dt) {
  if (busy || !world.live) return; const quiet = world.night || world.marching;
  if (!dreamt && !quiet) { playing += dt; if (playing > 6 && world.poked >= 2 || playing > 14) { dreamt = true; wish().catch(e => console.warn("No dream", e)); } }
  if (!dream) return; if (quiet || (dream.left -= dt) < 0) return hush();
  const b = $("dream"), [x, y] = world.above(world.pals[0], -1.25, 2.95), w = b.offsetWidth, h = b.offsetHeight, k = v => Math.round(v * 2) / 2; b.style.transform = `translate(${k(Math.min(innerWidth - w - 6, Math.max(6, x - w * .6)))}px,${k(Math.min(innerHeight - h - 6, Math.max(6, y - h * .75)))}px)`;
}
async function follow() { if (busy || !dream) return; const d = dream; hush(); busy = true; sfx.pop(); host.buzz("tick"); try { await (d.gift ? startGift(d.gift.id) : startPage(d.pal.id)); } finally { busy = false; } return back(); }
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
  if (busy) return; busy = true; sfx.tap(); hush(); stopParade(); if (world.night) setNight(false);
  world.live = false; $("outside").hidden = true; $("desk").hidden = false; $("desk").classList.remove("clear"); lastTouch = performance.now();
  const p = $("paper"); p.style.transition = "none"; p.style.transform = "translateY(110vh)"; p.getBoundingClientRect(); p.style.transition = "transform .45s cubic-bezier(.3,1.3,.5,1)"; p.style.transform = ""; body.classList.remove("out");
  await wait(460); visible = false; busy = false; tell();
}
// Finished pictures always stay in the album. A blank page is reused.
async function startPage(pal) {
  await settle(); const k = await kit(pal), me = current();
  if (page.touched.size || me.played || me.spread) newPicture(pal); else { me.edition = 3; delete me.drawing; delete me.duo; me.pal = pal; delete me.gift; delete me.for; }
  page.use(k); $("hand").classList.remove("gone"); await save(); await tidy();
}
// A gift is for the pal at the picnic.
async function startGift(id,duo) {
  await settle(); const k = await giftKit(id), me = current(); let pal = star()?.id;
  if (!pal) pal = newPicture(list.pals[0].id).id;
  if (me.gift && !page.touched.size && !me.played) { me.gift = id; me.edition = 2; } else { const p = { id: newId(), edition: 2, gift: id, for: pal, at: Date.now(), used: false, out: true }; index.pics.push(p); index.current = p.id; }
  current().duo=duo;
  page.use(k); $("hand").classList.remove("gone"); await save(); await tidy();
}
// Blank pages nobody needs.
async function tidy() { const keep = [index.current, star()?.id], old = index.pics.filter(p => !p.used && !keep.includes(p.id)); if (!old.length) return; index.pics = index.pics.filter(p => !old.includes(p)); await saveIndex(); for (const p of old) { await stories.drop(p.id); store.drop("pic-" + p.id); await store.drop("thumb-" + p.id); } }
async function openPicture(id) {
  await settle(); const p = index.pics.find(q => q.id === id), [k, s] = await Promise.all([loadKit(p), readPicture(id).catch(e => console.warn("Picture not opened", e))]); if (!s) { sfx.knock(); return false; }
  const old = current(); if (!old.used && old.id !== id && old.id !== p.for) { index.pics = index.pics.filter(q => q !== old); stories.drop(old.id); store.drop("pic-" + old.id); store.drop("thumb-" + old.id); }
  index.current = id; guests.delete(id); page.use(k); page.load(s); page.history = []; changed(); await saveIndex(); return true;
}
async function fresh() { if (busy) return; await back(); return openShelf(); }
// The Big Parade: every pal ever coloured walks past, five at a time. The next one gets ready off screen.
let relay = null;
const bye = p => { world.scene.remove(p.group); p.dispose(); };
async function startParade() {
  if (world.night) setNight(false); hush(); $("parade").setAttribute("aria-pressed", true);
  const all = palPics().reverse(), R = relay = { base: [...world.pals], ready: [], loading: false, turn: 0 };
  const prepare = async () => {
    if (R.loading || R.ready.length) return; R.loading = true;
    for (let i = 0; i < all.length; i++) {
      const p = all[R.turn++ % all.length]; if (world.line.some(q => q.pic === p.id)) continue;
      try { const mine = R.base.find(q => q.pic === p.id), s = mine ? null : await sketch(p, 512), pal = mine || s && await wake(p, s, "lite"); if (!pal) continue; if (relay !== R) { if (!mine) bye(pal); return; } R.ready.push(pal); break; } catch (e) { console.warn("A pal missed the parade", e); }
    } R.loading = false;
  };
  world.parade(true, gone => { const p = R.ready.shift(); if (p && !R.base.includes(gone)) setTimeout(bye, 0, gone); setTimeout(prepare, 60); return p; });
  while (relay === R && world.line.length < Math.min(5, all.length)) { await prepare(); if (relay !== R || !R.ready.length) break; world.join(R.ready.shift()); } if (relay === R) prepare();
}
function stopParade() { if (!relay) return; const { base, ready } = relay; relay = null; for (const p of [...world.line, ...ready]) if (!base.includes(p)) bye(p); base.forEach(p => world.scene.add(p.group)); world.parade(false); $("parade").setAttribute("aria-pressed", false); }
const toggleParade = () => { if (busy) return; if (relay) stopParade(); else startParade(); };
function setNight(on) { if (on) { stopParade(); hush(); } world.sleep(on); body.classList.toggle("night", on); $("night").setAttribute("aria-pressed", on); if (on) $("parade").setAttribute("aria-pressed", false); }

let picked = null;
const icon = (id, label, run) => { const b = document.createElement("button"); b.className = "small"; b.append($(id).content.cloneNode(true)); b.setAttribute("aria-label", label); if (run) b.onclick = e => { e.stopPropagation(); run(b); }; return b; };
function holdable(b, ms, run) {
  let timer; const drop = () => { if (!timer) return; clearTimeout(timer); timer = null; b.classList.remove("hold", "nudge"); void b.offsetWidth; b.classList.add("nudge"); };
  const hold = () => { sound.wake(); clearTimeout(timer); b.style.setProperty("--ms", ms + "ms"); b.classList.add("hold"); timer = setTimeout(() => { timer = null; b.classList.remove("hold"); run(); }, ms); };
  b.addEventListener("pointerdown", hold); for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) b.addEventListener(e, drop);
  b.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) hold(); }); b.addEventListener("keyup", drop);
}
async function openShelf() {
  if (busy) return; busy = true; sfx.tap(); await settle(); picked = null; section("pals"); await drawShelf(); $("shelf").hidden = false; document.querySelector("#shelf .scroll").scrollTop=0; busy = false; tell();
}
function closeShelf() { fit(); unview(); $("shelf").hidden = true; $("album").replaceChildren(); lastTouch = performance.now(); tell(); }
async function drawShelf() {
  stories.refresh();
  await extraShelves();
  const pages = await Promise.all(list.pals.map(async p => {
    const b = document.createElement("button"), im = new Image(), open = can(p); im.alt = ""; im.src = await url("pals/" + p.id, "ink.png"); b.className = "sheet"; b.append(im);
    const tag = document.createElement("span"); tag.className = "tag"; tag.append($(open ? "i-new" : "i-lock").content.cloneNode(true)); b.append(tag); b.classList.toggle("locked", !open); b.setAttribute("aria-label", open ? "New page: " + p.name : p.name + ", locked");
    b.onclick = async () => { if (busy) return; if (!can(p)) { sfx.knock(); host.send("unlock", p.id); return; } busy = true; sfx.pop(); try { await startPage(p.id); closeShelf(); } finally { busy = false; } }; return b;
  }));
  grid("pages",list.pals,pages);
  $("gifts").replaceChildren(...await Promise.all(list.gifts.map(async p => {
    const b = document.createElement("button"), im = new Image(), open = can(p), tag = document.createElement("span"); im.alt = ""; im.src = (await giftKit(p.id)).preview; b.className = "sheet"; tag.className = "tag"; tag.append($(open ? "i-new" : "i-lock").content.cloneNode(true)); b.append(im, tag); b.classList.toggle("locked", !open); b.setAttribute("aria-label", open ? "New page: " + p.name : p.name + ", locked");
    b.onclick = async () => { if (busy) return; if (!can(p)) { sfx.knock(); host.send("unlock", p.id); return; } busy = true; sfx.pop(); try { await startGift(p.id); closeShelf(); } finally { busy = false; } }; return b;
  })));
  $("places").hidden = list.places.length < 2;
  if (list.places.length > 1) $("places").replaceChildren(...await Promise.all(list.places.map(async p => {
    const b = document.createElement("button"), im = new Image(), open = can(p); im.alt = ""; im.src = await url("places/" + p.id, "card.webp"); b.className = "sheet place"; b.append(im); b.setAttribute("aria-label", open ? p.name : p.name + ", locked"); b.setAttribute("aria-pressed", p.id === index.place);
    if (!open) { b.classList.add("locked"); const tag = document.createElement("span"); tag.className = "tag"; tag.append($("i-lock").content.cloneNode(true)); b.append(tag); }
    b.onclick = async () => { if (busy) return; if (!can(p)) { sfx.knock(); host.send("unlock", p.id); return; } busy = true; sfx.pop(); try { await setPlace(p.id); await saveIndex(); await drawShelf(); } finally { busy = false; } }; return b;
  })));
  const mine = finished(), lead = star(), going = new Set([...(lead?.used ? [lead.id] : []), ...invited().map(p => p.id), ...mine.filter(p => p.gift && lead && p.for === lead.id).map(p => p.id)]);
  $("resume").replaceChildren();
  const last=mine.find(p=>!p.spread);
  if(last){
    const btn=document.createElement("button"),im=new Image();
    im.alt="";im.src=await small(last.id);btn.append(im,"Keep drawing");
    btn.onclick=async()=>{if(busy)return;busy=true;try{if(await openPicture(last.id))closeShelf()}finally{busy=false}};
    $("resume").append(btn);
  }
  $("album").replaceChildren(...await Promise.all(mine.map(async p => {
    const d = document.createElement("div"), b = document.createElement("button"), im = new Image(); d.className = "pic"; d.dataset.id = p.id; im.alt = ""; small(p.id).then(u => { if (u) im.src = u; }).catch(() => {});
    b.className = "sheet"; b.append(im); b.setAttribute("aria-label", "Your picture of " + ((p.drawing ? list.drawings.find(q=>q.id===p.drawing) : p.gift ? list.gifts.find(q => q.id === p.gift) : list.pals.find(q => q.id === p.pal))?.name || "free drawing")); b.onclick = () => { picked = picked === p.id ? null : p.id; sfx.tap(); drawShelf(); }; d.append(b);
    if (going.has(p.id)) { const f = document.createElement("span"); f.className = "tag"; f.append($(p.gift ? "i-gift" : "i-flag").content.cloneNode(true)); b.append(f); }
    if (picked === p.id) {
      const acts = document.createElement("div"); acts.className = "acts";
      acts.append(icon("i-pencil", "Colour this again", async () => { if (busy) return; busy = true; sfx.pop(); try { if (await openPicture(p.id)) closeShelf(); } finally { busy = false; } }));
      if (p.drawing) { /* No toy to invite. */ } else if (p.gift) { if (lead) acts.append(icon("i-gift", going.has(p.id) ? "Take back from your pal" : "Give to your pal", async () => { p.for = going.has(p.id) ? null : lead.id; p.at = Date.now(); sfx[p.for ? "yip" : "undo"](); await saveIndex(); await drawShelf(); })); }
      else if (p.id !== lead?.id) acts.append(icon("i-flag", going.has(p.id) ? "Stay home" : "Come to the picnic", () => invite(p, !going.has(p.id))));
      const copy=document.createElement("button");
      copy.textContent="⧉";copy.ariaLabel="Duplicate picture";
      copy.onclick=async()=>{
        if(busy)return;busy=true;
        try{
          if(!await openPicture(p.id))return;
          const clone={...p,id:newId(),at:Date.now(),out:false};
          delete clone.spread;delete clone.title;delete clone.played;delete clone.duo;
          index.pics.push(clone);index.current=clone.id;
          if(await save()){sfx.pop();closeShelf()}
          else{index.current=p.id;index.pics.pop()}
        }finally{busy=false}
      };
      acts.append(copy);
      const bin = icon("i-bin", "Hold to throw away"); bin.classList.add("bin"); holdable(bin, 1300, () => remove(p.id)); acts.append(bin); d.append(acts);
    }
    return d;
  })));
  $("photos").replaceChildren(...[...index.photos].reverse().map(p => { const b = document.createElement("button"), im = new Image(); b.className = "sheet place"; im.alt = ""; small(p.id).then(u => { if (u) im.src = u; }).catch(() => {}); b.append(im); b.setAttribute("aria-label", "Photo of the picnic"); b.onclick = () => view(p); return b; }));
}
async function invite(p, yes) { if (yes) { const full = invited(); if (full.length >= GUESTS) full.at(-1).out = false; for (const q of index.pics) if (q.used && !q.gift && q.out && q.id !== star()?.id && !full.includes(q)) q.out = false; } p.out = yes; sfx[yes ? "yip" : "undo"](); await saveIndex(); await drawShelf(); }
async function remove(id) {
  sfx.tear(); picked = null; index.pics = index.pics.filter(p => p.id !== id); guests.delete(id); strung.delete(id);
  if (index.current === id) { clearTimeout(saving); saving = null; const pal = page.kit.gift || page.kit.flat ? list.pals[0].id : page.kit.id, k = await kit(pal); newPicture(pal); page.use(k); await save(); } else await saveIndex();
  await stories.drop(id); await store.drop("pic-" + id); await store.drop("thumb-" + id); forget(id); await drawShelf();
}

let skies;
async function setPlace(id) {
  const folder = "places/" + id, [m, data] = await Promise.all([model(folder, "place.glb"), json(folder, "place.json")]); world.setPlace(m, data); index.place = id; skies = data.sky;
  data.sky.forEach((c, i) => document.documentElement.style.setProperty("--sky" + i, c));
}

// ---------- the phone app
const screen = () => (!$("shelf").hidden ? "shelf" : $("desk").hidden ? "picnic" : "desk");
const tell = () => host.send("screen", screen());
host.on("back", () => { for(const id of ["cover","printCheck","brushes"])if($(id).open){$(id).close();return} if ($("prints").open) { $("prints").close(); return; } if (busy) return; if (stories.active()) stories.close(); else if (open) unview(); else if (screen() === "shelf") closeShelf(); else if (screen() === "picnic") back(); });
host.on("access", yes => { host.owned() !== yes && (globalThis.ScribbleHost.fullGame = yes); if (list && screen() === "shelf") drawShelf(); });
let away = false;
function pause(on) { if (away === on) return; away = on; sound.scribble(0); sound.rest(on); if (on && saving) save(); if (!on) { then = performance.now(); lastTouch = then; requestAnimationFrame(loop); } }
host.on("lifecycle", active => pause(!active));

let visible = false, then = 0;
function loop(now) {
  if (away) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - then) / 1000 || .016); then = now;
  if (!$("shelf").hidden) return; if (!$("desk").hidden) { page.frame(dt, now); nudge(now); } if (visible) { world.update(dt); think(dt); }
}

// The album list can be lost or damaged while the pictures are fine, so it is rebuilt from them.
async function readIndex() {
  try { const i = await store.get("index"); if (Array.isArray(i?.pics)) return i; } catch (e) { console.warn("Album list not read", e); }
  try {
    const keys = (await store.keys()).map(String), of = kind => keys.filter(k => k.startsWith(kind)), when = id => parseInt(id.slice(0, 8), 36) || 0, pics = [];
    for (const k of of("pic-")) { const id = k.slice(4); let s = null; try { s = await store.get(k); } catch {} pics.push({ id, edition: s?.edition, duo:s?.duo, ...(s?.drawing ? {drawing:s.drawing} : s?.gift ? { gift: s.gift, for: s.for } : { pal: s?.pal || list.pals[0].id }), at: s?.at || when(id), used: !s || s.touched?.length > 0, out: true }); }
    const photos = of("photo-").map(k => ({ id: k.slice(6), at: when(k.slice(6)) })).sort((a, b) => a.at - b.at); if (!pics.length && !photos.length) return null;
    for (const p of pics) if (keys.includes("book-" + p.id)) p.spread = p.at;
    pics.sort((a, b) => a.at - b.at); return { pics, photos, place: list.places[0].id, current: pics.at(-1)?.id };
  } catch (e) { console.warn("Playing without saving", e); store.stopSaving(); return null; }
}
// Phones take seconds to prepare fur and grass, so it happens while the child colours, not after Play.
async function warm() {
  const pal = world.spare = await starToy({ pal: page.kit.gift || page.kit.flat ? list.pals[0].id : page.kit.id, edition: current().edition }), s = world.scene, r = world.renderer; if (visible) return;
  s.add(pal.group); const done = r.compileAsync(s, world.camera); s.remove(pal.group); await done; if (visible) return;
  s.add(pal.group); r.render(s, world.camera); s.remove(pal.group); r.clear(); body.dataset.warm = 1;
}
async function start() {
  [list] = await Promise.all([json(".", "catalogue.json"), loadStickers()]); list.gifts ||= []; list.combos ||= []; list.drawings ||= []; index = await readIndex();
  if (!host.isApp) for (const k of ["pals", "places", "gifts", "combos"]) list[k] = list[k].filter(p => p.free);      // the web demo shows free ones only
  if (index) { index.photos ||= []; if (!current() || !known(current())) newPicture(list.pals[0].id); } else { index = { pics: [], photos: [], place: list.places[0].id }; newPicture(list.pals[0].id); }
  for (const pic of index.pics) pic.edition ??= pic.used || pic.played ? 1 : 2;
  if (!list.places.some(p => p.id === index.place && can(p))) index.place = list.places[0].id;
  world = new World($("world")); world.stop = stopParade; world.lost = async () => { await settle(); location.reload(); }; page = new Page($("page"), $("twinkle"));
  const [k] = await Promise.all([loadKit(current()), setPlace(index.place)]); page.use(k);
  if (current().used) { const s = await readPicture(index.current).catch(() => null); if (s) page.load(s); else { const pal = current().pal || list.pals[0].id; newPicture(pal); page.use(await kit(pal)); } }
  grid=shelves(index,saveIndex);
  cover(index,saveIndex,list,can,stories);
  printing(()=>page.kit);
  const redo=$("undo").cloneNode(true);redo.id="redo";redo.ariaLabel="Redo";
  $("undo").after(redo);redo.onclick=()=>{if(page.redo())sfx.undo()};
  for(const b of $("sizes").children)b.onclick=()=>{
    page.size=Number(b.dataset.size);
    for(const other of $("sizes").children)other.ariaPressed=String(b===other);
    if(["bucket","sticker"].includes(tool))setTool("crayon");
  };
  for(const [id,bg] of papers){
    const b=document.createElement("button");b.style.background=bg;b.ariaLabel="Draw on "+id.slice(6)+" paper";
    b.onclick=async()=>{if(busy)return;busy=true;try{await startDrawing(id);closeShelf()}finally{busy=false}};
    $("papers").append(b);
  }
  page.listeners.push(changed); setTool("crayon"); changed(); clearTimeout(saving); saving = null; painting();
  document.querySelectorAll(".tool").forEach(b => (b.onclick = () => { sound.wake(); setTool(b.dataset.tool); sfx.tap(); }));
  $("brushBox").onclick = () => { $("printOutline").hidden=!!page.kit.paper; $("brushes").showModal(); };
  $("mirror").onclick = () => {
    mirror = !mirror;
    $("mirror").setAttribute("aria-pressed", mirror);
    $("brushBox").classList.toggle("paired",mirror);
    setTool(mirror && ["bucket","sticker"].includes(tool) ? "crayon" : tool);
    sfx.tap();
  };
  $("brushes").querySelectorAll(".tool").forEach(b => b.addEventListener("click",()=> $("brushes").close()));
  $("brushDone").onclick = () => $("brushes").close();
  $("spinToy").onclick=()=>{
    const pal=world.pals[0];
    if(pal && !world.night && !world.marching && pal.act!=="showcase"){
      pal.do("admire","showcase","hello");sfx.twinkle();
    }
  };
  $("snap").onclick = snap; $("shut").onclick = () => { sfx.tap(); unview(); }; holdable($("bin"), 1300, binPhoto);
  $("undo").onclick = () => { if (page.undo()) sfx.undo(); };
  $("palette").onclick = () => {
    if(tool==="sticker"){stickerSheet=(stickerSheet+1)%3;sticker=stickerSheet*8;showChoices();sfx.tap();return}
    palette = (palette + 1) % PALETTES.length; showChoices(); [0, 1, 2].forEach(i => setTimeout(() => sfx.colour(i * 2), i * 60)); };
  holdable($("clear"), 1300, () => { page.clear(); sfx.tear(); });
  $("play").onclick = play; $("back").onclick = back; $("fresh").onclick = fresh; $("dream").onclick = follow; $("parade").onclick = toggleParade; $("night").onclick = () => setNight(!world.night);
  $("book").onclick = openShelf; $("close").onclick = () => { sfx.tap(); closeShelf(); };
  $("grown").hidden = !host.isApp; $("grown").onclick = () => host.send("grown-ups");
  const m = $("mute"); m.setAttribute("aria-pressed", sound.enabled()); m.onclick = () => m.setAttribute("aria-pressed", sound.toggle());
  addEventListener("pointerdown", () => (lastTouch = performance.now()), true);
  addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("visibilitychange", () => pause(document.hidden));
  world.renderer.compile(world.scene, world.camera); requestAnimationFrame(loop); await wait(150); body.classList.remove("loading"); busy = false; host.send("ready"); tell(); warm().catch(e => console.warn("Not warmed up", e));
  if (new URLSearchParams(location.search).has("dev")) window.game = { page, world, index: () => index, list, play, back, openShelf, drawShelf, snap, settle, setPlace, startGift, THREE, soon: () => (playing = 99), palettes: PALETTES, idle: () => (lastTouch = performance.now() - IDLE - 1) };
}
start().catch(e => { console.error(e); host.send("fatal"); $("loader").innerHTML = '<button id="again" aria-label="Try again" style="font-size:40px">↻</button>'; $("again").onclick = () => location.reload(); });

// The 2D pages share the drawing tools and saved layers but never join the parade.
async function startDrawing(id) {
  await settle();
  const k=drawing(id);
  const p={id:newId(),edition:3,drawing:id,at:Date.now(),used:false};
  index.pics.push(p);index.current=p.id;
  page.use(k);$("hand").classList.remove("gone");await save();await tidy();
}
function section(value) {
  for (const button of document.querySelectorAll("#sections button"))
    button.setAttribute("aria-pressed",button.dataset.section===value);
  $("palShelf").hidden=value!=="pals";
  $("flatShelf").hidden=value!=="flat";
  $("duos").hidden=value!=="pairs";
  $("coverOpen").hidden=value!=="mine";
  $("savedShelf").hidden=value!=="mine" && value!=="pals";
  $("savedShelf").classList.toggle("selected",value==="mine");
  document.querySelector("#shelf .scroll").scrollTop=0;
  if(value==="flat")refreshDaily();
}
for (const button of document.querySelectorAll("#sections button"))
  button.onclick=()=>{sfx.tap();section(button.dataset.section)};
function card(item,images,action) {
  const b=document.createElement("button");
  b.className="sheet tile";
  const stack=document.createElement("span");
  for (const src of images){const im=new Image();im.alt="";im.src=src;stack.append(im)}
  const name=document.createElement("strong");name.textContent=item.name;
  b.append(stack,name);
  if(!can(item)){
    b.classList.add("locked");
    const tag=document.createElement("span");tag.className="tag";tag.append($("i-lock").content.cloneNode(true));b.append(tag);
  }
  b.setAttribute("aria-label",item.name+(can(item)?"":", locked"));
  b.onclick=async()=>{
    if(busy)return;
    if(!can(item)){sfx.knock();host.send("unlock",item.id);return}
    busy=true;sfx.pop();
    try{if(await action() !== false)closeShelf()}finally{busy=false}
  };
  return b;
}
// Only new templates rotate. Keep the complete drawing list for old album entries.
function refreshDaily(force = false) {
  const page = daily(list.drawings);
  if (!page || (!force && $("today").dataset.id === page.id)) return;
  const button = card({...page,free:true},[thumbnail(page.id)],async () => {
    if (daily(list.drawings).id !== page.id) { refreshDaily(); return false; }
    await startDrawing(page.id);
  });
  button.id="today";button.dataset.id=page.id;
  button.querySelector("strong").textContent="Today’s free picture";
  button.setAttribute("aria-label","Today’s free picture: "+page.name);
  $("today").replaceWith(button);
  const rest = list.drawings.filter(p => p.id !== page.id && (p.free || host.isApp));
  grid("drawings",rest,rest.map(p=>card(p,[thumbnail(p.id)],()=>startDrawing(p.id))));
}
function checkDate() {
  if (list?.drawings.length && !document.hidden && !$("shelf").hidden && !$("flatShelf").hidden) refreshDaily();
}
document.addEventListener("visibilitychange",checkDate);
setInterval(checkDate, 30000);
async function extraShelves(){
  $("sections").hidden=!list.drawings.length;
  if(!list.drawings.length)return;
  refreshDaily(true);
  $("duos").replaceChildren(...await Promise.all(list.combos.map(async pair=>{
    const images=await Promise.all(pair.gifts.map(async id=>(await giftKit(id)).preview));
    return card(pair,images,()=>startGift(pair.gifts[0],pair.id));
  })));
}
