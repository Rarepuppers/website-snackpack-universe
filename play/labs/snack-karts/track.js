const SUBDIVISIONS = 24;
const MAX_SEARCH_DISTANCE = 12;

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const wrap = (n, length) => ((n % length) + length) % length;
export const angleDelta = (to, from) => wrap(to - from + Math.PI, 2 * Math.PI) - Math.PI;

function curve(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

export function makeTrack(original, mirror = false, pilot = null) {
  const data = mirror ? { ...original,
    points: original.points.map(point => ({ ...point, x: -point.x })),
    hazards: original.hazards.map(hazard => ({ ...hazard, offset: -hazard.offset })),
    landmarks: original.landmarks.map(mark => ({ ...mark, side: -mark.side })),
    boostPads: original.boostPads.map(pad => ({ ...pad, offset: -pad.offset })),
    crumbs: original.crumbs.map(patch => ({ ...patch, side: -patch.side })),
    surfaces: (original.surfaces ?? []).map(zone => ({ ...zone, offset: -zone.offset })),
  } : original;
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
    let nearestIndex = previousIndex;
    let progress = 0;
    let error = Infinity;
    let offset = 0;
    let bestSpan = 0;
    // Search the previous route section rather than a competing crossing deck.
    for (let step = -MAX_SEARCH_DISTANCE; step <= MAX_SEARCH_DISTANCE; step++) {
      const index = wrap(previousIndex + step, samples.length);
      const a = samples[index];
      const b = samples[(index + 1) % samples.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const spanSquared = dx * dx + dz * dz;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / spanSquared, 0, 1);
      const ox = x - a.x - dx * t;
      const oz = z - a.z - dz * t;
      const squared = ox * ox + oz * oz;
      if (squared >= error) continue;
      nearestIndex = index;
      progress = t;
      error = squared;
      bestSpan = Math.sqrt(spanSquared);
      offset = (ox * dz - oz * dx) / bestSpan;
    }
    return { ...pose(nearestIndex, progress), error, offset,
      s: wrap(samples[nearestIndex].s + progress * bestSpan - start, length) };
  }

  const distanceBetween = (a, b) => wrap(a - b + length / 2, length) - length / 2;
  const handedness = mirror ? -1 : 1;
  const straight = pilot?.straight;
  const itemBoxes = [0.11, 0.32, 0.56, 0.78].flatMap((fraction, index) => {
    if (index === straight?.replace) {
      return straight.offsets.map((offset, position) => ({
        s: straight.pickups * length + straight.spacing * position, offset: offset * handedness, readyAt: 0,
      }));
    }
    const start = length * fraction;
    return [0, 1.35].flatMap((distance, row) =>
      (row === 0 ? [-1.85, 0, 1.85] : [-1.17, 0.62]).map(offset => ({ s: start + distance, offset: mirror ? -offset : offset, readyAt: 0 })));
  });
  // Keep the approach, ramp lip and touchdown clear of pickups.
  if(data.id==='ridge')for(const box of itemBoxes)if(box.s<48)box.s-=12;
  const zones = (data.surfaces ?? []).map(zone => ({ ...zone, s: pointDistance(zone.point) }));
  if (straight?.oil) {
    const oil = straight.oil;
    zones.push({ type:'oil', s:oil.fraction * length, offset:oil.offset * handedness, width:oil.width, length:oil.length });
  }
  const crumbs = data.crumbs.map(patch => ({ s: pointDistance(patch.point), side: patch.side }));
  const hazards = (data.hazards ?? []).map((hazard, index) =>
    ({ ...hazard, s: pointDistance(hazard.point), phase: 39 + 71 * index }));
  const roadEdge = data.width / 2;
  const curbStart = roadEdge - 0.78;
  const curbEnd = roadEdge + 0.28;
  const edgeLimit = data.bumperCurbs ? roadEdge - 0.29 : curbEnd + 1.4;
  const shoulderSurface = data.verge && data.verge !== 'curb' ? data.verge : 'dirt';

  function sectionWeight(s, section, fade = 0.025) {
    const fraction = wrap(s, length) / length;
    const blend = Math.min((fraction - section.start) / fade, (section.end - fraction) / fade);
    const t = clamp(blend, 0, 1);
    return t * t * (3 - 2 * t);
  }

  const apron = pilot?.apron;
  const lane = pilot?.lane;
  const laneOffset = lane ? s => {
    const weight = sectionWeight(s, lane, 0.043);
    return (lane.offset * weight + (roadEdge - lane.width / 2) * (1 - weight)) * lane.side * handedness;
  } : null;
  function apronAt(s, side) {
    return apron && side === apron.side * handedness ? sectionWeight(s, apron) : 0;
  }
  function edgeAt(s, side) {
    const apronEdge = edgeLimit + (apron ? apronAt(s, side) * apron.extra : 0);
    const laneEdge = lane && side === lane.side * handedness ? Math.abs(laneOffset(s)) + lane.width / 2 + 0.40 : 0;
    return Math.max(apronEdge, laneEdge);
  }

  function surfaceAt(s, offset) {
    if (lane && Math.abs(offset) > curbStart && sectionWeight(s, lane, 0.043) > 0 &&
      Math.abs(offset - laneOffset(s)) <= lane.width / 2) return 'packedDirt';
    if (Math.abs(offset) > curbEnd) {
      if (apronAt(s, Math.sign(offset)) && Math.abs(offset) > edgeLimit) return apron.ground ?? shoulderSurface;
      return shoulderSurface;
    }
    const zone = zones.find(entry => Math.abs(distanceBetween(s, entry.s)) < entry.length / 2 &&
      Math.abs(offset - entry.offset) < entry.width / 2);
    if (zone) return zone.type;
    if (hazards.some(mark => mark.type === 'milk' && Math.abs(distanceBetween(s, mark.s)) < mark.span / 2 &&
      Math.abs(offset - mark.offset) < 1.02)) return 'milk';
    if (crumbs.some(patch => Math.abs(distanceBetween(s, patch.s)) < 2.3 && offset * patch.side > data.width * 0.30))
      return 'crumbs';
    if (Math.abs(offset) > curbStart) return 'curb';
    return 'road';
  }
  const boostPads = data.boostPads.map(pad => ({ s: pointDistance(pad.point), offset: pad.offset }));
  if (straight?.boost) boostPads.push({ s:straight.boost.fraction * length, offset:straight.boost.offset * handedness });
  if (lane?.pickup) {
    const s=lane.pickup*length;
    itemBoxes.push({s,offset:laneOffset(s),readyAt:0});
  }
  if (lane?.boost) {
    const s = lane.boost * length;
    boostPads.push({ s, offset:laneOffset(s), duration:lane.duration });
  }
  return {
    ...data, mirror, samples, length, at, project, distanceBetween, itemBoxes, zones, surfaceAt,
    pilot, edgeAt, apronAt, laneOffset,
    hazards, roadEdge, curbStart, curbEnd, edgeLimit, shoulderSurface,
    landmarks: (data.landmarks ?? []).map(mark => ({ ...mark, s: pointDistance(mark.point) })),
    checkpoints: data.checkpoints.map(pointDistance),
    boostPads,
    crumbs,
  };
}
