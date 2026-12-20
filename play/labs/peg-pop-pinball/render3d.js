import { addMural } from './murals.js';
/**
 * render3d.js -- the tabletop diorama. Three.js r170 over the 2D engine.
 *
 * The art manifest swaps individual models and backdrops. Keep generated
 * parts available for incomplete worlds, load timeouts and offline failures.
 *
 * Board (x, y) maps to world (X, Z) with 100 board units = 1 world unit,
 * centred on the board. The board surface is Y = 0.
 */

import * as THREE from './vendor/three.module.min.js';
import { W, H, BALL_R, PEG_R, LAUNCH, FLIPPERS, BASKETS, BALE, TUNNEL_R, basketLayout, flipperTip, moverPose } from './engine.js';

const S = 0.01;
const bx = (x) => (x - W / 2) * S;
const bz = (y) => (y - H / 2) * S;
const BALL_Y = BALL_R * S;

const PALETTE = {
  paper: 0xf3e4c8, rail: 0x7a4a2a, railTop: 0x9c6438, counter: 0xb98a5c,
  gold: 0xf2b630, goldLit: 0xffe089, blue: 0x5f9fd8, blueLit: 0xbfe8ff,
  green: 0x7fcf8a, greenLit: 0xc9ffb8, lid: 0xb86a3c,
  ball: 0xd9362b, bumper: 0xd43d32, pin: 0xe0b27c, copper: 0xc87a46, oven: 0x5b6670,
};

/**
 * World looks for the code-built placeholders. Codex's baked backdrops
 * replace the counter, tray and props, but these stay as the fallback.
 */
const THEMES = {
  bakery: { label: "MABEL'S BAKERY", paper: '#f4e6cb', ink: [160, 110, 60], counter: '#9b6c44', streak: 'rgba(60,30,10,A)', rail: '#7d4b2a', guide: 0xc58b52, bg: 0x3b2a20, sky: 0xfff1dc, ground: 0x5a3b26, key: 0xffe2bc },
  harbour: { label: 'HONEY HARBOUR', paper: '#efe3c2', ink: [70, 100, 120], counter: '#6d7c82', streak: 'rgba(20,30,40,A)', rail: '#5a4530', guide: 0xd8a64a, bg: 0x1d3441, sky: 0xe6f3ff, ground: 0x34444c, key: 0xfff2d6 },
  ridge: { label: "PEPPER PETE'S", paper: '#f5dcc0', ink: [170, 70, 40], counter: '#8a4b2e', streak: 'rgba(50,15,5,A)', rail: '#6b2f1c', guide: 0xd35a2a, bg: 0x3a1a12, sky: 0xffe4c8, ground: 0x5a2a1a, key: 0xffc896 },
  cellar: { label: 'CRUMB CELLAR', paper: '#ddd2bb', ink: [90, 70, 50], counter: '#4a3a2c', streak: 'rgba(10,5,0,A)', rail: '#3a2a1c', guide: 0x9c7a4a, bg: 0x15100b, sky: 0xc9b9a0, ground: 0x281c12, key: 0xffcf88 },
};

/** Ball looks by type; power states tint over these. */
const BALL_LOOKS = {
  marble: { color: 0xd9362b, roughness: 0.12, metalness: 0, clearcoat: 1 },
  gumball: { color: 0xff6fae, roughness: 0.25, metalness: 0, clearcoat: 0.6 },
  acorn: { color: 0x9a6232, roughness: 0.55, metalness: 0, clearcoat: 0.2 },
  jawbreaker: { color: 0x7a4ad0, roughness: 0.08, metalness: 0.05, clearcoat: 1 },
  golden: { color: 0xf2c440, roughness: 0.18, metalness: 0.9, clearcoat: 1 },
};

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Board top: warm, faintly mottled paper with the world's name printed on it. */
function paperTexture(theme = THEMES.bakery) {
  const [ir, ig, ib] = theme.ink;
  return canvasTexture(512, 920, (g, w, h) => {
    g.fillStyle = theme.paper;
    g.fillRect(0, 0, w, h);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i += 1) {
      g.fillStyle = `rgba(${150 + r() * 60},${110 + r() * 40},${60 + r() * 30},${0.03 + r() * 0.05})`;
      const s = 1 + r() * 3;
      g.fillRect(r() * w, r() * h, s, s);
    }
    g.strokeStyle = `rgba(${ir},${ig},${ib},0.18)`;
    g.lineWidth = 3;
    g.setLineDash([10, 12]);
    g.beginPath();
    g.moveTo(w * 0.04, h * 0.765); g.lineTo(w * 0.96, h * 0.765);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = `rgba(${ir},${ig},${ib},0.16)`;
    g.font = 'bold 34px Fraunces, Georgia, serif';
    g.textAlign = 'center';
    g.fillText(theme.label, w / 2, h * 0.115);
  });
}

function woodTexture(base, streak) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let seed = 3;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i += 1) {
      g.strokeStyle = streak.replace('A', (0.05 + r() * 0.12).toFixed(2));
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      const y = r() * h;
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
      g.stroke();
    }
  });
}

