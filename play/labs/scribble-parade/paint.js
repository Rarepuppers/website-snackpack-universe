// The colouring page. Every mark is clipped to the shape it started in, and
// bucket fills use the baked region map, so nothing can leak.
export const N = 1024;
const canvas = (w = N, h = w) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const TAU = Math.PI * 2;

export class Page {
  constructor(view, twinkle) {
    this.size = 1; this.view = view.getContext("2d"); this.stars = twinkle.getContext("2d"); this.listeners = [];
    this.paint = canvas(); this.p = this.paint.getContext("2d");
    this.glitter = canvas(); this.g = this.glitter.getContext("2d");
    this.decal = canvas(); this.d = this.decal.getContext("2d");       // stickers, on top of the lines
    this.temp = canvas(); this.t = this.temp.getContext("2d");
    this.layers = [this.paint, this.glitter, this.decal]; this.pens = [this.p, this.g, this.d];
    this.before = this.layers.map(() => canvas()); this.b = this.before.map(c => c.getContext("2d"));
    this.future = []; this.history = []; this.fills = []; this.points = []; this.stuck = []; this.touched = new Set();   // stuck: { id, x, y } per sticker
    this.grain = this.makeGrain(); this.dirty = null; this.stroke = null; this.ghost = null;
  }
  // Start a blank page for a pal.
  use(kit) { this.kit = kit; this.ink = kit.ink; this.meta = kit.meta; this.ids = kit.ids; this.masks = kit.masks; this.clear(); }
  makeGrain() {                                   // waxy paper tooth, tiled
    const s = 256, c = canvas(s), g = c.getContext("2d"), im = g.createImageData(s, s), v = new Float32Array(s * s);
    let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [n, a] of [[32, .3], [64, .4], [128, .5]]) {
      const q = Float32Array.from({ length: n * n }, r), k = s / n;
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const fx = x / k, fy = y / k, i = fx | 0, j = fy | 0, u = fx - i, w = fy - j, at = (a, b) => q[(b % n) * n + a % n];
        v[y * s + x] += a * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
      }
    }
    for (let i = 0; i < v.length; i++) im.data[i * 4 + 3] = 255 * Math.min(1, Math.max(.05, (v[i] - .42) * 5));
    g.putImageData(im, 0, 0); return this.t.createPattern(c, "repeat");
  }
  region(x, y, reach = 0) {
    const at = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : this.ids[(y | 0) * N + (x | 0)];
    let r = at(x, y);
    for (let d = 6; !r && d <= reach; d += 6) for (let a = 0; a < 12 && !r; a++) r = at(x + d * Math.cos(a * TAU / 12), y + d * Math.sin(a * TAU / 12));
    return r;
  }
  mask(r) {
    if (this.masks[r]) return this.masks[r];
    const [x, y, X, Y] = this.meta.regions[r].box, w = X - x, h = Y - y, c = canvas(w, h), g = c.getContext("2d"), im = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.ids[(j + y) * N + i + x] === r) im.data[(j * w + i) * 4 + 3] = 255;
    g.putImageData(im, 0, 0); return this.masks[r] = { c, x, y, w, h };
  }
  touch(x, y, w, h) { const d = this.dirty; this.dirty = d ? [Math.min(d[0], x), Math.min(d[1], y), Math.max(d[2], x + w), Math.max(d[3], y + h)] : [x, y, x + w, y + h]; }
  // Draw into the scratch layer, trim to the region, then lay it down.
  lay(r, box, draw, { grain = false, to = this.p, op = "source-over" } = {}) {
    const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1])), w = Math.min(N, Math.ceil(box[2])) - x, h = Math.min(N, Math.ceil(box[3])) - y;
    if (w <= 0 || h <= 0) return;
    const t = this.t, m = this.mask(r); t.save(); t.beginPath(); t.rect(x, y, w, h); t.clip(); t.clearRect(x, y, w, h); draw(t);
    t.globalAlpha = 1; t.globalCompositeOperation = "destination-in";
    if (grain) { t.fillStyle = this.grain; t.fillRect(x, y, w, h); }
    t.drawImage(m.c, m.x, m.y); t.restore();
    to.globalCompositeOperation = op; to.drawImage(this.temp, x, y, w, h, x, y, w, h); to.globalCompositeOperation = "source-over"; this.touch(x, y, w, h);
  }
  remember() {
    this.finishFills(); this.oldPoints = this.points.slice(); this.oldStuck = this.stuck.slice(); this.oldTouched = new Set(this.touched);
    this.layers.forEach((c, i) => { this.b[i].clearRect(0, 0, N, N); this.b[i].drawImage(c, 0, 0); });
  }
  // Undo keeps only the area and layers that changed, up to 30 steps or about 100 MB.
  commit(r, { x, y, w, h } = this.mask(r), which = [0, 1]) {
    const crop = which.map(i => { const c = canvas(w, h); c.getContext("2d").drawImage(this.before[i], x, y, w, h, 0, 0, w, h); return c; });
    this.future = []; this.history.push({ x, y, w, h, which, crop, points: this.oldPoints, stuck: this.oldStuck, touched: this.oldTouched });
    let area = this.history.reduce((a, s) => a + s.w * s.h * s.which.length, 0);
    while (this.history.length > 1 && (this.history.length > 30 || area > 25e6)) { const s = this.history.shift(); area -= s.w * s.h * s.which.length; }
    if (r) this.touched.add(r); this.changed();
  }
  undo() { return this.swap(this.history, this.future); }
  redo() { return this.swap(this.future, this.history); }
  swap(from, to) {
    this.finishFills();
    if (this.stroke) this.end();
    const step = from.pop();
    if (!step) return false;
    const {x,y,w,h,which} = step;
    const crop = which.map((k,i) => {
      const g = this.pens[k], c = canvas(w,h);
      c.getContext("2d").drawImage(g.canvas,x,y,w,h,0,0,w,h);
      g.clearRect(x,y,w,h);
      g.drawImage(step.crop[i],x,y);
      return c;
    });
    to.push({x,y,w,h,which,crop,points:this.points,stuck:this.stuck,touched:this.touched});
    this.points=step.points; this.stuck=step.stuck; this.touched=step.touched;
    this.touch(x,y,w,h); this.changed(); return true;
  }
  // Stickers follow the finger and stick when it lifts.
  hover(art, x, y, id, size = 150) { const h = size * .56 + 4; if (this.ghost) this.touch(this.ghost.x - h, this.ghost.y - h, h * 2, h * 2); this.ghost = art ? { art, x, y, id, size } : null; if (art) this.touch(x - h, y - h, h * 2, h * 2); }
  stick() {
    const s = this.ghost; if (!s) return; this.hover(null); this.remember(); this.d.drawImage(s.art, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size); if (s.id) this.stuck.push({ id: s.id, x: s.x | 0, y: s.y | 0 });
    const x = Math.max(0, Math.floor(s.x - s.size / 2)), y = Math.max(0, Math.floor(s.y - s.size / 2)), X = Math.min(N, Math.ceil(s.x + s.size / 2)), Y = Math.min(N, Math.ceil(s.y + s.size / 2));
    this.commit(this.region(s.x, s.y), { x, y, w: X - x, h: Y - y }, [2]);
  }
  clear() {
    this.fills = []; this.stroke = null; this.ghost = null; this.pens.forEach(g => g.clearRect(0, 0, N, N));
    this.future = []; this.history = []; this.points = []; this.stuck = []; this.touched = new Set(); this.touch(0, 0, N, N); this.changed();
  }
  fill(x, y, colour) {
    this.remember(); const r = this.region(x, y, 24), m = this.mask(r), box = [m.x, m.y, m.x + m.w, m.y + m.h];
    this.lay(r, box, t => { t.fillStyle = "#000"; t.fillRect(m.x, m.y, m.w, m.h); }, { to: this.g, op: "destination-out" });
    this.points = this.points.filter(p => p.r !== r);
    this.fills.push({ r, x, y, colour, box, t: 0, size: Math.max(...[[m.x, m.y], [m.x + m.w, m.y], [m.x, m.y + m.h], [m.x + m.w, m.y + m.h]].map(([a, b]) => Math.hypot(a - x, b - y))) });
    this.commit(r); return r;
  }
  stepFill(f, dt) {
    f.t = Math.min(1, f.t + dt / .26); const e = 1 - (1 - f.t) ** 2;
    this.lay(f.r, f.box, t => { t.fillStyle = f.colour; if (f.t === 1) t.fillRect(...f.box.slice(0, 2), f.box[2] - f.box[0], f.box[3] - f.box[1]); else { t.beginPath(); t.arc(f.x, f.y, f.size * e, 0, TAU); t.fill(); } });
  }
  finishFills() { for (const f of this.fills) this.stepFill(f, 9); this.fills = []; }
  begin(x, y, tool, colour, mirror = false) {
    this.remember();
    const start = x => ({ r: this.region(x, y), x, y, tool, colour, run: 0, next: 0 });
    this.stroke = start(x);
    if (mirror) this.stroke.twin = start(N - x);
    this.move(x + .1, y);
    return this.stroke.r;
  }
  move(x, y) {
    const s = this.stroke;
    if (!s) return;
    this.segment(s, x, y);
    if (s.twin) this.segment(s.twin, N - x, y);
  }
  segment(s, x, y) {
    if (s.tool === "rubber") return this.rub(s, x, y);
    const sparkle = s.tool === "sparkle", marker = s.tool === "marker";
    const soft = s.tool === "soft", rainbow = s.tool === "rainbow";
    const W = this.size * (soft ? 88 : sparkle ? 58 : marker ? 36 : 50), len = Math.hypot(x - s.x, y - s.y);
    if (len < 1.5 && s.run) return;
    const pad = W / 2 + 3, box = [Math.min(x, s.x) - pad, Math.min(y, s.y) - pad, Math.max(x, s.x) + pad, Math.max(y, s.y) + pad];
    const line = (t, w) => { t.lineCap = "round"; t.lineWidth = w; t.beginPath(); t.moveTo(s.x, s.y); t.lineTo(x, y); t.stroke(); };
    if (soft || rainbow) {
      // Space dabs by travelled distance so touch sampling does not change the brush.
      const dab = t => {
        for (let d = s.next; d <= s.run + len; d += 5*this.size) {
          const k = (d - s.run) / len, px = s.x + (x-s.x)*k, py = s.y + (y-s.y)*k;
          if (soft) {
            const wash = t.createRadialGradient(px,py,0,px,py,W/2);
            wash.addColorStop(0,s.colour+"5c");
            wash.addColorStop(1,s.colour+"00");
            t.fillStyle = wash;
          } else t.fillStyle = "hsl(" + (d * 1.1 % 360) + ",90%,58%)";
          t.beginPath(); t.arc(px,py,W/2,0,TAU); t.fill();
        }
      };
      this.lay(s.r, box, dab, { grain: rainbow });
      this.lay(s.r, box, dab, { to: this.g, op: "destination-out" });
      s.next = (Math.floor((s.run + len) / (5*this.size)) + 1) * 5*this.size;
      s.x = x; s.y = y; s.run += len; return;
    }
    this.lay(s.r, box, t => { t.strokeStyle = s.colour; line(t, W); }, { grain: !sparkle && !marker });
    if (sparkle) {
      this.lay(s.r, box, t => { t.strokeStyle = "#fff"; line(t, W * .92); }, { to: this.g });
      for (let i = 0, n = 1 + len / 9; i < n; i++) {
        const k = Math.random(), a = Math.random() * TAU, d = Math.sqrt(Math.random()) * W * .45, px = s.x + (x - s.x) * k + d * Math.cos(a), py = s.y + (y - s.y) * k + d * Math.sin(a);
        if (px >= 0 && py >= 0 && px < N && py < N && this.ids[(py | 0) * N + (px | 0)] === s.r) this.points.push({ x: px, y: py, r: s.r, k: Math.random() * TAU, s: 3 + Math.random() * 7 });
      }
      if (this.points.length > 900) this.points = this.points.filter((_, i) => i % 9);
    } else this.lay(s.r, box, t => { t.strokeStyle = "#000"; line(t, W); }, { to: this.g, op: "destination-out" });
    s.x = x; s.y = y; s.run += len;
  }
  // The rubber takes off paint and glitter inside the shape, and any sticker it crosses.
  rub(s, x, y) {
    const W = this.size * 66, len = Math.hypot(x - s.x, y - s.y); if (len < 1.5 && s.run) return;
    const pad = W / 2 + 3, box = [Math.min(x, s.x) - pad, Math.min(y, s.y) - pad, Math.max(x, s.x) + pad, Math.max(y, s.y) + pad];
    const line = t => { t.strokeStyle = "#000"; t.lineCap = "round"; t.lineWidth = W; t.beginPath(); t.moveTo(s.x, s.y); t.lineTo(x, y); t.stroke(); };
    for (const to of [this.p, this.g]) this.lay(s.r, box, line, { to, op: "destination-out" });
    this.d.globalCompositeOperation = "destination-out"; line(this.d); this.d.globalCompositeOperation = "source-over"; this.touch(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    const dx = x - s.x, dy = y - s.y, L = dx * dx + dy * dy || 1; this.points = this.points.filter(p => { if (p.r !== s.r) return true; const k = Math.min(1, Math.max(0, ((p.x - s.x) * dx + (p.y - s.y) * dy) / L)); return Math.hypot(p.x - s.x - dx * k, p.y - s.y - dy * k) > W / 2; });
    this.stuck = this.stuck.filter(p => { const k = Math.min(1, Math.max(0, ((p.x - s.x) * dx + (p.y - s.y) * dy) / L)); return Math.hypot(p.x - s.x - dx * k, p.y - s.y - dy * k) > W * .76; });
    const e = s.area ||= box.slice(); s.area = [Math.min(e[0], box[0]), Math.min(e[1], box[1]), Math.max(e[2], box[2]), Math.max(e[3], box[3])]; s.x = x; s.y = y; s.run += len;
  }
  end() {
    const s = this.stroke; if (!s) return; this.stroke = null;
    if (s.twin) {
      // One undo restores both hands, even when each started in a different region.
      if (!s.area && s.twin.r) this.touched.add(s.twin.r);
      const bounds = q => {
        if (q.area) return q.area;
        const {x,y,w,h} = this.mask(q.r);
        return [x,y,x+w,y+h];
      };
      const a = bounds(s), b = bounds(s.twin);
      const x = Math.max(0,Math.floor(Math.min(a[0],b[0]))), y = Math.max(0,Math.floor(Math.min(a[1],b[1])));
      const X = Math.min(N,Math.ceil(Math.max(a[2],b[2]))), Y = Math.min(N,Math.ceil(Math.max(a[3],b[3])));
      return this.commit(s.area ? 0 : s.r, {x,y,w:Math.max(1,X-x),h:Math.max(1,Y-y)}, s.area ? [0,1,2] : [0,1]);
    }
    if (!s.area) return this.commit(s.r);
    const [x, y] = s.area.map(v => Math.max(0, Math.floor(v))), X = Math.min(N, Math.ceil(s.area[2])), Y = Math.min(N, Math.ceil(s.area[3])); this.commit(0, { x, y, w: Math.max(1, X - x), h: Math.max(1, Y - y) }, [0, 1, 2]);
  }
  cancel() {
    // A second finger may turn the first dab into a pinch. Restore without changing redo.
    if (!this.stroke) return;
    this.stroke = null;
    this.pens.forEach((g,i)=>{g.clearRect(0,0,N,N);g.drawImage(this.before[i],0,0)});
    this.points=this.oldPoints;this.stuck=this.oldStuck;this.touched=this.oldTouched;
    this.touch(0,0,N,N);this.changed();
  }
  changed() { this.listeners.forEach(f => f()); }
  frame(dt, now) {
    for (const f of this.fills) this.stepFill(f, dt); this.fills = this.fills.filter(f => f.t < 1);
    if (this.dirty) {
      let [x, y, X, Y] = this.dirty; x = Math.max(0, x | 0); y = Math.max(0, y | 0); const w = Math.min(N, Math.ceil(X)) - x, h = Math.min(N, Math.ceil(Y)) - y, v = this.view; this.dirty = null;
      if (w > 0 && h > 0) { v.fillStyle = this.kit.paper || "#fffdf8"; v.fillRect(x, y, w, h); if (this.kit.accents) v.drawImage(this.kit.accents,x,y,w,h,x,y,w,h); v.drawImage(this.paint, x, y, w, h, x, y, w, h); v.drawImage(this.ink, x, y, w, h, x, y, w, h); v.drawImage(this.decal, x, y, w, h, x, y, w, h); if (this.ghost) { const q = this.ghost, k = q.size * 1.12; v.save(); v.beginPath(); v.rect(x, y, w, h); v.clip(); v.globalAlpha = .9; v.drawImage(q.art, q.x - k / 2, q.y - k / 2, k, k); v.restore(); } }
    }
    if (now - (this.lastStar || 0) > 66) {
      this.lastStar = now; const g = this.stars; if (this.points.length || this.hadStars) g.clearRect(0, 0, 512, 512); this.hadStars = this.points.length > 0; g.fillStyle = "#fff";
      for (const p of this.points) { const a = Math.sin(now / 420 + p.k * 5) ** 9 * p.s; if (a < .8) continue; const x = p.x / 2, y = p.y / 2; g.beginPath(); g.moveTo(x, y - a); g.quadraticCurveTo(x, y, x + a, y); g.quadraticCurveTo(x, y, x, y + a); g.quadraticCurveTo(x, y, x - a, y); g.quadraticCurveTo(x, y, x, y - a); g.fill(); }
    }
  }
  art() { this.finishFills(); return wearable(this, this.kit); }
  load({ paint, glitter, decal, points, touched, stuck }) {
    this.clear(); [paint, glitter, decal].forEach((c, i) => c && this.pens[i].drawImage(c, 0, 0));
    this.points = points || []; this.stuck = stuck || []; this.touched = new Set(touched); this.touch(0, 0, N, N); this.changed();
  }
}

