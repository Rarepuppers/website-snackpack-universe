#!/usr/bin/env node
// Level checker. Runs the solver on every level and prints routes, par and a
// picture of the par solution. Fails (exit 1) when a level is unsolvable,
// when its written par disagrees with the solver, or when it is too loose.
//   node dev/levels.cjs            check all
//   node dev/levels.cjs hh-6 -v    one level with its solution drawn
const TT = require('../engine.js');
const LEVELS = require('../levels.js').concat(process.env.TT_LEVELS ?
  JSON.parse(require('fs').readFileSync(process.env.TT_LEVELS,'utf8')) : []);
const want = process.argv.slice(2).filter(a => !a.startsWith('-'));
const verbose = process.argv.includes('-v');
// --open: ignore the tray (generous pieces) to see what a map needs.
const open = process.argv.includes('--open');

const GLYPH = {
  S: ['│', '─'], B: ['╪', '╪'], C: ['└', '┌', '┐', '┘'], R: ['^', '>', 'v', '<']
};
function draw(L, layout) {
  const rows = [];
  for (let y = 0; y < L.h; y++) {
    let line = '';
    for (let x = 0; x < L.w; x++) {
      const k = x + ',' + y, c = TT.cell(L, x, y), pc = layout && layout[k];
      if (TT.isStart(L, x, y)) line += 'S';
      else if (TT.isDock(L, x, y)) line += 'D';
      else if (pc) line += GLYPH[pc.p][pc.r];
      else if (TT.pickupAt(L, x, y)) line += 'P';
      else if (c.t === 'water') line += '~';
      else if (c.t === 'land') line += c.h ? String(c.h) : '·';
      else line += c.t === 'rock' ? '#' : c.t === 'tree' ? 'T' : 'H';
    }
    rows.push('   ' + line);
  }
  return rows.join('\n');
}

let bad = 0;
for (const def of LEVELS) {
  if (want.length && !want.includes(def.id)) continue;
  const L = TT.parseLevel(open ? Object.assign({}, def, { tray: { S: 9, C: 8, R: 3, B: 3 } }) : def);
  const t0 = Date.now();
  const r = TT.solve(L);
  const ms = Date.now() - t0;
  const problems = [];
  if (r.capped) throw Error(def.id+' search capped');
  if (r.parCount!==1) problems.push('expected one best route');
  if (r.minDeliver < r.par/2) problems.push('shortcut below half par');
  if (r.par == null) problems.push('no route delivers every crate');
  else if (def.par !== r.par) problems.push(`par written ${def.par}, solver ${r.par}`);
  if (r.minDeliver != null && r.par != null && r.minDeliver < r.par) problems.push(`note: ${r.minDeliver} pieces deliver some cargo (star 1 only)`);
  const hard = problems.filter(p => !p.startsWith('note'));
  if (hard.length) bad++;
  console.log(`${def.id.padEnd(6)} ${def.name.padEnd(22)} routes ${String(r.routes).padStart(5)}  deliver ${String(r.delivering).padStart(4)}  intact ${String(r.intact).padStart(4)}  par ${r.par}  (x${r.parCount})  ${ms} ms  ${problems.join('; ')}`);
  if ((verbose || open) && r.best) {
    console.log(draw(L, r.best));
    const use = {}; Object.values(r.best).forEach(p => { use[p.p] = (use[p.p] || 0) + 1; });
    console.log('   uses ' + JSON.stringify(use));
    const run = TT.simulate(L, r.best);
    console.log(`   peak side ${run.peakSide.toFixed(1)} jolt ${run.peakJolt.toFixed(1)}, ${run.time.toFixed(1)} s`);
  }
}
if (bad) { console.error(`${bad} level(s) failed`); process.exit(1); }
