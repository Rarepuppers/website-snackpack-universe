/**
 * stages.js -- every board: 3 worlds × 12 stages, the 6-stage Crumb Cellar
 * bonus, four Encores, the generated Daily Board, Endless order and Practice board.
 *
 * Stages are plain data built by small deterministic helpers, so the same
 * description drives the engine, the bots and (later) the Blender layout
 * script. Gold and green pegs are chosen by a seeded spread, not by hand, so
 * a layout can be reshaped without re-placing its targets.
 *
 * Gimmicks by world (one new idea every few stages):
 *   Bakery Hills  bumpers, rolling-pin bars, jar lids, spinning whisk wheels
 *   Honey Harbour honey patches (slow the ball), crate lids, the Tide Bell
 *   Chilli Ridge  pepper tunnels (warp), toaster vents (launch), Rat King's cart
 *   Crumb Cellar  all of them, ending at the Stale Baron's cheese wheel
 */

import { mulberry32, PEG_R } from './engine.js';

const MIN_GAP = 40; // peg centre spacing that still lets a 22-unit ball through
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Layout helpers
// ---------------------------------------------------------------------------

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
    const a = a0 + (i / n) * TAU;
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

function spiral(cx, cy, r0, r1, turns, n) {
  return Array.from({ length: n }, (_, i) => {
    const t = i / Math.max(1, n - 1);
    const a = t * turns * TAU;
    const r = r0 + (r1 - r0) * t;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

/** Honeycomb: a hex lattice with a given cell pitch. */
function hex(x0, x1, y0, y1, pitch) {
  const out = [];
  const dy = pitch * 0.866;
  for (let r = 0, y = y0; y <= y1; r += 1, y += dy) {
    for (let x = x0 + (r % 2 ? pitch / 2 : 0); x <= x1; x += pitch) out.push({ x, y });
  }
  return out;
}

/** Rows that rise and fall like the ridge road. */
function wave(rows, x0, x1, y0, y1, amp, n, phase = 0) {
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    const yb = y0 + ((y1 - y0) * r) / Math.max(1, rows - 1);
    for (let i = 0; i < n; i += 1) {
      const t = i / Math.max(1, n - 1);
      out.push({ x: x0 + (x1 - x0) * t, y: yb + Math.sin(t * TAU * 1.5 + phase + r) * amp });
    }
  }
  return out;
}

/** Spokes from a point, like a lighthouse beam. */
function burst(cx, cy, spokes, r0, r1, per, a0 = 0, a1 = TAU) {
  const out = [];
  for (let s = 0; s < spokes; s += 1) {
    const a = a0 + ((a1 - a0) * (s + 0.5)) / spokes;
    for (let i = 0; i < per; i += 1) {
      const r = r0 + ((r1 - r0) * i) / Math.max(1, per - 1);
      out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  }
  return out;
}

function zigzag(x0, x1, y0, rows, rowH, n) {
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    const flip = r % 2;
    out.push(...line(flip ? x1 : x0, y0 + r * rowH, flip ? x0 : x1, y0 + r * rowH + rowH * 0.6, n));
  }
  return out;
}

/** A pair of crossed rolling-pin bars (a chevron) centred at (cx, cy). */
function chevron(cx, cy, tilt = 0.45, len = 38) {
  return [
    { x: cx - 26, y: cy, shape: 'bar', angle: tilt, len },
    { x: cx + 26, y: cy, shape: 'bar', angle: -tilt, len },
  ];
}

function barRow(y, xs, angle, len = 40) {
  return xs.map((x) => ({ x, y, shape: 'bar', angle, len }));
}

/** A spinning wheel of pegs. Static pegs keep clear of its rim (a ring zone). */
function wheel(cx, cy, r, n, speed, a0 = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * TAU;
    return { x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r), move: { orbit: true, cx, cy, r, a0: a, speed } };
  });
}

const inBoard = (p) => p.x > 44 && p.x < 456 && p.y > 120 && p.y < 650;

/**
 * Keep-out zones for static pegs:
 *   { x, y, r }            a disc (bumper, tunnel mouth)
 *   { x, y, r, w, ring }   a ring band of half-width w (wheel rim, bell sweep)
 *   { x0, x1, y0, y1 }     a box (vents, Rat King's cart lane)
 */
function blocked(p, zones) {
  return zones.some((z) => {
    if (z.x0 != null) return p.x > z.x0 && p.x < z.x1 && p.y > z.y0 && p.y < z.y1;
    const d = Math.hypot(z.x - p.x, z.y - p.y);
    if (z.ring) return Math.abs(d - z.r) < z.w;
    return d < (z.r || 20) + PEG_R + 24;
  });
}

