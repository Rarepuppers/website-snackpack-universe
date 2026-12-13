// Little Jar Worlds: phase 0 prototype. Pour the ground, place props that
// snap to surfaces, sockets and the jar rim, tap lamps and the frog, turn the
// mood dial, answer Fern's postcard, replay the build as a timelapse.
//
// Everything the player does is an event in one log. The jar is rebuilt by
// replaying the log (load, undo and the timelapse all use the same path).
import * as THREE from "./vendor/three.module.min.js";
import { Ground, GROUND_U, MATERIALS, MAT_IDS, R, FLOOR } from "./ground.js";
import { PROPS, PROP_IDS, PROP_UNIFORMS, buildProp, setPropLight } from "./props.js";
import { Stage, MOODS, JAR, rimSockets } from "./scene.js";
import * as sfx from "./audio.js";

const SAVE_KEY = "ljw_proto_v1";
const SIZES = [0.8, 1, 1.25];
const $ = (id) => document.getElementById(id);
const canvas = $("view");
const stage = new Stage(canvas);
const ground = new Ground();
stage.scene.add(ground.group);
const jarRoot = new THREE.Group();
stage.scene.add(jarRoot);
const RIM = rimSockets();

// ---------- moss shells over the ground surface ----------
ground.buildDetail(stage.quality === "high");
const SHELLS = stage.quality === "high" ? 12 : 5;
for (let k = 1; k <= SHELLS; k++) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const u = { value: k / SHELLS };
  m.customProgramCacheKey = () => "moss-shell";
  m.onBeforeCompile = (sh) => {
    sh.uniforms.shell = u;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float moss; varying float vMoss; varying vec3 vWp; uniform float shell;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMoss = moss; vec3 wq = (modelMatrix * vec4(transformed, 1.0)).xyz; float clv = 0.55 + 0.9 * fract(sin(dot(floor(wq.xz * 18.0), vec2(12.9898, 78.233))) * 43758.5453) * 0.5;\ntransformed += objectNormal * shell * 0.02 * moss * clv * smoothstep(" + R.toFixed(3) + ", " + (R - 0.05).toFixed(3) + ", length(position.xz)); // flat at the glass so the layer band meets it\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vMoss; varying vec3 vWp; uniform float shell;\nfloat mh(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }")
      .replace("#include <color_fragment>", "#include <color_fragment>\nvec2 cq = vWp.xz * 18.0; vec2 ci = floor(cq), cf = fract(cq); cf = cf * cf * (3.0 - 2.0 * cf);\nfloat clump = mix(mix(mh(ci), mh(ci + vec2(1, 0)), cf.x), mix(mh(ci + vec2(0, 1)), mh(ci + vec2(1, 1)), cf.x), cf.y);\nfloat n = mh(vWp.xz * 340.0);\nif (vMoss < 0.5 || n < shell * (0.7 + 0.35 * (1.0 - clump))) discard;\ndiffuseColor.rgb *= mix(vec3(0.85, 0.95, 0.75), vec3(1.12, 1.08, 0.72), clump) * (0.5 + 0.8 * shell);");
  };
  const mesh = new THREE.Mesh(ground.surfaceGeo, m);
  mesh.receiveShadow = true;
  mesh.userData.noPick = true;
  ground.group.add(mesh);
}

// ---------- state ----------
let log = [];          // every event, in order
let group = 0;         // undo groups
let nextId = 1;
const props = new Map(); // id -> { rec, obj }
let saveState = { done: false, seenHelp: false };
let tab = "ground", tool = "soil";
let selected = null;
let replay = null;
let photo = false;

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), upV = new THREE.Vector3(0, 1, 0);
const round3 = (v) => Math.round(v * 1000) / 1000;

// ---------- applying events ----------
function makeObj(rec) {
  const obj = buildProp(rec.t);
  obj.userData.id = rec.id;
  obj.traverse((o) => { if (o.isMesh) o.userData.pid = rec.id; });
  return obj;
}
function attach(rec, obj) {
  obj.removeFromParent();
  obj.rotation.set(0, 0, 0); obj.quaternion.identity();
  if (rec.p === "jar") {
    const s = RIM[rec.s];
    jarRoot.add(obj);
    obj.position.copy(s);
    obj.rotation.y = Math.atan2(s.x, s.z) + Math.PI + rec.r;
  } else if (rec.p != null) {
    const parent = props.get(rec.p).obj;
    parent.add(obj);
    obj.position.copy(parent.userData.sockets[rec.s]);
    obj.rotation.y = rec.r;
  } else {
    jarRoot.add(obj);
    obj.position.set(rec.x, ground.heightAt(rec.x, rec.z), rec.z);
    obj.rotation.y = rec.r;
  }
  obj.scale.setScalar(rec.sc);
}
function children(id) { return [...props.values()].filter((p) => p.rec.p === id); }
function removeProp(id) {
  for (const c of children(id)) removeProp(c.rec.id);
  const p = props.get(id);
  if (!p) return;
  p.obj.removeFromParent();
  props.delete(id);
  if (selected === id) select(null);
}

