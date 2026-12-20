import { warningRange } from "./warning-range.js";
// Banquet draws the table and orders, follows the hero and reads the thumbstick.
// The rules live in engine.js.
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { assetBytes, assetURL, banquetArt } from "./assets.js";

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

// Each object is one mesh with painted corners, so a pot costs one draw call
// instead of six. Shapes are built once and shared between runs.
const blockMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const blockShapes = new Map();
function merged(parts) {
  const at = [], normal = [], color = [], c = new THREE.Color(), v = new THREE.Vector3();
  for (const [source, hex, place] of parts) {
    const geometry = source.toNonIndexed(), o = new THREE.Object3D();
    place(o); o.updateMatrix();
    const turn = new THREE.Matrix3().getNormalMatrix(o.matrix), p = geometry.attributes.position, n = geometry.attributes.normal;
    c.set(hex);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); at.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize(); normal.push(v.x, v.y, v.z);
      color.push(c.r, c.g, c.b);
    }
    source.dispose(); geometry.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return out;
}
function blockShape(kind, r) {
  const y = (h) => (o) => { o.position.y = h; };
  if (kind === "stand") return merged([
    [new THREE.CylinderGeometry(r, r, 0.12, 32), "#fff6ea", y(0.06)], [new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.4, 28), "#d1a583", y(0.32)],
    [new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.08, 28), "#fffaf2", y(0.55)], [new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.34, 24), "#d1a583", y(0.76)],
    [new THREE.SphereGeometry(r * 0.16, 14, 10), "#d5333f", y(1.02)]]);
  if (kind === "pot") return merged([
    [new THREE.CylinderGeometry(r, r, 0.06, 32), "#f5e6c8", y(0.03)],
    [new THREE.SphereGeometry(r * 0.9, 24, 16), "#3f8f93", (o) => { o.position.y = r * 0.5; o.scale.y = 0.72; }],
    [new THREE.CylinderGeometry(r * 0.1, r * 0.17, r * 0.7, 12), "#3f8f93", (o) => { o.position.set(r * 0.85, r * 0.6, 0); o.rotation.z = -0.9; }],
    [new THREE.TorusGeometry(r * 0.35, r * 0.08, 8, 20), "#3f8f93", (o) => { o.position.set(-r * 0.9, r * 0.55, 0); }],
    [new THREE.CylinderGeometry(r * 0.42, r * 0.5, 0.1, 20), "#f5e6c8", y(r * 1.12)], [new THREE.SphereGeometry(r * 0.13, 12, 8), "#f5e6c8", y(r * 1.25)]]);
  return merged([[new THREE.CylinderGeometry(r * 0.9, r * 0.8, 0.6, 24), "#aacacb", y(0.3)], [new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.16, 24), "#9e7456", y(0.68)]]);
}
function blockMesh(b, model) {
  const key = b.kind + b.r;
  if (!model && !blockShapes.has(key)) blockShapes.set(key, blockShape(b.kind, b.r));
  const mesh = model || new THREE.Mesh(blockShapes.get(key), blockMaterial);
  mesh.castShadow = mesh.receiveShadow = mesh.userData.shared = true;
  if (b.kind === "pot") mesh.rotation.y = b.id;
  mesh.position.set(sx(b.x), 0, sz(b.y));
  return mesh;
}

export class Banquet {
  constructor(getRenderer) {
    this.getRenderer = getRenderer;
    this.group = null; this.meshes = new Map();
    this.models = {};
    this.board = this.grain = null;
    this.artReady = null;
    this.x = this.z = 0; this.measured = 0; this.hudBottom = 0;
    const el = (cls, text = "") => { const d = document.createElement("div"); d.className = cls; d.textContent = text; d.hidden = true; document.body.appendChild(d); return d; };
    this.pill = el("bq-pill");
    this.arrow = el("bq-arrow", "➤");
    this.target = el("bq-target");
    this.hint = el("bq-stick bq-demo");
    this.hint.appendChild(document.createElement("i"));
    this.radius = 56;
    this.warnings = [];
    this.addWarning = () => el("dash-warning", "!");
    this.hud = document.getElementById("hud");
    this.base = el("bq-stick"); this.knob = document.createElement("i"); this.base.appendChild(this.knob);
    this.stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
  }

  get on() { return !!this.group; }
  get r() { return this.getRenderer(); }

