import {seeds,conditions} from "./seed-post.js";
import {postOffice} from "./post-office.js";
import {edge} from "./post-scene.js";
import {pages as rainPages,complete as rainComplete,sketch,trail,spot,rainScene} from "./rain.js";
import {printStore,printFrame,pair} from "./keepsake.js";
import {angle,events,fresh,level as wallLevel,names,settleGlass,stages,surveyWall,tend} from "./living.js";
import {mountCloth,tweezers} from "./care.js";
import {glassArt} from "./glass-art.js";
import {gardenPacing} from "./pacing.js";
import { accessFor } from "./access.js";
import { ids as homeIds } from "./habitats.js";
import {unfurl,flowerFrame,spray} from "./flourish.js";
import {flourishes} from "./moments.js";
import {colony,neighbours,patches,plate,broodStage,broodNames,broodNext,syncBrood} from "./neighbours.js";
import {paintContact,shadeFloor} from "./contact.js";
import {checkpoint,restoreTerrain,discardCache,isTerrain} from "./checkpoints.js";
import {studio,seasons,weather,trims,printAlbum} from "./studio.js";
import {company,moments} from "./company.js";
import {portrait} from "./portrait.js";
// Construction is replayed from per-jar events. Rewards, photos and growth
// live outside the timeline, so editing and replay cannot grant them twice.
import { fieldActors, section } from "./field.js";
import { studies, evidence, observe, notes as challenges, phase, phases, nurseryStep } from "./studies.js";
import { understory } from "./understory.js";
import { workbench } from "./workbench.js";
import { liveShelf } from "./shelf.js";
import { dress, shapes, floorFor } from "./vessels.js";
import { Pond } from "./pond.js";
import {families,grazerTarget,sources,settle,nurseryScene,sightings} from "./cycles.js";
import { Wildlife,animal } from "./wildlife.js";
import {newPatch,spreads,climbingVines} from "./propagation.js";
import {gardens,homeOf,migrateHomes,shapeFor,moodFor} from "./habitats.js";
import { worlds, catalogue, inspect, chapterChecks, guests as visitors } from "./chapters.js";
import { collect, level, ranks, finishes, specimens } from "./naturalist.js";
import { advancePlants, plantHours, cards, survey, checklist as woodlandChecks, growth, nextGrowthAt, eligible } from "./woodland.js";
import * as THREE from "./vendor/three.module.min.js";
import { configureFloor, Ground, GROUND_U, MATERIALS, MAT_IDS, R, FLOOR } from "./ground.js";
import { PROPS, PROP_IDS, PROP_UNIFORMS, buildProp, patternLeaves, setGrowth, setPropLight } from "./props.js";
import { Stage, MOODS, JAR, rimSockets } from "./scene.js";
import * as sfx from "./audio.js";

const swatches = [["Original","#fff"],["Honey","#ffdc9c"],["Sage","#b8e4c8"],["Rose","#ffbbc5"]];
function tint(obj,index) {
  const mesh=obj.children[0];
  mesh.userData.base ||= mesh.material;
  const original=mesh.userData.base;
  original.userData.tones ||= [];
  if (!index) {mesh.material=original;return;}
  if (!original.userData.tones[index]) {
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:original.roughness,color:swatches[index][1]});
    m.onBeforeCompile=original.onBeforeCompile;
    m.customProgramCacheKey=original.customProgramCacheKey;
    original.userData.tones[index]=m;
  }
  mesh.material=original.userData.tones[index];
}
const native = window.JarNative === true;
let temporaryReview=false, full = !native, nativeSave = null, suspended = false, appVersion = "";
const post = (type,data) => window.ReactNativeWebView?.postMessage(JSON.stringify({type,data}));
const SAVE_KEY = "ljw_v3";
const SIZES = [0.8, 1, 1.25];
const $ = (id) => document.getElementById(id);
const canvas = $("view");
// Graphics belong to this device, independent of the player’s garden save.
const graphicsKey="ljw_graphics_v1";
const qualityParam=new URLSearchParams(location.search).get("q");
const fixedQuality=qualityParam==="high"||qualityParam==="low";
const phone=native && /iPhone|iPod/.test(navigator.userAgent);
let graphics=null;
if(!fixedQuality&&!temporaryReview){
  try{graphics=localStorage.getItem(graphicsKey);}catch{}
}
let initialPost;
if(graphics==="best")initialPost=true;
else if(graphics==="fast" || (phone && !fixedQuality))initialPost=false;
const stage=new Stage(canvas,initialPost);
function chooseGraphics(on){
  stage.setPost(on);
  autoDropped=true;
  if(!fixedQuality&&!temporaryReview){
    try{localStorage.setItem(graphicsKey,on?"best":"fast");}catch{}
  }
}
const field=fieldActors(stage);
const tinyActors=colony(THREE,stage.scene);
const effects=flourishes(stage.scene);
const decorate=studio(stage);
const acting=company(stage);
let guidedTip,failures=0,guidedStep,fieldSelection,surveyNow, here, watching, due=0;
const scatter=understory(stage.scene);
const tools=workbench(stage.scene);
let ground = new Ground();
stage.scene.add(ground.group);
const jarRoot = new THREE.Group();
stage.scene.add(jarRoot);
let RIM = rimSockets();
let pond = new Pond(ground);
const wildlife = new Wildlife(stage, ground, pond);
const cascade=spray(THREE,stage.scene);
const runners=climbingVines(THREE,stage.scene);
let refreshRunners=true;
import {habitatFor,settleFrog,tidy,frogs,matches,jobs,waterPiece} from "./pond-life.js";
import {pondActors} from "./pond-art.js";
import {pondBook} from "./pond-book.js";
const actors=pondActors(THREE,stage.scene,id=>props.get(id)?.obj);
let pool;
const drawNursery=nurseryScene(THREE,stage.scene,animal);
wildlife.lampPosition = r => props.get(r.id).obj.getWorldPosition(new THREE.Vector3());

// ---------- moss shells over the ground surface ----------
const floors=new Map([[false,{ground,pond}]]);
buildFloor();
function buildFloor(){
const radius=R;
ground.buildDetail(stage.quality === "high");
const SHELLS = stage.quality === "high" ? 12 : 5;
for (let k = 1; k <= SHELLS; k++) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const u = { value: k / SHELLS };
  m.customProgramCacheKey = () => "moss-shell"+radius;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.shell = u;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float moss; varying float vMoss; varying vec3 vWp; uniform float shell;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMoss = moss; vec3 wq = (modelMatrix * vec4(transformed, 1.0)).xyz; float clv = 0.55 + 0.9 * fract(sin(dot(floor(wq.xz * 18.0), vec2(12.9898, 78.233))) * 43758.5453) * 0.5;\ntransformed += objectNormal * shell * 0.02 * moss * clv * smoothstep(" + radius.toFixed(3) + ", " + (radius - 0.05).toFixed(3) + ", length(position.xz)); // flat at the glass so the layer band meets it\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vMoss; varying vec3 vWp; uniform float shell;\nfloat mh(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }")
      .replace("#include <color_fragment>", "#include <color_fragment>\nvec2 cq = vWp.xz * 18.0; vec2 ci = floor(cq), cf = fract(cq); cf = cf * cf * (3.0 - 2.0 * cf);\nfloat clump = mix(mix(mh(ci), mh(ci + vec2(1, 0)), cf.x), mix(mh(ci + vec2(0, 1)), mh(ci + vec2(1, 1)), cf.x), cf.y);\nfloat n = mh(vWp.xz * 340.0);\nif (vMoss < 0.5 || n < shell * (0.7 + 0.35 * (1.0 - clump))) discard;\ndiffuseColor.rgb *= mix(vec3(0.85, 0.95, 0.75), vec3(1.12, 1.08, 0.72), clump) * (0.5 + 0.8 * shell);");
    shadeFloor(sh,"vWp");
  };
  const mesh = new THREE.Mesh(ground.mossGeo, m);
  ground.shells.push(mesh);
  mesh.receiveShadow = true;
  mesh.userData.noPick = true;
  ground.group.add(mesh);
}

}
function profile(wide){
  if(!!stage.wide===wide)return;
  stage.wide=wide;
  configureFloor(wide);
  ground.group.removeFromParent();
  if(!floors.has(wide)){
    ground=new Ground();pond=new Pond(ground);buildFloor();
    floors.set(wide,{ground,pond});
  }else ({ground,pond}=floors.get(wide));
  stage.scene.add(ground.group);
  Object.assign(wildlife,{ground,pond});
  const scale=wide?1.3:1;
  for(const m of [stage.jarFront,stage.jarBack,stage.foot])m.scale.set(scale,1,scale);
  RIM=rimSockets().map(v=>v.set(v.x*scale,v.y,v.z*scale));
  stage.orbit.dist=wide?9.35:7.4;stage.orbit.target.set(0,1.05,0);
}
// ---------- state ----------
let cleared, log = [];          // every event, in order
let group = 0;         // undo groups
let nextId = 1;
const props = new Map(); // id -> { rec, obj }
let saveState = {
  v: 2, jars: [{log: []}, {log: []}], slot: 0, stamps: [], journal: {},
  guide: true, sprout: false, clock: 0, muted: false, nature: "Soft",
};
let contactDirty=true;
let habitat, changed = true, redo = [], relaxing = false;
let clockOffset = 0, lastGrowth = 0;
const growthTime = () => Math.max(saveState.clock, Date.now() + clockOffset);
const slotType = () => homeOf(jar(),saveState.slot);
const world = () => worlds[slotType()];
const jar = () => saveState.jars[saveState.slot];
const story = () => !!world().resident;
const activeCard = () => world().cards[jar().stamps.length];
const available = () => !full ? catalogue(0,saveState.jars,false,saveState.post) : catalogue(slotType(),saveState.jars,saveState.allPieces,saveState.post,true);
const checklist = (card,facts) => card.goals ? chapterChecks(card,facts) : woodlandChecks(card,facts);
const access = options => accessFor({...options,full});
const slotAccess = i => access({home:saveState.jars[i].worldId,extra:i>1 && saveState.jars[i].worldId==="build"});
const homeAccess = i => access({home:homeIds[i]});
const visitorAccess = v => access({visitor:v.id,goal:v.base&&!saveState.journal[v.base]?"Photograph the "+v.base+" first":""});
const guestName = v => v.name || v.id[0].toUpperCase()+v.id.slice(1);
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
  obj.userData.form=rec.form;
  tint(obj,rec.tone);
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
  if(["wild","add","move","del","size","rot"].includes(ev.k))contactDirty=true;
  changed = true;
  switch (ev.k) {
    case "banks": pond.crossing(ev.x,ev.z); break;
    case "water":
      pond.fill(ev.x,ev.z,ev.drain);
      if (live) pond.ripple(ev.x,ev.z);
      break;
    case "pour": ground.pour(ev.x, ev.z, ev.m, 1); if (pond.cells.length) pond.refresh(); break;
    case "tone": {
      const p=props.get(ev.id);
      if(p) {p.rec.tone=ev.tone; tint(p.obj,ev.tone);}
      break;
    }
    case "bloom": {
      const p=props.get(ev.id);
      if(p){p.obj.userData.form=p.rec.form=ev.form;p.rec.stage=null;}
      break;
    }
    case "add": {
      const def = PROPS[ev.t];
      const rec = { nickname:ev.nickname, form:ev.form, cutting:ev.cutting, rainOrigin:ev.rainOrigin, sun:ev.mists ? (ev.sun ||= []) : undefined, hours:ev.hours, family:ev.family, parentPattern:ev.parentPattern, parent:ev.parent, pattern:ev.pattern, tone: ev.tone || 0, isLight:!!def.light, planted: ev.planted, sprout: ev.sprout, mists: ev.mists, id: ev.id, t: ev.t, p: ev.p ?? null, s: ev.s ?? 0, x: ev.x ?? 0, z: ev.z ?? 0, r: ev.r ?? 0, sc: ev.sc ?? 1, on: !!def.light };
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
    case "wild": {
      const p=props.get(ev.id);
      if(p){p.rec.wild=ev.on;p.rec.stage=null;}
      break;
    }
    case "size": { const p = props.get(ev.id); if (p) { p.rec.sc = ev.sc; attach(p.rec, p.obj); } break; }
    case "del": removeProp(ev.id); break;
    case "tap": {
      const p = props.get(ev.id);
      if (!p) break;
      const r = p.rec;
      r.on = !r.on;
      if (r.t === "bell") {
        r.rang = true;
        if (ev.closing) r.lastBell = true;
      }
      if (r.t === "chime" && stage.moodIndex === 2) r.chimed = true;
      if (r.t === "coffee") r.poured = true;
      if (live && !saveState.reduced) pop(p.obj);
      break;
    }
    case "globe": {
      const p=props.get(ev.id);
      if(p && adjustable(p.rec.t) && Number.isInteger(ev.v) && globes[ev.v]){
        p.rec.globe=ev.v;
        p.obj.userData.glowMat?.emissive.set(globeColors[ev.v]||PROPS[p.rec.t].light.color);
      }
      break;
    }
    case "mood": stage.setMood(ev.v, !live && !replay); if (live || replay) sfx.chime(); break;
  }
}
function push(ev) {
  redo = []; cleared = null;
  if (ev.k==="add") {
    saveState.recent=[ev.t,...(saveState.recent||[]).filter(t=>t!==ev.t)].slice(0,8);
  }
  if (ev.k === "add" && PROPS[ev.t].tags.includes("plant")) {
    ev.family ||= newFamily();
    ev.pattern ||= "Speckle";
    ev.hours=jar().source===3&&pond.cells.length&&["lily_pad","lotus","reed","rush","cattail","papyrus","waterbloom"].includes(ev.t)?2:plantHours(ev.t); ev.sun=[];
    ev.planted = growthTime(); ev.sprout = !!ev.cutting || saveState.sprout; ev.mists = [0,0];
  }
  if(["pour","add","water"].includes(ev.k) && (!log.length||log.every(e=>e.k==="mood")))ev.started=growthTime();
  ev.g = group;
  log.push(ev);
  apply(ev, true);
  dirtySave();
}

function resetWorld() {
  contactDirty=true;
  acting.stop();
  for (const id of [...props.keys()]) { const p = props.get(id); if (p) p.obj.removeFromParent(); }
  props.clear();scatter(ground,pond,props,{plain:true});
  profile(!!jar().wide);
  ground.reset(); pond.clear(); changed = true;
  const shape=jar().wide?0:story()?shapeFor(slotType()):(jar().shape||0);
  dress(stage,shape);
  GROUND_U.uFloor.value = floorFor(shape);
  stage.setMood(moodFor(slotType()), true);
  nextId = 1;
  select(null);
}
function rebuild() {
  resetWorld();
  const end=restoreTerrain(jar(),log,ground,pond);
  for (let i=0;i<log.length;i++)if(i>=end||!isTerrain(log[i]))apply(log[i],false);
  ground.update(true);
  group = log.length ? log[log.length - 1].g + 1 : 0;
}

