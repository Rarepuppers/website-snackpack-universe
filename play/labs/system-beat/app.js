// System Beat phase 0: feel prototype. One song, tap + hold, judging, calibration, restart, glow look.
import * as THREE from './vendor/three.module.min.js';

const E = window.SBEngine;
const P = window.SBPhoneTest;
const G = window.SBProgress;
const Q = new URLSearchParams(location.search);
// Songs come from songs/index.json. Drafts show in the picker only with ?drafts or by direct link.
const SONGS = (await (await fetch('songs/index.json', { cache: 'no-cache' })).json()).songs;
const SONG = SONGS.find(s => s.id === Q.get('song')) || SONGS.find(s => s.status === 'live');
const CHART = SONG.id === 'lab' ? window.SB_CHART : E.prepareChart(await (await fetch(SONG.chart, { cache: 'no-cache' })).json());
const BOT = Q.has('bot');
const SHOW_FPS = Q.has('fps');
const SPB = 60 / CHART.bpm;
const SPEED = CHART.speed;
const $ = id => document.getElementById(id);

// ---------- saved settings ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('sp_systembeat_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sp_systembeat_' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
// Every audio route has its own delay, so each keeps its own offset.
let route = store.get('route', null);
let reduced = store.get('reduced', matchMedia('(prefers-reduced-motion: reduce)').matches);
// What the player has earned. A save from a newer version is left alone.
const loaded = store.get('progress', null);
let { save: progress, newer } = loaded ? G.load(loaded) : { save: G.fromLab(store.get('best', {})), newer: false };
let calibMs = store.get('offsets', {})[route] ?? store.get('offset_ms', 0);
function saveOffset(ms) {
  calibMs = ms; store.set('offset_ms', ms);
  if (route) store.set('offsets', { ...store.get('offsets', {}), [route]: ms });
}
let mode = store.get('mode', 'story');
let rate = store.get('rate', 1);
const calibS = () => calibMs / 1000;
const checkpoints = E.checkpoints(CHART);
let fromBeat = 0; // practice checkpoint

// ---------- audio ----------
let ctx = null, song = null, src = null, songGain = null;
let startCtx = 0, startOffset = 0;

function ensureCtx() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    ctx.onstatechange = () => { if (ctx.state !== 'running' && state === 'play') pause(); }; // a phone call or Siri
    const b = ctx.createBuffer(1, 1, 22050); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start();
  }
  return ctx.state === 'running' ? Promise.resolve() : ctx.resume();
}
// Context time that is reaching the speakers at performance time `perf`.
function heardCtxTime(perf) {
  if (ctx.getOutputTimestamp) {
    const o = ctx.getOutputTimestamp();
    if (o && o.contextTime > 0 && o.performanceTime > 0) return o.contextTime + (perf - o.performanceTime) / 1000;
  }
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) + (perf - performance.now()) / 1000;
}
function startSong(offset) {
  stopSong(0);
  src = ctx.createBufferSource(); src.buffer = song; src.playbackRate.value = rate;
  songGain = ctx.createGain(); src.connect(songGain).connect(ctx.destination);
  const when = ctx.currentTime + 0.1;
  if (offset >= 0) src.start(when, offset); else src.start(when - offset / rate, 0);
  startCtx = when; startOffset = offset; clock.valid = false;
}
function stopSong(fade = 0.08) {
  if (!src) return;
  const now = ctx.currentTime;
  try { songGain.gain.setTargetAtTime(0, now, Math.max(0.001, fade / 3)); src.stop(now + fade + 0.05); } catch { /* already stopped */ }
  src = null;
}

// Smoothed song clock: output timestamps jitter, the picture must not.
const clock = { perf: 0, song: 0, valid: false };
function rawSongTime(perf) { return (heardCtxTime(perf) - startCtx) * rate + startOffset; }
function tickClock(perf) {
  const raw = rawSongTime(perf);
  if (!clock.valid) { Object.assign(clock, { perf, song: raw, valid: true }); return raw; }
  const pred = clock.song + (perf - clock.perf) / 1000 * rate;
  const err = raw - pred;
  clock.song = Math.abs(err) > 0.05 ? raw : pred + err * 0.08;
  clock.perf = perf;
  return clock.song;
}
function songTimeAt(ts) {
  const now = performance.now();
  if (!(ts > now - 500 && ts < now + 50)) ts = now;
  return clock.valid ? clock.song + (ts - clock.perf) / 1000 * rate : rawSongTime(ts);
}

// ---------- level geometry ----------
const events = E.buildEvents(CHART);
const segs = E.buildPath(events, SPEED, { motion: CHART.events });
const tiles = E.buildTiles(segs, SPEED);
const LAST = events[events.length - 1];
const lastBeat = LAST.beat;
const posAt = b => E.posAt(segs, SPEED, b);

// ---------- three ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, Q.get('q') === 'low' ? 1 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const BG = new THREE.Color(0x04060e);
scene.background = BG.clone();
scene.fog = new THREE.FogExp2(0x070b1c, 0.0115);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
scene.add(new THREE.HemisphereLight(0x5577ff, 0x050814, 0.9));

