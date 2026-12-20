import { startTricks, trackTrick } from './honours.js';
/**
 * rules.js -- scoring, balls, saves, stars and the Snack Rush. Pure.
 *
 * The engine emits events and knows nothing about points; this file consumes
 * them and knows nothing about collision (the same split as the arcade
 * pinball). The app and the bots both drive a stage through `applyEvents`.
 */

import { fire, startRush, splitBall, startMagnet, startIron, placeBale, snowburst } from './engine.js';

/**
 * Hosts stand at the launcher. Each one's power fires when a green peg is
 * lit. The three world hosts come with their worlds; three more unlock with
 * stars. Powers are deliberately different verbs, not bigger numbers.
 */
export const HOSTS = {
  mabel: { id: 'mabel', name: 'Mabel Crumb', power: 'split', powerName: 'Crumb Split', blurb: 'Green pegs split the ball in three.', world: 'bakery' },
  comb: { id: 'comb', name: 'Captain Comb', power: 'magnet', powerName: 'Honey Magnet', blurb: 'Green pegs pull the ball toward gold.', world: 'harbour' },
  pete: { id: 'pete', name: 'Pepper Pete', power: 'iron', powerName: 'Cast-Iron Ball', blurb: 'Green pegs make the ball roll through pegs.', world: 'ridge' },
  dot: { id: 'dot', name: 'Farmer Dot', power: 'bale', powerName: 'Hay Bale', blurb: 'Green pegs put a hay bale over the drain.', stars: 24 },
  nora: { id: 'nora', name: 'Night Owl Nora', power: 'guide', powerName: 'Lantern Guide', blurb: 'Green pegs light a long aim guide for 2 shots.', stars: 54 },
  yolanda: { id: 'yolanda', name: 'Yolanda Frost', power: 'frost', powerName: 'Snowburst', blurb: 'Green pegs light every peg around them.', stars: 84 },
};

/** Ball unlocks by total stars (the golden marble needs every stage at 3 stars). */
export const BALL_STARS = { marble: 0, gumball: 12, acorn: 36, jawbreaker: 66 };

export const POINTS = { blue: 10, gold: 100, green: 50, bumper: 5, crack: 20, bell: 25, cart: 25 };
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

export function createRun(stage, opts = {}) {
  const goldTotal = stage.pegs.filter((p) => p.kind === 'gold').length;
  const host = HOSTS[opts.host] || HOSTS[stage.host] || HOSTS.mabel;
  return {
    stageId: stage.id,
    practice: !!stage.practice,
    host: host.id,
    balls: opts.balls ?? stage.balls,
    saves: stage.saves,          // flipper strikes allowed per ball
    savesLeft: stage.saves,
    nudgesLeft: 2,
    score: opts.score || 0,
    shotScore: 0,
    shotHits: 0,
    shotGold: 0,
    bestGold: 0,
    bestHits: 0,
    contacts: { honey: 0, bell: 0, warp: 0, vent: 0, cart: 0 },
    freeBallsEarned: 0,
    goldTotal,
    goldDone: 0,
    mult: 1,
    rushArmed: false,             // last gold lit, waiting for the pop/slow-mo
    rushStarted: false,
    rushValue: 0,
    power: host.power,
    powerName: host.powerName,
    guideShots: 0,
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
  if (!run.practice) run.balls -= 1;
  if (run.guideShots > 0) run.guideShots -= 1;
  run.savesLeft = run.saves;
  run.nudgesLeft = 2;
  world.flippersDown = false;
  run.tricks = startTricks();
  run.shotScore = 0;
  run.shotHits = 0;
  run.shotGold = 0;
  run.movingGoldId = null;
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
    trackTrick(run, e, fx);
    // Count actual board contacts, never a finale animation or an idle overlap.
    if (!run.rushStarted && Object.hasOwn(run.contacts, e.type)) run.contacts[e.type]++;
    switch (e.type) {
      case 'peg': {
        run.shotHits += 1;
        run.bestHits = Math.max(run.bestHits, run.shotHits);
        const pts = add(run, POINTS[e.kind] || 10);
        fx.push({ type: 'peg', id: e.id, kind: e.kind, x: e.x, y: e.y, pts, chain: run.shotHits });
        if (e.kind === 'gold') {
          run.goldDone += 1;
          run.bestGold = Math.max(run.bestGold, ++run.shotGold);
          if (run.stageId === 'bh-10' && world.pegs[e.id]?.move) {
            if (run.movingGoldId != null && e.id !== run.movingGoldId) run.doubleWhisk = true;
            run.movingGoldId = e.id;
          }
          const m = multiplierFor(run.goldDone, run.goldTotal);
          if (m !== run.mult) {
            run.mult = m;
            fx.push({ type: 'mult', mult: m });
          }
          if (run.goldDone === run.goldTotal - 1) fx.push({ type: 'one-left' });
          if (run.goldDone === run.goldTotal && !run.rushArmed) {
            trackTrick(run, { type: 'last-gold' }, fx);
            run.rushArmed = true;
            fx.push({ type: 'last-gold', x: e.x, y: e.y });
          }
        }
        if (e.kind === 'green' && !world.rush) usePower(run, world, e, fx);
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
      case 'bell':
        add(run, POINTS.bell);
        fx.push({ type: 'bell', x: e.x, y: e.y });
        break;
      case 'cart':
        add(run, POINTS.cart);
        fx.push({ type: 'cart', x: e.x, y: e.y });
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
        if (run.balls <= 0 && !run.rushArmed && !run.practice) finish(run, 'lost', fx);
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

function usePower(run, world, e, fx) {
  const ball = world.balls.find((b) => b.alive && !b.extra) || world.balls.find((b) => b.alive);
  switch (run.power) {
    case 'split': if (ball) splitBall(world, ball); break;
    case 'magnet': startMagnet(world); break;
    case 'iron': startIron(world); break;
    case 'bale': placeBale(world); break;
    case 'guide': run.guideShots = 2; break;
    case 'frost': snowburst(world, e.x, e.y); break;
    default: return;
  }
  fx.push({ type: 'power', power: run.power, name: run.powerName, host: run.host, x: e.x, y: e.y });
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
  if (outcome === 'won' && run.target != null) {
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
