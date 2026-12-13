// Fixed three-quarter orthographic renderer. One toon shader draws everything;
// the same meshes draw an id picture for tap picking and the fairness checker.
import * as THREE from './vendor/three.module.min.js';
import { errandFor } from './errands.js';
import { townGround } from './town-ground.js';
import { DETAIL_ID } from './discoveries.js';
import * as KIT from './kit3d.js';
import { SHIRTS, SAFE_SHIRTS, ANIMAL_COLOURS, CAST, OBJECTS } from './data/kit.js';
import { ELEVATION } from './fairness.js';
const S = Math.sin(ELEVATION), C = Math.cos(ELEVATION);
export const GAG_BASE = 5000;
const STAGE_ID = DETAIL_ID-1;
const WINDOW_ID = STAGE_ID-3;
const TASK_ID = WINDOW_ID-3;
export const FX = { jump: 1, wobble: 2, found: 3 };

const VERT = `
// 13 attribute slots, matrix included. Phones guarantee only 16.
attribute vec3 color; attribute vec4 oNormal; // oNormal.w is the colour mask
attribute vec3 aShirt; attribute vec3 aLegs; attribute vec3 aSkin; attribute vec3 aHair;
attribute vec4 aState; // id, idle phase (-1 for still things), effect, effect start
uniform float uTime, uOutline, uMotion;
varying vec3 vColor; varying vec3 vN; varying float vId;
varying vec4 vSurface;
void main() {
  vec3 p = position; float aPhase = aState.y, mask = oNormal.w; vec2 aFx = aState.zw;
  if (aPhase >= 0.) {
    p.y *= 1. + .035 * sin(uTime * 3. + aPhase) * uMotion;
    p.x += sin(uTime * 1.7 + aPhase) * .035 * p.y * uMotion;
  }
  // Quest landmarks and their existing bases share the same picking pose.
  vec3 drift=vec3(0.);
  if(aPhase==-6. || aPhase==-7.){
    float activeStep=aFx.x;
    float motion=uMotion*activeStep;
    if(mask==-7.){
      float a=uTime*2.8*motion+.45*activeStep;
      p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xy-vec2(0.,1.67))+vec2(0.,1.67);
    }
    if(mask==-9.) p.xz+=vec2(cos(uTime*4.),sin(uTime*4.))*.103*motion;
    if(mask==-10.) p.z+=sin(uTime*6.)*.055*motion;
    if(mask==-11.) p.x+=sin(uTime*2.3)*.095*motion;
    if(mask<=-12.){
      // Each droplet is a rigid mesh. Stagger the three drops or soup bubbles.
      float cycle=fract(-mask/3.+uTime*1.36*uMotion);
      if(activeStep<.5) p.y-=3.;
      else if(mask<=-15.) p.y-=cycle*cycle*.35;
      else p.y+=cycle*.4;
    }
    if(aPhase==-7.){
      drift.y=.045*sin(uTime*2.5)*uMotion;
      drift.z=(.54*sin(uTime*1.45)*uMotion+.22)*activeStep;
    }
    aFx.x=0.;
  }
  // Raised sleeve, rotating lighthouse lens and sliding cuckoo doors.
  if(mask==1.25 && aPhase>=0.){
    float angle=.4*sin(5.*uTime+aPhase)*uMotion;
    float c=cos(angle),s=sin(angle);
    vec2 pivot=vec2(.12,.4);
    p.xy=mat2(c,s,-s,c)*(p.xy-pivot)+pivot;
  }
  if(mask==-5.){
    float angle=uTime*1.9*uMotion;
    p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
  }
  if(aPhase==-4.){
    float openBy=aFx.x*mix(1.,smoothstep(0.,.44,mod(uTime-aFx.y+10000.,10000.)),uMotion);
    if(mask==-2.) p.x-=.39*openBy;
    if(mask==-3.) p.x+=.39*openBy;
    if(mask==-4.){
      p.z+=.25*openBy;
      p.y+=.033*sin(uTime*5.)*openBy*uMotion;
    }
    aFx.x=0.;
  }
  if(aPhase==-1. && mask==-11.) p.x+=sin(uTime*2.3)*.095*uMotion;
  // A musician keeps time with a toe bounce. Use the same pose in the ID pass.
  if (aPhase == -2.) {
    float beat = sin(uTime * 6.);
    p.y += .048 * max(0., beat) * uMotion;
    p.x += .085 * p.y * beat * uMotion;
  }
  float t = uTime - aFx.y;
  // Spin just the sails, keeping the post firmly planted.
  if (aPhase == -3. && aFx.x>.5 && t>=0. && t<1.6 && mask<-.5) {
    float progress=t/1.6;
    float angle=12.56637*progress*(2.-progress)*uMotion;
    float c=cos(angle), s=sin(angle);
    p.xy=mat2(c,s,-s,c)*(p.xy-vec2(0.,.85))+vec2(0.,.85);
  }
  if (aPhase == -3.) aFx.x=0.;
  if (aFx.x > .5 && t >= 0.) {
    if (aFx.x < 1.5) { float k = max(0., 1. - t / .9); p.y *= 1. + .25 * sin(t * 14.) * k; p.y += abs(sin(t * 7.)) * .4 * k; }
    else if (aFx.x < 2.5) { float k = max(0., 1. - t / .5); p.x += sin(t * 32.) * .13 * p.y * k; }
    else { float k = max(0., 1. - t / 1.2); p.y *= 1. + .3 * sin(t * 13.) * k; p.y += abs(sin(t * 6.)) * (.06 * uMotion + .5 * k); }
  }
  vColor = mask < .5 ? color : mask < 1.5 ? aShirt : mask < 2.5 ? aLegs : mask < 3.5 ? aSkin : aHair;
  // Alternating sets of canvas and timber colours on outlying shops.
  if(aPhase==-8. && color.r>color.b*1.5 && color.g<.75) vColor=color.brg;
  if(aPhase==-9. && color.r>color.b*1.5 && color.g<.75) vColor=color.gbr;
  if(mask==-6. && aState.z>.5) vColor=vec3(.14,.78,.49);
  if(mask==-8.) vColor=mix(vec3(.52,.35,.25),vec3(1.35,1.12,.34),aState.z);
  vSurface = vec4(normal,mask);
  vN = normalize(mat3(instanceMatrix) * normal);
  vId = aState.x;
  vec4 w = instanceMatrix * vec4(p, 1.);
  w.xyz += drift;
  w.xyz += normalize(mat3(instanceMatrix) * oNormal.xyz) * uOutline;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform float uMode, uSolo, uFlat;
varying vec3 vColor; varying vec3 vN; varying float vId;
varying vec4 vSurface;
void main() {
  if (uMode > .5) {
    if (uSolo > .5 && abs(vId - uSolo) > .5) discard;
    float id = floor(vId + .5);
    gl_FragColor = vec4(mod(id, 256.) / 255., floor(id / 256.) / 255., 0., 1.);
    return;
  }
  if (uFlat>.5) { gl_FragColor=vec4(vColor,1.); return; }
  vec3 n=normalize(vN);
  float d=dot(n,normalize(vec3(-.48,.78,.45)));
  float sun=smoothstep(-.32,.86,d);
  vec3 base=vColor;
  // Round cheeks on the skin sphere, independent of outfit or skin colour.
  if (abs(vSurface.w-3.)<.01 && vSurface.z>.45) {
    vec2 face=normalize(vSurface.xyz).xy;
    float blush=1.-smoothstep(.05,.245,length(vec2(abs(face.x)-.56,face.y+.12)));
    base=mix(base,vec3(.94,.30,.21),blush*.48);
    float smile=1.-smoothstep(.025,.08,abs(face.y+.22-2.1*face.x*face.x));
    base=mix(base,vec3(.23,.105,.10),smile*(1.-smoothstep(.13,.18,abs(face.x))));
  }
  vec3 light=mix(vec3(.69,.68,.78),vec3(1.08,1.045,.98),sun);
  float sheen=pow(max(0.,dot(n,normalize(vec3(-.28,.91,.49)))),18.);
  gl_FragColor=vec4(base*light+vec3(.085,.066,.041)*sheen,1.);
}`;
const INK_FRAG = 'void main() { gl_FragColor = vec4(.17, .12, .15, 1.); }';

