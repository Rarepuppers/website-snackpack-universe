// Construction is replayed from per-jar events. Rewards, photos and growth
// live outside the timeline, so editing and replay cannot grant them twice.
import { Pond } from "./pond.js";
import { Wildlife } from "./wildlife.js";
import { starter, cards, visitors, survey, checklist, growth, eligible } from "./woodland.js";
import * as THREE from "./vendor/three.module.min.js";
import { Ground, GROUND_U, MATERIALS, MAT_IDS, R, FLOOR } from "./ground.js";
import { PROPS, PROP_IDS, PROP_UNIFORMS, buildProp, setGrowth, setPropLight } from "./props.js";
import { Stage, MOODS, JAR, rimSockets } from "./scene.js";
import * as sfx from "./audio.js";

const SAVE_KEY = "ljw_v2";
const SIZES = [0.8, 1, 1.25];
const $ = (id) => document.getElementById(id);
const canvas = $("view");
const stage = new Stage(canvas);
const ground = new Ground();
stage.scene.add(ground.group);
const jarRoot = new THREE.Group();
stage.scene.add(jarRoot);
const RIM = rimSockets();
const pond = new Pond(ground);
const wildlife = new Wildlife(stage, ground, pond);
wildlife.lampPosition = r => props.get(r.id).obj.getWorldPosition(new THREE.Vector3());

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
let cleared, log = [];          // every event, in order
let group = 0;         // undo groups
let nextId = 1;
const props = new Map(); // id -> { rec, obj }
let saveState = {
  v: 2, jars: [{log: []}, {log: []}], slot: 0, stamps: [], journal: {},
  guide: true, sprout: false, clock: 0, muted: false,
};
let habitat, changed = true, redo = [], relaxing = false;
let clockOffset = 0, lastGrowth = 0;
const growthTime = () => Math.max(saveState.clock, Date.now() + clockOffset);
const story = () => saveState.slot === 0;
const activeCard = () => story() && cards[saveState.stamps.length];
const available = () => [...starter, ...cards.slice(0,saveState.stamps.length).flatMap(c => c.gives)];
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
  rec.stage = null;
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
  changed = true;
  switch (ev.k) {
    case "water":
      pond.fill(ev.x,ev.z,ev.drain);
      if (live) pond.ripple(ev.x,ev.z);
      break;
    case "pour": ground.pour(ev.x, ev.z, ev.m, 1); if (pond.cells.length) pond.refresh(); break;
    case "add": {
      const def = PROPS[ev.t];
      const rec = { planted: ev.planted, sprout: ev.sprout, mists: ev.mists, id: ev.id, t: ev.t, p: ev.p ?? null, s: ev.s ?? 0, x: ev.x ?? 0, z: ev.z ?? 0, r: ev.r ?? 0, sc: ev.sc ?? 1, on: !!def.light };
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
  redo = []; cleared = null;
  if (ev.k === "add" && PROPS[ev.t].tags.includes("plant")) {
    ev.planted = growthTime(); ev.sprout = !!ev.cutting || saveState.sprout; ev.mists = [0,0];
  }
  ev.g = group;
  log.push(ev);
  apply(ev, true);
  dirtySave();
}

function resetWorld() {
  for (const id of [...props.keys()]) { const p = props.get(id); if (p) p.obj.removeFromParent(); }
  props.clear();
  ground.reset(); pond.clear(); changed = true;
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
let saveTimer = 0, unreadable = false;
function dirtySave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); }
function save() {
  clearTimeout(saveTimer);
  if (unreadable) {
    $("retry").textContent = "Save unreadable · reload to retry";
    $("retry").hidden = false;
    return false;
  }
  saveState.jars[saveState.slot].log = log;
  saveState.clock = growthTime();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveState));
    $("retry").hidden = true;
    return true;
  } catch {
    $("retry").hidden = false;
    return false;
  }
}
$("retry").onclick = () => { if (unreadable) location.reload(); else if (save()) toast("Jar saved"); };
window.addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { endPour(); save(); }
  else { lastGrowth = 0; }
});
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (s?.v === 2 && [0,1].includes(s.slot) && s.jars?.length === 2 &&
        s.jars.every(j => Array.isArray(j.log)) && Array.isArray(s.stamps)) {
      saveState = s;
    } else if (s != null) {
      unreadable = true;
    } else {
      const old = JSON.parse(localStorage.getItem("ljw_proto_v1") || "null");
      if (old?.v === 1 && Array.isArray(old.log)) {
        saveState.jars[0].log = old.log;
        if (old.done) saveState.stamps.push(cards[0].id);
      }
    }
  } catch { unreadable = true; }
  log = saveState.jars[saveState.slot].log;
  for (const ev of log) if (ev.k === "add" && PROPS[ev.t]?.tags.includes("plant") && !ev.mists) {
    ev.planted = growthTime(); ev.mists = [0,0];
  }
  const advanced = log.filter(ev => ev.mists && growth(ev,growthTime()) > growth(ev,saveState.clock));
  if (advanced.length) toast(PROPS[advanced[0].t].name + " grew while you were away");
  sfx.setMuted(saveState.muted);
  rebuild();
  save();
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
  // At a low viewing angle the terrain ray can pass behind a tiny visible
  // hill. Snap in screen space to the very same bank dots that we draw.
  if (carry?.banks) {
    let closest, distance = 48;
    for (const world of carry.banks) {
      const [sx,sy] = screenOf(world);
      const d = Math.hypot(sx-cx,sy-cy);
      if (d < distance) { closest = world; distance = d; }
    }
    if (closest) return {ok:true,p:null,x:round3(closest.x),z:round3(closest.z),world:closest,snapped:true};
  }
  const g = pickGround();
  if (!g) return { ok: false, world: null };
  let x = g.x, z = g.z;
  const lim = R - def.radius * 0.8, d = Math.hypot(x, z);
  if (d > lim) { x *= lim / d; z *= lim / d; }
  x = round3(x); z = round3(z);
  const water = pond.at(x,z);
  const world = new THREE.Vector3(x, water || ground.heightAt(x,z), z);
  if (carry?.banks && !pond.bank(x,z)) {
    return {ok:false, world, hint:carry.banks.length ? "Choose a gold dot on the bank" : "Pour soil above the water first"};
  }
  if (def.tags.includes("float") && !water) return { ok: false, world, hint: "Place it on water" };
  return { ok: true, p: null, x, z, world };
}

