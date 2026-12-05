// Tabletop Hole renderer: draws the 2D physics table in 3D with Three.js r170.
// One InstancedMesh per prop type, all props code-built for phase 0. The hole
// is a stencil cutout in the table with a dark pit mesh underneath, so props
// really drop through it. Real GLBs swap in per prop type through models.json
// (the finale already borrows Snack Haul's cottage, windmill, oak and tuk-tuk).
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";

const TH = window.TabletopHole;
const { PROPS } = TH;

// ---------- code-built props ----------
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
function part(list, geo, color, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  tmpE.set(o.rx || 0, o.ry || 0, o.rz || 0);
  tmpM.compose(tmpV.set(o.x || 0, o.y || 0, o.z || 0), tmpQ.setFromEuler(tmpE), tmpS.set(o.sx || 1, o.sy || 1, o.sz || 1));
  g.applyMatrix4(tmpM);
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  list.push(g);
}
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
const tor = (r, t, arc = Math.PI * 2, rs = 8, ts = 20) => new THREE.TorusGeometry(r, t, rs, ts, arc);

// White parts take the per-instance tint (mugs, macarons, sprinkles...).
const TINTS = {
  sprinkle: ["#ff6fa8", "#ffd23f", "#5ec8f2", "#8be07a", "#ffffff", "#c58cff"],
  macaron: ["#f7a8c4", "#b9e3a8", "#c7b4f2", "#fde28a", "#a8d8f0"],
  mug: ["#e8553f", "#4a8fd8", "#f2c14e", "#ffffff", "#6cbf84"],
  cupcake: ["#ffd6e6", "#fff3c4", "#d6f0ff"],
  teapot: ["#7fb6e8", "#f29bb8", "#ffffff"],
  bowl: ["#7fb6e8", "#f2a65a"],
  flowers: ["#ff6f91", "#ffd23f", "#b48cff", "#ff9f43"],
  cottage: ["#fff4e0", "#ffe3c2", "#e7f0ff"]
};

