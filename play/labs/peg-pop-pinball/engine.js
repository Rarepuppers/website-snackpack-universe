/**
 * engine.js -- Peg Pop Pinball physics. Pure: no DOM, no clock, no globals.
 *
 * Adapted from the shipped arcade pinball engine (play/pinball/engine.js):
 * the swept circle/capsule collision, Coulomb friction, low-speed restitution
 * and the angular-impulse flipper are carried over with their tuning, because
 * that code has been through a real release and a played-game bug hunt.
 * What is new here is that the table is DATA (a stage), pegs light and pop,
 * the ball is aimed from a launcher instead of plunged, and the drain turns
 * into scoring baskets for the Snack Rush finale.
 *
 * Units: 1000 = 1 metre on a toy table. y grows DOWN the board.
 * Same seed + same inputs = same result (bots and replays rely on it).
 */

export const W = 500;
export const H = 900;
export const BALL_R = 11;
export const PEG_R = 9;

export const DT = 1 / 480;
export const MAX_SUBSTEPS = 16;

export const GRAVITY = 1250;        // u/s^2 -- a steeper toy tray than the arcade cabinet
export const MAX_SPEED = 3200;
export const ROLL_FRICTION = 0.25;
export const LOW_SPEED_E = 150;
export const LOW_SPEED_E_MIN = 0.2;

export const LAUNCH = { x: 250, y: 52, speed: 900, minAngle: -1.35, maxAngle: 1.35 };
export const FLIP_ZONE_Y = 690;     // crossing this line downward pops lit pegs
export const BUMPER_KICK = 420;
export const NUDGE_IMPULSE = 300;
export const STALL_SECONDS = 2.6;   // no new hit for this long -> pop lit pegs
export const RESCUE_SECONDS = 7;    // still no progress -> push the ball down

export const MAT = {
  wood: { e: 0.4, mu: 0.12 },
  peg: { e: 0.62, mu: 0.08 },
  bumper: { e: 0.55, mu: 0.15 },
  flipper: { e: 0.55, mu: 0.35 },
  door: { e: 0.5, mu: 0.1 },
  bell: { e: 0.7, mu: 0.1 },
  cart: { e: 0.55, mu: 0.2 },
  bale: { e: 0.2, mu: 0.3 },
};

/**
 * The four balls. Each has two traits: a bounce/weight change the physics
 * feels, plus one rule. Traits stay small so every stage is fair with any ball.
 */
export const BALLS = {
  marble: { id: 'marble', name: 'Marble', traits: ['Steady weight', 'Aim guide shows one more bounce'], pegE: 0, gravity: 1, flipper: 1, lidBreaker: false, guideBonus: 1 },
  gumball: { id: 'gumball', name: 'Gumball', traits: ['Bouncier off pegs', 'Floats a little'], pegE: 0.1, gravity: 0.92, flipper: 1, lidBreaker: false, guideBonus: 0 },
  acorn: { id: 'acorn', name: 'Acorn', traits: ['Soft bounce', 'Stronger flips'], pegE: -0.1, gravity: 1, flipper: 1.15, lidBreaker: false, guideBonus: 0 },
  jawbreaker: { id: 'jawbreaker', name: 'Jawbreaker', traits: ['Heavy drop', 'Breaks lids in one hit'], pegE: -0.04, gravity: 1.08, flipper: 1.05, lidBreaker: true, guideBonus: 0 },
  golden: { id: 'golden', name: 'Golden Marble', traits: ['Marble traits', 'For 3 stars on every stage'], pegE: 0, gravity: 1, flipper: 1, lidBreaker: false, guideBonus: 1 },
};

export const HONEY_DRAG = 3.2;        // 1/s velocity decay inside a honey patch
export const TUNNEL_R = 15;           // pepper tunnel mouth: entry when the ball centre is inside
export const VENT_HALF_H = 14;
export const POWER_SECONDS = { magnet: 2.4, iron: 2.6 };
export const BALE = { y: 872, x0: 120, x1: 380, kick: 760 };

const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Flippers sit low on a portrait board. The drain gap is measured between the
 * tips' INNER edges, not their centres: the arcade table once shipped a gap
 * narrower than the ball, so no ball could ever drain. Here the clear gap is
 * 2 * (250 - tipX) - 2 * tipR = 31 units against a 22-unit ball.
 */
export const FLIPPERS = {
  left: { id: 'left', pivot: { x: 162, y: 812 }, length: 76, baseR: 12, tipR: 7, restAngle: deg(30), endAngle: deg(-22) },
  right: { id: 'right', pivot: { x: 338, y: 812 }, length: 76, baseR: 12, tipR: 7, restAngle: deg(150), endAngle: deg(202) },
};
export const FLIPPER_MOTOR = { upMaxVel: 28, upAccel: 900, downMaxVel: 12, downAccel: 260 };

export function flipperTip(f) {
  return { x: f.pivot.x + Math.cos(f.angle) * f.length, y: f.pivot.y + Math.sin(f.angle) * f.length };
}

