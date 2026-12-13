// Little Jar Worlds: renderer, jar, desk, moods and post effects.
// Quality tiers: high = HDR render target with MSAA, bloom, tilt-shift blur,
// 2048 shadows, 8 moss shells; low = straight to screen, 1024 shadows, 4 shells.
import * as THREE from "./vendor/three.module.min.js";
import { R, FLOOR } from "./ground.js";

export const MOODS = [
  { id: "morning", name: "Sunny Morning", sun: "#fff1d6", sunI: 3.0, sunDir: [-3, 5, 2.5], hemiSky: "#dfeeff", hemiGround: "#b59a7a", hemiI: 1.1, bgTop: "#cfe4f2", bgBot: "#f3e6d0", fog: "#efe2cc", exposure: 1.0, grade: [1.0, 1.0, 1.0], rain: 0, flies: 0, motes: 1, night: 0 },
  { id: "golden", name: "Golden Hour", sun: "#ffb469", sunI: 3.4, sunDir: [-4, 2.2, -1.2], hemiSky: "#ffd9b0", hemiGround: "#8a5a3a", hemiI: 0.8, bgTop: "#f6b98a", bgBot: "#f3d2a8", fog: "#e9c39a", exposure: 1.0, grade: [1.06, 0.98, 0.88], rain: 0, flies: 0, motes: 1, night: 0 },
  { id: "rain", name: "Rainy Night", sun: "#9fb6ff", sunI: 0.5, sunDir: [3, 5, -2], hemiSky: "#41557a", hemiGround: "#1d1a22", hemiI: 0.45, bgTop: "#1d2840", bgBot: "#2c3550", fog: "#26304a", exposure: 1.1, grade: [0.88, 0.95, 1.1], rain: 1, flies: 0, motes: 0, night: 1 },
  { id: "dusk", name: "Firefly Dusk", sun: "#c59cff", sunI: 0.8, sunDir: [-3, 3, -3], hemiSky: "#6a5a9a", hemiGround: "#2a2230", hemiI: 0.55, bgTop: "#3b3466", bgBot: "#7a5a78", fog: "#4a3d5e", exposure: 1.05, grade: [0.98, 0.95, 1.08], rain: 0, flies: 1, motes: 0, night: 1 },
];

export const JAR = { r: 1.0, shoulder: 1.75, neckR: 0.66, top: 2.42 };
export function rimSockets() {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    out.push(new THREE.Vector3(Math.sin(a) * (JAR.neckR - 0.07), JAR.top - 0.32, Math.cos(a) * (JAR.neckR - 0.07)));
  }
  return out;
}

function pickQuality() {
  const q = new URLSearchParams(location.search).get("q");
  if (q === "low" || q === "high") return q;
  const mem = navigator.deviceMemory || 4;
  return mem <= 3 ? "low" : "high";
}

