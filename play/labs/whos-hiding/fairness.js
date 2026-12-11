// Pure fairness rules. The estimate lets a phone generate fair Daily hunts with
// no GPU pass; dev/check-hunts.mjs measures the same thing with real pixels.
import { PAID_PROP_DIMS } from './data/paid-places.js';
import { PROP_DIMS } from './data/bakery-hills.js';
export const ALL_PROP_DIMS = {...PROP_DIMS,...PAID_PROP_DIMS};
export const ELEVATION = 40 * Math.PI / 180;
const S = Math.sin(ELEVATION), C = Math.cos(ELEVATION);
export const FIGURE = { w: .36, h: .7 };
const SIZES = { animal: [.5, .42], object: [.42, .42], golden: [.44, .36], cast: [.42, .74] };
export const sizeOf = f => { const [w, h] = SIZES[f.kind] || [FIGURE.w, FIGURE.h]; return { w: w * f.scale, h: h * f.scale }; };

// Cover is padded for hats, balloons, arms and roofs, so the estimate errs
// towards "hidden" and never calls a hidden target fair.
const PAD = { x: .14, top: .23 };
// Small things vanish behind one figure, so they need a clearer spot.
export const minVisibleFor = (kind, base) => kind === 'npc' || kind === 'cast' ? base : Math.max(base, .8);
// Screen-plane rectangle: x across, u up, z for draw order.
export function figureRect(f) {
  const { w, h } = sizeOf(f), u = f.y * C - f.z * S;
  return { x0: f.x - w / 2, x1: f.x + w / 2, u0: u, u1: u + h * C, z: f.z };
}
export function propRect([type, x, z, deg, scale]) {
  let [w, d, h] = ALL_PROP_DIMS[type];
  if (Math.abs(deg % 180) > 45) [w, d] = [d, w];
  w *= scale; d *= scale; h *= scale;
  return { x0: x - w / 2, x1: x + w / 2, u0: -(z + d / 2) * S, u1: -(z - d / 2) * S + h * C, z };
}
export function visibility(f, rects, self, pad=PAD) {
  const r = figureRect(f), NX = 5, NU = 8;
  const over = rects.filter(o => o !== self && o.z > f.z && o.x0 - pad.x < r.x1 && o.x1 + pad.x > r.x0 && o.u0 < r.u1 && o.u1 + pad.top > r.u0);
  let seen = 0;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NU; j++) {
    const x = r.x0 + (i + .5) / NX * (r.x1 - r.x0), u = r.u0 + (j + .5) / NU * (r.u1 - r.u0);
    if (!over.some(o => x > o.x0 - pad.x && x < o.x1 + pad.x && u > o.u0 && u < o.u1 + pad.top)) seen++;
  }
  return seen / (NX * NU);
}
// What makes a target recognisable. No other figure may share this key.
export function keyOf(f) {
  if (f.kind === 'cast' || f.kind === 'object') return `${f.kind}:${f.look}`;
  if (f.kind === 'animal') return `animal:${f.look}:${f.colour}`;
  if (f.kind === 'golden') return 'golden';
  return `npc:${f.head}:${f.shirt}:${f.held}:${f.pose}`;
}
export function difficulty(f, figures, visible) {
  let near = 0, alike = 0;
  for (const o of figures) {
    if (o === f) continue;
    const dx = o.x - f.x, dz = o.z - f.z;
    if (dx * dx + dz * dz < 2.25) {
      near++;
      if (f.kind === 'npc' ? o.shirt === f.shirt || o.head === f.head : o.kind === f.kind) alike++;
    }
  }
  const small = f.kind === 'object' || f.kind === 'animal' ? .1 : 0;
  return Math.min(1, (1 - visible) * .75 + Math.min(1, near / 12) * .35 + Math.min(1, alike / 4) * .2 + small);
}
export function uniqueProblems(figures, targetIds) {
  const counts = new Map();
  for (const f of figures) counts.set(keyOf(f), (counts.get(keyOf(f)) || 0) + 1);
  return targetIds.filter(id => counts.get(keyOf(figures[id])) !== 1);
}
export function spreadProblems(figures, targetIds, bounds, tray = 5) {
  const out = [], first = targetIds.slice(0, tray).map(id => figures[id]);
  const mx = (bounds.x0 + bounds.x1) / 2, mz = (bounds.z0 + bounds.z1) / 2;
  if (new Set(first.map(f => (f.x > mx) + 2 * (f.z > mz))).size < 3) out.push('first tray covers fewer than 3 quarters');
  for (let i = 0; i < targetIds.length; i++) for (let j = 0; j < i; j++) {
    const a = figures[targetIds[i]], b = figures[targetIds[j]];
    if (Math.hypot(a.x - b.x, (a.z - b.z) * S) < .9) out.push(`targets ${a.id} and ${b.id} overlap`);
  }
  return out;
}
