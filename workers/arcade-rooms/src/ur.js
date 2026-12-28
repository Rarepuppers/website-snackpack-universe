// Correspondence adapter for Royal Game of Ur. Both routes meet on the middle row.
const path = (seat, n) => (n <= 4 ? seat * 16 + 4 - n : n <= 12 ? n + 3 : seat * 16 + 20 - n)
const safe = (n) => [4, 8, 14].includes(n)
export function startUr() {
  return {
    g: 130,
    t: 0,
    points: [0, 0],
    pieces: [Array(7).fill(0), Array(7).fill(0)],
    roll: null,
    log: '',
    moves: 0,
  }
}
export function ur(s, i, cmd) {
  const t = s.t,
    p = s.pieces[t],
    other = s.pieces[1 - t]
  const cells = Array.from({ length: 24 }, () => ({ label: '' }))
  for (let z = 0; z < 2; z++) {
    for (let n = 1; n <= 14; n++) cells[path(z, n)].label = safe(n) ? '✿' : '·'
  }
  for (let z = 0; z < 2; z++) {
    for (const n of s.pieces[z]) if (n > 0 && n < 15) cells[path(z, n)].label = z ? '◆' : '●'
    cells[z * 16 + 4].label = '↗' + s.pieces[z].filter((n) => !n).length
    cells[z * 16 + 5].label = '✓' + s.points[z]
  }
  const v = {
    active: i === t && !s.done,
    t,
    actions: [],
    points: s.points,
    result: s.done,
    grid: { cols: 8, cells },
    help:
      '● top · ◆ bottom. Enter from the left four, cross the centre, exit on an exact 15. Rosettes grant another roll. ' +
      s.log,
    lastCell: s.lastCell,
  }
  if (!v.active) return v
  function act(label, cell, fn) {
    const id = String(v.actions.length)
    v.actions.push({ id, label, cell })
    if (cmd === id) {
      v.changed = true
      s.moves++
      fn()
    }
  }
  if (s.roll == null)
    act('Roll four dice', -1, () => {
      s.roll = Array.from(crypto.getRandomValues(new Uint8Array(4))).reduce(
        (a, b) => a + (b & 1),
        0,
      )
      s.log = 'Rolled ' + s.roll
      if (!s.roll) {
        s.roll = null
        s.t = 1 - t
      }
    })
  else {
    for (const n of new Set(p)) {
      const y = n + s.roll
      if (y > 15 || (y < 15 && p.includes(y)) || (y === 8 && other.includes(y))) continue
      act('Move ' + (n || 'from start') + ' → ' + y, n ? path(t, n) : t * 16 + 4, () => {
        p[p.indexOf(n)] = y
        s.log = 'Moved to ' + y
        if (y >= 5 && y <= 12 && other.includes(y)) {
          other[other.indexOf(y)] = 0
          s.log += ' · captured'
        }
        s.lastCell = y === 15 ? t * 16 + 5 : path(t, y)
        if (y === 15 && ++s.points[t] === 7) s.done = 'All seven home'
        if (!safe(y)) s.t = 1 - t
        s.roll = null
      })
    }
    if (!v.actions.length)
      act('No legal move · pass', -1, () => {
        s.t = 1 - t
        s.roll = null
      })
  }
  return v
}
