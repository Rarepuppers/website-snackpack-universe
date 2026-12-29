// Deterministic 50 Hz simulation shared by the browser and the private match referee.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const formation = [
  [34, 225],
  [175, 225],
  [285, 102],
  [285, 348],
  [380, 225],
]
const direction = (t) => 1 - 2 * t
export function match(seconds = 90, mode = 'solo', seed = 1) {
  const s = {
    mode,
    seed,
    score: [0, 0],
    ticks: seconds * 50,
    extra: false,
    done: false,
    freeze: 0,
    event: 'Kick-off',
    serial: 0,
    active: [4, 9],
    shots: [0, 0],
    saves: [0, 0],
    age: 0,
  }
  kickoff(s, 0)
  return s
}
function kickoff(s, team) {
  s.players = Array.from({ length: 10 }, (_, i) => {
    const t = Number(i >= 5),
      [x, y] = formation[i % 5]
    return {
      t,
      i,
      x: t ? 800 - x : x,
      y,
      dx: direction(t),
      dy: 0,
      cool: 0,
      run: 0,
      stamina: 100,
    }
  })
  s.ball = {
    x: 400,
    y: 225,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    spin: 0,
    owner: 4 + team * 5,
    lock: 12,
    last: -1,
  }
  s.active = [4, 9]
}
function note(s, label) {
  s.serial++
  s.event = label
}
function random(s) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
  return s.seed / 4294967296
}
function move(p, x, y, speed) {
  const d = Math.hypot(x, y)
  if (d < 0.05) return
  p.dx = x / d
  p.dy = y / d
  p.run += speed
  p.x = clamp(p.x + p.dx * speed, 14, 786)
  p.y = clamp(p.y + p.dy * speed, 12, 438)
}
function kick(s, p, input) {
  const b = s.ball,
    dir = direction(p.t),
    pass = input.pass || input.through
  let x = dir * (p.t ? p.x : 800 - p.x),
    y = 225 - p.y + input.y * 52
  if (pass) {
    const rating = (q) => {
      const d = dist(p, q) || 1
      return (
        ((q.x - p.x) * (input.x || dir * 0.3) + (q.y - p.y) * input.y) / d -
        d / 1300
      )
    }
    const q = s.players
      .filter((q) => q.t === p.t && q !== p && q.i % 5)
      .sort((a, b) => rating(b) - rating(a))[0]
    x = q.x - p.x + (input.through ? dir * 66 : 0)
    y = q.y - p.y
    s.active[p.t] = q.i
  } else s.shots[p.t]++
  const d = Math.hypot(x, y) || 1,
    speed = pass ? 7.5 : 11.8
  b.vx = (x / d) * speed
  b.vy = (y / d) * speed
  b.vz = input.through ? 2.6 : pass ? 0.5 : 1.3
  b.spin = pass ? 0 : input.y * 0.018
  b.owner = -1
  b.last = p.i
  b.lock = 8
  p.cool = 17
  note(s, input.through ? 'Through ball' : pass ? 'Pass' : 'Shot')
}
function loose(s) {
  const b = s.ball
  b.x += b.vx
  b.y += b.vy
  b.vy += b.spin
  b.spin *= 0.95
  b.vx *= 0.988
  b.vy *= 0.988
  b.z += b.vz
  b.vz -= 0.16
  if (b.z < 0) {
    b.z = 0
    b.vz *= -0.4
  }
  if (b.y < 6 || b.y > 444) {
    b.y = clamp(b.y, 6, 444)
    b.vy *= -0.78
  }
  if (b.x < 0 || b.x > 800) {
    if (Math.abs(b.y - 225) < 68 && b.z < 25) {
      const team = Number(b.x < 0)
      s.score[team]++
      s.freeze = 70
      s.restart = 1 - team
      note(s, 'Goal!')
      return
    }
    b.x = clamp(b.x, 0, 800)
    b.vx *= -0.76
    note(s, 'Rebound')
  }
  for (const p of s.players) {
    if (s.mode === 'training' && p.t && p.i !== 5) continue
    const keeper = p.i % 5 === 0
    if (p.cool || dist(p, b) > (keeper ? 23 : 15) || b.z > (keeper ? 25 : 18))
      continue
    if (keeper) {
      s.saves[p.t]++
      b.vx = direction(p.t) * 7
      b.vy = (random(s) - 0.5) * 8
      b.spin = 0
      p.cool = 25
      note(s, 'Save!')
    } else {
      b.owner = p.i
      b.lock = 12
      s.active[p.t] = p.i
      if (b.z > 8) {
        kick(s, p, { y: 0 })
        note(s, 'Header!')
      }
    }
    break
  }
}
function shootout(s, inputs) {
  const pk = s.pk,
    t = pk.count % 2
  for (let j = 0; j < 2; j++) {
    const u = inputs[j]
    if (j === 1 && s.mode !== 'local' && s.mode !== 'online')
      pk.pick[j] ??= Math.floor(random(s) * 3)
    if (u?.shoot && pk.pick[j] == null) pk.pick[j] = Math.sign(u.y) + 1
  }
  if (pk.pick[0] == null || pk.pick[1] == null) return
  const goal = pk.pick[0] !== pk.pick[1]
  if (goal) pk.score[t]++
  pk.pick = [null, null]
  pk.count++
  s.freeze = 40
  note(s, goal ? 'Penalty scored' : 'Penalty saved')
  if (pk.count >= 6 && pk.count % 2 === 0 && pk.score[0] !== pk.score[1]) {
    s.done = true
    s.winner = Number(pk.score[1] > pk.score[0])
  }
}
export function step(s, inputs = []) {
  if (s.done) return
  if (s.freeze > 0) {
    if (!--s.freeze && !s.pk) {
      kickoff(s, s.restart)
      note(s, 'Kick-off')
    }
    return
  }
  if (s.pk) {
    shootout(s, inputs)
    return
  }
  if (s.mode !== 'training' && --s.ticks <= 0) {
    if (s.score[0] !== s.score[1]) {
      s.done = true
      s.winner = Number(s.score[0] < s.score[1])
      note(s, 'Full time')
      return
    }
    if (!s.extra) {
      s.extra = true
      s.ticks = 750
      note(s, 'Extra time')
    } else {
      s.pk = { score: [0, 0], count: 0, pick: [null, null] }
      note(s, 'Penalties')
      return
    }
  }
  const b = s.ball,
    owner = s.players[b.owner]
  s.age++
  if (b.lock) b.lock--
  for (let t = 0; t < 2; t++) {
    const dir = direction(t),
      side = s.players.slice(5 * t + 1, 5 * t + 5)
    const nearest = side.reduce((a, p) => (dist(p, b) < dist(a, b) ? p : a))
    if (owner?.t !== t && (!b.lock || owner)) s.active[t] = nearest.i
    if (owner?.t === t) s.active[t] = owner.i
    const human = t === 0 || ['online', 'local'].includes(s.mode)
    const goalie = s.players[t * 5]
    if (goalie.cool) goalie.cool--
    goalie.y += clamp(b.y - goalie.y, -1.55, 1.55)
    goalie.y = clamp(goalie.y, 172, 278)
    for (const p of side) {
      if (p.cool) p.cool--
      if (t === 1 && s.mode === 'training') continue
      const controlled = human && s.active[t] === p.i
      const u = controlled ? inputs[t] || {} : {}
      if (controlled) {
        const fast = u.sprint && p.stamina > 1
        p.stamina = clamp(p.stamina + (fast ? -0.65 : 0.32), 0, 100)
        move(p, u.x || 0, u.y || 0, fast ? 3.85 : 2.65)
        if (p === owner && !p.cool && (u.pass || u.shoot || u.through))
          kick(s, p, { ...u, y: u.y || 0 })
      } else if (p === owner) {
        move(p, dir * 115, 225 - p.y + Math.sin(s.age * 0.04) * 58, 2.12)
        if (!p.cool && (p.x < 215 || s.age % 150 === 0))
          kick(s, p, { y: random(s) > 0.5 ? 1 : -1, pass: p.x > 215, x: -1 })
      } else if (p === nearest && owner?.t !== t) {
        move(p, b.x - p.x, b.y - p.y, 2.22)
      } else {
        const [fx, fy] = formation[p.i % 5]
        const tx =
          (t ? 800 - fx : fx) +
          (b.x - 400) * 0.56 +
          (owner?.t === t ? dir * 148 : 0)
        const ty = fy + (b.y - 225) * 0.26
        if (Math.hypot(tx - p.x, ty - p.y) > 3)
          move(p, tx - p.x, ty - p.y, 1.86)
      }
      if (
        owner &&
        b.owner >= 0 &&
        owner.t !== t &&
        !b.lock &&
        !p.cool &&
        dist(p, owner) < (u.shoot ? 39 : 19)
      ) {
        owner.cool = 27
        b.owner = p.i
        b.lock = 22
        note(s, 'Tackle')
      }
    }
  }
  if (b.owner < 0) loose(s)
  else {
    const p = s.players[b.owner]
    b.x = p.x + 14 * p.dx
    b.y = p.y + 14 * p.dy
    b.z = 0
    if ((b.x <= 0 || b.x >= 800) && Math.abs(b.y - 225) < 68) {
      b.owner = -1
      b.vx = p.dx * 2
      b.vy = b.vz = b.spin = 0
      loose(s)
    }
  }
}