let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function rails(g, w, h, rgb, strong = 1) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  const c = a => `rgba(${rgb},${a})`;
  gr.addColorStop(0, c(strong)); gr.addColorStop(0.07, c(0.6 * strong)); gr.addColorStop(0.2, c(0));
  gr.addColorStop(0.8, c(0)); gr.addColorStop(0.93, c(0.6 * strong)); gr.addColorStop(1, c(strong));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function grid(g, w, h, a) {
  g.strokeStyle = `rgba(79,216,255,${a})`; g.lineWidth = 1;
  for (let i = 16; i < w; i += 16) { g.beginPath(); g.moveTo(i + .5, 0); g.lineTo(i + .5, h); g.stroke(); g.beginPath(); g.moveTo(0, i + .5); g.lineTo(w, i + .5); g.stroke(); }
}
const texTile = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#0a1532'; g.fillRect(0, 0, w, h); grid(g, w, h, 0.13); rails(g, w, h, '110,225,255'); });
const texHold = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#140a2c'; g.fillRect(0, 0, w, h); rails(g, w, h, '200,130,255');
  const b = g.createLinearGradient(0, h * 0.3, 0, h * 0.7);
  b.addColorStop(0, 'rgba(192,123,255,0)'); b.addColorStop(0.5, 'rgba(255,170,240,.95)'); b.addColorStop(1, 'rgba(192,123,255,0)');
  g.fillStyle = b; g.fillRect(0, h * 0.3, w, h * 0.4);
});
const texCorner = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#10204a'; g.fillRect(0, 0, w, h); grid(g, w, h, 0.18);
  g.strokeStyle = '#a8efff'; g.lineWidth = 7; g.shadowColor = '#4fd8ff'; g.shadowBlur = 14; g.strokeRect(5, 5, w - 10, h - 10);
  g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(44, 34); g.lineTo(78, 64); g.lineTo(44, 94); g.stroke(); // chevron to +u = the new direction
});
// Each kind of corner has its own mark, so none of them relies on colour.
function texMark(frame, glow, mark) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#10204a'; g.fillRect(0, 0, w, h); grid(g, w, h, 0.18);
    g.strokeStyle = frame; g.lineWidth = 7; g.shadowColor = glow; g.shadowBlur = 14; g.strokeRect(5, 5, w - 10, h - 10);
    g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round'; mark(g);
  });
}
const lines = (...paths) => g => { for (const p of paths) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
const texHoldStart = texMark('#e0b8ff', '#c07bff', lines([[34, 64], [96, 64]], [[34, 42], [34, 86]], [[96, 42], [96, 86]])); // a bar to hold across
const texRelease = texMark('#e0b8ff', '#c07bff', g => { g.beginPath(); g.arc(64, 64, 26, 0, Math.PI * 2); g.stroke(); }); // open ring: let go
const texShift = texMark('#7ff5ff', '#46f0ff', lines([[30, 34], [58, 64], [30, 94]], [[66, 34], [94, 64], [66, 94]])); // double chevron: jump lanes
const texRewind = texMark('#ffe2a0', '#ffcf6a', lines([[28, 34], [28, 94]], [[44, 34], [68, 64], [44, 94]], [[74, 34], [98, 64], [74, 94]])); // bar and double chevron, pointing back
const texLanding = texMark('#ffffff', '#ffffff', lines([[64, 40], [64, 88]], [[40, 64], [88, 64]])); // cross: come down here
const texStart = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#10204a'; g.fillRect(0, 0, w, h); grid(g, w, h, 0.2);
  g.strokeStyle = '#a8efff'; g.lineWidth = 6; g.shadowColor = '#4fd8ff'; g.shadowBlur = 14; g.strokeRect(5, 5, w - 10, h - 10);
});
const texHalo = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});

const tileGeo = new THREE.BoxGeometry(1, 0.35, 1);
const sideMat = new THREE.MeshLambertMaterial({ color: 0x0d1c40, emissive: 0x050c22 });
const topMat = map => new THREE.MeshBasicMaterial({ map });
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const dummy = new THREE.Object3D();
const tmpC = new THREE.Color();

function lowerBound(items, beat) {
  let lo = 0, hi = items.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].beat < beat) lo = m + 1; else hi = m; }
  return lo;
}
const easeOutBack = k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;

function makeLayer(items, map, baseFn = () => new THREE.Color(1, 1, 1)) {
  const mesh = new THREE.InstancedMesh(tileGeo, [sideMat, sideMat, topMat(map), sideMat, sideMat, sideMat], Math.max(1, items.length));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const L = { mesh, items, lo: 0, hi: -1, init: items.map(baseFn), base: [], flashes: new Map(), dirty: false };
  resetLayer(L);
  if (!items.length) mesh.count = 0;
  scene.add(mesh);
  return L;
}
function resetLayer(L) {
  L.base = L.init.map(c => c.clone()); L.flashes.clear(); L.lo = 0; L.hi = -1;
  L.items.forEach((_, i) => { L.mesh.setMatrixAt(i, HIDDEN); L.mesh.setColorAt(i, L.base[i]); });
  L.mesh.instanceMatrix.needsUpdate = true; if (L.mesh.instanceColor) L.mesh.instanceColor.needsUpdate = true;
}
let rewindK = 0; // eases to 1 while the path runs backwards
function updateLayer(L, beat, pulse, now) {
  if (!L.items.length) return;
  const lo = lowerBound(L.items, beat - 11), hi = lowerBound(L.items, beat + 7.5) - 1;
  for (let i = L.lo; i <= L.hi; i++) if (i < lo || i > hi) L.mesh.setMatrixAt(i, HIDDEN);
  for (let i = lo; i <= hi; i++) {
    const it = L.items[i], a = it.beat - beat;
    let y = -0.175, s = 1;
    if (a > 4) { const k = Math.min(1, (7.5 - a) / 3.5); y -= (1 - easeOutBack(k)) * 6; s = 0.35 + 0.65 * k; }
    else if (a < -1.5) { const k = -1.5 - a; y -= k * k * 0.45; }
    if (a < 0 && it.sign !== -1) y -= rewindK * 7; // clear the old road from under a rewind
    if (Math.abs(a) < 6) y += pulse * 0.14 * (1 - Math.abs(a) / 6);
    dummy.position.set(it.x, y + (it.y || 0), it.z);
    dummy.rotation.set(0, (it.dir === 1 ? 0 : Math.PI / 2) + (it.sign < 0 ? Math.PI : 0), 0);
    dummy.scale.set(it.len || 1, 1, s);
    dummy.updateMatrix();
    L.mesh.setMatrixAt(i, dummy.matrix);
  }
  L.lo = lo; L.hi = hi;
  L.mesh.instanceMatrix.needsUpdate = true;
  for (const [i, f] of L.flashes) {
    const k = (now - f.t0) / f.dur;
    if (k >= 1) { L.mesh.setColorAt(i, L.base[i]); L.flashes.delete(i); }
    else { tmpC.copy(f.c).lerp(L.base[i], k * k); L.mesh.setColorAt(i, tmpC); }
    L.dirty = true;
  }
  if (L.dirty && L.mesh.instanceColor) { L.mesh.instanceColor.needsUpdate = true; L.dirty = false; }
}
function flash(L, i, color, now, keep) {
  if (keep) L.base[i].copy(new THREE.Color(1, 1, 1).lerp(color, keep));
  L.flashes.set(i, { c: color.clone().multiplyScalar(2.4), t0: now, dur: 380 });
}

