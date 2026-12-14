// Little Jar Worlds: the room around the desk. A window behind the jar
// (sky that follows the mood: clouds, sunset, stars, rain on the pane),
// linen curtains that glow when the sun is behind them, wallpaper, a shelf,
// a picture and a few desk things. Everything here is far from the camera,
// so depth blur softens it into a cosy backdrop.
import * as THREE from "./vendor/three.module.min.js";

export const WINDOW = { x0: -5.6, x1: 1.6, y0: 1.2, y1: 7.6, z: -8 };

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
  return t;
}

export function woodTexture() {
  return canvasTex(512, 512, (x) => {
    x.fillStyle = "#a97a52"; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) {
      const y = (i * 4.3) % 512, a = 0.04 + (i % 7) * 0.012;
      x.strokeStyle = i % 3 ? `rgba(90,52,28,${a})` : `rgba(235,195,145,${a})`;
      x.lineWidth = 1 + (i % 4);
      x.beginPath();
      for (let k = 0; k <= 512; k += 16) x.lineTo(k, y + Math.sin(k * 0.013 + i) * 6 + Math.sin(k * 0.05 + i * 3) * 1.5);
      x.stroke();
    }
    for (let k = 0; k < 4; k++) { x.fillStyle = "rgba(60,35,20,0.22)"; x.fillRect(0, k * 128, 512, 2); }
  }, [3, 3]);
}