function labelSprite(text, color = '#5a2e12', size = 64) {
  const tex = canvasTexture(128, 128, (g) => {
    if (text.startsWith('×')) {
      g.fillStyle = text === '×5' ? '#ffc449' : '#fff0c9';
      g.beginPath(); g.ellipse(64, 64, 61, 44, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#9d4a20'; g.lineWidth = 5; g.stroke();
    }
    g.fillStyle = color;
    g.font = `800 ${size}px "DM Sans", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 68);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 10;
  return sp;
}

/** A soft studio environment so glossy parts have something to reflect. */
function studioEnv(renderer) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){
      float h = normalize(vP).y;
      vec3 sky = mix(vec3(0.55,0.42,0.30), vec3(1.0,0.93,0.82), smoothstep(-0.2,0.7,h));
      float win = smoothstep(0.92,0.97, dot(normalize(vP), normalize(vec3(-0.5,0.7,0.4))));
      gl_FragColor = vec4(sky + win*vec3(2.2,2.0,1.7), 1.0); }`,
  });
  scene.add(new THREE.Mesh(geo, mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  return env;
}

export function createRenderer(canvas, { quality = 'high' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1.5 : 2.5);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = quality !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3b2a20);
  scene.environment = studioEnv(renderer);
  scene.fog = new THREE.Fog(0x3b2a20, 30, 60); // re-ranged in fit() from the camera distance

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  // --- Light: warm key from the window side, cool soft fill, rim. ----------
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x5a3b26, 0.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe2bc, 2.4);
  key.position.set(-3.2, 7, -2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  // Only step down when two consecutive foreground windows miss the 60 Hz budget.
  // Keep the HUD at native resolution and never resize a live recording.
  let seconds = 0, frames = 0, slowWindows = 0, level = 0;
  // A large sustained miss on the first tier warrants a quicker shadow resize.
  // Keep the full observation period for borderline misses and the final tier.
  let shortSeconds = 0, shortFrames = 0, severeWindows = 0;
  function trackFrame(elapsed, eligible) {
    if (quality === 'low' || level === 2) return;
    if (!eligible || elapsed <= 0 || elapsed > 0.1) {
      seconds = frames = slowWindows = shortSeconds = shortFrames = severeWindows = 0;
      return;
    }
    seconds += elapsed;
    frames++;
    if (level === 0) {
      shortSeconds += elapsed;
      shortFrames++;
      if (shortSeconds >= 0.6) {
        severeWindows = shortFrames / shortSeconds < 48 ? severeWindows + 1 : 0;
        shortSeconds = shortFrames = 0;
      }
    }
    if (seconds >= 1.5) {
      slowWindows = frames / seconds < 57 ? slowWindows + 1 : 0;
      seconds = frames = 0;
    }
    if (slowWindows < 2 && severeWindows < 2) return;
    seconds = frames = slowWindows = shortSeconds = shortFrames = severeWindows = 0;
    if (level === 0) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    level++;
    const next = Math.min(dpr, level === 1 ? 1.75 : 1.35);
    if (next < renderer.getPixelRatio()) renderer.setPixelRatio(next);
  }
  key.shadow.camera.left = -3.4; key.shadow.camera.right = 3.4;
  key.shadow.camera.top = 5.4; key.shadow.camera.bottom = -5.4;
  key.shadow.camera.near = 1; key.shadow.camera.far = 16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02; // small round pegs showed shadow acne stripes without it
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.5);
  rim.position.set(4, 3, 6);
  scene.add(rim);

  // --- Counter and tray (the "decor": a Codex backdrop replaces all of it) --
  const decor = new THREE.Group();
  scene.add(decor);
  const counterMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), counterMat);
  counter.rotation.x = -Math.PI / 2;
  counter.position.y = -0.16;
  counter.receiveShadow = true;
  decor.add(counter);

  const paperMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const trayMat = new THREE.MeshStandardMaterial({ color: PALETTE.rail, roughness: 0.6 });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(W * S, 0.12, H * S + 0.4),
    [trayMat, trayMat, paperMat, trayMat, trayMat, trayMat],
  );
  board.position.set(0, -0.06, 0.2);
  board.receiveShadow = true;
  decor.add(board);

  const railMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  const rail = (x0, z0, x1, z1, h = 0.26, t = 0.16, parent = decor) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + t, h, t), railMat);
    m.position.set((x0 + x1) / 2, h / 2 - 0.02, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const RAIL = 0.08;
  rail(bx(20) - RAIL, bz(12), bx(20) - RAIL, bz(H + 40));
  rail(bx(480) + RAIL, bz(12), bx(480) + RAIL, bz(H + 40));
  rail(bx(12), bz(20) - RAIL, bx(488), bz(20) - RAIL);
  const guideMat = new THREE.MeshStandardMaterial({ color: 0xc58b52, roughness: 0.5 });
  const guides = [[20, 700, 156, 801.6], [480, 700, 344, 801.6]].map(([x0, y0, x1, y1]) => {
    const m = rail(bx(x0), bz(y0), bx(x1), bz(y1), 0.14, 0.07, scene);
    m.material = guideMat;
    m.userData.y = m.position.y;
    return m;
  });

  // Off-board diorama props per world (placeholders until Codex's kit lands).
  let props = new THREE.Group();
  decor.add(props);
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
  const shadowed = (m) => { m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; };
  const at = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; return m; };
  function buildProps(world) {
    const g = new THREE.Group();
    if (world === 'bakery') {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 1.3, 32),
        new THREE.MeshPhysicalMaterial({ color: 0xe7f2ff, roughness: 0.05, transmission: 0.6, thickness: 0.4, transparent: true, opacity: 0.55 }));
      g.add(at(jar, -3.6, 0.5, -3.6));
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 32), std(PALETTE.copper, { metalness: 0.7, roughness: 0.3 })), -3.6, 1.22, -3.6));
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 16), std(0xe8dcc0, { roughness: 0.95 }));
      sack.scale.set(1, 1.25, 0.8);
      g.add(at(sack, 3.7, 0.75, -3.2));
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 20), std(PALETTE.pin, { roughness: 0.5 }));
      pin.rotation.z = Math.PI / 2;
      g.add(at(pin, 3.4, 0.0, 3.8, 0.4));
    } else if (world === 'harbour') {
      const crate = std(0xb08850);
      g.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), crate), -3.7, 0.35, -3.3, 0.3));
      g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), crate), -3.5, 1.25, -3.4, 0.7));
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 12, 32), std(0xd9c08a, { roughness: 0.9 }));
      rope.rotation.x = Math.PI / 2;
      g.add(at(rope, 3.6, -0.02, 3.6));
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.2, 24), std(0xf2efe8));
      g.add(at(tower, 3.8, 0.95, -3.5));
      g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.5, 24), std(0xc0392b)), 3.8, 2.3, -3.5));
      g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffe08a })), 3.8, 2.0, -3.5));
    } else if (world === 'ridge') {
      const clay = std(0xc0683a, { roughness: 0.8 });
      const pot = new THREE.LatheGeometry([[0, 0], [0.45, 0.05], [0.6, 0.5], [0.4, 1.0], [0.45, 1.1], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 24);
      g.add(at(new THREE.Mesh(pot, clay), -3.6, -0.15, -3.4));
      const small = at(new THREE.Mesh(pot, clay), -3.0, -0.15, -2.4);
      small.scale.setScalar(0.7);
      g.add(small);
      for (let i = 0; i < 7; i += 1) {
        const chilli = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.32, 4, 10), std(0xd12a1a, { roughness: 0.35 }));
        chilli.rotation.z = 0.2;
        g.add(at(chilli, 3.2 + i * 0.12, 1.6 - i * 0.18, -3.6));
      }
      g.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.9), std(0xe8b04a)), 3.5, 0.3, 3.6, -0.3));
    } else {
      const wood = std(0x6a4a2c, { roughness: 0.8 });
      for (const [x, z] of [[-3.7, -3.3], [-3.0, -2.2]]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 24), wood);
        g.add(at(barrel, x, 0.45, z));
      }
      for (const [x, z, h] of [[3.5, -3.4, 0.9], [3.9, -3.0, 0.6]]) {
        g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h, 12), std(0xf3ead2)), x, h / 2 - 0.1, z));
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc35a }));
        flame.scale.y = 1.8;
        g.add(at(flame, x, h - 0.02, z));
      }
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.45, 32), std(0xf2c64a, { roughness: 0.5 })), 3.4, 0.1, 3.7));
    }
    return shadowed(g);
  }

  const themeCache = new Map();
  let themeId = null;
  function setTheme(id) {
    if (themeId === id) return;
    themeId = id;
    const t = THEMES[id] || THEMES.bakery;
    if (!themeCache.has(id)) {
      const wood = woodTexture(t.counter, t.streak);
      wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
      wood.repeat.set(5, 5);
      themeCache.set(id, { wood, paper: paperTexture(t), rail: woodTexture(t.rail, 'rgba(20,8,2,A)') });
    }
    const tex = themeCache.get(id);
    counterMat.map = tex.wood; counterMat.needsUpdate = true;
    paperMat.map = tex.paper; paperMat.needsUpdate = true;
    railMat.map = tex.rail; railMat.needsUpdate = true;
    trayMat.color.set(t.rail);
    guideMat.color.set(t.guide);
    scene.background = new THREE.Color(t.bg);
    scene.fog.color.set(t.bg);
    hemi.color.set(t.sky); hemi.groundColor.set(t.ground);
    key.color.set(t.key);
    decor.remove(props);
    props = tex.props ??= buildProps(id);
    decor.add(props);
  }
  setTheme('bakery');

  // --- Launcher: a copper piping funnel that turns with the aim. ----------
  const launcher = new THREE.Group();
  const funnel = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0.05, -0.28), new THREE.Vector2(0.09, -0.1), new THREE.Vector2(0.24, 0.12), new THREE.Vector2(0.26, 0.16)], 24),
    new THREE.MeshStandardMaterial({ color: PALETTE.copper, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }),
  );
  funnel.rotation.x = -Math.PI / 2; // nozzle points down the board
  funnel.castShadow = true;
  launcher.add(funnel);
  launcher.position.set(bx(LAUNCH.x), 0.22, bz(LAUNCH.y));
  scene.add(launcher);

  // --- Pegs: instanced, one mesh per shape ---------------------------------
  // Lathe profiles run TOP to bottom so the faces point outward (bottom-up
  // built them inside out and back-face culling hid every peg).
  const PR = PEG_R * S * 1.12; // drawn a touch larger than the physics for readability
  const pegGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0.12), new THREE.Vector2(PR * 0.82, 0.115), new THREE.Vector2(PR, 0.085),
    new THREE.Vector2(PR, 0.0), new THREE.Vector2(0, 0),
  ], 24);
  const barGeo = new THREE.CapsuleGeometry(0.06, 1, 4, 12);
  barGeo.rotateZ(Math.PI / 2);
  let pegGeoActive = pegGeo;
  let barGeoActive = barGeo;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pegMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.08, envMapIntensity: 0.61 });
  // One program and one draw per shape. Use local coordinates so hit squash,
  // gold height and rotation do not distort the distinguishing marks.
  pegMat.onBeforeCompile = (shader) => {
    shader.vertexShader = `
      attribute vec2 pegMark;
      varying vec3 capPosition;
      varying float markKind;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      capPosition = vec3(position.x * pegMark.y, position.z, position.y);
      markKind = pegMark.x;
    `);
    shader.fragmentShader = `
      varying vec3 capPosition;
      varying float markKind;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 d = abs(capPosition.xy);
      float aa = clamp(fwidth(length(d)), 0.002, 0.014);
      float ringDistance = abs(length(d) - 0.042) - 0.011;
      float plusDistance = max(min(d.x, d.y) - 0.013, max(d.x, d.y) - 0.055);
      float sd = markKind > 1.5 ? plusDistance : ringDistance;
      float stamp = step(0.5, markKind) * (1.0 - smoothstep(-aa, aa, sd));
      diffuseColor.rgb *= mix(0.22, 1.0, smoothstep(0.012, 0.052, capPosition.z));
      diffuseColor.rgb *= 1.0 - 0.94 * stamp;
    `);
  };
  function pegInstances(geometry, list, bar) {
    let marks = geometry.getAttribute('pegMark');
    if (!marks || marks.count < list.length) {
      marks = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(96, list.length) * 2), 2);
      geometry.setAttribute('pegMark', marks);
    }
    list.forEach((p, i) => marks.setXY(i, p.kind === 'gold' ? 1 : p.kind === 'green' ? 2 : 0,
      bar ? p.len * S : 1));
    marks.needsUpdate = true;
    return new THREE.InstancedMesh(geometry, pegMat, Math.max(1, list.length));
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
  let pegMesh = null;
  let barMesh = null;
  let glowMesh = null;
  let contactMesh = null;
  const glowGeo = new THREE.CircleGeometry(0.2, 14);
  glowGeo.rotateX(-Math.PI / 2);
  const glowTex = canvasTexture(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
  const contactMat = new THREE.MeshBasicMaterial({
    map: glowTex, transparent: true, color: 0x130907, depthWrite: false, opacity: 0.74,
  });
  glowMat.map = canvasTexture(96, 96, (g) => {
    const rim = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [r, a] of [[0, 0], [0.51, 0.08], [0.63, 1], [0.71, 0.92], [1, 0]]) {
      rim.addColorStop(r, `rgba(255,255,255,${a})`);
    }
    g.fillStyle = rim;
    g.fillRect(0, 0, 96, 96);
  });
  glowMat.opacity = 1;
  const honeyFilm = canvasTexture(256, 256, (g) => {
    const pool = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    pool.addColorStop(0, '#ff9f1390');
    pool.addColorStop(0.88, '#ed830abb');
    pool.addColorStop(0.96, '#ffb82dee');
    pool.addColorStop(1, '#9a470080');
    g.fillStyle = pool; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#fff2af'; g.lineWidth = 4; g.lineCap = 'round';
    for (const [x,y,r] of [[68,105,10],[84,130,6],[182,162,12],[168,188,4]]) {
      g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.stroke();
    }
    g.beginPath(); g.arc(128,128,109,3.7,4.44); g.stroke();
  });
  let lids;
  const lidMeshes = [];
  const lidMat = new THREE.MeshStandardMaterial({ color: PALETTE.lid, metalness: 0.75, roughness: 0.35 });

  const anim = new Map(); // peg id -> { scale, pop, flash }
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();

  // --- Ball pool, flippers, bumpers, doors, walls --------------------------
  const ballMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ball, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const pearl = canvasTexture(256, 128, (g) => {
    g.fillStyle = '#fff9ed'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#762c16'; g.fillRect(0, 56, 256, 16);
    g.fillStyle = '#f59347'; g.fillRect(0, 60, 256, 5);
  });
  const striped = (colors) => canvasTexture(128, 128, (g) => {
    colors.forEach(([top, color]) => {
      g.fillStyle = color;
      g.fillRect(0, top, 128, 128 - top);
    });
  });
  const finishes = new Map([
    [BALL_LOOKS.marble, pearl],
    [BALL_LOOKS.gumball, striped([[0, '#ff82c0'], [53, '#ed3985'], [60, '#ffbedc'], [66, '#ff62ad']])],
    [BALL_LOOKS.acorn, striped([[0, '#68351c'], [44, '#341915'], [53, '#e4a14a'], [60, '#b76628']])],
    [BALL_LOOKS.jawbreaker, striped([[0, '#f9e8be'], [31, '#cb3154'], [46, '#713ec4'], [77, '#51c7d2'], [95, '#ffdd8e']])],
    [BALL_LOOKS.golden, striped([[0, '#ffbf34'], [48, '#703212'], [56, '#fff2d4'], [70, '#843c19'], [77, '#ffbf34']])],
  ]);
  const wake = new THREE.PlaneGeometry(1, 1);
  wake.rotateX(-Math.PI / 2);
  const wakeMap = canvasTexture(128, 32, (g) => {
    const fade = g.createLinearGradient(0, 0, 128, 0);
    fade.addColorStop(0, 'rgba(255,147,60,0)');
    fade.addColorStop(1, 'rgba(255,228,165,0.95)');
    g.fillStyle = fade;
    g.beginPath(); g.moveTo(0, 16); g.lineTo(128, 1); g.lineTo(128, 31); g.fill();
  });
  const wakeMaterial = new THREE.MeshBasicMaterial({ map: wakeMap, transparent: true, depthWrite: false });
  let ballLook = BALL_LOOKS.marble;
  const ironCol = new THREE.Color(0x3d4148);
  function lookBall(mat, extra, iron) {
    // Preserve the red fallback on light paper until each world has its art.
    const map = artSlots.has('backdrop') && !iron ? finishes.get(ballLook) : null;
    if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
    mat.color.set(map ? 0xffffff : ballLook.color);
    if (extra) mat.color.set(0xbdfbff);
    if (iron) mat.color.copy(ironCol);
    mat.roughness = iron ? 0.3 : ballLook.roughness;
    mat.metalness = iron ? 0.95 : ballLook.metalness;
    mat.clearcoat = ballLook.clearcoat;
  }
  const ballGeo = new THREE.SphereGeometry(BALL_R * S, 18, 12);
  // The loaded ball is a preview of the selected kit. A model baked into
  // the funnel would look like an extra marble after the shot fires.
  function marbleMaterial() {
    const mat = ballMat.clone();
    mat.envMapIntensity = 1.22;
    // Screen-facing edge light keeps even the iron finish distinct in low graphics.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float grazing = 1.0 - smoothstep(0.05, 0.64, abs(dot(normal, normalize(vViewPosition))));
        outgoingLight += vec3(0.82, 0.96, 1.0) * grazing;
        #include <opaque_fragment>`);
    };
    return mat;
  }
  const loadedBall = new THREE.Mesh(ballGeo, marbleMaterial());
  loadedBall.position.y = 0.198;
  loadedBall.rotation.x = 0.85;
  loadedBall.visible = false;
  launcher.add(loadedBall);
  // A short arc indicates the same nearest unlit target as Honey Magnet.
  const pullLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({
    color: 0xffba47, transparent: true, opacity: 0.8, depthWrite: false,
  }));
  const path = new THREE.BufferAttribute(new Float32Array(9 * 3), 3);
  pullLine.geometry.setAttribute('position', path);
  pullLine.frustumCulled = false;
  scene.add(pullLine);
  function showMagnet(world, active) {
    pullLine.visible = false;
    if (!active) return;
    const ball = world.balls.find((b) => b.alive);
    if (!ball) return;
    let target, dist = Infinity;
    for (const p of world.pegs) {
      if (p.state !== 'idle' || p.kind !== 'gold') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < dist) { dist = d; target = p; }
    }
    if (!target || dist < 27) return;
    const dx = (target.x - ball.x) / dist, dy = (target.y - ball.y) / dist;
    for (let j = 0; j < 9; j++) {
      const t = j / 8, length = 11 + t * Math.min(65, dist - 22);
      const arc = Math.sin(t * Math.PI) * 6;
      path.setXYZ(j, bx(ball.x + dx * length - dy * arc), 0.07, bz(ball.y + dy * length + dx * arc));
    }
    path.needsUpdate = true;
    pullLine.visible = true;
  }
  // One submission per layer even when multiple split powers overlap.
  const roll = [];
  const ballShadowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x160d20, transparent: true, opacity: 0.66, depthWrite: false });
  const halo = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  let marbles, shadows, wakes, auras;
  let capacity = 0;
  const sharedMarble = marbleMaterial();
  function resetBallLayers(n) {
    if (n > capacity) {
      capacity = Math.max(8, n);
      for (const m of [marbles, shadows, wakes, auras]) if (m) { scene.remove(m); m.dispose(); }
      marbles = new THREE.InstancedMesh(ballGeo, sharedMarble, capacity);
      marbles.castShadow = true;
      shadows = new THREE.InstancedMesh(glowGeo, ballShadowMat, capacity);
      wakes = new THREE.InstancedMesh(wake, wakeMaterial, capacity);
      auras = new THREE.InstancedMesh(glowGeo, halo, capacity);
      for (const m of [marbles, shadows, wakes, auras]) { m.frustumCulled = false; scene.add(m); }
    }
    if (capacity) marbles.count = shadows.count = wakes.count = auras.count = 0;
  }
  function append(mesh) {
    tmp.updateMatrix();
    mesh.setMatrixAt(mesh.count++, tmp.matrix);
  }

  const flipperMat = new THREE.MeshStandardMaterial({ map: woodTexture('#e2b27a', 'rgba(120,70,30,A)'), roughness: 0.45 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.35 });
  function makeFlipper(f) {
    const g = new THREE.Group();
    const len = f.length * S;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(f.tipR * S, f.baseR * S, len, 20), flipperMat);
    body.rotation.z = -Math.PI / 2;
    body.position.x = len / 2;
    body.position.y = BALL_Y;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(f.tipR * S, 16, 10), flipperMat);
    cap.position.set(len, BALL_Y, 0);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(f.baseR * S * 0.9, f.baseR * S * 0.9, 0.2, 20), handleMat);
    knob.position.y = 0.1;
    for (const m of [body, cap, knob]) { m.castShadow = true; g.add(m); }
    g.position.set(bx(f.pivot.x), 0, bz(f.pivot.y));
    scene.add(g);
    return g;
  }
  const flippers = { left: makeFlipper(FLIPPERS.left), right: makeFlipper(FLIPPERS.right) };

  let stageObjects = new THREE.Group();
  scene.add(stageObjects);
  const bumperMeshes = [];
  const doorMeshes = [];
  const moverMeshes = [];
  const hubMeshes = [];
  const wheelGeo = new THREE.PlaneGeometry(2.12, 2.12).rotateX(-Math.PI / 2);
  const wheelInk = canvasTexture(256, 256, (g) => {
    g.translate(128, 128);
    g.strokeStyle = '#ffce78'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 121, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#eaa85b'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 108, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.fillStyle = '#efae54';
      g.beginPath(); g.moveTo(74, -2); g.lineTo(108, -6); g.lineTo(108, 6); g.lineTo(74, 2); g.fill();
    }
  });
  const wheelMaterial = new THREE.MeshBasicMaterial({
    map: wheelInk, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const ventMeshes = [];
  const tunnelMeshes = [];
  const honeyMeshes = [];
  const rings = []; // expanding flat rings (frost, warp, bale)

  // Hay Bale: one soft catch over the drain (Farmer Dot's power).
  const bale = new THREE.Group();
  {
    const hay = new THREE.Mesh(new THREE.BoxGeometry((BALE.x1 - BALE.x0) * S, 0.16, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xe4c25a, roughness: 0.95 }));
    hay.position.y = 0.08;
    hay.castShadow = true;
    for (const dx of [-0.8, 0.8]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.17), std(0x9b5a2a));
      band.position.set(dx, 0.08, 0);
      hay.add(band);
    }
    bale.add(hay);
    bale.position.set(bx((BALE.x0 + BALE.x1) / 2), 0, bz(BALE.y));
    bale.visible = false;
    scene.add(bale);
  }

  // The host stands beside the launcher: a placeholder figure, coloured per host.
  const HOST_COLORS = { mabel: 0xf0a8b8, comb: 0xf2c14a, pete: 0xd8402a, dot: 0x7cba5a, nora: 0x5a63b8, yolanda: 0x9fd8f0 };
  const hostFig = new THREE.Group();
  {
    const bodyMat = std(0xf0a8b8, { roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 6, 16), bodyMat);
    body.position.y = 0.3;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), std(0xf6dcc0, { roughness: 0.6 }));
    head.position.y = 0.62;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 24), std(0x7a4a2a));
    base.position.y = 0.03;
    hostFig.add(body, head, base);
    hostFig.userData.body = bodyMat;
    shadowed(hostFig);
    hostFig.position.set(bx(LAUNCH.x + 92), 0, bz(LAUNCH.y - 6));
    scene.add(hostFig);
  }

  // --- Aim guide ----------------------------------------------------------
  const dotGeo = new THREE.SphereGeometry(0.032, 7, 5);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, 90);
  dots.count = 0;
  dots.frustumCulled = false;
  scene.add(dots);

  // --- Rush baskets -------------------------------------------------------
  const baskets = new THREE.Group();
  const basketMat = new THREE.MeshStandardMaterial({ map: woodTexture('#c9934f', 'rgba(90,50,20,A)'), roughness: 0.7 });
  const basketList = BASKETS.values.map((v) => {
    const g = new THREE.Group();
    const w = BASKETS.width * S;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.22, 0.42), basketMat);
    box.position.y = 0.11;
    box.castShadow = true;
    const fill = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.05, 0.34),
      new THREE.MeshStandardMaterial({ color: v === 5 ? 0xffc93a : v === 2 ? 0xf08a4a : 0xd9b98a, emissive: v === 5 ? 0x7a4a00 : 0x000000 }));
    fill.position.y = 0.21;
    const label = labelSprite(`×${v}`, v === 5 ? '#7a3d00' : '#5a2e12', 70);
    label.scale.setScalar(v === 5 ? 0.62 : 0.5);
    label.position.set(0, 0.55, 0);
    g.add(box, fill, label);
    baskets.add(g);
    return g;
  });
  baskets.visible = false;
  scene.add(baskets);

  // --- Crumb particles ----------------------------------------------------
  const MAXP = 260;
  const crumbGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
  const crumbMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, MAXP);
  crumbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3);
  crumbs.count = 0;
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  const parts = Array.from({ length: MAXP }, () => ({ color: new THREE.Color(), life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
  let pNext = 0;
  let budget = 40;
  let greeting = 0, cheer = 0;
  // Keep one uniform alive across material reuse and shader recompiles.
  const twilight = new THREE.Vector3(1, 1, 1);
  // Reuse peg instance colors for bounce light. Only the latest hit reflects.
  let glint = null;
  const warm = new THREE.Color(0xffdf97);
  function burst(x, y, color, n = 10, power = 1) {
    if (motion.matches) return;
    n = Math.min(Math.floor(budget), n);
    budget -= n;
    col.set(color);
    if (quality === 'low') n = Math.ceil(n * 0.4);
    for (let i = 0; i < n; i += 1) {
      const p = parts[pNext];
      pNext = (pNext + 1) % MAXP;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.6 + Math.random() * 1.4) * power;
      Object.assign(p, { life: 0.6 + Math.random() * 0.5, x: bx(x), y: 0.12, z: bz(y), vx: Math.cos(a) * sp, vy: 1.2 + Math.random() * 1.6 * power, vz: Math.sin(a) * sp, s: 0.6 + Math.random() * 0.8 });
      p.color.copy(col);
    }
  }

  // --- Stage build --------------------------------------------------------
  function buildStage(world, stage, opts = {}) {
    greeting = 1; cheer = 0;
    glint = null;
    budget = 40;
    for (const part of parts) part.life = 0;
    for (const r of rings) { r.t = r.life; r.m.visible = false; }
    stage = { ...stage, hostId: opts.host || stage.host };
    // Generated hardware belongs to the board. GLB clones and fixture
    // materials are shared across boards and must survive a stage switch.
    const disposable = new Set();
    function collect(node) {
      if (node.userData.art) return;
      if (node.isInstancedMesh) disposable.add(node);
      if (node.isMesh && node.geometry !== wheelGeo) disposable.add(node.geometry);
      for (const material of [node.material].flat()) {
        if (!material || material === wheelMaterial || material === lidMat) continue;
        disposable.add(material);
        if (material.map && material.map !== honeyFilm) disposable.add(material.map);
      }
      node.children.forEach(collect);
    }
    collect(stageObjects);
    for (const resource of disposable) resource.dispose();
    scene.remove(stageObjects);
    stageObjects = new THREE.Group();
    scene.add(stageObjects);
    bumperMeshes.length = 0;
    doorMeshes.length = 0;
    lidMeshes.length = 0;
    moverMeshes.length = 0;
    hubMeshes.length = 0;
    ventMeshes.length = 0;
    tunnelMeshes.length = 0;
    honeyMeshes.length = 0;
    setTheme(stage.world || 'bakery');
    installReadyPieces();
    applyArt(stage.world || 'bakery');
    const insert = addMural(stageObjects, stage);
    twilight.set(...(insert || [1, 1, 1]));
    anim.clear();
    for (const m of [pegMesh, barMesh, glowMesh, contactMesh]) if (m) { scene.remove(m); m.dispose(); }

    const rounds = world.pegs.filter((p) => p.shape === 'round');
    const bars = world.pegs.filter((p) => p.shape === 'bar');
    pegMesh = pegInstances(pegGeoActive, rounds, false);
    barMesh = pegInstances(barGeoActive, bars, true);
    glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, world.pegs.length);
    for (const m of [pegMesh, barMesh]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
    glowMesh.frustumCulled = false;
    contactMesh = new THREE.InstancedMesh(glowGeo, contactMat, world.pegs.length);
    contactMesh.frustumCulled = false;
    contactMesh.renderOrder = -1;
    pegMesh.count = rounds.length;
    barMesh.count = bars.length;
    pegMesh.userData.list = rounds;
    barMesh.userData.list = bars;
    for (const p of world.pegs) anim.set(p.id, { scale: 0.85, pop: 0, flash: 0, appear: 0.25 + p.y / 1400 });
    scene.add(pegMesh, barMesh, glowMesh, contactMesh);

    for (const peg of world.pegs) if (peg.shield) lidMeshes.push({ peg, age: 0 });
    lids = null;
    if (lidMeshes.length) {
      const radius = PEG_R * S * 1.25;
      lids = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius, radius, 0.05, 16), lidMat, lidMeshes.length);
      lids.castShadow = true;
      lids.frustumCulled = false;
      stageObjects.add(lids);
    }

    const capTex = art?.models?.bumper ? null : canvasTexture(128, 128, (g) => {
      g.fillStyle = '#d43d32'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 38, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d43d32'; g.font = '900 36px "DM Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('POP', 64, 66);
    });
    const capSide = new THREE.MeshStandardMaterial({ color: PALETTE.bumper, metalness: 0.6, roughness: 0.3 });
    const capTop = new THREE.MeshStandardMaterial({ map: capTex, metalness: 0.3, roughness: 0.35 });
    for (const b of world.bumpers) {
      const bumperArt = artClone('bumper', b.r / 22);
      if (bumperArt) {
        const pivot = new THREE.Group();
        pivot.position.set(bx(b.x), 0, bz(b.y));
        pivot.userData.kick = 0;
        pivot.add(bumperArt);
        stageObjects.add(pivot);
        bumperMeshes.push(pivot);
        continue;
      }
      const geo = new THREE.CylinderGeometry(b.r * S, b.r * S * 1.08, 0.2, 21, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const a = Math.atan2(pos.getZ(i), pos.getX(i));
        const k = 1 + 0.06 * Math.sign(Math.sin(a * 21));
        if (Math.hypot(pos.getX(i), pos.getZ(i)) > b.r * S * 0.9) { pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); }
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, [capSide, capTop, capSide]);
      m.position.set(bx(b.x), 0.1, bz(b.y));
      m.castShadow = true;
      m.userData.kick = 0;
      stageObjects.add(m);
      bumperMeshes.push(m);
    }

    const ovenMat = new THREE.MeshStandardMaterial({ color: PALETTE.oven, metalness: 0.55, roughness: 0.45 });
    for (const w of world.walls) {
      const len = Math.hypot(w.bx - w.ax, w.by - w.ay) * S;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + w.th * 2 * S, 0.36, w.th * 2 * S + 0.02), ovenMat);
      m.position.set(bx((w.ax + w.bx) / 2), 0.18, bz((w.ay + w.by) / 2));
      m.rotation.y = -Math.atan2(w.by - w.ay, w.bx - w.ax);
      m.castShadow = true; m.receiveShadow = true;
      stageObjects.add(m);
    }
    if (stage.oven) {
      const o = stage.oven;
      const glow = new THREE.Mesh(new THREE.PlaneGeometry((o.x1 - o.x0) * S, (o.y1 - o.y0) * S),
        new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(bx((o.x0 + o.x1) / 2), 0.005, bz((o.y0 + o.y1) / 2));
      stageObjects.add(glow);
      const clock = labelSprite('⏲', '#ffd9a0', 80);
      clock.scale.setScalar(0.5);
      clock.position.set(bx(250), 0.7, bz(o.y0 - 20));
      stageObjects.add(clock);
    }
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.25 });
    for (const d of world.doors) {
      const hinge = new THREE.Group();
      hinge.position.set(bx(d.ax), 0.02, bz(d.ay));
      const len = Math.hypot(d.bx - d.ax, d.by - d.ay) * S;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.06), brass);
      panel.position.set(len / 2, 0.15, 0);
      panel.castShadow = true;
      hinge.add(panel);
      hinge.rotation.y = -Math.atan2(d.by - d.ay, d.bx - d.ax);
      hinge.userData.door = d;
      hinge.userData.lift = 0;
      stageObjects.add(hinge);
      doorMeshes.push(hinge);
    }
    // Honey patches: glossy amber pools under the pegs.
    // The amber edge is part of the translucent surface, never a raised bumper.
    const honeyMat = new THREE.MeshPhysicalMaterial({ map: honeyFilm, roughness: 0.24,
      clearcoat: 0.35, transparent: true, depthWrite: false, opacity: 0.88 });
    for (const h of world.honey) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(h.r * S, 40), honeyMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx(h.x), 0.005, bz(h.y));
      m.receiveShadow = true;
      stageObjects.add(m);
      honeyMeshes.push(m);
    }

    // Pepper tunnels: two matching rims, one colour per pair.
    const tunnelCols = [0xd8341f, 0x2f9e4a];
    world.tunnels.forEach((t, i) => {
      for (const end of [t.a, t.b]) {
        const g = new THREE.Group();
        const rimM = new THREE.Mesh(new THREE.TorusGeometry(TUNNEL_R * S * 1.25, 0.035, 12, 32), std(tunnelCols[i % 2], { roughness: 0.35 }));
        rimM.rotation.x = Math.PI / 2;
        rimM.position.y = 0.035;
        const hole = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_R * S * 1.2, 32), new THREE.MeshBasicMaterial({ color: 0x120804 }));
        hole.rotation.x = -Math.PI / 2;
        hole.position.y = 0.003;
        g.add(rimM, hole);
        g.position.set(bx(end.x), 0, bz(end.y));
        g.userData.pulse = 0;
        shadowed(g);
        dress(g, i % 2 ? 'tunnel_b' : 'tunnel_a');
        stageObjects.add(g);
        tunnelMeshes.push({ g, x: end.x, y: end.y });
      }
    });

    // Toaster vents: a chrome slot with a warm glow that flares on launch.
    for (const v of world.vents) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(v.w * 2 * S + 0.08, 0.06, 0.2), std(0xc9ccd2, { metalness: 0.85, roughness: 0.25 }));
      body.position.y = 0.03;
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(v.w * 2 * S, 0.08), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.065;
      g.add(body, glow);
      g.position.set(bx(v.x), 0, bz(v.y));
      g.userData = { glow, flare: 0, x: v.x, y: v.y };
      shadowed(g);
      dress(g, 'vent', v.w / 30, [glow]);
      stageObjects.add(g);
      ventMeshes.push(g);
    }

    // This is a spectator beyond the far rail. Daily remixes keep their own ID.
    if (stage.id === 'cc-06') {
      const baron = artClone('baron') || new THREE.Group();
      if (!baron.userData.art) {
        const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.55, 0.26), std(0x791c40));
        cloak.position.y = 0.28;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.13, 8), brass);
        crown.position.y = 0.61;
        baron.add(cloak, crown);
      }
      baron.position.set(0.21, -0.27, -5.08);
      stageObjects.add(baron);
    }
    // Movers: the swinging bell and Rat King's cart.
    for (const m of world.movers) {
      const g = new THREE.Group();
      if (m.type === 'bell') {
        const brass = std(0xd9a441, { metalness: 0.9, roughness: 0.22 });
        const bell = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0.5], [0.12, 0.48], [0.18, 0.3], [0.24, 0.1], [m.r * S * 1.05, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)), 28), brass);
        bell.material.side = THREE.DoubleSide;
        const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), std(0x6b4a2a));
        clapper.position.y = 0.06;
        g.add(bell, clapper);
        const ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 8);
        ropeGeo.translate(0, 0.5, 0);
        const rope = new THREE.Mesh(ropeGeo, std(0xcbb68a, { roughness: 0.9 }));
        rope.castShadow = true;
        stageObjects.add(rope);
        g.userData.rope = rope;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 12), std(0x6b4a2a));
        post.position.set(bx(m.px), 0.25, bz(m.py));
        stageObjects.add(shadowed(post));
      } else {
        const cartBody = new THREE.Mesh(new THREE.BoxGeometry(m.w * S, 0.16, m.th * 2 * S + 0.08), std(0x8a5a32));
        cartBody.position.y = 0.11;
        g.add(cartBody);
        for (const dx of [-0.42, 0.42]) {
          const wheelM = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), std(0x3a2a1a));
          wheelM.rotation.x = Math.PI / 2;
          wheelM.position.set(dx * m.w * S, 0.08, m.th * S + 0.06);
          g.add(wheelM);
        }
        // Rat King placeholder, pushing from the back.
        const rat = new THREE.Group();
        const fur = std(0x8d8a86, { roughness: 0.8 });
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 6, 12), fur);
        torso.position.y = 0.22;
        const headM = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), fur);
        headM.position.y = 0.42;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.07, 5), std(0xf2c440, { metalness: 0.8, roughness: 0.3 }));
        crown.position.y = 0.53;
        for (const ex of [-0.07, 0.07]) {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std(0xe8a0a0));
          ear.position.set(ex, 0.5, 0);
          rat.add(ear);
        }
        rat.add(torso, headM, crown);
        rat.position.set(0, 0, -(m.th * S + 0.18));
        g.add(rat);
      }
      g.userData.mover = m;
      shadowed(g);
      if (m.type === 'bell') dress(g, 'bell', m.r / 26);
      else dress(g, 'cart', m.w / 120);
      stageObjects.add(g);
      moverMeshes.push(g);
    }

    // Concentric wheels in CC-06 share a center but have different radii
    // and angular velocities. Each gets a separate moving inlay.
    const hubs = new Map();
    for (const { move } of world.pegs) {
      if (move?.orbit) hubs.set(`${move.cx},${move.cy},${move.r},${move.speed}`, move);
    }
    for (const mv of hubs.values()) {
      const hub = new THREE.Mesh(wheelGeo, wheelMaterial);
      hub.scale.setScalar(mv.r * S);
      hub.position.set(bx(mv.cx), 0.003, bz(mv.cy));
      hub.userData.mv = mv;
      stageObjects.add(hub);
      hubMeshes.push(hub);
    }

    hostFig.userData.body.color.set(HOST_COLORS[stage.hostId] || HOST_COLORS.mabel);
    for (const ch of [...hostFig.children]) { if (ch.userData.art) hostFig.remove(ch); else ch.visible = true; }
    dress(hostFig, `host_${stage.hostId || 'mabel'}`);
    baskets.visible = false;
  }

  function pegColor(p, a) {
    const lit = p.state === 'lit';
    const base = p.kind === 'gold' ? (lit ? PALETTE.goldLit : PALETTE.gold)
      : p.kind === 'green' ? (lit ? PALETTE.greenLit : PALETTE.green)
        : lit ? PALETTE.blueLit : PALETTE.blue;
    col.set(base);
    if (a.flash > 0) col.lerp(new THREE.Color(0xffffff), Math.min(1, a.flash * 6));
    if (glint && p.id !== glint.id) {
      const d2 = (p.x - glint.x) ** 2 + (p.y - glint.y) ** 2;
      if (d2 < 4900) col.lerp(warm, glint.t * 1.65 * (1 - d2 / 4900));
    }
    return col;
  }

  function updatePegs(world, dt) {
    for (const mesh of [pegMesh, barMesh]) {
      if (!mesh) continue;
      const list = mesh.userData.list;
      list.forEach((p, i) => {
        const a = anim.get(p.id);
        a.appear = Math.max(0, a.appear - dt);
        if (world.phase !== 'aim' || motion.matches) a.scale = 1;
        else if (a.appear <= 0 && p.state !== 'popped') a.scale = Math.min(1, a.scale + dt);
        if (p.state === 'popped') a.pop = Math.min(1, a.pop + dt * 7);
        a.flash = Math.max(0, a.flash - dt);
        // Squash punch on hit: 1.0 -> 1.25 -> 1.0 over ~0.16 s.
        const punch = !motion.matches && a.flash > 0 ? 1 + Math.sin(Math.min(1, (0.16 - a.flash) / 0.16) * Math.PI) * 0.25 : 1;
        const s = a.scale * (1 - a.pop) * punch;
        const center = p.shape === 'bar' ? 0.06 : 0;
        tmp.position.set(bx(p.x), center + (p.state === 'lit' ? 0.012 : 0), bz(p.y));
        tmp.rotation.set(0, p.shape === 'bar' ? -p.angle : 0, 0);
        if (p.shape === 'bar') tmp.scale.set((p.len / 100) * s, s, s);
        else tmp.scale.set(s, s * (p.kind === 'gold' ? 1.25 : 1), s);
        tmp.updateMatrix();
        mesh.setMatrixAt(i, tmp.matrix);
        mesh.setColorAt(i, pegColor(p, a));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (glowMesh) {
      glowMesh.count = 0;
      world.pegs.forEach((p, i) => {
        const a = anim.get(p.id);
        const footprint = a.scale * (1 - a.pop);
        const bar = p.shape === 'bar';
        tmp.position.set(bx(p.x) + 0.023, 0.004, bz(p.y) + 0.035);
        tmp.rotation.set(0, bar ? -p.angle : 0, 0);
        tmp.scale.set(footprint * (bar ? p.len * S * 3.5 : 1.06), 1, footprint * (bar ? 0.74 : 1.06));
        tmp.updateMatrix();
        contactMesh.setMatrixAt(i, tmp.matrix);
        if (p.state !== 'lit') return;
        const s = (1 - a.pop) * (1 + a.flash * 1.8);
        tmp.position.set(bx(p.x), 0.008, bz(p.y));
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(s, 1, s);
        tmp.updateMatrix();
        glowMesh.setMatrixAt(glowMesh.count, tmp.matrix);
        col.set(p.kind === 'gold' ? 0xffc44a : p.kind === 'green' ? 0x8dff9a : 0x7cc8ff);
        glowMesh.setColorAt(glowMesh.count++, col);
      });
      contactMesh.instanceMatrix.needsUpdate = true;
      glowMesh.instanceMatrix.needsUpdate = true;
      if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;
    }
    if (lids) {
      lids.count = 0;
      for (const lid of lidMeshes) {
        const p = lid.peg;
        if (p.hits > 0) lid.age += motion.matches ? 1 : dt;
        if (lid.age >= 0.4) continue;
        tmp.position.set(bx(p.x), 0.14 + lid.age * 2.2, bz(p.y));
        tmp.rotation.set(lid.age * 9, 0, 0);
        tmp.scale.setScalar(1 - lid.age * 2.5);
        tmp.updateMatrix();
        lids.setMatrixAt(lids.count++, tmp.matrix);
      }
      lids.instanceMatrix.needsUpdate = true;
    }
  }

  // --- Camera fit ---------------------------------------------------------
  const view = { w: 1, h: 1, zoom: 0, zoomAt: new THREE.Vector3(), shake: 0, nudge: new THREE.Vector2() };
  const camBase = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  function fit(w, h) {
    view.w = w; view.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // The board must fit between the HUD (top) and the thumbs (bottom).
    const tilt = THREE.MathUtils.degToRad(64);
    const look = new THREE.Vector3(0, 0, 0.35);
    const corners = [[-2.62, -4.6], [2.62, -4.6], [-2.62, 4.72], [2.62, 4.72]].map(([x, z]) => new THREE.Vector3(x, 0.25, z));
    const TOP = 0.80;   // below the HUD
    const BOTTOM = -0.95;
    const place = (d) => {
      camera.position.set(0, Math.sin(tilt) * d, look.z + Math.cos(tilt) * d);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
    };
    const ndc = () => corners.map((c) => c.clone().project(camera));
    let lo = 4;
    let hi = 60;
    for (let i = 0; i < 30; i += 1) {
      const d = (lo + hi) / 2;
      place(d);
      const ok = ndc().every((p) => Math.abs(p.x) < 0.985 && p.y < TOP && p.y > BOTTOM);
      if (ok) hi = d; else lo = d;
    }
    // Centre the board in the band between the HUD and the bottom edge.
    for (let i = 0; i < 12; i += 1) {
      place(hi);
      const ps = ndc();
      const top = Math.max(...ps.map((p) => p.y));
      const bottom = Math.min(...ps.map((p) => p.y));
      look.z -= ((top + bottom) / 2 - (TOP + BOTTOM) / 2) * 1.5;
    }
    place(hi);
    scene.fog.near = hi + 4;
    scene.fog.far = hi + 18;
    camBase.pos.copy(camera.position);
    camBase.look.copy(look);
  }

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_Y);
  function screenToBoard(cx, cy) {
    const ndc = new THREE.Vector2((cx / view.w) * 2 - 1, -(cy / view.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x / S + W / 2, y: hit.z / S + H / 2 };
  }
  function boardToScreen(x, y, lift = 0.2) {
    const v = new THREE.Vector3(bx(x), lift, bz(y)).project(camera);
    return { x: ((v.x + 1) / 2) * view.w, y: ((1 - v.y) / 2) * view.h };
  }

  // --- Per-frame ----------------------------------------------------------
  let clock = 0;
  let rushSink = 0;
  function render(world, dt, { aim = null, guide = null } = {}) {
    clock += dt;
    budget = Math.min(40, budget + dt * 110);
    if (glint && ((glint.t -= dt) <= 0 || motion.matches)) glint = null;
    greeting = Math.max(0, greeting - dt * 0.85);
    cheer = Math.max(0, cheer - dt * 1.4);
    const nod = motion.matches ? 0 : world.phase === 'aim' ? Math.sin(greeting * Math.PI) : 1.5 * Math.sin(cheer * Math.PI);
    hostFig.rotation.x = -0.11 - nod * 0.14;
    hostFig.rotation.z = nod * 0.065;
    hostFig.scale.setScalar(1.08 + nod * 0.07);
    updatePegs(world, dt);

    // Launcher follows the aim.
    const a = aim ?? world.aim ?? 0;
    launcher.rotation.y = a;
    loadedBall.visible = Boolean(installed.has('launcher') && world.phase === 'aim' && !world.rush);
    if (loadedBall.visible) lookBall(loadedBall.material, false, false);
    launcher.position.y = 0.22 + Math.sin(clock * 3) * 0.01;

    // Only the guides animate out. Never draw a solid bat after collision
    // switches off, even on the first frame of Snack Rush. Preview the
    // rearmed pair during aim before takeShot resets the previous shot.
    const sink = world.rush ? 1 : 0;
    rushSink += (sink - rushSink) * Math.min(1, dt * 6);
    for (const side of ['left', 'right']) {
      const f = world.flippers[side];
      const preview = world.phase === 'aim' && world.flippersDown && !world.rush;
      flippers[side].rotation.y = preview ? -f.restAngle : -f.angle;
      flippers[side].visible = preview || !world.flippersDown;
    }
    for (const g of guides) { g.position.y = g.userData.y - rushSink * 0.3; g.visible = rushSink < 0.95; }

    const iron = world.ironUntil > world.time;
    const magnet = world.magnetUntil > world.time;
    showMagnet(world, magnet);
    resetBallLayers(world.balls.length);
    lookBall(sharedMarble, false, iron);
    halo.opacity = magnet ? 0.75 + (motion.matches ? 0 : Math.sin(clock * 20) * 0.2) : 0.35;
    world.balls.forEach((b, i) => {
      if (!b.alive) return;
      const spin = roll[i] ??= new THREE.Euler();
      spin.x += b.vy * dt / BALL_R;
      spin.z -= b.vx * dt / BALL_R;
      tmp.position.set(bx(b.x), BALL_Y, bz(b.y));
      tmp.rotation.copy(spin);
      tmp.scale.setScalar(1);
      marbles.setColorAt(marbles.count, col.set(b.extra && !iron ? 0xbdfbff : 0xffffff));
      append(marbles);
      tmp.rotation.set(0, 0, 0);
      if (magnet || b.honey || iron || b.extra) {
        tmp.scale.setScalar(1.55);
        auras.setColorAt(auras.count, col.set(iron || b.extra ? 0x98edff : magnet ? 0xffb53a : 0xf0a020));
        append(auras);
      }
      tmp.position.set(bx(b.x) + 0.04, 0.004, bz(b.y) + 0.05);
      tmp.scale.setScalar(0.94);
      append(shadows);
      const speed = Math.hypot(b.vx, b.vy);
      if (!motion.matches && speed > 100 && artSlots.has('backdrop')) {
        const length = Math.min(0.42, speed * 0.00056);
        const offset = (length / 2 + 0.075) / speed;
        tmp.position.set(bx(b.x) - b.vx * offset, 0.065, bz(b.y) - b.vy * offset);
        tmp.rotation.y = -Math.atan2(b.vy, b.vx);
        tmp.scale.set(length, 1, b.extra ? 0.07 : 0.105);
        append(wakes);
      }
    });
    for (const mesh of [marbles, shadows, wakes, auras]) {
      if (!mesh?.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    bale.visible = world.bale && !world.rush;
    for (const g of moverMeshes) {
      const m = g.userData.mover;
      const pose = moverPose(m, world.time);
      g.position.set(bx(pose.x), 0, bz(pose.y));
      if (m.type === 'bell') {
        g.rotation.y = 0;
        g.position.y = 0.02;
        const rope = g.userData.rope;
        const dx = bx(pose.x) - bx(m.px);
        const dz = bz(pose.y) - bz(m.py);
        const len = Math.hypot(dx, dz);
        rope.position.set(bx(m.px), 0.42, bz(m.py));
        rope.scale.set(1, len, 1);
        rope.rotation.set(0, 0, 0);
        rope.rotation.x = Math.PI / 2;
        rope.rotation.z = -Math.atan2(dx, dz);
        rope.updateMatrix();
      }
    }
    for (const g of hubMeshes) {
      const mv = g.userData.mv;
      g.rotation.y = -(mv.a0 + mv.speed * world.time);
    }
    for (const g of ventMeshes) {
      g.userData.flare = Math.max(0, g.userData.flare - dt * 3);
      g.userData.glow.material.opacity = 0.35 + Math.sin(clock * 6) * 0.1 + g.userData.flare * 0.6;
    }
    for (const t of tunnelMeshes) {
      t.g.userData.pulse = Math.max(0, t.g.userData.pulse - dt * 3);
      t.g.scale.setScalar(1 + t.g.userData.pulse * 0.35);
    }
    for (const r of rings) {
      r.t += dt;
      const k = r.t / r.life;
      r.m.visible = k < 1;
      r.m.scale.setScalar(0.2 + k * r.size);
      r.m.material.opacity = Math.max(0, 1 - k) * 0.7;
    }

    for (const m of bumperMeshes) {
      m.userData.kick = Math.max(0, m.userData.kick - dt * 6);
      const k = 1 + m.userData.kick * 0.25;
      m.scale.set(k, 1 - m.userData.kick * 0.3, k);
    }
    for (const d of doorMeshes) {
      const target = d.userData.door.open ? 1 : 0;
      d.userData.lift += (target - d.userData.lift) * Math.min(1, dt * 12);
      d.rotation.z = 0;
      d.children[0].position.y = 0.15 + d.userData.lift * 0.42;
      d.children[0].rotation.x = -d.userData.lift * 1.2;
    }

    // Aim guide dots.
    if (guide && guide.pts.length) {
      const n = Math.min(guide.pts.length, 90);
      for (let i = 0; i < n; i += 1) {
        const p = guide.pts[i];
        const after = guide.firstHit >= 0 && i > guide.firstHit;
        tmp.position.set(bx(p.x), BALL_Y, bz(p.y));
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(after ? 0.6 : 1 - i / (n * 2.2));
        tmp.updateMatrix();
        dots.setMatrixAt(i, tmp.matrix);
      }
      dots.count = n;
      dots.instanceMatrix.needsUpdate = true;
    } else {
      dots.count = 0;
    }

    if (world.rush) {
      baskets.visible = true;
      const row = basketLayout(world.time, world.assist);
      row.forEach((b, i) => basketList[i].position.set(bx((b.x0 + b.x1) / 2), 0, bz(BASKETS.y + 10)));
    } else {
      baskets.visible = false;
    }

    // Compact live particles into the submitted instance range.
    crumbs.count = 0;
    for (let i = 0; i < MAXP; i += 1) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 6 * dt;
        p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
        if (p.y <= 0.02) { p.vx *= 0.8; p.vz *= 0.8; p.vy = Math.abs(p.vy) * 0.3; }
      }
      if (p.life <= 0) continue;
      tmp.position.set(p.x, p.y, p.z);
      tmp.rotation.set(p.life * 7, p.life * 5, 0);
      tmp.scale.setScalar(p.life > 0 ? p.s * Math.min(1, p.life * 3) : 0);
      tmp.updateMatrix();
      crumbs.setColorAt(crumbs.count, p.color);
      crumbs.setMatrixAt(crumbs.count++, tmp.matrix);
    }
    crumbs.instanceColor.needsUpdate = crumbs.count > 0;
    crumbs.instanceMatrix.needsUpdate = crumbs.count > 0;

    // Camera: base framing, eased zoom toward a point, nudge shake.
    view.shake = Math.max(0, view.shake - dt * 3);
    view.nudge.multiplyScalar(Math.exp(-dt * 10));
    const z = motion.matches ? 0 : view.zoom;
    camera.position.copy(camBase.pos).lerp(view.zoomAt.clone().add(new THREE.Vector3(0, 3.2, 2.2)), z * 0.55);
    camera.position.x += (Math.random() - 0.5) * view.shake * 0.06 + view.nudge.x * 0.08;
    camera.position.z += view.nudge.y * 0.08;
    const look = camBase.look.clone().lerp(view.zoomAt, z * 0.7);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  // Expanding flat rings for powers and gimmicks (pooled).
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  function ring(x, y, color, size = 1, life = 0.5) {
    if (motion.matches) return;
    let r = rings.find((q) => q.t >= q.life);
    if (!r && rings.length >= 4) r = rings.reduce((a, b) => a.t > b.t ? a : b);
    if (!r) {
      r = { m: new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), t: 0, life };
      scene.add(r.m);
      rings.push(r);
    }
    r.t = 0; r.life = life; r.size = size;
    r.m.material.color.set(color);
    r.m.position.set(bx(x), 0.03, bz(y));
  }

  /** Gimmick and power feedback the app triggers from rule effects. */
  function pulse(kind, x, y, extra = {}) {
    if (kind === 'finish' || kind === 'combo' || kind === 'save') {
      const final = kind === 'finish';
      ring(x, y, final ? 0xffdd68 : 0xbdfbff, final ? 0.78 : 0.38, final ? 0.58 : 0.26);
      if (final) burst(x, y, 0xffce56, 16, 0.82);
    } else if (kind === 'vent') {
      const v = ventMeshes.find((g) => g.userData.x === x && g.userData.y === y);
      if (v) v.userData.flare = 1;
      burst(x, y, 0xff8a3a, 8, 1.2);
    } else if (kind === 'warp') {
      for (const t of tunnelMeshes) if ((t.x === extra.ax && t.y === extra.ay) || (t.x === extra.bx && t.y === extra.by)) t.g.userData.pulse = 1;
      ring(extra.bx, extra.by, 0xff5a2a, 0.5, 0.35);
    } else if (kind === 'frost') {
      ring(x, y, 0x9fe4ff, ((extra.r || 92) * S) / 0.95, 0.55);
      burst(x, y, 0xd8f4ff, 24, 1.3);
    } else if (kind === 'bale') {
      burst(x, BALE.y, 0xe4c25a, 18, 1.2);
    } else if (kind === 'honey') {
      ring(x, y, 0xf0a020, 0.3, 0.4);
    } else if (kind === 'magnet') {
      ring(x, y, 0xffb53a, 0.6, 0.5);
    } else if (kind === 'iron') {
      ring(x, y, 0x9aa3ad, 0.6, 0.5);
    } else if (kind === 'tip' || kind === 'bell' || kind === 'cart') {
      ring(x, y, 0xffe089, 0.35, 0.3);
    }
  }

  function setBall(type) {
    ballLook = BALL_LOOKS[type] || BALL_LOOKS.marble;
  }

  // --- Codex art: swap code-built parts for GLBs when the manifest has them -
  // Each slot's size, origin and facing is in apps/peg-pop-pinball/docs/ART_CONTRACT.md.
  function artClone(key, scale = 1) {
    const src = art?.models?.[key];
    if (!src) return null;
    const c = shadowed(src.clone(true));
    c.scale.multiplyScalar(scale);
    c.userData.art = true;
    return c;
  }
  /** Hide a group's code-built children (except `keep`) and add the art model. */
  function dress(group, key, scale = 1, keep = []) {
    const c = artClone(key, scale);
    if (!c) return false;
    for (const ch of [...group.children]) {
      if (ch.userData.art) group.remove(ch);
      else if (!keep.includes(ch)) ch.visible = false;
    }
    group.add(c);
    return true;
  }
  let art = null;
  const artSlots = new Map(); // key -> clone currently in the scene
  function useArt(loaded) {
    art = loaded;
  }
  const installed = new Set();
  function installReadyPieces() {
    if (!art) return;
    const once = (name, install) => {
      const model = art.models[name];
      if (model && !installed.has(name)) {
        install(model);
        installed.add(name);
      }
    };
    once('peg', model => { pegGeoActive = bakedGeometry(model) || pegGeo; });
    once('peg_bar', model => { barGeoActive = bakedGeometry(model) || barGeo; });
    once('launcher', () => swapInto('launcher', launcher, funnel));
    once('flipper', () => {
      swapInto('flipper', flippers.left);
      swapInto('flipper', flippers.right);
    });
    once('bale', () => dress(bale, 'bale'));
    once('basket', () => basketList.forEach(g => dress(g, 'basket', 1, g.children.filter(c => c.isSprite))));
  }
  function bakedGeometry(root) {
    let found = null;
    root?.updateMatrixWorld(true);
    root?.traverse((o) => { if (!found && o.isMesh) found = o; });
    if (!found) return null;
    const g = found.geometry.clone();
    g.applyMatrix4(found.matrixWorld);
    return g;
  }
  function swapInto(key, group, only = null) {
    const src = art?.models?.[key];
    if (!src) return;
    for (const c of [...group.children]) if (!only || c === only) c.visible = false;
    group.add(shadowed(src.clone(true)));
  }
  function applyArt(worldId) {
    const backdrop = art?.worlds?.[worldId];
    decor.visible = !backdrop;
    const enamel = !!backdrop;
    const theme = THEMES[worldId] || THEMES.bakery;
    const bakery = worldId === 'bakery';
    scene.environmentIntensity = enamel ? 0.38 : 1;
    hemi.color.set(enamel && bakery ? 0xcceeff : theme.sky);
    key.color.set(enamel && bakery ? 0xffecd8 : theme.key);
    hemi.intensity = enamel ? 0.64 : 0.9;
    key.intensity = enamel ? 2.05 : 2.4;
    rim.intensity = enamel ? 0.75 : 0.5;
    guideMat.color.set(enamel ? 0xeeb052 : (THEMES[worldId] || THEMES.bakery).guide);
    dotMat.color.set(enamel ? 0xffedc5 : 0xffffff);
    const prev = artSlots.get('backdrop');
    if (prev) scene.remove(prev);
    artSlots.delete('backdrop');
    if (backdrop) {
      const clone = backdrop.clone(true);
      clone.traverse((o) => {
        if (!o.isMesh) return;
        o.receiveShadow = true;
        if (o.material.name === 'Glow') {
          o.material.emissive.set(0xff852a);
          o.material.emissiveIntensity = 1.4;
        }
        if (/^(Bakery|Harbour|Ridge|Cellar)Light$/.test(o.material.name)) {
          const tone = {
            bakery: [0.48, 0.85, 1.12], harbour: [0.64, 0.86, 1.05],
            ridge: [0.82, 0.78, 0.92], cellar: [0.88, 0.82, 1.22],
          }[worldId];
          const edgeColor = new THREE.Color(theme.bg);
          // Orthographic bake already contains the window reflection and AO.
          o.material.envMapIntensity = 0;
          o.material.roughness = 1;
          o.material.toneMapped = false;
          o.material.onBeforeCompile = (shader) => {
            shader.vertexShader = 'varying vec3 bakePoint;\n' + shader.vertexShader
              .replace('#include <begin_vertex>', '#include <begin_vertex>\n bakePoint = position;');
            shader.uniforms.bakeTone = { value: new THREE.Vector3(...tone) };
            shader.uniforms.twilight = { value: twilight };
            shader.uniforms.counterEdge = { value: edgeColor };
            shader.fragmentShader = 'uniform vec3 bakeTone, counterEdge, twilight; varying vec3 bakePoint;\n' + shader.fragmentShader
              .replace('#include <opaque_fragment>', `
                // Darken the counter under the HUD and blend to the outer
                // background on tall screens. Preserve the enamel's cool fill.
                if (bakePoint.y > -0.1) {
                  outgoingLight *= bakeTone;
                } else {
                  float dusk = smoothstep(2.44, 2.85, max(abs(bakePoint.x), abs(bakePoint.z) - 2.0));
                  outgoingLight *= mix(vec3(1.0), twilight, dusk);
                  float edge = smoothstep(5.65, 6.99, max(abs(bakePoint.x), abs(bakePoint.z)));
                  outgoingLight = mix(outgoingLight, counterEdge, edge);
                }
                #include <opaque_fragment>
              `);
          };
        }
      });
      scene.add(clone);
      artSlots.set('backdrop', clone);
    }
  }

  return {
    renderer, scene, camera, fit, render, trackFrame, buildStage, screenToBoard, boardToScreen, burst, pulse, setBall, useArt,
    celebrate() { if (!motion.matches) cheer = 1; },
    flash(id, x, y) {
      const a = anim.get(id);
      if (a) a.flash = 0.16;
      if (!motion.matches) glint = { id, x, y, t: 0.18 };
    },
    kickBumper(i) { if (bumperMeshes[i]) bumperMeshes[i].userData.kick = 1; },
    shake(v = 1) { if (!motion.matches) view.shake = Math.max(view.shake, v); },
    nudgeCam(dx, dy) { view.nudge.set(dx, dy); },
    zoomTo(x, y, amount) { view.zoomAt.set(bx(x), 0, bz(y)); view.zoom = amount; },
    setZoom(amount) { view.zoom = amount; },
    get zoom() { return view.zoom; },
    flipperTipScreen(side) { const f = FLIPPERS[side]; const t = flipperTip({ ...f, angle: f.restAngle }); return boardToScreen(t.x, t.y); },
  };
}
