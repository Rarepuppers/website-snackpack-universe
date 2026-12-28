import { eight } from './eight.js'
import { track, rack, fleet, euchre } from './classic.js'
import { festival } from './festival.js'
import { adventures } from './adventures.js'
import { tables } from './tables.js'
import { deals } from './deals.js'
import { races } from './races.js'
import { ids, names, icons } from './catalog.js'
import { party } from './party.js'
import { boards } from './boards.js'
import { cards } from './cards.js'
import { studio } from './studio.js'
export const range = (n) => Array.from({ length: n }, (_, i) => i)
export function start(g, n, seed = Date.now(), seconds = 60, rules = 'Quick', coop = false) {
  let r = 0
  for (let c of String(seed)) r = (Math.imul(31, r) + c.charCodeAt(0)) >>> 0
  const s = {
    g,
    n,
    r,
    rules,
    coop,
    t: 0,
    points: range(n).fill(0),
    seconds,
    phase: 0,
    log: '',
    moves: 0,
  }
  run(s, 0, 'init')
  return s
}
export function run(s, i, cmd = '', arg = '') {
  const { g, n, t } = s,
    all = range(n),
    init = cmd === 'init'
  const rand = (k) => Math.floor(((s.r = (Math.imul(1664525, s.r) + 1013904223) >>> 0) / 4294967296) * k)
  const shuffle = (a) => {
    a = [...a]
    for (let j = a.length - 1; j; j--) {
      let k = rand(j + 1)
      ;[a[k], a[j]] = [a[j], a[k]]
    }
    return a
  }
  const next = (d = 1) => (s.t = (s.t + d + n) % n)
  const end = (msg = '', winner) => {
    if (winner != null) s.points[winner] = Math.max(...s.points) + 1
    s.done = msg || 'Round complete'
    delete s.deadline
  }
  const v = { actions: [], title: names[g], note: s.log, active: i === t, points: s.points, t }
  const grid = (cols, cells) =>
    (v.grid = {
      cols,
      cells: cells.map((x) => (typeof x === 'object' && x !== null ? x : { label: x ?? '' })),
    })
  const act = (label, fn, cell = -1, weight = 1, kind = '') => {
    if (!v.active || init || s.done || i < 0 || v.changed) return
    const id = String(v.actions.length)
    const a = { id, label, cell, weight, kind }
    v.actions.push(a)
    if (cmd === id) {
      if (kind === 'text' && (typeof arg !== 'string' || !arg.trim() || arg.length > 65)) return
      if (cell >= 0) s.lastCell = cell
      v.changed = true
      s.moves++
      fn(typeof arg === 'string' ? arg.trim() : arg)
    }
  }
  const text = (label, fn) => act(label, fn, -1, 1, 'text')
  const timer = () => (s.deadline = Date.now() + s.seconds * 1000)
  const ctx = {
    s,
    i,
    g,
    n,
    t,
    all,
    init,
    rand,
    shuffle,
    next,
    end,
    v,
    grid,
    act,
    text,
    timer,
    range,
    icons,
    cmd,
    arg,
  }
  if (!s.done)
    (g >= 127
      ? eight
      : g === 34 && s.rules !== 'Quick'
        ? rack
        : g === 53
          ? euchre
          : g === 33 && s.rules !== 'Quick'
            ? fleet
            : [30, 31].includes(g)
              ? track
              : [44, 60].includes(g) || (g >= 112 && ![118, 123].includes(g))
                ? tables
                : g >= 97 && g <= 111
                  ? races
                  : g === 118 || (g >= 89 && g <= 96)
                    ? adventures
                    : g >= 77
                      ? deals
                      : g >= 62
                        ? festival
                        : g < 15
                          ? party
                          : g < 27
                            ? studio
                            : g < 47
                              ? boards
                              : cards)(ctx)
  if (s.done) {
    v.result = s.done
    if (g === 28) v.replay = s.history
    v.active = false
    v.actions = []
    if (s.gallery) v.gallery = s.gallery
  }
  // Only expose moves made on a public board, never a private setup or draft.
  if (g === 27) v.lastCell = s.landed
  if ([28, 29, 42].includes(g)) v.lastCell = s.lastCell
  v.deadline = s.deadline
  return v
}
