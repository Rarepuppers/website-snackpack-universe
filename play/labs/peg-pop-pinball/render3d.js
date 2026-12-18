/**
 * render3d.js -- the tabletop diorama. Three.js r170 over the 2D engine.
 *
 * Phase 0 uses code-built models only: the point is to judge feel and the
 * camera, not art. Everything here is replaceable by Codex GLBs + a baked
 * lightmap later; the engine never sees this file.
 *
 * Board (x, y) maps to world (X, Z) with 100 board units = 1 world unit,
 * centred on the board. The board surface is Y = 0.
 */

import * as THREE from './vendor/three.module.min.js';
import { W, H, BALL_R, PEG_R, LAUNCH, FLIPPERS, BASKETS, basketLayout, flipperTip } from './engine.js';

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

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Baking-paper board: warm, faintly mottled, with a printed guide circle. */
function paperTexture() {
  return canvasTexture(512, 920, (g, w, h) => {
    g.fillStyle = '#f4e6cb';
    g.fillRect(0, 0, w, h);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i += 1) {
      g.fillStyle = `rgba(${150 + r() * 60},${110 + r() * 40},${60 + r() * 30},${0.03 + r() * 0.05})`;
      const s = 1 + r() * 3;
      g.fillRect(r() * w, r() * h, s, s);
    }
    g.strokeStyle = 'rgba(160,110,60,0.18)';
    g.lineWidth = 3;
    g.setLineDash([10, 12]);
    g.beginPath();
    g.moveTo(w * 0.04, h * 0.765); g.lineTo(w * 0.96, h * 0.765);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(160,110,60,0.16)';
    g.font = 'bold 34px Fraunces, Georgia, serif';
    g.textAlign = 'center';
    g.fillText("MABEL'S BAKERY", w / 2, h * 0.115);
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
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x5a3b26, 0.9));
  const key = new THREE.DirectionalLight(0xffe2bc, 2.4);
  key.position.set(-3.2, 7, -2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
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

  // --- Counter and tray ---------------------------------------------------
  const counter = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ map: woodTexture('#9b6c44', 'rgba(60,30,10,A)'), roughness: 0.7 }),
  );
  counter.material.map.wrapS = counter.material.map.wrapT = THREE.RepeatWrapping;
  counter.material.map.repeat.set(5, 5);
  counter.rotation.x = -Math.PI / 2;
  counter.position.y = -0.16;
  counter.receiveShadow = true;
  scene.add(counter);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(W * S, 0.12, H * S + 0.4),
    [null, null, new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.85 }), null, null, null]
      .map((m) => m || new THREE.MeshStandardMaterial({ color: PALETTE.rail, roughness: 0.6 })),
  );
  board.position.set(0, -0.06, 0.2);
  board.receiveShadow = true;
  scene.add(board);

  const railMat = new THREE.MeshStandardMaterial({ map: woodTexture('#7d4b2a', 'rgba(30,12,4,A)'), roughness: 0.55 });
  const rail = (x0, z0, x1, z1, h = 0.26, t = 0.16) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + t, h, t), railMat);
    m.position.set((x0 + x1) / 2, h / 2 - 0.02, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const RAIL = 0.08;
  rail(bx(20) - RAIL, bz(12), bx(20) - RAIL, bz(H + 40));
  rail(bx(480) + RAIL, bz(12), bx(480) + RAIL, bz(H + 40));
  rail(bx(12), bz(20) - RAIL, bx(488), bz(20) - RAIL);
  const guideMat = new THREE.MeshStandardMaterial({ color: 0xc58b52, roughness: 0.5 });
  const guides = [[20, 700, 156, 801.6], [480, 700, 344, 801.6]].map(([x0, y0, x1, y1]) => {
    const m = rail(bx(x0), bz(y0), bx(x1), bz(y1), 0.14, 0.07);
    m.material = guideMat;
    m.userData.y = m.position.y;
    return m;
  });

  // Off-board diorama props: flour sack, cookie jar, a spare rolling pin.
  const props = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 1.3, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xe7f2ff, roughness: 0.05, transmission: 0.6, thickness: 0.4, transparent: true, opacity: 0.55 }));
  jar.position.set(-3.6, 0.5, -3.6);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 32), new THREE.MeshStandardMaterial({ color: PALETTE.copper, metalness: 0.7, roughness: 0.3 }));
  lid.position.set(-3.6, 1.22, -3.6);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95 }));
  sack.scale.set(1, 1.25, 0.8);
  sack.position.set(3.7, 0.75, -3.2);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 20), new THREE.MeshStandardMaterial({ color: PALETTE.pin, roughness: 0.5 }));
  pin.rotation.z = Math.PI / 2;
  pin.rotation.y = 0.4;
  pin.position.set(3.4, 0.0, 3.8);
  for (const m of [jar, lid, sack, pin]) { m.castShadow = true; m.receiveShadow = true; props.add(m); }
  scene.add(props);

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
  const pegMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.05, envMapIntensity: 0.9 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
  let pegMesh = null;
  let barMesh = null;
  let glowMesh = null;
  const glowGeo = new THREE.CircleGeometry(0.2, 24);
  glowGeo.rotateX(-Math.PI / 2);
  const glowTex = canvasTexture(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
  glowMat.map = glowTex;
  glowMat.opacity = 1;
  const lidMeshes = [];
  const lidMat = new THREE.MeshStandardMaterial({ color: PALETTE.lid, metalness: 0.75, roughness: 0.35 });

  const anim = new Map(); // peg id -> { scale, pop, flash }
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();

  // --- Ball pool, flippers, bumpers, doors, walls --------------------------
  const ballMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.ball, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const ballGeo = new THREE.SphereGeometry(BALL_R * S, 32, 20);
  const balls = [];
  const ballShadowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
  function ballMesh(i) {
    while (balls.length <= i) {
      const m = new THREE.Mesh(ballGeo, i === 0 ? ballMat : ballMat.clone());
      if (i > 0) m.material.color.set(0xf08a2a);
      m.castShadow = true;
      const blob = new THREE.Mesh(glowGeo, ballShadowMat);
      blob.scale.setScalar(0.7);
      scene.add(m, blob);
      balls.push({ m, blob });
    }
    return balls[i];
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

  // --- Aim guide ----------------------------------------------------------
  const dotGeo = new THREE.SphereGeometry(0.032, 10, 8);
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
  crumbs.count = MAXP;
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  const parts = Array.from({ length: MAXP }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
  let pNext = 0;
  function burst(x, y, color, n = 10, power = 1) {
    col.set(color);
    for (let i = 0; i < n; i += 1) {
      const p = parts[pNext];
      pNext = (pNext + 1) % MAXP;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.6 + Math.random() * 1.4) * power;
      Object.assign(p, { life: 0.6 + Math.random() * 0.5, x: bx(x), y: 0.12, z: bz(y), vx: Math.cos(a) * sp, vy: 1.2 + Math.random() * 1.6 * power, vz: Math.sin(a) * sp, s: 0.6 + Math.random() * 0.8 });
      crumbs.setColorAt(parts.indexOf(p), col);
    }
    crumbs.instanceColor.needsUpdate = true;
  }

  // --- Stage build --------------------------------------------------------
  function buildStage(world, stage) {
    scene.remove(stageObjects);
    stageObjects = new THREE.Group();
    scene.add(stageObjects);
    bumperMeshes.length = 0;
    doorMeshes.length = 0;
    lidMeshes.length = 0;
    anim.clear();
    for (const m of [pegMesh, barMesh, glowMesh]) if (m) { scene.remove(m); m.dispose(); }

    const rounds = world.pegs.filter((p) => p.shape === 'round');
    const bars = world.pegs.filter((p) => p.shape === 'bar');
    pegMesh = new THREE.InstancedMesh(pegGeo, pegMat, Math.max(1, rounds.length));
    barMesh = new THREE.InstancedMesh(barGeo, pegMat, Math.max(1, bars.length));
    glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, world.pegs.length);
    for (const m of [pegMesh, barMesh]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
    glowMesh.frustumCulled = false;
    pegMesh.count = rounds.length;
    barMesh.count = bars.length;
    pegMesh.userData.list = rounds;
    barMesh.userData.list = bars;
    for (const p of world.pegs) anim.set(p.id, { scale: 0, pop: 0, flash: 0, appear: 0.25 + p.y / 1400 });
    scene.add(pegMesh, barMesh, glowMesh);

    for (const p of world.pegs) {
      if (!p.shield) continue;
      const lidM = new THREE.Mesh(new THREE.CylinderGeometry(PEG_R * S * 1.25, PEG_R * S * 1.25, 0.05, 24), lidMat);
      lidM.position.set(bx(p.x), 0.14, bz(p.y));
      lidM.castShadow = true;
      lidM.userData.peg = p;
      stageObjects.add(lidM);
      lidMeshes.push(lidM);
    }

    const capTex = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#d43d32'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 38, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d43d32'; g.font = '900 36px "DM Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('POP', 64, 66);
    });
    const capSide = new THREE.MeshStandardMaterial({ color: PALETTE.bumper, metalness: 0.6, roughness: 0.3 });
    const capTop = new THREE.MeshStandardMaterial({ map: capTex, metalness: 0.3, roughness: 0.35 });
    for (const b of world.bumpers) {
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
    baskets.visible = false;
  }

  function pegColor(p, a) {
    const lit = p.state === 'lit';
    const base = p.kind === 'gold' ? (lit ? PALETTE.goldLit : PALETTE.gold)
      : p.kind === 'green' ? (lit ? PALETTE.greenLit : PALETTE.green)
        : lit ? PALETTE.blueLit : PALETTE.blue;
    col.set(base);
    if (a.flash > 0) col.lerp(new THREE.Color(0xffffff), Math.min(1, a.flash * 6));
    return col;
  }

  function updatePegs(world, dt) {
    for (const mesh of [pegMesh, barMesh]) {
      if (!mesh) continue;
      const list = mesh.userData.list;
      list.forEach((p, i) => {
        const a = anim.get(p.id);
        a.appear = Math.max(0, a.appear - dt);
        if (a.appear <= 0 && p.state !== 'popped') a.scale = Math.min(1, a.scale + dt * 5);
        if (p.state === 'popped') a.pop = Math.min(1, a.pop + dt * 7);
        a.flash = Math.max(0, a.flash - dt);
        // Squash punch on hit: 1.0 -> 1.25 -> 1.0 over ~0.16 s.
        const punch = a.flash > 0 ? 1 + Math.sin(Math.min(1, (0.16 - a.flash) / 0.16) * Math.PI) * 0.25 : 1;
        const s = a.scale * (1 - a.pop) * punch;
        tmp.position.set(bx(p.x), p.state === 'lit' ? 0.012 : 0, bz(p.y));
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
      world.pegs.forEach((p, i) => {
        const a = anim.get(p.id);
        const on = p.state === 'lit' ? 1 : 0;
        const s = on * (1 - a.pop) * (1 + a.flash * 3) * (p.kind === 'gold' ? 1.25 : 0.9);
        tmp.position.set(bx(p.x), 0.008, bz(p.y));
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(s, 1, s);
        tmp.updateMatrix();
        glowMesh.setMatrixAt(i, tmp.matrix);
        col.set(p.kind === 'gold' ? 0xffc44a : p.kind === 'green' ? 0x8dff9a : 0x7cc8ff);
        glowMesh.setColorAt(i, col);
      });
      glowMesh.instanceMatrix.needsUpdate = true;
      if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;
    }
    for (const l of lidMeshes) {
      const p = l.userData.peg;
      if (p.hits > 0) {
        l.position.y += dt * 2.2;
        l.rotation.x += dt * 9;
        l.material = l.material === lidMat ? lidMat.clone() : l.material;
        l.material.transparent = true;
        l.material.opacity = Math.max(0, l.material.opacity - dt * 2.5);
        l.visible = l.material.opacity > 0;
      }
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
    updatePegs(world, dt);

    // Launcher follows the aim.
    const a = aim ?? world.aim ?? 0;
    launcher.rotation.y = a;
    launcher.position.y = 0.22 + Math.sin(clock * 3) * 0.01;

    // In the Snack Rush the flippers and inlane guides sink into the tray
    // (the physics already removed them) so the baskets read clearly.
    const sink = world.rush ? 1 : 0;
    rushSink += (sink - rushSink) * Math.min(1, dt * 6);
    for (const side of ['left', 'right']) {
      const f = world.flippers[side];
      flippers[side].rotation.y = -f.angle;
      flippers[side].position.y = (world.flippersDown ? -0.04 : 0) - rushSink * 0.4;
      flippers[side].visible = rushSink < 0.95;
    }
    for (const g of guides) { g.position.y = g.userData.y - rushSink * 0.3; g.visible = rushSink < 0.95; }

    world.balls.forEach((b, i) => {
      const bm = ballMesh(i);
      bm.m.visible = b.alive;
      bm.blob.visible = b.alive;
      bm.m.position.set(bx(b.x), BALL_Y, bz(b.y));
      bm.m.rotation.x += (b.vy * S * dt) / (BALL_R * S);
      bm.m.rotation.z -= (b.vx * S * dt) / (BALL_R * S);
      bm.blob.position.set(bx(b.x) + 0.04, 0.004, bz(b.y) + 0.05);
    });
    for (let i = world.balls.length; i < balls.length; i += 1) { balls[i].m.visible = false; balls[i].blob.visible = false; }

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
      const row = basketLayout(world.time);
      row.forEach((b, i) => basketList[i].position.set(bx((b.x0 + b.x1) / 2), 0, bz(BASKETS.y + 10)));
    } else {
      baskets.visible = false;
    }

    // Crumbs.
    for (let i = 0; i < MAXP; i += 1) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 6 * dt;
        p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
        if (p.y <= 0.02) { p.vx *= 0.8; p.vz *= 0.8; p.vy = Math.abs(p.vy) * 0.3; }
      }
      tmp.position.set(p.x, p.y, p.z);
      tmp.rotation.set(p.life * 7, p.life * 5, 0);
      tmp.scale.setScalar(p.life > 0 ? p.s * Math.min(1, p.life * 3) : 0);
      tmp.updateMatrix();
      crumbs.setMatrixAt(i, tmp.matrix);
    }
    crumbs.instanceMatrix.needsUpdate = true;

    // Camera: base framing, eased zoom toward a point, nudge shake.
    view.shake = Math.max(0, view.shake - dt * 3);
    view.nudge.multiplyScalar(Math.exp(-dt * 10));
    const z = view.zoom;
    camera.position.copy(camBase.pos).lerp(view.zoomAt.clone().add(new THREE.Vector3(0, 3.2, 2.2)), z * 0.55);
    camera.position.x += (Math.random() - 0.5) * view.shake * 0.06 + view.nudge.x * 0.08;
    camera.position.z += view.nudge.y * 0.08;
    const look = camBase.look.clone().lerp(view.zoomAt, z * 0.7);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  return {
    renderer, scene, camera, fit, render, buildStage, screenToBoard, boardToScreen, burst,
    flash(id) { const a = anim.get(id); if (a) a.flash = 0.16; },
    kickBumper(i) { if (bumperMeshes[i]) bumperMeshes[i].userData.kick = 1; },
    shake(v = 1) { view.shake = Math.max(view.shake, v); },
    nudgeCam(dx, dy) { view.nudge.set(dx, dy); },
    zoomTo(x, y, amount) { view.zoomAt.set(bx(x), 0, bz(y)); view.zoom = amount; },
    setZoom(amount) { view.zoom = amount; },
    get zoom() { return view.zoom; },
    flipperTipScreen(side) { const f = FLIPPERS[side]; const t = flipperTip({ ...f, angle: f.restAngle }); return boardToScreen(t.x, t.y); },
  };
}
