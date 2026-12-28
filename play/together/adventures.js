const flavours = ['🍓', '🍪', '🍋', '🍫', '🥝', '🍇']
export function adventures({
  s,
  init,
  g,
  all,
  t,
  n,
  i,
  act,
  text,
  grid,
  next,
  end,
  v,
  rand,
  shuffle,
  range,
  timer,
  cmd,
  icons,
}) {
  const finish = (ok, msg) => {
    s.points = all.map(() => (ok ? 10 : 0))
    s.failed = !ok
    end(msg)
  }
  if (init) {
    s.pos = all.map(() => 0)
    s.lives = all.map(() => 3)
    s.turns = 0
    s.food = 12
    s.gas = 10
    s.track = shuffle(range(36))
    s.keys = []
    s.orders = shuffle(flavours)
    s.route = shuffle(['🌳', '🛢', '🏪', '⛈', '⛰', '🏕'])
    s.score = 0
    if (g === 90) timer()
    if (g === 93 || g === 118) {
      s.balls =
        g === 93
          ? all.map((p) => [200 + 155 * Math.cos((p * 6.28) / n), 150 + 115 * Math.sin((p * 6.28) / n)])
          : range(9).map((p) => [178 + 22 * (p % 3), 128 + 22 * Math.floor(p / 3)])
    }
    if (g === 96) {
      s.a = 2 + rand(7)
      s.b = 2 + rand(7)
      s.c = 2 + rand(7)
    }
    return
  }
  if (g === 89) {
    grid(
      4,
      s.route.map((x, k) => (k === s.turns ? '🚐' : x)),
    )
    v.help = 'Reach camp in six stages. Fuel ' + s.gas + ' • Snacks ' + s.food + ' • ' + s.route[s.turns]
    for (const [name, gas, food] of [
      ['Express', 3, 1],
      ['Scenic', 1, 3],
      ['Back roads', 2, 2],
    ])
      act(name, () => {
        let place = s.route[s.turns]
        s.gas -= gas
        s.food -= food
        if (place === '🛢') s.gas += 4
        if (place === '🏪' || place === '🏕') s.food += 3
        if (place === '⛈') s.food--
        if (place === '⛰') s.gas--
        s.log = place + ' • ' + name
        if (s.gas < 0 || s.food < 0) finish(false, 'Out of supplies')
        else if (++s.turns === 6) finish(true, 'Arrived together!')
        next()
      })
    return
  }
  if (g === 90) {
    if (cmd === 'timeout' && Date.now() >= s.deadline) {
      v.changed = true
      finish(false, 'Service ended • ' + s.score + ' plates')
      return
    }
    v.help =
      'Kitchen relay • ' + s.score + '/5 plates • prepare in order ' + s.orders.slice(0, 3).join(' ')
    grid(3, flavours)
    flavours.forEach((x, j) =>
      act(
        x,
        () => {
          if (s.orders[0] === x) {
            s.orders.shift()
            if (s.orders.length === 3) {
              s.orders = shuffle(flavours)
              if (++s.score === 5) finish(true, 'All orders served!')
            }
          } else {
            s.log = 'Wrong ingredient • two second penalty'
            s.deadline -= 2000
          }
          next()
        },
        j,
      ),
    )
    return
  }
  if (g === 91 || g === 92) {
    const p = s.pos[t],
      items = s.track.slice(0, 4),
      traps = s.track.slice(4, 10)
    v.help =
      (g === 91 ? 'Collect treats and reach the exit' : 'Rescue islanders and reach the boat') +
      ' • ' +
      s.keys.length +
      '/4 • ' +
      (65 - s.turns) +
      ' steps left'
    grid(
      6,
      range(36).map(
        (j) =>
          all
            .filter((k) => s.pos[k] === j)
            .map((k) => icons[k])
            .join('') ||
          (items.includes(j) && !s.keys.includes(j)
            ? g === 91
              ? '🍰'
              : '🆘'
            : traps.includes(j)
              ? '🌊'
              : j === 35
                ? '🏁'
                : '·'),
      ),
    )
    range(36).forEach((j) => {
      if (Math.abs((p % 6) - (j % 6)) + Math.abs(Math.floor(p / 6) - Math.floor(j / 6)) === 1)
        act(
          'Walk',
          () => {
            s.pos[t] = j
            if (items.includes(j) && !s.keys.includes(j)) s.keys.push(j)
            s.turns += traps.includes(j) ? 3 : 1
            if (j === 35 && s.keys.length === 4) finish(true, 'Everyone made it!')
            else if (s.turns >= 65) finish(false, 'Time ran out')
            next()
          },
          j,
        )
    })
    return
  }
  if (g === 93 || g === 118) {
    const tank = g === 93,
      start = tank ? s.balls[t] : [200, t % 2 ? 35 : 265]
    v.arena = { tank, balls: s.balls, start, path: s.path, hp: s.lives }
    v.help = tank
      ? 'Tap to fire. Bank shots off the rails. Three hits disable a tank.'
      : 'Tap to aim the striker. Sink the discs into corner pockets.'
    act(
      'Shoot',
      (a) => {
        if (
          !Array.isArray(a) ||
          a.length !== 2 ||
          a.some((x) => !Number.isFinite(x) || x < 0 || x > 400)
        )
          return
        let [x, y] = start,
          theta = Math.atan2(a[1] - y, a[0] - x),
          dx = Math.cos(theta) * 6,
          dy = Math.sin(theta) * 6
        s.path = []
        for (let k = 0; k < 135; k++) {
          x += dx
          y += dy
          if (x < 7 || x > 393) dx = -dx
          if (y < 7 || y > 293) dy = -dy
          s.path.push([Math.round(x), Math.round(y)])
          let hit = s.balls.findIndex(
            ([u, w], j) => (!tank || (j !== t && s.lives[j])) && Math.hypot(x - u, y - w) < 17,
          )
          if (hit < 0) continue
          if (tank) {
            s.lives[hit]--
            s.points[t]++
            s.log = icons[hit] + ' • ' + s.lives[hit] + ' armour'
            if (s.lives.filter(Boolean).length === 1) end('Last tank standing', t)
          } else {
            let [u, w] = s.balls[hit],
              angle = Math.atan2(w - y, u - x)
            for (let z = 0; z < 65; z++) {
              u += 4 * Math.cos(angle)
              w += 4 * Math.sin(angle)
              if (Math.min(u, 400 - u) < 32 && Math.min(w, 300 - w) < 32) {
                s.balls.splice(hit, 1)
                s.points[t]++
                break
              }
              if (u < 10 || u > 390 || w < 10 || w > 290) break
              s.balls[hit] = [u, w]
            }
            if (!s.balls.length) end('Table cleared')
          }
          break
        }
        if (!s.done && ++s.turns >= n * 16) end('Final shots')
        do next()
        while (tank && !s.lives[s.t])
      },
      -1,
      1,
      'golf',
    )
    return
  }
  if (g === 94) {
    const p = s.pos[t]
    v.help = 'Race to 36. Steer around bumps. Ramps add three spaces.'
    grid(
      6,
      range(36).map(
        (j) =>
          all
            .filter((k) => s.pos[k] === j)
            .map((k) => icons[k])
            .join('') || (s.track[j] < 6 ? '🪨' : s.track[j] > 29 ? '🚀' : j + 1),
      ),
    )
    for (let k of [1, 2, 3, 4])
      act('Roll ' + k, () => {
        let j = p + k
        s.pos[t] = j + (s.track[j] < 6 ? -1 : s.track[j] > 29 ? 3 : 0)
        s.points[t] = s.pos[t]
        if (s.pos[t] >= 35) end('Finish line')
        next()
      })
    return
  }
  if (g === 95) {
    v.help = 'Draft five scoops. Roll each for points. Repeating a flavour adds two.'
    grid(
      5,
      s.keys.filter((x) => x.p === t).map((x) => x.x + x.roll),
    )
    s.orders.slice(0, 3).forEach((x, j) =>
      act(x, () => {
        let roll = rand(6) + 1
        s.points[t] += roll + 2 * s.keys.filter((y) => y.p === t && y.x === x).length
        s.keys.push({ p: t, x, roll })
        s.log = x + ' rolled ' + roll
        s.orders.splice(j, 1)
        s.orders.push(x)
        if (!next() && ++s.turns === 5) end('Sundaes served!')
      }),
    )
    return
  }
  let { a, b, c } = s
  v.help =
    [
      'Desk • ' + a + ' drawers each contain ' + b + ' keys. How many keys?',
      'Vault • add ' + c + ' to the desk answer, then double it.',
      'Door • enter the three digits in order • drawers, keys per drawer, number added.',
    ][s.phase] +
    ' • ' +
    (9 - s.turns) +
    ' attempts'
  grid(
    3,
    ['Desk', 'Vault', 'Door'].map((x, j) => (j < s.phase ? '🔓 ' + s.keys[j] : '🔒 ' + x)),
  )
  text('Unlock', (x) => {
    if (x === String([a * b, 2 * (a * b + c), 100 * a + 10 * b + c][s.phase])) {
      s.keys.push(x)
      s.log = 'Unlocked!'
      if (++s.phase === 3) return finish(true, 'Escaped together!')
    } else s.log = 'Still locked'
    if (++s.turns >= 9) finish(false, 'Locked out')
    next()
  })
}