function apply(ev, live = false) {
  switch (ev.k) {
    case "pour": ground.pour(ev.x, ev.z, ev.m, 1); break;
    case "add": {
      const def = PROPS[ev.t];
      const rec = { id: ev.id, t: ev.t, p: ev.p ?? null, s: ev.s ?? 0, x: ev.x ?? 0, z: ev.z ?? 0, r: ev.r ?? 0, sc: ev.sc ?? 1, on: !!def.light };
      const obj = makeObj(rec);
      props.set(rec.id, { rec, obj });
      attach(rec, obj);
      nextId = Math.max(nextId, ev.id + 1);
      if (live) { sfx.place(def.sound); buzz(10); pop(obj); }
      else if (replay) pop(obj);
      break;
    }
    case "move": {
      const p = props.get(ev.id); if (!p) break;
      Object.assign(p.rec, { p: ev.p ?? null, s: ev.s ?? 0, x: ev.x ?? 0, z: ev.z ?? 0 });
      attach(p.rec, p.obj); p.obj.visible = true;
      if (live) { sfx.place(PROPS[p.rec.t].sound); buzz(10); }
      break;
    }
    case "rot": { const p = props.get(ev.id); if (p) { p.rec.r = ev.r; attach(p.rec, p.obj); } break; }
    case "size": { const p = props.get(ev.id); if (p) { p.rec.sc = ev.sc; attach(p.rec, p.obj); } break; }
    case "del": removeProp(ev.id); break;
    case "tap": { const p = props.get(ev.id); if (p) p.rec.on = !p.rec.on; break; }
    case "mood": stage.setMood(ev.v, !live && !replay); if (live || replay) sfx.chime(); break;
  }
}
function push(ev) {
  ev.g = group;
  log.push(ev);
  apply(ev, true);
  dirtySave();
}

function resetWorld() {
  for (const id of [...props.keys()]) { const p = props.get(id); if (p) p.obj.removeFromParent(); }
  props.clear();
  ground.reset();
  stage.setMood(0, true);
  nextId = 1;
  select(null);
}
function rebuild() {
  resetWorld();
  for (const ev of log) apply(ev, false);
  ground.update(true);
  group = log.length ? log[log.length - 1].g + 1 : 0;
}

// ---------- save ----------
let saveTimer = 0;
function dirtySave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); }
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, log, ...saveState })); } catch { /* storage full or blocked */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (s && s.v === 1 && Array.isArray(s.log)) { log = s.log; saveState = { done: !!s.done, seenHelp: !!s.seenHelp }; }
  } catch { /* fresh jar */ }
  rebuild();
}

// ---------- picking and placement ----------
function setRay(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, stage.camera);
}
function propMeshes(exclude) {
  const out = [];
  for (const { rec, obj } of props.values()) {
    if (exclude && exclude.has(rec.id)) continue;
    if (!obj.visible) continue;
    obj.traverse((o) => { if (o.isMesh && o.userData.pid === rec.id) out.push(o); });
  }
  return out;
}
function pickProp() {
  const hit = raycaster.intersectObjects(propMeshes(), false)[0];
  return hit ? hit.object.userData.pid : null;
}
function pickDial() { return raycaster.intersectObject(stage.dial, true).length > 0; }
function pickGround() {
  const hit = raycaster.intersectObject(ground.surface, false)[0];
  return hit ? hit.point : null;
}
function descendants(id, set = new Set([id])) { for (const c of children(id)) descendants(c.rec.id, set); return set; }
function socketTaken(p, s, except) { for (const { rec } of props.values()) if (rec.p === p && rec.s === s && rec.id !== except) return true; return false; }
function screenOf(v) { const r = canvas.getBoundingClientRect(); const p = v.clone().project(stage.camera); return [(p.x * 0.5 + 0.5) * r.width + r.left, (-p.y * 0.5 + 0.5) * r.height + r.top]; }

