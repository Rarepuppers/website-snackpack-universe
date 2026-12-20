/**
 * dev/sim.mjs -- balance bots. Plays every stage headlessly, deterministically.
 *
 *   node dev/sim.mjs              careful bot, 20 seeds per stage
 *   node dev/sim.mjs --bot random random aim, lazy flips
 *   node dev/sim.mjs --seeds 5 --stage bh-03
 *   node dev/sim.mjs --same       determinism check (same seed twice)
 *   node dev/sim.mjs --audit      layout check: moving pegs never pinch a gap
 *   node dev/sim.mjs --calibrate  print 2-star targets from the careful bot
 *   node dev/sim.mjs --soak 240   random bot, N seeds per stage, all balls and
 *                                 hosts in rotation: fails on any escape or
 *                                 a shot that never ends (soft-lock)
 *   --world harbour | --ball gumball | --host pete   narrow or vary a run
 *
 * The careful bot looks ahead with the real solver (like a player using the
 * aim guide) and flips when a ball nears a flipper. Its results are an upper
 * band for a good human, the random bot a lower band.
 */

import { createWorld, step, drainEvents, tracePath, guidePasses, DT, LAUNCH, FLIPPERS, BALL_R, PEG_R, moverPose } from '../engine.js';
import { createRun, takeShot, applyEvents, beginRush, HOSTS } from '../rules.js';
import { cards } from '../cards.js';
import { STAGES, ENCORES, dailyStage, PRACTICE } from '../stages.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BOT = opt('--bot', 'careful');
const SEEDS = Number(opt('--seeds', 20));
const ONLY = opt('--stage', null);
const WORLD = opt('--world', null);
const BALL = opt('--ball', 'marble');
const HOST = opt('--host', null);
const pool = args.includes('--encores') ? ENCORES : args.includes('--audit') ? [...STAGES, ...ENCORES] : STAGES;
const chosen = () => pool.filter((s) => (!args.includes('--cards') || cards.some(c => c.id === s.id)) && (!ONLY || s.id === ONLY) && (!WORLD || s.world === WORLD));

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
      const near = guidePasses(world, p, pts);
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

export function playStage(stage, seed, bot = BOT, kit = {}, observe) {
  const world = createWorld(stage, seed, { ball: kit.ball || BALL, assist: kit.assist });
  const run = createRun(stage, { host: kit.host || HOST || undefined });
  const rand = (() => { let a = seed * 7919 + 13; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; })();
  const hold = { left: 0, right: 0 };
  let steps = 0;
  let escaped = 0;
  let maxShot = 0;
  let shotSteps = 0;
  const limit = stage.practice ? 480 * 60 * 3 : 480 * 60 * 20;
  while (!run.outcome && steps < limit) {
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
    applyEvents(run, world, evs);
    if (evs.length && observe) observe(run, world, evs);
    if (run.rushArmed && !run.rushStarted && world.phase === 'shot') beginRush(run, world);
  }
  return {
    stamped: run.outcome === 'won' && !!cards.find(c => c.id === stage.id)?.pass(run),
    won: run.outcome === 'won', stars: run.stars, score: run.score, ballsLeft: run.balls,
    shots: run.log.shots, saves: run.log.saves, stalls: run.log.stalls, rescues: run.log.rescues,
    goldLeft: run.goldTotal - run.goldDone, minutes: (steps * DT) / 60, maxShot, escaped,
    timedOut: !run.outcome && !stage.practice,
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

/** Layout audit: over a full turn, nothing that moves may pinch a gap the ball needs. */
function audit(stage) {
  const problems = [];
  const statics = stage.pegs.filter((p) => !p.move);
  const movers = stage.pegs.filter((p) => p.move);
  const pegReach = (p) => (p.shape === 'bar' ? p.len / 2 + 6 : PEG_R);
  const need = 2 * BALL_R + 1;
  for (let i = 0; i < statics.length; i += 1) {
    for (let j = i + 1; j < statics.length; j += 1) {
      const a = statics[i]; const b = statics[j];
      if (a.shape === 'bar' || b.shape === 'bar') continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) - 2 * PEG_R < need - 1) problems.push(`pegs ${i}/${j} too close`);
    }
  }
  const world = { time: 0, movers: stage.movers };
  for (let t = 0; t < 24; t += 0.05) {
    world.time = t;
    const pos = movers.map((p) => {
      const mv = p.move;
      if (mv.orbit) { const a = mv.a0 + mv.speed * t; return { x: mv.cx + Math.cos(a) * mv.r, y: mv.cy + Math.sin(a) * mv.r }; }
      const pose = moverPose(stage.movers[mv.mover], t); return { x: pose.x + mv.dx, y: pose.y + mv.dy };
    });
    for (const [k, q] of pos.entries()) {
      for (const s of statics) {
        const gap = Math.hypot(q.x - s.x, q.y - s.y) - PEG_R - pegReach(s);
        if (gap < need && gap > -PEG_R * 4) { problems.push(`moving peg ${k} pinches (${s.x},${s.y}) gap ${gap.toFixed(0)} at t=${t.toFixed(2)}`); break; }
      }
    }
    for (const m of stage.movers) {
      const pose = moverPose(m, t);
      for (const s of statics) {
        let gap;
        if (m.type === 'bell') gap = Math.hypot(pose.x - s.x, pose.y - s.y) - m.r - pegReach(s);
        else { const cx = Math.max(pose.x - m.w / 2, Math.min(pose.x + m.w / 2, s.x)); gap = Math.hypot(cx - s.x, pose.y - s.y) - m.th - pegReach(s); }
        if (gap < need) { problems.push(`${m.type} pinches (${s.x},${s.y}) gap ${gap.toFixed(0)} at t=${t.toFixed(2)}`); break; }
      }
    }
    if (problems.length > 4) break;
  }
  for (const s of statics) {
    for (const b of stage.bumpers) if (Math.hypot(b.x - s.x, b.y - s.y) - b.r - pegReach(s) < need) problems.push(`bumper pinches (${s.x},${s.y})`);
    for (const t of stage.tunnels) for (const m of [t.a, t.b]) if (Math.hypot(m.x - s.x, m.y - s.y) < 15 + BALL_R * 2 + PEG_R) problems.push(`tunnel mouth crowded by (${s.x},${s.y})`);
  }
  return [...new Set(problems)].slice(0, 5);
}

