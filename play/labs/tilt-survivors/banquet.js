// Banquet prototype (?banquet=1): a board four screens big. Plain shapes stand
// in for art. This file draws the big board, its objects and orders, moves the
// camera, and reads the thumbstick. The rules live in engine.js.
import * as THREE from "./vendor/three.module.min.js";

const TS = window.TiltSurvivors;
const { ARENA } = TS;
// Engine to scene, the same mapping render3d.js uses.
const sx = (x) => x - ARENA.w / 2;
const sz = (y) => -(y - ARENA.h / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mat = (color, opts) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });

function solid(geometry, material, y = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y; mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

function blockMesh(b) {
  const g = new THREE.Group(), r = b.r;
  if (b.kind === "stand") {
    const cream = mat("#fff6ea"), cake = mat("#f3a9bd"), icing = mat("#fffaf2");
    g.add(solid(new THREE.CylinderGeometry(r, r, 0.12, 40), cream, 0.06), solid(new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.4, 36), cake, 0.32),
      solid(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.08, 36), icing, 0.55), solid(new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.34, 32), cake, 0.76),
      solid(new THREE.SphereGeometry(r * 0.16, 16, 12), mat("#d5333f"), 1.02));
  } else if (b.kind === "pot") {
    const blue = mat("#3f8f93"), trim = mat("#f5e6c8");
    const body = solid(new THREE.SphereGeometry(r * 0.9, 28, 18), blue, r * 0.5); body.scale.y = 0.72;
    const spout = solid(new THREE.CylinderGeometry(r * 0.1, r * 0.17, r * 0.7, 12), blue, r * 0.6); spout.position.x = r * 0.85; spout.rotation.z = -0.9;
    const handle = solid(new THREE.TorusGeometry(r * 0.35, r * 0.08, 10, 24), blue, r * 0.55); handle.position.x = -r * 0.9;
    g.add(solid(new THREE.CylinderGeometry(r, r, 0.06, 36), trim, 0.03), body, spout, handle,
      solid(new THREE.CylinderGeometry(r * 0.42, r * 0.5, 0.1, 24), trim, r * 1.12), solid(new THREE.SphereGeometry(r * 0.13, 14, 10), trim, r * 1.25));
    g.rotation.y = b.id;
  } else {
    g.add(solid(new THREE.CylinderGeometry(r * 0.9, r * 0.8, 0.6, 24), mat("#f7b9cf", { transparent: true, opacity: 0.75 }), 0.3),
      solid(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.16, 24), mat("#c98a4a"), 0.68));
  }
  g.position.set(sx(b.x), 0, sz(b.y));
  return g;
}

export class Banquet {
  constructor(getRenderer) {
    this.getRenderer = getRenderer;
    this.group = null; this.meshes = new Map();
    this.x = this.z = 0;
    const el = (cls, text = "") => { const d = document.createElement("div"); d.className = cls; d.textContent = text; d.hidden = true; document.body.appendChild(d); return d; };
    this.pill = el("bq-pill");
    this.arrow = el("bq-arrow", "➤");
    this.base = el("bq-stick"); this.knob = document.createElement("i"); this.base.appendChild(this.knob);
    this.stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
  }

  get on() { return !!this.group; }
  get r() { return this.getRenderer(); }