// ---------- save ----------
let saveTimer = 0, unreadable = false, preserveLocal=false;
function dirtySave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); }
let pendingPin, retryRequested=false;
function confirmSave(revision,ok){
  if(temporaryReview || unreadable || revision!==saveState.savedAt)return;
  $("retry").hidden=ok;
  if(!ok){
    $("retry").textContent="Save delayed · retry";
    return;
  }
  if(pendingPin){
    const finish=pendingPin;
    pendingPin=null;
    finish();
  }else if(retryRequested)toast("Jar saved");
  retryRequested=false;
}
function save() {
  clearTimeout(saveTimer);
  if (unreadable) {
    $("retry").textContent = "Save unreadable · reload to retry";
    $("retry").hidden = false;
    return false;
  }
  saveState.jars[saveState.slot].log = log;
  // Persist the final wet/dry transition even when leaving before the next frame.
  if(!replay&&changed&&habitat&&!carry&&mode!=="pour"){
    ground.update();
    const fresh=inspect(survey(props,ground,pond,MOODS[stage.moodIndex].id),props,pond,jar().recipes);
    syncPool(fresh);
    leafWalk(jar(),fresh,ground,pond,walkTarget??selected);
  }
  if(!replay)jar().terrain=log.length?pond.miniature():null;
  saveState.clock = growthTime();
  if(!replay && jar().shrimpBrood){
    syncBrood(jar().shrimpBrood,pond.cells.some(q=>ground.topMaterialAt(q.x,q.z)==="mud"),saveState.clock);
  }
  const priorFinds=saveState.naturalist?.finds.length;
  if(!replay)collect(saveState,props.values(),r=>growth(r,saveState.clock)===2,
    cycle=>phase(cycle.start,saveState.clock)===3);
  if(priorFinds!=null&&saveState.naturalist.finds.length>priorFinds){
    saveState.newFind=saveState.naturalist.finds.at(-1);
    if(!saveState.reduced)$("home").animate([{transform:"scale(1)"},{transform:"scale(1.12)"},{transform:"scale(1)"}],{duration:550});
  }
  try {
    saveState.savedAt=Math.max(Date.now(),(saveState.savedAt||0)+1);
    if(temporaryReview)return true;
    if(native) post("save",saveState);
    // The old value survives a failed setItem. Retry without rebuildable
    // previews only. Signed pictures, observations and edits stay intact.
    try { if(!preserveLocal)localStorage.setItem(SAVE_KEY, JSON.stringify(saveState)); }
    catch(error){
      if(!native){
        if(error.name!=="QuotaExceededError")throw error;
        discardCache();
        const jars=saveState.jars.map(({terrain,image,...data})=>data);
        localStorage.setItem(SAVE_KEY,JSON.stringify({...saveState,jars}));
      }
    }
    if(!replay)checkpoint(jar(),ground,pond);
    if(!native)confirmSave(saveState.savedAt,true);
    return true;
  } catch {
    $("retry").hidden = false;
    return false;
  }
}
$("retry").onclick = () => { if (unreadable) location.reload(); else {retryRequested=true;save();} };
window.addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => {
  syncAudio();
  if (document.hidden) { if(jar().cleanup)jar().cleanup.away=true;pauseTools();endPour(); save(); }
  else { lastGrowth = 0; }
});
function load() {
  try {
    const valid=s=>[2,3].includes(s?.v) && Number.isInteger(s.slot) &&
      Array.isArray(s.jars) && s.jars[s.slot] && s.jars.length>=2 &&
      s.jars.every(j=>Array.isArray(j?.log) && j.log.every(e=>typeof e?.k==="string" &&
        (e.k!=="add" || Object.hasOwn(PROPS,e.t)))) && Array.isArray(s.stamps) &&
      (s.savedAt==null || Number.isSafeInteger(s.savedAt));
    let raw,local;
    if(!temporaryReview){
      try{
        raw=localStorage.getItem(SAVE_KEY)??localStorage.getItem("ljw_v2");
        if(raw!=null)local=JSON.parse(raw);
      }catch(error){if(!valid(nativeSave))throw error;}
    }
    const best=[nativeSave,local].filter(valid).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0];
    if(best){
      if(raw!=null&&!valid(local)){
        try{localStorage.setItem(SAVE_KEY+"_unreadable",raw);}
        catch{ // A healthy native shelf can still open. Preserve the bad local bytes.
          preserveLocal=true;
        }
      }
      saveState=best;
    }else if(raw!=null||nativeSave!=null){
      unreadable=true;
    }else{
      const old = !native && JSON.parse(localStorage.getItem("ljw_proto_v1") || "null");
      if (old?.v === 1 && Array.isArray(old.log)) {
        saveState.jars[0].log = old.log;
        if (old.done) saveState.stamps.push(cards[0].id);
      }
    }
  } catch { unreadable = true; }
  if(unreadable){
    if(native)post("unreadable");
    else {
      sheet("recovery",'<h2>Your jars could not be read</h2><p>Your original save is untouched. Check storage space and try again.</p><button class="primary" id="reload-save">Try again</button>');
      $("reload-save").onclick=()=>location.reload();
    }
    return;
  }
  // Early saves could omit the monotonic clock. NaN here selects a
  // non-existent sculpt stage and prevents the next animation frame.
  if(!Number.isFinite(saveState.clock))saveState.clock=0;
  migrateHomes(saveState.jars);
  saveState.jars[0].stamps = saveState.stamps;
  if (saveState.portrait) {
    saveState.jars[0].portrait = saveState.portrait;
    delete saveState.portrait;
  }
  for (const item of saveState.jars) {
    item.stamps ||= [];
    item.recipes ||= [];
    for(const ev of item.log)if(ev.k==="add"&&PROPS[ev.t]?.tags.includes("plant")){
      if(!Number.isFinite(ev.planted))ev.planted=growthTime();
      if(!Array.isArray(ev.mists)||ev.mists.length!==2||!ev.mists.every(Number.isFinite))ev.mists=[0,0];
      if(!Array.isArray(ev.sun))ev.sun=[];
      ev.family ||= newFamily();
    }
  }
  if(slotAccess(saveState.slot).kind==="paid") saveState.slot=0;
  saveState.v = 3;
  saveState.journal ||= {};
  saveState.reduced ??= matchMedia("(prefers-reduced-motion: reduce)").matches;
  log = jar().log;

  syncAudio();
  rebuild();applyView(jar());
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
function descendants(id, set = new Set()) {
  if(set.has(id))return set;
  set.add(id);
  for(const c of children(id))descendants(c.rec.id,set);
  return set;
}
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
  if (def.small && !carry?.floorOnly) {
    // Free socket dots are also forgiving touch targets above the mesh.
    const excluded = movingId ? descendants(movingId) : new Set();
    let closest, distance=carry?.station?58:22;
    for (const {rec,obj} of props.values()) {
      if(rec.t==="halfpot"&&!def.tags.includes("plant"))continue;
      if (excluded.has(rec.id) || (carry?.station && rec.t!==carry.station)) continue;
      obj.userData.sockets.forEach((socket,i)=>{
        if (socketTaken(rec.id,i,movingId)) return;
        const world=obj.localToWorld(socket.clone()), [x,y]=screenOf(world);
        const d=Math.hypot(cx-x,cy-y);
        if(d<distance) { distance=d; closest={ok:true,p:rec.id,s:i,world,snapped:true}; }
      });
    }
    if(closest) return closest;
    if(carry?.station)return {ok:false,hint:"Tap a free dot on the "+PROPS[carry.station].name+". Move another piece if all spots are taken."};
    const ex = movingId ? descendants(movingId) : null;
    const hit = raycaster.intersectObjects(propMeshes(ex), false)[0];
    if (hit && (props.get(hit.object.userData.pid)?.rec.t!=="halfpot"||def.tags.includes("plant"))) {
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
  if (carry?.banks || carry?.spans) {
    let closest, distance = 48;
    for (const world of carry.banks || carry.spans) {
      const [sx,sy] = screenOf(world);
      const d = Math.hypot(sx-cx,sy-cy);
      if (d < distance) { closest = world; distance = d; }
    }
    if (closest) {
      if (carry.spans) carry.rot=closest.turn;
      return {ok:true,p:null,x:round3(closest.x),z:round3(closest.z),world:closest,snapped:true};
    }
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
  if(def===PROPS.bridge && activeCard()?.id==="cross"){
    const dx=.255*carry.sc*Math.cos(carry.rot),dz=-.255*carry.sc*Math.sin(carry.rot);
    const hint=!water?"Centre needs water":pond.at(x-dx,z+dz)?"Left foot is wet":pond.at(x+dx,z-dz)?"Right foot is wet":"";
    if(hint)return {ok:false,world,hint};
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
// Find a real span, including diagonal crossings. Store the chosen turn
// in the normal add event so replay never needs to solve it again.
function bridgeTargets() {
  const spans=[];
  for (const p of pond.cells) {
    if (Math.hypot(p.x,p.z)>R-.29 || spans.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.16)) continue;
    const x=round3(p.x),z=round3(p.z);
    for (let i=0;i<4;i++) {
      const r=round3(i*Math.PI/4),dx=.255*Math.cos(r),dz=-.255*Math.sin(r);
      if (!pond.at(x-dx,z+dz) && !pond.at(x+dx,z-dz)) {
        const mid=new THREE.Vector3(x,p.y,z);
        mid.turn=r; spans.push(mid); break;
      }
    }
  }
  return spans;
}
function showTargets(type,hints) {
  const def = PROPS[type];
  markers.count = 0;
  const mark = pos => {
    if (markers.count < 128) markers.setMatrixAt(markers.count++,new THREE.Matrix4().makeTranslation(pos.x,pos.y+.035,pos.z));
  };
  if(hints){carry.banks=hints;hints.forEach(mark);markers.instanceMatrix.needsUpdate=true;return}
  if (def.hang) RIM.forEach((v,i)=>{ if (!socketTaken("jar",i,carry.id)) mark(v); });
  if (def.small && !carry.floorOnly) for (const {rec,obj} of props.values()) {
    if (rec.t==="halfpot"&&!def.tags.includes("plant"))continue;
    if (rec.id !== carry.id && (!carry.station||rec.t===carry.station)) obj.userData.sockets.forEach((v,i)=>{
      if (!socketTaken(rec.id,i,carry.id)) mark(obj.localToWorld(v.clone()));
    });
  }
  if (type === "bridge" && !carry.id && activeCard()?.id==="cross") {
    carry.spans=bridgeTargets();
    carry.spans.forEach(p=>{
      mark(p);
      for(const side of [-1,1])mark(wildlife.point(p.x+side*.255*Math.cos(p.turn),p.z-side*.255*Math.sin(p.turn)));
    });
  }
  const which=frogs.findIndex(f=>f[1]===type);
  if(which>0&&pool?.host){
    const wet=waterPiece(which);
    const candidates=wet?pond.cells:bankTargets(),shown=[];
    for(const {x,z} of candidates){
      if(Math.hypot(x,z)>R-def.radius||!matches(pond,pool.basin,which,x,z)||shown.some(v=>Math.hypot(x-v.x,z-v.z)<.17))continue;
      shown.push({x,z});mark(wildlife.point(x,z));
    }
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
  endRemove();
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
  const which=frogs.findIndex(f=>f[1]===carry.type);
  if(which>0&&res.ok){
    showHint(matches(pond,pool?.basin,which,res.x,res.z)?frogs[which][0]+" · habitat ready":waterPiece(which)?"Use the nursery pool":"Set on dry land touching the pool");
    return;
  }
  const seed=seeds.get(carry.type);
  if(res.ok&&seed){
    const forms=conditions(seed,res,[...props.values()].map(p=>p.rec),ground,pond);
    showHint(seed.forms.filter((_,i)=>forms[i]).join(" or ")||"Bud · see Seed Post for tips");
  }else showHint(res.ok ? "" : res.hint || "");
}
function dropCarry(cx, cy) {
  if (!carry) return;
  const overBin = document.elementFromPoint(cx, cy)?.closest("#bin");
  const res = carry.place;
  if(res && !res.ok && res.hint && !overBin){
    toast(res.hint);
    if(saveState.guide&&activeCard()&&++failures>=2){
      // Keep a usable example under the next tap. A preview never edits
      // the construction log or records a habitat observation.
      const example=carry.spans?.[0]||carry.banks?.[0]||
        (PROPS[carry.type].hang?RIM.find((_,i)=>!socketTaken("jar",i,carry.id)):null);
      const pool=pond.cells.find(p=>Math.hypot(p.x,p.z)<R-.16);
      let target=example;
      if(!target&&PROPS[carry.type].tags.includes("float")&&pool)target=new THREE.Vector3(pool.x,pool.y,pool.z);
      if(!target&&carry.station)for(const host of habitat.of(carry.station)){
        const obj=props.get(host.id).obj;
        const sock=obj.userData.sockets.find((_,i)=>!socketTaken(host.id,i));
        if(sock){target=obj.localToWorld(sock.clone());break;}
      }
      if(target&&!carry.id){
        carry.fromTray=false;moveCarry(...screenOf(target));showHint("Tap the example to place it");return;
      }
    }
  }else if(res?.ok)failures=0;
  group++;
  if (overBin && carry.id) { const id=carry.id;endCarry();requestRemoval(id);return; }
  else if (overBin || !res || !res.ok) { if (carry.id) props.get(carry.id).obj.visible = true; }
  else if (carry.id) push({ k: "move", id: carry.id, p: res.p, s: res.s, x: res.x, z: res.z });
  else {
    const ev = { ...carry.lineage, k: "add", id: nextId, t: carry.type, r: carry.rot, sc: carry.sc, tone:carry.tone, cutting: carry.cutting };
    if (res.p != null) { ev.p = res.p; ev.s = res.s; } else { ev.x = res.x; ev.z = res.z; }
    push(ev);
    // Keep the next hint clear of the edit toolbar, especially on the
    // rim. A deliberate tap still opens the full piece controls.
    if(!carry.guided)select(ev.id);
  }
  endCarry();
  if(changed&&!replay)updateOrder();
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
    $("sel-name").textContent = rec.nickname||PROPS[rec.t].name;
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
  const guidance=document.querySelector(".guidance").getBoundingClientRect();
  const top=Math.max(112,guidance.bottom+el.offsetHeight+6);
  el.style.top = `${Math.min($("tray").getBoundingClientRect().top-5,Math.max(top,y-12))}px`;
}
$("sel-rot").onclick = () => { if (selected == null) return; group++; push({ k: "rot", id: selected, r: round3((props.get(selected).rec.r + Math.PI / 4) % (Math.PI * 2)) }); sfx.click(); };
$("sel-size").onclick = () => { if (selected == null) return; const sc = props.get(selected).rec.sc; group++; push({ k: "size", id: selected, sc: SIZES[(SIZES.indexOf(sc) + 1) % SIZES.length] }); sfx.click(); };
$("sel-del").onclick = () => { if(selected!=null)requestRemoval(selected); };

// ---------- tapping things in the jar ----------
function tapProp(id) {
  const { rec, obj } = props.get(id);
  const def = PROPS[rec.t];
  if(rec.t==="drawer"&&selected!==id)toast("Tap again to open the Field Journal");
  if(["boat","skiff"].includes(rec.t)&&habitat)effects.start("parade",rec,jar(),pond,habitat);
  if(rec.t==="drawer"&&selected===id)return journal();
  if(rec.t==="gauge"){
    const depth=Math.max(0,pond.at(rec.x,rec.z)-ground.heightAt(rec.x,rec.z));
    toast(depth?"Water depth · "+Math.round(depth*100)+" mm":"Dry ground · place the gauge in water");
  }
  if(rec.t==="pod")return podMenu(rec);
  if(["litter","barktube","acorn"].includes(rec.t))return soilWindow();
  if (def.light || def.action || rec.t==="books") {
    group++;
    push({ k: "tap", id, closing:rec.t==="bell" && activeCard()?.id==="closing" && stage.moodIndex===3 });
    if (rec.t==="oven") {
      const inside = children(id).map(c=>c.rec.t);
      if (inside.includes("dough")) {
        const bake = inside.includes("jam") ? "tart" : "loaf";
        if (!jar().recipes.includes(bake)) jar().recipes.push(bake);
        serve(rec,bake);
        refreshTray();
        toast(PROPS[bake].name+" ready · find it in Things");
        sfx.chime(); save();
      } else toast("Place dough in the oven first");
    } else if(rec.t==="books")toast(rec.on?"A pressed leaf keeps your place":"Bookmark tucked away");
    else if (rec.t==="player") toast(rec.on ? "The record is playing" : "Quiet again");
    else if (rec.t==="coffee") { serve(rec,"coffee"); sfx.place("ceramic"); toast("A little coffee for Crumbs"); }
    else if (rec.t==="bell" || rec.t==="chime") sfx.chime();
    else if (rec.t==="board") nameJar();
    else sfx.click();
  }
  if (def.resident) { obj.userData.hop = 0.001; sfx.place(def.sound); }
  if (rec.t==="board") return;
  select(selected === id && !def.light && !def.resident ? null : id);
}

// One deliberate release per edit. Never let an empty pick fall through to terrain.
let previousTool="look";
function endRemove(){
  if(tool!=="remove")return;
  if(mode==="lift"){press=mode=null;}
  tool=previousTool;
  document.body.classList.remove("removing");
  $("lift-target").hidden=$("lift-bar").hidden=true;
  markTool();
}
$("lift-done").onclick=endRemove;
function removable(){
  const hit=raycaster.intersectObjects(propMeshes(),false)[0];
  if(!hit||raycaster.intersectObject(ground.surface,false)[0]?.distance<hit.distance)return null;
  for(const visitor of [wildlife.friend,...Object.values(wildlife.models)]){
    if(visitor?.visible&&raycaster.intersectObject(visitor,true)[0]?.distance<hit.distance)return null;
  }
  return hit.object.userData.pid;
}
function outlinePiece(id){
  const mark=$("lift-target");
  mark.hidden=id==null;
  if(mark.hidden)return;
  const obj=props.get(id).obj;
  const box=new THREE.Box3().setFromObject(obj);
  const corners=[];
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])
    for(const z of [box.min.z,box.max.z])corners.push(screenOf(new THREE.Vector3(x,y,z)));
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys);
  Object.assign(mark.style,{left:x-4+"px",top:y-4+"px",width:Math.max(...xs)-x+8+"px",height:Math.max(...ys)-y+8+"px"});
  mark.firstElementChild.textContent=PROPS[props.get(id).rec.t].name;
}
function requestRemoval(id){
  const rec=props.get(id)?.rec;
  if(!rec)return;
  const ids=descendants(id),count=ids.size;
  const name=PROPS[rec.t].name;
  const cycle=jar().cycle;
  const nursery=cycle&&ids.has(cycle.host)&&props.get(cycle.host).rec.family===cycle.family;
  const young=[...ids].some(i=>{
    const r=props.get(i).rec;
    return r.cutting&&r.mists&&growth(r,growthTime())<2;
  });
  function remove(){
    if(props.get(id)?.rec!==rec)return;
    const oldRedo=redo,oldClear=cleared;
    group++;push({k:"del",id});
    if(!save()){
      log.pop();redo=oldRedo;cleared=oldClear;rebuild();
      toast("Couldn’t save · kept the original");return;
    }
    sfx.pop();toast(name+" removed · Undo above");
  }
  if(count===1&&!young&&!nursery)return remove();
  const extra=count>1?" and "+(count-1)+" attached "+(count===2?"piece":"pieces"):"";
  sheet("lift",'<h2>Remove '+name+extra+'?</h2>'+
    (nursery?'<p>The moth will continue growing safely in your journal without this host.</p>':'')+
    (young?'<p>A cutting here is still growing. Removing it stops its growth.</p>':'')+
    '<button class="primary" data-close>Keep</button><button class="ghost" id="lift-confirm">'+(count>1?"Remove all "+count:"Remove")+'</button>');
  $("lift-confirm").onclick=()=>{closeSheet();remove();};
}

// ---------- input ----------
const pointers = new Map();
let mode = null, press = null, pourAt = null, pinch = null;
canvas.addEventListener("pointerdown", (e) => {
  sfx.unlock();
  if (replay) { stopReplay(); return; }
  if(!photo&&!$("rain-note").hidden)$("rain-dismiss").click();
  acting.stop();
  if (relaxing) { stopRelax(); return; }

  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) { outlinePiece(null);endPour(); if (carry && !carry.armed) endCarry(); const [a, b] = [...pointers.values()]; pinch = { angle:Math.atan2(a.clientY-b.clientY,a.clientX-b.clientX), turn:selected!==null ? props.get(selected).rec.r : 0, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), dist: stage.orbit.dist, mx: (a.clientX + b.clientX) / 2, my: (a.clientY + b.clientY) / 2 }; mode = "pinch"; return; }
  press = { x: e.clientX, y: e.clientY, t: performance.now() };
  if(photo || (tab==="ground" && tool==="look")) {mode="orbit";return;}
  if (carry) { mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
  setRay(e.clientX, e.clientY);
  if(tool==="remove"){
    mode="lift";press.id=removable();outlinePiece(press.id);return;
  }
  if(sampleFor!==null) {
    const source=props.get(pickProp());
    if(source && props.has(sampleFor)) {group++;push({k:"tone",id:sampleFor,tone:source.rec.tone});}
    sampleFor=null;showHint("");mode=null;press=null;return;
  }
  if (wildlife.friend.visible && raycaster.intersectObject(wildlife.friend,true).length) {
    if(story()&&jar().stamps.length){
      if(changed)rescan();
      playTogether();
    }else toast(world().resident+" · "+world().name);
    wildlife.hop = 1; sfx.place(saveState.slot===0 ? "frog" : "glass"); mode = null; press = null; return;
  }
  if(!changed&&actors.hit(raycaster)&&(tab!=="ground"||tool!=="scoop")){
    mode=press=null;pondPages.main();return;
  }
  const pid = pickProp();
  if (pid != null) { mode = "prop"; press.id = pid; return; }
  const deskHit=raycaster.intersectObjects(tools,false)[0];
  if(deskHit && !pickGround()){
    const key=deskHit.object.userData.tool;
    if(key==="relax") openRelax(); else $(key).click();
    press=mode=null;return;
  }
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
    if (selected!==null && props.has(selected)) {
      const angle=Math.atan2(a.clientY-b.clientY,a.clientX-b.clientX)-pinch.angle;
      const r=round3(pinch.turn-Math.round(angle/(Math.PI/4))*Math.PI/4);
      if (r!==props.get(selected).rec.r) {
        if (!pinch.turned) group++;
        pinch.turned=true; push({k:"rot",id:selected,r});
      }
      return;
    }
    stage.orbit.dist = clamp(pinch.dist * (pinch.d / d), finishPortrait?1.1:4.2, 11);
    const mx = (a.clientX + b.clientX) / 2;
    if(jar().wide){
      const my=(a.clientY+b.clientY)/2,dx=(pinch.mx-mx)*.004,dz=(pinch.my-my)*.004;
      const {az,target}=stage.orbit;
      target.x=clamp(target.x+dx*Math.cos(az)+dz*Math.sin(az),-.85,.85);
      target.z=clamp(target.z-dx*Math.sin(az)+dz*Math.cos(az),-.85,.85);
      pinch.my=my;
    }else stage.orbit.az -= (mx - pinch.mx) * 0.008;
    pinch.mx=mx;
    return;
  }
  if (mode === "carry" || (carry && carry.fromTray)) { moveCarry(e.clientX, e.clientY); return; }
  if (!press) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if(mode==="lift"&&Math.hypot(dx,dy)>10){outlinePiece(null);mode="orbit";}
  if (mode === "prop" && props.has(press.id) && Math.hypot(dx, dy) > 10) { startCarry(props.get(press.id).rec.t, press.id); mode = "carry"; moveCarry(e.clientX, e.clientY); return; }
  if (mode === "pour") { pourAt = { x: e.clientX, y: e.clientY }; return; }
  if (mode === "orbit") {
    stage.orbit.az -= (e.clientX - (press.lx ?? press.x)) * 0.008;
    stage.orbit.pol = clamp(stage.orbit.pol - (e.clientY - (press.ly ?? press.y)) * 0.005, 0.75, 1.45);
    press.lx = e.clientX; press.ly = e.clientY;
  }
});
function up(e) {
  if(!pointers.delete(e.pointerId))return;
  if(mode==="lift"){
    const target=press;
    mode=press=null;outlinePiece(null);
    if(tool!=="remove"||Math.hypot(target.x-e.clientX,target.y-e.clientY)>10)return;
    setRay(e.clientX,e.clientY);
    if(target.id!=null&&target.id===removable())requestRemoval(target.id);
    else if(target.id==null)toast("Drag to turn the jar");
    return;
  }
  if (mode === "pinch") { if (pointers.size === 0) mode = null; return; }
  if (carry && carry.fromTray && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) {
    carry.fromTray = false; mode = null; press = null; // a tap on the tray: tap the jar next
    showHint(PROPS[carry.type].hang ? "Tap near the rim to hang it" : "Tap in the jar to place it");
    return;
  }
  if (mode === "carry" || (carry && carry.fromTray)) { dropCarry(e.clientX, e.clientY); mode = null; press = null; return; }
  if (mode === "prop" && press && props.has(press.id)) tapProp(press.id);
  else if (mode === "dial") { jar().sky="manual"; group++; push({ k: "mood", v: (stage.moodIndex + 1) % MOODS.length }); toast(MOODS[stage.moodIndex].name); }
  else if (mode === "pour") endPour();
  else if (mode === "orbit" && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) select(null);
  mode = null; press = null;
}
window.addEventListener("pointerup", up);
// Canvas uses pointer events. A synthetic touch click can hit a confirmation
// that just appeared under the finger on pointerup.
canvas.addEventListener("touchend",e=>{if(e.cancelable)e.preventDefault();},{passive:false});
window.addEventListener("pointercancel", e => {
  if(!pointers.delete(e.pointerId))return;
  outlinePiece(null);endPour(); endCarry(); mode = null; press = null;
});
canvas.addEventListener("wheel", (e) => { e.preventDefault(); stage.orbit.dist = clamp(stage.orbit.dist * (1 + e.deltaY * 0.001), finishPortrait?1.1:4.2, 11); }, { passive: false });
function endPour() { if (mode === "pour") { sfx.pour(tool, false); pourAt = null; } }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

window.addEventListener("keydown", (e) => {
  if(e.key==="Escape"&&!$("veil").hidden&&$("sheet").dataset.kind==="lift"){closeSheet();return;}
  if(e.key==="Escape"&&clothVisit){finishVisit(true);return;}
  if(e.key==="Escape"&&tool==="remove"){endRemove();return;}
  if(e.key==="Escape" && relaxing) {stopRelax();return;}
  if (replay || photo || relaxing || !$("veil").hidden) return;
  if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); undo(); }
  else if (e.key === "r" && selected != null) $("sel-rot").click();
  else if ((e.key === "Delete" || e.key === "Backspace") && selected != null) $("sel-del").click();
  else if (e.key === "Escape") { sampleFor=null; showHint(""); endCarry(); select(null); }
});

// ---------- tray ----------
function buildTray() {
  const gt = $("tools-ground");
  for (const id of ["soil","moss","water","scoop","remove","look","reset","mud","clay","sand","pebbles","gravel","charcoal","duff","volcanic","peat","compost","smooth"]) {
    const b = document.createElement("button");
    b.className = "tool"; b.dataset.tool = id;
    if(id==="remove"){
      b.innerHTML=tweezers+"<span>Remove</span>";
      b.onclick=()=>{
        if(tool==="remove")return endRemove();
        if(guiding())return toast("Pause the guide to remove things");
        endCarry();select(null);sampleFor=null;showHint("");
        previousTool=tool;tool=id;markTool();
        $("lift-bar").hidden=false;
        document.body.classList.add("removing");
      };
      gt.appendChild(b);continue;
    }
    if (id === "look" || id === "reset") {
      const reset = id === "reset";
      b.innerHTML = '<i class="swatch lens" aria-hidden="true">'+(reset?"⌂":"↔")+'</i><span>'+(reset?"Reset view":"Look")+'</span>';
      b.onclick = () => {
        endCarry(); select(null); sampleFor=null; showHint("");
        endRemove();tool="look"; markTool();
        if (reset) setCamera(3);
        toast(reset?"View reset · Look is on":"Drag to turn · pinch to zoom");
      };
      gt.appendChild(b);
      continue;
    }
    const sw = MATERIALS[id] ? `<i class="swatch" style="--c:${MATERIALS[id].color};--c2:${MATERIALS[id].alt}"></i>` : `<i class="swatch ${id}"></i>`;
    b.innerHTML = `${sw}<span>${MATERIALS[id] ? MATERIALS[id].name : id === "water" ? "Water" : id === "smooth" ? "Smooth" : "Scoop"}</span>`;
    b.onclick = () => { endRemove();tool = id; markTool(); sfx.unlock(); if(id==="scoop") toast("Tap to drain a pond · drag to dig"); };
    gt.appendChild(b);
  }
  markTool();
  refreshTray();
}
import {trayArt} from "./tray-art.js";
const thumbs={...trayArt};
let trayFilter="All";
function filterTray() {
  const ids=available();
  const placed=new Map();
  for(const {rec} of props.values()) placed.set(rec.t,(placed.get(rec.t)||0)+1);
  const filters={
    All:()=>true,Plants:d=>d.tags.includes("plant"), Lights:d=>d.light,
    Picnic:d=>d.tags.includes("food"), Decor:d=>!d.light && !d.tags.includes("plant")&&!d.tags.includes("food"),
    Favourites:(_,id)=>saveState.favourites?.includes(id),
    Recent:(_,id)=>saveState.recent?.includes(id),
  };
  const keys=Object.keys(filters).filter(k=>ids.some(id=>filters[k](PROPS[id],id)));
  if (!keys.includes(trayFilter)) trayFilter="All";
  const strip=$("filters");
  strip.innerHTML=keys.map(k=>`<button data-filter="${k}" class="${k===trayFilter?"active":""}">${k}</button>`).join("");
  for (const b of strip.children) b.onclick=()=>{
    trayFilter=b.dataset.filter; filterTray(); $("tools-props").scrollLeft=0; stage.resize();
  };
  for(const b of $("tools-props").children) {
    const id=b.dataset.prop;
    b.hidden=!filters[trayFilter](PROPS[id],id);
    b.style.order=trayFilter==="Recent" ? saveState.recent.indexOf(id) : 0;
    const count=b.querySelector("small");
    count.hidden=!placed.has(id);
    count.textContent=placed.get(id)||"";
  }
}

