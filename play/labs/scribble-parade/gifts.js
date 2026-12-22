// Paper gifts: flat things a child colours and a pal then uses. One gift.json holds the
// shapes, and the page, the region map and the 3D object are all made from it here.
import * as THREE from "three";
import { json } from "./assets.js";
import { N } from "./paint.js";
const INK = "#2f1a12", UNIT = 3.2 / N, LEFT = -1.6, TOP = 3.06;                       // the same scale as a pal's page
const canvas = (w = N, h = w) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const kits = {}, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export const giftKit = (id, legacy = false) => {
  const folder = (legacy ? "legacy/" : "") + "gifts/" + id;
  return kits[folder] ||= load(id, folder).catch(e => { delete kits[folder]; throw e; });
};
async function load(id, folder) {
  const data = await json(folder, "gift.json"), ids = new Uint8Array(N * N), regions = { 0: { box: [0, 0, N, N], area: N * N } }, ink = canvas(), g = ink.getContext("2d"), c = canvas(), m = c.getContext("2d", { willReadFrequently: true });
  g.lineWidth = 13; g.lineJoin = g.lineCap = "round"; g.strokeStyle = INK;
  data.shapes.forEach((d, i) => {                                                     // later shapes sit on top of earlier ones
    const path = new Path2D(d); m.clearRect(0, 0, N, N); m.fill(path); const px = m.getImageData(0, 0, N, N).data; for (let k = 0; k < ids.length; k++) if (px[k * 4 + 3] > 127) ids[k] = i + 1;
    g.globalCompositeOperation = "destination-out"; g.fill(path); g.globalCompositeOperation = "source-over"; g.stroke(path);
  });
  for (const d of data.lines || []) g.stroke(new Path2D(d));
  let x0 = N, y0 = N, x1 = 0, y1 = 0; const row = Array.from({ length: N }, () => [N, 0]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = ids[y * N + x]; if (!r) continue; const b = regions[r] ||= { box: [x, y, x + 1, y + 1], area: 0 }; b.area++; b.box = [Math.min(b.box[0], x), Math.min(b.box[1], y), Math.max(b.box[2], x + 1), Math.max(b.box[3], y + 1)];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); row[y][0] = Math.min(row[y][0], x); row[y][1] = Math.max(row[y][1], x + 1);
  }
  // The pop-out leaves a hole in the paper where blue is set.
  const hole = canvas(256), h = hole.getContext("2d"), im = h.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4; im.data[k + 2] = ids[y * 4 * N + x * 4] ? 255 : 0; im.data[k + 3] = 255; } h.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(hole), kit = { id, gift: true, data, ink, ids, masks: {}, meta: { regions }, box: [x0, y0, x1, y1], toy: { ids: tex } };
  kit.geometry = data.form === "round" ? round(row, kit.box, data.grip) : card(kit.box, data.grip); kit.preview = preview(ink); return kit;
}
function preview(ink) { const c = canvas(256), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(ink, 0, 0, 256, 256); return c.toDataURL(); }

const EDGE = 18;                                                                      // white cut edge around a card
// Flat card: a front, a back and a few sheets between them so it has an edge.
function card([x0, y0, x1, y1], [gx, gy]) {
  const pos = [], uv = [], idx = [], side = [], nx = 14, ny = 8, X0 = x0 - EDGE - 4, Y0 = y0 - EDGE - 4, X1 = x1 + EDGE + 4, Y1 = y1 + EDGE + 4, sheets = 6;
  for (let s = 0; s < sheets; s++) { const at = pos.length / 3, z = (s / (sheets - 1) - .5) * .05; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx, y = Y0 + (Y1 - Y0) * j / ny; pos.push((x - gx) * UNIT, (gy - y) * UNIT, z); uv.push(x / N, 1 - y / N); side.push(s > 0 && s < sheets - 1 ? 1 : 0); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = at + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (s) idx.push(a, c, b, b, c, d); if (s < sheets - 1) idx.push(a, b, c, b, d, c); } }
  return geometry(pos, uv, idx, side);
}
// Round things: the outline is turned about its middle, and wears the page from the front.
function round(row, [x0, y0, x1, y1], [gx, gy]) {
  const pos = [], uv = [], idx = [], side = [], turns = 40, steps = 44, mid = (x0 + x1) / 2; const rad = y => { const [a, b] = row[Math.min(y1 - 1, Math.max(y0, Math.round(y)))]; return b > a ? (b - a) / 2 : 0; };
  for (let j = 0; j <= steps; j++) { const y = y0 + (y1 - y0) * j / steps, end = j === 0 || j === steps, r = end ? 0 : rad(y), yy = j === steps ? y1 : y; for (let i = 0; i <= turns; i++) { const a = i / turns * Math.PI * 2, x = mid + Math.sin(a) * r; pos.push((x - gx) * UNIT, (gy - yy) * UNIT, Math.cos(a) * r * UNIT); uv.push((mid + Math.sin(a) * r * .965) / N, 1 - Math.min(y1 - 8, Math.max(y0 + 8, y)) / N); side.push(0); } }
  for (let j = 0; j < steps; j++) for (let i = 0; i < turns; i++) { const a = j * (turns + 1) + i, b = a + 1, c = a + turns + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return geometry(pos, uv, idx, side);
}
function geometry(pos, uv, idx, side) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx); g.computeVertexNormals(); return g; }