/** Drop pegs that crowd each other, leave the board or sit in a keep-out zone. */
function tidy(points, zones = []) {
  const out = [];
  for (const raw of points) {
    const p = { x: Math.round(raw.x), y: Math.round(raw.y), ...(raw.shape ? { shape: raw.shape, angle: raw.angle, len: raw.len } : {}) };
    if (!inBoard(p) || blocked(p, zones)) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < MIN_GAP)) continue;
    out.push(p);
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
    while (chosen.length < count && pool.length) {
      if (!chosen.length) { chosen.push(pool[Math.floor(rand() * pool.length)]); continue; }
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
  if (opts.forceGold) for (const p of pegs) if (opts.forceGold(p)) p.kind = 'gold';
  const forced = pegs.filter((p) => p.kind === 'gold').length;
  pick(Math.max(0, gold - forced), 'gold', pegs.filter((p) => p.kind === 'blue' && (!opts.goldPool || opts.goldPool(p))));
  pick(green, 'green', pegs.filter((p) => p.kind === 'blue' && !p.move));
  if (opts.shieldGold) for (const p of pegs) if (p.kind === 'gold' && !p.move && opts.shieldGold(p)) p.shield = true;
  return pegs;
}

/** Gold count scales with the board: about a quarter of the pegs. */
const goldFor = (n, k = 0.25) => Math.max(10, Math.min(22, Math.round(n * k)));

// ---------------------------------------------------------------------------
// Worlds
// ---------------------------------------------------------------------------

export const WORLDS = [
  { id: 'bakery', name: 'Bakery Hills', host: 'mabel', free: true, label: "MABEL'S BAKERY", place: 'Mabel’s counter' },
  { id: 'harbour', name: 'Honey Harbour', host: 'comb', label: 'HONEY HARBOUR', place: 'Captain Comb’s jetty' },
  { id: 'ridge', name: 'Chilli Ridge', host: 'pete', label: "PEPPER PETE'S", place: 'Pepper Pete’s market' },
  { id: 'cellar', name: 'Crumb Cellar', host: 'mabel', bonus: true, label: 'CRUMB CELLAR', place: 'Under the bakery' },
];

const WORLD_BALLS = { bakery: 6, harbour: 7, ridge: 7, cellar: 5 };

// 2-star score targets, calibrated with `node dev/sim.mjs --calibrate`: about
// the careful bot's median, so a good player reaches it most of the time.
export // From `node dev/sim.mjs --seeds 12 --calibrate` (0.95 x the careful bot's median win). Re-run after layout changes.
const TARGETS = {"bh-01":10500, "bh-02":10500, "bh-03":11000, "bh-04":10000, "bh-05":10000, "bh-06":9500, "bh-07":10500, "bh-08":11000, "bh-09":11500, "bh-10":9500, "bh-11":11000, "bh-12":11500, "hh-01":9500, "hh-02":9500, "hh-03":10500, "hh-04":10500, "hh-05":11500, "hh-06":12500, "hh-07":10500, "hh-08":10500, "hh-09":12000, "hh-10":11000, "hh-11":10000, "hh-12":10000, "cr-01":11500, "cr-02":10000, "cr-03":9000, "cr-04":11000, "cr-05":9000, "cr-06":9000, "cr-07":11500, "cr-08":9500, "cr-09":10000, "cr-10":10500, "cr-11":8500, "cr-12":11000, "cc-01":11500, "cc-02":9000, "cc-03":12500, "cc-04":8500, "cc-05":10500, "cc-06":10500};

/**
 * One stage. `build` returns the layout pieces; `gold` defaults to a quarter
 * of the pegs. The 2-star score target comes from TARGETS.
 */
function make(world, n, name, hint, seed, build, extra = {}) {
  const prefix = { bakery: 'bh', harbour: 'hh', ridge: 'cr', cellar: 'cc' }[world];
  const id = `${prefix}-${String(n).padStart(2, '0')}`;
  const L = build();
  const statics = tidy(L.points || [], L.zones || []);
  const all = [...statics, ...(L.moving || [])];
  const pegs = colour(all, L.gold ?? goldFor(all.length), L.green ?? 2, seed, L.colour || {});
  if (L.after) L.after(pegs);
  return {
    id, n, world, name, hint, seed,
    host: WORLDS.find((w) => w.id === world).host,
    balls: WORLD_BALLS[world], saves: 3,
    pegs,
    bumpers: L.bumpers || [],
    walls: L.walls || [],
    doors: L.doors || [],
    movers: L.movers || [],
    honey: L.honey || [],
    tunnels: L.tunnels || [],
    vents: L.vents || [],
    target: 10000,
    ...(L.oven ? { oven: L.oven } : {}),
    ...extra,
  };
}

const bump = (x, y, r = 22) => ({ x, y, r });
const tunnel = (ax, ay, bx, by) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by } });
const tunnelZones = (t) => [{ x: t.a.x, y: t.a.y, r: 18 }, { x: t.b.x, y: t.b.y, r: 18 }];
const vent = (x, y, w = 30) => ({ x, y, w });
const ventZone = (v) => ({ x0: v.x - v.w - 24, x1: v.x + v.w + 24, y0: v.y - 40, y1: v.y + 40 });
const honey = (x, y, r = 46) => ({ x, y, r });
const rim = (x, y, r, w = 42) => ({ x, y, r, w, ring: true });

// ---------------------------------------------------------------------------
// Bakery Hills (free)
// ---------------------------------------------------------------------------

const OVEN = { x0: 170, x1: 330, y0: 250, y1: 400 };

