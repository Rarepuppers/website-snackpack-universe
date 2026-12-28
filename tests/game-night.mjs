import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { limits, ids, art, names } from '../play/together/catalog.js'
import { room, snapshot, update, active } from '../play/together/room.js'
import { run, start } from '../play/together/engine.js'
const html = readFileSync('play/index.html', 'utf8')
for (const [g, id] of ids.entries()) {
  assert(existsSync('.' + art[g]), id)
  if (g < 27) {
    assert(html.includes('./together/' + id + '/'))
    assert(readFileSync('play/together/' + id + '/index.html', 'utf8').includes(names[g]))
  }
  let n = Math.max(2, limits(g)[0]),
    s = start(g, n, 421)
  for (let k = 0; k < 660 && !s.done; k++) {
    const i = s.t,
      v = run(s, i),
      watch = run(s, -1)
    assert.equal(watch.actions.length, 0, id)
    assert(!watch.secret, id)
    let a = v.actions
      .filter((a) => !['Undo', 'Stroke'].includes(a.label))
      .sort((x, y) => y.weight - x.weight)[0]
    assert(a, id + ' no actions ' + k)
    let arg = '123'
    if (g === 3) a = v.actions.at(-1)
    if (g === 13) arg = s.letters[0] + 'a'
    if (g === 14) {
      s.deadline = 1
      run(s, i, 'timeout')
      continue
    }
    if (g === 25) a = v.actions[s.case[s.picks.length]]
    if (g === 26) arg = [365, 60]
    if (g === 34 || [51, 52, 55].includes(g))
      a = v.actions.find((x) => /^(Draw|Discard)/.test(x.label)) || a
    if (g === 19 || g === 35) a = v.actions.at(-1)
    if (g === 28 && k >= 12) break
    if ([29, 44, 20, 37, 60].includes(g) && k >= 110) break
    if (!run(s, i, a.id, arg).changed) throw Error(id)
  }
  if (!s.done) console.log('Partial sequence', id)
  if (g >= 15 && g <= 18) assert.deepEqual(start(g, 1, '2026-12-28'), start(g, 1, '2026-12-28'))
}
const r = room(27, 3)
assert(!update(r, 1, { type: 'start' }))
assert(update(r, 0, { type: 'rotate' }, true))
for (let k = 0; k < 3; k++) {
  assert(update(r, 0, { type: 'start' }, true))
  assert.equal(r.pair.length, 2)
  for (let j = 0; j < 7; j++) {
    let p = active(r),
      v = snapshot(r, p, p === 0)
    let m = { type: 'play', rev: r.rev, action: v.game.actions[j % 2].id }
    assert(!update(r, (p + 1) % 3, m))
    assert(update(r, p, m))
    assert(!update(r, p, m))
  }
  assert(r.game.done)
}
assert.equal(r.history.length, 3)
console.log(
  ids.length + ' games, private views, daily seeds, stale actions and three-pair rotation passed',
)

import { cast, portrait, daily, newGame } from '../play/together/catalog.js'
assert.equal(new Set(ids).size, 130)
assert.equal(cast.length, 24)
cast.forEach((_, j) => assert(existsSync('.' + portrait(j))))
ids.forEach((id, g) => {
  if (newGame(g)) assert(html.includes('./together/' + id + '/'), id)
  if (!daily(g)) return
  const local = room(g)
  assert(update(local, 0, { type: 'start', daily: '2026-12-28' }, true, true), id)
  assert.equal(local.day, '2026-12-28')
  assert(snapshot(local, 0, true).game.actions.length, id)
})
const locked = room(62, 2)
assert(update(locked, 0, { type: 'locked' }, true))
assert(!update(locked, 0, { type: 'joinSeat' }, true))
assert(update(locked, 1, { type: 'ready' }))
assert(update(locked, 0, { type: 'start' }, true))
assert(update(locked, 0, { type: 'pause' }, true))
assert(!update(locked, 0, { type: 'play', action: '0', rev: locked.rev }))
assert(update(locked, 0, { type: 'pause' }, true))
for (let round = 0; round < 6; round++) {
  assert(update(locked, active(locked), { type: 'play', action: '0', rev: locked.rev }))
  const rev = locked.rev
  for (const i of [1, 0])
    assert(update(locked, i, { type: 'play', action: '0', rev, round: locked.round }))
}
assert(locked.game.done)
for (let g = 97; g <= 111; g++) {
  const trial = room(g)
  assert(update(trial, 0, { type: 'start', race: '1234' }, true, true))
  assert.deepEqual(trial.game, start(g, 1, '1234'))
}
const tiles = start(34, 2, 123, 60, 'Classic')
tiles.racks[0] = [9, 10, 104]
for (const name of ['🔴10', '🔴11', '🃏', 'Lay meld', 'Finish turn']) {
  const action = run(tiles, 0).actions.find((x) => x.label === name)
  assert(action, name)
  run(tiles, 0, action.id)
}
assert(tiles.done)