if (args.includes('--encore-audit')) {
  const { auditEncores } = await import('./encore-audit.mjs');
  auditEncores(playStage, ENCORES.filter(s => !WORLD || s.world === WORLD));
  process.exit(0);
}

if (args.includes('--challenge-audit')) {
  const { auditChallenges } = await import('./challenge-audit.mjs');
  auditChallenges(playStage);
  process.exit(0);
}

const t0 = Date.now();
if (args.includes('--audit')) {
  let bad = 0;
  for (const stage of [...chosen(), PRACTICE, dailyStage('2026-12-18'), dailyStage('2026-12-19')]) {
    const gold = stage.pegs.filter((p) => p.kind === 'gold').length;
    const pr = audit(stage);
    bad += pr.length ? 1 : 0;
    console.log(`${stage.id.padEnd(16)} ${stage.name.padEnd(18)} pegs ${String(stage.pegs.length).padStart(2)} gold ${String(gold).padStart(2)} green ${stage.pegs.filter((p) => p.kind === 'green').length} ${pr.length ? 'PROBLEMS: ' + pr.join('; ') : 'ok'}`);
  }
  process.exit(bad ? 1 : 0);
}

if (args.includes('--soak')) {
  const n = Number(opt('--soak', 240));
  const balls = ['marble', 'gumball', 'acorn', 'jawbreaker'];
  const hosts = Object.keys(HOSTS);
  let fails = 0;
  let games = 0;
  for (const stage of [...chosen(), PRACTICE]) {
    let worst = 0;
    for (let s = 1; s <= n; s += 1) {
      const kit = { ball: balls[s % 4], host: hosts[s % hosts.length] };
      const r = playStage(stage, 1000 + s, s % 3 ? 'random' : 'careful', kit);
      games += 1;
      worst = Math.max(worst, r.maxShot);
      if (r.escaped || r.timedOut || r.maxShot > 90) { fails += 1; console.log(`FAIL ${stage.id} seed ${1000 + s} ${JSON.stringify(kit)} escaped ${r.escaped} timeout ${r.timedOut} longest shot ${r.maxShot.toFixed(0)}s`); }
    }
    console.log(`${stage.id.padEnd(8)} ${n} games, longest shot ${worst.toFixed(0)}s`);
  }
  console.log(`${games} games, ${fails} failures, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(fails ? 1 : 0);
}

const calibrate = args.includes('--calibrate');
const targets = {};
console.log(`bot=${BOT} seeds=${SEEDS} ball=${BALL} host=${HOST || 'world'}`);
for (const stage of chosen()) {
  const results = [];
  for (let s = 1; s <= SEEDS; s += 1) results.push(playStage(stage, s));
  console.log(summary(stage, results));
  if (args.includes('--cards')) console.log(stage.id, results.filter(r => r.stamped).length, 'eligible replay stamps');
  if (calibrate) {
    const won = results.filter((r) => r.won).map((r) => r.score).sort((a, b) => a - b);
    const med = won.length ? won[won.length >> 1] : 8000;
    targets[stage.id] = Math.round((med * 0.95) / 500) * 500;
  }
}
if (calibrate) console.log(JSON.stringify(targets));
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