const BUILD = {
  crumb: (L) => part(L, new THREE.DodecahedronGeometry(0.06), "#c98a4b", { sy: 0.55, y: 0.025 }),
  sprinkle: (L) => part(L, cyl(0.025, 0.025, 0.16, 6), "#ffffff", { rz: Math.PI / 2, y: 0.025 }),
  chip: (L) => part(L, new THREE.ConeGeometry(0.07, 0.08, 8), "#4a2a17", { y: 0.04 }),
  blueberry: (L) => { part(L, sph(0.08, 10, 8), "#3b4fa8", { y: 0.075 }); part(L, cyl(0.025, 0.02, 0.02, 5), "#22305c", { y: 0.15 }); },
  sugar: (L) => part(L, box(0.15, 0.15, 0.15), "#fbfbf6", { y: 0.075 }),
  raspberry: (L) => part(L, new THREE.IcosahedronGeometry(0.1, 1), "#d8345f", { y: 0.1, sy: 1.1 }),
  strawberry: (L) => { part(L, new THREE.ConeGeometry(0.14, 0.24, 10), "#e8353f", { rx: Math.PI, y: 0.12 }); part(L, cyl(0.12, 0.13, 0.04, 6), "#4f9d3a", { y: 0.25 }); },
  egg: (L) => part(L, sph(0.19, 12, 10), "#f6e7cf", { sy: 1.3, y: 0.24 }),
  macaron: (L) => { part(L, cyl(0.21, 0.2, 0.07, 18), "#ffffff", { y: 0.035 }); part(L, cyl(0.19, 0.19, 0.04, 18), "#fff6e6", { y: 0.09 }); part(L, cyl(0.2, 0.21, 0.07, 18), "#ffffff", { y: 0.14 }); },
  cookie: (L) => { part(L, cyl(0.28, 0.28, 0.07, 18), "#d9a35f", { y: 0.035 }); for (let i = 0; i < 5; i++) part(L, sph(0.04, 6, 4), "#4a2a17", { x: Math.cos(i * 2.4) * 0.15, z: Math.sin(i * 2.4) * 0.15, y: 0.075 }); },
  cupcake: (L) => { part(L, cyl(0.24, 0.18, 0.2, 14), "#f29bb8", { y: 0.1 }); part(L, sph(0.25, 14, 8), "#ffffff", { y: 0.24, sy: 0.75 }); part(L, sph(0.06, 8, 6), "#d81b3a", { y: 0.44 }); },
  soda: (L) => { part(L, cyl(0.3, 0.3, 0.55, 18), "#e43b3b", { y: 0.275 }); part(L, cyl(0.31, 0.31, 0.16, 18), "#ffffff", { y: 0.3 }); part(L, cyl(0.26, 0.3, 0.04, 18), "#c9ced6", { y: 0.57 }); },
  scone: (L) => { part(L, cyl(0.28, 0.31, 0.16, 14), "#e2b06a", { y: 0.08 }); part(L, sph(0.28, 14, 6), "#d79b4d", { y: 0.14, sy: 0.35 }); },
  donut: (L) => { part(L, tor(0.23, 0.12, Math.PI * 2, 8, 18), "#d99a55", { rx: Math.PI / 2, y: 0.08 }); part(L, tor(0.23, 0.1, Math.PI * 2, 6, 18), "#f58fb6", { rx: Math.PI / 2, y: 0.12, sz: 0.6 }); },
  muffin: (L) => { part(L, cyl(0.3, 0.24, 0.24, 14), "#b9773e", { y: 0.12 }); part(L, sph(0.36, 14, 8), "#7a4a24", { y: 0.24, sy: 0.55 }); },
  croissant: (L) => croissant(L, "#e0a24f"),
  golden: (L) => croissant(L, "#ffd23f"),
  jam: (L) => { part(L, cyl(0.36, 0.38, 0.45, 16), "#b3203b", { y: 0.225 }); part(L, cyl(0.38, 0.38, 0.12, 16), "#ffffff", { y: 0.5 }); part(L, cyl(0.39, 0.39, 0.16, 16), "#f4e3c1", { y: 0.24 }); },
  cream: (L) => { part(L, cyl(0.34, 0.42, 0.6, 16), "#f7f4ee", { y: 0.3 }); part(L, tor(0.16, 0.04), "#f7f4ee", { x: 0.42, y: 0.32 }); part(L, new THREE.ConeGeometry(0.1, 0.2, 6), "#f7f4ee", { x: -0.36, y: 0.55, rz: Math.PI / 2 }); },
  mug: (L) => { part(L, cyl(0.42, 0.4, 0.52, 18), "#ffffff", { y: 0.26 }); part(L, cyl(0.37, 0.37, 0.02, 18), "#4a2a17", { y: 0.48 }); part(L, tor(0.14, 0.045), "#ffffff", { x: 0.45, y: 0.28 }); },
  butter: (L) => { part(L, box(1.0, 0.06, 0.6), "#f4f1ea", { y: 0.03 }); part(L, box(0.62, 0.24, 0.34), "#f9dc6b", { y: 0.18 }); },
  teapot: (L) => { part(L, sph(0.55, 16, 12), "#ffffff", { y: 0.42, sy: 0.75 }); part(L, cyl(0.06, 0.1, 0.4, 8), "#ffffff", { x: -0.58, y: 0.5, rz: 0.9 }); part(L, tor(0.18, 0.05), "#ffffff", { x: 0.56, y: 0.45 }); part(L, sph(0.08), "#ffffff", { y: 0.85 }); },
  loaf: (L) => { part(L, box(1.4, 0.36, 0.75), "#c9843f", { y: 0.18 }); part(L, cyl(0.37, 0.37, 1.36, 14), "#b5702f", { rz: Math.PI / 2, y: 0.36, sy: 0.65 }); },
  cake: (L) => { part(L, cyl(0.78, 0.78, 0.36, 24), "#fff3f6", { y: 0.18 }); part(L, cyl(0.6, 0.6, 0.26, 24), "#f7b9cf", { y: 0.49 }); for (let i = 0; i < 6; i++) part(L, sph(0.07, 8, 6), "#d81b3a", { x: Math.cos(i * 1.05) * 0.45, z: Math.sin(i * 1.05) * 0.45, y: 0.65 }); },
  bowl: (L) => { part(L, cyl(0.86, 0.5, 0.55, 22), "#ffffff", { y: 0.275 }); part(L, cyl(0.78, 0.78, 0.02, 22), "#f3e2c0", { y: 0.5 }); },
  pin: (L) => { part(L, cyl(0.13, 0.13, 1.4, 14), "#d8b07a", { rz: Math.PI / 2, y: 0.13 }); part(L, cyl(0.06, 0.06, 0.3, 8), "#a8743f", { rz: Math.PI / 2, x: 0.85, y: 0.13 }); part(L, cyl(0.06, 0.06, 0.3, 8), "#a8743f", { rz: Math.PI / 2, x: -0.85, y: 0.13 }); },
  toaster: (L) => { part(L, box(1.9, 1.05, 1.2), "#e04f4f", { y: 0.52 }); part(L, box(1.92, 0.14, 1.22), "#d4d8de", { y: 1.06 }); part(L, box(1.4, 0.04, 0.16), "#2b2b2b", { y: 1.14, z: 0.24 }); part(L, box(1.4, 0.04, 0.16), "#2b2b2b", { y: 1.14, z: -0.24 }); part(L, box(1.1, 0.4, 0.1), "#e7b26a", { y: 1.25, z: 0.24 }); part(L, box(0.18, 0.12, 0.1), "#2b2b2b", { x: 1.0, y: 0.7 }); },
  flowers: (L) => { part(L, cyl(0.4, 0.3, 0.45, 12), "#c8643b", { y: 0.22 }); for (let i = 0; i < 4; i++) part(L, sph(0.16, 8, 6), "#ffffff", { x: Math.cos(i * 1.6) * 0.18, z: Math.sin(i * 1.6) * 0.18, y: 0.58 }); part(L, sph(0.12, 8, 6), "#5aa547", { y: 0.5 }); },
  barrel: (L) => { part(L, cyl(0.42, 0.42, 0.8, 14), "#9a6234", { y: 0.4 }); part(L, cyl(0.46, 0.46, 0.08, 14), "#5b5b5b", { y: 0.2 }); part(L, cyl(0.46, 0.46, 0.08, 14), "#5b5b5b", { y: 0.62 }); },
  crate: (L) => { part(L, box(0.9, 0.9, 0.9), "#c9944f", { y: 0.45 }); part(L, box(0.92, 0.12, 0.92), "#8f6430", { y: 0.85 }); part(L, box(0.92, 0.12, 0.92), "#8f6430", { y: 0.06 }); },
  lamp: (L) => { part(L, cyl(0.08, 0.12, 2.3, 8), "#3c3c44", { y: 1.15 }); part(L, box(0.36, 0.42, 0.36), "#ffe9a8", { y: 2.4 }); part(L, new THREE.ConeGeometry(0.3, 0.2, 4), "#3c3c44", { y: 2.7, ry: Math.PI / 4 }); part(L, cyl(0.3, 0.3, 0.1, 10), "#3c3c44", { y: 0.05 }); },
  hay: (L) => { part(L, box(1.3, 0.85, 0.85), "#e8c55a", { y: 0.425 }); part(L, box(1.32, 0.86, 0.06), "#b78f2c", { y: 0.425, z: 0.2 }); part(L, box(1.32, 0.86, 0.06), "#b78f2c", { y: 0.425, z: -0.2 }); },
  bench: (L) => { part(L, box(1.8, 0.1, 0.5), "#a8743f", { y: 0.45 }); part(L, box(1.8, 0.4, 0.08), "#a8743f", { y: 0.75, z: -0.22 }); for (const x of [-0.75, 0.75]) part(L, box(0.1, 0.45, 0.45), "#3c3c44", { x, y: 0.22 }); },
  bush: (L) => { part(L, sph(0.62, 10, 8), "#4f9d3a", { y: 0.55 }); part(L, sph(0.45, 10, 8), "#5fb04a", { x: 0.45, y: 0.45 }); part(L, sph(0.45, 10, 8), "#45893a", { x: -0.4, y: 0.42, z: 0.3 }); },
  fence: (L) => { for (const x of [-1.1, -0.37, 0.37, 1.1]) part(L, box(0.14, 0.8, 0.14), "#f4efe4", { x, y: 0.4 }); part(L, box(2.4, 0.12, 0.08), "#f4efe4", { y: 0.6 }); part(L, box(2.4, 0.12, 0.08), "#f4efe4", { y: 0.3 }); },
  oak: (L) => { part(L, cyl(0.22, 0.3, 1.4, 8), "#7a5230", { y: 0.7 }); part(L, sph(1.0, 12, 8), "#5aa547", { y: 2.1 }); part(L, sph(0.7, 10, 8), "#4f9d3a", { x: 0.6, y: 1.8, z: 0.3 }); part(L, sph(0.7, 10, 8), "#68b752", { x: -0.6, y: 2.0, z: -0.2 }); },
  cottage: (L) => { part(L, box(3.0, 1.8, 2.3), "#ffffff", { y: 0.9 }); part(L, cyl(1.45, 1.45, 3.2, 3), "#c0503a", { rz: Math.PI / 2, rx: Math.PI / 2, y: 2.25, sx: 0.8 }); part(L, box(0.6, 1.0, 0.06), "#7a4a24", { y: 0.5, z: 1.16 }); part(L, box(0.5, 0.5, 0.06), "#9fd0f0", { x: 0.9, y: 1.1, z: 1.16 }); part(L, box(0.5, 0.5, 0.06), "#9fd0f0", { x: -0.9, y: 1.1, z: 1.16 }); },
  windmill: (L) => { part(L, cyl(0.9, 1.6, 4.2, 10), "#f2e6cf", { y: 2.1 }); part(L, new THREE.ConeGeometry(1.15, 1.2, 10), "#a8743f", { y: 4.8 }); for (let i = 0; i < 4; i++) part(L, box(0.5, 2.6, 0.06), "#fff9ef", { y: 4.3 + Math.cos(i * Math.PI / 2) * 1.3, x: Math.sin(i * Math.PI / 2) * 1.3, z: 1.0, rz: -i * Math.PI / 2 }); },
  tuktuk: (L) => { part(L, box(3.6, 1.0, 2.0), "#2f8f8a", { y: 0.75 }); part(L, box(1.6, 1.0, 1.9), "#ffe9b3", { x: 0.8, y: 1.75 }); part(L, box(2.0, 0.12, 2.2), "#e8553f", { x: 0.6, y: 2.3 }); for (const [x, z] of [[-1.2, 1.0], [-1.2, -1.0], [1.4, 0]]) part(L, cyl(0.42, 0.42, 0.3, 14), "#2b2b2b", { x, z, y: 0.42, rx: Math.PI / 2 }); }
};
function croissant(L, color) {
  part(L, tor(0.24, 0.13, Math.PI * 1.15, 8, 14), color, { rx: Math.PI / 2, rz: Math.PI * 0.92, y: 0.12, z: 0.08, sy: 1.0 });
  part(L, sph(0.15, 10, 8), color, { y: 0.14, z: -0.12, sx: 1.2 });
}

