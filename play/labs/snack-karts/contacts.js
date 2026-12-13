import { angleDelta, clamp } from './track.js';

const HALF_LENGTH = 0.58;
const HALF_WIDTH = 0.35;
const BODY_RADIUS = Math.hypot(HALF_LENGTH, HALF_WIDTH);
const MAX_RANGE_SQUARED = (2 * BODY_RADIUS) ** 2;
const WALL_SLOP = 0.045;
const PAIR_SLOP = 0.012;
const IMPACT_COOLDOWN = 14;

export function kartVelocity(kart) {
  const heading = kart.heading + kart.slip;
  return {
    x: Math.sin(heading) * kart.speed + kart.contactX,
    z: Math.cos(heading) * kart.speed + kart.contactZ,
  };
}

function boundary(track, kart, point) {
  const side = Math.sign(point.offset);
  if (track.apronAt(point.s, side) >= 0.30) return null;
  const limitAt = s => track.bumperCurbs ? track.roadEdge : track.edgeAt(s,side);
  const barrier = limitAt(point.s);
  if (Math.abs(point.offset) < barrier - BODY_RADIUS - WALL_SLOP) return null;

  const before = track.at(point.s - 0.65, side * limitAt(point.s - 0.65));
  const after = track.at(point.s + 0.65, side * limitAt(point.s + 0.65));
  const angle = Math.atan2(after.x - before.x, after.z - before.z);
  const alignment = angleDelta(kart.heading, angle);
  const radius = HALF_LENGTH * Math.abs(Math.sin(alignment)) + HALF_WIDTH * Math.abs(Math.cos(alignment));
  const limit = barrier - radius;
  return { side, angle, limit, depth: Math.abs(point.offset) - limit,
    nx: side * Math.cos(angle), nz: -side * Math.sin(angle) };
}

function correctBoundary(track, kart, point, wall) {
  const offset = wall.side * wall.limit;
  const edge = track.at(point.s, offset);
  kart.x = edge.x;
  kart.z = edge.z;
  point.offset = offset;
}

function setVelocity(kart, x, z, speed) {
  kart.speed = speed;
  const heading = kart.heading + kart.slip;
  kart.contactX = x - Math.sin(heading) * speed;
  kart.contactZ = z - Math.cos(heading) * speed;
}

export function moveAlongBoundary(race, kart, steer, dt) {
  const { track } = race;
  const velocity = kartVelocity(kart);
  kart.x += velocity.x * dt;
  kart.z += velocity.z * dt;

  const point = track.project(kart.x, kart.z, kart.index);
  const wall = boundary(track, kart, point);
  const into = wall ? velocity.x * wall.nx + velocity.z * wall.nz : 0;
  kart.wallScrape = 0;
  if (!wall || wall.depth < -WALL_SLOP || (wall.depth <= 0 && into <= 0)) {
    kart.wallSide = 0;
    return point;
  }

  if (wall.depth > 0) correctBoundary(track, kart, point, wall);
  const fresh = kart.wallSide !== wall.side;
  kart.wallSide = wall.side;
  if (into <= 0) return point;

  const tx = Math.sin(wall.angle);
  const tz = Math.cos(wall.angle);
  const along = velocity.x * tx + velocity.z * tz;
  const hard = fresh && into > 4.2;
  const friction = (fresh ? 0.12 : 0.07) * into + (fresh ? 0 : 8.8 * dt);
  const slide = Math.sign(along) * Math.max(0, Math.abs(along) - friction);
  const rebound = hard ? Math.min(2.8, (into - 3.5) * (track.bumperCurbs ? 0.23 : 0.14)) : 0;

  // Rotate gradually out of sustained contact. Steering away remains immediate.
  if (steer * wall.side >= -0.12) {
    const safe = Math.abs(along) < 0.6 || along > 0
      ? wall.angle - wall.side * 0.10 : wall.angle + Math.PI + wall.side * 0.10;
    const turn = (fresh ? 1.6 : 4.2) * dt;
    kart.heading += clamp(angleDelta(safe, kart.heading), -turn, turn);
  }

  const x = tx * slide - wall.nx * rebound;
  const z = tz * slide - wall.nz * rebound;
  const heading = kart.heading + kart.slip;
  const forward = x * Math.sin(heading) + z * Math.cos(heading);
  setVelocity(kart, x, z, clamp(forward, 0, kart.speed));

  if (fresh) {
    kart.wallHits++;
    if (hard && kart === race.player && race.tick - kart.lastWallImpact >= IMPACT_COOLDOWN) {
      race.events.push({ type: 'wall', strength: clamp(into / 16, 0, 1) });
      kart.lastWallImpact = race.tick;
    }
  }
  kart.wallScrape = clamp(Math.abs(slide) / 16, 0, 1);
  return point;
}

