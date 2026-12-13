import { botInput } from './ai.js';
import { moveAlongBoundary, resolveKartContacts } from './contacts.js';
import { handling } from './surfaces.js';
import { CUP_RIVALS, RACERS } from './data/racers.js';
import { terrainStep, tickRamp } from './terrain.js';
import { boost, hit, updateItems } from './items.js';
import { angleDelta, clamp, wrap } from './track.js';

export const DT = 1 / 60;
export const COUNTDOWN = 180;
const TIERS = [0.8, 1.8, 2.8];
const BOOST_TIME = [0, 0.8, 1.2, 1.6];
const BOOST_SCALE = [1, 1.15, 1.30, 1.45];
const ARCHETYPES = {
  balanced: { speed: 1, steering: 1, tiers: 1 },
  drift: { speed: 0.97, steering: 1.10, tiers: 0.85 },
  speed: { speed: 1.04, steering: 0.92, tiers: 1 },
};
const GRID_LANES = [[-1, 0, 1], [-1, 1, 0], [0, -1, 1], [0, 1, -1], [1, -1, 0], [1, 0, -1]];
const RIVALS = [
  [1, 'Waffle', 'good', '#7cc5ff'],
  [0, 'Mint', 'casual', '#8adca8'],
  [1, 'Berry', 'good', '#e390aa'],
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

export function raceRoster(racer, fleet, solo=false) {
  const rivals = fleet ? CUP_RIVALS.filter(driver => driver.id !== racer).slice(0,5)
    .map((driver, index) => [driver.id, driver.short, index % 2 ? 'good' : 'casual', driver.color]) : RIVALS;
  return [[racer, 'You', 'expert', '#fff3c3'], ...(solo ? [] : rivals)];
}

export function makeRace(track, { seed = 187, racer = 0, solo = false, cc = 100,
  items = !solo, catchUp = true, gridSlot = 0, tutorial = false, learningPace = false,
  rivalSkill, fleet = false, livery, wheels, body, trail } = {}) {
  const random = seeded(seed);
  const lanes = GRID_LANES[Math.floor(seeded(seed ^ 0x5f374a93)() * GRID_LANES.length)];
  const roster = raceRoster(racer,fleet,solo);
  const karts = roster.map(([model, name, skill, color], id) => {
    const slot = (id + gridSlot) % 6;
    const lane = solo ? 0 : lanes[slot % 3] * 1.35;
    const progress = -2 - Math.floor(slot / 3) * 1.65;
    const pos = track.at(progress, lane);
    return {
      id, model, name, livery: id === 0 ? livery : undefined, wheels: id === 0 ? wheels : undefined, body: id === 0 ? body : undefined, trail: id === 0 ? trail : undefined, skill: id > 0 ? (rivalSkill ?? (tutorial ? "casual" : skill)) : skill, color, lane, variation: random() * 6.28,
      ...pos, heading: pos.angle, speed: 0, slip: 0, offset: lane, surface: 'road',
      s: wrap(progress, track.length), progress, lap: 0, checkpoint: 0,
      drift: 0, driftHold: 0, tier: 0, boost: 0, boostTier: 0, boostSource: 0, lastPad: -1,
      wrongWay: 0, offTime: 0, wallHits: 0, respawns: 0, purples: 0, finish: null,
      passLine: null, passUntil: 0, wallSide: 0, lastWallImpact: -Infinity, wallScrape: 0, kartScrape: 0,
      contactX: 0, contactZ: 0, item: null, shield: false, spin: 0, sugar: 0, shove: 0, immunity: 0, lastHazard: null, slot, solo,
    };
  });
  return { track, karts, tick: -COUNTDOWN, player: karts[0], cc, learningPace, events: [], done: false,
    items, catchUp, matchedRivals: !!rivalSkill, itemRandom: seeded(seed ^ 0x392f1d09),
    bumpTicks: new Float64Array(karts.length).fill(-Infinity),
    boxes: items ? track.itemBoxes.map(box => ({ ...box })) : [], objects: [] };
}

function releaseDrift(race, kart) {
  if (kart.tier) {
    boost(kart, kart.tier, BOOST_TIME[kart.tier]);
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
    if (kart.lap === track.laps-1) kart.finalLapTick = race.tick;
    if (kart.lap === track.laps) kart.finish = race.tick;
  }
}

function move(race, kart, input) {
  const { track } = race;
  const stats = ARCHETYPES[RACERS[kart.model].archetype];
  const oldS = kart.s;
  const steer = clamp(input.steer ?? 0, -1, 1);
  const steering = Math.abs(steer);
  kart.boost = Math.max(0, kart.boost - DT);
  kart.spin = Math.max(0, kart.spin - DT);
  kart.sugar = Math.max(0, kart.sugar - DT);
  kart.kartScrape = 0;
  kart.contactX *= 0.89;
  kart.contactZ *= 0.89;
  kart.shove = Math.max(0, kart.shove - DT);
  kart.immunity = Math.max(0, kart.immunity - DT);
  kart.driftHold = steering > 0.70 ? kart.driftHold + DT : 0;

  const drifting = kart.spin === 0 && kart.speed > 6.5 && (input.autoDrift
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

  const hazard = track.hazards.find(mark => Math.abs(track.distanceBetween(kart.s, mark.s)) < mark.span / 2 &&
    Math.abs(kart.offset - mark.offset) < (mark.type === 'toast' ? 0.82 : 1.02));
  kart.surface = track.surfaceAt(kart.s, kart.offset);
  const grip = handling(kart.surface, kart.boost > 0 && kart.boostTier === 3);
  if (hazard !== kart.lastHazard && hazard) {
    if (hazard.type === 'toast') {
      boost(kart, 2, 0.62);
      // Remember actual entries even when several simulation steps share a frame.
      (race.toastEntries ??= new Map()).set(hazard, race.tick);
      if (kart.id === 0) race.events.push({ type: 'pad', tier: 2 });
    }
    if (hazard.type === 'bubbles' && (race.tick + hazard.phase) % 210 < 105) hit(race, kart, 'bubbles');
  }
  if (['burner','scanner'].includes(hazard?.type) && (race.tick + hazard.phase) % 240 >= 142 && kart.spin === 0 &&
      (hazard !== kart.lastHazard || (race.tick + hazard.phase) % 240 === 142)) hit(race, kart, 'burner');
  kart.lastHazard = hazard;
  const topSpeed = (race.cc === 150 ? 21 : race.learningPace ? 14 : 18) * stats.speed;
  const multiplier = kart.boost > 0 ? BOOST_SCALE[kart.boostTier] : kart.tow > 0 ? 1.12 : 1;
  const gap = race.player.progress - kart.progress;
  const band = kart.id === 0 || !race.catchUp ? 1 : 1 + clamp(gap / 560, -0.04, 0.06);
  const rush = kart.sugar > 0 ? 1.25 : 1;
  const wallDrag = kart.wallSide && steer * kart.wallSide >= -0.12 ? 0.90 : 1;
  const targetSpeed = topSpeed * clamp(input.throttle ?? 1, 0, 1) * multiplier * grip.speed * band * rush * wallDrag *
    (drifting ? 0.96 : 1) * (kart.spin > 0 ? 0.30 : 1);
  const brakeSpeed = kart.id === 0 && input.brake ? topSpeed * grip.speed * 0.43 : Infinity;
  const clearSpeed = Math.min(targetSpeed, brakeSpeed, input.speedLimit ?? Infinity);
  const acceleration = topSpeed / (race.learningPace ? 2.9 : 2.2);
  kart.speed += clamp(clearSpeed - kart.speed, -15 * DT, acceleration * DT * multiplier * grip.acceleration);
  const assist = input.steeringAssist && kart.offset !== 0 && Math.abs(kart.offset) > track.width * 0.31
    ? clamp(angleDelta(track.at(kart.s + 7).angle, kart.heading) * 0.42 - kart.offset * 0.045, -0.26, 0.26)
    : 0;
  const turnRate = (2.4 - 0.9 * clamp(kart.speed / topSpeed, 0, 1)) * stats.steering;
  kart.heading += clamp(steer + assist, -1, 1) * turnRate * grip.turn * (drifting ? 1.2 : 1) * DT * (kart.spin > 0 ? 0.15 : 1);
  const slipTarget = drifting ? clamp(-steer * 0.42 * grip.slide, -0.72, 0.72)
    : -steer * (grip.slide - 1) * 0.2;
  kart.slip += (slipTarget - kart.slip) * (drifting ? 0.13 : 0.22) / grip.slide;
  const point = moveAlongBoundary(race, kart, steer, DT);
  kart.y = point.y;
  kart.s = point.s;
  kart.index = point.index;
  kart.offset = point.offset;
  kart.surface = track.surfaceAt(kart.s, kart.offset);
  kart.wrongWay = Math.abs(angleDelta(kart.heading, point.angle)) > Math.PI * 0.60
    ? kart.wrongWay + DT : 0;
  const apronSide = Math.sign(point.offset);
  const outsideApron = track.apronAt(point.s, apronSide) >= 0.30 &&
    Math.abs(point.offset) > track.edgeAt(point.s, apronSide);
  if (!outsideApron) updateRoute(race, kart, point, oldS);

  for (const [index, pad] of track.boostPads.entries()) {
    const onPad = Math.abs(wrap(kart.s - pad.s + track.length / 2, track.length) - track.length / 2) < 0.6 &&
      Math.abs(kart.offset - pad.offset) < (pad.duration ? 1.22 : 0.75);
    if (onPad && kart.lastPad !== index) {
      boost(kart, pad.duration ? 3 : 2, pad.duration ?? 0.9);
      kart.lastPad = index;
      if (kart.id === 0) race.events.push({ type: 'pad', tier: 2 });
    } else if (!onPad && kart.lastPad === index) {
      kart.lastPad = -1;
    }
  }

  const lost = point.error > (track.width * 1.8) ** 2;
  kart.offTime = outsideApron || lost ? kart.offTime + DT : 0;
  if (kart.offTime >= (outsideApron ? 0.75 : 3)) resetKart(race, kart);
}

export function resetKart(race, kart = race.player) {
  const { track } = race;
  const s = kart.checkpoint ? track.checkpoints[kart.checkpoint - 1] : 0;
  const pose = track.at(s);
  Object.assign(kart, pose, {
    flight:null, lift:0, lastS:s, landed:0, tow:0, draft:0,
    s, heading: pose.angle, speed: 4, slip: 0, offset: 0,
    drift: 0, driftHold: 0, tier: 0, boost: 0, wrongWay: 0, offTime: 0, contactX: 0, contactZ: 0,
    passLine: null, passUntil: 0, wallSide: 0, lastWallImpact: -Infinity, wallScrape: 0, kartScrape: 0,
    progress: kart.lap * track.length + s, respawns: kart.respawns + 1,
  });
}

export function stepRace(race, control = {}) {
  race.events.length = 0;
  if (race.done) return;
  race.tick++;
  if (race.tick <= 0) return;
  // Keep the scripted skill fixtures on their reference profile. Race rivals
  // need less corner braking to compete with the player's automatic throttle.
  const cornerBraking = race.matchedRivals ? undefined : race.learningPace ? 0.12 : 0.07;
  const controls = race.karts.map(kart => {
    if (kart === race.player) return control;
    if (kart.finish !== null) return {};
    return botInput(race.track, kart, race.tick, kart.skill, race.karts,
      cornerBraking);
  });
  for (const kart of race.karts) {
    if (kart.finish === null) move(race, kart, controls[kart.id]);
  }
  if (race.track.id==='ridge') for(const kart of race.karts) tickRamp(race,kart);
  if (race.items) updateItems(race, DT, controls, standings(race));
  if (race.karts.length > 1) resolveKartContacts(race);
  if (race.track.terrain) terrainStep(race, control);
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
      round(kart.x), round(kart.z), round(kart.speed), round(kart.heading), kart.item,
      kart.shield, round(kart.spin), round(kart.sugar), round(kart.contactX), round(kart.contactZ)]);
}