// A non-pass auction must leave enough cards for every trick, including after the kitty.
for (const g of [77, 78, 87]) {
  const game = start(g, 4, 417)
  const play = (label) => {
    const a = run(game, game.t).actions.find((x) => !label || x.label === label)
    assert(a, label)
    run(game, game.t, a.id)
  }
  if (g === 87) {
    for (let i = 0; i < 4; i++) play('Bid 2')
  } else {
    play(g === 77 ? '1♣' : '6♣')
    for (let i = 0; i < 3; i++) play('Pass')
    if (g === 78) {
      assert.equal(game.h[game.t].length, 13)
      for (let i = 0; i < 3; i++) play(run(game, game.t).actions[i].label)
      play('Bury')
    }
  }
  for (let i = 0; i < (g === 78 ? 40 : 52); i++) play()
  assert(game.done)
  assert(game.h.every((hand) => !hand.length))
}
const pusoy = start(83, 2, 411)
pusoy.h[0] = [0, 13, 26, ...pusoy.h[0].filter((x) => x % 13).slice(0, 10)]
for (let i = 0; i < 3; i++) run(pusoy, 0, String(i))
run(pusoy, 0, run(pusoy, 0).actions.at(-1).id)
assert(!run(pusoy, -1).help.includes('A♣'))

// Exercise a full solution for each race mode.
import { words } from '../play/together/words.js'
for (let g = 97; g <= 111; g++) {
  for (let k = 0; k < 10; k++) {
    let s = start(g, 1, 'race' + k),
      r = s.runners[0]
    function move(f, arg) {
      if (s.done) return
      const v = run(s, 0)
      const a = v.actions.find((x) =>
        typeof f === 'number' ? x.cell === f : typeof f === 'function' ? f(x) : x.label === f,
      )
      if (!a) throw Error(g + ' ' + f + ' ' + JSON.stringify(v.actions.slice(-3)))
      run(s, 0, a.id, arg)
    }
    if ([97, 98, 102, 110].includes(g))
      for (let j of s.blanks) {
        move((a) => a.label.endsWith(String(s.sol[j])))
        move(j)
      }
    if (g === 99) for (let j = 0; j < 25; j++) if (!s.mines.includes(j)) move(j)
    if (g === 100)
      for (let j = 0; j < 1400 && !s.done; j++)
        move(['←', '↓', '→', '↓', '←', '↓', '→', '↑'][j % 8])
    if (g === 101)
      s.picture.forEach((x, j) => {
        if (x) move(j)
      })
    if ([103, 104].includes(g))
      for (let j = 0; j < 16; j++) {
        move(j)
        if (j % 4 === 3) move('Submit')
      }
    if (g === 105)
      for (let w of words) {
        if (w.length >= 3 && w.includes(s.seven[0]) && [...w].every((x) => s.seven.includes(x))) {
          for (let x of w) move(s.seven.indexOf(x))
          move('Submit')
          if (s.done) break
        }
      }
    if (g === 106)
      for (let group of s.groups) {
        for (let word of group) move(s.tiles.indexOf(word))
        move('Submit')
      }
    if (g === 107) for (let w of s.square) move((a) => a.kind === 'text', w)
    if (g === 108) for (let j of s.path.slice(1)) move(j)
    if (g === 109) for (let j = 0; j < 20; j++) move(j)
    if (g === 111) {
      move('×')
      move(0)
      move(1)
      move('+')
      move(0)
      move(1)
      move(0)
      move(1)
    }
    assert(s.done, ids[g] + ' seed ' + k)
  }
}

console.log('150 puzzle trial solutions passed')