function refreshTray() {
  const pt = $("tools-props");
  pt.replaceChildren();
  const missing = available().filter(id=>!thumbs[id]);
  if (missing.length) Object.assign(thumbs,renderThumbs(missing));
  for (const id of available()) {
    const b = document.createElement("button");
    b.className = "thing"; b.dataset.prop = id;
    // Free Build opens on Ground. Defer the hidden Things tray until it is visible.
    b.innerHTML = `<img alt="" loading="lazy" decoding="async" src="${thumbs[id]}"><span>${PROPS[id].name}</span><small hidden></small>`;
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
  filterTray();
}
function markTool() { document.querySelectorAll(".tool").forEach(b=>{
  b.classList.toggle("on",b.dataset.tool===tool);
  b.setAttribute("aria-pressed",String(b.dataset.tool===tool));
}); }
function setTab(t) {
  endRemove();
  endCarry(); tab = t;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $("tools-ground").hidden = t !== "ground";
  $("tools-props").hidden = $("filters").hidden = t !== "props";
  if(t==="props")filterTray();
  stage.resize();
}
document.querySelectorAll(".tab").forEach((b) => { b.onclick = () => { setTab(b.dataset.tab); sfx.unlock(); }; });

function renderThumbs(ids) {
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
  for (const id of ids) {
    const o = buildProp(id);
    setPropLight(o, true, false);
    o.rotation.y = 0.5;
    sc.add(o);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length();
    const distance = PROPS[id].hang ? 1.58 : 1.04;
    cam.position.set(c.x + s * distance*.55, c.y + s * distance*.45, c.z + s * distance);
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
$("sel-colour").onclick=()=>{
  if(selected==null)return;
  const id=selected;
  const type=props.get(id).rec.t;
  const favourites=saveState.favourites||[];
  const starred=favourites.includes(type);
  sheet("colour",'<h2>Choose a finish</h2><div class="palette">'+swatches.map(([name,color],i)=>
    `<button class="ghost" style="background:${color}" data-tone="${i}">${name}</button>`).join("")+
    '</div><button class="ghost" id="sample">Copy a colour from the jar</button>'+
    (props.get(id).rec.mists?'<label>Plant nickname <input id="seed-name" maxlength="22" placeholder="Optional"></label><button class="ghost" id="seed-name-save">Save nickname</button>':'')+
    (available().includes(type)?'<button class="ghost" id="star-piece">'+(starred?"★ Remove from":"☆ Add to")+' Favourites</button>':'')+
    '<button class="text" data-close>Cancel</button>');
  for(const b of document.querySelectorAll("[data-tone]")) b.onclick=()=>{
    group++;push({k:"tone",id,tone:Number(b.dataset.tone)});closeSheet();
  };
  if($("seed-name")){
    const rec=props.get(id).rec;
    $("seed-name").value=rec.nickname||"";
    $("seed-name-save").onclick=()=>{
      const ev=log.find(e=>e.id===id&&e.k==="add");
      if(!ev)return;
      ev.nickname=rec.nickname=$("seed-name").value.trim().slice(0,22);
      save();closeSheet();select(id);
    };
  }
  if($("star-piece"))$("star-piece").onclick=()=>{
    saveState.favourites=starred?favourites.filter(t=>t!==type):[type,...favourites];
    save();filterTray();closeSheet();toast(starred?"Removed from Favourites":"Find it in Things · Favourites");
  };
  $("sample").onclick=()=>{closeSheet();sampleFor=id;showHint("Tap a colour to copy · tap glass to cancel");};
};
let sampleFor=null;
$("sel-copy").onclick = () => {
  if (selected == null) return;
  const r = props.get(selected).rec;
  if(!full && !available().includes(r.t)){
    const gift=worlds[0].cards.find(c=>c.gives.includes(r.t));
    if(gift || catalogue(0,[{stamps:Array(6)}]).includes(r.t)){
      toast("🌱 "+(gift?"Complete "+gift.title:"Finish Fern’s letters"));
      return;
    }
    return post("store","build");
  }
  if (r.mists && growth(r,growthTime()) === 2) {
    const rainOrigin=r.t==="fern"?(jar().name||world().name):undefined;
    const source=r.family, pattern=r.pattern||"Speckle";
    sheet("cutting",`<h2>Take a cutting</h2><p class="card-text">Plant a new ${PROPS[r.t].name.toLowerCase()} as a sprout. The original stays here.</p>
      <p>${pattern==="Speckle"?"⁖":"≋"} ${pattern} → <label><select id="trait">${[...new Set([pattern,"Speckle","Stripe",...(jar().pollinated?["Amber"]:[])])].map(k=>"<option>"+k+"</option>").join("")}</select></label></p>
      <button class="ghost" id="wild">${r.wild?"✂ Trim to shape":"Let it grow wild"}</button>
      <button class="primary" id="this-jar">Plant here</button>
      <button class="ghost" id="other-jar">Plant in ${story()?"Free Build":"Mossy Woodland"}</button>
      <button class="text" data-close>Cancel</button>`);
    $("wild").onclick=()=>{
      closeSheet();group++;if(r.wild)sfx.snip();else sfx.place("leaf");
      push({k:"wild",id:r.id,on:!r.wild});save();
      toast(r.wild?"Growing wild · undo anytime":"Trimmed · ready for cuttings");
    };
    const choice=$("trait");
    const plant = () => {
      closeSheet(); setTab("props"); startCarry(r.t); carry.cutting = true;carry.lineage={rainOrigin,parent:source,parentPattern:pattern,pattern:choice.value,tone:choice.value==="Stripe"?2:0};carry.tone=carry.lineage.tone;
      showHint(PROPS[r.t].hang ? "Tap the rim" : rainOrigin?"Tap to plant · from "+rainOrigin:"Tap to plant your cutting");
    };
    $("this-jar").onclick = plant;
    $("other-jar").onclick = () => { if (switchJar(story()?1:0)) plant(); };
    return;
  }
  startCarry(r.t); carry.rot = r.r; carry.sc = r.sc; carry.tone=r.tone;
  showHint("Tap to place a copy");
};

// ---------- Woodland postcards ----------
let lastGlow;
function syncPool(view=habitat){
  const j=jar(),now=growthTime();
  pool=habitatFor(j,view,pond,full,patches(ground,pond,view,j.cleanup?.flake));
  if(view===habitat)tinyActors.settle(ground,pond,view,pool);
  settle(j,view,now,pool);
  settleFrog(j.nests?.pondFrog,pool,now);
  if(tidy(j,pool,pond,now))dirtySave();
}
const pondPages=pondBook({
  jar,state:()=>saveState,env:()=>pool,clock:growthTime,full:()=>full,items:available,
  sheet,back:()=>lifeMenu(),save,time:timeLeft,sync:()=>changed?rescan():syncPool(),
  shop:()=>post("store","pond"),find:findItem,
  tiny:id=>{tinyMenu();$("sheet").querySelector('[data-look="'+id+'"]')?.click();},
  snap:()=>{
    const r=pool.host;
    if(!r)return;
    const subject=actors.subject;
    focusPoint(subject?.position||wildlife.lampPosition(r),subject||props.get(r.id).obj,r.id);
  },
  play:(k,amt)=>{
    closeSheet();actors.munch(k);sfx.pop();
    const hint=k===0&&pool.spots[1]?1:k===1?pool.options.find(waterPiece):null;
    const r=hint&&pool.spots[hint];
    if(r&&!saveState.reduced)pop(props.get(r.id).obj);
    toast((amt?"Fed · "+Math.ceil(amt/60000)+" min closer":k===2?"A happy snap!":"Another nibble")+(r?" · "+frogs[hint][0]:""));
  }
});
import {leafWalk,clue} from "./leaf-walk.js";
let walkStart=0,walkTarget=null,zoomWalk=false;
function syncWalk(){
  const j=jar(),old=j.dew;
  const w=habitat.walk=leafWalk(j,habitat,ground,pond,walkTarget??fieldSelection??selected);
  if(old?.[0]!==j.dew?.[0]||old?.[1]!==j.dew?.[1])dirtySave();
  w.obj=props.get(w.leaf?.id)?.obj;
  w.start=walkStart;
  habitat.facts.leafVisit=+(!!w.obj&&!!w.pose);
  for(const r of habitat.of("thimble")){
    const water=props.get(r.id).obj.userData.water;
    water.visible=!!habitat.facts.rain||j.dew?.[1]===r.id;
  }
}
function walkPage(back){
  if(changed)rescan();
  const j=jar(),w=habitat.walk;
  const unlocked=available().includes("curlslide");
  const [label,action]=clue(w,j.inchSeen);
  const show=(id,text)=>'<button class="ghost" data-leaf-step="'+id+'">'+text+'</button>';
  const scroll=$("sheet").scrollTop;
  sheet("walk",`<p class="eyebrow">Leaf Walk · ${j.inchSeen?"Inchworm spotted":"Woodland"}</p><h2>One more inch</h2>
    ${unlocked?`<p class="card-text">“My little friend measures every leaf, one loop at a time.” — Fern</p>
      <div class="walk-kit">${["curlslide","thimble","podlamp"].map(id=>'<button class="ghost" data-leaf-step="'+id+'"><img alt="" src="'+thumbs[id]+'">'+PROPS[id].name+'</button>').join("")}</div>
      <p class="note">${w.leaf?"✓ Slide on moss":"Place the slide on dry moss"} · ${w.cup?"✓ Thimble close by":"Add a thimble nearby"}${w.lamp?" · ✓ Lantern lit":""}</p>
      <button class="primary" data-leaf-step="${action}">${label}</button>
      ${w.pose&&action!=="visit"?show("visit","Look closely again"):""}
      ${!w.leaf?show("moss","Pour moss"):""}
      <p class="note">${j.inchDrop?"✓ Raindrop dodge":"Try Rainy Night with the pair, then Sunny Morning for a rolling drop."} ${j.inchCurl?"✓ Lantern curl":"Light a seedpod next to the slide at Dusk for a curly pose."}</p>
      ${action!=="mood"?show("mood","Change light"):""}
      ${show("dismiss",j.walkQuiet?"Show clue in Life":"Hide clue in Life")}`:
      "<p>Finish Fern’s six Woodland letters to earn the slide, thimble and lantern. Then try them in Woodland or Free Build.</p>"}
    ${show("back","Back")}<button class="text" data-close>Back to jar</button>`);
  for(const b of $("sheet").querySelectorAll("[data-leaf-step]"))b.onclick=()=>{
    const id=b.dataset.leafStep;
    if(id==="back"){back();$("sheet").scrollTop=scroll;return;}
    if(id==="dismiss"){j.walkQuiet=!j.walkQuiet;save();return back();}
    if(id!=="visit")return findItem(id);
    if(wildlife.action>=0||finishPortrait||photo||replay)return toast("Let this moment finish first");
    walkTarget=w.leaf.id;walkStart=stage.time;zoomWalk=true;
    wildlife.pin="inchworm";wildlife.wait=0;
    closeSheet();
  };
}

function familyHint(j){
  const now=growthTime();
  let soon=Infinity,label="";
  for(const [key,title,names,,hint] of families){
    const n=j.nests?.[key];
    if(!n)continue;
    const i=broodStage(n,now);
    if(i===3)continue;
    if(n.since==null)return title+" paused · "+(key==="pondFrog"?"Float the lily pad again":hint);
    const next=broodNext(n,now);
    if(next<soon){soon=next;label=names[i+1]+" in "+timeLeft(next-now);}
  }
  return label;
}

function rescan() {
  habitat = inspect(survey(props,ground,pond,MOODS[stage.moodIndex].id),props,pond,jar().recipes);
  $("order").setAttribute("aria-label",story()?world().resident+"’s postcard":"Your shelf");
  if(!replay){
    if(saveState.post||saveState.allPieces||[...props.values()].some(p=>seeds.has(p.rec.t)))settlePost();
    habitat.facts.redBed=+(ground.coverage("clay")>0||ground.coverage("volcanic")>0);
    habitat.falls=habitat.of("waterfall");
    syncWalk();syncPool();refreshRunners=true;
    glassDirty=true;
    surveyNow=evidence(slotType(),habitat,pond);
    if(habitat.facts.moss&&habitat.facts.rain)habitat.snailPath=trail(ground,pond,habitat);
    const glow=jar().waterTone===2 && habitat.facts.dusk && habitat.of("driftwood").length &&
      habitat.lights.find(r=>r.on&&r.p==null&&pond.at(r.x,r.z));
    if(glow && glow!==lastGlow)effects.start("amber",glow,jar(),pond,habitat);
    lastGlow=glow;
    habitat.firePad=jar().study?.enabled&&slotType()===0?surveyNow.actor:null;
    watching=null;
    here=null;
  }
  if(!replay)scatter(ground,pond,props,saveState);
  changed = false;
}
// The first four prompts follow Fern's actual letter, including undo and old saves.
const guiding = () => story() ? saveState.slot===0 && saveState.firstJar==="active" : jar().pondGuide==="active";
function pondMenu(){
  sheet("pond",`<p class="eyebrow">Free Build · 3 steps</p><h2>A firefly pond</h2>
    <p>Hold down to raise a soil island. Tap Water once beside it. Water fills connected low ground, so start with an empty floor or build up your dry areas first.</p>
    <p>Choose Firefly Dusk and watch the water. Choose Scoop and tap the pond to drain it.</p>
    <p>Try Pond mud under the water, then open Journal → Tiny neighbours.</p>
    <button class="primary" id="pond-start">${jar().pondGuide==="paused"?"Resume guide":"Guide me"}</button>
    <button class="ghost" data-close>Back to jar</button>`);
  $("pond-start").onclick=()=>{
    setLesson("active");
    if(lessonItem!=="mood")$("coach").click();
  };
}
function pondStep(){
  const coach=$("coach");
  // Compare real heights with the first water pour (.035). Never flatten an existing build.
  let low=Infinity;
  lessonPoint=new THREE.Vector3(-.3,0,0);
  for(const x of [.3,0,-.3,.55,-.55])for(const z of [0,.32,-.32]){
    const h=ground.heightAt(x,z);
    if(h<low){low=h;lessonPoint.set(x,0,z);}
  }
  lessonItem=habitat.facts.pond?"mood":FLOOR+ground.maxHeight()-low>.04?"water":"soil";
  if(lessonItem==="soil")lessonPoint.set(-.3,0,0);
  coach.hidden=false;
  coach.textContent={soil:"1/3 · Hold for a bank",water:"2/3 · Tap Water",mood:habitat.facts.dusk?"3/3 · Watch for a firefly":"3/3 · Firefly Dusk"}[lessonItem];
  coach.onclick=()=>findItem(lessonItem);
}
let lessonItem=null, lessonPoint;
function firstJarMenu() {
  if (saveState.firstJar==="done") {
    sheet("starter",`<h2>Life in Woodland</h2>
      <p>Rain on moss brought a snail. Leave a lantern lit in the rain for a moth, or try a pond at dusk for a firefly.</p>
      <p>Choose Plant as sprouts before planting. A new stage takes two, four or six hours. Check the Plant clock for free sunshine. Select a mature plant and tap Cutting to grow it wild or trim it.</p>
      <p>Finish Fern’s six letters, then try leaf litter near water. Look for worms under Life in the jar.</p>
      <button class="primary" data-close>Keep growing</button>`);
    return;
  }
  sheet("starter",`<p class="eyebrow">Fern · 5 steps</p><h2>My first jar</h2>
    <p>Make a mossy home for Fern, then bring a snail out in the rain.</p>
    <p>Tap the hint above the jar to pick a tool. Tap the ring or choose your own spot. You keep everything you make.</p>
    <button class="primary" id="begin-jar">${saveState.firstJar==="paused"?"Resume guide":"Guide me"}</button>
    <button class="ghost" id="pause-jar">Build on my own</button>`);
  $("begin-jar").onclick=()=>{
    setLesson("active");
    if (lessonItem && lessonItem!=="mood") $("coach").click();
  };
  $("pause-jar").onclick=()=>setLesson("paused");
}
function setLesson(status) {
  endRemove();
  if(story())saveState.firstJar=status;
  else jar().pondGuide=status;
  closeSheet();
  updateOrder();
  save();
}
$("first-jar").onclick=()=>guiding()?setLesson("paused"):story()?firstJarMenu():pondMenu();
function lessonHud(next) {
  const entry=$("first-jar"), coach=$("coach");
  const offer=story()?saveState.slot===0 && !saveState.firstJar && !jar().stamps.length:!jar().pondGuide;
  entry.hidden=!guiding() && !(offer && saveState.guide && !log.length);
  entry.textContent=guiding()?"Pause guide":story()?"My first jar":"A firefly pond";
  lessonItem=null;
  if(!guiding())return;
  clearTimeout(guidedTip);
  if(!story())return pondStep();
  const built=jar().stamps.length>0;
  const item=built ? (habitat.facts.moss?"mood":"moss") : next?.item;
  if(!item)return;
  lessonItem=item;
  const prompts={soil:"1/5 · Pour soil",moss:built?"5/5 · Restore moss":"2/5 · Add moss",fern:"3/5 · Plant a fern",lantern:"4/5 · Place lantern",
    mood:habitat.facts.rain?"5/5 · Watch for a snail":"5/5 · Try Rainy Night"};
  coach.hidden=false;
  coach.textContent=prompts[item];
  const patch=log.findLast(e=>e.k==="pour" && e.m===(item==="fern"?"moss":"soil"));
  const x=patch?.x??-.23, z=patch?.z??0;
  lessonPoint=new THREE.Vector3(x,0,z);
  if(item==="lantern")lessonPoint.set(x < 0 ? .2 : -.2,0,.12);
  coach.onclick=()=>{
    findItem(item);
    if(carry)showHint("Tap the ring or pick your own spot");
  };
}
function lessonFrame() {
  const spot=$("seed-spot");
  if(!guiding() && spot.hidden)return;
  if(!guiding() || !lessonItem || photo || replay || relaxing || !$("veil").hidden){
    spot.hidden=true;
    return;
  }
  if(lessonItem==="mood"){
    spot.hidden=true;
    const id=story()?"snail":"firefly";
    if(!changed && !carry && !mode && !document.hidden && eligible(visitors.find(v=>v.id===id),habitat.facts) &&
       wildlife.guest && [wildlife.current,wildlife.companion].some(v=>v?.id===id)){
      setLesson("done");
      $("reward").hidden=true;
      if(story()){inviteSnail=true;showRainNote()}
      else toast("A firefly over your pond! Try a photo.");
    }
    return;
  }
  spot.hidden=carry ? carry.type!==lessonItem || carry.id!=null : tab!=="ground" || tool!==lessonItem;
  if(spot.hidden)return;
  lessonPoint.y=ground.heightAt(lessonPoint.x,lessonPoint.z);
  const [x,y]=screenOf(lessonPoint);
  spot.style.transform=`translate(${x-20}px,${y-20}px)`;
}

function updateOrder() {
  if (replay) return;
  rescan();
  // Discover combinations even after a letter is stamped or in Free Build.
  const {facts} = habitat;
  if(facts.rain && facts.picnicOnStump && !jar().tea && habitat.of("mug").some(r=>props.get(r.p)?.rec.t==="stump")){
    jar().tea=true;jar().recipes.push("cuppa");dirtySave();toast("Rain tea with Fern · use berries for the picnic recipe");
  }
  const picnic = facts.rain && habitat.of("berry_bowl").some(r => props.get(r.p)?.rec.t === "stump");
  for (const [key,ready] of [["picnic",picnic],["toast",facts.toast]]) {
    if (ready && !jar().recipes.includes(key)) {
      jar().recipes.push(key);
      save();
    }
  }
  const card = activeCard(), checks = card ? checklist(card,habitat.facts) : [];
  const next = checks.find(c => !c.ok);
  const n = jar().stamps.length;
  $("order-count").textContent = story() ? (next ? n+"/6" : card ? "Stamp" : "6/6") : String(saveState.jars.slice(0,saveState.slot+1).filter((j,i)=>homeOf(j,i)===1).length);
  $("order").classList.toggle("complete",!next);
  $("sender").textContent = story() ? world().resident : "Shelf";
  $("coach").hidden = !card || (!saveState.guide && !!next);
  $("coach").textContent = next ? next.label + (next.need > 1 && next.item !== "log" ? " · "+next.count+"/"+next.need : "") : "Stamp your postcard";
  const step=saveState.slot+"/"+card?.id+"/"+next?.label;
  if(guidedStep!==step){
    guidedStep=step;failures=0;clearTimeout(guidedTip);
    if(next&&saveState.guide)guidedTip=setTimeout(()=>{
      if($("rain-note").hidden&&!replay&&!relaxing&&!photo&&!carry&&!mode&&$("veil").hidden&&!document.hidden&&saveState.guide){
        toast("Tap the hint above the jar · "+next.label);
        if(!saveState.reduced)$("coach").animate([{background:"#ffdc78"},{background:"#fffaf0"}],{duration:1400});
      }
    },45000);
  }
  $("coach").onclick = next ? () => findItem(next.item) : showOrder;
  lessonHud(next);
  $("weather").textContent = ["Morning","Golden","Rain","Dusk"][stage.moodIndex];
  if (tab==="props") filterTray();
  if (card && !n && !next && !photo && !relaxing && $("veil").hidden && !carry) stamp(card);
}
function findItem(id) {
  closeSheet();
  if (id.startsWith("tap:")) {
    const type=id.slice(4);
    const choices=habitat.of(type);
    const target=choices.find(r=>type==="oven" ? children(r.id).some(p=>p.rec.t==="dough") :
      type==="player" ? r.on===!!habitat.facts.music : true);
    if (target) { sfx.unlock(); tapProp(target.id); select(null);updateOrder(); return; }
    id=type;
  }
  if (id==="lights") {
    if (activeCard()?.id==="colours") id=habitat.of("paper").some(r=>r.on)?"crystal":"paper";
    else if (habitat.lights.length>1) {
      tapProp(habitat.lights.at(-1).id); select(null);updateOrder(); return;
    } else id=saveState.slot===2?"lamp":"roots";
  }
  if (id === "mood") { chooseMood(); return; }
  if (id==="glowshrooms" && !pond.cells.length) id="water";
  if (id==="bridge" && !bridgeTargets().length) {
    const pool=pond.cells.filter(p=>Math.hypot(p.x,p.z)<R-.38).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];
    if(!pool)return findItem("water");
    sheet("banks",`<h2>A place to cross</h2><p>Raise two soil banks under the bridge feet. Water stays under the middle. Undo removes both banks together.</p><button class="primary" id="banks">Make banks</button><button class="text" data-close>Cancel</button>`);
    $("banks").onclick=()=>{
      closeSheet(); group++;push({k:"banks",x:pool.x,z:pool.z});findItem("bridge");
    };
    return;
  }
  if (PROPS[id]?.tags.includes("float") && !pond.cells.length) id = "water";
  if (id === "glowshrooms" && !bankTargets().length) {
    setTab("ground"); document.querySelector("[data-tool=soil]").click();
    toast("Pour a mound of soil above the water first"); return;
  }
  const groundItem = document.querySelector('[data-tool="'+id+'"]');
  trayFilter="All";
  setTab(groundItem ? "ground" : "props");
  const b = groundItem || document.querySelector('[data-prop="'+id+'"]');
  if (!b) return;
  if (groundItem) { b.click(); if(!guiding()) toast(id === "water" ? "Tap low ground once" : "Drag across the jar floor"); }
  b.scrollIntoView({block:"nearest",inline:"center"});
  b.animate([{background:"#ffd475"},{background:"#ffffff"}],{duration:900});
  if (!groundItem) {
    startCarry(id);
    carry.guided=true;
    // From a low angle the ground behind a chair projects directly
    // through its seat. Keep that socket for the blanket in letter six.
    if(id==="ivy"&&activeCard()?.id==="window"){
      carry.floorOnly=true;showTargets(id);return showHint("Plant on the floor beside the chair");
    }
    const station=({goodnight:{throw:"armchair"},tea:{mug:"table"},bookmark:{books:"shelf"},
      shop:{bread:"counter"},loaf:{dough:"oven"},slices:{loaf:"rack",butter:"rack"},
      display:{dough:"oven",jam:"oven",loaf:"stand",tart:"stand"},picnic:{berry_bowl:"stump"}})[activeCard()?.id]?.[id];
    if(station&&habitat.of(station).length){
      const hosts=habitat.of(station);
      if(!hosts.some(r=>props.get(r.id).obj.userData.sockets.some((_,s)=>!socketTaken(r.id,s)))){
        endCarry();select(children(hosts[0].id)[0]?.rec.id??null);
        return toast("Move a piece off the "+PROPS[station].name+" first");
      }
      carry.station=station;showTargets(id);
      return showHint("Tap a gold dot on the "+PROPS[station].name);
    }
    showHint(carry.spans ? "Tap a gold dot to cross" : carry.banks ? "Tap a gold dot on the bank" : PROPS[id].hang ? "Tap the rim" : "Tap to place · tray to cancel");
  }
}
function stamp(card) {
  if (replay || relaxing || photo || activeCard() !== card) return;
  rescan();
  if (checklist(card,habitat.facts).some(c => !c.ok)) return showOrder();
  const index = jar().stamps.length;
  jar().stamps.push(card.id);
  if(card.id==="ripple4"){
    const n=jar().nests?.pondFrog;
    if(n?.since!=null&&broodStage(n,growthTime())===0){
      n.elapsed+=2*3600000;
      const pad=habitat.floating;
      if(pad)pond.ripple(pad.x,pad.z);
    }
  }
  closeSheet();
  wildlife.celebrate(index);
  select(null);
  if (saveState.slot===0) sfx.place("frog"); else sfx.chime();
  buzz(18);
  refreshTray();
  updateOrder();
  if (index === 5) {
    // Freeze exactly the composition shown in the signed album.
    jar().portrait=snapshot();
  }
  save();
  $("reward").hidden = false;
  $("reward").innerHTML = '<b>'+(index === 0 ? world().resident+" moved in!" : index === 5 ? "Story complete!" : card.title+" ✓")+
    '</b><span>New · '+(index===5&&saveState.slot===0?'Auto polish in Living glass + ':'')+card.gives.map(id=>PROPS[id].name).join(" + ")+(!index&&slotType()>1?" + home kit":"")+'</span>';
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
  sheet("order", `<p class="eyebrow">${world().name} · Letter ${jar().stamps.length+1} of 6</p>
    <h2>${card.title}</h2><p class="card-text">${card.note} <em>— ${world().resident}</em></p>
    <ul class="checks">${checks.map(c=>`<li class="${c.ok?"ok":""}"><i></i>${c.label} ${c.need>1 && c.item !== "log"?Math.min(c.count,c.need)+"/"+c.need:""}</li>`).join("")}</ul>
    <p class="note">Gifts · ${card.gives.map(id=>PROPS[id].name).join(" and ")}</p>
    <button class="primary" id="claim">${next ? "Show me how" : "Stamp postcard"}</button>
    <button class="ghost" data-close>Keep building</button>
    <button class="text" id="guide">${saveState.guide ? "Skip hints" : "Show hints"}</button>`);
  $("claim").onclick = () => {
    if(next)return findItem(next.item);
    stamp(card);
    if(native && !full && slotType()===0 && jar().stamps.length===6)album();
  };
  $("guide").onclick = () => { saveState.guide = !saveState.guide; if(guiding() && !saveState.guide)saveState.firstJar="paused"; closeSheet(); save(); updateOrder(); };
}
$("order").onclick = showOrder;
function album() {
  sheet("album",`<p class="eyebrow">Signed by ${world().resident} · 6 of 6</p><h2>${world().name}</h2>
    <img class="print" alt="Completed jar" id="portrait">
    <p class="card-text">${world().note} — ${world().resident}</p>
    <button class="ghost post-link" id="album-post">✉ Seed Post · Letters between gardens</button>
    ${native&&!full&&slotType()===0?'<button class="ghost" id="finale-price">Six more homes · See Full Game price</button>':""}
    <button class="primary" id="next-study">New pieces &amp; field notes</button>
    ${slotType()===0?'<button class="ghost" id="after-rain">After the Rain · Fern’s field notes</button><button class="ghost" id="after-pond">Try a firefly pond in Free Build</button>':""}
    <button class="ghost" id="moments">Revisit a memory</button>
    <button class="ghost" data-close>Keep building</button>`);
  $("album-post").onclick=()=>mail.open(album);
  $("portrait").src = jar().portrait || snapshot();
  if($("finale-price"))$("finale-price").onclick=()=>post("store","finale");
  $("next-study").onclick=lifeMenu;
  if($("after-rain"))$("after-rain").onclick=rainBook;
  if($("after-pond"))$("after-pond").onclick=()=>{if(switchJar(1))pondMenu()};
  $("moments").onclick = () => {
    const cards=world().cards;
    sheet("memories",'<h2>'+world().resident+'’s letters</h2>'+cards.map((c,i)=>`<button class="ghost" data-index="${i}">${c.title}</button>`).join("")+'<button class="primary" data-close>Done</button>');
    for (const b of document.querySelectorAll("[data-index]")) b.onclick = () => {
      const i = Number(b.dataset.index);
      closeSheet();
      if (checklist(cards[i],habitat.facts).every(c=>c.ok)) wildlife.celebrate(i);
      else toast(cards[i].note);
    };
  };
}
function waterMenu(){
  const j=jar(),prior=j.waterTone||0;
  let choice=prior;
  sheet("water",`<h2>Water colour</h2><p>Preview a tint for all pools. It won't change who visits.</p>
    ${["Clear","Pond","Amber"].map((name,i)=>'<button data-tint="'+i+'" class="ghost">'+name+'</button>').join("")}
    <h3>Water source</h3><p class="note">Choose a source independently of colour. Select Clear to return to plain water.</p>
    <select id="source" style="width:100%;font:inherit;padding:10px">${sources.map(([name],i)=>'<option value="'+i+'" '+((j.source||0)===i?"selected":"")+'>'+name+'</option>').join("")}</select>
    <p id="source-hint"></p>
    <button class="primary" id="tint-save">Keep water</button><button class="text" data-close>Cancel</button>`);
  const selectTint=i=>{
    choice=i;
    for(const b of document.querySelectorAll("[data-tint]"))b.className=+b.dataset.tint===i?"primary":"ghost";
    waterPreview=i;
  };
  for(const b of document.querySelectorAll("[data-tint]"))b.onclick=()=>selectTint(+b.dataset.tint);
  selectTint(prior);
  $("source").onchange=()=>$("source-hint").textContent=sources[+$("source").value][1];
  $("source").onchange();
  $("tint-save").onclick=()=>{j.waterTone=choice;j.source=+$("source").value;rescan();save();closeSheet();};
}
let waterPreview;
function studioMenu(){
  const j=jar();
  const rows=[["season","Season",seasons],["weather","Weather",weather],["trim","Finish",trims]];
  sheet("studio",'<h2>Dress the jar</h2><p class="note">The dial still sets story conditions. These touches are just for looks.</p>'+
    rows.map(([key,label,list])=>'<label>'+label+' <select id="'+key+'">'+list.map((name,i)=>
      '<option value="'+i+'" '+(i===(j[key]||0)?"selected ":"")+(key==="trim"&&i===1&&stage.shape?"disabled":"")+'>'+name+'</option>').join("")+'</select></label>').join("")+
    '<button class="ghost" id="water-looks">Water source &amp; colour</button><button class="ghost" id="album-edit">Four views · seasonal album</button><button class="primary" data-close>Done</button>');
  for(const [key] of rows)$(key).onchange=()=>{j[key]=Number($(key).value);dirtySave();};
  $("water-looks").onclick=waterMenu;
  $("album-edit").onclick=albumEditor;
}
function albumEditor(){
  const j=jar(),panels=j.panels||[];
  sheet("season-book",'<h2>Four views</h2><canvas id="prints" width="600" height="820" style="width:100%"></canvas>'+
    '<input maxlength="28" id="caption" aria-label="Picture caption" placeholder="Caption for this view">'+
    Array.from({length:4},(_,i)=>'<button class="ghost" data-print="'+i+'">'+(panels[i]?"Replace":"Capture")+' view '+(i+1)+'</button>').join("")+
    '<button class="primary" id="print-save" disabled>Save album</button><button class="text" data-close>Back to garden</button>');
  const canvas=$("prints"),button=$("print-save");
  printAlbum(canvas,panels).then(()=>{button.disabled=!panels.some(Boolean);}).catch(()=>toast("Replace a missing picture"));
  button.onclick=()=>{
    const data=canvas.toDataURL();
    if(native)return post("picture",data);
    const a=document.createElement("a");a.href=data;a.download="four-views.png";a.click();
  };
  for(const b of $("sheet").querySelectorAll("[data-print]"))b.onclick=()=>{
    const i=Number(b.dataset.print);
    const caption=$("caption").value.trim()||seasons[j.season||0];
    const capture=()=>{
      const o=stage.orbit,old={...o,target:o.target.clone()};
      if(j.view)applyView(j);
      stage.update(0);decorate(j);
      const image=snapshot();
      Object.assign(o,old);stage.update(0);decorate(j);
      const prior=j.panels;
      j.panels=panels.slice();j.panels[i]={image,caption,at:growthTime()};
      if(!save())j.panels=prior;
      albumEditor();
    };
    if(!panels[i])return capture();
    sheet("replace",'<h2>Replace view '+(i+1)+'?</h2><button id="yes-print" class="primary">Replace picture</button><button id="no-print" class="ghost">Keep picture</button>');
    $("yes-print").onclick=capture;$("no-print").onclick=albumEditor;
  };
}
const globes=["Original","Warm","Neutral","Cool"];
const globeColors=[null,"#ffaf57","#fff5dc","#acd9ff"];
const adjustable=t=>["lantern","hanglantern","lamp","paper","fairy"].includes(t);
const fixtures=()=>[...props.values()].map(p=>p.rec).filter(r=>r.isLight);
function lightList(offset=0) {
  const rows=fixtures();
  sheet("fixtures",'<h2>Garden lights</h2><p class="note">'+rows.filter(r=>r.on).length+' of '+rows.length+' lit · Tap a light to switch it.</p><button class="ghost" id="batch">Turn all '+(rows.some(r=>r.on)?"off":"on")+'</button>'+
    rows.map((r,i)=>{
      const pos=props.get(r.id).obj.getWorldPosition(new THREE.Vector3());
      const where=[pos.z<-.3?"Back":pos.z>.3?"Front":"Middle",pos.x<-.3?"left":pos.x>.3?"right":"centre"].join(" ");
      thumbs[r.t] ||= renderThumbs([r.t])[r.t];
      return `<button class="entry" data-switch="${i}" aria-pressed="${r.on}"><span><img alt="" src="${thumbs[r.t]}"></span>
        <div><b>${PROPS[r.t].name} · ${r.on?"On":"Off"}</b><br>${where}</div><i aria-hidden="true"></i></button>`+
        (adjustable(r.t)?`<button class="ghost" data-globe="${i}" aria-label="${PROPS[r.t].name}, ${where}, globe ${globes[r.globe||0]}. Change colour"><i style="background:${globeColors[r.globe]||PROPS[r.t].light.color}" aria-hidden="true"></i>Globe · ${globes[r.globe||0]} ↻</button>`:"");
    }).join("")+'<button class="text" id="back-light">Back to light</button><button class="text" data-close>Done</button>');
  $("sheet").scrollTop=offset;
  $("back-light").onclick=chooseMood;
  const toggle=list=>{
    group++;
    for(const r of list)push({k:"tap",id:r.id});
    lightList($("sheet").scrollTop);
  };
  $("batch").onclick=()=> {
    const lit=rows.filter(r=>r.on);
    toggle(lit.length?lit:rows);
  };
  for(const b of $("sheet").querySelectorAll("[data-switch]"))b.onclick=()=>toggle([rows[b.dataset.switch]]);
  for(const b of $("sheet").querySelectorAll("[data-globe]"))b.onclick=()=>{
    const r=rows[b.dataset.globe];
    group++;
    push({k:"globe",id:r.id,v:((r.globe||0)+1)%globes.length});
    lightList($("sheet").scrollTop);
  };
}
const skies={manual:"Story dial",clock:"Local time",sunrise:"Sunrise",moon:"Moonlight"};
// Small self-contained illustrations keep the dial usable offline.
function skyIcon(id) {
  const [sky,land]={
    morning:["#8bd4e5","#357353"],golden:["#ffb963","#924830"],rain:["#445879","#27344e"],
    dusk:["#967abb","#403961"],manual:["#cce0af","#35634a"],clock:["#c6e5e6","#235461"],
    sunrise:["#ffb29a","#ac5547"],moon:["#384e80","#1c2953"]
  }[id];
  const clock=id==="clock"||id==="manual";
  const art=clock?
    `<circle cx="20" cy="20" r="14" fill="#fff9df" stroke="${land}" stroke-width="2"/><path d="${id==="clock"?"M20 10v10l7 4":"M16 25l4-16 4 16z"}" fill="none" stroke="${land}" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/>` :
    (id==="rain"?'<path d="M9 20a5 5 0 0 1 2-10 8 8 0 0 1 15 1 5 5 0 0 1 2 9Z" fill="#dae7fb"/><path d="M12 22l-2 5m10-5-2 5m10-5-2 5" stroke="#92dcff" stroke-width="2"/>':
    id==="moon"?'<path d="M22 5a11 11 0 1 0 9 15A12 12 0 0 1 22 5" fill="#fff6ce"/><path d="M8 10h5m-2.5-2.5v5M29 9h5m-2.5-2.5v5" stroke="white"/>':
    `<circle cx="20" cy="${id==="morning"?14:id==="golden"?19:25}" r="10" fill="#fff4b0"/>`)+
    `<path d="M0 24Q10 19 23 27L40 21V40H0Z" fill="${land}" opacity=".6"/><path d="M0 27Q14 33 40 24V40H0Z" fill="${land}"/>`+
    (id==="dusk"?'<g fill="#ffef81"><circle cx="8" cy="21" r="2"/><circle cx="30" cy="10" r="2"/><circle cx="26" cy="31" r="2"/></g>':"");
  return `<svg class="sky-icon" aria-hidden="true" viewBox="0 0 40 40"><rect width="40" height="40" fill="${sky}"/>${art}</svg>`;
}
function chooseMood() {
  const j=jar(), count=fixtures().length;
  sheet("mood",`<h2>Turn the dial</h2><p class="note">Story · ${MOODS[stage.moodIndex].name}. Choose weather to invite visitors.</p><div class="menu-pair">`+
    MOODS.map((m,i)=>`<button class="${stage.moodIndex===i?"primary":"ghost"}" data-mood="${i}" aria-pressed="${stage.moodIndex===i}">${skyIcon(m.id)}<span>${m.name}</span></button>`).join("")+
    '</div>'+(count?`<button class="ghost" id="fixtures">Garden lights · ${count}</button>`:"")+
    '<h3>Window light</h3><p class="note">Only changes the view. Rain and story goals stay the same. Local sunrise and sunset are approximate.</p><div class="menu-pair">'+
    Object.entries(skies).map(([id,label])=>{
      const active=id===(j.sky||"manual");
      return `<button class="${active?"primary":"ghost"}" aria-pressed="${active}" data-sky="${id}">${skyIcon(id)}<span>${label}</span></button>`;
    }).join("")+
    `</div><button class="ghost" id="bright" aria-pressed="${!!j.bright}">Bright editing · ${j.bright?"On":"Off"}</button><button class="text" data-close>Back</button>`);
  if(count)$("fixtures").onclick=()=>lightList();
  for(const b of $("sheet").querySelectorAll("[data-sky]"))b.onclick=()=>{
    j.sky=b.dataset.sky;
    save(); closeSheet(); updateOrder();
  };
  $("bright").onclick=()=>{j.bright=!j.bright;save();closeSheet();};
  if(guiding() && lessonItem==="mood"){
    const target=$("sheet").querySelector(story()?'[data-mood="2"]':'[data-mood="3"]');
    target.querySelector("span").textContent+=story()?" · Invite a snail":" · Invite a firefly";
    target.classList.add("suggested");
  }
  const dressButton=document.createElement("button");
  dressButton.className="ghost";dressButton.id="studio";dressButton.textContent="Season, weather & jar finish";
  $("sheet").lastElementChild.before(dressButton);dressButton.onclick=studioMenu;
  for (const b of document.querySelectorAll("[data-mood]")) b.onclick = () => {
    j.sky="manual"; group++; push({k:"mood",v:Number(b.dataset.mood)}); closeSheet(); updateOrder();
  };
}
$("mood").onclick = chooseMood;

// ---------- Field Journal ----------
const notes = {
  // https://www.bumblebeeconservation.org/learn-about-bumblebees/faqs/what-is-buzz-pollination/
  bee:"Bumblebees can shake pollen loose by buzzing.",
  // https://news.wsu.edu/news/2026/07/23/dr-universe-explains-how-butterflies-taste-with-their-feet/
  butterfly:"Butterflies can taste with their feet.", blue:"A butterfly can taste a leaf by landing on it.",
  // https://citybugs.tamu.edu/factsheets/household/beetles-house/what-are-beetles/
  beetle:"Hard wing covers protect a beetle’s delicate flying wings.",
  // https://ipm.ucanr.edu/home-and-landscape/distinguishing-caterpillar-like-larvae/
  caterpillar:"Caterpillars are young butterflies or moths.",
  // https://home.nps.gov/articles/000/nature-watch-flying-jewels-living-flashes-of-light.htm
  dragonfly:"Before they fly, dragonflies live as wingless nymphs.",
  // https://www.rspb.org.uk/whats-happening/big-garden-birdwatch/most-common-garden-birds-uk
  robin:"European robins sing even in winter.",
  // https://www.wildlifetrusts.org/wildlife-explorer/mammals/wood-mouse
  mouse:"The wood mouse is also called the long-tailed field mouse.",
  // https://www.wildlifetrusts.org/what-do-if-you-find-wild-animal/help-hedgehog
  hedgehog:"European hedgehogs can sleep through much of winter.", snow:"Hibernating hedgehogs sometimes wake to change nests.",
  // https://hgic.clemson.edu/factsheet/luna-moth/
  silk:"Adult luna moths live on the energy they stored as caterpillars.",
  gold:"Ladybirds belong to the beetle family of insects.",
  // https://www.rhs.org.uk/biodiversity/ladybirds
  ladybird:"Many ladybirds eat tiny insects called aphids.",
  // https://edis.ifas.ufl.edu/publication/IN396
  snail:"A garden snail glides on one wide, muscular foot.",
  // https://www.wildlifetrusts.org/wildlife-explorer/invertebrates/moths/chimney-sweeper
  moth:"Some moths fly in daylight. The chimney sweeper loves sunshine.",
  // https://www.nps.gov/rlc/ogbfrec/synchronic-firefly-research-at-congaree.htm
  firefly:"Different kinds of fireflies have their own flashing rhythms.",
};
function exportPicture(source){
  if(native){
    const data=source.toDataURL();
    if(!data.startsWith("data:image/png;base64,"))throw Error("Empty PNG");
    post("picture",data);
  }else{
    source.toBlob(blob=>{
      if(!blob)return toast("Try the picture again");
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);a.download="little-jar-world.png";a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    });
  }
}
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
  // Match the precise bounds used by portrait() when aiming past an obstruction.
  const center = new THREE.Box3().setFromObject(g,true).getCenter(new THREE.Vector3());
  const [x,y] = screenOf(center);
  setRay(x,y);
  const solids = [...propMeshes(),ground.surface];
  if (wildlife.friend.visible) wildlife.friend.traverse(o=>{if(o.isMesh) solids.push(o);});
  const blocker = raycaster.intersectObjects(solids,false)[0];
  if (x<10 || x>innerWidth-10 || y<10 || y>$("photobar").getBoundingClientRect().top ||
      (blocker && blocker.distance < stage.camera.position.distanceTo(center)-.04)) {
    toast("Move the guest into clear view"); return;
  }
  const id = wildlife.current.id;
  const old=saveState.journal[id],candidate=snapshot(),name=guestName(wildlife.current);
  if(!candidate.startsWith("data:image/"))throw Error("Empty picture");
  const commit=()=>{
    saveState.journal[id]=candidate;
    if(!save()){
      if(old)saveState.journal[id]=old;
      else delete saveState.journal[id];
      return toast("Journal unchanged · free some space");
    }
    toast("Journal updated · "+name);
    $("photo-save").textContent="Retake";
  };
  if(!old)return commit();
  sheet("replace",'<h2>Keep which portrait?</h2><div class="shelf"><img id="original" width="100%" alt="Original"><img id="candidate" width="100%" alt="New photo"></div><button class="primary" data-close>Keep original</button><button class="ghost" id="replace-photo">Replace with new photo</button>');
  $("original").src=old;$("candidate").src=candidate;
  $("replace-photo").onclick=()=>{closeSheet();commit()};

}
function tinyMenu(){
  if(changed)rescan();
  const found=patches(ground,pond,habitat,jar().cleanup?.flake),seen=saveState.tiny||{};
  sheet("tiny",`<p class="eyebrow">Field Journal · ${neighbours.filter(([id])=>seen[id]).length}/3</p><h2>Tiny neighbours</h2>
    ${neighbours.map(([id,name,event,hint])=>`<div class="card-text"><b>${name}</b> ${seen[id]?"✓":""}<p>${found[id]?"Habitat ready · "+event:hint}</p>
    ${found[id]||seen[id]?'<button class="primary" data-look="'+id+'">'+(found[id]?"Look closely":"Open sketch")+'</button>':""}</div>`).join("")}
    <details><summary>Five more moments to try</summary><p>Mist glowing mushrooms at dusk. Tap a boat sharing a pool with a lily pad. Light a buoy near driftwood in amber water at dusk. Put a rock rose on red clay in Golden Hour. Serve mint cloud tea or a berry tartlet in the rain for Crumbs.</p></details>
    <button class="ghost" id="micro-motion">${saveState.quietTiny?"Show tiny movement":"Still sketches only"}</button>
    <button class="ghost" id="tiny-back">Field Journal</button><button class="text" data-close>Back to jar</button>`);
  $("micro-motion").onclick=()=>{saveState.quietTiny=!saveState.quietTiny;dirtySave();tinyMenu();};
  $("tiny-back").onclick=journal;
  for(const b of document.querySelectorAll("[data-look]"))b.onclick=()=>{
    const id=b.dataset.look,[,name,event,,caption]=neighbours.find(n=>n[0]===id);
    const active=found[id],j=jar();
    if(active){
      if(id==="shrimp"){
        const now=growthTime();
        j.shrimpBrood ||= {since:now,elapsed:0,seen:0};
        syncBrood(j.shrimpBrood,true,now);
        j.shrimpBrood.seen=broodStage(j.shrimpBrood,now);
      }
      (saveState.tiny||={})[id] ||= growthTime();
      if(id==="pod"){
        if(j.shellMood!=null && j.shellMood!==stage.moodIndex)j.molt=true;
        j.shellMood=stage.moodIndex;
      }
      save();
    }
    const brood=j.shrimpBrood,life=broodStage(brood,growthTime());
    const hidden=id==="pod"&&saveState.hideWorm;
    sfx.unlock();sfx.inspect();
    sheet("look",`<p class="eyebrow">${active?event:"Saved sketch"} · ${new Date(saveState.tiny[id]).toLocaleDateString()}</p><h2>${name}</h2>
      ${plate(id,active&&!saveState.reduced&&!saveState.quietTiny,j.molt,hidden,j.waterTone,life)}
      ${id==="shrimp"&&life===3?'<p>A translucent cast lies on the silt. The young shrimp have shed their shells.</p>':""}
      ${id==="shrimp"&&brood?`<p class="card-text"><b>${broodNames[life]}</b><br>${life===3?"Your little colony is complete.":active?timeLeft(broodNext(brood,growthTime())-growthTime())+" until "+broodNames[life+1].toLowerCase():"Paused · add water over pond mud to continue."}</p>`:""}
      ${id==="shrimp"&&active?'<p class="note">Grow duckweed and a lily pad in this pool. Hatchlings feed on the raft and help each growing water plant once.</p>':""}
      <p>${hidden?"A trail under the bark. Show the worm in the soil window to reveal the grazer.":caption}
      ${id==="pod"&&!hidden?(j.molt?" A little shell lies beside it.":" Try another light and look again for a shed shell."):""}</p>
      <button class="primary" id="tiny-list">Tiny neighbours</button><button class="text" data-close>Back to jar</button>`);
    $("tiny-list").onclick=tinyMenu;
  };
}
function journal() {
  if(changed)rescan();
  const tinyHere=patches(ground,pond,habitat,jar().cleanup?.flake);
  const pages = saveState.journal;
  const condition=(v,i)=>{
    const state=visitorAccess(v);
    if(v.id==="inchworm"&&jar().inchSeen&&!pages[v.id])return "Spotted · take a photo";
    if(state.label)return state.label;
    if([wildlife.current,wildlife.companion].includes(v) && wildlife.guest)return "Visiting now";
    return eligible(v,habitat.facts)?"Habitat ready · tap to watch":access({condition:"Try this habitat"}).label;
  };
  sheet("journal",`<p class="eyebrow">${visitors.filter(v=>!v.base && pages[v.id]).length}/${visitors.filter(v=>!v.base).length} species · ${visitors.filter(v=>v.base && pages[v.id]).length}/4 rare colours</p><h2>Field Journal</h2>
    <button class="ghost" id="observations">Life in the jar · studies &amp; nursery</button>
    <button class="ghost post-link" id="journal-post">✉ Seed Post · Letters between gardens</button>
    <button class="ghost" id="tiny">Tiny neighbours · ${neighbours.filter(([id])=>saveState.tiny?.[id]).length}/3${neighbours.some(([id])=>!saveState.tiny?.[id]&&tinyHere[id])?" · Look now":""}</button>
    <button class="ghost" id="journal-soil">${surveyNow.worm?"Worm trail found":"Find a worm"} · Under the moss</button>
    <p class="note">Visitors come to your habitat. Tap a guest to watch for it, then save a photo.</p>
    ${visitors.map((v,i)=>`<button class="entry" data-visit="${v.id}"><span>${pages[v.id]?'<img alt="">':"?"}</span><div><b>${guestName(v)}</b><br><strong class="habitat-state">${condition(v,i)}</strong>${v.hint}${pages[v.id]?"<br>"+(v.note||notes[v.id]):""}</div></button>`).join("")}
    <button class="primary" data-close>Back to jar</button>`);
  $("journal-post").onclick=()=>mail.open(journal);
  $("observations").onclick=lifeMenu;
  $("tiny").onclick=tinyMenu;
  $("journal-soil").onclick=soilWindow;
  for (const b of document.querySelectorAll("[data-visit]")) {
    const id = b.dataset.visit, v = visitors.find(v => v.id === id);
    if (pages[id]) b.querySelector("img").src = pages[id];
    const watch = () => {
      if(id==="inchworm")return walkPage(journal);
      if (visitorAccess(v).kind==="paid")return post("store","visitors");
      if (v.base && !pages[v.base]) { closeSheet(); toast("Photograph the "+v.base+" first"); return; }
      if(wildlife.companion===v)wildlife.swap();
      if (wildlife.current === v) { closeSheet(); focusGuest(); return; }
      wildlife.hide(); wildlife.pin = id; wildlife.wait = 1;
      closeSheet(); toast(eligible(v,habitat.facts) ? "Watch for the "+id : v.hint);
    };
    b.onclick = () => {
      if (!pages[id]) return watch();
      sheet("page",`<p class="eyebrow">Field Journal · ${guestName(v)}</p><img id="specimen" class="print" alt="${id}">
        <p class="card-text">${v.note||notes[id]}</p><p class="note">${v.hint}</p>
        <button class="primary" id="again">Photograph again</button>
        <button class="ghost" id="pages">All guests</button>`);
      $("specimen").src = pages[id];
      $("again").onclick = watch; $("pages").onclick = journal;
    };
  }
}
$("journal").onclick = journal;
let savedOrbit,finishPortrait,restoreSelection;
function focusGuest() {
  if (!wildlife.guest) return;
  focusPoint(wildlife.guest.position,wildlife.guest);
}
$("visitor").onclick = ()=>{
  if(!wildlife.companion)return focusGuest();
  sheet("guests",'<h2>Two visitors</h2>'+[wildlife.current,wildlife.companion].map((v,i)=>
    '<button class="ghost" data-guest="'+i+'">Photograph '+guestName(v)+'</button>').join("")+'<button class="text" data-close>Back</button>');
  for(const b of $("sheet").querySelectorAll("[data-guest]"))b.onclick=()=>{
    if(Number(b.dataset.guest))wildlife.swap();
    focusGuest();
  };
};
function restoreView() {
  if (savedOrbit) { Object.assign(stage.orbit,savedOrbit); savedOrbit = null; }
}


