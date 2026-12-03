// Tilt Survivors renderer: draws the flat 2D game as a Bistro tabletop diorama.
// Every model is code-built for phase 0. Blender GLBs replace them in phase 2.
// Crumbs, embers and crumb bits are instanced, one draw call per kind, and every
// effect comes from a fixed pool, so a busy screen makes no garbage.
import * as THREE from "./vendor/three.module.min.js";

const TS = window.TiltSurvivors;
const { ARENA, CRUMBS, BALANCE } = TS;
const W = ARENA.w, H = ARENA.h;
const MAX_CRUMBS = 220, MAX_BITS = 360, MAX_EMBERS = 24;

// Engine (x, y) to scene (X, Z): y grows up the screen, so it maps to -Z.
const sx = (x) => x - W / 2;
const sz = (y) => -(y - H / 2);

const COLORS = {
  bg: "#f3dfc4", board: "#c98f57", wall: "#8a5a33", wallTop: "#b57a45",
  roll: "#6e3b1c", arrow: "#f08a24", sprinkle: "#ef5f9c",
  chili: "#e8412c", soda: "#4fb3f0", vortex: "#e8a33a",
  corgi: "#e39a4b", belly: "#fff4e2", corn: "#f6cf3f", warn: "#ee4d3a"
};

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, opts));
}