// ---------- carrying (new prop from the tray, or moving one) ----------
const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.72, roughness: 0.7, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.12, depthWrite: false });
let carry = null; // { type, id, ghost, place, armed, rot, sc, lastSnap }
const markers = new THREE.InstancedMesh(new THREE.SphereGeometry(.027,10,8),
  new THREE.MeshBasicMaterial({color:"#ffed9d",depthTest:false,transparent:true,opacity:.9}),128);
markers.frustumCulled = false;
markers.count = 0;
markers.renderOrder = 100;
stage.scene.add(markers);
function bankTargets() {
  const found = [];
  // Prefer the middle of exposed land over submerged edges. Use true grid
  // centres, including single-cell islands that a coarser search skips.
  const cells = ground.H.map((_,i)=>i).filter(i=>ground.inside[i] && !pond.level[i]);
  cells.sort((a,b)=>ground.H[b]-ground.H[a]);
  for (const i of cells) {
    const x = round3((i%pond.n+.5)*pond.dx - R);
    const z = round3((Math.floor(i/pond.n)+.5)*pond.dx - R);
    if (Math.hypot(x,z)>.82 || found.some(p=>Math.hypot(x-p.x,z-p.z)<.17)) continue;
    if (pond.bank(x,z)) found.push(wildlife.point(x,z));
  }
  return found;
}
function showTargets(type) {
  const def = PROPS[type];
  markers.count = 0;
  const mark = pos => {
    if (markers.count < 128) markers.setMatrixAt(markers.count++,new THREE.Matrix4().makeTranslation(pos.x,pos.y+.035,pos.z));
  };
  if (def.hang) RIM.forEach((v,i)=>{ if (!socketTaken("jar",i,carry.id)) mark(v); });
  if (def.small) for (const {rec,obj} of props.values()) {
    if (rec.id !== carry.id) obj.userData.sockets.forEach((v,i)=>{
      if (!socketTaken(rec.id,i,carry.id)) mark(obj.localToWorld(v.clone()));
    });
  }
  if (type === "stone") for (const r of habitat.of("log")) {
    for (const side of [-1,1]) mark(wildlife.point(r.x+side*.15,r.z+.26));
  }
  if (type === "glowshrooms" && activeCard()?.id === "evening" && !habitat.facts.litByWater && pond.cells.length && !carry.id) {
    carry.banks = bankTargets();
    carry.banks.forEach(mark);
  }
  markers.instanceMatrix.needsUpdate = true;
}
function startCarry(type, id = null) {
  endCarry();
  const ghost = buildProp(type);
  ghost.traverse((o) => { if (o.isMesh) { if (o.userData.blob) o.visible = false; else { o.material = ghostMat; o.castShadow = false; } } });
  ghost.visible = false;
  stage.scene.add(ghost);
  const rec = id ? props.get(id).rec : null;
  carry = { type, id, ghost, place: null, rot: rec ? rec.r : 0, sc: rec ? rec.sc : 1, lastSnap: null };
  if (id) props.get(id).obj.visible = false;
  showTargets(type);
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
  if (res && !res.ok && res.hint && !overBin) toast(res.hint);
  group++;
  if (overBin && carry.id) push({ k: "del", id: carry.id });
  else if (overBin || !res || !res.ok) { if (carry.id) props.get(carry.id).obj.visible = true; }
  else if (carry.id) push({ k: "move", id: carry.id, p: res.p, s: res.s, x: res.x, z: res.z });
  else {
    const ev = { k: "add", id: nextId, t: carry.type, r: carry.rot, sc: carry.sc, cutting: carry.cutting };
    if (res.p != null) { ev.p = res.p; ev.s = res.s; } else { ev.x = res.x; ev.z = res.z; }
    push(ev);
    select(ev.id);
  }
  endCarry();
}
function endCarry() {
  if (!carry) return;
  const moving = props.get(carry.id);
  if (moving) moving.obj.visible = true;
  markers.count = 0;
  carry.ghost.removeFromParent();
  carry = null;
  document.body.classList.remove("carrying", "armed");
  showHint("");
}