  start(g) {
    this.stop();
    const r = this.r, W = g.arena.w, H = g.arena.h, mx = sx(W / 2), mz = sz(H / 2);
    const group = this.group = new THREE.Group();
    const wood = r.boardTex.bistro?.clone();
    if (wood) { wood.wrapS = wood.wrapT = THREE.MirroredRepeatWrapping; wood.repeat.set(2, 2); wood.needsUpdate = true; }
    const board = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, H), mat(wood ? "#ffffff" : "#ead1a6", { map: wood || null, roughness: 0.8 }));
    board.position.set(mx, -0.2, mz); board.receiveShadow = true;
    group.add(board);
    const rim = mat("#8a5a33"), t = 0.36;
    for (const [w, d, x, z] of [[W + 2 * t, t, 0, H / 2 + t / 2], [W + 2 * t, t, 0, -H / 2 - t / 2], [t, H, -W / 2 - t / 2, 0], [t, H, W / 2 + t / 2, 0]]) {
      const m = solid(new THREE.BoxGeometry(w, 0.5, d), rim, 0.05); m.position.x = mx + x; m.position.z = mz + z; group.add(m);
    }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, H + 60).rotateX(-Math.PI / 2), mat("#c08a8c", { roughness: 0.9 }));
    under.position.set(mx, -0.45, mz); group.add(under);
    // Coloured corners and a centre mark, so players can tell where they are.
    [["#e9a0a6", 0, 0], ["#8fc7c2", 1, 0], ["#f0c466", 0, 1], ["#a9b8e6", 1, 1]].forEach(([color, i, j]) => {
      const rug = new THREE.Mesh(new THREE.CircleGeometry(3.6, 48).rotateX(-Math.PI / 2), mat(color, { transparent: true, opacity: 0.5 }));
      rug.position.set(sx(i ? W - 4.5 : 4.5), 0.006, sz(j ? H - 5 : 5)); rug.receiveShadow = true; group.add(rug);
    });
    const centre = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.6, 56).rotateX(-Math.PI / 2), mat("#fff3dc", { transparent: true, opacity: 0.8 }));
    centre.position.set(mx, 0.006, mz); group.add(centre);
    for (const b of g.blocks) { const m = blockMesh(b); group.add(m); this.meshes.set(b.id, m); }
    // Orders: a beacon over the target and six cherries.
    this.beacon = new THREE.Group();
    const gold = new THREE.MeshBasicMaterial({ color: "#ffd23f" });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 20).rotateX(Math.PI), gold); cone.position.y = 1.5;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.9, depthWrite: false })); ring.position.y = 0.03;
    const bell = solid(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat("#f2c14e", { metalness: 0.3, roughness: 0.35 }), 0.06);
    this.beacon.add(cone, ring, bell);
    group.add(this.beacon);
    this.cherries = Array.from({ length: 6 }, () => {
      const c = new THREE.Group(), glow = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.9, depthWrite: false }));
      glow.position.y = 0.02;
      const stem = solid(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), mat("#4f7d3a"), 0.6); stem.rotation.z = 0.3;
      c.add(solid(new THREE.SphereGeometry(0.26, 18, 14), mat("#d5333f", { roughness: 0.3 }), 0.28), stem, glow);
      group.add(c); return c;
    });
    r.scene.add(group);
    // Crumbs roam past the first screen, so cached bounds would hide them.
    r.scene.traverse((o) => { if (o.isInstancedMesh) o.frustumCulled = false; });
    r.scene.add(r.sun.target);
    this.sunAt = this.sunAt || r.sun.position.clone();
    r.big = this;
    r.updateTableArt();
    this.follow(g, 1, g.player.x, g.player.y);
  }

  stop() {
    if (!this.group) return;
    const r = this.r;
    r.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
    this.group = null; this.meshes.clear(); this.x = this.z = 0;
    r.sun.position.copy(this.sunAt); r.sun.target.position.set(0, 0, 0);
    r.big = null;
    r.updateTableArt();
    this.pill.hidden = this.arrow.hidden = this.base.hidden = true;
    this.release();
  }

  // Keep the camera over the hero, leading a little, and stop at the rim.
  follow(g, ease, px, py, lead = 0) {
    const p = g.player, hw = ARENA.w / 2, hh = ARENA.h / 2;
    const x = clamp(px + p.vx * lead, hw, g.arena.w - hw), y = clamp(py + p.vy * lead, hh, g.arena.h - hh);
    this.x += (sx(x) - this.x) * ease; this.z += (sz(y) - this.z) * ease;
  }

  // Called by the renderer before it draws.
  update(g, frameDt, t, hx, hy, reduceMotion) {
    if (!g.banquet) return;
    this.follow(g, 1 - Math.exp(-frameDt / 0.16), hx, hy, reduceMotion ? 0 : 0.2);
    const sun = this.r.sun;
    sun.position.copy(this.sunAt); sun.position.x += this.x; sun.position.z += this.z;
    sun.target.position.set(this.x, 0, this.z);
    for (const b of g.blocks) if (!this.meshes.has(b.id)) { const m = blockMesh(b); this.group.add(m); this.meshes.set(b.id, m); }
    for (const [id, mesh] of this.meshes) mesh.visible = g.blocks.some((b) => b.id === id);
    const o = g.order;
    const bob = reduceMotion ? 0 : Math.sin(t * 4) * 0.12;
    this.beacon.visible = !!o && o.kind === "stand";
    if (this.beacon.visible) { this.beacon.position.set(sx(o.x), bob * 0.3, sz(o.y)); }
    this.cherries.forEach((c, i) => {
      const q = o && o.items[i];
      c.visible = !!q;
      if (q) c.position.set(sx(q.x), Math.max(0, bob), sz(q.y));
    });
  }

  // The order label and the arrow at the screen edge, after drawing.
  overlay(g, live) {
    const o = g.order, show = live && this.on && g.banquet && !!o;
    this.pill.hidden = !show;
    if (!show) { this.arrow.hidden = true; return; }
    const text = `${o.kind === "cherries" ? `Cherries ${o.total - o.items.length}/${o.total}` : o.kind === "jars" ? `Sugar jars ${o.total - o.left}/${o.total}` : o.kind === "pack" ? `Champions ${o.total - o.left}/${o.total}` : "Reach the gold bell"} · ${Math.ceil(o.life - o.t)}s`;
    if (this.pill.textContent !== text) this.pill.textContent = text;
    const hud = document.getElementById("hud").getBoundingClientRect();
    this.pill.style.top = `${hud.bottom + 6}px`;
    const w = innerWidth, h = innerHeight, s = this.r.project(o.x, o.y, 0.3), top = hud.bottom + 60, m = 34;
    const inside = s.x > m && s.x < w - m && s.y > top && s.y < h - m;
    this.arrow.hidden = inside;
    if (inside) return;
    const cx = w / 2, cy = (top + h) / 2, dx = s.x - cx, dy = s.y - cy;
    const k = Math.min((w / 2 - m) / Math.max(1, Math.abs(dx)), ((h - top) / 2 - m) / Math.max(1, Math.abs(dy)));
    // Bigger as the target nears, with a pulse when an order starts.
    const near = 1.5 - 0.7 * Math.min(1, Math.hypot(o.x - g.player.x, o.y - g.player.y) / 18);
    const pulse = o.t < 1.5 && !document.body.classList.contains("reduce-motion") ? 1 + 0.35 * Math.abs(Math.sin(o.t * 6)) : 1;
    this.arrow.style.transform = `translate(${cx + dx * k - 24}px, ${cy + dy * k - 24}px) rotate(${Math.atan2(dy, dx)}rad) scale(${(near * pulse).toFixed(2)})`;
  }

  // A thumbstick that appears where the thumb lands. Past its edge, the base
  // trails the thumb, so turning back always responds at once.
  press(e) {
    if (this.stick.id !== null) return;
    Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    this.base.hidden = false; this.drawStick();
  }
  move(e) {
    const s = this.stick;
    if (e.pointerId !== s.id) return;
    const R = 56, dx = e.clientX - s.ox, dy = e.clientY - s.oy, d = Math.hypot(dx, dy);
    if (d > R) { s.ox += dx * (1 - R / d); s.oy += dy * (1 - R / d); }
    s.x = (e.clientX - s.ox) / R; s.y = -(e.clientY - s.oy) / R;
    this.drawStick();
  }
  release(e) {
    if (e && e.pointerId !== this.stick.id) return;
    Object.assign(this.stick, { id: null, x: 0, y: 0 });
    this.base.hidden = true;
  }
  drawStick() {
    const s = this.stick;
    this.base.style.transform = `translate(${s.ox - 56}px, ${s.oy - 56}px)`;
    this.knob.style.transform = `translate(${s.x * 56}px, ${-s.y * 56}px)`;
  }

  // Aim just ahead of the hero: the further the push, the faster it goes.
  input(g, keys, tap) {
    let x = this.stick.x, y = this.stick.y;
    if (keys.x || keys.y) { const d = Math.hypot(keys.x, keys.y); x = keys.x / d; y = keys.y / d; }
    const push = Math.min(1, Math.hypot(x, y));
    const p = g.player;
    // Letting go brakes to a stop.
    if (push < 0.15) return { kind: "steer", tx: p.x, ty: p.y, tap };
    const reach = 0.75 * (push - 0.1) / 0.9 / Math.hypot(x, y);
    return { kind: "steer", tx: p.x + x * reach, ty: p.y + y * reach, tap };
  }
}
