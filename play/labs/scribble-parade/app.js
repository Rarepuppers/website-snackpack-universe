import * as THREE from "three";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { Page, N } from "./paint.js";
import { prepare, dress } from "./toy.js";
import { World } from "./world.js";
import * as store from "./store.js";
import * as sound from "./sound.js";
const { sfx } = sound, $ = id => document.getElementById(id), body = document.body, wait = ms => new Promise(r => setTimeout(r, ms));
const PALETTES = [
  ["#ff8a2b", "#ffd23f", "#f0424f", "#ff8fb8", "#7cc84a", "#2fa8e0", "#8b5cd6", "#8a5633", "#fff4dc", "#40312b"],   // Snack Village
  ["#d6245e", "#ff6f91", "#a03bd1", "#6a5cff", "#3d2a8c", "#ff9f68", "#ffc6de", "#4ec4c1", "#fff0f5", "#5b1f43"],   // Berry Burst
  ["#2f8f4e", "#9bcf53", "#e6b64c", "#b5622e", "#6b8f9c", "#f08a5d", "#cde8a2", "#7a4b2a", "#f7efd5", "#29433a"],   // Great Oak Meadow
  ["#1c7ed6", "#4ad2e8", "#ffcf4a", "#ff7043", "#0b4f8a", "#8ce0c3", "#ff9aa2", "#c98b4e", "#eefaff", "#22344f"],   // Honey Harbour
  ["#ff3b3b", "#ff9500", "#ffe600", "#28d45a", "#00c8ff", "#3f5bff", "#a63bff", "#ff4fd0", "#ffffff", "#2b2b3a"],   // Rainbow Sparkle
];
let page, world, kit, small, tool = "crayon", palette = 0, colour = 0, busy = true, saving, friends = [];
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Could not load " + src)); i.src = src; });

function showColours() {
  $("colours").replaceChildren(...PALETTES[palette].map((c, i) => { const b = document.createElement("button"); b.style.setProperty("--c", c); b.setAttribute("aria-label", "Colour " + (i + 1)); b.setAttribute("aria-pressed", i === colour); b.onclick = () => { colour = i; showColours(); sfx.colour(i); }; return b; }));
  document.documentElement.style.setProperty("--tint", PALETTES[palette][colour]); const next = PALETTES[(palette + 1) % PALETTES.length]; $("palette").querySelectorAll("i").forEach((e, i) => (e.style.background = next[i]));
}
const setTool = t => { tool = t; document.querySelectorAll(".tool").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === t)); };
const refresh = () => { $("undo").disabled = !page.history.length; $("play").classList.toggle("ready", page.touched.size > 3); if (page.touched.size) $("hand").classList.add("gone"); clearTimeout(saving); saving = setTimeout(save, 700); };
async function save() { clearTimeout(saving); saving = null; page.finishFills(); const points = page.points.slice(); const [paint, glitter] = await Promise.all([store.blob(page.paint), store.blob(page.glitter)]); return store.put("page", { paint, glitter, points }); }

function painting() {
  const c = $("page"); let id = null, last = 0; const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  c.addEventListener("pointerdown", e => { if (id !== null || busy) return; e.preventDefault(); sound.wake(); const [x, y] = at(e), k = PALETTES[palette][colour]; if (tool === "bucket") { page.fill(x, y, k); sfx.fill(); return; } id = e.pointerId; try { c.setPointerCapture(id); } catch {} page.begin(x, y, tool, k); last = e.timeStamp; if (tool === "sparkle") sfx.sparkle(); });
  c.addEventListener("pointermove", e => { if (e.pointerId !== id) return; const list = e.getCoalescedEvents?.() || [e], s = page.stroke, x0 = s.x, y0 = s.y; for (const q of list.length ? list : [e]) page.move(...at(q)); const v = Math.hypot(s.x - x0, s.y - y0) / Math.max(8, e.timeStamp - last); last = e.timeStamp; if (tool === "crayon") sound.scribble(v / 1.4); else if (Math.random() < .22) sfx.sparkle(); });
  const up = e => { if (e.pointerId !== id) return; id = null; sound.scribble(0); page.end(); }; c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
}