// ---------- sheets, toasts, hints ----------
let shelfView;
function clearShelf(){shelfView?.dispose();shelfView=null;}
function sheet(kind, html) {
  if($("veil").hidden)fieldSelection=selected;
  mail.dispose();
  $("sheet").style.removeProperty("--post-ink");
  $("sheet").style.removeProperty("--post-paper");
  if(clothVisit&&kind!=="wiped")finishVisit(false);
  endRemove();
  endPour(); acting.stop();
  clearShelf();
  endCarry(); select(null);
  $("sheet").scrollTop=0;
  $("sheet").dataset.kind = kind;
  $("sheet").innerHTML = html;
  $("veil").hidden = false;
  $("sheet").querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeSheet));
}
function closeSheet() {
  mail.dispose();
  finishVisit(false);
  if(["menu","life","walk","journal","shelf","pondlife","discoveries"].includes($("sheet").dataset.kind)&&props.has(fieldSelection))select(fieldSelection);
  fieldSelection=null;
  waterPreview=undefined; clearShelf(); $("veil").hidden = true; changed = true; }
// Keep the backdrop in place through touch release. iOS WebKit can retarget
// the synthesized click to Undo underneath a backdrop hidden on pointerdown.
$("veil").onclick = e => { if (e.target === $("veil")) closeSheet(); };
let toastTimer = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1600); }
function showHint(t) { $("hint").textContent = t; $("hint").hidden = !t; }
function buzz(ms) { if(native && !saveState.noBuzz)return post("haptic"); if (!saveState.noBuzz && navigator.vibrate && navigator.userActivation?.hasBeenActive!==false) try { navigator.vibrate(ms); } catch { /* not allowed */ } }

function switchJar(slot) {
  finishVisit(false);
  endRemove();
  if (slotAccess(slot).kind==="paid") { post("store",saveState.jars[slot].worldId); return false; }
  if(jar().cleanup&&slot!==saveState.slot)jar().cleanup.away=true;
  if (!save()) return;
  if(photo)$("photo-done").click();
  if(slot!==saveState.slot){
    clearTimeout(toastTimer);
    $("toast").classList.remove("on");
    $("toast").textContent="";
  }
  inviteSnail=false;mutedNote=null;lastGrowth=0;
  $("rain-note").hidden=$("rain-dismiss").hidden=true;
  walkTarget=null;zoomWalk=false;fieldSelection=null;cleared = null; trayFilter="All"; sampleFor=null; saveState.slot = slot; log = saveState.jars[slot].log;
  redo = []; wildlife.reset(); $("reward").hidden = true;
  rebuild(); applyView(jar());closeSheet(); refreshTray(); setTab("ground"); updateOrder(); save(); return true;
}
function nameJar() {
  sheet("label",`<h2>Name your jar</h2><input id="title" maxlength="28" aria-label="Jar name">
    <button class="primary" id="rename">Save name</button><button class="text" data-close>Cancel</button>`);
  $("title").value = jar().name || world().name;
  $("rename").onclick=()=>{
    jar().name=$("title").value.trim();
    save();closeSheet();toast(jar().name||world().name);
  };
}
// Compose signed keepsakes, so later renovations never change the finale.
async function panorama(el, slots) {
  const ctx=el.getContext("2d");
  ctx.fillStyle="#523626";
  ctx.fillRect(0,0,el.width,el.height);
  ctx.textAlign="center";
  await Promise.all(slots.map(async (i,n)=>{
    const record=saveState.jars[i], img=new Image();
    img.src=record.portrait || record.image || "";
    try {
      await img.decode();
      ctx.drawImage(img,40,8,160,290,6+n*172,6,160,290);
    } catch {
      ctx.fillStyle="#ffe1a1"; ctx.font="42px Georgia";
      ctx.fillText("✦",86+n*172,150);
    }
    ctx.fillStyle="#fff4cf"; ctx.font="italic 26px Georgia";
    ctx.fillText(worlds[homeOf(record,i)].resident,86+n*172,331);
  }));
  if (!el.isConnected) return;
  const link=$("save-shelf");
  link.href=el.toDataURL();
  if(native)link.onclick=e=>{e.preventDefault();post("picture",link.href);};
  link.hidden=false;
}
function natureControl(){
  return `<div class="nature"><b>Nature sounds</b><small>Rain, water and wildlife</small>
    <div role="group" aria-label="Nature sounds">${["Off","Soft","Normal"].map(level=>
      `<button class="ghost" data-nature="${level}" aria-pressed="${level===sfx.natureLevel(saveState)}" ${saveState.muted?"disabled":""}>${level}</button>`).join("")}</div>
    ${saveState.muted?"<small>Unmute all to change nature sounds.</small>":""}</div>`;
}
function wireNature(){
  const buttons=$("sheet").querySelectorAll("[data-nature]");
  for(const b of buttons)b.onclick=()=>{
    saveState.nature=b.dataset.nature;
    saveState.noAmbience=saveState.nature==="Off";
    sfx.unlock();syncAudio();save();
    for(const item of buttons)item.setAttribute("aria-pressed",String(item===b));
  };
}
function soundPanel(){
  const choices=[["muted","All sound"],["noEffects","Touches & tools"],["noMusic","Music box"],["playMusic","Music while building"]];
  sheet("sounds",`<p class="eyebrow">Listening room</p><h2>Sound</h2>${natureControl()}
    ${choices.map(([key,title])=>{
      const on=key==="playMusic"?saveState[key]:!saveState[key];
      return `<button class="ghost garden-switch" data-sound="${key}" aria-pressed="${!!on}" ${key!=="muted"&&saveState.muted?"disabled":""}>${title} · ${on?"on":"off"}</button>`;
    }).join("")}
    <p class="note">Each home has its own tune. The music box also plays in Relax mode when selected.</p>
    <button class="text" id="back-menu">Back to menu</button>`);
  $("back-menu").onclick=()=>gardenMenu();
  wireNature();
  for(const b of $("sheet").querySelectorAll("[data-sound]"))b.onclick=()=>{
    const key=b.dataset.sound;
    saveState[key]=!saveState[key];
    if(key==="playMusic"&&saveState.playMusic)saveState.noMusic=false;
    if(key==="noMusic"&&saveState.noMusic)saveState.playMusic=false;
    const scroll=$("sheet").scrollTop;
    sfx.unlock();syncAudio();save();soundPanel();
    $("sheet").scrollTop=scroll;
    $("sheet").querySelector('[data-sound="'+key+'"]').focus({preventScroll:true});
  };
}
function syncAudio(){
  sfx.settings(saveState);
  sfx.setMuted(!!(suspended||document.hidden||saveState.muted));
}
function timeLeft(ms){
  const minutes=Math.max(1,Math.ceil(ms/60000)),hours=Math.floor(minutes/60);
  return [hours?hours+"h":"",minutes%60?minutes%60+" min":""].filter(Boolean).join(" ");
}
function growingRoom(){
  const now=growthTime(),plants=[...props.values()].map(p=>p.rec).filter(r=>r.mists);
  const candidates=plants.filter(r=>spreads.includes(r.t)&&r.p==null&&growth(r,now)===2);
  const progress=plants.map(r=>{
    const stage=growth(r,now),left=nextGrowthAt(r,stage)-now;
    return {name:PROPS[r.t].name,stage,left,hours:r.hours||4,id:r.id};
  }).sort((a,b)=>a.left-b.left);
  sheet("garden",`<p class="eyebrow">Plant clock</p><h2>Growing in this jar</h2>
    <p class="note">Plants grow while the app is closed. A sunny hour helps only the plants here. It won’t skip nursery stages or change your jar’s age.</p>
    <button class="primary" id="sun-hour" ${progress.some(p=>p.stage<2)?"":"disabled"}>☀ Give an hour of sunshine</button>
    ${plants.length?`<button class="ghost" id="film">Watch growth replay</button>`:"<p>Choose a plant in Things to start.</p>"}
    <button class="ghost" id="plant-mode">Plant as ${saveState.sprout?"sprouts":"grown plants"}</button>
    ${candidates.length?'<button class="ghost" id="preserve">Preserve layout · '+(jar().spread?"off":"on")+'</button>':""}
    ${jar().spread?candidates.map(r=>'<button class="ghost" data-offset="'+r.id+'">Grow a nearby '+PROPS[r.t].name+' · undo anytime</button>').join(""):""}
    ${progress.map(({name,stage,left,hours,id})=>`<button class="plant-row" data-plant="${id}"><b>${name}</b><small>${["Sprout","Growing","Mature"][stage]} · ${hours}h per stage</small>
      ${stage<2?`<progress value="${Math.max(0,1-left/(hours*3600000))}" max="1"></progress><small>${timeLeft(left)} to ${stage?"maturity":"next stage"}</small>`:"<small>Ready for cuttings</small>"}</button>`).join("")}
    <button class="text" data-close>Back to jar</button>`);
  if($("preserve"))$("preserve").onclick=()=>{jar().spread=!jar().spread;save();growingRoom()};
  for(const b of $("sheet").querySelectorAll("[data-offset]"))b.onclick=()=>{
    const r=props.get(+b.dataset.offset).rec;
    if(r.t==="toadstool"&&!habitat.of("log").some(q=>Math.hypot(q.x-r.x,q.z-r.z)<.59&&(habitat.facts.rain||pond.bank(q.x,q.z)))){
      toast("Place a log nearby in rain or beside a pool");return;
    }
    const patch=newPatch(r,[...props.values()].map(p=>p.rec),ground,pond,R);
    if(!patch){toast("Leave a clear patch of suitable soil nearby");return}
    closeSheet();group++;push({k:"add",id:nextId,...patch});updateOrder();save();
  };
  $("sun-hour").onclick=()=>{
    if(advancePlants(plants,growthTime())){
      lastGrowth=0;contactDirty=true;sfx.unlock();sfx.chime();save();growingRoom();
    }
  };
  if($("film"))$("film").onclick=()=>startReplay(true);
  $("plant-mode").onclick=()=>{saveState.sprout=!saveState.sprout;save();growingRoom();};
  for(const b of $("sheet").querySelectorAll("[data-plant]"))b.onclick=()=>{
    const p=props.get(Number(b.dataset.plant));
    if(p)inspectChange({id:p.rec.id,family:p.rec.family,label:PROPS[p.rec.t].name});
  };
  for(const b of $("sheet").querySelectorAll("[data-plant]")){
    const rec=props.get(Number(b.dataset.plant))?.rec;
    if(rec?.nickname)b.querySelector("b").textContent=rec.nickname+" · "+PROPS[rec.t].name;
  }
}
function cabinet(){
  save();
  const book=saveState.naturalist||{finds:[],grown:[]},rank=level(book);
  const icons=["clover","letter","clam","fern","frame","mug","branch","pressframe","pod","frog","honey","glasses"];
  const missing=icons.filter((id,i)=>book.finds.includes(i)&&!thumbs[id]);
  if(missing.length)Object.assign(thumbs,renderThumbs(missing));
  const found=specimens[saveState.newFind];delete saveState.newFind;
  sheet("cabinet",`<p class="eyebrow">Naturalist rank ${rank+1} of ${ranks.length}</p>
    <div class="rank-medal" style="--metal:${finishes[rank][2]};--enamel:${finishes[rank][1]}" aria-hidden="true"><img alt="" src="${thumbs[["clover","buttons","lotus","glasses","nestbox","frog","orchid","tree","globe","star"][rank]]}"></div>
    <h2>${ranks[rank]}</h2>
    ${found?'<p class="card-text">New keepsake · '+found[0]+'</p>':""}
    <p class="note">${book.finds.length} of ${specimens.length} keepsakes · ${book.grown.length} mature plant type${book.grown.length===1?"":"s"}. ${rank<ranks.length-1?"Find any new keepsake to unlock "+finishes[rank+1][0]+".":"All shelf colours are yours."}</p>
    <div class="finishes">${finishes.slice(0,rank+1).map(([title,bg],i)=>`<button data-finish="${i}" style="background:${bg}" aria-pressed="${(book.finish||0)===i}">${title}</button>`).join("")}</div>
    <button class="primary" id="return-shelf">See your shelf</button>
    <div class="keepsakes">${specimens.map(([name,hint],i)=>`<div class="${book.finds.includes(i)?"found":""}"><strong>${book.finds.includes(i)?'<img width="56" height="56" alt="" src="'+thumbs[icons[i]]+'">':"·"}</strong><b>${name}</b><small>${hint}</small></div>`).join("")}</div>
    <button class="text" data-close>Back to jar</button>`);
  $("return-shelf").onclick=shelf;
  for(const b of $("sheet").querySelectorAll("[data-finish]"))b.onclick=()=>{
    book.finish=Number(b.dataset.finish);save();shelf();
  };
}

