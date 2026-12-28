import rails from '../puzzle-kit/rail-5.js'
import squares from '../puzzle-kit/word-squares.js'
import { words } from './words.js'
const groups = [
  'PEAR PLUM KIWI LIME',
  'WOLF BEAR HARE DEER',
  'TEAL PINK NAVY GOLD',
  'ROCK JAZZ SOUL FUNK',
  'HARP LUTE DRUM HORN',
  'MARS EARTH VENUS SATURN',
  'NORTH EAST WEST SOUTH',
  'SILK WOOL LINEN COTTON',
  'WAVE TIDE REEF SURF',
  'KING ROOK PAWN QUEEN',
]
const sum = (a) => a.reduce((x, y) => x + y, 0)
export function races({
  s,
  g,
  t,
  i,
  all,
  n,
  init,
  shuffle,
  rand,
  range,
  grid,
  v,
  act,
  text,
  end,
  next,
  icons,
}) {
  const idx = range(16),
    adj = (x, y, w = 4) =>
      Math.abs((x % w) - (y % w)) + Math.abs(Math.floor(x / w) - Math.floor(y / w)) === 1
  if (init) {
    const a = shuffle([1, 2, 3, 4])
    s.sol = idx.map((j) => a[((j % 4) + [0, 2, 1, 3][j >> 2]) % 4])
    s.blanks = shuffle(idx).slice(0, 7)
    if (g === 102) {
      s.sol = shuffle(range(9)).map((x) => x + 1)
      // Each row or column has at most a single unknown after successive deductions.
      s.blanks = shuffle([0, 1, 4, 5, 8])
    }
    s.mines = shuffle(range(25)).slice(0, 4)
    s.picture = range(25).map(() => rand(2))
    s.square = shuffle(squares)[0]
    s.groups = shuffle(groups)
      .slice(0, 4)
      .map((a) => a.split(' '))
    s.tiles = shuffle(s.groups.flat())
    s.path = rails[rand(rails.length)][0]
    s.seven = shuffle(['PAINTER', 'ROASTED', 'GARDENS', 'PIRATES', 'MASTERS', 'TRIANGLE'])[0]
    s.pairs = shuffle(range(4).flatMap((x) => range(x + 1).map((y) => [x, y]))).flat()
    s.numbers = range(4).map(() => 2 + rand(8))
    s.target = s.numbers[0] * s.numbers[1] + s.numbers[2] + s.numbers[3]
    s.runners = all.map(() => ({
      b: g === 100 ? [2, 2, ...range(14).fill(0)] : [],
      used: [],
      pick: [],
      note: '',
      seq: 0,
      num: s.numbers.slice(),
      op: '+',
    }))
    return
  }
  const solo = s.coop ? 0 : i
  v.active = i >= 0 && !s.runners[solo]?.done
  if (!v.active) {
    v.help = 'Waiting for the other solvers'
    return
  }
  const r = s.runners[solo],
    { b, pick, used } = r
  v.note = r.note
  function progress(a, b) {
    s.points[solo] = Math.floor((100 * a) / b)
    if (s.coop) s.points.fill(s.points[0])
    if (a >= b) {
      if (s.coop) end('Solved together!')
      else end(icons[i] + ' finished first!', i)
    } else {
      s.t = (i + 1) % n
    }
  }
  const choose = (j) => {
    r.pick = pick.includes(j) ? pick.filter((x) => x !== j) : [...pick, j]
  }
  if ([97, 98, 102, 110].includes(g)) {
    const kak = g === 102
    const rows = range(3).map((x) => sum(s.sol.slice(x * 3, x * 3 + 3))),
      cols = range(3).map((x) => sum(s.sol.filter((_, j) => j % 3 === x)))
    v.help = kak
      ? 'Fill 1–9 without repeats. Rows ' + rows + ' • columns ' + cols
      : 'Use 1–4 once per row, column and box.' +
        (g === 97
          ? ''
          : ' Horizontal pairs ' +
            (g === 110 ? 'multiply to ' : 'sum to ') +
            range(8)
              .map((j) =>
                g === 110 ? s.sol[j * 2] * s.sol[j * 2 + 1] : s.sol[j * 2] + s.sol[j * 2 + 1],
              )
              .join(' / '))
    grid(
      kak ? 3 : 4,
      s.sol.map((x, j) => (s.blanks.includes(j) ? b[j] || '·' : x)),
    )
    s.blanks.forEach((j) => {
      if (!b[j])
        act(
          'Fill',
          () => {
            b[j] = r.digit || 1
            if (b[j] !== s.sol[j]) {
              r.note = 'Try another digit'
              b[j] = 0
            } else progress(b.filter(Boolean).length, s.blanks.length)
          },
          j,
        )
    })
    if (s.blanks.some((j) => !b[j])) {
      v.help += ' Choose a digit, then its square.'
      range(kak ? 9 : 4).forEach((k) =>
        act((r.digit === k + 1 ? '✓ ' : '') + (k + 1), () => (r.digit = k + 1)),
      )
    }
    return
  }
  if (g === 99) {
    v.help = 'Open 21 safe squares. Four mines. A hit resets your board.'
    grid(
      5,
      range(25).map((j) =>
        used.includes(j)
          ? s.mines.filter(
              (x) =>
                Math.abs((x % 5) - (j % 5)) <= 1 && Math.abs(Math.floor(x / 5) - Math.floor(j / 5)) <= 1,
            ).length
          : '',
      ),
    )
    range(25).forEach((j) => {
      if (!used.includes(j))
        act(
          'Open',
          () => {
            if (s.mines.includes(j)) {
              r.used = []
              r.note = 'Mine at ' + (j + 1)
            } else used.push(j)
            progress(r.used.length, 21)
          },
          j,
        )
    })
    return
  }
  if (g === 100) {
    grid(
      4,
      b.map((x) => x || ''),
    )
    v.help = 'First to 128 wins this sprint.'
    ;['←', '→', '↑', '↓'].forEach((x, k) =>
      act(x, () => {
        let old = b.join(',')
        for (let y = 0; y < 4; y++) {
          let line = range(4).map((z) => (k < 2 ? 4 * y + z : y + 4 * z))
          if (k % 2) line.reverse()
          let a = line.map((j) => b[j]).filter(Boolean)
          for (let j = 0; j < a.length - 1; j++)
            if (a[j] === a[j + 1]) {
              a[j] *= 2
              a.splice(j + 1, 1)
            }
          line.forEach((j, l) => (b[j] = a[l] || 0))
        }
        if (b.join(',') !== old) {
          let empty = idx.filter((j) => !b[j])
          b[empty[(++r.seq * 17 + s.target) % empty.length]] = 2
        }
        progress(Math.max(...b), 128)
      }),
    )
    act('Restart', () => {
      r.b = [2, 2, ...range(14).fill(0)]
      progress(0, 1)
    })
    return
  }
  if (g === 101) {
    const clue = (a) =>
      a
        .join('')
        .split(/0+/)
        .filter(Boolean)
        .map((x) => x.length)
        .join('.') || 0
    v.help =
      'Shade the runs. Rows ' +
      range(5)
        .map((j) => clue(s.picture.slice(5 * j, 5 * j + 5)))
        .join(' / ') +
      ' • Columns ' +
      range(5)
        .map((k) => clue(s.picture.filter((_, j) => j % 5 === k)))
        .join(' / ')
    grid(
      5,
      s.picture.map((x, j) => (used.includes(j) ? '🟦' : '')),
    )
    range(25).forEach((j) =>
      act(
        'Shade',
        () => {
          if (s.picture[j] && !used.includes(j)) used.push(j)
          else r.note = 'Check the runs'
          progress(used.length, sum(s.picture))
        },
        j,
      ),
    )
    return
  }
  if (g >= 103 && g <= 107) {
    const cells = g === 106 ? s.tiles : g === 105 ? [...s.seven] : [...s.square.join('')]
    const selected = pick.map((j) => cells[j]).join('')
    v.help =
      [
        'Find the four rows in the word square',
        'Trace four different words of at least three letters',
        'Make four words using the first letter. Repeats allowed.',
        'Select four words with a common theme',
        'Complete four crossing words',
      ][g - 103] +
      ' • ' +
      selected
    v.note = used.join(' • ')
    if (g === 107) {
      grid(
        4,
        cells.map((x, j) =>
          j % 4 === 0 || j < 4 || used.includes(s.square[j >> 2]) || used.includes(s.square[j % 4])
            ? x
            : '·',
        ),
      )
      text('Enter word', (x) => {
        x = x.toUpperCase()
        if (!used.includes(x) && s.square.includes(x)) used.push(x)
        progress(used.length, 4)
      })
      return
    }
    grid(
      g === 105 ? cells.length : 4,
      cells.map((x, j) =>
        g === 106 && used.some((a) => a.split(' ').includes(x))
          ? '✓'
          : (pick.includes(j) ? '•' : '') + x,
      ),
    )
    cells.forEach((x, j) =>
      act(
        'Pick',
        () => {
          if (g === 105) {
            if (pick.length < 12) pick.push(j)
          } else if (
            g === 104 &&
            pick.length &&
            (Math.abs((pick.at(-1) % 4) - (j % 4)) > 1 || Math.abs((pick.at(-1) >> 2) - (j >> 2)) > 1)
          )
            return
          else choose(j)
        },
        j,
      ),
    )
    act('Submit', () => {
      let word = selected
      if (g === 106)
        word = s.groups
          .find((a) => pick.length === 4 && pick.every((j) => a.includes(cells[j])))
          ?.join(' ')
      if (
        word &&
        !used.includes(word) &&
        (g === 106 ||
          (g === 103 && s.square.includes(word)) ||
          (word.length >= 3 && words.has(word) && (g !== 105 || word.includes(cells[0]))))
      )
        used.push(word)
      r.pick = []
      progress(used.length, 4)
    })
    act('Clear', () => (r.pick = []))
    return
  }
  if (g === 108) {
    v.help =
      'Connect 🚂 to 🏁 without revisiting squares. Rows ' +
      range(5)
        .map((k) => s.path.filter((x) => Math.floor(x / 5) === k).length)
        .join(' ') +
      ' • columns ' +
      range(5)
        .map((k) => s.path.filter((x) => x % 5 === k).length)
        .join(' ')
    grid(
      5,
      range(25).map((j) =>
        j === s.path[0] ? '🚂' : j === s.path.at(-1) ? '🏁' : used.includes(j) ? '🚃' : '',
      ),
    )
    range(25).forEach((j) => {
      if (adj(used.at(-1) ?? s.path[0], j, 5))
        act(
          'Lay rail',
          () => {
            if (j === s.path[used.length + 1]) used.push(j)
            else r.note = 'Try a different track'
            progress(used.length, s.path.length - 1)
          },
          j,
        )
    })
    return
  }
  if (g === 109) {
    v.help = 'Pair neighbours. Use each domino 0–0 to 3–3 once.'
    grid(
      4,
      s.pairs.map((x, j) => (used.includes(j) ? '✓' : pick.includes(j) ? '[' + x + ']' : x)),
    )
    s.pairs.forEach((x, j) => {
      if (!used.includes(j))
        act(
          'Pair',
          () => {
            if (!pick.length) return pick.push(j)
            let k = pick.pop(),
              key = [x, s.pairs[k]].sort().join('')
            if (adj(k, j) && !b.includes(key)) {
              b.push(key)
              used.push(j, k)
              progress(used.length, 20)
            }
          },
          j,
        )
    })
    act('Reset', () => {
      r.used = []
      r.b = []
      r.pick = []
      progress(0, 1)
    })
    return
  }
  v.help = 'Make ' + s.target + ' • select two numbers to combine with ' + r.op
  grid(
    4,
    r.num.map((x, j) => (pick.includes(j) ? '[' + x + ']' : x)),
  )
  r.num.forEach((x, j) =>
    act(
      'Select',
      () => {
        if (!pick.length) return pick.push(j)
        let k = pick.pop(),
          y = r.num[k]
        if (k === j) return
        let z = { '+': y + x, '−': y - x, '×': y * x, '÷': y / x }[r.op]
        if (!Number.isInteger(z) || z < 1) return
        r.num[k] = z
        r.num.splice(j, 1)
        progress(r.num.includes(s.target) ? 4 : 4 - r.num.length, 4)
      },
      j,
    ),
  )
  for (let op of ['+', '−', '×', '÷']) act(op, () => (r.op = op))
  act('Reset', () => {
    r.num = s.numbers.slice()
    r.pick = []
    progress(0, 4)
  })
}
