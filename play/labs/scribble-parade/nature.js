// Daylight, meadow, grass blades, leaves and the grain on props. Modelled from photographs of real picnics.
import * as THREE from "three"; import { COAT } from "./toy.js";
const V3 = (...a) => new THREE.Vector3(...a), st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export function daylight(r) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec3 d;void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(vec3(.95,.97,1.),vec3(.30,.56,1.),smoothstep(0.,.7,y));c=mix(vec3(.17,.27,.08),c,smoothstep(-.12,.04,y));c+=vec3(9.,7.6,5.6)*pow(max(0.,dot(n,normalize(vec3(-5.,9.,7.)))),90.);gl_FragColor=vec4(c,1.);}" });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m)); const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}
export function gingham() {
  const make = () => { const c = document.createElement("canvas"); c.width = c.height = 1024; return c; }, a = make(), b = make(), g = a.getContext("2d"), h = b.getContext("2d");
  g.fillStyle = "#f7f1e6"; g.fillRect(0, 0, 1024, 1024); g.fillStyle = "#c22a3488"; for (let i = 0; i < 16; i += 2) { g.fillRect(i * 64, 0, 64, 1024); g.fillRect(0, i * 64, 1024, 64); }
  h.fillStyle = "#777"; h.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1024; i += 4) { const k = rnd(); g.fillStyle = `rgba(${k > .5 ? "255,255,255" : "70,30,20"},${.03 + rnd() * .07})`; g.fillRect(i, 0, 2, 1024); g.fillRect(0, i, 1024, 2); h.fillStyle = `rgba(255,255,255,${.15 + rnd() * .2})`; h.fillRect(i, 0, 2, 1024); h.fillRect(0, i, 1024, 2); }
  g.strokeStyle = "#fffaf0"; g.lineWidth = 16; g.strokeRect(10, 10, 1004, 1004); return [a, b];
}
// Props: bark, straw and leaf grain follow each surface's own colour, so one material does them all.
export function natural(s) {
  s.vertexShader = "varying vec3 vAt;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt=position;");
  s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec3 vAt; float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float grain(vec3 p,vec3 k){return n3(p*k)*.6+n3(p*k*2.7)*.4;}
