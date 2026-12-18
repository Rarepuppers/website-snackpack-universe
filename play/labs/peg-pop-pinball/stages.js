/**
 * stages.js -- Bakery Hills, stages 1-6 (phase 0 subset of the 12).
 *
 * Stages are plain data built by small deterministic helpers, so the same
 * description can later drive the Blender layout script. Gold and green pegs
 * are chosen by a seeded spread, not by hand, so layouts can be iterated
 * without re-placing targets.
 */

import { mulberry32, PEG_R } from './engine.js';

const MIN_GAP = 40; // peg centre spacing that still lets a 22-unit ball through

function grid(rows, cols, x0, x1, y0, y1, stagger = true) {
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    const y = y0 + ((y1 - y0) * r) / Math.max(1, rows - 1);
    const shift = stagger && r % 2 ? 0.5 : 0;
    const n = shift ? cols - 1 : cols;
    for (let c = 0; c < n; c += 1) {
      const x = x0 + ((x1 - x0) * (c + shift)) / Math.max(1, cols - 1);
      out.push({ x, y });
    }
  }
  return out;
}

function ring(cx, cy, r, n, a0 = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

function arc(cx, cy, r, n, a0, a1) {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, n - 1);
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

function line(x0, y0, x1, y1, n) {
  return Array.from({ length: n }, (_, i) => ({
    x: x0 + ((x1 - x0) * i) / Math.max(1, n - 1),
    y: y0 + ((y1 - y0) * i) / Math.max(1, n - 1),
  }));
}

const inBoard = (p) => p.x > 44 && p.x < 456 && p.y > 120 && p.y < 650;

/** Drop pegs that crowd each other, the bumpers or the walls. */
function tidy(points, avoid = []) {
  const out = [];
  for (const p of points) {
    if (!inBoard(p)) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < MIN_GAP)) continue;
    if (avoid.some((a) => Math.hypot(a.x - p.x, a.y - p.y) < (a.r || 20) + PEG_R + 24)) continue;
    out.push({ x: Math.round(p.x), y: Math.round(p.y), ...(p.shape ? { shape: p.shape, angle: p.angle, len: p.len } : {}) });
  }
  return out;
}

/**
 * Colour the pegs: `gold` targets spread over the board (farthest-point
 * sampling from a seeded start), then `green` power pegs, rest blue.
 */
function colour(points, gold, green, seed, opts = {}) {
  const rand = mulberry32(seed);
  const pegs = points.map((p) => ({ ...p, kind: 'blue' }));
  const pick = (count, kind, pool) => {
    const chosen = [];
    let first = pool[Math.floor(rand() * pool.length)];
    while (chosen.length < count && pool.length) {
      if (!chosen.length) { chosen.push(first); continue; }
      let best = null;
      let bestD = -1;
      for (const p of pool) {
        if (chosen.includes(p) || p.kind !== 'blue') continue;
        const d = Math.min(...chosen.map((c) => Math.hypot(c.x - p.x, c.y - p.y))) * (0.75 + rand() * 0.5);
        if (d > bestD) { bestD = d; best = p; }
      }
      if (!best) break;
      chosen.push(best);
    }
    for (const c of chosen) c.kind = kind;
  };
  pick(gold, 'gold', opts.goldPool ? pegs.filter(opts.goldPool) : pegs);
  pick(green, 'green', pegs.filter((p) => p.kind === 'blue'));
  if (opts.shieldGold) for (const p of pegs) if (p.kind === 'gold' && opts.shieldGold(p)) p.shield = true;
  return pegs;
}

function stage(def) {
  return { balls: 6, saves: 3, power: 'split', ...def };
}

// --- 1 · First Batch: an even bake, to learn aiming and the flippers. -------
const s1pts = tidy(grid(7, 9, 70, 430, 170, 600));

// --- 2 · Cookie Rings: two biscuits and a crumb trail. ---------------------
const s2pts = tidy([
  ...ring(150, 290, 70, 10), ...ring(150, 290, 0, 1),
  ...ring(350, 290, 70, 10), ...ring(350, 290, 0, 1),
  ...arc(250, 420, 170, 9, 0.15 * Math.PI, 0.85 * Math.PI),
  ...line(80, 170, 420, 170, 8),
  ...grid(2, 8, 80, 420, 560, 620),
]);

// --- 3 · Soda Pop: three soda-cap bumpers kick the ball back up. -----------
const s3bump = [{ x: 160, y: 440, r: 22 }, { x: 340, y: 440, r: 22 }, { x: 250, y: 540, r: 22 }];
const s3pts = tidy([
  ...grid(4, 9, 70, 430, 160, 330),
  ...arc(160, 440, 62, 7, Math.PI * 0.9, Math.PI * 2.1),
  ...arc(340, 440, 62, 7, Math.PI * 0.9, Math.PI * 2.1),
  ...line(60, 600, 200, 640, 4), ...line(440, 600, 300, 640, 4),
], s3bump);