// Where would `type` go under the pointer? { ok, p, s, x, z, world, snapped }
function resolve(type, cx, cy, movingId) {
  const def = PROPS[type];
  setRay(cx, cy);
  if (def.hang) {
    let best = -1, bd = 80;
    RIM.forEach((s, i) => {
      if (socketTaken("jar", i, movingId)) return;
      const [sx, sy] = screenOf(s), d = Math.hypot(sx - cx, sy - cy);
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) return { ok: true, p: "jar", s: best, world: RIM[best].clone(), snapped: true };
    const g = pickGround();
    return { ok: false, world: g || null, hint: "Hang it from the rim of the jar" };
  }
  if (def.small) {
    const ex = movingId ? descendants(movingId) : null;
    const hit = raycaster.intersectObjects(propMeshes(ex), false)[0];
    if (hit) {
      const q = props.get(hit.object.userData.pid);
      const socks = q.obj.userData.sockets;
      let best = -1, bd = Infinity;
      socks.forEach((s, i) => {
        if (socketTaken(q.rec.id, i, movingId)) return;
        const w = q.obj.localToWorld(s.clone()), d = w.distanceTo(hit.point);
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) return { ok: true, p: q.rec.id, s: best, world: q.obj.localToWorld(socks[best].clone()), snapped: true };
    }
  }
  const g = pickGround();
  if (!g) return { ok: false, world: null };
  let x = g.x, z = g.z;
  const lim = R - def.radius * 0.8, d = Math.hypot(x, z);
  if (d > lim) { x *= lim / d; z *= lim / d; }
  x = round3(x); z = round3(z);
  return { ok: true, p: null, x, z, world: new THREE.Vector3(x, ground.heightAt(x, z), z) };
}

// ---------- carrying (new prop from the tray, or moving one) ----------
const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.72, roughness: 0.7, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.12, depthWrite: false });
let carry = null; // { type, id, ghost, place, armed, rot, sc, lastSnap }
function startCarry(type, id = null) {
  endCarry();
  const ghost = buildProp(type);
  ghost.traverse((o) => { if (o.isMesh) { if (o.userData.blob) o.visible = false; else { o.material = ghostMat; o.castShadow = false; } } });
  ghost.visible = false;
  stage.scene.add(ghost);
  const rec = id ? props.get(id).rec : null;
  carry = { type, id, ghost, place: null, rot: rec ? rec.r : 0, sc: rec ? rec.sc : 1, lastSnap: null };
  if (id) props.get(id).obj.visible = false;
  document.body.classList.add("carrying");
  select(null);
}
function moveCarry(cx, cy) {
  if (!carry) return;
  const res = resolve(carry.type, cx, cy, carry.id);
  carry.place = res;
  const g = carry.ghost;
  if (!res.world) { g.visible = false; return; }
  g.visible = true;
  g.position.copy(res.world);
  g.scale.setScalar(carry.sc);
  g.quaternion.identity();
  if (res.ok && res.p === "jar") g.rotation.set(0, Math.atan2(res.world.x, res.world.z) + Math.PI + carry.rot, 0);
  else if (res.ok && res.p != null) { props.get(res.p).obj.getWorldQuaternion(g.quaternion); g.quaternion.multiply(tmpQ.setFromAxisAngle(upV, carry.rot)); }
  else g.rotation.set(0, carry.rot, 0);
  ghostMat.emissive.set(res.ok ? (res.snapped ? "#bff5c8" : "#ffffff") : "#ff5a4a");
  ghostMat.emissiveIntensity = res.ok ? (res.snapped ? 0.35 : 0.12) : 0.6;
  const key = res.snapped ? `${res.p}:${res.s}` : null;
  if (key && key !== carry.lastSnap) { buzz(6); sfx.click(); }
  carry.lastSnap = key;
  showHint(res.ok ? "" : res.hint || "");
}
function dropCarry(cx, cy) {
  if (!carry) return;
  const overBin = document.elementFromPoint(cx, cy)?.closest("#bin");
  const res = carry.place;
  group++;
  if (overBin && carry.id) push({ k: "del", id: carry.id });
  else if (overBin || !res || !res.ok) { if (carry.id) props.get(carry.id).obj.visible = true; }
  else if (carry.id) push({ k: "move", id: carry.id, p: res.p, s: res.s, x: res.x, z: res.z });
  else {
    const ev = { k: "add", id: nextId, t: carry.type, r: carry.rot };
    if (res.p != null) { ev.p = res.p; ev.s = res.s; } else { ev.x = res.x; ev.z = res.z; }
    push(ev);
    select(ev.id);
  }
  endCarry();
}
function endCarry() {
  if (!carry) return;
  carry.ghost.removeFromParent();
  carry = null;
  document.body.classList.remove("carrying", "armed");
  showHint("");
}