// ---------- selection bar ----------
function select(id) {
  selected = id;
  $("selbar").hidden = id == null;
  if (id != null) {
    const rec = props.get(id).rec;
    $("sel-name").textContent = PROPS[rec.t].name;
    $("sel-copy").textContent = rec.mists && growth(rec,growthTime()) === 2 ? "Cutting" : "Copy";
  }
}
function placeSelbar() {
  if (selected == null || !props.has(selected)) { $("selbar").hidden = true; return; }
  const o = props.get(selected).obj;
  const b = new THREE.Box3().setFromObject(o);
  const [x, y] = screenOf(new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2));
  const el = $("selbar");
  el.style.left = `${clamp(x, el.offsetWidth/2 + 5, innerWidth - el.offsetWidth/2 - 5)}px`;
  el.style.top = `${Math.max(110, y - 12)}px`;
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
  if (relaxing) { stopRelax(); return; }
  if (photo) { mode = "orbit"; press = { x: e.clientX, y: e.clientY }; pointers.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId); return; }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) { endPour(); if (carry && !carry.armed) endCarry(); const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), dist: stage.orbit.dist, mx: (a.clientX + b.clientX) / 2, my: (a.clientY + b.clientY) / 2 }; mode = "pinch"; return; }
  press = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (carry) { mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
  setRay(e.clientX, e.clientY);
  if (wildlife.fern.visible && raycaster.intersectObject(wildlife.fern,true).length) {
    wildlife.hop = 1; sfx.place("frog"); mode = null; press = null; return;
  }
  const pid = pickProp();
  if (pid != null) { mode = "prop"; press.id = pid; return; }
  if (pickDial()) { mode = "dial"; return; }
  if (tab === "ground") {
    const g = pickGround();
    if (g && (tool === "water" || (tool === "scoop" && pond.at(g.x,g.z)))) {
      group++;
      push({k:"water", x:round3(g.x), z:round3(g.z), drain:tool === "scoop"});
      sfx.pop(); mode = null; press = null; return;
    }
    if (g) {
      mode = "pour"; pourAt = { x: e.clientX, y: e.clientY }; group++;
      // A fast tap may begin and end between animation frames.
      push({k:"pour",m:tool,x:round3(g.x),z:round3(g.z)});
      sfx.pour(tool, true); return;
    }
  }
  const hit = pickGround();
  if (hit) pond.ripple(hit.x,hit.z);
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
  if (mode === "prop" && props.has(press.id) && Math.hypot(dx, dy) > 10) { startCarry(props.get(press.id).rec.t, press.id); mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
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
  if (mode === "prop" && press && props.has(press.id)) tapProp(press.id);
  else if (mode === "dial") { group++; push({ k: "mood", v: (stage.moodIndex + 1) % MOODS.length }); toast(MOODS[stage.moodIndex].name); }
  else if (mode === "pour") endPour();
  else if (mode === "orbit" && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) select(null);
  mode = null; press = null;
}
window.addEventListener("pointerup", up);
window.addEventListener("pointercancel", e => {
  pointers.delete(e.pointerId);
  endPour(); endCarry(); mode = null; press = null;
});
canvas.addEventListener("wheel", (e) => { e.preventDefault(); stage.orbit.dist = clamp(stage.orbit.dist * (1 + e.deltaY * 0.001), 4.2, 11); }, { passive: false });
function endPour() { if (mode === "pour") { sfx.pour(tool, false); pourAt = null; } }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

window.addEventListener("keydown", (e) => {
  if (replay || photo || relaxing || !$("veil").hidden) return;
  if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); undo(); }
  else if (e.key === "r" && selected != null) $("sel-rot").click();
  else if ((e.key === "Delete" || e.key === "Backspace") && selected != null) $("sel-del").click();
  else if (e.key === "Escape") { endCarry(); select(null); }
});

