import { clamp } from './track.js';

const HALF_LENGTH = 0.58;
const HALF_WIDTH = 0.35;
const MAX_RANGE_SQUARED = 1.9;
const MAX_KICK = 2.4;

function body(kart) {
  const forward = [Math.sin(kart.heading), Math.cos(kart.heading)];
  return { forward, across: [forward[1], -forward[0]] };
}

function radius(shape, x, z) {
  return HALF_LENGTH * Math.abs(shape.forward[0] * x + shape.forward[1] * z) +
    HALF_WIDTH * Math.abs(shape.across[0] * x + shape.across[1] * z);
}

function contact(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > MAX_RANGE_SQUARED || Math.abs(a.y - b.y) > 0.55) return null;
  const A = body(a);
  const B = body(b);
  let best = null;
  for (const [x, z] of [A.forward, A.across, B.forward, B.across]) {
    const separation = dx * x + dz * z;
    const depth = radius(A, x, z) + radius(B, x, z) - Math.abs(separation);
    if (depth <= 0) return null;
    if (best && depth >= best.depth) continue;
    const sign = separation < 0 ? -1 : 1;
    best = { x: x * sign, z: z * sign, depth };
  }
  return best;
}

function moveOffKart(track, kart, x, z) {
  kart.x += x;
  kart.z += z;
  const projection = track.project(kart.x, kart.z, kart.index);
  const wall = track.width / 2 - 0.35;
  if (Math.abs(projection.offset) > wall) {
    const edge = track.at(projection.s, clamp(projection.offset, -wall, wall));
    kart.x = edge.x;
    kart.z = edge.z;
  }
  kart.offset = clamp(projection.offset, -wall, wall);
  kart.y = projection.y;
}

export function resolveKartContacts(race) {
  for (const [i, a] of race.karts.entries()) {
    if (a.finish !== null) continue;
    for (let j = i + 1; j < race.karts.length; j++) {
      const b = race.karts[j];
      if (b.finish !== null) continue;
      const point = contact(a, b);
      if (!point) continue;
      const { x, z, depth } = point;
      const shareA = a.sugar > 0 && b.sugar <= 0 ? 0.20 : b.sugar > 0 && a.sugar <= 0 ? 0.80 : 0.5;
      const correction = Math.min(0.38, depth + 0.012);
      moveOffKart(race.track, a, -x * correction * shareA, -z * correction * shareA);
      moveOffKart(race.track, b, x * correction * (1 - shareA), z * correction * (1 - shareA));
      if (a.bumpCooldown > 0 || b.bumpCooldown > 0) continue;
      const headingA = a.heading + a.slip;
      const headingB = b.heading + b.slip;
      const approachA = (Math.sin(headingA) * x + Math.cos(headingA) * z) * a.speed;
      const approachB = (Math.sin(headingB) * x + Math.cos(headingB) * z) * b.speed;
      const closing = approachA - approachB;
      if (closing < 1.5 && depth < 0.16) continue;
      const kick = clamp(closing * 0.23, 0.65, MAX_KICK);
      for (const [kart, share, sign, toward] of [
        [a, shareA, -1, approachA], [b, 1 - shareA, 1, -approachB],
      ]) {
        kart.contactX += x * sign * kick * share;
        kart.contactZ += z * sign * kick * share;
        kart.speed = Math.max(0, kart.speed - Math.min(1.15, Math.max(0, toward) * 0.055) * share);
        kart.bumpCooldown = 0.24;
        if (kart === race.player) race.events.push({ type: 'bump' });
      }
    }
  }
}
