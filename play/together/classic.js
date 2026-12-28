import * as E from '../brain-games/ports/euchre.js'
import * as L from '../brain-games/ports/ludo.js'
export function euchre({ s, init, act, grid, v, t, i, icons, all, end }) {
  function load(p) {
    s.e = p
    s.t = p.phase.startsWith('bid')
      ? p.bidTurn
      : p.phase === 'dealer-discard'
        ? p.dealer
        : p.turn < 0
          ? p.dealer
          : p.turn
    s.points = all.map((j) => p.teamScores[j % 2])
    if (p.phase === 'gameover') end('Match complete')
  }
  if (init) return load(E.createGame('normal', s.rules === 'Quick' ? 3 : 10, true))
  let p = s.e
  v.help =
    'Dealer ' +
    icons[p.dealer] +
    ' • ' +
    (p.trumpSuit == null
      ? 'Upcard ' + E.cardLabel(p.upcard)
      : E.SUIT_NAME[p.trumpSuit] + (p.alone ? ' • alone' : '')) +
    ' • ' +
    p.tricksWon.join(' / ')
  if (i >= 0) v.secret = p.hands[i].map(E.cardLabel).join(' ')
  grid(
    4,
    p.trick.map((x) => icons[x.p] + E.cardLabel(x.c)),
  )
  if (p.phase === 'bid1') {
    for (let alone of [false, true])
      act(alone ? 'Go alone' : 'Order up', () => load(E.orderUp(p, alone)))
    act('Pass', () => load(E.passBid1(p)))
  } else if (p.phase === 'bid2') {
    E.SUIT_NAME.forEach((x, k) => {
      if (k !== p.turnedDownSuit)
        for (let a of [false, true]) act(x + (a ? ' alone' : ''), () => load(E.callTrump(p, k, a)))
    })
    if (E.canPassBid2(p)) act('Pass', () => load(E.passBid2(p)))
  } else if (p.phase === 'dealer-discard')
    p.hands[t].forEach((x) => act('Discard ' + E.cardLabel(x), () => load(E.dealerDiscard(p, x))))
  else if (p.phase === 'handover') act('Next hand', () => load(E.nextHand(p)))
  else if (p.turn < 0) act('Collect', () => load(E.resolveTrick(p)))
  else E.legalMoves(p, t).forEach((x) => act(E.cardLabel(x), () => load(E.playCard(p, x))))
}
export function track({ s, g, n, t, init, range, act, all, v, grid, rand, next, end, icons }) {
  const ludo = g === 30,
    colors = n === 2 ? ['red', 'yellow'] : L.COLORS
  if (init) {
    s.pos = all.map(() => 0)
    s.h = all.map(() => [-1, -1, -1, -1])
    return
  }
  v.trail = s.steps
  const cell = (p) => 15 * p.row + p.col
  const square = (j) => {
    const row = Math.floor((j - 1) / 10)
    return (9 - row) * 10 + (row % 2 ? 9 - ((j - 1) % 10) : (j - 1) % 10)
  }
  const jumps = {
    1: 38,
    4: 14,
    9: 31,
    16: 6,
    21: 42,
    28: 84,
    36: 44,
    48: 26,
    49: 11,
    51: 67,
    56: 53,
    62: 19,
    64: 60,
    71: 91,
    80: 100,
    87: 24,
    93: 73,
    95: 75,
    98: 78,
  }
  const legal = (x) => (x < 0 ? s.roll === 6 : x + s.roll <= L.FINISH_STEPS)
  if (!ludo) {
    v.help = 'Reach 100 • ladders climb, snakes slide'
    grid(
      10,
      range(100).map((k) => {
        let r = 9 - Math.floor(k / 10),
          j = r * 10 + (r % 2 ? 10 - (k % 10) : (k % 10) + 1)
        return (
          all
            .filter((x) => s.pos[x] === j)
            .map((x) => icons[x])
            .join('') || (jumps[j] ? j + (jumps[j] > j ? '↗' : '↘') + jumps[j] : j)
        )
      }),
    )
  } else {
    let b = range(225).fill('')
    L.RING.forEach((p, j) => (b[cell(p)] = L.SAFE_RING_INDICES.has(j) ? '★' : '·'))
    L.COLORS.forEach((x, k) =>
      L.HOME_STRETCH[x].forEach((p) => (b[cell(p)] = ['🟥', '🟩', '🟨', '🟦'][k])),
    )
    all.forEach((j) =>
      s.h[j].forEach((x, k) => {
        let a = cell(L.cellForToken(colors[j], k, x))
        b[a] = icons[j] + '①②③④'[k]
      }),
    )
    v.help = 'Six to enter. Stars are safe. Roll exactly to finish. ' + s.h[t].join(' / ')
    grid(15, b)
  }
  if (!s.roll)
    act('Roll dice', () => {
      let a = 1 + rand(6)
      s.steps = []
      s.log = icons[t] + ' ' + '⚀⚁⚂⚃⚄⚅'[a - 1]
      if (!ludo) {
        let j = Math.min(100, s.pos[t] + a)
        s.steps = range(j - s.pos[t]).map((k) => square(s.pos[t] + k + 1))
        if (jumps[j]) {
          s.steps.push(square(jumps[j]))
          s.log += (jumps[j] > j ? ' • Ladder ' : ' • Snake ') + j + ' → ' + jumps[j]
        }
        s.pos[t] = jumps[j] || j
        if (s.pos[t] === 100) end('Home!', t)
        next()
      } else {
        s.roll = a
        if (!s.h[t].some(legal)) {
          s.roll = 0
          next()
        }
      }
    })
  else
    s.h[t].forEach((x, k) => {
      if (legal(x))
        act('Move ' + (k + 1) + ' • ' + s.roll, () => {
          let y = (s.h[t][k] = x < 0 ? 0 : x + s.roll)
          s.steps = range(y - x).map((z) => cell(L.cellForToken(colors[t], k, x + z + 1)))
          const j = L.ringIndexFor(colors[t], y)
          const capture = (p, z) => {
            if (z < 0 || z >= L.RING_LENGTH || L.ringIndexFor(colors[p], z) !== j) return z
            s.log += ' • ' + icons[p] + ' sent home'
            return -1
          }
          if (y < L.RING_LENGTH && !L.SAFE_RING_INDICES.has(j))
            all
              .filter((p) => p !== t)
              .forEach(
                (p) =>
                  (s.h[p] = s.h[p].map((z) =>
                    capture(p, z),
                  )),
              )
          if (s.h[t].every((z) => z === L.FINISH_STEPS)) end('All four home!', t)
          if (s.roll !== 6) next()
          s.roll = 0
        })
    })
}
export function fleet({ s, init, range, i, t, grid, v, act, end, next, rand }) {
  if (init) {
    s.fleets = [[], []]
    s.hit = [[], []]
    return
  }
  const fleet = s.fleets[t],
    placing = fleet.length < 5,
    rival = 1 - t
  if (placing) {
    v.help = 'Place your ' + [5, 4, 3, 3, 2][fleet.length] + '-square ship.'
    if (i !== t) return
    grid(
      10,
      range(100).map((j) => (fleet.flat().includes(j) ? '⚓' : '')),
    )
    act(s.vertical ? 'Vertical ↓' : 'Horizontal →', () => (s.vertical = !s.vertical))
    act('Reset', () => (s.fleets[t] = []))
    range(100).forEach((j) => {
      let ship = range([5, 4, 3, 3, 2][fleet.length]).map((k) => j + k * (s.vertical ? 10 : 1))
      if (
        ship.every(
          (x) =>
            x < 100 &&
            (s.vertical || Math.floor(x / 10) === Math.floor(j / 10)) &&
            !fleet.flat().includes(x),
        )
      )
        act(
          'Place',
          () => {
            fleet.push(ship)
            if (fleet.length === 5) next()
          },
          j,
          4,
        )
    })
    return
  }
  v.help = 'Find the five ships. Red marks are hits.'
  const target = s.fleets[rival],
    hits = s.hit[t]
  grid(
    10,
    range(100).map((j) => (hits.includes(j) ? (target.flat().includes(j) ? '💥' : '≈') : '')),
  )
  if (i >= 0)
    v.secret =
      'Your fleet • ' +
      s.fleets[i].map((a) => a.filter((j) => !s.hit[1 - i].includes(j)).length).join(' / ')
  range(100).forEach((j) => {
    if (!hits.includes(j))
      act(
        'Fire',
        () => {
          hits.push(j)
          let ship = target.find((a) => a.includes(j))
          s.log = ship ? (ship.every((x) => hits.includes(x)) ? 'Sunk!' : 'Hit!') : 'Miss'
          if (target.flat().every((x) => hits.includes(x))) end('Fleet sunk', t)
          next()
        },
        j,
      )
  })
}