const BAKERY = [
  make('bakery', 1, 'First Batch', 'Drag to aim, let go to drop. Light every gold peg.', 101, () => ({
    points: grid(7, 9, 70, 430, 170, 600), gold: 10,
  }), { balls: 7 }),
  make('bakery', 2, 'Cookie Rings', 'Tap either side to flip. Both paddles share three saves per ball.', 202, () => ({
    points: [
      ...ring(150, 290, 70, 10), { x: 150, y: 290 },
      ...ring(350, 290, 70, 10), { x: 350, y: 290 },
      ...arc(250, 420, 170, 9, 0.15 * Math.PI, 0.85 * Math.PI),
      ...line(80, 170, 420, 170, 8),
      ...grid(2, 8, 80, 420, 560, 620),
    ], gold: 12,
  })),
  (() => {
    const bumpers = [bump(160, 440), bump(340, 440), bump(250, 540)];
    return make('bakery', 3, 'Soda Pop', 'Soda caps kick the ball back into the pegs.', 303, () => ({
      bumpers, zones: bumpers, gold: 14,
      points: [
        ...grid(4, 9, 70, 430, 160, 330),
        ...arc(160, 440, 62, 7, Math.PI * 0.9, Math.PI * 2.1),
        ...arc(340, 440, 62, 7, Math.PI * 0.9, Math.PI * 2.1),
        ...line(60, 600, 200, 640, 4), ...line(440, 600, 300, 640, 4),
      ],
    }));
  })(),
  make('bakery', 4, 'Rolling Pin Run', 'Rolling pins bank the ball sideways. Use the angle.', 404, () => ({
    gold: 14,
    points: [
      ...[[140, 260], [360, 260], [250, 380], [140, 500], [360, 500]].flatMap(([x, y]) => chevron(x, y)),
      ...grid(3, 8, 70, 430, 170, 200, true), ...grid(4, 9, 70, 430, 320, 620),
    ],
  })),
  make('bakery', 5, 'Jar Lids', 'Lidded gold pegs need two hits. Swipe up to nudge.', 505, () => ({
    gold: 14, colour: { shieldGold: (p) => p.y < 420 },
    points: [...grid(6, 9, 70, 430, 160, 560), ...arc(250, 250, 120, 7, Math.PI * 0.15, Math.PI * 0.85)],
  })),
  make('bakery', 6, 'Whisk Wheel', 'The whisk wheel turns. Time your shot through a gap.', 606, () => ({
    moving: wheel(250, 360, 84, 12, 0.55),
    zones: [rim(250, 360, 84)],
    points: [...grid(8, 9, 70, 430, 150, 620), { x: 250, y: 360 }],
    gold: 13,
  })),
  (() => {
    const bumpers = [bump(130, 560, 20), bump(370, 560, 20)];
    return make('bakery', 7, 'Muffin Tray', 'Six muffins in a tray. Clear one cup at a time.', 707, () => ({
      bumpers, zones: bumpers,
      points: [
        ...[[130, 220], [250, 220], [370, 220], [130, 390], [250, 390], [370, 390]].flatMap(([x, y]) => [...ring(x, y, 48, 7, 0.3), { x, y }]),
        ...line(70, 640, 430, 640, 9),
      ],
    }));
  })(),
  make('bakery', 8, 'Piping Bag', 'Follow the icing swirl inward.', 808, () => ({
    points: [...spiral(250, 330, 30, 190, 2.6, 60), ...barRow(610, [110, 200, 300, 390], 0.25, 44), ...line(70, 150, 430, 150, 9), ...line(60, 200, 60, 560, 8), ...line(440, 200, 440, 560, 8)],
  })),
  (() => {
    const bumpers = [bump(110, 520), bump(250, 600, 20), bump(390, 520)];
    return make('bakery', 9, 'Sugar Shaker', 'Gold up top hides under sugar lids.', 909, () => ({
      bumpers, zones: bumpers, colour: { shieldGold: (p) => p.y < 330 },
      points: [...grid(5, 10, 60, 440, 150, 330), ...grid(3, 6, 110, 390, 400, 480)],
    }));
  })(),
  make('bakery', 10, 'Twin Whisks', 'Two wheels turn opposite ways. Watch both gaps.', 1010, () => ({
    moving: [...wheel(150, 330, 70, 10, 0.6), ...wheel(350, 330, 70, 10, -0.6, 0.3)],
    zones: [rim(150, 330, 70), rim(350, 330, 70)],
    points: [...grid(2, 9, 70, 430, 150, 190), ...grid(4, 9, 70, 430, 460, 630), { x: 150, y: 330 }, { x: 350, y: 330 }],
    gold: 14,
  })),
  (() => {
    const bumpers = [bump(110, 470, 20), bump(390, 470, 20)];
    return make('bakery', 11, 'Bake Sale', 'Everything on the counter at once: lids, pins, a whisk and soda.', 1111, () => ({
      bumpers,
      moving: wheel(250, 250, 70, 10, 0.5),
      zones: [...bumpers, rim(250, 250, 70)],
      colour: { shieldGold: (p) => p.y > 520 },
      points: [
        ...grid(2, 9, 70, 430, 150, 180).filter((p) => p.x < 150 || p.x > 350),
        ...[[150, 400], [350, 400]].flatMap(([x, y]) => chevron(x, y)),
        ...grid(4, 9, 70, 430, 500, 630), { x: 250, y: 250 },
      ],
    }));
  })(),
  (() => {
    const walls = [
      // A peaked roof: a flat one is a shelf the ball can rest on forever.
      { ax: OVEN.x0 - 6, ay: OVEN.y0 + 6, bx: 250, by: OVEN.y0 - 44, th: 6 },
      { ax: 250, ay: OVEN.y0 - 44, bx: OVEN.x1 + 6, by: OVEN.y0 + 6, th: 6 },
      { ax: OVEN.x0, ay: OVEN.y0, bx: OVEN.x0, by: OVEN.y1, th: 6 },
      { ax: OVEN.x1, ay: OVEN.y0, bx: OVEN.x1, by: OVEN.y1, th: 6 },
    ];
    const doors = [{ ax: OVEN.x0 + 8, ay: OVEN.y1, bx: OVEN.x1 - 8, by: OVEN.y1, period: 4.0, openFor: 1.8 }];
    const bumpers = [bump(110, 560, 20), bump(390, 560, 20)];
    const nearOven = { x0: OVEN.x0 - 30, x1: OVEN.x1 + 30, y0: OVEN.y0 - 80, y1: OVEN.y1 + 30 };
    return make('bakery', 12, 'Clockwork Oven', 'The oven door opens on a beat. Flip the ball up through it to reach the gold.', 1212, () => ({
      walls, doors, bumpers, oven: OVEN,
      zones: [...bumpers, nearOven],
      points: grid(8, 9, 70, 430, 150, 640),
      gold: 5,
      after: (pegs) => {
        // Nine gold pegs inside the oven, placed past the keep-out box.
        tidy(grid(3, 4, 205, 295, 290, 360)).forEach((p, i) => pegs.push({ ...p, kind: i < 9 ? 'gold' : 'blue' }));
      },
    }), { balls: 7, boss: true });
  })(),
];

