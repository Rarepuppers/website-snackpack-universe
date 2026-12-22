// The picnic: scene, light, camera, props, snacks, popcorn and the pop-out.
import * as THREE from "three";
import { mergeVertices } from "./vendor/utils/BufferGeometryUtils.js";
import { sfx, score, voice } from "./sound.js";
import { buzz } from "./host.js";
import { Bunting } from "./bunting.js";
import { COAT } from "./toy.js";
import { Nature, daylight, gingham, natural } from "./nature.js";
import { STICKERS } from "./stickers.js";
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const DAY = new THREE.Color("#fff0d2"), SKY = new THREE.Color("#e8f5ff"), NIGHT = new THREE.Color("#8fa4ff"), DARK = new THREE.Color("#2b3672");
const STEP_BACK = -1.7, GAP = 1.6, LINE = 5;          // LINE: pals on screen in the Big Parade
// What each sticker does when its pal is tapped: how it moves, and its sound.
const MAGIC = { star: "rise", heart: "rise", bubble: "rise", cloud: "rise", moon: "rise", sun: "spin", flower: "fall", leaf: "fall", drop: "fall", cookie: "fall" };
const SPOTS = [[-1.55, -1.5], [1.35, -1.55], [-1.9, .15], [.1, -2.35]];

export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02; r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.cap = 2; this.slow = 0;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog("#d4f0ff", 14, 62); this.camera = new THREE.PerspectiveCamera(30, 1, .5, 80);
    this.uTime = { value: 0 }; this.uNight = { value: 0 }; this.back = 0; this.pals = []; this.yaw = this.yawTo = 0; this.pitch = this.pitchTo = .209; this.zoom = 1; this.shake = 0; this.focus = V3(0, 1.3, 0); this.fx = []; this.time = 0; this.props = []; this.snacks = []; this.taps = 0;
    this.sky = new THREE.HemisphereLight("#e8f5ff", "#ffd9a6", 1.85); this.scene.add(this.sky); const sun = this.sun = new THREE.DirectionalLight("#fff0d2", 2.15); sun.position.set(-5, 7, 8); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 24 }); this.scene.add(sun); this.scene.environment = daylight(r); this.scene.environmentIntensity = .75; this.build(); this.nature = new Nature(this); if (navigator.deviceMemory <= 3 || navigator.hardwareConcurrency <= 4) this.lighten(); this.controls(canvas); this.resize();
    addEventListener("resize", () => this.resize());
    // Phones can take the graphics away. If they do not come back soon, open the game again.
    canvas.addEventListener("webglcontextlost", () => { const look = () => setTimeout(() => { if (!r.getContext().isContextLost()) return; if (document.hidden) look(); else this.lost?.(); }, 2500); look(); });
  }
  // Things every place shares.
  build() {
    const clay = this.clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    clay.onBeforeCompile = natural;
    const [c, bump] = gingham();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const geo = new THREE.PlaneGeometry(4.5, 4.3, 40, 40); geo.rotateX(-Math.PI / 2); const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), e = Math.max(Math.abs(x) / 2.25, Math.abs(z) / 2.15); q.setY(i, .045 + .018 * Math.sin(x * 2.3 + z * 1.1) * Math.sin(z * 2.9 - x) + .05 * e ** 5 * (1 + Math.sin(x * 5 + z * 4))); } geo.computeVertexNormals();
    const rug = this.rug = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, bumpMap: new THREE.CanvasTexture(bump), bumpScale: .56, roughness: 1 })); rug.receiveShadow = true; rug.rotation.y = .06; rug.position.z = .35; this.scene.add(rug);
    // Soft contacts on the folds of the blanket. Track a hop or a lifted snack
    // without adding transparent planes that would clip into the cloth.
    this.contacts = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0));
    rug.material.onBeforeCompile = shader => {
      shader.uniforms.contacts = { value: this.contacts };
      shader.vertexShader = "varying vec2 blanket;\n" + shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nblanket=(modelMatrix*vec4(position,1.)).xz;");
      shader.fragmentShader = "varying vec2 blanket; uniform vec4 contacts[4];\n" + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        for(int i=0;i<4;i++){
          vec4 spot=contacts[i];
          vec2 offset=(blanket-spot.xy)/spot.z;
          diffuseColor.rgb*=1.-vec3(.48,.62,.68)*spot.w*exp(-dot(offset,offset)*1.75);
        }`);
    };
    const stars = new THREE.BufferGeometry(), at = []; for (let i = 0; i < 110; i++) at.push(((i * 37) % 110 - 55) * .34, 1.5 + ((i * 53) % 97) / 97 * 9.5, -19); stars.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    this.stars = new THREE.Points(stars, new THREE.PointsMaterial({ color: "#fff6d0", size: 4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.scene.add(this.stars);
    const ico = new THREE.IcosahedronGeometry(.085, 3); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const pg = mergeVertices(ico), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const v = V3().fromBufferAttribute(pp, i), k = 1 + .35 * Math.sin(v.x * 60) * Math.sin(v.y * 55 + 1) * Math.sin(v.z * 50 + 2); pp.setXYZ(i, v.x * k, v.y * k, v.z * k); } pg.computeVertexNormals();
    this.corn = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: "#fff3c4", roughness: .8 }), 70); this.corn.castShadow = true; this.corn.frustumCulled = false; this.scene.add(this.corn); this.kernels = Array.from({ length: 70 }, () => ({ life: 0, p: V3(), v: V3(), r: 0, s: 1 }));
    this.bunting = new Bunting(); this.scene.add(this.bunting.group);
    this.magic = Array.from({ length: 18 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; this.scene.add(s); return s; });
    this.hearts = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heart || (this.heart = heart()), transparent: true, depthWrite: false })); s.visible = false; this.scene.add(s); return s; });
  }
  // One place: a GLB of named meshes plus place.json, which says what each prop does.
  setPlace(gltf, data) {
    if (this.land) { this.scene.remove(this.land); this.land.traverse(o => o.geometry?.dispose()); }
    const clay = this.clay, p = this.parts = {}, land = this.land = new THREE.Group(); this.data = data; this.carry = null;
    gltf.scene.updateMatrixWorld(true); [...gltf.scene.children].forEach(o => { if (!o.isMesh) return; o.material = clay; o.castShadow = o.receiveShadow = true; o.userData = { home: o.position.clone() }; p[o.name] = o; land.add(o); }); this.scene.add(land);
    const need = n => { if (!p[n]) throw new Error(`The place has no part called ${n}`); return p[n]; };
    this.rug.visible = data.rug === true; this.nature.dress(p, data.meadow); this.scene.fog.color.set(data.fog); this.fogDay = new THREE.Color(data.fog);
    this.snacks = Object.entries(data.snacks).map(([n, at]) => { const o = new THREE.Group(); need("snack_" + n); for (const [k, m] of Object.entries(p)) if (k === "snack_" + n || k.startsWith("snack_" + n + "_")) { m.position.set(0, 0, 0); o.add(m); } o.userData = { name: n, home: V3(at[0], .06, at[1]), grow: 1 }; o.position.copy(o.userData.home); o.scale.setScalar(1.14); land.add(o); return o; });
    this.props = data.props.map(d => {
      const q = { ...d, on: 0, parts: (d.parts || []).map(need), items: (d.items || []).map(need) };
      if (d.sway) q.sway = need(d.sway); if (d.hinge) q.hinge = need(d.hinge); if (d.lid) q.lid = need(d.lid);
      for (const n of d.ride || []) q.hinge.attach(need(n)); for (const a of q.items) a.userData.state = 0; return q;
    });
  }
  // Weak devices get half the fur layers and half the grass before the picture gets any softer.
  lighten() { COAT.light = true; COAT.length.value = .55; this.nature.light(this.dusk || 0, this.time); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.cap)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // ------- camera: one finger looks around, and it drifts home
  place(dt) {
    this.yawTo = this.held ? this.yawTo : damp(this.yawTo, 0, .25, dt); this.yaw = damp(this.yaw, this.yawTo, 9, dt); this.pitch = damp(this.pitch, this.pitchTo, 9, dt); this.shake = Math.max(0, this.shake - dt * 2.4);
    const asp = this.camera.aspect, many = this.marching ? 1.2 : this.pals.length > 1 ? 1.14 : 1, room = !this.marching && this.pals[0]?.gifts.some(g => g.side) ? (asp < 1 ? 1.51 : 1.1) : 1, need = (this.reveal ? 1 : Math.max(many, room)) * Math.max(9.03, 3.83 / Math.max(.42, asp) / .536 * .92), d = this.dist = damp(this.dist || need, need, 3, dt), f = this.focus, y = this.reveal ? 1.46 : (asp > 1 ? 1.16 : 1.32);
    this.scene.fog.near = d + .3;
    this.scene.fog.far = d + 42;
    f.y = damp(f.y, y, 3, dt); const s = this.shake * .07, c = Math.cos(this.pitch); this.camera.position.set(f.x + Math.sin(this.yaw) * c * d + Math.sin(this.time * 71) * s, f.y + Math.sin(this.pitch) * d + Math.sin(this.time * 83) * s, f.z + Math.cos(this.yaw) * c * d); this.camera.lookAt(f);
  }
  paperRect() { this.dist = 0; this.yaw = this.yawTo = 0; this.pitch = this.pitchTo = 0; this.reveal = true; this.focus.y = 1.46; this.place(0); this.camera.updateMatrixWorld(); const a = V3(-1.6, 3.06, 0).project(this.camera), b = V3(1.6, -.14, 0).project(this.camera), w = innerWidth, h = innerHeight; return { x: (a.x + 1) / 2 * w, y: (1 - a.y) / 2 * h, size: (b.x - a.x) / 2 * w }; }
  // ------- the pop-out: the paper around the pal bursts, and the flat pal puffs up
  popOut(pal, page, ids) {
    if(matchMedia("(prefers-reduced-motion:reduce)").matches){
      pal.group.visible=true;pal.flat=1;this.pitchTo=.209;this.reveal=false;
      sfx.tada();buzz("reward");return Promise.resolve();
    }
    const n = 14, size = 3.2, geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(size / n, size / n)); const cell = [], rnd = []; for (let i = 0; i < n * n; i++) { cell.push(i % n, i / n | 0); rnd.push(Math.random(), Math.random(), Math.random()); }
    geo.instanceCount = n * n; geo.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(cell), 2)); geo.setAttribute("rnd", new THREE.InstancedBufferAttribute(new Float32Array(rnd), 3));
    const t = new THREE.CanvasTexture(page); t.colorSpace = THREE.SRGBColorSpace; const u = { t: { value: t }, ids: { value: ids }, k: { value: 0 }, wob: { value: 0 }, punch: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `attribute vec2 cell;attribute vec3 rnd;uniform float k,wob;varying vec2 vUv;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);a=normalize(a);return mat3(c+a.x*a.x*(1.-c),a.y*a.x*(1.-c)+a.z*s,a.z*a.x*(1.-c)-a.y*s,a.x*a.y*(1.-c)-a.z*s,c+a.y*a.y*(1.-c),a.z*a.y*(1.-c)+a.x*s,a.x*a.z*(1.-c)+a.y*s,a.y*a.z*(1.-c)-a.x*s,c+a.z*a.z*(1.-c));}
