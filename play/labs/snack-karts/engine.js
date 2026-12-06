import { botInput } from './ai.js';
import { angleDelta, clamp, wrap } from './track.js';

export const DT = 1 / 60;
export const COUNTDOWN = 180;
const TIERS = [0.8, 1.8, 2.8];
const BOOST_TIME = [0, 0.8, 1.2, 1.6];
const BOOST_SCALE = [1, 1.15, 1.30, 1.45];
const ARCHETYPES = [
  { speed: 1, steering: 1, tiers: 1 },
  { speed: 0.97, steering: 1.10, tiers: 0.85 },
];
const RIVALS = [
  [1, 'Waffle', 'good', '#7cc5ff'],
  [0, 'Mint', 'casual', '#8adca8'],
  [1, 'Berry', 'expert', '#e390aa'],
  [0, 'Maple', 'good', '#f1b372'],
  [1, 'Lilac', 'casual', '#c9abfa'],
];

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function makeRace(track, { seed = 187, racer = 0, solo = false, cc = 100 } = {}) {
  const random = seeded(seed);
  const roster = [[racer, 'You', 'expert', '#fff3c3'], ...(solo ? [] : RIVALS)];
  const karts = roster.map(([model, name, skill, color], id) => {
    const lane = solo ? 0 : (id % 2 ? 1 : -1) * 1.35;
    const progress = -2 - Math.floor(id / 2) * 2.8;
    const pos = track.at(progress, lane);
    return {
      id, model, name, skill, color, lane, variation: random() * 6.28,
      ...pos, heading: pos.angle, speed: 0, slip: 0, offset: lane,
      s: wrap(progress, track.length), progress, lap: 0, checkpoint: 0,
      drift: 0, driftHold: 0, tier: 0, boost: 0, boostTier: 0, boostSource: 0, lastPad: -1,
      wrongWay: 0, offTime: 0, wallHits: 0, respawns: 0, purples: 0, finish: null,
    };
  });
  return { track, karts, tick: -COUNTDOWN, player: karts[0], cc, events: [], done: false };
}

function releaseDrift(race, kart) {
  if (kart.tier) {
    kart.boost = BOOST_TIME[kart.tier];
    kart.boostSource = kart.boost;
    kart.boostTier = kart.tier;
    if (kart.tier === 3) kart.purples++;
    if (kart.id === 0) race.events.push({ type: 'boost', tier: kart.tier });
  }
  kart.drift = 0;
  kart.driftHold = 0;
  kart.tier = 0;
}

function updateRoute(race, kart, point, oldS) {
  const { track } = race;
  const length = track.length;
  const delta = wrap(point.s - oldS + length / 2, length) - length / 2;
  kart.progress += delta;
  if (delta <= 0) return;
  const next = track.checkpoints[kart.checkpoint];
  if (next !== undefined && wrap(next - oldS, length) <= delta) kart.checkpoint++;
  if (kart.checkpoint === track.checkpoints.length && point.s < oldS) {
    kart.checkpoint = 0;
    kart.lap++;
    if (kart.lap === track.laps) kart.finish = race.tick;
  }
}

