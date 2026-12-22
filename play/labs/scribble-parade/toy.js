// The 3D pal. It wears the page by looking its own front view up in the drawing:
// no UVs, no bake. Sides and back take the mean colour of the shape beside them.
import * as THREE from "three";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

export function prepare(gltf, meta, mapImage) {
  gltf.scene.updateMatrixWorld(true); const list = [], names = Object.keys(meta.parts), pivots = names.map(() => new THREE.Vector3());
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const i = names.indexOf(o.name); if (i < 0) return; const g = new THREE.BufferGeometry(), s = o.geometry, n = s.attributes.position.count; pivots[i].setFromMatrixPosition(o.matrixWorld);
    g.setAttribute("position", s.attributes.position.clone()); g.setAttribute("normal", s.attributes.normal.clone()); g.applyMatrix4(o.matrixWorld); g.setIndex(s.index.clone()); g.computeBoundingBox();
    const c = s.attributes.color, col = new Float32Array(n * 3), info = new Float32Array(n * 3), mid = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), m = g.boundingBox.getCenter(new THREE.Vector3());
    for (let k = 0; k < n; k++) { col.set([c.getX(k), c.getY(k), c.getZ(k)], k * 3); info.set([meta.parts[o.name].id, meta.parts[o.name].region, meta.parts[o.name].fixed ? 1 : 0], k * 3); mid.set([m.x, m.y], k * 2); si[k * 4] = i + 1; sw[k * 4] = 1; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("aInfo", new THREE.BufferAttribute(info, 3)); g.setAttribute("aMid", new THREE.BufferAttribute(mid, 2));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4)); list.push(g);
  });
  if (list.length !== names.length) throw new Error("The model and its page do not match");
  const tex = linear => { const t = new THREE.Texture(mapImage); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = linear; t.minFilter = linear ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; return t; };
  const parents = Object.fromEntries(names.map(n => [n, meta.parts[n].parent])), anchors = { mouth: [0, 1.45, .95], tail: [0, 1, -.5], ...meta.anchors };
  return { geometry: mergeGeometries(list), names, pivots, parents, anchors, frame: new THREE.Vector3(meta.frame.x, meta.frame.y, meta.frame.size), ids: tex(false), ink: tex(true) };
}

const VERT = `attribute vec3 aInfo; attribute vec2 aMid; varying vec3 vRest; varying vec3 vRestN; varying vec3 vInfo; varying vec2 vMid;\n`;
const FRAG = `varying vec3 vRest; varying vec3 vRestN; varying vec3 vInfo; varying vec2 vMid;
uniform sampler2D tSkin, tGlit, tIds, tInk; uniform vec3 uMean[32]; uniform vec3 uFrame; uniform float uTime; float gSpark;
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

export function dress(kit, art, uTime) {
  const canvasTexture = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const u = { tSkin: { value: canvasTexture(art.skin, true) }, tGlit: { value: canvasTexture(art.marks, false) }, tIds: { value: kit.ids }, tInk: { value: kit.ink }, uFrame: { value: kit.frame }, uTime,
    uMean: { value: art.mean.map(c => new THREE.Vector3(...new THREE.Color().setRGB(...c, THREE.SRGBColorSpace).toArray())) } };
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = VERT + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=position;vRestN=normal;vInfo=aInfo;vMid=aMid;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", FRAG + "void main() {").replace("#include <color_fragment>", "diffuseColor.rgb=wear();")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=vInfo.z>.5?.22:roughness;")
      .replace("#include <emissivemap_fragment>", `float fres=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=(diffuseColor.rgb*.5+.12)*fres*.55*step(vInfo.z,.5);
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
  const group = new THREE.Group(); group.add(mesh, hull);
  return new Pal(group, mesh, hull, bones, u, kit);
}

