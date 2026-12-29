// Matchday. Six columns of 320px Blender renders. Keep game coordinates and hit tests independent of artwork.
window.Matchday = (() => {
  const path = FC.slug
  const bannerOnly = [
    'football',
    'flag-frenzy',
    'soccer-trivia-sprint',
  ].includes(path)
  const kick = path.includes('kickabout'),
    lane = path.includes('dribble-rush')
  const img = (n) => {
    let i = new Image()
    i.src = '/play/football/' + n + '.webp'
    return i
  }
  const team = img('players'),
    pitch = img(kick ? 'pitch-top' : lane ? 'pitch-lane' : 'pitch-end')
  let ready = false
  const mask = document.createElement('canvas')
  const loaded = Promise.resolve()
    .then(() => Promise.all([pitch.decode(), team.decode()]))
    .then(() => {
      if (!kick && !bannerOnly) {
        mask.width = mask.height = 960
        let m = mask.getContext('2d')
        m.drawImage(team, 0, 0, 960, 960)
        m.globalCompositeOperation = 'source-in'
        m.fillStyle = '#00142a'
        m.fillRect(0, 0, 960, 960)
      }
      ready = true
      return true
    })
    .catch(() => false)
  const base = path.includes('penalty')
    ? 196
    : path.includes('free-kick')
      ? 184
      : path.includes('target-')
        ? 212
        : path.includes('crossbar')
          ? 208
          : 200
  const sprites = {
    striker: 4,
    kick: 34,
    strikerHeader: 35,
    defender: 2,
    tackle: 13,
    runner0: 5,
    runner1: 6,
    runner2: 7,
    runnerHop: 6,
    keeperC: 0,
    keeperL: 1,
    keeperR: 1,
  }
  function actor(c, i, x, y, h, flip = false, a = 0, source = team) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    if (flip) c.scale(-1, 1)
    const cell = source.width / 6
    c.drawImage(
      source,
      (i % 6) * cell,
      Math.floor(i / 6) * cell,
      cell,
      cell,
      -h / 2,
      -h / 2,
      h,
      h,
    )
    c.restore()
  }
  function shadow(c, x, y, w) {
    c.save()
    c.translate(x, y)
    c.scale(w, w * 0.19)
    let t = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    t.addColorStop(0, '#061e22b0')
    t.addColorStop(1, '#00152300')
    c.fillStyle = t
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  // All dimensions here are game coordinates, independent of CSS scaling.
  function ground(c, w, h, horizon, top = false) {
    const id = FC.prefs.ground
    c.save()
    const gradient = (y, z, from, to) => {
      const g = c.createLinearGradient(0, y, 0, z)
      g.addColorStop(0, from)
      g.addColorStop(1, to)
      return g
    }
    function rect(color, ...args) {
      c.fillStyle = color
      c.fillRect(...args)
    }
    function line(color, width, ...points) {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      for (let k = 0; k < points.length; k += 2)
        c.lineTo(points[k], points[k + 1])
      c.stroke()
    }
    if (id === 1) {
      rect(gradient(0, h, '#010831d9', '#00316740'), 0, 0, w, h)
      for (const x of [w * 0.083, w * 0.917]) {
        let y = horizon * 0.16
        const light = c.createRadialGradient(x, y, 0, x, y, w * 0.27)
        light.addColorStop(0, '#fff')
        light.addColorStop(0.12, '#d2faffba')
        light.addColorStop(1, '#468dff00')
        rect(light, 0, 0, w, h)
        if (horizon)
          for (let k = -4; k <= 4; k++)
            rect('#ffffff', x + k * w * 0.009, y, w * 0.006, top ? 6 : 4)
      }
    }
    if (id === 2) rect(gradient(0, h, '#08284ea8', '#10455a53'), 0, 0, w, h)
    if (id === 5) rect(gradient(0, h, '#d5ecff63', '#e4fbff9c'), 0, 0, w, h)
    if (id === 3 || id === 4) {
      const beach = id === 4
      rect(beach ? '#ffb03b70' : '#c078271c', 0, 0, w, h)
      const y = horizon * (top ? 0.7 : 0.78)
      if (lane) {
        for (const x of [0, w - 22]) {
          rect(beach ? '#159bb6' : '#834836', x, 0, 22, h)
          for (let j = 0; j < h; j += 21) {
            if (beach)
              line('#94f0ed', 2, x + 7, j, x + 13, j + 10, x + 7, j + 21)
            else {
              rect('#d59672', x, j, 22, 2)
              rect('#d59672', x + (j % 2 ? 5 : 15), j, 2, 21)
            }
          }
        }
      }
      if (y) {
        rect(
          gradient(
            0,
            y,
            beach ? '#1eaeda' : '#5582ab',
            beach ? '#ffedb0' : '#ffcd9d',
          ),
          0,
          0,
          w,
          y,
        )
        if (beach) {
          rect(
            gradient(y * 0.53, y, '#086caa', '#39d3c4'),
            0,
            y * 0.53,
            w,
            y * 0.47,
          )
          for (let j = 0; j < 46; j++)
            rect(
              '#edfffda6',
              (w * ((j * 97) % 101)) / 101,
              y * (0.54 + (0.4 * ((j * 19) % 31)) / 31),
              w * 0.035,
              1.4,
            )
          for (const side of [1, -1]) {
            c.save()
            if (side < 0) {
              c.translate(w, 0)
              c.scale(-1, 1)
            }
            c.scale(w / 640, y / 132)
            for (const [x, v] of [
              [33, 25],
              [89, 57],
            ]) {
              line('#704933', 7, x - 15, 138, x, 80, x, v)
              for (let j = -3; j <= 3; j++) {
                c.beginPath()
                c.moveTo(x, v)
                c.quadraticCurveTo(
                  x + j * 11,
                  v - 34,
                  x + j * 18,
                  v + Math.abs(j) * 8,
                )
                c.quadraticCurveTo(x + j * 13, v - 15, x, v + 6)
                c.fillStyle = j % 2 ? '#127260' : '#084841'
                c.fill()
              }
            }
            c.restore()
          }
        } else {
          for (let j = 0; j < 18; j++) {
            const u = w / 18,
              x = u * j,
              b = y * (0.24 + ((j * 11) % 7) * 0.061)
            rect(
              ['#784343', '#ae624c', '#a77858', '#744858'][j % 4],
              x,
              b,
              u + 1,
              y - b,
            )
            rect('#3d3442', x, b, u + 1, 3)
            rect('#684443', x + 4, b - 6, 5, 6)
            for (let k = 0; k < 3; k++)
              for (let v = b + 6; v < y - 6; v += 13)
                rect(
                  (j + k) % 3 ? '#2b4050' : '#ffce77',
                  x + u * (0.12 + 0.3 * k),
                  v,
                  u * 0.18,
                  7,
                )
          }
          rect('#203b39', 0, y - 6, w, 6)
        }
      }
    }
    c.restore()
  }
  function weather(c, w, h) {
    const id = FC.prefs.ground
    if (id !== 2 && id !== 5) return
    const rain = id === 2,
      t = FC.still() ? 0 : performance.now() / 1000
    c.save()
    c.beginPath()
    for (let i = 0; i < Math.floor((w * h) / 1700); i++) {
      let x = (w + i * 83.39 + 9 * Math.sin(i + t)) % w,
        y = (i * 91.7 + t * (rain ? 385 : 33)) % h
      c.moveTo(x, y)
      c.lineTo(x + (rain ? -3 : 0), y + (rain ? 9 : 0.6))
    }
    c.lineCap = 'round'
    c.strokeStyle = rain ? '#c3e6fc94' : '#ffffffea'
    c.lineWidth = rain ? 1.15 : 2.5
    c.stroke()
    c.restore()
  }
  function banner() {
    const anchor = document.querySelector(
      FC.slug === 'football' ? '#team' : '.game-stage',
    )
    if (!anchor) return
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 220
    canvas.setAttribute('aria-hidden', 'true')
    canvas.className = 'matchday-banner'
    canvas.style.cssText =
      'display:block;width:100%;max-width:1000px;margin:8px auto;border-radius:12px'
    const c = canvas.getContext('2d')
    function paint() {
      c.drawImage(pitch, 0, 0, 1400, 640, 0, 0, 1000, 220)
      ground(c, 1000, 220, 160)
      weather(c, 1000, 220)
      actor(c, 4, 150, 114, 208)
      actor(c, 1, 835, 118, 246, true)
      c.fillStyle = '#051531dc'
      c.fillRect(290, 62, 420, 98)
      c.textAlign = 'center'
      c.fillStyle = '#fff'
      c.font = '900 39px system-ui'
      c.fillText(FC.teams[FC.prefs.team], 500, 108, 390)
      c.fillStyle = '#a5f5e8'
      c.font = 'bold 28px system-ui'
      c.fillText(FC.grounds[FC.prefs.ground], 500, 144)
    }
    paint()
    anchor.before(canvas)
    document.addEventListener('clubchange', paint)
  }

  if (bannerOnly)
    document.addEventListener('DOMContentLoaded', () =>
      loaded.then((ok) => {
        if (ok) banner()
      }),
    )
  function drawBall(c, x, y, r, t = 0) {
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    c.beginPath()
    c.arc(0, 0, 1, 0, 7)
    c.lineWidth = 0.085
    c.strokeStyle = '#132640'
    c.stroke()
    c.clip()
    c.fillStyle = ['#fff', '#ffca34', '#69dcff'][FC.prefs.ball] || '#fff'
    c.fill()
    c.save()
    if (!FC.still()) c.rotate(t * 0.56)
    c.fillStyle = '#101931'
    c.strokeStyle = '#65727f'
    c.lineWidth = 0.018
    for (let j = -1; j < 5; j++) {
      c.save()
      if (j >= 0) {
        c.rotate(j * 1.25664)
        c.beginPath()
        c.moveTo(0.25, 0)
        c.lineTo(0.92, 0)
        c.stroke()
        c.translate(0.91, 0)
        c.scale(0.53, 1.16)
        c.rotate(Math.PI)
      }
      c.beginPath()
      for (let i = 0; i < 5; i++)
        c.lineTo(0.335 * Math.cos(i * 1.25664), 0.335 * Math.sin(i * 1.25664))
      c.fill()
      c.restore()
    }
    c.restore()
    let g = c.createRadialGradient(-0.34, -0.5, 0, 0, 0, 1)
    g.addColorStop(0, '#ffffff55')
    g.addColorStop(0.54, '#dbf4ff00')
    g.addColorStop(1, '#11233c91')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    return true
  }
  function install(A) {
    const old = { ...A }
    A.drawPitch = (c, w, h, v) => {
      if (!ready) return old.drawPitch(c, w, h, v)
      if (lane) {
        c.drawImage(pitch, 0, 0, w, h)
        c.save()
        c.strokeStyle = '#ffffff90'
        c.lineWidth = 3
        c.strokeRect(24, -4, w - 48, h + 8)
        c.setLineDash([24, 19])
        c.lineWidth = 1.5
        for (let x of [w / 3, (2 * w) / 3]) c.strokeRect(x, -8, 0, h + 16)
        c.restore()
      } else {
        const b = path.includes('keepy') ? h * 0.43 : base
        c.drawImage(pitch, 0, 0, 1400, 470, 0, 0, w, b)
        c.drawImage(pitch, 0, 470, 1400, 664, 0, b, w, h - b)
      }
      ground(c, w, h, lane ? 0 : path.includes('keepy') ? h * 0.43 : base)
      weather(c, w, h)
      return true
    }
    A.drawActor = (c, n, x, y, w, h, a = 0, progress = 0.6) => {
      if (ready && /^ball[0-3]$/.test(n))
        return A.drawBall(c, x + w / 2, y + h / 2, w * 0.465, +n.slice(-1))
      if (!ready || !(n in sprites))
        return old.drawActor(c, n === 'kick' ? 'striker' : n, x, y, w, h, a)
      let i = sprites[n],
        cx = x + w / 2,
        cy = y + h / 2
      if (i === 2 && !lane) i += Math.abs(Math.round(cx / 45)) % 2
      if (i === 0 && path.includes('penalty')) cy += 10
      if (i === 1) {
        h = w * 1.38
        let q = progress
        if (!FC.still()) {
          a =
            (n === 'keeperL' ? -1 : 1) * (-0.81 * (1 - q) ** 3 + 0.45 * q ** 3)
          cy += 29 * q ** 3
        }
        shadow(c, cx, base, h * 0.48)
      }
      if (i === 0 && window.FC && !FC.still() && !path.includes('penalty'))
        i = [0, 32, 0, 33][Math.floor(performance.now() / 380) % 4]
      if (i === 34) cy -= 6
      if (n === 'striker' && path.includes('penalty')) {
        cy -= 6
        h *= 1.13
      }
      if (n === 'striker' && path.includes('target-')) h *= 1.14
      if (n.startsWith('runner') && n !== 'runnerHop' && !FC.still())
        i = 28 + (Math.floor(performance.now() / 110) % 4)
      if ((i === 0 || i === 32 || i === 33) && cy + h / 2 > base + 9)
        cy = base + 8 - h / 2
      if (n === 'tackle') {
        a = -1.05
        i = 2
      }
      if (n === 'strikerHeader' && FC.still()) a = 0
      if (n === 'striker') {
        if (path.includes('target-')) {
          cx -= 45
          cy = 344
        }
        if (path.includes('crossbar')) {
          cx -= 45
          cy = 336
        }
        if (path.includes('goalkeeper')) {
          cx -= 44
          cy = 303
        }
      }
      if (i !== 1 && n !== 'strikerHeader' && n !== 'runnerHop') {
        shadow(c, cx + 3, cy + h * 0.462, h * 0.37)
        c.save()
        c.translate(cx, cy + h * 0.46)
        c.transform(1, 0, 0.61, -0.24, 0, 0)
        c.globalAlpha *= FC.prefs.ground === 0 ? 0.36 : 0.18
        actor(c, i, 0, -h * 0.46, h, false, a, mask)
        c.restore()
      }
      actor(c, i, cx, cy, h, n === 'keeperL', a)
      if (lane && n.startsWith('runner'))
        A.drawBall(c, cx + h * 0.21, cy + h * 0.32, h * 0.115, i * 0.5)
      return true
    }
    A.drawBall = drawBall
    A.drawGoal = (c, { x, y, w, h }) => {
      if (!ready) return old.drawGoal(c, { x, y, w, h })
      c.save()
      let l = x + 23,
        r = x + w - 23,
        t = y + 16,
        b = y + h - 16
      function line(col, s, ...pts) {
        c.strokeStyle = col
        c.lineWidth = s
        c.beginPath()
        for (let j = 0; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1])
        c.stroke()
      }
      c.fillStyle = '#06183990'
      c.fillRect(x, y, w, h)
      c.fillStyle = '#cde9ff09'
      c.fillRect(l, t, r - l, b - t)
      for (let j = 0; j <= 50; j++) {
        let u = j / 50,
          X = l + u * (r - l)
        line('#ecfaff76', 0.85, x + w * u, y, X, t, X + 2, b)
      }
      for (let j = 0; j <= 21; j++) {
        let u = j / 21,
          Y = t + u * (b - t)
        line('#ebffff76', 0.8, x, y + h * u, l, Y, r, Y, x + w, y + h * u)
      }
      for (let j = 0; j <= 3; j++)
        line('#ffffff98', 1, x + 7 * j, y + 5 * j, x + 7 * j, base - 4 * j)
      for (let j = 0; j <= 3; j++)
        line(
          '#ffffff98',
          1,
          x + w - 7 * j,
          y + 5 * j,
          x + w - 7 * j,
          base - 4 * j,
        )
      line(
        '#03232d66',
        4,
        x,
        base,
        x + 32,
        base - 17,
        x + w + 32,
        base - 17,
        x + w,
        base,
      )
      for (let X of [x - 7, x + w]) {
        let grad = c.createLinearGradient(X, 0, X + 7, 0)
        grad.addColorStop(0, '#b9d6e4')
        grad.addColorStop(0.33, '#fff')
        grad.addColorStop(1, '#8ba9bc')
        c.fillStyle = grad
        c.fillRect(X, y - 7, 7, h + 7)
        shadow(c, X + 4, base, 12)
      }
      line('#8daabe', 8, x - 7, y - 3, x + w + 7, y - 3)
      line('#fff', 5, x - 7, y - 5, x + w + 7, y - 5)
      c.restore()
      return true
    }
  }
  return {
    install,
    actor,
    pitch,
    drawBall,
    ground,
    weather,
    get ready() {
      return ready
    },
    loaded,
  }
})()