  prepareArt() {
    if (this.artReady) return this.artReady;
    const models = new GLTFLoader(), textures = new THREE.TextureLoader();
    const texture = async (file) => textures.loadAsync(assetURL(file)).catch(() => null);
    this.artReady = Promise.all([
      texture(banquetArt.board).then((map) => {
        if (map) map.colorSpace = THREE.SRGBColorSpace;
        this.board = map;
      }),
      texture(banquetArt.grain).then((map) => {
        if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true; }
        this.grain = map;
      }),
      ...Object.entries(banquetArt.models).map(async ([kind, file]) => {
        try {
          const { scene } = await models.parseAsync(await assetBytes(file), "");
          scene.updateMatrixWorld(true);
          const pieces = [];
          scene.traverse((node) => { if (node.isMesh) pieces.push(node); });
          if (pieces.length !== 1 || Array.isArray(pieces[0].material)) return;
          const [mesh] = pieces;
          mesh.geometry.applyMatrix4(mesh.matrixWorld);
          this.models[kind] = mesh;
        } catch { /* An unavailable prop uses the procedural shape. */ }
      })
    ]);
    return this.artReady;
  }

  model(kind) {
    const source = this.models[kind];
    if (!source) return null;
    const mesh = new THREE.Mesh(source.geometry, source.material);
    mesh.castShadow = mesh.receiveShadow = mesh.userData.shared = true;
    return mesh;
  }

  boardMaterial(fallback, W, H) {
    const map = this.board || fallback;
    const material = new THREE.MeshLambertMaterial({ color: map ? "#ffffff" : "#ead1a6", map });
    if (this.board && this.grain) {
      // Apply the tile in the board's draw, preserving contrast with a light mix.
      material.onBeforeCompile = (shader) => {
        shader.uniforms.banquetGrain = { value: this.grain };
        shader.uniforms.banquetGrainRepeat = { value: new THREE.Vector2(W, H) };
        shader.fragmentShader = "uniform sampler2D banquetGrain;\nuniform vec2 banquetGrainRepeat;\n" +
          shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
          float woodGrain = texture2D(banquetGrain, vMapUv * banquetGrainRepeat).r;
          diffuseColor.rgb *= mix(1.0, woodGrain, 0.12);`);
      };
    }
    return material;
  }

  start(g) {
    this.stop();
    const r = this.r, W = g.arena.w, H = g.arena.h, mx = sx(W / 2), mz = sz(H / 2);
    const group = this.group = new THREE.Group();
    const bistro = g.table === "bistro";
    const surface = bistro && this.board ? null : r.boardTex[g.table]?.clone();
    if (surface) { surface.wrapS = surface.wrapT = THREE.MirroredRepeatWrapping; surface.repeat.set(2, 2); surface.needsUpdate = true; }
    const material = bistro ? this.boardMaterial(surface, W, H) : new THREE.MeshLambertMaterial({ map: surface });
    const board = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, H), material);
    board.position.set(mx, -0.2, mz); board.receiveShadow = true;
    group.add(board);
    const rim = this.model("rim");
    if (rim) {
      rim.position.set(mx, 0, mz);
      group.add(rim);
    } else {
      const woodEdge = mat("#8a5a33"), t = 0.36;
      for (const [w, d, x, z] of [[W + 2 * t, t, 0, H / 2 + t / 2], [W + 2 * t, t, 0, -H / 2 - t / 2], [t, H, -W / 2 - t / 2, 0], [t, H, W / 2 + t / 2, 0]]) {
        const mesh = solid(new THREE.BoxGeometry(w, 0.5, d), woodEdge, 0.05);
        mesh.position.x = mx + x; mesh.position.z = mz + z;
        group.add(mesh);
      }
    }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, H + 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: "#c08a8c" }));
    under.position.set(mx, -0.45, mz); group.add(under);
    if (!this.board) {
      // Coloured corners and a centre mark, so players can tell where they are.
      [["#e9a0a6", 0, 0], ["#8fc7c2", 1, 0], ["#f0c466", 0, 1], ["#a9b8e6", 1, 1]].forEach(([color, i, j]) => {
        const rug = new THREE.Mesh(new THREE.CircleGeometry(3.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false }));
        rug.position.set(sx(i ? W - 4.5 : 4.5), 0.006, sz(j ? H - 5 : 5)); group.add(rug);
      });
      const centre = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.6, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff3dc", transparent: true, opacity: 0.8, depthWrite: false }));
      centre.position.set(mx, 0.006, mz); group.add(centre);
    }
    for (const b of g.blocks) { const m = blockMesh(b, this.model(b.kind)); group.add(m); this.meshes.set(b.id, m); }
    // Orders: a beacon over the target and six cherries.
    this.beacon = new THREE.Group();
    const gold = new THREE.MeshBasicMaterial({ color: "#ffd23f" });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 20).rotateX(Math.PI), gold); cone.position.y = 1.5;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.9, depthWrite: false })); ring.position.y = 0.03;
    const bell = this.model("bell") || solid(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat("#f2c14e", { metalness: 0.3, roughness: 0.35 }), 0.06);
    this.beacon.add(cone, ring, bell); this.beacon.visible = false;
    group.add(this.beacon);
    this.cherries = Array.from({ length: 6 }, () => {
      const c = new THREE.Group(), glow = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.9, depthWrite: false }));
      glow.position.y = 0.02;
      const cherry = this.model("cherry");
      if (cherry) c.add(cherry, glow);
      else {
        const stem = solid(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), mat("#4f7d3a"), 0.6);
        stem.rotation.z = 0.3;
        c.add(solid(new THREE.SphereGeometry(0.26, 18, 14), mat("#d5333f", { roughness: 0.3 }), 0.28), stem, glow);
      }
      c.visible = false;
      group.add(c); return c;
    });
    // Flat marks sit under the hero and enemies. Reuse them for every order.
    this.seam = new THREE.Group();
    this.stopZone = new THREE.Group();
    group.add(this.seam, this.stopZone);
    const stripe = (parent, x, z, width, depth, angle, color) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(x, 0.022, z);
      mesh.rotation.y = angle;
      parent.add(mesh);
    };
    if (g.table === "picnic") {
      for (let i = -5; i <= 5; i++) stripe(this.seam, i / 5, 0, 0.12, 0.085, 0, "#663237");
      for (const dir of [-1, 1]) stripe(this.seam, dir, 0, 0.075, 0.66, 0, "#663237");
    }
    if (g.table === "freezer") {
      for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
        stripe(this.stopZone, 1.55 + i * 0.72, side * 0.23, 0.61, 0.13, -side * 0.9, "#275777");
      }
      for (let i = -2; i <= 2; i++) stripe(this.stopZone, i * 0.3, 0, 0.085, 1.65 - Math.abs(i) * 0.2, -0.35, "#589abb");
    }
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
    this.group.traverse((o) => { if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); if (o.material.map !== this.board) o.material.map?.dispose(); o.material.dispose(); } });
    this.group = null; this.meshes.clear(); this.x = this.z = 0;
    r.sun.position.copy(this.sunAt); r.sun.target.position.set(0, 0, 0);
    r.big = null;
    r.updateTableArt();
    this.target.hidden = this.hint.hidden = this.pill.hidden = this.arrow.hidden = this.base.hidden = true;
    this.dashWarnings(null, false);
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
    for (const b of g.blocks) if (!this.meshes.has(b.id)) { const m = blockMesh(b, this.model(b.kind)); this.group.add(m); this.meshes.set(b.id, m); }
    for (const [id, mesh] of this.meshes) if (!g.blocks.some((b) => b.id === id)) { this.group.remove(mesh); this.meshes.delete(id); }
    const o = g.order;
    const bob = reduceMotion ? 0 : Math.sin(t * 4) * 0.12;
    this.seam.visible = o?.kind === "slide";
    if (this.seam.visible) {
      this.seam.position.set(sx(o.centre), 0, sz(o.y));
      this.seam.scale.x = o.span;
    }
    this.stopZone.visible = !!o?.brake;
    if (this.stopZone.visible) {
      this.stopZone.position.set(sx(o.x), 0, sz(o.y));
      this.stopZone.rotation.y = o.angle;
      this.stopZone.scale.x = o.length / 3.4;
    }
    this.beacon.visible = !!o && (o.kind === "stand" || this.seam.visible || this.stopZone.visible);
    if (this.beacon.visible) { this.beacon.position.set(sx(o.x), bob * 0.3, sz(o.y)); }
    this.cherries.forEach((c, i) => {
      const q = o && o.items[i];
      c.visible = !!q;
      if (q) c.position.set(sx(q.x), Math.max(0, bob), sz(q.y));
    });
  }

  // The order label and the arrow at the screen edge, after drawing.
  overlay(g, live) {
    this.dashWarnings(g, live && this.on && g.banquet);
    const o = g.order, show = live && this.on && g.banquet && !!o;
    this.hint.hidden = !(live && this.on && this.hintSide && g.banquet && g.time < 5);
    if (!this.hint.hidden) {
      const x = this.hintSide === "left" ? 74 : innerWidth - 74;
      this.hint.style.transform = `translate(${x - 56}px, ${innerHeight - 188}px) scale(${this.radius / 56})`;
    }
    this.target.hidden = true;
    this.pill.hidden = !show;
    if (!show) { this.arrow.hidden = true; return; }
    const label = o.kind === "cherries" ? `Collect cherries ${o.total - o.items.length}/${o.total}`
      : o.kind === "jars" ? `Break jars ${o.total - o.left}/${o.total}`
      : o.kind === "pack" ? `Beat champions ${o.total - o.left}/${o.total}`
      : o.kind === "slide" ? `Catch the bell ${o.direction > 0 ? "→" : "←"}`
      : o.brake ? (o.inside ? "Hold still" : "Stop inside the ring") : "Reach the gold bell";
    const text = `${label} · ${Math.ceil(o.life - o.t)}s`;
    if (this.pill.textContent !== text) this.pill.textContent = text;
    // Measuring the page is slow, so check the score bar's height now and then.
    if (!(this.measured++ % 30)) { this.hudBottom = document.getElementById("hud").getBoundingClientRect().bottom; this.pill.style.top = `${this.hudBottom + 6}px`; }
    const w = innerWidth, h = innerHeight, s = this.r.project(o.x, o.y, 0.3), top = this.hudBottom + 60, m = 34;
    const inside = s.x > m && s.x < w - m && s.y > top && s.y < h - m;
    this.arrow.hidden = inside;
    if (inside) {
      this.target.hidden = false;
      this.target.style.transform = `translate(${s.x - 22}px, ${s.y - 22}px)`;
      return;
    }
    const cx = w / 2, cy = (top + h) / 2, dx = s.x - cx, dy = s.y - cy;
    const k = Math.min((w / 2 - m) / Math.max(1, Math.abs(dx)), ((h - top) / 2 - m) / Math.max(1, Math.abs(dy)));
    // Bigger as the target nears, with a pulse when an order starts.
    const near = 1.5 - 0.7 * Math.min(1, Math.hypot(o.x - g.player.x, o.y - g.player.y) / 18);
    const pulse = o.t < 1.5 && !document.body.classList.contains("reduce-motion") ? 1 + 0.35 * Math.abs(Math.sin(o.t * 6)) : 1;
    this.arrow.style.transform = `translate(${cx + dx * k - 24}px, ${cy + dy * k - 24}px) rotate(${Math.atan2(dy, dx)}rad) scale(${(near * pulse).toFixed(2)})`;
  }

  // Clip the projected dash segment to the visible arena, even between orders.
  dashWarnings(g, active) {
    let used = 0;
    if (active) {
      const top = Math.max(72, this.hudBottom + 14), right = innerWidth - 18, bottom = innerHeight - 30;
      const warn = (c, length) => {
        if (c.mode !== "aim" || c.frozen > 0 || c.state === "dead") return;
        const a = this.r.project(c.x, c.y, 0.2);
        if (a.x >= 18 && a.x <= right && a.y >= top && a.y <= bottom) return;
        length = warningRange(g, c, c.dx, c.dy, length, !!c.kind);
        const end = this.r.project(c.x + c.dx * length, c.y + c.dy * length, 0.2);
        const dx = end.x - a.x, dy = end.y - a.y;
        let t = 0;
        for (const [v, delta, lo, hi] of [[a.x, dx, 18, right], [a.y, dy, top, bottom]]) {
          if (v < lo && delta <= 0 || v > hi && delta >= 0) return;
          if (v < lo || v > hi) t = Math.max(t, ((v < lo ? lo : hi) - v) / delta);
        }
        const x = a.x + t * dx, y = a.y + t * dy;
        if (t > 1 || x < 17 || x > right + 1 || y < top - 1 || y > bottom + 1) return;
        const mark = this.warnings[used] ??= this.addWarning();
        used++; mark.hidden = false;
        mark.style.transform = `translate(${x - 14}px, ${y - 14}px)`;
      };
      for (const c of g.crumbs) if (c.type === "sprinkle") warn(c, 9.5 * 0.55);
      for (const b of g.bosses) if (b.kind === "donut" || b.kind === "meatball") warn(b, b.kind === "donut" ? 11.9 : 7.7);
    }
    for (; used < this.warnings.length; used++) this.warnings[used].hidden = true;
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
    const R = this.radius, dx = e.clientX - s.ox, dy = e.clientY - s.oy, d = Math.hypot(dx, dy);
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
    this.base.style.transform = `translate(${s.ox - 56}px, ${s.oy - 56}px) scale(${this.radius / 56})`;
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
