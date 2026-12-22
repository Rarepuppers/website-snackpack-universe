// The 3D pal. It wears the page by looking its own front view up in the drawing:
// no UVs, no bake. Sides and back take the mean colour of the shape beside them.
import * as THREE from "three";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

export function prepare(gltf, meta, mapImage) {
  gltf.scene.updateMatrixWorld(true); const list = [], boxes = {}, names = Object.keys(meta.parts), pivots = names.map(() => new THREE.Vector3());
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const i = names.indexOf(o.name); if (i < 0) return; const g = new THREE.BufferGeometry(), s = o.geometry, n = s.attributes.position.count; pivots[i].setFromMatrixPosition(o.matrixWorld);
    g.setAttribute("position", s.attributes.position.clone()); g.setAttribute("normal", s.attributes.normal.clone()); g.applyMatrix4(o.matrixWorld); g.setIndex(s.index.clone()); g.computeBoundingBox(); boxes[o.name] = g.boundingBox;
    const c = s.attributes.color, col = new Float32Array(n * 3), info = new Float32Array(n * 3), mid = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), m = g.boundingBox.getCenter(new THREE.Vector3());
    for (let k = 0; k < n; k++) { col.set([c.getX(k), c.getY(k), c.getZ(k)], k * 3); info.set([meta.parts[o.name].id, meta.parts[o.name].region, meta.parts[o.name].fixed ? 1 : 0], k * 3); mid.set([m.x, m.y], k * 2); si[k * 4] = i + 1; sw[k * 4] = 1; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("aInfo", new THREE.BufferAttribute(info, 3)); g.setAttribute("aMid", new THREE.BufferAttribute(mid, 2));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4)); list.push(g);
  });
  if (list.length !== names.length) throw new Error("The model and its page do not match");
  const tex = linear => { const t = new THREE.Texture(mapImage); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = linear; t.minFilter = linear ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; return t; };
  const parents = Object.fromEntries(names.map(n => [n, meta.parts[n].parent])), anchors = { mouth: [0, 1.45, .95], tail: [0, 1, -.5], ...meta.anchors };
  const box = n => boxes[n], top = box("band") || box("head"), arm = n => box(n) && [(box(n).min.x + box(n).max.x) / 2, box(n).min.y + .04, (box(n).min.z + box(n).max.z) / 2];
  anchors.crown ||= [(top.min.x + top.max.x) / 2, top.max.y - .1, (top.min.z + top.max.z) / 2]; anchors.hand ||= arm("legR") || [.6, 1, .4]; anchors.handL ||= arm("legL") || [-anchors.hand[0], anchors.hand[1], anchors.hand[2]];
  const geometry = mergeGeometries(list);
  return { geometry, soft: Boolean(meta.accents), coat: coat(geometry, names, meta), names, pivots, parents, anchors, frame: new THREE.Vector3(meta.frame.x, meta.frame.y, meta.frame.size), ids: tex(false), ink: tex(true) };
}

// Fur: thin copies of the furry parts, each a little further out, with holes between the hairs.
// The first half of the layers reach the full length, so a slow device can draw only those.
export const COAT = { layers: 16, light: false, length: { value: 1 } };
function coat(g, names, meta) {
  const fur = names.map(n => meta.parts[n].fur || 0); if (!fur.some(Boolean)) return null;
  const n = g.attributes.position.count, P = g.attributes.position, I = g.attributes.aInfo, len = new Float32Array(n), flow = new Float32Array(n * 3), v = new THREE.Vector3(), d = new THREE.Vector3(), st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, F = meta.face;
  for (let i = 0; i < n; i++) {
    const id = I.getX(i) - 1, name = names[id]; if (!fur[id]) continue; v.fromBufferAttribute(P, i); let k = 1;
    if (name === "head") { d.copy(v).sub(d.set(...F.nose)); k *= .13 + .87 * st(.14, .5, d.length()); d.normalize(); for (const s of [-1, 1]) k *= st(.085, .20, Math.hypot(v.x - s * F.eye[0], v.y - F.eye[1], v.z - F.eye[2])); if (v.y < F.nose[1] - .1) k *= 1 + .5 * st(.45, .1, v.z); }
    else if (name.startsWith("ear")) { d.set(v.x * .3, 1, -.35).normalize(); } else if (/leg|foot/.test(name)) { d.set(0, -1, .25); k *= .35 + .65 * st(.12, .4, v.y); }
    else { d.set(v.x * .25, -1, -.1).normalize(); k *= .25 + .68 * st(.12, .3, Math.abs(v.y - .99)); k *= st(.10, .2, Math.hypot(v.x, v.y - F.medal[1])) || (v.z > .2 ? .05 : 1); k *= .3 + .7 * st(.02, .25, v.y); }
    len[i] = fur[id] * k; flow.set([d.x, d.y, d.z], i * 3);
  }
  const idx = [], q = g.index; for (let i = 0; i < q.count; i += 3) if (fur[I.getX(q.getX(i)) - 1]) idx.push(q.getX(i), q.getX(i + 1), q.getX(i + 2));
  const layers = n < 11000 ? 8 : COAT.layers, half = layers >> 1, c = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(idx); c.setAttribute("aFur", new THREE.BufferAttribute(len, 1)); c.setAttribute("aFlow", new THREE.BufferAttribute(flow, 3));
  c.setAttribute("aShell", new THREE.InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => (i < half ? (i + 1) * 2 : (i - half) * 2 + 1) / layers), 1)); c.instanceCount = layers; return c;
}