const tileLayer = makeLayer(tiles.filter(t => !t.hold), texTile);
const holdLayer = makeLayer(tiles.filter(t => t.hold), texHold);
const cornerKind = e => e.rule || (e.kind === 'release' ? 'release' : e.hold ? 'hold' : 'tap');
const CORNER_TEX = { tap: texCorner, hold: texHoldStart, release: texRelease, shift: texShift, rewind: texRewind };
const corners = Object.entries(CORNER_TEX).map(([kind, tex]) => makeLayer(
  events.filter(e => cornerKind(e) === kind).map(e => ({ x: e.x, y: e.y, z: e.z, beat: e.beat, dir: e.dirOut, sign: e.outSign, len: 1, i: e.i })), tex));
// A rewind lands on the corner it left, so landings sit a hair lower to avoid flicker.
const landingLayer = makeLayer(E.buildLandings(segs).map(l => ({ ...l, y: l.y - 0.02, len: 1 })), texLanding);
const LAYERS = [tileLayer, holdLayer, ...corners, landingLayer];
const cornerAt = [];
for (const L of corners) L.items.forEach((it, k) => { cornerAt[it.i] = [L, k]; });
const startPad = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat(texStart), sideMat, sideMat, sideMat]);
startPad.position.set(0, -0.175, 0); scene.add(startPad);

// Approach rings on the next corners.
const rings = Array.from({ length: 3 }, () => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.7, 48), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m;
});

// Hunter Core.
const core = new THREE.Group();
const coreBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 3), new THREE.MeshStandardMaterial({ color: 0x0a2a4a, emissive: 0x9feaff, emissiveIntensity: 1.6, roughness: 0.3 }));
const coreCage = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, wireframe: true, transparent: true, opacity: 0.8 }));
const coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, color: 0x4fd8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
coreHalo.scale.setScalar(2.4);
const coreLight = new THREE.PointLight(0x4fd8ff, 18, 9, 2);
core.add(coreBall, coreCage, coreHalo, coreLight); scene.add(core);

// Night city far below, a holo grid, stars and a moon.
const cityTex = canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = '#060b1a'; g.fillRect(0, 0, w, h);
  for (let y = 6; y < h - 4; y += 8) for (let x = 4; x < w - 4; x += 8) {
    const r = rand(); if (r > 0.38) continue;
    g.globalAlpha = 0.45 + rand() * 0.55; g.fillStyle = r < 0.06 ? '#ff7ad9' : r < 0.18 ? '#4fd8ff' : '#ffdcae'; g.fillRect(x, y, 4, 5);
  }
});
const cityMat = new THREE.MeshBasicMaterial({ map: cityTex, color: 0x9aa8d8 });
const CITY_N = 260;
const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMat, CITY_N);
{
  const perp = new THREE.Vector3(1, 0, 1).normalize();
  for (let i = 0; i < CITY_N; i++) {
    const p = posAt(rand() * (lastBeat + 16) - 8);
    const side = rand() < 0.5 ? -1 : 1, off = 24 + rand() * 95;
    const w = 5 + rand() * 9, h = 12 + rand() * 40, top = -34 - rand() * 22;
    dummy.position.set(p.x + perp.x * off * side + (rand() - 0.5) * 10, top - h / 2, p.z + perp.z * off * side + (rand() - 0.5) * 10);
    dummy.rotation.set(0, rand() * 0.3, 0); dummy.scale.set(w, h, w); dummy.updateMatrix(); city.setMatrixAt(i, dummy.matrix);
  }
}
scene.add(city);
const holoGrid = new THREE.GridHelper(1200, 150, 0x2f86ff, 0x0f3478);
holoGrid.material.transparent = true; holoGrid.material.opacity = 0.3; holoGrid.position.y = -44; scene.add(holoGrid);
const sky = new THREE.Group();
{
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rand() * Math.PI * 2, v = rand() * 0.9 + 0.05, r = 300;
    pos[i * 3] = Math.cos(u) * Math.sin(Math.acos(v)) * r; pos[i * 3 + 1] = v * r * 0.8 + 10; pos[i * 3 + 2] = Math.sin(u) * Math.sin(Math.acos(v)) * r;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sky.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xa8dcff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, color: 0xbfe9ff, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  moon.scale.setScalar(90); moon.position.set(190, 95, -190); sky.add(moon);
}
scene.add(sky);

// The Gate at the last corner.
const gateTex = canvasTex(256, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,60,110,.15)'); r.addColorStop(0.75, 'rgba(160,40,255,.35)'); r.addColorStop(0.92, 'rgba(255,90,140,.95)'); r.addColorStop(1, 'rgba(255,90,140,0)');
  g.fillStyle = r; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,150,200,.45)'; g.lineWidth = 2;
  for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) {
    const cx = x * 34 + (y % 2 ? 17 : 0), cy = y * 30;
    if ((cx - w / 2) ** 2 + (cy - h / 2) ** 2 > (w * 0.44) ** 2) continue;
    g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); } g.closePath(); g.stroke();
  }
  g.fillStyle = '#ffe1ee'; g.font = 'bold 30px DM Sans, sans-serif'; g.textAlign = 'center'; g.shadowColor = '#ff4d6d'; g.shadowBlur = 12;
  g.fillText('GATE', w / 2, h / 2 + 10);
});
const gate = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: gateTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
gate.position.set(LAST.x, 1.7, LAST.z);
gate.rotation.y = LAST.dirIn === 1 ? Math.PI / 2 : 0;
scene.add(gate);