function shelf() {
  if(log.length)jar().image = snapshot();
  save();
  const book=saveState.naturalist||{finds:[],grown:[]};
  const finish=finishes[book.finish]||finishes[0];

  const slots=saveState.jars.map((j,i)=>i);
  const builds=slots.filter(i=>homeOf(saveState.jars[i],i)===1);
  const homes=slots.filter(i=>!builds.includes(i));
  const finished=homes.filter(i=>saveState.jars[i].stamps.length===6);
  const pin=full&&builds.includes(saveState.pin)?saveState.pin:1;
  const order=full?[...homes,pin,...builds.filter(i=>i!==pin)]:[0,1,...homes.slice(1),...builds.slice(1)];
  sheet("shelf",`<p class="eyebrow">Little Jar Worlds · ${finished.length} of 7 homes</p>
    <h2>${finished.length===7?"Everyone’s home!":"Your shelf"}</h2>
    <button class="ghost" id="cabinet">❧ ${saveState.newFind!=null?"New · ":""}${ranks[level(book)]} · ${book.finds.length}/${specimens.length} keepsakes</button>
    ${finished.length>=4?`<canvas id="panorama" width="${172*finished.length}" height="348" aria-label="Signed jar portraits"></canvas><a hidden download="little-homes.png" id="save-shelf">Save ${finished.length} signed portraits</a>`:""}
    ${!full?'<button id="shelf-store" class="ghost offer-row">🔒 Full Game · View price<br><small>More homes and all Free Build pieces</small></button>':""}
    <div class="shelf">${order.map((i,index)=>{
      const record=saveState.jars[i], w=worlds[homeOf(saveState.jars[i],i)];
      return `${index===8?'</div><details id="drawer"><summary>More builds · '+(order.length-8)+'</summary><div class="shelf">':""}<button class="jar" data-slot="${i}" aria-pressed="${saveState.slot===i}">
        <img alt=""><b></b><small>${w.resident ? w.resident+" · "+record.stamps.length+"/6" : "Free Build"}</small></button>`;
    }).join("")}</div>${order.length>8?"</details>":""}
    ${!story()&&full?'<button class="ghost" id="favourite">Pin this build to the shelf</button>':""}
    <button class="ghost" id="new-slot">${full?"＋ New build":"🔒 New build · Full Game"}</button>
    <button class="primary" id="desk">Field journal &amp; planting layouts</button>
    <button class="ghost" id="all-pieces">${!full?"🔒 All pieces · Full Game":saveState.allPieces?"Free Build · all pieces":access({tray:true}).label+" · Free Build"}</button>
    <button class="text" id="name-jar">Name current jar</button>
    <button class="primary" data-close>Back</button>`);
  if($("shelf-store"))$("shelf-store").onclick=()=>post("store","shelf");
  $("cabinet").onclick=cabinet;
  $("sheet").style.setProperty("--shelf-bg",finish[1]);
  $("sheet").style.setProperty("--shelf-edge",finish[2]);
  if ($("panorama")) panorama($("panorama"),finished);
  for (const b of document.querySelectorAll("[data-slot]")) {
    const i = Number(b.dataset.slot),j=saveState.jars[i],w=worlds[homeOf(saveState.jars[i],i)];
    const forecast={};
    const locked=slotAccess(i).kind==="paid";
    const news=!locked&&recap(j,forecast)[0];
    if(!locked){
      const start=j.log.find(e=>e.started)?.started;
      if(start) b.querySelector("small").textContent+=" · Day "+(1+Math.floor(Math.max(0,growthTime()-start)/86400000));
      const status=(!news&&j.study?.pending)||(j.study?.thriving?"Thriving habitat":j.wide?"Wide bowl":"");
      if(status)b.querySelector("small").textContent+=" · "+status;
      if(!news && forecast.label){
        const tag=document.createElement("small");
        tag.className="habitat-state";
        tag.textContent="Next · "+forecast.label;
        b.append(tag);
      }
    }
    const image = j.image || j.portrait;
    b.querySelector("b").textContent=j.name || w.name;
    if(!locked){
      const tile=document.createElement("canvas");
      tile.width=176;tile.height=192;tile.dataset.live=i;
      b.querySelector("img").replaceWith(tile);
    } else if (image) {
      b.classList.add("pictured");
      b.querySelector("img").src = image;
    }
    else {
      const icon=w.starter[0]||"fern";
      thumbs[icon] ||= renderThumbs([icon])[icon];
      b.querySelector("img").src=thumbs[icon];
    }
    if(!w.resident&&!j.log.length)b.querySelector("small").textContent="Ready to plant";
    else if(!w.resident && !j.name && b.querySelector("small").textContent==="Free Build")b.querySelector("small").hidden=true;
    if(locked){b.querySelector("small").hidden=false;b.querySelector("small").textContent=slotAccess(i).label;}
    else if(w.resident&&j.stamps.length===6){
      const seal=document.createElement("button");
      seal.className="seal";seal.textContent="Signed by "+w.resident;
      seal.onclick=()=>{if(switchJar(i))album();};
      const box=document.createElement("div");box.className="sealed";
      b.replaceWith(box);box.append(b,seal);
    }
    if(!locked){
      const update=news;
      if(update){
        const tile=b.closest(".sealed")||b,wrap=document.createElement("div"),btn=document.createElement("button");
        wrap.className="news-tile";btn.className="ghost";
        btn.textContent="↗ "+update.label;btn.dataset.news=i;
        btn.onclick=()=>{if(switchJar(i))inspectChange(update);};
        tile.replaceWith(wrap);wrap.append(tile,btn);
      }
    }
    b.onclick = () => switchJar(i);
  }
  if($("favourite"))$("favourite").onclick=()=>{saveState.pin=saveState.slot;save();shelf();};
  shelfView=liveShelf(stage.renderer,[...document.querySelectorAll("[data-live]")].sort((a,b)=>(+b.dataset.live===saveState.slot)-(+a.dataset.live===saveState.slot)),saveState.jars,tint,saveState.reduced,growthTime());
  $("desk").onclick=lifeMenu;
  $("name-jar").onclick=nameJar;
  $("new-slot").onclick=()=>{
    if(!full)return post("store","build");
    saveState.jars.push({worldId:"build",log:[],stamps:[],recipes:[]});
    if (!switchJar(saveState.jars.length-1)) saveState.jars.pop();
  };
  $("all-pieces").onclick=()=>{
    if(!full)return post("store","build");
    saveState.allPieces=!saveState.allPieces; save();
    if(!story())refreshTray();
    shelf();
  };
}
// Relax is a temporary camera and lighting override, never a construction edit.
let relaxUntil=0, relaxAz;
function openRelax() {
  endRemove();
  sheet("relax",`<p class="eyebrow">A little quiet</p><h2>Relax with your jar</h2>${natureControl()}
    <button class="ghost" id="daylight">Follow local time · ${saveState.daylight?"on":"off"}</button>
    <button class="ghost" id="music">Music box · ${saveState.music?"on":"off"}</button>
    <button class="primary" data-min="0">Relax until I tap</button>
    <button class="ghost" data-min="25">Focus · 25 minutes</button>
    <button class="ghost" data-min="15">Sleep · 15 minutes</button>
    <button class="text" id="back-menu">Back to menu</button>`);
  $("back-menu").onclick=gardenMenu;
  wireNature();
  for (const key of ["daylight","music"]) $(key).onclick=()=>{
    saveState[key]=!saveState[key];
    if(key==="music"&&saveState.music){saveState.noMusic=false;syncAudio();}
    save(); openRelax();
  };
  for (const b of document.querySelectorAll("[data-min]")) b.onclick=()=>{
    const minutes=Number(b.dataset.min);
    relaxUntil=minutes ? Date.now()+minutes*60000 : 0;
    relaxAz=stage.orbit.az;
    sfx.unlock(); closeSheet(); relaxing=true;
    document.body.classList.add("relax"); stage.resize();
  };
}
function updateRelax(dt) {
  if (relaxUntil && Date.now()>=relaxUntil) { stopRelax(); return; }
  if (!saveState.reduced) stage.orbit.az+=dt*.045;
}
function stopRelax() {
  relaxing=false;
  stage.orbit.az=relaxAz;
  document.body.classList.remove("relax");
  stage.resize(); updateOrder();
}
function setCamera(index) {
  const [az,pol,dist,y]=[[0,1.38,7.1,1.04],[0,.24,5.8,.33],[.37,1.11,4.65,.5],[.35,1.18,jar().wide?9.35:7.4,1.05]][index];
  Object.assign(stage.orbit,{az,pol,dist});
  stage.orbit.target.set(0,y,0);
}
function cameras() {
  sheet("camera",'<h2>Choose a view</h2>'+["Front","Overhead","Close up","Reset view"].map((v,i)=>
    `<button class="ghost" data-cam="${i}">${v}</button>`).join("")+'<button class="text" data-close>Back</button>');
  for (const b of document.querySelectorAll("[data-cam]")) b.onclick=()=>{
    setCamera(Number(b.dataset.cam)); closeSheet();
  };
}
// Little kitchen. Ingredients stay in place, so serving is repeatable.
import {dishes} from "./atelier.js";
const recipeBook = [
  ["Rain picnic","Berry bowl on a stump in Rain","picnic",0,"stump",["berry_bowl"]],
  ["Rain tea","A mug on a stump in Rain","cuppa",0,"stump",["mug"]],
  ["Warm loaf","Dough in the oven, then tap the door","loaf",3,"oven",["dough"]],
  ["Butter toast","Loaf and butter on one rack","toast",3,"rack",["loaf","butter"]],
  ["Jam tart","Dough and jam in the same oven, then tap","tart",3,"oven",["dough","jam"]],
  ["Berry tea","Rest berries on the teapot after Bakery letter six","tea",3,"teapot",["berry_bowl"]],
  ["Herb toast","Loaf and mint on the herb rack","herb",3,"dryer",["loaf","mint"]],
  ["Seed crackers","Dough and a seed dish on the herb rack","crackers",3,"dryer",["dough","seed_dish"]],
  ["Mint cloud tea","Snap mint onto the tiny teapot after Bakery letter six","cloud",3,"teapot",["mint"]],
  ["Berry tartlet","Bake a tart, then set it beside jam on the same cake stand","tartlet",3,"stand",["tart","jam"]],
  ...dishes.map(([title,key,a,b])=>[title,PROPS[a].name+" and "+PROPS[b].name+" on the herb rack after Bakery letter six",key,3,"dryer",[a,b]]),
];
const serves = new THREE.Group();
const vapour = new THREE.MeshBasicMaterial({color:"#fff5d7",transparent:true,depthWrite:false});
const puff = new THREE.SphereGeometry(.017,8,6);
const steam=Array.from({length:4},()=>new THREE.Mesh(puff,vapour));
const treats=new Map();
let serving=null;
function serve(rec,key){
  const parent=props.get(rec.id)?.obj;
  if(!parent)return;
  serves.removeFromParent();serves.clear();
  if(["cloud","tartlet","cuppa","tea","herb","crackers"].includes(key)){
    if(!treats.has(key)){
      const result=buildProp(({cloud:"mug",tartlet:"tart",tea:"mug",cuppa:"mug",herb:"loaf",crackers:"seed_dish"})[key]);
      if(key==="tea")tint(result,3);
      if(key==="cloud"){tint(result,2);result.add(buildProp("mint"));}
      if(key==="tartlet"){
        const berries=buildProp("berry_bowl");
        berries.position.y=.048;berries.scale.setScalar(.58);result.add(berries);
      }
      if(key==="herb")result.add(buildProp("mint"));
      if(key==="crackers")result.scale.set(1.45,.54,1.45);
      treats.set(key,result);
    }
    serves.add(treats.get(key));
  }
  if(key==="loaf" || key==="tart" || dishes.some(d=>d[1]===key)){
    if(!treats.has(key))treats.set(key,buildProp(key));
    serves.add(treats.get(key));
  }
  if(key!=="picnic")serves.add(...steam);
  serves.position.set(key==="coffee"?-.112:0,key==="coffee"?.145:key==="toast"?.23:key==="picnic"?.28:.36,0);
  parent.add(serves);
  serving={rec,key,t:0};
  wildlife.cafe=!!habitat.facts.rain && ["cloud","tartlet"].includes(key);
  if(world().resident && key!=="coffee")wildlife.celebrate(key==="picnic"?3:key==="loaf"?1:key==="toast"?2:3);
}
function kitchenFrame(dt){
  if(!serving)return;
  const {key,rec}=serving, t=serving.t+=dt;
  if(t>3 || props.get(rec.id)?.obj!==serves.parent){
    serves.removeFromParent();serving=null;return;
  }
  serves.scale.setScalar(saveState.reduced?1:Math.min(1,t*4,(3-t)*3));
  vapour.opacity=saveState.reduced?0:.52*Math.min(1,3-t);
  steam.forEach((o,i)=>{
    const u=(t*.73+i*.25)%1;
    o.position.set(Math.sin(6*u+i)*.032,.102+u*.19,0);
    o.scale.setScalar(.3+Math.sin(u*Math.PI));
  });
}
function recipes(){
  sheet("recipes",'<p class="eyebrow">Little kitchen</p><h2>Recipe book</h2>'+
    recipeBook.map(([title,desc,key,home],i)=>{
      const ready=saveState.jars.some(j=>j.recipes.includes(key));
      const icon=({cloud:"mint",tartlet:"tart",tea:"teapot",cuppa:"mug",herb:"mint",crackers:"seed_dish"})[key]|| (key==="picnic"?"berry_bowl":key==="toast"?"butter":key);
      thumbs[icon] ||= renderThumbs([icon])[icon];
      return `<button class="entry" data-kitchen="${i}"><span><img alt="" src="${thumbs[icon]}" style="filter:${ready?"none":"brightness(.18)"}"></span><div><b>${ready?"✓ ":""}${title}</b><br>${desc}<br><small>${worlds[home].name} · ${access({home:homeIds[home],goal:ready?"":"Earn by cooking"}).label||"Discovered"}</small></div></button>`;
    }).join("")+'<button class="primary" data-close>Done</button>');
  for(const b of document.querySelectorAll("[data-kitchen]"))b.onclick=()=>cook(Number(b.dataset.kitchen));
}
function cook(index){
  const [title,desc,key,home,base,parts]=recipeBook[index];
  if(homeAccess(home).kind==="paid")return post("store",homeIds[home]);
  if(story() && slotType()!==home && !switchJar(saveState.jars.findIndex((j,i)=>homeOf(j,i)===home)))return;
  rescan();
  const stations=habitat.of(base).map(r=>({r,types:children(r.id).map(c=>c.rec.t)}));
  const match=stations.sort((a,b)=>parts.filter(t=>b.types.includes(t)).length-parts.filter(t=>a.types.includes(t)).length)[0];
  const need=!match?base:parts.find(t=>!match.types.includes(t));
  const rain=["cuppa","picnic"].includes(key) && !habitat.facts.rain;
  const conflict=match && (key==="loaf" && match.types.includes("jam") ||
    need && match.types.length>=PROPS[base].sockets.length);
  const locked=need && !available().includes(need);
  const hint=locked&&need==="tart"?"Bake dough and jam in one oven, then tap its door.":locked?"Earn "+PROPS[need].name+" in "+worlds[home].name+" first.":
    conflict?"Make room by moving "+PROPS[match.types.find(t=>!parts.includes(t))].name+" off the "+PROPS[base].name+".":
    need?"Add "+PROPS[need].name+(match?" to the same "+PROPS[base].name:"")+".":rain?"Choose Rainy Night.":"Everything is ready. You can keep all your ingredients.";
  sheet("cook",`<p class="eyebrow">Little kitchen</p><h2>${title}</h2><p>${desc}</p><p class="card-text">${hint}</p>
    <button class="primary" id="serve">${locked||conflict?"Back to jar":need?"Find "+PROPS[need].name:rain?"Change weather":"Serve"}</button>
    <button class="text" id="back-recipes">All recipes</button>`);
  $("back-recipes").onclick=recipes;
  $("serve").onclick=()=>{
    closeSheet();
    if(locked||conflict)return;
    if(need || rain){
      findItem(need||"mood");
      if(need && match && carry){
        carry.station=base;showTargets(need);showHint("Tap a gold dot on the "+PROPS[base].name);
      }
      return;
    }
    if(base==="oven")tapProp(match.r.id);
    else {if(!jar().recipes.includes(key))jar().recipes.push(key);dirtySave();refreshTray();serve(match.r,key);sfx.chime();toast(title+" served");}
    updateOrder();
  };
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
  if(!saveState.reduced) $("beads").animate([{opacity:0},{opacity:.75,offset:.01},{opacity:0}],120000);
  if(stage.moodIndex===3)effects.start("spores",habitat.of("glowshrooms").find(r=>r.on&&r.p==null),jar(),pond,habitat);
  sfx.place("leaf"); save();
  toast(helped ? "Mist · 30 minutes closer to growing" : "All watered for this stage");
};
$("home").onclick=shelf;
// Reuse the actual miniature artwork so that menu shortcuts match the tray.
const menuPieces={
  shelf:"shelf",life:"mosscradle","m-mix":"player","m-sound":"bell",relax:"hammock",views:"frame",
  lighting:"lantern",glass:"globeplant","m-first":"signpost",kitchen:"berrycake",growth:"clock",
  "m-help":"books","next-garden":"letter",store:"star",manage:"drawer",privacy:"inkpot",
  motion:"cottonkite",haptics:"chime","m-quality":"crystal",restore:"foldmap","settings-price":"star"
};
function decorateMenu(){
  for(const [id,piece] of Object.entries(menuPieces)){
    const b=$("sheet").querySelector("#"+id);
    if(!b)continue;
    const label=document.createElement("span");
    label.append(...b.childNodes);
    const icon=new Image();
    icon.src=thumbs[piece];icon.alt="";icon.className="menu-piece";
    b.append(icon,label);
    b.classList.add("pictured");
  }
  const prefs=$("preferences");
  prefs.querySelector("summary").insertAdjacentHTML("afterbegin",
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M3 6h4m6 0h8M3 12h10m6 0h2M3 18h3m6 0h9"/><circle cx="10" cy="6" r="2.5"/><circle cx="16" cy="12" r="2.5"/><circle cx="9" cy="18" r="2.5"/></svg>');
  prefs.querySelector("summary").addEventListener("click",()=>{
    if(!prefs.open)requestAnimationFrame(()=>{if(prefs.open)prefs.scrollIntoView({block:"start"});});
  });
  for(const [id,on] of [["motion",!saveState.reduced],["haptics",!saveState.noBuzz],["m-quality",stage.post]]){
    $(id).setAttribute("aria-pressed",String(!!on));
    $(id).classList.add("garden-switch");
  }
  $("m-sound").setAttribute("aria-pressed",String(!!saveState.muted));
}
let menuScroll=0,menuFocus="",settingsOpen=false;
$("menu").onclick=()=>{
  fieldSelection=selected;
  menuScroll=0;menuFocus="";settingsOpen=false;
  gardenMenu();
};
function gardenMenu(){
  const card=activeCard();
  const next=card?"Letter "+(jar().stamps.length+1)+" · "+card.title:
    story()?"Visit your finished postcards":log.length?"Find a visitor":"Choose a starter garden";
  sheet("menu",`
    <img class="fern-banner" src="fern-menu.jpg" alt="Little Jar Worlds">
    <div class="jar-heading"><h2 id="garden-title"></h2><button class="primary" data-close>Back to jar</button></div>
    <button id="next-garden" class="ghost"><small>${card?"Earn a gift":"Explore"}</small>${next}</button>
    <div class="menu-pair"><button class="ghost" id="shelf">Your shelf</button><button class="ghost" id="life">${jar().nests?.pondFrog&&!jar().pondRead?"• ":""}Life in the jar</button></div>
    ${native&&!temporaryReview?`<button class="ghost offer-row" id="store">${full?"Full Game owned · Restore purchases":"Full Game · View price"}</button>`:""}
    <div class="menu-pair"><button class="ghost" id="m-mix">Sound settings</button><button class="ghost" id="m-sound">${saveState.muted?"Unmute":"Mute"} all</button></div>
    <details id="preferences" ${settingsOpen?"open":""}><summary>Settings</summary><div class="garden-options"><div class="menu-pair">
      <button class="ghost" id="motion">Motion · ${saveState.reduced?"reduced":"full"}</button>
      <button class="ghost" id="haptics">Haptics · ${saveState.noBuzz?"off":"on"}</button>
      <button class="ghost" id="m-quality">Graphics · ${stage.post?"best":"fast"}</button>
      ${native?`<button class="ghost" id="privacy">Privacy · v${appVersion}</button>`:""}
    </div>
    ${native?`${!temporaryReview?`
      ${!full?'<button class="ghost" id="settings-price">See Full Game price</button>':""}
      <button class="ghost" id="restore">Restore purchases</button>`:""}
      <h3>More games</h3>
      <button class="text" data-game="snack-haul">Snack Haul</button>
      <button class="text" data-game="snack-karts">Snack Karts</button>
      <button class="text" data-game="tabletop-hole">Tabletop Hole</button>`:""}
    <p class="note">Pond Life · ${catalogue(1,[],true).length} pieces across seven homes · ${visitors.filter(v=>!v.base).length} visitor species</p>
    </div></details>
    <h3>View</h3>
    <div class="menu-pair"><button class="ghost" id="relax">Relax &amp; focus</button>
      <button class="ghost" id="views">Camera views</button>
      <button class="ghost" id="lighting">Light · ${jar().sky && jar().sky!=="manual"?skies[jar().sky]:MOODS[stage.moodIndex].name}</button>
      ${!story()&&!jar().wide?'<button class="ghost" id="glass">Glass · '+shapes[jar().shape||0]+'</button>':""}</div>
    <h3>Explore</h3>
    <div class="menu-pair">
      ${saveState.slot===0||!story()?'<button class="ghost" id="m-first">'+(guiding()?"Pause guide":story()?"My first jar":"A firefly pond")+'</button>':""}
      <button class="ghost" id="kitchen">Recipe book</button>
      <button class="ghost" id="growth">Plant clock</button>
      <button class="ghost" id="m-help">How to play</button>
    </div>
    <button class="text" id="manage">Manage jar</button>`);
  decorateMenu();
  $("garden-title").textContent=jar().name||world().name;
  $("sheet").scrollTop=menuScroll;
  if(menuFocus)$(menuFocus)?.focus({preventScroll:true});
  for(const b of $("sheet").querySelectorAll("button"))b.addEventListener("click",()=>{
    menuFocus=b.id;menuScroll=$("sheet").scrollTop;settingsOpen=$("preferences").open;
  });
  $("next-garden").onclick=story()?showOrder:log.length?journal:layouts;
  if(native){
    if($("store"))$("store").onclick=()=>full?post("restore"):post("store","menu");
    if($("settings-price"))$("settings-price").onclick=()=>post("store","settings");
    if($("restore"))$("restore").onclick=()=>post("restore");
    $("privacy").onclick=()=>post("privacy");
    for(const link of $("preferences").querySelectorAll("[data-game]"))link.onclick=()=>post("more-game",link.dataset.game);
  }
  if($("m-first"))$("m-first").onclick=$("first-jar").onclick;
  $("life").onclick=lifeMenu;
  $("shelf").onclick = shelf;
  $("relax").onclick=openRelax;
  $("views").onclick=cameras;
  $("lighting").onclick=chooseMood;
  $("kitchen").onclick=recipes;
  $("motion").onclick=()=>{saveState.reduced=!saveState.reduced;save();gardenMenu();};
  $("haptics").onclick=()=>{saveState.noBuzz=!saveState.noBuzz;save();gardenMenu();};
  if ($("glass")) $("glass").onclick=()=>{
    sheet("glass",'<h2>Choose your glass</h2><p>Your garden stays in place.</p><div class="shelf">'+
      shapes.map((name,i)=>`<button class="ghost" data-glass="${i}">${i===(jar().shape||0)?"✓ ":""}${name}</button>`).join("")+
      '</div><button class="text" id="back-menu">Back</button>');
    $("back-menu").onclick=()=>gardenMenu();
    for(const b of document.querySelectorAll("[data-glass]")) b.onclick=()=>{
      const shape=Number(b.dataset.glass);
      jar().shape=shape; dress(stage,shape); GROUND_U.uFloor.value=floorFor(shape);
      save(); closeSheet(); toast(shapes[shape]);
    };
  };
  $("growth").onclick = growingRoom;
  $("m-mix").onclick=soundPanel;
  $("m-help").onclick = help;
  $("m-sound").onclick = () => { saveState.muted = !saveState.muted; sfx.unlock(); syncAudio(); save(); gardenMenu(); };
  $("m-quality").onclick = () => { chooseGraphics(!stage.post); gardenMenu(); };
  $("manage").onclick=manageJar;
}
function manageJar(){
  sheet("manage",'<h2>Manage jar</h2><p id="managed-name"></p><button class="ghost" id="rename-jar">Rename jar</button><button class="ghost danger" id="m-new">Empty this jar</button><button id="back-menu" class="primary">Back to menu</button>');
  $("managed-name").textContent=jar().name||world().name;
  $("back-menu").onclick=gardenMenu;
  $("rename-jar").onclick=nameJar;
  $("m-new").onclick = () => {
    sheet("confirm",'<h2 id="empty-name"></h2><p class="card-text">Your stamps, journal and gifts are safe. Undo restores the build until your next edit or reload.</p><button class="primary" id="keep-jar">Keep my jar</button><button class="ghost danger" id="c-yes">Empty the jar</button>');
    $("empty-name").textContent="Empty "+(jar().name||world().name)+"?";
    $("keep-jar").onclick=manageJar;
    $("c-yes").onclick = () => { cleared = log; log = []; redo = []; rebuild(); save(); closeSheet(); updateOrder(); };
  };
};

function help() {

  sheet("help", `<p class="eyebrow">How to play</p><h2>Build a tiny world</h2>
    <ul class="howto"><li><b>Ground:</b> pick a layer, from gravel to moss, then drag inside the jar to pour. Layers show through the glass.</li>
    <li><b>Things:</b> drag a thing into the jar. Small things snap onto stumps, logs, benches and books. Vines and hanging lanterns snap to the rim.</li>
    <li><b>Tap</b> a lantern to switch it, tap Fern to say hello. Drag a thing to move it. Choose Ground → Remove and tap a piece, or drag it to the bin.</li>
    <li><b>Turn the dial</b> on the desk for morning, golden hour, rain or fireflies.</li>
    <li>Tap Water once in a hollow. Scoop drains connected water first. Build up soil to make a dry bank.</li>
    <li>Undo at the top reverses a stroke. Redo brings it back. Drag Scoop over dry ground to dig.</li>
    <li>Choose Look to turn the jar safely. Pinch to zoom. Reset view centres the jar. Pick a material to build again.</li></ul>
    <button class="primary" data-close>Start building</button>`);
}

// ---------- timelapse replay ----------
function startReplay(growthFilm=false) {
  endRemove();
  if (replay || photo || relaxing) return;
  if (!log.length) { toast("Build something first"); return; }
  acting.stop();endCarry(); select(null); closeSheet();
  const weights = log.map((e) => (e.k === "pour" ? 0.12 : e.k === "mood" ? 3 : 1.4));
  const total = weights.reduce((a, b) => a + b, 0);
  replay = { i: 0, t: 0, dur: 10, acc: 0, weights, total, az0: stage.orbit.az, end: 0 };
  replay.clock = growthTime();
  if(growthFilm===true){
    const plants=[...props.values()].map(p=>p.rec).filter(r=>r.mists);
    if(!plants.length){replay=null;toast("Plant a seedling first");return;}
    replay.until=replay.clock;
    replay.from=plants.reduce((min,r)=>Math.min(min,r.planted),replay.clock);
    replay.clock=replay.from;
    replay.view={...stage.orbit,target:stage.orbit.target.clone()};
    replay.dur=9;
    for(const r of plants)r.stage=null;
  }
  document.body.classList.add("replaying");
  stage.resize();
  wildlife.reset(); if(!replay.view){resetWorld();ground.update(true);}
}
function stepReplay(dt) {
  const rp = replay;
  if (rp.end) { rp.end -= dt; if (rp.end <= 0) stopReplay(); return; }
  rp.t += dt;
  if(rp.view){
    const f=Math.min(1,rp.t/rp.dur);
    rp.clock=rp.from+f*(rp.until-rp.from);
    if(f===1)rp.end=1;
    return;
  }
  const target = (Math.min(rp.t, rp.dur) / rp.dur) * rp.total;
  while (rp.i < log.length && rp.acc + rp.weights[rp.i] <= target + 1e-9) { apply(log[rp.i], false); rp.acc += rp.weights[rp.i]; rp.i++; }
  if(!saveState.reduced) stage.orbit.az = rp.az0 + rp.t * 0.25;
  if (rp.i >= log.length) { rp.end = 2.2; $("endcard").hidden = false; }
}
function stopReplay() {
  if (!replay) return;
  const az = stage.orbit.az,view=replay.view;
  replay = null;
  $("endcard").hidden = true;
  document.body.classList.remove("replaying");
  stage.resize();
  rebuild();
  stage.orbit.az = az;if(view)Object.assign(stage.orbit,view);lastGrowth=0;updateOrder();
}
$("replay").onclick = startReplay;

// ---------- photo mode ----------
$("photo").onclick = () => {
  endRemove();endCarry();photo=true;
  restoreSelection=selected;
  $("photo-extra").hidden=$("photo-compare").hidden=true;
  $("rain-note").hidden=$("rain-dismiss").hidden=true;
  const guest=wildlife.guest&&wildlife.current;
  $("photo-title").hidden=$("photo-save").hidden=!guest;
  $("photo-title").textContent=guest?"Journal · "+guestName(guest):"";
  $("photo-save").textContent=guest&&saveState.journal[guest.id]?"Retake":"Keep in Journal";
  select(null); document.body.classList.add("photo"); stage.resize(); $("blur").value = String(stage.blur); $("blur").parentElement.hidden = !stage.post; };
$("photo-done").onclick = () => { photo = false; finishPortrait?.(); finishPortrait=null;
  if(runRain){
    const {actor,origin,rotation}=runRain;
    actor.position.copy(origin);actor.rotation.copy(rotation);
    wildlife.fern.position.copy(runRain.fernPos);
    wildlife.fern.children[0].position.y=runRain.fernOffset;
    runRain=null;drawRain(null);
  }
  restoreView(); document.body.classList.remove("photo"); stage.resize();stage.update(0);decorate(jar());
  if(props.has(restoreSelection))select(restoreSelection);
  restoreSelection=null;lastGrowth=0; };
$("blur").oninput = () => { stage.blur = Number($("blur").value); };
$("photo-save").onclick = () => {
  try{recordVisitor()}catch{toast("Journal unchanged · try again")}
};
$("export-shot").textContent=native?"Share PNG":"Download PNG";
$("export-shot").onclick = () => {
  // Keep oversampling bounded on memory-constrained phones. Read the
  // pixels before restoring the normal render targets.
  const ratio=stage.dpr;
  const desired=Math.min(2.25,Math.sqrt(2300000/(innerWidth*innerHeight)));
  function capture(){
    stage.render();
    exportPicture(canvas);
  }
  try{
    if(desired>ratio){stage.dpr=desired;stage.resize();}
    capture();
  }catch{
    stage.dpr=ratio;stage.resize();
    try{capture();}catch{toast("Photo could not be saved");}
  }finally{
    if(stage.dpr!==ratio){stage.dpr=ratio;stage.resize();}
  }
};

// ---------- frame ----------
let painted=false;
const mobileGarden=phone || (native && /Android/i.test(navigator.userAgent));
const pacing=native?gardenPacing(performance.now()):null;
if(pacing){
  const wake=()=>pacing.wake(performance.now());
  for(const type of ["pointerdown","pointerup","keydown","wheel","resize"])
    window.addEventListener(type,wake,{capture:true,passive:true});
}
let last = performance.now(), acc = 0;
const fpsEl = $("fps"), showFps = new URLSearchParams(location.search).has("fps");
fpsEl.hidden = !showFps;
const perf = { frames: 0, time: 0, worst: 0, samples: [] };
function frame(now) {
  // The letter has its own miniature. Avoid rendering a second, obscured
  // garden behind it or advancing ambient visitor timers while reading.
  if(suspended||document.hidden||(!$("veil").hidden&&$("sheet").dataset.kind==="post")){last=now;requestAnimationFrame(frame);return;}
  if(!shelfView && pacing && !pacing.draw(now,!painted||pointers.size>0||!!mode||!!carry||!!replay||photo,!$("veil").hidden,phone&&!stage.post&&!relaxing))
    return requestAnimationFrame(frame);
  const elapsed=Math.max(0,(now-last)/1000);
  const dt=Math.min(.05,elapsed); last=now;
  if(shelfView){shelfView.draw(now);return requestAnimationFrame(frame);}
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
  stage.reduced=saveState.reduced;
  if(relaxing) updateRelax(dt);
  stage.setSky(relaxing && saveState.daylight?"clock":jar().sky,jar().bright,homeIds[slotType()]);
  stage.ovenActive=false;
  if (!replay && changed && !carry && mode !== "pour") updateOrder();
  const ageTime = replay ? replay.clock : growthTime();
  const grow = ageTime - lastGrowth >= 1000 || !lastGrowth;
  if (grow) lastGrowth = ageTime;
  pond.tint(waterPreview??(jar().waterTone||0));
  pond.animate(dt, !saveState.reduced && stage.mood.rain > .5);
  // props follow the ground; residents breathe and hop; lamps
  const t = stage.time, lamps = [];
  for (const { rec, obj } of props.values()) {
    const def = PROPS[rec.t];
    if (rec.p == null) {
      obj.position.y = ground.heightAt(rec.x, rec.z) - 0.012; // settle into the ground a little
      if ((def.tags.includes("float")||rec.t==="sailsedge") && pond.at(rec.x, rec.z)) obj.position.y = pond.at(rec.x,rec.z) + .004*Math.sin(t*2+rec.id);
      if (def.align) { ground.normalAt(rec.x, rec.z, tmpV); obj.quaternion.setFromUnitVectors(upV, tmpV).multiply(tmpQ.setFromAxisAngle(upV, rec.r)); }
    }
    if(replay?.view && rec.mists && obj.visible!==(ageTime>=rec.planted)){
      obj.visible=ageTime>=rec.planted;contactDirty=true;
    }
    if (rec.mists && (grow || rec.stage == null || replay?.view && rec.stage!==growth(rec,ageTime))) {
      const prior=rec.stage;
      rec.stage = growth(rec,ageTime);
      if(prior!=null&&rec.stage>prior&&!saveState.reduced&&!replay)unfurl(obj,rec.t,prior,now/1000);
      if(prior!==rec.stage){
        if(seeds.has(rec.t)&&rec.stage===2&&!replay&&prior!=null)changed=true;
        setGrowth(obj,rec.t,rec.stage,rec.sc*(rec.wild && rec.stage===2?1.24:1));
        if(rec.parent)patternLeaves(obj,rec.pattern);
      }
    }
    if(obj.userData.flourish)flowerFrame(obj,now/1000,saveState.reduced||replay);
    if(rec.t==="rockrose"||rec.t==="marigold"){
      const bloom=rec.p==null&&(rec.t==="rockrose"?
        stage.moodIndex===1 && ground.topMaterialAt(rec.x,rec.z)==="clay":
        pond.at(rec.x,rec.z)||pond.bank(rec.x,rec.z));
      obj.scale.x=obj.scale.z=obj.scale.y*(bloom?1.18:.82);
    }
    if(rec.t==="moonflower"){
      const open=stage.moodIndex===3?1:.62;
      obj.scale.x=obj.scale.z=obj.scale.y*open;
    }
    if(rec.t==="lily_pad" && pond.at(rec.x,rec.z) && !saveState.reduced && Math.floor((t+rec.id)/5)!==Math.floor((t+rec.id-dt)/5))pond.ripple(rec.x,rec.z);
    if (rec.t==="bridge" && pond.at(rec.x,rec.z)) obj.position.y=pond.at(rec.x,rec.z);
    if(rec.t==="oven" && rec.on)stage.ovenActive=true;
    if (rec.t==="geode" || rec.t==="oven") setPropLight(obj,rec.on,stage.night,t);
    if(rec.t==="geode" && rec.on)obj.userData.glowMat.emissiveIntensity*=.33;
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
      if (rec.on && def.light.power) { const lp = obj.localToWorld(new THREE.Vector3(def.light.x || 0, def.light.y, 0)); lamps.push({ pos: lp, color: globeColors[rec.globe] || def.light.color, power: def.light.power, groundY: ground.heightAt(lp.x, lp.z) }); }
    }
  }
  if(refreshRunners||grow||replay||changed){
    runners(props,habitat,replay||changed||!habitat);refreshRunners=!!(replay||changed);
  }
  cascade(habitat?.falls||[],props,t,changed||saveState.reduced||replay);
  if(grow&&!replay&&!changed&&pool){
    const j=jar(),n=j.nests?.pondFrog;
    if(n&&n.adult==null&&broodStage(n,ageTime)===3){settleFrog(n,pool,ageTime);dirtySave();}
    if(tidy(j,pool,pond,ageTime))dirtySave();
  }
  drawNursery(jar(),habitat,pond,ground,ageTime,saveState.reduced?0:t,replay||changed);
  actors.draw(jar(),pool,pond,ground,saveState.reduced?0:t,replay||changed,drawNursery.young,broodStage(jar().nests?.pondFrog,ageTime),saveState.quietTiny);
  field(jar(),props,habitat,surveyNow,pond,saveState.reduced?0:t,ageTime,replay&&!replay.view);
  if (!replay && habitat) {
    if(!finishPortrait)wildlife.resident(dt,habitat,story() && jar().stamps.length > 0 && !habitat.of("frog").length,world().resident);
    if(!photo && !acting.play(dt,props,pond,saveState.reduced) && !mode&&!carry&&!changed&&$("veil").hidden&&!relaxing&&!document.hidden)studyFrame(dt,ageTime);
    wildlife.full=full;
    wildlife.update(dt,habitat,saveState.journal,photo || relaxing || !$("veil").hidden || !!carry || !!mode || document.hidden,
      id => { if(id!=="inchworm")toast(guestName(wildlife.current)+" stopped by!"); sfx.chime(); });
    if(wildlife.current?.id==="inchworm"&&wildlife.guest.visible&&habitat.walk?.pose){
      if(zoomWalk&&!photo&&$("veil").hidden){
        zoomWalk=false;
        focusGuest();
      }
      if(photo&&finishPortrait)wildlife.place(wildlife.current,habitat,t);
      const j=jar(),pose=habitat.walk.pose;
      const key=pose==="drop"?"inchDrop":pose==="curl"?"inchCurl":"inchSeen";
      if(!j[key]&&(pose!=="drop"||saveState.reduced||stage.time-walkStart>=3.2)){
        j.inchSeen=j[key]=true;dirtySave();
      }else if(!j.inchSeen){j.inchSeen=true;dirtySave();}
    }else if(wildlife.pin!=="inchworm")walkTarget=null;
    const button=$("visitor");
    if(button.hidden===!!wildlife.guest)button.hidden=!wildlife.guest;
    if(wildlife.guest){
      const label=wildlife.companion?"Photograph · 2 guests":"Photograph "+guestName(wildlife.current);
      if(button.textContent!==label)button.textContent=label;
    }
  }
  tinyActors.draw(ground,pond,saveState.reduced?0:t,saveState.quietTiny||replay||changed||mode==="pour",saveState.hideWorm,broodStage(jar().shrimpBrood,ageTime),jar().cleanup);
  effects.frame(dt,jar(),props,pond,ground,replay||photo||relaxing||carry||mode||!$("veil").hidden||document.hidden||!$("reward").hidden,saveState.reduced);
  kitchenFrame(dt);
  lamps.sort((a, b) => a.pos.distanceToSquared(stage.orbit.target) - b.pos.distanceToSquared(stage.orbit.target));
  stage.setLamps(lamps);
  sfx.rain(jar().weather===3?1:jar().weather===1?.5:stage.mood.rain);
  if(!replay)sfx.nature(dt,stage.moodIndex===3,pond.cells.length>0);
  sfx.record(dt, !replay && (habitat?.facts.music || (relaxing ? saveState.music : saveState.playMusic)),stage.moodIndex,slotType());
  stage.update(dt);
  lessonFrame();
  PROP_UNIFORMS.uSeason.value=jar().season||0;
  GROUND_U.uWet.value = stage.mood.rain; stage.beamU.floorY.value = FLOOR + ground.maxHeight() + 0.12; PROP_UNIFORMS.uTime.value = stage.time; PROP_UNIFORMS.uSunView.value.copy(stage.sunViewDir); PROP_UNIFORMS.uSunCol.value.copy(stage.sun.color).multiplyScalar(Math.min(1.2, stage.sun.intensity / 3));
  if(contactDirty){paintContact(props,PROPS);contactDirty=false;}
  decorate(jar());
  const refreshWall=!replay&&(glassDirty||grow);
  if(refreshWall){
    glassDirty=false;
    const s=jar().glass;
    if(s?.mode&&!mode&&!carry){
      const before=JSON.stringify([s.history,s.border,s.event]);
      checkGlass();
      if(before!==JSON.stringify([s.history,s.border,s.event]))dirtySave();
    }
    $("clear-view").hidden=!s?.mode||!Object.values(s.patches).some(p=>p.active&&!p.cleared);
    $("clear-view").textContent=s?.view===2?"Show growth":"Clear view";
    document.body.classList.toggle("leaf-edge",!!(s?.mode&&s.border&&!s.plain&&s.view!==2));
  }
  const polish=polished();
  stage.glassUniforms.polish.value=polish?1:0;
  drawGlass(jar().glass,replay||carry||selected!=null||mode==="pour",refreshWall,polish);
  if(runRain&&photo&&$("veil").hidden){
    const r=runRain;
    r.u=saveState.reduced?1:Math.min(1,r.u+dt/3.6);
    drawRain(r,ground,pond,stage);
    if(r.u===1&&!r.finished&&!mode){
      const [x,y]=screenOf(r.actor.position);
      if(x>0&&x<innerWidth&&y>0&&y<$("photobar").getBoundingClientRect().top){
        r.finished=true;
        if(r.path)jar().snailShelter=r.path.shelter?.t||"moss";
        earnRain(r.i);
      }
      $("photo-title").textContent=r.finished?rainPages[r.i][1]:"Bring the scene into view";
    }
  }
  if(!photo&&!replay&&!carry&&!mode&&$("veil").hidden&&!relaxing&&!changed){
    if(slotType()===0&&wildlife.models.snail.visible&&!jar().snailTrace){
      jar().snailTrace=true;dirtySave();
    }
    if(grow)showRainNote();
  }
  const still=mobileGarden && saveState.reduced && !changed && !refreshWall &&
    stage.moodT>=1 && !relaxing;
  const redraw=!pacing || pacing.paint(now,still);
  if(redraw)stage.render(still || pacing?.refreshShadow(now));
  if(native && !painted){painted=true;post("painted");}
  if (!replay) placeSelbar();
  // frame timing
  if(pacing?.limited)perf.limited=true;
  if(redraw)perf.frames++;
  perf.time += elapsed; perf.worst = Math.max(perf.worst, elapsed);
  if (perf.time >= 1) {
    const fps = perf.frames / perf.time;
    if(perf.samples.length===60)perf.samples.shift();
    perf.samples.push(fps);
    if (showFps) fpsEl.textContent = `${fps.toFixed(0)} fps · worst ${(perf.worst * 1000).toFixed(0)} ms · ${stage.post ? "best" : "fast"} · ${stage.renderer.info.render.calls} calls · ${(stage.renderer.info.render.triangles / 1000).toFixed(0)}k tris`;
    // slow phone: drop the post effects once, early on
    if (!perf.limited && stage.post && !autoDropped && perf.samples.length >= 3 && perf.samples.length <= 6 && fps < 40 && !document.hidden) { autoDropped = true; stage.setPost(false); toast("Switched to faster graphics"); }
    perf.limited=false; perf.frames = 0; perf.time = 0; perf.worst = 0;
  }
  requestAnimationFrame(frame);
}
let autoDropped = fixedQuality || graphics==="best" || graphics==="fast";
function pop(obj) { if(!saveState.reduced) obj.userData.pop = 0.001; }

