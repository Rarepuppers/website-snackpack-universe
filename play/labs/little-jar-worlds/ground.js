// Little Jar Worlds: the poured ground inside the jar.
// A grid of columns, each a stack of layers [{m, h}]. Pouring adds to the top
// layer, then sand slumps to its angle of repose. Every operation is
// deterministic, so replaying the same log rebuilds the same ground exactly.
// Drawn as: a polar top surface (vertex colours), a strata band on the inside
// of the glass (a small texture: material per height bin and angle), and moss
// shells added by the scene.
import * as THREE from "./vendor/three.module.min.js";

export const MATERIALS = {
  sand:    { name: "Sand",    color: "#e6c98f", alt: "#d4b273", repose: 0.55, grain: 0.10 },
  pebbles: { name: "Pebbles", color: "#9a958c", alt: "#6f6a62", repose: 0.80, grain: 0.45 },
  soil:    { name: "Soil",    color: "#6a4530", alt: "#4e3121", repose: 0.85, grain: 0.18 },
  moss:    { name: "Moss",    color: "#6f9e3e", alt: "#4f7f2c", repose: 1.10, grain: 0.20 },
};
export const MAT_IDS = Object.keys(MATERIALS);

export const R = 0.94;        // inner radius of the ground
export const FLOOR = 0.06;    // top of the glass base
export const HMAX = 1.05;     // tallest the ground can get
const N = 56;                 // grid cells per side
const DX = (2 * R) / N;
const RINGS = 22, SECTORS = 80;
const WALL_W = 128, WALL_H = 160;

function hash(i) { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }

export class Ground {
  constructor() {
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
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), moss = new Float32Array(count);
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
    g.setIndex(idx);
    this.surfaceGeo = g;
    this.surface = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    this.surface.receiveShadow = true;
    this.surface.name = "ground";

    // Strata band just inside the glass, textured per angle and height.
    this.wallData = new Uint8Array(WALL_W * WALL_H * 4);
    this.wallTex = new THREE.DataTexture(this.wallData, WALL_W, WALL_H, THREE.RGBAFormat);
    this.wallTex.colorSpace = THREE.SRGBColorSpace;
    this.wallTex.magFilter = THREE.LinearFilter;
    this.wallTex.wrapS = THREE.RepeatWrapping;
    const wg = new THREE.CylinderGeometry(R + 0.012, R + 0.012, HMAX, WALL_W, 1, true);
    wg.translate(0, FLOOR + HMAX / 2, 0);
    const wm = new THREE.MeshStandardMaterial({ map: this.wallTex, roughness: 1, alphaTest: 0.5, side: THREE.DoubleSide });
    wm.onBeforeCompile = (sh) => { // grain speckle so layers read as sand / pebbles
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed,1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;\nfloat hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}")
        .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= 0.86 + 0.28*hh(vWp*180.0);");
    };
    this.wall = new THREE.Mesh(wg, wm);
    this.wall.receiveShadow = true;
    this.group = new THREE.Group();
    this.group.add(this.surface, this.wall);
    this.update(true);
  }

  update(force = false) {
    if (!this.dirty && !force) return false;
    this.dirty = false;
    const pos = this.surfaceGeo.attributes.position.array, col = this.surfaceGeo.attributes.color.array, moss = this.surfaceGeo.attributes.moss.array;
    const tmp = new THREE.Color(), tmp2 = new THREE.Color();
    const base = new THREE.Color("#c9d2cf"); // bare glass floor
    const setV = (k, x, z) => {
      const y = this.heightAt(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const c = this.cell(x, z), m = this.cols[c].length ? this.top(c) : null;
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
    this.surfaceGeo.attributes.moss.needsUpdate = true;
    this.surfaceGeo.computeVertexNormals();
    this.surfaceGeo.computeBoundingSphere();
    this.surfaceGeo.computeBoundingBox();

    // strata texture: CylinderGeometry u runs from +z clockwise seen from above
    const d = this.wallData; d.fill(0);
    for (let u = 0; u < WALL_W; u++) {
      const theta = (u / WALL_W) * Math.PI * 2;
      const x = Math.sin(theta) * (R - DX * 0.6), z = Math.cos(theta) * (R - DX * 0.6);
      const s = this.cols[this.cell(x, z)];
      // stretch the nearest column to the smooth surface height so the top edge doesn't step
      const tot = s.reduce((a, q) => a + q.h, 0), k = tot > 0 ? (this.heightAt(x, z) - FLOOR) / tot : 0;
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
    return true;
  }
}
