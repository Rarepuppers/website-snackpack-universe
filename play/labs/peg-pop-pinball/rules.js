/**
 * rules.js -- scoring, balls, saves, stars and the Snack Rush. Pure.
 *
 * The engine emits events and knows nothing about points; this file consumes
 * them and knows nothing about collision (the same split as the arcade
 * pinball). The app and the bots both drive a stage through `applyEvents`.
 */

import { fire, startRush, splitBall } from './engine.js';

export const POINTS = { blue: 10, gold: 100, green: 50, bumper: 5, crack: 20 };
export const FREE_BALL_AT = [2500, 6000];      // shot score thresholds
export const COMBO_BONUS = { hits: 10, points: 500 };
export const RUSH_BASE = 2000;               // basket ×N pays N × this
export const BALL_LEFT_BONUS = 1000;

/** Multiplier from the share of gold pegs lit or popped. */
export function multiplierFor(goldDone, goldTotal) {
  const f = goldTotal ? goldDone / goldTotal : 0;
  if (f >= 0.8) return 5;
  if (f >= 0.6) return 3;
  if (f >= 0.4) return 2;
  return 1;
}

export function createRun(stage) {
  const goldTotal = stage.pegs.filter((p) => p.kind === 'gold').length;
  return {
    stageId: stage.id,
    balls: stage.balls,
    saves: stage.saves,          // flipper strikes allowed per ball
    savesLeft: stage.saves,
    nudgesLeft: 2,
    score: 0,
    shotScore: 0,
    shotHits: 0,
    freeBallsEarned: 0,
    goldTotal,
    goldDone: 0,
    mult: 1,
    rushArmed: false,             // last gold lit, waiting for the pop/slow-mo
    rushStarted: false,
    rushValue: 0,
    power: stage.power || 'split',
    powerReady: false,
    outcome: null,               // 'won' | 'lost'
    stars: 0,
    target: stage.target,
    notes: [],                   // UI messages, drained by the app
    log: { shots: 0, saves: 0, nudges: 0, rescues: 0, stalls: 0 },
  };
}

export function takeShot(run, world, angle) {
  if (run.outcome || world.phase !== 'aim' || run.balls <= 0) return false;
  if (!fire(world, angle)) return false;
  run.balls -= 1;
  run.savesLeft = run.saves;
  run.nudgesLeft = 2;
  world.flippersDown = false;
  run.shotScore = 0;
  run.shotHits = 0;
  run.log.shots += 1;
  return true;
}

function add(run, pts) {
  const v = pts * run.mult;
  run.score += v;
  run.shotScore += v;
  return v;
}

/**
 * Apply one batch of engine events. Returns the list of things worth
 * presenting (sound, haptics, floating numbers): the app reads these, the
 * bots ignore them.
 */
export function applyEvents(run, world, events) {
  const fx = [];
  for (const e of events) {
    switch (e.type) {
      case 'peg': {
        run.shotHits += 1;
        const pts = add(run, POINTS[e.kind] || 10);
        fx.push({ type: 'peg', id: e.id, kind: e.kind, x: e.x, y: e.y, pts, chain: run.shotHits });
        if (e.kind === 'gold') {
          run.goldDone += 1;
          const m = multiplierFor(run.goldDone, run.goldTotal);
          if (m !== run.mult) {
            run.mult = m;
            fx.push({ type: 'mult', mult: m });
          }
          if (run.goldDone === run.goldTotal && !run.rushArmed) {
            run.rushArmed = true;
            fx.push({ type: 'last-gold', x: e.x, y: e.y });
          }
        }
        if (e.kind === 'green' && run.power === 'split') {
          const ball = world.balls.find((b) => b.alive && !b.extra) || world.balls.find((b) => b.alive);
          if (ball) {
            splitBall(world, ball);
            fx.push({ type: 'power', name: 'Crumb Split', x: e.x, y: e.y });
          }
        }
        if (run.shotHits === COMBO_BONUS.hits) {
          const pts = add(run, COMBO_BONUS.points / run.mult);
          fx.push({ type: 'combo', pts });
        }
        break;
      }
      case 'crack':
        add(run, POINTS.crack);
        fx.push({ type: 'crack', x: e.x, y: e.y });
        break;
      case 'bumper':
        add(run, POINTS.bumper);
        fx.push({ type: 'bumper', x: e.x, y: e.y, id: e.id });
        break;
      case 'flip':
        if (!e.extra) {
          run.savesLeft -= 1;
          run.log.saves += 1;
          if (run.savesLeft <= 0) {
            world.flippersDown = true;
            fx.push({ type: 'saves-out' });
          }
        }
        fx.push({ type: 'flip', id: e.id, savesLeft: run.savesLeft });
        break;
      case 'pop':
        fx.push({ type: 'pop', ids: e.ids, reason: e.reason });
        if (e.reason === 'stall') run.log.stalls += 1;
        break;
      case 'rescue':
        run.log.rescues += 1;
        break;
      case 'nudge':
        fx.push({ type: 'nudge' });
        break;
      case 'basket':
        run.rushValue = Math.max(run.rushValue, e.value);
        fx.push({ type: 'basket', value: e.value, x: e.x });
        break;
      case 'shot-end': {
        for (const t of FREE_BALL_AT) {
          if (run.shotScore >= t && run.freeBallsEarned < FREE_BALL_AT.indexOf(t) + 1) {
            run.freeBallsEarned += 1;
            run.balls += 1;
            fx.push({ type: 'free-ball' });
          }
        }
        if (run.shotHits === 0) fx.push({ type: 'miss' });
        if (run.balls <= 0 && !run.rushArmed) finish(run, 'lost', fx);
        fx.push({ type: 'shot-end', shotScore: run.shotScore });
        break;
      }
      case 'rush-end': {
        // A fixed base, not a multiple of the stage score: a lucky ×5 must
        // not outweigh how the stage was actually played.
        const bonus = Math.max(1, run.rushValue) * RUSH_BASE + run.balls * BALL_LEFT_BONUS;
        run.score += bonus;
        fx.push({ type: 'rush-bonus', value: run.rushValue, bonus });
        finish(run, 'won', fx);
        break;
      }
      case 'drain':
        if (!e.extra && run.savesLeft > 0) fx.push({ type: 'drain' });
        break;
      default:
        fx.push(e);
    }
  }
  return fx;
}

/** The app calls this once the last-gold slow-mo has played (bots call it at once). */
export function beginRush(run, world) {
  if (!run.rushArmed || run.rushStarted) return;
  run.rushStarted = true;
  // The last gold can be lit by a ball that drained before the slow-mo ended:
  // then the finale gets a fresh ball straight down from the launcher.
  if (world.phase === 'aim') fire(world, (world.rand() - 0.5) * 0.3);
  startRush(world);
  // Every peg left on the board lights up for the finale.
  for (const p of world.pegs) {
    if (p.state === 'idle') {
      p.state = 'lit';
      run.score += (POINTS[p.kind] || 10) * run.mult;
    }
  }
}

function finish(run, outcome, fx) {
  if (run.outcome) return;
  run.outcome = outcome;
  if (outcome === 'won') {
    run.stars = 1 + (run.score >= run.target ? 1 : 0) + (run.balls >= 2 ? 1 : 0);
  }
  fx.push({ type: 'finish', outcome, stars: run.stars, score: run.score });
}

export function useNudge(run) {
  if (run.nudgesLeft <= 0) return false;
  run.nudgesLeft -= 1;
  run.log.nudges += 1;
  return true;
}