window.addEventListener("resize", () => stage.resize());

function newFamily(){
  return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
}
function recap(j,forecast){
  const now=growthTime(),lines=[];
  jobs.forEach((label,job)=>{if(j.cleanup?.news&(1<<job))lines.push({job,label});});
  if(j.cycle && phase(j.cycle.start,now)>j.cycle.seen)lines.push({label:phases[phase(j.cycle.start,now)]+" in the leaf nursery",id:j.cycle.host,family:j.cycle.family,nursery:true});
  function expect(at,label){
    if(at>now && (!forecast.at || at<forecast.at))Object.assign(forecast,{at,label});
  }
  const brood=j.shrimpBrood;
  if(brood && brood.since!=null){
    const step=broodStage(brood,now);
    if(step>brood.seen)lines.push({label:broodNames[step]+" in the pond",shrimp:true});
    if(forecast && step<3)expect(broodNext(brood,now),broodNames[step+1]);
  }
  for(const [key,,names] of families){
    const n=j.nests?.[key];
    if(n?.since==null)continue;
    const step=broodStage(n,now);
    if(step>n.seen)lines.push({label:names[step]+" in the nursery",nest:key});
    if(forecast&&step<3)expect(broodNext(n,now),names[step+1]);
  }
  if(forecast && j.cycle){
    const stage=phase(j.cycle.start,now);
    if(stage<3)expect(j.cycle.start+(stage+1)*nurseryStep,phases[stage+1]);
  }
  // The current jar has already replayed its log. Reuse those instances
  // for the idle prompt instead of rescanning thousands of pour events.
  const current=j===jar()&&!replay&&!changed;
  const live=new Map();
  if(!current)for(const ev of j.log){
    if(ev.k==="add")live.set(ev.id,ev);
    if(ev.k==="move"&&live.has(ev.id))live.set(ev.id,{...live.get(ev.id),p:ev.p});
    if(ev.k==="del"){
      const remove=id=>{
        live.delete(id);
        for(const child of live.values())if(child.p===id)remove(child.id);
      };
      remove(ev.id);
    }
  }
  const growthNews=[];
  for(const item of (current?props:live).values()){
    const ev=current?item.rec:item;
    if(growthNews.length>=3&&!forecast)break;
    if(!ev.mists)continue;
    const stage=growth(ev,now);
    if(ev.rainOrigin&&stage>0&&!saveState.rainBook?.[2]&&stage>growth(ev,Math.max(j.readAt||0,ev.planted))){
      growthNews.unshift({curl:true,label:"Your cutting has a new curl",family:ev.family,id:ev.id});
      continue;
    }
    if(forecast && stage<2)expect(nextGrowthAt(ev,stage),PROPS[ev.t].name+(stage?" matures":" grows"));
    if(stage>Math.max(j.readStages?.[ev.family]??-1,growth(ev,Math.max(j.readAt||0,ev.planted))))
      growthNews.push({label:PROPS[ev.t].name+" grew",family:ev.family,id:ev.id});
  }
  if(j.glass?.mode&&j.glass.view!==2&&j.glass.news!=null&&events[j.glass.news])
    lines.push({glass:true,label:events[j.glass.news][0]+" on the glass"});
  // Keep one slot for a plant even when several clutches mature together.
  // Alternate categories after inspection without consuming unseen changes.
  if(growthNews.length){
    const first=j.lastLook==="plant"&&lines.length&&!growthNews[0].curl?1:0;
    lines.splice(first,0,growthNews.shift());
  }
  return lines.concat(growthNews).slice(0,3);
}
function inspectChange(change){
  jar().lastLook=change.job!=null||change.glass||change.nest||change.shrimp||change.nursery?"habitat":"plant";
  if(change.job!=null)return pondPages.helpers(change.job);
  if(change.nest==="pondFrog")return pondPages.main();
  if(change.glass)return glassMenu();
  if(change.nest){
    discoveryMenu();
    const row=$("sheet").querySelector('[data-nest="'+change.nest+'"]');
    row?.scrollIntoView({block:"nearest"});row?.focus({preventScroll:true});
    return;
  }
  if(change.shrimp){
    tinyMenu();
    $("sheet").querySelector('[data-look="shrimp"]')?.click();
    return;
  }
  const j=jar(),p=props.get(change.id);
  if(change.curl&&p&&p.rec.family===change.family)return seeCurl(p.rec);
  if(!p||p.rec.family!==change.family){lifeMenu();return;}
  if(change.nursery)j.cycle.seen=phase(j.cycle.start,growthTime());
  else (j.readStages||={})[change.family]=growth(p.rec,growthTime());
  dirtySave();
  if(p.rec.mists){
    p.rec.stage=growth(p.rec,growthTime());
    setGrowth(p.obj,p.rec.t,p.rec.stage,p.rec.sc*(p.rec.wild && p.rec.stage===2?1.24:1));
    if(p.rec.parent)patternLeaves(p.obj,p.rec.pattern);
  }
  focusPoint(wildlife.lampPosition(p.rec),p.obj,p.rec.id);
  toast(change.label);
  if(p.rec.mists){
    $("photo-save").hidden=true;
    const rec=p.rec,ready=rec.stage===2;
    $("photo-title").hidden=false;
    $("photo-title").textContent=PROPS[rec.t].name+" · "+(ready?"Mature":(rec.stage?"Growing":"Sprout")+" · next in "+Math.ceil((nextGrowthAt(rec,rec.stage)-growthTime())/60000)+" min");
    $("photo-extra").hidden=!ready&&!j.before;
    if(ready&&j.before){
      $("photo-compare").hidden=false;
      $("photo-compare").onclick=()=>{$("photo-done").click();compareView()};
    }
    $("photo-extra").textContent=ready?"Take a cutting":"Compare";
    $("photo-extra").onclick=()=>{$("photo-done").click();if(ready)$("sel-copy").click();else compareView()};
  }
}
function ecology(j,e,now){
  const pollinator=[wildlife.current,wildlife.companion].find(v=>["bee","butterfly","blue","moth","silk"].includes(v?.id));
  const flower=habitat.anchors.bloom;
  if(!j.pollinated && pollinator && flower){
    j.pollinated={at:now,guest:pollinator.id,family:flower.family};
    toast("Pollen carried · amber cuttings unlocked");dirtySave();
  }
  const plant=grazerTarget(j,habitat,pond,ground,now);
  if(plant){
    const old=plant.mists.join();
    growth(plant,now,true);
    if(old!==plant.mists.join()){
      (j.grazed||={})[plant.family]=now;
      pond.ripple(plant.x,plant.z);dirtySave();
      toast("Shrimp grazed on duckweed · "+PROPS[plant.t].name+" gained 30 minutes");
    }
  }
  if(!e.worm)return;
  for(const {rec:r} of props.values()){
    if(!r.family||!r.mists||r.p!=null||j.fed?.[r.family]||pond.at(r.x,r.z)||
        Math.hypot(r.x-e.worm.x,r.z-e.worm.z)>.32||growth(r,now)===2)continue;
    const old=r.mists.join();
    growth(r,now,true);
    if(old===r.mists.join())continue;
    (j.fed||={})[r.family]=now;
    toast("Worm tunnel · "+PROPS[r.t].name+" grew 30 minutes ahead");dirtySave();
  }
}
function studyFrame(dt,now){
  const j=jar(),home=slotType(),e=surveyNow;
  if(!e)return;
  const studying=j.study?.enabled;
  const a=e.actor;
  const friend=wildlife.friend;
  const time=saveState.reduced?0:stage.time;
  let pose=false;
  if(studying && a && e.ready && friend.visible && story()){
    const dest=wildlife.lampPosition(a);
    if(home===0)dest.y=pond.at(a.x,a.z)+.027;
    if(home===2){dest.y+=.218*a.sc;dest.z+=.05;}
    if(home===3){dest.x*=.84;dest.z*=.84;dest.y+=.025;}
    if(home===4||home===7)dest.y+=.36;
    if(home===5)dest.z+=.11;
    if(home===6){dest.z+=.18;dest.y+=.015;}
    if(!watching){
      const start=home===0?wildlife.lampPosition(e.other):friend.position.clone();
      watching={start,elapsed:0};
    }
    const u=saveState.reduced?1:Math.min(1,watching.elapsed+=dt*1.2);
    friend.position.lerpVectors(watching.start,dest,u);
    friend.position.y+=Math.sin(u*Math.PI)*(home===3?.65:.14);
    friend.rotation.y=stage.orbit.az+.12*Math.sin(time*2);
    if(home===0)friend.children[0].position.y=0;
    else friend.userData.head.rotation.x=.32+.08*Math.sin(time*3);
    pose=u===1;
  }else if(home===0 && friend.visible && wildlife.action<0){
    const perch=habitat.of("branch").find(r=>pond.bank(r.x,r.z));
    if(perch){
      const side=children(perch.id).some(p=>p.rec.s===0)?1:0;
      if(!socketTaken(perch.id,side))friend.position.copy(props.get(perch.id).obj.localToWorld(new THREE.Vector3(side?.137:-.137,.31,0)));
    }
  }
  if((due-=dt)>0)return;
  due=.25;
  ecology(j,e,now);
  if(!studying)return;
  const g=wildlife.models.firefly;
  const fire=g.visible&&e.basin&&pond.basin(g.position.x,g.position.z)===e.basin;
  here=observe(j,home,e,habitat.facts,now,pose,fire,serving?.key);
  if(here.reveal){toast("New field note · "+here.reveal);dirtySave();}
}
function focusPoint(pos,subject,selection){
  selection??=selected;
  closeSheet();
  const o=stage.orbit;
  acting.stop();savedOrbit={...o,target:o.target.clone()};
  o.target.copy(pos);o.dist=4.2;o.pol=1.28;
  $("photo").click();
  restoreSelection=selection;
  if(subject){
    const solids=[...propMeshes(),ground.surface].filter(o=>o.parent!==subject);
    if(wildlife.friend.visible&&subject!==wildlife.friend)
      wildlife.friend.traverse(o=>{if(o.isMesh&&!o.userData.blob)solids.push(o)});
    finishPortrait=portrait(stage,subject,solids,subject===wildlife.guest);
  }
  $("blur").value=String(stage.blur);
  stage.update(0);
}
function playTogether(){
  const name=world().resident;
  const [key,caption,food,home]=moments[name];
  const target=key==="lily_pad"?surveyNow.pads[0]:habitat.of(key)[0];
  const j=jar();
  const likes=[key,food,home];
  const memory=j.friendship||[];
  const gift=memory.length===3&&j.gift;
  const bond=Number(j.stamps.length>0)+memory.length+Number(gift);
  sheet("friend",'<h2>Time with '+name+'</h2><p class="card-text">'+bond+' of 5 memories · '+memory.length+' of 3 favourite things shared</p>'+
    (j.stamps.length?'<p>♥ First meeting</p>':'')+
    (gift?'<p class="card-text">♥ A signed note<br>“'+world().note+'” — '+name+'</p>':'')+
    (memory.length===3&&!gift?'<button class="primary" id="gift">Open a gift from '+name+'</button>':'')+
    likes.map((k,i)=>'<button class="ghost" data-like="'+i+'">'+(memory.includes(k)?"♥ ":"")+(i? "Share "+PROPS[k].name:caption)+'</button>').join("")+
    '<p class="note">Try '+PROPS[key].name+(key==="lily_pad"?" on water":"")+', '+PROPS[food].name+' and '+PROPS[home].name+'. Hearts stay forever.</p><button class="text" data-close>Back to jar</button>');
  if($("gift"))$("gift").onclick=()=>{j.gift=growthTime();save();sfx.chime();playTogether()};
  for(const b of $("sheet").querySelectorAll("[data-like]"))b.onclick=()=>{
    const i=Number(b.dataset.like),k=likes[i];
    const r=i?habitat.of(k)[0]:target;
    if(!r&&k==="lily_pad"&&habitat.of(k).length){closeSheet();toast("Float a lily pad on water first");return;}
    if(!r){closeSheet();if(available().includes(k))findItem(k);else toast("Keep opening letters for "+PROPS[k].name);return;}
    if(!wildlife.friend.visible){closeSheet();toast("Invite "+name+" home first");return;}
    if(!memory.includes(k)){memory.push(k);j.friendship=memory;dirtySave();sfx.chime();if(memory.length===3)toast("A signed gift awaits in Time with "+name);}
    closeSheet();
    if(i){focusPoint(wildlife.lampPosition(r),props.get(r.id).obj);toast(name+" loves "+PROPS[k].name);}
    else{acting.start(name,r,wildlife.friend);toast(caption);}
  };
}
function discoveryMenu(){
  rescan();
  const j=jar(),now=growthTime(),seen=j.sightings||={};
  const rows=families.map(([key,title,names,host,hint])=>{
    const n=j.nests?.[key],i=broodStage(n,now);
    if(n)n.seen=i;
    const next=n&&broodNext(n,now);
    const status=n?.since==null?(n?"Paused · ":"")+hint:i===3?(key==="pondFrog"?"Grown · keep this frog":"Grown · start another clutch"):timeLeft(next-now)+" until "+names[i+1].toLowerCase();
    return '<button class="ghost" data-nest="'+key+'">'+title+(n?" · "+names[i]:"")+'<br><small>'+status+'</small></button>';
  });
  const events=sightings.map(([title,hint,t,ready,id],i)=>({title,hint,t,id,i,here:ready(j,habitat.facts)&&(!id||full)}));
  events.sort((a,b)=>Number(b.here)-Number(a.here));
  sheet("discoveries",'<h2>Growing families</h2><p>Stages change after 2, 6 and 12 hours in a suitable habitat. Removing their home pauses growth.</p>'+rows.join("")+
    '<h3>Field walks · '+Object.keys(seen).length+' of '+events.length+'</h3><p>Tap a ready entry to visit. Return whenever you like.</p>'+
    events.map(({i,title,hint,here,id})=>'<button class="ghost" data-walk="'+i+'" '+(here||id&&!full?"":"disabled")+'>'+(id&&!full?"🔒 Full Game · ":"")+(seen[i]?"✓ ":"")+(here?"↗ ":"")+title+'<br><small>'+hint+(seen[i]?" · "+new Date(seen[i]).toLocaleDateString():"")+'</small></button>').join("")+
    '<button class="text" data-close>Back to jar</button>');
  save();
  for(const b of $("sheet").querySelectorAll("[data-nest]"))b.onclick=()=>{
    const key=b.dataset.nest,n=j.nests?.[key];
    if(key==="pondFrog")return pondPages.main();
    if(n?.since==null){toast(families.find(row=>row[0]===key)[4]);return}
    if(broodStage(n,now)===3){delete j.nests[key];discoveryMenu();return}
    const r=habitat.of(n.host)[0];closeSheet();
    if(r)focusPoint(wildlife.lampPosition(r),props.get(r.id).obj,r.id);
  };
  for(const b of $("sheet").querySelectorAll("[data-walk]:enabled"))b.onclick=()=>{
    const i=+b.dataset.walk,[title,,t,,id]=sightings[i];
    if(id&&!full)return post("store","visitors");
    const r=habitat.of(t)[0];
    if(!r)return;
    seen[i]||=growthTime();save();closeSheet();
    if(id){wildlife.hide();wildlife.pin=id;wildlife.wait=.1;}
    else focusPoint(wildlife.lampPosition(r),props.get(r.id).obj,r.id);
    sfx.chime();toast(id?visitors.find(v=>v.id===id).note:title);
  };
}
const drawGlass=glassArt(stage);
let glassDirty=true;
function checkGlass(){
  const j=jar(),s=j.glass;
  if(!s||!habitat)return;
  const env=surveyWall(ground,pond,habitat,j,patches(ground,pond,habitat,jar().cleanup?.flake),growthTime());
  settleGlass(s,env,growthTime(),saveState.quietTiny);
  return env;
}
// A per-jar optical treatment. Keep the colony, helper trails and their clocks intact.
function earnedPolish(){return saveState.stamps.length>=6;}
function polished(){return earnedPolish()&&jar().polish===true;}
function polishCard(){
  if(!earnedPolish())return '<p class="note">Finish Fern’s six Woodland letters to unlock the automatic glass polisher.</p>';
  return `<section class="polisher">
    <button class="ghost" id="polish" aria-pressed="${polished()}">
      <svg width="38" height="32" viewBox="0 0 38 32" aria-hidden="true">
        <path fill="#cdf3eb" stroke="#598780" d="M14 2h11l-3 28H11z"/>
        <g stroke="#624c30" stroke-width="1.4"><rect x="6" y="7" width="8" height="18" rx="3" fill="#99dab7"/>
          <rect x="21" y="7" width="11" height="18" rx="4" fill="#f9c166"/><path d="M24 13h5m-5 4h5"/></g>
        <path fill="#ffea97" stroke="#ac753b" d="M5 1l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM33 20l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
      </svg>Auto polish · ${polished()?"On":"Off"}
    </button>
    <p>For this jar only. Keeps the window clear of rain and mist outside and softens growth inside. Nothing is trimmed.</p>
  </section>`;
}

