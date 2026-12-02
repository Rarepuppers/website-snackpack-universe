// Code-drawn expressions batched into one depth-tested draw call.
import * as THREE from "./vendor/three.module.min.js";

const MOODS = ["smile", "blink", "up", "sweat", "sleep", "cheer", "left", "right", "down"];
const ANIMATED = 16;
const FALLBACK = {
  crumb: [0, 0.025, 0.25], cracker: [0, 0.08, 0.2], cookie: [0, 0.11, 0.24],
  cheese: [-0.3, 0.055, 0.505], donut: [0, 0.50, 0.26], sandwich: [0, 0.35, 0.55],
  pie: [0, 0.16, 0.5], pizza: [0, 0.40, 0.21], cake: [0, 0.52, 0.70],
  burger: [0, 0.55, 0.98], hamper: [0, -0.2, 0.83]
};

function drawAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 96 * MOODS.length;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const oval = (x, y, rx, ry, color) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  };
  const ink = "#382028";
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  for (const mood of MOODS) {
    const closed = mood === "blink" || mood === "sleep" || mood === "cheer";
    for (const x of [-24, 24]) {
      if (closed) {
        ctx.beginPath(); ctx.moveTo(48 + x - 8, 41);
        ctx.quadraticCurveTo(48 + x, mood === "cheer" ? 28 : 47, 48 + x + 8, 41);
        ctx.stroke();
      } else {
        const dx = mood === "left" ? -3 : mood === "right" ? 3 : 0;
        const dy = mood === "up" || mood === "sweat" ? -4 : mood === "down" ? 3 : 0;
        oval(48 + x, 40, 10, 13, "#fff7e7");
        oval(48 + x + dx, 41 + dy, 6.5, 8, ink);
        oval(46 + x + dx, 38 + dy, 2.3, 2.8, "#fff7e7");
      }
    }
    if (mood === "cheer" || mood === "sleep") {
      oval(48, 64, mood === "cheer" ? 12 : 5, mood === "cheer" ? 9 : 4, ink);
      if (mood === "cheer") oval(48, 68, 6, 3, "#ec8b91");
    } else {
      const worried = mood === "up" || mood === "sweat";
      ctx.beginPath(); ctx.moveTo(39, worried ? 65 : 60);
      ctx.quadraticCurveTo(48, worried ? 53 : 73, 57, worried ? 65 : 60);
      ctx.stroke();
    }
    if (mood === "sweat") {
      ctx.beginPath(); ctx.moveTo(88, 16); ctx.quadraticCurveTo(75, 31, 85, 34);
      ctx.quadraticCurveTo(95, 35, 88, 16); ctx.fillStyle = "#53cbf4"; ctx.fill();
    }
    ctx.translate(96, 0);
  }
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.generateMipmaps = false;
  atlas.minFilter = THREE.LinearFilter;
  return atlas;
}

export class SnackFaces {
  constructor(scene) {
    this.scene = scene;
    this.enabled = true;
    this.anchors = [];
    this.candidates = [];
    this.matrix = new THREE.Matrix4();
    this.material = new THREE.MeshBasicMaterial({ map: drawAtlas(), alphaTest: 0.4, toneMapped: false });
    this.material.onBeforeCompile = (shader) => {
      shader.vertexShader = "attribute float faceTile;\n" + shader.vertexShader.replace(
        "#include <uv_vertex>", `#include <uv_vertex>\n vMapUv.x = (vMapUv.x + faceTile) / ${MOODS.length}.0;`
      );
    };
    this.reserve(64);
    this.onContact = (contact) => {
      this.touched.set(contact.getFixtureA().getBody(), this.game.time);
      this.touched.set(contact.getFixtureB().getBody(), this.game.time);
    };
  }

