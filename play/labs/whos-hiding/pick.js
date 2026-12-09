// Tap resolution. candidates: [{ key, dist (CSS px to its visible centre), hit (finger is on it) }].
export function resolvePick(candidates, isTarget) {
  if (!candidates.length) return null;
  const direct = candidates.find(c => c.hit);
  if (direct && isTarget(direct.key)) return direct.key;
  const sorted = [...candidates].sort((a, b) => a.dist - b.dist), best = sorted[0];
  const target = sorted.find(c => isTarget(c.key) && c.dist <= best.dist * 1.4);
  return (target || direct || best).key;
}
// The radius shrinks when zoomed out, so one tap never covers a whole crowd.
export const tapRadius = (scale, large) => Math.max(10, Math.min(large ? 40 : 28, scale * (large ? .42 : .3)));
