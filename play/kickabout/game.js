import { match, step } from './engine.mjs'
const $ = (id) => document.getElementById(id)
const field = $('field'),
  ctx = field.getContext('2d')
const keys = new Set(),
  pad = {},
  tap = {}
let s = match(),
  running = false,
  paused = false,
  last = 0,
  carry = 0,
  seat = 0,
  serial = 0,
  final = false
let round = FC.read('championship', 0),
  lastSent = '',
  mode = 'solo'
const colours = ['#ffca47', '#44c5ff', '#ff7185', '#a897ff']
const clock = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
const home = () => (FC.room || FC.daily ? 0 : FC.prefs.team)
const away = () => (home() + 1 + (mode === 'cup' ? round : 0)) % 4
const tag = (t) => (t ? away() : home())
function labels() {
  $('home').textContent = FC.teams[home()]
  $('away').textContent = FC.teams[away()]
  $('home').style.color = colours[home()]
  $('away').style.color = colours[away()]
  $('round').textContent =
    $('mode').value === 'cup'
      ? ['Quarter-final', 'Semi-final', 'Final'][round]
      : ''
}
function setup() {
  mode = $('mode').value
  $('length').disabled = mode === 'daily' || mode === 'training'
  if (mode === 'daily') $('length').value = '90'
  labels()
  $('clock').textContent = mode === 'training' ? '∞' : clock(+$('length').value)
  draw()
}
$('mode').onchange = $('length').onchange = setup
if (FC.daily) {
  $('mode').value = 'daily'
  $('mode').disabled = true
}
document.addEventListener('clubchange', () => {
  labels()
  draw()
})
function begin() {
  running = true
  paused = false
  last = 0
  carry = 0
  final = false
  serial = 0
  $('menu').hidden = true
  $('kick').classList.add('playing')
  $('pause').disabled = !!FC.room
  $('pause').textContent = 'Pause'
  $('quit').hidden = false
  $('event').textContent = seat
    ? 'Attack left · blue marker'
    : 'Attack right · gold marker'
  $('fc-result').hidden = true
  labels()
  FC.sound('whistle')
  $('hud').scrollIntoView({ block: 'nearest' })
  requestAnimationFrame(frame)
}
$('start').onclick = () => {
  if (mode === 'daily' && !FC.daily) {
    location.search = '?matchday'
    return
  }
  if (FC.daily && mode !== 'daily') {
    location.href = './'
    return
  }
  s = match(
    +$('length').value,
    mode,
    mode === 'daily'
      ? Date.parse(FC.day) / 86400000
      : Math.floor(Math.random() * 1e8),
  )
  begin()
}
$('quit').onclick = () => {
  if (FC.room) location.href = './'
  else location.reload()
}
function pause() {
  if (!running || FC.room) return
  paused = !paused
  last = 0
  $('pause').textContent = paused ? 'Resume' : 'Pause'
  if (!paused) requestAnimationFrame(frame)
}
const pauseControl = SnackPackPause.attach({
  id: 'pause',
  mount: $('pauseMount'),
  isPlaying: () => running && !FC.room,
  pause,
  resume: pause,
})
$('pause').disabled = true
const bestKey = 'sp_kickabout_best_margin'
function showRecord() {
  $('record').textContent =
    'Best winning margin · ' +
    (Number(SnackPackStore.get(bestKey)) || 0) +
    ' goals'
}
showRecord()
window.addEventListener('blur', () => {
  keys.clear()
  if (running && !paused) pauseControl.pause()
})
window.addEventListener('keydown', (e) => {
  if (!running || e.target.tagName === 'SELECT') return
  if (e.code === 'Escape' && !e.repeat && !paused) pauseControl.pause()
  if (e.code.startsWith('Arrow')) e.preventDefault()
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
for (const b of document.querySelectorAll('[data-btn]')) {
  const key = b.dataset.btn
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    b.classList.add('down')
    pad[key] = tap[key] = true
  }
  b.onlostpointercapture = () => {
    pad[key] = false
    b.classList.remove('down')
  }
  b.onclick = (e) => {
    if (!e.detail) tap[key] = true
  }
}
const stick = $('stick')
function steer(e) {
  const r = stick.getBoundingClientRect()
  const v = (n) => (Math.abs(n) < 0.22 ? 0 : Math.max(-1, Math.min(n, 1)))
  pad.x = v(((e.clientX - r.left) * 2) / r.width - 1)
  pad.y = v(((e.clientY - r.top) * 2) / r.height - 1)
  stick.style.transform = 'translate(' + pad.x * 9 + 'px,' + pad.y * 9 + 'px)'
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  steer(e)
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) steer(e)
}
stick.onlostpointercapture = () => {
  pad.x = pad.y = 0
  stick.style.transform = ''
}
const held = (k) => Number(keys.has(k))
function input(t) {
  const gp = navigator.getGamepads?.()[t],
    axis = (i) => (Math.abs(gp?.axes[i]) > 0.23 ? gp.axes[i] : 0)
  const btn = (k, name, i) =>
    !!(held(k) || gp?.buttons[i]?.pressed || (!t && (pad[name] || tap[name])))
  return {
    x:
      axis(0) ||
      (t
        ? held('ArrowRight') - held('ArrowLeft')
        : pad.x || held('KeyD') - held('KeyA')),
    y:
      axis(1) ||
      (t
        ? held('ArrowDown') - held('ArrowUp')
        : pad.y || held('KeyS') - held('KeyW')),
    pass: btn(t ? 'Digit1' : 'KeyJ', 'pass', 0),
    shoot: btn(t ? 'Digit2' : 'KeyK', 'shoot', 1),
    through: btn(t ? 'Digit3' : 'KeyL', 'through', 2),
    sprint: btn(t ? 'Digit0' : 'ShiftLeft', 'sprint', 7),
  }
}
function update() {
  const a = input(0)
  if (FC.room) {
    const value = JSON.stringify(a)
    if (value !== lastSent) {
      FC.send({ input: a })
      lastSent = value
    }
  } else step(s, [a, input(1)])
  for (const k in tap) tap[k] = false
}
function frame(now) {
  if (!running || paused) return
  carry += last ? Math.min(now - last, 120) : 0
  last = now
  while (carry >= 20) {
    update()
    carry -= 20
  }
  if (s.serial !== serial) {
    serial = s.serial
    $('event').textContent = s.event
    FC.sound(
      s.event === 'Goal!'
        ? 'goal'
        : s.event === 'Save!'
          ? 'net'
          : s.event === 'Tackle'
            ? 'grass'
            : 'kick',
    )
  }
  if (s.pk && !s.done)
    $('event').textContent =
      (mode === 'local'
        ? 'P' + ((s.pk.count % 2) + 1) + ' shoots'
        : s.pk.count % 2 === seat
          ? 'Shoot'
          : 'Dive') +
      ' · Up, middle or down + Shoot · ' +
      s.pk.score.join(' – ')
  draw()
  if (s.done) {
    finish()
    return
  }
  requestAnimationFrame(frame)
}
function finish() {
  if (final) return
  final = true
  running = false
  $('kick').classList.remove('playing')
  const won = s.winner === seat
  let title = FC.teams[tag(s.winner)] + ' win!'
  if (mode === 'cup' && won) {
    round++
    if (round === 3) {
      title = '🏆 Champions!'
      round = 0
    }
    FC.write('championship', round)
  }
  $('event').textContent =
    title +
    ' · Shots ' +
    s.shots.join(' – ') +
    ' · Saves ' +
    s.saves.join(' – ')
  $('pause').disabled = true
  if (!FC.room) {
    $('menu').hidden = false
    $('quit').hidden = true
    $('round').textContent =
      mode === 'cup' ? ['Quarter-final', 'Semi-final', 'Final'][round] : ''
  }
  const margin = s.score[seat] - s.score[1 - seat]
  if (won && margin > Number(SnackPackStore.get(bestKey) || 0))
    SnackPackStore.set(bestKey, margin)
  showRecord()
  FC.result(+won, title, {
    shared: mode === 'local' || mode === 'training',
    goals: s.score[seat],
    conceded: s.score[1 - seat],
    saves: s.saves[seat],
    shots: s.shots[seat],
    cleanSheets: +(s.score[1 - seat] === 0),
  })
}
document.addEventListener('friendly', (e) => {
  if (!e.detail.match) return
  s = e.detail.match
  seat = e.detail.seat
  if (!running && !final) {
    mode = 'online'
    begin()
  }
})
if (FC.room) {
  $('menu').hidden = true
  $('event').textContent = 'Waiting for a friend'
}
function shapes(ctx) {
  function circle(x, y, r, fill, stroke) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.stroke()
    }
  }
  function box(x, y, w, h, c) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  return { circle, box }
}
const { circle, box } = shapes(ctx)
// Tint only the kit pixels once per frame and club. Keep faces and boots intact.
const kits = new Map()
function outfield(frame, club) {
  const key = frame * 4 + club
  if (!kits.has(key)) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 104
    const g = tile.getContext('2d')
    Matchday.actor(g, frame, 52, 52, 104)
    const blue = frame === 11 || frame >= 22
    if (club !== (blue ? 1 : 0)) {
      const pixels = g.getImageData(0, 0, 104, 104)
      const rgb = colours[club]
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16))
      const data = pixels.data
      for (let j = 0; j < data.length; j += 4) {
        const r = data[j],
          v = data[j + 1],
          b = data[j + 2]
        if (blue ? b > r + 35 && b > v : r > v && v > r * 0.54 && v > b + 38) {
          const light = Math.max(r, v, b) / 230
          for (let k = 0; k < 3; k++) data[j + k] = rgb[k] * light
        }
      }
      g.putImageData(pixels, 0, 0)
    }
    kits.set(key, tile)
  }
  return kits.get(key)
}
function player(p) {
  const active = s.active[p.t] === p.i,
    colour = colours[tag(p.t)]
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1, 1.17)
  ctx.fillStyle = '#06292854'
  ctx.beginPath()
  ctx.ellipse(7, 5, 18, 7, -0.15, 0, Math.PI * 2)
  ctx.fill()
  if (s.freeze && s.event === 'Goal!' && !FC.still() && p.t !== s.restart)
    ctx.translate(0, -Math.abs(Math.sin(s.freeze * 0.19)) * 12)
  if (active) {
    ctx.lineWidth = 2
    circle(0, 0, 18, null, p.t ? '#7ae2ff' : '#fff08c')
    ctx.fillStyle = p.t ? '#7ae2ff' : '#fff08c'
    ctx.beginPath()
    ctx.moveTo(-7, -49)
    ctx.lineTo(7, -49)
    ctx.lineTo(0, -40)
    ctx.fill()
    box(-15, 11, 30, 3, '#124933')
    box(-15, 11, 0.3 * p.stamina, 3, p.t ? '#75d5ff' : '#ffea67')
  }
  if (window.Matchday?.ready) {
    ctx.scale(1.3, 1)
    if (p.i % 5 === 0) Matchday.actor(ctx, 14 + p.t, 0, -21, 51, p.dx < 0)
    else {
      const stride = Math.floor(p.run * 0.125) % 6
      const frame =
        p.run && !FC.still() ? (p.t ? 22 : 16) + stride : p.t ? 11 : 8
      if (p.dx < 0) ctx.scale(-1, 1)
      ctx.drawImage(outfield(frame, tag(p.t)), -25.5, -46.5, 51, 51)
    }
    ctx.restore()
    return
  }
  const skin = ['#ecb17d', '#8d5138', '#ffd29c', '#bf7149', '#6b3930'][
    (p.i + p.t * 2) % 5
  ]
  const hair = ['#3e271e', '#201a25', '#72452b', '#2c2021', '#683125'][p.i % 5]
  const stride = FC.still() ? 0 : Math.sin(p.run * 0.2) * 4
  for (const d of [-1, 1]) {
    circle(d * 6, d * stride, 5, '#102533')
    circle(d * 12, -12 - d * stride, 4, p.i % 5 ? skin : '#fff8c9')
  }
  ctx.lineWidth = 2
  circle(0, -11, 12, p.i % 5 ? colour : '#f1f7ec', '#132c3c')
  box(-8, -11, 16, 3, p.t ? '#273267' : '#fff')
  if (p.i % 5 === 4) box(-16, -16 - stride, 7, 4, '#ff524e')
  if (p.i % 5 === 0 && p.cool > 0 && !FC.still())
    ctx.rotate((p.y < 225 ? -1 : 1) * Math.sin((p.cool / 25) * Math.PI))
  ctx.fillStyle = '#092d36'
  ctx.font = 'bold 11px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText([1, 4, 7, 11, 9][p.i % 5], 0, -5)
  // Captains wear a red armband. All ten players use the same human rig.
  const facing = p.dx < 0 ? -1 : 1
  ctx.scale(facing, 1)
  if (p.i % 3 === 1) circle(-10, -30, 5, hair)
  circle(0, -24, 10, skin, '#402f29')
  circle(-8, -24, 3, skin)
  circle(9, -22, 2.3, skin)
  ctx.fillStyle = hair
  ctx.beginPath()
  ctx.arc(0, -25, 10.5, Math.PI, 2 * Math.PI)
  ctx.lineTo(3, -29)
  ctx.lineTo(-4, -26)
  ctx.lineTo(-7, -23)
  ctx.fill()
  if (p.i % 2) for (let x = -6; x <= 6; x += 4) circle(x, -32, 3.5, hair)
  circle(5, -24, 1.6, '#18242a')
  box(3, -19, 4, 1.4, '#77392d')
  ctx.restore()
}
const backdrop = document.createElement('canvas')
backdrop.width = field.width
backdrop.height = field.height
let backdropKey = ''
function drawPitch(ctx) {
  const { circle, box } = shapes(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (window.Matchday?.ready) {
    ctx.drawImage(Matchday.pitch, 0, 0, 1000, 620)
    Matchday.ground(ctx, 1000, 620, 80, true)
    ctx.translate(50, 109)
    ctx.scale(1.125, 1.042)
  } else {
    box(0, 0, 1000, 620, '#082932')
    for (let y = 0; y < 5; y++)
      for (let i = 0; i < 106; i++) {
        const x = i * 10 + (y % 2) * 4,
          offset = FC.still() ? 0 : Math.sin(s.age * 0.12 + i * 13 + y) * 2
        box(
          x,
          7 + y * 10 + offset,
          7,
          7,
          ['#32868a', '#e7a971', '#eee7c0', '#1a5971', '#e15544'][
            (i * i + 3 * y + i) % 5
          ],
        )
      }
    for (let i = 0; i < 6; i++) {
      const x = 34 + 180 * i,
        wave = FC.still() ? 0 : Math.sin(s.age * 0.08 + i) * 4
      ctx.fillStyle = '#faf9e4'
      ctx.fillRect(x, 10, 3, 45)
      ctx.fillStyle = colours[tag(i % 2)]
      ctx.beginPath()
      ctx.moveTo(x, 10)
      ctx.lineTo(x + 34, 12 + wave)
      ctx.lineTo(x + 30, 26 + wave)
      ctx.lineTo(x, 27)
      ctx.fill()
    }
    box(0, 56, 1000, 24, '#16434d')
    ctx.fillStyle = '#fff8d1'
    ctx.font = 'bold 13px system-ui'
    ctx.textAlign = 'center'
    for (let x = 100; x < 1000; x += 200)
      ctx.fillText('★   SNACKPACK FC   ★', x, 73)
    ctx.translate(50, 109)
    ctx.scale(1.125, 1.042)
    for (let i = 0; i < 14; i++)
      box(i * 60 - 20, -27, 60, 505, i % 2 ? '#308d54' : '#389e61')
    const shade = ctx.createRadialGradient(400, 220, 55, 400, 220, 465)
    shade.addColorStop(0, '#d2ef632a')
    shade.addColorStop(1, '#073c4066')
    box(-20, -27, 840, 505, shade)
    FC.decorate(ctx, 800, 450)
  }
  ctx.lineWidth = 3
  ctx.strokeStyle = '#f6ffe3cd'
  ctx.strokeRect(0, 0, 800, 450)
  ctx.strokeRect(400, 0, 0, 450)
  circle(400, 225, 65, null, '#f6ffe3cd')
  circle(400, 225, 4, 'white')
  for (const sign of [1, -1]) {
    ctx.save()
    ctx.translate(sign === 1 ? 0 : 800, 225)
    ctx.scale(sign, 1)
    ctx.strokeRect(0, -130, 125, 260)
    ctx.strokeRect(0, -85, 50, 170)
    circle(86, 0, 3, 'white')
    const bulge =
      s.freeze &&
      s.event === 'Goal!' &&
      sign === (s.restart ? -1 : 1) &&
      !FC.still()
        ? (10 * Math.sin(s.freeze * 0.3) * s.freeze) / 70
        : 0
    ctx.scale(1 + bulge / 27, 1)
    box(-27, -69, 27, 138, '#edf8ff44')
    for (let j = -66; j < 69; j += 7) box(-27, j, 27, 1, '#edfffb8f')
    for (let j = -27; j < 0; j += 6) box(j, -69, 1, 138, '#edfffb8f')
    ctx.strokeStyle = '#fff'
    ctx.strokeRect(-27, -69, 27, 138)
    ctx.restore()
  }
}
function draw() {
  const key =
    String(window.Matchday?.ready) +
    home() +
    '-' +
    away() +
    '-' +
    FC.prefs.ground +
    '-' +
    s.freeze +
    '-' +
    (FC.still() || window.Matchday?.ready ? 'still' : Math.floor(s.age / 8))
  if (backdropKey !== key) {
    drawPitch(backdrop.getContext('2d'))
    backdropKey = key
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(backdrop, 0, 0)
  if (window.Matchday?.ready) Matchday.weather(ctx, 1000, 620)
  ctx.translate(50, 109)
  ctx.scale(1.125, 1.042)
  s.players
    .slice()
    .sort((a, b) => a.y - b.y)
    .forEach((p) => {
      if (s.mode !== 'training' || !p.t || p.i === 5) player(p)
    })
  const b = s.ball
  circle(b.x + 3, b.y + 3, 8, '#052c3066')
  if (window.Matchday?.ready)
    Matchday.drawBall(ctx, b.x, b.y - b.z, 8, (b.x + b.y) / 6)
  else {
    circle(b.x, b.y - b.z, 8, '#fff', '#182b32')
    circle(b.x, b.y - b.z, 3, '#192c3d')
  }
  if (s.freeze || s.done || s.pk) {
    box(240, 184, 320, 80, '#062935e8')
    ctx.fillStyle = '#fff'
    ctx.font = '900 30px system-ui'
    ctx.fillText(
      s.done ? 'Full time' : s.freeze ? s.event : 'Penalties',
      400,
      235,
    )
  }
  const score = s.score.join(' – ')
  if ($('score').textContent !== score) $('score').textContent = score
  const time =
    s.mode === 'training'
      ? '∞'
      : (s.extra ? 'ET ' : '') + clock(Math.ceil(s.ticks / 50))
  if ($('clock').textContent !== time) $('clock').textContent = time
}
setup()

window.Matchday?.loaded.then((ok) => {
  if (ok) draw()
})
