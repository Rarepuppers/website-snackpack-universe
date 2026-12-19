#!/usr/bin/env node
// Level generator for the solver-checked campaign. Makes seeded random
// islands, solves each with a generous tray, sets the tray to what the best
// route uses (plus an optional spare), solves again and keeps candidates that
// pass the slot's rules. Prints ready-to-paste level objects.
//   node dev/generate.cjs <slot> [count] [seed]
// Slots are defined below; the picked results live in levels.js.
const TT = require('../engine.js');

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SLOTS = {
  steady:  { w: 7, h: 6, cargo: 'fish',  maxH: 1, hills: 1, rocks: 2, trees: 2, creek: 0, pickups: 0, par: [6, 8], trap: true, need: 'R' },
  twoways: { w: 7, h: 6, cargo: 'fish',  maxH: 1, hills: 1, rocks: 3, trees: 2, creek: 0, pickups: 0, par: [7, 9], trap: true, routes: 2 },
  beehive: { w: 7, h: 6, cargo: 'honey', maxH: 2, hills: 2, rocks: 1, trees: 2, creek: 0, pickups: 0, par: [7, 9], trap: true, need: 'RR' },
  climb:   { w: 7, h: 6, cargo: 'apple', maxH: 1, hills: 1, rocks: 1, trees: 2, creek: 1, pickups: 0, par: [7, 9], trap: false, need: 'RB' },
  lane:    { w: 7, h: 7, cargo: 'fish',  maxH: 1, hills: 1, rocks: 4, trees: 2, creek: 0, pickups: 0, par: [9, 12], trap: true },
  market:  { w: 7, h: 6, cargo: 'fish',  maxH: 1, hills: 1, rocks: 1, trees: 2, creek: 0, pickups: 1, par: [7, 12], trap: true },
  grand:   { w: 8, h: 7, cargo: 'honey', maxH: 2, hills: 2, rocks: 2, trees: 2, creek: 1, pickups: 0, par: [10, 14], trap: true, need: 'RRB' }
};

function makeMap(S, r) {
  const W = S.w, H = S.h, g = [];
  for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '~' : '0'); }
  const inner = () => [1 + Math.floor(r() * (W - 2)), 1 + Math.floor(r() * (H - 2))];
  // Hills: rectangles raised one level, nested for height 2.
  for (let i = 0; i < S.hills; i++) {
    const level = Math.min(S.maxH, i + 1);
    const w = 2 + Math.floor(r() * 3), h = 2 + Math.floor(r() * 2);
    const x0 = 1 + Math.floor(r() * (W - 1 - w)), y0 = 1 + Math.floor(r() * (H - 1 - h));
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (g[y][x] !== '~' && +g[y][x] < level) g[y][x] = String(level);
  }
  if (S.creek) {
    const vertical = r() < 0.5;
    if (vertical) { const x = 2 + Math.floor(r() * (W - 4)); for (let y = 1; y < H - 1; y++) if (r() < 0.85) g[y][x] = '~'; }
    else { const y = 2 + Math.floor(r() * (H - 4)); for (let x = 1; x < W - 1; x++) if (r() < 0.85) g[y][x] = '~'; }
  }
  for (let i = 0; i < S.rocks; i++) { const [x, y] = inner(); if (g[y][x] !== '~') g[y][x] = '#'; }
  for (let i = 0; i < S.trees; i++) { const [x, y] = inner(); if (g[y][x] === '0') g[y][x] = 'T'; else if (g[y][x] === '1') g[y][x] = 't'; }
  return g;
}
function edgeSpot(g, r, avoid) {
  const H = g.length, W = g[0].length;
  for (let tries = 0; tries < 60; tries++) {
    const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
    if (!/[0-3]/.test(g[y][x])) continue;
    if (avoid && Math.abs(avoid.x - x) + Math.abs(avoid.y - y) < 3) continue;
    // Faces a land neighbour; the back side should be water (a siding off the island).
    const dirs = [0, 1, 2, 3].filter(d => {
      const nx = x + TT.DX[d], ny = y + TT.DY[d], bx = x - TT.DX[d], by = y - TT.DY[d];
      return /[0-3]/.test(g[ny][nx]) && g[by][bx] === '~';
    });
    if (dirs.length) return { x, y, dir: dirs[Math.floor(r() * dirs.length)] };
  }
  return null;
}

function candidate(slotName, seed) {
  const S = typeof slotName==='string' ? SLOTS[slotName] : slotName, r = rng(seed);
  const g = makeMap(S, r);
  const st = edgeSpot(g, r); if (!st) return null;
  const dk = edgeSpot(g, r, st); if (!dk) return null;
  const def = {
    id: slotName + '-' + seed, name: slotName, map: g.map(row => row.join('')),
    start: { x: st.x, y: st.y, dir: st.dir }, dock: { x: dk.x, y: dk.y, from: dk.dir },
    cargo: S.cargo, wagons: 2, per: 2, tray: { S: 9, C: 8, R: 3, B: 3 }
  };
  if (S.pickups) {
    const spots = [];
    g.forEach((row, y) => row.forEach((c, x) => { if (/[0-3]/.test(c) && !(x === st.x && y === st.y) && !(x === dk.x && y === dk.y)) spots.push({ x, y }); }));
    def.pickups = [spots[Math.floor(r() * spots.length)]];
    def.need = 2;
  }
  const open = TT.solve(TT.parseLevel(def), { cap: 20000 });
  if (open.capped || open.par == null || !open.best) return null;
  const use = {}; Object.values(open.best).forEach(p => { use[p.p] = (use[p.p] || 0) + 1; });
  if (S.need) for (const ch of S.need) { const n = S.need.split(ch).length - 1; if ((use[ch] || 0) < n) return null; }
  const tray = Object.assign({}, use);
  if (r() < 0.6) { const spare = ['S', 'C'][Math.floor(r() * 2)]; tray[spare] = (tray[spare] || 0) + 1; }
  def.tray = tray;
  const L = TT.parseLevel(def);
  const tight = TT.solve(L);
  if (tight.capped || tight.par == null || tight.par < S.par[0] || tight.par > S.par[1]) return null;
  if (tight.parCount > 2) return null;
  const trap = tight.delivering > tight.intact;
  if (S.trap && !trap) return null;
  if (S.routes && tight.delivering < S.routes) return null;
  def.par = tight.par;
  return { def, stats: tight };
}

module.exports={rng,candidate};
if (require.main===module) {
const slot = process.argv[2], count = +(process.argv[3] || 3), seed0 = +(process.argv[4] || 1);
if (!SLOTS[slot]) { console.error('slots: ' + Object.keys(SLOTS).join(', ')); process.exit(1); }
let got = 0;
for (let s = seed0; s < seed0 + 40000 && got < count; s++) {
  const c = candidate(slot, s);
  if (!c) continue;
  got++;
  const { def, stats } = c;
  console.log(`// seed ${s}: par ${stats.par} (x${stats.parCount}), routes ${stats.routes}, delivering ${stats.delivering}, intact ${stats.intact}`);
  console.log(JSON.stringify(def));
}
if (!got) console.error('no candidate found');
}