  reserve(capacity) {
    if (this.batch) {
      this.scene.remove(this.batch);
      this.batch.geometry.dispose();
      this.batch.dispose();
    }
    const geometry = new THREE.PlaneGeometry(2, 2);
    this.tiles = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("faceTile", this.tiles);
    this.batch = new THREE.InstancedMesh(geometry, this.material, capacity);
    this.batch.count = 0;
    this.batch.frustumCulled = false;
    this.batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.batch);
  }

  setAnchor(tier, template, snack) {
    const anchor = template.getObjectByName("face");
    const point = anchor ? anchor.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(...FALLBACK[snack.id]);
    const spacing = anchor ? anchor.getWorldScale(new THREE.Vector3()).x : Math.min(0.89, snack.halfW * 0.65);
    const orientation = anchor ? anchor.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    // The eye centres are one spacing apart and sit above the middle of the tile.
    point.add(new THREE.Vector3(0, -spacing / 6, 0.012).applyQuaternion(orientation));
    this.anchors[tier] = new THREE.Matrix4().compose(point, orientation, new THREE.Vector3(spacing, spacing, 1));
  }

  reset(game) {
    if (this.game) this.game.world.off("begin-contact", this.onContact);
    this.game = game;
    this.touched = new WeakMap();
    this.states = new WeakMap();
    this.merge = null;
    game.world.on("begin-contact", this.onContact);
  }

  onEvent(ev) {
    if (ev.type === "merge" || ev.type === "packed") this.merge = { ...ev, at: this.game.time };
  }

  updateMood(s, state, g, reduced, nearbyMerge) {
    const pose = s.body.getPosition();
    if (s.over > 0) return "sweat";
    if (s.landed && s.fixture.getAABB(0).upperBound.y >= g.line - 1) return "up";
    if (nearbyMerge && !reduced) {
      const dx = nearbyMerge.x - pose.x, dy = nearbyMerge.y - pose.y;
      if (nearbyMerge.tier >= 7) return "cheer";
      const a = s.body.getAngle(), c = Math.cos(a), sin = Math.sin(a);
      const x = dx * c + dy * sin, y = dy * c - dx * sin;
      return Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "down" : "up");
    }
    const idleSince = this.touched.get(s.body) ?? s.born;
    if (s.landed && !s.body.isAwake() && g.time - idleSince >= 20) return "sleep";
    if (reduced) return "smile";
    if (g.time > state.blinkAt + 0.13) state.blinkAt = g.time + 3 + Math.random() * 4;
    return g.time >= state.blinkAt ? "blink" : "smile";
  }

  add(object, tier, tile) {
    object.updateWorldMatrix(true, false);
    const i = this.batch.count++;
    this.batch.setMatrixAt(i, this.matrix.multiplyMatrices(object.matrixWorld, this.anchors[tier]));
    this.tiles.setX(i, tile);
  }

  draw(g, meshes, held, next, reduced) {
    this.batch.count = 0;
    if (!this.enabled) return;
    if (g.snacks.length + 2 > this.tiles.count) this.reserve(this.tiles.count * 2 + g.snacks.length);
    const merge = this.merge && g.time - this.merge.at < 0.65 ? this.merge : null;
    const candidates = this.candidates;
    candidates.length = 0;
    for (const s of g.snacks) {
      let state = this.states.get(s.body);
      if (!state) {
        state = { snack: s, tile: 0, blinkAt: g.time + 3 + Math.random() * 4 };
        this.states.set(s.body, state);
      }
      const pose = s.body.getPosition();
      const mergeDistance = merge ? (pose.x - merge.x) ** 2 + (pose.y - merge.y) ** 2 : Infinity;
      state.nearbyMerge = mergeDistance <= 4 ? merge : null;
      state.priority = s.over > 0 ? -2 : state.nearbyMerge ? -1 : (pose.x - g.aim) ** 2 + (pose.y - g.line) ** 2;
      candidates.push(state);
    }
    if (candidates.length > ANIMATED) candidates.sort((a, b) => a.priority - b.priority || a.snack.id - b.snack.id);
    for (let i = 0; i < candidates.length; i++) {
      const state = candidates[i], s = state.snack;
      if (i < ANIMATED) state.tile = MOODS.indexOf(this.updateMood(s, state, g, reduced, state.nearbyMerge));
      this.add(meshes.get(s.id), s.tier, state.tile);
    }
    if (held.visible) this.add(held, g.current, 0);
    if (next.visible) this.add(next, g.next, 0);
    this.batch.instanceMatrix.needsUpdate = true;
    this.tiles.needsUpdate = true;
  }
}