// ---------- selection bar ----------
function select(id) {
  selected = id;
  $("selbar").hidden = id == null;
  if (id != null) $("sel-name").textContent = PROPS[props.get(id).rec.t].name;
}
function placeSelbar() {
  if (selected == null || !props.has(selected)) { $("selbar").hidden = true; return; }
  const o = props.get(selected).obj;
  const b = new THREE.Box3().setFromObject(o);
  const [x, y] = screenOf(new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2));
  const el = $("selbar");
  el.style.left = `${Math.max(90, Math.min(window.innerWidth - 90, x))}px`;
  el.style.top = `${Math.max(70, y - 12)}px`;
}
$("sel-rot").onclick = () => { if (selected == null) return; group++; push({ k: "rot", id: selected, r: round3((props.get(selected).rec.r + Math.PI / 4) % (Math.PI * 2)) }); sfx.click(); };
$("sel-size").onclick = () => { if (selected == null) return; const sc = props.get(selected).rec.sc; group++; push({ k: "size", id: selected, sc: SIZES[(SIZES.indexOf(sc) + 1) % SIZES.length] }); sfx.click(); };
$("sel-del").onclick = () => { if (selected == null) return; group++; push({ k: "del", id: selected }); sfx.pop(); };

// ---------- tapping things in the jar ----------
function tapProp(id) {
  const { rec, obj } = props.get(id);
  const def = PROPS[rec.t];
  if (def.light) { group++; push({ k: "tap", id }); sfx.click(); }
  if (def.resident) { obj.userData.hop = 0.001; sfx.place(def.sound); }
  select(selected === id && !def.light && !def.resident ? null : id);
}

// ---------- input ----------
const pointers = new Map();
let mode = null, press = null, pourAt = null, pinch = null;
canvas.addEventListener("pointerdown", (e) => {
  sfx.unlock();
  if (replay) { stopReplay(); return; }
  if (photo) { mode = "orbit"; press = { x: e.clientX, y: e.clientY }; pointers.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId); return; }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) { endPour(); if (carry && !carry.armed) endCarry(); const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), dist: stage.orbit.dist, mx: (a.clientX + b.clientX) / 2, my: (a.clientY + b.clientY) / 2 }; mode = "pinch"; return; }
  press = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (carry) { mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
  setRay(e.clientX, e.clientY);
  const pid = pickProp();
  if (pid != null) { mode = "prop"; press.id = pid; return; }
  if (pickDial()) { mode = "dial"; return; }
  if (tab === "ground") {
    const g = pickGround();
    if (g) { mode = "pour"; pourAt = { x: e.clientX, y: e.clientY }; group++; sfx.pour(tool, true); return; }
  }
  mode = "orbit";
});
window.addEventListener("pointermove", (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
  if (mode === "pinch" && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    stage.orbit.dist = clamp(pinch.dist * (pinch.d / d), 4.2, 11);
    const mx = (a.clientX + b.clientX) / 2;
    stage.orbit.az -= (mx - pinch.mx) * 0.008; pinch.mx = mx;
    return;
  }
  if (mode === "carry" || (carry && carry.fromTray)) { moveCarry(e.clientX, e.clientY); return; }
  if (!press) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (mode === "prop" && Math.hypot(dx, dy) > 10) { startCarry(props.get(press.id).rec.t, press.id); mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
  if (mode === "pour") { pourAt = { x: e.clientX, y: e.clientY }; return; }
  if (mode === "orbit") {
    stage.orbit.az -= (e.clientX - (press.lx ?? press.x)) * 0.008;
    stage.orbit.pol = clamp(stage.orbit.pol - (e.clientY - (press.ly ?? press.y)) * 0.005, 0.75, 1.45);
    press.lx = e.clientX; press.ly = e.clientY;
  }
});
function up(e) {
  pointers.delete(e.pointerId);
  if (mode === "pinch") { if (pointers.size === 0) mode = null; return; }
  if (carry && carry.fromTray && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) {
    carry.fromTray = false; mode = null; press = null; // a tap on the tray: tap the jar next
    showHint(PROPS[carry.type].hang ? "Tap near the rim to hang it" : "Tap in the jar to place it");
    return;
  }
  if (mode === "carry" || (carry && carry.fromTray)) { dropCarry(e.clientX, e.clientY); mode = null; press = null; return; }
  if (mode === "prop" && press) tapProp(press.id);
  else if (mode === "dial") { group++; push({ k: "mood", v: (stage.moodIndex + 1) % MOODS.length }); toast(MOODS[stage.moodIndex].name); }
  else if (mode === "pour") endPour();
  else if (mode === "orbit" && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) select(null);
  mode = null; press = null;
}
window.addEventListener("pointerup", up);
window.addEventListener("pointercancel", up);
canvas.addEventListener("wheel", (e) => { e.preventDefault(); stage.orbit.dist = clamp(stage.orbit.dist * (1 + e.deltaY * 0.001), 4.2, 11); }, { passive: false });
function endPour() { if (mode === "pour") { sfx.pour(tool, false); pourAt = null; } }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); undo(); }
  else if (e.key === "r" && selected != null) $("sel-rot").click();
  else if ((e.key === "Delete" || e.key === "Backspace") && selected != null) $("sel-del").click();
  else if (e.key === "Escape") { endCarry(); select(null); }
});

