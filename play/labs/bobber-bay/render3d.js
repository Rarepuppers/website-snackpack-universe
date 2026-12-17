/* Bobber Bay phase 0 renderer. Two scenes share one WebGL renderer:
 *   pond  a golden-hour pier and a cutaway slice of the Lily Pond. World x is
 *         the engine's x, world y is minus the engine's depth, fish swim at z 0.
 *   bowl  the round fishbowl on a desk, with the fish the player kept.
 * Everything is code-built; Codex art replaces it from phase 1. */
import * as THREE from "./vendor/three.module.min.js";
import { buildFishGeometry, swimMaterial, swimTime } from "./fish.js";

const BB = window.BobberBay;
const ROD_TIP = new THREE.Vector3(2.3, 4.1, 0.3);
const POND_DEPTH = 60;

function col(h) { return new THREE.Color(h); }
function std(c, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: 0.8 }, o)); }

export function createRenderer(canvas, opts = {}) {
  const low = opts.quality === "low";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
  const fishGeo = {}, fishMat = {};
  function speciesKey(sp, rare) { return sp + (rare ? ":rare" : ""); }
  function geoFor(sp, rare) {
    const k = speciesKey(sp, rare);
    if (!fishGeo[k]) { const s = BB.BY_ID[sp]; fishGeo[k] = buildFishGeometry(Object.assign({ seed: sp.length * 1.7 }, s.look), rare); }
    return fishGeo[k];
  }
  function matFor(sp, caught) {
    const k = sp + (caught ? ":c" : "");
    if (!fishMat[k]) {
      const s = BB.BY_ID[sp];
      fishMat[k] = swimMaterial({ rate: (caught ? 16 : 4 + s.speed * 2.5), amp: caught ? 0.09 : 0.05, glow: s.look.glow ? 0.25 : 0, rim: s.look.glow ? "#fff1b0" : "#cdeeff" });
    }
    return fishMat[k];
  }

  /* ---------------- pond ---------------- */
  const pond = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(col("#ffe9c4"), col("#2b7378"), 1.25);
  const sun = new THREE.DirectionalLight(col("#ffd59a"), 2.4);
  sun.position.set(-8, 14, 10);
  pond.add(hemi, sun);
  pond.fog = new THREE.Fog(col("#f0c48a"), 60, 220);

  // Sky and far shore.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.ShaderMaterial({
    depthWrite: false, fog: false,
    vertexShader: "varying float vy; void main(){ vy = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying float vy; void main(){ float t = clamp((vy+10.)/60.,0.,1.); vec3 a=vec3(1.0,0.78,0.52), b=vec3(0.98,0.6,0.42), c=vec3(0.45,0.62,0.85); vec3 col = t<0.35? mix(a,b,t/0.35) : mix(b,c,(t-0.35)/0.65); gl_FragColor=vec4(col,1.); }"
  }));
  sky.position.set(0, 50, -80); pond.add(sky);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: col("#fff3c8"), fog: false }));
  sunDisc.position.set(-22, 9, -79); pond.add(sunDisc);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: col("#ffd28a"), transparent: true, opacity: 0.35, fog: false, depthWrite: false }));
  glow.position.set(-22, 9, -79.5); pond.add(glow);
  const hillMat = std("#7fa35a"), hillMat2 = std("#6b9252"), treeMat = std("#4f7d47"), trunkMat = std("#7a5136"), blossomMat = std("#f4b6c6");
  for (const [x, y, z, sx, sy, m] of [[-30, -6, -60, 40, 14, hillMat2], [20, -7, -55, 36, 12, hillMat], [-4, -8, -40, 30, 9, hillMat]]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), m); h.scale.set(sx, sy, 10); h.position.set(x, y, z); pond.add(h);
  }
  const treeGeo = new THREE.IcosahedronGeometry(1, 1), trunkGeo = new THREE.CylinderGeometry(0.15, 0.22, 1.6, 6);
  for (let i = 0; i < 16; i++) {
    const x = -34 + i * 4.6 + Math.sin(i * 7) * 1.5, z = -30 - (i % 3) * 5, s = 1.2 + (i % 4) * 0.35;
    const t = new THREE.Mesh(treeGeo, i % 5 === 2 ? blossomMat : treeMat); t.scale.set(s * 1.3, s * 1.6, s * 1.3); t.position.set(x, 1.6 + s * 1.2, z);
    const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.position.set(x, 0.8, z);
    pond.add(t, tr);
  }

  // Water: a back wall that carries depth colour, caustics and light beams.
  const waterU = { uTime: { value: 0 } };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, POND_DEPTH + 6, 1, 1), new THREE.ShaderMaterial({
    uniforms: waterU, fog: false,
    vertexShader: "varying vec3 wp; void main(){ wp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }",
    fragmentShader: `uniform float uTime; varying vec3 wp;
      float c(vec2 p){ float v=0.; for(int i=0;i<3;i++){ p += vec2(sin(p.y*1.3+uTime*.6), cos(p.x*1.1-uTime*.5)); v += 1./(1.+12.*abs(sin(p.x)*sin(p.y))); p*=1.7; } return v/3.; }
      void main(){
        float d = clamp(-wp.y/60., 0., 1.);
        vec3 top=vec3(.33,.66,.6), mid=vec3(.12,.42,.47), deep=vec3(.03,.12,.2);
        vec3 col = d<.4 ? mix(top,mid,d/.4) : mix(mid,deep,(d-.4)/.6);
        float ca = c(wp.xy*.55) * (1.-smoothstep(.0,.45,d));
        col += vec3(.75,.95,.8)*pow(ca,3.)*.55;
        float beam = sin((wp.x + wp.y*.45)*.55 + sin(uTime*.3)*.6) * .5 + .5;
        beam = pow(beam, 6.) * (1.-smoothstep(.0,.55,d)) * .22;
        col += vec3(1.,.92,.7)*beam;
        gl_FragColor = vec4(col,1.);
      }`
  }));
  back.position.set(0, -(POND_DEPTH + 6) / 2 + 0.01, -3.2); pond.add(back);
  // Light beams in front of the fish too, additive.
  const beamMat = new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uTime; varying vec2 vu; void main(){ float a = smoothstep(0.,.3,vu.x)*smoothstep(1.,.7,vu.x)*pow(vu.y,1.6)*(.6+.4*sin(uTime*.7+vu.x*3.)); gl_FragColor=vec4(vec3(1.,.93,.72)*a*.16,1.); }"
  });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.2 + i * 0.6, 26), beamMat);
    b.position.set(-6 + i * 4.2, -12, 1.2 - i * 0.6); b.rotation.z = -0.38; pond.add(b);
  }
  // Floor.
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 9, 40, 1, 6), std("#c9a46e"));
  { const p = floor.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 1 + Math.sin(p.getX(i) * 0.8) * 0.25 + Math.sin(p.getZ(i) * 1.3 + p.getX(i)) * 0.15); floor.geometry.computeVertexNormals(); }
  floor.position.set(0, -POND_DEPTH - 1.6, -0.5); pond.add(floor);
  // Banks: instanced rocks down both sides of the slice.
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, std("#ffffff", { flatShading: true, roughness: 0.95 }), 190);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const rockCols = [col("#6f7e6a"), col("#5d6d60"), col("#8a8f78"), col("#4e6a5a")], mossC = col("#5f8f4b");
  for (let i = 0; i < 190; i++) {
    const side = i % 2 ? 1 : -1, y = -((i / 190) * (POND_DEPTH + 2)) - Math.random() * 1.5;
    const r = 0.9 + Math.random() * 1.6;
    v3.set(side * (BB.HALF + 0.8 + r * 0.8 + Math.random() * 0.8), Math.min(y, -r * 0.8), -3.0 + Math.random() * 1.8);
    q.setFromEuler(e.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)); s3.set(r, r * (0.7 + Math.random() * 0.4), r);
    rocks.setMatrixAt(i, m4.compose(v3, q, s3));
    const c = rockCols[i % 4].clone(); if (y > -20 && Math.random() < 0.5) c.lerp(mossC, 0.6); c.multiplyScalar(1 - Math.min(0.55, -y / 110));
    rocks.setColorAt(i, c);
  }
  pond.add(rocks);
  // Weed ribbons that sway, instanced.
  const weedU = { uTime: waterU.uTime };
  const weedMat = std("#4f8a46", { side: THREE.DoubleSide });
  weedMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = weedU.uTime; sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float ph = instanceMatrix[3].x*1.3 + instanceMatrix[3].y*.7; transformed.x += sin(uTime*1.3 + ph + position.y*1.6) * .18 * (position.y+1.);"); };
  const weedGeo = new THREE.PlaneGeometry(0.35, 2, 1, 6); weedGeo.translate(0, 1, 0);
  const weeds = new THREE.InstancedMesh(weedGeo, weedMat, 70);
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1, onFloor = i < 26;
    const x = onFloor ? -7 + Math.random() * 14 : side * (BB.HALF + 0.2 + Math.random() * 0.8);
    const y = onFloor ? -POND_DEPTH - 0.4 : -2 - Math.random() * (POND_DEPTH - 4);
    v3.set(x, y, -1.8 + Math.random() * 1.2); q.identity(); s3.set(1, 0.8 + Math.random() * 1.6, 1);
    weeds.setMatrixAt(i, m4.compose(v3, q, s3));
    weeds.setColorAt(i, col(["#4f8a46", "#6a9a3f", "#3c7a55"][i % 3]).multiplyScalar(1 - Math.min(0.5, -y / 120)));
  }
  pond.add(weeds);

  // Surface, lily pads, reeds.
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ color: col("#5fb3a6"), roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));
  surface.rotation.x = -Math.PI / 2; surface.position.set(0, 0, -4); pond.add(surface);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(60, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: col("#e9fff6"), transparent: true, opacity: 0.35 }));
  edge.position.set(0, 0, 3); pond.add(edge);
  const padMat = std("#5f9a3e", { roughness: 0.6 }), flowerMat = std("#f6a5c0", { roughness: 0.5 }), flowerMid = std("#ffd86b");
  const pads = [];
  for (const [x, z, r] of [[-5.5, -1.5, 0.9], [-3.6, 0.8, 0.6], [-7.2, 1.2, 0.7], [-1.2, -2.4, 0.8], [0.8, 1.6, 0.5], [-8.6, -2.6, 1.1], [5.4, -3.2, 0.7]]) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(r, 20, 0.3, Math.PI * 2 - 0.5), padMat);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.random() * 6; pad.position.set(x, 0.04, z); pond.add(pad); pads.push(pad);
  }
  for (const [x, z] of [[-5.3, -1.3], [-8.4, -2.4]]) {
    const f = new THREE.Group();
    for (let k = 0; k < 6; k++) { const pe = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 5), flowerMat); pe.position.set(Math.cos(k) * 0.14, 0.2, Math.sin(k) * 0.14); pe.rotation.set(Math.sin(k) * 0.5, 0, Math.cos(k) * 0.5); f.add(pe); }
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), flowerMid); mid.position.y = 0.2; f.add(mid);
    f.position.set(x, 0.02, z); pond.add(f);
  }
  const reedMat = std("#7d9a4a"), reedTop = std("#8a5a34");
  for (let i = 0; i < 14; i++) {
    const x = -11.5 + Math.random() * 3.5, z = -3 + Math.random() * 4, h = 2 + Math.random() * 1.8;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, h, 5), reedMat); r.position.set(x, h / 2 - 0.3, z); r.rotation.z = (Math.random() - 0.5) * 0.2; pond.add(r);
    if (i % 2) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.4, 3, 6), reedTop); t.position.set(x, h - 0.2, z); pond.add(t); }
  }
  // The pier.
  const pier = new THREE.Group();
  const plank = std("#b07a4a"), plank2 = std("#9c6a3e"), post = std("#7a5134");
  for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 4), i % 2 ? plank : plank2); p.position.set(3.4 + i * 0.66, 0.9, -0.4); p.rotation.x = (Math.random() - 0.5) * 0.03; pier.add(p); }
  for (const x of [3.3, 6.0, 8.8]) for (const z of [-2.2, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.5, 8), post); p.position.set(x, -1.2, z); pier.add(p); }
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.5, 12), std("#5fa1b3", { metalness: 0.3, roughness: 0.4 })); bucket.position.set(6.2, 1.25, 0.6); pier.add(bucket);
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), post); lampPost.position.set(8.4, 2.1, -1.8); pier.add(lampPost);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: col("#ffe3a0") })); lamp.position.set(8.4, 3.3, -1.8); pier.add(lamp);
  // Rod resting on the rail, tip over the water.
  const rodBase = new THREE.Vector3(5.6, 1.1, 0.5);
  const rodLen = rodBase.distanceTo(ROD_TIP);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, rodLen, 6), std("#6b4428"));
  rod.position.copy(rodBase).add(ROD_TIP).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ROD_TIP.clone().sub(rodBase).normalize());
  pier.add(rod);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), std("#d9dde0", { metalness: 0.6, roughness: 0.3 }));
  reel.position.copy(rodBase).lerp(ROD_TIP, 0.12); reel.rotation.x = Math.PI / 2; pier.add(reel);
  pond.add(pier);

  // Bobber, line and hook.
  const bobber = new THREE.Group();
  const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std("#e5432f", { roughness: 0.35 }));
  const bBot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std("#fff7ea", { roughness: 0.35 }));
  const bStick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 5), std("#fff7ea")); bStick.position.y = 0.28;
  bobber.add(bTop, bBot, bStick); pond.add(bobber);
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: col("#f4fbff"), transparent: true, opacity: 0.85 }));
  line.frustumCulled = false; pond.add(line);
  const hook = new THREE.Group();
  const hookMetal = std("#e8eef2", { metalness: 0.85, roughness: 0.25 });
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14, Math.PI * 1.35), hookMetal); crook.rotation.z = Math.PI * 0.85; crook.position.y = -0.18;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), hookMetal); shank.position.set(0.15, 0, 0);
  const sinker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std("#7d8790", { metalness: 0.5, roughness: 0.4 })); sinker.position.set(0.15, 0.3, 0);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 vu; void main(){ float d=length(vu-.5)*2.; gl_FragColor=vec4(vec3(1.,.95,.75)*pow(1.-clamp(d,0.,1.),2.)*.35,1.); }" }));
  halo.position.z = -0.2;
  hook.add(crook, shank, sinker, halo); pond.add(hook);

  // Marine snow.
  const SNOW = low ? 160 : 360, snowPos = new Float32Array(SNOW * 3);
  for (let i = 0; i < SNOW; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 18; snowPos[i * 3 + 1] = -Math.random() * 30; snowPos[i * 3 + 2] = -2.5 + Math.random() * 5; }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: col("#e8fff4"), size: 0.07, transparent: true, opacity: 0.55, depthWrite: false }));
  snow.frustumCulled = false; pond.add(snow);
  // Bursts for catches, bubbles and splashes.
  const BURST = 200, burstPos = new Float32Array(BURST * 3), burstVel = new Float32Array(BURST * 3), burstLife = new Float32Array(BURST);
  const burstGeo = new THREE.BufferGeometry(); burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPos, 3));
  const bursts = new THREE.Points(burstGeo, new THREE.PointsMaterial({ color: col("#ffffff"), size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  bursts.frustumCulled = false; pond.add(bursts);
  let burstNext = 0;
  function burst(x, y, n = 18, speed = 2.5, up = 0) {
    for (let i = 0; i < n; i++) {
      const k = burstNext++ % BURST, a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      burstPos[k * 3] = x; burstPos[k * 3 + 1] = y; burstPos[k * 3 + 2] = 0.3;
      burstVel[k * 3] = Math.cos(a) * s; burstVel[k * 3 + 1] = Math.sin(a) * s + up; burstVel[k * 3 + 2] = 0;
      burstLife[k] = 0.6 + Math.random() * 0.5;
    }
  }
  for (let k = 0; k < BURST; k++) burstPos[k * 3 + 1] = 999;

  // Per-cast objects.
  const castGroup = new THREE.Group(); pond.add(castGroup);
  let fishMeshes = [], hazardMeshes = [], bubbleMeshes = [], relicMesh = null;
  const logGeo = new THREE.CylinderGeometry(0.26, 0.3, 1, 10), logMat = std("#7a5236"), logEnd = std("#c99a62");
  const shellGeo = new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), shellMat = std("#5f7d3a", { roughness: 0.6 });
  const skinMat = std("#9bb06a"), bubbleMat = new THREE.MeshStandardMaterial({ color: col("#dff8ff"), transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 });
  const pearlMat = std("#f6eef8", { roughness: 0.2, metalness: 0.3, emissive: col("#7a6a86"), emissiveIntensity: 0.25 });
  const brass = std("#d9a441", { metalness: 0.8, roughness: 0.3, emissive: col("#6b4a10"), emissiveIntensity: 0.4 });

  function relicModel(id) {
    const g = new THREE.Group();
    if (id === "teacup") {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.3, 14, 1, true), std("#f4f0ea", { side: THREE.DoubleSide, roughness: 0.3 }));
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 10), std("#f4f0ea")); h.position.x = 0.32;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 16), std("#4d86c9")); band.rotation.x = Math.PI / 2; band.position.y = 0.1;
      g.add(cup, h, band);
    } else if (id === "compass") {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 16), brass); c.rotation.x = Math.PI / 2;
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 4), std("#d8442f")); n.position.z = 0.06; n.rotation.z = 0.6;
      g.add(c, n);
    } else {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), brass); b.scale.set(1.2, 0.9, 1);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), brass); h.position.set(0.24, 0.28, 0);
      const bk = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), std("#e5682f")); bk.rotation.z = -Math.PI / 2; bk.position.set(0.44, 0.27, 0);
      g.add(b, h, bk);
    }
    return g;
  }

  function setCast(g) {
    castGroup.clear();
    fishMeshes = g.fish.map((f) => {
      const m = new THREE.Mesh(geoFor(f.sp, f.rare), matFor(f.sp, false));
      m.scale.setScalar(f.len); m.userData.f = f; castGroup.add(m); return m;
    });
    hazardMeshes = g.hazards.map((z) => {
      let o;
      if (z.kind === "log") {
        o = new THREE.Group();
        const body = new THREE.Mesh(logGeo, logMat); body.scale.y = z.w; body.rotation.z = Math.PI / 2;
        for (const s of [-1, 1]) { const end = new THREE.Mesh(new THREE.CircleGeometry(0.27, 10), logEnd); end.position.x = s * z.w / 2; end.rotation.y = s * Math.PI / 2; o.add(end); }
        const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 5), logMat); stub.position.set(z.w * 0.15, 0.3, 0); stub.rotation.z = -0.5;
        o.add(body, stub); o.position.set(z.x, -z.d, 0);
      } else {
        o = new THREE.Group();
        const shell = new THREE.Mesh(shellGeo, shellMat); shell.scale.set(1.1, 0.75, 0.9);
        const belly = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), std("#d9c27a")); belly.rotation.x = Math.PI / 2; belly.scale.set(1.1, 0.9, 1);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skinMat); head.position.set(0.85, 0.12, 0);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), std("#1d2326")); eye.position.set(0.98, 0.2, 0.15);
        const fl = []; for (const [x, zz] of [[0.45, 0.6], [0.45, -0.6], [-0.5, 0.5], [-0.5, -0.5]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.18), skinMat); f.position.set(x, 0, zz); o.add(f); fl.push(f); }
        o.add(shell, belly, head, eye); o.userData.fl = fl;
      }
      o.userData.z = z; castGroup.add(o); return o;
    });
    bubbleMeshes = g.bubbles.map((b) => {
      const o = new THREE.Group();
      o.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), bubbleMat));
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pearlMat); o.add(p);
      o.position.set(b.x, -b.d, 0.1); o.userData.b = b; castGroup.add(o); return o;
    });
    relicMesh = null;
    if (g.relic) { relicMesh = relicModel(g.relic.id); relicMesh.position.set(g.relic.x, -g.relic.d, 0.1); castGroup.add(relicMesh); }
  }

  /* ---------------- bowl ---------------- */
  const bowl = new THREE.Scene();
  bowl.background = col("#f3dcb8");
  bowl.add(new THREE.HemisphereLight(col("#fff3dc"), col("#b07a4a"), 1.3));
  const bsun = new THREE.DirectionalLight(col("#ffe0b0"), 2.2); bsun.position.set(-5, 8, 6); bowl.add(bsun);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), std("#efd6b0")); wall.position.set(0, 4, -6); bowl.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(7, 5.4), new THREE.ShaderMaterial({ vertexShader: "varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 vu; void main(){ vec3 c=mix(vec3(1.,.8,.55), vec3(.55,.75,.95), vu.y); gl_FragColor=vec4(c,1.); }" }));
  win.position.set(-4.5, 5.2, -5.95); bowl.add(win);
  for (const [w2, h2, x2, y2] of [[7.4, 0.25, -4.5, 7.9], [7.4, 0.25, -4.5, 2.5], [0.25, 5.6, -8.1, 5.2], [0.25, 5.6, -0.9, 5.2], [0.18, 5.4, -4.5, 5.2]]) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.2), std("#fff5e6")); fr.position.set(x2, y2, -5.85); bowl.add(fr);
  }
  const desk = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 9), std("#b5804e")); desk.position.set(0, -2.6, -1); bowl.add(desk);
  const BOWL_R = 2.4;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(BOWL_R, 48, 32, 0, Math.PI * 2, 0.55, Math.PI - 0.55 - 0.32), new THREE.MeshStandardMaterial({ color: col("#e9fbff"), transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  glass.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", "float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); outgoingLight += vec3(1.)*fr*.9; diffuseColor.a = clamp(diffuseColor.a + fr*.6, 0., 1.);\n#include <opaque_fragment>"); };
  const waterIn = new THREE.Mesh(new THREE.SphereGeometry(BOWL_R - 0.05, 40, 24, 0, Math.PI * 2, 1.0, Math.PI - 1.0 - 0.32), new THREE.MeshStandardMaterial({ color: col("#6cc3c0"), transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false }));
  const waterTop = new THREE.Mesh(new THREE.CircleGeometry((BOWL_R - 0.05) * Math.sin(1.0), 40), new THREE.MeshStandardMaterial({ color: col("#9fe0da"), transparent: true, opacity: 0.45, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  waterTop.rotation.x = -Math.PI / 2; waterTop.position.y = (BOWL_R - 0.05) * Math.cos(1.0);
  const bowlG = new THREE.Group(); bowlG.position.y = 0.05; bowl.add(bowlG);
  const gravelGeo = new THREE.IcosahedronGeometry(0.12, 0), gravel = new THREE.InstancedMesh(gravelGeo, std("#ffffff", { flatShading: true }), 220);
  const gcols = ["#f2b6c6", "#a9d8e8", "#f6e3a1", "#bfe3b0", "#fff4e8"].map(col);
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 1.45;
    v3.set(Math.cos(a) * r, -BOWL_R * 0.86 + Math.random() * 0.16, Math.sin(a) * r); q.setFromEuler(e.set(Math.random() * 3, Math.random() * 3, 0)); s3.setScalar(0.7 + Math.random() * 0.7);
    gravel.setMatrixAt(i, m4.compose(v3, q, s3)); gravel.setColorAt(i, gcols[i % 5]);
  }
  const plant = new THREE.InstancedMesh(weedGeo, weedMat, 7);
  for (let i = 0; i < 7; i++) { v3.set(-0.9 + (i % 3) * 0.15, -BOWL_R * 0.84, -0.5 + i * 0.12); q.setFromEuler(e.set(0, i, 0)); s3.set(0.8, 0.55 + (i % 3) * 0.2, 0.8); plant.setMatrixAt(i, m4.compose(v3, q, s3)); plant.setColorAt(i, col(i % 2 ? "#5fa04a" : "#3f8a55")); }
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), std("#8d9a8f", { flatShading: true })); stone.position.set(0.8, -BOWL_R * 0.78, 0.3); stone.scale.set(1.2, 0.8, 1);
  bowlG.add(gravel, plant, stone, waterIn, waterTop, glass);
  const bowlFish = [];
  const FLAKES = 40, flakePos = new Float32Array(FLAKES * 3), flakeVel = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) flakePos[i * 3 + 1] = -99;
  const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute("position", new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: col("#e59a4a"), size: 0.09 })); flakes.frustumCulled = false; bowlG.add(flakes);
  const WATER_Y = (BOWL_R - 0.05) * Math.cos(1.0);
  function inBowl(p, margin) { return p.length() < BOWL_R - margin && p.y < WATER_Y - 0.15 && p.y > -BOWL_R * 0.72; }
  function setBowl(list) {
    for (const b of bowlFish) bowlG.remove(b.m);
    bowlFish.length = 0;
    list.forEach((f, i) => {
      const sp = BB.BY_ID[f.sp];
      const m = new THREE.Mesh(geoFor(f.sp, f.rare), matFor(f.sp, false));
      const len = Math.min(1.35, 0.7 + sp.len * 0.32) * BB.SIZES[f.size].scale;
      m.scale.setScalar(len);
      const pos = new THREE.Vector3((i - list.length / 2) * 0.5, -0.4 + (i % 2) * 0.4, 0);
      const pers = BB.PERSONALITIES[f.pers];
      bowlFish.push({ m, pos, vel: new THREE.Vector3(0.3, 0, 0), target: pos.clone(), speed: 0.35 * pers.speed + 0.15, pers, len, t: Math.random() * 4 });
      bowlG.add(m);
    });
  }
  function bowlTap(ndcX, ndcY) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), bowlCam);
    const hit = ray.intersectObject(glass)[0];
    const p = hit ? hit.point : new THREE.Vector3(0, 0, BOWL_R);
    for (const f of bowlFish) {
      const away = f.pos.clone().sub(p); away.y *= 0.3;
      f.vel.add(away.normalize().multiplyScalar(f.pers.id === "curious" ? -0.8 : 2.4));
      f.t = 0;
    }
    return !!hit;
  }
  function feed() {
    for (let i = 0; i < 10; i++) {
      const k = (Math.random() * FLAKES) | 0;
      flakePos[k * 3] = (Math.random() - 0.5) * 1.4; flakePos[k * 3 + 1] = WATER_Y - 0.02; flakePos[k * 3 + 2] = (Math.random() - 0.5) * 1.4; flakeVel[k] = 0.12 + Math.random() * 0.1;
    }
  }
  const bowlCam = new THREE.PerspectiveCamera(36, 1, 0.3, 100);
  let bowlYaw = 0, relax = false;

  /* ---------------- frame ---------------- */
  const camTarget = new THREE.Vector3(1.5, 0.5, 0), camLook = new THREE.Vector3(1.5, 0.5, 0);
  let w = 1, h = 1, viewW = 10;
  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; bowlCam.aspect = w / h;
    camera.updateProjectionMatrix(); bowlCam.updateProjectionMatrix();
  }
  function camDistance() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    viewW = Math.min(13, Math.max(9.6, 13 * camera.aspect));
    return Math.max(viewW / camera.aspect / 2 / t, 13 / 2 / t);
  }
  function pxPerMetre() { return w / viewW; }

  let shake = 0;
  function renderPond(view, dt) {
    swimTime.value += dt; waterU.uTime.value += dt;
    const g = view.g;
    // Camera.
    let ty, tx;
    if (view.mode === "dock" || !g) { ty = 1.2; tx = 2.2; }
    else {
      const d = view.hookD;
      ty = -d + (g.phase === "drop" ? -2.6 : g.phase === "reel" ? 2.0 : 0);
      ty = Math.min(ty, 1.2);
      tx = THREE.MathUtils.clamp(view.hookX * 0.55, -(BB.HALF + 1 - viewW / 2), BB.HALF + 1 - viewW / 2);
    }
    const D = camDistance();
    const k = 1 - Math.exp(-dt * (view.mode === "dock" ? 2.5 : 6));
    camTarget.lerp(v3.set(tx, ty, 0), k);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0; shake = Math.max(0, shake - dt * 1.5);
    camera.position.set(camTarget.x + sx, camTarget.y + 2.2, D);
    camLook.set(camTarget.x, camTarget.y - 0.2, 0);
    camera.lookAt(camLook);
    // Light falls off with depth.
    const depthK = THREE.MathUtils.clamp(-camTarget.y / POND_DEPTH, 0, 1);
    hemi.intensity = 1.25 - 0.55 * depthK; sun.intensity = 2.4 * (1 - depthK * 0.85);
    // Bobber bobs; line runs rod tip -> bobber -> hook.
    const bx = view.bobberX, by = view.bobberY;
    bobber.position.set(bx, by + Math.sin(swimTime.value * 2.4) * 0.05, 0.2);
    const lp = lineGeo.attributes.position.array;
    lp[0] = ROD_TIP.x; lp[1] = ROD_TIP.y; lp[2] = ROD_TIP.z; lp[3] = bx; lp[4] = by; lp[5] = 0.2;
    lp[6] = view.hookX; lp[7] = view.hookY; lp[8] = 0.15;
    lineGeo.attributes.position.needsUpdate = true;
    hook.visible = view.hookY < 0.5 || view.mode !== "dock";
    hook.position.set(view.hookX, view.hookY, 0.15);
    hook.rotation.z = Math.sin(swimTime.value * 3) * 0.12;
    halo.material.opacity = 1;
    for (const p of pads) p.position.y = 0.04 + Math.sin(swimTime.value + p.position.x) * 0.015;

    if (g) {
      const lo = -camTarget.y - 12, hi = -camTarget.y + 12;
      for (const m of fishMeshes) {
        const f = m.userData.f, fd = view.lerpD(f), fx = view.lerpX(f);
        m.visible = fd > lo && fd < hi;
        if (!m.visible) continue;
        m.position.set(fx, -fd, f.caught ? 0.35 : 0);
        if (f.caught) {
          if (m.material !== matFor(f.sp, true)) m.material = matFor(f.sp, true);
          m.rotation.set(0, 0, Math.PI / 2 + Math.sin(swimTime.value * 9 + f.id) * 0.25);
        } else {
          const want = f.dir > 0 ? 0 : Math.PI;
          m.rotation.y += (want - m.rotation.y) * Math.min(1, dt * 8);
          m.rotation.z = Math.sin(f.wob) * 0.06;
        }
      }
      for (const o of hazardMeshes) {
        const z = o.userData.z;
        if (z.kind === "turtle") {
          o.position.set(z.x, -z.d + Math.sin(swimTime.value * 1.3 + z.d) * 0.15, -0.1);
          o.rotation.y = z.dir > 0 ? 0 : Math.PI;
          o.userData.fl.forEach((f, i) => { f.rotation.y = Math.sin(swimTime.value * 4 + i * 1.6) * 0.5; });
          o.scale.setScalar(z.hitT > 1.2 ? 1.15 : 1);
        }
      }
      for (const o of bubbleMeshes) {
        const b = o.userData.b;
        if (b.got && o.visible) { o.visible = false; burst(o.position.x, o.position.y, 10, 1.6, 1); }
        o.position.y = -b.d + Math.sin(swimTime.value * 2 + b.x) * 0.12;
      }
      if (relicMesh) {
        relicMesh.rotation.y += dt * 1.4;
        if (g.relic.got) relicMesh.position.set(view.hookX + 0.3, view.hookY - 0.5, 0.4);
      }
    }
    // Snow drifts and wraps around the camera window.
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW; i++) {
      sp[i * 3 + 1] -= dt * 0.15; sp[i * 3] += Math.sin(swimTime.value * 0.5 + i) * dt * 0.05;
      const rel = sp[i * 3 + 1] - camTarget.y;
      if (rel < -16) sp[i * 3 + 1] += 30; else if (rel > 14) sp[i * 3 + 1] -= 30;
      if (sp[i * 3 + 1] > -0.2) sp[i * 3 + 1] -= 30;
    }
    snowGeo.attributes.position.needsUpdate = true;
    for (let k2 = 0; k2 < BURST; k2++) {
      if (burstLife[k2] <= 0) continue;
      burstLife[k2] -= dt;
      burstPos[k2 * 3] += burstVel[k2 * 3] * dt; burstPos[k2 * 3 + 1] += burstVel[k2 * 3 + 1] * dt;
      burstVel[k2 * 3] *= 0.95; burstVel[k2 * 3 + 1] *= 0.95;
      if (burstLife[k2] <= 0) burstPos[k2 * 3 + 1] = 999;
    }
    burstGeo.attributes.position.needsUpdate = true;
    // Underwater fog colour follows the water.
    const under = camTarget.y < -2;
    pond.fog.color.set(under ? "#1f6670" : "#f0c48a").lerp(col("#082230"), under ? depthK * 0.7 : 0);
    pond.fog.near = under ? 24 : 60; pond.fog.far = under ? 60 - depthK * 18 : 220;
    renderer.render(pond, camera);
  }

  function renderBowl(dt) {
    swimTime.value += dt; waterU.uTime.value += dt;
    const t = swimTime.value;
    if (relax) bowlYaw = Math.sin(t * 0.08) * 0.35;
    const fit = bowlCam.aspect < 0.8 ? 12.5 / Math.max(0.45, bowlCam.aspect) * 0.75 : 10.5;
    bowlCam.position.set(Math.sin(bowlYaw) * fit, 1.6, Math.cos(bowlYaw) * fit);
    bowlCam.lookAt(0, -0.2, 0);
    // Flakes sink; fish chase the nearest one.
    for (let i = 0; i < FLAKES; i++) { if (flakePos[i * 3 + 1] > -50) { flakePos[i * 3 + 1] -= flakeVel[i] * dt; if (flakePos[i * 3 + 1] < -BOWL_R * 0.8) flakePos[i * 3 + 1] = -99; } }
    flakeGeo.attributes.position.needsUpdate = true;
    for (const f of bowlFish) {
      f.t -= dt;
      let food = -1, best = 9;
      for (let i = 0; i < FLAKES; i++) { if (flakePos[i * 3 + 1] < -50) continue; const d = Math.hypot(flakePos[i * 3] - f.pos.x, flakePos[i * 3 + 1] - f.pos.y, flakePos[i * 3 + 2] - f.pos.z); if (d < best) { best = d; food = i; } }
      if (food >= 0) {
        f.target.set(flakePos[food * 3], flakePos[food * 3 + 1], flakePos[food * 3 + 2]);
        if (best < 0.22) { flakePos[food * 3 + 1] = -99; }
      } else if (f.t <= 0 || f.pos.distanceTo(f.target) < 0.2) {
        do { f.target.set((Math.random() - 0.5) * 3, -1.4 + Math.random() * 2.2, (Math.random() - 0.5) * 3); } while (!inBowl(f.target, 0.7));
        f.t = (f.pers.id === "sleepy" ? 5 : 2) + Math.random() * 3;
      }
      const want = f.target.clone().sub(f.pos); const dist = want.length();
      const sp = f.speed * (food >= 0 ? 2.2 : 1) * (f.pers.id === "zoomies" ? 1.6 : 1);
      want.normalize().multiplyScalar(Math.min(sp, dist * 1.5));
      f.vel.lerp(want, Math.min(1, dt * 2));
      f.pos.addScaledVector(f.vel, dt);
      if (!inBowl(f.pos, f.len * 0.4)) { f.pos.multiplyScalar(0.985); f.pos.y = Math.min(f.pos.y, WATER_Y - 0.2); f.vel.multiplyScalar(-0.3); }
      f.m.position.copy(f.pos);
      const yaw = Math.atan2(-f.vel.z, f.vel.x);
      f.m.rotation.y += (((yaw - f.m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 4);
      f.m.rotation.z = THREE.MathUtils.clamp(f.vel.y * 0.6, -0.5, 0.5);
    }
    renderer.render(bowl, bowlCam);
  }

  /* Thumbnails for cards and the Guide, rendered once per species. */
  const thumbs = {};
  function thumb(sp, rare) {
    const k = speciesKey(sp, rare);
    if (thumbs[k]) return thumbs[k];
    const c = document.createElement("canvas"); c.width = 220; c.height = 150;
    const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(col("#fff4dc"), col("#5a8a8a"), 1.6)); const dl = new THREE.DirectionalLight(col("#ffffff"), 2); dl.position.set(2, 3, 4); s.add(dl);
    const mat = swimMaterial({ amp: 0 });
    const m = new THREE.Mesh(geoFor(sp, rare), mat); m.rotation.y = -0.35; s.add(m);
    const cam = new THREE.PerspectiveCamera(30, 220 / 150, 0.1, 10); cam.position.set(0, 0.05, 2.1); cam.lookAt(-0.04, 0, 0);
    r.render(s, cam);
    thumbs[k] = c.toDataURL("image/png");
    r.dispose(); mat.dispose();
    return thumbs[k];
  }

  return {
    renderer, resize, pxPerMetre, setCast, setBowl, burst, thumb, feed, bowlTap,
    shake(v) { shake = Math.max(shake, v); },
    setRelax(v) { relax = v; },
    yaw(d) { if (!relax) bowlYaw = THREE.MathUtils.clamp(bowlYaw + d, -0.6, 0.6); },
    renderPond, renderBowl, ROD_TIP,
    stats() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }
  };
}
