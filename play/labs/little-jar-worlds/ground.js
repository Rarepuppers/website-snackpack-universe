import {shadeFloor} from "./contact.js";
// Little Jar Worlds: the poured ground inside the jar.
// A grid of columns, each a stack of layers [{m, h}]. Pouring adds to the top
// layer, then sand slumps to its angle of repose. Every operation is
// deterministic, so replaying the same log rebuilds the same ground exactly.
// Drawn as: a polar top surface (vertex colours), a strata band on the inside
// of the glass (a small texture: material per height bin and angle), and moss
// shells added by the scene.
import * as THREE from "./vendor/three.module.min.js";
import { PROP_UNIFORMS } from "./props.js";

export const MATERIALS = {
  sand:    { name: "Sand",    color: "#e6c98f", alt: "#d4b273", repose: 0.55, grain: 0.10 },
  pebbles: { name: "Pebbles", color: "#9a958c", alt: "#6f6a62", repose: 0.80, grain: 0.45 },
  soil:    { name: "Soil",    color: "#6a4530", alt: "#4e3121", repose: 0.85, grain: 0.18 },
  moss:    { name: "Moss",    color: "#6f9e3e", alt: "#4f7f2c", repose: 1.10, grain: 0.20 },
  mud: {name:"Pond mud", color:"#53413b", alt:"#332927", repose:.42,grain:.08},
  gravel:{name:"Gravel",color:"#b29d83",alt:"#756955",repose:.71,grain:.55},
  charcoal:{name:"Charcoal",color:"#433b42",alt:"#241f24",repose:.95,grain:.48},
  duff:{name:"Leaf litter",color:"#a16c36",alt:"#78452e",repose:1.05,grain:.37},
  volcanic:{name:"Lava soil",color:"#763733",alt:"#482626",repose:.85,grain:.41},
  peat:{name:"Peat",color:"#49312b",alt:"#342522",repose:.64,grain:.11},
  compost:{name:"Compost",color:"#795339",alt:"#493320",repose:.79,grain:.22},
  clay: {name:"Red clay", color:"#be6241", alt:"#963f32", repose:.92,grain:.26},
};
export const MAT_IDS = Object.keys(MATERIALS);

export let R = 0.94;        // inner radius of the ground
export const FLOOR = 0.06;    // top of the glass base
export const HMAX = 1.05;     // tallest the ground can get
let N = 56;                 // grid cells per side
let DX = (2 * R) / N;
// Only one simulation is active. Switch profiles before allocating or
// replaying the corresponding grid. Shelf thumbnails use saved samples.
export function configureFloor(wide){
  R=.94*(wide?1.3:1);
  N=wide?72:56;
  DX=2*R/N;
}
const RINGS = 22, SECTORS = 80;
const WALL_W = 128, WALL_H = 160;
const MAT_INDEX = { sand: 0, pebbles: 1, soil: 2, moss: 3, mud:2, clay:2, gravel:1, charcoal:1, duff:2, volcanic:1, peat:2, compost:2 };
// shared noise for ground shaders
const NOISE_GLSL = `
  float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
  vec2 gcell(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; float id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(gh(i+g), gh(i+g+7.3)); float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; id = gh(i+g+3.1); } else if (d < d2) d2 = d; }
    return vec2(d2 - d1, id); }`;
export const GROUND_U = { uFloor: { value: 0 }, uWet: { value: 0 } };

function hash(i) { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }

function mergeParts(list) {
  const geos = list.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); return n; });
  let total = 0; for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}