// ---------- tray ----------
function buildTray() {
  const gt = $("tools-ground");
  for (const id of ["soil","moss","water","sand","pebbles","smooth","scoop"]) {
    const b = document.createElement("button");
    b.className = "tool"; b.dataset.tool = id;
    const sw = MATERIALS[id] ? `<i class="swatch" style="--c:${MATERIALS[id].color};--c2:${MATERIALS[id].alt}"></i>` : `<i class="swatch ${id}"></i>`;
    b.innerHTML = `${sw}<span>${MATERIALS[id] ? MATERIALS[id].name : id === "water" ? "Water" : id === "smooth" ? "Smooth" : "Scoop"}</span>`;
    b.onclick = () => { tool = id; markTool(); sfx.unlock(); };
    gt.appendChild(b);
  }
  markTool();
  refreshTray();
}
let thumbs;
function refreshTray() {
  const pt = $("tools-props");
  pt.replaceChildren();
  thumbs ||= renderThumbs();
  for (const id of available()) {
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
  endCarry(); tab = t;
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
  if (cleared && !log.length && !replay) {
    log = cleared; cleared = null; rebuild(); save(); return;
  }
  if (!log.length || replay || photo) return;
  endCarry();
  const g = log[log.length - 1].g;
  const removed = [];
  while (log.length && log[log.length - 1].g === g) removed.push(log.pop());
  redo.push(removed.reverse());
  rebuild(); dirtySave(); sfx.pop();
}
$("undo").onclick = undo;

$("redo").onclick = () => {
  if (!redo.length || replay) return;
  endCarry(); log.push(...redo.pop()); rebuild(); dirtySave(); sfx.click();
};
$("sel-copy").onclick = () => {
  if (selected == null) return;
  const r = props.get(selected).rec;
  if (r.mists && growth(r,growthTime()) === 2) {
    sheet("cutting",`<h2>Take a cutting</h2><p class="card-text">Plant a new ${PROPS[r.t].name.toLowerCase()} as a sprout. The original stays here.</p>
      <button class="primary" id="this-jar">Plant here</button>
      <button class="ghost" id="other-jar">Plant in ${story()?"Free Build":"Mossy Woodland"}</button>
      <button class="text" data-close>Cancel</button>`);
    const plant = () => {
      closeSheet(); setTab("props"); startCarry(r.t); carry.cutting = true;
      showHint(PROPS[r.t].hang ? "Tap the rim" : "Tap to plant your cutting");
    };
    $("this-jar").onclick = plant;
    $("other-jar").onclick = () => { if (switchJar(1-saveState.slot)) plant(); };
    return;
  }
  startCarry(r.t); carry.rot = r.r; carry.sc = r.sc;
  showHint("Tap to place a copy");
};

// ---------- Woodland postcards ----------
function rescan() {
  habitat = survey(props,ground,pond,MOODS[stage.moodIndex].id);
  changed = false;
}
function updateOrder() {
  if (replay) return;
  rescan();
  const card = activeCard(), checks = card ? checklist(card,habitat.facts) : [];
  const next = checks.find(c => !c.ok);
  const n = saveState.stamps.length;
  $("order-count").textContent = story() ? (next ? n+"/6" : card ? "Stamp" : "6/6") : "2";
  $("order").classList.toggle("complete",!next);
  $("sender").textContent = story() ? "Fern" : "Shelf";
  $("coach").hidden = !card || (!saveState.guide && !!next);
  $("coach").textContent = next ? next.label + (next.need > 1 && next.item !== "log" ? " · "+next.count+"/"+next.need : "") : "Stamp your postcard";
  $("coach").onclick = next ? () => findItem(next.item) : showOrder;
  $("mood").textContent = ["Morning","Golden","Rain","Dusk"][stage.moodIndex];
  if (card && !n && !next && !photo && !relaxing && $("veil").hidden && !carry) stamp(card);
}
function findItem(id) {
  closeSheet();
  if (id === "mood") { chooseMood(); return; }
  if (id === "lily_pad" && !pond.cells.length) id = "water";
  if (id === "glowshrooms" && !bankTargets().length) {
    setTab("ground"); document.querySelector("[data-tool=soil]").click();
    toast("Pour a mound of soil above the water first"); return;
  }
  const groundItem = document.querySelector('[data-tool="'+id+'"]');
  setTab(groundItem ? "ground" : "props");
  const b = groundItem || document.querySelector('[data-prop="'+id+'"]');
  if (!b) return;
  if (groundItem) { b.click(); toast(id === "water" ? "Tap low ground once" : "Drag across the jar floor"); }
  b.scrollIntoView({block:"nearest",inline:"center"});
  b.animate([{background:"#ffd475"},{background:"#ffffff"}],{duration:900});
  if (!groundItem) {
    startCarry(id);
    showHint(carry.banks ? "Tap a gold dot on the bank" : PROPS[id].hang ? "Tap the rim" : "Tap to place · tray to cancel");
  }
}
function stamp(card) {
  if (replay || relaxing || photo || activeCard() !== card) return;
  rescan();
  if (checklist(card,habitat.facts).some(c => !c.ok)) return showOrder();
  const index = saveState.stamps.length;
  saveState.stamps.push(card.id);
  closeSheet();
  wildlife.celebrate(index);
  select(null);
  sfx.place("frog"); buzz(18);
  refreshTray();
  updateOrder();
  if (index === 5) saveState.portrait = snapshot();
  save();
  $("reward").hidden = false;
  $("reward").innerHTML = '<b>'+(index === 0 ? "Fern moved in!" : index === 5 ? "Woodland complete!" : card.title+" ✓")+
    '</b><span>New · '+card.gives.map(id=>PROPS[id].name).join(" + ")+'</span>';
  clearTimeout(rewardTimer);
  rewardTimer = setTimeout(() => { $("reward").hidden = true; },5200);
  $("reward").onclick = () => { $("reward").hidden = true; findItem(card.gives[0]); };
}
let rewardTimer;
function showOrder() {
  endCarry();
  if (!story()) return shelf();
  rescan();
  const card = activeCard();
  if (!card) return album();
  const checks = checklist(card,habitat.facts), next = checks.find(c => !c.ok);
  sheet("order", `<p class="eyebrow">Mossy Woodland · Letter ${saveState.stamps.length+1} of 6</p>
    <h2>${card.title}</h2><p class="card-text">${card.note} <em>— Fern</em></p>
    <ul class="checks">${checks.map(c=>`<li class="${c.ok?"ok":""}"><i></i>${c.label} ${c.need>1 && c.item !== "log"?Math.min(c.count,c.need)+"/"+c.need:""}</li>`).join("")}</ul>
    <p class="note">Gifts · ${card.gives.map(id=>PROPS[id].name).join(" and ")}</p>
    <button class="primary" id="claim">${next ? "Show me how" : "Stamp postcard"}</button>
    <button class="ghost" data-close>Keep building</button>
    <button class="text" id="guide">${saveState.guide ? "Skip hints" : "Show hints"}</button>`);
  $("claim").onclick = () => next ? findItem(next.item) : stamp(card);
  $("guide").onclick = () => { saveState.guide = !saveState.guide; closeSheet(); save(); updateOrder(); };
}
$("order").onclick = showOrder;
function album() {
  sheet("album",`<p class="eyebrow">Signed by Fern · 6 of 6</p><h2>Mossy Woodland</h2>
    <img class="print" alt="Fern’s finished jar" id="portrait">
    <p class="card-text">I followed your little light and found a home. Thank you for every stepping stone. — Fern</p>
    <button class="primary" id="moments">Revisit a memory</button>
    <button class="ghost" data-close>Keep building</button>`);
  $("portrait").src = saveState.portrait || snapshot();
  $("moments").onclick = () => {
    sheet("memories",'<h2>Fern’s letters</h2>'+cards.map((c,i)=>`<button class="ghost" data-index="${i}">${c.title}</button>`).join("")+'<button class="primary" data-close>Done</button>');
    for (const b of document.querySelectorAll("[data-index]")) b.onclick = () => {
      const i = Number(b.dataset.index);
      closeSheet();
      if (checklist(cards[i],habitat.facts).every(c=>c.ok)) wildlife.celebrate(i);
      else toast(cards[i].note);
    };
  };
}
function chooseMood() {
  sheet("mood",'<h2>Turn the dial</h2>'+MOODS.map((m,i)=>`<button class="${stage.moodIndex===i?"primary":"ghost"}" data-mood="${i}">${m.name}</button>`).join("")+'<button class="text" data-close>Back</button>');
  for (const b of document.querySelectorAll("[data-mood]")) b.onclick = () => {
    group++; push({k:"mood",v:Number(b.dataset.mood)}); closeSheet(); updateOrder();
  };
}
$("mood").onclick = chooseMood;

// ---------- Field Journal ----------
const notes = {
  // https://www.rhs.org.uk/biodiversity/ladybirds
  ladybird:"Many ladybirds eat tiny insects called aphids.",
  // https://edis.ifas.ufl.edu/publication/IN396
  snail:"A garden snail glides on one wide, muscular foot.",
  // https://www.wildlifetrusts.org/wildlife-explorer/invertebrates/moths/chimney-sweeper
  moth:"Some moths fly in daylight. The chimney sweeper loves sunshine.",
  // https://www.nps.gov/rlc/ogbfrec/synchronic-firefly-research-at-congaree.htm
  firefly:"Different kinds of fireflies have their own flashing rhythms.",
};
function snapshot() {
  stage.render();
  const cv = document.createElement("canvas");
  cv.width = 240; cv.height = 320;
  const scale = Math.min(cv.width/canvas.width,cv.height/canvas.height);
  const w = canvas.width*scale, h = canvas.height*scale;
  cv.getContext("2d").drawImage(canvas,(240-w)/2,(320-h)/2,w,h);
  return cv.toDataURL("image/webp",.78);
}
function recordVisitor() {
  const g = wildlife.guest;
  if (!g) return;
  const center = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  const [x,y] = screenOf(center);
  setRay(x,y);
  const solids = [...propMeshes(),ground.surface];
  if (wildlife.fern.visible) solids.push(wildlife.fern.children[0]);
  const blocker = raycaster.intersectObjects(solids,false)[0];
  if (x<10 || x>innerWidth-10 || y<10 || y>$("photobar").getBoundingClientRect().top ||
      (blocker && blocker.distance < stage.camera.position.distanceTo(center)-.04)) {
    toast("Move the guest into clear view"); return;
  }
  const id = wildlife.current.id;
  saveState.journal[id] = snapshot();
  save();
  toast("Journal updated · "+id);
}
function journal() {
  const pages = saveState.journal;
  sheet("journal",`<p class="eyebrow">Woodland · ${Object.keys(pages).length} of 4 photographed</p><h2>Field Journal</h2>
    <p class="note">Choose a guest, build its habitat, then save a photo.</p>
    ${visitors.map(v=>`<button class="entry" data-visit="${v.id}"><span>${pages[v.id]?'<img alt="">':"?"}</span><div><b>${v.id}</b><br>${pages[v.id]?notes[v.id]:v.hint}</div></button>`).join("")}
    <button class="primary" data-close>Back to jar</button>`);
  for (const b of document.querySelectorAll("[data-visit]")) {
    const id = b.dataset.visit, v = visitors.find(v => v.id === id);
    if (pages[id]) b.querySelector("img").src = pages[id];
    const watch = () => {
      if (wildlife.current === v) { closeSheet(); focusGuest(); return; }
      wildlife.hide(); wildlife.pin = id; wildlife.wait = 1;
      closeSheet(); toast(eligible(v,habitat.facts) ? "Watch for the "+id : v.hint);
    };
    b.onclick = () => {
      if (!pages[id]) return watch();
      sheet("page",`<p class="eyebrow">Field Journal · ${id}</p><img id="specimen" class="print" alt="${id}">
        <p class="card-text">${notes[id]}</p><p class="note">${v.hint}</p>
        <button class="primary" id="again">Photograph again</button>
        <button class="ghost" id="pages">All guests</button>`);
      $("specimen").src = pages[id];
      $("again").onclick = watch; $("pages").onclick = journal;
    };
  }
}
$("journal").onclick = journal;
let savedOrbit;
function focusGuest() {
  if (!wildlife.guest) return;
  const o = stage.orbit;
  savedOrbit ||= {...o,target:o.target.clone()};
  o.target.copy(wildlife.guest.position);
  o.pol = .82; o.dist = 4.2;
  $("photo").click();
}
$("visitor").onclick = focusGuest;
function restoreView() {
  if (savedOrbit) { Object.assign(stage.orbit,savedOrbit); savedOrbit = null; }
}


// ---------- sheets, toasts, hints ----------
function sheet(kind, html) {
  endCarry(); select(null);
  $("sheet").dataset.kind = kind;
  $("sheet").innerHTML = html;
  $("veil").hidden = false;
  $("sheet").querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeSheet));
}
function closeSheet() { $("veil").hidden = true; changed = true; }
$("veil").addEventListener("pointerdown", (e) => { if (e.target === $("veil")) closeSheet(); });
let toastTimer = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1600); }
function showHint(t) { $("hint").textContent = t; $("hint").hidden = !t; }
function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch { /* not allowed */ } }