// ---------------------------------------------------------------------------
// Honey Harbour
// ---------------------------------------------------------------------------

const HARBOUR = [
  make('harbour', 1, 'Jetty Planks', 'Honey slows the ball. A slow ball near gold has time to light it.', 2101, () => ({
    honey: [honey(250, 470, 52)],
    points: [
      ...line(70, 170, 220, 170, 4), ...line(280, 170, 430, 170, 4),
      ...line(70, 260, 430, 260, 9), ...line(110, 350, 390, 350, 7),
      ...line(70, 440, 200, 440, 4), ...line(300, 440, 430, 440, 4),
      ...line(110, 530, 390, 530, 7), ...line(70, 620, 430, 620, 9),
    ],
  })),
  make('harbour', 2, 'Honey Pots', 'Three pots, each sitting in honey.', 2202, () => ({
    honey: [honey(130, 330), honey(370, 330), honey(250, 520)],
    points: [
      ...ring(130, 330, 62, 9), ...ring(370, 330, 62, 9), ...ring(250, 520, 62, 9),
      ...line(70, 170, 430, 170, 9), ...grid(2, 5, 90, 410, 600, 640),
    ],
  })),
  make('harbour', 3, 'Rope Bridge', 'Ropes sag between the posts. Bank off them.', 2303, () => ({
    honey: [honey(250, 610, 50)],
    points: [
      ...arc(160, 140, 130, 8, 0.25 * Math.PI, 0.75 * Math.PI), ...arc(340, 140, 130, 8, 0.25 * Math.PI, 0.75 * Math.PI),
      ...arc(250, 260, 170, 11, 0.2 * Math.PI, 0.8 * Math.PI),
      ...arc(160, 380, 130, 8, 0.25 * Math.PI, 0.75 * Math.PI), ...arc(340, 380, 130, 8, 0.25 * Math.PI, 0.75 * Math.PI),
      ...line(70, 470, 70, 600, 4), ...line(430, 470, 430, 600, 4),
      ...grid(2, 7, 130, 370, 500, 550), ...line(200, 150, 300, 150, 3),
    ],
  })),
  make('harbour', 4, 'Crate Stack', 'Crate lids need two hits, like jar lids.', 2404, () => ({
    honey: [honey(250, 600, 44)],
    colour: { shieldGold: (p) => p.y < 480 },
    points: [
      ...grid(3, 3, 80, 180, 180, 280, false), ...grid(3, 3, 320, 420, 180, 280, false),
      ...grid(3, 3, 200, 300, 330, 430, false),
      ...grid(2, 3, 80, 180, 470, 520, false), ...grid(2, 3, 320, 420, 470, 520, false),
    ],
  })),
  (() => {
    const bumpers = [bump(110, 520, 20), bump(390, 520, 20)];
    return make('harbour', 5, 'Lighthouse Beam', 'Beams fan out from the lamp. Aim down a beam.', 2505, () => ({
      bumpers, honey: [honey(250, 600, 48)],
      zones: [...bumpers, { x: 250, y: 200, r: 14 }],
      points: burst(250, 200, 9, 70, 330, 7, 0.08 * Math.PI, 0.92 * Math.PI),
    }));
  })(),
  make('harbour', 6, 'Comb Cells', 'A honeycomb with honey in the cells.', 2606, () => ({
    honey: [honey(160, 300, 40), honey(340, 300, 40), honey(250, 480, 44)],
    points: hex(70, 430, 160, 630, 52),
  })),
  make('harbour', 7, 'Tide Pools', 'A wheel turns in the middle pool.', 2707, () => ({
    moving: wheel(250, 380, 78, 11, -0.5),
    honey: [honey(110, 560, 40), honey(390, 560, 40)],
    zones: [rim(250, 380, 78)],
    points: [...ring(120, 230, 56, 8), ...ring(380, 230, 56, 8), { x: 250, y: 380 }, ...grid(3, 9, 70, 430, 520, 630), ...line(170, 160, 330, 160, 4)],
  })),
  make('harbour', 8, 'Anchor Drop', 'Down the chain and round the anchor.', 2808, () => ({
    honey: [honey(250, 250, 40)],
    points: [
      ...line(250, 140, 250, 420, 8), ...line(150, 210, 350, 210, 5),
      ...arc(250, 380, 160, 11, 0.1 * Math.PI, 0.9 * Math.PI),
      ...chevron(110, 330), ...chevron(390, 330),
      ...grid(2, 8, 80, 420, 600, 640),
    ],
  })),
  (() => {
    const bumpers = [bump(170, 420, 20), bump(330, 420, 20)];
    return make('harbour', 9, 'Sticky Wharf', 'Honey everywhere. Nudge to shake the ball loose.', 2909, () => ({
      bumpers, zones: bumpers,
      honey: [honey(120, 260), honey(380, 260), honey(250, 360), honey(120, 540), honey(380, 540)],
      points: grid(9, 9, 70, 430, 150, 630),
    }));
  })(),
  make('harbour', 10, 'Bee Line', 'Zigzag with the bees. The top row wears lids.', 3010, () => ({
    honey: [honey(250, 620, 46)],
    colour: { shieldGold: (p) => p.y < 260 },
    points: zigzag(70, 430, 160, 7, 66, 9),
  })),
  (() => {
    const bumpers = [bump(250, 470, 22)];
    return make('harbour', 11, 'Harbour Lights', 'Lanterns, honey and a turning buoy.', 3111, () => ({
      bumpers,
      moving: wheel(250, 260, 66, 9, 0.6),
      honey: [honey(110, 420, 40), honey(390, 420, 40)],
      zones: [...bumpers, rim(250, 260, 66)],
      colour: { shieldGold: (p) => p.y > 540 },
      points: [
        ...ring(110, 230, 50, 7), ...ring(390, 230, 50, 7), { x: 250, y: 260 },
        ...arc(250, 470, 120, 9, 0, Math.PI), ...grid(2, 9, 70, 430, 600, 640),
      ],
    }));
  })(),
  (() => {
    const bell = { type: 'bell', px: 250, py: 96, len: 176, r: 30, amp: 0.78, period: 3.4 };
    return make('harbour', 12, 'Tide Bell', 'The Tide Bell swings over the gold. Shoot as it swings away.', 3212, () => ({
      movers: [bell],
      honey: [honey(120, 580, 40), honey(380, 580, 40)],
      zones: [rim(bell.px, bell.py, bell.len, bell.r + 34)],
      points: [...grid(3, 5, 170, 330, 330, 410), ...grid(4, 9, 70, 430, 460, 640), ...line(60, 200, 60, 320, 3), ...line(440, 200, 440, 320, 3)],
      gold: 14,
      colour: { goldPool: (p) => p.y < 430 },
    }), { boss: true, balls: 5 });
  })(),
];

