#!/usr/bin/env node
// Exports one level and its par solution as plain JSON for the Blender
// look-dev script (apps/tiny-tracks/art-pipeline in the monorepo), so Blender
// builds exactly the island and track the game plays.
//   node dev/export-lookdev.cjs hh-12 <out.json> [trainS]
const fs = require('fs');
const TT = require('../engine.js');
const LEVELS = require('../levels.js').concat(process.env.TT_LEVELS ?
  JSON.parse(require('fs').readFileSync(process.env.TT_LEVELS,'utf8')) : []);
const [id = 'hh-12', out = 'lookdev.json', trainS = '5.2'] = process.argv.slice(2);
const def = LEVELS.find(l => l.id === id);
if (!def) { console.error('no level ' + id); process.exit(1); }
const L = TT.parseLevel(def);
const best = TT.solve(L).best;
const trace = TT.tracePath(L, best);
const path = TT.buildPath(L, trace);
const r3 = v => Math.round(v * 1000) / 1000;

const cells = [];
for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const c = TT.cell(L, x, y); cells.push({ x, y, t: c.t, h: c.h, deck:c.deck, feature:c.feature }); }
// Track centreline per piece, sampled from the same path the train follows.
const pieces = [];
for (const st of trace.steps) {
  if (st.kind !== 'piece') continue;
  const pts = path.pts.filter(p => Math.abs(p.x - st.x) <= 0.5001 && Math.abs(p.z - st.y) <= 0.5001);
  pieces.push({ x: st.x, y: st.y, p: st.p, r: st.r, water: TT.cell(L, st.x, st.y).t === 'water', pts: pts.map(p => [r3(p.x), r3(p.y), r3(p.z)]) });
}
const train = [];
for (let i = 0; i <= L.wagons; i++) {
  const p = TT.sampleAt(path, +trainS - i * TT.PHYS.gap);
  train.push({ kind: i ? 'wagon' : 'engine', x: r3(p.x), y: r3(p.y), z: r3(p.z), heading: r3(p.heading), pitch: r3(Math.atan(p.slope)) });
}
const data = {
  id, name: def.name, w: L.w, h: L.h, hstep: TT.HSTEP, cargo: L.cargo,
  spans:def.spans, tunnels:def.tunnels, fixtures:def.fixtures, locked:def.locked,
  piers: require('./harbour.json')[id], start: L.start, dock: L.dock, pickups: L.pickups, cells, pieces, train
};
fs.writeFileSync(out, JSON.stringify(data, null, 1));
console.log(`wrote ${out}: ${pieces.length} pieces, ${cells.length} cells`);