const VERT = `attribute vec3 aInfo; attribute vec2 aMid; varying vec3 vRest; varying vec3 vRestN; varying vec3 vInfo; varying vec2 vMid;\n`;
const FRAG = `varying vec3 vRest; varying vec3 vRestN; varying vec3 vInfo; varying vec2 vMid;
uniform sampler2D tSkin, tGlit, tIds, tInk; uniform vec3 uMean[32]; uniform vec3 uFrame; uniform float uTime, uNight; float gSpark;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n31(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 wear(){ gSpark=0.; if(vInfo.z>.5) return vColor.rgb;
 vec2 uv=(vRest.xy-uFrame.xy)/uFrame.z; vec4 m=texture2D(tIds,uv); vec3 n=normalize(vRestN); float part=floor(vInfo.x+.5);
 vec3 base=uMean[int(vInfo.y+.5)]; bool own=abs(floor(m.b*31.875+.5)-part)<.5; vec3 c=base;
 float front=smoothstep(.06,.42,n.z);
 if(own){ vec3 side=uMean[int(m.r*31.875+.5)]; c=mix(base,side,smoothstep(-.35,.05,n.z)); c=mix(c,texture2D(tSkin,uv).rgb,front);
  vec4 marks=texture2D(tGlit,uv); gSpark=marks.r*front; float ink=texture2D(tInk,uv).g*front*(1.-marks.g); c=mix(c,vec3(.032,.012,.008),ink*.9); gSpark*=1.-ink; }
 else if(n.z>-.2){ vec2 to=(vMid-uFrame.xy)/uFrame.z; for(int i=1;i<6;i++){ vec4 q=texture2D(tIds,mix(uv,to,float(i)*.13)); if(abs(floor(q.b*31.875+.5)-part)<.5){ c=uMean[int(q.r*31.875+.5)]; break; } } }
 c*=1.-(1.-front*float(own))*.10*n31(vRest*vec3(26.,9.,26.)); vec3 ao=vec3(clamp(vColor.r*1.08,0.,1.)); return c*pow(ao,vec3(.85,1.05,1.12)); }\n`;