// ---------- tray ----------
function buildTray() {
  const gt = $("tools-ground");
  for (const id of [...MAT_IDS, "smooth", "scoop"]) {
    const b = document.createElement("button");
    b.className = "tool"; b.dataset.tool = id;
    const sw = MATERIALS[id] ? `<i class="swatch" style="--c:${MATERIALS[id].color};--c2:${MATERIALS[id].alt}"></i>` : `<i class="swatch ${id}"></i>`;
    b.innerHTML = `${sw}<span>${MATERIALS[id] ? MATERIALS[id].name : id === "smooth" ? "Smooth" : "Scoop"}</span>`;
    b.onclick = () => { tool = id; markTool(); sfx.unlock(); };
    gt.appendChild(b);
  }
  markTool();
  const pt = $("tools-props");
  const thumbs = renderThumbs();
  for (const id of PROP_IDS) {
    const b = document.createElement("button");
    b.className = "thing"; b.dataset.prop = id;
    b.innerHTML = `<img alt="" src="${thumbs[id]}"><span>${PROPS[id].name}</span>`;
    b.addEventListener("pointerdown", (e) => {
      sfx.unlock();
      e.preventDefault();
      startCarry(id);
      carry.fromTray = true; carry.armed = true;
      document.body.classList.add("armed");
      mode = "carry";
      press = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, e);
      showHint(PROPS[id].hang ? "Drag it up to the rim of the jar" : "Drag it into the jar");
    });
    pt.appendChild(b);
  }
}
function markTool() { document.querySelectorAll(".tool").forEach((b) => b.classList.toggle("on", b.dataset.tool === tool)); }
function setTab(t) {
  tab = t;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $("tools-ground").hidden = t !== "ground";
  $("tools-props").hidden = t !== "props";
  stage.resize();
}
document.querySelectorAll(".tab").forEach((b) => { b.onclick = () => { setTab(b.dataset.tab); sfx.unlock(); }; });

function renderThumbs() {
  const size = 112, r = stage.renderer, rt = new THREE.WebGLRenderTarget(size, size);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight("#ffffff", "#8a7060", 1.6));
  const dl = new THREE.DirectionalLight("#fff4e0", 2.6); dl.position.set(-2, 4, 3); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  const buf = new Uint8Array(size * size * 4), cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const cx = cv.getContext("2d"), img = cx.createImageData(size, size);
  const out = {};
  const prevTarget = r.getRenderTarget();
  for (const id of PROP_IDS) {
    const o = buildProp(id);
    setPropLight(o, true, false);
    o.rotation.y = 0.5;
    sc.add(o);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length();
    cam.position.set(c.x + s * 0.55, c.y + s * 0.45, c.z + s * 1.0);
    cam.lookAt(c);
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam);
    r.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const si = ((size - 1 - y) * size + x) * 4, di = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) img.data[di + k] = Math.min(255, 255 * Math.pow(buf[si + k] / 255, 1 / 2.2));
      img.data[di + 3] = buf[si + 3];
    }
    cx.putImageData(img, 0, 0);
    out[id] = cv.toDataURL("image/png");
    sc.remove(o);
  }
  r.setRenderTarget(prevTarget);
  rt.dispose();
  return out;
}