function move(race, kart, input) {
  const { track } = race;
  const stats = ARCHETYPES[kart.model];
  const oldS = kart.s;
  const steer = clamp(input.steer ?? 0, -1, 1);
  const steering = Math.abs(steer);
  kart.boost = Math.max(0, kart.boost - DT);
  kart.driftHold = steering > 0.70 ? kart.driftHold + DT : 0;

  const drifting = kart.speed > 6.5 && (input.autoDrift
    ? steering > 0.20
    : input.drift || (kart.drift > 0 ? steering > 0.22 : kart.driftHold >= 0.25));
  if (drifting) {
    kart.drift += DT;
    const tier = TIERS.filter(time => kart.drift >= time * stats.tiers).length;
    if (tier > kart.tier && kart.id === 0) race.events.push({ type: 'tier', tier });
    kart.tier = tier;
  } else if (kart.drift) {
    releaseDrift(race, kart);
  }

  const onCrumbs = track.crumbs.some(patch =>
    Math.abs(wrap(kart.s - patch.s + track.length / 2, track.length) - track.length / 2) < 2.3 &&
    kart.offset * patch.side > track.width * 0.30);
  const surface = onCrumbs && !(kart.boost > 0 && kart.boostTier === 3) ? 0.8 : 1;
  const topSpeed = (race.cc === 150 ? 21 : 18) * stats.speed;
  const boost = kart.boost > 0 ? BOOST_SCALE[kart.boostTier] : 1;
  const targetSpeed = topSpeed * clamp(input.throttle ?? 1, 0, 1) * boost * surface * (drifting ? 0.96 : 1);
  kart.speed += clamp(targetSpeed - kart.speed, -15 * DT, topSpeed / 2.2 * DT * boost);
  const turnRate = (2.4 - 0.9 * clamp(kart.speed / topSpeed, 0, 1)) * stats.steering;
  kart.heading += steer * turnRate * (drifting ? 1.2 : 1) * DT;
  const slipTarget = drifting ? -steer * 0.42 : 0;
  kart.slip += (slipTarget - kart.slip) * (drifting ? 0.13 : 0.22);
  const travel = kart.heading + kart.slip;
  kart.x += Math.sin(travel) * kart.speed * DT;
  kart.z += Math.cos(travel) * kart.speed * DT;

  const point = track.project(kart.x, kart.z, kart.index);
  const wall = track.width / 2 - 0.29;
  if (Math.abs(point.offset) > wall) {
    const sign = Math.sign(point.offset);
    const tangent = Math.cos(angleDelta(travel, point.angle));
    const edge = track.at(point.s, sign * (wall - 0.06));
    kart.x = edge.x;
    kart.z = edge.z;
    kart.speed = Math.max(3.2, kart.speed * Math.max(0.48, Math.abs(tangent) * 0.85));
    const safeHeading = (tangent >= 0 ? point.angle : point.angle + Math.PI) - sign * (tangent >= 0 ? 0.16 : -0.16);
    kart.heading += angleDelta(safeHeading, kart.heading) * 0.7;
    kart.slip *= 0.3;
    kart.wallHits++;
    if (kart.id === 0 && race.tick % 8 === 0) race.events.push({ type: 'wall' });
  }

  kart.y = point.y;
  kart.s = point.s;
  kart.index = point.index;
  kart.offset = clamp(point.offset, -wall, wall);
  kart.wrongWay = Math.abs(angleDelta(kart.heading, point.angle)) > Math.PI * 0.60
    ? kart.wrongWay + DT : 0;
  updateRoute(race, kart, point, oldS);

  for (const [index, pad] of track.boostPads.entries()) {
    const onPad = Math.abs(wrap(kart.s - pad.s + track.length / 2, track.length) - track.length / 2) < 0.6 &&
      Math.abs(kart.offset - pad.offset) < 0.75;
    if (onPad && kart.lastPad !== index) {
      if (kart.boostTier < 2 || kart.boost <= 0) {
        kart.boost = 0.9;
        kart.boostSource = 0.9;
        kart.boostTier = 2;
      }
      kart.lastPad = index;
      if (kart.id === 0) race.events.push({ type: 'pad', tier: 2 });
    } else if (!onPad && kart.lastPad === index) {
      kart.lastPad = -1;
    }
  }

  kart.offTime = point.error > (track.width * 1.8) ** 2 ? kart.offTime + DT : 0;
  if (kart.offTime >= 3) resetKart(race, kart);
}

export function resetKart(race, kart = race.player) {
  const { track } = race;
  const s = kart.checkpoint ? track.checkpoints[kart.checkpoint - 1] : 0;
  const pose = track.at(s);
  Object.assign(kart, pose, {
    s, heading: pose.angle, speed: 4, slip: 0, offset: 0,
    drift: 0, driftHold: 0, tier: 0, boost: 0, wrongWay: 0, offTime: 0,
    progress: kart.lap * track.length + s, respawns: kart.respawns + 1,
  });
}

export function stepRace(race, control = {}) {
  race.events.length = 0;
  if (race.done) return;
  race.tick++;
  if (race.tick <= 0) return;
  for (const kart of race.karts) {
    if (kart.finish === null) {
      const input = kart === race.player ? control : botInput(race.track, kart, race.tick);
      move(race, kart, input);
    }
  }
  if (race.player.finish !== null || race.tick >= 60 * 155) race.done = true;
}

export function standings(race) {
  return [...race.karts].sort((a, b) =>
    (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.progress - a.progress || a.id - b.id);
}

export function fixtureState(race) {
  const round = value => Math.round(value * 10000);
  return race.karts.map(kart =>
    [kart.lap, kart.checkpoint, kart.finish, kart.purples, kart.wallHits, kart.respawns,
      round(kart.x), round(kart.z), round(kart.speed), round(kart.heading)]);
}