async function play() {
  if (busy) return; busy = true; sound.wake(); sfx.tap(); page.finishFills(); page.dirty = [0, 0, N, N]; page.frame(0, performance.now()); save();
  const mine = dress(kit, page.art(), world.uTime); world.live = false; world.setPals([mine, ...friends.slice(-4).map(f => dress(small, f, world.uTime))]); world.pals.forEach(p => (p.group.visible = false)); 
  const old = $("paper").getBoundingClientRect(), to = world.paperRect(), paper = $("paper"); body.classList.add("out"); $("desk").classList.add("clear"); visible = true;
  const quick = matchMedia("(prefers-reduced-motion:reduce)").matches; paper.style.transition = quick ? "none" : "transform .5s cubic-bezier(.5,-.2,.3,1.1)"; paper.style.transform = `translate(${to.x - old.left}px,${to.y - old.top}px) scale(${to.size / old.width})`; await wait(quick ? 30 : 520);
  const burst = world.popOut(mine, $("page"), kit.ids); $("desk").hidden = true; await burst; world.pals.forEach((p, i) => { if (i) setTimeout(() => { p.group.visible = true; p.bump(-3); p.do("hop"); sfx.pop(); }, 700 + i * 160); });
  await wait(900); world.live = true; $("parade").hidden = world.pals.length < 2; $("outside").hidden = false; busy = false;
}
async function back(fresh) {
  if (busy) return; busy = true; sfx.tap(); if (world.marching) toggleParade();
  if (fresh && page.touched.size) { const a = page.art(), mini = document.createElement("canvas"); mini.width = mini.height = 512; mini.getContext("2d").drawImage(a.skin, 0, 0, 512, 512); friends.push({ ...a, skin: mini }); friends = friends.slice(-12); const saved = await Promise.all(friends.map(async f => ({ skin: await store.blob(f.skin), glitter: await store.blob(f.glitter), mean: f.mean }))); await store.put("friends", saved); page.clear(); await save(); }
  world.live = false; $("outside").hidden = true; $("desk").hidden = false; $("desk").classList.remove("clear"); const p = $("paper"); p.style.transition = "none"; p.style.transform = "translateY(110vh)"; p.getBoundingClientRect(); p.style.transition = "transform .45s cubic-bezier(.3,1.3,.5,1)"; p.style.transform = ""; body.classList.remove("out"); await wait(460); visible = false; busy = false;
}
const toggleParade = () => { const on = !world.marching; world.parade(on); $("parade").setAttribute("aria-pressed", on); };

let visible = false, then = 0;
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - then) / 1000 || .016); then = now; if (!$("desk").hidden) page.frame(dt, now); if (visible) world.update(dt); }

async function start() {
  const gl = new GLTFLoader(), [ink, map, meta, model, lite, place] = await Promise.all([image("pals/corgi-ink.png"), image("pals/corgi-map.png"), fetch("pals/corgi.json").then(r => { if (!r.ok) throw new Error("Page data missing"); return r.json(); }), gl.loadAsync("pals/corgi.glb"), gl.loadAsync("pals/corgi-lite.glb"), gl.loadAsync("places/picnic.glb")]);
  page = new Page($("page"), $("twinkle"), map, ink, meta); kit = prepare(model, meta, map); small = prepare(lite, meta, map); world = new World($("world"), place);
  const [mine, others] = await Promise.all([store.get("page"), store.get("friends")]);
  try { if (mine) { const a = await store.picture(mine.paint), b = await store.picture(mine.glitter); if (mine.points.length || used(a)) page.load(a, b, mine.points); } for (const f of others || []) { const c = await store.picture(f.skin), d = document.createElement("canvas"); d.width = d.height = 512; d.getContext("2d").drawImage(c, 0, 0); const g = document.createElement("canvas"); g.width = g.height = 512; g.getContext("2d").drawImage(await store.picture(f.glitter), 0, 0); friends.push({ skin: d, glitter: g, mean: f.mean }); } } catch (e) { console.warn("Saved pictures could not be read", e); }
  page.listeners.push(refresh); showColours(); setTool("crayon"); refresh(); painting();
  document.querySelectorAll(".tool").forEach(b => (b.onclick = () => { sound.wake(); setTool(b.dataset.tool); sfx.tap(); })); $("undo").onclick = () => { if (page.undo()) sfx.undo(); };
  $("palette").onclick = () => { palette = (palette + 1) % PALETTES.length; showColours(); [0, 1, 2].forEach(i => setTimeout(() => sfx.colour(i * 2), i * 60)); };
  const c = $("clear"); let timer; const drop = () => { if (!timer) return; clearTimeout(timer); timer = null; c.classList.remove("hold"); c.classList.remove("nudge"); void c.offsetWidth; c.classList.add("nudge"); };
  const holdClear = () => { sound.wake(); clearTimeout(timer); c.classList.add("hold"); timer = setTimeout(() => { timer = null; c.classList.remove("hold"); page.clear(); sfx.tear(); }, 1300); }; c.addEventListener("pointerdown", holdClear); for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) c.addEventListener(e, drop); c.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) holdClear(); }); c.addEventListener("keyup", drop);
  $("play").onclick = play; $("back").onclick = () => back(false); $("fresh").onclick = () => back(true); $("parade").onclick = toggleParade; const m = $("mute"); m.setAttribute("aria-pressed", sound.enabled()); m.onclick = () => m.setAttribute("aria-pressed", sound.toggle());
  addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("visibilitychange", () => { if (document.hidden && saving) save(); });
  world.renderer.compile(world.scene, world.camera); requestAnimationFrame(loop); await wait(150); body.classList.remove("loading"); busy = false; if (new URLSearchParams(location.search).has("dev")) window.game = { page, world, friends: () => friends, play, back, THREE, palettes: PALETTES };
}
const used = img => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 64, 64); return g.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v); };
start().catch(e => { console.error(e); $("loader").innerHTML = '<button id="again" aria-label="Try again" style="font-size:40px">↻</button>'; $("again").onclick = () => location.reload(); });
