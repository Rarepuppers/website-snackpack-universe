const n = 7,
  x = (i) => i % n,
  y = (i) => Math.floor(i / n)
const horizontal = (w) => w[1] === 'H'
function blocked(a, b, walls) {
  const pos = Math.min(a, b)
  return walls.some(([p, o]) =>
    Math.abs(a - b) === n
      ? o === 'H' && (pos === p || pos === p + 1)
      : o === 'V' && (pos === p || pos === p + n),
  )
}
function around(p, walls) {
  return [p + n, p - n, p + 1, p - 1].filter(
    (i) => i >= 0 && i < n * n && Math.abs(x(i) - x(p)) <= 1 && !blocked(p, i, walls),
  )
}
function moves(a, b, walls) {
  return around(a, walls).flatMap((i) => {
    if (i !== b) return [i]
    const next = around(b, walls).filter((j) => j !== a)
    return next.includes(2 * b - a) ? [2 * b - a] : next
  })
}
function path(a, goal, walls) {
  const queue = [[a]],
    seen = new Set([a])
  for (const route of queue) {
    const i = route.at(-1)
    if (y(i) === goal) return route
    for (const j of around(i, walls))
      if (!seen.has(j)) {
        seen.add(j)
        queue.push([...route, j])
      }
  }
  return []
}
function fence(s, i, o) {
  if (
    x(i) >= 6 ||
    y(i) >= 6 ||
    s.walls.some(([p, d]) => p === i || (d === o && Math.abs(p - i) === (o === 'H' ? 1 : n)))
  )
    return
  const walls = [...s.walls, [i, o]]
  if (path(s.me, 0, walls).length && path(s.cpu, 6, walls).length) return walls
}
export { moves, fence, path }