/** The 5 Snack Rush baskets: they replace the drain and slide as a row. */
export const BASKETS = { y: 862, values: [1, 2, 5, 2, 1], width: 78, travel: 46, period: 3.2 };

export function basketLayout(time, still = false) {
  const off = still ? 0 : Math.sin((time / BASKETS.period) * Math.PI * 2) * BASKETS.travel;
  const n = BASKETS.values.length;
  const span = BASKETS.width * n;
  const left = W / 2 - span / 2 + off;
  return BASKETS.values.map((v, i) => ({ value: v, x0: left + i * BASKETS.width, x1: left + (i + 1) * BASKETS.width }));
}

// ---------------------------------------------------------------------------
// PRNG (mulberry32, as everywhere else in the arcade)
// ---------------------------------------------------------------------------

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Swept collision (from play/pinball/engine.js)
// ---------------------------------------------------------------------------

function applyFriction(ball, nx, ny, mu, normalImpulse) {
  const tx = -ny;
  const ty = nx;
  const vt = ball.vx * tx + ball.vy * ty;
  if (Math.abs(vt) < 1e-6) return;
  const maxJt = Math.abs(mu * normalImpulse);
  const jt = clamp(-vt, -maxJt, maxJt);
  ball.vx += jt * tx;
  ball.vy += jt * ty;
}

function effectiveE(e, impactSpeed) {
  if (impactSpeed >= LOW_SPEED_E) return e;
  const t = clamp(impactSpeed / LOW_SPEED_E, 0, 1);
  return LOW_SPEED_E_MIN + (e - LOW_SPEED_E_MIN) * t;
}

function sweepCircle(px, py, vx, vy, dt, cx, cy, cr, R) {
  const sum = cr + R;
  const dx = px - cx;
  const dy = py - cy;
  const cc = dx * dx + dy * dy - sum * sum;
  if (cc < 0) {
    const d = Math.hypot(dx, dy) || 1e-6;
    return { t: 0, nx: dx / d, ny: dy / d, depth: sum - d };
  }
  const a = vx * vx + vy * vy;
  if (a < 1e-12) return null;
  const b = 2 * (dx * vx + dy * vy);
  if (b >= 0) return null;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > dt) return null;
  const hx = px + vx * t - cx;
  const hy = py + vy * t - cy;
  const d = Math.hypot(hx, hy) || 1e-6;
  return { t, nx: hx / d, ny: hy / d, depth: 0 };
}

