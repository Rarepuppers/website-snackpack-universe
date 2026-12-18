#!/usr/bin/env node
// Learner bot: a player who lays track sensibly but without thinking ahead.
// From the station it keeps adding a random piece that connects to the open
// end (any tray piece and rotation that joins at the right height), until it
// reaches the dock or runs out of moves. Then it pulls the lever.
//
//   node dev/learner.cjs [tries=2000] [seed=1]
//
// Reports, per level, how often the bot reaches the dock, delivers enough
// cargo (1 star), gets every crate home (2 stars) and does it at par (3 stars).
// Gate: late levels (9 to 12) should rarely give the bot every crate. A level
// fails if its all-crates rate is above LIMIT for its place in the curve.
// Exits 1 on any failure.
const TT = require('../engine.js');
const LEVELS = require('../levels.js');

const tries = +(process.argv[2] || 2000);
let seed = +(process.argv[3] || 1) >>> 0;
function rand() { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

// Allowed all-crates rate by level number: early levels teach, so luck is fine.
function limit(n) { return n <= 4 ? 1 : n <= 8 ? 0.5 : 0.25; }

function attempt(L) {
  const tray = {}; TT.ORDER.forEach(p => { tray[p] = L.tray[p] || 0; });
  const layout = {}, seen = {};
  const s = L.start; seen[TT.key(s.x, s.y)] = 1;
  let x = s.x + TT.DX[s.dir], y = s.y + TT.DY[s.dir], entry = TT.opp(s.dir), height = TT.cell(L, s.x, s.y).h;
  for (let guard = 0; guard < 200; guard++) {
    const c = TT.cell(L, x, y);
    if (!c || seen[TT.key(x, y)] || TT.isDock(L, x, y)) break;
    const lk = L.locked[TT.key(x, y)];
    const opts = [];
    if (lk) opts.push({ p: lk.p, r: lk.r, locked: true });
    else TT.ORDER.forEach(p => {
      if (!tray[p] || TT.PIECES[p].on !== c.t) return;
      TT.PIECES[p].rots.forEach((rot, r) => opts.push({ p, r }));
    });
    const fits = opts.map(o => {
      const rot = TT.PIECES[o.p].rots[o.r];
      if (rot[0] === entry && c.h + rot[1] === height) return { o, other: rot[2], hOut: c.h + rot[3] };
      if (rot[2] === entry && c.h + rot[3] === height) return { o, other: rot[0], hOut: c.h + rot[1] };
      return null;
    }).filter(Boolean);
    if (!fits.length) break;
    const f = fits[Math.floor(rand() * fits.length)];
    if (!f.o.locked) { tray[f.o.p]--; layout[TT.key(x, y)] = { p: f.o.p, r: f.o.r }; }
    seen[TT.key(x, y)] = 1;
    x += TT.DX[f.other]; y += TT.DY[f.other]; entry = TT.opp(f.other); height = f.hOut;
  }
  return TT.simulate(L, layout);
}

let failed = 0;
const pct = v => (100 * v / tries).toFixed(1).padStart(5) + '%';
console.log(`learner bot, ${tries} tries per level\n`);
console.log('level  name                    dock    1 star  all crates  3 stars  limit');
LEVELS.forEach((def, i) => {
  const L = TT.parseLevel(def);
  let dock = 0, one = 0, all = 0, three = 0;
  for (let t = 0; t < tries; t++) {
    const r = attempt(L);
    if (r.ok) dock++;
    if (r.stars && r.stars.delivered) one++;
    if (r.stars && r.stars.intact) all++;
    if (r.stars && r.stars.count === 3) three++;
  }
  const lim = limit(i + 1), bad = all / tries > lim;
  if (bad) failed++;
  console.log(`${def.id.padEnd(6)} ${def.name.padEnd(22)} ${pct(dock)}  ${pct(one)}  ${pct(all)}     ${pct(three)}  ${(lim * 100).toFixed(0).padStart(3)}%${bad ? '  TOO EASY' : ''}`);
});
console.log(failed ? `\n${failed} level(s) too easy for a random player` : '\nall levels pass the learner check');
process.exit(failed ? 1 : 0);
