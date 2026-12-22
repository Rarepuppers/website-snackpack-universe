const assert = require('node:assert/strict')
require('./rules.js')
for (const [key, pack] of Object.entries(boards)) {
  assert.equal(pack.length, 24)
  assert.equal(new Set(pack.map((p) => p.board.join())).size, 24)
  let save = Solo.blank()
  for (const [level, p] of pack.entries()) {
    save = { ...save, level }
    if (key === 'dice-jump' || key === 'rook-sweep') {
      const dice = key === 'dice-jump'
      let from = dice ? 0 : p.board.indexOf(2)
      const remaining = new Set(p.board.flatMap((v, i) => v === 1 ? [i] : []))
      assert.equal(new Set([from, ...p.moves]).size, p.moves.length + 1)
      for (const to of p.moves) {
        const dx = to % p.n - from % p.n, dy = Math.floor(to / p.n) - Math.floor(from / p.n)
        assert.ok((dx === 0) !== (dy === 0))
        if (dice) assert.equal(Math.abs(dx + dy), p.board[from])
        else {
          assert.ok(remaining.delete(to))
          const step = Math.sign(dx) || Math.sign(dy) * p.n
          for (let j = from + step; j !== to; j += step) assert.ok(!remaining.has(j))
        }
        from = to
      }
      if (dice) assert.equal(p.board[from], 7)
      else assert.equal(remaining.size, 0)
    }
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
      if (key === 'crate-tilt' || key === 'knight-swap') {
        const plain = Solo.view(key, pack, save, false)
        state.board.forEach((v, j) => {
          const landing = key === 'knight-swap'
            ? v > 0 && v % 10 === 0
            : v !== after.board[j] && [2, 4].includes(after.board[j])
          assert.equal(state.cell(j).bg !== plain.cell(j).bg, landing)
          if (landing) assert.match(state.cell(j).label, /landing square|crate destination/)
        })
      }
      if (key === 'treasure-map' && m === 0) {
        const wrong = state.targets.find(j => !p.moves.includes(j))
        const recovery = Solo.view(key, pack, state.change(state.tap(wrong)), true)
        assert.equal(recovery.hint, wrong)
        assert.match(recovery.status, /^Remove flag at row/)
        assert.deepEqual(recovery.change(recovery.tap(wrong)).cleared, save.cleared)
      }
      if (key === 'disc-sweep') {
        // A hint should mark precisely the white discs changed by the move.
        const off = Solo.view(key, pack, save, false)
        state.board.forEach((v, j) => {
          const flips = v === 2 && after.board[j] === 1
          assert.equal(state.cell(j).label.includes('will flip'), flips)
          assert.equal(state.cell(j).bg !== off.cell(j).bg, flips)
          assert.ok(!off.cell(j).label.includes('will flip'))
        })
      }
      if (key === 'dice-tens' && after.metric.includes(' = ')) {
        const [chain, sum] = after.metric.split(' = ')
        assert.equal(chain.split(' + ').map(Number).reduce((a, b) => a + b, 0), Number(sum))
        assert.equal(after.status, (10 - Number(sum)) + ' more to reach 10.')
      }
      if (key === 'color-flood') {
        assert.ok(after.progress > state.progress)
        assert.equal(after.board[0], state.board[i])
        assert.ok(after.moves <= p.moves.length)
        if (after.done) assert.equal(new Set(after.board).size, 1)
      }
      if (key === 'marble-sweep') {
        assert.equal(state.highlights.length, after.progress - state.progress)
        for (const target of state.highlights) {
          const alternate = state.change(state.tap(target))
          assert.deepEqual(Solo.view(key, pack, alternate, false).board, after.board)
        }
        assert.deepEqual(after.highlights, [])
      } else if (key === 'color-flood') {
        assert.deepEqual(state.highlights, state.targets.filter(t => state.board[t] === state.board[i]))
        for (const t of state.highlights) assert.deepEqual(Solo.view(key, pack, state.change(state.tap(t)), false).board, after.board)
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
  assert.equal(Solo.view(key, pack, save, false).nextPuzzle().level, 0)
  const skipped = Solo.view(key, pack, { ...save, cleared: [23, 0, 1] }, false)
  assert.equal(skipped.nextPuzzle().level, 2)
  assert.equal(skipped.next(1).level, 0)
  assert.deepEqual(Solo.restore(key, pack, '{'), Solo.blank())
  assert.deepEqual(
    Solo.restore(key, pack, JSON.stringify({ level: 0, plays: [[-1]], cleared: [-3] })).plays[0],
    [],
  )
  console.log(key, '24 unique boards solved, saved and undone')
}

// Try a different first move. A suggested recovery must lead to a win
// without revisiting a square or undoing the player's choice.
for (const key of ['dice-jump', 'rook-sweep']) {
  const pack = boards[key]
  let recovered = 0, stranded = 0
  pack.forEach((p, level) => {
    const start = Solo.view(key, pack, { ...Solo.blank(), level }, true)
    for (const first of start.targets.filter(i => i !== start.hint)) {
      let s = Solo.view(key, pack, start.change([first]), true)
      if (s.hint == null && !s.done) {
        stranded++
        assert.match(s.status, /Undo/)
        continue
      }
      while (!s.done) {
        assert.ok(s.moves < p.n * p.n && s.targets.includes(s.hint))
        s = Solo.view(key, pack, s.change(s.tap(s.hint)), true)
      }
      recovered++
    }
  })
  assert.ok(recovered && stranded)
  console.log(key, recovered, 'alternate wins and', stranded, 'dead ends')
}

// Check the new boards against geometry independent of the hint routines.
for (const p of boards['ice-glide']) {
  const { n, board, moves } = p
  let from = board.indexOf(2)
  for (const to of moves) {
    const dx = to % n - from % n, dy = Math.floor(to/n) - Math.floor(from/n)
    assert.ok((dx === 0) !== (dy === 0))
    const d = Math.sign(dx) || n * Math.sign(dy)
    for (let i = from+d; i !== to; i += d) assert.ok([0,2].includes(board[i]))
    assert.notEqual(board[to],1)
    const edge = dx ? to % n === (dx > 0 ? n-1 : 0) : board[to+d] == null
    assert.ok(board[to] === 3 || edge || board[to+d] === 1)
    from = to
  }
  assert.equal(board[from],3)
}
for (const p of boards['pearl-pairs']) {
  const board = p.board.slice()
  const selected = Solo.position('pearl-pairs',p,[p.moves[0]])
  assert.deepEqual(selected.tap(p.moves[0]),[])
  assert.equal(selected.moves,0)
  for (let i=0; i<p.moves.length; i+=2) {
    const a=p.moves[i], b=p.moves[i+1]
    assert.ok(a !== b && board[a] && board[a] === board[b])
    board[a]=board[b]=0
    const clear = (x,y) => {
      const step = Math.sign(y-x)*(x%p.n === y%p.n ? p.n : 1)
      for (let j=x; j!==y; j+=step) if (board[j]) return false
      return !board[y]
    }
    assert.ok([a-a%p.n+b%p.n,b-b%p.n+a%p.n].some(c => clear(a,c) && clear(c,b)))
  }
  assert.ok(board.every(v=>!v))
}
for (const p of boards['knight-watch']) {
  const { n, board, moves } = p
  assert.ok(moves.every(i => board[i] === 1))
  const covers = (list) => board.every((v,i) => v !== 2 || list.some(j =>
    (i%n - j%n)**2 + (Math.floor(i/n) - Math.floor(j/n))**2 === 5))
  assert.ok(covers(moves))
  const slots = board.flatMap((v,i) => v === 1 ? [i] : [])
  function shorter(start,list) {
    if (list.length === moves.length-1) return covers(list)
    return slots.some((v,i) => i >= start && shorter(i+1,list.concat(v)))
  }
  assert.ok(!shorter(0,[]))
}
console.log('Slide stops, clear links, selection cancellation and minimum knight counts verified')

for (const p of boards['disc-sweep']) {
  const { n, board, moves } = p
  assert.equal(Solo.discSolution(board, n, moves.length - 1), undefined)
  const state = board.slice()
  for (const to of moves) {
    // Scan from existing friendly anchors back toward the placement.
    const flips = new Set()
    state.forEach((v, i) => {
      if (v !== 1) return
      const x = to % n - i % n, y = Math.floor(to / n) - Math.floor(i / n)
      if (x && y && Math.abs(x) !== Math.abs(y)) return
      const d = Math.sign(x) + n * Math.sign(y)
      const line = []
      for (let j = i + d; j !== to; j += d) {
        if (state[j] !== 2) return
        line.push(j)
      }
      for (const j of line) flips.add(j)
    })
    assert.equal(state[to], 0)
    assert.ok(flips.size)
    assert.deepEqual(new Set(Solo.discFlips(state, n, to)), flips)
    for (const j of flips) state[j] = 1
    state[to] = 1
  }
  assert.ok(!state.includes(2))
}
for (const p of boards['dice-tens']) {
  const { n, board, moves } = p
  assert.equal(new Set(moves).size, n*n)
  assert.equal(moves.length, n*n)
  let sum = 0, previous = 0
  for (const i of moves) {
    assert.ok(board[i] >= 1 && board[i] <= 6)
    if (sum) assert.equal(Math.abs(i%n - previous%n) + Math.abs(Math.floor(i/n) - Math.floor(previous/n)), 1)
    sum += board[i]
    assert.ok(sum <= 10)
    if (sum === 10) sum = 0
    previous = i
  }
  assert.equal(sum, 0)
  const end = Solo.view('dice-tens', [p], {level:0, plays:[moves], cleared:[0]}, false)
  assert.equal(end.tray.pieces.reduce((a,b) => a+b+1,0),10)
}
for (const {n,board,moves} of boards['kings-escape']) {
  const dx = (i,j) => Math.abs(i%n - j%n)
  const dy = (i,j) => Math.abs(Math.floor(i/n) - Math.floor(j/n))
  const safe = board.map((v,i) => v < 3 && !board.some((w,j) => w === 3 && dx(i,j)**2 + dy(i,j)**2 === 5))
  let head = board.indexOf(1)
  assert.ok(safe[head])
  let reached = new Set([head])
  for (const to of moves) {
    assert.equal(Math.max(dx(head,to),dy(head,to)),1)
    assert.ok(safe[to])
    assert.ok(!reached.has(board.indexOf(2)))
    const before = [...reached]
    safe.forEach((ok,i) => {
      if (ok && before.some(j => Math.max(dx(i,j),dy(i,j)) === 1)) reached.add(i)
    })
    head = to
  }
  assert.equal(board[head],2)
}
for (const key of ['disc-sweep','dice-tens','kings-escape']) {
  let wins = 0, undo = 0
  for (const p of boards[key]) {
    const choices = Solo.position(key,p,[]).targets.filter(i=>i!==p.moves[0])
    for (const first of choices.slice(0,3)) {
      let steps=[first]
      for (;;) {
        const s=Solo.position(key,p,steps)
        if (s.done) {wins++; break}
        const hint=s.hint
        if (hint==null) {undo++; break}
        assert.ok(s.targets.includes(hint) && steps.length < p.board.length)
        steps=s.tap(hint)
      }
    }
  }
  assert.ok(wins)
  console.log(key,wins,'alternate wins and',undo,'undo suggestions')
}

// Independently replay shifts, pipe connections and mixed-piece captures.
for (const { n, board, moves } of boards['gem-shift']) {
  const state = board.slice()
  for (const i of moves) {
    assert.ok(i > 0 && (i < n || i % n === 0))
    const stride = i < n ? n : 1
    const last = state[i + (n-1)*stride]
    for (let j = n-1; j > 1; j--) state[i+j*stride] = state[i+(j-1)*stride]
    state[i+stride] = last
  }
  state.forEach((v,i) => assert.equal(v, i % n ? Math.floor(i/n) : 0))
}
for (const p of boards['pipe-garden']) {
  const {n,board,moves} = p
  const pipes = board.slice()
  for (const i of moves) pipes[i] = (pipes[i]*2)%16 + Math.floor(pipes[i]/8)
  let ends = 0
  const wet = new Set([0])
  for (const i of wet) {
    for (const [bit, delta, opposite] of [[1,-n,4],[2,1,8],[4,n,1],[8,-1,2]]) {
      if (!(pipes[i]&bit)) continue
      const j = i+delta
      assert.ok(Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1)
      assert.ok(pipes[j]&opposite)
      wet.add(j)
      ends++
    }
  }
  assert.equal(wet.size,n*n)
  assert.equal(ends,2*(n*n-1))
  // Hints also recover from a rotation outside the original solution order.
  let path = [board.findIndex((mask,i) => mask !== 15 && i !== moves[0])]
  for (;;) {
    const s = Solo.position('pipe-garden',p,path)
    if (s.done) break
    assert.ok(s.targets.includes(s.hint) && path.length <= moves.length+4)
    path = s.tap(s.hint)
  }
}
for (const p of boards['capture-chess']) {
  const { n, moves } = p
  const state = p.board.slice()
  for (let j=0; j<moves.length; j+=2) {
    const from=moves[j], to=moves[j+1], piece=state[from]
    assert.ok(piece && state[to] && from !== to)
    const x=to%n-from%n, y=Math.floor(to/n)-Math.floor(from/n)
    const straight = !x || !y, diagonal = Math.abs(x)===Math.abs(y)
    assert.ok([false,straight,x*x+y*y===5,Math.max(Math.abs(x),Math.abs(y))===1,diagonal,straight||diagonal][piece])
    if (piece!==2) {
      const stride=Math.sign(y)*n+Math.sign(x)
      for(let i=from+stride;i!==to;i+=stride) assert.equal(state[i],0)
    }
    state[to]=piece
    state[from]=0
    assert.deepEqual(Solo.position('capture-chess',p,moves.slice(0,j+2)).board,state)
  }
  assert.equal(state.filter(Boolean).length,1)
}
console.log('Verified gem shifts, pipe connectivity, alternate rotations and capture geometry')

// Same-colour lines must not consume moves, even after a partially solved board is restored.
const uniform = { n: 4, board: [0,0,0,0, 0,1,1,1, 0,3,2,2, 0,2,3,3], moves: [] }
assert.deepEqual(Solo.position('gem-shift',uniform,[]).tap(4),[])
assert.deepEqual(Solo.position('gem-shift',uniform,[]).tap(8),[8])
for (const key of ['gem-shift', 'pipe-garden', 'capture-chess']) {
  for (const p of boards[key]) {
    const save = Solo.blank()
    for (const [turn, i] of p.moves.entries()) {
      save.plays[0] = p.moves.slice(0,turn)
      const shown = Solo.view(key, [p], save, true)
      assert.equal(shown.hint, i)
      if (key === 'gem-shift') {
        const shifted = shown.board.flatMap((_,j) => shown.cell(j).label.includes('will shift') ? [j] : [])
        assert.equal(shifted.length,p.n-1)
        for (const j of shifted) assert.equal(i < p.n ? j % p.n : j - j % p.n, i)
      } else if (key === 'pipe-garden') {
        const turns = p.moves.slice(turn).filter(j => j === i).length
        assert.ok(shown.status.endsWith(['','once.','twice.','three times.'][turns]))
      } else {
        assert.ok(shown.status.startsWith(turn % 2 ? 'Take the ' : 'Select the '))
      }
    }
  }
}
console.log('Verified shift previews, rotation counts and capture instructions')

for (const {n,board,moves} of boards.crossout) {
  const state=board.slice()
  for(const i of moves) {
    assert.equal(state[i],0)
    const visible=[]
    for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      let x=i%n+dx, y=Math.floor(i/n)+dy
      while(x>=0 && y>=0 && x<n && y<n) {
        if (state[y*n+x]) { visible.push(y*n+x); break }
        x+=dx; y+=dy
      }
    }
    const group=visible.filter(a=>visible.some(b=>a!==b && state[b]===state[a]))
    assert.ok(group.length>=2)
    assert.deepEqual(new Set(group),new Set(Solo.crossGroup(state,n,i)))
    group.forEach(j=>state[j]=0)
  }
  assert.ok(!state.some(Boolean))
}
for (const p of boards['dice-latin']) {
  const {n,board,moves}=p
  const solved=Solo.position('dice-latin',p,moves).board
  const values=Array.from({length:n},(_,i)=>i+1)
  for(let i=0;i<n;i++){
    assert.deepEqual(solved.slice(i*n,i*n+n).sort(),values)
    assert.deepEqual(solved.filter((_,j)=>j%n===i).sort(),values)
  }
  // Forbid each answer in turn and look for a second completion.
  for(const [i,v] of board.entries()){
    if(v) { assert.equal(solved[i],v);continue }
    for(const d of values){
      if(d===solved[i] || board.some((a,j)=>a===d&&(i%n===j%n||Math.floor(i/n)===Math.floor(j/n))))continue
      const other=board.slice()
      other[i]=d
      assert.equal(Solo.latinSolutions(other,n,1).length,0)
    }
  }
}
for (const {n,board,moves} of boards['crate-tilt']) {
  const crates=new Set(board.flatMap((v,i)=>v===2?[i]:[]))
  assert.equal(crates.size,2)
  for (const control of moves) {
    const d=[-n,1,n,-1][[0,n-1,n*n-1,n*n-n].indexOf(control)]
    assert.ok(d)
    // Advance a square at a time until both crates stop.
    let changed
    do {
      changed=false
      for(const i of [...crates]){
        if(board[i+d]==null || board[i+d]===1 || crates.has(i+d)) continue
        if(Math.abs(d)===1 && Math.floor(i/n)!==Math.floor((i+d)/n)) continue
        crates.delete(i);crates.add(i+d);changed=true
      }
    } while(changed)
  }
  for(const i of crates)assert.equal(board[i],3)
}
console.log('Verified gem sightlines, unique dice solutions and crate stops')

for (const { board, n, moves } of boards['treasure-map']) {
  const sand = board.flatMap((v, i) => v ? [] : [i])
  let matches = 0
  function place(start, flags) {
    if (flags.length === moves.length) {
      if (board.every((v, i) => !v || v - 2 === flags.filter(j =>
        Math.abs(i % n - j % n) <= 1 && Math.abs(Math.floor(i / n) - Math.floor(j / n)) <= 1
      ).length)) matches++
      return
    }
    for (let k = start; k <= sand.length - moves.length + flags.length; k++)
      place(k + 1, [...flags, sand[k]])
  }
  place(0, [])
  assert.equal(matches, 1)
}
for (const { board, n, moves } of boards['river-run']) {
  let from = board.indexOf(2), horizontal
  const stones = new Set(board.flatMap((v, i) => v === 1 ? [i] : []))
  for (const to of moves) {
    assert.ok(stones.delete(to))
    const across = Math.floor(from / n) === Math.floor(to / n)
    assert.notEqual(across, from % n === to % n)
    assert.notEqual(across, horizontal)
    horizontal = across
    from = to
  }
  assert.equal(stones.size, 0)
}
for (const { board, n, moves } of boards['knight-swap']) {
  const pieces = board.map(v => v % 10)
  for (const from of moves) {
    const holes = board.flatMap((v, i) => v && !pieces[i] ? [i] : [])
    assert.equal(holes.length, 1)
    const [to] = holes
    assert.ok(pieces[from])
    assert.equal((from % n - to % n) ** 2 + (Math.floor(from / n) - Math.floor(to / n)) ** 2, 5)
    pieces[to] = pieces[from]
    pieces[from] = 0
  }
  assert.deepEqual(pieces, board.map(v => Math.floor(v / 10) % 3))
}
console.log('Verified unique treasure maps, alternating river jumps and knight destinations')

for (const { n, board } of boards.skyline) {
  const size = n - 2
  const inner = board.filter((v,i) => i >= n && i < n*(n-1) && i%n && i%n !== n-1)
  const solutions = Solo.latinSolutions(inner, size, 600).filter(solution => {
    const full = board.slice()
    solution.forEach((v,i) => full[(1+Math.floor(i/size))*n + 1+i%size] = v)
    for (let i=1; i<n-1; i++) {
      for (const [edge,d] of [[i,n],[i+n*(n-1),-n],[i*n,1],[i*n+n-1,-1]]) {
        const heights = Array.from({length:size}, (_,k) => full[edge+d*(k+1)])
        if (heights.filter((v,j) => heights.slice(0,j).every(w => w<v)).length !== full[edge]) return false
      }
    }
    return true
  })
  assert.equal(solutions.length, 1)
}
for (const { n, board, moves } of boards['sum-trail']) {
  const goal = moves.reduce((total,i) => total + board[i],0)
  function count(i, left) {
    if (i === board.length-1) return Number(left === board[i])
    return (i%n < n-1 ? count(i+1,left-board[i]) : 0) + (i+n < board.length ? count(i+n,left-board[i]) : 0)
  }
  assert.equal(count(0,goal),1)
}
for (const { n, board, moves } of boards['rook-posts']) {
  const covered = new Set()
  for (const i of moves) {
    assert.ok(!board[i] && !covered.has(i))
    covered.add(i)
    for (const d of [1,-1,n,-n]) {
      for (let j=i+d; board[j]===0 && (j%n===i%n || Math.floor(j/n)===Math.floor(i/n)); j+=d) covered.add(j)
    }
  }
  assert.equal(covered.size,board.filter(v=>!v).length)
}
console.log('Verified skyline uniqueness, unique path totals and rook sightlines')

for (const key of ['gem-turn','seven-drop','crown-relay']) {
  for (const p of boards[key]) {
    const n = p.n, expected = p.board.slice(), steps = []
    for (const i of p.moves) {
      if (key === 'gem-turn') {
        assert.ok(i%n<n-1 && i<n*(n-1))
        const [a,b,c,d] = [i,i+1,i+n,i+n+1].map(j=>expected[j])
        expected.splice(i,2,c,a)
        expected.splice(i+n,2,d,b)
      } else if (key === 'seven-drop') {
        assert.ok(i%n<n-1)
        assert.equal(expected[i]+expected[i+1],7)
        for (let j=i;j>=0;j-=n) expected.splice(j,2,...(j<n?[0,0]:expected.slice(j-n,j-n+2)))
      } else {
        const from = expected.findIndex(v=>v===1 || v===4)
        const dx = i%n - from%n, dy = Math.floor(i/n)-Math.floor(from/n)
        assert.equal(expected[i],steps.length===p.moves.length-1?3:2)
        if (expected[from]===1) assert.ok((dx===0)!==(dy===0))
        else assert.equal(Math.abs(dx),Math.abs(dy))
        const delta = Math.sign(dx)+n*Math.sign(dy)
        for (let j=from+delta;j!==i;j+=delta) assert.equal(expected[j],0)
        expected[i]=5-expected[from]
        expected[from]=0
      }
      steps.push(i)
      assert.deepEqual(Solo.position(key,p,steps).board,expected)
    }
    if (key==='gem-turn') assert.ok(expected.every((v,i)=>v===1+i%n))
    if (key==='seven-drop') assert.ok(expected.every(v=>!v))
    if (key==='crown-relay') assert.equal(expected.filter(Boolean).length,1)
  }
}
console.log('Verified clockwise gem turns, falling dice and unobstructed relay captures')

for (const {board,n,moves} of boards['coin-lines']) {
  const spaces = board.flatMap((v,i)=>v===0?[i]:[])
  const coins = new Set()
  let solutions = 0
  function fill(k) {
    if (coins.size === moves.length) {
      for (let j=1;j<n;j++) {
        if ([...coins].filter(i=>i%n===j).length !== board[j]-3) return
        if ([...coins].filter(i=>Math.floor(i/n)===j).length !== board[j*n]-3) return
      }
      solutions++
      return
    }
    for (let j=k;j<spaces.length;j++) {
      const i=spaces[j]
      if (coins.has(i-1) || coins.has(i-n)) continue
      coins.add(i)
      fill(j+1)
      coins.delete(i)
    }
  }
  fill(0)
  assert.equal(solutions,1)
}
for (const {board,n,moves} of boards['paint-trail']) {
  let head = board.indexOf(2)
  const blank = new Set(board.flatMap((v,i)=>v===0?[i]:[]))
  for (const to of moves) {
    const dx = to%n - head%n, dy = Math.floor(to/n)-Math.floor(head/n)
    assert.ok((dx===0)!==(dy===0))
    const delta = Math.sign(dx)+n*Math.sign(dy)
    while (head!==to) {
      head+=delta
      assert.ok(blank.delete(head))
    }
    if (!dx || Math.floor((head+delta)/n)===Math.floor(head/n)) assert.ok(!blank.has(head+delta))
  }
  assert.equal(blank.size,0)
}
for (const p of boards['pawn-rescue']) {
  const {n,moves} = p, b = p.board.slice()
  for (let j=0;j<moves.length;j+=2) {
    const from=moves[j], to=moves[j+1], steps=moves.slice(0,j)
    assert.equal(b[from],1)
    assert.equal(Math.floor(from/n)-Math.floor(to/n),1)
    assert.equal(Math.abs(from%n-to%n),b[to]===2?1:0)
    assert.notEqual(b[to],1)
    const selected = Solo.position('pawn-rescue',p,[...steps,from])
    assert.deepEqual(selected.tap(from),steps)
    assert.deepEqual(Solo.position('pawn-rescue',p,selected.tap(to)).undo,steps)
    b[from]=0
    b[to]=1
  }
  assert.ok(!b.includes(2))
}
console.log('Verified coin uniqueness, full sliding paths and pawn selection, captures and undo')

for (const key of ['magic-square','domino-hunt','lily-leap']) {
  for (const p of boards[key]) {
    const b = p.board.slice(), n = p.n, pairs = new Set()
    for (let k=0;k<p.moves.length;k+=2) {
      const [i,j] = p.moves.slice(k,k+2), before = p.moves.slice(0,k)
      const state = Solo.position(key,p,before.concat(i))
      assert.deepEqual(state.tap(i),before)
      assert.deepEqual(Solo.position(key,p,state.tap(j)).undo,before)
      const dx = j%n-i%n, dy = Math.floor(j/n)-Math.floor(i/n)
      if (key==='magic-square') {
        assert.ok(b[i]<20 && b[j]<20)
        ;[b[i],b[j]]=[b[j],b[i]]
      } else if (key==='domino-hunt') {
        assert.equal(Math.abs(dx)+Math.abs(dy),1)
        assert.ok(b[i] && b[j])
        const pair = [b[i],b[j]].sort().join()
        assert.ok(!pairs.has(pair))
        pairs.add(pair)
        b[i]=b[j]=0
      } else {
        assert.ok(b[i]===1 || b[i]===2)
        assert.equal(b[j],0)
        assert.equal(Math.sign(dy),b[i]===1?-1:1)
        assert.ok(!dx || Math.abs(dx)===Math.abs(dy))
        if (Math.abs(dy)===2) assert.ok([1,2].includes(b[(i+j)/2]))
        else assert.equal(Math.abs(dy),1)
        b[j]=b[i]
        b[i]=0
      }
    }
    if (key==='magic-square') {
      const sum = line => line.reduce((a,i)=>a+b[i]%20,0)
      const span = Array.from({length:n},(_,i)=>i)
      const goal = n===3?15:34
      for (const i of span) {
        assert.equal(sum(span.map(j=>i*n+j)),goal)
        assert.equal(sum(span.map(j=>j*n+i)),goal)
      }
      assert.equal(sum(span.map(i=>i*n+i)),goal)
      assert.equal(sum(span.map(i=>i*n+n-1-i)),goal)
    } else if (key==='domino-hunt') {
      assert.ok(!b.some(Boolean))
      assert.equal(pairs.size,n*(n-1)/2)
    } else assert.ok(b.every((v,i)=>v===1?i<n:v!==2||i>=n*(n-1)))
  }
}
console.log('Verified magic totals, complete domino sets and directional pond jumps')

for (const {board,n,moves} of boards['cross-sums']) {
  const active = board.map((v,i)=>moves.includes(i)?0:v)
  for (let i=1;i<n;i++) {
    const row = active.slice(n*i+1,n*(i+1))
    const col = active.filter((_,j)=>j>=n && j%n===i)
    assert.equal(row.reduce((s,v)=>s+v,0),board[n*i]-20)
    assert.equal(col.reduce((s,v)=>s+v,0),board[i]-20)
  }
  assert.equal(Solo.totalSolutions(board,n),1)
}
for (const {board,n,moves} of boards['mirror-maze']) {
  const b = board.slice()
  for (const i of moves) {
    assert.ok([1,2].includes(b[i]))
    b[i]=3-b[i]
  }
  // Up, right, down, left. Test reflection independently of traceBeam.
  let pos=b.indexOf(3), dir=1
  const seen=new Set()
  while (b[pos]!==4) {
    const key=4*pos+dir
    assert.ok(!seen.has(key))
    seen.add(key)
    const next=pos+[-n,1,n,-1][dir]
    assert.ok(next>=0 && next<b.length && Math.abs(next%n-pos%n)<=1)
    pos=next
    if (b[pos]===1) dir=[1,0,3,2][dir]
    else if (b[pos]===2) dir=[3,2,1,0][dir]
  }
}
// Model the board as row lengths and check every winning reply without the engine's board representation.
const outcomes = new Map()
function safeCuts(rows) {
  return rows.flatMap((width,y)=>Array.from({length:width},(_,x)=>({x,y})))
    .filter(({x,y})=>x!==0 || y!==rows.length-1)
}
function cutRows(rows,{x,y}) {
  return rows.map((w,j)=>j<=y?Math.min(x,w):w)
}
function canWin(rows) {
  const key=rows.join(',')
  if (!outcomes.has(key)) outcomes.set(key,safeCuts(rows).some(c=>!canWin(cutRows(rows,c))))
  return outcomes.get(key)
}
for (const p of boards['last-bite']) {
  const n=p.n,steps=[]
  const widths=b=>Array.from({length:n},(_,i)=>b.slice(i*n,(i+1)*n).filter(Boolean).length)
  let rows=widths(p.board)
  for (const i of p.moves) {
    assert.ok(canWin(rows))
    const rival=cutRows(rows,{x:i%n,y:Math.floor(i/n)})
    assert.equal(canWin(rival),false)
    steps.push(i)
    const state=Solo.position('last-bite',p,steps)
    rows=widths(state.board)
    if (state.done) assert.equal(safeCuts(rival).length,0)
    else assert.ok(safeCuts(rival).some(c=>cutRows(rival,c).join()===rows.join()))
  }
  for (const c of safeCuts(widths(p.board))) {
    const rival=cutRows(widths(p.board),c)
    if (canWin(rival)) assert.equal(canWin(widths(Solo.biteReply(p.board,n,c.y*n+c.x).board)),false)
  }
}
console.log('Verified dice sums, beam reflections and optimal Last Bite replies')