export function createView(canvas, place, bank) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(place.colour?.outside ?? '#aea16e'); renderer.info.autoReset = false;
  const u = { uTime: { value: 0 }, uOutline: { value: 0 }, uMotion: { value: 1 }, uMode: { value: 0 }, uSolo: { value: 0 }, uFlat: { value: 0 } };
  const outline = { value: .012 };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u });
  const flat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, uFlat: { value: 1 } } });
  const ink = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: INK_FRAG, uniforms: { ...u, uOutline: outline }, side: THREE.BackSide });
  const shade = new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){gl_FragColor=vec4(.16,.075,.12,.44*(1.-smoothstep(.12,1.,length(v))));}`,
  });
  const scene = new THREE.Scene(), props = new THREE.Group(), crowd = new THREE.Group(), portraits = new THREE.Scene();
  scene.add(props, crowd);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120);
  const view = { x: 0, z: 0, scale: 56, w: 844, h: 390 };
  let colourSafe=false;
  let inks = [], shadows = [], slots = new Map(), outlines = true, gagSlots = new Map();

  // Grand Tours retain stable source indices for picking, portraits and FX.
  // Pack only visible instances into the front of each existing GPU buffer.
  const batches=[];
  let lastFrame=null;
  function track(mesh,line,group){
    const geo=mesh.geometry;
    const pairs=[mesh.instanceMatrix,...['aState','aShirt','aSkin','aHair','aLegs'].map(k=>geo.attributes[k])]
      .map(attr=>({attr,source:attr.array.slice()}));
    geo.userData.state=pairs[1].source;
    batches.push({mesh,line,group,pairs});
    lastFrame=null;
  }
  function frame(v){
    if(!place.tour) return;
    const w=v.w/v.scale,h=v.h/v.scale;
    if(lastFrame && lastFrame.w===w && lastFrame.h===h && Math.abs(lastFrame.x-v.x)<.14 && Math.abs(lastFrame.z-v.z)<.14) return;
    lastFrame={x:v.x,z:v.z,w,h};
    for(const {mesh,line,group,pairs} of batches){
      const base=pairs[0].source;
      const prop=group===props;
      const dx=w/2+(prop?2.7:1),dy=h/2+(prop?2:1);
      let count=0;
      for(let j=0;j<base.length;j+=16){
        if(Math.abs(base[j+12]-v.x)>dx) continue;
        const y=(base[j+14]-v.z)*S-(base[j+13]-.2)*C;
        if(y < -dy || y > dy+(prop?3.7:1.5)) continue;
        for(const {attr,source} of pairs){
          const size=attr.itemSize,src=j/16*size,dest=count*size;
          for(let k=0;k<size;k++) attr.array[dest+k]=source[src+k];
        }
        count++;
      }
      for(const {attr} of pairs) attr.needsUpdate=true;
      mesh.count=count;
      if(line) line.count=count;
    }
  }

  // items: [{ matrix, id, phase, shirt, legs, skin, hair }]
  function instanced(geo, items, group, { material = mat, inked = true, register } = {}) {
    const n = items.length, mesh = new THREE.InstancedMesh(geo, material, n);
    const vec = (name, key) => { const a = new Float32Array(n * 3), c = new THREE.Color(); items.forEach((it, i) => { c.set(it[key] || '#fff'); a.set([c.r, c.g, c.b], i * 3); }); geo.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3)); };
    vec('aShirt', 'shirt'); vec('aLegs', 'legs'); vec('aSkin', 'skin'); vec('aHair', 'hair');
    geo.setAttribute('aState', new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap(it => [it.id ?? 0, it.phase ?? -1, 0, 0])), 4));
    items.forEach((it, i) => { mesh.setMatrixAt(i, it.matrix); register?.(it, geo, i); });
    mesh.frustumCulled = false; group.add(mesh);
    if (inked) { const line = new THREE.InstancedMesh(geo, ink, n); line.instanceMatrix = mesh.instanceMatrix; line.frustumCulled = false; line.visible = outlines; group.add(line); inks.push(line); }
    if(place.tour && group!==portraits && material===mat && (items[0].id??0)<GAG_BASE)
      track(mesh,inked?inks.at(-1):null,group);
    return mesh;
  }
  const matrix = (x, y, z, rot = 0, scale = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(scale, scale, scale));
  const register = map => (it, geo, slot) => { if (!map.has(it.id)) map.set(it.id, []); map.get(it.id).push([geo, slot]); };

  // The place: ground, paths, props and gags never change during a hunt.
  let b = place.bounds;
  instanced(KIT.groundMesh(80, 60, place.colour?.outside ?? '#908666'), [{ matrix: matrix(0, -.02, 0) }], props, { material: flat, inked: false });
  const ground=townGround(place);
  const map=new THREE.CanvasTexture(ground.canvas);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(ground.width,ground.depth),
    new THREE.MeshBasicMaterial({map}));
  floor.rotation.x=-Math.PI/2;
  floor.position.set((b.x0+b.x1)/2,-.01,(b.z0+b.z1-ground.north)/2);
  props.add(floor);
  const fromBank = (key,build) => bank?.get(key)?.clone() ?? build();
  const propGeometry = type => fromBank('prop/'+type,()=>KIT.propMesh(type));
  const inkedProps = new Set(['cottage', 'tent', 'stall', 'tree', 'well', 'bandstand','lighthouse','shellShop','adobe','townhouse','cornerShop','gazebo','paradeFloat']);

  const route=errandFor(place);
  const landmarks=route.steps.map(()=>[]);
  // Reuse the precise visible pixels of the original shop, boat, table etc.
  function registerLandmark(item,geo,slot){
    if(item.step>=0) landmarks[item.step].push([geo.attributes.aState,slot]);
  }
  for (const type of new Set(place.props.map(p => p[0]))) {
    const items = place.props.filter(p => p[0] === type).map(prop=>{
      const [,x,z,deg,s]=prop;
      return {matrix:matrix(x,0,z,deg*Math.PI/180,s),step:route.steps.findIndex(it=>it.prop===prop)};
    });
    if(place.tour){
      const outer=items.filter(it=>Math.abs(it.matrix.elements[12])>15);
      if(['stall','chilliStall','shellShop','cornerShop','adobe','townhouse','cottage'].includes(type)){
        outer.forEach((item,i)=>{item.phase=[-1,-8,-9][i%3]});
      }
      if(outer.length && KIT.tourDisplays[place.id].includes(type)){
        const display=fromBank('tour/'+type,()=>KIT.tourDisplay(type));
        instanced(display,outer,props,{inked:false});
      }
    }
    if (place.free && type==='stall') {
      const stock=['fruit','fairStall','honey'];
      stock.forEach((name,index)=>{
        const batch=items.filter((_,i)=>i%stock.length===index);
        if(batch.length) instanced(KIT.reviewMesh(name),batch,props,{inked:false});
      });
    } else if (place.free && type==='bandstand') {
      instanced(KIT.reviewMesh('fairStage'),items.map(it=>({...it,id:STAGE_ID})),props);
    } else {
      instanced(propGeometry(type),items,props,{inked:inkedProps.has(type),register:registerLandmark});
      if(place.free && ['cottage','tree','table','tent'].includes(type))
        instanced(KIT.fairTrim(type),items,props,{inked:false,register:registerLandmark});
    }
  }
  const originalGags = new Map();
  let sceneParts = null, detailKey = null, triggerId = null;
  place.gags.forEach((g, i) => {
    const [type, x, z, deg, s] = g.prop;
    const mesh = instanced(propGeometry(type), [{ id: GAG_BASE + i, phase:type==='pinwheel'?-3:-1, matrix: matrix(x, 0, z, deg * Math.PI / 180, s) }], props, { register: register(gagSlots) });
    originalGags.set(g.id,[mesh,inks.at(-1)]);
  });
  const propInks = inks.length;

  function meshesOf(f) {
    if (f.variant) return ['review/'+f.variant];
    if (f.castPose && bank?.has('cast/'+f.look+'/'+f.castPose)) return ['cast/'+f.look+'/'+f.castPose];
    if (f.extra==='marshal' || f.extra==='crew') return [`body/${f.body}/${f.pose}`, 'review/'+f.extra];
    if (f.extra==='musician') return [`body/${f.body}/${f.pose}`,`head/${f.head}`,'review/musician'];
    if (f.kind === 'npc') return [`body/${f.body}/${f.pose}`, `head/${f.head}`, ...(f.held === 'none' ? [] : [`held/${f.held}`])];
    return [f.kind === 'golden' ? 'golden/' : `${f.kind}/${f.look}`];
  }
  function geometry(key) {
    if (bank?.has(key)) return bank.get(key).clone();
    const [kind, a, c] = key.split('/');
    if (kind==='review') return KIT.reviewMesh(a);
    return fromBank(key,()=>({ body: () => KIT.bodyMesh(a, c), head: () => KIT.headMesh(a), held: () => KIT.heldMesh(a), cast: () => KIT.castMesh(CAST.find(x => x.id === a)), animal: () => KIT.animalMesh(a), object: () => KIT.objectMesh(a), prop:()=>KIT.propMesh(a), golden: KIT.goldenMesh }[kind]()));
  }
  const item = (f, m) => ({ id: f.id + 1, matrix: m, phase: f.extra==='musician' ? -2 : f.kind === 'object' || f.kind === 'golden' ? -1 : f.phase, shirt: f.kind === 'animal' ? ANIMAL_COLOURS[f.colour][1] : (colourSafe?SAFE_SHIRTS[f.shirt]:SHIRTS[f.shirt]?.[1]), legs: f.legs, skin: f.skin, hair: f.hair });
  function clear(group) {
    for(let i=batches.length-1;i>=0;i--) if(batches[i].group===group) batches.splice(i,1);
    for (const c of [...group.children]) { group.remove(c); c.geometry.dispose(); c.dispose?.(); } }
  const outlinedParts = new Set(['body', 'cast', 'animal', 'golden', 'object']);
  let shutters;
  function openWindow(i,instant=false){
    const state=shutters.geometry.attributes.aState;
    state.setZ(i,1).setW(i,u.uTime.value-(instant?1:0));
    state.needsUpdate=true;
  }
  let additions=[];
  function showErrand(progress){
    route.steps.forEach(({name},i)=>{
      const state=progress<0 ? [0,-1,0,0] : [TASK_ID+i,name==='skipper'?-7:-6,Number(progress>i),0];
      for(const [attr,index] of landmarks[i].concat(additions[i]??[])){
        attr.setXYZW(index,...state);
        attr.needsUpdate=true;
      }
    });
  }
  function setCrowd(figures, discovery = null, windows=[], opened=0, progress=-1) {
    clear(crowd); slots = new Map(); inks.length = propInks; shadows = [];
    for (const [key,meshes] of originalGags) {
      for (const mesh of meshes) mesh.count = discovery?.gag===key ? 0 : 1;
    }
    additions=progress<0?[]:route.steps.map(({name,x,z})=>{
      const geo=fromBank('errand/'+name,()=>KIT.errandMesh(name));
      instanced(geo,[{matrix:matrix(x,0,z)}],crowd,{inked:false});
      return [[geo.attributes.aState,0]];
    });
    showErrand(progress);
    shutters=null;
    if(windows.length){
      const items=windows.map(({x,y,z,angle,scale},i)=>({matrix:matrix(x,y,z,angle,scale),phase:-4,id:WINDOW_ID+i}));
      shutters=instanced(fromBank('scenery/clock',KIT.clockMesh),items,crowd,{inked:false});
      windows.forEach(({bit},i)=>{if(opened&bit) openWindow(i,true);});
    }
    sceneParts = null;
    detailKey = discovery?.id;
    if (discovery) {
      triggerId = GAG_BASE + place.gags.findIndex(g=>g.id===discovery.gag);
      sceneParts = {};
      for (const [name,geo] of Object.entries(KIT[discovery.parts]())) {
        const id = discovery.details.includes(name) ? DETAIL_ID : name==='glint' ? 0 : triggerId;
        sceneParts[name] = instanced(geo,[{id,matrix:matrix(0,0,0)}],crowd,
          {inked:name!=='ripple' && name!=='glint'});
      }
    }
    const groups = new Map();
    for (const f of figures) for (const key of meshesOf(f)) { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item(f, matrix(f.x, f.y, f.z, f.rot, f.scale))); }
    for (const [key, items] of groups) instanced(geometry(key), items, crowd, { inked: outlinedParts.has(key.split('/')[0]), register: register(slots) });
    const disc = new THREE.InstancedMesh(new THREE.PlaneGeometry(.75,.53).rotateX(-Math.PI / 2), shade, figures.length);
    figures.forEach((f, i) => disc.setMatrixAt(i, matrix(f.x+.067*f.scale, f.y + .018, f.z-.04*f.scale, 0, f.scale))); disc.frustumCulled = false; disc.renderOrder = 1; crowd.add(disc); shadows.push(disc);
  }
  function setFx(map, id, kind) { for (const [geo, i] of map.get(id) || []) { if(geo.userData.state){
      geo.userData.state[4*i+2]=kind;
      geo.userData.state[4*i+3]=u.uTime.value;
      lastFrame=null;
      continue;
    }
    geo.attributes.aState.setZ(i, kind).setW(i, u.uTime.value); geo.attributes.aState.needsUpdate = true; } }

  const minScale = () => Math.max(place.tour?Math.sqrt(view.w*view.h/140):0,view.w / (b.x1 - b.x0 + 1.5), view.h / ((b.z1 - b.z0 + 1) * S));
  const MAX = 125;
  function clampView() {
    view.scale = Math.max(minScale(), Math.min(MAX, view.scale));
    const hx = Math.max(0, (b.x1 - b.x0) / 2 + .75 - view.w / 2 / view.scale), hz = Math.max(0, (b.z1 - b.z0) / 2 + .5 - view.h / 2 / (view.scale * S));
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    // The upper windows need room below the toolbar even at overview zoom.
    let extra = shutters ? Math.max(0,84-.48*view.scale)/(view.scale*S) : 0;
    // Allow a player to bring high landmarks below the top controls.
    if(additions.length && place.id==='snackville') extra=70/(view.scale*S);
    if(additions.length && place.id==='honey-harbour'){
      const nearTower=Math.min(1,Math.max(0,(view.x+view.w/(2*view.scale)-8)/3));
      extra=nearTower*(2.95+54/(view.scale*S));
    }
    view.x = Math.max(cx - hx, Math.min(cx + hx, view.x));
    view.z = Math.max(cz - hz - extra, Math.min(cz + hz, view.z));
  }
  function aim(v) {
    cam.left = -v.w / 2 / v.scale; cam.right = -cam.left; cam.top = v.h / 2 / v.scale; cam.bottom = -cam.top;
    cam.position.set(v.x, 45 * S + .2, v.z + 45 * C); cam.lookAt(v.x, .2, v.z);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function resize() { view.w = canvas.clientWidth || innerWidth; view.h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(view.w, view.h, false); clampView(); }

  // Magnify the currently rendered pixels without submitting the crowd twice.
  const LR = 78, zoom = 2.5;
  const loupeScene = new THREE.Scene(), loupeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const frameImage = { value:null };
  const sampleOffset = { value:new THREE.Vector2() };
  const loupeMaterial = new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{ frameImage, sampleOffset },
    vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:'uniform sampler2D frameImage; uniform vec2 sampleOffset; varying vec2 v; void main(){ float r=length(v-.5)*2.; if(r>1.) discard; gl_FragColor = r>.94 ? vec4(1.,.97,.9,1.) : r>.91 ? vec4(.17,.12,.15,1.) : texture2D(frameImage,clamp(v+sampleOffset,0.,1.)); }',
  });
  loupeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),loupeMaterial));

  function render(loupe) {
    renderer.info.reset(); renderer.autoClear = true;
    frame(view);
    outline.value = 1.15 / view.scale; aim(view); renderer.render(scene, cam);
    if (!loupe) return;
    const ratio=renderer.getPixelRatio();
    const radius=Math.min(LR,view.h/2-4,view.w/2-4);
    if (radius < 1) return;
    const pixels=Math.max(1,Math.round(radius*2*ratio/zoom));
    if(frameImage.value?.image.width!==pixels) {
      frameImage.value?.dispose();
      frameImage.value=new THREE.FramebufferTexture(pixels,pixels);
      frameImage.value.minFilter=THREE.LinearFilter;
      frameImage.value.magFilter=THREE.LinearFilter;
    }
    const midX=loupe.x*ratio, midY=canvas.height-loupe.y*ratio;
    const snapX=Math.max(0,Math.min(canvas.width-pixels,Math.round(midX-pixels/2)));
    const snapY=Math.max(0,Math.min(canvas.height-pixels,Math.round(midY-pixels/2)));
    sampleOffset.value.set((midX-snapX-pixels/2)/pixels,(midY-snapY-pixels/2)/pixels);
    renderer.copyFramebufferToTexture(frameImage.value,new THREE.Vector2(snapX,snapY));
    const cx=Math.max(radius,Math.min(view.w-radius,loupe.x));
    const above=loupe.y-90-radius, below=loupe.y+90+radius;
    const cy=above>radius?above:below<view.h-radius?below:view.h/2;
    const side=loupe.x>view.w/2?loupe.x-radius-60:loupe.x+radius+60;
    const px=Math.abs(cx-loupe.x)<radius&&Math.abs(cy-loupe.y)<radius?side:cx;
    renderer.autoClear=false;
    renderer.setViewport(px-radius,view.h-cy-radius,radius*2,radius*2);
    renderer.render(loupeScene,loupeCam);
    renderer.setViewport(0,0,view.w,view.h); renderer.autoClear=true;
  }
  const toWorld = (px, py) => ({ x: view.x + (px - view.w / 2) / view.scale, z: view.z + (py - view.h / 2) / (view.scale * S) });
  const toScreen = (x, y, z) => ({ x: view.w / 2 + (x - view.x) * view.scale, y: view.h / 2 + ((z - view.z) * S - (y - .2) * C) * view.scale });

  // id picture of a square around a screen point, one texel per CSS pixel.
  let idRT = null;
  function ids(px, py, size, solo = 0, v = view) {
    if (!idRT || idRT.width !== size) { idRT?.dispose(); idRT = new THREE.WebGLRenderTarget(size, size); }
    const at = v === view ? toWorld(px, py) : v;
    const capture={ x: at.x, z: at.z, scale: v.scale, w: size, h: size };
    frame(v===view?view:capture);
    aim(capture);
    for (const l of inks) l.visible = false; for (const d of shadows) d.visible = false;
    floor.visible=false;
    u.uMode.value = 1; u.uSolo.value = solo;
    const keep = renderer.getClearColor(new THREE.Color()).getHex(); renderer.setClearColor(0);
    renderer.setRenderTarget(idRT); renderer.clear(); renderer.render(scene, cam);
    const buf = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(idRT, 0, 0, size, size, buf);
    renderer.setRenderTarget(null); renderer.setClearColor(keep);
    floor.visible=true;
    u.uMode.value = 0; u.uSolo.value = 0;
    for (const l of inks) l.visible = outlines; for (const d of shadows) d.visible = true;
    return buf;
  }
  function around(px, py, radius) {
    const r = Math.ceil(radius), size = r * 2 + 1, buf = ids(px, py, size), seen = new Map();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x - r, dy = y - r; if (dx * dx + dy * dy > radius * radius) continue;
      const i = (y * size + x) * 4, id = buf[i] + buf[i + 1] * 256; if (!id) continue;
      const s = seen.get(id) || { n: 0, x: 0, y: 0, hit: false }; s.n++; s.x += dx; s.y += dy;
      // Allow for small gaps in open shapes like the bicycle frame.
      const reach=id>=TASK_ID && id<WINDOW_ID ? 14 : 3;
      if (dx * dx + dy * dy <= reach*reach) s.hit = true;
      seen.set(id, s);
    }
    return [...seen].map(([id, s]) => ({ key: id>=TASK_ID && id<WINDOW_ID ? 'task'+(id-TASK_ID) : id>=WINDOW_ID && id<STAGE_ID ? 'window'+(id-WINDOW_ID) : id === STAGE_ID ? 'bandstand' : id === DETAIL_ID ? detailKey : id >= GAG_BASE ? `gag:${place.gags[id - GAG_BASE].id}` : id - 1, dist: Math.hypot(s.x / s.n, s.y / s.n), hit: s.hit }));
  }
  // Checker: share of a figure's own pixels that show, and its size at a scale.
  function measure(f, scale) {
    const size = 200, v = { x: f.x, z: f.z - .25, scale }, count = buf => { let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < size * size; i++) if (buf[i * 4] + buf[i * 4 + 1] * 256 === f.id + 1) { n++; const x = i % size, y = (i / size) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { n, w: Math.max(0, x1 - x0 + 1), h: Math.max(0, y1 - y0 + 1) }; };
    const all = count(ids(0, 0, size, 0, v)), alone = count(ids(0, 0, size, f.id + 1, v));
    return { share: alone.n ? all.n / alone.n : 0, w: all.w, h: all.h };
  }
  // Fit the projected silhouette, from a tiny gull to a full lantern arch.
  function propFrame(mesh, size) {
    const transform = new THREE.Matrix4(), v = new THREE.Vector3();
    mesh.getMatrixAt(0, transform);
    const positions = mesh.geometry.attributes.position;
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for (let i=0; i<positions.count; i++) {
      v.fromBufferAttribute(positions,i).applyMatrix4(transform);
      const y = v.z*S - (v.y-.2)*C;
      left=Math.min(left,v.x); right=Math.max(right,v.x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    return {x:(left+right)/2,z:(top+bottom)/(2*S),scale:size*.8/Math.max(right-left,bottom-top)};
  }
  function portrait(f) {
    const size = 128, rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), before = inks.length;
    for (const key of meshesOf(f)) instanced(geometry(key), [{ ...item(f, matrix(0, 0, 0, f.kind === 'animal' ? -.35 : .15)), phase: -1 }], portraits);
    for (const l of inks.slice(before)) l.visible = true;
    const small = f.kind === 'animal' || f.kind === 'object' || f.kind === 'golden';
    const frame = f.kind==='prop' || f.kind==='animal' ? propFrame(portraits.children[0],size) : {x:0,z:small?-.05:-.22,scale:small?200:125};
    outline.value = .014; aim({...frame,w:size,h:size});
    renderer.setClearColor('#fff1d2'); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(portraits, cam);
    const buf = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    renderer.setRenderTarget(null); renderer.setClearColor(place.colour?.outside ?? '#aea16e'); clear(portraits); inks.length = before; rt.dispose();
    const out = document.createElement('canvas'); out.width = out.height = size;
    const ctx = out.getContext('2d'), img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0); return out.toDataURL();
  }
  resize();
  function setGalleryMesh(key) {
    clear(crowd);
    inks.length=propInks;
    instanced(geometry(key),[{matrix:matrix(0,0,0,-.2),shirt:'#c9876c',legs:'#576b64',skin:'#d6a57b',hair:'#805a42'}],crowd);
  }
  function dispose() {
    map.dispose(); floor.material.dispose();
    clear(props);
    clear(crowd);
    idRT?.dispose();
    frameImage.value?.dispose();
    for (const material of [mat,flat,ink,shade,loupeMaterial]) material.dispose();
    loupeScene.children[0].geometry.dispose();
    renderer.dispose();
  }
  function put(part, ...args) {
    part.setMatrixAt(0,matrix(...args));
    part.instanceMatrix.needsUpdate = true;
  }
  function drawMap(canvas,counts){
    const c=canvas.getContext('2d');
    c.save();
    c.setTransform(20,0,0,20,600,200);
    c.drawImage(ground.canvas,-ground.width/2,-ground.depth/2-ground.north/2,ground.width,ground.depth);
    for(const [type,x,z,,scale] of place.props){
      const house=/cottage|adobe|townhouse|cornerShop|shellShop|gazebo|lighthouse|tent/.test(type);
      const r=(house?1.08:/tree|stall|bandstand|Boat|Float/.test(type)?.64:.23)*scale;
      c.fillStyle=house?'#ae4936':/tree|bush|Pot/.test(type)?'#467249':'#784935';
      c.beginPath();c.roundRect(x-r,z-r*.67,2*r,1.34*r,.15);c.fill();
      if(house){
        c.fillStyle='#ffdda2';c.fillRect(x-r,z-.08,r*2,.16);
        c.fillStyle='#763f3b';c.fillRect(x+r*.44,z-r*.85,r*.27,r*.49);
      }else if(/tree|bush/.test(type)){
        c.fillStyle='#96bb54';c.beginPath();c.arc(x-.08,z-.17,r*.81,0,Math.PI*2);c.fill();
      }else if(/stall|Stall/.test(type)){
        for(let i=-2;i<=2;i++){
          c.fillStyle=i%2?'#fff2bf':'#dd5a48';
          c.fillRect(x+i*.277-.14,z-.42,.28,.75);
        }
      }else if(type==='fishingBoat'){
        c.fillStyle='#fff6d0';c.fillRect(x-.78,z-.29,1.56,.58);
        c.fillStyle='#c85341';c.fillRect(x-.35,z-.25,.51,.5);
      }
    }
    c.lineWidth=.12;
    c.strokeStyle='#fff3ca';c.setLineDash([.38,.26]);
    for(const x of [-10,10]){c.beginPath();c.moveTo(x,-10);c.lineTo(x,10);c.stroke();}
    c.setLineDash([]);
    counts.forEach((n,i)=>{
      if(n!==10) return;
      c.save();c.translate((i-1)*20,0);
      c.fillStyle='#29615a';c.strokeStyle='#ffdf82';c.lineWidth=.2;
      c.beginPath();c.arc(0,0,2,0,Math.PI*2);c.fill();c.stroke();
      c.lineWidth=.34;c.beginPath();c.moveTo(-1,0);c.lineTo(-.26,.79);c.lineTo(1.12,-.81);c.stroke();c.restore();
    });
    const a=toWorld(0,0),d=toWorld(view.w,view.h);
    for(const [color,width] of [['#35202d',.39],['#fff',.2]]){
      c.strokeStyle=color;c.lineWidth=width;c.strokeRect(a.x,a.z,d.x-a.x,d.z-a.z);
    }
    c.restore();
  }
  return { view, drawMap, showErrand, openWindow, resize, dispose, setGalleryMesh, clampView, minScale, bounds: next => { b = next; clampView(); }, maxScale: MAX, render, setCrowd, toWorld, toScreen, around, measure, portrait,
    updateDiscovery(event,now,motion) {
      if (!sceneParts) return;
      // A tap on the chip in the beak belongs to the gull until it drops.
      if (sceneParts.chip) {
        const state = sceneParts.chip.geometry.attributes.aState;
        const id = event.stage==='ready' ? triggerId : DETAIL_ID;
        if (state.getX(0)!==id) {
          state.setX(0,id);
          state.needsUpdate = true;
        }
      }
      event.pose(sceneParts,event,place,put,now,motion,view.scale);
    },
    colourSafe:on=>{colourSafe=on;},
    time: t => { u.uTime.value = t; }, motion: on => { u.uMotion.value = on ? 1 : 0; },
    outlines: on => { outlines = on; for (const l of inks) l.visible = on; },
    fx: (id, kind) => setFx(slots, id + 1, kind), gagFx: i => setFx(gagSlots, GAG_BASE + i, FX.jump),
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }) };
}
