import * as THREE from "./vendor/three.module.min.js";
import { R, FLOOR } from "./ground.js";

// Basin level is absolute. Flood only connected low cells. A single gesture
// fills one basin; a second tap can raise it past a saddle into another.
export class Pond {
  constructor(ground) {
    this.ground = ground;
    this.n = Math.sqrt(ground.H.length);
    this.dx = 2 * R / this.n;
    this.level = new Float32Array(ground.H.length);
    this.cells = [];
    const geo = new THREE.PlaneGeometry(this.dx * 1.01, this.dx * 1.01).rotateX(-Math.PI/2);
    const mat = new THREE.MeshStandardMaterial({
      color: "#40b5c2", roughness: .15, transparent: true, opacity: .76,
      emissive: "#093f51", depthWrite: false,
    });
    // Clip the outer cells to the glass and catch a soft rim highlight.
    mat.onBeforeCompile = shader => {
      shader.vertexShader = "varying vec2 surfaceXZ;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nsurfaceXZ = (instanceMatrix * vec4(position,1.)).xz;");
      shader.fragmentShader = "varying vec2 surfaceXZ;\n" + shader.fragmentShader.replace(
        "#include <color_fragment>", `#include <color_fragment>
        float shore = length(surfaceXZ);
        if (shore > ${R}) discard;
        diffuseColor.rgb += vec3(.12,.27,.22)*smoothstep(.88,.94,shore);`);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, this.level.length);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.rings = Array.from({length: 4}, () => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 40),
        new THREE.MeshBasicMaterial({color: "#d1ffff", transparent: true, depthWrite: false}));
      ring.rotation.x = -Math.PI/2;
      ring.renderOrder = 2;
      ring.visible = false;
      ground.group.add(ring);
      return ring;
    });
    ground.group.add(this.mesh);
    this.timer = 0;
  }
  clear() {
    this.level.fill(0);
    this.cells = [];
    this.mesh.count = 0;
    for (const ring of this.rings) ring.visible = false;
  }
  at(x,z) { return this.level[this.ground.cell(x,z)] || 0; }
  bank(x,z) {
    return !this.at(x,z) && this.cells.some(p => (p.x-x)**2 + (p.z-z)**2 <= .22**2);
  }
  fill(x,z,drain) {
    const g = this.ground, start = g.cell(x,z), old = this.level[start];
    if (drain && !old) return;
    const level = drain ? 0 : Math.min(1.16, Math.max(old, FLOOR + g.H[start]) + .035);
    const stack = [start], seen = new Uint8Array(this.level.length);
    while (stack.length) {
      const c = stack.pop();
      if (seen[c] || !g.inside[c]) continue;
      seen[c] = 1;
      if (drain ? this.level[c] !== old : FLOOR + g.H[c] >= level || this.level[c] > level) continue;
      this.level[c] = level;
      const i = c % this.n;
      if (i) stack.push(c-1);
      if (i < this.n-1) stack.push(c+1);
      stack.push(c-this.n, c+this.n);
    }
    this.refresh();
  }
  refresh() {
    const m = new THREE.Matrix4(), cells = [];
    for (let c = 0; c < this.level.length; c++) {
      const y = this.level[c];
      if (!y) continue;
      if (y <= FLOOR + this.ground.H[c]) { this.level[c] = 0; continue; }
      const x = (c % this.n + .5) * this.dx - R;
      const z = (Math.floor(c / this.n) + .5) * this.dx - R;
      this.mesh.setMatrixAt(cells.length, m.makeTranslation(x,y,z));
      cells.push({x,y,z});
    }
    this.mesh.count = cells.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cells = cells;
  }
  ripple(x,z) {
    const ring = this.rings.find(r => !r.visible);
    const y = this.at(x,z);
    if (!ring || !y) return;
    ring.position.set(x,y+.005,z);
    ring.scale.setScalar(.01);
    ring.visible = true;
  }
  animate(dt,rain) {
    if (rain && this.cells.length && (this.timer -= dt) <= 0) {
      this.timer = .32;
      const p = this.cells[Math.floor(Math.random()*this.cells.length)];
      this.ripple(p.x,p.z);
    }
    for (const ring of this.rings) if (ring.visible) {
      const r = ring.scale.x + dt*.18;
      ring.scale.setScalar(r);
      ring.material.opacity = Math.max(0, .8 - r*5);
      ring.visible = r < .16 && !!this.at(ring.position.x,ring.position.z);
    }
  }
}