function switchJar(slot) {
  if (!save()) return;
  cleared = null; saveState.slot = slot; log = saveState.jars[slot].log;
  redo = []; wildlife.reset(); $("reward").hidden = true;
  rebuild(); closeSheet(); setTab("ground"); updateOrder(); save(); return true;
}
function shelf() {
  saveState.jars[saveState.slot].image = snapshot();
  save();
  sheet("shelf",`<p class="eyebrow">Little Jar Worlds</p><h2>Your shelf</h2><div class="shelf">
    ${["Mossy Woodland","Free Build"].map((name,i)=>`<button class="jar" data-slot="${i}"><img alt=""><b>${name}</b><small>${i ? "Your own design" : saveState.stamps.length+" of 6 stamped"}</small></button>`).join("")}</div>
    <p class="note">Both jars keep their own builds. Gifts travel with you.</p>
    <button class="primary" data-close>Back</button>`);
  for (const b of document.querySelectorAll("[data-slot]")) {
    const i = Number(b.dataset.slot);
    const image = saveState.jars[i].image;
    if (image) b.querySelector("img").src = image;
    else b.querySelector("img").replaceWith("＋");
    b.onclick = () => switchJar(i);
  }
}
function stopRelax() {
  relaxing = false;
  document.body.classList.remove("relax");
  stage.resize();
}
$("mist").onclick = () => {
  const plants = [...props.values()].filter(p=>p.rec.mists);
  if (!plants.length) return toast("Plant something first");
  const time = growthTime();
  let helped = 0;
  for (const {rec,obj} of plants) {
    const old = rec.mists.join();
    growth(rec,time,true);
    if (old !== rec.mists.join()) { helped++; pop(obj); }
  }
  lastGrowth = 0;
  for (const animation of $("beads").getAnimations()) animation.cancel();
  $("beads").animate([{opacity:0},{opacity:.75,offset:.01},{opacity:0}],120000);
  sfx.place("leaf"); save();
  toast(helped ? "Mist · 30 minutes closer to growing" : "All watered for this stage");
};
$("menu").onclick = () => {
  sheet("menu",`<h2>Little Jar Worlds</h2>
    <button class="primary" id="shelf">Your shelf</button>
    <button class="ghost" id="relax">Relax · tap to return</button>
    <button class="ghost" id="growth">Plant as ${saveState.sprout?"sprouts":"grown plants"}</button>
    <button class="ghost" id="m-help">How to play</button>
    <button class="ghost" id="m-sound">Sound · ${sfx.muted?"off":"on"}</button>
    <button class="ghost" id="m-quality">Graphics · ${stage.post?"best":"fast"}</button>
    <button class="ghost danger" id="m-new">Empty this jar</button>
    <button class="text" data-close>Close</button>`);
  $("shelf").onclick = shelf;
  $("relax").onclick = () => {
    closeSheet(); relaxing = true; document.body.classList.add("relax"); stage.resize();
  };
  $("growth").onclick = () => { saveState.sprout = !saveState.sprout; save(); $("menu").click(); };
  $("m-help").onclick = help;
  $("m-sound").onclick = () => { saveState.muted = !sfx.muted; sfx.setMuted(saveState.muted); save(); $("menu").click(); };
  $("m-quality").onclick = () => { stage.setPost(!stage.post); $("menu").click(); };
  $("m-new").onclick = () => {
    sheet("confirm",'<h2>Empty this jar?</h2><p class="card-text">Your stamps, journal and gifts are safe. Undo restores the build until your next edit or reload.</p><button class="ghost danger" id="c-yes">Empty the jar</button><button class="primary" data-close>Keep my jar</button>');
    $("c-yes").onclick = () => { cleared = log; log = []; redo = []; rebuild(); save(); closeSheet(); updateOrder(); };
  };
};