let clothVisit=null;
function finishVisit(returnToMenu){
  if(!clothVisit)return;
  // The sheet normally remains in the DOM while hidden. Drop the lens buffers now.
  for(const c of $("sheet").querySelectorAll(".cloth-lens canvas"))c.width=c.height=0;
  const {orbit,scroll,owner}=clothVisit;
  clothVisit=null;
  Object.assign(stage.orbit,orbit);
  glassDirty=true;
  if(returnToMenu&&owner===jar()){
    glassMenu();$("sheet").scrollTop=scroll;
  }
}
function pauseTools(){
  endRemove();
  if(clothVisit)closeSheet();
}
function startCloth(s){
  const p=s.patches.film;
  if(!s.mode||s.view===2||!p?.active||p.cleared)return;
  const owner=jar(),o=stage.orbit,sector=p.i;
  const orbit={...o,target:o.target.clone()},scroll=$("sheet").scrollTop;
  sheet("cloth",'<p class="eyebrow">Living glass · Pond algae</p><h2>Wipe the green patch</h2>'+
    '<div class="cloth-lens"><canvas width="256" height="256" aria-label="Rub the green patch or choose Wipe now"></canvas><span class="cloth-pad"></span></div>'+
    '<p class="note">A few gentle strokes will clear the algae.</p>'+
    '<button class="primary" id="wipe-now">Wipe now</button><button class="ghost" id="cloth-cancel">Cancel</button>');
  const visit={owner,orbit,scroll};
  clothVisit=visit;
  o.az=angle(sector);o.pol=1.16;o.dist=4.8;
  o.target.set(0,p.water+.14,0);
  const cancel=()=>{if(clothVisit===visit)finishVisit(true);};
  function wipe(){
    if(clothVisit!==visit)return;
    checkGlass();
    if(owner!==jar()||owner.glass!==s||!s.mode||s.view===2||p!==s.patches.film||p.i!==sector||p.cleared||!p.active){
      cancel();return;
    }
    const before={...p,cleared:!!p.cleared,trail:p.trail},undo=s.undo,border=s.border;
    tend(s,"film","clear");
    if(!save()){
      Object.assign(p,before);s.undo=undo;s.border=border;
      cancel();$("sheet").prepend("Couldn’t save · algae kept");return;
    }
    glassDirty=true;
    sfx.place("glass");
    sheet("wiped",'<p class="eyebrow">Living glass</p><h2>A clear little window</h2>'+
      '<button class="primary" id="cloth-photo">Take a picture</button><button class="ghost" id="cloth-undo">Undo last tending</button><button class="text" id="cloth-back">Living glass</button>');
    $("cloth-back").onclick=cancel;
    $("cloth-undo").onclick=()=>{
      const cleared={...p},action=s.undo;
      tend(s,"film","undo");
      if(!save()){Object.assign(p,cleared);s.undo=action;$("sheet").prepend("Couldn’t save · try Undo again");return;}
      cancel();
    };
    $("cloth-photo").onclick=()=>{
      clothVisit=null;closeSheet();savedOrbit=orbit;$("photo").click();
    };
  }
  $("wipe-now").onclick=wipe;
  $("cloth-cancel").onclick=cancel;
  // Put the actual jar behind the magnified colony with no second live renderer.
  stage.update(0);drawGlass(s,true,true);stage.render();
  const lens=$("sheet").querySelector(".cloth-lens"),back=document.createElement("canvas");
  back.width=back.height=384;
  const size=Math.min(canvas.width,canvas.height)*.78;
  back.getContext("2d").drawImage(canvas,(canvas.width-size)/2,(canvas.height-size)/2,size,size,0,0,384,384);
  mountCloth($("sheet"),p,s.event?.id,wipe,cancel);
  lens.prepend(back);
}

function glassMenu(){
  if(changed||!habitat)rescan();
  const j=jar(),s=j.glass??=fresh(growthTime()),env=checkGlass();
  const entries=Object.entries(s.patches).filter(([,p])=>p.active);
  const choice=(key,labels)=>'<div class="glass-options">'+labels.map((txt,i)=>
    '<button class="ghost" aria-pressed="'+(s[key]===i)+'" data-'+key+'="'+i+'">'+txt+'</button>').join("")+'</div>';
  const hints={moss:"Pour moss near the rim above water. Rain invites springtails.",film:"Add a pool reaching the glass. Pond mud attracts seed shrimp.",vine:"Place a vine or ivy and a branch to support it."};
  const event=events[s.event?.id];
  if(s.news!=null){delete s.news;dirtySave();}
  sheet("glass",`<div class="glass-title"><p class="eyebrow">A little experiment</p><h2>Living glass</h2>
    <p>Let the edges grow wild. Your plants and friends are always safe.</p></div>
    ${polishCard()}
    <h3>Wall growth</h3>${choice("mode",["Off","Gentle","Wild"])}
    ${!s.mode?'<p>Off freezes this jar. Choose Gentle to grow a soft fringe or Wild for a wider canopy.</p>':
    '<h3>Glass view</h3>'+choice("view",["Auto","Faint","Hidden"])+
    '<p class="note">'+(s.view===2?"Growth continues while hidden.":"The front fades as you turn the jar.")+'</p>'+
    (event?'<div class="glass-event"><b>'+event[0]+'</b><p>'+event[1]+'</p><button class="ghost" id="disperse">Let it settle</button></div>':'')+
    (s.view===2&&s.patches.film?.active&&!s.patches.film.cleared?'<button id="show-film" class="ghost">Show growth to use the cloth</button>':'')+
    entries.map(([k,p])=>{
      const n=wallLevel(p),helper=env.sources[k].helper;
      return '<section class="glass-patch"><h3>'+names[k]+' · '+(p.cleared?"Cleared":stages[n])+'</h3>'+
      (p.cleared?'<button class="ghost" data-tend="plant" data-patch="'+k+'">Replant</button>':
      '<p>'+(p.trail?p.trail+" left a clear path. ":helper?helper+" are visiting. ":"")+(n<3?'Next stage in '+Math.max(1,Math.ceil(([2,6,12][n]-p.age/3600000)*60))+' min.':"Keep it lush or trim it back.")+'</p>'+
      '<div class="glass-options">'+[["look","Look"],["trim","Trim"],["clear",k==="film"?"Wipe":"Clear"]].filter(([a])=>a!=="trim"||n).map(([a,t])=>'<button class="ghost" data-tend="'+a+'" data-patch="'+k+'">'+t+'</button>').join("")+'</div>'+
        (k==="film"&&s.view!==2?'<button class="ghost" id="use-cloth">Use cloth</button>':'')
      )+'</section>';
    }).join("")+
    (s.undo&&s.patches[s.undo.k]?.active?'<button class="ghost" data-tend="undo" data-patch="'+s.undo.k+'">Undo last tending</button>':'')+
    '<h3>Field notes · '+Object.keys(s.history).length+' of 5</h3>'+
    (s.border?'<button class="ghost" id="leaf-edge">Leaf border · '+(s.plain?"Off":"On")+'</button>':'<p>Look at a trail, then trim its growth or let a helper tend it to earn a leaf border.</p>')+
    Object.keys(s.history).map(id=>'<p>✓ '+events[id][0]+'</p>').join("")}
    ${Object.values(hints).map(t=>'<p class="note">'+t+'</p>').join("")}
    <button class="primary" data-close>Back to jar</button><button class="text" id="glass-back">Life in the jar</button>`);
  function commit(){
    const scroll=$("sheet").scrollTop;
    glassDirty=true;glassMenu();save();$("sheet").scrollTop=scroll;
  }
  if($("polish"))$("polish").onclick=()=>{
    const prior=j.polish;
    j.polish=!polished();
    if(!save()){j.polish=prior;$("sheet").prepend("Couldn’t save · setting unchanged");return;}
    glassDirty=true;glassMenu();$("polish").focus({preventScroll:true});
  };
  if($("use-cloth"))$("use-cloth").onclick=()=>startCloth(s);
  if($("show-film"))$("show-film").onclick=()=>{s.view=0;commit();};
  for(const key of ["mode","view"])for(const b of $("sheet").querySelectorAll("[data-"+key+"]")){
    b.onclick=()=>{if(key==="mode"&&!s.mode)s.last=Math.max(s.last,growthTime());
      s[key]=Number(b.dataset[key]);commit();};
  }
  for(const b of $("sheet").querySelectorAll("[data-tend]"))b.onclick=()=>{
    const {patch:k,tend:a}=b.dataset;
    tend(s,k,a);
    if(a==="look"){
      stage.orbit.az=angle(s.patches[k].i)+Math.PI;
      s.view=0;glassDirty=true;save();closeSheet();toast(names[k]+" · "+stages[wallLevel(s.patches[k])]);return;
    }
    commit();
  };
  if($("leaf-edge"))$("leaf-edge").onclick=()=>{s.plain=!s.plain;commit();};
  if($("disperse"))$("disperse").onclick=()=>{delete s.event;commit();};
  $("glass-back").onclick=lifeMenu;
  glassDirty=true;
}
$("clear-view").onclick=()=>{
  const s=jar().glass;
  if(s){s.view=s.view===2?0:2;glassDirty=true;save();}
};

function lifeMenu(){
  const selection=fieldSelection??selected;
  if(!surveyNow||changed)rescan();
  const home=slotType(),j=jar(),s=j.study,changes=recap(j);
  const unlocked=["Leaf Walk, bank and wetland pieces","Still Water","Window planter and pressed flower","Herb rack and teapot","Wetland plants and window planter","Skiff and arch","Sundial and star","Frame and aurora"][home];
  const hosts=[...props.values()].filter(p=>p.rec.mists&&!["pod","toadstool","glowshrooms","vine"].includes(p.rec.t));
  const plant=hosts.find(p=>p.rec.id===selection)||hosts[0];
  const cycle=j.cycle,step=cycle?phase(cycle.start,growthTime()):-1;
  const title=studies[home];
  const nextFamily=!changes.length&&familyHint(j);
  const hasWalk=home<=1&&available().includes("curlslide");
  const line=(label,key)=>'<button class="ghost" id="'+key+'">'+label+'</button>';
  const date=t=>new Date(t).toLocaleDateString();
  const row=(txt,i,items,current)=>{
    const item=items[i];
    return `<button class="leaf-row" data-leaf="${i}" data-note="${items===s.notes}"><i class="${item?"earned":""}"></i><span>${txt}<small>${item?date(item.at)+" · ":""}${current?.[i]?"Here now":item?"Try again":"Look for this"}</small></span></button>`;
  };
  sheet("life",`<p class="eyebrow">Field journal · ${world().name}</p><h2>${title[0]}</h2>
    ${nextFamily?line(nextFamily,"next-family"):""}
    ${hasWalk?line(!j.walkQuiet&&!j.inchDrop&&!changes.length&&!nextFamily?"Leaf Walk · "+clue(habitat.walk,j.inchSeen)[0]:"Leaf Walk · One more inch","walk"):""}
    ${line(j.nests?.pondFrog&&!j.pondRead?"• Meet the tadpoles":"Pond Life · My frogs","pond-life")}
    ${home===0||j.log.some(e=>e.rainOrigin)?line("After the Rain · Fern’s field notes","rain-book"):""}
    ${!changes.length&&hosts.length&&hosts.every(p=>growth(p.rec,growthTime())===2)?'<p class="note">Your garden is settled. Try a cutting or just watch.</p>':""}
    <button class="ghost" id="grow-glass">Living glass · ${["Off","Gentle","Wild"][j.glass?.mode||0]}</button>
    ${j.stamps.length===6?'<p class="note">In Things · '+unlocked+'</p>':""}
    ${changes.length?'<div class="card-text">'+changes.map((c,i)=>line("↗ "+c.label,"change-"+i)).join("")+'</div>'+line("Mark as seen","seen"):""}
    ${s?.pending&&s.pending!==title[4]?'<p class="card-text">'+s.pending+'</p>':""}
    ${s?.enabled?`<div class="pressed">${title.slice(1,4).map((txt,i)=>row(txt,i,s.leaves,here?.conditions)).join("")}</div>
    ${s.thriving?'<b>Thriving habitat · '+date(s.thriving)+'</b><p>'+title[4]+'</p>':""}
    ${j.stamps.length===6?'<p class="eyebrow">After the letters</p>'+challenges[home].map((txt,i)=>row(txt,i,s.notes,here?.extras)).join(""):""}`:
    '<p class="card-text">'+title[1]+'. Keep three dated leaves at your own pace.</p>'}
    <button class="primary" id="study">${s?.enabled?"Pause study":"Begin study"}</button>
    ${world().resident&&j.stamps.length?line("♥ Time with "+world().resident+" · "+(1+(j.friendship?.length||0)+Number(!!j.gift))+"/5","together"):""}
    ${line("Growing families & field walks","walks")}
    ${j.grazed?'<p class="note">Duckweed → shrimp → roots · '+Object.keys(j.grazed).length+' plants helped</p>':""}
    ${line("Tiny neighbours · inspect a habitat","life-tiny")}
    ${line("Under the moss · soil window","soil-window")}
    ${line("Planting layouts · wide bowl","layouts")}
    ${line("Macro · "+(selection!=null?"selected piece":story()?world().resident:"garden"),"macro")}
    ${line("Plant clock · growth & sunshine","plant-clock")}
    ${hosts.length?line("Watch this garden grow","growth-film"):""}
    <p class="note">${j.pollinated?"Pollination unlocked amber markings for cuttings.":"Welcome a pollinator to flowers to discover amber cuttings."} ${j.fed?"Worm tunnels have helped "+Object.keys(j.fed).length+" plants.":"Damp litter near roots helps them grow."}</p>
    ${line("Seasons & four-view album","seasons")}
    ${line("Pin this view","pin-view")}${j.before?line("Compare with pinned view","compare"):""}
    ${j.tea?line("Rain tea ✓ · try the berry picnic","berry"):""}
    <p class="eyebrow">Leaf nursery</p>
    ${cycle?`<div class="strip">${phases.map((p,i)=>`<button data-phase="${i}" ${i>step?"disabled":""}>${["∘∘∘","◍◍◍","◒","ʚɞ"][i]}<small>${p}</small></button>`).join("")}</div>
      <p id="moment">${phases[step]} · ${props.get(cycle.host)?.rec.family===cycle.family?"on the host":"safe in the journal"}</p>`:""}
    ${step===3?line("Archive this moth · choose another host","archive"):""}
    ${j.broods?.length?'<details><summary>Past moths · '+j.broods.length+'</summary>'+j.broods.slice().reverse().map(c=>'<p class="note">'+(PROPS[c.t]?.name||"Leaf")+' · '+phases.map((p,i)=>p+' '+date(c.start+nurseryStep*i)).join(' → ')+'</p>').join("")+'</details>':""}
    ${!cycle&&hosts.length>1?line("Choose another host","hosts"):""}
    ${!cycle?line(plant?"Watch a moth on "+PROPS[plant.rec.t].name:"Grow a host plant first","nursery"):""}
    ${saveState.envelope?line("Seed envelope · plant a fiddlehead","envelope"):""}
    ${[...props.values()].filter(p=>p.rec.parent).slice(-4).map(({rec:r})=>'<p>❧ '+PROPS[r.t].name+' · '+(r.parentPattern||"Speckle")+' → '+r.pattern+'</p>').join("")}
    ${line("Ground details · "+(saveState.plain?"off":"on"),"detail")}
    ${line("Crushed gravel · "+(saveState.grit?"on":"off"),"grit")}
    <button class="primary" data-close>Back to jar</button>`);
  if(s?.pending){delete s.pending;dirtySave();}
  if($("walk"))$("walk").onclick=()=>walkPage(lifeMenu);
  if($("next-family"))$("next-family").onclick=discoveryMenu;
  $("pond-life").onclick=()=>pondPages.main();
  $("walks").onclick=discoveryMenu;
  if($("rain-book"))$("rain-book").onclick=rainBook;
  $("grow-glass").onclick=glassMenu;
  $("study").onclick=()=>{
    j.study ||= {id:home,leaves:[],notes:[]};
    j.study.enabled=!j.study.enabled;save();closeSheet();
    toast(j.study.enabled?title[1]:"Study paused · leaves kept");
  };
  for(const b of $("sheet").querySelectorAll("[data-leaf]"))b.onclick=()=>{
    const i=Number(b.dataset.leaf);
    const note=b.dataset.note==="true";
    if(note&&s.notes[i]){
      closeSheet();wildlife.celebrate([[4,4,0],[],[0,2,3],[3,4,2],[3,0,1],[0,2,4],[1,3,5],[0,3,5]][home][i]);
      toast(challenges[home][i]);return;
    }
    const target=surveyNow.actor;
    if(i===1&&target&&wildlife.friend.visible)focusPoint(wildlife.friend.position,wildlife.friend);
    else if(target)focusPoint(wildlife.lampPosition(target));
    else {closeSheet();toast(title[1]);}
  };
  for(const b of $("sheet").querySelectorAll("[data-phase]"))b.onclick=()=>{
    const i=Number(b.dataset.phase);
    $("moment").textContent=phases[i]+" · "+date(cycle.start+nurseryStep*i)+" · "+["On a leaf","A tiny trail of bites","A quiet fold of silk","Wings in the light"][i];
  };
  changes.forEach((c,i)=>$("change-"+i).onclick=()=>inspectChange(c));
  if($("seen"))$("seen").onclick=()=>{j.readAt=growthTime();if(j.cleanup)j.cleanup.news=0;if(j.glass)delete j.glass.news;for(const n of Object.values(j.nests||{}))n.seen=broodStage(n,growthTime());if(cycle)cycle.seen=step;if(j.shrimpBrood)j.shrimpBrood.seen=broodStage(j.shrimpBrood,growthTime());save();lifeMenu();};
  if($("archive"))$("archive").onclick=()=>{
    (j.broods||=[]).push({start:cycle.start,family:cycle.family,t:cycle.t||props.get(cycle.host)?.rec.t});
    delete j.cycle;save();lifeMenu();
  };
  let choosingHost=false;
  if($("hosts"))$("hosts").onclick=()=>{choosingHost=true;$("nursery").click();};
  if($("nursery"))$("nursery").onclick=()=>{
    if(!plant)return findItem(available().includes("fern")?"fern":available().find(t=>PROPS[t].tags.includes("plant")));
    const start=p=>{
      j.cycle={host:p.rec.id,t:p.rec.t,family:p.rec.family,start:growthTime(),seen:0};save();lifeMenu();
    };
    if(!choosingHost)return start(plant);
    sheet("hosts",'<h2>Choose a host leaf</h2>'+hosts.map((p,i)=>'<button class="ghost" data-host="'+i+'">'+PROPS[p.rec.t].name+' · '+(p.rec.x<0?"left":"right")+' '+(p.rec.z>0?"front":"rear")+'</button>').join("")+'<button class="text" data-close>Cancel</button>');
    for(const b of $("sheet").querySelectorAll("[data-host]"))b.onclick=()=>start(hosts[b.dataset.host]);
  };
  if($("berry"))$("berry").onclick=()=>cook(0);
  if($("envelope"))$("envelope").onclick=()=>{
    const entry=saveState.envelope;
    closeSheet();setTab("props");startCarry("curlfern");carry.cutting=true;
    carry.lineage={parent:entry,pattern:"Speckle"};showHint("Tap to plant · the original stays here");
  };
  if($("together"))$("together").onclick=playTogether;
  $("life-tiny").onclick=tinyMenu;
  $("soil-window").onclick=soilWindow;
  $("layouts").onclick=layouts;
  $("macro").onclick=()=>focusPoint(wildlife.point(0,0),props.get(selection)?.obj || (wildlife.friend.visible?wildlife.friend:null),selection);
  $("plant-clock").onclick=growingRoom;
  if($("growth-film"))$("growth-film").onclick=()=>startReplay(true);
  $("seasons").onclick=studioMenu;
  $("pin-view").onclick=()=>{
    const pin=()=>{
      const {az,pol,dist,target}=stage.orbit,slot=saveState.slot;
      const old={view:j.view,before:j.before,printId:j.printId};
      try{
        stage.update(0);decorate(j);
        const thumb=snapshot(),id=newFamily();
        if(!thumb.startsWith("data:image/"))throw Error();
        const large=printFrame(canvas).toDataURL("image/jpeg",.88);
        Object.assign(j,{view:{az,pol,dist,xyz:target.toArray()},before:thumb,printId:id});
        if(!save())throw Error();
        closeSheet();
        const finish=()=>{
          if(j.printId!==id)return;
          toast("View pinned to this jar");
          if(!temporaryReview&&large.length<900000&&large.startsWith("data:image/"))
            printStore(slot,{id,large}).catch(()=>toast("Compact picture pinned"));
        };
        if(native&&!temporaryReview){pendingPin=finish;toast("Saving view…");}
        else finish();
      }catch{Object.assign(j,old);toast("Could not pin · previous view kept")}
    };
    if(!j.before)return pin();
    sheet("repin",'<h2>Replace the pinned view?</h2><button class="primary" data-close>Keep original</button><button class="ghost" id="repin">Replace pin</button>');
    $("repin").onclick=pin;
  };
  if($("compare"))$("compare").onclick=compareView;
  for(const [id,key] of [["detail","plain"],["grit","grit"]])$(id).onclick=()=>{saveState[key]=!saveState[key];save();lifeMenu();};
}
function compareView(){
  const j=jar(),slot=saveState.slot;
  applyView(j);stage.update(0);decorate(j);
  const after=snapshot(),fresh=printFrame(canvas);
  sheet("compare",'<h2>Then and now</h2><div class="shelf"><img id="then" width="100%" alt="Then"><img id="now" width="100%" alt="Now"></div><button class="primary" id="make-pair">Make a pair</button><button class="ghost" data-close>Keep this view</button>');
  $("then").src=j.before;$("now").src=after;
  $("make-pair").onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;
    const before=new Image();
    try{
      const record=j.printId&&!temporaryReview?await printStore(slot).catch(()=>null):null;
      before.src=record?.id&&record.id===j.printId?record.large:j.before;
      await before.decode();
      if(!button.isConnected||$("veil").hidden||jar()!==j)return;
      const border=rainComplete(saveState.rainBook);
      const borders=mail.unlocked();
      sheet("pair",'<h2>Growth postcard</h2><canvas id="pair-print" style="width:100%"></canvas><label><input type="checkbox" id="pair-text" checked> Then and Now labels</label>'+
        (border?'<label><input type="checkbox" id="pair-drops" checked> Rain border</label>':'')+
        (borders.length?'<label>Seed Post border <select id="post-edge"><option value="">None</option>'+borders.map(r=>'<option value="'+r.id+'">'+r.border+'</option>').join("")+'</select></label>':'')+
        '<button id="pair-send" class="primary">'+(native?"Share":"Download")+' PNG</button><button class="ghost" data-close>Back to jar</button>');
      const draw=()=>{
        pair($("pair-print"),before,fresh,$("pair-text").checked,$("pair-drops")?.checked);
        const r=borders.find(r=>r.id===$("post-edge")?.value);
        if(r)edge($("pair-print"),r);
      };
      if(borders.length)$("post-edge").onchange=draw;
      $("pair-text").onchange=draw;if(border)$("pair-drops").onchange=draw;draw();
      $("pair-send").onclick=()=>{try{exportPicture($("pair-print"))}catch{toast("Try a single picture")}};
    }catch{button.disabled=false;toast("Picture unavailable · try a single photo")}
  };
}
function applyView(j){
  if(!j.view)return;
  const {az,pol,dist,xyz}=j.view;
  Object.assign(stage.orbit,{az,pol,dist});stage.orbit.target.fromArray(xyz);
}
function soilWindow(){
  const wet=surveyNow?.worm;
  if(wet){jar().worm ||= growthTime();dirtySave();}
  sheet("soil",`<h2>Under the moss</h2><canvas id="slice" width="600" height="280" style="width:100%;border-radius:16px"></canvas>
  <p class="card-text">${wet?"A tunnel under "+PROPS[wet.t].name.toLowerCase()+". Plant close by on dry soil for a growth boost.":available().includes("litter")?"Put leaf litter or hollow bark beside water, or choose Rainy Night after placing it.":"Finish Fern’s six letters to earn leaf litter and hollow bark for Woodland and Free Build."} The top strip is magnified. Your layers are below.</p>
  ${wet?'<button class="ghost" id="worm-focus">Zoom in on the habitat</button>':available().includes("litter")?'<button class="ghost" id="worm-place">Place leaf litter</button>':""}
  <button class="ghost" id="trail">${saveState.hideWorm?"Show worm":"Show trail only"}</button><button class="primary" data-close>Back to jar</button>`);
  section($("slice"),ground,pond,wet,saveState.hideWorm,saveState.reduced,props.values(),jar().waterTone);
  if($("worm-focus"))$("worm-focus").onclick=()=>focusPoint(wildlife.lampPosition(wet),props.get(wet.id).obj,wet.id);
  if($("worm-place"))$("worm-place").onclick=()=>findItem("litter");
  $("trail").hidden=!wet;
  $("trail").onclick=()=>{saveState.hideWorm=!saveState.hideWorm;save();soilWindow();};
}
function podMenu(r){
  sheet("pod",'<h2>A seed for another home</h2><p>Take a fiddlehead seed or let the pod open here.</p><button id="collect" class="primary">Keep an envelope</button><button class="ghost" id="open-pod">Open here</button><button class="text" data-close>Cancel</button>');
  $("collect").onclick=()=>{saveState.envelope=r.family;save();closeSheet();toast("Seed saved in Life in the jar");};
  $("open-pod").onclick=()=>{
    group++;push({k:"del",id:r.id});push({k:"add",id:nextId,t:"curlfern",x:r.x,z:r.z,cutting:true,parent:r.family});closeSheet();
  };
}
function layouts(){
  const free=saveState.jars[1];
  const choose=full||!free.log.length;
  const wet=full||saveState.stamps.length===6;
  sheet("layouts",`<p class="eyebrow">Free Build</p><h2>Start a garden</h2>
    <p class="card-text">Wide bowls have 69% more floor. Pinch to zoom and slide two fingers to pan. ${full?"Creates a separate build.":"Uses your empty Free Build slot."}</p>
    ${full?Object.entries(gardens).map(([id,g])=>'<button class="ghost" id="garden-'+id+'">'+g.name+'</button>').join(""):Object.values(gardens).map(g=>'<button class="ghost" data-paid-layout>'+g.name+' · 🔒 Full Game</button>').join("")}
    ${choose?`${full?'<button class="ghost" id="amber">Amber Bend · a lantern on the water</button>':""}<button class="ghost" id="classic">Empty classic jar</button><button class="primary" id="wide">Empty wide bowl</button>
    <button class="ghost" id="woods">Woodland · a mossy clearing</button>
    ${wet?'<button class="ghost" id="wetland">Still Water · two pools in a wide bowl</button>':'<button class="ghost" id="earn-water">🌱 Still Water · Finish Fern’s six letters ('+saveState.stamps.length+'/6)</button>'}
    ${full&&!jar().wide&&log.length?'<button class="ghost" id="fork">Copy this layout to wide glass</button>':""}`:"<p>There’s a garden in Free Build. Keep it safe or empty that jar first.</p>"}
    <button class="text" data-close>Cancel</button>`);
  for(const b of $("sheet").querySelectorAll("[data-paid-layout]"))b.onclick=()=>post("store","build");
  if($("earn-water"))$("earn-water").onclick=()=>{if(saveState.slot===0||switchJar(0))showOrder();};
  for(const id of [...Object.keys(gardens).map(k=>"garden-"+k),"classic","wide","woods","wetland","amber","fork"])if($(id))$(id).onclick=()=>{
    const garden=gardens[id.slice(7)];
    sheet("preview",`<h2>${$(""+id).textContent}</h2><p class="card-text">${garden?garden.note:id==="amber"?"Two pools in amber light, with driftwood, a brass buoy and a skiff.":id==="wetland"?"A ridge of moss divides two shallow pools. Look for mint on one shore and cattails on the other.":id==="woods"?"A little forest with a lantern, bench, ferns and a clear foreground.":id==="classic"?"The original jar, ready to plant.":"A wide floor with the same size pieces."} The current garden stays safe.</p><button id="create" class="primary">Create garden</button><button class="text" data-close>Cancel</button>`);
    $("create").onclick=()=>{
      if(!save())return;
      const slot=full?saveState.jars.length:1;
      const record={worldId:"build",wide:id!=="woods"&&id!=="classic",name:garden?.name||({amber:"Amber Bend",classic:"Classic jar",wide:"Wide bowl",woods:"Fern clearing",wetland:"Still Water",fork:"Wide copy"})[id],stamps:[],recipes:[],log:id==="fork"?structuredClone(log):[]};
      if(id==="fork"){record.sky=jar().sky;record.bright=jar().bright;record.waterTone=jar().waterTone;record.source=jar().source;for(const e of record.log)delete e.started;record.log[0].started=growthTime();}
      if(full){
        saveState.jars.push(record);
        if(!switchJar(slot)){saveState.jars.pop();return;}
        if(!saveState.pin&&!free.log.length)saveState.pin=slot;
      }
      else{
        if(free.log.length)return;
        if(saveState.slot!==1&&!switchJar(1))return;
        Object.assign(free,{wide:record.wide,name:record.name,shape:0,view:null,before:null});
        closeSheet();rebuild();
      }
      if(garden){
        group++;
        for(let x=-3;x<=3;x++)for(let z=-2;z<=(garden.water?0:2);z++){
          const u=.29*x,v=.29*z;
          for(let n=0;n<9+Math.abs(x)*3-z*3;n++)push({k:"pour",m:n<8?garden.soil:garden.cover,x:u,z:v});
        }
        if(garden.water){jar().source=garden.water;push({k:"water",x:0,z:.53});}
        push({k:"mood",v:garden.mood});
        for(const [t,x,z,sc=1] of garden.pieces)push({k:"add",id:nextId,t,x,z,sc});
      }
      if(id==="wetland"||id==="woods"||id==="amber")plantLayout(id!=="woods",id==="amber");
      stage.orbit.target.set(0,.49,0);Object.assign(stage.orbit,{az:.13,pol:1.01,dist:jar().wide?10.3:7.6});
      updateOrder();save();
    };
  };
}
function plantLayout(wet,amber=false){
  group++;
  const mound=(x,z,n)=>{
    for(const m of ["soil","moss"])for(let i=0;i<(m==="soil"?n:14);i++)push({k:"pour",x,z,m});
  };
  const plant=(t,x,z,sc=1)=>push({k:"add",id:nextId,t,x,z,sc});
  if(wet){
    for(let i=-6;i<=6;i++){
      const x=amber?.22*Math.sin(i*.64):0;
      mound(x,i*.2,amber?13+Math.round(12*(1+Math.cos(i*.71))):34);
      if(amber&&i<4)mound(x+.17,i*.2,9);
    }
    for(const side of [-1,1]){
      mound(.77*side,-.47,46);
      for(let i=0;i<3;i++)push({k:"pour",x:.55*side,z:.35,m:"mud"});
      push({k:"water",x:.55*side,z:.35});
      plant("lily_pad",.52*side,.16);
      plant("duckweed",.3*side,.58);
      if(!amber||side>0)plant(side>0?"cattail":"watermint",.77*side,-.47);
    }
    if(amber){
      jar().waterTone=2;push({k:"mood",v:3});
      plant("buoy",-.48,-.32);plant("skiff",.64,.53);plant("sedge",.74,-.33);
      plant("arch",.08,-.49,1.15);plant("bonsai",-.73,-.5,1.28);
      plant("marigold",.63,-.51,.83);plant("buttons",.23,.36);
      plant("sedge",-.31,.14,.76);plant("rock",-.16,-.49);
      plant("glowshrooms",.19,-.06);plant("duckweed",-.68,.27);
      plant("lily_pad",-.37,.55);plant("duckweed",.88,.03);
    }
    plant("halflog",-.65,.52);plant("waterbloom",.83,.41);
    plant("driftwood",0,-.11);plant("branch",amber?.22:0,.47);plant("curlfern",amber?-.16:0,-.58);
  }else{
    for(let i=-2;i<=2;i++)for(let j=-2;j<=1;j++)if(i*i+j*j<7)mound(i*.29,j*.28,18-5*j);
    for(const [t,x,z,sc] of [["pine",-.5,-.38,1.25],["tree",-.18,-.54,1.25],["pine",.48,-.44],["birdhouse",.15,-.45],["lantern",.43,-.06],["bench",-.16,-.1],["rock",-.58,.02],["fern",-.32,.25],["toadstool",.24,.27],["succulent",.59,.18],["fern",.65,-.28],["toadstool",-.57,.27]])plant(t,x,z,sc);
  }
}