const ease = t => t * t * (3 - 2 * t), hump = t => Math.sin(Math.PI * Math.min(1, Math.max(0, t))), DUR = { hop: .75, wave: 1.7, dance: 3.2, munch: 1.5, giggle: 1.1, spin: .95, land: .5 };
const ROLES = ["body", "head", "earL", "earR", "legL", "legR", "footL", "footR", "tail", "eyes", "shine", "tongue"];
export class Pal {
  constructor(group, mesh, hull, bones, u, kit) {
    for (const n of ROLES) bones[n] ||= new THREE.Object3D();          // a pal without a tail still wags nothing
    this.anchors = Object.fromEntries(Object.entries(kit.anchors).map(([k, v]) => [k, new THREE.Vector3(...v)]));
    Object.assign(this, { group, mesh, hull, bones, u, act: null, t: 0, queue: [], life: Math.random() * 9, blink: 2, gaze: new THREE.Vector2(), look: new THREE.Vector2(), excite: 0, squash: 0, vel: 0, flat: 1, mood: 0 });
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
      if (a === "hop") { y = hump((k - .18) / .6) * .95; const prep = hump(k / .2) * .16 - hump((k - .76) / .24) * -.17; this.pose(b, prep, y); if (!this.mark && k > .78) { this.mark = 1; on("land", this); } }
      if (a === "giggle") { const s = Math.sin(t * 30) * .05 * (1 - k); b.body.rotation.z = s; b.head.rotation.z += -s * 1.5; b.head.rotation.x -= .16 * hump(k); this.shut(b); y = Math.abs(Math.sin(t * 15)) * .05 * (1 - k); }
      if (a === "wave") { const up = ease(Math.min(1, k * 5)) * ease(Math.min(1, (1 - k) * 5)); b.legR.rotation.set(-.55 * up, 0, (2.05 + Math.sin(t * 13) * .32) * up); b.legR.position.z += .16 * up; b.legR.position.x += .12 * up; b.body.rotation.z = .07 * up; b.head.rotation.z += -.13 * up; }
      if (a === "dance") { const w = t * Math.PI * 2 * 1.25, s = Math.sin(w), q = Math.min(1, k * 8, (1 - k) * 8); b.body.rotation.z = s * .17 * q; b.head.rotation.z = -s * .26 * q; y = Math.abs(s) * .2 * q; yaw = Math.sin(w / 2) * .45 * q; b.legL.rotation.x = -Math.max(0, s) * .9 * q; b.legR.rotation.x = -Math.max(0, -s) * .9 * q; b.earL.rotation.z = s * .22; b.earR.rotation.z = s * .22; }
      if (a === "spin") { y = hump(k) * .75; yaw = ease(Math.min(1, k * 1.1)) * Math.PI * 2; }
      if (a === "munch") { const c = Math.sin(t * 19); b.head.scale.set(1 + c * .028, 1 - c * .045, 1); b.head.rotation.x += .06 + c * .04; this.shut(b); b.tongue.scale.setScalar(k > .8 ? 1.4 : .6); }
      if (a === "land") this.pose(b, .2 * hump(k), 0);
      if (k >= 1) { this.act = null; this.mark = 0; if (this.queue.length) this.do(...this.queue); else on("rest", this); }
    }
    if (this.asleep) { const z = this.nap = Math.min(1, (this.nap || 0) + dt * .8), s = Math.sin(L * 1.1); this.shut(b); b.eyes.scale.y = .1; b.head.rotation.set(.34 * z, 0, .16 * z + s * .02); b.body.scale.y = 1 - .05 * z + s * .022; b.tail.rotation.set(0, 0, 0); if (!a) y = 0; } else this.nap = 0;
    if (this.march) { const w = this.march * Math.PI, s = Math.sin(w); y = Math.abs(s) * .2; b.legL.rotation.x = s * .75; b.legR.rotation.x = -s * .75; b.footL.rotation.x = -s * .3; b.footR.rotation.x = s * .3; b.body.rotation.z = s * .08; b.head.rotation.z = -s * .1; }
    const q = this.squash; b.root.scale.set(1 + q * .5, 1 - q, (1 + q * .5) * this.flat); b.root.position.y = y; b.root.rotation.y = yaw;
    b.earL.rotation.x = b.earR.rotation.x = this.vel * .03;
  }
  shut(b) { b.eyes.scale.y = .22; b.shine.scale.setScalar(.01); }
  pose(b, crouch, y) { b.body.scale.y *= 1 - crouch; b.body.scale.x *= 1 + crouch * .4; b.body.scale.z *= 1 + crouch * .4; b.head.position.y += -crouch * .2; const f = Math.min(1, y * 2); b.earL.rotation.z += f * .16; b.earR.rotation.z -= f * .16; b.legL.rotation.z = -f * .35; b.legR.rotation.z = f * .35; }
  dispose() { this.u.tSkin.value.dispose(); this.u.tGlit.value.dispose(); this.mesh.material.dispose(); this.hull.material.dispose(); this.mesh.skeleton.dispose(); }
}