const FS_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export class Stage {
  constructor(canvas) {
    this.quality = pickQuality();
    this.post = this.quality === "high";
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.post, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, this.quality === "high" ? 2 : 1.5);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    this.orbit = { az: 0.35, pol: 1.18, dist: 7.4, target: new THREE.Vector3(0, 1.05, 0) };
    this.blur = 1; // tilt-shift strength, photo mode changes it
    this.time = 0;
    this.moodIndex = 0;
    this.mood = this.blendMood(MOODS[0], MOODS[0], 1);
    this.moodFrom = this.mood; this.moodTo = MOODS[0]; this.moodT = 1;

    this.buildLights();
    this.buildRoom();
    this.buildJar();
    this.buildDial();
    this.buildParticles();
    if (this.post) this.buildPost();
    this.resize();
  }

  // ---------- world ----------
  buildLights() {
    this.hemi = new THREE.HemisphereLight("#ffffff", "#886644", 1);
    this.sun = new THREE.DirectionalLight("#ffffff", 3);
    this.sun.castShadow = true;
    const s = this.quality === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(s, s);
    const c = this.sun.shadow.camera; // tight: only the jar and a little desk
    c.left = -2.2; c.right = 2.2; c.top = 2.6; c.bottom = -2.2; c.near = 0.5; c.far = 16;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.lamps = []; // pool of point lights shared by lit props
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight("#ffc56b", 0, 1.6, 1.6); this.lamps.push(l); this.scene.add(l); }
  }

  buildRoom() {
    // backdrop: big sphere with a vertical gradient and a soft window glow
    this.bgMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, rain: { value: 0 }, time: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec3 vP; uniform vec3 top, bot, glow; uniform float rain, time;
        void main(){ float t = smoothstep(-0.2, 0.7, vP.y); vec3 c = mix(bot, top, t);
          vec2 w = vec2(atan(vP.x, -vP.z), vP.y); float win = smoothstep(0.75, 0.2, length((w - vec2(-0.55, 0.28)) * vec2(1.0, 1.4)));
          c += glow * win * 0.35;
          float streak = rain * win * smoothstep(0.985, 1.0, fract(sin(floor(w.x * 220.0) * 91.7) * 43758.5)) * fract(w.y * 6.0 - time * 1.7);
          c += vec3(0.35, 0.45, 0.6) * streak * 0.5;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.bgMat));
    this.scene.fog = new THREE.Fog("#efe2cc", 9, 22);

    // desk: procedural wood grain on a canvas
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512;
    const x = cv.getContext("2d");
    x.fillStyle = "#a97a52"; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      const y = (i * 5.7) % 512, a = 0.05 + (i % 7) * 0.012;
      x.strokeStyle = i % 3 ? `rgba(90,52,28,${a})` : `rgba(230,190,140,${a})`;
      x.lineWidth = 1 + (i % 4);
      x.beginPath();
      for (let k = 0; k <= 512; k += 16) x.lineTo(k, y + Math.sin(k * 0.013 + i) * 6 + Math.sin(k * 0.05 + i * 3) * 1.5);
      x.stroke();
    }
    for (let k = 0; k < 4; k++) { x.fillStyle = "rgba(60,35,20,0.18)"; x.fillRect(0, k * 128, 512, 2); } // planks
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
    tex.anisotropy = 4;
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 }));
    desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true;
    this.scene.add(desk);

    // a few blurred background things on the desk for depth
    const dm = new THREE.MeshStandardMaterial({ color: "#3f6f8f", roughness: 0.8 });
    const add = (geo, color, x2, y, z, ry = 0) => { const m = new THREE.Mesh(geo, color ? new THREE.MeshStandardMaterial({ color, roughness: 0.8 }) : dm); m.position.set(x2, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; };
    add(new THREE.BoxGeometry(1.6, 0.28, 1.1), "#b5523b", -2.6, 0.14, -2.4, 0.3);
    add(new THREE.BoxGeometry(1.5, 0.24, 1.05), "#3f6f8f", -2.55, 0.4, -2.4, 0.15);
    add(new THREE.BoxGeometry(1.4, 0.22, 1.0), "#d9a441", -2.6, 0.63, -2.45, 0.4);
    add(new THREE.CylinderGeometry(0.38, 0.33, 0.8, 24), "#e9e2d3", 2.5, 0.4, -2.3);
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 24), "#8a5a3a", 1.9, 0.09, 1.9); // cork lid lying on the desk
  }

  buildJar() {
    const pts = [];
    const { r, shoulder, neckR, top } = JAR;
    pts.push(new THREE.Vector2(0, 0.001));
    pts.push(new THREE.Vector2(r - 0.05, 0.001));
    pts.push(new THREE.Vector2(r, 0.05));
    for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector2(r, 0.05 + (shoulder - 0.05) * (i / 8)));
    for (let i = 1; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(r + (neckR - r) * (1 - Math.cos(t * Math.PI)) / 2, shoulder + (top - 0.12 - shoulder) * Math.sin(t * Math.PI / 2))); }
    pts.push(new THREE.Vector2(neckR, top - 0.05));
    pts.push(new THREE.Vector2(neckR + 0.06, top - 0.04));
    pts.push(new THREE.Vector2(neckR + 0.06, top));
    pts.push(new THREE.Vector2(neckR - 0.02, top));
    const geo = new THREE.LatheGeometry(pts, 72);
    this.glassUniforms = {
      tint: { value: new THREE.Color("#d9f0ec") }, rim: { value: new THREE.Color("#ffffff") }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      rain: { value: 0 }, time: { value: 0 }, night: { value: 0 },
    };
    const make = (side, strength) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side, uniforms: { ...this.glassUniforms, strength: { value: strength } },
      vertexShader: `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
        uniform vec3 tint, rim, sunDir, sunCol; uniform float rain, time, strength, night;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
          float ndv = abs(dot(N, V));
          float fres = pow(1.0 - ndv, 3.0);
          vec3 H = normalize(normalize(sunDir) + V);
          float spec = pow(max(dot(N, H), 0.0), 140.0) * 2.5;
          // soft vertical window streak, fixed in view space
          vec3 vn = normalize((viewMatrix * vec4(N, 0.0)).xyz);
          float streak = smoothstep(0.07, 0.0, abs(vn.x + 0.45)) * 0.16 + smoothstep(0.04, 0.0, abs(vn.x - 0.62)) * 0.08;
          float a = 0.04 + fres * 0.5 + streak * (1.0 - night * 0.6);
          vec3 c = mix(tint, rim, fres) * (0.6 + 0.4 * (1.0 - night));
          c += sunCol * spec + vec3(streak);
          // rain drops running down the glass
          if (rain > 0.0) {
            vec2 g = vec2(vUv.x * 70.0, vW.y * 7.0);
            vec2 id = floor(g); float r = h1(id);
            float run = step(0.9, r);
            vec2 cell = fract(vec2(g.x, g.y + time * (0.4 + r) * run + r * 10.0)) - 0.5;
            cell.x += (h1(id + 3.1) - 0.5) * 0.5;
            float d = length(cell * vec2(1.0, 0.8));
            float drop = smoothstep(0.11, 0.05, d) * step(0.86, r) * smoothstep(2.0, 1.6, vW.y);
            float trail = smoothstep(0.05, 0.0, abs(cell.x)) * step(0.0, cell.y) * run * 0.5 * smoothstep(2.0, 1.6, vW.y);
            a += (drop * 0.45 + trail * 0.3) * rain;
            c += vec3(0.75, 0.85, 1.0) * (drop * 0.7 + trail * 0.4) * rain;
          }
          gl_FragColor = vec4(c, clamp(a * strength, 0.0, 0.9));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.jarBack = new THREE.Mesh(geo, make(THREE.BackSide, 0.6));
    this.jarFront = new THREE.Mesh(geo, make(THREE.FrontSide, 1.0));
    this.jarBack.renderOrder = 1; this.jarFront.renderOrder = 10;
    this.jarFront.userData.noPick = this.jarBack.userData.noPick = true;
    // glass base: a thick clear disc that catches light
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.05, FLOOR, 48), new THREE.MeshStandardMaterial({ color: "#cfe3df", roughness: 0.15, transparent: true, opacity: 0.55 }));
    base.position.y = FLOOR / 2; base.receiveShadow = true;
    // the jar's shadow on the desk: a faint ring
    const shadow = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 64), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.12, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003;
    this.scene.add(base, shadow, this.jarBack, this.jarFront);
  }

  // The mood dial: a little brass dial on the desk. Tap to turn.
  buildDial() {
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a25a", roughness: 0.35, metalness: 0.8 });
    const face = new THREE.MeshStandardMaterial({ color: "#f4ecd8", roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 40), brass);
    base.position.y = 0.06;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 40), face);
    disc.position.y = 0.13;
    g.add(base, disc);
    const icons = ["#f7b73d", "#f08a4b", "#4a6fa8", "#8a6fd8"];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: icons[i], roughness: 0.5, emissive: icons[i], emissiveIntensity: 0.15 }));
      dot.position.set(Math.sin(a) * 0.25, 0.15, Math.cos(a) * 0.25); dot.scale.y = 0.4;
      g.add(dot);
    }
    this.pointer = new THREE.Group();
    const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.22), brass);
    arrow.position.set(0, 0.16, 0.1);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 20), brass);
    knob.position.y = 0.18;
    this.pointer.add(arrow, knob);
    g.add(this.pointer);
    g.position.set(1.35, 0, 1.45);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.dial = true; } });
    this.dial = g;
    this.scene.add(g);
  }

  buildParticles() {
    // pour stream
    const n = 160;
    this.stream = { n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), life: new Float32Array(n), col: new Float32Array(n * 3), next: 0 };
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(this.stream.pos, 3));
    sg.setAttribute("color", new THREE.BufferAttribute(this.stream.col, 3));
    this.streamPts = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.035, vertexColors: true, sizeAttenuation: true }));
    this.streamPts.frustumCulled = false;
    // fireflies and dust motes share one additive system
    const m = 48;
    this.flies = { m, pos: new Float32Array(m * 3), seed: Array.from({ length: m }, (_, i) => [Math.sin(i * 12.9) * 0.5 + 0.5, Math.sin(i * 78.2) * 0.5 + 0.5, Math.sin(i * 37.7) * 0.5 + 0.5]) };
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(this.flies.pos, 3));
    this.fliesMat = new THREE.PointsMaterial({ size: 0.05, color: "#fff2a0", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    this.fliesPts = new THREE.Points(fg, this.fliesMat);
    this.fliesPts.frustumCulled = false;
    this.fliesPts.renderOrder = 5;
    this.scene.add(this.streamPts, this.fliesPts);
  }

  emitStream(x, y, z, color) {
    const s = this.stream, c = new THREE.Color(color);
    for (let k = 0; k < 3; k++) {
      const i = s.next; s.next = (s.next + 1) % s.n;
      s.pos[i * 3] = x + (Math.random() - 0.5) * 0.06; s.pos[i * 3 + 1] = JAR.top + 0.25 + Math.random() * 0.1; s.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.06;
      s.vel[i * 3] = (Math.random() - 0.5) * 0.15; s.vel[i * 3 + 1] = -1.5; s.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
      s.life[i] = y; // ground height to stop at
      s.col[i * 3] = c.r; s.col[i * 3 + 1] = c.g; s.col[i * 3 + 2] = c.b;
    }
  }

  // ---------- post ----------
  buildPost() {
    const opts = { type: THREE.HalfFloatType, samples: 4 };
    this.rtMain = new THREE.WebGLRenderTarget(4, 4, opts);
    this.rtA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.rtB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.fsQuad.frustumCulled = false;
    this.fsScene.add(this.fsQuad);
    this.brightMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null } }, vertexShader: FS_VERT, depthTest: false,
      fragmentShader: "varying vec2 vUv; uniform sampler2D src; void main(){ vec3 c = texture2D(src, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); gl_FragColor = vec4(c * smoothstep(0.9, 1.8, l), 1.0); }" });
    this.blurMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: FS_VERT, depthTest: false,
      fragmentShader: "varying vec2 vUv; uniform sampler2D src; uniform vec2 dir; void main(){ vec3 c = texture2D(src, vUv).rgb * 0.227; c += (texture2D(src, vUv + dir*1.38).rgb + texture2D(src, vUv - dir*1.38).rgb) * 0.316; c += (texture2D(src, vUv + dir*3.23).rgb + texture2D(src, vUv - dir*3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }" });
    this.finalMat = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, bloom: { value: null }, texel: { value: new THREE.Vector2() }, focusY: { value: 0.45 }, blur: { value: 1 }, grade: { value: new THREE.Vector3(1, 1, 1) }, exposure: { value: 1 } },
      vertexShader: FS_VERT, depthTest: false,
      fragmentShader: `varying vec2 vUv; uniform sampler2D src, bloom; uniform vec2 texel; uniform float focusY, blur, exposure; uniform vec3 grade;
        void main(){
          float d = abs(vUv.y - focusY);
          float amt = smoothstep(0.17, 0.55, d) * 9.0 * blur;
          vec3 c = texture2D(src, vUv).rgb;
          if (amt > 0.3) {
            vec3 acc = c; float w = 1.0;
            for (int i = 0; i < 12; i++) {
              float a = float(i) * 2.39996; float r = sqrt(float(i) + 0.5) / 3.5;
              vec2 o = vec2(cos(a), sin(a)) * r * amt * texel;
              acc += texture2D(src, vUv + o).rgb; w += 1.0;
            }
            c = acc / w;
          }
          c += texture2D(bloom, vUv).rgb * 0.55;
          c *= grade * exposure;
          vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }

  setPost(on) {
    if (on && !this.rtMain) this.buildPost();
    this.post = on;
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole jar in view on narrow and wide screens
    this.camera.fov = w / h < 0.62 ? 36 : 30;
    // the tray covers the bottom: centre the jar in the space above it
    const tray = document.getElementById("tray"), bar = document.querySelector(".top");
    const topH = bar && getComputedStyle(bar).display !== "none" ? 64 : 0;
    const trayH = tray && getComputedStyle(tray).display !== "none" ? tray.offsetHeight : 0;
    this.camera.setViewOffset(w, h, 0, Math.round((trayH - topH) / 2), w, h);
    this.camera.updateProjectionMatrix();
    if (this.post && this.rtMain) {
      const pw = Math.floor(w * this.dpr), ph = Math.floor(h * this.dpr);
      this.rtMain.setSize(pw, ph);
      this.rtA.setSize(pw >> 2, ph >> 2); this.rtB.setSize(pw >> 2, ph >> 2);
      this.finalMat.uniforms.texel.value.set(1 / pw * this.dpr, 1 / ph * this.dpr);
    }
  }

  // ---------- moods ----------
  blendMood(a, b, t) {
    const lerpC = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t);
    const n = (x, y) => x + (y - x) * t;
    return {
      sun: lerpC(a.sun, b.sun), sunI: n(a.sunI, b.sunI), sunDir: new THREE.Vector3(...a.sunDir).lerp(new THREE.Vector3(...b.sunDir), t),
      hemiSky: lerpC(a.hemiSky, b.hemiSky), hemiGround: lerpC(a.hemiGround, b.hemiGround), hemiI: n(a.hemiI, b.hemiI),
      bgTop: lerpC(a.bgTop, b.bgTop), bgBot: lerpC(a.bgBot, b.bgBot), fog: lerpC(a.fog, b.fog), exposure: n(a.exposure, b.exposure),
      grade: new THREE.Vector3(...a.grade).lerp(new THREE.Vector3(...b.grade), t), rain: n(a.rain, b.rain), flies: n(a.flies, b.flies), motes: n(a.motes, b.motes), night: n(a.night, b.night),
    };
  }
  static flat(m) { // MOODS entry or blended mood -> raw arrays for blendMood
    if (Array.isArray(m.sunDir)) return m;
    const hx = (c) => "#" + c.getHexString();
    return { sun: hx(m.sun), sunI: m.sunI, sunDir: m.sunDir.toArray(), hemiSky: hx(m.hemiSky), hemiGround: hx(m.hemiGround), hemiI: m.hemiI, bgTop: hx(m.bgTop), bgBot: hx(m.bgBot), fog: hx(m.fog), exposure: m.exposure, grade: m.grade.toArray(), rain: m.rain, flies: m.flies, motes: m.motes, night: m.night };
  }
  setMood(i, instant = false) {
    this.moodIndex = ((i % MOODS.length) + MOODS.length) % MOODS.length;
    this.moodFrom = Stage.flat(this.mood);
    this.moodTo = MOODS[this.moodIndex];
    this.moodT = instant ? 1 : 0;
    if (instant) this.mood = this.blendMood(this.moodTo, this.moodTo, 1);
    return MOODS[this.moodIndex];
  }
  applyMood() {
    const m = this.mood;
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI;
    this.sun.position.copy(m.sunDir).normalize().multiplyScalar(8).add(new THREE.Vector3(0, 0.6, 0));
    this.sun.target.position.set(0, 0.6, 0);
    this.hemi.color.copy(m.hemiSky); this.hemi.groundColor.copy(m.hemiGround); this.hemi.intensity = m.hemiI;
    this.bgMat.uniforms.top.value.copy(m.bgTop); this.bgMat.uniforms.bot.value.copy(m.bgBot);
    this.bgMat.uniforms.glow.value.copy(m.sun).multiplyScalar(m.night > 0.5 ? 0.2 : 1);
    this.bgMat.uniforms.rain.value = m.rain;
    this.scene.fog.color.copy(m.fog);
    this.glassUniforms.sunDir.value.copy(m.sunDir).normalize();
    this.glassUniforms.sunCol.value.copy(m.sun).multiplyScalar(Math.min(1, m.sunI / 2));
    this.glassUniforms.rain.value = m.rain; this.glassUniforms.night.value = m.night;
    this.fliesMat.opacity = Math.max(m.flies, m.motes * 0.45);
    this.fliesMat.color.set(m.flies > m.motes ? "#ffe98a" : "#fff8e8");
    this.fliesMat.size = m.flies > m.motes ? 0.055 : 0.022;
    this.renderer.toneMappingExposure = this.post ? 1 : m.exposure;
    if (this.finalMat) { this.finalMat.uniforms.grade.value.copy(m.grade); this.finalMat.uniforms.exposure.value = m.exposure; }
  }
  get night() { return this.mood.night > 0.5; }

  // Assign the shared point lights to the lit props nearest the jar centre.
  setLamps(list) { // [{pos: Vector3, color, power}]
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i], s = list[i];
      if (!s) { l.intensity = 0; continue; }
      l.position.copy(s.pos); l.color.set(s.color);
      l.intensity = s.power * (0.35 + this.mood.night * 1.0) * 1.4;
    }
  }

  // ---------- frame ----------
  update(dt) {
    this.time += dt;
    if (this.moodT < 1) {
      this.moodT = Math.min(1, this.moodT + dt / 1.2);
      const e = this.moodT * this.moodT * (3 - 2 * this.moodT);
      this.mood = this.blendMood(this.moodFrom, this.moodTo, e);
    }
    this.applyMood();
    this.pointer.rotation.y += ((-this.moodIndex * Math.PI / 2) - this.pointer.rotation.y) * Math.min(1, dt * 8);
    this.bgMat.uniforms.time.value = this.time; this.glassUniforms.time.value = this.time;
    // camera
    const o = this.orbit;
    this.camera.position.set(o.target.x + Math.sin(o.az) * Math.sin(o.pol) * o.dist, o.target.y + Math.cos(o.pol) * o.dist, o.target.z + Math.cos(o.az) * Math.sin(o.pol) * o.dist);
    this.camera.lookAt(o.target);
    // stream particles
    const s = this.stream;
    for (let i = 0; i < s.n; i++) {
      if (s.pos[i * 3 + 1] < -5) continue;
      s.vel[i * 3 + 1] -= 6 * dt;
      s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt; s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      if (s.pos[i * 3 + 1] < s.life[i]) s.pos[i * 3 + 1] = -10;
    }
    this.streamPts.geometry.attributes.position.needsUpdate = true;
    // fireflies / motes drift inside the jar (fireflies) or in the sunbeam (motes)
    const f = this.flies, fl = this.mood.flies > this.mood.motes;
    for (let i = 0; i < f.m; i++) {
      const [a, b, c] = f.seed[i], t = this.time * (fl ? 0.25 : 0.06);
      const rr = (fl ? 0.75 : 1.4) * Math.sqrt(a);
      f.pos[i * 3] = Math.sin(t * (0.6 + b) + c * 9) * rr;
      f.pos[i * 3 + 1] = (fl ? 0.5 + b * 1.2 : 0.3 + b * 2.4) + Math.sin(t * 1.7 + a * 7) * 0.1;
      f.pos[i * 3 + 2] = Math.cos(t * (0.5 + c) + b * 9) * rr;
    }
    this.fliesPts.geometry.attributes.position.needsUpdate = true;
  }

  render() {
    const r = this.renderer;
    if (!this.post) { r.setRenderTarget(null); r.render(this.scene, this.camera); return; }
    // focus band follows the jar's middle on screen
    const v = this.orbit.target.clone().project(this.camera);
    this.finalMat.uniforms.focusY.value = v.y * 0.5 + 0.5;
    this.finalMat.uniforms.blur.value = this.blur;
    r.setRenderTarget(this.rtMain); r.render(this.scene, this.camera);
    this.fsQuad.material = this.brightMat; this.brightMat.uniforms.src.value = this.rtMain.texture;
    r.setRenderTarget(this.rtA); r.render(this.fsScene, this.fsCam);
    this.fsQuad.material = this.blurMat;
    for (let k = 0; k < 2; k++) {
      this.blurMat.uniforms.src.value = this.rtA.texture; this.blurMat.uniforms.dir.value.set(1 / this.rtA.width, 0);
      r.setRenderTarget(this.rtB); r.render(this.fsScene, this.fsCam);
      this.blurMat.uniforms.src.value = this.rtB.texture; this.blurMat.uniforms.dir.value.set(0, 1 / this.rtA.height);
      r.setRenderTarget(this.rtA); r.render(this.fsScene, this.fsCam);
    }
    this.fsQuad.material = this.finalMat;
    this.finalMat.uniforms.src.value = this.rtMain.texture; this.finalMat.uniforms.bloom.value = this.rtA.texture;
    r.setRenderTarget(null); r.render(this.fsScene, this.fsCam);
  }
}