function axes(kart) {
  const x = Math.sin(kart.heading);
  const z = Math.cos(kart.heading);
  return [[x, z], [z, -x]];
}

function contact(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > MAX_RANGE_SQUARED || Math.abs(a.y + (a.lift??0) - (b.y + (b.lift??0))) > 0.55) return null;
  const [forwardA, acrossA] = axes(a);
  const [forwardB, acrossB] = axes(b);
  let best = null;
  for (const [x, z] of [forwardA, acrossA, forwardB, acrossB]) {
    const width = HALF_LENGTH * (Math.abs(forwardA[0] * x + forwardA[1] * z) +
      Math.abs(forwardB[0] * x + forwardB[1] * z)) +
      HALF_WIDTH * (Math.abs(acrossA[0] * x + acrossA[1] * z) + Math.abs(acrossB[0] * x + acrossB[1] * z));
    const separation = dx * x + dz * z;
    const depth = width - Math.abs(separation);
    if (depth <= 0) return null;
    if (best && depth >= best.depth) continue;
    const sign = separation < 0 ? -1 : 1;
    best = { x: x * sign, z: z * sign, depth };
  }
  return best;
}

function moveOffKart(track, kart, x, z) {
  const previousX = kart.x;
  const previousZ = kart.z;
  kart.x += x;
  kart.z += z;
  const point = track.project(kart.x, kart.z, kart.index);
  const wall = boundary(track, kart, point);
  if (wall?.depth > 0) correctBoundary(track, kart, point, wall);
  kart.offset = point.offset;
  kart.y = point.y;
  kart.surface = track.surfaceAt(point.s, point.offset);
  return Math.max(0, (kart.x - previousX) * x + (kart.z - previousZ) * z) / Math.hypot(x, z);
}

function applyImpulse(kart, velocity, dx, dz) {
  const heading = kart.heading + kart.slip;
  const slowdown = Math.min(0, dx * Math.sin(heading) + dz * Math.cos(heading));
  setVelocity(kart, velocity.x + dx, velocity.z + dz, Math.max(0, kart.speed + slowdown));
}

export function resolveKartContacts(race) {
  for (let pass = 0; pass < 2; pass++) {
    let overlap = false;
    for (const [i, a] of race.karts.entries()) {
      if (a.finish !== null) continue;
      for (let j = i + 1; j < race.karts.length; j++) {
        const b = race.karts[j];
        if (b.finish !== null) continue;
        const point = contact(a, b);
        if (!point) continue;
        const { x, z, depth } = point;
        const share = a.sugar > 0 && b.sugar <= 0 ? 0.35 : b.sugar > 0 && a.sugar <= 0 ? 0.65 : 0.5;
        const correction = Math.min(0.40, depth - PAIR_SLOP);
        if (correction > 0.001) {
          overlap = true;
          const moveA = correction * share;
          const appliedA = moveOffKart(race.track, a, -x * moveA, -z * moveA);
          const moveB = correction - appliedA;
          const appliedB = moveB > PAIR_SLOP ? moveOffKart(race.track, b, x * moveB, z * moveB) : 0;
          const remaining = correction - appliedA - appliedB;
          if (remaining > PAIR_SLOP) moveOffKart(race.track, a, -x * remaining, -z * remaining);
        }
        if (pass === 0) resolveVelocity(race, a, b, x, z, share);
      }
    }
    if (!overlap) break;
  }
}

function resolveVelocity(race, a, b, x, z, share) {
  const va = kartVelocity(a);
  const vb = kartVelocity(b);
  const dx = va.x - vb.x;
  const dz = va.z - vb.z;
  const closing = dx * x + dz * z;
  const playerContact = a === race.player || b === race.player;
  const sliding = dx * z - dz * x;
  if (playerContact && closing > -0.3) {
    const speed = Math.min(a.speed, b.speed);
    const rub = clamp(speed * 0.013 + (Math.abs(sliding) + Math.max(0, closing)) / 10, 0, 1);
    race.player.kartScrape = Math.max(race.player.kartScrape, rub);
  }
  if (closing <= 0) return;

  const normal = Math.min(4.0, closing * (closing > 2.2 ? 1.12 : 1));
  const friction = clamp(sliding * 0.2, -normal * 0.18, normal * 0.18);
  const ix = x * normal + z * friction;
  const iz = z * normal - x * friction;
  applyImpulse(a, va, -ix * share, -iz * share);
  applyImpulse(b, vb, ix * (1 - share), iz * (1 - share));
  if (!playerContact || closing <= 2.2) return;

  const rival = a === race.player ? b : a;
  if (race.tick - race.bumpTicks[rival.id] >= IMPACT_COOLDOWN) {
    race.bumpTicks[rival.id] = race.tick;
    race.events.push({ type: 'bump', strength: clamp(closing / 10, 0, 1) });
  }
}