export function rack({ s, init, all, range, shuffle, act, v, t, i, next, end, grid }) {
  if (init) {
    s.stock = shuffle(range(106))
    s.racks = all.map(() => s.stock.splice(0, 14))
    s.opened = []
    s.groups = []
    s.pool = []
    s.picks = []
    return
  }
  const num = (x) => 1 + (x % 13),
    color = (x) => Math.floor(x / 13) % 4,
    label = (x) => (x >= 104 ? '🃏' : ['🔴', '🔵', '🟡', '🟢'][color(x)] + num(x))
  function value(group) {
    const real = group.filter((x) => x < 104),
      k = group.length
    if (k < 3 || k > 13 || !real.length) return 0
    const numbers = real.map(num)
    if (k <= 4 && new Set(numbers).size === 1 && new Set(real.map(color)).size === real.length)
      return k * numbers[0]
    if (new Set(real.map(color)).size > 1 || new Set(numbers).size !== numbers.length) return 0
    const low = Math.min(Math.min(...numbers), 14 - k)
    return Math.max(...numbers) < low + k ? (k * (2 * low + k - 1)) / 2 : 0
  }
  const hand = s.racks[t],
    open = s.opened[t]
  const groups = s.draft ?? s.groups,
    spent = s.spent || []
  v.help =
    (open ? 'Split a meld to reuse all its tiles. ' : 'Open with 30 points. ') +
    'Make runs or equal ranks in different colours. Stock ' +
    s.stock.length
  grid(
    2,
    groups.map((a) => a.map(label).join(' ')),
  )
  if (i !== t) return
  v.secret =
    'Your rack • ' +
    hand
      .filter((x) => !spent.includes(x))
      .map(label)
      .join(' ')
  if (open)
    groups.forEach((a, j) =>
      act(
        'Split ' + (j + 1),
        () => {
          s.draft = groups.filter((_, k) => k !== j)
          s.pool.push(...a)
        },
        j,
      ),
    )
  for (const x of [...s.pool, ...hand.filter((x) => !spent.includes(x))]) {
    act((s.picks.includes(x) ? '✓ ' : '') + (s.pool.includes(x) ? 'Table ' : '') + label(x), () => {
      s.picks = s.picks.includes(x) ? s.picks.filter((y) => y !== x) : [...s.picks, x]
    })
  }
  const reset = () => {
    s.draft = null
    s.spent = []
    s.picks = []
    s.pool = []
  }
  if (value(s.picks))
    act('Lay meld', () => {
      s.draft = [...groups, [...s.picks].sort((a, b) => num(a) - num(b))]
      s.pool = s.pool.filter((x) => !s.picks.includes(x))
      s.spent = [...spent, ...s.picks.filter((x) => hand.includes(x) && !spent.includes(x))]
      s.picks = []
    })
  const total = groups.slice(s.groups.length).reduce((a, x) => a + value(x), 0)
  if (!open) v.note = 'Opening melds • ' + total + '/30'
  if (spent.length && !s.pool.length && (open || total >= 30))
    act('Finish turn', () => {
      s.groups = groups
      s.opened[t] = true
      s.racks[t] = hand.filter((x) => !spent.includes(x))
      s.points[t] += spent.length
      reset()
      if (!s.racks[t].length) end('Rack cleared!', t)
      else next()
    })
  if (s.draft || s.picks.length) act('Undo turn', reset)
  else
    act('Draw and pass', () => {
      if (s.stock.length) {
        hand.push(s.stock.pop())
        next()
      } else end('Stock empty')
    })
}