export class Room {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    scene.add(g);
    const W = WINDOW;
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });

    // walls: wallpaper with soft stripes and tiny sprigs
    const paper = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = "#efe2cf"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "rgba(214,190,160,0.35)" : "rgba(255,255,255,0.18)"; x.fillRect(i * 32, 0, 14, h); }
      x.fillStyle = "rgba(140,160,110,0.35)";
      for (let i = 0; i < 12; i++) { const px = (i * 53) % w, py = (i * 97) % h; x.beginPath(); x.ellipse(px, py, 3, 6, 0.6, 0, 6.3); x.fill(); }
    }, [6, 3]);
    const wallMat = this.wallMat = std("#ffffff", { map: paper });
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const top = 11, bottom = -7, L = -12, Rr = 12, back = W.z, front = 13;
    // back wall in four pieces around the window opening
    box(W.x0 - L, top - bottom, 0.3, wallMat, (L + W.x0) / 2, (top + bottom) / 2, back - 0.15);
    box(Rr - W.x1, top - bottom, 0.3, wallMat, (W.x1 + Rr) / 2, (top + bottom) / 2, back - 0.15);
    box(W.x1 - W.x0, top - W.y1, 0.3, wallMat, (W.x0 + W.x1) / 2, (W.y1 + top) / 2, back - 0.15);
    box(W.x1 - W.x0, W.y0 - bottom, 0.3, wallMat, (W.x0 + W.x1) / 2, (W.y0 + bottom) / 2, back - 0.15);
    box(0.3, top - bottom, front - back, wallMat, L, (top + bottom) / 2, (front + back) / 2);
    box(0.3, top - bottom, front - back, wallMat, Rr, (top + bottom) / 2, (front + back) / 2);
    box(Rr - L, top - bottom, 0.3, wallMat, 0, (top + bottom) / 2, front);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(Rr - L, front - back), std("#5b3d2a"));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, bottom, (front + back) / 2); g.add(floor);

    // window frame, mullions and sill
    const frame = std("#f6f0e6", { roughness: 0.6 });
    const fx = (W.x0 + W.x1) / 2, fy = (W.y0 + W.y1) / 2, fw = W.x1 - W.x0, fh = W.y1 - W.y0;
    box(fw + 0.5, 0.3, 0.4, frame, fx, W.y1, back);
    box(fw + 0.5, 0.3, 0.4, frame, fx, W.y0, back);
    box(0.3, fh, 0.4, frame, W.x0, fy, back);
    box(0.3, fh, 0.4, frame, W.x1, fy, back);
    box(0.16, fh, 0.25, frame, fx, fy, back - 0.1);
    box(fw, 0.16, 0.25, frame, fx, fy + 0.6, back - 0.1);
    box(fw + 1.2, 0.22, 1.1, frame, fx, W.y0 - 0.05, back + 0.45);
    // on the sill: a potted plant and a little vase
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 20), std("#c8714a")); pot.position.set(W.x0 + 1.2, W.y0 + 0.45, back + 0.45); g.add(pot);
    const leafM = std("#4f8a3a");
    for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), leafM); l.scale.set(0.5, 1.2, 0.25); l.position.set(pot.position.x + Math.sin(i * 0.9) * 0.35, W.y0 + 1.25 + (i % 3) * 0.25, back + 0.45 + Math.cos(i * 0.9) * 0.2); l.rotation.z = Math.sin(i * 0.9) * 0.6; g.add(l); }
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 0.7, 16), std("#7fa6c9", { roughness: 0.3 })); vase.position.set(W.x1 - 1.0, W.y0 + 0.4, back + 0.4); g.add(vase);

    // sky outside the window
    this.skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, night: { value: 0 }, rain: { value: 0 }, time: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.ShaderMaterial({
      fog: false, uniforms: this.skyU,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vUv; uniform vec3 top, bot, sun; uniform float night, rain, time;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 p = vUv;
          vec3 c = mix(bot, top, smoothstep(0.25, 0.85, p.y));
          // sun glow low on the left
          c += sun * smoothstep(0.45, 0.0, length((p - vec2(0.38, 0.42)) * vec2(1.0, 1.4))) * (1.0 - night) * 0.6;
          // clouds drifting
          float cl = n(p * vec2(4.0, 9.0) + vec2(time * 0.01, 0.0)) * 0.6 + n(p * vec2(9.0, 18.0) - vec2(time * 0.015, 0.0)) * 0.4;
          c = mix(c, mix(vec3(1.0, 0.97, 0.93), top * 0.6, night), smoothstep(0.55, 0.8, cl) * 0.55 * smoothstep(0.35, 0.7, p.y));
          // stars at night
          float st = step(0.996, h(floor(p * vec2(260.0, 190.0)))) * night * (1.0 - rain) * smoothstep(0.4, 0.8, p.y);
          c += vec3(st) * (0.6 + 0.4 * sin(time * 3.0 + h(floor(p * 260.0)) * 30.0));
          // distant hills and tree line
          float hill = 0.3 + n(vec2(p.x * 6.0, 1.0)) * 0.06 + n(vec2(p.x * 30.0, 4.0)) * 0.025;
          c = mix(c, mix(vec3(0.42, 0.55, 0.38), vec3(0.08, 0.1, 0.14), night) * mix(1.0, 0.7, rain), step(p.y, hill) * 0.85);
          // rain running down the pane
          float col = floor(p.x * 90.0); float r = h(vec2(col, 3.0));
          float drop = step(0.82, r) * smoothstep(0.03, 0.0, abs(fract(p.y * 3.0 + time * (0.15 + r * 0.3) + r * 7.0) - 0.5) - 0.45) ;
          c = mix(c, c * 0.6 + vec3(0.25, 0.3, 0.4), rain * 0.35);
          c += vec3(0.5, 0.6, 0.75) * drop * rain * 0.6;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sky.position.set(fx, fy + 1, back - 1.6);
    g.add(sky);

    // curtains: folded linen planes either side of the window
    this.curtainMat = std("#efe4d0", { side: THREE.DoubleSide, roughness: 1, emissive: new THREE.Color("#000000") });
    const cg = new THREE.PlaneGeometry(2.4, fh + 1.6, 40, 6);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const gather = 1 - (y + (fh + 1.6) / 2) / (fh + 1.6) * 0.15;
      pos.setX(i, x * gather);
      pos.setZ(i, Math.sin(x * 7.5) * 0.18 + Math.sin(x * 3.1) * 0.08);
    }
    cg.computeVertexNormals();
    for (const cx of [W.x0 - 0.7, W.x1 + 0.7]) { const c = new THREE.Mesh(cg, this.curtainMat); c.position.set(cx, fy + 0.2, back + 0.5); g.add(c); }
    box(fw + 4.5, 0.12, 0.12, std("#8a5a3a", { roughness: 0.5 }), fx, W.y1 + 0.95, back + 0.5);

    // right wall shelf with books and a jar; left wall picture
    const wood = std("#8a5a3a", { roughness: 0.6 });
    box(0.9, 0.15, 6, wood, Rr - 0.6, 4.2, -2);
    const cols = ["#b5523b", "#3f6f8f", "#d9a441", "#6b8f5a", "#8a6fb0"];
    for (let i = 0; i < 9; i++) box(0.6, 0.9 + (i % 3) * 0.2, 0.22, std(cols[i % cols.length]), Rr - 0.65, 4.7 + (i % 3) * 0.1, -4.5 + i * 0.27);
    const sj = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 20), std("#cfe3df", { transparent: true, opacity: 0.5, roughness: 0.1 })); sj.position.set(Rr - 0.65, 4.75, 0.3); g.add(sj);
    box(0.12, 2.6, 3.4, std("#d9a441", { roughness: 0.5 }), L + 0.2, 4.5, -1);
    box(0.1, 2.2, 3.0, std("#9cc0a8"), L + 0.27, 4.5, -1);

    g.traverse((o) => { if (o.isMesh) { o.receiveShadow = false; o.castShadow = false; o.userData.noPick = true; } });
  }

  update(m, time) {
    this.skyU.top.value.copy(m.bgTop); this.skyU.bot.value.copy(m.bgBot);
    this.skyU.sun.value.copy(m.sun); this.skyU.night.value = m.night; this.skyU.rain.value = m.rain; this.skyU.time.value = time;
    // backlit curtains glow in the day
    this.curtainMat.emissive.copy(m.sun).multiplyScalar(0.22 * (1 - m.night));
  }
}