// ---------------------------------------------------------------------------
// Chilli Ridge
// ---------------------------------------------------------------------------

const RIDGE = [
  (() => {
    const t = tunnel(80, 600, 420, 170);
    return make('ridge', 1, 'Market Row', 'A pepper tunnel: in one end, out the other.', 4101, () => ({
      tunnels: [t], zones: tunnelZones(t),
      points: [...grid(8, 5, 90, 410, 170, 630, false), ...grid(8, 4, 130, 370, 190, 610, false)],
    }));
  })(),
  make('ridge', 2, 'Chilli Strings', 'Strings of chillies hang from the beams.', 4202, () => ({
    points: [
      ...line(80, 150, 140, 420, 7), ...line(180, 150, 220, 420, 7), ...line(280, 150, 320, 420, 7), ...line(360, 150, 420, 420, 7),
      ...grid(3, 9, 70, 430, 520, 630),
    ],
  })),
  (() => {
    const v = [vent(110, 560), vent(390, 560)];
    return make('ridge', 3, 'Clay Pots', 'Toaster vents throw the ball back up the board.', 4303, () => ({
      vents: v, zones: v.map(ventZone),
      points: [...ring(150, 260, 60, 9), ...ring(350, 260, 60, 9), ...ring(250, 420, 60, 9), ...line(80, 160, 420, 160, 8), ...line(200, 600, 300, 600, 3)],
    }));
  })(),
  (() => {
    const ts = [tunnel(80, 560, 250, 160), tunnel(420, 560, 160, 300)];
    return make('ridge', 4, 'Pepper Tunnel', 'Two tunnels. Learn where each one goes.', 4404, () => ({
      tunnels: ts, zones: ts.flatMap(tunnelZones),
      points: grid(9, 9, 70, 430, 150, 630),
    }));
  })(),
  make('ridge', 5, 'Hot Crests', 'Rows rise and fall like the ridge road.', 4505, () => ({
    points: wave(6, 70, 430, 170, 600, 26, 10),
  })),
  (() => {
    const v = [vent(250, 600, 40)];
    return make('ridge', 6, 'Toaster Row', 'One big toaster in the middle. Feed it the ball.', 4606, () => ({
      vents: v, zones: v.map(ventZone),
      points: [...line(70, 140, 430, 140, 9), ...barRow(200, [90, 170, 250, 330, 410], 0.35), ...barRow(300, [130, 210, 290, 370], -0.35), ...barRow(400, [90, 170, 250, 330, 410], 0.35), ...grid(2, 9, 70, 430, 470, 520)],
    }));
  })(),
  (() => {
    const t = tunnel(70, 640, 430, 640);
    return make('ridge', 7, 'Diner Counter', 'Lidded gold on the counter. A tunnel runs under it.', 4707, () => ({
      tunnels: [t], zones: tunnelZones(t),
      colour: { shieldGold: (p) => p.y > 300 },
      points: [...grid(4, 9, 70, 430, 160, 300), ...line(80, 400, 420, 400, 9), ...grid(2, 8, 100, 400, 480, 560)],
    }));
  })(),
  (() => {
    const v = [vent(100, 600, 26), vent(400, 600, 26)];
    return make('ridge', 8, 'Popcorn Cart', 'The popcorn wheel keeps turning.', 4808, () => ({
      vents: v,
      moving: wheel(250, 330, 90, 13, 0.5),
      zones: [...v.map(ventZone), rim(250, 330, 90)],
      points: [...grid(2, 9, 70, 430, 150, 190), ...ring(250, 330, 38, 5), ...grid(3, 9, 70, 430, 480, 580)],
    }));
  })(),
  make('ridge', 9, 'Spice Rack', 'Shelves of spice jars. Bank between them.', 4909, () => ({
    points: [
      ...barRow(180, [110, 190, 310, 390], 0), ...barRow(280, [150, 250, 350], 0), ...barRow(380, [110, 190, 310, 390], 0), ...barRow(480, [150, 250, 350], 0),
      ...grid(5, 2, 70, 430, 180, 480, false), ...grid(2, 9, 70, 430, 580, 630),
    ],
  })),
  (() => {
    const t = tunnel(70, 620, 250, 150);
    return make('ridge', 10, 'Salsa Swirl', 'A swirl of salsa with a shortcut to the top.', 5010, () => ({
      tunnels: [t], zones: tunnelZones(t),
      points: [...spiral(250, 380, 40, 200, 2.4, 52), ...line(110, 640, 390, 640, 5)],
    }));
  })(),
  (() => {
    const t = tunnel(70, 200, 430, 520);
    const v = [vent(250, 610, 34)];
    return make('ridge', 11, 'Ridge Run', 'Tunnel, toaster and lids: the whole ridge.', 5111, () => ({
      tunnels: [t], vents: v,
      zones: [...tunnelZones(t), ...v.map(ventZone)],
      colour: { shieldGold: (p) => p.y < 260 },
      points: [...wave(3, 70, 430, 170, 330, 22, 10), ...[[150, 440], [350, 440]].flatMap(([x, y]) => chevron(x, y)), ...grid(2, 9, 70, 430, 520, 560)],
    }));
  })(),
  (() => {
    const cart = { type: 'cart', y: 352, x0: 150, x1: 350, w: 120, th: 10, period: 5.2 };
    const v = [vent(100, 600, 26), vent(400, 600, 26)];
    const riders = [[-40, -30], [0, -30], [40, -30], [-20, -70], [20, -70]]
      .map(([dx, dy]) => ({ x: 250 + dx, y: 352 + dy, move: { mover: 0, dx, dy } }));
    return make('ridge', 12, 'Rat King’s Cart', 'Rat King wheels the gold away. Hit it while the cart is close.', 5212, () => ({
      movers: [cart], vents: v,
      moving: riders,
      zones: [...v.map(ventZone), { x0: 40, x1: 460, y0: 250, y1: 400 }],
      points: [...grid(3, 9, 70, 430, 150, 230), ...grid(4, 9, 70, 430, 430, 560)],
      gold: 13,
      colour: { forceGold: (p) => !!p.move },
    }), { boss: true, balls: 8 });
  })(),
];

