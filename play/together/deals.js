const rank = (x) => x % 13,
  suit = (x) => Math.floor(x / 13) % 4,
  label = (x) =>
    ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rank(x)] + '♣♦♥♠'[suit(x)],
  high = (x) => rank(x) || 13
const total = (a) => a.reduce((x, y) => x + y, 0),
  value = (a) => total(a.map((x) => Math.min(rank(x) + 1, 10)))
function poker(a) {
  const ranks = a.map(high).sort((x, y) => y - x),
    same = [...new Set(ranks)]
      .map((x) => [ranks.filter((y) => x === y).length, x])
      .sort(([x, y], [u, v]) => u - x || v - y)
  const flush = a.length === 5 && a.every((x) => suit(x) === suit(a[0])),
    run = a.length === 5 && same.length === 5 && ranks[0] - ranks[4] === 4
  const k =
    flush && run
      ? 8
      : same[0][0] === 4
        ? 7
        : same[0][0] === 3 && same[1]?.[0] === 2
          ? 6
          : flush
            ? 5
            : run
              ? 4
              : same[0][0] === 3
                ? 3
                : same[0][0] === 2
                  ? same[1]?.[0] === 2
                    ? 2
                    : 1
                  : 0
  return same.reduce((p, [, x], j) => p + x * 16 ** (4 - j), k * 16 ** 5)
}
export function deals(c) {
  const { s, g, i, t, range, all, n, init, rand, shuffle, act, grid, v, next, end, icons } = c
  if (init) {
    s.deck = shuffle(range([79, 80, 82].includes(g) ? 104 : 52))
    if (g === 78)
      s.deck = shuffle(
        range(52)
          .filter((x) => !rank(x) || rank(x) >= 4 - (suit(x) === 1 || suit(x) === 2))
          .concat(52),
      )
    const size = {
      77: 13,
      78: 10,
      79: 11,
      80: 0,
      81: 4,
      82: 26,
      83: 13,
      84: 0,
      85: 5,
      86: 4,
      87: 13,
      88: 0,
      122: 5,
      123: 13,
    }[g]
    s.h = all.map(() => s.deck.splice(0, size))
    s.pile = s.deck.splice(0, [79, 85].includes(g) ? 1 : g === 86 ? 4 : g === 122 ? 2 : 0)
    s.sel = []
    s.bid = []
    s.trick = []
    s.won = all.map(() => 0)
    s.trump = 2
    s.bank = all.map(() => [])
    s.top = []
    s.passes = 0
    s.round = 0
    s.rows = []
    s.locked = []
    if (g === 84) s.bank = all.map(() => s.deck.splice(0, 10))
    if (g === 88) s.points = all.map(() => 3)
    if (g === 80) {
      s.bank = all.map((_, j) => {
        let deck = shuffle(range(52))
        return { cols: range(7).map((x) => deck.splice(0, x + 1)), stock: deck, waste: [] }
      })
      s.top = range(8).fill(0)
    }
    return
  }
  let { h, pile, deck, sel, bank } = s,
    a = h[t],
    top = pile.at(-1)
  const face = (x) => (g === 78 && x === 52 ? 'Joker' : label(x))
  if (i >= 0) v.secret = h[i].map(face).join(' ')
  const remove = (x) => a.splice(a.indexOf(x), 1)
  const selectable = () =>
    a.forEach((x) =>
      act(
        (sel.includes(x) ? '✓ ' : '') + face(x),
        () => (s.sel = sel.includes(x) ? sel.filter((y) => y !== x) : [...sel, x]),
      ),
    )
  const clear = () => (s.sel = [])
  if ([77, 78, 87].includes(g)) {
    const suits = ['♣', '♦', '♥', '♠', 'NT']
    if (!s.phase) {
      v.help =
        g === 87
          ? 'Bid tricks individually. Hearts are trump.'
          : 'Choose a higher contract or pass. Opposite seats are partners.'
      v.note = s.bid.map((b, j) => icons[j % 4] + ' ' + b).join(' ')
      function bid(q) {
        s.bid.push(q < 0 ? 'Pass' : g === 87 ? q : Math.floor(q / 5) + (g === 78 ? 6 : 1) + suits[q % 5])
        if (g !== 87 && q >= 0) {
          s.high = q
          s.declarer = t
          s.passes = 0
        } else s.passes++
        next()
        if (g === 87 && s.bid.length === 4) {
          s.phase = 2
          return
        }
        if (g === 87 || s.passes < 3) return
        if (s.high == null) {
          if (s.passes === 4) end('Passed out')
          return
        }
        s.trump = s.high % 5
        s.need = Math.floor(s.high / 5) + (g === 78 ? 6 : 7)
        s.t = s.declarer
        if (g === 78) {
          h[s.t].push(...deck.splice(0))
          s.phase = 1
        } else {
          s.phase = 2
          next()
        }
      }
      if (g === 87) range(12).forEach((x) => act('Bid ' + (x + 2), () => bid(x + 2)))
      else {
        act('Pass', () => bid(-1))
        range(g === 78 ? 25 : 35).forEach((q) => {
          if (q > (s.high ?? -1))
            act(Math.floor(q / 5) + (g === 78 ? 6 : 1) + suits[q % 5], () => bid(q))
        })
      }
      return
    }
    if (s.phase === 1) {
      v.help = 'Choose three cards to bury.'
      selectable()
      if (sel.length === 3)
        act('Bury', () => {
          sel.forEach(remove)
          clear()
          s.phase = 2
        })
      return
    }
    const p = s.dummyTurn ?? t,
      hand = h[p],
      dummy = (s.declarer + 2) % 4
    const kind = (x) =>
      g === 78 &&
      (x === 52 ||
        (rank(x) === 10 && [0, 3].includes(suit(x)) === [0, 3].includes(s.trump) && s.trump !== 4))
        ? s.trump
        : suit(x)
    const lead = kind(s.trick[0]?.x)
    v.help =
      'Trump ' +
      suits[s.trump] +
      ' • Tricks ' +
      s.won.join(' / ') +
      (s.need ? ' • ' + icons[s.declarer] + ' needs ' + s.need : '')
    if (g === 77 && (s.trick.length || s.won.some(Boolean)))
      v.help += ' • Dummy ' + icons[dummy] + ' ' + h[dummy].map(label).join(' ')
    grid(
      4,
      s.trick.map((y) => icons[y.p] + face(y.x)),
    )
    for (let x of hand)
      if (!s.trick.length || kind(x) === lead || !hand.some((y) => kind(y) === lead))
        act(x === 52 ? 'Joker' : label(x), () => {
          hand.splice(hand.indexOf(x), 1)
          s.trick.push({ p, x })
          s.t = (p + 1) % 4
          if (s.trick.length === 4) {
            const power = (x) =>
              x === 52
                ? 99
                : (kind(x) === s.trump ? 40 : kind(x) === kind(s.trick[0].x) ? 20 : 0) +
                  (g === 78 && rank(x) === 10 && kind(x) === s.trump
                    ? 16 + (suit(x) === s.trump)
                    : high(x))
            s.t = s.trick.reduce((a, b) => (power(a.x) > power(b.x) ? a : b)).p
            s.won[s.t]++
            s.trick = []
            if (!hand.length) {
              s.points = all.map((j) =>
                g === 87
                  ? (s.won[j] >= s.bid[j] ? 1 : -1) * s.bid[j]
                  : s.won[s.declarer] + s.won[dummy] >= s.need === (s.declarer % 2 === j % 2)
                    ? 1
                    : 0,
              )
              end('Tricks • ' + s.won.join(' / '))
            }
          }
          delete s.dummyTurn
          if (g === 77 && s.t === dummy) {
            s.dummyTurn = dummy
            s.t = s.declarer
          }
        })
    return
  }
  if (g === 79) {
    const sets = [
      [2, 0],
      [1, 1],
      [0, 2],
      [3, 0],
      [2, 1],
      [1, 2],
      [0, 3],
    ][s.round]
    v.help =
      'Contract ' +
      (s.round + 1) +
      ' • ' +
      sets[0] +
      ' triples + ' +
      sets[1] +
      ' runs of four. ' +
      s.rows.join(' ')
    if (!s.phase) {
      if (deck.length)
        act('Draw', () => {
          a.push(deck.pop())
          s.phase = 1
        })
      if (top != null)
        act('Take ' + label(top), () => {
          a.push(pile.pop())
          s.phase = 1
        })
      return
    }
    selectable()
    const r = sel.slice().sort((x, y) => rank(x) - rank(y)),
      type =
        r.length === 3 && r.every((x) => rank(x) === rank(r[0]))
          ? 0
          : r.length === 4 && r.every((x, j) => suit(x) === suit(r[0]) && rank(x) === rank(r[0]) + j)
            ? 1
            : -1
    if (type >= 0 && bank[t].filter((x) => x === type).length < sets[type])
      act('Meld', () => {
        bank[t].push(type)
        s.rows.push(sel.map(label).join(' '))
        sel.forEach(remove)
        clear()
        if (bank[t].length === total(sets)) {
          s.points[t] += 10
          redeal()
        }
      })
    function redeal() {
      if (++s.round === 7) return end('Contracts complete')
      s.rows = []
      s.bank = all.map(() => [])
      s.deck = shuffle(range(104))
      s.h = all.map(() => s.deck.splice(0, 12))
      s.pile = [s.deck.pop()]
      s.phase = 0
      next()
    }
    if (sel.length === 1)
      act('Discard', () => {
        pile.push(sel[0])
        remove(sel[0])
        clear()
        s.phase = 0
        if (!deck.length) redeal()
        else next()
      })
    return
  }
  if (g === 80) {
    grid(
      4,
      s.top.map((x, j) => '♣♦♥♠'[j % 4] + x),
    )
    v.help = 'Race to shared foundations. Build down in alternating colours.'
    if (i < 0) return
    const b = bank[i]
    v.active = true
    v.secret = b.cols.map((a, j) => j + 1 + ' ' + (a.map(label).join(' ') || '—')).join(' / ')
    const advance = () => {
      s.t = (i + 1) % n
    }
    act('Draw ' + b.stock.length, () => {
      if (!b.stock.length) b.stock = b.waste.splice(0).reverse()
      if (b.stock.length) b.waste.push(b.stock.pop())
      advance()
    })
    ;[...b.cols, b.waste].forEach((col, j) => {
      if (!col.length) return
      let x = col.at(-1),
        dest = s.top.findIndex((k, l) => k === rank(x) && l % 4 === suit(x))
      if (dest >= 0)
        act(label(x) + ' → foundation', () => {
          col.pop()
          s.top[dest]++
          s.points[i]++
          if (s.points[i] === 52) end('Deck cleared')
          advance()
        })
      b.cols.forEach((d, k) => {
        let y = d.at(-1)
        if (
          !d.length
            ? rank(x) === 12
            : rank(y) === rank(x) + 1 && [0, 3].includes(suit(y)) !== [0, 3].includes(suit(x))
        )
          act(label(x) + ' → ' + (k + 1), () => {
            d.push(col.pop())
            advance()
          })
      })
    })
    act('End race', () => end('Final foundations'))
    return
  }
  if (g === 81) {
    v.help = 'Pass a card left. Four alike starts a spoon scramble!'
    if (s.phase) {
      v.active = i >= 0 && !s.locked.includes(i)
      act('🥄 Grab!', () => {
        s.locked.push(i)
        s.points[i] = 1
        if (s.locked.length === n - 1) end('Spoons taken!')
        else s.t = all.find((p) => !s.locked.includes(p))
      })
      return
    }
    v.active = i >= 0 && s.locked[i] == null
    if (i >= 0)
      h[i].forEach((x) =>
        act(label(x), () => {
          s.locked[i] = x
          if (all.every((p) => s.locked[p] != null)) {
            h.forEach((a, j) => a.splice(a.indexOf(s.locked[j]), 1, s.locked[(j + n - 1) % n]))
            if (deck.length) (h[0].push(deck.pop()), deck.unshift(h[0].shift()))
            s.locked = []
            s.t = 0
            const winner = h.findIndex((a) => a.every((x) => rank(x) === rank(a[0])))
            if (winner >= 0) {
              s.phase = 1
              s.t = winner
            }
          } else s.t = all.find((j) => s.locked[j] == null)
        }),
      )
    return
  }
  if (g === 82 || g === 123) {
    if (g === 123 && s.phase) {
      v.help = icons[s.last] + ' claims ' + s.count + ' × ' + label(s.round % 13).slice(0, -1)
      for (let challenge of [true, false])
        act(challenge ? 'Challenge' : 'Believe', () => {
          if (challenge) {
            let p = s.lie ? s.last : t
            h[p].push(...pile)
            s.pile = []
            s.log = icons[p] + ' takes the pile'
          }
          if (!h[s.last].length) end('Out of cards', s.last)
          s.round++
          s.phase = 0
        })
      return
    }
    v.help =
      g === 123
        ? 'Claim ' + label(s.round % 13).slice(0, -1) + ' • choose up to four'
        : 'Play singles, matching sets, runs of five or bombs. ' + s.top.map(label).join(' ')
    selectable()
    let group = sel.every((x) => rank(x) === rank(sel[0])),
      sorted = sel.slice().sort((a, b) => high(a) - high(b)),
      bomb = group && sel.length >= 4
    if (
      sel.length &&
      (g === 123
        ? sel.length <= 4
        : (group || (sel.length === 5 && sorted.every((x, j) => high(x) === high(sorted[0]) + j))) &&
          (!s.top.length ||
            (bomb && sel.length > s.top.length) ||
            (sel.length === s.top.length && high(sorted.at(-1)) > high(s.top.at(-1)))))
    )
      act('Play', () => {
        sel.forEach(remove)
        if (g === 123) {
          s.last = t
          s.lie = sel.some((x) => rank(x) !== s.round % 13)
          s.count = sel.length
          s.phase = 1
          pile.push(...sel)
        } else {
          s.top = sorted
          s.passes = 0
          if (!a.length) {
            s.points = all.map((p) => +(p % 2 === t % 2))
            end('Partners out')
          }
        }
        clear()
        next()
      })
    if (g === 82 && s.top.length)
      act('Pass', () => {
        if (++s.passes === 3) {
          s.top = []
          s.passes = 0
        }
        next()
      })
    return
  }
  if (g === 83) {
    let k = bank[t].length ? 5 : 3
    if (i !== t) {
      v.help = 'Waiting for the next arrangement'
      return
    }
    v.help =
      'Choose ' +
      k +
      ' cards • weakest row first. ' +
      bank[t].map((a) => a.map(label).join(' ')).join(' / ')
    selectable()
    if (sel.length === k)
      act('Set row', () => {
        bank[t].push(sel)
        sel.forEach(remove)
        clear()
        if (!a.length && !next()) {
          const ranks = bank.map((rows) => rows.map(poker))
          for (let p of all)
            for (let q of all)
              if (p !== q)
                for (let j of range(3))
                  if (
                    ranks[p][0] <= ranks[p][1] &&
                    ranks[p][1] <= ranks[p][2] &&
                    ranks[p][j] > ranks[q][j]
                  )
                    s.points[p]++
          end(
            'Rows compared • ' +
              bank.map((rows) => rows.map((r) => r.map(label).join(' ')).join(' / ')).join(' • '),
          )
        }
      })
    return
  }
  if (g === 84) {
    grid(
      5,
      bank[t].map((x, k) => (x < 0 ? label(-1 - x) : k + 1)),
    )
    v.help = 'Fill A to 10. Kings are wild.'
    if (!a.length) {
      if (deck.length) act('Draw', () => a.push(deck.pop()))
      if (top != null) act('Take ' + label(top), () => a.push(pile.pop()))
      return
    }
    let x = a[0]
    v.help += ' • ' + label(x)
    bank[t].forEach((y, k) => {
      if (y >= 0 && (rank(x) === k || rank(x) === 12))
        act(
          'Place',
          () => {
            bank[t][k] = -1 - x
            a[0] = y
            if (++s.points[t] === 10) end('Filled!')
          },
          k,
        )
    })
    act('Discard', () => {
      pile.push(a.pop())
      if (!deck.length) end('Stock finished')
      next()
    })
    return
  }
  if (g === 85) {
    v.help = 'Drop a rank, then draw. Call Yaniv at seven or below. Hand ' + value(a)
    if (!s.phase && value(a) <= 7)
      act('Yaniv', () => {
        s.points = h.map((x) => -value(x))
        if (h.some((x, p) => p !== t && value(x) <= value(a))) s.points[t] -= 30
        end('Lowest hand • ' + h.map(value).join(' / '))
      })
    if (s.phase) {
      if (top != null)
        act('Take ' + label(top), () => {
          a.push(pile.pop())
          done()
        })
      act('Draw', () => {
        a.push(deck.pop())
        done()
      })
      function done() {
        s.pile.push(...sel)
        clear()
        s.phase = 0
        if (!deck.length) {
          s.points = h.map((x) => -value(x))
          end('Stock finished')
        }
        next()
      }
      return
    }
    selectable()
    if (sel.length && sel.every((x) => rank(x) === rank(sel[0])))
      act('Drop', () => {
        sel.forEach(remove)
        s.phase = 1
      })
    return
  }
  if (g === 86) {
    v.help = 'Choose table cards equal to one card in hand, or trail a card.'
    grid(
      6,
      pile.map((x) => (sel.includes(x) ? '✓' : '') + label(x)),
    )
    pile.forEach((x, j) =>
      act('Choose', () => (s.sel = sel.includes(x) ? sel.filter((y) => y !== x) : [...sel, x]), j),
    )
    a.forEach((x) => {
      if (!sel.length || total(sel.map((x) => rank(x) + 1)) === rank(x) + 1)
        act(label(x), () => {
          remove(x)
          if (sel.length) {
            s.points[t] += sel.length + 1
            s.pile = pile.filter((y) => !sel.includes(y))
          } else pile.push(x)
          clear()
          next()
          if (!h.some((a) => a.length)) {
            if (!deck.length) return end('Captured cards')
            for (let p of all) h[p].push(...deck.splice(0, 4))
          }
          while (!h[s.t].length) next()
        })
    })
    return
  }
  v.help = 'Last player holding chips wins. Roll up to three dice.'
  act('Roll', () => {
    let dice = range(Math.min(s.points[t], 3)).map(() => rand(6))
    s.log = dice.map((x) => ['←', '→', 'Centre', '•', '•', '•'][x]).join(' ')
    dice.forEach((x) => {
      if (x < 3) s.points[t]--
      if (x < 2) s.points[(t + (x ? 1 : n - 1)) % n]++
    })
    if (s.points.filter(Boolean).length <= 1) return end('Last chips')
    do next()
    while (!s.points[s.t])
  })
}