// ---------- undo ----------
function undo() {
  if (!log.length || replay) return;
  const g = log[log.length - 1].g;
  while (log.length && log[log.length - 1].g === g) log.pop();
  rebuild(); dirtySave(); sfx.pop();
}
$("undo").onclick = undo;

// ---------- Fern's postcard ----------
const ORDER = {
  from: "Fern the frog",
  text: "Dear jar-maker, I'd love a mossy home: soft moss underfoot, lots of plants, and a little light for the evenings. Room for me too, please! Love, Fern",
  checks: [
    { label: "Moss over a third of the ground", test: () => ground.coverage("moss") >= 0.33, progress: () => `${Math.round(ground.coverage("moss") * 100)}%` },
    { label: "At least 3 plants", test: () => count("plant") >= 3, progress: () => `${Math.min(3, count("plant"))}/3` },
    { label: "A light that's switched on", test: () => [...props.values()].some((p) => PROPS[p.rec.t].tags.includes("light") && p.rec.on) },
    { label: "Fern the frog moved in", test: () => [...props.values()].some((p) => p.rec.t === "frog") },
  ],
};
function count(tag) { let n = 0; for (const p of props.values()) if (PROPS[p.rec.t].tags.includes(tag)) n++; return n; }
let orderTick = 0, lastDone = -1;
function updateOrder(force) {
  if (!force && (orderTick = (orderTick + 1) % 20) !== 0) return;
  const done = ORDER.checks.filter((c) => c.test()).length;
  if (done === lastDone && !force) return;
  lastDone = done;
  $("order-count").textContent = `${done}/${ORDER.checks.length}`;
  $("order").classList.toggle("complete", done === ORDER.checks.length);
  if (!$("veil").hidden && $("sheet").dataset.kind === "order") showOrder();
  if (done === ORDER.checks.length && !saveState.done && !replay) {
    saveState.done = true; save();
    setTimeout(celebrate, 700);
  }
}
function showOrder() {
  sheet("order", `<p class="eyebrow">Postcard from ${ORDER.from}</p><h2>A mossy home</h2><p class="card-text">${ORDER.text}</p>
    <ul class="checks">${ORDER.checks.map((c) => `<li class="${c.test() ? "ok" : ""}"><i></i>${c.label}${c.progress ? ` <small>${c.progress()}</small>` : ""}</li>`).join("")}</ul>
    <p class="note">Nothing is graded. Build it however you like.</p><button class="primary" data-close>Back to the jar</button>`);
}
function celebrate() {
  for (const p of props.values()) if (p.rec.t === "frog") { p.obj.userData.hop = 0.001; p.obj.userData.hops = 4; }
  sfx.chime();
  sheet("done", `<p class="eyebrow">Postcard complete</p><h2>Fern moved in!</h2><p class="card-text">Fern loves the moss. In the full game each postcard unlocks new things to build with, and a new friend comes to live in the jar.</p><button class="primary" data-close>Keep building</button><button class="ghost" id="done-replay">Watch the timelapse</button>`);
  $("done-replay").onclick = () => { closeSheet(); startReplay(); };
}
$("order").onclick = showOrder;

// ---------- sheets, toasts, hints ----------
function sheet(kind, html) {
  $("sheet").dataset.kind = kind;
  $("sheet").innerHTML = html;
  $("veil").hidden = false;
  $("sheet").querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeSheet));
}
function closeSheet() { $("veil").hidden = true; }
$("veil").addEventListener("pointerdown", (e) => { if (e.target === $("veil")) closeSheet(); });
let toastTimer = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1600); }
function showHint(t) { $("hint").textContent = t; $("hint").hidden = !t; }
function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch { /* not allowed */ } }