// ---------- start ----------
// One optional observation at a time. Dismissal lasts for this visit and
// never consumes journal evidence. Only the current slot owns the prompt.
const drawRain=rainScene(stage.scene);
let runRain=null,inviteSnail=false,mutedNote=null,shownNote=null;
function rainNote(){
  if(mail.returning())return mail.note();
  if(guiding()||!saveState.guide||!$("reward").hidden||selected!=null)return;
  const j=jar(),book=saveState.rainBook;
  if(slotType()===0&&j.stamps.length){
    if(inviteSnail&&habitat.snailPath&&wildlife.models.snail.visible)
      return ["snail","Rain brought a snail · Look",()=>followSnail()];
    if(j.landingGoal&&j.stamps.includes("pond")){
      if(surveyNow.ready)return ["shore-ready","A dry landing · Watch Fern",()=>rainPage(1)];
      return ["shore",habitat.of("lily_pad").length&&!surveyNow.pads.length?"The pad is dry · Show me":"Find a dry landing · Look",()=>rainPage(1)];
    }
  }
  const news=recap(j)[0];
  if(news)return [news.label+":"+news.id,news.label+" · Look",()=>inspectChange(news)];
  if(slotType()===0&&!book?.[0]&&j.stamps.length&&habitat.snailPath&&wildlife.models.snail.visible)
    return ["snail","A silver trail · Look",()=>followSnail()];
  return mail.note();
}
function showRainNote(){
  const n=rainNote();
  shownNote=n?.[0];
  $("rain-note").hidden=$("rain-dismiss").hidden=!n||mutedNote===shownNote;
  if(!n)return;
  if($("rain-note").textContent!==n[1])$("rain-note").textContent=n[1];
  $("rain-note").onclick=()=>{
    const live=rainNote();
    if(live?.[0]===shownNote){mutedNote=shownNote;inviteSnail=false;live[2]()}
    showRainNote();
  };
}
$("rain-dismiss").onclick=()=>{mutedNote=shownNote;inviteSnail=false;showRainNote()};
function rainBook(){
  if(changed)rescan();
  const book=saveState.rainBook||{};
  sheet("rain",'<p class="eyebrow">Fern’s field notes</p><h2>After the Rain</h2>'+
    '<p class="card-text">'+(rainComplete(book)?"Rain border earned · try Make a pair in any jar.":"Watch all three stories for a rain border. No photos required.")+'</p>'+
    rainPages.map(([name,line],i)=>'<button class="ghost rain-entry" data-story="'+i+'"><canvas width="168" height="108"></canvas><span>'+name+'<small>'+(book[i]?"“"+line+"”": i===0&&jar().snailTrace?"A trail to follow": ["Rain on moss","A pad and a dry bank","Raise a cutting"][i])+'</small></span></button>').join("")+
    '<button class="text" id="rain-back">Life in the jar</button><button class="primary" data-close>Back to jar</button>');
  for(const b of $("sheet").querySelectorAll("[data-story]")){
    const i=+b.dataset.story;
    sketch(b.firstChild,i);b.firstChild.style.opacity=book[i]?1:.56;
    b.onclick=()=>rainPage(i);
  }
  $("rain-back").onclick=lifeMenu;
}
function rainPage(i){
  if(changed)rescan();
  const j=jar(),options=[],add=(label,fn)=>options.push([label,fn]);
  let copy;
  if(i!==2&&slotType()!==0){
    copy="Visit Fern in Mossy Woodland.";
    add("Go to Woodland",()=>{if(switchJar(0))rainPage(i)});
  }else if(i===0){
    const path=habitat.snailPath||trail(ground,pond,habitat);
    copy=!j.stamps.length?"Finish A light for Fern first.":!path?"Pour exposed moss on dry ground beside a fern or log.":!habitat.facts.rain?"Turn to Rainy Night to invite the snail.":!wildlife.models.snail.visible?"The moss is ready. Watch for the snail.":"Follow the snail across the moss. A nearby dry log can give it a place to hide.";
    if(j.snailShelter)copy+=" Last seen "+({log:"beside the log.",fern:"under the fern.",moss:"on the moss."}[j.snailShelter]||"on the moss.");
    if(!j.stamps.length)add("First letter",showOrder);
    else if(!path)add("Pour moss",()=>findItem("moss"));
    else if(!habitat.facts.rain)add("Choose Rainy Night",()=>{inviteSnail=true;mutedNote=null;chooseMood()});
    else if(!wildlife.models.snail.visible)add("Watch for the snail",()=>{wildlife.pin="snail";inviteSnail=true;closeSheet()});
    else add("Follow the trail",followSnail);
  }else if(i===1){
    const pad=habitat.of("lily_pad")[0],rest=habitat.of("stone")[0];
    const ready=surveyNow.ready&&wildlife.fern.visible;
    copy=!j.stamps.includes("pond")?"Finish My first swim to open this story.":ready?"Fern can climb from her floating pad to the dry bank.":!surveyNow.pads.length?(pad?"The lily pad is on dry ground. Move it onto the pond or add water.":"Float a lily pad in a pond."):"Place a dry stepping stone by the same pool, close to the pad. You can raise the shore with soil.";
    if(!j.stamps.includes("pond"))add("Fern’s letters",showOrder);
    else{
      if(ready)add("Watch Fern swim ashore",()=>watchRain(1));
      else{
        if(!surveyNow.pads.length){
          if(pond.cells.length)add(pad?"Move the pad":"Place a pad",()=>moveForRain("lily_pad",pad));
          add("Pour water",()=>findItem("water"));
        }else{
          add(rest?"Move a stone":"Place a stone",()=>moveForRain("stone",rest));
          add("Raise the bank",()=>findItem("soil"));
        }
        add(j.landingGoal?"Unpin landing":"Pin this goal",()=>{j.landingGoal=!j.landingGoal;mutedNote=null;save();closeSheet()});
      }
    }
  }else{
    const ferns=habitat.of("fern"),mother=ferns.find(r=>r.mists&&growth(r,growthTime())===2);
    const child=ferns.find(r=>r.rainOrigin&&growth(r,growthTime())>0);
    const pending=ferns.find(r=>r.rainOrigin);
    copy=child?"A new curl! Compare this little fern with its parent.":pending?"Your cutting is growing. Mist can bring its first curl closer.":mother?"Plant a cutting here or in Free Build. The original stays where it is.":"Let a fern mature, then come back for a cutting.";
    if(child)add("See the matching curls",()=>seeCurl(child));
    if(mother)add("Take a cutting",()=>{closeSheet();select(mother.id);$("sel-copy").click()});
    if(!mother&&!pending&&slotType()!==0)add("Visit Woodland",()=>{if(switchJar(0))rainPage(2)});
    if(slotType()===0&&!ferns.length)add("Plant a fern",()=>findItem("fern"));
    add("Keep for later",closeSheet);
  }
  sheet("rain-story",'<p class="eyebrow">After the Rain</p><h2>'+rainPages[i][0]+'</h2><p class="card-text">'+copy+'</p>'+
    options.map(([label],k)=>'<button class="'+(k?"ghost":"primary")+'" data-rain="'+k+'">'+label+'</button>').join("")+
    '<button class="text" id="rain-list">All three stories</button><button class="text" data-close>Leave as it is</button>');
  for(const b of $("sheet").querySelectorAll("[data-rain]"))b.onclick=options[b.dataset.rain][1];
  $("rain-list").onclick=rainBook;
}
function moveForRain(type,rec){
  closeSheet();setTab("props");startCarry(type,rec?.id);carry.floorOnly=true;
  const pad=surveyNow.pads[0];
  const valid=p=>type==="lily_pad"||pond.basin(p.x,p.z)===pond.basin(pad.x,pad.z)&&Math.hypot(p.x-pad.x,p.z-pad.z)<.53;
  const hints=[];
  for(const p of pond.cells){
    if(!valid(p))continue;
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+a*.09,z=p.z+b*.09;
      if(Math.hypot(x,z)>R-.15||!!pond.at(x,z)!==(type==="lily_pad"))continue;
      if(hints.every(q=>Math.hypot(x-q.x,z-q.z)>.16))hints.push(new THREE.Vector3(x,pond.at(x,z)||ground.heightAt(x,z),z));
    }
    if(hints.length>=8)break;
  }
  showHint(type==="stone"?"Tap dry ground near the pad":"Tap the water");
  if(hints.length)showTargets(type,hints);
}
function earnRain(i){
  const book=(saveState.rainBook||={});
  if(book[i])return;
  book[i]=growthTime();save();sfx.chime();
  if(rainComplete(book))toast("Rain border earned!");
}
function seeCurl(rec){
  if(props.get(rec.id)?.rec!==rec||!rec.rainOrigin||growth(rec,growthTime())<1)return rainBook();
  (jar().readStages||={})[rec.family]=growth(rec,growthTime());
  earnRain(2);dirtySave();
  sheet("curls",'<h2>A fern of my own</h2><div class="shelf"><div><canvas width="168" height="108"></canvas><small id="origin-name"></small></div><div><canvas width="168" height="108"></canvas><small>First curl</small></div></div><p>“That little curl looks just like home.” — Fern</p><button class="primary" id="curl-look">Look at the cutting</button><button class="ghost" id="rain-list">Field notes</button>');
  $("origin-name").textContent=rec.rainOrigin;
  $("sheet").querySelectorAll("canvas").forEach((c,i)=>sketch(c,2,i));
  $("rain-list").onclick=rainBook;
  $("curl-look").onclick=()=>inspectChange({id:rec.id,family:rec.family,label:"A new curl",observed:true});
}
function followSnail(){
  if(wildlife.companion?.id==="snail")wildlife.swap();
  if(!wildlife.models.snail.visible||!habitat.snailPath)return rainPage(0);
  watchRain(0);
}
function watchRain(i){
  const actor=i?wildlife.fern:wildlife.models.snail;
  const path=i?null:habitat.snailPath,pad=surveyNow.actor,bank=surveyNow.other;
  const origin=actor.position.clone(),rotation=actor.rotation.clone();
  const fernPos=wildlife.fern.position.clone();
  const fernOffset=wildlife.fern.children[0].position.y;
  focusPoint(origin,actor);
  runRain={i,actor,path,pad,bank,origin,rotation,fernPos,fernOffset,u:0};
  if(path&&wildlife.fern.visible&&Math.hypot(fernPos.x-path.to.x,fernPos.z-path.to.z)<.24){
    const end=path.to;
    const neighbour=wildlife.point(end.x+(end.x<0?.24:-.24),end.z-.06);
    wildlife.fern.position.copy(neighbour);
    wildlife.fern.children[0].position.y=0;
  }
  const a=i?wildlife.point(pad.x,pad.z):spot(path,0,ground);
  const b=i?wildlife.point(bank.x,bank.z):spot(path,1,ground);
  stage.orbit.target.lerpVectors(a,b,.5);stage.orbit.target.y+=.09;
  if(path){
    const right=new THREE.Vector3(Math.cos(stage.orbit.az),0,-Math.sin(stage.orbit.az));
    const offset=wildlife.fern.position.clone().sub(stage.orbit.target).dot(right);
    if(wildlife.fern.visible&&Math.abs(offset)<.5)stage.orbit.target.addScaledVector(right,offset*.29);
  }
  stage.orbit.dist=Math.max(stage.orbit.dist,(a.distanceTo(b)+.44)/(.8*stage.camera.aspect*2*Math.tan(stage.camera.fov*Math.PI/360)));
  if(i){
    jar().landingGoal=false;
    actor.children[0].position.y=0;
    if(!saveState.reduced)pond.ripple(pad.x,pad.z);
    $("photo-save").hidden=true;
  }
  $("toast").classList.remove("on");
  $("photo-title").hidden=false;$("photo-title").textContent=rainPages[i][0];
  $("photo-extra").hidden=false;$("photo-extra").textContent="Field notes";
  $("photo-extra").onclick=()=>{$("photo-done").click();rainBook()};
}

// Seed Post uses the real placement and growth rules, but a separate sample stage.
function inspectPost(r,i){
  const here=jar().worldId===r.home||slotType()===1;
  const items=[...props.values()].map(p=>p.rec);
  const plants=items.filter(p=>p.t===r.pieces[0]&&p.p==null);
  const valid=plants.filter(p=>conditions(r,p,items,ground,pond)[i])
    .sort((a,b)=>Number(b.form===i)-Number(a.form===i))[0];
  const target=valid||plants[0],mature=valid&&growth(valid,growthTime())===2;
  const weather=MOODS[r.moods[i]].name;
  const ids=[r.pieces[0]];
  if(r.id==="rain"){
    if(i)ids.push("soil","water");
    else ids.push("moss",r.pieces[1]);
  }else if(r.id==="ferry")ids.push("soil","water",...r.pieces.slice(1,3));
  else ids.push(r.pieces[i+1]);
  const tools=ids.map(id=>[id,PROPS[id]?.name||id[0].toUpperCase()+id.slice(1)]);
  const missing=tools.find(([id])=>id!==r.pieces[0]&&PROPS[id]&&!items.some(p=>p.t===id));
  const message=valid?(mature?"Ready · "+r.forms[i]:"Still growing. Preview the mature form now."):
    missing?"Place "+missing[1]+" first.":!plants.length?"Select "+r.names[0]+" and look for golden dots.":
    r.id==="ferry"?"Move the dock and ferry close to the sedge, on the same pool.":"Move the plant closer or try another spot.";
  return {here,valid,mature,weather,tools,target,message};
}
function settlePost(){
  const items=[...props.values()].map(p=>p.rec);
  for(const p of items){
    const r=seeds.get(p.t);
    if(!r||p.p!=null||!p.mists||growth(p,growthTime())!==2)continue;
    const forms=conditions(r,p,items,ground,pond);
    if(p.form==null&&forms.some(Boolean)){
      // Record the first bloom with its planting. Explicit changes have
      // their own undo group, independent of the original growth clock.
      const ev=log.find(e=>e.k==="add"&&e.id===p.id);
      if(ev){
        ev.form=p.form=forms.indexOf(true);
        const obj=props.get(p.id).obj;
        obj.userData.form=p.form;p.stage=null;dirtySave();
      }
    }
    if(p.form===r.guest[5]&&forms[p.form]){
      habitat.facts[r.guest[0]]=1;
      habitat.anchors[p.t]=p;
    }
  }
}
function postTargets(r,i){
  const items=[...props.values()].map(p=>p.rec);
  const found=[];
  for(let n=0;n<ground.inside.length;n++){
    if(!ground.inside[n])continue;
    const x=round3((n%pond.n+.5)*pond.dx-R),z=round3((Math.floor(n/pond.n)+.5)*pond.dx-R);
    if(Math.hypot(x,z)>R-.16||found.some(p=>Math.hypot(x-p.x,z-p.z)<.16))continue;
    if(conditions(r,{x,z},items,ground,pond)[i])found.push(wildlife.point(x,z));
    if(found.length>=30)break;
  }
  return found;
}
const mail=postOffice({
  sheet,closeSheet,state:()=>saveState,full:()=>full,save,refresh:refreshTray,show:id=>thumbs[id]??(thumbs[id]=renderThumbs([id])[id]),
  renderer:stage.renderer,models:wildlife.models,paused:()=>suspended,names:PROPS,
  switchJar,visit:id=>{
    const index=saveState.jars.findIndex(j=>j.worldId===id);
    return index>=0&&switchJar(index);
  },
  inspect:inspectPost,
  plant(id,r,i){
    findItem(id);
    if(carry&&id===r.pieces[0]){
      const points=postTargets(r,i);
      for(const p of points)markers.setMatrixAt(markers.count++,new THREE.Matrix4().makeTranslation(p.x,p.y+.035,p.z));
      markers.instanceMatrix.needsUpdate=true;
      showHint(points.length?"Gold dots · "+r.forms[i]:r.clues[i]);
    }
  },
  focus:p=>focusPoint(wildlife.point(p.x,p.z),props.get(p.id)?.obj,p.id),
  adapt(p,i){group++;push({k:"bloom",id:p.id,form:i});rescan();save();},
  print:c=>{try{exportPicture(c)}catch{toast("Could not share · try again")}},
  store:id=>post("store",id),toast,play:()=>sfx.chime()
});

function start() {
  load();
  if(unreadable)return;
  buildTray();
  setTab("ground");
  updateOrder();
  requestAnimationFrame(frame);
}
if (native) {
  let started=false;
  window.JarHost={
    start(text,access,version,review=false) {
      if(started)return;
      temporaryReview=review===true;
      started=true;
      full=access;
      appVersion=version;
      nativeSave=text && JSON.parse(text);
      start();
    },
    saved:confirmSave,
    lifecycle(active) {
      if(!started)return;
      suspended=!active;
      if(!active){ if(jar().cleanup)jar().cleanup.away=true;pauseTools();endPour(); save(); }
      if(active){lastGrowth=0;pacing.wake(performance.now());}
      syncAudio();
    },
    visit(id) {
      if(!started || !full || !homeIds.includes(id) || id==="build")return;
      const slot=saveState.jars.findIndex(j=>j.worldId===id);
      if(slot>=0)switchJar(slot);
    },
    access(value) {
      if(!started || full===value)return;
      mail.reset();
      full=value;
      endCarry();
      changed=true;
      wildlife.hide();
      if(slotAccess(saveState.slot).kind==="paid") switchJar(0);
      else {
        refreshTray();
        const kind=$("sheet").dataset.kind,scroll=$("sheet").scrollTop;
        const refresh={menu:gardenMenu,shelf,journal,recipes,layouts,discoveries:discoveryMenu}[kind];
        if(!$("veil").hidden && refresh){refresh();$("sheet").scrollTop=scroll;}
        else closeSheet();
      }
      toast(full?"All homes unlocked":"Woodland and Free Build are ready");
    },
    back(){
      if(clothVisit){finishVisit(true);return;}
      if(tool==="remove"){endRemove();return;}
      if(!$("veil").hidden){
        if($("post-back"))$("post-back").click();
        else if($("back-menu"))$("back-menu").click();
        else if($("keep-jar"))manageJar();
        else closeSheet();
      }
      else if(photo)$("photo-done").click();
      else if(relaxing)stopRelax();
      else if(replay)stopReplay();
      else if(carry)endCarry();
      else if(selected!=null)select(null);
      else if(mail.returning())mail.goBack();
      else {save();post("exit");}
    }
  };
  post("ready");
} else start();

// for dev scripts
window.__ljw = {
  get visibleTadpole(){return drawNursery.young?.visible;},
  get pondStage(){return broodStage(jar().nests?.pondFrog,growthTime());},
  renderThumbs, stage, get ground(){return ground}, props, get log() { return log; }, set log(v) { log = v; }, push, rebuild, apply, perf, startReplay, PROPS, nextId: () => nextId, groupUp: () => ++group, orderState: () => checklist(cards[0], habitat.facts).map(c => c.ok),
  get habitat() { return habitat; }, saveState, wildlife, get pond(){return pond}, updateOrder, stopReplay,
  clock(hours) { clockOffset += hours * 3600000; lastGrowth = 0; } };
