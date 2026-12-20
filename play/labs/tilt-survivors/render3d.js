// Tilt Survivors renderer: draws the flat 2D game as a tabletop diorama.
// Blender models load over the code-built fallback meshes.
// Crumbs, embers, kernels and crumb bits are instanced, one draw call per
// kind, and every effect comes from a fixed pool, so a busy screen makes no
// garbage.
import { weaponArt, stamp, mark } from "./weapon-art.js";
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { assetBytes, assetURL, crumbModels, heroModels, tableArt, trayModels } from "./assets.js";

const TS = window.TiltSurvivors;
const { ARENA, CRUMBS, BALANCE, contactRadius } = TS;
const W = ARENA.w, H = ARENA.h;
const MAX_BITS = 360, MAX_EMBERS = 32, MAX_POPS = 48, MAX_CUBES = 120, MAX_TRAIL = 40;
const HERO_TRAIL = 12;
const CAPS = { roll: 220, arrow: 60, sprinkle: 12, biscuit: 40, mini: 90, jelly: 16, flap: 10, kernel: 8, spitter: 8, shot: 80, blob: 20 };

// How things are drawn. Hit circles stay the engine's, so a bigger hero never
// makes a hit less fair. The tuning panel (?feel=1) changes these live.
export const look = { camera: 12, hero: 1.25, boss: 1.2, tray: 1.15, shake: 1 };
// The app keeps the graphics step between sessions.
export const qualityMemory = { step: 0, save: null };
// 0 sharpest, 3 plainest. resize() also caps the total pixels drawn.
const PIXEL_RATIOS = [2, 1.5, 1.14, 1.14];
const GHOST_LIFE = 0.08;
const HERO_LENGTH = 0.8;
// Small corrections, so each hero's body fills its own hit circle: a thin fox,
// a bird whose wings reach past it, and a panda with the largest circle.
const HERO_FIT = { fox: 1.1, waffle: 0.93, panda: 1.07 };

// Engine (x, y) to scene (X, Z): y grows up the screen, so it maps to -Z.
const sx = (x) => x - W / 2;
const sz = (y) => -(y - H / 2);

const COLORS = {
  bg: "#f3dfc4", wall: "#8a5a33", wallTop: "#b57a45",
  roll: "#6e3b1c", arrow: "#f08a24", sprinkle: "#ef5f9c", biscuit: "#b8742f", mini: "#7d4420",
  jelly: "#8e44b8", flap: "#8f5228", kernel: "#d98a1a", spitter: "#6b2f0e", shot: "#f2d36b", blob: "#c56a12",
  champ: "#ffc93c", frozen: "#bfe9ff",
  glaze: "#ffbd19", chili: "#e8412c", soda: "#4fb3f0", vortex: "#e8a33a", freeze: "#7fd3ff", popcorn: "#f7e7a8", shock: "#d9572b",
  warn: "#ee4d3a"
};

// Table looks. Board colours tint the plank texture.
const TABLE_LOOKS = {
  classic: { planks: ["#f0d9b2", "#ead1a6", "#f3ddb9", "#ecd4ab", "#f1dbb4", "#e9cfa3"], wall: "#8a5a33", top: "#b57a45", bg: "#f3dfc4", counter: "#e9cfa9" },
  bistro: { planks: ["#f0d9b2", "#ead1a6", "#f3ddb9", "#ecd4ab", "#f1dbb4", "#e9cfa3"], wall: "#8a5a33", top: "#b57a45", bg: "#f3dfc4", counter: "#e9cfa9" },
  picnic: { check: ["#f6e9d8", "#f3c5b6"], wall: "#a8763f", top: "#c99353", bg: "#d9ecc2", counter: "#9fcf7f" },
  freezer: { planks: ["#eaf6fb", "#e3f1f8", "#eef8fc", "#e6f3f9", "#ecf7fb", "#e1eff6"], wall: "#7d9bb0", top: "#a9c4d4", bg: "#dbeaf2", counter: "#c7dce8" }
};