$("menu").onclick = () => {
  sheet("menu", `<h2>Little Jar Worlds</h2><p class="card-text">Prototype. Your jar saves on this device.</p>
    <button class="ghost" id="m-help">How to play</button>
    <button class="ghost" id="m-sound">${sfx.muted ? "Sound: off" : "Sound: on"}</button>
    <button class="ghost" id="m-quality">Graphics: ${stage.post ? "best" : "fast"}</button>
    <button class="ghost danger" id="m-new">Start a new jar</button>
    <button class="primary" data-close>Close</button>`);
  $("m-help").onclick = help;
  $("m-sound").onclick = () => { sfx.setMuted(!sfx.muted); $("menu").click(); };
  $("m-quality").onclick = () => { stage.setPost(!stage.post); $("menu").click(); };
  $("m-new").onclick = () => {
    sheet("confirm", `<h2>Start a new jar?</h2><p class="card-text">This empties the jar. You can't undo it.</p><button class="ghost danger" id="c-yes">Empty the jar</button><button class="primary" data-close>Keep my jar</button>`);
    $("c-yes").onclick = () => { log = []; saveState.done = false; rebuild(); save(); closeSheet(); lastDone = -1; updateOrder(true); };
  };
};
function help() {
  saveState.seenHelp = true; dirtySave();
  sheet("help", `<p class="eyebrow">How to play</p><h2>Build a tiny world</h2>
    <ul class="howto"><li><b>Ground:</b> pick sand, pebbles, soil or moss, then drag inside the jar to pour. Layers show through the glass.</li>
    <li><b>Things:</b> drag a thing into the jar. Small things snap onto stumps, logs, benches and books. Vines and hanging lanterns snap to the rim.</li>
    <li><b>Tap</b> a lantern to switch it, tap Fern to say hello. Drag a thing to move it, or onto the bin to remove it.</li>
    <li><b>Turn the dial</b> on the desk for morning, golden hour, rain or fireflies.</li>
    <li>Drag around the jar to look around; pinch to zoom.</li></ul>
    <button class="primary" data-close>Start building</button>`);
}

// ---------- timelapse replay ----------
function startReplay() {
  if (!log.length) { toast("Build something first"); return; }
  endCarry(); select(null); closeSheet();
  const weights = log.map((e) => (e.k === "pour" ? 0.12 : e.k === "mood" ? 3 : 1.4));
  const total = weights.reduce((a, b) => a + b, 0);
  replay = { i: 0, t: 0, dur: 10, acc: 0, weights, total, az0: stage.orbit.az, end: 0 };
  document.body.classList.add("replaying");
  stage.resize();
  resetWorld(); ground.update(true);
}
function stepReplay(dt) {
  const rp = replay;
  if (rp.end) { rp.end -= dt; if (rp.end <= 0) stopReplay(); return; }
  rp.t += dt;
  const target = (Math.min(rp.t, rp.dur) / rp.dur) * rp.total;
  while (rp.i < log.length && rp.acc + rp.weights[rp.i] <= target + 1e-9) { apply(log[rp.i], false); rp.acc += rp.weights[rp.i]; rp.i++; }
  stage.orbit.az = rp.az0 + rp.t * 0.25;
  if (rp.i >= log.length) { rp.end = 2.2; $("endcard").hidden = false; }
}
function stopReplay() {
  if (!replay) return;
  const az = stage.orbit.az;
  replay = null;
  $("endcard").hidden = true;
  document.body.classList.remove("replaying");
  stage.resize();
  rebuild();
  stage.orbit.az = az;
}
$("replay").onclick = startReplay;

// ---------- photo mode ----------
$("photo").onclick = () => { photo = true; select(null); document.body.classList.add("photo"); stage.resize(); $("blur").value = String(stage.blur); if (!stage.post) toast("Turn on best graphics for background blur"); };
$("photo-done").onclick = () => { photo = false; document.body.classList.remove("photo"); stage.resize(); };
$("blur").oninput = () => { stage.blur = Number($("blur").value); };
$("photo-save").onclick = () => {
  stage.render();
  canvas.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = "little-jar-world.png"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Photo saved");
  });
};

