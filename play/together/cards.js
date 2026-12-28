const rank = (x) => x % 13,
  suit = (x) => Math.floor((x % 52) / 13),
  label = (x) =>
    ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][rank(x)] + '♣♦♥♠'[suit(x)]
const val = (x) => (rank(x) === 12 ? 1 : Math.min(10, rank(x) + 2))
const sum = (a) => a.reduce((j, k) => j + k, 0)
export function cards({
  s,
  g,
  i,
  t,
  n,
  init,
  rand,
  shuffle,
  range,
  all,
  v,
  grid,
  act,
  next,
  end,
  icons,
}) {
  const trick = [47, 48, 53].includes(g),
    meld = [51, 52, 55].includes(g)
  if (init) {
    s.deck = shuffle(
      range(g === 55 ? 104 : 52)
        .filter((x) => g !== 53 || rank(x) >= 7)
        .filter((x) => g !== 60 || rank(x) >= 4),
    )
    if (g === 58) s.deck.pop()
    let size = { 50: 7, 51: 10, 52: 7, 53: 5, 54: 6, 55: 11, 57: 5, 60: 6, 61: 6 }[g]
    s.h = all.map(() => [])
    s.pile = []
    s.shown = all.map(() => [])
    s.sel = []
    s.pass = 0
    s.trick = []
    s.bid = []
    s.total = 0
    s.books = []
    s.trump = 3
    if (size) for (let a of s.h) a.push(...s.deck.splice(0, size))
    else for (let j = 0; s.deck.length; j++) s.h[j % n].push(s.deck.pop())
    if ([50, 51, 52, 55, 61].includes(g)) s.pile.push(s.deck.pop())
    if (g === 54) {
      s.crib = []
      s.cut = s.deck.pop()
    }
    if (g === 53 || g === 60) s.trump = suit(s.deck[0])
    if (g === 58 || g === 57) clean()
    if (g === 57) for (let p of all) if (!s.h[p].length) s.h[p].push(s.deck.pop())
    if (g === 59) s.t = s.h.findIndex((a) => a.includes(18))
    if (g === 49) s.t = s.h.findIndex((a) => a.includes(1))
    if (g === 61) s.shown = all.map(() => [0, 5])
    if (g === 58) {
      if (s.h.filter((x) => x.length).length === 1) {
        s.points = s.h.map((x) => (x.length ? 0 : 1))
        end('All pairs gone')
      } else while (!s.h[s.t].length) next()
    }
    return
  }
  const { h, deck, pile, sel, shown } = s,
    a = h[t],
    top = pile.at(-1),
    other = 1 - t
  function clean() {
    s.h.forEach((hand, p) => {
      for (let r of range(13)) {
        let same = hand.filter((x) => rank(x) === r)
        let count = g === 57 ? (same.length === 4 ? 4 : 0) : same.length - (same.length % 2)
        if (count) {
          for (let x of same.slice(0, count)) hand.splice(hand.indexOf(x), 1)
          if (g === 57) s.points[p]++
        }
      }
    })
  }
  function remove(x) {
    a.splice(a.indexOf(x), 1)
  }
  function play(x, fn, w = 1) {
    act(
      label(x),
      () => {
        remove(x)
        s.log = icons[t] + ' played ' + label(x)
        fn()
      },
      -1,
      w,
    )
  }
  function empty() {
    if (!a.length) {
      end(icons[t] + ' is out!', t)
      return true
    }
  }
  function take(p = t) {
    if (deck.length) h[p].push(deck.pop())
  }
  v.note = (s.log || '') + ' • ' + all.map((p) => icons[p] + ' ×' + h[p].length).join(' ')
  if (i >= 0 && g !== 61) v.secret = h[i].map(label).join(' ')
  const full = s.rules !== 'Quick'
  if (trick) {
    if (g === 47 && full && (s.deal || 0) % 4 !== 3 && !s.passed) {
      if (init) s.offers = []
      v.help = 'Choose three cards to pass ' + ['left', 'right', 'across'][(s.deal || 0) % 4]
      a.forEach((x) =>
        act(
          (sel.includes(x) ? '✓ ' : '') + label(x),
          () => (s.sel = sel.includes(x) ? sel.filter((y) => y !== x) : [...sel, x]),
        ),
      )
      if (sel.length === 3)
        act('Pass cards', () => {
          ;(s.offers ??= [])[t] = sel
          s.sel = []
          if (!next()) {
            s.h = h.map((hand, p) =>
              hand
                .filter((x) => !s.offers[p].includes(x))
                .concat(s.offers[(p + [3, 1, 2][(s.deal || 0) % 4]) % 4]),
            )
            s.passed = true
            s.t = s.h.findIndex((hand) => hand.includes(0))
          }
        })
      return
    }
    if (full) v.note += ' • Match ' + (s.match || all.map(() => 0)).join(' / ')

    let euchre = g === 53,
      spades = g === 48
    if (spades && s.bid.length < n) {
      v.help = 'Bid your trick count. Partners sit opposite.'
      range(14).forEach((x) =>
        act(String(x), () => {
          s.bid.push(x)
          next()
        }),
      )
      return
    }
    let trump = g === 47 ? -1 : s.trump,
      kind = (x) => (euchre && rank(x) === 9 && suit(x) % 2 === trump % 2 ? trump : suit(x))
    let lead = s.trick.length ? kind(s.trick[0].x) : -1
    v.help =
      (g === 47 ? 'Avoid hearts and Q♠.' : 'Trump ' + '♣♦♥♠'[trump] + ' • Partners alternate.') +
      ' Follow suit.' +
      (spades ? ' Bids ' + s.bid.join(' / ') : '')
    grid(
      4,
      s.trick.map((o) => icons[o.p] + ' ' + label(o.x)),
    )
    for (let x of a)
      if (
        (!full ||
          lead >= 0 ||
          kind(x) !== (g === 47 ? 2 : 3) ||
          s.broken ||
          a.every((y) => kind(y) === kind(x))) &&
        (!full || g !== 47 || !a.includes(0) || x === 0) &&
        (lead < 0 || kind(x) === lead || !a.some((y) => kind(y) === lead))
      )
        play(x, () => {
          if (kind(x) === (g === 47 ? 2 : 3)) s.broken = true
          s.trick.push({ x, p: t })
          if (s.trick.length < n) {
            next()
            return
          }
          const power = ({ x }) =>
            (kind(x) === trump ? 50 : kind(x) === lead ? 25 : 0) +
            (euchre && kind(x) === trump && rank(x) === 9 ? (suit(x) === trump ? 15 : 14) : rank(x))
          let winner = s.trick.slice().sort((a, b) => power(b) - power(a))[0].p
          let pts = g === 47 ? -sum(s.trick.map(({ x }) => (x === 49 ? 13 : suit(x) === 2 ? 1 : 0))) : 1
          s.points[winner] += pts
          s.t = winner
          s.log = icons[winner] + ' took ' + s.trick.map((o) => label(o.x)).join(' ')
          s.trick = []
          if (!a.length) {
            if (g === 47 && s.points.includes(-26)) s.points = s.points.map((x) => (x ? 0 : -26))
            if (spades) {
              s.bags ??= [0, 0]
              for (let p of [0, 1]) {
                let tricks = s.points[p] + s.points[p + 2],
                  bid = s.bid[p] + s.bid[p + 2]
                let nil = [p, p + 2].reduce(
                  (a, j) => a + (s.bid[j] === 0 ? (s.points[j] === 0 ? 100 : -100) : 0),
                  0,
                )
                s.bags[p] += Math.max(0, tricks - bid)
                s.points[p] = s.points[p + 2] =
                  (tricks >= bid ? 10 * bid + tricks - bid : -10 * bid) +
                  nil -
                  (s.bags[p] >= 10 ? 100 : 0)
                s.bags[p] %= 10
              }
            }
            if (full) {
              s.match = all.map((j) => (s.match?.[j] || 0) + s.points[j])
              if (spades ? Math.max(...s.match) < 500 : Math.min(...s.match) > -100) {
                let deck = shuffle(range(52))
                s.h = all.map(() => deck.splice(0, 13))
                s.points = all.map(() => 0)
                s.deal = (s.deal || 0) + 1
                s.t = !spades && s.deal % 4 === 3 ? s.h.findIndex((a) => a.includes(0)) : s.deal % 4
                s.bid = []
                s.passed = false
                s.broken = false
                return
              }
              s.points = s.match
            }
            end('Last trick • ' + s.log)
          }
        })
    return
  }
  if (g === 49 || g === 56) {
    const strength = (x) => ((rank(x) + 12) % 13) * 4 + (g === 49 ? suit(x) : 0)
    const count = s.group || 0
    v.help =
      'Singles, pairs, triples or fours. Match group size and beat the top. 3 low, 2 high. ' +
      (top != null ? pile.slice(-count).map(label).join(' ') : 'Open')
    if (g === 49 && (!count || count === 5)) {
      v.help += ' Select five for a straight, flush, full house, four plus kicker or straight flush.'
      a.forEach((x) =>
        act(
          (sel.includes(x) ? '✓ ' : '') + label(x),
          () => (s.sel = sel.includes(x) ? sel.filter((y) => y !== x) : [...sel, x]),
          -1,
          0,
        ),
      )
      const worth = (xs) => {
        let r = xs.map((x) => Math.floor(strength(x) / 4)).sort((a, b) => a - b),
          counts = r.map((x) => r.filter((y) => x === y).length),
          run = r.every((x, j) => x === r[0] + j),
          flush = xs.every((x) => suit(x) === suit(xs[0]))
        let kind =
          run && flush
            ? 5
            : counts.includes(4)
              ? 4
              : counts.includes(3) && counts.includes(2)
                ? 3
                : flush
                  ? 2
                  : run
                    ? 1
                    : 0
        return kind
          ? kind * 100 +
              (kind === 3 || kind === 4 ? r[counts.indexOf(kind)] * 4 : Math.max(...xs.map(strength)))
          : 0
      }
      if (
        sel.length === 5 &&
        (h.flat().length !== 52 || sel.includes(1)) &&
        worth(sel) > (count ? worth(pile.slice(-5)) : 0)
      )
        act(
          'Play five',
          () => {
            sel.forEach(remove)
            pile.push(...sel)
            s.group = 5
            s.sel = []
            s.pass = 0
            if (!empty()) next()
          },
          -1,
          255,
        )
    }
    for (let r of new Set(a.map(rank))) {
      const set = a.filter((x) => rank(x) === r).sort((a, b) => strength(a) - strength(b))
      for (let x of set)
        for (let k = 1; k <= set.indexOf(x) + 1; k++) {
          if (count && (count !== k || strength(x) <= strength(top))) continue
          const group = [...set.slice(0, k - 1), x]
          if (g === 49 && h.flat().length === 52 && !group.includes(1)) continue
          act(
            group.map(label).join(' '),
            () => {
              group.forEach(remove)
              pile.push(...group)
              s.sel = []
              s.group = k
              s.pass = 0
              s.log = icons[t] + ' • ' + group.map(label).join(' ')
              if (!empty()) next()
            },
            -1,
            k * 60 - strength(x),
          )
        }
    }
    if (top != null)
      act(
        'Pass',
        () => {
          s.sel = []
          if (++s.pass === n - 1) {
            s.pile = []
            s.group = 0
            s.pass = 0
          }
          next()
        },
        -1,
        0,
      )
    return
  }
  if (g === 50) {
    v.help = 'Match ' + label(top) + ' • ' + '♣♦♥♠'[s.wild ?? suit(top)] + ' or play an eight.'
    if (s.phase) {
      range(4).forEach((j) =>
        act('♣♦♥♠'[j], () => {
          s.wild = j
          s.phase = 0
          next()
        }),
      )
      return
    }
    let count = 0
    for (let x of a)
      if (
        rank(x) === 6 ||
        suit(x) === (s.wild ?? suit(top)) ||
        (s.wild == null && rank(x) === rank(top))
      ) {
        count++
        play(x, () => {
          pile.push(x)
          s.wild = null
          if (empty()) return
          if (rank(x) === 6) s.phase = 1
          else next()
        })
      }
    if (!count)
      act('Draw and pass', () => {
        if (!deck.length && pile.length > 1) s.deck = shuffle(pile.splice(0, pile.length - 1))
        if (s.deck.length) a.push(s.deck.pop())
        else if (++s.pass >= n) end('Blocked')
        next()
      })
    return
  }
  if (meld) {
    v.help =
      (s.phase ? 'Select a set or run of three or more. Discard one to finish.' : 'Draw a card.') +
      (g === 55 ? ' Twos wild • seven earns a bonus.' : '')
    grid(3, s.books)
    if (!s.phase) {
      if (deck.length)
        act('Draw stock', () => {
          take()
          s.phase = 1
        })
      if (g === 52)
        pile.slice(0, -1).forEach((x, j) =>
          act('Take stack from ' + label(x), () => {
            a.push(...pile.splice(j))
            s.phase = 1
          }),
        )
      act('Take ' + label(top), () => {
        a.push(pile.pop())
        s.phase = 1
      })
      return
    }
    for (let x of a)
      act(
        (sel.includes(x) ? '✓ ' : '') + label(x),
        () => (s.sel = sel.includes(x) ? sel.filter((y) => y !== x) : [...sel, x].sort((a, b) => a - b)),
      )
    if (g === 51 && sel.length === 1 && valueLeft(a, sel) <= 10)
      act(valueLeft(a, sel) ? 'Knock' : 'Gin', () => {
        let rest = valueLeft(a, sel),
          them = sum(h[other].map(val)),
          win = rest === 0 || rest < them ? t : other
        s.points[win] += Math.abs(them - rest) + (rest === 0 || win !== t ? 25 : 0)
        end('Deadwood ' + rest + ' / ' + them)
      })
    function valueLeft(hand, drop) {
      return sum(hand.filter((x) => !drop.includes(x)).map(val))
    }
    if (sel.length === 1)
      act('Discard', () => {
        pile.push(sel[0])
        remove(sel[0])
        s.sel = []
        s.phase = 0
        if (!empty() && !deck.length) {
          s.points = h.map((hand, j) => s.points[j] - sum(hand.map(val)))
          end('Stock empty')
        }
        next()
      })
    if (
      sel.length >= 3 &&
      ((g === 55 &&
        sel.filter((x) => rank(x) !== 0).length >= 2 &&
        sel.filter((x) => rank(x) === 0).length <= 3 &&
        new Set(sel.filter((x) => rank(x) !== 0).map(rank)).size === 1) ||
        sel.every((x) => rank(x) === rank(sel[0])) ||
        (g !== 55 && sel.every((x, j) => suit(x) === suit(sel[0]) && x === sel[0] + j)))
    )
      act('Meld', () => {
        sel.forEach(remove)
        s.books.push(sel.map(label).join(' '))
        let gain = sum(sel.map(val)) + (sel.length >= 7 ? 100 : 0)
        s.points[t] += gain
        if (g === 55 && n === 4) s.points[(t + 2) % 4] += gain
        s.sel = []
        empty()
      })
    return
  }
  if (g === 54) {
    v.note = 'Pegboard • ' + s.points.join(' / ') + (full ? ' • first to 121' : '')
    if (s.crib.length < 4) {
      v.help = 'Choose two discards for ' + icons[s.dealer ?? 1] + '’s crib.'
      for (let x of a)
        act(label(x), () => {
          remove(x)
          s.crib.push(x)
          if (a.length === 4) next()
          if (s.crib.length === 4) s.saved = [...h.map((cards) => cards.slice()), s.crib]
        })
      return
    }
    v.help = 'Cut ' + label(s.cut) + ' • Peg to 31 • pairs and totals of 15 or 31 score two. ' + s.total
    grid(5, pile.map(label))
    let possible = a.filter((x) => s.total + val(x) <= 31)
    if (!possible.length)
      act('Go', () => {
        if (!h[other].some((x) => s.total + val(x) <= 31)) {
          s.points[s.last]++
          s.total = 0
          s.pile = []
        }
        next()
      })
    for (let x of possible)
      play(x, () => {
        s.total += val(x)
        if ([15, 31].includes(s.total)) s.points[t] += 2
        if (rank(top) === rank(x)) s.points[t] += 2
        pile.push(x)
        s.last = t
        if (s.total === 31) {
          s.pile = []
          s.total = 0
        }
        if (!a.length && !h[other].length) {
          if (s.total) s.points[t]++
          let totals = s.saved.map((cards, j) => countHand(cards, s.cut, j === 2))
          s.points[0] += totals[0]
          s.points[1] += totals[1]
          s.points[s.dealer ?? 1] += totals[2]
          if (full && Math.max(...s.points) < 121) {
            s.deck = shuffle(range(52))
            s.h = all.map(() => s.deck.splice(0, 6))
            s.cut = s.deck.pop()
            s.crib = []
            s.pile = []
            s.total = 0
            s.dealer = 1 - (s.dealer ?? 1)
            s.t = s.dealer
            return
          }
          end('Hands ' + totals.slice(0, 2).join(' / ') + ' • Crib ' + totals[2])
        }
        next()
      })
    return
  }
  if (g === 57) {
    v.help = 'Ask for a rank you hold. Collect four of a kind.'
    for (let p of all.filter((j) => j !== t && h[j].length))
      for (let r of new Set(a.map(rank)))
        act(icons[p] + ' • ' + label(r).slice(0, -1), () => {
          let got = h[p].filter((x) => rank(x) === r)
          a.push(...got)
          h[p] = h[p].filter((x) => rank(x) !== r)
          if (!got.length) take()
          clean()
          for (let j of all) if (!h[j].length && deck.length) take(j)
          clean()
          if (!got.length) next()
          if (!deck.length && h.filter((x) => x.length).length < 2) {
            end('All books collected')
            return
          }
          while (!h[s.t].length) {
            if (deck.length) {
              take(s.t)
              break
            }
            next()
          }
        })
    return
  }
  if (g === 58) {
    v.help = 'Draw a hidden card. Pairs disappear. Avoid the last card.'
    let p = (t + 1) % n
    while (!h[p].length) p = (p + 1) % n
    h[p].forEach((_, j) =>
      act('Back ' + (j + 1), () => {
        a.push(h[p].splice(j, 1)[0])
        clean()
        if (h.filter((x) => x.length).length === 1) {
          s.points = h.map((x) => (x.length ? 0 : 1))
          return end('Odd card • ' + label(h.flat()[0]))
        }
        do next()
        while (!h[s.t].length)
      }),
    )
    return
  }
  if (g === 59) {
    v.help = 'Open with 7♦. Extend a suit or start another seven.'
    grid(
      4,
      range(4).map(
        (j) =>
          pile
            .filter((x) => suit(x) === j)
            .sort((a, b) => a - b)
            .map(label)
            .join(' ') || '♣♦♥♠'[j],
      ),
    )
    let legal = a.filter((x) =>
      !pile.length
        ? x === 18
        : rank(x) === 5 || pile.some((y) => suit(x) === suit(y) && Math.abs(x - y) === 1),
    )
    legal.forEach((x) =>
      play(x, () => {
        pile.push(x)
        if (!empty()) next()
      }),
    )
    if (!legal.length) act('Pass', () => next())
    return
  }
  if (g === 60) {
    v.help =
      'Trump ' +
      '♣♦♥♠'[s.trump] +
      (pile.length ? ' • Beat ' + label(top) + ' or pick up.' : ' • Attack with one card.')
    for (let x of a)
      if (
        !pile.length ||
        (suit(x) === suit(top) && x > top) ||
        (suit(x) !== suit(top) && suit(x) === s.trump)
      )
        play(x, () => {
          if (!pile.length) {
            pile.push(x)
            next()
            return
          }
          s.pile = []
          for (let p of [other, t]) while (deck.length && h[p].length < 6) take(p)
          if (!h[other].length) end('Attacker out', other)
          else empty()
        })
    if (pile.length)
      act(
        'Take',
        () => {
          a.push(pile.pop())
          if (deck.length) take(other)
          if (!h[other].length) end('Attacker out', other)
          next()
        },
        -1,
        0,
      )
    return
  }
  v.help =
    'Lowest total wins. Kings zero, pairs in a column cancel. ' +
    (s.draw != null ? 'Swap ' + label(s.draw) + ' for a card.' : 'Draw or take ' + label(top))
  grid(
    3,
    h.flatMap((hand, p) => hand.map((x, j) => icons[p] + (shown[p].includes(j) ? label(x) : ' ▧'))),
  )
  if (s.draw == null) {
    if (deck.length) act('Draw', () => (s.draw = deck.pop()))
    act('Take ' + label(top), () => (s.draw = pile.pop()))
    return
  }
  a.forEach((x, j) => {
    if (!shown[t].includes(j))
      act(
        'Swap',
        () => {
          pile.push(x)
          a[j] = s.draw
          s.draw = null
          shown[t].push(j)
          if (shown.every((z) => z.length === 6)) {
            s.points = h.map(
              (hand) =>
                -sum(
                  hand.map((x, k) =>
                    rank(x) === 11 || rank(x) === rank(hand[(k + 3) % 6]) ? 0 : val(x),
                  ),
                ),
            )
            end('Final hands • ' + h.map((hand) => hand.map(label).join(' ')).join(' / '))
          }
          next()
        },
        6 * t + j,
      )
  })
}

function countHand(cards, cut, crib) {
  const hand = [...cards, cut]
  let points = cards.some((x) => rank(x) === 9 && suit(x) === suit(cut)) ? 1 : 0
  if (cards.every((x) => suit(x) === suit(cards[0])))
    points += suit(cut) === suit(cards[0]) ? 5 : crib ? 0 : 4
  let longest = 0,
    runs = 0
  for (let bits = 1; bits < 32; bits++) {
    let subset = hand.filter((_, j) => bits & (1 << j)),
      k = subset.length
    if (sum(subset.map(val)) === 15) points += 2
    if (k === 2 && rank(subset[0]) === rank(subset[1])) points += 2
    let values = subset.map((x) => (rank(x) + 1) % 13).sort((a, b) => a - b)
    if (k >= 3 && k >= longest && values.every((x, j) => x === values[0] + j)) {
      if (k > longest) {
        longest = k
        runs = 0
      }
      runs++
    }
  }
  return points + runs * longest
}