/** Swept circle against a capsule (segment with half-thickness th). */
function sweepSegment(px, py, vx, vy, dt, ax, ay, bx, by, R) {
  const ex = bx - ax;
  const ey = by - ay;
  const len2 = ex * ex + ey * ey;
  if (len2 < 1e-9) return sweepCircle(px, py, vx, vy, dt, ax, ay, 0, R);
  const len = Math.sqrt(len2);
  let nx = ey / len;
  let ny = -ex / len;
  const d = (px - ax) * nx + (py - ay) * ny;
  const sign = d >= 0 ? 1 : -1;
  nx *= sign;
  ny *= sign;
  const dist = d * sign;
  let best = null;
  const vn = vx * nx + vy * ny;
  if (dist < R && dist > -R) {
    const s = ((px - ax) * ex + (py - ay) * ey) / len2;
    if (s >= 0 && s <= 1) best = { t: 0, nx, ny, depth: R - dist };
  }
  if (!best && vn < 0) {
    const t = (R - dist) / vn;
    if (t >= 0 && t <= dt) {
      const hx = px + vx * t;
      const hy = py + vy * t;
      const s = ((hx - ax) * ex + (hy - ay) * ey) / len2;
      if (s >= 0 && s <= 1) best = { t, nx, ny, depth: 0 };
    }
  }
  for (const [cx, cy] of [[ax, ay], [bx, by]]) {
    const hit = sweepCircle(px, py, vx, vy, dt, cx, cy, 0, R);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
}

function sweepShape(shape, px, py, vx, vy, dt) {
  if (shape.type === 'segment') {
    return sweepSegment(px, py, vx, vy, dt, shape.ax, shape.ay, shape.bx, shape.by, BALL_R + (shape.th || 0));
  }
  return sweepCircle(px, py, vx, vy, dt, shape.x, shape.y, shape.r, BALL_R);
}

// ---------------------------------------------------------------------------
// Table geometry
// ---------------------------------------------------------------------------

const seg = (ax, ay, bx, by, mat, kind, extra) => ({
  type: 'segment', ax, ay, bx, by, e: MAT[mat].e, mu: MAT[mat].mu, kind: kind || 'wall', th: 0, ...extra,
});

/** The tray: side walls, a lid over the launcher, inlane guides to the flippers. */
export const WALLS = [
  // Side walls run below the drain line, so a ball rolling under an inlane
  // guide (folded flippers) still drains instead of leaving the tray.
  seg(20, 20, 20, 940, 'wood'),
  seg(480, 20, 480, 940, 'wood'),
  seg(20, 20, 480, 20, 'wood'),
  // Inlane guides end on the TOP SURFACE of each flipper base (pivot minus
  // baseR along the rest-pose normal). Ending at the pivot centre left a
  // 12-unit step, and ending short left a notch: bots parked balls in both.
  seg(20, 700, 156, 801.6, 'wood'),
  seg(480, 700, 344, 801.6, 'wood'),
];

/** During the finale the flippers fold away and the floor gets basket walls. */
export const RUSH_WALLS = [];

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

function makeBall(x, y, vx, vy, extra = false) {
  return { id: 0, x, y, vx, vy, alive: true, extra, lastY: y, inZone: false, honey: false, warpCd: 0, ventCd: 0 };
}

/** Where a moving peg or mover is at time t. Pure, so the renderer can ask too. */
export function moverPose(m, t) {
  if (m.type === 'bell') {
    const a = m.amp * Math.sin((t / m.period) * Math.PI * 2 + (m.phase || 0));
    return { x: m.px + Math.sin(a) * m.len, y: m.py + Math.cos(a) * m.len, angle: a };
  }
  // cart: slides left and right along y
  const mid = (m.x0 + m.x1) / 2;
  const half = (m.x1 - m.x0) / 2;
  return { x: mid + Math.sin((t / m.period) * Math.PI * 2 + (m.phase || 0)) * half, y: m.y, angle: 0 };
}

function placeMovingPeg(p, world) {
  const mv = p.move;
  if (mv.orbit) {
    const a = mv.a0 + mv.speed * world.time;
    p.x = mv.cx + Math.cos(a) * mv.r;
    p.y = mv.cy + Math.sin(a) * mv.r;
  } else if (mv.mover != null) {
    const pose = moverPose(world.movers[mv.mover], world.time);
    p.x = pose.x + mv.dx;
    p.y = pose.y + mv.dy;
  }
}

/**
 * Build a world from a stage. Stage pegs are { x, y, kind, shape?, ... } where
 * kind is gold | blue | green and shape is 'round' (default) or 'bar'.
 */
export function createWorld(stage, seed = 1, opts = {}) {
  const pegs = stage.pegs.map((p, i) => ({
    id: i,
    x: p.x, y: p.y,
    kind: p.kind,
    shape: p.shape || 'round',
    angle: p.angle || 0,
    len: p.len || 34,
    shield: p.shield ? 1 : 0,   // a lid: the first hit only cracks it
    move: p.move || null,       // { orbit, cx, cy, r, a0, speed } or { mover, dx, dy }
    state: 'idle',              // idle | lit | popped
    hits: 0,
  }));
  const world = {
    ball: BALLS[opts.ball] || BALLS.marble,
    assist: !!opts.assist,
    movers: (stage.movers || []).map((m, i) => ({ id: i, ...m })),
    honey: (stage.honey || []).map((h) => ({ ...h })),
    tunnels: (stage.tunnels || []).map((t) => ({ a: { ...t.a }, b: { ...t.b } })),
    vents: (stage.vents || []).map((v) => ({ ...v })),
    magnetUntil: -1,
    ironUntil: -1,
    bale: false,
  };
  return Object.assign(world, {
    seed: seed >>> 0,
    rand: mulberry32(seed >>> 0),
    time: 0,
    phase: 'aim',               // aim | shot | rush | done
    aim: 0,
    pegs,
    bumpers: (stage.bumpers || []).map((b, i) => ({ id: i, x: b.x, y: b.y, r: b.r || 20 })),
    doors: (stage.doors || []).map((d, i) => ({ id: i, ...d, open: false })),
    walls: (stage.walls || []).map((w) => seg(w.ax, w.ay, w.bx, w.by, 'wood', 'wall', { th: w.th || 4 })),
    balls: [],
    flippers: {
      left: { ...FLIPPERS.left, angle: FLIPPERS.left.restAngle, angVel: 0, held: false },
      right: { ...FLIPPERS.right, angle: FLIPPERS.right.restAngle, angVel: 0, held: false },
    },
    flippersDown: false,        // folded away for the finale or when saves run out
    rush: false,
    lastProgress: 0,            // time of the last new peg hit or flipper strike
    stallPopped: false,
    events: [],
  });
}

// ---------------------------------------------------------------------------
// Host powers (charged by green pegs; rules.js decides which one fires)
// ---------------------------------------------------------------------------

/** Honey Magnet: live balls are drawn toward the nearest unlit gold peg. */
export function startMagnet(world) {
  world.magnetUntil = world.time + POWER_SECONDS.magnet;
  world.events.push({ type: 'power-on', power: 'magnet' });
}

/** Cast-Iron Ball: pegs stop deflecting the ball; it lights everything it rolls through. */
export function startIron(world) {
  world.ironUntil = world.time + POWER_SECONDS.iron;
  world.events.push({ type: 'power-on', power: 'iron' });
}

/** Hay Bale: one soft catch over the drain for the rest of this shot. */
export function placeBale(world) {
  world.bale = true;
  world.events.push({ type: 'power-on', power: 'bale' });
}

/** Snowburst: light every idle peg within r of (x, y). */
export function snowburst(world, x, y, r = 92) {
  const ball = { extra: false };
  for (const p of world.pegs) {
    if (p.state !== 'idle' || Math.hypot(p.x - x, p.y - y) > r) continue;
    if (p.shield && p.hits === 0) p.hits = 1;
    hitPeg(world, p, ball);
  }
  world.events.push({ type: 'power-on', power: 'frost', x, y, r });
}

export function aimVector(angle) {
  // angle 0 = straight down; positive = toward the right wall.
  return { vx: Math.sin(angle) * LAUNCH.speed, vy: Math.cos(angle) * LAUNCH.speed };
}

export function fire(world, angle) {
  if (world.phase !== 'aim') return false;
  const a = clamp(angle, LAUNCH.minAngle, LAUNCH.maxAngle);
  const v = aimVector(a);
  world.balls = [makeBall(LAUNCH.x + Math.sin(a) * 24, LAUNCH.y + Math.cos(a) * 24, v.vx, v.vy)];
  world.phase = 'shot';
  world.bale = false;
  world.magnetUntil = -1;
  world.ironUntil = -1;
  world.lastProgress = world.time;
  world.stallPopped = false;
  world.events.push({ type: 'fire', angle: a });
  return true;
}

export function splitBall(world, ball) {
  for (const dir of [-1, 1]) {
    const s = Math.hypot(ball.vx, ball.vy) || 400;
    const a = Math.atan2(ball.vy, ball.vx) + dir * 0.5;
    const b = makeBall(ball.x + dir * 4, ball.y, Math.cos(a) * s, Math.sin(a) * s, true);
    b.id = world.balls.length; // Stable until the shot ends, including split balls.
    world.balls.push(b);
  }
  world.events.push({ type: 'split', x: ball.x, y: ball.y });
}

export function nudge(world, dx, dy) {
  for (const b of world.balls) {
    if (!b.alive) continue;
    b.vx += dx * NUDGE_IMPULSE;
    b.vy += dy * NUDGE_IMPULSE;
  }
  world.events.push({ type: 'nudge', dx, dy });
}

/** Pop every lit peg, top to bottom, as one cascade. */
export function popLit(world, reason) {
  const lit = world.pegs.filter((p) => p.state === 'lit');
  if (!lit.length) return 0;
  lit.sort((a, b) => a.y - b.y);
  for (const p of lit) p.state = 'popped';
  world.events.push({ type: 'pop', ids: lit.map((p) => p.id), reason });
  return lit.length;
}

export function startRush(world) {
  world.rush = true;
  world.flippersDown = true;
  world.events.push({ type: 'rush' });
}

// ---------------------------------------------------------------------------
// Flippers (from play/pinball/engine.js)
// ---------------------------------------------------------------------------

function stepFlipper(f, held, dt, down) {
  const active = held && !down;
  f.held = active;
  const target = down ? f.restAngle + (f.id === 'left' ? deg(25) : -deg(25)) : active ? f.endAngle : f.restAngle;
  const m = FLIPPER_MOTOR;
  const toward = target - f.angle;
  if (Math.abs(toward) < 1e-5) {
    f.angle = target;
    f.angVel = 0;
    return;
  }
  const dir = Math.sign(toward);
  const accel = active ? m.upAccel : m.downAccel;
  const maxVel = active ? m.upMaxVel : m.downMaxVel;
  f.angVel += dir * accel * dt;
  f.angVel = clamp(f.angVel, -maxVel, maxVel);
  const next = f.angle + f.angVel * dt;
  if ((dir > 0 && next >= target) || (dir < 0 && next <= target)) {
    f.angle = target;
    f.angVel = 0;
  } else {
    f.angle = next;
  }
}

function resolveFlipper(ball, f, world) {
  if (world.flippersDown) return;
  const tip = flipperTip(f);
  const ex = tip.x - f.pivot.x;
  const ey = tip.y - f.pivot.y;
  const len2 = ex * ex + ey * ey;
  let s = ((ball.x - f.pivot.x) * ex + (ball.y - f.pivot.y) * ey) / len2;
  s = clamp(s, 0, 1);
  const px = f.pivot.x + ex * s;
  const py = f.pivot.y + ey * s;
  const surfaceR = f.baseR + (f.tipR - f.baseR) * s;
  let dx = ball.x - px;
  let dy = ball.y - py;
  let dist = Math.hypot(dx, dy);
  const minDist = surfaceR + BALL_R;
  if (dist >= minDist) return;
  if (dist < 1e-6) { dx = 0; dy = -1; dist = 1e-6; }
  const nx = dx / dist;
  const ny = dy / dist;
  const rx = px - f.pivot.x;
  const ry = py - f.pivot.y;
  const svx = -f.angVel * ry;
  const svy = f.angVel * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  ball.x = px + nx * minDist;
  ball.y = py + ny * minDist;
  if (vn > 0) return;
  const descending = ball.vy > 0;
  const e = effectiveE(MAT.flipper.e, Math.abs(vn));
  const j = -(1 + e) * vn;
  ball.vx += j * nx;
  ball.vy += j * ny;
  const tx = -ny;
  const ty = nx;
  const vt = (ball.vx - svx) * tx + (ball.vy - svy) * ty;
  // Grip only matters while the flipper swings. A still flipper with full grip
  // held a ball balanced on top of its pivot forever (no rolling model here).
  const mu = Math.abs(f.angVel) > 1 ? MAT.flipper.mu : 0.03;
  const maxJt = Math.abs(mu * j);
  ball.vx += clamp(-vt, -maxJt, maxJt) * tx;
  ball.vy += clamp(-vt, -maxJt, maxJt) * ty;
  // A strike is a flipper swinging UP into the ball. A ball resting on a
  // raised flipper touches it every step and must not count.
  const swinging = f.held && Math.abs(f.angVel) > 4;
  if (swinging && world.ball.flipper !== 1) {
    ball.vx += j * nx * (world.ball.flipper - 1);
    ball.vy += j * ny * (world.ball.flipper - 1);
  }
  if (swinging && Math.abs(vn) > 200) {
    world.events.push({ type: 'flip', ballId: ball.id, descending, id: f.id, speed: Math.abs(vn), extra: ball.extra });
    world.lastProgress = world.time;
  } else if (Math.abs(vn) > 120) {
    world.events.push({ type: 'flipper-touch', id: f.id });
  }
}

// ---------------------------------------------------------------------------
// Step
// ---------------------------------------------------------------------------

function pegShape(p, e = MAT.peg.e) {
  if (p.shape === 'bar') {
    const dx = Math.cos(p.angle) * p.len / 2;
    const dy = Math.sin(p.angle) * p.len / 2;
    return { type: 'segment', ax: p.x - dx, ay: p.y - dy, bx: p.x + dx, by: p.y + dy, th: 6, e, mu: MAT.peg.mu, kind: 'peg', peg: p };
  }
  return { type: 'circle', x: p.x, y: p.y, r: PEG_R, e, mu: MAT.peg.mu, kind: 'peg', peg: p };
}

/** Distance from (x, y) to a peg's surface (bar pegs are capsules). */
function pegDistance(p, x, y) {
  if (p.shape !== 'bar') return Math.hypot(x - p.x, y - p.y) - PEG_R;
  const dx = Math.cos(p.angle) * p.len / 2;
  const dy = Math.sin(p.angle) * p.len / 2;
  const ex = 2 * dx;
  const ey = 2 * dy;
  const s = clamp(((x - (p.x - dx)) * ex + (y - (p.y - dy)) * ey) / (ex * ex + ey * ey), 0, 1);
  return Math.hypot(x - (p.x - dx + ex * s), y - (p.y - dy + ey * s)) - 6;
}

function buildShapes(world) {
  const shapes = world.rush ? WALLS.slice(0, 3).concat(RUSH_WALLS) : WALLS.slice();
  for (const w of world.walls) shapes.push(w);
  const iron = world.ironUntil > world.time;
  const pegE = clamp(MAT.peg.e + world.ball.pegE, 0.3, 0.85);
  if (!iron) for (const p of world.pegs) if (p.state !== 'popped') shapes.push(pegShape(p, pegE));
  if (world.bale && !world.rush) shapes.push(seg(BALE.x0, BALE.y, BALE.x1, BALE.y, 'bale', 'bale', { th: 6 }));
  for (const b of world.bumpers) shapes.push({ type: 'circle', x: b.x, y: b.y, r: b.r, e: MAT.bumper.e, mu: MAT.bumper.mu, kind: 'bumper', bumper: b });
  for (const d of world.doors) {
    if (d.open) continue;
    shapes.push({ type: 'segment', ax: d.ax, ay: d.ay, bx: d.bx, by: d.by, th: 5, e: MAT.door.e, mu: MAT.door.mu, kind: 'door' });
  }
  return shapes;
}

function hitPeg(world, p, ball) {
  if (p.state !== 'idle') {
    world.events.push({ type: 'peg-rehit', id: p.id });
    return;
  }
  p.hits += 1;
  if (p.shield && p.hits === 1 && !world.ball.lidBreaker) {
    world.events.push({ type: 'crack', id: p.id, x: p.x, y: p.y });
    world.lastProgress = world.time;
    return;
  }
  p.state = 'lit';
  world.lastProgress = world.time;
  world.stallPopped = false;
  world.events.push({ type: 'peg', ballId: ball.id, id: p.id, kind: p.kind, x: p.x, y: p.y, extra: ball.extra });
}

function resolveImpact(world, ball, shape, hit) {
  const vn = ball.vx * hit.nx + ball.vy * hit.ny;
  const impactSpeed = Math.abs(vn);
  if (vn < 0) {
    const e = effectiveE(shape.e, impactSpeed);
    const j = -(1 + e) * vn;
    ball.vx += j * hit.nx;
    ball.vy += j * hit.ny;
    applyFriction(ball, hit.nx, hit.ny, shape.mu, j);
  }
  if (shape.kind === 'peg') {
    hitPeg(world, shape.peg, ball);
  } else if (shape.kind === 'bale') {
    ball.vy = -BALE.kick;
    ball.vx *= 0.6;
    world.bale = false;
    world.lastProgress = world.time;
    world.events.push({ type: 'bale', x: ball.x });
  } else if (shape.kind === 'bumper') {
    ball.vx += hit.nx * BUMPER_KICK;
    ball.vy += hit.ny * BUMPER_KICK;
    world.events.push({ type: 'bumper', id: shape.bumper.id, x: shape.bumper.x, y: shape.bumper.y });
  } else if (impactSpeed > 300) {
    world.events.push({ type: 'wall', speed: impactSpeed });
  }
}

function integrateBall(world, ball, shapes, dt) {
  ball.vy += GRAVITY * world.ball.gravity * dt;
  if (world.magnetUntil > world.time) {
    let best = null;
    let bestD = Infinity;
    for (const p of world.pegs) {
      if (p.state !== 'idle' || p.kind !== 'gold') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD > 1) {
      const pull = 1900;
      ball.vx += ((best.x - ball.x) / bestD) * pull * dt;
      ball.vy += ((best.y - ball.y) / bestD) * pull * dt;
    }
  }
  let decay = Math.exp(-ROLL_FRICTION * dt);
  if (ball.honey) decay *= Math.exp(-HONEY_DRAG * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  let remaining = dt;
  for (let iter = 0; iter < 6 && remaining > 1e-7; iter += 1) {
    let best = null;
    let bestShape = null;
    for (const shape of shapes) {
      const hit = sweepShape(shape, ball.x, ball.y, ball.vx, ball.vy, remaining);
      if (hit && (!best || hit.t < best.t)) { best = hit; bestShape = shape; }
    }
    if (!best) {
      ball.x += ball.vx * remaining;
      ball.y += ball.vy * remaining;
      remaining = 0;
      break;
    }
    ball.x += ball.vx * best.t;
    ball.y += ball.vy * best.t;
    remaining -= best.t;
    if (best.depth > 0) {
      ball.x += best.nx * (best.depth + 0.01);
      ball.y += best.ny * (best.depth + 0.01);
    }
    resolveImpact(world, ball, bestShape, best);
  }
  // Always spend the remainder: a run of t=0 contacts must not freeze the ball.
  if (remaining > 1e-7) {
    ball.x += ball.vx * remaining;
    ball.y += ball.vy * remaining;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_SPEED) {
    ball.vx = (ball.vx / speed) * MAX_SPEED;
    ball.vy = (ball.vy / speed) * MAX_SPEED;
  }
}

/**
 * Advance by exactly DT. input = { left, right }. Mutates and returns world.
 */
export function step(world, input, dt = DT) {
  world.time += dt;
  stepFlipper(world.flippers.left, !!input.left, dt, world.flippersDown);
  stepFlipper(world.flippers.right, !!input.right, dt, world.flippersDown);

  for (const d of world.doors) {
    const t = (world.time + (d.phase || 0)) % d.period;
    const open = t < d.openFor;
    if (open !== d.open) {
      d.open = open;
      world.events.push({ type: open ? 'door-open' : 'door-close', id: d.id });
    }
  }

  for (const p of world.pegs) if (p.move && p.state !== 'popped') placeMovingPeg(p, world);

  if (world.phase !== 'shot' && world.phase !== 'rush') return world;

  const shapes = buildShapes(world);
  for (const ball of world.balls) {
    if (!ball.alive) continue;
    const prevY = ball.y;
    integrateBall(world, ball, shapes, dt);
    resolveFlipper(ball, world.flippers.left, world);
    resolveFlipper(ball, world.flippers.right, world);
    for (const m of world.movers) resolveMover(world, ball, m, dt);
    stepGimmicks(world, ball, dt);

    // Falling into the flipper zone pops what this ball has lit so far.
    if (!world.rush && prevY < FLIP_ZONE_Y && ball.y >= FLIP_ZONE_Y && ball.vy > 0) {
      world.events.push({ type: 'zone', extra: ball.extra });
      popLit(world, 'zone');
    }

    if (world.rush && ball.y > BASKETS.y) {
      const row = basketLayout(world.time, world.assist);
      const basket = row.find((b) => ball.x >= b.x0 && ball.x < b.x1);
      ball.alive = false;
      world.events.push({ type: 'basket', value: basket ? basket.value : 1, x: ball.x });
      continue;
    }

    if (ball.y - BALL_R > H) {
      ball.alive = false;
      world.events.push({ type: 'drain', ballId: ball.id, extra: ball.extra });
    }

    // Safety net: nothing may leave the tray.
    if (ball.alive && (ball.x < 20 || ball.x > 480 || ball.y < 20)) {
      world.events.push({ type: 'escaped', x: ball.x, y: ball.y });
      ball.x = clamp(ball.x, 20 + BALL_R, 480 - BALL_R);
      ball.y = Math.max(ball.y, 20 + BALL_R);
      ball.vx *= 0.3;
      ball.vy = Math.abs(ball.vy) * 0.3;
    }
  }

  // Anti-soft-lock: a ball wedged between pegs, or juggling with no progress.
  const idle = world.time - world.lastProgress;
  if (!world.rush && idle > STALL_SECONDS && !world.stallPopped) {
    world.stallPopped = true;
    if (popLit(world, 'stall')) world.lastProgress = world.time;
  }
  if (idle > RESCUE_SECONDS) {
    // Lit pegs can form the pocket the ball is stuck in: pop them first.
    popLit(world, 'stall');
    world.stallPopped = false;
    // A resting ball is usually ON something, so pushing it down does
    // nothing: lift it and send it sideways off whatever it sits on.
    for (const b of world.balls) {
      if (!b.alive) continue;
      b.vx += (world.rand() < 0.5 ? -1 : 1) * (300 + world.rand() * 200);
      b.vy -= 250;
    }
    world.lastProgress = world.time;
    world.events.push({ type: 'rescue' });
  }

  if (!world.balls.some((b) => b.alive)) {
    if (!world.rush) popLit(world, 'end');
    world.events.push({ type: world.rush ? 'rush-end' : 'shot-end' });
    world.phase = world.rush ? 'done' : 'aim';
    world.balls = [];
  }
  return world;
}

/**
 * A moving obstacle (swinging bell, Rat King's cart). It is resolved as an
 * overlap after the swept step, using the obstacle's own velocity, so a
 * slow-moving solid can push the ball without tunnelling at 480 Hz.
 */
function resolveMover(world, ball, m, dt) {
  const now = moverPose(m, world.time);
  const before = moverPose(m, world.time - dt);
  const mvx = (now.x - before.x) / dt;
  const mvy = (now.y - before.y) / dt;
  let px = now.x;
  let py = now.y;
  let reach = m.r;
  if (m.type === 'cart') {
    px = clamp(ball.x, now.x - m.w / 2, now.x + m.w / 2);
    py = now.y;
    reach = m.th;
  }
  let dx = ball.x - px;
  let dy = ball.y - py;
  let d = Math.hypot(dx, dy);
  const min = reach + BALL_R;
  if (d >= min + 1) {
    if (ball.restT) ball.restT = Math.max(0, ball.restT - dt * 0.5);
    return;
  }
  if (d < 1e-6) { dx = 0; dy = -1; d = 1e-6; }
  const nx = dx / d;
  const ny = dy / d;
  // A ball riding on top of a mover would ride it forever: after a second of
  // resting contact the mover shrugs it off sideways (Rat King tips his cart).
  if (ny < -0.5) {
    ball.restT = (ball.restT || 0) + dt;
    if (ball.restT > 1.2) {
      ball.restT = 0;
      // Low and wide: a high toss bounced off the pegs above back onto the cart.
      ball.vy = -240;
      ball.vx = (ball.x >= now.x ? 1 : -1) * 560;
      world.events.push({ type: 'tip', mover: m.type, x: ball.x, y: ball.y });
      return;
    }
  }
  if (d >= min) return;
  ball.x = px + nx * (min + 0.01);
  ball.y = py + ny * (min + 0.01);
  const rvx = ball.vx - mvx;
  const rvy = ball.vy - mvy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const mat = MAT[m.type] || MAT.wood;
  const j = -(1 + effectiveE(mat.e, -vn)) * vn;
  ball.vx += j * nx;
  ball.vy += j * ny;
  applyFriction(ball, nx, ny, mat.mu, j);
  if (-vn > 140) world.events.push({ type: m.type, ballId: ball.id, id: m.id, x: ball.x, y: ball.y, speed: -vn });
}

/** Honey, pepper tunnels, toaster vents and the Cast-Iron overlap check. */
function stepGimmicks(world, ball, dt) {
  const inHoney = world.honey.some((h) => Math.hypot(ball.x - h.x, ball.y - h.y) < h.r);
  if (inHoney && !ball.honey) world.events.push({ type: 'honey', x: ball.x, y: ball.y });
  ball.honey = inHoney;

  ball.warpCd = Math.max(0, ball.warpCd - dt);
  if (ball.warpCd <= 0) {
    for (const t of world.tunnels) {
      for (const [from, to] of [[t.a, t.b], [t.b, t.a]]) {
        if (Math.hypot(ball.x - from.x, ball.y - from.y) > TUNNEL_R) continue;
        const sp = Math.max(320, Math.hypot(ball.vx, ball.vy));
        const dir = Math.atan2(ball.vy, ball.vx);
        ball.x = to.x + Math.cos(dir) * (TUNNEL_R + 2);
        ball.y = to.y + Math.sin(dir) * (TUNNEL_R + 2);
        ball.vx = Math.cos(dir) * sp;
        ball.vy = Math.sin(dir) * sp;
        ball.warpCd = 0.5;
        world.lastProgress = world.time;
        world.events.push({ type: 'warp', ax: from.x, ay: from.y, bx: to.x, by: to.y });
        break;
      }
      if (ball.warpCd > 0) break;
    }
  }

  ball.ventCd = Math.max(0, ball.ventCd - dt);
  if (ball.ventCd <= 0) {
    for (const v of world.vents) {
      if (Math.abs(ball.x - v.x) > v.w || Math.abs(ball.y - v.y) > VENT_HALF_H) continue;
      ball.vy = -(680 + world.rand() * 260);
      ball.vx = clamp(ball.vx * 0.4 + (world.rand() - 0.5) * 520, -420, 420);
      ball.ventCd = 0.6;
      world.lastProgress = world.time;
      world.events.push({ type: 'vent', x: v.x, y: v.y });
      break;
    }
  }

  if (world.ironUntil > world.time) {
    for (const p of world.pegs) {
      if (p.state === 'idle' && pegDistance(p, ball.x, ball.y) < BALL_R) {
        if (p.shield && p.hits === 0) p.hits = 1;
        hitPeg(world, p, ball);
      }
    }
  }
}

export function advance(world, input, realDt, timeScale = 1) {
  world._acc = (world._acc || 0) + Math.min(realDt, 0.4) * timeScale;
  let steps = 0;
  const cap = Math.max(MAX_SUBSTEPS, Math.ceil(realDt * timeScale / DT));
  while (world._acc >= DT && steps < cap) {
    step(world, input, DT);
    world._acc -= DT;
    steps += 1;
  }
  return world;
}

export function drainEvents(world) {
  const e = world.events;
  world.events = [];
  return e;
}

/**
 * Aim guide: trace a ghost ball from the launcher, through its first peg (or
 * bumper) contact and one bounce after it. Uses the real solver on a throwaway
 * copy. Stop at the first random vent launch. Host effects can change the live shot.
 */
export function tracePath(world, angle, { afterHits = 1, maxTime = 1.6 } = {}) {
  const ghost = {
    ...world,
    rand: mulberry32(1),
    pegs: world.pegs.map((p) => ({ ...p })),
    doors: world.doors.map((d) => ({ ...d })),
    balls: [],
    events: [],
    phase: 'aim',
    flippersDown: true,
  };
  fire(ghost, angle);
  const pts = [];
  let hits = 0;
  let firstHit = -1;
  let shapes = buildShapes(ghost);
  let moving = shapes.filter(s => s.peg?.move);
  for (let i = 0; i < maxTime / DT; i += 1) {
    const b = ghost.balls[0];
    if (!b) break;
    ghost.time += DT;
    // buildShapes copies coordinates. Updating the peg alone leaves a frozen collider.
    for (const shape of moving) {
      const p = shape.peg;
      placeMovingPeg(p, ghost);
      if (shape.type === 'circle') { shape.x = p.x; shape.y = p.y; }
      else Object.assign(shape, pegShape(p, shape.e));
    }
    for (const d of ghost.doors) {
      const open = (ghost.time + (d.phase || 0)) % d.period < d.openFor;
      if (open !== d.open) {
        d.open = open;
        shapes = buildShapes(ghost);
        moving = shapes.filter(s => s.peg?.move);
      }
    }
    const before = ghost.events.length;
    integrateBall(ghost, b, shapes, DT);
    for (const m of ghost.movers) resolveMover(ghost, b, m, DT);
    stepGimmicks(ghost, b, DT);
    if (i % 6 === 0) pts.push({ x: b.x, y: b.y, time: ghost.time });
    const evs = ghost.events.slice(before);
    if (evs.some(e => e.type === 'vent')) break;
    if (evs.some((e) => e.type === 'peg' || e.type === 'peg-rehit' || e.type === 'bumper' || e.type === 'crack')) {
      hits += 1;
      if (firstHit < 0) firstHit = pts.length;
      if (hits > afterHits) break;
    }
    if (b.y > FLIP_ZONE_Y) break;
  }
  return { pts, firstHit };
}

// QA aim scoring uses the same time and position as the guide, without moving live pegs.
export function guidePasses(world, peg, pts) {
  const target = peg.move ? { ...peg } : peg;
  const clock = { movers: world.movers, time: world.time };
  return pts.some(q => {
    if (target.move) {
      clock.time = q.time;
      placeMovingPeg(target, clock);
    }
    return Math.hypot(q.x - target.x, q.y - target.y) < 24;
  });
}