export function dress(kit, art, { uTime, uNight }) {
  const canvasTexture = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const u = { tSkin: { value: canvasTexture(art.skin, true) }, tGlit: { value: canvasTexture(art.marks, false) }, tIds: { value: kit.ids }, tInk: { value: kit.ink }, uFrame: { value: kit.frame }, uTime, uNight,
    uMean: { value: art.mean.map(c => new THREE.Vector3(...new THREE.Color().setRGB(...c, THREE.SRGBColorSpace).toArray())) } };
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = VERT + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=position;vRestN=normal;vInfo=aInfo;vMid=aMid;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", FRAG + "void main() {").replace("#include <color_fragment>", "diffuseColor.rgb=wear();")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=vInfo.z>.5?.12:roughness;")
      .replace("#include <emissivemap_fragment>", `float fres=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=diffuseColor.rgb*fres*.12*step(vInfo.z,.5);
 totalEmissiveRadiance+=diffuseColor.rgb*gSpark*uNight*(.95+.2*sin(uTime*2.3+vRest.y*3.));
 if(gSpark>.05){ vec3 cell=floor(vRest*34.); float h=h31(cell),d=length(fract(vRest*34.)-.5); float tw=pow(.5+.5*sin(uTime*(2.+h*4.)+h*40.+dot(vViewPosition,vec3(7.,9.,3.))),10.); totalEmissiveRadiance+=vec3(1.,.96,.85)*gSpark*(step(.45,h)*smoothstep(.42,.05,d)*tw*1.7+.05); }`);
  };
  skin.customProgramCacheKey = () => "pal-skin";
  const line = new THREE.MeshBasicMaterial({ color: "#4a2a1f", side: THREE.BackSide });
  line.onBeforeCompile = s => { s.vertexShader = "attribute vec3 aInfo;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=position+normal*(aInfo.z>.5?0.:.0165);"); };
  line.customProgramCacheKey = () => "pal-line";
  const mesh = new THREE.SkinnedMesh(kit.geometry, skin), hull = new THREE.SkinnedMesh(kit.geometry, line); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = hull.frustumCulled = false;
  const root = new THREE.Bone(), bones = { root }; kit.names.forEach(n => (bones[n] = new THREE.Bone()));
  kit.names.forEach((n, i) => { const p = kit.parents[n] || (n === "body" ? "root" : "body"), at = p === "root" ? new THREE.Vector3() : kit.pivots[kit.names.indexOf(p)]; bones[n].position.copy(kit.pivots[i]).sub(at); bones[p].add(bones[n]); });
  mesh.add(root); root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton([root, ...kit.names.map(n => bones[n])]); mesh.bind(skeleton, new THREE.Matrix4()); hull.bind(skeleton, new THREE.Matrix4());
  const group = new THREE.Group(); group.add(mesh); if (!kit.coat && !kit.soft) group.add(hull);
  if (kit.coat) {
    const hair = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .7 });
    hair.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uFur: COAT.length });
      s.vertexShader = "uniform float uFur; attribute float aFur,aShell; attribute vec3 aFlow; varying float vH; varying float vLen;\n" + VERT + s.vertexShader.replace("#include <begin_vertex>", `vRest=position;vRestN=normal;vInfo=aInfo;vMid=aMid;vH=aShell;vLen=aFur;
 vec3 lay=aFlow-normal*dot(aFlow,normal); vec3 transformed=position+(normal*(.55*aShell+.12*sin(aShell*1.57))+lay*.95*aShell*aShell)*aFur*uFur;`);
      s.fragmentShader = s.fragmentShader.replace("void main() {", FRAG + "varying float vH; varying float vLen;\nvoid main() {").replace("#include <color_fragment>", `if(vLen<.004) discard; float clump=n31(vRest*13.), hair=n31(vRest*vec3(88.,70.,88.))*.75+n31(vRest*vec3(150.,120.,150.))*.35;
 if(hair*(.72+.55*clump)<.20+.62*vH) discard; diffuseColor.rgb=wear()*(.76+.36*vH)*(.93+.14*h31(floor(vRest*46.)))*(.93+.14*clump);`)
       .replace("#include <emissivemap_fragment>", `float fres=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); totalEmissiveRadiance+=diffuseColor.rgb*fres*.35*vH*(1.-uNight*.7); totalEmissiveRadiance+=diffuseColor.rgb*gSpark*uNight*.9;
 if(gSpark>.05){ vec3 cell=floor(vRest*34.); float h=h31(cell); float tw=pow(.5+.5*sin(uTime*(2.+h*4.)+h*40.),8.); totalEmissiveRadiance+=vec3(1.,.96,.85)*gSpark*step(.6,h)*tw*1.2; }`); };
    hair.customProgramCacheKey = () => "pal-hair";
    const fuzz = new THREE.SkinnedMesh(kit.coat, hair); fuzz.frustumCulled = false; fuzz.onBeforeRender = () => { const n = kit.coat.attributes.aShell.count; kit.coat.instanceCount = COAT.light ? n >> 1 : n; }; fuzz.receiveShadow = true; fuzz.bind(skeleton, new THREE.Matrix4()); group.add(fuzz);
  }
  return new Pal(group, mesh, hull, bones, u, kit);
}

