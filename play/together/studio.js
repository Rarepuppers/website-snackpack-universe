import { words } from './words.js'
const chains = [
  'ice cream cheese cake pop corn',
  'sun flower pot hole punch bowl',
  'rain bow tie break fast food',
  'snow ball game night owl',
  'school bus stop sign language',
  'book club sandwich board game',
  'coffee bean bag pipe dream',
  'water fall out side walk',
  'space ship yard sale price',
  'fire fly paper plane ticket',
  'green house plant food chain',
  'tooth brush stroke play ground',
  'sea shell fish tank top',
  'star light house boat ride',
  'hot dog park bench press',
  'blue berry pie chart paper',
  'road trip wire fence post',
  'bath room key chain link',
]
const hot = [
  'volcano lava eruption mountain smoke rock',
  'piano keyboard music song sound stage',
  'ocean sea wave beach sand holiday',
  'bakery bread dough flour food shop',
  'moon lunar orbit planet sky night',
  'penguin antarctica bird ice snow winter',
  'train railway station travel road journey',
  'honey bee hive flower sweet food',
  'castle palace king crown stone history',
  'pencil graphite writing paper school desk',
  'football soccer goal team sport field',
  'tiger lion stripes jungle cat animal',
  'rain umbrella storm cloud sky weather',
  'garden plants flowers soil green outside',
  'pizza cheese crust tomato oven dinner',
  'whale dolphin ocean blue water animal',
  'camera photo lens picture light holiday',
  'bicycle pedal wheel ride road outdoors',
]
const cities = [
  'Tokyo|Asia|Honshu|Japan|Shibuya',
  'Paris|Europe|Seine|France|Eiffel Tower',
  'Sydney|Oceania|New South Wales|Australia|Harbour Bridge',
  'London|Europe|Thames|England|Big Ben',
  'Cairo|Africa|Nile|Egypt|Near Giza',
  'Lima|South America|Pacific coast|Peru|Miraflores',
  'Nairobi|Africa|Near the equator|Kenya|National park by the city',
  'Rome|Europe|Tiber|Italy|Colosseum',
  'Oslo|Europe|Scandinavia|Norway|Vigeland Park',
  'Seoul|Asia|Han River|South Korea|Gangnam',
  'Toronto|North America|Lake Ontario|Canada|CN Tower',
  'Chicago|North America|Lake Michigan|Illinois|Windy City',
  'Bangkok|Asia|Chao Phraya|Thailand|Grand Palace',
  'Lisbon|Europe|Tagus|Portugal|Yellow trams',
  'Athens|Europe|Attica|Greece|Acropolis',
  'Buenos Aires|South America|River Plate|Argentina|La Boca',
  'Wellington|Oceania|North Island|New Zealand|Beehive parliament building',
]
const pegs = ['🔴', '🟡', '🔵', '🟢', '🟣', '🟠']
const rooms = [
  ['Fox', 'Owl', 'Hare', 'Bear'],
  ['Kitchen', 'Loft', 'Hall', 'Study'],
  ['Key', 'Spoon', 'Lamp', 'Book'],
]
export function studio(c) {
  const { s, g, t, n, i, init, rand, all, shuffle, next, end, v, grid, act, text, range, icons } = c
  if (g === 19) return letters(c)
  if (g <= 18) {
    if (init) {
      s.hist = all.map(() => [])
      s.picks = all.map(() => [])
      s.finished = []
      s.code = range(4).map(() => rand(6))
      s.chain = shuffle(chains)[0].split(' ')
      s.hot = shuffle(hot)[0].split(' ')
      s.cities = shuffle(cities).slice(0, 9)
      s.city = s.cities[rand(9)].split('|')
      return
    }
    v.active = i >= 0 && !s.finished[i]
    if (!v.active) {
      v.help = 'Waiting for the other solvers'
      return
    }
    const h = s.hist[i],
      p = s.picks[i],
      limit = [9, 8, 7, 4][g - 15]
    v.note = h.join(' · ')
    function guess(x, ok) {
      h.push(x)
      if (ok || h.length >= limit) {
        s.finished[i] = true
        s.points[i] = ok ? limit + 1 - h.length : 0
        if (all.every((j) => s.finished[j]))
          end(
            'Solution • ' +
              [s.code.map((x) => pegs[x]).join(''), s.chain.join(' → '), s.hot[0], s.city[0]][g - 15],
          )
        else while (s.finished[s.t]) next()
      }
    }
    if (g === 15) {
      v.help =
        'Find four colours. Repeats allowed. ● exact, ○ misplaced. ' + (limit - h.length) + ' tries'
      grid(
        4,
        range(4).map((j) => pegs[p[j]] || '·'),
      )
      pegs.forEach((a, j) =>
        act(a, () => {
          p.push(j)
          if (p.length === 4) {
            const exact = p.filter((x, k) => x === s.code[k]).length,
              total = range(6).reduce(
                (a, b) =>
                  a + Math.min(p.filter((x) => x === b).length, s.code.filter((x) => x === b).length),
                0,
              )
            guess(
              p.map((x) => pegs[x]).join('') +
                ' ' +
                '●'.repeat(exact) +
                '○'.repeat(total - exact) +
                '–'.repeat(4 - total),
              exact === 4,
            )
            p.length = 0
          }
        }),
      )
      if (p.length) act('Undo', () => p.pop())
    } else if (g === 16) {
      let w = s.chain[p.length + 1]
      v.help =
        'Link each pair • ' +
        s.chain.slice(0, p.length + 1).join(' → ') +
        ' → ' +
        w[0] +
        ' _'.repeat(w.length - 1) +
        ' → ' +
        (s.chain[p.length + 2] || 'Finish')
      text('Link', (x) => {
        if (x.toLowerCase() === w) p.push(x)
        guess(x, p.length === s.chain.length - 1)
      })
    } else if (g === 17) {
      const a = s.hot[0]
      v.help =
        'Find the word • ' +
        s.hot.slice(-Math.min(5, h.length + 1)).join(' → ') +
        ' • ' +
        (h.length > 3 ? a.slice(0, h.length - 3) : '') +
        ' (' +
        a.length +
        ')'
      text('Guess', (x) => {
        let j = s.hot.indexOf(x.toLowerCase())
        guess(
          x +
            ' ' +
            (j >= 0
              ? 100 - j * 15
              : hot.some(
                    (line) =>
                      line.split(' ').includes(x.toLowerCase()) &&
                      line.split(' ').some((w) => s.hot.includes(w)),
                  )
                ? 20
                : 0) +
            '°',
          j === 0,
        )
      })
    } else {
      v.help = '🌐 ' + s.city.slice(1, 2 + h.length).join(' • ')
      grid(
        3,
        s.cities.map((x) => x.split('|')[0]),
      )
      s.cities.forEach((a, j) => {
        let b = a.split('|')[0]
        if (!h.includes(b)) act(b, () => guess(b, b === s.city[0]), j)
      })
    }
    return
  }
  const width = g === 21 ? 6 : g === 20 ? 5 : 4,
    idx = range(width ** 2)
  const near = (a, b) =>
    Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width)) === 1
  if (init) {
    s.b = idx.fill(0)
    s.sel = -1
    s.round = 0
    s.hands = all.map(() => range(16).fill(0))
    s.offer = shuffle(range(24))
    s.case = rooms.map(() => rand(4))
    s.notes = all.map(() => [])
    s.picks = []
    if (g === 20) {
      s.b.splice(0, 10, ...shuffle([1, 2, 2, 3, 3, 4, 4, 5, 6, 7]))
      s.b.splice(15, 10, ...shuffle([1, 2, 2, 3, 3, 4, 4, 5, 6, 7]).map((x) => -x))
    }
    if (g === 26) {
      s.pos = all.map(() => [45, 250])
      s.hole = [350, 45]
      s.stage = 0
    }
    return
  }
  const b = s.b
  if (g === 20) {
    v.help = 'Find the flag. Higher ranks win, 2 beats 7. Move one square.'
    grid(
      5,
      b.map((x, j) =>
        !x
          ? ''
          : (x > 0 ? '🔴' : '🔵') +
            ((x > 0 ? 0 : 1) === i ? (Math.abs(x) === 1 ? '⚑' : Math.abs(x)) : '?'),
      ),
    )
    const sign = t ? -1 : 1
    let can = false
    idx.forEach((j) => {
      if (b[j] * sign > 1 && idx.some((k) => near(j, k) && b[k] * sign <= 0)) {
        can = true
        act('Select', () => (s.sel = j), j)
      } else if (s.sel >= 0 && near(s.sel, j) && b[j] * sign <= 0)
        act(
          'Move',
          () => {
            let a = Math.abs(b[s.sel]),
              d = Math.abs(b[j])
            if (d === 1) end('Flag captured', t)
            if (d) s.log = a + ' vs ' + d
            if (a === d) b[j] = 0
            else if ((a === 2 && d === 7) || (a > d && !(a === 7 && d === 2))) b[j] = b[s.sel]
            b[s.sel] = 0
            s.sel = -1
            next()
            if (!idx.some((k) => b[k] * sign < -1 && idx.some((l) => near(k, l) && b[l] * sign >= 0)))
              end('Army trapped', t)
          },
          j,
          b[j] ? 8 : 4,
        )
    })
    if (!can) act('Concede', () => end('Trapped', 1 - t))
    return
  }
  if (g === 21) {
    v.help = s.phase ? 'Turn one quarter clockwise' : 'Place a marble. Make five in a row.'
    grid(
      6,
      b.map((x) => ['', '🔴', '🔵'][x]),
    )
    if (!s.phase)
      idx.forEach((j) => {
        if (!b[j])
          act(
            'Place',
            () => {
              b[j] = t + 1
              s.phase = 1
            },
            j,
          )
      })
    else
      [0, 3, 18, 21].forEach((a, j) =>
        act(['↻ NW', '↻ NE', '↻ SW', '↻ SE'][j], () => {
          let old = b.slice()
          for (let y = 0; y < 3; y++)
            for (let x = 0; x < 3; x++) b[a + y * 6 + x] = old[a + (2 - x) * 6 + y]
          for (let k of idx)
            for (let [dx, dy] of [
              [1, 0],
              [0, 1],
              [1, 1],
              [-1, 1],
            ])
              if (
                b[k] &&
                (k % 6) + dx * 4 >= 0 &&
                (k % 6) + dx * 4 < 6 &&
                range(5).every((l) => b[k + l * (dx + 6 * dy)] === b[k])
              )
                s.points[b[k] - 1] = 1
          if (s.points.some(Boolean) || !b.includes(0)) end('Last twist')
          s.phase = 0
          next()
        }),
      )
    return
  }
  if (g === 25) {
    v.help =
      'Test a suspect, room and object. First perfect match wins. ' +
      s.picks.map((x, j) => rooms[j][x]).join(' • ')
    v.note = s.notes[i]?.join(' / ')
    grid(2, ['🍳 Kitchen', '📦 Loft', '🕯 Hall', '📚 Study'])
    rooms[s.picks.length].forEach((x, j) =>
      act(x, () => {
        s.picks.push(j)
        if (s.picks.length === 3) {
          let hits = s.case.filter((a, k) => s.picks[k] === a).length
          const line = s.picks.map((x, k) => rooms[k][x]).join(' ') + ' • ' + hits
          s.notes[t].push(line)
          if (hits === 3) end(line, t)
          s.picks = []
          next()
        }
      }),
    )
    return
  }
  if (g === 26) {
    v.golf = { pos: s.pos, hole: s.hole, path: s.path, stage: s.stage }
    v.help =
      'Hole ' +
      (s.stage + 1) +
      ' • Tap where you want to aim. Longer shots have more power. Six strokes per hole.'
    act(
      'Putt',
      (xy) => {
        if (
          !Array.isArray(xy) ||
          xy.length !== 2 ||
          xy.some((x) => !Number.isFinite(x) || x < 0 || x > 400)
        )
          return
        let [x, y] = s.pos[t],
          dx = (xy[0] - x) * 0.115,
          dy = (xy[1] - y) * 0.115
        s.path = []
        for (let j = 0; j < 130; j++) {
          let a = x + dx,
            d = y + dy
          if (a < 9 || a > 391 || (a >= 180 && a <= 220 && y > 65 + (s.stage % 3) * 28 && y < 230))
            dx *= -0.84
          if (d < 9 || d > 291 || (x >= 180 && x <= 220 && d > 65 + (s.stage % 3) * 28 && d < 230))
            dy *= -0.84
          x += dx
          y += dy
          dx *= 0.955
          dy *= 0.955
          s.path.push([Math.round(x), Math.round(y)])
          if (Math.hypot(x - s.hole[0], y - s.hole[1]) < 15) {
            s.points[t] += 6 - s.round
            x = -50
            break
          }
        }
        s.pos[t] = [x, y]
        do {
          if (!next()) s.round++
        } while (s.pos[s.t][0] < 0 && s.round < 6)
        if (s.round === 6) {
          if (++s.stage === (s.rules === 'Quick' ? 3 : 18)) return end(s.stage + ' holes complete')
          s.round = 0
          s.t = 0
          s.pos = all.map(() => [45, 250])
          s.hole = [350 - 15 * Math.floor(s.stage / 3), 45 + 90 * (s.stage % 3)]
        }
      },
      -1,
      1,
      'golf',
    )
    return
  }
  const tile = (x) =>
    (g === 24 ? ['🌲', '🌷', '🌾', '❄️'] : pegs)[x % 4] + (g === 22 ? String(1 + Math.floor(x / 4)) : '')
  const own = s.hands[t],
    pool = s.offer.slice(0, 4)
  v.help =
    [
      'No matching colour or number beside a die.',
      'Match the dots for bonus points. Complete rows.',
      'Join like landscapes for points.',
    ][g - 22] +
    ' • ' +
    (s.sel < 0 ? 'Draft a tile' : 'Choose a space')
  grid(
    4,
    (s.hands[i] || own).map((x, j) =>
      x ? tile(x - 1) : g === 23 ? pegs[(j + Math.floor(j / 4)) % 4] + '·' : '',
    ),
  )
  pool.forEach((x, j) => act(tile(x), () => (s.sel = j), -1, s.sel < 0 ? 3 : 0))
  if (s.sel >= 0) {
    let x = pool[s.sel],
      count = 0
    range(16).forEach((j) => {
      if (own[j]) return
      let a = range(16)
          .filter((k) => near(j, k) && own[k])
          .map((k) => own[k] - 1),
        matches = a.filter((y) => y % 4 === x % 4).length
      if (g === 22 && (matches || a.some((y) => Math.floor(y / 4) === Math.floor(x / 4)))) return
      count++
      act(
        'Place',
        () => {
          own[j] = x + 1
          s.points[t] +=
            1 +
            (g === 23
              ? 2 * Number(x % 4 === (j + Math.floor(j / 4)) % 4)
              : g === 24
                ? matches * 2
                : a.length)
          if (own.slice(j - (j % 4), j - (j % 4) + 4).every(Boolean)) s.points[t] += 3
          s.offer.splice(s.sel, 1)
          s.offer.push(rand(24))
          s.sel = -1
          if (!next() && ++s.round >= 16) end('Workshop complete')
        },
        j,
        5 + matches,
      )
    })
    if (!count)
      act(
        'Discard',
        () => {
          s.offer.splice(s.sel, 1)
          s.offer.push(rand(24))
          s.sel = -1
          if (!next() && ++s.round >= 16) end('Workshop complete')
        },
        -1,
        4,
      )
  }
}
export function letters({ s, init, all, rand, t, v, grid, act, range, next, end }) {
  const rack = () => [
    ...('AEIO' +
      range(5)
        .map(() => 'RTNSLDGBCPMFHT'[rand(14)])
        .join('')),
  ]
  if (init) {
    s.b = range(81).fill('')
    s.hands = all.map(rack)
    s.sel = -1
    s.dir = 1
    s.round = 0
    return
  }
  let b = s.b,
    h = s.hands[t]
  v.help = 'Choose a start cell, direction and letters. Cross a word or cover ★. Three to five letters.'
  grid(
    9,
    b.map(
      (x, j) =>
        x ||
        (v.active && j === s.sel
          ? '◎'
          : j === 40
            ? '★'
            : [0, 8, 72, 80].includes(j)
              ? '3×'
              : j % 10 === 0
                ? '2×'
                : ''),
    ),
  )
  range(81).forEach((j) => act('Start', () => (s.sel = j), j))
  act(s.dir === 1 ? 'Across →' : 'Down ↓', () => (s.dir = s.dir === 1 ? 9 : 1))
  v.secret = v.active ? h.join(' ') : ''
  function advance() {
    s.sel = -1
    s.hands[t] = rack()
    if (!next() && ++s.round === 6) end('Six rounds')
  }
  if (s.sel >= 0)
    act(
      'Place word',
      (a) => {
        let w = a.toUpperCase(),
          r = h.slice(),
          cells = [...w].map((_, j) => s.sel + j * s.dir),
          used = false,
          valid = words.has(w) && w.length <= 5
        for (let [k, j] of cells.entries()) {
          if (j >= 81 || (s.dir === 1 && Math.floor(j / 9) !== Math.floor(s.sel / 9))) valid = false
          if (b[j]) {
            if (b[j] !== w[k]) valid = false
          } else {
            let m = r.indexOf(w[k])
            if (m < 0) valid = false
            r.splice(m, 1)
            used = true
          }
        }
        if (!valid || !used || !cells.some((j) => b[j] || j === 40)) {
          s.log = 'Try a different word, rack or position.'
          return
        }
        const premium = cells.reduce(
          (m, j) => Math.max(m, b[j] ? 1 : [0, 8, 72, 80].includes(j) ? 3 : j % 10 === 0 ? 2 : 1),
          1,
        )
        cells.forEach((j, k) => (b[j] = w[k]))
        s.points[t] += w.length * premium
        s.log = w
        advance()
      },
      -1,
      1,
      'text',
    )
  act('Swap rack and pass', advance)
  if (s.sel >= 0) act('Clear selection', () => (s.sel = -1), -1, 0)
}
