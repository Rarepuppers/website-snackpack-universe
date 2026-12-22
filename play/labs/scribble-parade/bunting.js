// Every finished picture becomes a flag strung over the place. The newest is beside the middle, clear of a pal's hat.
import * as THREE from "three";
const CELL = 128, COLS = 8, MOST = 24, ROPES = [{ y: 3.62, z: -2.5, sag: .42 }, { y: 4.12, z: -2.9, sag: .4 }, { y: 4.6, z: -3.3, sag: .38 }], WIDE = 3.5;
export const MOST_FLAGS = MOST;
export class Bunting {
  constructor() {
    this.c = Object.assign(document.createElement("canvas"), { width: CELL * COLS, height: CELL * MOST / COLS }); this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.group = new THREE.Group(); this.flags = []; this.wind = 0; this.rope = new THREE.MeshLambertMaterial({ color: "#fff7e6", emissive: "#fff7e6", emissiveIntensity: .15 });
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide, alphaTest: .5, emissive: "#ffffff", emissiveMap: this.tex, emissiveIntensity: .18 });
    // Slots from the middle outwards, one rope at a time.
    this.slots = ROPES.flatMap((r, k) => Array.from({ length: COLS }, (_, i) => { const x = (i % 2 ? -1 : 1) * ((i >> 1) + .5) * .82; return { x, y: r.y - r.sag * (1 - (x / WIDE) ** 2), z: r.z }; }));
  }
  // pictures: newest first. fresh is true when the first one has just been made.
  set(pictures, fresh) {
    const n = Math.min(MOST, pictures.length), g = this.g; g.clearRect(0, 0, this.c.width, this.c.height);
    for (let i = 0; i < n; i++) { const x = i % COLS * CELL, y = (i / COLS | 0) * CELL; g.save(); g.beginPath(); g.moveTo(x + 4, y + 3); g.lineTo(x + CELL - 4, y + 3); g.lineTo(x + CELL - 4, y + 92); g.quadraticCurveTo(x + CELL / 2, y + 150, x + 4, y + 92); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.clip(); g.drawImage(pictures[i], x + 9, y + 9, CELL - 18, CELL - 18); g.restore(); }
    this.tex.needsUpdate = true;
    for (let i = this.flags.length; i < n; i++) {
      const p = new THREE.PlaneGeometry(.68, .68, 1, 1).translate(0, -.34, 0), uv = p.attributes.uv, X = i % COLS, Y = i / COLS | 0, rows = MOST / COLS; for (let k = 0; k < 4; k++) uv.setXY(k, (X + uv.getX(k)) / COLS, 1 - (Y + 1 - uv.getY(k)) / rows);
      const m = new THREE.Mesh(p, this.mat), s = this.slots[i]; m.position.set(s.x, s.y, s.z); m.visible = false; this.group.add(m); this.flags.push(m);
    }
    this.flags.forEach((m, i) => { m.visible = i < n; m.scale.setScalar(1); }); this.fresh = fresh && n ? 0 : 1; this.wind = fresh ? 1 : 0;
    const ropes = Math.ceil(n / COLS); for (let k = this.ropes || 0; k < ropes; k++) { const r = ROPES[k], pts = Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * WIDE * 1.5; return new THREE.Vector3(x, r.y - r.sag * (1 - (x / WIDE) ** 2) + .01, r.z); }); this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .018, 5), this.rope)); } this.ropes = Math.max(this.ropes || 0, ropes); this.group.visible = n > 0;
  }
  update(dt, T, night) {
    if (!this.group.visible) return; this.wind = Math.max(0, this.wind - dt * .3); this.mat.emissiveIntensity = .18 + night * .12;
    this.flags.forEach((m, i) => { m.rotation.x = Math.sin(T * 1.7 + i * 1.3) * (.09 + this.wind * .3); m.rotation.z = Math.sin(T * 1.1 + i) * .035; });
    if (this.fresh < 1 && this.flags[0]) { this.fresh = Math.min(1, this.fresh + dt * 1.1); const k = this.fresh; this.flags[0].scale.setScalar(Math.max(.001, 1 + 2 ** (-8 * k) * Math.sin((k * 8 - .75) * 2.1) * (k > 0 ? 1 : 0))); }
  }
}