void main() { vec3 vc=vColor.rgb/max(.02,max(vColor.r,max(vColor.g,vColor.b))); float wood=smoothstep(.72,.5,vc.g)*smoothstep(.2,.25,vc.g)*step(vc.b,.35)*smoothstep(.95,.72,vColor.r), leaf=smoothstep(.9,1.,vc.g)*step(vc.b,.6)*smoothstep(.95,.75,vc.r), red=smoothstep(.16,.10,vc.g); float gr=grain(vAt,mix(mix(vec3(26.),vec3(20.,2.6,20.),wood),vec3(16.,2.2,16.),leaf)); float amp=mix(mix(.007,.04,wood),.016,leaf)*(1.-red*.8);`)
   .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=mix(1.,.55+.85*gr,.22+.6*wood+.35*leaf); diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.84,.62),leaf); diffuseColor.rgb*=.92+.16*n3(vAt*3.);")
   .replace("#include <normal_fragment_maps>", "{ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float b=gr*amp; vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(b)*r1+dFdy(b)*r2)); }")
   .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.72,.5,leaf),.26,red);");
}
const lift = (x, z) => { const y = -z, r = Math.hypot(x, y * (y < 0 ? .7 : 1.08)); return .32 * st(2.6, 5, r) * st(-1.5, 2.5, y); };
export class Nature {
  constructor(world) {
    this.wind = { value: 0 }; this.scene = world.scene;
    // rolling meadow to the horizon
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#7f9f45"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { g.fillStyle = ["#5f8433", "#94b353", "#a9b962", "#6d9139", "#b7b56a"][i % 5] + "66"; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 1 + rnd() * 5, 1 + rnd() * 2, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(90, 90, 90, 90); geo.rotateX(-Math.PI / 2); const q = geo.attributes.position;
    this.land = (x, z) => { const r = Math.hypot(x, z); return -.07 + st(7, 30, r) * (z < 0 ? 1 : 0) * (.7 + .8 * Math.sin(x * .21 + 1) + .8 * Math.sin(x * .09 + z * .17)); }; for (let i = 0; i < q.count; i++) q.setY(i, this.land(q.getX(i), q.getZ(i))); geo.computeVertexNormals();
    this.field = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: .5 })); this.field.receiveShadow = true; this.scene.add(this.field);
    this.trees(); this.sky();
  }
  sway(m, amount) { m.onBeforeCompile = s => { s.uniforms.uWind = this.wind; s.vertexShader = "uniform float uWind; attribute float aTip; varying float vTip;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\nvTip=aTip; vec3 at=instanceMatrix[3].xyz; float gust=sin(uWind*1.3+at.x*.8+at.z*.5)+.5*sin(uWind*2.9+at.x*2.3); transformed.x+=aTip*aTip*gust*${amount};`).replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(normal.x*.35,1.,normal.z*.35);"); s.fragmentShader = "varying float vTip;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=.42+.75*vTip;"); }; m.customProgramCacheKey = () => "sway" + amount; return m; }
  blades(bare) {
    const n = 48000, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.36, .5, .1, .36, .5, .1, 0, 1, .36], 3)); g.setAttribute("aTip", new THREE.Float32BufferAttribute([0, 0, .5, .5, 1], 1)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const m = this.grass = new THREE.InstancedMesh(g, this.blade ||= this.sway(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, envMapIntensity: .6 }), ".045"), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(); let k = 0;
    while (k < n) {
      const z = -9 + rnd() * 17, x = (rnd() - .5) * 19, r = Math.hypot(x, z); const rx = Math.abs(x * .998 - (z - .35) * .06), rz = Math.abs(z - .35 + x * .06), rug = rx < 2.24 && rz < 2.13; if (rug || bare.some(([a, b, c]) => Math.hypot(x - a, z - b) < c)) continue; if (r > 6 && rnd() > .75) continue;
      const patch = .5 + .5 * Math.sin(x * 1.1 + 2 * Math.sin(z * .7)) * Math.sin(z * 1.3 + x * .4), near = rx < 2.5 && rz < 2.4 ? .7 : 1, h = (.10 + rnd() * .12 + patch * .06) * near * (1 + st(5, 9, r) * .5), y = r < 5.2 ? lift(x, z) : Math.max(this.land(x, z), lift(x, z) * st(6.4, 5.2, r));
      E.set((rnd() - .5) * .7, rnd() * 6.28, (rnd() - .5) * .5); M.compose(V3(x, y - .01, z), Q.setFromEuler(E), V3(.024 + rnd() * .016, h, h)); m.setMatrixAt(k, M);
      C.setHSL(.215 + rnd() * .055 - patch * .02, .46 + rnd() * .2, .27 + rnd() * .15 + patch * .05); if (rnd() < .05) C.setHSL(.13, .42, .52); m.setColorAt(k++, C);
    } m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m);
  }
  leafy(points, size, shade) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -.27, .28, .05, .27, .28, .05, -.30, .58, .05, .30, .58, .05, 0, 1, -.10], 3)); g.setAttribute("aTip", new THREE.Float32BufferAttribute([.45, .6, .68, .8, .88, 1], 1)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3)); g.setIndex([0, 2, 1, 1, 2, 3, 3, 2, 4, 3, 4, 5]);
    const m = new THREE.InstancedMesh(g, this.leafSkin ||= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62 }), points.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(), up = V3(0, 1, 0);
    points.forEach(([p, n], i) => { const d = n.clone().multiplyScalar(.7).add(V3(rnd() - .5, rnd() - .75, rnd() - .5)).normalize(); M.compose(p, Q.setFromUnitVectors(up, d).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28)), V3(1, 1, 1).multiplyScalar(size * (.7 + rnd() * .6))); m.setMatrixAt(i, M); C.setHSL(shade + (rnd() - .5) * .05, .45 + rnd() * .15, .24 + rnd() * .14 + .06 * Math.max(0, n.y)); m.setColorAt(i, C); }); m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  trees() {
    const pts = []; for (let k = 0; k < 24; k++) { const x = -30 + k * 2.6 + rnd() * 1.4, z = -24 - rnd() * 9, y = this.land(x, z), s = 1 + rnd() * 1.5; for (let j = 0; j < 420; j++) { const n = V3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), b = V3((rnd() - .5) * s, s * rnd() * .35, (rnd() - .5) * s); pts.push([V3(x, y, z).add(b).addScaledVector(n, s * .42), n]); } }
    this.wood = this.leafy(pts, .34, .26); this.scene.add(this.wood);
  }
  sky() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); for (let i = 0; i < 130; i++) { const a = rnd(), x = 70 + a * 372, y = 165 - Math.sin(a * 3.1) * 75 * rnd() + rnd() * 14, r = 14 + rnd() * 38, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "#ffffff30"); q.addColorStop(1, "#ffffff00"); g.fillStyle = q; g.fillRect(0, 0, 512, 256); }
    const t = new THREE.CanvasTexture(c); this.puffs = new THREE.Group(); this.scene.add(this.puffs); for (const [x, y, s] of [[-9, 8, 9], [6, 9.6, 11], [15, 7.4, 8], [-19, 9.4, 11]]) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, transparent: true, depthWrite: false, toneMapped: false })); p.position.set(x, y, -27); p.scale.set(s, s / 2, 1); this.puffs.add(p); }
  }
  // meadow in place.json: what stays bare as [x, z, radius], and which meshes grow leaves. No meadow, no grass.
  dress(parts, meadow) {
    for (const m of [this.grass, ...(this.crowns || [])]) if (m) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } this.grass = null; this.field.visible = this.wood.visible = !!meadow; if (!meadow) return; seed = 11; this.blades(meadow.bare);
    this.crowns = (meadow.leaves || []).map(n => { const o = parts[n], P = o.geometry.attributes.position, N = o.geometry.attributes.normal, pts = []; for (let i = 0; i < 13000; i++) { const k = rnd() * P.count | 0; pts.push([V3().fromBufferAttribute(P, k).addScaledVector(V3().fromBufferAttribute(N, k), -.05 + rnd() * .06), V3().fromBufferAttribute(N, k)]); } const m = this.leafy(pts, .135, .27); o.add(m); return m; });
  }
  light(k, time) { if (this.grass) this.grass.count = COAT.light ? 24000 : 48000; this.wind.value = time; for (const p of this.puffs.children) p.material.opacity = 1 - .8 * k; }
}
