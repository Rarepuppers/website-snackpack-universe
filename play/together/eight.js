// Website Play • house rules are shared by browsers and the room service.
const events = [
  [1958, 'Explorer 1 enters orbit', '🛰️'],
  [1961, 'First human in space', '🚀'],
  [1969, 'First footprints on the Moon', '🌕'],
  [1976, 'Viking 1 lands on Mars', '🔴'],
  [1977, 'Voyager 1 launches', '📡'],
  [1981, 'First Space Shuttle flight', '🛫'],
  [1990, 'Hubble launches', '🔭'],
  [1997, 'Sojourner rolls onto Mars', '🛞'],
  [1998, 'First space station module of the ISS launches', '🛰️'],
  [2000, 'First ISS crew arrives', '🧑‍🚀'],
  [2004, 'Spirit rover lands on Mars', '📷'],
  [2012, 'Curiosity lands on Mars', '🪨'],
  [2015, 'New Horizons flies past Pluto', '🌌'],
  [2021, 'James Webb telescope launches', '✨'],
  [2022, 'Artemis I launches', '🌍'],
]
export function eight(c) {
  if (c.g === 127) return books(c)
  if (c.g === 128) return sow(c)
  const { s, init, shuffle, act, t, v, grid, next, end, all } = c
  if (init) {
    const deck = shuffle(events)
    s.line = deck.splice(0, 2).sort((a, b) => a[0] - b[0])
    s.queue = deck.slice(0, s.rules === 'Quick' ? 6 : 10)
    s.misses = 0
    return
  }
  const [year, name, pic] = s.queue[0]
  v.help =
    pic +
    ' ' +
    name +
    ' • Choose its place in history together. ' +
    s.queue.length +
    ' left • ' +
    (3 - s.misses) +
    ' chances'
  grid(
    1,
    s.line.map(([y, x, a]) => y + ' ' + a + ' ' + x),
  )
  for (let j = 0; j <= s.line.length; j++)
    act(j ? 'After ' + s.line[j - 1][0] : 'Before ' + s.line[0][0], () => {
      const correct = s.line.filter((a) => a[0] < year).length
      if (j === correct) {
        s.line.splice(j, 0, s.queue.shift())
        s.log = 'Correct! ' + year + ' • ' + name
        s.points = all.map(() => s.line.length - 2)
        next()
        if (!s.queue.length)
          end('Great Oak Observatory • complete! ' + s.line.map((x) => x[0]).join(' → '))
      } else if (++s.misses >= 3) {
        s.failed = true
        s.points.fill(0)
        end(name + ' • ' + year + '. Try a new expedition.')
      } else s.log = 'Go ' + (j < correct ? 'later' : 'earlier') + ' in time.'
    })
}
function sow({ s, init, act, grid, v, t, range, next, end }) {
  if (init) {
    s.pits = range(12).fill(4)
    s.seen = {}
    return
  }
  const side = (x) => Math.floor(x / 6),
    sum = (p, z) => p.reduce((a, x, j) => a + (side(j) === z ? x : 0), 0)
  function moves() {
    const options = []
    s.pits.forEach((seeds, j) => {
      if (!seeds || side(j) !== s.t) return
      let p = s.pits.slice(),
        k = j,
        path = []
      p[j] = 0
      while (seeds) {
        k = (k + 1) % 12
        if (k === j) continue
        p[k]++
        path.push(k)
        seeds--
      }
      if (!sum(p, 1 - s.t)) return
      let take = 0,
        q = p.slice()
      for (; side(k) !== s.t && [2, 3].includes(q[k]); k = (k + 11) % 12) {
        take += q[k]
        q[k] = 0
      }
      if (!sum(q, 1 - s.t)) take = 0
      options.push({ p: take ? q : p, j, take, path })
    })
    return options
  }
  v.help =
    'Your side is ' +
    (t ? 'top' : 'bottom') +
    '. Sow anticlockwise. Capture 2 or 3 on the far side without emptying it. First to 25.'
  const order = [11, 10, 9, 8, 7, 6, 0, 1, 2, 3, 4, 5]
  grid(
    6,
    order.map((j) => s.pits[j]),
  )
  v.trail = (s.trail || []).map((j) => order.indexOf(j))
  for (const { p, j, take, path } of moves())
    act(
      'Sow ' + s.pits[j] + ' seeds',
      () => {
        s.pits = p
        s.trail = path
        s.points[t] += take
        s.log = take ? 'Captured ' + take + ' seeds' : 'Sowed ' + path.length + ' seeds'
        next()
        const id = p.join(',') + '-' + s.t
        s.seen[id] = (s.seen[id] || 0) + 1
        if (s.points[t] >= 25) return end('Majority captured')
        if (!moves().length || s.seen[id] >= 3 || s.moves >= 240) {
          s.points.forEach((_, z) => (s.points[z] += sum(p, z)))
          s.pits.fill(0)
          end('Remaining seeds collected')
        }
      },
      order.indexOf(j),
      take * 5 + p.filter(Boolean).length,
    )
}
function books({ s, init, shuffle, range, n, all, i, t, v, act, grid, next, end }) {
  // Single-deal partnership edition. Opposite seats share books.
  const team = (j) => j % 2,
    rank = (x) => (x % 54 >= 52 ? 13 : x % 13),
    wild = (x) => [1, 13].includes(rank(x))
  const name = (x) =>
    rank(x) === 13
      ? 'Joker'
      : ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rank(x)] +
        '♣♦♥♠'[Math.floor((x % 54) / 13)]
  const points = (x) => (rank(x) === 13 ? 50 : [0, 1].includes(rank(x)) ? 20 : rank(x) >= 7 ? 10 : 5)
  if (init) {
    s.deck = shuffle(range(54 * (n + 1)))
    s.hand = all.map(() => s.deck.splice(0, 11))
    s.foot = all.map(() => s.deck.splice(0, 11))
    s.melds = [{}, {}]
    s.discard = []
    s.pick = []
    s.footOut = []
    return
  }
  const a = s.hand[t],
    m = s.melds[team(t)],
    pick = s.pick
  const canExit = () =>
    Object.values(m).some((b) => b.length === 7 && !b.some(wild)) &&
    Object.values(m).some((b) => b.length === 7 && b.some(wild)) &&
    all.every((j) => team(j) !== team(t) || !s.foot[j].length)
  const tally = (done = false) =>
    all.map((j) => {
      let total = 0
      for (const b of Object.values(s.melds[team(j)]))
        total += b.reduce((a, x) => a + points(x), 0) + (b.length === 7 ? (b.some(wild) ? 300 : 500) : 0)
      if (done)
        for (const k of all)
          if (team(j) === team(k)) for (const x of [...s.hand[k], ...s.foot[k]]) total -= points(x)
      return total
    })
  const finish = () => {
    s.points = tally(true)
    end('Books scored • unplayed cards deducted')
  }
  v.help =
    'Team ' +
    (team(t) + 1) +
    ' • ' +
    (s.foot[t].length ? 'Hand' : 'Foot') +
    ' • Draw two. Meld 3–7 of a kind. Twos and jokers wild, fewer wilds than naturals. Finish both feet with a clean and a mixed book. Stock ' +
    s.deck.length
  grid(
    2,
    s.melds.flatMap((o, k) =>
      Object.values(o).map((b) => 'Team ' + (k + 1) + ' • ' + b.map(name).join(' ')),
    ),
  )
  if (i >= 0) v.secret = s.hand[i].map(name).join(' ')
  if (!s.phase) {
    act('Draw two', () => {
      a.push(...s.deck.splice(0, 2))
      s.phase = 1
    })
    if (s.discard.length)
      act('Take ' + name(s.discard.at(-1)), () => {
        a.push(s.discard.pop())
        s.phase = 1
      })
    return
  }
  for (const x of a)
    act(
      (pick.includes(x) ? '✓ ' : '') + name(x),
      () => (s.pick = pick.includes(x) ? pick.filter((y) => y !== x) : [...pick, x]),
    )
  const discard = () => {
    s.pick = []
    s.phase = 0
    if (s.deck.length < 2) finish()
    else next()
  }
  const remove = () => {
    s.hand[t] = a.filter((x) => !pick.includes(x))
    s.pick = []
    if (!s.hand[t].length) {
      if (s.foot[t].length) {
        s.hand[t] = s.foot[t].splice(0)
        s.log = 'Picked up the foot!'
      } else {
        s.footOut[t] = true
        finish()
        s.points = s.points.map((x, j) => x + (team(j) === team(t) ? 100 : 0))
      }
    }
  }
  if (!pick.length) return
  act('Clear selection', () => (s.pick = []))
  if (pick.length === a.length && !s.foot[t].length && !canExit() && pick.length === 1) {
    v.note = 'Build both books before going out. Keep this card and pass.'
    act('Keep last card and pass', discard)
  }
  if (pick.length === 1 && (a.length > 1 || s.foot[t].length || canExit()))
    act('Discard', () => {
      s.discard.push(pick[0])
      remove()
      if (!s.done) discard()
    })
  for (let k = 0; k < 13; k++) {
    const b = [...(m[k] || []), ...pick]
    if (
      k === 1 ||
      b.length < 3 ||
      b.length > 7 ||
      !b.every((x) => wild(x) || rank(x) === k) ||
      b.filter(wild).length * 2 >= b.length
    )
      continue
    const old = m[k]
    m[k] = b
    const valid = a.length > pick.length || s.foot[t].length || canExit()
    if (old) m[k] = old
    else delete m[k]
    if (valid)
      act('Meld ' + b.map(name).join(' '), () => {
        m[k] = b
        s.points = tally()
        remove()
      })
  }
}