function buildGeometry(type) {
  const L = [];
  BUILD[type](L);
  const g = mergeGeometries(L);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Bake a GLB scene into one geometry with vertex colours, fitted to the prop's footprint.
function bakeGLB(scene, type, entry) {
  const t = PROPS[type], list = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!node.isMesh) return;
    let g = node.geometry.clone();
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(node.matrixWorld);
    const n = g.attributes.position.count, out = new Float32Array(n * 3);
    const tint = node.material && node.material.color ? node.material.color : new THREE.Color(1, 1, 1);
    const src = g.attributes.color;
    for (let i = 0; i < n; i++) {
      out[i * 3] = (src ? src.getX(i) : 1) * tint.r;
      out[i * 3 + 1] = (src ? src.getY(i) : 1) * tint.g;
      out[i * 3 + 2] = (src ? src.getZ(i) : 1) * tint.b;
    }
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.setAttribute("color", new THREE.BufferAttribute(out, 3));
    list.push(g);
  });
  if (!list.length) return null;
  const g = mergeGeometries(list);
  if (entry.rotY) g.rotateY(entry.rotY);
  g.computeBoundingBox();
  const bb = g.boundingBox, ex = bb.max.x - bb.min.x, ez = bb.max.z - bb.min.z;
  const s = t.shape === "circle" ? (t.r * 2) / (entry.fit === "z" ? ez : Math.max(ex, ez)) : Math.min(t.w / ex, t.h / ez);
  g.translate(-(bb.min.x + bb.max.x) / 2, -(entry.groundY ?? bb.min.y), -(bb.min.z + bb.max.z) / 2);
  g.scale(s, s, s);
  g.computeBoundingSphere();
  return g;
}