// ---------------------------------------------------------------------------
// Crumb Cellar (bonus: opens after the three bosses)
// ---------------------------------------------------------------------------

const CELLAR = [
  (() => {
    const t = tunnel(80, 620, 420, 160);
    return make('cellar', 1, 'Barrel Vault', 'Barrels, honey and a tunnel out of the dark.', 6101, () => ({
      tunnels: [t], honey: [honey(250, 520, 50)], zones: tunnelZones(t),
      points: [...ring(140, 260, 66, 10), ...ring(360, 260, 66, 10), ...grid(4, 9, 70, 430, 400, 630)],
    }));
  })(),
  (() => {
    const v = [vent(250, 610, 34)];
    return make('cellar', 2, 'Candle Row', 'Candles drip honey. A toaster vent waits below.', 6202, () => ({
      vents: v, honey: [honey(130, 420, 40), honey(370, 420, 40)], zones: v.map(ventZone),
      colour: { shieldGold: (p) => p.y < 240 },
      points: [...line(90, 160, 90, 520, 8), ...line(170, 180, 170, 500, 7), ...line(250, 160, 250, 480, 7), ...line(330, 180, 330, 500, 7), ...line(410, 160, 410, 520, 8)],
    }));
  })(),
  (() => {
    const bumpers = [bump(110, 560, 20), bump(390, 560, 20)];
    return make('cellar', 3, 'Cheese Wheels', 'Two cheese wheels turn in the dark.', 6303, () => ({
      bumpers,
      moving: [...wheel(150, 280, 70, 10, 0.55), ...wheel(350, 420, 70, 10, -0.55)],
      zones: [...bumpers, rim(150, 280, 70), rim(350, 420, 70)],
      points: grid(9, 9, 70, 430, 150, 640),
    }));
  })(),
  (() => {
    const ts = [tunnel(70, 300, 430, 600), tunnel(430, 300, 70, 600)];
    return make('cellar', 4, 'Cobweb Corners', 'Webs in every corner, honey in the middle.', 6404, () => ({
      tunnels: ts, honey: [honey(250, 380, 54)], zones: ts.flatMap(tunnelZones),
      points: [...burst(60, 140, 4, 60, 220, 5, 0.05 * Math.PI, 0.45 * Math.PI), ...burst(440, 140, 4, 60, 220, 5, 0.55 * Math.PI, 0.95 * Math.PI), ...ring(250, 380, 80, 11), ...grid(2, 9, 70, 430, 560, 630)],
    }));
  })(),
  (() => {
    const v = [vent(110, 620, 26)];
    const bell = { type: 'bell', px: 360, py: 120, len: 140, r: 26, amp: 0.7, period: 3 };
    return make('cellar', 5, 'Cellar Stairs', 'Down the steps, past the dinner bell.', 6505, () => ({
      vents: v, movers: [bell], honey: [honey(370, 560, 42)],
      zones: [...v.map(ventZone), rim(bell.px, bell.py, bell.len, bell.r + 34)],
      points: [
        ...[0, 1, 2, 3, 4, 5].flatMap((i) => line(70 + i * 30, 170 + i * 78, 190 + i * 30, 170 + i * 78, 4)),
        ...line(330, 380, 430, 380, 3), ...grid(3, 4, 300, 430, 450, 530), ...line(70, 260, 70, 560, 6),
      ],
    }));
  })(),
  (() => {
    const bell = { type: 'bell', px: 250, py: 90, len: 120, r: 24, amp: 0.9, period: 2.6 };
    const t = tunnel(70, 620, 430, 620);
    return make('cellar', 6, 'The Stale Baron', 'The Baron’s cheese wheel spins gold past a bell. Clear it all.', 6606, () => ({
      movers: [bell], tunnels: [t], honey: [honey(120, 560, 40), honey(380, 560, 40)],
      moving: [...wheel(250, 390, 96, 14, 0.45), ...wheel(250, 390, 46, 6, -0.8, 0.2)],
      zones: [...tunnelZones(t), rim(bell.px, bell.py, bell.len, bell.r + 34), rim(250, 390, 96), rim(250, 390, 46, 30)],
      points: [...grid(2, 9, 70, 430, 250, 300).filter((p) => p.x < 140 || p.x > 360), ...grid(2, 9, 70, 430, 540, 620)],
      gold: 14,
      colour: { goldPool: (p) => !!p.move || p.y < 320 },
    }), { boss: true, balls: 6 });
  })(),
];

