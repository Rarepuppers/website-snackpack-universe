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
assert.equal(new Set(ids).size, 127)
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
