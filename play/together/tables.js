import * as xiangqi from '../brain-games/ports/xiangqi.js'
import * as go from '../brain-games/ports/go-board.js'
import * as bunco from '../brain-games/ports/bunco.js'
import * as oh from '../brain-games/ports/oh-hell.js'
import * as whist from '../brain-games/ports/whist.js'
import * as pin from '../brain-games/ports/pinochle.js'
import * as durak from '../brain-games/ports/durak.js'
import { glyph } from '../brain-games/ports/kit.js'
import { holes, targets } from '../brain-games/ports/chinese-checkers.js'
const engines = { 60: durak, 113: xiangqi, 121: bunco, 124: oh, 125: whist, 126: pin }
const chip = ['', '🔴', '🔵', '🟡', '🟢', '🟣', '🟠']
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]
export function tables(c) {
  const { s, all, i, t, n, init, g, act, v, grid, rand, shuffle, next, end, icons, range } = c
  const e = engines[g]
  const width = g === 115 ? 7 : g === 116 ? 11 : 9
  const camps = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: range(6) }[n]
  const arm = (j, p) => {
    let { x, y } = holes[j]
    return [y, -x, x + y, -y, x, -x - y][p] > 4
  }
  if (init) {
    if (e) {
      s.port = e.start(g === 113 ? 'local' : g === 124 ? 'short' : g === 125 ? 'match' : 'quick')
      s.t = s.port.turn
      return
    }
    s.b = range(width * width).fill(0)
    s.sel = -1
    s.count = 0
    s.past = []
    s.sub = range(9).fill(0)
    s.must = -1
    s.left = [9, 9]
    s.claim = 0
    s.rolls = all.map(() => range(5).map(() => 1 + rand(6)))
    if (g === 44) s.b = holes.map((_, j) => camps.findIndex((p) => arm(j, p)) + 1)
    if (g === 122) {
      let deck = shuffle(range(52))
      s.piles = deck.splice(0, 2)
      s.h = [deck.splice(0, 25), deck]
    }
    return
  }
  const { b, sel } = s,
    me = t + 1,
    other = 1 - t
  if (e) {
    let p = s.port,
      moves = e.legal(p)
    if (g === 113) {
      v.help = (t ? 'Black' : 'Red') + ' • Select a piece then its destination.'
      grid(
        9,
        p.pos.map((x) => (x === '.' ? '' : '車馬象士將砲卒俥傌相仕帥炮兵'['rheagcsRHEAGCS'.indexOf(x)])),
      )
      range(90).forEach((j) => {
        let m = moves.find(([a, z]) => a === sel && z === j)
        if (m)
          act(
            'Move',
            () => {
              s.port = e.advance(p, m)
              s.sel = -1
              s.t = s.port.turn
              s.log = s.port.log
              if (s.port.result) end(s.port.result, s.port.result.includes('draw') ? undefined : t)
            },
            j,
          )
        else if (moves.some((x) => x[0] === j)) act('Select', () => (s.sel = j), j)
      })
      return
    }
    v.help =
      (p.phase || 'Play') +
      (p.trump ? ' • Trump ' + p.trump : '') +
      (p.bid ? ' • Bid ' + p.bid : '') +
      (p.won ? ' • Won ' + p.won.join(' / ') : '')
    if (i >= 0 && p.hands) v.secret = p.hands[i].map(glyph).join(' ')
    if (p.trick)
      grid(
        4,
        p.trick.map(({ p, c }) => icons[p] + glyph(c)),
      )
    if (p.pairs) grid(4, p.pairs.flat().filter(Boolean).map(glyph))
    if (p.dice)
      grid(
        3,
        p.dice.map((x) => '⚀⚁⚂⚃⚄⚅'[x - 1]),
      )
    for (let m of moves)
      act(typeof m === 'number' ? glyph(p.hands[t][m]) : String(m), () => {
        let a = (s.port = e.advance(p, m))
        s.t = a.turn
        if (a.scores) s.points = all.map((j) => a.scores[j % a.scores.length])
        if (a.result) {
          if (g === 60)
            end('Stock exhausted', a.result.includes('Draw') ? undefined : a.hands[0].length ? 1 : 0)
          else end('Final scores • ' + s.points.join(' / '))
        }
      })
    return
  }
  if (g === 44) {
    v.help = chip[me] + ' • Reach the opposite triangle. Tap a marble and a lit destination.'
    v.star = holes.map((h) => [h.col, h.y + 8])
    grid(
      13,
      b.map((x) => chip[x]),
    )
    const legal = sel < 0 ? new Map() : targets(b, sel)
    b.forEach((x, j) => {
      if (x === me) act('Select', () => (s.sel = j), j)
      else if (legal.has(j))
        act(
          'Hop',
          () => {
            b[j] = me
            b[sel] = 0
            s.sel = -1
            if (b.every((x, k) => x !== me || arm(k, (camps[t] + 3) % 6))) end('Home!', t)
            next()
          },
          j,
          5,
        )
    })
    return
  }
  if (g === 112) {
    v.help = (t ? 'White' : 'Black') + ' • Two passes score area. White receives 6½.'
    grid(
      9,
      b.map((x) => ['·', '⚫', '⚪'][x]),
    )
    b.forEach((x, j) => {
      if (!x) {
        let a = go.play(9, b.join(''), j, me)
        if (a && !s.past.includes(a.board))
          act(
            'Place',
            () => {
              s.b = Array.from(a.board, Number)
              s.past.push(a.board)
              s.count = 0
              next()
            },
            j,
          )
      }
    })
    act('Pass', () => {
      if (++s.count === 2) {
        let a = go.area(9, b.join(''))
        s.points = [a.black, a.white]
        end('Area scored')
      }
      next()
    })
    return
  }
  if (g === 114) {
    const mills = [
      ...range(3).flatMap((r) => range(4).map((k) => [0, 1, 2].map((x) => r * 8 + ((k * 2 + x) % 8)))),
      ...[1, 3, 5, 7].map((k) => [k, k + 8, k + 16]),
    ]
    const mill = (j) => mills.some((a) => a.includes(j) && a.every((k) => b[k] === b[j]))
    const pos = [
      0, 3, 6, 27, 48, 45, 42, 21, 8, 10, 12, 26, 40, 38, 36, 22, 16, 17, 18, 25, 32, 31, 30, 23,
    ]
    const cnt = (x) => pos.filter((_, j) => b[j] === x).length
    v.help =
      chip[me] +
      (s.phase
        ? ' • Take a rival piece'
        : s.left[t]
          ? ' • Place • ' + s.left[t] + ' left'
          : ' • Move along a ring or connecting spoke')
    grid(
      7,
      range(49).map((j) => (pos.includes(j) ? chip[b[pos.indexOf(j)]] || '·' : '')),
    )
    let can = false
    const reachable = (a, j) =>
      cnt(me) === 3 ||
      (a % 2 && Math.abs(a - j) === 8) ||
      (Math.floor(a / 8) === Math.floor(j / 8) && [1, 7].includes(Math.abs(a - j)))
    pos.forEach((cell, j) => {
      if (s.phase) {
        if (b[j] === other + 1 && (!mill(j) || pos.every((_, k) => b[k] !== other + 1 || mill(k))))
          act(
            'Take',
            () => {
              b[j] = 0
              s.phase = 0
              if (!s.left[other] && cnt(other + 1) < 3) end('Mill victory', t)
              next()
            },
            cell,
          )
      } else if (!s.left[t] && b[j] === me && pos.some((_, k) => !b[k] && reachable(j, k))) {
        can = true
        act('Select', () => (s.sel = j), cell)
      } else if (!b[j] && (s.left[t] || (sel >= 0 && reachable(sel, j))))
        act(
          'Place',
          () => {
            if (sel >= 0) b[sel] = 0
            else s.left[t]--
            b[j] = me
            s.sel = -1
            if (mill(j)) s.phase = 1
            else next()
          },
          cell,
        )
    })
    if (!s.phase && !s.left[t] && !can) act('Blocked', () => end('Blocked', other))
    return
  }
  if (g === 115 || g === 116) {
    const hex = g === 115,
      w = width
    v.help =
      chip[me] +
      ' • ' +
      (hex ? (t ? 'Connect top to bottom' : 'Connect left to right') : 'Make five in a row')
    grid(
      w,
      b.map((x) => chip[x] || '·'),
    )
    b.forEach((x, j) => {
      if (!x)
        act(
          'Place',
          () => {
            b[j] = me
            if (hex) {
              let q = range(w)
                .map((x) => (t ? x : x * w))
                .filter((k) => b[k] === me)
              for (let k of q) {
                if (t ? k >= w * (w - 1) : k % w === w - 1) return end('Sides connected', t)
                for (let m of [k + 1, k - 1, k + w, k - w, k + w - 1, k - w + 1])
                  if (Math.abs((k % w) - (m % w)) <= 1 && b[m] === me && !q.includes(m)) q.push(m)
              }
            } else
              for (let d of [1, w, w - 1, w + 1]) {
                let count = 1
                for (let a of [-d, d])
                  for (let k = j + a; b[k] === me && Math.abs((k % w) - ((k - a) % w)) <= 1; k += a)
                    count++
                if (count >= 5) return end('Five in a row', t)
              }
            if (!b.includes(0)) end('Draw')
            next()
          },
          j,
        )
    })
    return
  }
  if (g === 117) {
    v.help = chip[me] + ' • Win three small boards. Your move chooses the next board.'
    const box = (j) => Math.floor(j / 27) * 3 + Math.floor((j % 9) / 3),
      slot = (j) => (Math.floor(j / 9) % 3) * 3 + (j % 3)
    grid(
      9,
      b.map((x, j) => chip[s.sub[box(j)] || x]),
    )
    b.forEach((x, j) => {
      let a = box(j)
      if (!x && !s.sub[a] && (s.must < 0 || s.must === a))
        act(
          'Mark',
          () => {
            b[j] = me
            let little = b.filter((_, k) => box(k) === a)
            if (lines.some((l) => l.every((k) => little[k] === me))) s.sub[a] = me
            else if (!little.includes(0)) s.sub[a] = 3
            s.must = s.sub[slot(j)] ? -1 : slot(j)
            if (lines.some((l) => l.every((k) => s.sub[k] === me))) end('Three boards!', t)
            else if (!s.sub.includes(0)) end('Draw')
            next()
          },
          j,
        )
    })
    return
  }
  if (g === 119) {
    v.help = 'Reach 100. A one loses your turn total • ' + s.count
    act('Roll', () => {
      let x = rand(6) + 1
      s.log = '⚀⚁⚂⚃⚄⚅'[x - 1]
      if (x === 1) {
        s.count = 0
        next()
      } else s.count += x
    })
    if (s.count)
      act('Bank', () => {
        s.points[t] += s.count
        s.count = 0
        if (s.points[t] >= 100) end('Banked')
        next()
      })
    return
  }
  if (g === 120) {
    v.help =
      'Bid the total across all cups. Raise quantity or face. ' +
      (s.claim ? 'Last bid ' + Math.floor(s.claim / 6) + ' × ' + ((s.claim % 6) + 1) : '')
    if (i >= 0) v.secret = s.rolls[i].map((x) => '⚀⚁⚂⚃⚄⚅'[x - 1]).join(' ')
    const step = () => {
      do next()
      while (!s.rolls[s.t].length)
    }
    if (s.claim)
      act('Challenge', () => {
        let ok = s.rolls.flat().filter((x) => x === (s.claim % 6) + 1).length >= Math.floor(s.claim / 6)
        let p = ok ? t : s.last
        s.rolls[p].pop()
        s.log = icons[p] + ' loses a die'
        s.points = s.rolls.map((a) => a.length)
        s.rolls = s.rolls.map((a) => a.map(() => rand(6) + 1))
        s.claim = 0
        if (s.rolls.filter((a) => a.length).length === 1) end('Last cup')
        step()
      })
    for (let q = Math.max(1, Math.floor(s.claim / 6)); q <= s.rolls.flat().length; q++)
      for (let x = 0; x < 6; x++)
        if (q * 6 + x > s.claim)
          act(q + ' × ' + '⚀⚁⚂⚃⚄⚅'[x], () => {
            s.claim = q * 6 + x
            s.last = t
            step()
          })
    return
  }
  if (g === 122) {
    const name = (x) => 'A23456789TJQK'[x % 13] + '♣♦♥♠'[Math.floor(x / 13)]
    const playable = (x, y) => [1, 12].includes(Math.abs((x % 13) - (y % 13)))
    v.active = i >= 0
    v.help = 'One higher or lower on either pile. Play simultaneously.'
    grid(2, s.piles.map(name))
    if (i < 0) return
    const stuck = (p) => !s.h[p].slice(0, 5).some((x) => s.piles.some((y) => playable(x, y)))
    v.secret = s.h[i].slice(0, 5).map(name).join(' ')
    s.h[i].slice(0, 5).forEach((x, j) =>
      s.piles.forEach((y, k) => {
        if (playable(x, y))
          act(name(x) + ' → ' + name(y), () => {
            s.piles[k] = x
            s.h[i].splice(j, 1)
            s.points[i]++
            if (!s.h[i].length) end('Speed!', i)
            else s.t = stuck(1 - i) ? i : 1 - i
          })
      }),
    )
    if (all.every(stuck))
      act('Refresh piles', () => {
        for (let p of all) {
          s.piles[p] = s.h[p].pop()
          if (!s.h[p].length) return end('Stock finished', p)
        }
      })
    else if (stuck(i)) act('Pass device', () => (s.t = 1 - i))
  }
}