export const STAGES = [...BAKERY, ...HARBOUR, ...RIDGE, ...CELLAR];
for (const s of STAGES) if (TARGETS[s.id]) s.target = TARGETS[s.id];

// Encore stays outside STAGES. Campaign stars, daily seeds and Endless keep
// their original pools. The boss ID is also the permanent unlock condition.
function encore(world, name, tip, seed, layout, balls) {
  const boss = worldStages(world).find(s => s.boss);
  return make(world, boss.n + 1, name, tip, seed, layout, {
    id: world + '-encore', encore: true, requires: boss.id, balls, target: null,
  });
}

export const ENCORES = [
  encore('bakery', 'Oven Return', 'Bank off a tilted bar. Flip back up either side for the high gold.', 7101, () => ({
    // Twin pockets above the banks. The middle stays open to a late flip.
    points: [
      ...line(72, 208, 144, 144, 3), ...line(356, 144, 428, 208, 3),
      ...line(176, 236, 324, 236, 4),
      ...barRow(309, [134], 0.50, 64), ...barRow(309, [366], -0.50, 64),
      ...line(64, 366, 208, 444, 4), ...line(436, 366, 292, 444, 4),
      ...line(86, 477, 146, 577, 3), ...line(414, 477, 354, 577, 3),
      ...barRow(534, [201], -0.44, 48), ...barRow(534, [299], 0.44, 48),
      ...line(68, 630, 208, 630, 4), ...line(292, 630, 432, 630, 4),
    ],
    bumpers: [bump(250, 341, 24)],
    gold: 11, colour: { forceGold: p => p.y === 144 || p.y === 534 },
  }), 5),

  encore('harbour', 'Harbour Chimes', 'Bank off the swinging bell across the honey.', 7202, () => ({
    movers: [{ type: 'bell', px: 250, py: 112, len: 154, r: 28, amp: 0.76, period: 3.6 }],
    honey: [honey(250, 368, 58)],
    points: [
      ...line(62, 155, 62, 380, 5), ...line(438, 155, 438, 380, 5),
      ...line(110, 326, 166, 406, 3), ...line(390, 326, 334, 406, 3),
      ...arc(250, 341, 137, 7, 0.16 * Math.PI, 0.84 * Math.PI),
      ...wave(2, 68, 432, 540, 620, 21, 8),
    ],
    gold: 12, colour: { forceGold: p => p.y === 326 || p.y === 406 },
  }), 6),

  encore('ridge', 'Pepper Express', 'Take the left toaster or the right tunnel uphill.', 7303, () => {
    const shortcut = tunnel(422, 567, 118, 215);
    const toaster = vent(116, 600, 32);
    return {
      tunnels: [shortcut], vents: [toaster], zones: [...tunnelZones(shortcut), ventZone(toaster)],
      points: [
        ...line(190, 142, 430, 142, 6),
        ...line(68, 300, 311, 174, 6),
        ...line(185, 316, 431, 222, 6),
        ...line(70, 381, 360, 500, 7),
        ...line(175, 360, 436, 419, 6),
        ...line(77, 515, 207, 476, 4),
        ...line(180, 605, 340, 551, 4),
      ],
      gold: 12, colour: { forceGold: p => p.y === 300 || p.y === 515 || p.y === 500 },
    };
  }, 6),

  encore('cellar', 'Cellar Matinee', 'Crack the top lids. Aim ahead of the turning gold.', 7404, () => ({
    moving: wheel(250, 409, 101, 12, -0.55),
    zones: [rim(250, 409, 101, 46)],
    points: [
      ...line(79, 168, 421, 168, 7),
      ...line(113, 236, 387, 236, 6),
      ...line(61, 308, 61, 516, 5), ...line(439, 308, 439, 516, 5),
      ...ring(250, 409, 46, 5),
      ...arc(250, 405, 208, 9, Math.PI * 0.20, Math.PI * 0.80),
    ],
    gold: 13, colour: {
      forceGold: p => (p.y === 168 && (p.x === 136 || p.x === 364)) ||
        (p.move && p.move.a0 % Math.PI === 0),
      shieldGold: p => p.y === 168 && (p.x === 136 || p.x === 364),
    },
  }), 6),
];
export const encoreFor = world => ENCORES.find(s => s.world === world);