// What a 3D toy wears: the drawing on paper, a mean colour per shape, and marks
// (red: glitter, green: stickers, which hide the lines under them).
export function wearable({ paint, glitter, decal }, kit, size = N) {
  const skin = canvas(size), g = skin.getContext("2d"); g.fillStyle = "#fffaf0"; g.fillRect(0, 0, size, size); if (kit.accents) g.drawImage(kit.accents,0,0,size,size); g.drawImage(paint, 0, 0, size, size); if (decal) g.drawImage(decal, 0, 0, size, size);
  const marks = canvas(512), m = marks.getContext("2d"), one = canvas(512), o = one.getContext("2d"); m.fillStyle = "#000"; m.fillRect(0, 0, 512, 512); m.globalCompositeOperation = "lighter";
  for (const [layer, colour] of [[glitter, "#f00"], [decal, "#0f0"]]) { if (!layer) continue; o.globalCompositeOperation = "copy"; o.drawImage(layer, 0, 0, 512, 512); o.globalCompositeOperation = "source-in"; o.fillStyle = colour; o.fillRect(0, 0, 512, 512); m.drawImage(one, 0, 0); }
  return { skin, marks, mean: mean(skin, kit.ids) };
}
function mean(skin, ids) {
  const n = 256, c = canvas(n), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(skin, 0, 0, n, n); const px = g.getImageData(0, 0, n, n).data, sum = Array.from({ length: 32 }, () => [0, 0, 0, 0]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = sum[ids[(y * 4 + 2) * N + x * 4 + 2]], i = (y * n + x) * 4; for (let k = 0; k < 3; k++) s[k] += px[i + k] ** 2; s[3]++; }
  return sum.map(s => (s[3] ? s.slice(0, 3).map(v => Math.sqrt(v / s[3]) / 255) : [1, .98, .94]));
}
export function readRegions(map) {
  const c = canvas(), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(map, 0, 0); const px = g.getImageData(0, 0, N, N).data, ids = new Uint8Array(N * N);
  for (let i = 0; i < ids.length; i++) ids[i] = Math.round(px[i * 4] / 8); return ids;
}