void main(){vec2 o=(cell+.5)/${n}.-.5;vUv=o+.5+uv/${n}.-.5/${n}.;vec3 p=rot(rnd-.45,k*(5.+rnd.x*9.))*position*(1.-smoothstep(1.,1.7,k));vec3 c=vec3(o*3.2+vec2(0.,1.46),0.);c+=vec3(o.x*7.+(rnd.x-.5)*2.,o.y*4.+3.+rnd.y*2.5,1.2+rnd.z*3.)*k;c.y-=4.9*k*k*1.1;p+=c;p.z+=sin(p.x*3.+wob*9.)*sin(wob*3.14159)*.06;p.x+=sin(wob*40.)*.03*sin(wob*3.14159);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D t,ids;uniform float punch;varying vec2 vUv;void main(){if(punch>.5&&texture2D(ids,vUv).b>.02)discard;gl_FragColor=texture2D(t,vUv);if(!gl_FrontFacing)gl_FragColor.rgb=vec3(.93,.88,.8);
#include <colorspace_fragment>
}` });
    const sheet = new THREE.Mesh(geo, mat); sheet.userData.paperBurst = true; sheet.frustumCulled = false; this.scene.add(sheet); pal.group.visible = false; pal.flat = .015; if (!pal.home) pal.group.position.set(0, 0, 0); let at = 0, burst = false; sfx.rustle();
    return new Promise(done => this.fx.push(dt => {
      at += dt; u.wob.value = Math.min(1, at / .62); if (at > .62 && !burst) { burst = true; u.punch.value = 1; pal.group.visible = true; pal.do("hop", "hello"); pal.mark = 0; pal.bump(-3.4); sfx.tear(); setTimeout(sfx.tada, 160); buzz("reward"); this.shake = .55; this.pop(16, V3(0, 1.5, -.7), 4.2); this.pitchTo = .209; this.reveal = false; done(); }
      if (burst) { u.k.value = (at - .62) * 1.05; const s = Math.min(1, (at - .62) / .75); pal.flat = s >= 1 ? 1 : .015 + .985 * (1 + 2 ** (-9 * s) * Math.sin((s * 9 - .75) * 2.1) * (s > 0 ? 1 : 0)); pal.flat = Math.max(.015, pal.flat);
        if(pal.character && s<1)pal.group.rotation.y=.28*Math.sin(Math.PI*s);
       }
      if (at > 2.5) { this.scene.remove(sheet); geo.dispose(); mat.dispose(); t.dispose(); pal.flat = 1; return true; }
    }));
  }
  setPals(pals) { for (const p of this.pals) if (!pals.includes(p)) { this.scene.remove(p.group); p.dispose(); } this.pals = pals; this.back = 0; pals.forEach((p, i) => { this.scene.add(p.group); if (i) { const s = SPOTS[(i - 1) % 4]; p.group.position.set(s[0], 0, s[1]); p.group.scale.setScalar(.62); p.group.rotation.y = -s[0] * .12; } else p.group.scale.setScalar(1); }); }
  // A finished gift pops out of its page, then flies to its pal, who steps up to take it.
  async present(gift, pal, page, ids) {
    const g = gift.group; this.scene.add(g); g.position.copy(gift.home); g.rotation.set(0, 0, 0); this.back = STEP_BACK; pal.group.position.z = STEP_BACK; let flat = .015, given = false, t = 0;
    const toy = { group: g, home: true, do() {}, bump: v => gift.bump(v), get flat() { return flat; }, set flat(v) { flat = v; g.scale.set(1, 1, v); } }; g.scale.set(1, 1, flat);
    const burst = this.popOut(toy, page, ids); this.fx.push(dt => { if (given) return true; t += dt; if (t > .62) { g.rotation.y = Math.sin((t - .62) * 4) * .3; g.position.y = gift.home.y + Math.sin(Math.min(1, (t - .62) / .8) * Math.PI) * .25; } });
    await burst; await new Promise(r => setTimeout(r, 950)); given = true;
    gift.at.copy(g.position).sub(pal.group.position); gift.ready = true; gift.arrive = .001; gift.rest = 1; this.back = 0; pal.give([gift, ...pal.gifts]); sfx.yip(1.15); pal.do("hop", "giggle"); gift.do(); setTimeout(() => { if (!this.pals.includes(pal)) return; this.love(this.mouth(pal).add(V3(0, .9, 0))); buzz("reward"); }, 900);
  }
  // The Big Parade: everyone ever made walks past. next() gives the pal who takes over from one who has left.
  parade(on, next) {
    score(on ? "march" : null);
    this.marching = on; this.beat = 0; this.tick = -1; this.next = next; if (!on) { this.pals.forEach(p => { p.march = 0; p.do("spin"); }); return; }
    const flag = p => (p.gifts.some(g => g.use === "wave") ? 0 : 1); this.line = [...this.pals].sort((a, b) => flag(a) - flag(b)); this.line.forEach((p, i) => { p.walk = this.half() - i * GAP; p.step = i * .5; });
  }
  half() { return Math.min(5.4, Math.max(2.5, this.dist * .268 * this.camera.aspect + .85)); }
  join(p) { p.walk = Math.min(0, ...this.line.map(q => q.walk - GAP)); p.step = this.line.length * .5; this.line.push(p); this.scene.add(p.group); p.group.scale.setScalar(.62); p.group.position.set(-9, 0, 0); }
  marchers(dt) {
    const L = this.half();
    for (const p of [...this.line]) {
      p.walk += dt * .95; if (p.walk > L * 2) { const fresh = this.next?.(p); if (fresh) { this.line = this.line.filter(q => q !== p); this.scene.remove(p.group); this.join(fresh); continue; } p.walk = Math.min(0, ...this.line.filter(q => q !== p).map(q => q.walk - GAP)); p.group.position.x = -L - 1; }
      const g = p.group, x = p.walk - L, z = .85 - .06 * x * x; p.act = null; p.march = this.beat + p.step; g.position.x = damp(g.position.x, x, 7, dt); g.position.z = damp(g.position.z, z, 5, dt); g.scale.setScalar(damp(g.scale.x, .62, 5, dt)); g.rotation.y = damp(g.rotation.y, .8, 7, dt); if (Math.random() < dt * .4) this.popcorn(p, 1);
    }
  }
  // Stickers do things: small copies of a pal's own stickers fly off when it is tapped.
  sparkUp(p, signature) {
    const kinds = [...new Set(p.stuck.map(s => s.id))]; if (!signature && !kinds.length) return; const id = signature || kinds[p.turn = ((p.turn ?? -1) + 1) % kinds.length], way = MAGIC[id] || "rise", art = STICKERS.find(s => s.id === id); if (!art) return;
    art.map ||= Object.assign(new THREE.CanvasTexture(art.art), { colorSpace: THREE.SRGBColorSpace }); let n = 7; const k = p.group.scale.x, at = p.group.position;
    for (const s of this.magic) { if (!n) break; if (s.visible) continue; n--; const a = n / 7 * 6.28; s.material.map = art.map; s.material.needsUpdate = true; s.visible = true; s.userData = { way, t: -n * .07, x: at.x + Math.cos(a) * .95 * k, y: at.y + (way === "fall" ? 3.1 : 1.1) * k + Math.sin(a * 2) * .3, z: at.z + .7 * k + Math.sin(a) * .3, a, s: (.26 + (n % 3) * .06) * Math.max(.75, k) }; s.scale.setScalar(.001); }
    ({ moon: () => { p.do("yawn"); sfx.snore(); }, bubble: sfx.bubbles, drop: sfx.drips, cookie: sfx.munch, leaf: sfx.leaves }[id] || sfx.twinkle)();
  }
  moveMagic(dt) { for (const s of this.magic) { if (!s.visible) continue; const u = s.userData, t = u.t += dt, k = t / 2; if (t < 0) continue; const y = u.way === "fall" ? Math.max(.15, u.y - t * t * 1.1) : u.y + t * .85, r = u.way === "spin" ? 1 + t * .35 : 1; s.position.set(u.x * 1 + (u.way === "spin" ? Math.cos(u.a + t * 2) * .5 * r : Math.sin(t * 3 + u.a) * .16), y, u.z); s.material.rotation = u.way === "spin" ? t * 2 : Math.sin(t * 2.4 + u.a) * .4; s.scale.setScalar(u.s * Math.min(1, t * 6)); s.material.opacity = clamp((1 - k) * 3, 0, 1); if (k >= 1) s.visible = false; } }
  // A pal's own trick, every fifth tap. The name comes from catalogue.json.
  special(p) {
    if (p.special !== "popcorn") {
      const trick = {
        "maple-stretch": ["leaf", "wave", "dance"],
        "french-toast": ["cookie", "spin", "wave"],
        "lionnaise": ["flower", "dance", "spin"],
        "vincent-van-mouse": ["drop", "spin", "hop"],
        "professor-hooten": ["star", "wave", "hop"],
        "captain-beakon": ["cloud", "wave", "spin"],

        "ted-e-bear": ["heart","wave","giggle"], "foxy-lox": ["drop","spin","wave"],
        "panda-cake": ["cookie","hop","giggle"], "pork-ulele": ["star","wave","dance"],
        "eggs-benedict": ["sun","spin","hop"], "honey-beats": ["star","dance","hop"],
        "belgian-waffle": ["cloud","hop","wave"], "fe-line-mignon": ["heart","spin","giggle"],
        "nutmeg": ["leaf","hop","spin"], "sub-zero": ["drop","dance","spin"],
        "octo-pop": ["bubble","wave","spin"],
        "hop-tart": ["flower","hop","hop"], "tick-tusk": ["drop","wave","dance"],
        "stripe-scout": ["star","spin","hop"], "shelly-pop": ["bubble","spin","giggle"]
      }[p.special];
      if (!trick) return false;
      const [stamp, first, second] = trick;
      this.sparkUp(p, stamp); p.do(first, second); p.bump(2.5); buzz("reward");
      return true;
    }
    p.do("spin", "dance"); sfx.tada(); buzz("reward"); for (let i = 0; i < 9; i++) setTimeout(() => { if (!this.pals.includes(p) || !this.live) return; this.pop(5, this.tail(p).add(V3(0, .5, .2)), 4.4); sfx.pop(); }, 260 + i * 110); return true; }
  // Where a point above a pal is on the screen.
  above(p, x, y) { const v = V3(x, y, .2).multiplyScalar(p.group.scale.x).add(p.group.position).project(this.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  // ------- little events
  pop(n, at, power = 2.6) { for (const k of this.kernels) { if (!n) break; if (k.life > 0) continue; n--; k.life = 1.6 + Math.random() * .5; k.p.copy(at); const a = Math.random() * 6.28; k.v.set(Math.cos(a) * power * .42, power * (.8 + Math.random() * .6), Math.sin(a) * power * .42); k.r = Math.random() * 6; k.s = .8 + Math.random() * .8; } }
  love(at, n = 4) { for (const h of this.hearts) { if (!n) break; if (h.visible) continue; n--; h.visible = true; h.position.copy(at).add(V3((Math.random() - .5) * 1.1, Math.random() * .3, .2)); h.userData = { t: -n * .12, x: h.position.x }; } }
  tail(p) { return p.anchors.tail.clone().multiplyScalar(p.group.scale.x).applyAxisAngle(V3(0, 1, 0), p.group.rotation.y).add(p.group.position); }
  mouth(p) { return p.anchors.mouth.clone().multiplyScalar(p.group.scale.x).applyAxisAngle(V3(0, 1, 0), p.group.rotation.y).add(p.group.position); }
  // A picture of the picnic with its sky. Drawn straight after a render, while the frame is still there.
  portrait(sky) {
    // The reveal is still running. Keep the paper scraps and popcorn out of the book.
    const hidden = [this.corn, this.bunting.group, ...this.magic,
      ...this.scene.children.filter(o => o.userData.paperBurst),
      ...this.pals.slice(1).map(p => p.group)].filter(o => o.visible);
    hidden.forEach(o => { o.visible = false; });
    try { return this.photo(sky); }
    finally { hidden.forEach(o => { o.visible = true; }); }
  }
  photo(sky, longest = 1280) {
    this.renderer.render(this.scene, this.camera); const s = this.renderer.domElement, k = Math.min(1, longest / Math.max(s.width, s.height)), c = Object.assign(document.createElement("canvas"), { width: Math.round(s.width * k), height: Math.round(s.height * k) }), g = c.getContext("2d");
    const fade = g.createLinearGradient(0, 0, 0, c.height); sky.forEach((q, i) => fade.addColorStop([0, .52, 1][i], q)); g.fillStyle = fade; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0, c.width, c.height); return c;
  }
  // Pals join in: one friend copies a tapped pal, and everybody dances.
  copy(p, a) { const rest = this.pals.filter(q => q !== p); if (a !== "dance") rest.splice(0, rest.length, ...rest.sort((q, r) => q.group.position.distanceTo(p.group.position) - r.group.position.distanceTo(p.group.position)).slice(0, 1)); rest.forEach((q, i) => setTimeout(() => { if (this.night || this.marching || q.act || !this.pals.includes(q)) return; q.do(a); q.bump(1.6); if (a !== "dance") sfx.yip(1.25); }, 420 + i * 90)); }
  poke(p,zone) { buzz("tick"); if (this.night) { p.bump(1.2); sfx.snore(); return; } p.gifts.forEach(g => g.do()); this.poked = (this.poked || 0) + 1; const turn = this.taps++, list = ["giggle", "wave", "dance", "spin", "hop"], a = zone==="head" && turn%2===0 ? "cuddle" : zone==="body" && turn%2===0 ? "giggle" : list[turn % list.length]; if (turn % 5 === 4 && !this.marching && this.special(p)) { this.sparkUp(p); return; } p.do(a); this.sparkUp(p); p.bump(2.6); this.copy(p, a); ({ cuddle: () => {this.love(this.mouth(p).add(V3(0,.8,0)));voice(p.character,"yip")}, giggle: () => voice(p.character, "giggle"), wave: () => voice(p.character, "yip"), dance: () => [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => setTimeout(() => sfx.beat(i), i * 400)), spin: sfx.boing, hop: sfx.boing })[a](); if (p.special === "popcorn") this.popcorn(p, 3); }
  popcorn(p, n) { for (let i = 0; i < n; i++) setTimeout(() => { this.pop(2, this.tail(p)); sfx.pop(); }, i * 110 + 60); }
  prop(q) {
    this.poked = (this.poked || 0) + 1;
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
  sleep(on) { this.night = on; if (on && this.marching) this.stop?.(); this.pals.forEach(p => { p.asleep = on; if (on) { p.act = null; p.queue = []; } else p.do("hop"); }); score(on ? "lullaby" : null); }
  light(dt) {
    const k = this.uNight.value = this.dusk = damp(this.dusk || 0, this.night ? 1 : 0, 1.8, dt); this.sun.intensity = 3.1 - 2.3 * k; this.sky.intensity = .75 - .35 * k; this.scene.environmentIntensity = .75 - .5 * k; this.nature.light(k, this.time); this.sun.color.copy(DAY).lerp(NIGHT, k); this.sky.color.copy(SKY).lerp(NIGHT, k); this.stars.material.opacity = clamp(k * 1.6 - .6, 0, 1); this.scene.fog.color.copy(this.fogDay).lerp(DARK, k);
  }
  // ------- touch
  controls(el) {
    const ray = new THREE.Raycaster(), at = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, this.camera); return ray.ray; }, ball = new THREE.Sphere(), hit = V3();
    const find = r => { let best = null, d = 1e9; const test = (x, y, z, s, what) => { ball.center.set(x, y, z); ball.radius = s; if (r.intersectSphere(ball, hit)) { const k = hit.distanceTo(r.origin); if (k < d) { d = k; best = what; } } };
      for (const s of this.snacks) if (s.userData.grow > .9) test(s.position.x, s.position.y + .22, s.position.z, .46, { snack: s });
      for (const p of this.marching ? this.line : this.pals) { const k = p.group.scale.x, g = p.group.position, y = p.bones.root.position.y * k; test(g.x, g.y + y + 1.75 * k, g.z, .88 * k, { pal: p,zone:"head" }); test(g.x, g.y + y + .62 * k, g.z, .72 * k, { pal: p,zone:"body" }); }
      for (const q of this.props) for (const h of q.hit) test(...h, { prop: q }); return best; };
    const drag = new THREE.Plane(), to = V3(); let id = null, hold = null, x0 = 0, y0 = 0, moved = 0;
    el.addEventListener("pointerdown", e => { if (id !== null || !this.live) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} x0 = e.clientX; y0 = e.clientY; moved = 0; hold = find(at(e)); this.held = true;
      if (hold?.snack) { sfx.pop(); drag.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(V3()).negate(), V3(hold.snack.position.x, .4, Math.max(1.35, hold.snack.position.z))); this.carry = hold.snack; this.carryTo = hold.snack.position.clone().setY(.45); } });
    el.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.pointerId === id) { const g = this.pals[0]; if (g) g.gaze.set(clamp(e.clientX / innerWidth * 2 - 1, -1, 1), clamp(1 - e.clientY / innerHeight * 2, -1, 1)); this.gazed = this.time; }
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; moved += Math.abs(dx) + Math.abs(dy); x0 = e.clientX; y0 = e.clientY;
      if (hold?.snack) { if (at(e).intersectPlane(drag, to)) { to.y = Math.max(.1, to.y - .12); this.carryTo.copy(to); } } else if (moved > 9) { this.yawTo = clamp(this.yawTo - dx / innerWidth * 3.4, -1.25, 1.25); this.pitchTo = clamp(this.pitchTo + dy / innerHeight * 1.3, .06, .62); } });
    const up = e => { if (e.pointerId !== id) return; id = null; this.held = false; const h = hold; hold = null; if (h?.snack) { const s = this.carry; this.carry = null; if (moved < 9) this.carryTo.copy(this.mouth(this.pals[0])); this.drop(s, moved < 9); return; } if (moved < 14 && e.type === "pointerup") { if (h?.pal) this.poke(h.pal,h.zone); else if (h?.prop) this.prop(h.prop); } };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }
  drop(s, throwIt) {
    if (this.night) { s.userData.fall = s.position.clone(); s.userData.f = 0; return; } const near = this.pals.map(p => ({ p, d: throwIt ? (p === this.pals[0] ? 0 : 9) : Math.hypot(this.mouth(p).x - s.position.x, this.mouth(p).y - s.position.y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < .95 * Math.max(.7, near.p.group.scale.x)) { const p = near.p, from = s.position.clone(); let t = 0; this.fx.push(dt => { t += dt / (throwIt ? .45 : .14); const m = this.mouth(p); s.position.lerpVectors(from, m, Math.min(1, t)); s.position.y += Math.sin(Math.min(1, t) * Math.PI) * (throwIt ? .7 : 0); if (t < 1) return; this.poked = (this.poked || 0) + 1; s.userData.grow = 0; s.scale.setScalar(.001); s.position.copy(s.userData.home); p.do("munch", "hop"); sfx.munch(); buzz("reward"); setTimeout(() => { sfx.giggle(); this.love(this.mouth(p).add(V3(0, .9, 0))); this.popcorn(p, 4); }, 1500); return true; }); }
    else { s.userData.fall = s.position.clone(); s.userData.f = 0; }
  }
  update(dt) {
    this.time += dt; this.uTime.value = this.time; const T = this.time;
    this.fx = this.fx.filter(f => !f(dt)); this.light(dt); this.place(dt); if (this.pals[0] && T - (this.gazed || 0) > 3) this.pals[0].gaze.set(Math.sin(T * .5) * .35, .1);
    for (const s of this.snacks) { const u = s.userData; if (s === this.carry) { s.position.lerp(this.carryTo, 1 - Math.exp(-dt * 22)); s.rotation.z = Math.sin(T * 9) * .12; } else if (u.fall) { u.f += dt * 3.2; s.position.lerpVectors(u.fall, u.home, Math.min(1, u.f)); if (u.f >= 1) u.fall = null; } else if (u.grow < 1) { u.grow += dt * .45; const k = clamp((u.grow - .7) / .3, 0, 1); s.scale.setScalar(1.14 * Math.max(.001, k * (1 + .4 * Math.sin(k * Math.PI)))); } else { s.rotation.z = 0; s.rotation.y = Math.sin(T * .8 + s.position.x) * .15; } }
    for (const q of this.props) this.moveProp(q, dt, T);
    this.nature.puffs.position.x = Math.sin(T * .04) * 2.4;
    if (this.marching) { this.beat += dt * 2.5; const i = Math.floor(this.beat); if (i !== this.tick) { this.tick = i; } this.marchers(dt); }
    const main = this.pals[0];
    const shadow = this.contacts[0];
    shadow.w = 0;
    if (main?.group.visible && !this.marching) {
      const at = main.group.position, size = main.group.scale.x;
      shadow.set(at.x, at.z + .15, Math.max(.01, size), Math.max(0, 1 - main.bones.root.position.y));
    }
    this.snacks.forEach((o, i) => {
      const at = o.position;
      this.contacts[i+1].set(at.x, at.z, .38, Math.max(0, 1 - at.y * 1.8) * Math.min(1, o.scale.x));
    });
    this.moveMagic(dt); this.bunting.update(dt, T, this.dusk || 0);
    (this.marching ? this.line : this.pals).forEach((q, i) => {
      const g = q.group; if (!this.marching) { const s = i ? SPOTS[(i - 1) % 4] : [0, this.back]; g.position.x = damp(g.position.x, s[0], 5, dt); g.position.z = damp(g.position.z, s[1], 5, dt); g.scale.setScalar(damp(g.scale.x, i ? .62 : 1, 5, dt)); const h = -s[0] * .12, k = Math.round((g.rotation.y - h) / 6.2832) * 6.2832; g.rotation.y = damp(g.rotation.y, h + k, 6, dt); if (i && !q.act && !this.night && Math.random() < dt * .1) q.do("hop"); }
      q.update(dt, (e, who) => { if (e === "land") { who.bump(2.4); if (who === this.pals[0]) { sfx.land(); this.shake = Math.max(this.shake, .4); } } });
      q.carry(dt, this.dusk || 0);
    });
    const M = this.M || (this.M = new THREE.Matrix4()), E = this.E || (this.E = new THREE.Euler()), Q = this.Q || (this.Q = new THREE.Quaternion()), S = this.S || (this.S = V3());
    this.kernels.forEach((k, i) => { if (k.life > 0) { k.life -= dt; k.v.y -= 8.5 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < .09) { k.p.y = .09; k.v.y *= -.42; k.v.x *= .6; k.v.z *= .6; } k.r += dt * 7 * Math.min(1, k.v.length()); } const s = Math.max(.0001, Math.min(1, k.life * 3)) * k.s; this.corn.setMatrixAt(i, M.compose(k.p, Q.setFromEuler(E.set(k.r, k.r * .7, 0)), S.setScalar(s))); }); this.corn.instanceMatrix.needsUpdate = true;
    for (const h of this.hearts) if (h.visible) { const u = h.userData; u.t += dt; const k = u.t / 1.3; h.position.y += dt * .9 * (u.t > 0 ? 1 : 0); h.position.x = u.x + Math.sin(u.t * 5) * .1; h.scale.setScalar(k <= 0 ? .001 : .38 * Math.min(1, k * 5)); h.material.opacity = clamp((1 - k) * 3, 0, 1); if (k >= 1) h.visible = false; }
    this.renderer.render(this.scene, this.camera);
    // drop resolution on slow devices
    if (!this.live) this.settled = this.time + 2; if (!this.live || this.time < this.settled) this.slow = 0; else if (dt > .024) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 45 && !COAT.light) { this.lighten(); this.slow = 0; } else if (this.slow > 45 && this.cap > 1) { this.cap = Math.max(1, Math.min(devicePixelRatio, this.cap) - .35); this.slow = 0; this.resize(); }
    else if (this.slow > 45 && !this.lean) { this.lean = true; this.slow = 0; const h = this.sun.shadow; h.mapSize.set(768, 768); h.map?.dispose(); h.map = null; this.renderer.shadowMap.autoUpdate = false; }
    if (this.lean) this.renderer.shadowMap.needsUpdate = (this.odd = !this.odd);
  }
}
function heart() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(-14, 56, 22, 6, 64, 40); g.bezierCurveTo(106, 6, 142, 56, 64, 108); g.fillStyle = "#ff5c7c"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#fff"; g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