// --- 4 · Rolling Pin Run: bar pegs in chevrons. ----------------------------
const bars = [];
for (const [cx, cy] of [[140, 260], [360, 260], [250, 380], [140, 500], [360, 500]]) {
  bars.push({ x: cx - 26, y: cy, shape: 'bar', angle: 0.45, len: 38 });
  bars.push({ x: cx + 26, y: cy, shape: 'bar', angle: -0.45, len: 38 });
}
const s4pts = tidy([...bars, ...grid(3, 8, 70, 430, 170, 200, true), ...grid(4, 9, 70, 430, 320, 620)]);

// --- 5 · Jar Lids: some gold pegs wear a lid that needs two hits. -----------
const s5pts = tidy([
  ...grid(6, 9, 70, 430, 160, 560),
  ...arc(250, 250, 120, 7, Math.PI * 0.15, Math.PI * 0.85),
]);

// --- 6 · Clockwork Oven (boss): gold inside an oven whose door keeps time. --
const OVEN = { x0: 170, x1: 330, y0: 250, y1: 400 };
const ovenWalls = [
  // A peaked roof: a flat one is a shelf the ball can rest on forever.
  { ax: OVEN.x0 - 6, ay: OVEN.y0 + 6, bx: 250, by: OVEN.y0 - 44, th: 6 },
  { ax: 250, ay: OVEN.y0 - 44, bx: OVEN.x1 + 6, by: OVEN.y0 + 6, th: 6 },
  { ax: OVEN.x0, ay: OVEN.y0, bx: OVEN.x0, by: OVEN.y1, th: 6 }, // left side
  { ax: OVEN.x1, ay: OVEN.y0, bx: OVEN.x1, by: OVEN.y1, th: 6 }, // right side
];
const ovenDoor = { ax: OVEN.x0 + 8, ay: OVEN.y1, bx: OVEN.x1 - 8, by: OVEN.y1, period: 4.0, openFor: 1.8 };
const inOven = (p) => p.x > OVEN.x0 + 14 && p.x < OVEN.x1 - 14 && p.y > OVEN.y0 + 14 && p.y < OVEN.y1 - 14;
const nearOven = (p) => p.x > OVEN.x0 - 30 && p.x < OVEN.x1 + 30 && p.y > OVEN.y0 - 80 && p.y < OVEN.y1 + 30;
const s6inside = tidy(grid(3, 4, 205, 295, 290, 360));
const s6outside = tidy([
  ...grid(8, 9, 70, 430, 150, 640),
]).filter((p) => !nearOven(p));
const s6bump = [{ x: 110, y: 560, r: 20 }, { x: 390, y: 560, r: 20 }];
const s6pts = [...s6inside, ...tidy(s6outside, s6bump)];

export const STAGES = [
  stage({
    id: 'bh-01', n: 1, name: 'First Batch', host: 'Mabel Crumb',
    hint: 'Drag to aim, let go to drop. Light every gold peg.',
    balls: 7, pegs: colour(s1pts, 10, 2, 101), target: 12000,
  }),
  stage({
    id: 'bh-02', n: 2, name: 'Cookie Rings', host: 'Mabel Crumb',
    hint: 'When the ball falls low, flip it back up. Each ball has 3 flips.',
    pegs: colour(s2pts, 12, 2, 202), target: 10500,
  }),
  stage({
    id: 'bh-03', n: 3, name: 'Soda Pop', host: 'Mabel Crumb',
    hint: 'Soda caps kick the ball back into the pegs.',
    pegs: colour(s3pts, 14, 2, 303), bumpers: s3bump, target: 11500,
  }),
  stage({
    id: 'bh-04', n: 4, name: 'Rolling Pin Run', host: 'Mabel Crumb',
    hint: 'Rolling pins bank the ball sideways. Use the angle.',
    pegs: colour(s4pts, 14, 2, 404), target: 9500,
  }),
  stage({
    id: 'bh-05', n: 5, name: 'Jar Lids', host: 'Mabel Crumb',
    hint: 'Lidded gold pegs need two hits. Swipe up to nudge.',
    pegs: colour(s5pts, 14, 2, 505, { shieldGold: (p) => p.y < 420 }), target: 10500,
  }),
  stage({
    id: 'bh-06', n: 6, name: 'Clockwork Oven', host: 'Mabel Crumb', boss: true, balls: 7,
    hint: 'The oven door opens on a beat. Flip the ball up through it to reach the gold.',
    pegs: colour(s6pts, 14, 2, 606, { goldPool: (p) => true }).map((p) => p),
    walls: ovenWalls, doors: [ovenDoor], bumpers: s6bump, target: 11500, oven: OVEN,
  }),
];

// The boss stage keeps 8 of its gold pegs inside the oven.
{
  const s = STAGES[5];
  const inside = s.pegs.filter(inOven);
  const outsideGold = s.pegs.filter((p) => p.kind === 'gold' && !inOven(p));
  inside.forEach((p, i) => { p.kind = i < 9 ? 'gold' : 'blue'; });
  outsideGold.slice(0, Math.max(0, outsideGold.length - 4)).forEach((p) => { p.kind = 'blue'; });
}

export function stageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}
