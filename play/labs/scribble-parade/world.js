// The picnic: scene, light, camera, props, snacks, popcorn and the pop-out.
import * as THREE from "three";
import { mergeVertices } from "./vendor/utils/BufferGeometryUtils.js";
import { sfx } from "./sound.js";
import { buzz } from "./host.js";
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const DAY = new THREE.Color("#fff0d2"), SKY = new THREE.Color("#e8f5ff"), NIGHT = new THREE.Color("#8fa4ff"), DARK = new THREE.Color("#2b3672");
const SPOTS = [[-1.55, -1.5], [1.35, -1.55], [-1.9, .15], [.1, -2.35]];

export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.cap = 2; this.slow = 0;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog("#d4f0ff", 15, 34); this.camera = new THREE.PerspectiveCamera(30, 1, .5, 80);
    this.uTime = { value: 0 }; this.pals = []; this.yaw = this.yawTo = 0; this.pitch = this.pitchTo = .2; this.zoom = 1; this.shake = 0; this.focus = V3(0, 1.3, 0); this.fx = []; this.time = 0; this.props = []; this.snacks = []; this.taps = 0;
    this.sky = new THREE.HemisphereLight("#e8f5ff", "#ffd9a6", 1.85); this.scene.add(this.sky); const sun = this.sun = new THREE.DirectionalLight("#fff0d2", 2.15); sun.position.set(-5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 24 }); this.scene.add(sun); this.build(); this.controls(canvas); this.resize();
    addEventListener("resize", () => this.resize());
    // Phones can take the graphics away. If they do not come back soon, open the game again.
    canvas.addEventListener("webglcontextlost", () => { const look = () => setTimeout(() => { if (!r.getContext().isContextLost()) return; if (document.hidden) look(); else this.lost?.(); }, 2500); look(); });
  }
  // Things every place shares.
  build() {
    const clay = this.clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    clay.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "float fres=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);totalEmissiveRadiance+=diffuseColor.rgb*fres*.28;"); };
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#fffaf2"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#f2555a99"; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 64, 0, 64, 512); g.fillRect(0, i * 64, 512, 64); } g.strokeStyle = "#fff"; g.lineWidth = 14; g.strokeRect(12, 12, 488, 488);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const geo = new THREE.PlaneGeometry(4.5, 4.3, 40, 40); geo.rotateX(-Math.PI / 2); const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), e = Math.max(Math.abs(x) / 2.25, Math.abs(z) / 2.15); q.setY(i, .035 + .035 * e ** 4 * (1 + Math.sin(x * 5 + z * 4))); } geo.computeVertexNormals();
    const rug = this.rug = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: .95 })); rug.receiveShadow = true; rug.rotation.y = .06; rug.position.z = .35; this.scene.add(rug);
    const soft = (colour, list) => { const m = new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: .25 }), s = new THREE.SphereGeometry(1, 28, 18), mesh = new THREE.InstancedMesh(s, m, list.length), M = new THREE.Matrix4(); list.forEach((l, i) => mesh.setMatrixAt(i, M.makeScale(...l.slice(3)).setPosition(...l.slice(0, 3)))); mesh.frustumCulled = false; this.scene.add(mesh); return mesh; };
    this.hills = [soft("#a8de8c", [[-12, -4, -15, 9, 6, 5], [3, -5.4, -18, 12, 7.4, 5], [15, -4, -14, 8, 6.4, 5]]), soft("#8fcf7e", [[-20, -4, -12, 8, 5, 5], [8, -4.6, -13, 8, 5, 4], [-5, -5, -13, 8, 5, 4]])];
    this.clouds = soft("#ffffff", [[-8, 5.4, -14, 1.7, .8, .8], [-6.8, 5.8, -14, 1.2, .95, .8], [-5.6, 5.4, -14, 1.3, .6, .7], [5.5, 6.6, -15, 1.6, .75, .8], [6.8, 7, -15, 1.3, 1, .8], [8.1, 6.6, -15, 1.4, .6, .7]]);
    const stars = new THREE.BufferGeometry(), at = []; for (let i = 0; i < 110; i++) at.push(((i * 37) % 110 - 55) * .34, 1.5 + ((i * 53) % 97) / 97 * 9.5, -19); stars.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    this.stars = new THREE.Points(stars, new THREE.PointsMaterial({ color: "#fff6d0", size: 4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.scene.add(this.stars);
    const ico = new THREE.IcosahedronGeometry(.085, 3); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const pg = mergeVertices(ico), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const v = V3().fromBufferAttribute(pp, i), k = 1 + .35 * Math.sin(v.x * 60) * Math.sin(v.y * 55 + 1) * Math.sin(v.z * 50 + 2); pp.setXYZ(i, v.x * k, v.y * k, v.z * k); } pg.computeVertexNormals();
    this.corn = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: "#fff3c4", roughness: .8 }), 70); this.corn.castShadow = true; this.corn.frustumCulled = false; this.scene.add(this.corn); this.kernels = Array.from({ length: 70 }, () => ({ life: 0, p: V3(), v: V3(), r: 0, s: 1 }));
    this.hearts = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heart || (this.heart = heart()), transparent: true, depthWrite: false })); s.visible = false; this.scene.add(s); return s; });
  }
  // One place: a GLB of named meshes plus place.json, which says what each prop does.
  setPlace(gltf, data) {
    if (this.land) { this.scene.remove(this.land); this.land.traverse(o => o.geometry?.dispose()); }
    const clay = this.clay, p = this.parts = {}, land = this.land = new THREE.Group(); this.data = data; this.carry = null;
    gltf.scene.updateMatrixWorld(true); [...gltf.scene.children].forEach(o => { if (!o.isMesh) return; o.material = clay; o.castShadow = o.receiveShadow = true; o.userData = { home: o.position.clone() }; p[o.name] = o; land.add(o); }); this.scene.add(land);
    const need = n => { if (!p[n]) throw new Error(`The place has no part called ${n}`); return p[n]; };
    this.rug.visible = data.rug === true; this.hills.forEach(h => (h.visible = data.hills !== false)); this.scene.fog.color.set(data.fog); this.fogDay = new THREE.Color(data.fog);
    this.snacks = Object.entries(data.snacks).map(([n, at]) => { const o = new THREE.Group(); need("snack_" + n); for (const [k, m] of Object.entries(p)) if (k === "snack_" + n || k.startsWith("snack_" + n + "_")) { m.position.set(0, 0, 0); o.add(m); } o.userData = { name: n, home: V3(at[0], .06, at[1]), grow: 1 }; o.position.copy(o.userData.home); o.scale.setScalar(1.35); land.add(o); return o; });
    this.props = data.props.map(d => {
      const q = { ...d, on: 0, parts: (d.parts || []).map(need), items: (d.items || []).map(need) };
      if (d.sway) q.sway = need(d.sway); if (d.hinge) q.hinge = need(d.hinge); if (d.lid) q.lid = need(d.lid);
      for (const n of d.ride || []) q.hinge.attach(need(n)); for (const a of q.items) a.userData.state = 0; return q;
    });
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.cap)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // ------- camera: one finger looks around, and it drifts home
  place(dt) {
    this.yawTo = this.held ? this.yawTo : damp(this.yawTo, 0, .25, dt); this.yaw = damp(this.yaw, this.yawTo, 9, dt); this.pitch = damp(this.pitch, this.pitchTo, 9, dt); this.shake = Math.max(0, this.shake - dt * 2.4);
    const asp = this.camera.aspect, many = this.marching ? 1.2 : this.pals.length > 1 ? 1.14 : 1, need = (this.reveal ? 1 : many) * Math.max(8.7, 4.35 / Math.max(.42, asp) / .536 * .92), d = this.dist = damp(this.dist || need, need, 3, dt), f = this.focus, y = this.reveal ? 1.46 : 1.42;
    f.y = damp(f.y, y, 3, dt); const s = this.shake * .07, c = Math.cos(this.pitch); this.camera.position.set(f.x + Math.sin(this.yaw) * c * d + Math.sin(this.time * 71) * s, f.y + Math.sin(this.pitch) * d + Math.sin(this.time * 83) * s, f.z + Math.cos(this.yaw) * c * d); this.camera.lookAt(f);
  }
  paperRect() { this.dist = 0; this.yaw = this.yawTo = 0; this.pitch = this.pitchTo = 0; this.reveal = true; this.focus.y = 1.46; this.place(0); this.camera.updateMatrixWorld(); const a = V3(-1.6, 3.06, 0).project(this.camera), b = V3(1.6, -.14, 0).project(this.camera), w = innerWidth, h = innerHeight; return { x: (a.x + 1) / 2 * w, y: (1 - a.y) / 2 * h, size: (b.x - a.x) / 2 * w }; }
  // ------- the pop-out: the paper around the pal bursts, and the flat pal puffs up
  popOut(pal, page, ids) {
    const n = 14, size = 3.2, geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(size / n, size / n)); const cell = [], rnd = []; for (let i = 0; i < n * n; i++) { cell.push(i % n, i / n | 0); rnd.push(Math.random(), Math.random(), Math.random()); }
    geo.instanceCount = n * n; geo.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(cell), 2)); geo.setAttribute("rnd", new THREE.InstancedBufferAttribute(new Float32Array(rnd), 3));
    const t = new THREE.CanvasTexture(page); t.colorSpace = THREE.SRGBColorSpace; const u = { t: { value: t }, ids: { value: ids }, k: { value: 0 }, wob: { value: 0 }, punch: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `attribute vec2 cell;attribute vec3 rnd;uniform float k,wob;varying vec2 vUv;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);a=normalize(a);return mat3(c+a.x*a.x*(1.-c),a.y*a.x*(1.-c)+a.z*s,a.z*a.x*(1.-c)-a.y*s,a.x*a.y*(1.-c)-a.z*s,c+a.y*a.y*(1.-c),a.z*a.y*(1.-c)+a.x*s,a.x*a.z*(1.-c)+a.y*s,a.y*a.z*(1.-c)-a.x*s,c+a.z*a.z*(1.-c));}
void main(){vec2 o=(cell+.5)/${n}.-.5;vUv=o+.5+uv/${n}.-.5/${n}.;vec3 p=rot(rnd-.45,k*(5.+rnd.x*9.))*position*(1.-smoothstep(1.,1.7,k));vec3 c=vec3(o*3.2+vec2(0.,1.46),0.);c+=vec3(o.x*7.+(rnd.x-.5)*2.,o.y*4.+3.+rnd.y*2.5,1.2+rnd.z*3.)*k;c.y-=4.9*k*k*1.1;p+=c;p.z+=sin(p.x*3.+wob*9.)*sin(wob*3.14159)*.06;p.x+=sin(wob*40.)*.03*sin(wob*3.14159);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D t,ids;uniform float punch;varying vec2 vUv;void main(){if(punch>.5&&texture2D(ids,vUv).b>.02)discard;gl_FragColor=texture2D(t,vUv);if(!gl_FrontFacing)gl_FragColor.rgb=vec3(.93,.88,.8);
#include <colorspace_fragment>
}` });
    const sheet = new THREE.Mesh(geo, mat); sheet.frustumCulled = false; this.scene.add(sheet); pal.group.visible = false; pal.flat = .015; pal.group.position.set(0, 0, 0); let at = 0, burst = false; sfx.rustle();
    return new Promise(done => this.fx.push(dt => {
      at += dt; u.wob.value = Math.min(1, at / .62); if (at > .62 && !burst) { burst = true; u.punch.value = 1; pal.group.visible = true; pal.do("hop", "wave"); pal.mark = 0; pal.bump(-3.4); sfx.tear(); setTimeout(sfx.tada, 160); buzz("reward"); this.shake = 1; this.pop(24, V3(0, 1.5, -.7), 4.2); this.pitchTo = .2; this.reveal = false; done(); }
      if (burst) { u.k.value = (at - .62) * 1.05; const s = Math.min(1, (at - .62) / .75); pal.flat = s >= 1 ? 1 : .015 + .985 * (1 + 2 ** (-9 * s) * Math.sin((s * 9 - .75) * 2.1) * (s > 0 ? 1 : 0)); pal.flat = Math.max(.015, pal.flat); }
      if (at > 2.5) { this.scene.remove(sheet); geo.dispose(); mat.dispose(); t.dispose(); pal.flat = 1; return true; }
    }));
  }
  setPals(pals) { for (const p of this.pals) if (!pals.includes(p)) { this.scene.remove(p.group); p.dispose(); } this.pals = pals; pals.forEach((p, i) => { this.scene.add(p.group); if (i) { const s = SPOTS[(i - 1) % 4]; p.group.position.set(s[0], 0, s[1]); p.group.scale.setScalar(.62); p.group.rotation.y = -s[0] * .12; } else p.group.scale.setScalar(1); }); }
  parade(on) { this.marching = on; this.beat = 0; this.tick = -1; if (!on) this.pals.forEach(p => { p.march = 0; p.do("spin"); }); }
  // ------- little events
  pop(n, at, power = 2.6) { for (const k of this.kernels) { if (!n) break; if (k.life > 0) continue; n--; k.life = 1.6 + Math.random() * .5; k.p.copy(at); const a = Math.random() * 6.28; k.v.set(Math.cos(a) * power * .42, power * (.8 + Math.random() * .6), Math.sin(a) * power * .42); k.r = Math.random() * 6; k.s = .8 + Math.random() * .8; } }
  love(at, n = 4) { for (const h of this.hearts) { if (!n) break; if (h.visible) continue; n--; h.visible = true; h.position.copy(at).add(V3((Math.random() - .5) * 1.1, Math.random() * .3, .2)); h.userData = { t: -n * .12, x: h.position.x }; } }
  tail(p) { return p.anchors.tail.clone().multiplyScalar(p.group.scale.x).applyAxisAngle(V3(0, 1, 0), p.group.rotation.y).add(p.group.position); }
  mouth(p) { return p.anchors.mouth.clone().multiplyScalar(p.group.scale.x).applyAxisAngle(V3(0, 1, 0), p.group.rotation.y).add(p.group.position); }
  // A picture of the picnic with its sky. Drawn straight after a render, while the frame is still there.
  photo(sky, longest = 1280) {
    this.renderer.render(this.scene, this.camera); const s = this.renderer.domElement, k = Math.min(1, longest / Math.max(s.width, s.height)), c = Object.assign(document.createElement("canvas"), { width: Math.round(s.width * k), height: Math.round(s.height * k) }), g = c.getContext("2d");
    const fade = g.createLinearGradient(0, 0, 0, c.height); sky.forEach((q, i) => fade.addColorStop([0, .52, 1][i], q)); g.fillStyle = fade; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0, c.width, c.height); return c;
  }
  // Pals join in: one friend copies a tapped pal, and everybody dances.
  copy(p, a) { const rest = this.pals.filter(q => q !== p); if (a !== "dance") rest.splice(0, rest.length, ...rest.sort((q, r) => q.group.position.distanceTo(p.group.position) - r.group.position.distanceTo(p.group.position)).slice(0, 1)); rest.forEach((q, i) => setTimeout(() => { if (this.night || this.marching || q.act || !this.pals.includes(q)) return; q.do(a); q.bump(1.6); if (a !== "dance") sfx.yip(1.25); }, 420 + i * 90)); }
  poke(p) { buzz("tick"); if (this.night) { p.bump(1.2); sfx.snore(); return; } const list = ["giggle", "wave", "dance", "spin", "hop"], a = list[this.taps++ % list.length]; p.do(a); p.bump(2.6); this.copy(p, a); ({ giggle: sfx.giggle, wave: sfx.yip, dance: () => [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => setTimeout(() => sfx.beat(i), i * 400)), spin: sfx.boing, hop: sfx.boing })[a](); this.popcorn(p, 3); }
  popcorn(p, n) { for (let i = 0; i < n; i++) setTimeout(() => { this.pop(2, this.tail(p)); sfx.pop(); }, i * 110 + 60); }
  prop(q) {
    sfx[q.sound]?.(); q.on = 1; q.t = 0; q.puffed = false; buzz("tick");
    if (q.do === "fall") { const a = q.items.find(a => !a.userData.state); if (a) Object.assign(a.userData, { state: 1, v: 0, t: 0, b: 0 }); }
    if (q.do === "bounce") q.spring = { x: 0, v: -7 };
    if (q.do !== "open" && q.pop) this.burst(q);
  }
  burst({ pop: [n, x, y, z, power] }) { this.pop(n, V3(x, y, z), power); }
  moveProp(q, dt, T) {
    const home = o => o.userData.home;
    if (q.do === "fall") {
      q.on = Math.max(0, q.on - dt * .8); if (q.sway) { q.sway.rotation.z = Math.sin(T * 1.1) * .012 + Math.sin(T * 22) * .06 * q.on; q.sway.rotation.x = Math.sin(T * .9) * .01; }
      for (const a of q.items) { const u = a.userData; if (!u.state) { a.rotation.z = Math.sin(T * 1.4 + a.id) * .06 + Math.sin(T * 24) * .2 * q.on; continue; } u.t += dt; if (u.state === 1) { u.v -= 9.8 * dt; a.position.y += u.v * dt; if (u.b) { a.position.z += dt * 1.1; a.rotation.x += dt * 5; } if (a.position.y < .2) { a.position.y = .2; u.v = Math.abs(u.v) * .45; if (u.b++ < 3) sfx.land(); if (u.b > 3) u.state = 2; } } else if (u.t > 4) { a.scale.setScalar(Math.max(.001, 1 - (u.t - 4) * 3)); if (u.t > 4.4) { a.position.copy(u.home); a.rotation.set(0, 0, 0); u.state = 3; } } if (u.state === 3) { const k = clamp((u.t - 6) / .5, .001, 1); a.scale.setScalar(k); if (k === 1) u.state = 0; } }
    }
    if (q.do === "bounce" && q.spring) { const b = q.spring; b.v += (-b.x * 260 - b.v * 7) * dt; b.x += b.v * dt; for (const o of q.parts) { o.scale.set(1 - b.x * .5, 1 + b.x, 1 - b.x * .5); o.position.y = home(o).y + b.x * .3; } }
    if (q.do === "lift") { q.on = Math.max(0, q.on - dt * 1.3); for (const o of q.parts) { o.position.y = home(o).y + Math.sin(Math.min(1, q.on) * Math.PI) * .5; o.rotation.z = Math.sin(q.on * 9) * .2 * q.on; } }
    if (q.do === "spin") { q.on = Math.max(0, q.on - dt * .35); for (const o of q.parts) o.rotation[q.axis || "y"] += dt * ((q.idle || 0) + 11 * q.on); }
    if (q.do === "open" && q.on) { q.on = Math.max(0, q.on - dt * .45); const k = 1 - q.on; q.hinge.rotation.y = -Math.sin(Math.min(1, k * 1.05) * Math.PI) * 1.25 * (q.swing || 1); if (q.lid) q.lid.position.y = home(q.lid).y + Math.max(0, Math.sin((k - .25) * 9)) * .3 * (k > .25 && k < .6 ? 1 : 0); if (k > .3 && !q.puffed && q.pop) { q.puffed = true; this.burst(q); [0, 70, 150, 240].forEach(t => setTimeout(sfx.pop, t)); } }
  }
  // ------- bedtime
  sleep(on) { this.night = on; if (on && this.marching) this.parade(false); this.pals.forEach(p => { p.asleep = on; if (on) { p.act = null; p.queue = []; } else p.do("hop"); }); clearInterval(this.lull); if (on) { let i = 0; sfx.lullaby(i++); this.lull = setInterval(() => { if (this.live && i < 32) sfx.lullaby(i++); else clearInterval(this.lull); }, 900); } }
  light(dt) {
    const k = this.dusk = damp(this.dusk || 0, this.night ? 1 : 0, 1.8, dt); this.sun.intensity = 2.15 - 1.3 * k; this.sky.intensity = 1.85 - .8 * k; this.sun.color.copy(DAY).lerp(NIGHT, k); this.sky.color.copy(SKY).lerp(NIGHT, k); this.stars.material.opacity = clamp(k * 1.6 - .6, 0, 1); this.scene.fog.color.copy(this.fogDay).lerp(DARK, k); for (const h of [...this.hills, this.clouds]) h.material.emissiveIntensity = .25 * (1 - k);
  }
  // ------- touch
  controls(el) {
    const ray = new THREE.Raycaster(), at = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, this.camera); return ray.ray; }, ball = new THREE.Sphere(), hit = V3();
    const find = r => { let best = null, d = 1e9; const test = (x, y, z, s, what) => { ball.center.set(x, y, z); ball.radius = s; if (r.intersectSphere(ball, hit)) { const k = hit.distanceTo(r.origin); if (k < d) { d = k; best = what; } } };
      for (const s of this.snacks) if (s.userData.grow > .9) test(s.position.x, s.position.y + .22, s.position.z, .46, { snack: s });
      for (const p of this.pals) { const k = p.group.scale.x, g = p.group.position, y = p.bones.root.position.y * k; test(g.x, g.y + y + 1.75 * k, g.z, .88 * k, { pal: p }); test(g.x, g.y + y + .62 * k, g.z, .72 * k, { pal: p }); }
      for (const q of this.props) for (const h of q.hit) test(...h, { prop: q }); return best; };
    const drag = new THREE.Plane(), to = V3(); let id = null, hold = null, x0 = 0, y0 = 0, moved = 0;
    el.addEventListener("pointerdown", e => { if (id !== null || !this.live) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} x0 = e.clientX; y0 = e.clientY; moved = 0; hold = find(at(e)); this.held = true;
      if (hold?.snack) { sfx.pop(); drag.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(V3()).negate(), V3(hold.snack.position.x, .4, Math.max(1.35, hold.snack.position.z))); this.carry = hold.snack; this.carryTo = hold.snack.position.clone().setY(.45); } });
    el.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.pointerId === id) { const g = this.pals[0]; if (g) g.gaze.set(clamp(e.clientX / innerWidth * 2 - 1, -1, 1), clamp(1 - e.clientY / innerHeight * 2, -1, 1)); this.gazed = this.time; }
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; moved += Math.abs(dx) + Math.abs(dy); x0 = e.clientX; y0 = e.clientY;
      if (hold?.snack) { if (at(e).intersectPlane(drag, to)) { to.y = Math.max(.1, to.y - .12); this.carryTo.copy(to); } } else if (moved > 9) { this.yawTo = clamp(this.yawTo - dx / innerWidth * 3.4, -1.25, 1.25); this.pitchTo = clamp(this.pitchTo + dy / innerHeight * 1.3, .06, .62); } });
    const up = e => { if (e.pointerId !== id) return; id = null; this.held = false; const h = hold; hold = null; if (h?.snack) { const s = this.carry; this.carry = null; if (moved < 9) this.carryTo.copy(this.mouth(this.pals[0])); this.drop(s, moved < 9); return; } if (moved < 14 && e.type === "pointerup") { if (h?.pal) this.poke(h.pal); else if (h?.prop) this.prop(h.prop); } };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }
  drop(s, throwIt) {
    if (this.night) { s.userData.fall = s.position.clone(); s.userData.f = 0; return; } const near = this.pals.map(p => ({ p, d: throwIt ? (p === this.pals[0] ? 0 : 9) : Math.hypot(this.mouth(p).x - s.position.x, this.mouth(p).y - s.position.y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < .95 * Math.max(.7, near.p.group.scale.x)) { const p = near.p, from = s.position.clone(); let t = 0; this.fx.push(dt => { t += dt / (throwIt ? .45 : .14); const m = this.mouth(p); s.position.lerpVectors(from, m, Math.min(1, t)); s.position.y += Math.sin(Math.min(1, t) * Math.PI) * (throwIt ? .7 : 0); if (t < 1) return; s.userData.grow = 0; s.scale.setScalar(.001); s.position.copy(s.userData.home); p.do("munch", "hop"); sfx.munch(); buzz("reward"); setTimeout(() => { sfx.giggle(); this.love(this.mouth(p).add(V3(0, .9, 0))); this.popcorn(p, 4); }, 1500); return true; }); }
    else { s.userData.fall = s.position.clone(); s.userData.f = 0; }
  }
  update(dt) {
    this.time += dt; this.uTime.value = this.time; const T = this.time;
    this.fx = this.fx.filter(f => !f(dt)); this.light(dt); this.place(dt); if (this.pals[0] && T - (this.gazed || 0) > 3) this.pals[0].gaze.set(Math.sin(T * .5) * .35, .1);
    for (const s of this.snacks) { const u = s.userData; if (s === this.carry) { s.position.lerp(this.carryTo, 1 - Math.exp(-dt * 22)); s.rotation.z = Math.sin(T * 9) * .12; } else if (u.fall) { u.f += dt * 3.2; s.position.lerpVectors(u.fall, u.home, Math.min(1, u.f)); if (u.f >= 1) u.fall = null; } else if (u.grow < 1) { u.grow += dt * .45; const k = clamp((u.grow - .7) / .3, 0, 1); s.scale.setScalar(1.35 * Math.max(.001, k * (1 + .4 * Math.sin(k * Math.PI)))); } else { s.rotation.z = 0; s.rotation.y = Math.sin(T * .8 + s.position.x) * .15; } }
    for (const q of this.props) this.moveProp(q, dt, T);
    this.clouds.position.x = Math.sin(T * .04) * 2.4;
    if (this.marching) { this.beat += dt * 2.5; const i = Math.floor(this.beat); if (i !== this.tick) { this.tick = i; sfx.beat(i); } }
    this.pals.forEach((q, i) => {
      const g = q.group; if (this.marching) { q.act = null; q.march = this.beat + i * .5; const n = Math.max(this.pals.length, 3), a = this.beat * .16 + i * 6.283 / n, x = Math.sin(a) * 1.5, z = Math.cos(a) * 1.45 - .1; g.position.x = damp(g.position.x, x, 5, dt); g.position.z = damp(g.position.z, z, 5, dt); g.scale.setScalar(damp(g.scale.x, .6, 5, dt)); g.rotation.y = damp(g.rotation.y, a + 1.15, 9, dt); if (Math.random() < dt * .5) this.popcorn(q, 1); }
      else { const s = i ? SPOTS[(i - 1) % 4] : [0, 0]; g.position.x = damp(g.position.x, s[0], 5, dt); g.position.z = damp(g.position.z, s[1], 5, dt); g.scale.setScalar(damp(g.scale.x, i ? .62 : 1, 5, dt)); const h = -s[0] * .12, k = Math.round((g.rotation.y - h) / 6.2832) * 6.2832; g.rotation.y = damp(g.rotation.y, h + k, 6, dt); if (i && !q.act && !this.night && Math.random() < dt * .1) q.do("hop"); }
      q.update(dt, (e, who) => { if (e === "land") { who.bump(2.4); if (who === this.pals[0]) { sfx.land(); this.shake = Math.max(this.shake, .4); } } });
    });
    const M = this.M || (this.M = new THREE.Matrix4()), E = this.E || (this.E = new THREE.Euler()), Q = this.Q || (this.Q = new THREE.Quaternion()), S = this.S || (this.S = V3());
    this.kernels.forEach((k, i) => { if (k.life > 0) { k.life -= dt; k.v.y -= 8.5 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < .09) { k.p.y = .09; k.v.y *= -.42; k.v.x *= .6; k.v.z *= .6; } k.r += dt * 7 * Math.min(1, k.v.length()); } const s = Math.max(.0001, Math.min(1, k.life * 3)) * k.s; this.corn.setMatrixAt(i, M.compose(k.p, Q.setFromEuler(E.set(k.r, k.r * .7, 0)), S.setScalar(s))); }); this.corn.instanceMatrix.needsUpdate = true;
    for (const h of this.hearts) if (h.visible) { const u = h.userData; u.t += dt; const k = u.t / 1.3; h.position.y += dt * .9 * (u.t > 0 ? 1 : 0); h.position.x = u.x + Math.sin(u.t * 5) * .1; h.scale.setScalar(k <= 0 ? .001 : .38 * Math.min(1, k * 5)); h.material.opacity = clamp((1 - k) * 3, 0, 1); if (k >= 1) h.visible = false; }
    this.renderer.render(this.scene, this.camera);
    // drop resolution on slow devices
    if (dt > .024) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 45 && this.cap > 1) { this.cap = Math.max(1, Math.min(devicePixelRatio, this.cap) - .35); this.slow = 0; this.resize(); }
    else if (this.slow > 45 && !this.lean) { this.lean = true; this.slow = 0; const h = this.sun.shadow; h.mapSize.set(768, 768); h.map?.dispose(); h.map = null; this.renderer.shadowMap.autoUpdate = false; }
    if (this.lean) this.renderer.shadowMap.needsUpdate = (this.odd = !this.odd);
  }
}
function heart() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(-14, 56, 22, 6, 64, 40); g.bezierCurveTo(106, 6, 142, 56, 64, 108); g.fillStyle = "#ff5c7c"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#fff"; g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
