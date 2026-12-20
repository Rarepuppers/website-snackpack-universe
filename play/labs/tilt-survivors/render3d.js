// Tilt Survivors renderer: draws the flat 2D game as a tabletop diorama.
// Blender models load over the code-built fallback meshes.
// Crumbs, embers, kernels and crumb bits are instanced, one draw call per
// kind, and every effect comes from a fixed pool, so a busy screen makes no
// garbage.
import { enemyArt } from "./enemy-art.js";
import { warningRange } from "./warning-range.js";
import { weaponArt, stamp, mark, snackMap } from "./weapon-art.js";
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { assetBytes, assetURL, crumbModels, heroModels, tableArt } from "./assets.js";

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
    this.grazeAt = -10;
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
    this.enemy = enemyArt();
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

    add("models/pickups/sugar_cube.glb", glb, (scene) => installInstance(this.cubeMesh, scene));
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

    for (const id of ["spawn_ring", "freeze_frost", "shockwave_ring", "ember", "soda_droplet"]) {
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
    this.shieldMesh = stamp(this.player, this.art.button, 0, 7);
    this.shieldMesh.position.set(0.45, 0.8, -0.46);
    this.shieldMesh.material.depthTest = false;
    this.flip = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.66, 60).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#cb6d26" }));
    this.flip.position.y = 0.18;
    const butter = new THREE.Mesh(new THREE.RingGeometry(0.57, 0.61, 60).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff3ae" }));
    butter.position.y = 0.01;
    this.flip.add(butter);
    this.player.add(this.flip);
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
      const l = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ map: this.enemy.aim, color: COLORS.warn, transparent: true, opacity: 0.4, depthWrite: false }));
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
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const p = new THREE.Mesh(plate, plateMat); p.position.y = 0.04; p.castShadow = true; p.receiveShadow = true;
      group.add(p);
      const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.6, depthWrite: false }));
      glow.position.y = 0.015; group.add(glow);
      const halo = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ map: this.enamel[0], transparent: true, depthWrite: false }));
      halo.position.y = 0.018;
      halo.visible = false; group.add(halo);
      const food = stamp(group, snackMap("chili"), 0, 3);
      food.visible = true;
      food.position.y = 0.22;
      const clock = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.61, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: "#65314b", transparent: true, depthWrite: false }));
      clock.position.y = 0.05; clock.renderOrder = 2; group.add(clock);
      group.visible = false;
      this.scene.add(group);
      const order = stamp(group, this.art.order[0], 0, 4);
      order.position.set(-0.49, 0.27, -0.49);
      order.scale.setScalar(0.22);
      this.trayPool.push({ group, glow, halo, food, clock, order });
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
    this.threats = {};
    for (const [name, count] of Object.entries({ shot:80, blob:24, point:60, launch:12, fuse:8,
      nozzle:8, noodle:24, reverse:1, chute:1, lid:1, float:1,
      crest:128, pip:512, order:6, crack:40, shard:90, dent:16, gloss:16, wing:10,
      entry:2, live:2, jam:1, impact:2, crumb:5, curl:24, icing:4, seal:1 })) {
      this.threats[name] = batch(this.enemy[name], count, name === "noodle" || name === "float" ? -1 : 2);
    }
    this.threats.turn = this.enemy.turn.map(tex => batch(tex, 1, 2));
    this.motion = new WeakMap();
    this.strands = Array.from({length:6}, () => ({at:-10}));
    this.rollAxis = new THREE.Vector3();
    this.recoil = new Map();
    this.orbitTails = batch(this.art.orbit, 4, 0);
    this.beats = batch(this.art.beat, 4, 4);
    this.beatsLeft = batch(this.art.empty, 4, 4);
    this.accents = batch(this.art.glint, 24, 4);
    this.pulling = new WeakMap();
    this.lapStamp = stamp(this.scene, this.art.waffle, 0, 2);
    this.lapAt = this.sewnAt = this.beatAt = -10;
    this.kernels = batch(this.art.kernel, MAX_POPS, 3);
    this.streaks = batch(this.art.streak, MAX_POPS, 1);
    this.drips = batch(this.art.drip, 260);
    this.iceMarks = batch(this.art.ice, 260);
    this.thawMarks = batch(this.art.thaw, 260);
    this.thawDirections = batch(this.enemy.thawDirection, CAPS.arrow + CAPS.shot + CAPS.blob, 3);
    this.sugarMarks = batch(this.art.sugar, MAX_CUBES);
    this.links = Array.from({ length: 18 }, () => ({ left: 0 }));
    this.iceChips = batch(this.art.ice, this.links.length);
    this.highlights = batch(this.art.glint, 12, -1);
    this.brackets = stamp(this.player, this.art.brackets, 0, 6);
    this.brackets.position.y = 0.65;
    this.brackets.material.depthTest = false;
    // Syrup Trail drops.
    this.trailMesh = batch(this.art.syrup, MAX_TRAIL, -1);
    this.trailMesh.material.opacity = 0.73;
    // The earned crumb trail: small pale dots, never mistaken for a crumb.
    this.heroTrail = false; this.heroTrailAt = [];
    this.heroTrailMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 10).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, opacity: 0.55, depthWrite: false }), HERO_TRAIL);
    this.heroTrailMesh.count = 0; this.heroTrailMesh.frustumCulled = false;
    this.scene.add(this.heroTrailMesh);
    // Patches: chili hot patches and Jelly Mould sticky patches.
    this.patchPool = [];
    this.patchDisk = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(this.patchDisk, new THREE.MeshBasicMaterial({ color: "#ff7a2a", transparent: true, opacity: 0.35, depthWrite: false }));
      d.position.y = 0.012; d.visible = false;
      this.scene.add(d); this.patchPool.push(d);
    }
    // Soda spray: one long beam through the player, front and back.
    // Built along +X from the player, so it can be cut off at the wall.
    const sodaGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    const sodaMat = new THREE.MeshBasicMaterial({ map: this.art.soda, transparent: true, depthWrite: false });
    this.soda = [new THREE.Mesh(sodaGeo, sodaMat), new THREE.Mesh(sodaGeo, sodaMat)];
    for (const b of this.soda) { b.visible = false; this.scene.add(b); }
    this.droplets = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.30, 0.30).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this.art.bubble, transparent: true, depthWrite: false }), 12);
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
    this.landRing = stamp(this.scene, this.enemy.landing, 0, 3);
    this.landClock = new THREE.Mesh(new THREE.RingGeometry(0.73, 0.82, 60).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#91253d", transparent: true, depthWrite: false }));
    this.landClock.position.y = 0.01;
    this.landClock.renderOrder = 4;
    this.landRing.add(this.landClock);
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
      if (e.type === "corner") this.corner = {x:e.x, y:e.y, at:this.clock};
      if (e.kind === "noodle" && !reduceMotion && (e.type === "boss-part" || (e.type === "boss-down" && e.tip))) {
        const strand = this.strands.find(q => this.clock-q.at >= 0.3);
        if (strand) Object.assign(strand,{at:this.clock, x:e.centerX ?? e.x, y:e.centerY ?? e.y,
          tx:e.tip?.x ?? e.x, ty:e.tip?.y ?? e.y});
      }
      if (e.type === "boss-hit") this.hitSpot = { x:e.hitX ?? e.x, y:e.hitY ?? e.y, at:this.clock };
      if (e.type === "popper-fire") this.firedAt = this.clock;
      if (e.type === "spit") this.recoil.set(e.id, this.clock);
      const source = e.by || e.source;
      if (source === "shock") this.burst(e.x, e.y, "#ffe477", reduceMotion ? 1 : 3);
      if (e.type === "shield") this.burst(e.x, e.y, "#ffbd2c", reduceMotion ? 2 : 7);
      if (e.type === "shield-up") this.sewnAt = this.clock;
      if (e.type === "beat") this.beatAt = this.clock;
      if (e.type === "lap") {
        this.lapAt = this.clock;
        this.lapStamp.position.set(sx(e.x) - 0.55, 0.46, sz(e.y) - 0.48);
      }
      if (!reduceMotion && (source === "soda" || source === "popcorn" || source === "vortex")) {
        this.burst(e.x, e.y, source === "soda" ? "#95edff" : "#fff3b8", 2);
      }
      if (e.type === "kill" || e.type === "poof") {
        const dx = e.x - this.heroX, dy = e.y - this.heroY, far = Math.hypot(dx, dy) || 1;
        this.burst(e.x, e.y, e.crumb === "blob" ? "#60223a" : e.champ ? COLORS.champ : COLORS[e.crumb] || COLORS.roll, e.type === "kill" ? (e.champ ? 14 : 7) : 3, dx / far, dy / far);
        if (e.type === "kill" && e.crumb !== "arrow" && e.crumb !== "mini" && !reduceMotion) {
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
      else if (e.type === "boss-part") {
        const crumbs = e.kind === "meatball";
        this.burst(e.x,e.y,crumbs ? "#da873f" : e.kind === "donut" ? "#ff76b2" : "#ffd86b",
          reduceMotion ? 2 : crumbs ? 4 : e.kind === "donut" ? 2 : 7);
      }
      else if (e.type === "boss-down") {
        const tint = { donut:"#ff9fc1", meatball:"#bd753a", centipede:"#a33365",
          noodle:"#ffe294", mould:"#ee88ab", popper:"#ffc55b" };
        this.burst(e.x,e.y,tint[e.kind],reduceMotion ? 2 : 10);
        this.bossFall = { kind: e.kind, x: e.x, y: e.y, at: this.clock };
      }
      else if (e.type === "kernel-pop") this.burst(e.x, e.y, COLORS.shot, 6);
      else if (e.type === "pulse") this.pulse(e.x, e.y, e.R, "#ffe8a0", 0.35, this.art.push);
      else if (e.type === "puff") {
        this.pulse(e.x, e.y, e.R, "#ff8a5c", 0.3, this.art.puff);
        this.lastPuff = { x: e.x, y: e.y, at: this.clock };
      }
      else if (e.type === "hit") {
        this.pulse(e.x, e.y, 1.2, "#752e4b", 0.32);
        this.squashAt = this.clock; this.squash = 0.4;
      }
      else if (e.type === "beat") this.pulse(e.x, e.y, e.R, "#f4a7b6", 0.3, this.art.music);
      else if (e.type === "shock") this.pulse(e.x, e.y, 16, "#ff9a3c", 0.58, this.fxTextures.shockwave_ring);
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

  warning(g, i, source, dx, dy, reach, width, locked, boss = false) {
    const l = this.lines[i];
    const len = warningRange(g, source, dx, dy, reach, boss);
    const ice = source.frozen > 0, held = source.frozen > 0.5;
    const wide = width > 0.5;
    l.visible = len > 0 && !!(dx || dy);
    l.children[0].visible = wide && locked && !held;
    l.material.map = held ? this.enemy.aim : wide ? (locked ? this.enemy.charge : this.enemy.tracking)
      : (locked ? this.enemy.lock : this.enemy.aim);
    l.material.color.set(ice ? "#187097" : this.colourSafe ? "#9c1349" : wide ? COLORS.warn : "#ba2637");
    l.position.set(sx(source.x), 0.024, sz(source.y));
    l.rotation.y = Math.atan2(dy, dx);
    l.scale.set(len, 1, held ? 0.22 : width);
    l.material.opacity = held ? 0.54 : ice ? 0.62 : wide ? (locked ? 0.53 : 0.29) : (locked ? 0.94 : 0.65);
  }

  // ── per-frame drawing ───────────────────────────────────────────
  // opts.alpha (0..1) is how far the clock is between the last two engine
  // steps. Drawing there keeps motion smooth at 30, 60, 90 or 120 frames a
  // second, instead of the hero holding still on frames with no step.
  render(g, frameDt, opts = {}) {
    if (this.effectRun !== g) {
      this.effectRun = g;
      this.bossFall = this.corner = this.hitSpot = null;
      for (const strand of this.strands) strand.at = -10;
      this.firedAt = -10;
      this.recoil.clear();
      this.lapAt = this.beatAt = this.sewnAt = this.grazeAt = -10;
      this.lastPuff = null;
      this.wasGrazing = false;
      for (const l of this.links) l.left = 0;
      for (const pulse of this.pulses) pulse.t = pulse.life;
    }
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
    this.flip.visible = g.character === "panda" && g.special?.t > 9;
    if (this.flip.visible) {
      const count = Math.ceil(60 * (g.special.t - 9)) * 6;
      this.flip.geometry.setDrawRange(0, count);
      this.flip.children[0].geometry.setDrawRange(0, count);
    }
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
    this.shieldMesh.scale.setScalar(0.225);
    if (g.shield && t - this.sewnAt < 0.35)
      mark(this.accents, lx(p)+0.55, 0.88, lz(p)-0.55, 0.15);
    this.lapStamp.visible = g.character === "waffle" && t - this.lapAt < 0.48;
    this.lapStamp.scale.setScalar(0.26);
    if (this.lapStamp.visible) this.lapStamp.material.opacity = Math.min(1, (0.48 - t + this.lapAt)*5);
    if (g.character === "pork" && g.mode === "survivors") {
      const filled = t - this.beatAt < 0.28 ? 4 : g.beat;
      for (let j = 0; j < 4; j++) mark(j < filled ? this.beats : this.beatsLeft,
        lx(p) + (j - 1.5)*0.21, 0.64, lz(p)+0.63, 0.095);
    }
    if (g.grazing && g.cards?.graze && !this.wasGrazing) this.grazeAt = t;
    this.wasGrazing = g.grazing;
    if (t - this.grazeAt < 0.2) mark(this.accents, lx(p)-0.5, 0.5, lz(p), 0.13);
    this.grazeRing.material.opacity = g.grazing ? opts.reduceMotion ? 0.65 : 0.55 + Math.sin(t * 20) * 0.2 : Math.max(0, this.grazeRing.material.opacity - frameDt * 3);
    this.grazeRing.scale.setScalar(1 + (g.mult - 1) * 0.08);

    // Crumbs.
    if (this.big) this.viewCone.setFromProjectionMatrix(this.viewMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const counts = this.crumbCounts;
    for (const k of this.crumbKinds) counts[k] = 0;
    let rings = 0, lines = 0;
    const fx = this.threats;
    if (this.corner && t-this.corner.at < 0.55) {
      const {x,y} = this.corner;
      const a = Math.atan2(p.y-y,p.x-x);
      mark(fx.launch,sx(x)+Math.cos(a),0.33,sz(y)-Math.sin(a),0.25,a);
    }
    for (const [id, start] of this.recoil) if (t - start > 0.18) this.recoil.delete(id);
    // Allocate boss warnings first so a volley always has all of its rays.
    for (const b of g.bosses || []) if (b.mode === "aim") {
      if (b.kind === "popper") {
        const n = 5 + Math.min(2, b.parts - b.partsLeft);
        for (let i = 0; i < n && lines < this.lines.length; i++) {
          const angle = b.a + (i - (n-1)/2)*0.22;
          this.warning(g, lines++, b, Math.cos(angle), Math.sin(angle), 5.6, 0.19, b.mt <= b.lockTime, true);
        }
      } else if (lines < this.lines.length && (b.kind === "donut" || b.kind === "meatball")) {
        this.warning(g, lines++, b, b.dx, b.dy, b.kind === "donut" ? 11.9 : 7.7,
          contactRadius(p.r,b.r)*2, b.mt <= 0.45, true);
      }
    }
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
      const still = opts.reduceMotion || c.frozen > 0;
      const dir = Math.atan2(c.dy, c.dx);
      const speed = Math.hypot(c.vx, c.vy);
      const travel = speed > 0.01 ? Math.atan2(c.vy,c.vx) : 0;
      let motion = this.motion.get(c);
      if (!motion || motion.id !== c.id) {
        motion = { id:c.id, angle:travel, roll:c.id, bank:0, mode:c.mode };
        this.motion.set(c,motion);
      }
      if (motion.mode === "dash" && c.mode === "wander") motion.recover = t;
      motion.mode = c.mode;
      const delta = Math.sin((travel-motion.angle)/2);
      if (!still && frameDt > 0) {
        motion.bank = Math.min(1, motion.bank*Math.exp(-frameDt*9) + Math.abs(delta));
        motion.angle = travel;
      } else if (opts.reduceMotion && !(c.frozen > 0)) motion.angle = travel;
      const grow = spawning ? (c.type === "arrow" ? 0.85 : 0.35 + 0.5 * Math.max(0, Math.min(1, c.t / BALANCE.spawnTime))) : 1;
      const lift = this.crumbArt[c.type] && c.type !== "flap" ? 0 : c.type === "flap" ? 0.25 + (still ? 0 : Math.sin(t * 5 + c.id) * 0.04) : c.type === "biscuit" || c.type === "jelly" ? c.r * 0.7 : c.r;
      o.position.set(lx(c), lift * grow + (spawning && c.type !== "arrow" ? 0.15 * (1 - Math.max(0, c.t) / BALANCE.spawnTime) : 0), lz(c));
      let scale = grow * (c.champ ? 1.2 : 1);
      if (c.type === "kernel" && c.mode === "swell") scale *= 1 + (1 - Math.max(0, c.mt)) * 0.7 + (still ? 0 : Math.sin(t * 30) * 0.05);

      o.scale.setScalar(scale);
      if (c.type === "roll") {
        if (!still && !spawning) motion.roll += frameDt * speed / c.r * 0.43;
        const formed = c.mode === "line" || c.mode === "ring";
        if (formed && !still && !spawning && c.t < 0.18)
          o.scale.z *= 1-0.1*Math.sin(Math.PI*c.t/0.18);
        if (c.leader && c.mode === "spiral" && !spawning && c.t < 0.7 && !c.frozen)
          mark(fx.launch,lx(c)+Math.cos(travel)*0.46,0.26,lz(c)-Math.sin(travel)*0.46,0.18,travel);
        o.rotation.set(0, motion.roll, still ? 0 : motion.bank*0.16);
      } else if (c.type === "biscuit" || c.type === "flap" || c.type === "jelly") {
        o.rotation.set(0, c.type === "biscuit" ? c.id : motion.angle, 0);
      } else {
        const dx = c.dx || c.vx, dy = c.dy || c.vy;
        o.rotation.set(0, Math.atan2(dy, dx), 0);
        if (c.type === "sprinkle" || c.type === "spitter") o.rotation.y = dir;
      }
      if (c.type === "biscuit" && c.hp < c.maxHp)
        mark(fx.crack,lx(c),0.44,lz(c),c.r,c.id);
      if (c.type === "mini") {
        // Reveal the three real fragments from their parent's split point.
        const kick = !still && spawning && c.splitAngle != null
          ? 0.31*Math.max(0,(BALANCE.spawnTime-c.t)/BALANCE.miniWarn) : 0;
        const a = c.splitAngle ?? motion.angle;
        mark(fx.shard,lx(c)-Math.cos(a)*kick,0.21,lz(c)+Math.sin(a)*kick,0.21*grow,a);
      }
      if (c.type === "jelly") {
        const squeeze = still ? 0 : Math.max(motion.bank*0.14, (c.cd || 0)*0.75);
        o.scale.x *= 1-squeeze; o.scale.z *= 1+squeeze*0.5;
        mark(fx.gloss,lx(c),0.61,lz(c)+0.13,c.r*grow*0.83,motion.angle);
        if (c.hp < c.maxHp) mark(fx.dent,lx(c),0.62,lz(c)+0.13,c.r*grow,motion.angle);
      }
      if (c.type === "flap") {
        o.rotation.x = still ? 0 : 0.43*motion.bank;
        mark(fx.wing,lx(c),0.51,lz(c),c.r*grow,motion.angle);
      }
      const flat = c.type === "shot" || c.type === "blob" || c.type === "arrow";
      if (flat) {
        const arrow = c.type === "arrow";
        // A top-down silhouette avoids the edge-on frame of the spinning GLB.
        mark(arrow ? fx.point : fx[c.type], lx(c), 0.26, lz(c),
          arrow ? 0.29*grow : c.r+0.045, arrow ? dir : travel);
        if (arrow && spawning && c.leader) mark(fx.launch, lx(c)+0.49*c.dx, 0.28, lz(c)-0.49*c.dy, 0.23, dir);
        if (!still && !spawning && speed > 0.1 && (!arrow || c.t < 0.14)) {
          mark(this.streaks, lx(c)-Math.cos(travel)*0.24, 0.12, lz(c)+Math.sin(travel)*0.24, 0.085, travel, 0.12);
        }
      } else if (c.type === "sprinkle" && !still) {
        if (c.mode === "aim") o.scale.x *= 1-0.22*Math.min(1,(0.9-c.mt)/0.48);
        if (c.mode === "dash" && speed > 0.1) {
          o.scale.x *= 1.13;
          mark(this.streaks,lx(c)-0.42*c.dx,0.14,lz(c)+0.42*c.dy,0.17,dir,0.27);
        }
        if (c.mode === "wander") {
          o.rotation.y = travel;
          if (t-motion.recover < 0.16) o.rotation.z = 0.23*(1-(t-motion.recover)/0.16);
        }
      } else if (c.type === "kernel" && c.mode === "swell") {
        mark(fx.fuse,lx(c),0.68,lz(c),c.r*scale+0.18);
      } else if (c.type === "spitter" && !spawning) {
        const angle = c.mode === "aim" ? dir : Math.atan2(p.y-c.y,p.x-c.x);
        const recoil = still ? 0 : Math.max(0, 0.18-t+(this.recoil.get(c.id) ?? -1));
        mark(fx.nozzle,lx(c)+(c.r-recoil)*Math.cos(angle),0.44,lz(c)-(c.r-recoil)*Math.sin(angle),0.15,angle);
        if (c.mode === "aim") mark(fx.blob,lx(c)+(c.r+0.16)*c.dx,0.46,lz(c)-(c.r+0.16)*c.dy,
          0.06+0.085*Math.min(1,(0.8-c.mt)/0.45),dir);
      }
      if (!flat && c.type !== "mini") {
        o.updateMatrix();
        const slot = counts[c.type]++;
        m.setMatrixAt(slot, o.matrix);
        base.set(this.crumbArt[c.type] && !c.champ && c.frozen <= 0 ? 0xffffff : COLORS[c.type]);
        if (c.mode === "aim" && !c.frozen) base.multiplyScalar(1.45);
        if (c.champ) base.lerp(gold, 0.65);
        if (c.frozen > 0) base.lerp(frost, 0.5 + 0.45 * Math.min(1,c.frozen*2));
        else if (c.maxHp > 1 && c.hp < c.maxHp && !c.champ) base.offsetHSL(0, 0, 0.12);
        m.setColorAt(slot, base);
      }
      if (!c.frozen && (c.foam > 0 || c.slow < 1))
        mark(this.drips, lx(c) + c.r * 0.8, 0.52, lz(c) + c.r * 0.7, 0.15);
      if (c.frozen > 0) {
        const thaw = Math.min(1, c.frozen * 2);
        const radius = c.r + 0.14 + 0.04 * thaw;
        mark(c.frozen <= 0.5 ? this.thawMarks : this.iceMarks, lx(c), 0.5, lz(c), radius);
        // Static even in Reduced Motion. No invented heading for a stopped shot.
        if (flat && !spawning && c.frozen <= 0.5 && speed > 0.01) {
          const offset = (radius + 0.095) / speed;
          mark(this.thawDirections, lx(c)+c.vx*offset, 0.52, lz(c)-c.vy*offset, 0.175, travel);
        }
      }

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
        const y = lz(c)-c.r-0.09;
        mark(fx.crest,lx(c),0.56,y,0.195);
        const extra = c.hp-1;
        for (let i=0;i<extra;i++) mark(fx.pip,lx(c)+(i-(extra-1)/2)*0.16,0.56,lz(c)+c.r+0.11,0.081);
        if (c.pack) mark(fx.order,lx(c)+c.r,0.56,y,0.18);
      }
      if ((c.type === "sprinkle" || c.type === "spitter") && c.mode === "aim" && lines < this.lines.length) {
        const lock = c.type === "sprinkle" ? 0.42 : 0.35;
        const dash = c.type === "sprinkle";
        this.warning(g, lines++, c, c.dx, c.dy, dash ? 9.5*0.55 : 6,
          dash ? contactRadius(p.r,c.r)*2 : 0.25, c.mt <= lock);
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


    // Bosses.
    this.landRing.visible = false;
    if (this.hitSpot && t-this.hitSpot.at < 0.18)
      mark(fx.impact,sx(this.hitSpot.x),2.1,sz(this.hitSpot.y)+0.36,0.29);
    for (const k of Object.keys(this.bossModels)) this.bossModels[k].grp.visible = false;
    for (const s of this.segMeshes) s.visible = false;
    this.armMesh.count = 0; this.tipBases.count = 0;
    for (const b of g.bosses || []) {
      const model = this.bossModels[b.kind];
      if (!model || b.state === "dead") continue;
      const entering = b.state === "enter";
      if (model.owner !== b) {
        model.owner = b; model.pose = model.spin = 0; model.mode = ""; model.settle = -1;
        model.grp.rotation.set(0,0,0);
        if (b.kind === "meatball") model.grp.children[0].rotation.set(0,0,0);
      }
      if (entering) mark(fx.entry,lx(b),0.045,lz(b),b.r+0.34);
      else if (b.t < 0.25) mark(fx.live,lx(b),0.045,lz(b),b.r+0.29);
      const distance = Math.hypot(b.x-b.px,b.y-b.py);
      const moving = !opts.reduceMotion && !entering && distance > 0 && distance < 0.4;
      const step = moving ? distance * Math.min(4,frameDt*60) : 0;
      model.grp.visible = true;
      model.grp.position.set(lx(b), (b.z || 0) + (entering ? 0.6 * (1 - b.t / 1.6) : 0), lz(b));
      model.grp.scale.setScalar(look.boss * (entering ? 0.5 + 0.5 * (b.t / 1.6) : 1));
      model.parts.forEach((part, i) => { part.visible = i < b.partsLeft; });
      if (b.cd > 0.3 && !opts.reduceMotion) model.grp.scale.multiplyScalar(1.06);
      // A boss crouches and trembles before it strikes, then stretches as it goes.
      const aiming = b.mode === "aim" || (b.kind === "mould" && b.mode === "sit" && b.mt < 0.55);
      const striking = b.mode === "dash" || b.mode === "roll" || b.mode === "air";
      const pose = opts.reduceMotion ? 0 : aiming ? -0.22 : striking ? 0.12 : Math.sin(t * 4) * 0.025;
      model.pose = (model.pose || 0) + (pose - (model.pose || 0)) * Math.min(1, frameDt * 14);
      model.grp.scale.x *= 1 - model.pose * 0.5; model.grp.scale.z *= 1 - model.pose * 0.5; model.grp.scale.y *= 1 + model.pose;
      const charge = b.kind === "donut" || b.kind === "meatball";
      if (charge && aiming && !opts.reduceMotion) {
        model.grp.rotation.x = -b.dy*0.12;
        model.grp.rotation.z = -b.dx*0.12;
      } else {
        model.grp.rotation.x = 0;
        model.grp.rotation.z = 0;
      }
      if (b.kind === "donut") {
        model.spin -= step/0.82;
        if (aiming && !opts.reduceMotion) model.spin = Math.atan2(b.dy,b.dx);
        model.grp.rotation.y = model.spin;
        if (b.mode === "back" && !opts.reduceMotion) model.grp.rotation.x = 0.17;
        mark(fx.jam,lx(b),0.035,lz(b),0.48);
      } else if (b.kind === "meatball") {
        if (model.mode === "roll" && !striking) model.settle = t;
        if (step > 0) {
          this.rollAxis.set(b.py-b.y,0,b.px-b.x).normalize();
          model.grp.children[0].rotateOnWorldAxis(this.rollAxis,step/b.r);
        }
        if (!opts.reduceMotion && t-model.settle < 0.22)
          model.grp.scale.y *= 1-0.15*Math.sin((t-model.settle)*Math.PI/0.22);
        for (let i=b.partsLeft;i<b.parts;i++) {
          const a=i*2*Math.PI/b.parts;
          mark(fx.crumb,lx(b)+Math.cos(a)*0.75,1.98,lz(b)+Math.sin(a)*0.75+0.31,0.205,a);
        }
      }
      else if (b.kind === "centipede") {
        // The head and each braid follow the same table-to-world convention.
        model.grp.rotation.y = b.a;
        if (!opts.reduceMotion) model.grp.rotation.x = Math.sin(b.t*5)*0.07;
        b.segs.forEach((segment, i) => {
          const mesh = this.segMeshes[i], tabletop = mesh.userData.tabletopSegment;
          mesh.visible = !entering;
          mesh.position.set(sx(segment.x), (tabletop ? 0 : 0.3) + (opts.reduceMotion ? 0 : Math.abs(Math.sin(t * 6 + i)) * 0.05), sz(segment.y));
          if (tabletop) {
            const ahead = b.segs[i-1] || b, behind = b.segs[i+1] || segment;
            mesh.rotation.set(0, Math.atan2(ahead.y-behind.y, ahead.x-behind.x), 0);
          } else mesh.rotation.set(Math.PI / 2, 0, opts.reduceMotion ? i : t+i);
        });
      } else if (b.kind === "noodle") {
        model.grp.rotation.y = 0; // Keep the bowl face upright while the arms rotate.
        const reversal = b.t % 8 > 7.4;
        const sense = (Math.floor(b.t/8)%2 ? -1 : 1) * (reversal ? -1 : 1);
        if (!entering) {
          mark(fx.turn[sense > 0 ? 1 : 0],lx(b),1.6,lz(b),1.17);
          if (reversal) mark(fx.reverse,lx(b),1.65,lz(b)+0.18,0.57);
        }
        let n = 0;
        for (const arm of b.arms) if (arm.alive) for (const q of arm.pts) {
          if (n >= 24) break;
          mark(fx.noodle,sx(q.x),0.042,sz(q.y),0.28);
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
        if (b.mode === "air") {
          this.landRing.visible = true;
          this.landRing.position.set(sx(b.tx), 0.08, sz(b.ty));
          this.landRing.scale.setScalar(contactRadius(p.r,b.r)/0.93);
          this.landClock.geometry.setDrawRange(0, Math.ceil(60*b.mt/0.95)*6);
          mark(fx.float,lx(b),0.03,lz(b),0.92);
          mark(fx.float,lx(b),b.z+1.8,lz(b),0.91);
        } else if (b.t > 1.6 && !opts.reduceMotion) {
          const since = Math.max(0.7,1.6-(b.parts-b.partsLeft)*0.25)-b.mt;
          if (since >= 0 && since < 0.32) model.grp.scale.y *= 1-0.18*Math.cos(since*23)*(1-since/0.32);
        }
      } else if (b.kind === "popper" && !entering) {
        const kick = opts.reduceMotion ? 0 : Math.max(0,1-(t-this.firedAt)/0.24);
        const rattle = !opts.reduceMotion && b.mode === "aim" && b.mt > b.lockTime ? Math.sin(b.mt*28)*0.05 : 0;
        const angle = b.mode === "aim" || kick ? b.a : Math.atan2(p.y-b.y,p.x-b.x);
        const reach = 0.74-kick*0.18;
        mark(fx.chute,lx(b)+Math.cos(angle)*reach,2.25,lz(b)+0.4-Math.sin(angle)*reach,0.34,angle,0.39);
        mark(fx.lid,lx(b),2.3,lz(b)+0.4,0.55*(1-kick*0.42),rattle);
        model.grp.rotation.y = 0;
      }
      model.mode = b.mode;
    }
    // Decorative pale curls have no hostile edge and never feed collision.
    if (!opts.reduceMotion) for (const q of this.strands) {
      const u = (t-q.at)/0.3;
      if (u >= 1) continue;
      for (let j=1; j<=4; j++) {
        const f = j*0.25*(1-u);
        mark(fx.curl,sx(q.x+(q.tx-q.x)*f),0.24,sz(q.y+(q.ty-q.y)*f),0.19*(1-u),u*4);
      }
    }
    if (this.bossFall && t-this.bossFall.at < 0.65) {
      const fall = this.bossFall, model = this.bossModels[fall.kind];
      const u = (t-fall.at)/0.65, x = sx(fall.x), z = sz(fall.y);
      const size = look.boss * (opts.reduceMotion ? 0.62 : 1-u*u);
      model.grp.visible = !opts.reduceMotion || u < 0.32;
      model.grp.position.set(x,0.01,z);
      model.grp.rotation.set(0,model.spin || 0,0);
      model.grp.scale.set(size,size*(0.66-0.45*u),size);
      for (const part of model.parts) part.visible = false;
      if (!opts.reduceMotion) switch (fall.kind) {
        case "donut":
          for (let i=0; i<4; i++) {
            const a = i*Math.PI/2+0.7;
            mark(fx.icing,x+Math.cos(a)*u*0.95,0.35,z+Math.sin(a)*u*0.95,0.87*(1-u),0.7-a);
          }
          break;
        case "meatball":
          model.grp.scale.y *= 0.55+0.45*Math.exp(-6*u)*Math.cos(12*u);
          model.grp.rotation.z = 0.32*u;
          break;
        case "centipede":
          model.grp.rotation.y = (model.owner?.a || 0)+u*2.1;
          model.grp.position.x += 0.23*Math.sin(u*Math.PI);
          break;
        case "noodle":
          model.grp.rotation.y = u*1.4;
          break;
        case "mould":
          model.grp.scale.y *= (1-u)**2;
          model.grp.scale.x *= 1+0.28*Math.sin(u*Math.PI);
          break;
        case "popper":
          mark(fx.seal,x,1.5*(1-u),z+0.24*(1-u),size*0.49);
          break;
      }
    }
    for (let i = lines; i < this.lines.length; i++) this.lines[i].visible = false;

    // Trays.
    this.trayPool.forEach((slot, i) => {
      const tr = g.trays[i];
      slot.group.visible = !!tr;
      if (!tr) return;
      slot.group.position.set(sx(tr.x), 0, sz(tr.y));
      const pop = Math.min(1, tr.t / 0.25);
      const left = tr.life - tr.t;
      slot.group.scale.setScalar((opts.reduceMotion ? 1 : 0.4 + 0.6 * pop) * look.tray);
      slot.food.material.map = snackMap(tr.kind);
      slot.order.visible = g.mode === "survivors" && g.character === "fox" && tr.order != null;
      if (slot.order.visible) {
        let earlier = 0;
        for (const other of g.trays) if (other.order < tr.order) earlier++;
        slot.order.material.map = this.art.order[Math.min(3, earlier)];
      }
      slot.food.rotation.y = opts.reduceMotion ? 0 : Math.sin(t * 2 + (tr.id || 0)) * 0.12;
      slot.food.scale.setScalar(0.43);
      if (g.cards?.radar && tr.t < 0.5) mark(this.accents, sx(tr.x)+0.5, 0.4, sz(tr.y)-0.5, 0.19);
      slot.clock.visible = left < 2.5;
      slot.clock.geometry.setDrawRange(0, Math.ceil(48 * Math.max(0, left) / 2.5) * 6);
      slot.glow.material.color.set(COLORS[tr.kind]);
      slot.glow.material.opacity = opts.reduceMotion ? 0.45 : 0.45 + Math.sin(t * 5) * 0.2;
      slot.halo.visible = !!opts.trayHalo || this.colourSafe;
      slot.glow.visible = !slot.halo.visible;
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
      const frostTexture = b.by === "freeze" ? this.fxTextures.freeze_frost : this.art.chili;
      this.setEffectDecal(ring, frostTexture, this.blastRingGeometry, b.by === "freeze" ? "#9adcff" : "#ffb347");
      ring.position.set(sx(b.x), 0.05, sz(b.y));
      ring.scale.setScalar(Math.max(0.05, b.r));
      ring.material.opacity = 0.95 * (1 - b.t / b.life);
    });
    for (const pl of this.pulses) {
      const e = pl.t / pl.life;
      if (e < 1) pl.t += frameDt;
      pl.ring.visible = e < 1;
      if (e >= 1) continue;
      this.setEffectDecal(pl.ring, pl.texture, this.pulseRingGeometry, pl.color);
      pl.ring.position.set(sx(pl.x), 0.06, sz(pl.y));
      pl.ring.scale.setScalar(Math.max(0.05, pl.R * (opts.reduceMotion ? 1 : pl.texture === this.art.glint ? 1 - e : 1 - (1 - e) * (1 - e))));
      pl.ring.material.opacity = 0.85 * (1 - e);
    }
    let ne = 0;
    for (const e of g.embers) {
      if (ne >= MAX_EMBERS) break;
      o.position.set(lx(e), 0.25, lz(e)); o.rotation.set(this.fxTextures.ember || opts.reduceMotion ? 0 : t * 8, Math.atan2(e.vy, e.vx), 0);
      o.scale.setScalar(1.1 - 0.35 * (e.t / e.life)); o.updateMatrix();
      this.embers.setMatrixAt(ne++, o.matrix);
    }
    this.embers.count = ne; this.embers.instanceMatrix.needsUpdate = true;
    for (const k of g.pops || []) {
      const angle = Math.atan2(k.vy, k.vx);
      mark(this.kernels, lx(k), 0.41, lz(k), 0.19);
      if (!opts.reduceMotion) mark(this.streaks, lx(k) - Math.cos(angle)*0.23, 0.24,
        lz(k) + Math.sin(angle)*0.23, 0.15, angle, 0.22);
    }
    for (const q of g.orbit?.pts || []) {
      mark(this.kernels, sx(q.x), 0.41, sz(q.y), 0.21);
      if (!opts.reduceMotion) mark(this.orbitTails, sx(p.x), 0.1, sz(p.y), 1.05/0.9,
        Math.atan2(q.y-p.y, q.x-p.x));
    }
    let nc = 0;
    for (const q of g.cubes || []) {
      if (nc >= MAX_CUBES) break;
      if (q.magnet && g.cycloneReady) mark(this.sugarMarks, lx(q), 0.38, lz(q), 0.25);
      if (g.cards?.magnet && !q.magnet) {
        const dist = Math.hypot(p.x-q.x, p.y-q.y);
        if (dist < TS.SURVIVORS.magnet0 + 0.9*g.cards.magnet) {
          if (!this.pulling.has(q)) this.pulling.set(q, t);
          if (dist && t - this.pulling.get(q) < 0.18)
            mark(this.accents, lx(q)+0.17*(p.x-q.x)/dist, 0.36, lz(q)-0.17*(p.y-q.y)/dist, 0.1);
        } else this.pulling.delete(q);
      }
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
    const trailRank = (g.cards?.syrup || 0) + (g.character === "waffle" ? 1 : 0);
    const trailLife = 1.4 + 0.7 * Math.min(2, trailRank - 1);
    for (const q of g.trail || []) {
      mark(this.trailMesh, sx(q.x), 0.018, sz(q.y), 0.36 * (1 - 0.75 * q.t / trailLife));
    }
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
      const fire = q.kind === "fire";
      d.scale.setScalar(q.r);
      this.setEffectDecal(d, fire ? this.art.fire : this.enemy.sticky, this.patchDisk, "#e0607a");
      d.material.opacity = fire ? (opts.reduceMotion ? 0.9 : 0.88 + Math.sin(t * 10) * 0.1)
        : 0.55 + 0.45 * Math.min(1, (q.life - q.t) / 0.6);
    });
    let droplets = 0;
    if (g.soda) {
      const s = g.soda;
      const fade = Math.min(1, (s.life - s.t) / 0.25);
      this.soda[0].material.map = s.float ? this.art.float : this.art.soda;
      this.soda.forEach((b, i) => {
        const dx = i ? -p.hx : p.hx, dy = i ? -p.hy : p.hy;
        // Distance from the player to the wall along this direction.
        const tx = dx > 0 ? (g.arena.w - p.x) / dx : dx < 0 ? -p.x / dx : 1e9;
        const ty = dy > 0 ? (g.arena.h - p.y) / dy : dy < 0 ? -p.y / dy : 1e9;
        const gap = p.r + 0.1;
        const len = Math.min(s.len, tx, ty) - gap;
        b.visible = len > 0.05;
        b.position.set(lx(p) + dx*gap, 0.1, lz(p) - dy*gap);
        b.rotation.y = Math.atan2(dy, dx);
        b.scale.set(Math.max(0.05, len), 1, s.w * 2);
        if (len > 0.4) {
          for (let j = 0; j < 6; j++) {
            const distance = gap + 0.13 + (len - 0.26) * (((opts.reduceMotion ? 0 : s.t * 1.65) + j / 6) % 1);
            o.position.set(lx(p) + dx * distance, 0.39, lz(p) - dy * distance);
            o.rotation.set(0, Math.atan2(dy, dx), 0);
            o.scale.setScalar(0.45 + 0.55 * fade);
            o.updateMatrix();
            this.droplets.setMatrixAt(droplets++, o.matrix);
          }
        }
      });
      this.soda[0].material.opacity = 0.62 + 0.24 * fade;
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
