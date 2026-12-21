const assert = require('node:assert/strict')
require('./rules.js')
for (const [key, pack] of Object.entries(boards)) {
  assert.equal(pack.length, 24)
  assert.equal(new Set(pack.map((p) => p.board.join())).size, 24)
  let save = Solo.blank()
  for (const [level, p] of pack.entries()) {
    save = { ...save, level }
    if (key === 'marble-sweep') {
      assert.ok(p.board.every((x) => x >= 1 && x <= 3))
      const copy = p.board.slice()
      const cleared = Solo.sweep(p.board, p.n, p.moves[0])
      assert.deepEqual(p.board, copy)
      assert.ok(cleared.filter((x) => !x).length >= 2)
      for (let i = p.n; i < cleared.length; i++) if (cleared[i - p.n]) assert.ok(cleared[i])
    }
    if (key === 'number-trail') {
      const path = [p.board.indexOf(1), ...p.moves]
      assert.equal(new Set(path).size, p.n * p.n)
      path.forEach((i, j) => {
        if (p.board[i]) assert.equal(p.board[i], j + 1)
        if (j) {
          const prior = path[j - 1]
          assert.equal(
            Math.abs((i % p.n) - (prior % p.n)) + Math.abs(Math.floor(i / p.n) - Math.floor(prior / p.n)),
            1,
          )
        }
      })
    }
    if (key === 'queens-garden') {
      let solutions = 0
      function search(cols) {
        const r = cols.length
        if (r === p.n) {
          solutions++
          return
        }
        for (let c = 0; c < p.n; c++)
          if (p.board[r * p.n + c] === 0 && cols.every((x, j) => c !== x && Math.abs(c - x) !== r - j))
            search([...cols, c])
      }
      search([])
      assert.equal(solutions, 1)
    }
    const at = () => Solo.view(key, pack, save, true)
    assert.equal(at().done, false)
    assert.throws(() => Solo.position(key, p, [-1]))
    let state = at()
    for (let m = 0; !state.done; m++) {
      assert.ok(m < 100)
      const i = state.hint
      assert.ok(state.targets.includes(i))
      const next = state.change(state.tap(i))
      const after = Solo.view(key, pack, next, false)
      if (key === 'marble-sweep') {
        assert.equal(state.highlights.length, after.progress - state.progress)
        for (const target of state.highlights) {
          const alternate = state.change(state.tap(target))
          assert.deepEqual(Solo.view(key, pack, alternate, false).board, after.board)
        }
        assert.deepEqual(after.highlights, [])
      } else assert.deepEqual(state.highlights, [i])
      assert.deepEqual(Solo.restore(key, pack, JSON.stringify(next)).plays[level], next.plays[level])
      if (key === 'peg-solitaire' && m % 2 === 0) assert.deepEqual(after.tap(i), state.steps)
      if (key === 'knights-tour') {
        const old = state.board.indexOf(Math.max(...state.board))
        assert.equal(((i % p.n) - (old % p.n)) ** 2 + (Math.floor(i / p.n) - Math.floor(old / p.n)) ** 2, 5)
      }
      if (key === 'lantern-flip')
        assert.equal(
          after.board.filter((v, j) => state.board[j] !== v).length,
          1 +
            Number(i % p.n > 0) +
            Number(i % p.n < p.n - 1) +
            Number(i >= p.n) +
            Number(i < p.n * (p.n - 1)),
        )
      save = next
      state = at()
    }
    assert.equal(state.progress, state.total)
    assert.equal(save.cleared.length, level + 1)
    assert.equal(Solo.position(key, p, state.undo).done, false)
    assert.deepEqual(state.tap(0), state.steps)
    if (key === 'peg-solitaire') assert.equal(state.board.filter((x) => x === 1).length, 1)
  }
  assert.equal(Solo.view(key, pack, save, false).next(1).level, 0)
  assert.deepEqual(Solo.restore(key, pack, '{'), Solo.blank())
  assert.deepEqual(
    Solo.restore(key, pack, JSON.stringify({ level: 0, plays: [[-1]], cleared: [-3] })).plays[0],
    [],
  )
  console.log(key, '24 unique boards solved, saved and undone')
}