function help() {

  sheet("help", `<p class="eyebrow">How to play</p><h2>Build a tiny world</h2>
    <ul class="howto"><li><b>Ground:</b> pick sand, pebbles, soil or moss, then drag inside the jar to pour. Layers show through the glass.</li>
    <li><b>Things:</b> drag a thing into the jar. Small things snap onto stumps, logs, benches and books. Vines and hanging lanterns snap to the rim.</li>
    <li><b>Tap</b> a lantern to switch it, tap Fern to say hello. Drag a thing to move it, or onto the bin to remove it.</li>
    <li><b>Turn the dial</b> on the desk for morning, golden hour, rain or fireflies.</li>
    <li>Tap Water once in a hollow. Scoop drains connected water first. Build up soil to make a dry bank.</li>
    <li>Drag around the jar to look around; pinch to zoom.</li></ul>
    <button class="primary" data-close>Start building</button>`);
}

// ---------- timelapse replay ----------
function startReplay() {
  if (replay || photo || relaxing) return;
  if (!log.length) { toast("Build something first"); return; }
  endCarry(); select(null); closeSheet();
  const weights = log.map((e) => (e.k === "pour" ? 0.12 : e.k === "mood" ? 3 : 1.4));
  const total = weights.reduce((a, b) => a + b, 0);
  replay = { i: 0, t: 0, dur: 10, acc: 0, weights, total, az0: stage.orbit.az, end: 0 };
  replay.clock = growthTime();
  document.body.classList.add("replaying");
  stage.resize();
  wildlife.reset(); resetWorld(); ground.update(true);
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
  stage.orbit.az = az; updateOrder();
}
$("replay").onclick = startReplay;

