import {skyAt, skyPalette, roomFill} from "./daylight.js";
// Little Jar Worlds: renderer, room, jar, moods and post effects.
// Quality tiers:
//   high: HDR render target with MSAA; glass refracts what is behind it;
//         depth-of-field blur by real distance; bloom; 2048 shadows
//   low:  straight to screen, see-through glass, 1024 shadows
// Both tiers get sunbeams, desk caustics, lamp light pools, wind and sparkle.
import * as THREE from "./vendor/three.module.min.js";
import { R, FLOOR } from "./ground.js";
import { bounce, gardenLight } from "./lighting.js";
import { Room, woodTexture } from "./room.js";

// sunDir points from the jar towards the light (the window is behind the jar, -z)
export const MOODS = [
  { id: "morning", name: "Sunny Morning", sun: "#fff0d4", sunI: 3.2, sunDir: [-1.6, 3.4, -4], hemiSky: "#e4f0ff", hemiGround: "#b59a7a", hemiI: 1.05, bgTop: "#9cc7ec", bgBot: "#e9f1f4", fog: "#efe4d2", exposure: 1.0, grade: [1.0, 1.0, 0.98], sat: 1.06, beams: 0.5, rain: 0, flies: 0, motes: 1, night: 0 },
  { id: "golden", name: "Golden Hour", sun: "#ffaa5c", sunI: 3.6, sunDir: [-3.4, 1.5, -5], hemiSky: "#ffd2a6", hemiGround: "#8a5a3a", hemiI: 0.75, bgTop: "#f39a6c", bgBot: "#ffd59a", fog: "#e7bf98", exposure: 1.0, grade: [1.06, 0.98, 0.88], sat: 1.12, beams: 0.8, rain: 0, flies: 0, motes: 1, night: 0 },
  { id: "rain", name: "Rainy Night", sun: "#a9bcff", sunI: 0.45, sunDir: [1.6, 4.5, -3], hemiSky: "#3e5276", hemiGround: "#1d1a22", hemiI: 0.42, bgTop: "#121a2c", bgBot: "#26304a", fog: "#232c42", exposure: 1.15, grade: [0.9, 0.96, 1.1], sat: 0.9, beams: 0, rain: 1, flies: 0, motes: 0, night: 1 },
  { id: "dusk", name: "Firefly Dusk", sun: "#c4a0ff", sunI: 0.75, sunDir: [-2.4, 2.4, -4], hemiSky: "#6a5a9a", hemiGround: "#2a2230", hemiI: 0.52, bgTop: "#2c2858", bgBot: "#b0708a", fog: "#463a5c", exposure: 1.08, grade: [0.98, 0.95, 1.08], sat: 1.04, beams: 0.15, rain: 0, flies: 1, motes: 0, night: 1 },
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
const GLASS_LAYER = 1;

function radialTexture(stops) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const BLOB_TEX = radialTexture([[0, "rgba(0,0,0,0.55)"], [0.45, "rgba(0,0,0,0.3)"], [1, "rgba(0,0,0,0)"]]);

export class Stage {
  constructor(canvas, post) {
    this.quality = pickQuality();
    this.post = post ?? (this.quality === "high");
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality === "low", powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.dpr = this.renderScale();
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.shadowMap.enabled = true;
    // PCFSoft in r170 ignores the radius. PCF allows a wider kernel.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false; // count every pass of a frame
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    this.orbit = { az: 0.35, pol: 1.18, dist: 7.4, target: new THREE.Vector3(0, 1.05, 0) };
    this.blur = 1; // depth-of-field strength, photo mode changes it
    this.time = 0;
    this.moodIndex = 0;
    this.mood = this.blendMood(MOODS[0], MOODS[0], 1);
    this.moodFrom = this.mood; this.moodTo = MOODS[0]; this.moodT = 1;
    this.sunViewDir = new THREE.Vector3();

    this.buildLights();
    this.room = new Room(this.scene);
    this.weights=new THREE.Vector4(1,0,0,0);
    this.storyWeights=this.weights.clone();
    this.palette=skyPalette(MOODS);
    bounce(this.room.wallMat,true,this.weights);
    this.buildDesk();
    this.buildJar();
    this.buildDial();
    this.buildBeams();
    this.buildParticles();
    if (this.post) this.buildPost();
    this.resize();
  }

  // ---------- world ----------
  buildLights() {
    this.fill = new THREE.PointLight("#ffcd97",0,2.55,1.4);
    this.fill.position.set(0,1.49,.36);
    this.scene.add(this.fill);
    this.hemi = new THREE.HemisphereLight("#ffffff", "#886644", 1);
    this.sun = new THREE.DirectionalLight("#ffffff", 3);
    this.sun.castShadow = true;
    const s = this.quality === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(s, s);
    const c = this.sun.shadow.camera; // tight: the jar and a little desk, so shadows stay crisp
    c.left = -2.6; c.right = 2.6; c.top = 3.0; c.bottom = -2.6; c.near = 0.5; c.far = 18;
    this.sun.shadow.bias = -.00022;
    this.sun.shadow.normalBias = .006;
    this.sun.shadow.radius = s * .0028;
    this.sun.shadow.intensity = .79;
    // A broad reflection from the lit desk, facing the front of the jar.
    // It shares the mood weights and does not need a second shadow map.
    this.card = new THREE.DirectionalLight();
    this.moonCard = new THREE.Color("#90beff");
    this.warmCard = new THREE.Color("#ffdfac");
    this.scene.add(this.card);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.lamps = []; // pool of point lights shared by lit props
    this.pools = []; // warm light pools on the ground under them
    const poolTex = radialTexture([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]]);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight("#ffc56b", 0, 1.8, 1.5); this.lamps.push(l); this.scene.add(l);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: poolTex, color: "#ffc56b", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }));
      p.rotation.x = -Math.PI / 2; p.renderOrder = 3; p.visible = false; p.userData.noPick = true;
      this.pools.push(p); this.scene.add(p);
    }
  }

  buildDesk() {
    this.scene.fog = new THREE.Fog("#efe2cc", 10, 28);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 12), [null, null, null, null, null, null].map(() => new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.6 })));
    for(const mat of desk.material)bounce(mat,false,this.weights);
    desk.position.set(0, -0.25, -2);
    desk.receiveShadow = true;
    this.scene.add(desk);
    // Distant beads of light on the windowsill. Render one soft point
    // batch behind the jar, occluded by all foreground geometry.
    const glints=new THREE.BufferGeometry(),xyz=[];
    for(let i=0;i<68;i++){
      const a=i*2.4,r=2.4+(i%5)*.36;
      xyz.push(Math.sin(a)*r,.18+Math.sin(i*8.9)*.34+(i%7)*.25,Math.cos(a)*r);
    }
    glints.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    const glow=radialTexture([[0,"rgba(255,245,166,.72)"],[.48,"rgba(255,207,105,.41)"],[.56,"rgba(255,208,113,.56)"],[.72,"rgba(255,192,70,.12)"],[1,"rgba(254,186,65,0)"]]);
    this.windowLights=new THREE.Points(glints,new THREE.PointsMaterial({map:glow,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,size:.39}));
    this.windowLights.raycast=()=>{};this.scene.add(this.windowLights);
    // a few blurred things on the desk for depth
    const add = (geo, color, x2, y, z, ry = 0, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })); m.position.set(x2, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; };
    add(new THREE.BoxGeometry(1.6, 0.28, 1.1), "#b5523b", -2.6, 0.14, -2.4, 0.3);
    add(new THREE.BoxGeometry(1.5, 0.24, 1.05), "#3f6f8f", -2.55, 0.4, -2.4, 0.15);
    add(new THREE.BoxGeometry(1.4, 0.22, 1.0), "#d9a441", -2.6, 0.63, -2.45, 0.4);
    add(new THREE.CylinderGeometry(0.38, 0.33, 0.8, 32), "#e9e2d3", 2.5, 0.4, -2.3, 0, { roughness: 0.35 });
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 32), "#8a5a3a", 1.9, 0.09, 1.9); // cork lid lying on the desk
    add(new THREE.BoxGeometry(1.2, 0.02, 1.6), "#f4ecd8", -2.0, 0.012, 1.6, -0.35); // a sheet of paper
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
    const geo = new THREE.LatheGeometry(pts, 96);
    this.glassUniforms = {
      polish:{value:0},
      tint: { value: new THREE.Color("#d9f0ec") }, rim: { value: new THREE.Color("#ffffff") }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      rain: { value: 0 }, time: { value: 0 }, night: { value: 0 }, refr: { value: null }, res: { value: new THREE.Vector2(1, 1) },
    };
    const refract = this.post;
    const make = (side, strength, useRefr) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side, uniforms: { ...this.glassUniforms, strength: { value: strength } },
      defines: useRefr ? { REFRACT: 1 } : {},
      vertexShader: `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
        uniform vec3 tint, rim, sunDir, sunCol; uniform float rain, time, strength, night, polish; uniform sampler2D refr; uniform vec2 res;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
          float ndv = abs(dot(N, V));
          float fres = pow(1.0 - ndv, 3.0);
          vec3 H = normalize(normalize(sunDir) + V);
          float spec = pow(max(dot(N, H), 0.0), 220.0) * 3.0;
          vec3 vn = normalize((viewMatrix * vec4(N, 0.0)).xyz);
          // window reflection: a soft bright patch with the window's cross bars
          float wx = vn.x + 0.42, wy = vn.y - 0.12;
          float win = smoothstep(0.16, 0.1, abs(wx)) * smoothstep(0.3, 0.2, abs(wy)) * step(0.012, abs(wx)) * step(0.012, abs(wy - 0.05));
          float edge = smoothstep(0.05, 0.0, abs(vn.x - 0.66)) * 0.12;
          float lip = smoothstep(${(JAR.top - 0.09).toFixed(2)}, ${JAR.top.toFixed(2)}, vW.y) + smoothstep(0.07, 0.0, vW.y) * 0.6;
          float refl = (win * 0.19 + edge) * (1.0 - night * 0.75) + (fres * 0.35 + lip * 0.35) * (1.0 - night * 0.55);
          vec3 reflCol = mix(rim, sunCol + 0.2, 0.3) * refl + sunCol * spec;
          // Broken highlights around the rolled lip and a cool second edge at the foot.
          float arc = smoothstep(.24,.91,abs(sin(vUv.x*19.+.8)));
          reflCol += vec3(.64,.89,1.) * arc * (.18*lip + .26*exp(-abs(vW.y-.065)*125.) + .22*fres);
          reflCol *= .42 + .58*smoothstep(.18,.7,abs(vn.x));
          // rain drops running down the glass
          vec2 lens = vec2(0.0); float drops = 0.0;
          if (rain > 0.0) {
            vec2 g = vec2(vUv.x * 70.0, vW.y * 7.0);
            vec2 id = floor(g); float r = h1(id);
            float run = step(0.9, r);
            vec2 cell = fract(vec2(g.x, g.y + time * (0.4 + r) * run + r * 10.0)) - 0.5;
            cell.x += (h1(id + 3.1) - 0.5) * 0.5;
            float d = length(cell * vec2(1.0, 0.8));
            float drop = smoothstep(0.11, 0.05, d) * step(0.86, r) * smoothstep(2.0, 1.6, vW.y);
            float trail = smoothstep(0.05, 0.0, abs(cell.x)) * step(0.0, cell.y) * run * 0.5 * smoothstep(2.0, 1.6, vW.y);
            drops = (drop + trail * 0.6) * rain;
            lens = cell * drop * 0.06 * rain;
          }
          // morning mist low on the glass at night
          float mist = smoothstep(0.7, 0.05, vW.y) * night * 0.05;
          // Keep the rolled rim and rain at the sides while clearing the viewing window.
          float clean = polish * (1.0 - smoothstep(.46,.92,abs(vn.x)));
          drops *= 1.0-clean;
          lens *= 1.0-clean;
          mist *= 1.0-clean;
          reflCol *= 1.0 - .7*clean + .32*polish*fres;
          #ifdef REFRACT
            vec2 suv = gl_FragCoord.xy / res;
            vec2 off = vn.xy * (0.006 + fres * 0.05) + lens;
            vec3 bg = vec3(texture2D(refr, suv - off * vec2(1.0, 1.0)).r, texture2D(refr, suv - off * 1.04).g, texture2D(refr, suv - off * 1.08).b);
            vec3 c = bg * mix(vec3(1.0), tint, 0.18*(1.0-clean) + fres * 0.6) * (1.0 - fres * 0.25);
            c += mix(strength,1.,smoothstep(.1,.38,length(suv-.5))) * reflCol + vec3(0.75, 0.85, 1.0) * drops * 0.5 + vec3(0.8, 0.85, 0.9) * mist;
            // alpha tells the depth-of-field pass how much to blur: the glass edges, rim
            // and reflections stay sharp; clear glass takes the blur of what is behind it
            gl_FragColor = vec4(c, 1.0 - clamp(fres * 2.5 + lip * 2.0 + win + edge * 4.0 + drops, 0.0, 1.0));
          #else
            float a = (0.03 + refl * 0.9)*(1.0-.7*clean) + drops * 0.4 + mist;
            vec3 c = mix(tint, rim, fres) * (0.6 + 0.4 * (1.0 - night)) + reflCol / max(a, 0.05) * 0.5 + vec3(0.75, 0.85, 1.0) * drops;
            gl_FragColor = vec4(c, clamp(a * strength, 0.0, 0.9));
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.jarBack = new THREE.Mesh(geo, make(THREE.BackSide, 0.55, false));
    this.jarFront = new THREE.Mesh(geo, make(THREE.FrontSide, 1.0, refract));
    this.setGlassMode(refract);
    this.jarBack.renderOrder = 1; this.jarFront.renderOrder = 10;
    this.jarFront.userData.noPick = this.jarBack.userData.noPick = true;
    // glass base: a thick clear disc that catches light
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.05, FLOOR, 64), new THREE.MeshStandardMaterial({ color: "#cfe3df", roughness: 0.1, transparent: true, opacity: 0.6 }));
    base.position.y = FLOOR / 2 - .004; base.receiveShadow = true;
    // soft shadow ring and caustics on the desk
    const shadow = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.3, 64), new THREE.MeshBasicMaterial({ map: radialTexture([[0, "rgba(0,0,0,0)"], [0.6, "rgba(0,0,0,0.0)"], [0.78, "rgba(0,0,0,0.35)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003;
    shadow.geometry = new THREE.PlaneGeometry(2.8, 2.8);
    this.causticU = { time: { value: 0 }, col: { value: new THREE.Color() }, k: { value: 0 } };
    this.caustic = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.causticU,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; uniform float time, k; uniform vec3 col;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p * vec2(1.0, 1.25));
          vec2 q = p * 6.0; float c = 0.0;
          for (int i = 0; i < 3; i++) { float fi = float(i); q += vec2(sin(q.y * 1.3 + time * 0.4 + fi), cos(q.x * 1.1 - time * 0.35 + fi * 2.0)) * 0.45; c += pow(abs(sin(q.x) * sin(q.y)), 6.0); }
          float ring = smoothstep(1.0, 0.55, r) * smoothstep(0.15, 0.45, r);
          gl_FragColor = vec4(col * c * ring * k, 1.0);
        }`,
    }));
    this.caustic.rotation.x = -Math.PI / 2; this.caustic.position.y = 0.004; this.caustic.renderOrder = 2;
    this.foot=base;
    this.scene.add(base, shadow, this.caustic, this.jarBack, this.jarFront);
  }

  // The mood dial: a little brass dial on the desk. Tap to turn.
  buildDial() {
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a25a", roughness: 0.3, metalness: 0.85 });
    const face = new THREE.MeshStandardMaterial({ color: "#f4ecd8", roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 48), brass);
    base.position.y = 0.06;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 48), face);
    disc.position.y = 0.13;
    g.add(base, disc);
    const icons = ["#f7b73d", "#f08a4b", "#4a6fa8", "#8a6fd8"];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshStandardMaterial({ color: icons[i], roughness: 0.5, emissive: icons[i], emissiveIntensity: 0.15 }));
      dot.position.set(Math.sin(a) * 0.25, 0.15, Math.cos(a) * 0.25); dot.scale.y = 0.4;
      g.add(dot);
    }
    this.pointer = new THREE.Group();
    const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.22), brass);
    arrow.position.set(0, 0.16, 0.1);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 24), brass);
    knob.position.y = 0.18;
    this.pointer.add(arrow, knob);
    g.add(this.pointer);
    g.position.set(1.35, 0, 1.45);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.dial = true; } });
    this.dial = g;
    this.scene.add(g);
  }

  // Sunbeams: soft additive cards from the window through the jar.
  buildBeams() {
    this.beamU = { col: { value: new THREE.Color() }, k: { value: 0 }, time: { value: 0 }, floorY: { value: 1.2 } };
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.beamU, fog: false,
      vertexShader: "varying vec2 vUv; varying float vY; void main(){ vUv = uv; vY = (modelMatrix * vec4(position,1.0)).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; varying float vY; uniform vec3 col; uniform float k, time, floorY;
        void main(){
          if (vY < floorY) discard;
          float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
          float along = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
          float dust = 0.75 + 0.25 * sin(vUv.y * 40.0 - time * 0.6 + vUv.x * 9.0);
          float air = smoothstep(floorY, floorY + 0.7, vY); // fade out well above the ground so the terrain never cuts the beam
          gl_FragColor = vec4(col * across * across * along * dust * air * k, 1.0);
        }`,
    });
    this.beams = [];
    const spec = [[-0.5, 0.55], [0.15, 0.9], [0.65, 0.4], [-0.1, 0.3]];
    for (const [off, w] of spec) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), mat);
      m.userData.off = off; m.renderOrder = 6; m.frustumCulled = false; m.userData.noPick = true;
      this.beams.push(m); this.scene.add(m);
    }
  }

  buildParticles() {
    // pour stream
    const n = 160;
    this.stream = { n, pos: new Float32Array(n * 3).fill(-10), vel: new Float32Array(n * 3), life: new Float32Array(n), col: new Float32Array(n * 3), next: 0 };
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(this.stream.pos, 3));
    sg.setAttribute("color", new THREE.BufferAttribute(this.stream.col, 3));
    this.streamPts = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.035, vertexColors: true, sizeAttenuation: true }));
    this.streamPts.frustumCulled = false;
    // fireflies and dust motes: one system, each point blinks on its own
    const m = 56;
    this.flies = { m, pos: new Float32Array(m * 3), seed: Array.from({ length: m }, (_, i) => [Math.sin(i * 12.9) * 0.5 + 0.5, Math.sin(i * 78.2) * 0.5 + 0.5, Math.sin(i * 37.7) * 0.5 + 0.5]) };
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(this.flies.pos, 3));
    fg.setAttribute("phase", new THREE.BufferAttribute(new Float32Array(m).map((_, i) => (Math.sin(i * 91.3) * 0.5 + 0.5) * 6.28), 1));
    this.fliesU = { col: { value: new THREE.Color("#fff2a0") }, size: { value: 0.05 }, op: { value: 0 }, time: { value: 0 }, blink: { value: 1 }, scale: { value: 400 } };
    this.fliesPts = new THREE.Points(fg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.fliesU,
      vertexShader: `attribute float phase; uniform float size, time, blink, scale; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          vA = mix(1.0, smoothstep(0.2, 1.0, sin(time * 1.7 + phase) * 0.5 + 0.5), blink);
          gl_PointSize = size * scale / -mv.z; }`,
      fragmentShader: `uniform vec3 col; uniform float op; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(col * a * a * vA * op * 1.6, 1.0); }`,
    }));
    // write depth so the depth-of-field pass blurs them by their own distance, not the wall's
    this.fliesPts.material.depthWrite = true;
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
      s.life[i] = y;
      s.col[i * 3] = c.r; s.col[i * 3 + 1] = c.g; s.col[i * 3 + 2] = c.b;
    }
    this.streamPts.geometry.attributes.color.needsUpdate = true;
  }

  // ---------- post ----------
  buildPost() {
    const depth = new THREE.DepthTexture(4, 4); depth.type = THREE.UnsignedIntType;
    this.rtMain = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
    this.rtRefr = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.rtA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.rtB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.glassUniforms.refr.value = this.rtRefr.texture;
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.fsQuad.frustumCulled = false;
    this.fsScene.add(this.fsQuad);
    this.copyMat = gardenLight(FS_VERT);
    this.brightMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null } }, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
      fragmentShader: "varying vec2 vUv; uniform sampler2D src; void main(){ vec3 c = texture2D(src, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); gl_FragColor = vec4(c * smoothstep(0.9, 1.8, l), 1.0); }" });
    this.blurMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
      fragmentShader: "varying vec2 vUv; uniform sampler2D src; uniform vec2 dir; void main(){ vec3 c = texture2D(src, vUv).rgb * 0.227; c += (texture2D(src, vUv + dir*1.38).rgb + texture2D(src, vUv - dir*1.38).rgb) * 0.316; c += (texture2D(src, vUv + dir*3.23).rgb + texture2D(src, vUv - dir*3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }" });
    this.finalMat = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, bloom: { value: null }, depth: { value: null }, texel: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 80 }, sharp: {value:0}, focus: { value: 7.4 }, blur: { value: 1 }, grade: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, exposure: { value: 1 }, time: { value: 0 } },
      vertexShader: FS_VERT, depthTest: false, depthWrite: false,
      fragmentShader: `#include <packing>
        varying vec2 vUv; uniform sampler2D src, bloom, depth; uniform vec2 texel; uniform float near, far, focus, sharp, blur, exposure, sat, time; uniform vec3 grade;
        float viewZ(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(depth, uv).x, near, far); }
        float coc(vec2 uv){ float z = viewZ(uv); return clamp(sharp>0.?max(0.,abs(z-focus)-sharp)*23.:max(0.,abs(z-focus)-.88)*95./max(.1,focus*z), 0.0, 9.0); }
        void main(){
          vec4 s0 = texture2D(src, vUv);
          float r = coc(vUv) * blur * clamp(s0.a, 0.0, 1.0); // alpha < 1 only on the glass edges, which stay sharp
          vec3 c = s0.rgb;
          if (r > 0.35) {
            vec3 acc = c; float w = 1.0;
            for (int i = 0; i < 16; i++) {
              float a = float(i) * 2.39996; float rr = sqrt(float(i) + 0.5) / 4.0;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * r * texel;
              vec4 sm = texture2D(src, uv);
              // keep sharp things (in focus, or glass edges) from bleeding onto blurred neighbours
              float sw = clamp(coc(uv) * blur / max(r, 0.001), 0.25, 1.0) * max(clamp(sm.a, 0.0, 1.0), 0.05);
              acc += sm.rgb * sw; w += sw;
            }
            c = acc / w;
          }
          c += texture2D(bloom, vUv).rgb * 0.39;
          c *= grade * exposure;
          float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat);
          vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.6;
          c += (fract(sin(dot(vUv * 913.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.005; // fine film grain
          gl_FragColor = vec4(max(c, 0.0), 1.0);
          #include <tonemapping_fragment>
          // A restrained contrast curve after AgX keeps the matte highlights
          // while separating eyes and foliage from the glass reflections.
          gl_FragColor.rgb=pow(max(gl_FragColor.rgb,vec3(0.)),vec3(1.115))*1.12;
          #include <colorspace_fragment>
        }`,
    });
  }

  // Best tier: the front glass draws its own refraction, so it is opaque and writes
  // its blur mask into alpha. Fast tier: ordinary see-through glass.
  setGlassMode(refract) {
    const m = this.jarFront.material;
    m.defines = refract ? { REFRACT: 1 } : {};
    m.transparent = !refract;
    m.blending = refract ? THREE.NoBlending : THREE.NormalBlending;
    m.needsUpdate = true;
    this.jarFront.layers.set(refract ? GLASS_LAYER : 0);
  }

  renderScale() {
    const scale=this.quality==="low"?1.5:this.post?1.65:1.35;
    return Math.min(window.devicePixelRatio||1,scale);
  }

  setPost(on) {
    if (on && !this.rtMain) this.buildPost();
    this.post = on;
    this.dpr = this.renderScale();
    this.renderer.shadowMap.needsUpdate=true;
    this.setGlassMode(on); // the refracting glass only works with the render targets
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.62 ? 36 : 30;
    // the tray covers the bottom: centre the jar in the space above it
    const tray = document.getElementById("tray"), bar = document.querySelector(".top");
    const topH = bar && getComputedStyle(bar).display !== "none" ? 64 : 0;
    const trayH = tray && getComputedStyle(tray).display !== "none" ? tray.offsetHeight : 0;
    this.camera.setViewOffset(w, h, 0, Math.round((trayH - topH) / 2), w, h);
    this.camera.updateProjectionMatrix();
    this.fliesU.scale.value = h * this.dpr * 0.6;
    if (this.post && this.rtMain) {
      const pw = Math.floor(w * this.dpr), ph = Math.floor(h * this.dpr);
      this.rtMain.setSize(pw, ph);
      this.rtRefr.setSize(Math.ceil(pw*.75), Math.ceil(ph*.75));
      this.rtA.setSize(pw >> 2, ph >> 2); this.rtB.setSize(pw >> 2, ph >> 2);
      this.finalMat.uniforms.texel.value.set(1 / pw * this.dpr, 1 / ph * this.dpr);
      this.glassUniforms.res.value.set(pw, ph);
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
      grade: new THREE.Vector3(...a.grade).lerp(new THREE.Vector3(...b.grade), t), sat: n(a.sat, b.sat), beams: n(a.beams, b.beams),
      rain: n(a.rain, b.rain), flies: n(a.flies, b.flies), motes: n(a.motes, b.motes), night: n(a.night, b.night),
    };
  }
  static flat(m) {
    if (Array.isArray(m.sunDir)) return m;
    const hx = (c) => "#" + c.getHexString();
    return { sun: hx(m.sun), sunI: m.sunI, sunDir: m.sunDir.toArray(), hemiSky: hx(m.hemiSky), hemiGround: hx(m.hemiGround), hemiI: m.hemiI, bgTop: hx(m.bgTop), bgBot: hx(m.bgBot), fog: hx(m.fog), exposure: m.exposure, grade: m.grade.toArray(), sat: m.sat, beams: m.beams, rain: m.rain, flies: m.flies, motes: m.motes, night: m.night };
  }
  setMood(i, instant = false) {
    this.moodIndex = ((i % MOODS.length) + MOODS.length) % MOODS.length;
    this.fromWeights=this.storyWeights.clone();
    this.targetWeights=new THREE.Vector4(0,0,0,0).setComponent(this.moodIndex,1);
    if(instant)this.storyWeights.copy(this.targetWeights);
    this.moodFrom = Stage.flat(this.mood);
    this.moodTo = MOODS[this.moodIndex];
    this.moodT = instant ? 1 : 0;
    if (instant) this.mood = this.blendMood(this.moodTo, this.moodTo, 1);
    return MOODS[this.moodIndex];
  }
  get skyLight() { return this.visual || this.mood; }
  setSky(mode,bright,home) {
    this.bright=bright;
    this.home=home;
    // Cache only the current second. Backgrounded views catch up on the next frame.
    const tick=mode==="clock"?Math.floor(Date.now()/1000):0;
    if(this.skyMode===mode && this.skyTick===tick && this.skyReduced===this.reduced)return;
    this.skyMode=mode;
    this.skyTick=tick;
    this.skyReduced=this.reduced;
    if(!["clock","moon","sunrise"].includes(mode)){this.visual=null;return;}
    const now=mode==="clock"?new Date(tick*1000):null;
    const {from,to,mix}=mode==="clock" ?
      skyAt(now.getHours()*60+now.getMinutes()+now.getSeconds()/60,this.reduced) :
      {from:mode,to:mode,mix:0};
    const [a,i]=this.palette[from], [b,j]=this.palette[to];
    this.visual=this.blendMood(a,b,mix);
    this.weights.set(0,0,0,0).setComponent(i,1-mix).setComponent(j,i===j?1:mix);
  }
  applyMood() {
    const m = this.skyLight;
    if(this.visual)m.rain=this.mood.rain;
    else this.weights.copy(this.storyWeights);
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI;
    // Keep the shadow, window glint, beam and desk reflection aligned.
    const d=this.glassUniforms.sunDir.value.copy(m.sunDir);
    if(this.home==="sunstone")d.y*=.78+.22*m.night;
    d.normalize();
    this.sun.position.copy(d).multiplyScalar(9).add(new THREE.Vector3(0, 0.6, 0));
    this.sun.target.position.set(0, 0.6, 0);
    this.hemi.color.copy(m.hemiSky); this.hemi.groundColor.copy(m.hemiGround); this.hemi.intensity = m.hemiI;
    this.card.color.copy(m.sun).lerp(m.hemiSky,.4).lerp(this.warmCard,m.night*.64);
    this.card.position.set(3.6*Math.sin(this.orbit.az-.96),1.55,3.6*Math.cos(this.orbit.az-.96));
    this.card.intensity=.36*m.hemiI+.23*m.sunI+.32*m.night;
    this.hemi.groundColor.lerp(m.sun,.24);
    this.hemi.intensity*=1.22;
    this.sun.intensity*=.89;
    this.fill.color.set(["#ffe9c4","#ffba73","#ffce97","#91e6ee"][this.shape]||"#ffe9c4");
    this.fill.intensity =  .24+m.night * (this.shape===2 ? 1.85 : this.shape===3 ? 1.42 : this.shape===1 ? 1.18 : .68);
    const accent=roomFill[this.home==="bakery" && this.ovenActive?"oven":this.home];
    if(accent){
      this.fill.color.set(accent[0]);
      this.fill.intensity+=accent[1];
    }
    if(this.home==="cloud")this.sun.intensity*=.82;
    if(this.visual && m.night>0){
      this.card.color.lerp(this.moonCard,.85*m.night);
      this.fill.color.lerp(this.moonCard,.55*m.night);
    }
    if(this.bright){
      this.hemi.color.lerp(this.warmCard,.48);
      this.hemi.intensity+=.85;
      this.card.intensity+=.65;
    }
    this.windowLights.material.opacity=m.night*(this.closeSubject?.8:.46);
    this.windowLights.visible=this.windowLights.material.opacity>.02;
    this.room.update(m, this.time);
    this.scene.fog.color.copy(m.fog);
    if(this.closeSubject)this.fill.intensity=.45;
    this.scene.background = this.scene.fog.color;
    this.glassUniforms.sunCol.value.copy(m.sun).multiplyScalar(Math.min(1, m.sunI / 2));
    this.glassUniforms.rain.value = m.rain; this.glassUniforms.night.value = m.night;
    // caustics land on the desk on the far side of the jar from the sun
    const flat = new THREE.Vector2(-d.x, -d.z).normalize(), elev = Math.max(0.2, d.y);
    const reach = 0.5 + 0.9 * (1 - elev);
    this.caustic.position.set(flat.x * reach, 0.004, flat.y * reach);
    this.caustic.rotation.z = Math.atan2(flat.x, flat.y);
    this.causticU.col.value.copy(m.sun); this.causticU.k.value = (1 - m.night) * Math.min(1, m.sunI / 3) * 0.55;
    if(this.home==="stillwater"){
      this.glassUniforms.sunCol.value.multiplyScalar(1.18);
      this.causticU.k.value*=1.2;
    }
    this.beamU.col.value.copy(m.sun); this.beamU.k.value = m.beams * (this.post ? 0.32 : 0.18); // no blur on the fast tier, so keep them softer
    for (const b of this.beams) b.visible = m.beams > 0.02;
    const fl = m.flies > m.motes;
    this.fliesU.op.value = Math.max(m.flies, m.motes * 0.4);
    this.fliesU.col.value.set(fl ? "#ffe98a" : "#fff8e8");
    this.fliesU.size.value = fl ? 0.06 : 0.025;
    this.fliesU.blink.value = fl ? 1 : 0.3;
    this.renderer.toneMappingExposure = (1.32-.22*m.night)*(this.post ? 1 : m.exposure);
    if (this.finalMat) { this.finalMat.uniforms.grade.value.copy(m.grade); this.finalMat.uniforms.exposure.value = m.exposure; this.finalMat.uniforms.sat.value = m.sat*1.035; }
  }
  get night() { return this.skyLight.night > 0.5; }

  // Assign the shared point lights (and light pools) to the lit props.
  setLamps(list) { // [{pos, color, power, groundY}]
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i], s = list[i], p = this.pools[i];
      if (!s) { l.intensity = 0; p.visible = false; continue; }
      l.position.copy(s.pos); l.color.set(s.color);
      const k = s.power * (0.35 + this.skyLight.night * 1.0);
      l.intensity = k * 1.05;
      const hgt = Math.max(0.05, s.pos.y - s.groundY);
      p.visible = true;
      p.position.set(s.pos.x, s.groundY + 0.006, s.pos.z);
      p.scale.setScalar(0.5 + Math.min(0.6, hgt * 0.9));
      p.material.color.set(s.color);
      p.material.opacity = Math.min(1, k * 0.38 / (0.6 + hgt));
    }
  }

  // ---------- frame ----------
  update(dt) {
    if (!this.reduced) this.time += dt;
    this.fliesPts.visible = this.streamPts.visible = !this.reduced;
    if (this.moodT < 1) {
      this.moodT = Math.min(1, this.moodT + dt / 1.2);
      const e = this.moodT * this.moodT * (3 - 2 * this.moodT);
      this.storyWeights.lerpVectors(this.fromWeights,this.targetWeights,e);
      this.mood = this.blendMood(this.moodFrom, this.moodTo, e);
    }
    this.applyMood();
    this.pointer.rotation.y += ((-this.moodIndex * Math.PI / 2) - this.pointer.rotation.y) * Math.min(1, dt * 8);
    this.glassUniforms.time.value = this.time; this.causticU.time.value = this.time; this.beamU.time.value = this.time; this.fliesU.time.value = this.time;
    // camera
    const o = this.orbit;
    this.camera.position.set(o.target.x + Math.sin(o.az) * Math.sin(o.pol) * o.dist, o.target.y + Math.cos(o.pol) * o.dist, o.target.z + Math.cos(o.az) * Math.sin(o.pol) * o.dist);
    this.camera.lookAt(o.target);
    this.camera.updateMatrixWorld();
    this.sunViewDir.copy(this.glassUniforms.sunDir.value).transformDirection(this.camera.matrixWorldInverse);
    // sunbeams: long axis along the light, turned to face the camera
    if (this.beams[0].visible) {
      const L = this.glassUniforms.sunDir.value.clone(), centre = new THREE.Vector3(0, 1.1, 0);
      for (const b of this.beams) {
        const toCam = this.camera.position.clone().sub(centre);
        const X = new THREE.Vector3().crossVectors(L, toCam).normalize(), Z = new THREE.Vector3().crossVectors(X, L);
        b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, L, Z));
        b.position.copy(centre).addScaledVector(X, b.userData.off).addScaledVector(L, 2.2);
      }
    }
    // stream particles
    const s = this.stream;
    for (let i = 0; i < s.n; i++) {
      if (s.pos[i * 3 + 1] < -5) continue;
      s.vel[i * 3 + 1] -= 6 * dt;
      s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt; s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      if (s.pos[i * 3 + 1] < s.life[i]) s.pos[i * 3 + 1] = -10;
    }
    this.streamPts.geometry.attributes.position.needsUpdate = true;
    // fireflies drift inside the jar; dust motes drift in the sunlight
    const f = this.flies, fl = this.skyLight.flies > this.skyLight.motes;
    for (let i = 0; i < f.m; i++) {
      const [a, b, c] = f.seed[i], t = this.time * (fl ? 0.25 : 0.05);
      const rr = (fl ? 0.75 : 1.3) * Math.sqrt(a);
      f.pos[i * 3] = Math.sin(t * (0.6 + b) + c * 9) * rr;
      f.pos[i * 3 + 1] = (fl ? 0.5 + b * 1.2 : 0.4 + b * 2.2) + Math.sin(t * 1.7 + a * 7) * 0.1;
      f.pos[i * 3 + 2] = Math.cos(t * (0.5 + c) + b * 9) * rr;
    }
    this.fliesPts.geometry.attributes.position.needsUpdate = true;
  }

  render(refreshShadow = true) {
    const r = this.renderer, cam = this.camera;
    r.info.reset();
    r.shadowMap.autoUpdate = false;
    if (refreshShadow || !this.sun.shadow.map) r.shadowMap.needsUpdate = true;
    if (!this.post) { cam.layers.set(0); r.setRenderTarget(null); r.render(this.scene, cam); return; }
    // 1) everything but the front glass
    cam.layers.set(0);
    r.setRenderTarget(this.rtMain); r.render(this.scene, cam);
    // 2) gather nearby colour and occlusion before glass refraction
    const bounce=this.copyMat.uniforms;
    bounce.depth.value=this.rtMain.depthTexture;
    bounce.unproject.value.copy(cam.projectionMatrixInverse);
    bounce.scale.value.set(cam.projectionMatrix.elements[0]*.5,cam.projectionMatrix.elements[5]*.5);
    this.fsQuad.material = this.copyMat; this.copyMat.uniforms.src.value = this.rtMain.texture;
    r.setRenderTarget(this.rtRefr); r.render(this.fsScene, this.fsCam);
    // 3) the front glass on top
    cam.layers.set(GLASS_LAYER);
    const bg = this.scene.background; this.scene.background = null;
    r.autoClear = false; r.setRenderTarget(this.rtMain); r.render(this.scene, cam); r.autoClear = true;
    this.scene.background = bg;
    cam.layers.set(0);
    // 4) bloom
    this.fsQuad.material = this.brightMat; this.brightMat.uniforms.src.value = this.rtMain.texture;
    r.setRenderTarget(this.rtA); r.render(this.fsScene, this.fsCam);
    this.fsQuad.material = this.blurMat;
    for (let k = 0; k < 2; k++) {
      this.blurMat.uniforms.src.value = this.rtA.texture; this.blurMat.uniforms.dir.value.set(1 / this.rtA.width, 0);
      r.setRenderTarget(this.rtB); r.render(this.fsScene, this.fsCam);
      this.blurMat.uniforms.src.value = this.rtB.texture; this.blurMat.uniforms.dir.value.set(0, 1 / this.rtA.height);
      r.setRenderTarget(this.rtA); r.render(this.fsScene, this.fsCam);
    }
    // 5) depth of field, grade, grain
    const u = this.finalMat.uniforms;
    u.src.value = this.rtMain.texture; u.bloom.value = this.rtA.texture; u.depth.value = this.rtMain.depthTexture;
    u.near.value = cam.near; u.far.value = cam.far; u.focus.value = cam.position.distanceTo(this.orbit.target); u.blur.value = this.blur * (u.sharp.value>0 ? 1 : .67); u.time.value = this.time % 10;
    this.fsQuad.material = this.finalMat;
    r.setRenderTarget(null); r.render(this.fsScene, this.fsCam);
  }
}
