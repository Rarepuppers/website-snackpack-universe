import test from 'node:test'
import assert from 'node:assert/strict'
import { Pitch } from './worker.mjs'
import { match, step } from '../../play/kickabout/engine.mjs'
test('only one hidden shot per seat, including sudden death', () => {
  const room = new Pitch(),
    seen = []
  room.game = 'penalty-shootout'
  room.broadcast = (m) => seen.push(m)
  for (let i = 0; i < 12; i++) {
    room.next = 0
    room.receive(0, { pick: 'invalid' })
    room.receive(0, { pick: 'L' })
    room.receive(0, { pick: 'R' })
    assert.equal(seen.length, i)
    room.receive(1, { pick: i === 10 ? 'R' : 'L' })
    assert.equal(seen.at(-1).done, i === 11)
  }
  assert.deepEqual(room.goals, [1, 0])
})
test('friendly rejects invalid axes, duplicate and negative results', () => {
  const room = new Pitch()
  room.game = 'kickabout'
  room.receive(0, { input: { x: 2, y: 0 } })
  assert.deepEqual(room.controls[0], {})
  room.game = 'keepy-uppy'
  room.receive(1, { score: -1 })
  room.receive(0, { score: 12 })
  room.receive(0, { score: 20 })
  assert.deepEqual(room.scores, [12, null])
})
test('deterministic match goes through extra time and shootout', () => {
  const s = match(1, 'local')
  for (let i = 0; i < 800; i++) step(s)
  assert.ok(s.pk)
  for (let i = 0; i < 6; i++) {
    step(s, [
      { shoot: true, y: 1 },
      { shoot: true, y: i % 2 ? 1 : -1 },
    ])
    for (let j = 0; j < 40; j++) step(s)
  }
  assert.equal(s.winner, 0)
  assert.equal(s.done, true)
})
test('shoot, score, restart, training and both flanks', () => {
  for (let t = 0; t < 2; t++) {
    const s = match(90, 'local')
    s.ball.owner = t * 5 + 4
    s.ball.x = t ? 30 : 770
    s.ball.y = 185
    s.players[s.ball.owner].x = s.ball.x
    s.players[s.ball.owner].y = 185
    step(s, [
      { shoot: true, y: -1 },
      { shoot: true, y: -1 },
    ])
    for (let j = 0; j < 10; j++) step(s)
    assert.equal(s.score[t], 1)
    for (let j = 0; j < 70; j++) step(s)
    assert.equal(s.ball.owner, 4 + 5 * (1 - t))
  }
  const s = match(1, 'training')
  for (let j = 0; j < 100; j++) step(s)
  assert.equal(s.ticks, 50)
})