// One additive point cloud for trail, bursts and shards.
const P_MAX = 900;
const pPos = new Float32Array(P_MAX * 3), pCol = new Float32Array(P_MAX * 3), pSize = new Float32Array(P_MAX);
const pVel = new Float32Array(P_MAX * 3), pLife = new Float32Array(P_MAX), pMax = new Float32Array(P_MAX), pBase = new Float32Array(P_MAX), pGrav = new Float32Array(P_MAX), pRGB = new Float32Array(P_MAX * 3);
let pNext = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('pcol', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('psize', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { scale: { value: 400 } },
  vertexShader: 'attribute float psize; attribute vec3 pcol; varying vec3 vC; uniform float scale; void main(){ vC=pcol; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=psize*scale/-mv.z; gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); gl_FragColor=vec4(vC*a*a,1.); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
function spawn(x, y, z, vx, vy, vz, c, size, life, grav = 0) {
  const i = pNext; pNext = (pNext + 1) % P_MAX;
  pPos.set([x, y, z], i * 3); pVel.set([vx, vy, vz], i * 3); pRGB.set([c.r, c.g, c.b], i * 3);
  pLife[i] = life; pMax[i] = life; pBase[i] = size; pGrav[i] = grav;
}
function burst(x, z, c, n, speed = 4, y = 0) {
  for (let k = 0; k < n; k++) {
    const a = rand() * Math.PI * 2, s = speed * (0.4 + rand() * 0.8);
    spawn(x, 0.3 + y, z, Math.cos(a) * s, 1.5 + rand() * 3, Math.sin(a) * s, c, 0.35 + rand() * 0.3, 0.45 + rand() * 0.35, -9);
  }
}
function updateParticles(dt) {
  for (let i = 0; i < P_MAX; i++) {
    if (pLife[i] <= 0) { pSize[i] = 0; continue; }
    pLife[i] -= dt;
    const k = Math.max(0, pLife[i] / pMax[i]);
    pVel[i * 3 + 1] += pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pSize[i] = pBase[i] * (0.3 + 0.7 * k);
    pCol[i * 3] = pRGB[i * 3] * k; pCol[i * 3 + 1] = pRGB[i * 3 + 1] * k; pCol[i * 3 + 2] = pRGB[i * 3 + 2] * k;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.pcol.needsUpdate = true; pGeo.attributes.psize.needsUpdate = true;
}

const COL = {
  perfect: new THREE.Color(1, 0.8, 0.3), great: new THREE.Color(0.3, 0.85, 1), early: new THREE.Color(0.85, 0.9, 1),
  late: new THREE.Color(0.85, 0.9, 1), miss: new THREE.Color(1, 0.2, 0.3), violet: new THREE.Color(0.75, 0.45, 1), cyan: new THREE.Color(0.31, 0.85, 1),
  white: new THREE.Color(1, 1, 1), red: new THREE.Color(1, 0.3, 0.45),
};

// ---------- camera ----------
const FWD = new THREE.Vector3(1, 0, -1).normalize();
const camPos = new THREE.Vector3(-9, 9, 9), camLook = new THREE.Vector3();
let shake = 0, viewK = 0;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 64 : 48; camera.updateProjectionMatrix();
  pMat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
addEventListener('resize', resize); resize();

// ---------- game state ----------
let state = 'loading'; // loading | title | phone | settings | calib | play | paused | failed | tbc | results
let run = null, runAccess = 'owned', gateBroken = false, gateBeat = null, pausedAt = 0, botI = 0, fxI = 0;
const inputs = new Set(); // fingers and keys that are down
let holder = null;        // the one gripping the current hold
const hud = $('hud');

function show(id) { for (const s of ['title', 'calib', 'paused', 'failed', 'results', 'tbc', 'phone', 'settings']) $(s).hidden = s !== id; }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200); }

function renderHp() {
  const s = run.state;
  $('hp').innerHTML = mode === 'practice' ? '' : Array.from({ length: s.maxHp }, (_, i) => `<i class="${i < s.hp ? 'on' : 'lost'}"></i>`).join('');
}
function resetLevel() {
  for (const L of LAYERS) resetLayer(L);
  gate.visible = true; gate.material.opacity = 0; gateBroken = false; gateBeat = null;
  core.visible = true; coreBall.scale.setScalar(1);
  pLife.fill(0);
}
async function startRun() {
  await ensureCtx();
  const practice = mode === 'practice', from = practice ? fromBeat : 0;
  run = E.createRun(CHART, { hunter: mode === 'hunter', practice, from });
  runAccess = G.access(SONG.id, progress, { full: true, ids: SONGS.map(s => s.id) }); // the lab opens every song
  botI = 0; inputs.clear(); holder = null;
  fxI = CHART.events.findIndex(e => e.beat >= from);
  resetLevel();
  show(null); hud.hidden = false;
  $('mode-chip').textContent = ({ story: 'Story', hunter: 'Hunter', practice: 'Practice' })[mode] + (rate !== 1 ? ' · 125%' : '');
  $('score').textContent = '0'; $('combo').innerHTML = ''; renderHp();
  state = 'play';
  // Two beats of run-up before the music, or a bar of it before a checkpoint.
  startSong(from ? E.beatTime(CHART, from - CHART.beatsPerBar) : -2 * SPB);
}
function pause() {
  if (state !== 'play') return;
  pausedAt = clock.song; stopSong(0.05); state = 'paused'; inputs.clear(); holder = null; show('paused');
  run.rewind(pausedAt - calibS() * rate);
}
async function resume() {
  await ensureCtx();
  if (state !== 'paused') return;
  show(null); state = 'play';
  startSong(Math.max(-2 * SPB, pausedAt - 2 * SPB)); // rewind two beats so the player can find the pulse
}
function quit() { stopSong(); hud.hidden = true; state = 'title'; showTitle(); }
function fail() {
  state = 'failed'; stopSong(0.6);
  const p = posAt(clock.song / SPB);
  burst(p.x, p.z, COL.red, 60, 6);
  if (!reduced) shake = 0.5;
  $('fail-text').textContent = mode === 'hunter' ? 'Hunter mode: one miss ends the run.' : 'Your HP reached zero.';
  logRun(true);
  setTimeout(() => { if (state === 'failed') show('failed'); }, 700);
}
function breakGate() {
  gateBroken = true; gateBeat = lastBeat; gate.visible = false;
  const n = new THREE.Vector3(...(LAST.dirIn === 1 ? [1, 0, 0] : [0, 0, -1]));
  for (let k = 0; k < 280; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 2.8;
    const off = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), gate.rotation.y);
    const c = [COL.red, COL.violet, COL.white][k % 3];
    spawn(LAST.x + off.x, 1.7 + off.y, LAST.z + off.z, n.x * (5 + rand() * 12) + (rand() - 0.5) * 7, (rand() - 0.3) * 7, n.z * (5 + rand() * 12) + (rand() - 0.5) * 7, c, 0.4 + rand() * 0.5, 1 + rand() * 1.2, -5);
  }
  const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; if (!reduced) { f.classList.add('go'); shake = 0.7; }
}
// The chart's own cues. The Gate breaks on the downbeat even while its last note can still be hit.
function playFx(beat) {
  for (; fxI >= 0 && fxI < CHART.events.length && CHART.events[fxI].beat <= beat; fxI++) {
    const { fx } = CHART.events[fxI];
    if (fx === 'gateBreak') breakGate();
    else if (!reduced && (fx === 'drop' || fx === 'accent')) shake = Math.max(shake, fx === 'drop' ? 0.45 : 0.15);
  }
}
function finish() {
  state = 'tbc'; hud.hidden = true; show('tbc');
  logRun(false);
  const go = () => { if (state === 'tbc') { state = 'results'; showResults(); } };
  $('tbc').onclick = go; setTimeout(go, 1800);
}

