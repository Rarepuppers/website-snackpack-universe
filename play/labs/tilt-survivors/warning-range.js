// Distance to first cover on the current ray. Charges sweep a body, shots
// collide at their center. Only bosses can continue through a jar.
export function warningRange(g, source, dx, dy, reach, boss = false) {
  const radius = source.type === "sprinkle" || (boss && source.kind !== "popper") ? source.r : 0;
  const { x, y } = source;
  const w = g.arena.w, h = g.arena.h;
  if (dx) reach = Math.min(reach, ((dx > 0 ? w - radius : radius) - x) / dx);
  if (dy) reach = Math.min(reach, ((dy > 0 ? h - radius : radius) - y) / dy);
  if (g.banquet) for (const block of g.blocks) {
    if (boss && block.kind === "jar") continue;
    const ax = block.x - x, ay = block.y - y;
    const along = ax*dx + ay*dy, cross = ax*dy - ay*dx;
    const chord = (block.r + radius)**2 - cross**2;
    if (along > 0 && chord > 0) reach = Math.min(reach, along - Math.sqrt(chord));
  }
  return Math.max(0, reach);
}