const ease = t => t * t * (3 - 2 * t), hump = t => Math.sin(Math.PI * Math.min(1, Math.max(0, t))), DUR = { hello:1.45, cuddle:1.1, admire:1.3, showcase:3.6, hop: .75, wave: 1.7, dance: 3.2, munch: 1.5, giggle: 1.1, spin: .95, land: .5, yawn: 2.1 };
const ROLES = ["body", "head", "earL", "earR", "legL", "legR", "footL", "footR", "tail", "eyes", "shine", "tongue"];
export class Pal {
  constructor(group, mesh, hull, bones, u, kit) {
    for (const n of ROLES) bones[n] ||= new THREE.Object3D();          // a pal without a tail still wags nothing
    this.anchors = Object.fromEntries(Object.entries(kit.anchors).map(([k, v]) => [k, new THREE.Vector3(...v)]));
    Object.assign(this, { group, mesh, hull, bones, u, act: null, t: 0, queue: [], life: Math.random() * 9, blink: 2, kit, gifts: [], stuck: [], gaze: new THREE.Vector2(), look: new THREE.Vector2(), excite: 0, squash: 0, vel: 0, flat: 1, mood: 0 });
    this.rest = {}; for (const n in bones) this.rest[n] = bones[n].position.clone();
  }
  do(name, ...next) { this.act = name; this.t = 0; this.queue = next; this.excite = 1; this.beat = -1; }
  bump(v) { this.vel += v; }
  update(dt, on) {
    this.life += dt; const b = this.bones, L = this.life, a = this.act; this.excite = Math.max(a ? .6 : 0, this.excite - dt * .4);
    for (const n in b) { b[n].rotation.set(0, 0, 0); b[n].position.copy(this.rest[n]); b[n].scale.setScalar(1); }
    this.vel += (-this.squash * 190 - this.vel * 11) * dt; this.squash += this.vel * dt;
    const breath = Math.sin(L * 2.1); b.body.scale.y = 1 + breath * .011; b.head.position.y += breath * .008;
    this.look.lerp(this.gaze, 1 - Math.exp(-dt * 6)); b.head.rotation.y = this.look.x * .42; b.head.rotation.x = -this.look.y * .24; b.head.rotation.z = Math.sin(L * .7) * .05;
    b.tail.rotation.z = Math.sin(L * (5 + this.excite * 13)) * (.08 + this.excite * .22); b.tail.rotation.y = Math.sin(L * (5 + this.excite * 13) + 1) * .12;
    const twitch = Math.max(0, Math.sin(L * 1.3) - .94) * 3; b.earL.rotation.z = twitch * Math.sin(L * 40); b.earR.rotation.z = -Math.sin(L * 1.1 + 2) * .03;
    if ((this.blink -= dt) < 0) this.blink = 1.6 + Math.random() * 3; const lid = this.blink < .13 ? .1 : 1; b.eyes.scale.y = lid; b.shine.scale.y = lid; if (lid < 1) b.shine.scale.setScalar(.01);
    let y = 0, yaw = 0;
    if (a) {
      this.t += dt; const t = this.t, k = t / DUR[a];
      if (a === "showcase") yaw=ease(Math.min(k,1))*Math.PI*2;
      if (a === "cuddle") {
        const u=hump(k);this.shut(b);b.head.rotation.x-=.24*u;b.head.rotation.z+=.14*u;
        b.earL.rotation.z+=.18*u;b.earR.rotation.z-=.18*u;
      }
      if (a === "admire") {
        const u=hump(k);b.head.rotation.x+=.32*u;b.head.rotation.y-=.35*u;
        b.legR.rotation.x-=.85*u;b.legR.rotation.z+=.42*u;
      }
      if (a === "hello") {
        const u=hump(k), sway=n=>Math.sin(n*k*Math.PI)*u;
        const paws=(l,r)=>{b.legL.rotation.z-=l;b.legR.rotation.z+=r};
        // Each greeting settles back into the shared rest pose, including the gift anchors.
        switch(this.character){
          case "corgi": yaw=.28*sway(5);b.tail.rotation.z+=.48*sway(10);b.head.rotation.y-=yaw;break;
          case "hop-tart": b.earL.rotation.z+=.55*sway(4);b.earR.rotation.z-=.42*sway(3);y=.18*Math.abs(sway(3));break;
          case "maple-stretch": b.body.scale.y+=.065*u;b.head.position.y+=.11*u;b.head.rotation.x-=.26*u;b.head.rotation.z+=.14*sway(2);break;
          case "octo-pop": paws(u+.65*sway(4),u-.65*sway(4));b.footL.rotation.z+=.4*sway(5);b.footR.rotation.z-=.4*sway(5);break;
          case "foxy-lox": b.head.rotation.z+=.28*sway(2);b.earR.rotation.z-=.35*sway(6);b.tail.rotation.y+=.5*sway(3);break;
          case "ted-e-bear": paws(1.04*u,1.04*u);b.body.rotation.z+=.14*sway(2);this.shut(b);break;
          case "panda-cake": paws(.65*u,.65*u);b.head.rotation.x+=.33*u;this.shut(b);break;
          case "pork-ulele": paws(.65*u,.5*u+.33*sway(8));b.head.rotation.z+=.2*sway(4);break;
          case "eggs-benedict": b.head.rotation.x+=.3*Math.abs(sway(3));b.body.rotation.z+=.12*sway(3);break;
          case "honey-beats": b.legL.rotation.x+=.58*sway(8);b.legR.rotation.x-=.58*sway(8);y=.08*Math.abs(sway(4));break;
          case "belgian-waffle": b.earL.rotation.z+=.4*sway(5);b.earR.rotation.z+=.4*sway(5);yaw=.19*sway(3);break;
          case "fe-line-mignon": b.head.rotation.z+=.24*u;paws(0,1.2*u+.3*sway(5));this.shut(b);break;
          case "nutmeg": b.tail.rotation.y+=.5*sway(4);b.legL.rotation.x-=.62*u;b.head.rotation.y+=.3*sway(2);break;
          case "sub-zero": paws(.65*u+.3*sway(6),.65*u+.3*sway(6));b.body.rotation.z+=.12*sway(4);break;
          case "tick-tusk": b.earL.rotation.z+=.25*sway(4);b.earR.rotation.z-=.25*sway(4);b.head.rotation.x-=.16*u;break;
          case "stripe-scout": b.body.rotation.z+=.18*sway(3);yaw=.35*sway(2);b.tail.rotation.z+=.6*sway(4);break;
          case "shelly-pop": b.head.position.y-=.17*u;b.body.scale.y-=.07*u;b.head.rotation.y+=.35*sway(2);break;
          case "french-toast": b.head.rotation.x+=.25*u;b.body.rotation.x+=.14*u;paws(.34*u,.34*u);break;
          case "lionnaise": b.head.rotation.x-=.28*u;b.head.rotation.z+=.19*sway(5);paws(.52*u,.52*u);break;
          case "vincent-van-mouse": paws(0,1.2*u+.55*sway(3));b.head.rotation.z+=.18*sway(3);break;
          case "professor-hooten": b.head.rotation.y+=.5*sway(2);b.head.rotation.z+=.21*u;break;
          case "captain-beakon": paws(1.48*u,1.48*u);y=.15*u;b.head.rotation.y+=.2*sway(2);break;
        }
      }
      if (a === "hop") { y = hump((k - .18) / .6) * .95; const prep = hump(k / .2) * .16 - hump((k - .76) / .24) * -.17; this.pose(b, prep, y); if (!this.mark && k > .78) { this.mark = 1; on("land", this); } }
      if (a === "giggle") { const s = Math.sin(t * 30) * .05 * (1 - k); b.body.rotation.z = s; b.head.rotation.z += -s * 1.5; b.head.rotation.x -= .16 * hump(k); this.shut(b); y = Math.abs(Math.sin(t * 15)) * .05 * (1 - k); }
      if (a === "wave") { const up = ease(Math.min(1, k * 5)) * ease(Math.min(1, (1 - k) * 5)); b.legR.rotation.set(-.55 * up, 0, (2.05 + Math.sin(t * 13) * .32) * up); b.legR.position.z += .16 * up; b.legR.position.x += .12 * up; b.body.rotation.z = .07 * up; b.head.rotation.z += -.13 * up; }
      if (a === "dance") { const w = t * Math.PI * 2 * 1.25, s = Math.sin(w), q = Math.min(1, k * 8, (1 - k) * 8); b.body.rotation.z = s * .17 * q; b.head.rotation.z = -s * .26 * q; y = Math.abs(s) * .2 * q; yaw = Math.sin(w / 2) * .45 * q; b.legL.rotation.x = -Math.max(0, s) * .9 * q; b.legR.rotation.x = -Math.max(0, -s) * .9 * q; b.earL.rotation.z = s * .22; b.earR.rotation.z = s * .22; }
      if (a === "spin") { y = hump(k) * .75; yaw = ease(Math.min(1, k * 1.1)) * Math.PI * 2; }
      if (a === "munch") { const c = Math.sin(t * 19); b.head.scale.set(1 + c * .028, 1 - c * .045, 1); b.head.rotation.x += .06 + c * .04; this.shut(b); b.tongue.scale.setScalar(k > .8 ? 1.4 : .6); }
      if (a === "yawn") { const y1 = hump(k); this.shut(b); b.head.rotation.x -= .3 * y1; b.tongue.scale.setScalar(1 + y1 * .5); b.body.scale.y *= 1 + .05 * y1; b.earL.rotation.z += .2 * y1; b.earR.rotation.z -= .2 * y1; }
      if (a === "land") this.pose(b, .2 * hump(k), 0);
      if (k >= 1) { this.act = null; this.mark = 0; if (this.queue.length) this.do(...this.queue); else on("rest", this); }
    }
    if (this.asleep) { const z = this.nap = Math.min(1, (this.nap || 0) + dt * .8), s = Math.sin(L * 1.1); this.shut(b); b.eyes.scale.y = .1; b.head.rotation.set(.34 * z, 0, .16 * z + s * .02); b.body.scale.y = 1 - .05 * z + s * .022; b.tail.rotation.set(0, 0, 0); if (!a) y = 0; } else this.nap = 0;
    if (this.march) { const w = this.march * Math.PI, s = Math.sin(w); y = Math.abs(s) * .2; b.legL.rotation.x = s * .75; b.legR.rotation.x = -s * .75; b.footL.rotation.x = -s * .3; b.footR.rotation.x = s * .3; b.body.rotation.z = s * .08; b.head.rotation.z = -s * .1; }
    this.hold(b, dt);
    const q = this.squash; b.root.scale.set(1 + q * .5, 1 - q, (1 + q * .5) * this.flat); b.root.position.y = y; b.root.rotation.y = yaw;
    b.earL.rotation.x = b.earR.rotation.x = this.vel * .03;
  }
  // Gifts: one hat, and one thing in each hand. The newest go first.
  give(gifts) { const hat = gifts.filter(g => g.use === "wear").slice(0, 1), held = gifts.filter(g => g.use !== "wear").slice(0, 2); for (const g of this.gifts) if (!hat.includes(g) && !held.includes(g)) this.drop(g); this.gifts = [...hat, ...held]; held.forEach((g, i) => (g.side = i ? -1 : 1)); for (const g of this.gifts) { this.group.add(g.group); if (g.string) this.group.add(g.string); } }
  drop(g) { this.gifts = this.gifts.filter(q => q !== g); g.dispose(); }
  hold(b, dt) { for (const [n, side] of [["legR", 1], ["legL", -1]]) { const g = this.gifts.find(q => q.side === side && !q.arrive), k = this.grip ||= { legR: 0, legL: 0 }; k[n] += ((g && !this.asleep ? 1 : 0) - k[n]) * (1 - Math.exp(-dt * 6)); if (k[n] < .01) continue; const r = b[n].rotation, w = k[n], up = side * (1.75 + Math.sin(this.life * 1.4) * .06); r.x += (-.45 - r.x) * w; r.z += (up - r.z) * w; b[n].position.z += .16 * w; b[n].position.x += side * .12 * w; } this.lean = b.head.rotation.z + b.body.rotation.z; this.nod = b.head.rotation.x; }
  // Where the anchors are right now, in the group's own space.
  spot(bone, anchor) { const v = new THREE.Vector3(...anchor).sub(this.kit.pivots[this.kit.names.indexOf(bone)] || new THREE.Vector3()); return this.group.worldToLocal(this.bones[bone].localToWorld(v)); }
  carry(dt, night) { if (!this.gifts.length) return; this.group.updateWorldMatrix(true, true); const a = this.anchors; for (const g of this.gifts) g.update(dt, this, g.use === "wear" ? this.spot("head", a.crown.toArray()) : this.spot(g.side > 0 ? "legR" : "legL", (g.side > 0 ? a.hand : a.handL).toArray()), g.side || 1, night); }
  shut(b) { b.eyes.scale.y = .22; b.shine.scale.setScalar(.01); }
  pose(b, crouch, y) { b.body.scale.y *= 1 - crouch; b.body.scale.x *= 1 + crouch * .4; b.body.scale.z *= 1 + crouch * .4; b.head.position.y += -crouch * .2; const f = Math.min(1, y * 2); b.earL.rotation.z += f * .16; b.earR.rotation.z -= f * .16; b.legL.rotation.z = -f * .35; b.legR.rotation.z = f * .35; }
  dispose() { this.gifts.forEach(g => g.dispose()); this.gifts = []; this.u.tSkin.value.dispose(); this.u.tGlit.value.dispose(); this.mesh.material.dispose(); this.hull.material.dispose(); this.mesh.skeleton.dispose(); }
}