// A copy of a hero's material that recolours its coloured parts. Whites, greys
// and blacks (eyes, muzzle, paws) keep their own look.
function dyed(material) {
  const m = material.clone();
  const paint = m.userData.paint = { value: new THREE.Color() };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dye = paint;
    shader.fragmentShader = "uniform vec3 dye;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float dyeHi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
      float dyeSat = (dyeHi - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(dyeHi, 0.001);
      diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.35 + 1.1 * dyeHi), 0.85 * smoothstep(0.45, 0.8, dyeSat) * smoothstep(0.02, 0.12, dyeHi));`);
  };
  m.customProgramCacheKey = () => "dyed";
  return m;
}
function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0 }, opts));
}

// Bake fine enamel details once. One quad per tray, even on the lowest quality tier.
function enamel(blue) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const c = canvas.getContext("2d");
  c.translate(96, 96);
  const band = c.createLinearGradient(0, -90, 0, 90);
  band.addColorStop(0, blue ? "#78dfff" : "#8ff7c8");
  band.addColorStop(1, blue ? "#1666b9" : "#07836f");
  for (const [r, w, ink] of [[84, 14, "#263147"], [81, 14, "#fff8dc"], [68, 22, band], [56, 5, "#fff8dc"], [52, 4, "#502f40"]]) {
    c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI); c.strokeStyle = ink; c.lineWidth = w; c.stroke();
  }
  c.fillStyle = "#fff8dc";
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4); c.beginPath();
    c.moveTo(0, 58); c.lineTo(6, 68); c.lineTo(0, 78); c.lineTo(-6, 68); c.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Shallow inlays live below the danger rings. The centre stays transparent.
function tableInlay(table) {
  const canvas = document.createElement("canvas");
  canvas.width = 432; canvas.height = 720;
  const c = canvas.getContext("2d");
  const ice = table === "freezer", picnic = table === "picnic";
  const ink = ice ? "#31618e" : picnic ? "#973654" : "#713611";
  c.strokeStyle = ink;
  for (const x of [0, 432]) for (const y of [0, 720]) {
    c.save(); c.translate(x, y); c.scale(x ? -1 : 1, y ? -1 : 1);
    for (const horizontal of [true, false]) {
      c.save();
      if (!horizontal) c.transform(0, 1, 1, 0, 0, 0);
      const len = horizontal ? 216 : 360;
      const shade = c.createLinearGradient(0, 0, 0, 28);
      shade.addColorStop(0, ink); shade.addColorStop(1, "transparent");
      c.fillStyle = shade; c.globalAlpha = 0.28; c.fillRect(0, 0, len, 28);
      c.globalAlpha = 0.45; c.lineWidth = 1.6;
      c.setLineDash(picnic ? [5, 4] : []);
      c.beginPath(); c.moveTo(14, 45); c.quadraticCurveTo(14, 14, 45, 14);
      c.lineTo(len, 14); c.stroke();
      c.globalAlpha = 0.55; c.strokeStyle = "#fff7d7"; c.translate(0, 2); c.stroke();
      c.restore();
    }
    c.translate(17, 17);
    c.globalAlpha = 0.48; c.fillStyle = ink; c.lineWidth = 1.6;
    for (let i = 0; i < (ice ? 6 : 4); i++) {
      c.rotate(Math.PI / (ice ? 3 : 2));
      c.beginPath();
      if (ice) {
        c.moveTo(0, 0); c.lineTo(0, 10);
        c.moveTo(-3, 7); c.lineTo(0, 4); c.lineTo(3, 7); c.stroke();
      } else {
        c.ellipse(0, 5, 2.5, 5, 0, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Wood planks, a picnic check or freezer frost, drawn once into a canvas.
function boardTexture(look) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 1024;
  const x = c.getContext("2d");
  if (look.check) {
    const n = 8, s = c.width / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { x.fillStyle = look.check[(i + j) % 2]; x.fillRect(i * s, j * s, s, s); }
    x.fillStyle = "rgba(220,120,100,0.18)";
    for (let i = 0; i < n; i++) { x.fillRect(i * s + s * 0.45, 0, s * 0.1, c.height); }
    for (let j = 0; j < n * 2; j++) { x.fillRect(0, j * s + s * 0.45, c.width, s * 0.1); }
  } else {
    const planks = 6, pw = c.width / planks;
    for (let i = 0; i < planks; i++) {
      x.fillStyle = look.planks[i % look.planks.length];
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
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ── heroes ─────────────────────────────────────────────────────────
// Code-built stand-ins for the six canon heroes, each facing +X. `fur` is the
// material an earned paint recolours.
const ball = new THREE.SphereGeometry(1, 20, 14);
function heroBuilder() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, s1 = 1, s2 = 1, s3 = 1) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(s1, s2, s3);
    o.castShadow = true; g.add(o); return o;
  };
  return { g, add };
}
const dark = std("#2b1a10", { roughness: 0.3 });
const HEROES = {
  corgi(fur) {
    // Orange body, white chest, corn-cob earmuffs, popcorn tail.
    const { g, add } = heroBuilder();
    const white = std("#fff4e2"), corn = std("#f6cf3f", { roughness: 0.5 });
    add(ball, fur, -0.05, 0.3, 0, 0.42, 0.28, 0.3);
    add(ball, white, 0.12, 0.25, 0, 0.26, 0.2, 0.22);
    add(ball, fur, 0.36, 0.46, 0, 0.21, 0.19, 0.2);
    add(ball, white, 0.52, 0.42, 0, 0.1, 0.08, 0.1);
    add(ball, dark, 0.61, 0.45, 0, 0.035, 0.03, 0.035);
    add(ball, dark, 0.5, 0.53, 0.09, 0.03, 0.035, 0.03);
    add(ball, dark, 0.5, 0.53, -0.09, 0.03, 0.035, 0.03);
    const ear = new THREE.ConeGeometry(0.08, 0.2, 12);
    add(ear, fur, 0.3, 0.68, 0.11).rotation.x = -0.35;
    add(ear, fur, 0.3, 0.68, -0.11).rotation.x = 0.35;
    const muff = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14);
    add(muff, corn, 0.34, 0.5, 0.2).rotation.x = Math.PI / 2;
    add(muff, corn, 0.34, 0.5, -0.2).rotation.x = Math.PI / 2;
    const tail = new THREE.Group();
    const kernel = new THREE.IcosahedronGeometry(0.07, 0);
    for (const [x, y, z] of [[0, 0, 0], [-0.06, 0.06, 0.04], [-0.05, 0.03, -0.05], [-0.1, 0.1, 0]]) {
      const k = new THREE.Mesh(kernel, white); k.position.set(x, y, z); k.castShadow = true; tail.add(k);
    }
    tail.position.set(-0.46, 0.42, 0); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8);
    const legs = [[0.18, 0.12], [0.18, -0.12], [-0.25, 0.12], [-0.25, -0.12]].map(([x, z]) => add(legGeo, fur, x, 0.08, z));
    return { g, legs, tail };
  },
  ted(fur) {
    // Round brown bear, cream apron, honey lucky button.
    const { g, add } = heroBuilder();
    const apron = std("#f5ead2"), honey = std("#f2b134", { emissive: "#7a4a00", emissiveIntensity: 0.3 }), snout = std("#d9a877");
    add(ball, fur, -0.04, 0.32, 0, 0.36, 0.3, 0.32);
    add(ball, apron, 0.14, 0.3, 0, 0.22, 0.24, 0.26);
    add(ball, honey, 0.3, 0.42, 0.1, 0.045, 0.045, 0.045);
    add(ball, fur, 0.3, 0.56, 0, 0.23, 0.21, 0.22);
    add(ball, snout, 0.48, 0.52, 0, 0.09, 0.07, 0.09);
    add(ball, dark, 0.56, 0.55, 0, 0.035, 0.03, 0.035);
    add(ball, dark, 0.44, 0.62, 0.09, 0.03, 0.035, 0.03);
    add(ball, dark, 0.44, 0.62, -0.09, 0.03, 0.035, 0.03);
    add(ball, fur, 0.24, 0.75, 0.15, 0.08, 0.08, 0.05);
    add(ball, fur, 0.24, 0.75, -0.15, 0.08, 0.08, 0.05);
    const tail = new THREE.Group();
    const t = new THREE.Mesh(ball, fur); t.scale.setScalar(0.07); tail.add(t); tail.position.set(-0.38, 0.32, 0); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8);
    const legs = [[0.14, 0.14], [0.14, -0.14], [-0.2, 0.14], [-0.2, -0.14]].map(([x, z]) => add(legGeo, fur, x, 0.07, z));
    return { g, legs, tail };
  },
  waffle(fur) {
    // Blue jay with golden waffle-grid wings and a crest.
    const { g, add } = heroBuilder();
    const white = std("#f4f7fb"), gold = std("#e8b04a", { roughness: 0.6 }), beak = std("#3a3230");
    add(ball, fur, -0.05, 0.32, 0, 0.36, 0.24, 0.24);
    add(ball, white, 0.12, 0.28, 0, 0.2, 0.17, 0.18);
    add(ball, fur, 0.3, 0.46, 0, 0.18, 0.17, 0.17);
    add(new THREE.ConeGeometry(0.06, 0.16, 10).rotateZ(-Math.PI / 2), beak, 0.5, 0.45, 0);
    add(ball, dark, 0.38, 0.52, 0.09, 0.03, 0.035, 0.03);
    add(ball, dark, 0.38, 0.52, -0.09, 0.03, 0.035, 0.03);
    add(new THREE.ConeGeometry(0.07, 0.2, 8), fur, 0.22, 0.66, 0).rotation.z = 0.6;
    const wingGeo = new THREE.BoxGeometry(0.34, 0.04, 0.2);
    const w1 = add(wingGeo, gold, -0.04, 0.4, 0.24); w1.rotation.x = -0.4;
    const w2 = add(wingGeo, gold, -0.04, 0.4, -0.24); w2.rotation.x = 0.4;
    const tail = new THREE.Group();
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.16), fur); t.castShadow = true; tail.add(t);
    tail.position.set(-0.42, 0.36, 0); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6);
    const legs = [[0.06, 0.08], [0.06, -0.08]].map(([x, z]) => add(legGeo, beak, x, 0.08, z));
    return { g, legs, tail, wings: [w1, w2] };
  },
  panda(fur) {
    // Panda head on a golden pancake-stack body.
    const { g, add } = heroBuilder();
    const white = std("#fbf8f1"), black = std("#1e1a1a", { roughness: 0.5 }), butter = std("#ffe27a");
    const cake = new THREE.CylinderGeometry(0.36, 0.36, 0.1, 22);
    for (let i = 0; i < 3; i++) add(cake, fur, -0.04, 0.08 + i * 0.11, 0);
    add(new THREE.BoxGeometry(0.12, 0.04, 0.12), butter, -0.04, 0.42, 0);
    add(ball, white, 0.26, 0.55, 0, 0.24, 0.22, 0.24);
    add(ball, black, 0.34, 0.6, 0.1, 0.06, 0.07, 0.05);
    add(ball, black, 0.34, 0.6, -0.1, 0.06, 0.07, 0.05);
    add(ball, black, 0.48, 0.54, 0, 0.04, 0.035, 0.04);
    add(ball, black, 0.18, 0.76, 0.16, 0.07, 0.07, 0.05);
    add(ball, black, 0.18, 0.76, -0.16, 0.07, 0.07, 0.05);
    const tail = new THREE.Group(); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8);
    const legs = [[0.18, 0.18], [0.18, -0.18], [-0.24, 0.18], [-0.24, -0.18]].map(([x, z]) => add(legGeo, black, x, 0.05, z));
    return { g, legs, tail };
  },
  pork(fur) {
    // Pink pig with a ukulele whose sound-hole is a pretzel.
    const { g, add } = heroBuilder();
    const snout = std("#f59fb0"), wood = std("#b06a2c"), pretzel = std("#7a3f12");
    add(ball, fur, -0.04, 0.32, 0, 0.4, 0.28, 0.3);
    add(ball, fur, 0.32, 0.44, 0, 0.21, 0.2, 0.21);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 14).rotateZ(Math.PI / 2), snout, 0.52, 0.42, 0);
    add(ball, dark, 0.42, 0.52, 0.09, 0.03, 0.035, 0.03);
    add(ball, dark, 0.42, 0.52, -0.09, 0.03, 0.035, 0.03);
    const ear = new THREE.ConeGeometry(0.07, 0.14, 4);
    add(ear, fur, 0.26, 0.64, 0.12).rotation.x = -0.5;
    add(ear, fur, 0.26, 0.64, -0.12).rotation.x = 0.5;
    const uke = add(ball, wood, -0.1, 0.48, 0.24, 0.16, 0.05, 0.12); uke.rotation.y = 0.3;
    add(new THREE.TorusGeometry(0.04, 0.012, 6, 14).rotateX(Math.PI / 2), pretzel, -0.1, 0.53, 0.24);
    add(new THREE.BoxGeometry(0.26, 0.03, 0.04), wood, 0.12, 0.5, 0.3).rotation.y = 0.3;
    const tail = new THREE.Group();
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12), fur); tail.add(t); tail.position.set(-0.45, 0.38, 0); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8);
    const legs = [[0.18, 0.13], [0.18, -0.13], [-0.24, 0.13], [-0.24, -0.13]].map(([x, z]) => add(legGeo, fur, x, 0.08, z));
    return { g, legs, tail };
  },
  fox(fur) {
    // Red fox, white chest, big tail with a white tip, bagel palette.
    const { g, add } = heroBuilder();
    const white = std("#fff4e8"), bagel = std("#d9a35b");
    add(ball, fur, -0.05, 0.3, 0, 0.38, 0.24, 0.26);
    add(ball, white, 0.12, 0.26, 0, 0.22, 0.17, 0.2);
    add(ball, fur, 0.34, 0.46, 0, 0.19, 0.17, 0.18);
    add(new THREE.ConeGeometry(0.08, 0.2, 10).rotateZ(-Math.PI / 2), white, 0.52, 0.43, 0);
    add(ball, dark, 0.62, 0.43, 0, 0.03, 0.03, 0.03);
    add(ball, dark, 0.44, 0.52, 0.08, 0.03, 0.035, 0.03);
    add(ball, dark, 0.44, 0.52, -0.08, 0.03, 0.035, 0.03);
    const ear = new THREE.ConeGeometry(0.07, 0.22, 4);
    add(ear, fur, 0.3, 0.66, 0.1).rotation.x = -0.3;
    add(ear, fur, 0.3, 0.66, -0.1).rotation.x = 0.3;
    add(new THREE.TorusGeometry(0.07, 0.03, 8, 16).rotateX(Math.PI / 2), bagel, 0.0, 0.48, -0.2);
    const tail = new THREE.Group();
    const t1 = new THREE.Mesh(ball, fur); t1.scale.set(0.24, 0.12, 0.13); t1.position.x = -0.12; t1.castShadow = true; tail.add(t1);
    const t2 = new THREE.Mesh(ball, white); t2.scale.set(0.09, 0.08, 0.09); t2.position.x = -0.33; tail.add(t2);
    tail.position.set(-0.36, 0.34, 0); g.add(tail);
    const legGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8);
    const legs = [[0.18, 0.11], [0.18, -0.11], [-0.24, 0.11], [-0.24, -0.11]].map(([x, z]) => add(legGeo, dark, x, 0.08, z));
    return { g, legs, tail };
  }
};
const HERO_FUR = { corgi: "#e39a4b", ted: "#8a5a3a", waffle: "#3f7fd6", panda: "#e2a94a", pork: "#f4a7b6", fox: "#e2622b" };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.bg);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
    this.layoutCamera = this.camera.clone();
    this.shakeT = 0; this.shakeAmp = 0;
    this.clock = 0;
    this.frameWindow = 0; this.slowFrames = 0;
    this.qualityStep = Math.max(0, Math.min(3, qualityMemory.step | 0));
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, PIXEL_RATIOS[this.qualityStep]);
    this.shakeX = 0; this.shakeY = 0; this.shakeLook = new THREE.Vector3();
    this.lean = 0; this.drawnHeading = Math.PI / 2;
    this.squashAt = -9; this.squash = 0; this.glowAt = -9;
    this.heroX = W / 2; this.heroY = H / 2;
    this.ghosts = Array.from({ length: 32 }, () => ({ at: -9, type: "roll", x: 0, y: 0 }));
    this.ghostNext = 0;
    this.crumbKinds = Object.keys(CAPS);
    this.crumbCounts = {};
    this.crumbColor = new THREE.Color();
    this.championColor = new THREE.Color(COLORS.champ);
    this.frostColor = new THREE.Color(COLORS.frozen);
    this.viewCone = new THREE.Frustum(); this.viewMatrix = new THREE.Matrix4(); this.viewBall = new THREE.Sphere();
    this.pointerRay = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.pointerHit = new THREE.Vector3();
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.color = new THREE.Color();
    this.tmp = new THREE.Object3D();
    this.art = weaponArt();
    this.buildTable();
    this.buildPlayer();
    this.buildCrumbs();
    this.buildTrays();
    this.buildEffects();
    this.buildBosses();
    this.applyQuality();
    this.setTable("classic");
    this.resize();
    this.artReady = this.loadArt();
    this.warmUp();
  }

  async loadArt() {
    const model = new GLTFLoader();
    const textures = new THREE.TextureLoader();
    const jobs = [];
    const add = (file, load, install) => {
      jobs.push(() => load(file).then(install).then(() => file, () => null));
    };
    const glb = async (file) => {
      const { scene } = await model.parseAsync(await assetBytes(file), "");
      scene.traverse((node) => {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      scene.updateMatrixWorld(true);
      return scene;
    };
    const tex = async (file) => {
      const texture = await textures.loadAsync(assetURL(file));
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    };

    this.crumbArt = {};
    this.fxTextures = {};
    this.fxQuad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

    const installInstance = (mesh, scene) => {
      const pieces = [];
      scene.traverse((node) => { if (node.isMesh) pieces.push(node); });
      if (pieces.length !== 1 || Array.isArray(pieces[0].material)) throw new Error("Expected one instanced primitive");
      const [shape] = pieces;
      const geometry = shape.geometry.clone().applyMatrix4(shape.matrixWorld);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.geometry = geometry;
      shape.geometry.dispose();
      mesh.material = shape.material;
      mesh.boundingSphere = null;
    };

    for (const [id, slug] of Object.entries(heroModels)) add(`models/heroes/hero_${slug}.glb`, glb, (scene) => {
      const legs = ["leg_fl", "leg_fr", "leg_bl", "leg_br"].map((name) => scene.getObjectByName(name));
      const tail = scene.getObjectByName("tail");
      if (!tail || legs.some((joint) => !joint)) throw new Error(`Missing ${slug} puppet joints`);
      // Some models are far wider than others, so draw them all the same size.
      const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
      this.heroArt[id] = { g: scene, legs, tail, puppet: true, fit: HERO_LENGTH * (HERO_FIT[id] || 1) / Math.max(size.x, size.z),
        // Each joint turns from the pose it was modelled in.
        joints: Object.fromEntries(["head", "ear_l", "ear_r"].map((name) => scene.getObjectByName(name)).filter(Boolean)
          .map((node) => [node.name, { node, x: node.rotation.x, y: node.rotation.y, z: node.rotation.z }])) };
      this.player.add(scene);
      this.setHero(this.heroId, this.heroPaint);
    });

    for (const [id, { board, model: file, scenery }] of Object.entries(tableArt)) {
      const boardReady = tex(board).then((texture) => {
        this.boardTex[id]?.dispose();
        this.boardTex[id] = texture;
        if (this.tableId === id) {
          this.boardMat.map = texture;
          this.boardMat.needsUpdate = true;
        }
        return texture;
      }, () => null);
      add(file, glb, async (scene) => {
        const texture = await boardReady;
        if (!texture) throw new Error(`Missing ${id} board`);
        const map = texture.clone();
        map.flipY = false;
        map.needsUpdate = true;
        scene.traverse((node) => {
          if (!node.isMesh) return;
          node.castShadow = false;
          for (const material of [].concat(node.material)) {
            if (material.name !== "board") continue;
            material.vertexColors = false;
            material.map = map;
            material.needsUpdate = true;
          }
        });
        this.tableModels[id] = scene;
        this.scene.add(scene);
        this.updateTableArt();
      });
      add(scenery, glb, (scene) => {
        const wide = scene.getObjectByName("wide_scenery");
        const far = scene.getObjectByName("far_landmark");
        const near = scene.getObjectByName("near_landmark");
        if (!scene.getObjectByName("core_scenery") || !wide || !far || !near) throw new Error(`Missing ${id} scenery groups`);
        scene.traverse((node) => {
          node.castShadow = false;
          node.receiveShadow = false;
        });
        this.tableScenery[id] = { scene, wide, far, near, bounds: new THREE.Box3().setFromObject(far) };
        this.scene.add(scene);
        this.updateTableArt();
      });
    }

    for (const id of crumbModels) add(`models/crumbs/crumb_${id}.glb`, glb, (scene) => {
      installInstance(this.inst[id], scene);
      this.crumbArt[id] = true;
    });

    for (const id of trayModels) add(`models/trays/tray_${id}.glb`, glb, (scene) => {
      for (const slot of this.trayPool) {
        const tray = scene.clone();
        tray.visible = false;
        tray.userData.snack = tray.getObjectByName("snack");
        slot.art[id] = tray;
        slot.group.add(tray);
      }
    });

    add("models/pickups/sugar_cube.glb", glb, (scene) => installInstance(this.cubeMesh, scene));
    add("models/pickups/orbit_kernel.glb", glb, (scene) => installInstance(this.pops, scene));
    add("models/pickups/pepper_puff.glb", glb, (scene) => {
      this.puffArt = scene;
      scene.visible = false;
      this.scene.add(scene);
    });

    for (const [kind, boss] of Object.entries(TS.BOSSES)) add(`models/bosses/boss_${kind}.glb`, glb, (scene) => {
      const parts = Array.from({ length: boss.parts }, (_, i) => scene.getObjectByName(`part_${i}`));
      if (parts.some((part) => !part)) throw new Error(`Missing ${kind} breakaway parts`);
      if (kind === "noodle") {
        const strand = scene.getObjectByName("noodle_segment");
        if (!strand) throw new Error("Missing noodle strand");
        installInstance(this.armMesh, strand);
        strand.removeFromParent();
      }
      if (kind === "centipede") {
        for (const segment of this.segMeshes) segment.removeFromParent();
        this.segMeshes = parts.splice(0);
        for (const segment of this.segMeshes) {
          segment.userData.tabletopSegment = true;
          segment.visible = false;
          this.scene.add(segment);
        }
      }
      this.bossModels[kind].grp.removeFromParent();
      scene.visible = false;
      this.scene.add(scene);
      this.bossModels[kind] = { grp: scene, parts };
    });

    for (const id of ["spawn_ring", "dash_line", "freeze_frost", "shockwave_ring", "ember", "soda_droplet"]) {
      add(`art/fx/${id}.webp`, tex, (texture) => {
        this.fxTextures[id] = texture;
        if (id === "spawn_ring") {
          this.rings.geometry.dispose();
          // The original painted ring spans 378 of the 512 master pixels.
          this.rings.geometry = new THREE.PlaneGeometry(2.71, 2.71).rotateX(-Math.PI / 2);
          this.rings.material.map = texture;
          this.rings.material.color.set(0xffffff);
          this.rings.material.needsUpdate = true;
        }
        if (id === "dash_line") {
          texture.repeat.set(0.906, 0.112);
          texture.offset.set(0.047, 0.444);
          for (const line of this.lines) {
            line.material.map = texture;
            line.material.color.set(0xffffff);
            line.material.needsUpdate = true;
          }
        }
        if (id === "ember") {
          this.embers.geometry.dispose();
          this.embers.material.dispose();
          this.embers.geometry = new THREE.PlaneGeometry(0.48, 0.48).rotateX(-Math.PI / 2);
          this.embers.material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
        }
        if (id === "soda_droplet") {
          this.droplets.material.map = texture;
          this.droplets.material.needsUpdate = true;
        }
      });
    }
    const batches = await Promise.all(Array.from({ length: 4 }, async () => {
      const loaded = [];
      while (jobs.length) {
        const file = await jobs.shift()();
        if (file) loaded.push(file);
      }
      return loaded;
    }));
    return batches.flat();
  }

  setEffectDecal(mesh, texture, fallbackGeometry, color) {
    const map = texture || null;
    if (mesh.material.map !== map) {
      mesh.material.map = map;
      mesh.material.needsUpdate = true;
      mesh.geometry = map ? this.fxQuad : fallbackGeometry;
    }
    mesh.material.color.set(map ? 0xffffff : color);
  }

  updateTableArt() {
    const selected = this.tableId === "classic" ? "bistro" : this.tableId;
    for (const [id, model] of Object.entries(this.tableModels)) model.visible = id === selected;
    for (const [id, { scene, wide }] of Object.entries(this.tableScenery)) {
      scene.visible = id === selected;
      wide.visible = this.qualityStep < 3;
    }
    this.counter.visible = !this.tableScenery[selected];
    this.inlay.visible = !!selected && !this.big && this.qualityStep < 3;
    if (this.inlay.visible) this.inlay.material.map = this.inlays[selected] ??= tableInlay(selected);
    this.proceduralTable.visible = !this.tableModels[selected];
    if (this.big) {
      for (const model of Object.values(this.tableModels)) model.visible = false;
      for (const { scene } of Object.values(this.tableScenery)) scene.visible = false;
      this.counter.visible = this.proceduralTable.visible = false;
    }
    this.fitLandmark();
  }

  fitLandmark() {
    const { far, near, wide, bounds } = this.tableScenery[this.tableId === "classic" ? "bistro" : this.tableId] || {};
    if (!far) return;
    // On a phone the wider scenery only shows as a seam behind the score.
    wide.visible = this.qualityStep < 3 && this.viewportWidth / this.viewportHeight > 0.6;
    const hud = document.getElementById("hud").getBoundingClientRect();
    const corner = new THREE.Vector3();
    let top = Infinity;
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          corner.set(x, y, z).project(this.layoutCamera);
          top = Math.min(top, (1 - corner.y) * this.viewportHeight / 2);
        }
      }
    }
    // Preserve the arena framing when a short screen has no room below the HUD.
    far.visible = top >= hud.bottom + 5;
    near.visible = !far.visible;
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
    // Cool edge light separates dark chocolate and fur from the toasted board.
    const rim = new THREE.DirectionalLight("#d3eeff", 0.85);
    rim.position.set(6, 2, -8);
    s.add(rim);
    this.proceduralTable = new THREE.Group();
    s.add(this.proceduralTable);

    this.wallMat = std(COLORS.wall);
    this.boardMat = std("#ffffff", { roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, H), [this.wallMat, this.wallMat, this.boardMat, this.wallMat, this.wallMat, this.wallMat]);
    board.position.y = -0.2;
    board.receiveShadow = true;
    this.proceduralTable.add(board);

    // Raised rim, so it reads as a tray on the counter.
    this.rimMat = std(COLORS.wall, { roughness: 0.6 }); this.capMat = std(COLORS.wallTop, { roughness: 0.5 });
    const t = 0.36, h = 0.5;
    const pieces = [
      [W + 2 * t, t, 0, H / 2 + t / 2], [W + 2 * t, t, 0, -H / 2 - t / 2],
      [t, H, -W / 2 - t / 2, 0], [t, H, W / 2 + t / 2, 0]
    ];
    for (const [w, d, x, z] of pieces) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.rimMat);
      m.position.set(x, h / 2 - 0.2, z); m.castShadow = true; m.receiveShadow = true;
      this.proceduralTable.add(m);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), this.capMat);
      top.position.set(x, h - 0.2 + 0.04, z);
      this.proceduralTable.add(top);
    }
    this.counterMat = std("#e9cfa9", { roughness: 0.9 });
    this.counter = new THREE.Mesh(new THREE.BoxGeometry(W + 30, 0.5, H + 30), this.counterMat);
    this.counter.position.y = -0.66;
    this.counter.receiveShadow = true;
    s.add(this.counter);
    this.inlays = {};
    this.inlay = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.inlay.position.y = 0.01;
    this.inlay.renderOrder = -1;
    s.add(this.inlay);
    this.boardTex = {};
    this.tableModels = {};
    this.tableScenery = {};
  }

  // Classic and Bistro Counter share the wood; Picnic and Freezer have their own.
  setTable(id) {
    const key = TABLE_LOOKS[id] ? id : "classic";
    if (this.tableId === key) return;
    this.tableId = key;
    const look = TABLE_LOOKS[key];
    if (!this.boardTex[key]) this.boardTex[key] = boardTexture(look);
    this.boardMat.map = this.boardTex[key]; this.boardMat.needsUpdate = true;
    this.wallMat.color.set(look.wall); this.rimMat.color.set(look.wall); this.capMat.color.set(look.top);
    this.counterMat.color.set(look.counter);
    this.scene.background.set(look.bg);
    this.updateTableArt();
    if (this.camBase) this.resize();
  }

  buildPlayer() {
    this.player = new THREE.Group();
    this.heroes = {};
    this.heroArt = {};
    for (const id of Object.keys(HEROES)) {
      const fur = std(HERO_FUR[id], { roughness: 0.65 });
      const h = HEROES[id](fur);
      h.fur = fur; h.base = HERO_FUR[id];
      h.g.visible = false;
      this.player.add(h.g);
      this.heroes[id] = h;
    }
    this.setHero("corgi", null);
    // Lucky shield bubble.
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16),
      std("#ffd86b", { transparent: true, opacity: 0.28, emissive: "#ffc93c", emissiveIntensity: 0.4, depthWrite: false }));
    this.shieldMesh.position.y = 0.35;
    this.player.add(this.shieldMesh);
    // A shrinking gold perimeter shows Glaze time without covering the hero.
    this.glazeClock = new THREE.Mesh(new THREE.RingGeometry(0.70, 0.82, 60).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#ffde36" }));
    this.glazeClock.position.y = 0.035;
    this.glazeClock.visible = false;
    this.glazeEdge = new THREE.Mesh(new THREE.RingGeometry(0.665, 0.855, 60).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#65360e" }));
    this.glazeEdge.position.y = 0.032;
    this.glazeEdge.visible = false;
    this.player.add(this.glazeClock, this.glazeEdge);
    // Graze glow ring on the table.
    this.grazeRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 40),
      new THREE.MeshBasicMaterial({ color: "#fff2a8", transparent: true, opacity: 0, depthWrite: false }));
    this.grazeRing.rotation.x = -Math.PI / 2; this.grazeRing.position.y = 0.02;
    this.player.add(this.grazeRing);
    // The hero is drawn larger than its hit circle, so show the real one.
    this.hitRing = new THREE.Mesh(new THREE.RingGeometry(0.80, 1, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthWrite: false }));
    this.hitRing.position.y = 0.025;
    this.player.add(this.hitRing);
    this.footEdge = new THREE.Mesh(new THREE.RingGeometry(1, 1.13, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#44203f", transparent: true, opacity: 0.86, depthWrite: false }));
    this.footEdge.position.y = 0.024;
    this.player.add(this.footEdge);
    // Optional Bistro mastery cosmetic. The hat has no collision geometry.
    this.toque = new THREE.Group();
    const cotton = std("#fff7ea"), band = std("#a33350");
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.1, 14), band);
    this.toque.add(brim);
    const puff = new THREE.SphereGeometry(0.107, 10, 7);
    for (const [x, z] of [[0, 0], [-0.075, 0.05], [0.075, 0.05], [0, -0.075]]) {
      const cap = new THREE.Mesh(puff, cotton);
      cap.position.set(x, x || z ? 0.095 : 0.14, z); this.toque.add(cap);
    }
    this.toque.visible = false; this.player.add(this.toque);
    // One reusable circle for the moving tray path and one stitched gate.
    this.orbitPath = new THREE.Mesh(new THREE.RingGeometry(2.975, 3.025, 80).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#76452b", transparent: true, opacity: 0.4, depthWrite: false }));
    this.orbitPath.position.y = 0.018;
    this.gate = new THREE.Group();
    const stitch = new THREE.BoxGeometry(0.18, 0.02, 0.065);
    const thread = new THREE.MeshBasicMaterial({ color: "#163f57" });
    for (let i = -2; i <= 2; i++) {
      const dash = new THREE.Mesh(stitch, thread);
      dash.position.x = i * 0.3; this.gate.add(dash);
    }
    this.scene.add(this.gate, this.orbitPath);
    // A near miss draws a short streak on the side the crumb passed.
    this.streak = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 20, 1, -0.6, 1.2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff7c9", transparent: true, opacity: 0, depthWrite: false }));
    this.streak.position.y = 0.04;
    this.streakAt = -9;
    this.player.add(this.streak);
    this.scene.add(this.player);
  }

  // Which hero to draw, and an earned paint for its fur (null keeps canon colours).
  setHero(id, paint) {
    this.heroId = id;
    this.heroPaint = paint;
    const h = this.heroArt[id] || this.heroes[id] || this.heroes.corgi;
    for (const k of Object.keys(this.heroes)) this.heroes[k].g.visible = this.heroes[k] === h;
    for (const art of Object.values(this.heroArt)) art.g.visible = h === art;
    if (h.fur) h.fur.color.set(paint || h.base);
    // An earned paint tints the finished art, which keeps its size and detail.
    if (h.puppet) h.g.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.plain) { o.userData.plain = o.material; o.userData.dyed = dyed(o.material); }
      o.material = paint ? o.userData.dyed : o.userData.plain;
      if (paint) o.userData.dyed.userData.paint.value.set(paint);
    });
    this.hero = h;
    this.playerBody = h.g;
    // Turn first, then lean, so the hero rolls along its own body.
    h.g.rotation.order = "YXZ";
    this.legs = h.legs; this.tail = h.tail;
  }

  buildCrumbs() {
    // Each crumb kind is one instanced mesh, coloured per instance so
    // champions show golden crust and frozen crumbs show frost.
    const mk = (geo, count, extra = {}) => {
      const m = new THREE.InstancedMesh(geo, std("#ffffff", Object.assign({ flatShading: true, roughness: 0.8 }, extra)), count);
      m.castShadow = true; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
      return m;
    };
    const R = CRUMBS;
    this.inst = {
      roll: mk(new THREE.IcosahedronGeometry(R.roll.r, 0), CAPS.roll),
      arrow: mk(new THREE.ConeGeometry(R.arrow.r, R.arrow.r * 2.8, 4).rotateZ(-Math.PI / 2), CAPS.arrow, { emissive: "#7a2c00", emissiveIntensity: 0.25 }),
      sprinkle: mk(new THREE.CapsuleGeometry(R.sprinkle.r * 0.6, R.sprinkle.r * 1.7, 4, 10).rotateZ(Math.PI / 2), CAPS.sprinkle, { flatShading: false, roughness: 0.4 }),
      biscuit: mk(new THREE.CylinderGeometry(R.biscuit.r, R.biscuit.r * 0.95, R.biscuit.r * 0.7, 8), CAPS.biscuit),
      mini: mk(new THREE.TetrahedronGeometry(R.mini.r * 1.2, 0), CAPS.mini),
      jelly: mk(new THREE.SphereGeometry(R.jelly.r, 16, 10).scale(1, 0.75, 1), CAPS.jelly, { flatShading: false, roughness: 0.2, transparent: true, opacity: 0.88 }),
      flap: mk(new THREE.CylinderGeometry(R.flap.r, R.flap.r, 0.12, 18), CAPS.flap, { flatShading: false }),
      kernel: mk(new THREE.SphereGeometry(R.kernel.r, 10, 8).scale(1, 0.8, 0.8), CAPS.kernel, { flatShading: false, roughness: 0.35 }),
      spitter: mk(new THREE.ConeGeometry(R.spitter.r, R.spitter.r * 1.6, 7), CAPS.spitter, { flatShading: false, roughness: 0.3 }),
      shot: mk(new THREE.IcosahedronGeometry(R.shot.r * 1.1, 0), CAPS.shot, { emissive: "#6b4a00", emissiveIntensity: 0.2 }),
      blob: mk(new THREE.SphereGeometry(R.blob.r, 10, 8), CAPS.blob, { flatShading: false, roughness: 0.15, emissive: "#5a2a00", emissiveIntensity: 0.25 })
    };
    // Spawn rings: a crumb is harmless while its ring shows.
    const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.72, depthWrite: false });
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.88, 1, 24).rotateX(-Math.PI / 2), ringMat, 260);
    this.rings.count = 0;
    this.scene.add(this.rings);
    // Arrival glow (option): a soft red disc for as long as a new crumb is harmless.
    this.arrivals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.26, depthWrite: false }), 260);
    this.arrivals.count = 0; this.arrivals.frustumCulled = false;
    this.scene.add(this.arrivals);
    // Champion rings: one gold ring per hit a champion still needs.
    this.champRings = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#e0a800", transparent: true, opacity: 0.85, depthWrite: false }), 120);
    this.champRings.count = 0;
    this.scene.add(this.champRings);
    // Warning lines: sprinkle and boss dashes, spitter and Popcorn Machine aims.
    this.lines = [];
    // White chevrons only appear once the dangerous lane has stopped tracking.
    const strip = document.createElement("canvas");
    strip.width = 256; strip.height = 64;
    const ctx = strip.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 64);
    ctx.clearRect(0, 5, 256, 54);
    ctx.lineWidth = 5; ctx.strokeStyle = "#ffffff";
    for (let x = 16; x < 250; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 17); ctx.lineTo(x + 12, 32); ctx.lineTo(x, 47); ctx.stroke();
    }
    const locked = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(strip), transparent: true, opacity: 0.94, depthWrite: false });
    const lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    for (let i = 0; i < 18; i++) {
      const l = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.4, depthWrite: false }));
      l.position.y = 0.02; l.visible = false;
      const marks = new THREE.Mesh(lineGeo, locked);
      marks.position.y = 0.007; marks.renderOrder = 1; l.add(marks);
      this.scene.add(l); this.lines.push(l);
    }
  }

  buildTrays() {
    this.trayPool = [];
    this.enamel = [enamel(false), enamel(true)];
    const rim = new THREE.PlaneGeometry(1.65, 1.65).rotateX(-Math.PI / 2);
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
      },
      freeze: () => {
        // An ice-blue slush cup with a frosty dome.
        const g = new THREE.Group();
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 16), std("#9adcff", { emissive: "#2a8ac0", emissiveIntensity: 0.45, roughness: 0.25 }));
        cup.castShadow = true; g.add(cup);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std("#e8f8ff", { emissive: "#8fd8ff", emissiveIntensity: 0.4, roughness: 0.2 }));
        dome.position.y = 0.13; g.add(dome);
        return g;
      },
      popcorn: () => {
        // A striped bucket heaped with popcorn.
        const g = new THREE.Group();
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.3, 12), std("#e8412c", { emissive: "#7a1408", emissiveIntensity: 0.3 }));
        bucket.castShadow = true; g.add(bucket);
        const pop = std("#fff3cf", { emissive: "#d9b45a", emissiveIntensity: 0.25 });
        const k = new THREE.IcosahedronGeometry(0.07, 0);
        for (const [x, z] of [[0, 0], [0.08, 0.05], [-0.07, 0.06], [0.04, -0.08], [-0.06, -0.05]]) { const m = new THREE.Mesh(k, pop); m.position.set(x, 0.18, z); g.add(m); }
        return g;
      },
      glaze: () => {
        const g = new THREE.Group();
        const gold = std("#ffba0d", { emissive: "#ef7600", emissiveIntensity: 0.45, roughness: 0.22 });
        const icing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.10, 10, 28), gold);
        icing.rotation.x = -Math.PI / 2;
        icing.castShadow = true;
        g.add(icing);
        const sugar = std("#fff5ce"), sprinkle = new THREE.BoxGeometry(0.08, 0.035, 0.035);
        for (let i = 0; i < 7; i++) {
          const a = i * Math.PI * 2 / 7, bit = new THREE.Mesh(sprinkle, sugar);
          bit.position.set(Math.cos(a) * 0.19, 0.1, Math.sin(a) * 0.19);
          bit.rotation.y = a;
          g.add(bit);
        }
        return g;
      },
      shock: () => {
        // A spice jar with a red lid.
        const g = new THREE.Group();
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14), std("#d9572b", { emissive: "#8a2a08", emissiveIntensity: 0.5 }));
        jar.castShadow = true; g.add(jar);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14), std("#5a2a14"));
        lid.position.y = 0.2; g.add(lid);
        return g;
      }
    };
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const p = new THREE.Mesh(plate, plateMat); p.position.y = 0.04; p.castShadow = true; p.receiveShadow = true;
      group.add(p);
      const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.6, depthWrite: false }));
      glow.position.y = 0.015; group.add(glow);
      const halo = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ map: this.enamel[0], transparent: true, depthWrite: false }));
      halo.position.y = 0.018;
      halo.visible = false; group.add(halo);
      const snacks = {};
      for (const k of Object.keys(snack)) { const s = snack[k](); s.position.y = 0.32; s.visible = false; group.add(s); snacks[k] = s; }
      group.visible = false;
      this.scene.add(group);
      this.trayPool.push({ group, glow, halo, snacks, fallbackPlate: p, art: {} });
    }
  }

  buildEffects() {
    // Blast rings (chili, freeze).
    this.blastPool = [];
    this.blastRingGeometry = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(this.blastRingGeometry,
        new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.9, depthWrite: false }));
      ring.position.y = 0.05; ring.visible = false;
      this.scene.add(ring);
      this.blastPool.push(ring);
    }
    // Pulse rings from events: Pop-Pulse, Pepper Puff, beats, shockwaves.
    this.pulses = [];
    this.pulseRingGeometry = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(this.pulseRingGeometry,
        new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false }));
      ring.position.y = 0.06; ring.visible = false;
      this.scene.add(ring);
      this.pulses.push({ ring, t: 1, life: 1, R: 1, x: 0, y: 0 });
    }
    this.embers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), std("#ff7a2a", { emissive: "#ff4a12", emissiveIntensity: 1.2 }), MAX_EMBERS);
    this.embers.count = 0;
    this.scene.add(this.embers);
    // Popcorn kernels from the tray, and the Popcorn Orbit helper.
    this.pops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 0), std("#fff6d8", { emissive: "#e8c060", emissiveIntensity: 0.5 }), MAX_POPS);
    this.pops.count = 0;
    this.scene.add(this.pops);
    // Sugar Cubes.
    this.cubeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), std("#fff7fb", { emissive: "#ff9fd0", emissiveIntensity: 0.35, roughness: 0.4 }), MAX_CUBES);
    this.cubeMesh.count = 0;
    this.scene.add(this.cubeMesh);
    const floorMarks = (radius, color, count) => {
      const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(radius, 12).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, depthWrite: false }), count);
      mesh.count = 0; mesh.frustumCulled = false; this.scene.add(mesh); return mesh;
    };
    this.cubeBases = floorMarks(0.145, "#68205d", MAX_CUBES);
    this.tipBases = floorMarks(0.29, "#732739", 6);
    this.batches = [];
    const batch = (map, n, order = 2) => {
      const mesh = stamp(this.scene, map, n, order);
      this.batches.push(mesh);
      return mesh;
    };
    this.iceMarks = batch(this.art.ice, 260);
    this.thawMarks = batch(this.art.thaw, 260);
    this.sugarMarks = batch(this.art.sugar, MAX_CUBES);
    this.links = Array.from({ length: 18 }, () => ({ left: 0 }));
    this.iceChips = batch(this.art.ice, this.links.length);
    this.highlights = batch(this.art.glint, 12, -1);
    this.brackets = stamp(this.player, this.art.brackets, 0, 6);
    this.brackets.position.y = 0.65;
    this.brackets.material.depthTest = false;
    // Syrup Trail drops.
    this.trailMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#d88a1f", transparent: true, opacity: 0.35, depthWrite: false }), MAX_TRAIL);
    this.trailMesh.count = 0;
    this.scene.add(this.trailMesh);
    // The earned crumb trail: small pale dots, never mistaken for a crumb.
    this.heroTrail = false; this.heroTrailAt = [];
    this.heroTrailMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 10).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, opacity: 0.55, depthWrite: false }), HERO_TRAIL);
    this.heroTrailMesh.count = 0; this.heroTrailMesh.frustumCulled = false;
    this.scene.add(this.heroTrailMesh);
    // Patches: chili hot patches and Jelly Mould sticky patches.
    this.patchPool = [];
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff7a2a", transparent: true, opacity: 0.35, depthWrite: false }));
      d.position.y = 0.012; d.visible = false;
      this.scene.add(d); this.patchPool.push(d);
    }
    // Soda spray: one long beam through the player, front and back.
    // Built along +X from the player, so it can be cut off at the wall.
    const sodaGeo = new THREE.BoxGeometry(1, 0.16, 1).translate(0.5, 0, 0);
    const sodaMat = std("#bfe8ff", { emissive: "#58c0ff", emissiveIntensity: 0.9, transparent: true, opacity: 0.75, depthWrite: false });
    this.soda = [new THREE.Mesh(sodaGeo, sodaMat), new THREE.Mesh(sodaGeo, sodaMat)];
    for (const b of this.soda) { b.visible = false; this.scene.add(b); }
    this.droplets = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.30, 0.30).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 12);
    this.droplets.count = 0;
    this.droplets.frustumCulled = false;
    this.scene.add(this.droplets);
    this.vortexPool = Array.from({ length: 4 }, () => ({
      field: stamp(this.scene, this.art.pull, 0, -3),
      spiral: stamp(this.scene, this.art.ribbons, 0, -2),
      center: stamp(this.scene, this.art.espresso, 0, -1),
      edge: stamp(this.scene, this.art.collapse, 0, -1)
    }));
    // Landing ring for the Jelly Mould.
    this.landRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS.warn, transparent: true, opacity: 0.5, depthWrite: false }));
    this.landRing.position.y = 0.025; this.landRing.visible = false;
    this.scene.add(this.landRing);
    // Crumb bits from kills: instanced, colour per instance.
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09), std("#ffffff", { flatShading: true }), MAX_BITS);
    this.bits.count = 0;
    this.bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BITS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bits.frustumCulled = false;
    this.scene.add(this.bits);
    this.bitState = Array.from({ length: MAX_BITS }, () => ({ live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 0, rot: 0 }));
    this.bitNext = 0;
  }

  // ── bosses ──────────────────────────────────────────────────────
  // One group per boss. Breakable parts are separate meshes hidden as they go.
  buildBosses() {
    const add = (grp, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; grp.add(o); return o; };
    this.bossModels = {};
    const make = (kind, build) => { const grp = new THREE.Group(); grp.visible = false; const parts = build(grp); this.scene.add(grp); this.bossModels[kind] = { grp, parts }; };
    make("donut", (g) => {
      add(g, new THREE.TorusGeometry(0.55, 0.26, 12, 28).rotateX(Math.PI / 2), std("#c98a4b"), 0, 0.3, 0);
      add(g, new THREE.TorusGeometry(0.55, 0.2, 10, 28, Math.PI * 2).rotateX(Math.PI / 2), std("#f48fb8", { roughness: 0.35 }), 0, 0.42, 0);
      const cols = ["#5ec4f0", "#ffe14a", "#7be08a", "#ffffff"];
      return cols.map((c, i) => {
        const part = new THREE.Group();
        const geo = new THREE.CapsuleGeometry(0.035, 0.12, 3, 6).rotateZ(Math.PI / 2);
        for (let k = 0; k < 4; k++) { const a = i * Math.PI / 2 + k * 0.35; const m = add(part, geo, std(c), Math.cos(a) * 0.55, 0.62, Math.sin(a) * 0.55); m.rotation.y = a * 2; }
        g.add(part); return part;
      });
    });
    make("meatball", (g) => {
      add(g, new THREE.IcosahedronGeometry(0.95, 1), std("#7a3a1e", { flatShading: true }), 0, 0.9, 0);
      add(g, ball, std("#2b1a10"), 0.55, 1.3, 0.3).scale.setScalar(0.08);
      add(g, ball, std("#2b1a10"), 0.55, 1.3, -0.3).scale.setScalar(0.08);
      const parts = [];
      const sauce = std("#d6362a", { roughness: 0.3 }), basil = std("#3e9a3a");
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = add(g, i % 2 ? new THREE.SphereGeometry(0.32, 10, 6).scale(1, 0.35, 1) : new THREE.ConeGeometry(0.18, 0.06, 5), i % 2 ? sauce : basil,
          Math.cos(a) * 0.45, 1.65 - (i % 2) * 0.05, Math.sin(a) * 0.45);
        parts.push(p);
      }
      return parts;
    });
    make("centipede", (g) => {
      add(g, new THREE.SphereGeometry(0.48, 16, 10), std("#2a1416", { roughness: 0.35 }), 0, 0.42, 0);
      add(g, ball, std("#ffffff"), 0.32, 0.6, 0.18).scale.setScalar(0.1);
      add(g, ball, std("#ffffff"), 0.32, 0.6, -0.18).scale.setScalar(0.1);
      const ant = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5);
      add(g, ant, std("#c2283a"), 0.3, 0.9, 0.15).rotation.x = -0.5;
      add(g, ant, std("#c2283a"), 0.3, 0.9, -0.15).rotation.x = 0.5;
      this.segMeshes = [];
      const segGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.5, 12);
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(segGeo, std(i % 2 ? "#c2283a" : "#2a1416", { roughness: 0.3 }));
        m.castShadow = true; m.visible = false; this.scene.add(m); this.segMeshes.push(m);
      }
      return [];
    });
    make("noodle", (g) => {
      add(g, new THREE.CylinderGeometry(0.85, 0.6, 0.5, 24, 1, true), std("#ffffff", { side: THREE.DoubleSide }), 0, 0.25, 0);
      add(g, new THREE.TorusGeometry(0.85, 0.05, 6, 28).rotateX(Math.PI / 2), std("#3c78d8"), 0, 0.5, 0);
      add(g, new THREE.TorusKnotGeometry(0.4, 0.09, 64, 8, 3, 4), std("#f2cf5b"), 0, 0.45, 0);
      add(g, ball, std("#7a3a1e"), 0.25, 0.65, 0.2).scale.setScalar(0.13);
      add(g, ball, std("#7a3a1e"), 0.25, 0.65, -0.2).scale.setScalar(0.13);
      this.armMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), std("#f2cf5b"), 24);
      this.armMesh.castShadow = true; this.armMesh.count = 0; this.scene.add(this.armMesh);
      return [];
    });
    make("mould", (g) => {
      const parts = [];
      const cols = ["#e0475f", "#f07a8a", "#d63b55", "#f59aa8"];
      for (let i = 0; i < 4; i++) {
        const r = 0.85 - i * 0.16;
        parts.push(add(g, new THREE.CylinderGeometry(r - 0.06, r, 0.28, 18), std(cols[i], { roughness: 0.15, transparent: true, opacity: 0.9 }), 0, 0.14 + i * 0.28, 0));
      }
      return parts.reverse();
    });
    make("popper", (g) => {
      add(g, new THREE.BoxGeometry(1.4, 0.4, 1.2), std("#d6362a"), 0, 0.2, 0);
      // Open frame on top, so the popcorn inside reads from above.
      for (const [w, d, x, z] of [[1.4, 0.1, 0, 0.55], [1.4, 0.1, 0, -0.55], [0.1, 1.2, 0.65, 0], [0.1, 1.2, -0.65, 0]]) add(g, new THREE.BoxGeometry(w, 0.1, d), std("#d6362a"), x, 1.4, z);
      add(g, new THREE.BoxGeometry(0.7, 0.08, 0.3), std("#ffd23f", { emissive: "#7a5a00", emissiveIntensity: 0.3 }), 0, 1.5, 0);
      const pop = std("#fff3cf");
      const k = new THREE.IcosahedronGeometry(0.1, 0);
      for (let i = 0; i < 26; i++) add(g, k, pop, ((i * 37) % 10) / 10 - 0.5, 0.5 + ((i * 13) % 7) / 10, ((i * 23) % 9) / 9 - 0.45);
      const glass = std("#cfefff", { transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false });
      const parts = [];
      for (const [x, z, ry] of [[0.7, 0, Math.PI / 2], [-0.7, 0, Math.PI / 2], [0, 0.6, 0], [0, -0.6, 0]]) {
        const p = add(g, new THREE.PlaneGeometry(ry ? 1.2 : 1.4, 1.0), glass, x, 0.9, z);
        p.rotation.y = ry; p.castShadow = false; parts.push(p);
      }
      return parts;
    });
  }

  // ── sizing and coordinates ──────────────────────────────────────
  resize() {
    const w = this.viewportWidth = window.innerWidth, h = this.viewportHeight = window.innerHeight;
    const effectiveDpr = Math.max(0.8, Math.min(this.pixelRatio, Math.sqrt(1_450_000 / (w * h))));
    // setPixelRatio reallocates at the old size, so update it only when needed.
    if (this.gl.getPixelRatio() !== effectiveDpr) this.gl.setPixelRatio(effectiveDpr);
    this.gl.setSize(w, h, false);
    this.fitBoard();
  }

  fitBoard() {
    const w = this.viewportWidth, h = this.viewportHeight;
    const css = getComputedStyle(document.documentElement);
    const safe = (side) => parseFloat(css.getPropertyValue(`--safe-${side}`)) || 0;
    const portrait = h > w;
    const edge = portrait ? Math.max(7, w * 0.022) : 12;
    const l = Math.max(edge, safe("left")), r = Math.max(edge, safe("right"));
    const classic = this.tableId === "classic";
    const strip = document.getElementById("hud"), hud = strip.getBoundingClientRect();
    // Reserve the boss bar from the start so the camera never jumps mid-dash.
    const spaceAbove = safe("top") + (classic ? 60 : strip.dataset.bossStage === "yes" ? 106 : portrait ? 76 : 97);
    const top = Math.max(Math.min(h * 0.25, spaceAbove), hud.bottom + 6);
    const bottom = Math.max(8, safe("bottom") + 4);
    const cam = this.camera;
    const viewX = (r - l) / 2, viewY = (bottom - top) / 2;
    cam.setViewOffset(w, h, viewX, viewY, w, h);
    const tilt = THREE.MathUtils.degToRad(portrait ? look.camera : Math.max(10, look.camera));
    this.camLook = new THREE.Vector3(0, 0, 0);
    const corner = new THREE.Vector3();
    const frame = (distance) => {
      cam.position.set(0, Math.cos(tilt) * distance, Math.sin(tilt) * distance);
      cam.lookAt(this.camLook);
      cam.updateMatrixWorld();
    };
    let min = 2, max = 165;
    const margin = portrait ? 0 : 0.36;
    const cornerHeight = portrait ? 0 : 0.5;
    const sides = [-W / 2 - margin, W / 2 + margin];
    const ends = [-H / 2 - margin, H / 2 + margin];
    // Fit the playable surface on phones. The decorative rim can use the gutter.
    for (let i = 0; i < 17; i++) {
      const distance = (min + max) / 2;
      frame(distance);
      let fits = true;
      for (const x of sides) {
        for (const z of ends) {
          corner.set(x, cornerHeight, z).project(cam);
          const px = (corner.x + 1) * w / 2, py = (1 - corner.y) * h / 2;
          fits &&= px >= l && px <= w - r && py >= top && py <= h - bottom;
        }
      }
      if (fits) max = distance; else min = distance;
    }
    frame(max);
    if (portrait) {
      corner.set(0, cornerHeight, ends[0]).project(cam);
      const spareTop = (1 - corner.y) * h / 2 - top;
      const raise = Math.max(0, Math.min(40, spareTop / 2));
      cam.setViewOffset(w, h, viewX, viewY + raise, w, h);
    }
    this.camBase = cam.position.clone();
    this.layoutCamera.copy(cam);
    this.layoutCamera.updateMatrixWorld();
    this.fitLandmark();
  }

  groundAt(x, y) {
    this.pointerNdc.set(2 * x / this.viewportWidth - 1, 1 - 2 * y / this.viewportHeight);
    this.pointerRay.setFromCamera(this.pointerNdc, this.layoutCamera);
    this.pointerRay.ray.intersectPlane(this.ground, this.pointerHit);
    return { x: this.pointerHit.x, y: -this.pointerHit.z };
  }

  project(x, y, lift = 0.6) {
    const v = new THREE.Vector3(sx(x), lift, sz(y)).project(this.camera);
    return { x: (v.x + 1) * this.viewportWidth / 2, y: (1 - v.y) * this.viewportHeight / 2 };
  }

  // ── events from the engine ──────────────────────────────────────
  handle(events, reduceMotion) {
    for (const e of events) {
      if (e.type === "kill" || e.type === "poof") {
        const dx = e.x - this.heroX, dy = e.y - this.heroY, far = Math.hypot(dx, dy) || 1;
        this.burst(e.x, e.y, e.champ ? COLORS.champ : COLORS[e.crumb] || COLORS.roll, e.type === "kill" ? (e.champ ? 14 : 7) : 3, dx / far, dy / far);
        if (e.type === "kill" && !reduceMotion) {
          Object.assign(this.ghosts[this.ghostNext], { at: this.clock, type: e.crumb, x: e.x, y: e.y });
          this.ghostNext = (this.ghostNext + 1) % this.ghosts.length;
        }
      } else if (e.type === "side-wrap" && !reduceMotion) {
        this.burst(e.x, e.y, "#fff2b7", 4, Math.sign(-e.shift), 0);
      } else if (e.type === "tray") {
        this.pulse(e.x, e.y, 1.3, COLORS[e.kind], 0.28);
        this.pickupAt = this.glowAt = this.squashAt = this.clock; this.squash = 0.18;
      }
      else if (e.type === "implode") this.pulse(e.x, e.y, 0.65, "#fff", 0.12, this.art.glint);
      else if (e.type === "shatter") {
        this.burst(e.x, e.y, COLORS.frozen, reduceMotion ? 2 : 6);
        if (!reduceMotion && e.fromX != null) {
          const link = this.links.find(l => l.left <= 0);
          if (link) Object.assign(link, { left: 0.18, x: e.fromX, y: e.fromY, dx: e.x - e.fromX, dy: e.y - e.fromY });
        }
      }
      else if (e.type === "boss-part") this.burst(e.x, e.y, "#ffd86b", 20);
      else if (e.type === "boss-down") {
        this.burst(e.x, e.y, "#ffb347", 40);
        this.pulse(e.x, e.y, 9, "#ffd86b", 0.7);
        this.bossFall = { kind: e.kind, x: e.x, y: e.y, at: this.clock };
      }
      else if (e.type === "kernel-pop") this.burst(e.x, e.y, COLORS.shot, 6);
      else if (e.type === "pulse") this.pulse(e.x, e.y, e.R, "#ffe8a0", 0.35);
      else if (e.type === "puff") {
        this.pulse(e.x, e.y, e.R, "#ff8a5c", 0.3);
        this.lastPuff = { x: e.x, y: e.y, at: this.clock };
      }
      else if (e.type === "hit") {
        this.pulse(e.x, e.y, 1.2, "#752e4b", 0.32);
        this.squashAt = this.clock; this.squash = 0.4;
      }
      else if (e.type === "beat") this.pulse(e.x, e.y, e.R, "#f4a7b6", 0.3);
      else if (e.type === "shock") this.pulse(e.x, e.y, 16, "#ff9a3c", 0.8, this.fxTextures.shockwave_ring);
      else if (e.type === "mould-land") this.pulse(e.x, e.y, 1.4, "#f07a8a", 0.35);
      if (!reduceMotion) {
        if (e.type === "blast" || e.type === "implode" || e.type === "shock" || e.type === "mould-land") this.shake(0.11);
        if (e.type === "hit") this.shake(0.3, e.x - e.fx, e.y - e.fy);
        else if (e.type === "shield") this.shake(0.16);
        else if (e.type === "boss-part") this.shake(0.18);
        else if (e.type === "boss-down") this.shake(0.4);
      }
    }
  }

  // dx, dy point away from the threat. Without them the shake is loose.
  shake(amp, dx = 0, dy = 0) {
    if (this.shakeT > 0 && amp < this.shakeAmp) return;
    const far = Math.hypot(dx, dy);
    this.shakeX = far ? dx / far : 0; this.shakeY = far ? dy / far : 0;
    this.shakeAmp = amp; this.shakeT = 0.3;
  }

  // Heads look into a turn, ears flap with speed, and a hit shakes the head.
  poseHero(g, t, frameDt, pace, reduceMotion) {
    const { head, ear_l: left, ear_r: right } = this.hero.joints || {};
    const p = g.player;
    const turn = THREE.MathUtils.clamp((p.hx * p.vy - p.hy * p.vx) * 0.12, -0.35, 0.35);
    this.headTurn = (this.headTurn || 0) + (turn - (this.headTurn || 0)) * Math.min(1, frameDt * 10);
    if (head) {
      const hurt = reduceMotion ? 0 : Math.max(0, (g.invuln - 1.4) / 0.6);
      head.node.rotation.y = head.y + this.headTurn + Math.sin(t * 34) * 0.35 * hurt;
      head.node.rotation.z = head.z + (reduceMotion ? 0 : Math.sin(t * 3) * 0.02 + Math.sin(t * 18) * 0.025 * pace);
    }
    const flap = reduceMotion ? 0 : Math.sin(t * 18 + 0.8) * 0.11 * pace;
    const perk = reduceMotion ? 0 : 0.36 * Math.sin(Math.min(1, (t - (this.pickupAt ?? -1)) / 0.25) * Math.PI);
    if (left) left.node.rotation.z = left.z + flap + perk;
    if (right) right.node.rotation.z = right.z + flap - perk;

    const age = t - this.streakAt;
    if (g.grazing && g.invuln <= 0 && !reduceMotion && age > 0.45) {
      let near = null, best = Infinity;
      for (const c of g.crumbs) {
        if (c.state !== "live") continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y) - c.r;
        if (d < best) { best = d; near = c; }
      }
      if (near) {
        this.streakAt = t;
        this.streak.rotation.y = Math.atan2(near.y - p.y, near.x - p.x);
      }
    }
    const fade = Math.max(0, 1 - (t - this.streakAt) / 0.22);
    this.streak.visible = fade > 0;
    this.streak.material.opacity = fade * 0.9;
    this.streak.scale.setScalar(p.r + 0.25 + (1 - fade) * 0.2);
  }

  heroGlow() {
    this.glowAt = this.squashAt = this.clock; this.squash = -0.2;
    this.pulse(this.heroX, this.heroY, 1.8, "#ffd86b", 0.45);
  }

  pulse(x, y, R, color, life, texture = null) {
    const p = this.pulses.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a));
    Object.assign(p, { x, y, R, t: 0, life, color, texture });
  }

  burst(x, y, color, n, dx = 0, dy = 0) {
    if (this.qualityStep >= 3) n = Math.ceil(n * 0.65);
    const tint = this.color.set(color).getHex(THREE.LinearSRGBColorSpace);
    for (let i = 0; i < n; i++) {
      const b = this.bitState[this.bitNext];
      this.bitNext = (this.bitNext + 1) % MAX_BITS;
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2.5;
      Object.assign(b, { live: true, x: sx(x), y: 0.25, z: sz(y), vx: Math.cos(a) * s + dx * 2.2, vy: 2 + Math.random() * 2.5, vz: Math.sin(a) * s - dy * 2.2, t: 0, life: 0.45 + Math.random() * 0.25, rot: Math.random() * 6, tint });
    }
  }

  // A warning line from scene point (X, Z) along engine direction (dx, dy).
  line(i, X, Z, dx, dy, len, width, opacity) {
    const l = this.lines[i];
    l.material.color.set(this.colourSafe ? "#aa154b" : COLORS.warn);
    l.visible = true; l.children[0].visible = opacity >= 0.58 && width > 0.5;
    l.position.set(X, 0.02, Z);
    l.rotation.y = Math.atan2(dy, dx);
    l.scale.set(len, 1, width);
    l.material.opacity = this.quietEffects ? Math.max(0.42, opacity) : opacity;
  }

  dashLine(i, x, z, dx, dy, range, radius, opacity) {
    if (this.big) { this.line(i, x, z, dx, dy, range, radius * 2, opacity); return; }
    const edgeX = dx ? (Math.sign(dx) * W / 2 - x) / dx : Infinity;
    const edgeZ = dy ? (Math.sign(dy) * H / 2 + z) / dy : Infinity;
    this.line(i, x, z, dx, dy, Math.max(0, Math.min(range, edgeX, edgeZ)), radius * 2, opacity);
  }

  // ── per-frame drawing ───────────────────────────────────────────
  // opts.alpha (0..1) is how far the clock is between the last two engine
  // steps. Drawing there keeps motion smooth at 30, 60, 90 or 120 frames a
  // second, instead of the hero holding still on frames with no step.
  render(g, frameDt, opts = {}) {
    this.quietEffects = opts.reduceMotion;
    this.clock += frameDt;
    const t = this.clock, o = this.tmp, p = g.player;
    const a = opts.alpha == null ? 1 : opts.alpha;
    const lx = (q) => sx(q.px == null ? q.x : q.px + (q.x - q.px) * a);
    const lz = (q) => sz(q.py == null ? q.y : q.py + (q.y - q.py) * a);

    // Player.
    this.player.position.set(lx(p), 0, lz(p));
    this.heroX = p.x; this.heroY = p.y;
    if (this.big) this.big.update(g, frameDt, t, p.px + (p.x - p.px) * a, p.py + (p.y - p.py) * a, opts.reduceMotion);
    this.footEdge.scale.setScalar(p.r);
    this.hitRing.scale.setScalar(p.r);
    this.colourSafe = !!opts.colourSafe;
    this.orbitPath.visible = !!g.stage?.spin;
    this.gate.visible = !!g.gap;
    if (g.gap) this.gate.position.set(sx(g.gap.x), 0.04, sz(g.gap.y));
    const squash = opts.reduceMotion ? 0 : this.squash * Math.max(0, 1 - (t - this.squashAt) / 0.28);
    const heroSize = look.hero * (this.hero.fit || 1);
    this.playerBody.scale.set(heroSize * (1 + squash * 0.6), heroSize * (1 - squash), heroSize * (1 + squash * 0.6));
    this.hitRing.material.color.set(t - this.glowAt < 0.5 ? "#ffd23f" : "#ffffff");
    const heading = Math.atan2(p.hy, p.hx);
    // Ease the drawn turn every frame, so fast screens see more than the engine's 60 steps.
    const away = Math.atan2(Math.sin(heading - this.drawnHeading), Math.cos(heading - this.drawnHeading));
    this.drawnHeading += away * (1 - Math.exp(-frameDt / 0.04));
    this.playerBody.rotation.y = this.drawnHeading;
    this.toque.visible = !!this.wearHat;
    if (this.toque.visible) {
      this.toque.position.set(0.1 * Math.cos(this.drawnHeading), 0.62, -0.1 * Math.sin(this.drawnHeading));
      this.toque.rotation.y = this.drawnHeading;
    }
    const speed = Math.hypot(p.vx, p.vy);
    const lateral = (-p.ax * p.hy + p.ay * p.hx) / 60;
    // Steering force swings hard from step to step, so the lean follows it slowly.
    this.lean += (THREE.MathUtils.clamp(-lateral, -0.14, 0.14) - this.lean) * (1 - Math.exp(-frameDt / 0.12));
    this.playerBody.rotation.x = this.lean;
    // A small, smooth trot. The old bounce hopped clear of the table and read as skipping.
    this.playerBody.position.y = (0.5 + 0.5 * Math.sin(t * 18)) * 0.009 * Math.min(1, speed / 3);
    if (g.character === "panda" && g.special && g.special.t > 9) this.playerBody.rotation.z = (10 - g.special.t) * Math.PI * 2;
    else this.playerBody.rotation.z = 0;
    const stride = Math.sin(t * 16) * Math.min(1, speed / 2);
    this.legs.forEach((l, i) => {
      const side = i % 2 ? -1 : 1;
      // Belgian-Waffle's front legs are wings, so they flap.
      if (this.hero.puppet && g.character === "waffle" && i < 2) l.rotation.x = side * (stride * 0.45 - 0.1);
      else l.rotation.z = side * stride * 0.6;
    });
    if (this.tail) this.tail.rotation[this.hero.puppet ? "y" : "x"] = Math.sin(t * 20) * 0.4;
    this.poseHero(g, t, frameDt, Math.min(1, speed / 3), opts.reduceMotion);
    if (this.hero.wings) this.hero.wings.forEach((w, i) => { w.rotation.x = (i ? 0.4 : -0.4) + Math.sin(t * 22) * 0.25 * Math.min(1, speed / 3) * (i ? 1 : -1); });
    this.player.visible = true;
    for (const mesh of this.batches) { mesh.visible = false; mesh.count = 0; }
    for (const l of this.links) if (l.left > 0) {
      const u = 1 - l.left / 0.18;
      mark(this.iceChips, sx(l.x + l.dx*u), 0.4, sz(l.y + l.dy*u), 0.12);
      l.left -= frameDt;
    }
    this.brackets.visible = g.glazeFrames > 0 && g.glazeFrames <= 30;
    this.glazeEdge.visible = this.glazeClock.visible = g.glazeFrames > 0;
    if (this.glazeClock.visible) {
      const count = Math.ceil(60 * g.glazeFrames / g.glazeDuration) * 6;
      this.glazeClock.geometry.setDrawRange(0, count);
      this.glazeEdge.geometry.setDrawRange(0, count);
      this.glazeClock.material.color.set(g.glazeFrames <= 30 ? "#fffbee" : "#ffde36");
    }
    this.shieldMesh.visible = g.shield;
    this.shieldMesh.scale.setScalar(1 + Math.sin(t * 4) * 0.03);
    this.grazeRing.material.opacity = g.grazing ? opts.reduceMotion ? 0.65 : 0.55 + Math.sin(t * 20) * 0.2 : Math.max(0, this.grazeRing.material.opacity - frameDt * 3);
    this.grazeRing.scale.setScalar(1 + (g.mult - 1) * 0.08);

    // Crumbs.
    if (this.big) this.viewCone.setFromProjectionMatrix(this.viewMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const counts = this.crumbCounts;
    for (const k of this.crumbKinds) counts[k] = 0;
    let rings = 0, lines = 0, champ = 0;
    const base = this.crumbColor, gold = this.championColor, frost = this.frostColor;
    for (const c of g.crumbs) {
      const m = this.inst[c.type];
      if (!m || counts[c.type] >= CAPS[c.type]) continue;
      // On the big table, skip crumbs off the screen. An aiming crumb's
      // warning line reaches further than its body.
      if (this.big) {
        this.viewBall.center.set(lx(c), 0, lz(c)); this.viewBall.radius = c.mode === "aim" ? 7 : 1.6;
        if (!this.viewCone.intersectsSphere(this.viewBall)) continue;
      }
      const spawning = c.state === "spawn";
      const grow = spawning ? (c.type === "arrow" ? 0.85 : 0.35 + 0.5 * Math.max(0, Math.min(1, c.t / BALANCE.spawnTime))) : 1;
      const lift = this.crumbArt[c.type] && c.type !== "flap" ? 0 : c.type === "flap" ? 0.25 + Math.sin(t * 5 + c.id) * 0.06 : c.type === "biscuit" || c.type === "jelly" ? c.r * 0.7 : c.r;
      o.position.set(lx(c), lift * grow + (spawning && c.type !== "arrow" ? 0.15 * (1 - Math.max(0, c.t) / BALANCE.spawnTime) : 0), lz(c));
      let scale = grow * (c.champ ? 1.2 : 1);
      if (c.type === "kernel" && c.mode === "swell") scale *= 1 + (1 - Math.max(0, c.mt)) * 0.7 + Math.sin(t * 30) * 0.05;
      if (c.type === "jelly") scale *= 1 + Math.sin(t * 6 + c.id) * 0.04;
      o.scale.setScalar(scale);
      if (this.crumbArt[c.type] && (c.type === "roll" || c.type === "mini")) {
        o.rotation.set(0, t * 2 + c.id, 0);
      } else if (c.type === "roll" || c.type === "mini" || c.type === "shot") {
        o.rotation.set(t * 3 + c.id, c.id * 1.7, t * 2.2 + c.id * 0.3);
      } else if (c.type === "biscuit" || c.type === "flap" || c.type === "jelly" || c.type === "blob") {
        o.rotation.set(0, t * (c.type === "flap" ? 2 : 0.6) + c.id, 0);
      } else {
        const dx = c.dx || c.vx, dy = c.dy || c.vy;
        o.rotation.set(0, Math.atan2(dy, dx), 0);
        if ((c.type === "sprinkle" || c.type === "spitter") && c.mode === "aim") o.position.y += Math.abs(Math.sin(t * 30)) * 0.08;
      }
      o.updateMatrix();
      const slot = counts[c.type]++;
      m.setMatrixAt(slot, o.matrix);
      base.set(this.crumbArt[c.type] && !c.champ && c.frozen <= 0 ? 0xffffff : COLORS[c.type]);
      if (c.mode === "aim" && !c.frozen) base.multiplyScalar(1.45);
      if (c.champ) base.lerp(gold, 0.65);
      if (c.frozen > 0) {
        const thaw = Math.min(1, c.frozen * 2);
        base.lerp(frost, 0.5 + 0.45 * thaw);
        mark(c.frozen <= 0.5 ? this.thawMarks : this.iceMarks,
          lx(c), 0.5, lz(c), c.r + 0.14 + 0.04 * thaw);
      }
      else if (c.maxHp > 1 && c.hp < c.maxHp && !c.champ) base.offsetHSL(0, 0, 0.12);
      m.setColorAt(slot, base);
      if (spawning && rings < 260) {
        o.position.set(lx(c), 0.02, lz(c));
        o.scale.setScalar(contactRadius(p.r, c.r)); o.rotation.set(0, 0, 0);
        o.updateMatrix();
        if (opts.arrivalGlow) {
          // Shrinks in the last moment, so the end of the glow means "now it can hurt".
          const left = (c.type === "arrow" ? BALANCE.arrowWarn : BALANCE.spawnTime) - c.t;
          o.scale.multiplyScalar(1.15 * Math.max(0.2, Math.min(1, left / 0.2))); o.position.y = 0.018; o.updateMatrix();
          this.arrivals.setMatrixAt(rings, o.matrix);
          o.position.y = 0.02; o.scale.setScalar(contactRadius(p.r, c.r)); o.updateMatrix();
        }
        this.rings.setMatrixAt(rings++, o.matrix);
      }
      if (c.champ && !spawning) {
        for (let i = 0; i < Math.min(3, c.hp - 1) && champ < 120; i++) {
          o.position.set(lx(c), 0.03, lz(c)); o.rotation.set(0, 0, 0);
          o.scale.setScalar(c.r + 0.12 + i * 0.1); o.updateMatrix();
          this.champRings.setMatrixAt(champ++, o.matrix);
        }
      }
      if ((c.type === "sprinkle" || c.type === "spitter") && c.mode === "aim" && lines < this.lines.length) {
        const lock = c.type === "sprinkle" ? 0.42 : 0.35;
        const opacity = c.mt > lock ? 0.25 : 0.58;
        if (c.type === "sprinkle") this.dashLine(lines++, lx(c), lz(c), c.dx, c.dy, 9.5 * 0.55, contactRadius(p.r, c.r), opacity);
        else this.line(lines++, lx(c), lz(c), c.dx, c.dy, 6, 0.34, opacity);
      }
    }
    // A cleared crumb swells for a moment before its chips take over.
    for (const q of this.ghosts) {
      const e = (t - q.at) / GHOST_LIFE, m = this.inst[q.type];
      if (e >= 1 || !m || counts[q.type] >= CAPS[q.type]) continue;
      o.position.set(sx(q.x), 0.05, sz(q.y)); o.rotation.set(0, 0, 0); o.scale.setScalar(1 + e * 0.5); o.updateMatrix();
      const slot = counts[q.type]++;
      m.setMatrixAt(slot, o.matrix);
      m.setColorAt(slot, base.setRGB(2, 1.9, 1.6));
    }
    for (const k of this.crumbKinds) this.flushInstances(this.inst[k], counts[k]);
    this.flushInstances(this.rings, rings);

    this.flushInstances(this.arrivals, opts.arrivalGlow ? rings : 0);
    this.flushInstances(this.champRings, champ);

    // Bosses.
    this.landRing.visible = false;
    for (const k of Object.keys(this.bossModels)) this.bossModels[k].grp.visible = false;
    for (const s of this.segMeshes) s.visible = false;
    this.armMesh.count = 0; this.tipBases.count = 0;
    for (const b of g.bosses || []) {
      const model = this.bossModels[b.kind];
      if (!model) continue;
      const entering = b.state === "enter";
      model.grp.visible = true;
      model.grp.position.set(lx(b), (b.z || 0) + (entering ? 0.6 * (1 - b.t / 1.6) : 0), lz(b));
      model.grp.scale.setScalar(look.boss * (entering ? 0.5 + 0.5 * (b.t / 1.6) : 1));
      model.parts.forEach((part, i) => { part.visible = i < b.partsLeft; });
      if (b.cd > 0.3) model.grp.scale.multiplyScalar(1.06);
      // A boss crouches and trembles before it strikes, then stretches as it goes.
      const aiming = b.mode === "aim" || (b.kind === "mould" && b.mode === "sit" && b.mt < 0.55);
      const striking = b.mode === "dash" || b.mode === "roll" || b.mode === "air";
      const pose = aiming ? -0.22 : striking ? 0.12 : opts.reduceMotion ? 0 : Math.sin(t * 4) * 0.025;
      model.pose = (model.pose || 0) + (pose - (model.pose || 0)) * Math.min(1, frameDt * 14);
      model.grp.scale.x *= 1 - model.pose * 0.5; model.grp.scale.z *= 1 - model.pose * 0.5; model.grp.scale.y *= 1 + model.pose;
      if (aiming && !opts.reduceMotion) model.grp.position.x += Math.sin(t * 55) * 0.035;
      if (b.kind === "donut") model.grp.rotation.y = -t * 3;
      else if (b.kind === "meatball") model.grp.children[0].rotation.set(-t * 2, 0, t * 1.4);
      else if (b.kind === "centipede") {
        model.grp.rotation.y = -b.a;
        b.segs.forEach((segment, i) => {
          const mesh = this.segMeshes[i], tabletop = mesh.userData.tabletopSegment;
          mesh.visible = !entering;
          mesh.position.set(sx(segment.x), (tabletop ? 0 : 0.3) + Math.abs(Math.sin(t * 6 + i)) * 0.05, sz(segment.y));
          if (tabletop) {
            const ahead = b.segs[i - 1] || b;
            mesh.rotation.set(0, Math.atan2(ahead.y - segment.y, ahead.x - segment.x), 0);
          } else mesh.rotation.set(Math.PI / 2, 0, t + i);
        });
      } else if (b.kind === "noodle") {
        model.grp.rotation.y = -b.rot;
        let n = 0;
        for (const arm of b.arms) if (arm.alive) for (const q of arm.pts) {
          if (n >= 24) break;
          o.position.set(sx(q.x), 0.25, sz(q.y)); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix();
          this.armMesh.setMatrixAt(n++, o.matrix);
          if (q === arm.pts[arm.pts.length - 1] && this.tipBases.count < 6) {
            o.position.y = 0.035; o.updateMatrix(); this.tipBases.setMatrixAt(this.tipBases.count++, o.matrix);
          }
        }
        this.tipBases.instanceMatrix.needsUpdate = true;
        this.armMesh.count = n; this.armMesh.instanceMatrix.needsUpdate = true;
      } else if (b.kind === "mould") {
        model.grp.scale.y *= b.mode === "sit" ? 1 - Math.max(0, 0.3 - b.mt) * 0.4 : 1;
        if (b.mode === "air") { this.landRing.visible = true; this.landRing.position.set(sx(b.tx), 0.025, sz(b.ty)); this.landRing.scale.setScalar(1.1 + Math.sin(t * 20) * 0.08); }
      } else if (b.kind === "popper") model.grp.rotation.y = Math.sin(t * 2) * 0.1;
      // Dash and aim warnings.
      if ((b.kind === "donut" || b.kind === "meatball") && b.mode === "aim" && lines < this.lines.length) {
        this.dashLine(lines++, lx(b), lz(b), b.dx, b.dy, b.kind === "donut" ? 8.5 * 1.4 : 7 * 1.1,
          contactRadius(p.r, b.r), b.mt > 0.45 ? 0.25 : 0.58);
      }
      if (b.kind === "popper" && b.mode === "aim") {
        const n = 5 + Math.min(2, b.parts - b.partsLeft);
        for (let i = 0; i < n && lines < this.lines.length; i++) {
          const ang = b.a + (i - (n - 1) / 2) * 0.22;
          this.line(lines++, lx(b), lz(b), Math.cos(ang), Math.sin(ang), 5, 0.16, b.mt > 0.3 ? 0.18 : 0.4);
        }
      }
    }
    if (this.bossFall && t - this.bossFall.at < 0.65) {
      const fall = this.bossFall, model = this.bossModels[fall.kind];
      const age = (t - fall.at) / 0.65;
      const size = look.boss * (1 - age * 0.38);
      model.grp.visible = true;
      model.grp.position.set(sx(fall.x), 0.01, sz(fall.y));
      model.grp.scale.set(size, opts.reduceMotion ? size * 0.4 : size * (0.65 - age * 0.27), size);
      for (const part of model.parts) part.visible = false;
    }
    for (let i = lines; i < this.lines.length; i++) this.lines[i].visible = false;

    // Trays.
    this.trayPool.forEach((slot, i) => {
      const tr = g.trays[i];
      slot.group.visible = !!tr;
      if (!tr) return;
      slot.group.position.set(sx(tr.x), 0, sz(tr.y));
      const pop = Math.min(1, tr.t / 0.25);
      // Shrinks over its last 2.5 s before it leaves the table.
      const left = tr.life - tr.t;
      const fade = left < 2.5 ? 0.55 + 0.45 * Math.max(0, left) / 2.5 : 1;
      slot.group.scale.setScalar((0.4 + 0.6 * pop) * fade * look.tray);
      const art = slot.art[tr.kind];
      slot.fallbackPlate.visible = !art;
      for (const model of Object.values(slot.art)) model.visible = model === art;
      if (art) {
        const snack = art.userData.snack;
        if (snack) snack.rotation.y = opts.reduceMotion ? 0 : t * 2;
      }
      for (const k of Object.keys(slot.snacks)) {
        const s = slot.snacks[k];
        s.visible = !art && k === tr.kind;
        if (s.visible && !opts.reduceMotion) { s.rotation.y = t * 2; s.position.y = 0.34 + Math.sin(t * 3 + tr.id) * 0.06; }
      }
      slot.glow.material.color.set(COLORS[tr.kind]);
      slot.glow.material.opacity = opts.reduceMotion ? 0.45 : 0.45 + Math.sin(t * 5) * 0.2;
      slot.halo.visible = !!opts.trayHalo || this.colourSafe; slot.glow.visible = !slot.halo.visible;
      slot.halo.material.map = this.enamel[this.colourSafe ? 1 : 0];
    });

    // Weapons.
    if (this.puffArt) {
      const puff = this.lastPuff;
      this.puffArt.visible = !!puff && t - puff.at < 0.22;
      if (this.puffArt.visible) {
        this.puffArt.position.set(sx(puff.x), 0.24, sz(puff.y));
        this.puffArt.scale.setScalar(opts.reduceMotion ? 1 : 1 + (t - puff.at) * 4);
      }
    }
    this.blastPool.forEach((ring, i) => {
      const b = g.blasts[i];
      ring.visible = !!b;
      if (!b) return;
      const frostTexture = b.by === "freeze" ? this.fxTextures.freeze_frost : null;
      this.setEffectDecal(ring, frostTexture, this.blastRingGeometry, b.by === "freeze" ? "#9adcff" : "#ffb347");
      ring.position.set(sx(b.x), 0.05, sz(b.y));
      ring.scale.setScalar(Math.max(0.05, b.r));
      ring.material.opacity = 0.95 * (1 - b.t / b.life);
    });
    for (const pl of this.pulses) {
      pl.t += frameDt;
      const e = pl.t / pl.life;
      pl.ring.visible = e < 1;
      if (e >= 1) continue;
      this.setEffectDecal(pl.ring, pl.texture, this.pulseRingGeometry, pl.color);
      pl.ring.position.set(sx(pl.x), 0.06, sz(pl.y));
      pl.ring.scale.setScalar(Math.max(0.05, pl.R * (pl.texture === this.art.glint ? 1 - e : 1 - (1 - e) * (1 - e))));
      pl.ring.material.opacity = 0.85 * (1 - e);
    }
    let ne = 0;
    for (const e of g.embers) {
      if (ne >= MAX_EMBERS) break;
      o.position.set(lx(e), 0.25, lz(e)); o.rotation.set(this.fxTextures.ember ? 0 : t * 8, t * 6, 0);
      o.scale.setScalar(1 - 0.5 * (e.t / e.life)); o.updateMatrix();
      this.embers.setMatrixAt(ne++, o.matrix);
    }
    this.embers.count = ne; this.embers.instanceMatrix.needsUpdate = true;
    let np = 0;
    for (const k of g.pops || []) {
      if (np >= MAX_POPS) break;
      o.position.set(lx(k), 0.3, lz(k)); o.rotation.set(t * 9, t * 7, 0); o.scale.setScalar(1); o.updateMatrix();
      this.pops.setMatrixAt(np++, o.matrix);
    }
    for (const q of (g.orbit && g.orbit.pts) || []) {
      if (np >= MAX_POPS) break;
      o.position.set(sx(q.x), 0.35, sz(q.y)); o.rotation.set(t * 5, t * 3, 0); o.scale.setScalar(1.15); o.updateMatrix();
      this.pops.setMatrixAt(np++, o.matrix);
    }
    this.pops.count = np; this.pops.instanceMatrix.needsUpdate = true;
    let nc = 0;
    for (const q of g.cubes || []) {
      if (nc >= MAX_CUBES) break;
      if (q.magnet && g.cycloneReady) mark(this.sugarMarks, lx(q), 0.38, lz(q), 0.25);
      const blink = !opts.reduceMotion && q.t > TS.SURVIVORS.cubeLife - 3 && Math.floor(t * 8) % 2 === 0;
      o.position.set(lx(q), 0.16 + Math.sin(t * 4 + q.id) * 0.04, lz(q)); o.rotation.set(0.6, t * 2 + q.id, 0.6);
      o.scale.setScalar(blink ? 0.6 : 1); o.updateMatrix();
      if (g.table === "freezer" || this.colourSafe) {
        o.position.y = 0.03; o.rotation.set(0, 0, 0); o.updateMatrix();
        this.cubeBases.setMatrixAt(nc, o.matrix);
        o.position.y = 0.16 + Math.sin(t * 4 + q.id) * 0.04; o.rotation.set(0.6, t * 2 + q.id, 0.6); o.updateMatrix();
      }
      this.cubeMesh.setMatrixAt(nc++, o.matrix);
    }
    this.cubeBases.count = g.table === "freezer" || this.colourSafe ? nc : 0;
    if (this.cubeBases.count) this.cubeBases.instanceMatrix.needsUpdate = true;
    this.cubeMesh.count = nc; this.cubeMesh.instanceMatrix.needsUpdate = true;
    let nt = 0;
    for (const q of g.trail || []) {
      if (nt >= MAX_TRAIL) break;
      o.position.set(sx(q.x), 0.011, sz(q.y)); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(0.3, 1 - q.t * 0.4)); o.updateMatrix();
      this.trailMesh.setMatrixAt(nt++, o.matrix);
    }
    this.trailMesh.count = nt; this.trailMesh.instanceMatrix.needsUpdate = true;
    const steps = this.heroTrailAt, last = steps[steps.length - 1], hero = g.player;
    if (!this.heroTrail || this.heroTrailRun !== g) { steps.length = 0; this.heroTrailRun = g; }
    if (this.heroTrail) {
      const gap = last ? Math.hypot(hero.x - last.x, hero.y - last.y) : Infinity;
      if (gap > 0.32) { steps.push({ x: hero.x, y: hero.y }); if (steps.length > HERO_TRAIL) steps.shift(); }
      steps.forEach((q, i) => {
        o.position.set(sx(q.x), 0.012, sz(q.y)); o.rotation.set(0, 0, 0); o.scale.setScalar(0.35 + 0.65 * i / HERO_TRAIL); o.updateMatrix();
        this.heroTrailMesh.setMatrixAt(i, o.matrix);
      });
      this.heroTrailMesh.instanceMatrix.needsUpdate = true;
    }
    this.heroTrailMesh.count = steps.length;
    this.patchPool.forEach((d, i) => {
      const q = (g.patches || [])[i];
      d.visible = !!q;
      if (!q) return;
      d.position.set(sx(q.x), 0.012, sz(q.y));
      d.scale.setScalar(q.r * Math.min(1, q.t / 0.2));
      d.material.color.set(q.kind === "fire" ? "#ff7a2a" : "#e0607a");
      d.material.opacity = (q.kind === "fire" ? 0.35 + Math.sin(t * 12) * 0.08 : 0.4) * Math.min(1, (q.life - q.t) / 0.6);
    });
    let droplets = 0;
    if (g.soda) {
      const s = g.soda;
      const fade = Math.min(1, (s.life - s.t) / 0.4, s.t / 0.15);
      this.soda.forEach((b, i) => {
        const dx = i ? -p.hx : p.hx, dy = i ? -p.hy : p.hy;
        // Distance from the player to the wall along this direction.
        const tx = dx > 0 ? (g.arena.w - p.x) / dx : dx < 0 ? -p.x / dx : 1e9;
        const ty = dy > 0 ? (g.arena.h - p.y) / dy : dy < 0 ? -p.y / dy : 1e9;
        const len = Math.min(s.len, tx, ty) * Math.min(1, s.t / 0.15);
        b.visible = len > 0.05;
        b.position.set(lx(p), 0.3, lz(p));
        b.rotation.y = Math.atan2(dy, dx);
        b.scale.set(Math.max(0.05, len), 1, (s.w * 2) * (0.8 + Math.sin(t * 40) * 0.2));
        if (b.visible && this.fxTextures.soda_droplet) {
          for (let j = 0; j < 6; j++) {
            const distance = len * ((t * 2 + j / 6) % 1);
            o.position.set(lx(p) + dx * distance, 0.39, lz(p) - dy * distance);
            o.rotation.set(0, Math.atan2(dy, dx), 0);
            o.scale.setScalar(0.45 + 0.55 * fade);
            o.updateMatrix();
            this.droplets.setMatrixAt(droplets++, o.matrix);
          }
        }
      });
      this.soda[0].material.opacity = 0.75 * fade;
    } else for (const b of this.soda) b.visible = false;
    this.droplets.count = droplets;
    if (droplets) this.droplets.instanceMatrix.needsUpdate = true;
    this.vortexPool.forEach(({ field, spiral, center, edge }, i) => {
      const v = g.vortices[i];
      // Near-coincident centers share their decoration, never their damage contour.
      const merged = v && g.vortices.some((u, j) => j < i && Math.hypot(u.x-v.x, u.y-v.y) < 0.25);
      field.visible = spiral.visible = center.visible = !!v && !merged;
      edge.visible = !!v && v.life - v.t <= 0.45;
      if (!v) return;
      const x = sx(v.x), z = sz(v.y);
      edge.position.set(x, 0.06, z);
      edge.scale.setScalar(v.core / 0.97);
      if (merged) return;
      const closing = Math.min(1, (v.life - v.t) / 0.45);
      const reach = v.R * (opts.reduceMotion ? 1 : Math.min(1, v.t / 0.3, 0.14 + closing));
      field.position.set(x, 0.02, z);
      field.scale.setScalar(v.R);
      field.material.opacity = 0.55;
      spiral.position.set(x, 0.03, z);
      spiral.scale.setScalar(reach);
      spiral.rotation.y = opts.reduceMotion ? 0 : v.t * 1.8;
      spiral.material.opacity = g.vortices.length > 1 ? 0.5 : 0.84;
      center.position.set(x, 0.05, z);
      center.scale.setScalar(0.22 + 0.27 * closing);
      if (opts.reduceMotion || this.qualityStep >= 3) return;
      const n = Math.min(6, Math.floor(12 / g.vortices.length));
      for (let j = 0; j < n; j++) {
        const u = Math.sqrt(1 - (v.t * 0.95 + j / n) % 1);
        const angle = spiral.rotation.y - 7 * u + (j % 2) * Math.PI;
        const r = reach * (0.06 + 0.89 * u * u);
        if (r > 0.45) mark(this.highlights, x + r * Math.cos(angle), 0.06, z - r * Math.sin(angle), 0.11);
      }
    });

    // Keep only moving crumb bits in the instance buffers.
    let bits = 0;
    for (let i = 0; i < MAX_BITS; i++) {
      const b = this.bitState[i];
      if (!b.live) continue;
      b.t += frameDt;
      if (b.t >= b.life) { b.live = false; continue; }
      b.vy -= 14 * frameDt;
      b.x += b.vx * frameDt; b.y += b.vy * frameDt; b.z += b.vz * frameDt;
      if (b.y < 0.05) { b.y = 0.05; b.vy = Math.abs(b.vy) * 0.45; b.vx *= 0.7; b.vz *= 0.7; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rot + b.t * 10, b.rot, 0);
      o.scale.setScalar(1 - b.t / b.life); o.updateMatrix();
      this.bits.setMatrixAt(bits, o.matrix);
      this.bits.setColorAt(bits++, this.color.setHex(b.tint, THREE.LinearSRGBColorSpace));
    }
    this.flushInstances(this.bits, bits);

    // Camera shake.
    const cam = this.camera;
    const bx = this.big ? this.big.x : 0, bz = this.big ? this.big.z : 0;
    cam.position.copy(this.camBase); cam.position.x += bx; cam.position.z += bz;
    if (this.shakeT > 0 && !opts.reduceMotion) {
      this.shakeT -= frameDt;
      const amp = look.shake * this.shakeAmp * Math.max(0, this.shakeT / 0.3);
      const swing = Math.cos((0.3 - this.shakeT) * 42) * amp;
      this.shakeLook.set(-this.shakeX * swing + (Math.random() - 0.5) * amp * 0.5, 0, this.shakeY * swing + (Math.random() - 0.5) * amp * 0.5);
      cam.position.add(this.shakeLook);
      this.shakeLook.add(this.camLook);
      this.shakeLook.x += bx; this.shakeLook.z += bz;
      cam.lookAt(this.shakeLook);
    } else { this.shakeAmp = 0; cam.lookAt(this.camLook.x + bx, this.camLook.y, this.camLook.z + bz); }

    this.gl.render(this.scene, cam);
    if (opts.trackQuality !== false) this.adaptQuality(frameDt);
  }

  flushInstances(mesh, count) {
    mesh.count = count;
    if (!count) return;
    const matrix = mesh.instanceMatrix, color = mesh.instanceColor;
    matrix.clearUpdateRanges(); matrix.addUpdateRange(0, count * 16); matrix.needsUpdate = true;
    if (color) {
      color.clearUpdateRanges(); color.addUpdateRange(0, count * 3); color.needsUpdate = true;
    }
  }

  // Only live gameplay contributes to this window. A single slow frame,
  // backgrounding or a deliberately low-rate menu cannot lower quality.
  adaptQuality(frameDt) {
    if (frameDt <= 0 || this.qualityStep >= 3) return;
    this.frameWindow += frameDt;
    if (frameDt > 0.022) this.slowFrames += frameDt;
    if (this.frameWindow < 2.5) return;
    // Slow for a third of the time reads as lag, even at a fair average.
    const sustained = this.slowFrames >= this.frameWindow * 0.34;
    this.frameWindow = this.slowFrames = 0;
    if (!sustained) return;
    this.qualityStep++;
    this.applyQuality();
    this.updateTableArt();
    qualityMemory.save?.(this.qualityStep);
  }

  // Ready every picture and material before play, so the first boss or tray
  // does not stall the game while the phone prepares it.
  warmUp() {
    this.artReady.finally(() => {
      const pictures = new Set(Object.values(this.fxTextures).filter((p) => p?.image));
      this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.map?.image) pictures.add(m.map); });
      for (const p of pictures) this.gl.initTexture(p);
      this.gl.compile(this.scene, this.camera);
    });
  }

  applyQuality() {
    const step = this.qualityStep;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, PIXEL_RATIOS[step]);
    const size = step < 2 ? 1024 : 512;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.gl.shadowMap.enabled = this.sun.castShadow = step < 3;
    if (this.camBase) this.resize();
  }
}