// ---------- the view ----------
export const TIERS = {
  low: { ratio: 1, shadows: false },
  mid: { ratio: 1.5, shadows: false },
  high: { ratio: 2, shadows: true }
};
export function autoTier() {
  const mem = navigator.deviceMemory;
  if (mem && mem <= 3) return "low";
  if (mem && mem >= 8) return "high";
  return "mid";
}

const FALL_TIME = 0.6;
// Yaw about the table normal, then tip by `tip` radians toward (ux, uz).
const qYaw = new THREE.Quaternion(), qTip = new THREE.Quaternion(), axisY = new THREE.Vector3(0, 1, 0), axisT = new THREE.Vector3();
function yawTip(out, yaw, ux, uz, tip) {
  qYaw.setFromAxisAngle(axisY, yaw);
  if (!tip) return out.copy(qYaw);
  qTip.setFromAxisAngle(axisT.set(uz, 0, -ux), tip);
  return out.copy(qTip).multiply(qYaw);
}

export class View {
  constructor(canvas, tier) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== "low", stencil: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#f6e3c8");
    this.scene.fog = new THREE.Fog("#f6e3c8", 30, 80);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 220);
    this.camH = 5;
    this.scene.add(new THREE.HemisphereLight("#fff6e8", "#b08a5a", 1.6));
    this.sun = new THREE.DirectionalLight("#fff2dc", 1.9);
    this.sun.position.set(-4, 10, 6);
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.sun, this.sun.target);
    this.geoms = new Map();
    this.models = {};
    this.level = null;
    this.setTier(tier);
    this.resize();
    addEventListener("resize", () => this.resize());
    this.modelsReady = this.loadModels();
  }

  setTier(tier) {
    this.tier = tier;
    const T = TIERS[tier] || TIERS.mid;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, T.ratio));
    this.renderer.shadowMap.enabled = T.shadows;
    this.sun.castShadow = T.shadows;
    if (this.meshes) for (const m of this.meshes.values()) { m.castShadow = T.shadows; m.material.needsUpdate = true; }
    if (this.groundMats) for (const m of this.groundMats) m.needsUpdate = true;
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep a similar width of table in view on wide and narrow screens.
    this.camera.fov = w / h < 0.75 ? 54 : 42;
    this.camera.updateProjectionMatrix();
  }

  // Real models by prop type, from models.json. Missing files keep the code-built prop.
  async loadModels() {
    try {
      const res = await fetch(new URL("models.json", import.meta.url));
      if (!res.ok) return;
      const manifest = await res.json(), loader = new GLTFLoader();
      await Promise.all(Object.entries(manifest.models || {}).map(async ([type, entry]) => {
        if (!PROPS[type]) return;
        try {
          const gltf = await loader.loadAsync(new URL(entry.file, import.meta.url).href);
          const g = bakeGLB(gltf.scene, type, entry);
          if (g) this.models[type] = g;
        } catch (e) { console.warn("model", type, e.message); }
      }));
      // Swap the loaded models into a level that is already running.
      if (this.meshes) for (const [type, g] of Object.entries(this.models)) { const m = this.meshes.get(type); if (m) m.geometry = g; }
    } catch (e) { console.warn("models.json", e.message); }
  }

  geometry(type) {
    if (this.models[type]) return this.models[type];
    if (!this.geoms.has(type)) this.geoms.set(type, buildGeometry(type));
    return this.geoms.get(type);
  }

  // Build the scene for a new game.
  build(game) {
    this.game = game;
    if (this.root) this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    const L = game.level, shadows = TIERS[this.tier].shadows;
    this.groundMats = [];

    // Stencil: the hole disc marks its pixels, and the table skips them.
    const ground = (color) => {
      const m = new THREE.MeshLambertMaterial({ color, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
        stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
      this.groundMats.push(m);
      return m;
    };
    const plane = (w, h, mat, y = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
      this.root.add(m);
      return m;
    };
    const sides = (w, h, color, y0 = 0, depth = 1.2) => {
      const mat = new THREE.MeshLambertMaterial({ color });
      for (const [sx, sz, rw, ry] of [[0, h / 2, w, 0], [0, -h / 2, w, Math.PI], [w / 2, 0, h, Math.PI / 2], [-w / 2, 0, h, -Math.PI / 2]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(rw, depth), mat);
        m.position.set(sx, y0 - depth / 2, sz); m.rotation.y = ry;
        this.root.add(m);
      }
    };
    const W = L.table.w, H = L.table.h;
    if (L.town) {
      const TW = L.town.w, TH2 = L.town.h;
      plane(TW, TH2, ground("#9ccf6e"), -0.02);
      sides(TW, TH2, "#7a5a3a", -0.02, 2);
      plane(2.2, TH2, ground("#e9d3a1"), -0.015).position.x = 0;
      plane(TW, 2.2, ground("#e9d3a1"), -0.014).position.z = -11;
      plane(TW, 2.2, ground("#e9d3a1"), -0.014).position.z = 11;
      plane(W, H, ground("#d9b48a"));
      // The counter's lip, lifted away when the town opens.
      this.lip = new THREE.Group();
      const lipMat = new THREE.MeshLambertMaterial({ color: "#8a5a33" });
      for (const [x, z, w, d] of [[0, -H / 2 - 0.1, W + 0.4, 0.2], [0, H / 2 + 0.1, W + 0.4, 0.2], [-W / 2 - 0.1, 0, 0.2, H], [W / 2 + 0.1, 0, 0.2, H]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), lipMat);
        m.position.set(x, 0.17, z); m.castShadow = shadows;
        this.lip.add(m);
      }
      this.root.add(this.lip);
      this.scene.background.set("#cfe8f5"); this.scene.fog.color.set("#cfe8f5");
    } else {
      plane(W, H, ground("#e2bf8f"));
      // Wood grain stripes, drawn as thin planes so they share the stencil cut.
      for (let i = -W / 2 + 0.9; i < W / 2; i += 1.4) plane(0.04, H, ground("#cf9f6a"), 0.001).position.x = i;
      sides(W, H, "#8a5a33");
      this.lip = null;
      this.scene.background.set("#f6e3c8"); this.scene.fog.color.set("#f6e3c8");
    }
    this.scene.fog.near = 20; this.scene.fog.far = L.town ? 90 : 45;

    // The hole: stencil disc, pit and rim with the mascot's eyes.
    this.holeMask = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    this.holeMask.rotation.x = -Math.PI / 2; this.holeMask.renderOrder = -10;
    const pitGeo = new THREE.CylinderGeometry(1, 0.85, 1, 48, 6, true);
    const pc = new Float32Array(pitGeo.attributes.position.count * 3);
    for (let i = 0; i < pitGeo.attributes.position.count; i++) {
      const y = pitGeo.attributes.position.getY(i) + 0.5, c = 0.02 + 0.2 * y * y;
      pc[i * 3] = c * 1.0; pc[i * 3 + 1] = c * 0.62; pc[i * 3 + 2] = c * 0.45;
    }
    pitGeo.setAttribute("color", new THREE.BufferAttribute(pc, 3));
    this.pit = new THREE.Mesh(pitGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    this.pitFloor = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: "#050302" }));
    this.pitFloor.rotation.x = -Math.PI / 2;
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 64), new THREE.MeshLambertMaterial({ color: "#3a2416" }));
    this.rim.rotation.x = Math.PI / 2;
    this.next = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }));
    this.next.rotation.x = -Math.PI / 2;
    this.eyes = new THREE.Group();
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshLambertMaterial({ color: "#ffffff" }));
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: "#1d1d1d" }));
      eye.position.set(side * 0.2, 0.12, 0); pupil.position.set(side * 0.2, 0.15, 0.12);
      this.eyes.add(eye, pupil);
    }
    this.holeGroup = new THREE.Group();
    this.holeGroup.add(this.holeMask, this.pit, this.pitFloor, this.rim, this.next, this.eyes);
    this.root.add(this.holeGroup);

    // Props: one instanced mesh per type.
    this.meshes = new Map();
    const counts = {};
    game.props.forEach((p) => { counts[p.type] = (counts[p.type] || 0) + 1; });
    const color = new THREE.Color();
    for (const type of Object.keys(counts)) {
      const golden = PROPS[type].special === "golden";
      const mat = golden
        ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.25, emissive: "#b07a00", emissiveIntensity: 0.55 })
        : new THREE.MeshLambertMaterial({ vertexColors: true });
      const mesh = new THREE.InstancedMesh(this.geometry(type), mat, counts[type]);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows; mesh.receiveShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      this.meshes.set(type, mesh);
      this.root.add(mesh);
    }
    this.slot = game.props.map((p) => {
      const mesh = this.meshes.get(p.type), k = mesh.count++;
      const tints = TINTS[p.type];
      if (tints) mesh.setColorAt(k, color.set(tints[(p.i * 7 + 3) % tints.length]));
      return k;
    });
    for (const m of this.meshes.values()) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.waves = [];
    this.camH = this.cameraHeight(game.hole.r);
    this.camX = game.hole.x; this.camZ = game.hole.y;
    this.pullBack = 0;
    // Compile every shader now, so the first swallow does not hitch.
    this.renderer.compile(this.scene, this.camera);
  }

  cameraHeight(r) { return 4.6 + r * 6.2; }

  fx(events) {
    for (const e of events) {
      if (e.type === "soda") this.wave(e.x, e.y, e.r, "#ffffff");
      if (e.type === "tier") this.pulse = 1;
      if (e.type === "stage") this.pullBack = 1;
    }
  }

  wave(x, z, r, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z);
    this.root.add(m);
    this.waves.push({ m, r, t: 0 });
  }

  // Draw one frame. `time` is game time, so falls replay identically.
  frame(game, dt) {
    const h = game.hole, r = h.r, now = game.time;
    game.sync();
    // Hole.
    this.holeGroup.position.set(h.x, 0, h.y);
    this.holeMask.scale.setScalar(r);
    this.holeMask.position.y = 0.003;
    const depth = Math.max(1.2, r * 3);
    this.pit.scale.set(r, depth, r); this.pit.position.y = -depth / 2 + 0.001;
    this.pitFloor.scale.setScalar(r * 0.85); this.pitFloor.position.y = -depth + 0.01;
    this.pulse = Math.max(0, (this.pulse || 0) - dt * 2.5);
    const ring = r * (1 + 0.06 * Math.sin(this.pulse * Math.PI));
    this.rim.scale.set(ring, ring, r * 1.4);
    this.rim.position.y = 0.01;
    this.rim.material.color.set(game.frenzy > 0 ? "#ff8a1f" : "#3a2416");
    const nextR = game.nextMass() != null ? TH.tierRadius(h.tier + 1) : null;
    this.next.visible = nextR != null;
    if (nextR) { this.next.scale.setScalar(nextR); this.next.position.y = 0.012; this.next.material.opacity = game.frenzy > 0 ? 0.8 : 0.4; }
    // The mascot's eyes sit on the far rim and look where the hole is going.
    const es = Math.max(0.5, r * 1.1);
    this.eyes.scale.setScalar(es);
    this.eyes.position.set(0, 0.02, -r - 0.05 * es);
    const look = Math.hypot(h.vx, h.vy) > 0.05 ? Math.atan2(h.vx, -h.vy) * 0.25 : 0;
    this.eyes.rotation.y = -look;

    // Props.
    const m4 = tmpM, q = tmpQ, pos = tmpV, scl = tmpS;
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < game.props.length; i++) {
      const p = game.props[i], mesh = this.meshes.get(p.type), k = this.slot[i];
      if (p.alive) {
        let y = 0, tip = 0, ux = 0, uz = 0;
        const dx = p.x - h.x, dz = p.y - h.y, d = Math.hypot(dx, dz) || 1;
        if (d < r + p.t.reachR * 0.6) {
          ux = -dx / d; uz = -dz / d;
          if (p.t.minRadius <= r) {
            // Over the rim: tip toward the hole and start to sink.
            const over = Math.max(0, Math.min(1, (r - d) / r + 0.2));
            tip = over * 0.9;
            y = -over * p.t.height * 0.5;
          } else if (d < r) {
            // Too big: wobbles on the rim.
            tip = Math.sin(now * 18 + i) * 0.06 * (1 - d / r);
          }
        }
        yawTip(q, -p.a, ux, uz, tip);
        if (p.t.special === "golden") { y += 0.08 + 0.05 * Math.sin(now * 3); yawTip(q, -p.a + now * 1.5, ux, uz, tip); }
        m4.compose(pos.set(p.x, y, p.y), q, scl.set(1, 1, 1));
        mesh.setMatrixAt(k, m4);
      } else if (p.fall) {
        const t = (now - p.fall.t0) / FALL_TIME;
        if (t >= 1) { mesh.setMatrixAt(k, hidden); continue; }
        // Bezier-ish drop: slide toward the hole centre while falling into the pit.
        const pull = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
        const x = p.fall.x + (h.x - p.fall.x) * pull * 0.85, z = p.fall.y + (h.y - p.fall.y) * pull * 0.85;
        const y = -t * t * (depth * 0.95) - p.t.height * 0.3 * t;
        const dx = h.x - p.fall.x, dz = h.y - p.fall.y, dd = Math.hypot(dx, dz) || 1;
        yawTip(q, -p.fall.a - t * 2, dx / dd, dz / dd, 0.9 + t * 1.2);
        const s = 1 - t * 0.25;
        m4.compose(pos.set(x, y, z), q, scl.set(s, s, s));
        mesh.setMatrixAt(k, m4);
      } else mesh.setMatrixAt(k, hidden);
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true;

    // Soda waves.
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.t += dt / 0.45;
      w.m.scale.setScalar(Math.max(0.01, w.r * w.t));
      w.m.material.opacity = 0.8 * (1 - w.t);
      if (w.t >= 1) { this.root.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); this.waves.splice(i, 1); }
    }

    // Counter lip sinks away when the town opens.
    if (this.lip && game.stage > 0 && this.lip.visible) {
      this.lip.position.y -= dt * 0.8;
      if (this.lip.position.y < -0.5) this.lip.visible = false;
    }

    // Camera: height follows the radius; the town reveal adds a pull-back.
    this.pullBack = Math.max(0, this.pullBack - dt / 3.5);
    const boost = 1 + 1.4 * Math.sin(Math.min(1, this.pullBack) * Math.PI) * (this.pullBack > 0.5 ? 1 : this.pullBack * 2);
    const want = this.cameraHeight(r) * boost;
    const k = 1 - Math.exp(-dt * 3);
    this.camH += (want - this.camH) * k;
    this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 8));
    this.camZ += (h.y - this.camZ) * (1 - Math.exp(-dt * 8));
    const H = this.camH;
    this.camera.position.set(this.camX, H, this.camZ + H * 0.42);
    this.camera.lookAt(this.camX, 0, this.camZ - H * 0.06);
    if (this.sun.castShadow) {
      const s = H * 1.2;
      const sc = this.sun.shadow.camera;
      if (sc.right !== s) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 0.5; sc.far = H * 4 + 20; sc.updateProjectionMatrix(); }
      this.sun.target.position.set(this.camX, 0, this.camZ);
      this.sun.position.set(this.camX - H * 0.5, H * 2 + 6, this.camZ + H * 0.7);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