export function stageById(id) {
  return STAGES.find((s) => s.id === id) || null;
}

export function worldStages(worldId) {
  return STAGES.filter((s) => s.world === worldId);
}

// ---------------------------------------------------------------------------
// Practice, Daily Board, Endless
// ---------------------------------------------------------------------------

/** First Batch with endless balls: learn the flippers without losing. */
export const PRACTICE = {
  ...BAKERY[0], id: 'practice', name: 'Practice Board', practice: true, balls: 99,
  hint: 'Endless balls. Practise aiming, flipping and nudging.',
};

/** A local-date key (not UTC: a player's day starts at their own midnight). */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hashKey(key) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const mx = (flip) => (o) => (flip ? { ...o, x: 500 - o.x } : { ...o });

/**
 * Daily Board: one non-boss stage from any world, maybe mirrored, with fresh
 * gold and green pegs. It is free for everyone, so free players also get to
 * feel Honey Harbour and Chilli Ridge.
 */
export function dailyStage(key = dayKey()) {
  const seed = hashKey(key);
  const rand = mulberry32(seed);
  const pool = STAGES.filter((s) => !s.boss && s.n > 1);
  const base = pool[Math.floor(rand() * pool.length)];
  const flip = rand() < 0.5;
  const plain = base.pegs.map((p) => {
    const q = { ...p, kind: 'blue' };
    delete q.shield;
    if (flip) {
      q.x = 500 - q.x;
      if (q.angle) q.angle = -q.angle;
      if (q.move?.orbit) q.move = { ...q.move, cx: 500 - q.move.cx, speed: -q.move.speed, a0: Math.PI - q.move.a0 };
      else if (q.move) q.move = { ...q.move, dx: -q.move.dx };
    }
    return q;
  });
  const gold = base.pegs.filter((p) => p.kind === 'gold').length;
  const lids = base.pegs.some((p) => p.shield);
  const pegs = colour(plain, gold, 2, seed & 0xffff, lids ? { shieldGold: () => rand() < 0.4 } : {});
  const m = mx(flip);
  return {
    ...base,
    id: `daily-${key}`, daily: key, name: 'Daily Board', n: 0, boss: false, seed,
    hint: `Today’s board comes from ${WORLDS.find((w) => w.id === base.world).name}.`,
    pegs,
    bumpers: base.bumpers.map(m), honey: base.honey.map(m), vents: base.vents.map(m),
    tunnels: base.tunnels.map((t) => ({ a: m(t.a), b: m(t.b) })),
    movers: base.movers.map((o) => (!flip ? { ...o } : o.type === 'bell' ? { ...o, px: 500 - o.px } : { ...o, x0: 500 - o.x1, x1: 500 - o.x0 })),
  };
}

/** Endless Rush: every non-boss stage, shuffled per run. */
export function endlessOrder(seed) {
  const rand = mulberry32(seed);
  const list = STAGES.filter((s) => !s.boss);
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