export class Ground {
  constructor() {
    this.radius=R;
    this.inside = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -R + (i + 0.5) * DX, z = -R + (j + 0.5) * DX;
      this.inside[j * N + i] = Math.hypot(x, z) <= R + DX * 0.3 ? 1 : 0;
    }
    this.reset();
    this.buildMeshes();
  }

  reset() {
    this.cols = Array.from({ length: N * N }, () => []);
    this.H = new Float32Array(N * N);
    this.dirty = true;
  }

  // ---------- data ----------
  cell(x, z) {
    const i = Math.min(N - 1, Math.max(0, Math.floor((x + R) / DX)));
    const j = Math.min(N - 1, Math.max(0, Math.floor((z + R) / DX)));
    return j * N + i;
  }
  top(c) { const s = this.cols[c]; return s.length ? s[s.length - 1].m : null; }
  add(c, m, h) {
    if (h <= 0) return;
    const s = this.cols[c];
    const room = HMAX - this.H[c];
    if (room <= 0) return;
    h = Math.min(h, room);
    if (s.length && s[s.length - 1].m === m) s[s.length - 1].h += h; else s.push({ m, h });
    this.H[c] += h;
  }
  take(c, h) { // remove up to h from the top layer; returns [material, amount]
    const s = this.cols[c];
    if (!s.length) return [null, 0];
    const t = s[s.length - 1], q = Math.min(h, t.h);
    t.h -= q; this.H[c] -= q;
    if (t.h <= 1e-5) { this.H[c] -= t.h; s.pop(); }
    return [t.m, q];
  }

  // One pour tick at (x, z). m: a material, "smooth" or "scoop".
  pour(x, z, m, amount = 1) {
    const sigma = m === "smooth" ? 0.2 : m === "moss" ? 0.15 : 0.11;
    const ci = Math.floor((x + R) / DX), cj = Math.floor((z + R) / DX);
    const rad = Math.ceil((sigma * 2.2) / DX);
    const i0 = Math.max(0, ci - rad), i1 = Math.min(N - 1, ci + rad);
    const j0 = Math.max(0, cj - rad), j1 = Math.min(N - 1, cj + rad);
    if (m === "smooth") { this.relax(i0, i1, j0, j1, 0.12, 4); this.dirty = true; return; }
    const rate = (m === "moss" ? 0.005 : 0.009) * amount;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * N + i;
      if (!this.inside[c]) continue;
      const cx = -R + (i + 0.5) * DX - x, cz = -R + (j + 0.5) * DX - z;
      const w = Math.exp(-(cx * cx + cz * cz) / (2 * sigma * sigma));
      if (w < 0.02) continue;
      if (m === "scoop") this.take(c, rate * 1.2 * w);
      else this.add(c, m, rate * w);
    }
    this.relax(Math.max(0, i0 - 3), Math.min(N - 1, i1 + 3), Math.max(0, j0 - 3), Math.min(N - 1, j1 + 3), 1, 3);
    this.dirty = true;
  }

  // Move material downhill wherever a slope is steeper than the top layer's
  // angle of repose (scaled by `soft`; small = flatten).
  relax(i0, i1, j0, j1, soft, iters) {
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let it = 0; it < iters; it++) {
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const c = j * N + i;
        if (!this.inside[c] || !this.cols[c].length) continue;
        const m = this.top(c);
        const lim = MATERIALS[m].repose * DX * soft;
        for (const [di, dj] of nb) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
          const n = nj * N + ni;
          if (!this.inside[n]) continue;
          const d = this.H[c] - this.H[n];
          if (d > lim) {
            const [tm, q] = this.take(c, (d - lim) * 0.25);
            if (tm) this.add(n, tm, q);
            if (!this.cols[c].length) break;
          }
        }
      }
    }
  }

  heightAt(x, z) {
    const fx = (x + R) / DX - 0.5, fz = (z + R) / DX - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const h = (a, b) => {
      a = Math.min(N - 1, Math.max(0, a)); b = Math.min(N - 1, Math.max(0, b));
      const c = b * N + a;
      return this.inside[c] ? this.H[c] : this.H[this.cell(x * 0.97, z * 0.97)];
    };
    const v = h(i, j) * (1 - tx) * (1 - tz) + h(i + 1, j) * tx * (1 - tz) + h(i, j + 1) * (1 - tx) * tz + h(i + 1, j + 1) * tx * tz;
    return FLOOR + v;
  }
  normalAt(x, z, out = new THREE.Vector3()) {
    const e = DX;
    return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
  }
  topMaterialAt(x, z) { return this.top(this.cell(x, z)); }
  // Share of the inside cells whose top layer is moss.
  coverage(m) {
    let n = 0, k = 0;
    for (let c = 0; c < N * N; c++) if (this.inside[c]) { n++; if (this.top(c) === m) k++; }
    return k / n;
  }
  maxHeight() { let h = 0; for (let c = 0; c < N * N; c++) h = Math.max(h, this.H[c]); return h; }

  // ---------- meshes ----------
  buildMeshes() {
    // Top surface: a centre vertex plus RINGS rings of SECTORS vertices.
    const count = 1 + RINGS * SECTORS;
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), moss = new Float32Array(count), mats = new Float32Array(count * 4);
    const idx = [];
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SECTORS; s++) {
      const a = 1 + r * SECTORS + s, b = 1 + r * SECTORS + ((s + 1) % SECTORS);
      if (r === 0) { idx.push(0, b, a); continue; }
      const a0 = 1 + (r - 1) * SECTORS + s, b0 = 1 + (r - 1) * SECTORS + ((s + 1) % SECTORS);
      idx.push(a0, b0, a, b0, b, a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("moss", new THREE.BufferAttribute(moss, 1));
    g.setAttribute("silt",new THREE.BufferAttribute(new Float32Array(count),1));
    g.setAttribute("mats", new THREE.BufferAttribute(mats, 4));
    g.setIndex(idx);
    this.surfaceGeo = g;
    // Share the live vertex buffers but submit only triangles touching moss.
    const shells=this.mossGeo=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes))shells.setAttribute(name,attr);
    shells.setIndex(new THREE.BufferAttribute(new Uint16Array(idx.length),1));
    shells.setDrawRange(0,0);
    this.shells=[];
    const sm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    // Surface detail by material: sand sparkles in the sun, pebbles read as
    // little stones, soil has crumbs, and everything but moss darkens in rain.
    sm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, PROP_UNIFORMS, GROUND_U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float silt; varying float vSilt; attribute vec4 mats; varying vec4 vMats; varying vec3 vGw;")
        .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSilt=silt; vMats = mats; vGw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vMats; varying vec3 vGw; varying float vSilt; uniform float uSeason; uniform float uFloor; uniform float uWet; uniform vec3 uSunCol; uniform float uTime;" + NOISE_GLSL)
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 gp = vGw.xz;
          diffuseColor.rgb *= 0.9 + 0.2 * gn(gp * 40.0);
          // A translucent sea-glass foot, with a broken band of reflected
          // window light. Leave painted ground and furnished floors alone.
          if(uFloor < .5){
            float r=length(gp);
            float band=exp(-abs(r-.878)*58.);
            vec3 enamel=mix(vec3(.255,.49,.44),vec3(.60,.72,.59),1.-smoothstep(.12,.95,r));
            enamel+=band*vec3(.19,.31,.27)*(.65+.35*sin(gp.x*11.+gp.y*5.));
            diffuseColor.rgb=mix(enamel,diffuseColor.rgb,smoothstep(.0601,.079,vGw.y));
          }
          if (uFloor > 0.5 && dot(vMats,vec4(1.0)) < 0.01) {
            if (uFloor < 1.5) {
              vec2 planks = vec2(gp.x*1.55 + mod(floor(gp.y*5.),2.)*.5,gp.y*5.);
              vec2 seam = abs(fract(planks)-.5);
              diffuseColor.rgb = mix(vec3(.39,.162,.066),vec3(.65,.364,.138),gh(floor(planks)));
              diffuseColor.rgb *= .95+.09*gn(vec2(gp.x*6.,gp.y*88.));
              diffuseColor.rgb *= 1.-.46*smoothstep(.473,.5,max(seam.x,seam.y));
            } else if (uFloor < 2.5) {
              vec2 tiles = (gp + .5)*4.5;
              diffuseColor.rgb = mix(vec3(.97,.776,.57),vec3(.28,.56,.49),mod(floor(tiles.x)+floor(tiles.y),2.));
              diffuseColor.rgb *= 1.-.22*smoothstep(.46,.5,max(abs(fract(tiles.x)-.5),abs(fract(tiles.y)-.5)));
            } else {
              diffuseColor.rgb = mix(vec3(.08,.058,.17),vec3(.145,.23,.25),gn(gp*5.));
            }
          }
          vec2 pc = gcell(gp * 55.0);
          diffuseColor.rgb *= mix(1.0, (0.5 + 0.5 * smoothstep(0.0, 0.2, pc.x)) * (0.8 + 0.4 * pc.y), vMats.y);
          diffuseColor.rgb *= mix(1.0, 0.75 + 0.35 * step(0.3, gn(gp * 150.0)), vMats.z);
          float fleck=step(.77,gn(gp*vec2(55.,145.)));
          diffuseColor.rgb+=vec3(.062,.026,.009)*vMats.z*(1.-vSilt)*fleck;
          if(uSeason>3.5&&dot(vMats,vec4(1.))>.01)
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.91,.98),.64*smoothstep(.32,.82,gn(gp*14.)));
          float dryK = 1.0 - vMats.w;
          diffuseColor.rgb *= mix(1.0, 0.68, uWet * dryK);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.29, max(vSilt,uWet*.8*(1.0-vMats.w)));")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          { vec2 sp = floor(vGw.xz * 420.0); float g = gh(sp);
            float tw = 0.5 + 0.5 * sin(uTime * 2.0 + g * 60.0 + dot(normalize(cameraPosition - vGw), vec3(9.0, 3.0, 7.0)) * 6.0);
            totalEmissiveRadiance += uSunCol * step(0.985, g) * tw * tw * vMats.x * 1.6 * (1.0 - uWet); }`);
      shadeFloor(sh,"modelMatrix * vec4(transformed,1.)");
    };
    sm.customProgramCacheKey = () => "ground-surface";
    this.surface = new THREE.Mesh(g, sm);
    this.surface.receiveShadow = true;
    this.surface.name = "ground";

    // Strata band just inside the glass, textured per angle and height.
    this.wallData = new Uint8Array(WALL_W * WALL_H * 4);
    this.wallTex = new THREE.DataTexture(this.wallData, WALL_W, WALL_H, THREE.RGBAFormat);
    this.wallTex.colorSpace = THREE.SRGBColorSpace;
    this.wallTex.magFilter = THREE.LinearFilter;
    this.wallTex.wrapS = THREE.RepeatWrapping;
    const wg = new THREE.CylinderGeometry(R - 0.003, R - 0.003, HMAX, WALL_W, 1, true); // just inside the surface edge: no gap to see down into
    wg.translate(0, FLOOR + HMAX / 2, 0);
    // the band's top edge: one height per angle, filtered, so it follows the
    // surface rim smoothly instead of in texel steps
    this.topData = new Uint8Array(WALL_W * 4);
    this.topTex = new THREE.DataTexture(this.topData, WALL_W, 1, THREE.RGBAFormat);
    this.topTex.magFilter = this.topTex.minFilter = THREE.LinearFilter; this.topTex.wrapS = THREE.RepeatWrapping;
    const wm = new THREE.MeshStandardMaterial({ map: this.wallTex, roughness: 1, side: THREE.DoubleSide });
    const topU = { value: this.topTex };
    wm.customProgramCacheKey = () => "ground-wall";
    wm.onBeforeCompile = (sh) => { // grain speckle so layers read as sand / pebbles
      sh.uniforms.topTex = topU;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed,1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;\nfloat hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}")
        .replace("#include <common>", "#include <common>\nuniform sampler2D topTex;")
        .replace("#include <map_fragment>", `float topH = texture2D(topTex, vec2(vMapUv.x, 0.5)).r;