// What a gift wears: the drawing on card, cut to its outline, and the sparkle that glows at night.
export function giftArt({ paint, glitter, decal }, kit) {
  const S = 512, k = S / N, face = canvas(S), f = face.getContext("2d"), glow = canvas(S), w = glow.getContext("2d"), flat = kit.data.form !== "round", shape = kit.shape ||= outline(kit);
  f.save(); f.scale(k, k); f.fillStyle = f.strokeStyle = "#fffdf6";
  if (flat) { f.lineWidth = EDGE * 2; f.lineJoin = "round"; for (const p of shape) { f.stroke(p); f.fill(p); } f.globalCompositeOperation = "source-atop"; } else f.fillRect(0, 0, N, N);
  for (const l of [paint, kit.ink, decal]) if (l) f.drawImage(l, 0, 0, N, N); f.restore();
  w.fillStyle = "#000"; w.fillRect(0, 0, S, S); if (glitter) { const t = canvas(S), q = t.getContext("2d"); q.drawImage(glitter, 0, 0, S, S); q.globalCompositeOperation = "source-in"; q.drawImage(paint, 0, 0, S, S); w.drawImage(t, 0, 0); }
  return { face, glow };
}
const outline = kit => kit.data.shapes.map(d => new Path2D(d));

// One finished gift. It belongs to a pal, who holds it or wears it.
export class Gift {
  constructor(kit, art, uTime) {
    const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, flat = kit.data.form !== "round";
    this.kit = kit; this.use = kit.data.use; this.wave = { value: 0 }; this.map = tex(art.face); this.shine = tex(art.glow);
    const mat = this.mat = new THREE.MeshStandardMaterial({ map: this.map, emissive: "#ffffff", emissiveMap: this.shine, emissiveIntensity: 0, roughness: .8, alphaTest: flat ? .5 : 0 });
    mat.onBeforeCompile = s => {                                                      // card bends in the wind
      s.uniforms.uTime = uTime; s.uniforms.uWave = this.wave;
      s.vertexShader = "attribute float aSide;varying float vSide;uniform float uTime,uWave;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvSide=aSide;transformed.z+=sin(position.x*3.4-uTime*(5.+uWave*7.))*.07*uWave*min(1.,abs(position.x)*1.4);");
      s.fragmentShader = "varying float vSide;\n" + s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\nif(vSide>.5)diffuseColor.rgb=vec3(.93,.87,.76);");
    };
    mat.customProgramCacheKey = () => "gift";
    this.mesh = new THREE.Mesh(kit.geometry, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.group = new THREE.Group(); this.group.add(this.mesh); this.k = kit.data.size / ((kit.box[3] - kit.box[1]) * UNIT); this.rest = this.k; this.home = new THREE.Vector3((kit.data.grip[0]) * UNIT + LEFT, TOP - kit.data.grip[1] * UNIT, 0);
    this.at = new THREE.Vector3(); this.squash = 0; this.vel = 0; this.flat = 1; this.joy = 0; this.life = Math.random() * 9; this.grow = 1; this.ready = false;
    if (this.use !== "wear") { const wood = this.use === "wave", n = wood ? 1 : 9; this.string = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), new THREE.MeshStandardMaterial({ color: wood ? "#b5794a" : "#fff7e6", roughness: .8 }), n); this.string.frustumCulled = false; this.string.castShadow = wood; }
  }
  bump(v) { this.vel += v; }
  do() { this.joy = 1; }
  // Follow the pal. hand and crown are in the pal's own space; side is 1 for the right hand, -1 for the left.
  update(dt, pal, hand, side, night) {
    this.life += dt; const L = this.life, use = this.use, to = this.to ||= new THREE.Vector3(), j = this.joy = Math.max(0, this.joy - dt * .55), g = this.group; this.vel += (-this.squash * 190 - this.vel * 11) * dt; this.squash += this.vel * dt;
    this.mat.emissiveIntensity = night * (.75 + .25 * Math.sin(L * 2.3)); this.wave.value = damp(this.wave.value, use === "wave" ? .8 + j : use === "fly" ? .45 + j * .5 : 0, 5, dt);
    let turn = 0, tilt = 0, spin = 0;
    if (use === "fly") { const a = L * (1.1 + 0) + (1 - j) ** 2 * 6.28; to.set(side * (1.42 + Math.sin(L * .7) * .1 + Math.sin(a) * .34 * j), 2.72 + Math.sin(L * 1.3) * .12 + Math.cos(a) * .3 * j, -.55); tilt = side * (-.22 + Math.sin(L * .9) * .12) + (j > 0 ? Math.sin(j * 6.28) * .5 : 0); turn = -side * .2; }
    if (use === "float") { to.set(side * (1.38 + Math.sin(L * .8) * .07), 1.92 + Math.sin(L * 1.2) * .08 + Math.sin(j * 3.14) * .5, .1); tilt = Math.sin(L * .8 + 1) * .1; spin = j * j * 6.28; }
    if (use === "wave") { to.set(hand.x + side * (.08 + night * .75), hand.y + .98, hand.z); tilt = Math.sin(L * 2) * .05 + Math.sin(L * 14) * .16 * j; if (side < 0) turn = Math.PI; }
    if (use === "wear") { to.copy(hand); to.y += Math.sin(j * 3.14) * .55; spin = j * j * 6.28; tilt = pal.lean || 0; }
    const near = this.arrive ? Math.min(1, (this.arrive += dt * .9) / 1.9) : 1;
    if (!this.ready) { this.at.copy(to); this.ready = true; } else if (use === "wear" && near === 1) this.at.copy(to); else this.at.lerp(to, 1 - Math.exp(-dt * (near < 1 ? 2.5 + near * 9 : use === "wave" ? 16 : 5)));
    if (near === 1) this.arrive = 0; this.rest = damp(this.rest, this.k, 4, dt); this.grow = Math.min(1, this.grow + dt * 2.4); const q = this.squash, s = this.rest * (.001 + this.grow * (1 + .35 * Math.sin(this.grow * Math.PI)));
    g.position.copy(this.at); g.rotation.set(use === "wear" ? (pal.nod || 0) : 0, turn + spin, tilt); g.scale.set(s * (1 + q * .5), s * (1 - q), s * this.flat * (1 + q * .5));
    if (this.string) this.tie(hand);
  }
  tie(hand) {
    const st = this.string, M = this.M ||= new THREE.Matrix4(), a = this.a ||= new THREE.Vector3(), b = this.b ||= new THREE.Vector3(), Q = this.Q ||= new THREE.Quaternion(), S = this.S ||= new THREE.Vector3(), up = this.up ||= new THREE.Vector3(0, 1, 0), n = st.count, wood = this.use === "wave";
    const point = (v, t) => { v.lerpVectors(hand, this.at, t); if (!wood) { v.y -= Math.sin(t * Math.PI) * .2; v.x += Math.sin(t * Math.PI) * .06 * Math.sin(this.life * 1.7); } return v; };
    for (let i = 0; i < n; i++) { point(a, i / n); point(b, (i + 1) / n); if (wood) { a.y -= .16; b.y += .42; } S.subVectors(b, a); const len = S.length(); Q.setFromUnitVectors(up, S.divideScalar(len || 1)); a.add(b).multiplyScalar(.5); st.setMatrixAt(i, M.compose(a, Q, S.set(wood ? .032 : .011, len * 1.04, wood ? .032 : .011))); }
    st.instanceMatrix.needsUpdate = true; st.visible = this.flat > .9 && this.grow > .6 && !this.arrive;
  }
  dispose() { this.group.removeFromParent(); this.string?.removeFromParent(); this.string?.geometry.dispose(); this.string?.material.dispose(); this.string?.dispose(); this.map.dispose(); this.shine.dispose(); this.mat.dispose(); }
}
