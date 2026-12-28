import { Chess } from './vendor.js'
import { letters } from './studio.js'
import { moves, fence, path } from './fences.js'
const chips = ['', '🔴', '🔵', '🟢', '🟡']
const dice = (x) => '⚀⚁⚂⚃⚄⚅'[x - 1]
export function boards(c) {
  const {
    s,
    g,
    i,
    t,
    n,
    v,
    init,
    cmd,
    timer,
    grid,
    act,
    range,
    icons,
    all,
    shuffle,
    rand,
    next,
    end,
  } = c
  if (g === 35) return letters(c)
  const roll = () => 1 + rand(6),
    other = 1 - t,
    me = t + 1
  if (init) {
    s.sel = -1
    s.b = range(64).fill(0)
    s.round = 0
    s.d = []
    s.h = []
    s.pos = all.map(() => 0)
    s.walls = []
    s.stock = [5, 5]
    if (g === 28 && s.rules === 'Custom') timer()
    switch (g) {
      case 27:
        s.b.length = 42
        break
      case 29:
      case 44:
        s.b = s.b.map((_, j) =>
          (((j % 8) + Math.floor(j / 8)) % 2 || g === 44) &&
          (j < (g === 44 ? 8 : 24) || j >= (g === 44 ? 56 : 40))
            ? j < 24
              ? 1
              : 2
            : 0,
        )
        break
      case 30:
        s.h = all.map(() => [-1, -1])
        break
      case 32:
      case 38:
        s.deck = shuffle(range(g === 38 ? 10 : 7).flatMap((x) => range(x + 1).map((y) => [x, y])))
        s.h = all.map(() => s.deck.splice(0, g === 38 ? 8 : 5))
        s.ends = g === 38 ? range(n + 1).fill(9) : []
        s.track = []
        s.open = []
        s.pass = 0
        break
      case 33:
        s.hit = [[], []]
        s.h = all.map(() => {
          let a = rand(6) * 6 + rand(4),
            b
          do b = rand(6) * 6 + rand(5)
          while (b <= a + 2 && b + 1 >= a)
          return [a, a + 1, a + 2, b, b + 1]
        })
        break
      case 34:
        s.deck = shuffle(range(52))
        s.h = all.map(() => s.deck.splice(0, 9))
        s.track = []
        s.sel = []
        break
      case 36:
        s.h = all.map(() => ({}))
        break
      case 37:
        s.b = range(24).fill(0)
        for (const [a, b] of [
          [0, 2],
          [11, 5],
          [16, 3],
          [18, 5],
        ]) {
          s.b[a] = b
          s.b[23 - a] = -b
        }
        s.bar = [0, 0]
        break
      case 40:
        s.b = range(9).map((x) => x + 1)
        s.sel = []
        break
      case 42:
        s.b[27] = s.b[36] = 1
        s.b[28] = s.b[35] = 2
        break
      case 43:
        s.b = range(14).map((j) => (j % 7 === 6 ? 0 : 4))
        break
      case 45:
        s.pos = [45, 3]
        break
      case 46:
        s.deck = shuffle(range(40).map((j) => j + 1))
        s.h = all.map(() => shuffle(s.deck).slice(0, 16))
        s.hit = []
        break
    }
    return
  }
  const { b, sel, d, h, pos } = s,
    indices = range(b.length)
  const change = () => {
    s.sel = -1
    next()
  }
  if (g === 27) {
    v.help = chips[me] + ' • Drop a chip to connect four.'
    grid(
      7,
      b.map((x) => chips[x]),
    )
    indices.forEach((j) => {
      let k = j % 7
      while (k < 42 && !b[k]) k += 7
      k -= 7
      if (k < 0) return
      act(
        'Drop',
        () => {
          s.landed = k
          b[k] = me
          for (const [dx, dy] of [
            [1, 0],
            [0, 1],
            [1, 1],
            [1, -1],
          ]) {
            let count = 1
            for (let a of [1, -1])
              for (let l = 1; l < 4; l++) {
                let x = (k % 7) + a * l * dx
                if (x < 0 || x >= 7 || b[k + a * l * (dx + 7 * dy)] !== me) break
                count++
              }
            if (count >= 4) end('Four in a row!', t)
          }
          if (!b.includes(0) && !s.done) end('Draw')
          next()
        },
        j,
        5 - Math.abs((j % 7) - 3),
      )
    })
    return
  }
  if (g === 28) {
    if (s.rules === 'Custom' && cmd === 'timeout' && Date.now() >= s.deadline) {
      v.changed = true
      return end('Time expired', 1 - t)
    }
    let chess = new Chess()
    for (const move of s.history || []) chess.move(move)
    v.note = (s.history || []).join(' ') + ' • Captured ' + (s.captured || []).join(' ')
    if (s.offer === 1 - t) act('Accept draw', () => end('Draw agreed'), -1, 0)
    else if (s.offer == null) act('Offer draw', () => (s.offer = t), -1, 0)
    if (chess.moves({ verbose: true }).some((m) => m.promotion && m.from === sel))
      for (let x of ['q', 'r', 'b', 'n'])
        act('Promote ' + x.toUpperCase(), () => (s.promotion = x), -1, 0)
    let list = chess.moves({ verbose: true }),
      square = (j) => 'abcdefgh'[j % 8] + (8 - Math.floor(j / 8))
    v.help =
      (t ? 'Black' : 'White') +
      (chess.inCheck() ? ' • Check!' : '') +
      ' • Select a piece and destination.'
    grid(
      8,
      chess
        .board()
        .flat()
        .map((x) =>
          x ? '♔♕♖♗♘♙♚♛♜♝♞♟'['kqrbnp'.indexOf(x.type) + (x.color === 'b' ? 6 : 0)] : '',
        ),
    )
    indices.forEach((j) => {
      let a = square(j),
        move = list.find(
          (x) =>
            x.from === sel && x.to === a && (!x.promotion || x.promotion === (s.promotion || 'q')),
        )
      if (move)
        act(
          move.san,
          () => {
            ;(s.history ??= []).push(move.san)
            chess.move(move.san)
            if (move.captured) (s.captured ??= []).push(move.captured)
            if (s.offer === 1 - t) s.offer = null
            s.promotion = null
            if (s.rules === 'Custom') timer()
            s.log = move.san
            if (chess.isCheckmate()) end('Checkmate', t)
            else if (chess.isDraw()) end('Draw')
            change()
          },
          j,
          move.captured ? 8 : 3,
        )
      else if (list.some((x) => x.from === a)) act(a, () => (s.sel = a), j)
    })
    return
  }
  const dirs = [1, -1, 7, -7, 8, -8, 9, -9],
    inside = (j, k) => k >= 0 && k < 64 && Math.abs((j % 8) - (k % 8)) <= 1
  if (g === 29 || g === 44) {
    const hop = g === 44
    v.help =
      chips[me] +
      (hop
        ? ' • Walk or hop into the opposite row.'
        : ' • Capture when possible. Kings move both ways.')
    grid(
      8,
      b.map((x) => chips[Math.abs(x)] + (x < 0 ? '♛' : '')),
    )
    function options(p) {
      let list = []
      indices
        .filter((j) => Math.abs(b[j]) === p + 1)
        .forEach((j) => {
          for (const a of dirs) {
            if (
              !hop &&
              (Math.abs(a) === 8 || Math.abs(a) === 1 || (b[j] > 0 && a * (p ? -1 : 1) < 0))
            )
              continue
            let k = j + a,
              l = k + a
            if (!inside(j, k)) continue
            if (!b[k]) list.push([j, k])
            else if ((hop || Math.abs(b[k]) !== p + 1) && inside(k, l) && !b[l])
              list.push([j, l, k])
          }
        })
      if (!hop && list.some((x) => x.length === 3)) list = list.filter((x) => x.length === 3)
      return list
    }
    let list = options(t)
    if (s.jump) list = list.filter(([j, k, l]) => j === sel && l != null && !s.jump.includes(k))
    if (hop && s.jump)
      act(
        'End hops',
        () => {
          s.jump = null
          change()
        },
        -1,
        3,
      )
    for (const j of indices) {
      let move = list.find(([a, k]) => a === sel && k === j)
      if (move)
        act(
          'Step',
          () => {
            let [, k, l] = move
            b[k] = b[sel]
            b[sel] = 0
            if (!hop) {
              if (l != null) b[l] = 0
              if (t ? k < 8 : k >= 56) b[k] = -me
            } else if (b.slice(t ? 0 : 56, t ? 8 : 64).every((x) => x === me)) end('Home!', t)
            if (l != null) {
              ;(s.jump ??= []).push(sel)
              if (options(t).some(([a, m, q]) => a === k && q != null && !s.jump.includes(m))) {
                s.sel = k
                return
              }
            }
            s.jump = null
            if (!options(other).length) end('No moves', t)
            change()
          },
          j,
          hop ? 5 + Math.sign((j - sel) * (t ? -1 : 1)) : 3,
        )
      else if (!s.jump && list.some((x) => x[0] === j)) act('Select', () => (s.sel = j), j)
    }
    return
  }
  if (g === 32 || g === 38) {
    let train = g === 38,
      count = 0
    v.help = train
      ? 'Match your train, a public train or 🚂. A draw opens yours.'
      : 'Match either end. Empty your rack first.'
    grid(
      train ? n + 1 : 6,
      train
        ? s.ends.map((x, j) => (icons.slice(0, n)[j] || '🚂') + (s.open[j] ? ' • ' : ' ') + x)
        : s.track,
    )
    h[t].forEach(([a, b], j) => {
      ;(s.ends.length ? s.ends : [a]).forEach((x, k) => {
        if (train && s.cover != null && s.cover !== k) return
        if ((a !== x && b !== x) || (train && s.cover == null && k !== n && k !== t && !s.open[k]))
          return
        count++
        act(
          a + '│' + b + ' → ' + (train ? icons.slice(0, n)[k] || '🚂' : k ? 'Right' : 'Left'),
          () => {
            let y = a === x ? b : a
            if (!s.ends.length) s.ends = [b, a]
            else s.ends[k] = y
            if (!train) s.track[k ? 'push' : 'unshift'](k ? x + '│' + y : y + '│' + x)
            if (k === t) s.open[t] = false
            h[t].splice(j, 1)
            s.pass = 0
            if (!h[t].length) end('Last domino', t)
            if (train) {
              s.cover = a === b ? k : null
              if (a === b) return
            }
            next()
          },
        )
      })
    })
    if (!count)
      act(s.deck.length ? 'Draw' : 'Pass', () => {
        s.open[t] = true
        if (s.deck.length) h[t].push(s.deck.pop())
        else if (++s.pass >= n) {
          s.points = h.map((a) => -a.flat().reduce((u, w) => u + w, 0))
          end('Blocked • fewest pips wins')
        }
        next()
      })
    return
  }
  if (g === 33) {
    v.help = 'Fire at the enemy fleet. Hit all five segments.'
    grid(
      6,
      range(36).map((j) => (s.hit[t].includes(j) ? (h[other].includes(j) ? '💥' : '≈') : '')),
    )
    if (i >= 0)
      v.secret =
        'Your fleet • ' + h[i].map((j) => j + 1 + (s.hit[1 - i].includes(j) ? '💥' : '')).join(' ')
    range(36).forEach((j) => {
      if (!s.hit[t].includes(j))
        act(
          'Fire ' + (j + 1),
          () => {
            s.hit[t].push(j)
            if (h[other].every((k) => s.hit[t].includes(k))) end('Fleet sunk', t)
            next()
          },
          j,
        )
    })
    return
  }
  if (g === 34) {
    const label = (x) => chips[1 + Math.floor(x / 13)] + (1 + (x % 13))
    v.help = 'Choose three or more of one number or a same-colour run. Empty your rack.'
    grid(2, s.track)
    h[t].forEach((x) =>
      act(
        (sel.includes(x) ? '✓' : '') + label(x),
        () =>
          (s.sel = sel.includes(x)
            ? sel.filter((y) => y !== x)
            : [...sel, x].sort((a, b) => a - b)),
      ),
    )
    if (
      sel.length >= 3 &&
      (sel.every((x) => x % 13 === sel[0] % 13) ||
        sel.every((x, j) => x === sel[0] + j && Math.floor(x / 13) === Math.floor(sel[0] / 13)))
    )
      act('Lay set', () => {
        s.track.push(sel.map(label).join(' '))
        s.points[t] += sel.length
        s.h[t] = h[t].filter((x) => !sel.includes(x))
        s.sel = []
        if (!s.h[t].length) end('Rack cleared', t)
        next()
      })
    act('Draw and pass', () => {
      s.sel = []
      if (!s.deck.length) end('Stock empty')
      else h[t].push(s.deck.pop())
      next()
    })
    return
  }
  if (g === 36 || g === 39 || g === 40) return scoring(c, roll)
  if (g === 37) {
    let sign = t ? -1 : 1
    if (s.double) {
      v.help = 'Double to ' + (s.cube || 1) * 2 + '?'
      act('Accept', () => {
        s.double = false
        s.cube = (s.cube || 1) * 2
        s.owner = t
        next()
      })
      act('Decline', () => end('Double declined', 1 - t))
      return
    }
    if (!d.length && ((!s.owner && s.owner !== 0) || s.owner === t) && (s.cube || 1) < 64)
      act(
        'Double ×' + (s.cube || 1),
        () => {
          s.double = true
          next()
        },
        -1,
        0,
      )
    v.help =
      (t ? 'Blue' : 'Red') +
      ' • ' +
      (t ? '24 → 1' : '1 → 24') +
      ' • Bar ' +
      s.bar.join('/') +
      ' • ' +
      d.map(dice).join(' ')
    grid(
      12,
      [...b.slice(0, 12).reverse(), ...b.slice(12)].map((x, j) =>
        x ? (x > 0 ? '🔴' : '🔵') + Math.abs(x) : j < 12 ? 12 - j : j + 1,
      ),
    )
    if (!d.length)
      act('Roll', () => {
        d.push(roll(), roll())
        if (d[0] === d[1]) d.push(...d)
      })
    else {
      // Play as many dice as possible. If only one die fits, use the larger.
      function sequences(board, bar, dice, root = false) {
        const choices = []
        for (const j of bar ? [t ? 24 : -1] : indices.filter((k) => board[k] * sign > 0)) {
          for (const a of new Set(dice)) {
            const k = j + a * sign,
              out = k < 0 || k >= 24
            if (out) {
              if (bar || indices.some((l) => board[l] * sign > 0 && (t ? l > 5 : l < 18))) continue
              if (
                (t ? k < -1 : k > 24) &&
                indices.some((l) => board[l] * sign > 0 && (l - j) * sign < 0)
              )
                continue
            } else if (board[k] * sign < -1) continue
            const left = dice.slice(),
              copy = board.slice()
            left.splice(left.indexOf(a), 1)
            if (!bar) copy[j] -= sign
            if (!out) copy[k] = copy[k] === -sign ? sign : copy[k] + sign
            const length = 1 + (left.length ? sequences(copy, Math.max(0, bar - 1), left) : 0)
            if (!root && length === dice.length) return length
            choices.push({ j, a, length })
          }
        }
        const max = Math.max(0, ...choices.map((m) => m.length))
        if (!root) return max
        const high = Math.max(0, ...choices.map((m) => m.a))
        return choices.filter((m) => m.length === max && (max !== 1 || m.a === high))
      }
      const legal = sequences(b, s.bar[t], d, true)
      let count = 0
      for (let j of s.bar[t] ? [t ? 24 : -1] : indices.filter((k) => b[k] * sign > 0))
        for (let a of new Set(d)) {
          if (!legal.some((m) => m.j === j && m.a === a)) continue
          let k = j + a * sign,
            out = k < 0 || k >= 24
          if (out ? indices.some((l) => b[l] * sign > 0 && (t ? l > 5 : l < 18)) : b[k] * sign < -1)
            continue
          count++
          act(
            (s.bar[t] ? 'Bar' : j + 1) + ' → ' + (out ? 'Home' : k + 1) + ' · ' + dice(a),
            () => {
              if (s.bar[t]) s.bar[t]--
              else b[j] -= sign
              if (out) {
                if (++s.points[t] === 15) end('All home')
              } else {
                if (b[k] === -sign) {
                  b[k] = 0
                  s.bar[other]++
                }
                b[k] += sign
              }
              d.splice(d.indexOf(a), 1)
              if (!d.length) next()
            },
            -1,
            out ? 5 : b[k] === -sign ? 4 : 2,
          )
        }
      if (!count)
        act('Pass', () => {
          s.d = []
          next()
        })
    }
    return
  }
  if (g === 41) {
    v.help = 'Draw an edge. Close a box to go again.'
    grid(
      7,
      range(49).map((j) =>
        (j % 7) % 2 === 0 && Math.floor(j / 7) % 2 === 0
          ? '•'
          : b[j]
            ? j % 2
              ? (j % 7) % 2
                ? '━'
                : '┃'
              : icons[b[j] - 1]
            : '',
      ),
    )
    range(49).forEach((j) => {
      if (j % 2 && !b[j])
        act(
          'Draw edge',
          () => {
            b[j] = me
            let gain = 0
            for (let k of [8, 10, 12, 22, 24, 26, 36, 38, 40])
              if (!b[k] && [1, -1, 7, -7].every((a) => b[k + a])) {
                b[k] = me
                gain++
              }
            s.points[t] += gain
            if (s.points[0] + s.points[1] === 9) end('All boxes closed')
            if (!gain) next()
          },
          j,
        )
    })
    return
  }
  if (g === 42) {
    v.help = chips[me] + ' • Trap opposing discs between yours.'
    grid(
      8,
      b.map((x) => chips[x]),
    )
    let count = 0
    indices.forEach((j) => {
      if (b[j]) return
      let flips = []
      for (let a of dirs) {
        let k = j + a,
          line = []
        while (inside(k - a, k) && b[k] === other + 1) {
          line.push(k)
          k += a
        }
        if (inside(k - a, k) && b[k] === me) flips.push(...line)
      }
      if (flips.length) {
        count++
        act(
          'Flip',
          () => {
            for (let k of [j, ...flips]) b[k] = me
            s.points = all.map((p) => b.filter((x) => x === p + 1).length)
            s.pass = false
            if (!b.includes(0)) end('Board full')
            next()
          },
          j,
          flips.length,
        )
      }
    })
    if (!count)
      act('Pass', () => {
        if (s.pass) end('No moves')
        s.pass = true
        next()
      })
    return
  }
  if (g === 43) {
    const order = [13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6]
    v.help = (t ? 'Top' : 'Bottom') + ' • Sow anticlockwise. Finish in your store for another turn.'
    grid(
      7,
      order.map((j) => (j % 7 === 6 ? '★ ' + b[j] : b[j])),
    )
    order.forEach((j, k) => {
      if (j % 7 !== 6 && Math.floor(j / 7) === t && b[j])
        act(
          'Sow',
          () => {
            let a = b[j]
            b[j] = 0
            while (a) {
              j = (j + 1) % 14
              if (j === 6 + 7 * other) continue
              b[j]++
              a--
            }
            let home = 6 + t * 7
            if (j !== home && Math.floor(j / 7) === t && b[j] === 1 && b[12 - j]) {
              b[home] += b[12 - j] + 1
              b[j] = b[12 - j] = 0
            }
            let done = all.some((p) => b.slice(p * 7, p * 7 + 6).every((x) => !x))
            s.points = all.map(
              (p) => b[p * 7 + 6] + (done ? b.slice(p * 7, p * 7 + 6).reduce((a, b) => a + b) : 0),
            )
            if (done) end('Pits cleared')
            if (j !== home) next()
          },
          k,
        )
    })
    return
  }
  if (g === 45) {
    let w = { me: pos[0], cpu: pos[1], walls: s.walls },
      goal = t ? 6 : 0
    v.help = chips[me] + (t ? ' • Reach bottom' : ' • Reach top') + ' • ' + s.stock[t] + ' fences'
    grid(
      7,
      range(49).map(
        (j) =>
          chips[pos.indexOf(j) + 1] ||
          s.walls
            .filter(([a, d]) => a === j || a + (d === 'H' ? 1 : 7) === j)
            .map(([, d]) => (d === 'H' ? '━' : '┃'))
            .join(''),
      ),
    )
    if (s.stock[t]) for (let m of ['H', 'V', '']) act(m || 'Move', () => (s.mode = m), -1, 0)
    if (!s.mode)
      moves(pos[t], pos[other], s.walls).forEach((j) =>
        act(
          'Step',
          () => {
            pos[t] = j
            if (Math.floor(j / 7) === goal) end('Across!', t)
            next()
          },
          j,
          60 - path(j, goal, s.walls).length,
        ),
      )
    else
      range(49).forEach((j) => {
        let a = fence(w, j, s.mode)
        if (a)
          act(
            'Fence',
            () => {
              s.walls = a
              s.stock[t]--
              s.mode = ''
              next()
            },
            j,
          )
      })
    return
  }
  v.ball = s.hit.at(-1)
  v.help =
    (s.rules === 'Classic'
      ? 'Fill the whole card'
      : s.rules === 'Custom'
        ? 'Mark all four corners'
        : 'Complete a row, column or diagonal') +
    '. Called • ' +
    s.hit.join(' ')
  grid(
    4,
    (h[i] || []).map((x) => (s.hit.includes(x) ? '⭐' : x)),
  )
  act('Call number', () => {
    let a = s.deck.pop()
    s.hit.push(a)
    s.log = 'Ball ' + a
    all.forEach((p) => {
      if (
        s.rules === 'Classic'
          ? h[p].every((k) => s.hit.includes(k))
          : s.rules === 'Custom'
            ? [0, 3, 12, 15].every((j) => s.hit.includes(h[p][j]))
            : [
                [0, 5],
                [3, 3],
                ...range(4).flatMap((x) => [
                  [x, 4],
                  [4 * x, 1],
                ]),
              ].some(([k, d]) => range(4).every((l) => s.hit.includes(h[p][k + l * d])))
      )
        s.points[p] = 1
    })
    if (s.points.some(Boolean)) end('Bingo!')
    next()
  })
}
function scoring({ s, g, t, n, v, act, grid, next, end, range }, roll) {
  const { d, sel, h, b } = s,
    sum = (a) => a.reduce((x, y) => x + y, 0),
    count = (x) => d.filter((y) => x === y).length
  if (g === 40) {
    const options = range(512)
      .map((m) => b.filter((x) => x && m & (1 << (x - 1))))
      .filter((a) => sum(a) === sum(d))
    v.help = 'Close any tiles adding to the roll. Lowest remaining total wins.'
    grid(
      3,
      b.map((x) => x || '—'),
    )
    if (!d.length)
      act('Roll', () => {
        d.push(roll())
        if (sum(b) > 6) d.push(roll())
      })
    else {
      v.help += ' ' + d.map(dice).join(' ')
      options.forEach((a) =>
        act(a.join(' + '), () => {
          a.forEach((x) => (b[x - 1] = 0))
          s.d = []
          if (!sum(b)) finish()
        }),
      )
      if (!options.length) act('Finish turn', finish)
    }
    function finish() {
      s.points[t] = -sum(b)
      s.d = []
      s.b = range(9).map((x) => x + 1)
      if (!next()) end('Box closed')
    }
    return
  }
  grid(
    6,
    d.map((x, j) => (s.keep?.includes(j) ? '✓' : '') + dice(x)),
  )
  if (g === 36) {
    v.help = 'Hold dice and roll up to three times. Score each category once.'
    if (s.phase < 3)
      act(
        'Roll ' + (s.phase + 1) + '/3',
        () => {
          s.d = range(5).map((j) => (s.keep?.includes(j) ? d[j] : roll()))
          s.phase++
        },
        -1,
        3,
      )
    if (!d.length) return
    if (s.phase < 3)
      d.forEach((x, j) =>
        act(
          'Hold',
          () => {
            s.keep = s.keep?.includes(j) ? s.keep.filter((k) => k !== j) : [...(s.keep || []), j]
          },
          j,
          0,
        ),
      )
    let a = range(6).map((j) => count(j + 1) * (j + 1)),
      max = Math.max(...d.map(count))
    const seq = [...new Set(d)].sort().join('')
    v.note = Object.entries(h[t])
      .map(
        ([k, x]) =>
          [
            'Ones',
            'Twos',
            'Threes',
            'Fours',
            'Fives',
            'Sixes',
            'Triple',
            'Five alike',
            'Chance',
            'Four alike',
            'Full house',
            'Short run',
            'Long run',
          ][k] +
          ' ' +
          x,
      )
      .join(' • ')
    ;[
      ...a,
      max >= 3 ? sum(d) : 0,
      max === 5 ? 50 : 0,
      sum(d),
      max >= 4 ? sum(d) : 0,
      max === 3 && seq.length === 2 ? 25 : 0,
      /1234|2345|3456/.test(seq) ? 30 : 0,
      /12345|23456/.test(seq) ? 40 : 0,
    ].forEach((x, j) => {
      if (!(j in h[t]))
        act(
          [
            'Ones',
            'Twos',
            'Threes',
            'Fours',
            'Fives',
            'Sixes',
            'Triple',
            'Five alike',
            'Chance',
            'Four alike',
            'Full house',
            'Short run',
            'Long run',
          ][j] +
            ' +' +
            x,
          () => {
            s.points[t] += x
            h[t][j] = x
            s.phase = 0
            s.keep = []
            s.d = []
            if (!next() && ++s.round === 13) {
              h.forEach((a, p) => {
                if (sum(range(6).map((j) => a[j])) >= 63) s.points[p] += 35
              })
              end('Scorecards complete')
            }
          },
          -1,
          s.phase < 3 ? 1 : x + 1,
        )
    })
    return
  }
  v.help = 'Bank at 1000 to win. Set aside ones, fives or triples. At risk • ' + s.phase
  const finish = () => {
    s.phase = 0
    s.d = []
    s.left = 6
    s.can = false
    next()
  }
  if (!d.length || s.can)
    act(
      'Roll',
      () => {
        s.d = range(d.length || 6).map(roll)
        s.can = false
        if (!s.d.some((x) => x === 1 || x === 5 || s.d.filter((y) => y === x).length >= 3)) {
          s.log = 'Farkle! ' + s.d.map(dice).join(' ')
          finish()
        }
      },
      -1,
      2,
    )
  if (s.can)
    act(
      'Bank ' + s.phase,
      () => {
        s.points[t] += s.phase
        if (s.points[t] >= 1000) end('Banked!')
        finish()
      },
      -1,
      s.phase >= 250 ? 10 : 1,
    )
  for (let x of new Set(d))
    for (let k of [1, 3])
      if (k === 3 ? count(x) >= 3 : x === 1 || x === 5) {
        let pts = k === 3 ? (x === 1 ? 1000 : x * 100) : x === 1 ? 100 : 50
        act(
          k + ' × ' + dice(x) + ' +' + pts,
          () => {
            for (let j = 0; j < k; j++) d.splice(d.indexOf(x), 1)
            s.phase += pts
            s.can = true
          },
          -1,
          pts,
        )
      }
}