// ---------- frame ----------
let last = performance.now(), acc = 0;
const fpsEl = $("fps"), showFps = new URLSearchParams(location.search).has("fps");
fpsEl.hidden = !showFps;
const perf = { frames: 0, time: 0, worst: 0, samples: [] };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (replay) stepReplay(dt);
  // pour at a fixed 60 ticks a second so the log replays exactly
  acc += dt;
  while (acc >= 1 / 60) {
    acc -= 1 / 60;
    if (mode === "pour" && pourAt) {
      setRay(pourAt.x, pourAt.y);
      const g = pickGround();
      if (g) {
        let x = g.x, z = g.z; const d = Math.hypot(x, z);
        if (d > R * 0.97) { x *= (R * 0.97) / d; z *= (R * 0.97) / d; }
        push({ k: "pour", m: tool, x: round3(x), z: round3(z) });
        if (MATERIALS[tool]) stage.emitStream(x, ground.heightAt(x, z), z, MATERIALS[tool].color);
        sfx.pour(tool, true);
      }
    }
  }
  ground.update();
  // props follow the ground; residents breathe and hop; lamps
  const t = stage.time, lamps = [];
  for (const { rec, obj } of props.values()) {
    const def = PROPS[rec.t];
    if (rec.p == null) {
      obj.position.y = ground.heightAt(rec.x, rec.z) - 0.012; // settle into the ground a little
      if (def.align) { ground.normalAt(rec.x, rec.z, tmpV); obj.quaternion.setFromUnitVectors(upV, tmpV).multiply(tmpQ.setFromAxisAngle(upV, rec.r)); }
    }
    if (def.resident || obj.userData.pop) {
      let off = 0, sy = 1;
      if (def.resident) { sy = 1 + Math.sin(t * 2.2 + rec.id) * 0.03; }
      if (obj.userData.hop) { obj.userData.hop += dt * 2.2; const h = obj.userData.hop; off = Math.sin(Math.min(1, h) * Math.PI) * 0.12; if (h >= 1) { obj.userData.hops = (obj.userData.hops || 1) - 1; obj.userData.hop = obj.userData.hops > 0 ? 0.001 : 0; } }
      let sc = 1;
      if (obj.userData.pop) { obj.userData.pop = Math.min(1, obj.userData.pop + dt * 5); const p = obj.userData.pop; sc = 1 + Math.sin(p * Math.PI) * 0.18 - (1 - p) * 0.6; if (p >= 1) obj.userData.pop = 0; }
      for (const c of obj.children) if (c.isMesh && !c.userData.blob) { c.position.y = off; c.scale.set(sc, sc * sy, sc); }
    }
    if (def.light) {
      setPropLight(obj, rec.on, stage.night, t);
      if (rec.on) { const lp = obj.localToWorld(new THREE.Vector3(def.light.x || 0, def.light.y, 0)); lamps.push({ pos: lp, color: def.light.color, power: def.light.power, groundY: ground.heightAt(lp.x, lp.z) }); }
    }
  }
  lamps.sort((a, b) => a.pos.distanceToSquared(stage.orbit.target) - b.pos.distanceToSquared(stage.orbit.target));
  stage.setLamps(lamps);
  sfx.rain(stage.mood.rain);
  stage.update(dt);
  GROUND_U.uWet.value = stage.mood.rain; stage.beamU.floorY.value = FLOOR + ground.maxHeight() + 0.12; PROP_UNIFORMS.uTime.value = stage.time; PROP_UNIFORMS.uSunView.value.copy(stage.sunViewDir); PROP_UNIFORMS.uSunCol.value.copy(stage.sun.color).multiplyScalar(Math.min(1.2, stage.sun.intensity / 3));
  stage.render();
  if (!replay) { updateOrder(); placeSelbar(); }
  // frame timing
  perf.frames++; perf.time += dt; perf.worst = Math.max(perf.worst, dt);
  if (perf.time >= 1) {
    const fps = perf.frames / perf.time;
    perf.samples.push(fps);
    if (showFps) fpsEl.textContent = `${fps.toFixed(0)} fps · worst ${(perf.worst * 1000).toFixed(0)} ms · ${stage.post ? "best" : "fast"} · ${stage.renderer.info.render.calls} calls · ${(stage.renderer.info.render.triangles / 1000).toFixed(0)}k tris`;
    // slow phone: drop the post effects once, early on
    if (stage.post && !autoDropped && perf.samples.length >= 3 && perf.samples.length <= 6 && fps < 40 && !document.hidden) { autoDropped = true; stage.setPost(false); toast("Switched to faster graphics"); }
    perf.frames = 0; perf.time = 0; perf.worst = 0;
  }
  requestAnimationFrame(frame);
}
let autoDropped = new URLSearchParams(location.search).has("q");
function pop(obj) { obj.userData.pop = 0.001; }

window.addEventListener("resize", () => stage.resize());

// ---------- start ----------
buildTray();
setTab("ground");
load();
lastDone = -1; updateOrder(true);
if (!saveState.seenHelp) help();
requestAnimationFrame(frame);

// for dev scripts
window.__ljw = { stage, ground, props, get log() { return log; }, set log(v) { log = v; }, push, rebuild, apply, perf, startReplay, PROPS, nextId: () => nextId, groupUp: () => ++group, orderState: () => ORDER.checks.map((c) => c.test()) };