// ---------- photo mode ----------
$("photo").onclick = () => { endCarry(); photo = true; select(null); document.body.classList.add("photo"); stage.resize(); $("blur").value = String(stage.blur); $("blur").parentElement.hidden = !stage.post; };
$("photo-done").onclick = () => { photo = false; restoreView(); document.body.classList.remove("photo"); stage.resize(); };
$("blur").oninput = () => { stage.blur = Number($("blur").value); };
$("photo-save").onclick = () => {
  stage.render();
  recordVisitor();
  canvas.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = "little-jar-world.png"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    if (!wildlife.guest) toast("Photo saved");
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
  if (relaxing) stage.orbit.az += dt*.045;
  if (!replay && changed && !carry && mode !== "pour") updateOrder();
  const ageTime = replay ? replay.clock : growthTime();
  const grow = ageTime - lastGrowth >= 1000 || !lastGrowth;
  if (grow) lastGrowth = ageTime;
  pond.animate(dt, stage.mood.rain > .5);
  // props follow the ground; residents breathe and hop; lamps
  const t = stage.time, lamps = [];
  for (const { rec, obj } of props.values()) {
    const def = PROPS[rec.t];
    if (rec.p == null) {
      obj.position.y = ground.heightAt(rec.x, rec.z) - 0.012; // settle into the ground a little
      if (def.tags.includes("float") && pond.at(rec.x, rec.z)) obj.position.y = pond.at(rec.x,rec.z) + .004*Math.sin(t*2+rec.id);
      if (def.align) { ground.normalAt(rec.x, rec.z, tmpV); obj.quaternion.setFromUnitVectors(upV, tmpV).multiply(tmpQ.setFromAxisAngle(upV, rec.r)); }
    }
    if (rec.mists && (grow || rec.stage == null)) {
      rec.stage = growth(rec,ageTime);
      setGrowth(obj,rec.t,rec.stage,rec.sc);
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
  if (!replay && habitat) {
    wildlife.resident(dt,habitat,story() && saveState.stamps.length > 0 && !habitat.of("frog").length);
    wildlife.update(dt,habitat,saveState.journal,photo || relaxing || !$("veil").hidden || !!carry || !!mode || document.hidden,
      id => { toast("A "+id+" stopped by!"); sfx.chime(); });
    $("visitor").hidden = !wildlife.guest;
    if (wildlife.guest) $("visitor").textContent = "Photograph "+wildlife.current.id;
  }
  lamps.sort((a, b) => a.pos.distanceToSquared(stage.orbit.target) - b.pos.distanceToSquared(stage.orbit.target));
  stage.setLamps(lamps);
  sfx.rain(stage.mood.rain);
  stage.update(dt);
  GROUND_U.uWet.value = stage.mood.rain; stage.beamU.floorY.value = FLOOR + ground.maxHeight() + 0.12; PROP_UNIFORMS.uTime.value = stage.time; PROP_UNIFORMS.uSunView.value.copy(stage.sunViewDir); PROP_UNIFORMS.uSunCol.value.copy(stage.sun.color).multiplyScalar(Math.min(1.2, stage.sun.intensity / 3));
  stage.render();
  if (!replay) placeSelbar();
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
load();
buildTray();
setTab("ground");
updateOrder();
requestAnimationFrame(frame);

// for dev scripts
window.__ljw = { stage, ground, props, get log() { return log; }, set log(v) { log = v; }, push, rebuild, apply, perf, startReplay, PROPS, nextId: () => nextId, groupUp: () => ++group, orderState: () => checklist(cards[0], habitat.facts).map(c => c.ok),
  get habitat() { return habitat; }, saveState, wildlife, pond, updateOrder, stopReplay,
  clock(hours) { clockOffset += hours * 3600000; lastGrowth = 0; } };