// ---------- feedback ----------
function showJudge(g) {
  const j = $('judge');
  j.className = 'judge'; void j.offsetWidth;
  j.className = 'judge show ' + g; j.textContent = g === 'miss' ? 'Miss' : g;
}
function processFeed(now) {
  for (const f of run.drain()) {
    const e = events[f.e.i]; // the run has its own event list; geometry lives on the shared one
    if (f.silent) { flash(...cornerAt[e.i], COL.miss, now, 0.5); continue; }
    showJudge(f.grade);
    flash(...cornerAt[e.i], COL[f.grade], now, f.grade === 'miss' ? 0.6 : 0.35);
    if (f.grade === 'miss') { renderHp(); if (!reduced) shake = Math.max(shake, 0.25); }
    else burst(e.x, e.z, f.grade === 'perfect' ? COL.perfect : e.kind === 'release' ? COL.violet : COL.great, f.grade === 'perfect' ? 16 : 9, 4, e.y);
    if (navigator.vibrate && f.grade === 'perfect' && store.get('haptics', false)) navigator.vibrate(6);
  }
  const s = run.state;
  $('score').textContent = Math.round(s.score).toLocaleString();
  $('combo').innerHTML = s.combo >= 5 ? `${s.combo}<small>COMBO</small>` : '';
  $('hold-hint').hidden = !run.holding();
}

// ---------- input ----------
function isUi(t) { return t && t.closest && t.closest('button, input, label, .sys, .tbc'); }
// Any finger can tap, so alternating thumbs may overlap. A hold ends when the finger that grips it lifts.
function down(ts, key) {
  inputs.add(key);
  if (state !== 'play') return;
  const was = run.holding();
  run.press(songTimeAt(ts) - calibS() * rate);
  if (run.holding() && (!was || holder === null)) holder = key;
}
function up(ts, key) {
  if (!inputs.delete(key) || state !== 'play' || key !== holder) return;
  holder = null;
  run.release(songTimeAt(ts) - calibS() * rate);
}
addEventListener('pointerdown', ev => {
  if (state === 'calib') { calibTap(ev.timeStamp, ev); return; }
  if (isUi(ev.target)) return;
  ev.preventDefault();
  down(ev.timeStamp, ev.pointerId);
}, { passive: false });
const lift = ev => up(ev.timeStamp, ev.pointerId);
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', ev => {
  if (ev.repeat) return;
  if (ev.key === 'Escape' || ev.key === 'p') { state === 'play' ? pause() : state === 'paused' && resume(); return; }
  if (!(ev.code === 'Space' || ev.key === 'j' || ev.key === 'f' || ev.key === 'k' || ev.key === 'd')) return;
  if (state !== 'calib' && state !== 'play') return; // leave Space to the focused button
  ev.preventDefault();
  if (state === 'calib') { calibTap(ev.timeStamp); return; }
  down(ev.timeStamp, ev.code);
});
addEventListener('keyup', ev => up(ev.timeStamp, ev.code));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('contextmenu', e => e.preventDefault());

function botStep(t) {
  const jt = t - calibS() * rate;
  while (botI < run.events.length && jt >= run.events[botI].time) {
    const e = run.events[botI++];
    if (run.results[e.i]) continue;
    e.kind === 'press' ? run.press(e.time) : run.release(e.time);
  }
}