// Wood planks with a little grain, drawn once into a canvas.
function boardTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 1024;
  const x = c.getContext("2d");
  const planks = 6, pw = c.width / planks;
  const tones = ["#f0d9b2", "#ead1a6", "#f3ddb9", "#ecd4ab", "#f1dbb4", "#e9cfa3"];
  for (let i = 0; i < planks; i++) {
    x.fillStyle = tones[i % tones.length];
    x.fillRect(i * pw, 0, pw, c.height);
    x.strokeStyle = "rgba(150,100,50,0.10)";
    for (let k = 0; k < 14; k++) {
      x.beginPath();
      const ox = i * pw + 6 + ((k * 37) % (pw - 12));
      x.moveTo(ox, 0);
      for (let y = 0; y <= c.height; y += 64) x.lineTo(ox + Math.sin((y + k * 50) / 90) * 4, y);
      x.lineWidth = 1 + (k % 3);
      x.stroke();
    }
    x.fillStyle = "rgba(140,90,45,0.35)";
    x.fillRect(i * pw, 0, 3, c.height);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A soft swirl for the Syrup Vortex.
function swirlTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.translate(128, 128);
  for (let arm = 0; arm < 4; arm++) {
    x.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = arm * Math.PI / 2 + i * 0.07, r = i * 1.0;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.strokeStyle = "rgba(255,240,200,0.9)";
    x.lineWidth = 10; x.lineCap = "round";
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    // 1.5 is sharp on phones and much cheaper than 2 or 3 on a full-screen canvas.
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.bg);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
    this.shakeT = 0; this.shakeAmp = 0;
    this.clock = 0;
    this.frameMs = []; this.qualityStep = 0;
    this.buildTable();
    this.buildPlayer();
    this.buildCrumbs();
    this.buildTrays();
    this.buildEffects();
    this.resize();
  }

  // ── scene building ──────────────────────────────────────────────
  buildTable() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight("#fff6e6", "#8a6040", 1.25));
    const sun = new THREE.DirectionalLight("#fff1d6", 1.9);
    sun.position.set(-4, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -W / 2 - 1; sc.right = W / 2 + 1; sc.top = H / 2 + 1; sc.bottom = -H / 2 - 1; sc.near = 1; sc.far = 40;
    sun.shadow.bias = -0.0008;
    s.add(sun);
    this.sun = sun;

    const board = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, H), [
      std(COLORS.wall), std(COLORS.wall), std("#ffffff", { map: boardTexture(), roughness: 0.8 }), std(COLORS.wall), std(COLORS.wall), std(COLORS.wall)
    ]);
    board.position.y = -0.2;
    board.receiveShadow = true;
    s.add(board);

    // Raised rim, so it reads as a tray on the Bistro counter.
    const rim = std(COLORS.wall, { roughness: 0.6 }), cap = std(COLORS.wallTop, { roughness: 0.5 });
    const t = 0.36, h = 0.5;
    const pieces = [
      [W + 2 * t, t, 0, H / 2 + t / 2], [W + 2 * t, t, 0, -H / 2 - t / 2],
      [t, H, -W / 2 - t / 2, 0], [t, H, W / 2 + t / 2, 0]
    ];
    for (const [w, d, x, z] of pieces) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rim);
      m.position.set(x, h / 2 - 0.2, z); m.castShadow = true; m.receiveShadow = true;
      s.add(m);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), cap);
      top.position.set(x, h - 0.2 + 0.04, z);
      s.add(top);
    }
    // Counter under the tray.
    const counter = new THREE.Mesh(new THREE.BoxGeometry(W + 30, 0.5, H + 30), std("#e9cfa9", { roughness: 0.9 }));
    counter.position.y = -0.66;
    counter.receiveShadow = true;
    s.add(counter);
  }

  buildPlayer() {
    // Corgi-on-the-Cob stand-in: orange body, white chest, corn-cob earmuffs,
    // popcorn tail. Built facing +X.
    const g = new THREE.Group();
    const fur = std(COLORS.corgi, { roughness: 0.65 }), white = std(COLORS.belly), corn = std(COLORS.corn, { roughness: 0.5 });
    const dark = std("#2b1a10", { roughness: 0.3 });
    const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
      o.castShadow = true; g.add(o); return o;
    };
    const ball = new THREE.SphereGeometry(1, 20, 14);
    add(ball, fur, -0.05, 0.3, 0, 0.42, 0.28, 0.3);           // body
    add(ball, white, 0.12, 0.25, 0, 0.26, 0.2, 0.22);          // chest
    add(ball, fur, 0.36, 0.46, 0, 0.21, 0.19, 0.2);            // head
    add(ball, white, 0.52, 0.42, 0, 0.1, 0.08, 0.1);           // muzzle
    add(ball, dark, 0.61, 0.45, 0, 0.035, 0.03, 0.035);        // nose
    add(ball, dark, 0.5, 0.53, 0.09, 0.03, 0.035, 0.03);       // eyes
    add(ball, dark, 0.5, 0.53, -0.09, 0.03, 0.035, 0.03);
    const ear = new THREE.ConeGeometry(0.08, 0.2, 12);
    const e1 = add(ear, fur, 0.3, 0.68, 0.11); e1.rotation.x = -0.35;
    const e2 = add(ear, fur, 0.3, 0.68, -0.11); e2.rotation.x = 0.35;
    const muff = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14);
    const m1 = add(muff, corn, 0.34, 0.5, 0.2); m1.rotation.x = Math.PI / 2;
    const m2 = add(muff, corn, 0.34, 0.5, -0.2); m2.rotation.x = Math.PI / 2;
    const kernel = new THREE.IcosahedronGeometry(0.07, 0);
    this.tail = new THREE.Group();
    for (const [x, y, z] of [[0, 0, 0], [-0.06, 0.06, 0.04], [-0.05, 0.03, -0.05], [-0.1, 0.1, 0]]) {
      const k = new THREE.Mesh(kernel, white); k.position.set(x, y, z); k.castShadow = true; this.tail.add(k);
    }
    this.tail.position.set(-0.46, 0.42, 0);
    g.add(this.tail);
    const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8);
    this.legs = [[0.18, 0.12], [0.18, -0.12], [-0.25, 0.12], [-0.25, -0.12]].map(([x, z]) => add(legGeo, fur, x, 0.08, z));
    this.player = new THREE.Group();
    this.player.add(g);
    this.playerBody = g;
    // Lucky shield bubble (Standard starts with one).
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16),
      std("#ffd86b", { transparent: true, opacity: 0.28, emissive: "#ffc93c", emissiveIntensity: 0.4, depthWrite: false }));
    this.shieldMesh.position.y = 0.35;
    this.player.add(this.shieldMesh);
    // Graze glow ring on the table.
    this.grazeRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 40),
      new THREE.MeshBasicMaterial({ color: "#fff2a8", transparent: true, opacity: 0, depthWrite: false }));
    this.grazeRing.rotation.x = -Math.PI / 2; this.grazeRing.position.y = 0.02;
    this.player.add(this.grazeRing);
    this.scene.add(this.player);
  }

  buildCrumbs() {
    const mk = (geo, color, count, extra = {}) => {
      const m = new THREE.InstancedMesh(geo, std(color, Object.assign({ flatShading: true, roughness: 0.8 }, extra)), count);
      m.castShadow = true; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
      return m;
    };
    const R = CRUMBS;
    this.inst = {
      roll: mk(new THREE.IcosahedronGeometry(R.roll.r, 0), COLORS.roll, MAX_CRUMBS),
      arrow: mk(new THREE.ConeGeometry(R.arrow.r, R.arrow.r * 2.8, 4).rotateZ(-Math.PI / 2), COLORS.arrow, 60, { emissive: "#7a2c00", emissiveIntensity: 0.25 }),
      sprinkle: mk(new THREE.CapsuleGeometry(R.sprinkle.r * 0.6, R.sprinkle.r * 1.7, 4, 10).rotateZ(Math.PI / 2), COLORS.sprinkle, 12, { flatShading: false, roughness: 0.4 })
    };
    // Spawn rings: a crumb is harmless while its ring shows.
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.28, 0.36, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.55, depthWrite: false }), MAX_CRUMBS);
    this.rings.count = 0;
    this.scene.add(this.rings);
    // Dash warning lines for sprinkles.
    this.lines = [];
    const lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    for (let i = 0; i < 8; i++) {
      const l = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.4, depthWrite: false }));
      l.position.y = 0.02; l.visible = false;
      this.scene.add(l); this.lines.push(l);
    }
    this.tmp = new THREE.Object3D();
  }

  buildTrays() {
    this.trayPool = [];
    const plate = new THREE.CylinderGeometry(0.46, 0.4, 0.06, 28);
    const plateMat = std("#f4f1ea", { roughness: 0.35, metalness: 0.1 });
    const glowGeo = new THREE.RingGeometry(0.5, 0.66, 32).rotateX(-Math.PI / 2);
    const snack = {
      chili: () => {
        const g = new THREE.Group();
        const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 4, 10), std(COLORS.chili, { emissive: "#a01a08", emissiveIntensity: 0.5, roughness: 0.3 }));
        pod.rotation.z = Math.PI / 2.4; pod.castShadow = true; g.add(pod);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), std("#4f9a3a"));
        stem.position.set(-0.22, 0.12, 0); stem.rotation.z = 0.9; g.add(stem);
        return g;
      },
      soda: () => {
        const g = new THREE.Group();
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.36, 18), std(COLORS.soda, { emissive: "#1068a8", emissiveIntensity: 0.45, roughness: 0.3 }));
        cup.castShadow = true; g.add(cup);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 18), std("#ffffff"));
        lid.position.y = 0.19; g.add(lid);
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), std("#ff6f91"));
        straw.position.set(0.04, 0.32, 0); straw.rotation.z = -0.25; g.add(straw);
        return g;
      },
      vortex: () => {
        const g = new THREE.Group();
        const swirl = new THREE.Mesh(new THREE.TorusKnotGeometry(0.13, 0.05, 48, 8, 2, 3), std(COLORS.vortex, { emissive: "#a5600c", emissiveIntensity: 0.5, roughness: 0.2 }));
        swirl.castShadow = true; g.add(swirl);
        return g;
      }
    };
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const p = new THREE.Mesh(plate, plateMat); p.position.y = 0.04; p.castShadow = true; p.receiveShadow = true;
      group.add(p);
      const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.6, depthWrite: false }));
      glow.position.y = 0.015; group.add(glow);
      const snacks = {};
      for (const k of Object.keys(snack)) { const s = snack[k](); s.position.y = 0.32; s.visible = false; group.add(s); snacks[k] = s; }
      group.visible = false;
      this.scene.add(group);
      this.trayPool.push({ group, glow, snacks });
    }
  }

  buildEffects() {
    // Blast rings and flashes.
    this.blastPool = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.9, depthWrite: false }));
      ring.position.y = 0.05; ring.visible = false;
      this.scene.add(ring);
      this.blastPool.push(ring);
    }
    this.embers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), std("#ff7a2a", { emissive: "#ff4a12", emissiveIntensity: 1.2 }), MAX_EMBERS);
    this.embers.count = 0;
    this.scene.add(this.embers);
    // Soda spray: one long beam through the player, front and back.
    // Built along +X from the player, so it can be cut off at the wall.
    const sodaGeo = new THREE.BoxGeometry(1, 0.16, 1).translate(0.5, 0, 0);
    const sodaMat = std("#bfe8ff", { emissive: "#58c0ff", emissiveIntensity: 0.9, transparent: true, opacity: 0.75, depthWrite: false });
    this.soda = [new THREE.Mesh(sodaGeo, sodaMat), new THREE.Mesh(sodaGeo, sodaMat)];
    for (const b of this.soda) { b.visible = false; this.scene.add(b); }
    // Syrup Vortex discs.
    const swirlMat = new THREE.MeshBasicMaterial({ map: swirlTexture(), color: "#e8a33a", transparent: true, opacity: 0.8, depthWrite: false });
    this.vortexPool = [];
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), swirlMat);
      d.position.y = 0.03; d.visible = false;
      this.scene.add(d); this.vortexPool.push(d);
    }
    // Crumb bits from kills: instanced, colour per instance.
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09), std("#ffffff", { flatShading: true }), MAX_BITS);
    this.bits.count = 0;
    this.bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BITS * 3), 3);
    this.scene.add(this.bits);
    this.bitState = Array.from({ length: MAX_BITS }, () => ({ live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 0, rot: 0 }));
    this.bitNext = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_BITS; i++) this.bits.setMatrixAt(i, zero);
    this.zero = zero;
    this.color = new THREE.Color();
  }

  // ── sizing and coordinates ──────────────────────────────────────
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.gl.setPixelRatio(this.pixelRatio);
    this.gl.setSize(w, h, false);
    const cam = this.camera, aspect = w / h;
    cam.aspect = aspect;
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    // Leave room for the HUD at the top.
    const needH = (H + 1.5) * 1.12, needW = (W + 1.2) * 1.04;
    const dist = Math.max(needH / 2 / Math.tan(half), needW / 2 / (Math.tan(half) * aspect));
    const tilt = THREE.MathUtils.degToRad(10);   // about 80 degrees from the table
    this.camBase = new THREE.Vector3(0, Math.cos(tilt) * dist, Math.sin(tilt) * dist);
    this.camLook = new THREE.Vector3(0, 0, -0.55);
    cam.position.copy(this.camBase);
    cam.lookAt(this.camLook);
    cam.updateProjectionMatrix();
    this.dist = dist;
  }

  // Screen pixels per table unit, for turning a drag into table movement.
  pxPerUnit() { return window.innerHeight / (2 * this.dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))); }

  project(x, y, lift = 0.6) {
    const v = new THREE.Vector3(sx(x), lift, sz(y)).project(this.camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  }

  // ── events from the engine ──────────────────────────────────────
  handle(events, reduceMotion) {
    for (const e of events) {
      if (e.type === "kill" || e.type === "poof") this.burst(e.x, e.y, COLORS[e.crumb] || COLORS.roll, e.type === "kill" ? 5 : 3);
      if (!reduceMotion) {
        if (e.type === "blast" || e.type === "implode") this.shake(0.22);
        if (e.type === "hit" || e.type === "shield") this.shake(0.3);
      }
    }
  }

  shake(amp) { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = 0.3; }

  burst(x, y, color, n) {
    this.color.set(color);
    for (let i = 0; i < n; i++) {
      const b = this.bitState[this.bitNext];
      const slot = this.bitNext;
      this.bitNext = (this.bitNext + 1) % MAX_BITS;
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2.5;
      Object.assign(b, { live: true, x: sx(x), y: 0.25, z: sz(y), vx: Math.cos(a) * s, vy: 2 + Math.random() * 2.5, vz: Math.sin(a) * s, t: 0, life: 0.45 + Math.random() * 0.25, rot: Math.random() * 6 });
      this.bits.setColorAt(slot, this.color);
    }
    this.bits.instanceColor.needsUpdate = true;
  }

  // ── per-frame drawing ───────────────────────────────────────────
  // opts.alpha (0..1) is how far the clock is between the last two engine
  // steps. Drawing there keeps motion smooth at 30, 60, 90 or 120 frames a
  // second, instead of the hero holding still on frames with no step.
  render(g, frameDt, opts = {}) {
    this.clock += frameDt;
    const t = this.clock, o = this.tmp, p = g.player;
    const a = opts.alpha == null ? 1 : opts.alpha;
    const lx = (q) => sx(q.px == null ? q.x : q.px + (q.x - q.px) * a);
    const lz = (q) => sz(q.py == null ? q.y : q.py + (q.y - q.py) * a);

    // Player.
    this.player.position.set(lx(p), 0, lz(p));
    const heading = Math.atan2(p.hy, p.hx);
    this.playerBody.rotation.y = heading;
    const speed = Math.hypot(p.vx, p.vy);
    const lateral = (-p.ax * p.hy + p.ay * p.hx) / 60;
    this.playerBody.rotation.x = THREE.MathUtils.clamp(-lateral, -0.35, 0.35);
    // A small, smooth trot. The old bounce hopped clear of the table and read as skipping.
    this.playerBody.position.y = (0.5 + 0.5 * Math.sin(t * 18)) * 0.018 * Math.min(1, speed / 3);
    this.legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 16 + (i % 2 ? Math.PI : 0)) * 0.6 * Math.min(1, speed / 2); });
    this.tail.rotation.x = Math.sin(t * 20) * 0.4;
    this.player.visible = g.invuln <= 0 || g.status !== "playing" || Math.floor(t * 12) % 2 === 0;
    this.shieldMesh.visible = g.shield;
    this.shieldMesh.scale.setScalar(1 + Math.sin(t * 4) * 0.03);
    this.grazeRing.material.opacity = g.grazing ? 0.55 + Math.sin(t * 20) * 0.2 : Math.max(0, this.grazeRing.material.opacity - frameDt * 3);
    this.grazeRing.scale.setScalar(1 + (g.mult - 1) * 0.08);

    // Crumbs.
    const counts = { roll: 0, arrow: 0, sprinkle: 0 };
    let rings = 0, lines = 0;
    for (const c of g.crumbs) {
      const m = this.inst[c.type];
      if (counts[c.type] >= m.instanceMatrix.count) continue;
      const spawning = c.state === "spawn";
      const grow = spawning ? (c.type === "arrow" ? 0.85 : 0.35 + 0.5 * Math.min(1, c.t / BALANCE.spawnTime)) : 1;
      o.position.set(lx(c), c.r * grow + (spawning && c.type !== "arrow" ? 0.15 * (1 - c.t / BALANCE.spawnTime) : 0), lz(c));
      o.scale.setScalar(grow);
      if (c.type === "roll") {
        o.rotation.set(t * 3 + c.id, c.id * 1.7, t * 2.2 + c.id * 0.3);
      } else {
        const dx = c.dx || c.vx, dy = c.dy || c.vy;
        o.rotation.set(0, Math.atan2(dy, dx), 0);
        if (c.type === "sprinkle" && c.mode === "aim") o.position.y += Math.abs(Math.sin(t * 30)) * 0.08;
      }
      o.updateMatrix();
      m.setMatrixAt(counts[c.type]++, o.matrix);
      if (spawning && rings < MAX_CRUMBS) {
        o.position.set(lx(c), 0.02, lz(c));
        const k = c.type === "arrow" ? 1 + Math.sin(t * 18) * 0.1 : 1.6 - 0.6 * Math.min(1, c.t / BALANCE.spawnTime);
        o.scale.setScalar(k); o.rotation.set(0, 0, 0);
        o.updateMatrix();
        this.rings.setMatrixAt(rings++, o.matrix);
      }
      if (c.type === "sprinkle" && c.mode === "aim" && lines < this.lines.length) {
        const l = this.lines[lines++];
        l.visible = true;
        l.position.set(lx(c), 0.02, lz(c));
        l.rotation.y = Math.atan2(c.dy, c.dx);
        l.scale.set(9.5 * 0.55 + 0.6, 1, 0.34);
        l.material.opacity = c.mt > 0.42 ? 0.18 : 0.45 + Math.sin(t * 40) * 0.15;
      }
    }
    for (const k of Object.keys(this.inst)) { this.inst[k].count = counts[k]; this.inst[k].instanceMatrix.needsUpdate = true; }
    this.rings.count = rings; this.rings.instanceMatrix.needsUpdate = true;
    for (let i = lines; i < this.lines.length; i++) this.lines[i].visible = false;

    // Trays.
    this.trayPool.forEach((slot, i) => {
      const tr = g.trays[i];
      slot.group.visible = !!tr;
      if (!tr) return;
      slot.group.position.set(sx(tr.x), 0, sz(tr.y));
      const pop = Math.min(1, tr.t / 0.25);
      slot.group.scale.setScalar(0.4 + 0.6 * pop);
      for (const k of Object.keys(slot.snacks)) {
        const s = slot.snacks[k];
        s.visible = k === tr.kind;
        if (s.visible) { s.rotation.y = t * 2; s.position.y = 0.34 + Math.sin(t * 3 + tr.id) * 0.06; }
      }
      slot.glow.material.color.set(COLORS[tr.kind]);
      slot.glow.material.opacity = 0.45 + Math.sin(t * 5) * 0.2;
    });

    // Weapons.
    this.blastPool.forEach((ring, i) => {
      const b = g.blasts[i];
      ring.visible = !!b;
      if (!b) return;
      ring.position.set(sx(b.x), 0.05, sz(b.y));
      ring.scale.setScalar(Math.max(0.05, b.r));
      ring.material.opacity = 0.95 * (1 - b.t / b.life);
    });
    let ne = 0;
    for (const e of g.embers) {
      if (ne >= MAX_EMBERS) break;
      o.position.set(lx(e), 0.25, lz(e)); o.rotation.set(t * 8, t * 6, 0);
      o.scale.setScalar(1 - 0.5 * (e.t / e.life)); o.updateMatrix();
      this.embers.setMatrixAt(ne++, o.matrix);
    }
    this.embers.count = ne; this.embers.instanceMatrix.needsUpdate = true;
    if (g.soda) {
      const s = g.soda;
      const fade = Math.min(1, (s.life - s.t) / 0.4, s.t / 0.15);
      this.soda.forEach((b, i) => {
        const dx = i ? -p.hx : p.hx, dy = i ? -p.hy : p.hy;
        // Distance from the player to the wall along this direction.
        const tx = dx > 0 ? (W - p.x) / dx : dx < 0 ? -p.x / dx : 1e9;
        const ty = dy > 0 ? (H - p.y) / dy : dy < 0 ? -p.y / dy : 1e9;
        const len = Math.min(s.len, tx, ty) * Math.min(1, s.t / 0.15);
        b.visible = len > 0.05;
        b.position.set(lx(p), 0.3, lz(p));
        b.rotation.y = Math.atan2(dy, dx);
        b.scale.set(Math.max(0.05, len), 1, (s.w * 2) * (0.8 + Math.sin(t * 40) * 0.2));
      });
      this.soda[0].material.opacity = 0.75 * fade;
    } else for (const b of this.soda) b.visible = false;
    this.vortexPool.forEach((d, i) => {
      const v = g.vortices[i];
      d.visible = !!v;
      if (!v) return;
      d.position.set(sx(v.x), 0.03, sz(v.y));
      const e = v.t / v.life;
      d.scale.setScalar(v.R * (e < 0.85 ? Math.min(1, v.t / 0.3) : 1 - (e - 0.85) / 0.15 * 0.9));
      d.rotation.y = -t * 5;
    });

    // Crumb bits.
    let nb = 0;
    for (let i = 0; i < MAX_BITS; i++) {
      const b = this.bitState[i];
      if (!b.live) continue;
      b.t += frameDt;
      if (b.t >= b.life) { b.live = false; this.bits.setMatrixAt(i, this.zero); continue; }
      b.vy -= 14 * frameDt;
      b.x += b.vx * frameDt; b.y = Math.max(0.05, b.y + b.vy * frameDt); b.z += b.vz * frameDt;
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rot + b.t * 10, b.rot, 0);
      o.scale.setScalar(1 - b.t / b.life); o.updateMatrix();
      this.bits.setMatrixAt(i, o.matrix); nb++;
    }
    this.bits.count = MAX_BITS; this.bits.instanceMatrix.needsUpdate = true;

    // Camera shake.
    const cam = this.camera;
    cam.position.copy(this.camBase);
    if (this.shakeT > 0 && !opts.reduceMotion) {
      this.shakeT -= frameDt;
      const a = this.shakeAmp * Math.max(0, this.shakeT / 0.3);
      cam.position.x += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a;
    } else this.shakeAmp = 0;
    cam.lookAt(this.camLook);

    this.gl.render(this.scene, cam);
    this.adaptQuality(frameDt);
  }

  // Slow phone: drop resolution, then shadows. Never raises it again in a run.
  adaptQuality(frameDt) {
    if (frameDt <= 0 || frameDt > 0.5) return;
    this.frameMs.push(frameDt * 1000);
    if (this.frameMs.length < 120) return;
    const avg = this.frameMs.reduce((a, b) => a + b, 0) / this.frameMs.length;
    this.frameMs.length = 0;
    if (avg < 22 || this.qualityStep >= 2) return;
    this.qualityStep++;
    if (this.qualityStep === 1) { this.pixelRatio = Math.max(1, this.pixelRatio * 0.7); this.resize(); }
    else { this.gl.shadowMap.enabled = false; this.sun.castShadow = false; }
  }
}
