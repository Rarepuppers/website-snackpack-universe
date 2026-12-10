import { wrap } from './track.js';

const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const cross = (ax, az, bx, bz) => ax * bz - az * bx;

function crossing(a, b, c, d) {
  const ux = b.x - a.x;
  const uz = b.z - a.z;
  const vx = d.x - c.x;
  const vz = d.z - c.z;
  const denominator = cross(ux, uz, vx, vz);
  if (Math.abs(denominator) < 0.00001) return null;
  const t = cross(c.x - a.x, c.z - a.z, vx, vz) / denominator;
  const u = cross(c.x - a.x, c.z - a.z, ux, uz) / denominator;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  const entry = mix(a, b, t);
  const exit = mix(c, d, u);
  // A projected crossing is only a corner join if the surfaces meet in height.
  return Math.abs(entry.y - exit.y) <= 0.55 ? mix(entry, exit, 0.5) : null;
}

export function courseEdges(track) {
  const count = Math.ceil(track.length / 0.42);
  const step = track.length / count;
  const center = Array.from({ length: count }, (_, i) => {
    const s = i * step;
    const a = track.at(s - 0.66);
    const b = track.at(s + 0.66);
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    return { ...track.at(s), nx: Math.cos(heading), nz: -Math.sin(heading) };
  });
  const edges = new Map();
  return offset => {
    if (edges.has(offset)) return edges.get(offset);
    const ring = center.map(point => ({ x: point.x + point.nx * offset, y: point.y,
      z: point.z + point.nz * offset }));
    const search = Math.ceil((2 * Math.abs(offset) + 1) / step);
    const at = i => ring[wrap(i, count)];
    for (let i = 0; i < count; i++) {
      for (let j = i + 2; j <= i + search; j++) {
        const join = crossing(at(i), at(i + 1), at(j), at(j + 1));
        if (!join) continue;
        // Collapse the local loop at the join and keep the common course stations.
        for (let k = i + 1; k <= j; k++) ring[wrap(k, count)] = join;
        break;
      }
    }
    ring.push(ring[0]);
    edges.set(offset, ring);
    return ring;
  };
}

export function walkKerb(edge, visit) {
  const spans = edge.slice(1).map((b, i) => Math.hypot(b.x - edge[i].x, b.z - edge[i].z));
  const length = spans.reduce((total, span) => total + span, 0);
  // An even number of stripes keeps the alternating colors continuous at the lap seam.
  const stripe = length / (Math.max(1, Math.round(length / (2 * 1.57))) * 2);
  let distance = 0;
  let band = 0;
  for (const [i, span] of spans.entries()) {
    if (span < 0.000001) {
      // The adjacent offsets can still move across a trimmed inside join.
      visit(i, 0, 1, band % 2);
      continue;
    }
    const end = distance + span;
    let from = 0;
    while ((band + 1) * stripe < end - 0.000001) {
      const to = ((band + 1) * stripe - distance) / span;
      visit(i, from, to, band % 2);
      from = to;
      band++;
    }
    visit(i, from, 1, band % 2);
    if (Math.abs((band + 1) * stripe - end) <= 0.000001) band++;
    distance = end;
  }
}

export function edgePoint(ring, index, fraction) {
  return mix(ring[index], ring[index + 1], fraction);
}