if (topH < 0.004 || vWp.y > ${FLOOR.toFixed(3)} + topH * ${HMAX.toFixed(3)}) discard;
#include <map_fragment>
diffuseColor.rgb *= 0.86 + 0.28*hh(vWp*180.0);`);
    };
    this.wall = new THREE.Mesh(wg, wm);
    this.wall.receiveShadow = true;
    this.group = new THREE.Group();
    this.group.add(this.surface, this.wall);
    this.update(true);
  }

  // ---------- small things scattered on the ground ----------
  // Real pebbles on pebble ground, clover and grass tufts on moss. Placement
  // is hashed per cell, so the same ground always gets the same scatter.
  buildDetail(high) {
    const rnd = (k) => hash(k);
    const peb = new THREE.IcosahedronGeometry(1, 0);
    const p = peb.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 1 + (hash(Math.round(p.getX(i) * 97) * 31 + Math.round(p.getY(i) * 97) * 7 + Math.round(p.getZ(i) * 97)) - 0.5) * 0.35; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.6, p.getZ(i) * f); }
    peb.computeVertexNormals();
    this.pebMax = high ? 2600 : 1000;
    this.pebbles = new THREE.InstancedMesh(peb, new THREE.MeshStandardMaterial({ roughness: 0.55 }), this.pebMax);
    this.pebbles.castShadow = false; this.pebbles.receiveShadow = true; this.pebbles.userData.noPick = true; this.pebbles.raycast = () => {};
    const pebCols = ["#a7a199", "#8a847b", "#c9c2b5", "#6f6a62", "#b59d82", "#d8d2c4", "#7d8a8c"].map((c) => new THREE.Color(c));
    for (let i = 0; i < this.pebMax; i++) this.pebbles.setColorAt(i, pebCols[Math.floor(rnd(i * 13 + 5) * pebCols.length)]);
    // tufts: clover (3 round leaves) and grass blades, swaying like plants
    const parts = [], leafG = new THREE.SphereGeometry(1, high?6:5, high?4:3);
    for (let k = 0; k < 3; k++) { const a = k * 2.094; const lg = leafG.clone(); lg.scale(0.011, 0.003, 0.011); lg.translate(Math.sin(a) * 0.01, 0.018, Math.cos(a) * 0.01); parts.push(lg); }
    const stem = new THREE.CylinderGeometry(0.0015, 0.002, 0.018, 4); stem.translate(0, 0.009, 0); parts.push(stem);
    const clover = mergeParts(parts);
    const blades = [];
    for (let k = 0; k < 5; k++) { const b = new THREE.ConeGeometry(0.004, 0.05 + (k % 3) * 0.012, 3); b.translate(0, 0.025, 0); b.rotateZ((k - 2) * 0.18); b.rotateY(k * 1.3); blades.push(b); }
    const grass = mergeParts(blades);
    const tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    tuftMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, PROP_UNIFORMS);
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { vec3 wp = vec3(instanceMatrix[3]); float k = max(position.y, 0.0) * 14.0; float ph = wp.x * 9.0 + wp.z * 7.0;
          transformed.x += sin(uTime * 1.8 + ph) * 0.004 * k; transformed.z += cos(uTime * 1.4 + ph) * 0.003 * k; }
        #endif`);
      sh.fragmentShader = "uniform vec3 uSunView; uniform vec3 uSunCol;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uSunCol * 0.12;");
      shadeFloor(sh,"modelMatrix * instanceMatrix * vec4(transformed,1.)");
    };
    tuftMat.customProgramCacheKey = () => "ground-tuft";
    this.tuftMax = high ? 900 : 350;
    this.clover = new THREE.InstancedMesh(clover, tuftMat, this.tuftMax);
    this.grass = new THREE.InstancedMesh(grass, tuftMat, this.tuftMax);
    const greens = ["#5f9c45", "#78b04e", "#4f8a3a", "#8cbf5a"].map((c) => new THREE.Color(c));
    for (let i = 0; i < this.tuftMax; i++) { this.clover.setColorAt(i, greens[i % 4]); this.grass.setColorAt(i, greens[(i + 1) % 4]); }
    for (const m of [this.clover, this.grass]) { m.receiveShadow = true; m.userData.noPick = true; m.raycast = () => {}; }
    this.group.add(this.pebbles, this.clover, this.grass);
    this.updateDetail();
  }

  updateDetail() {
    if (!this.pebbles) return;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let np = 0, nc = 0, ng = 0;
    for (let c = 0; c < N * N; c++) {
      if (!this.inside[c] || !this.cols[c].length) continue;
      const s = this.cols[c], t = s[s.length - 1], i = c % N, j = (c / N) | 0;
      const cx = -R + (i + 0.5) * DX, cz = -R + (j + 0.5) * DX;
      if ((t.m === "pebbles" || t.m==="gravel") && t.h > 0.012) {
        for (let k = 0; k < 2 && np < this.pebMax; k++) {
          const x = cx + (hash(c * 7 + k * 3 + 1) - 0.5) * DX, z = cz + (hash(c * 11 + k * 5 + 2) - 0.5) * DX;
          if (Math.hypot(x, z) > R - 0.025) continue;
          const r = 0.012 + hash(c * 3 + k) * 0.016;
          e.set(0, hash(c + k * 9) * 6.28, (hash(c * 5 + k) - 0.5) * 0.4);
          mtx.compose(v.set(x, this.heightAt(x, z) - r * 0.15, z), q.setFromEuler(e), sc.set(r, r, r * (0.8 + hash(c * 13 + k) * 0.4)));
          this.pebbles.setMatrixAt(np++, mtx);
        }
      } else if (t.m === "moss" && t.h > 0.008) {
        const h = hash(c * 17 + 3);
        if (h < 0.3 && nc < this.tuftMax) {
          const x = cx + (hash(c * 19) - 0.5) * DX, z = cz + (hash(c * 23) - 0.5) * DX, s2 = 0.9 + hash(c * 29) * 0.6;
          mtx.compose(v.set(x, this.heightAt(x, z) + 0.008, z), q.setFromEuler(e.set(0, hash(c * 31) * 6.28, 0)), sc.set(s2, s2, s2));
          this.clover.setMatrixAt(nc++, mtx);
        } else if (h > 0.84 && ng < this.tuftMax) {
          const x = cx + (hash(c * 37) - 0.5) * DX, z = cz + (hash(c * 41) - 0.5) * DX, s2 = 0.7 + hash(c * 43) * 0.7;
          mtx.compose(v.set(x, this.heightAt(x, z) + 0.004, z), q.setFromEuler(e.set(0, hash(c * 47) * 6.28, 0)), sc.set(s2, s2, s2));
          this.grass.setMatrixAt(ng++, mtx);
        }
      }
    }
    this.pebbles.count = np; this.clover.count = nc; this.grass.count = ng;
    for (const m of [this.pebbles, this.clover, this.grass]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  }

  update(force = false) {
    if (!this.dirty && !force) return false;
    this.dirty = false;
    const pos = this.surfaceGeo.attributes.position.array, col = this.surfaceGeo.attributes.color.array, moss = this.surfaceGeo.attributes.moss.array, mats = this.surfaceGeo.attributes.mats.array;
    const tmp = new THREE.Color(), tmp2 = new THREE.Color();
    const base = new THREE.Color("#c9d2cf"); // bare glass floor
    const setV = (k, x, z) => {
      const y = this.heightAt(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      let c = this.cell(x, z);
      // rim vertices take the nearest filled cell inside (edge cells can be inside but empty)
      for (let f = 0.97; (!this.inside[c] || !this.cols[c].length) && f > 0.8; f -= 0.03) c = this.cell(x * f, z * f);
      const m = this.cols[c].length ? this.top(c) : null;
      if (m) {
        const M = MATERIALS[m];
        tmp.set(M.color); tmp2.set(M.alt);
        tmp.lerp(tmp2, hash(Math.floor(x * 400) * 7919 + Math.floor(z * 400)) * (0.3 + M.grain));
        // thin layers show the layer underneath a little
        const s = this.cols[c], th = s[s.length - 1].h;
        if (th < 0.02 && s.length > 1) { tmp2.set(MATERIALS[s[s.length - 2].m].color); tmp.lerp(tmp2, 1 - th / 0.02); }
        if (th < 0.02 && s.length === 1) tmp.lerp(base, 1 - th / 0.02);
      } else tmp.copy(base);
      col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      moss[k] = m === "moss" ? Math.min(1, this.cols[c][this.cols[c].length - 1].h / 0.012) : 0;
      mats[k * 4] = mats[k * 4 + 1] = mats[k * 4 + 2] = mats[k * 4 + 3] = 0;
      this.surfaceGeo.attributes.silt.array[k]=m==="mud"?1:0;
      if (m) mats[k * 4 + MAT_INDEX[m]] = 1;
    };
    setV(0, 0, 0);
    for (let r = 0; r < RINGS; r++) {
      const rr = R * ((r + 1) / RINGS) ** 0.85;
      for (let s = 0; s < SECTORS; s++) {
        const a = (s / SECTORS) * Math.PI * 2;
        setV(1 + r * SECTORS + s, Math.cos(a) * rr, Math.sin(a) * rr);
      }
    }
    this.surfaceGeo.attributes.position.needsUpdate = true;
    this.surfaceGeo.attributes.color.needsUpdate = true;
    this.surfaceGeo.attributes.silt.needsUpdate = true;
    this.surfaceGeo.attributes.moss.needsUpdate = true;
    this.surfaceGeo.attributes.mats.needsUpdate = true;
    this.updateDetail();
    this.surfaceGeo.computeVertexNormals();
    this.surfaceGeo.computeBoundingSphere();
    this.surfaceGeo.computeBoundingBox();
    const shells=this.mossGeo,source=this.surfaceGeo.index.array,target=shells.index.array;
    let end=0;
    for(let i=0;i<source.length;i+=3){
      const a=source[i],b=source[i+1],c=source[i+2];
      if(moss[a]||moss[b]||moss[c]){target[end++]=a;target[end++]=b;target[end++]=c}
    }
    shells.setAttribute("normal",this.surfaceGeo.attributes.normal);
    shells.boundingSphere=this.surfaceGeo.boundingSphere;
    shells.setDrawRange(0,end);
    shells.index.needsUpdate=true;
    for(const mesh of this.shells)mesh.visible=end>0;

    // strata texture: CylinderGeometry u runs from +z clockwise seen from above
    const d = this.wallData; d.fill(0);
    for (let u = 0; u < WALL_W; u++) {
      const theta = ((u + 0.5) / WALL_W) * Math.PI * 2; // texel centre
      const x = Math.sin(theta) * (R - DX * 0.6), z = Math.cos(theta) * (R - DX * 0.6);
      const s = this.cols[this.cell(x, z)];
      // stretch the nearest column to the surface rim height; the shader cuts the top edge
      // follow the surface's own rim polygon (SECTORS points, outer ring) so the two edges agree
      let a = (Math.PI / 2 - theta) / (Math.PI * 2) * SECTORS; a = ((a % SECTORS) + SECTORS) % SECTORS;
      const s0 = Math.floor(a), s1 = (s0 + 1) % SECTORS, fa = a - s0, rb = 1 + (RINGS - 1) * SECTORS;
      const rimH = pos[(rb + s0) * 3 + 1] * (1 - fa) + pos[(rb + s1) * 3 + 1] * fa - FLOOR;
      const tot = s.reduce((a, q) => a + q.h, 0), k = tot > 0 ? (rimH + HMAX / WALL_H * 2) / tot : 0;
      this.topData[u * 4] = tot > 0 ? Math.ceil(Math.min(1, (rimH + 0.008) / HMAX) * 255) : 0;
      let y = 0, b = 0;
      for (const seg of s) {
        const y1 = y + seg.h * k;
        const M = MATERIALS[seg.m];
        for (; b < WALL_H && ((b + 0.5) / WALL_H) * HMAX < y1; b++) {
          const hex = hash(u * 977 + b * 131) < M.grain ? M.alt : M.color;
          const o = (b * WALL_W + u) * 4, v = parseInt(hex.slice(1), 16);
          d[o] = v >> 16; d[o + 1] = (v >> 8) & 255; d[o + 2] = v & 255; d[o + 3] = 255;
        }
        y = y1;
      }
    }
    this.wallTex.needsUpdate = true;
    this.topTex.needsUpdate = true;
    return true;
  }
}
