const SUBDIVISIONS = 24;
const MAX_SEARCH_DISTANCE = 28;

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const wrap = (n, length) => ((n % length) + length) % length;
export const angleDelta = (to, from) => wrap(to - from + Math.PI, 2 * Math.PI) - Math.PI;

function curve(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

export function makeTrack(data) {
  const { points } = data;
  const samples = [];
  let length = 0;
  for (let index = 0; index < points.length; index++) {
    const a = points[wrap(index - 1, points.length)];
    const b = points[index];
    const c = points[(index + 1) % points.length];
    const d = points[(index + 2) % points.length];
    for (let step = 0; step < SUBDIVISIONS; step++) {
      const t = step / SUBDIVISIONS;
      const x = curve(a.x, b.x, c.x, d.x, t);
      const y = curve(a.y, b.y, c.y, d.y, t);
      const z = curve(a.z, b.z, c.z, d.z, t);
      const previous = samples.at(-1);
      if (previous) length += Math.hypot(x - previous.x, z - previous.z);
      samples.push({ x, y, z, s: length });
    }
  }
  length += Math.hypot(samples.at(-1).x - samples[0].x, samples.at(-1).z - samples[0].z);
  const start = samples[data.startIndex * SUBDIVISIONS].s;
  const pointDistance = index => wrap(samples[index * SUBDIVISIONS].s - start, length);

  function pose(index, t, offset = 0) {
    const a = samples[index];
    const b = samples[(index + 1) % samples.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const span = Math.hypot(dx, dz);
    return {
      x: a.x + dx * t + dz / span * offset,
      y: a.y + (b.y - a.y) * t,
      z: a.z + dz * t - dx / span * offset,
      angle: Math.atan2(dx, dz),
      index,
    };
  }

  function at(distance, offset = 0) {
    const s = wrap(distance + start, length);
    let lo = 0;
    let hi = samples.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].s <= s) lo = mid;
      else hi = mid;
    }
    const span = (samples[lo + 1]?.s ?? length) - samples[lo].s;
    return pose(lo, (s - samples[lo].s) / span, offset);
  }

  function project(x, z, previousIndex) {
    let nearest;
    // Follow the previously validated section at overlapping elevations.
    for (let step = -MAX_SEARCH_DISTANCE; step <= MAX_SEARCH_DISTANCE; step++) {
      const index = wrap(previousIndex + step, samples.length);
      const a = samples[index];
      const b = samples[(index + 1) % samples.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const span = Math.hypot(dx, dz);
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (span * span), 0, 1);
      const ox = x - a.x - dx * t;
      const oz = z - a.z - dz * t;
      const error = ox * ox + oz * oz;
      if (nearest && error >= nearest.error) continue;
      nearest = {
        ...pose(index, t), error,
        offset: (ox * dz - oz * dx) / span,
        s: wrap(a.s + t * span - start, length),
      };
    }
    return nearest;
  }

  return {
    ...data, samples, length, at, project,
    checkpoints: data.checkpoints.map(pointDistance),
    boostPads: data.boostPads.map(pad => ({ s: pointDistance(pad.point), offset: pad.offset })),
    crumbs: data.crumbs.map(patch => ({ s: pointDistance(patch.point), side: patch.side })),
  };
}