for (let seed = 1; seed < 21; seed++) {
  const s = start(128, 2, seed)
  while (!s.done) {
    const v = run(s, s.t),
      action = v.actions[(seed + s.moves) % v.actions.length]
    assert(action)
    run(s, s.t, action.id)
    assert.equal(
      [...s.points, ...s.pits].reduce((a, b) => a + b),
      48,
    )
  }
  const timeline = start(129, 4, seed)
  while (!timeline.done) {
    const pos = timeline.line.filter((e) => e[0] < timeline.queue[0][0]).length
    run(timeline, timeline.t, String(pos))
  }
  assert.deepEqual(timeline.points, [6, 6, 6, 6])
}
const hand = start(127, 4, 5)
assert.equal(hand.deck.length, 182)
assert(!run(hand, -1).secret)
const step = (label) => {
  const action = run(hand, hand.t).actions.find((x) => x.label === label)
  assert(action, label)
  run(hand, hand.t, action.id)
}
hand.phase = 1
hand.hand[0] = [2, 15, 28]
for (const label of ['3♣', '3♦', '3♥']) step(label)
step('Meld 3♣ 3♦ 3♥')
assert.equal(hand.hand[0].length, 11)
assert.equal(hand.foot[0].length, 0)
hand.hand[0] = [11]
hand.foot[2] = []
hand.melds[0] = { 2: [2, 15, 28, 41, 56, 69, 82], 3: [3, 16, 29, 42, 57, 70, 52] }
step('Q♣')
step('Discard')
assert(hand.done)
assert.equal(hand.points[0], hand.points[2])
console.log('Oware conservation, timeline team finishes and partnership foot transfer passed')

for (const g of [33, 35]) {
  const s = start(g, 2, 42, 60, 'Classic')
  const action = run(s, 0).actions.find((a) => a.cell >= 0)
  run(s, 0, action.id)
  for (const seat of [1, -1]) {
    const view = run(s, seat)
    assert.equal(view.lastCell, undefined)
    assert(!view.grid?.cells.some((c) => c.label === '◎'))
  }
}

// Phase 9. Play representative complete matches, not only opening snapshots.
{
  const play = (s, label) => {
    const action = run(s, s.t).actions.find((x) => x.label === label)
    assert(action, 'Missing ' + label)
    assert(run(s, s.t, action.id).changed)
  }
  const chess = start(28, 2, 8)
  for (const move of ['f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'Qh4#']) play(chess, move)
  assert.equal(chess.done, 'Checkmate')
  const draw = start(28, 2, 9)
  for (let i = 0; i < 2; i++)
    for (const move of ['g1', 'Nf3', 'g8', 'Nf6', 'f3', 'Ng1', 'f6', 'Ng8']) play(draw, move)
  assert.equal(draw.done, 'Draw')
  const b = start(37, 2, 1)
  b.b.fill(0)
  b.b[22] = 1
  b.b[23] = 1
  b.d = [6, 5]
  assert.equal(run(b, 0).actions.length, 2)
  assert(run(b, 0).actions.every((a) => a.label.startsWith('23 → Home')))
  b.b[23] = 0
  assert.deepEqual(
    run(b, 0).actions.map((a) => a.label),
    ['23 → Home · ⚅'],
  )
  b.bar[0] = 1
  b.d = [1, 2]
  b.b[0] = -2
  b.b[1] = -2
  assert.equal(run(b, 0).actions[0].label, 'Pass')
  for (const g of [33, 37, 51, 54, 112, 117]) {
    const s = start(g, 2, 178)
    for (let k = 0; k < 1000 && !s.done; k++) {
      const a = run(s, s.t).actions
      let move =
        a.find((x) => x.label === 'Roll') ||
        a.find((x) => x.label === 'Draw stock') ||
        a.find((x) => x.label === 'Discard') ||
        a.find((x) => x.label === 'Pass' && g === 112 && k > 30) ||
        a.find((x) => !x.label.startsWith('Double')) ||
        a[0]
      assert(move, 'Missing move for ' + g)
      assert(!run(s, -1).secret)
      run(s, s.t, move.id)
    }
    assert(s.done, 'Unfinished ' + g)
  }
  console.log('Checkmate, repetition, mandatory dice and six complete Anytime engines passed')
}