// ---------- frame loop ----------
let lastNow = performance.now(), fpsAcc = 0, fpsN = 0, slowFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastNow) / 1000); lastNow = now;
  let beat;
  if (state === 'play' || state === 'tbc' || state === 'failed') {
    const t = state === 'play' ? tickClock(now) : clock.song + (state === 'tbc' ? (now - clock.perf) / 1000 * rate : 0);
    if (state === 'tbc') { clock.song = t; clock.perf = now; }
    beat = (t - CHART.offsetMs / 1000) / SPB;
    if (state === 'play') {
      if (BOT) botStep(t);
      run.update(t - calibS() * rate);
      processFeed(now);
      $('progress').style.width = `${Math.min(100, Math.max(0, beat / lastBeat * 100))}%`;
      if (run.state.failed) fail();
      else { playFx(beat); if (gateBroken && beat > lastBeat + 3.2) finish(); }
    }
  } else if (state === 'paused') {
    beat = pausedAt / SPB;
  } else {
    beat = ((now / 1000) * 1.1) % 36 - 2; // attract loop behind the title window
  }
  draw(beat, dt, now);
  updateParticles(dt);
  renderer.render(scene, camera);

  fpsAcc += dt; fpsN++;
  if (dt > 0.024) slowFrames++;
  if (fpsAcc >= 1) {
    if (SHOW_FPS) $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps · ${pixelRatio.toFixed(2)}x`;
    if (slowFrames > fpsN * 0.4 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); }
    fpsAcc = 0; fpsN = 0; slowFrames = 0;
  }
}

function draw(beat, dt, now) {
  const bar = Math.floor(Math.max(0, beat) / 4);
  const energy = CHART.sectionAt(bar).energy;
  const frac = ((beat % 1) + 1) % 1;
  const pulse = beat > 0 && beat < lastBeat + 1 ? Math.exp(-frac * 5) * energy : 0;

  // Turn the view round a beat early, so the player sees the road before it reverses.
  const early = posAt(Math.min(beat + 1, lastBeat)).sign < 0, reversing = posAt(Math.min(beat, lastBeat)).sign < 0;
  rewindK += ((reversing ? 1 : 0) - rewindK) * (1 - Math.exp(-dt * 7));
  viewK += ((early ? 1 : 0) - viewK) * (1 - Math.exp(-dt * 5));
  for (const L of LAYERS) updateLayer(L, beat, pulse, now);
  startPad.visible = beat < 9;

  // Core position: on the path, then launched through the Gate.
  let p = posAt(Math.min(beat, lastBeat));
  let cx = p.x, cz = p.z, cy = 0.42 + p.y;
  const over = beat - lastBeat;
  if (over > 0) {
    const d = over * SPEED * (1 + over * 0.9), dir = E.DIRS[LAST.dirOut];
    cx += dir[0] * d; cz += dir[1] * d; cy += over * over * 0.25;
    coreBall.scale.setScalar(Math.max(0.01, 1 - over * 0.2));
  }
  core.position.set(cx, cy + Math.sin(now / 300) * 0.03, cz);
  const holding = run && state === 'play' && run.holding();
  const onHold = p.hold || holding;
  coreHalo.material.color.copy(onHold ? COL.violet : COL.cyan);
  coreCage.material.color.copy(onHold ? COL.violet : COL.cyan);
  coreLight.color.copy(onHold ? COL.violet : COL.cyan);
  coreHalo.scale.setScalar(2.2 + pulse * 0.9 + (holding ? 0.6 : 0));
  coreCage.rotation.y += dt * 2.2; coreCage.rotation.x += dt * 1.3;
  if (state !== 'title' && state !== 'loading' && rand() < 0.9) {
    const c = onHold ? COL.violet : COL.cyan;
    spawn(cx + (rand() - 0.5) * 0.2, cy - 0.05, cz + (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.6, rand() * 0.5, (rand() - 0.5) * 0.6, c, onHold ? 0.7 : 0.45, 0.55);
  }

  // Approach rings: shrink onto the corner, gold inside the Perfect window.
  if (run && state === 'play') {
    let shown = 0;
    for (let i = 0; i < run.events.length && shown < rings.length; i++) {
      const e = events[i];
      if (run.results[i]) continue;
      const a = e.beat - beat;
      if (a > 2.5) break;
      const ring = rings[shown++];
      ring.visible = true;
      ring.position.set(e.x, 0.03 + e.y, e.z);
      ring.scale.setScalar(0.75 + Math.max(0, a) * 1.15);
      ring.material.opacity = Math.min(1, (2.5 - a) / 1.5) * 0.95;
      ring.material.color.copy(Math.abs(a * SPB) <= 0.045 ? COL.perfect : e.kind === 'release' ? COL.violet : COL.cyan);
    }
    for (let k = shown; k < rings.length; k++) rings[k].visible = false;
  } else rings.forEach(r => { r.visible = false; });

  // Gate fades in over the last bars and throbs on the beat.
  if (!gateBroken) {
    const a = lastBeat - beat;
    gate.material.opacity = a < 18 ? Math.min(1, (18 - a) / 8) : 0;
    gate.scale.setScalar(1 + pulse * 0.06);
  }

  // World reacts to the music.
  scene.background.copy(BG).lerp(COL.violet, pulse * 0.05);
  holoGrid.material.opacity = 0.22 + pulse * 0.35;
  cityMat.color.setRGB(0.55 + pulse * 0.35, 0.62 + pulse * 0.35, 0.85 + pulse * 0.3);
  holoGrid.position.x = Math.round(cx / 8) * 8; holoGrid.position.z = Math.round(cz / 8) * 8;

  // Camera: behind and above, looking down the diagonal.
  const fp = over > 0 ? posAt(lastBeat) : p;
  const tx = over > 0 ? fp.x + E.DIRS[LAST.dirOut][0] * Math.min(over, 1.2) * SPEED : cx;
  const tz = over > 0 ? fp.z + E.DIRS[LAST.dirOut][1] * Math.min(over, 1.2) * SPEED : cz;
  const portrait = innerWidth < innerHeight;
  const back = portrait ? 11 : 10, up = portrait ? 12.5 : 8.5, ahead = portrait ? 8.5 : 4.5;
  const lead = viewK * (portrait ? 9 : 6); // slide the view towards a reversed road
  const vx = tx - FWD.x * lead, vz = tz - FWD.z * lead;
  const want = new THREE.Vector3(vx - FWD.x * back, up + viewK * 2, vz - FWD.z * back);
  const k = 1 - Math.exp(-dt * (state === 'play' ? 6 : 3));
  camPos.lerp(want, k);
  camLook.lerp(new THREE.Vector3(vx + FWD.x * ahead, 0, vz + FWD.z * ahead), k);
  camera.position.copy(camPos);
  if (shake > 0.001) { camera.position.x += (rand() - 0.5) * shake; camera.position.y += (rand() - 0.5) * shake; shake *= Math.exp(-dt * 7); }
  camera.lookAt(camLook);
  sky.position.copy(camera.position);
}

// ---------- title, results, log ----------
function saveProgress() { if (!newer) store.set('progress', progress); }
function record(failed) {
  const s = run.state, b = run.badges();
  if (BOT) return null;
  const r = G.record(progress, { song: SONG.id, mode, rate, failed, from: mode === 'practice' ? fromBeat : 0, rank: run.rank(), acc: run.accuracy(),
    score: Math.round(s.score), perfects: s.counts.perfect, access: runAccess, ...b });
  progress = r.save; saveProgress();
  return r.out;
}
function bestKey() { return `${mode}_${rate}`; }
const bestHere = () => ((progress.songs[SONG.id] || {}).best || {})[bestKey()];
function showTitle() {
  show('title');
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  document.querySelectorAll('[data-rate]').forEach(b => b.classList.toggle('on', Number(b.dataset.rate) === rate));
  $('calib-readout').textContent = `${route ? P.ROUTES[route] + ' · ' : ''}Offset ${calibMs > 0 ? '+' : ''}${calibMs} ms`;
  $('from-row').hidden = mode !== 'practice';
  $('from').textContent = fromBeat ? `From bar ${fromBeat / CHART.beatsPerBar + 1}` : 'From the start';
  const best = bestHere();
  $('best').textContent = best ? `Best here: ${best.rank} · ${(best.acc * 100).toFixed(1)}% · ${best.score.toLocaleString()}` : '';
}
function renderSongs() {
  const listed = SONGS.filter(s => s.status === 'live' || Q.has('drafts') || s === SONG);
  $('songs').hidden = listed.length < 2;
  $('songs').replaceChildren(...listed.map(s => {
    const a = document.createElement('a'), u = new URL(location.href), r = progress.songs[s.id] || {};
    u.searchParams.set('song', s.id); a.href = u;
    if (s === SONG) a.setAttribute('aria-current', 'true');
    const name = document.createElement('span'); name.textContent = (s.title || 'Timing test') + (s.status === 'draft' ? ' (draft)' : '');
    const best = document.createElement('b'); best.textContent = [r.allPerfect ? '★' : r.fullCombo ? '◆' : '', G.bestRank(progress, s.id) || '–'].join(' ').trim();
    best.setAttribute('aria-label', `Best rank ${G.bestRank(progress, s.id) || 'none'}${r.allPerfect ? ', All Perfect' : r.fullCombo ? ', Full Combo' : ''}`);
    a.append(name, best); return a;
  }));
}
function timingSummary() {
  const st = E.stats(run.state.offsets.map(d => d / rate * 1000));
  return st;
}
function showResults() {
  show('results');
  const s = run.state, acc = run.accuracy(), rank = run.rank();
  const practice = mode === 'practice', b = run.badges();
  $('rank').textContent = practice ? '–' : rank;
  $('badge').textContent = practice ? 'Practice run, not ranked' : b.allPerfect ? '★ All Perfect' : b.fullCombo ? '◆ Full Combo' : '';
  $('acc').textContent = `${(acc * 100).toFixed(1)}%`;
  $('res-score').textContent = Math.round(s.score).toLocaleString();
  $('res-combo').textContent = s.maxCombo;
  $('counts').innerHTML = ['perfect', 'great', 'early', 'late', 'miss'].map(g => `<li class="${g}"><b>${s.counts[g]}</b>${g}</li>`).join('');
  const st = timingSummary();
  const dir = st.mean > 0 ? 'late' : 'early';
  const where = Math.abs(st.mean) < 5 ? 'right on the beat' : `${Math.abs(st.mean).toFixed(0)} ms ${dir}`;
  $('timing').textContent = st.n ? `Your taps land ${where} on average, spread ±${st.sd.toFixed(0)} ms over ${st.n} taps.` : '';
  const btn = $('apply-offset');
  if (st.n >= 20 && Math.abs(st.mean) >= 15) {
    const shift = Math.round(st.mean / 5) * 5;
    btn.hidden = false; btn.textContent = `Shift calibration by ${shift > 0 ? '+' : ''}${shift} ms`;
    btn.onclick = () => { calibMs = Math.max(-150, Math.min(300, calibMs + shift)); saveOffset(calibMs); btn.hidden = true; toast(`Offset now ${calibMs} ms`); };
  } else btn.hidden = true;
  const got = record(false);
  $('reward').textContent = !got ? '' : [got.newBest && 'New best', got.hunterRank && `Hunter Rank ${got.hunterRank}`, ...got.titles.map(t => `Title: ${t}`)].filter(Boolean).join(' · ');
  renderSongs();
}
function logRun(failed) {
  const s = run.state, st = timingSummary();
  const log = store.get('log', []);
  log.push({
    song: SONG.id, route, skips: s.skips, from: mode === 'practice' ? fromBeat : undefined,
    at: new Date().toISOString(), device: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 90), mode, rate,
    failed, acc: +run.accuracy().toFixed(4), rank: run.rank(), ...s.counts, maxCombo: s.maxCombo,
    meanMs: +st.mean.toFixed(1), sdMs: +st.sd.toFixed(1), taps: st.n, calibMs,
    baseLatencyMs: ctx && ctx.baseLatency ? +(ctx.baseLatency * 1000).toFixed(1) : null,
    outputLatencyMs: ctx && ctx.outputLatency ? +(ctx.outputLatency * 1000).toFixed(1) : null, bot: BOT,
  });
  store.set('log', log.slice(-60));
}
async function copyLog() {
  const text = JSON.stringify({ calibrations: store.get('cals', []), runs: store.get('log', []) }, null, 1);
  try { await navigator.clipboard.writeText(text); toast('Test log copied'); }
  catch { prompt('Copy the test log', text); }
}

// ---------- calibration ----------
const cal = { clicks: [], taps: [], active: false, timers: [] };
function calibTap(ts, ev) {
  if (ev && isUi(ev.target) && ev.target.closest('button, input, label')) return;
  if (!cal.active || !ctx) return;
  cal.taps.push(heardCtxTime(ts));
  const idx = cal.clicks.findIndex(c => Math.abs(heardCtxTime(ts) - c) < 0.3);
  const dots = $('calib-beats').children;
  if (idx >= 0 && dots[idx]) dots[idx].classList.add('tap');
}
async function calibBegin() {
  await ensureCtx();
  cal.timers.forEach(clearTimeout); cal.timers = [];
  const gap = 0.6, t0 = ctx.currentTime + 0.6;
  cal.clicks = Array.from({ length: 12 }, (_, i) => t0 + i * gap);
  cal.taps = []; cal.active = true;
  $('calib-beats').innerHTML = cal.clicks.map((_, i) => `<i class="${i < 4 ? 'listen' : ''}"></i>`).join('');
  $('calib-status').textContent = 'Listen…';
  cal.clicks.forEach((t, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = i % 4 === 0 ? 1760 : 1320; o.type = 'square';
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.08);
    const lat = (ctx.outputLatency || ctx.baseLatency || 0);
    cal.timers.push(setTimeout(() => {
      const d = $('calib-beats').children[i]; if (d) { d.classList.add('on'); setTimeout(() => d.classList.remove('on'), 120); }
      if (i === 4) $('calib-status').textContent = 'Tap along now';
    }, (t - ctx.currentTime + lat) * 1000));
  });
  cal.timers.push(setTimeout(() => {
    cal.active = false;
    const r = E.calibrate(cal.taps.filter(t => t > cal.clicks[3] + 0.3), cal.clicks.slice(4));
    if (!r) { $('calib-status').textContent = 'Not enough taps landed. Try again.'; return; }
    saveOffset(Math.round(r.offset * 1000 / 5) * 5);
    store.set('cals', [...store.get('cals', []), { at: new Date().toISOString(), route, offsetMs: Math.round(r.offset * 1000), sdMs: Math.round(r.sd * 1000), taps: r.n }].slice(-60));
    $('calib-range').value = calibMs; $('calib-ms').textContent = `${calibMs} ms`;
    $('calib-status').textContent = `Offset ${calibMs > 0 ? '+' : ''}${calibMs} ms (spread ±${Math.round(r.sd * 1000)} ms). Saved.`;
  }, (cal.clicks[11] - ctx.currentTime + 0.9) * 1000));
}
// ---------- phone test ----------
function showPhoneTest() {
  state = 'phone'; show('phone');
  document.querySelectorAll('[data-route]').forEach(b => { const on = b.dataset.route === route; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const s = P.summary(store.get('cals', []), store.get('log', []));
  const step = (n, need, label) => `<li class="${n >= need ? 'ok' : ''}">${n >= need ? '✓' : '○'} ${label} ${Math.min(n, need)}/${need}</li>`;
  $('phone-list').innerHTML = s.routes.filter(r => r.name === route || Object.values(r.have).some(Boolean)).map(r => `<li><b>${P.ROUTES[r.name]}${r.done ? ' · done' : ''}</b><ul>
    ${step(r.have.cals, P.NEED.cals, 'Calibrations')}${step(r.have.story, P.NEED.story, 'Story')}${step(r.have.hunter, P.NEED.hunter, 'Hunter')}${step(r.have.overdrive, P.NEED.overdrive, 'Overdrive')}
    ${r.steady === null ? '' : `<li class="${r.steady ? 'ok' : 'warn'}">${r.steady ? '✓ Steady' : '! Uneven'}: within ${Math.round(r.worstMs)} ms of ${Math.round(r.medianMs)} ms${r.steady ? '' : ', calibrate again'}</li>`}</ul></li>`).join('');
  $('phone-status').textContent = !route ? 'Choose what you are listening through.' : s.done ? 'All done. Copy the log and paste it into the chat.' : 'Finish the list on speaker or wired, then again on Bluetooth.';
}

function openCalib() {
  state = 'calib'; show('calib');
  $('calib-range').value = calibMs; $('calib-ms').textContent = `${calibMs} ms`;
  $('calib-beats').innerHTML = ''; $('calib-status').textContent = 'Tap Begin when ready.';
  ensureCtx().then(() => {
    $('latency').textContent = `Device audio latency: base ${(ctx.baseLatency * 1000 || 0).toFixed(0)} ms, output ${(ctx.outputLatency * 1000 || 0).toFixed(0)} ms.`;
  });
}

// ---------- wiring ----------
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; store.set('mode', mode); showTitle(); });
document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { rate = Number(b.dataset.rate); store.set('rate', rate); showTitle(); });
$('start').onclick = startRun;
$('from').onclick = () => { fromBeat = checkpoints[(checkpoints.indexOf(fromBeat) + 1) % checkpoints.length]; showTitle(); };
$('phone-open').onclick = showPhoneTest;
$('phone-done').onclick = () => { state = 'title'; showTitle(); };
$('phone-copy').onclick = copyLog;
document.querySelectorAll('[data-route]').forEach(b => b.onclick = () => {
  route = b.dataset.route; store.set('route', route);
  calibMs = store.get('offsets', {})[route] ?? 0; // a new route starts uncalibrated
  showPhoneTest();
});
$('ep-world').textContent = CHART.world; $('ep-title').textContent = CHART.title;
$('settings-open').onclick = () => { state = 'settings'; show('settings'); $('set-reduced').checked = reduced; $('set-haptics').checked = store.get('haptics', false); $('set-haptics').closest('label').hidden = !navigator.vibrate; };
$('settings-done').onclick = () => { state = 'title'; showTitle(); };
$('set-reduced').onchange = e => { reduced = e.target.checked; store.set('reduced', reduced); };
$('set-haptics').onchange = e => { store.set('haptics', e.target.checked); if (e.target.checked) navigator.vibrate(20); };
$('calib-reset').onclick = () => { saveOffset(0); openCalib(); };
// Headphones plugged in, or a call: stop rather than let the timing slip.
if (navigator.mediaDevices) navigator.mediaDevices.addEventListener?.('devicechange', () => {
  if (state === 'play') pause();
  toast('Audio device changed. Check the route in Phone test, or recalibrate.');
});
$('calib-open').onclick = openCalib;
$('calib-go').onclick = calibBegin;
$('calib-done').onclick = () => { cal.active = false; cal.timers.forEach(clearTimeout); state = 'title'; showTitle(); };
$('calib-range').oninput = e => { saveOffset(Number(e.target.value)); $('calib-ms').textContent = `${calibMs} ms`; };
$('pause').onclick = pause;
$('resume').onclick = resume;
for (const id of ['regress-p', 'regress-f', 'regress-r']) $(id).onclick = startRun;
for (const id of ['quit-p', 'quit-f', 'quit-r']) $(id).onclick = quit;
$('copy-log').onclick = copyLog;
if (SHOW_FPS) $('fps').hidden = false;

renderSongs();
state = 'title'; showTitle();
requestAnimationFrame(frame);
// The track is pre-rendered from music.js by dev/render-song.mjs (rendering live took ~20 s).
fetch(SONG.audio).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
  .then(bytes => new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes))
  .then(buf => {
    song = buf;
    $('start').disabled = false; $('start').textContent = 'Enter the Gate';
    if (BOT && Q.has('autostart')) startRun();
  }).catch(err => { $('start').textContent = 'Track failed to load'; console.error(err); });
window.__sb = { get state() { return state; }, get run() { return run; }, get clock() { return clock; }, get ctx() { return ctx; }, get cal() { return cal; }, seek: sec => startSong(sec) }; // dev hooks
