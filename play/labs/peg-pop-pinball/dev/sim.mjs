/**
 * dev/sim.mjs -- balance bots. Plays every stage headlessly, deterministically.
 *
 *   node dev/sim.mjs              careful bot, 20 seeds per stage
 *   node dev/sim.mjs --bot random random aim, lazy flips
 *   node dev/sim.mjs --seeds 5 --stage bh-03
 *   node dev/sim.mjs --same       determinism check (same seed twice)
 *
 * The careful bot looks ahead with the real solver (like a player using the
 * aim guide) and flips when a ball nears a flipper. Its results are an upper
 * band for a good human, the random bot a lower band.
 */

import { createWorld, step, drainEvents, tracePath, DT, LAUNCH, FLIPPERS, basketLayout } from '../engine.js';
import { createRun, takeShot, applyEvents, beginRush } from '../rules.js';
import { STAGES } from '../stages.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BOT = opt('--bot', 'careful');
const SEEDS = Number(opt('--seeds', 20));
const ONLY = opt('--stage', null);

function chooseAim(world, rand, bot) {
  if (bot === 'random') return LAUNCH.minAngle + rand() * (LAUNCH.maxAngle - LAUNCH.minAngle);
  // Careful: score candidate angles by idle gold pegs the guide path touches.
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i <= 36; i += 1) {
    const a = LAUNCH.minAngle + ((LAUNCH.maxAngle - LAUNCH.minAngle) * i) / 36 + (rand() - 0.5) * 0.02;
    const { pts } = tracePath(world, a, { afterHits: 3, maxTime: 1.8 });
    let s = 0;
    for (const p of world.pegs) {
      if (p.state !== 'idle') continue;
      const near = pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 24);
      if (near) s += p.kind === 'gold' ? 10 : p.kind === 'green' ? 4 : 1;
    }
    s += rand() * 0.5;
    if (s > bestScore) { bestScore = s; best = a; }
  }
  return best;
}

function flipInput(world, bot, rand, hold) {
  const input = { left: false, right: false };
  for (const side of ['left', 'right']) {
    if (hold[side] > 0) { hold[side] -= DT; input[side] = true; continue; }
    const f = FLIPPERS[side];
    for (const b of world.balls) {
      if (!b.alive || b.vy < 0) continue;
      const dx = b.x - f.pivot.x;
      const dy = b.y - f.pivot.y;
      const along = side === 'left' ? dx : -dx;
      if (dy > -46 && dy < 14 && along > 8 && along < 82) {
        // Careful bot flips late (the tip half); random bot flips whenever.
        const ready = bot === 'random' ? rand() < 0.02 : along > 40 || dy > -10;
        if (ready) { hold[side] = 0.18; input[side] = true; }
      }
    }
  }
  return input;
}

export function playStage(stage, seed, bot = BOT) {
  const world = createWorld(stage, seed);
  const run = createRun(stage);
  const rand = (() => { let a = seed * 7919 + 13; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; })();
  const hold = { left: 0, right: 0 };
  let steps = 0;
  let escaped = 0;
  let maxShot = 0;
  let shotSteps = 0;
  while (!run.outcome && steps < 480 * 60 * 20) {
    if (world.phase === 'aim') {
      if (run.rushArmed && !run.rushStarted) { beginRush(run, world); continue; }
      if (run.balls <= 0) break;
      takeShot(run, world, chooseAim(world, rand, bot));
      shotSteps = 0;
    }
    const input = world.rush ? { left: false, right: false } : flipInput(world, bot, rand, hold);
    step(world, input, DT);
    steps += 1;
    shotSteps += 1;
    maxShot = Math.max(maxShot, shotSteps * DT);
    const evs = drainEvents(world);
    escaped += evs.filter((e) => e.type === 'escaped').length;
    if (process.env.RES) for (const e of evs) if (e.type === "rescue") console.log(stage.id, seed, "rescue", world.balls.filter(b=>b.alive).map(b=>`${b.x.toFixed(0)},${b.y.toFixed(0)} v${b.vx.toFixed(0)},${b.vy.toFixed(0)}`).join(" "), world.flippersDown);
    if (process.env.ESC) for (const e of evs) if (e.type === "escaped") console.log(stage.id, seed, "escaped at", e.x.toFixed(1), e.y.toFixed(1), "flippers", world.flippers.left.angle.toFixed(2), world.flippers.right.angle.toFixed(2));
    applyEvents(run, world, evs);
    if (run.rushArmed && !run.rushStarted && world.phase === 'shot') beginRush(run, world);
  }
  return {
    won: run.outcome === 'won', stars: run.stars, score: run.score, ballsLeft: run.balls,
    shots: run.log.shots, saves: run.log.saves, stalls: run.log.stalls, rescues: run.log.rescues,
    goldLeft: run.goldTotal - run.goldDone, minutes: (steps * DT) / 60, maxShot, escaped,
    timedOut: !run.outcome,
  };
}

function summary(stage, results) {
  const n = results.length;
  const pct = (f) => `${Math.round((100 * results.filter(f).length) / n)}%`;
  const avg = (k) => (results.reduce((s, r) => s + r[k], 0) / n);
  const sorted = results.map((r) => r.score).sort((a, b) => a - b);
  return [
    stage.id.padEnd(6), stage.name.padEnd(16),
    `pegs ${String(stage.pegs.length).padStart(2)} gold ${stage.pegs.filter((p) => p.kind === 'gold').length}`,
    `win ${pct((r) => r.won).padStart(4)}`, `3* ${pct((r) => r.stars === 3).padStart(4)}`,
    `balls left ${avg('ballsLeft').toFixed(1)}`, `gold left ${avg('goldLeft').toFixed(1)}`,
    `median ${sorted[n >> 1]}`, `saves ${avg('saves').toFixed(1)}`, `stalls ${avg('stalls').toFixed(1)}`,
    `rescue ${avg('rescues').toFixed(1)}`, `min ${avg('minutes').toFixed(1)}`, `longest shot ${Math.max(...results.map((r) => r.maxShot)).toFixed(0)}s`,
    results.some((r) => r.escaped) ? `ESCAPED ${results.reduce((s, r) => s + r.escaped, 0)}` : '',
    results.some((r) => r.timedOut) ? 'TIMEOUT' : '',
  ].join('  ');
}

if (args.includes('--same')) {
  const a = JSON.stringify(playStage(STAGES[2], 7));
  const b = JSON.stringify(playStage(STAGES[2], 7));
  console.log(a === b ? 'deterministic: same seed, same game' : `NOT deterministic\n${a}\n${b}`);
  process.exit(a === b ? 0 : 1);
}

const t0 = Date.now();
console.log(`bot=${BOT} seeds=${SEEDS}`);
for (const stage of STAGES) {
  if (ONLY && stage.id !== ONLY) continue;
  const results = [];
  for (let s = 1; s <= SEEDS; s += 1) results.push(playStage(stage, s));
  console.log(summary(stage, results));
}
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
void basketLayout;
