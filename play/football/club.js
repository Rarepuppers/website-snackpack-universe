// Shared football modes. Classic games keep their own records and controls.
window.FC = (() => {
  const slug = location.pathname.split('/').filter(Boolean).pop()
  const query = new URLSearchParams(location.search)
  // A private invite starts one clean mode, regardless of unrelated URL parameters.
  if (query.has('room'))
    for (const name of [
      'training',
      'cup',
      'matchday',
      'duel',
      'knockout',
      'tournament',
      'blitz',
    ])
      query.delete(name)
  const day = new Date().toISOString().slice(0, 10)
  const stages = [
    ['keepy-uppy', 'Keepy-Uppy', 'Training', 5, 'touches'],
    [
      'target-shooting-arena',
      'Target Shooting Arena',
      'Group A · 1',
      300,
      'points',
    ],
    ['dribble-rush', 'Dribble Rush', 'Group A · 2', 50, 'metres'],
    ['header-hero', 'Header Hero', 'Group A · 3', 300, 'points'],
    ['crossbar-challenge', 'Crossbar Challenge', 'Round of 16', 100, 'points'],
    ['free-kick-curl', 'Free Kick Curl', 'Quarter-final', 200, 'points'],
    ['goalkeeper-hero', 'Goalkeeper Hero', 'Semi-final', 330, 'points'],
    ['penalty-shootout', 'Penalty Shootout', 'Final', 1, 'win'],
    ['flag-frenzy', 'Flag Frenzy', 'Find a mystery team'],
    [
      'soccer-trivia-sprint',
      'Soccer Trivia Sprint',
      'Test your knowledge',
      600,
      'points',
    ],
    ['kickabout', 'SnackPack Kickabout', 'Five-a-side football', 1, 'win'],
  ]
  const teams = [
    'Oakfield United',
    'Riverside Rovers',
    'Meadow Athletic',
    'Harbour City',
  ]
  const grounds = [
    'Sunshine',
    'Floodlights',
    'Rain',
    'Neighbourhood',
    'Beach',
    'Snow',
  ]
  const stage = stages.find((s) => s[0] === slug)
  const index = stages.indexOf(stage)
  const daily = query.has('matchday'),
    practice = query.has('training')
  const room = query.get('room')
  const duel = query.has('duel')
  const cup = query.has('cup') && index >= 0 && index < 8
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem('fc.' + key)) ?? fallback
    } catch {
      return fallback
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem('fc.' + key, JSON.stringify(value))
    } catch {
      document
        .querySelector('.fc')
        ?.prepend('Storage unavailable. Progress is temporary. ')
    }
  }
  let prefs = read('options', {
    team: 0,
    ground: 0,
    sound: false,
    ball: 0,
    still: false,
  })
  const campaign = () => read('cup', { step: 0, best: [], titles: 0 })
  const raceSeed =
    slug === 'dribble-rush'
      ? query.get('race') || Math.random().toString(36).slice(2, 10)
      : ''
  const seed = daily ? day : room || (duel ? 'duel' : raceSeed)
  let state = 0
  function reset() {
    state = Array.from(slug + seed).reduce(
      (n, c) => (Math.imul(31, n) + c.charCodeAt(0)) >>> 0,
      17,
    )
  }
  reset()
  function random() {
    return seed
      ? (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
      : Math.random()
  }
  const still = () =>
    prefs.still || matchMedia('(prefers-reduced-motion: reduce)').matches
  const el = (id) => document.getElementById(id)
  const href = (s, mode = '') => '/play/' + s + '/' + mode
  const home = '/play/football/'
  const today =
    stages[[1, 3, 4, 5, 6, 9, 10][Math.floor(Date.parse(day) / 86400000) % 7]]
  const options = (items, value) =>
    items
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === value ? 'selected' : '') +
          '>' +
          s +
          '</option>',
      )
      .join('')
  const picker = (k, label, list) =>
    '<label>' +
    label +
    ' <select data-fc="' +
    k +
    '">' +
    options(list, prefs[k]) +
    '</select></label>'
  function collection() {
    const c = campaign()
    el('lineup').innerHTML = stages
      .slice()
      .reverse()
      .map(
        ([id, title, desc]) =>
          '<a class="card" href="' +
          href(id) +
          '"><img src="../tiles/' +
          id +
          '.webp" alt=""><span>' +
          title +
          '<small>' +
          desc +
          '</small></span></a>',
      )
      .join('')
    el('friends').innerHTML = stages
      .filter((s, i) => [0, 1, 2, 4, 5, 7, 9, 10].includes(i))
      .map(
        ([id, title]) =>
          '<a class="action" href="' +
          href(id, '?host') +
          '">' +
          title +
          '</a>',
      )
      .join('')
    el('daily').href = href(today[0], '?matchday')
    el('daily').textContent =
      'Daily · ' + today[1] + (read('day.' + day, null) !== null ? ' ✓' : '')
    el('team').innerHTML =
      picker('team', 'Captain’s club', teams) +
      picker('ground', 'Ground', grounds)
    el('ladder').innerHTML = stages
      .slice(0, 8)
      .map(
        ([id, title, r, n, u], i) =>
          '<div class="stage ' +
          (i === c.step ? 'active' : '') +
          '"><img width="44" height="44" alt="" src="../tiles/' +
          id +
          '.webp"><strong><small>' +
          r +
          '</small>' +
          title +
          '<small>' +
          n +
          ' ' +
          u +
          '</small></strong>' +
          (i < c.step
            ? '✓ ' + c.best[i]
            : i === c.step
              ? '<a class="action" href="' + href(id, '?cup') + '">Play</a>'
              : 'Locked') +
          '</div>',
      )
      .join('')
    el('bracket').innerHTML = stages
      .slice(4, 8)
      .map(
        (s, i) =>
          '<div class="card"><span>' +
          s[2] +
          '<small>' +
          teams[prefs.team] +
          ' v ' +
          ['River Town', 'Orchard FC', 'Lighthouse XI', 'Summit Wanderers'][i] +
          '</small>' +
          (c.step > i + 4
            ? 'Won'
            : c.step === i + 4
              ? 'Up next'
              : 'Awaiting qualification') +
          '</span></div>',
      )
      .join('')
    el('medals').textContent =
      '🏆 ' +
      c.titles +
      (c.titles === 1 ? ' cup · ' : ' cups · ') +
      (c.step >= 8
        ? 'Gold'
        : c.step >= 6
          ? 'Silver'
          : c.step >= 4
            ? 'Bronze'
            : 'Training') +
      ' · ' +
      c.step +
      '/8'
    if (c.step === 8) {
      el('again').hidden = false
      el('again').onclick = () => {
        write('cup', { ...c, step: 0, best: [] })
        location.reload()
      }
    }
    el('records').textContent =
      stages
        .filter((s) => read('record.' + s[0], 0))
        .map((s) => s[1] + ' · ' + read('record.' + s[0], 0) + ' ' + s[4])
        .join('   /   ') || 'Finish a round to set your first record.'
  }
  let audio
  document.addEventListener('pointerdown', unlock)
  document.addEventListener('keydown', unlock)
  function unlock() {
    if (prefs.sound && window.AudioContext) {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') audio.resume()
    }
  }
  function sound(type = 'kick') {
    if (!audio || !prefs.sound) return
    const [hz, end, length, volume] = {
      whistle: [1820, 1680, 0.29, 0.045],
      post: [720, 690, 0.45, 0.1],
      kick: [158, 44, 0.13, 0.2],
      grass: [380, 90, 0.08, 0.032],
      goal: [600, 300, 1.4, 0.09],
      net: [960, 120, 0.22, 0.08],
    }[type] || [145, 48, 0.13, 0.15]
    const t = audio.currentTime,
      g = audio.createGain()
    let src
    if (['goal', 'grass', 'net'].includes(type)) {
      src = audio.createBufferSource()
      const buffer = audio.createBuffer(
        1,
        Math.floor(audio.sampleRate * length),
        audio.sampleRate,
      )
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      src.buffer = buffer
      const filter = audio.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = hz
      src.connect(filter).connect(g)
    } else {
      src = audio.createOscillator()
      src.frequency.setValueAtTime(hz, t)
      src.frequency.exponentialRampToValueAtTime(end, t + length)
      src.connect(g)
    }
    g.connect(audio.destination)
    g.gain.setValueAtTime(volume, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.start(t)
    src.stop(t + length)
  }
  function modal(html) {
    const d = document.createElement('dialog')
    d.className = 'fc'
    d.innerHTML = html + '<form method="dialog"><button>Close</button></form>'
    document.body.append(d)
    d.onclose = () => d.remove()
    d.showModal()
    return d
  }
  function result(value, extra = '', metrics = {}) {
    if (!stage) return
    if (practice) {
      const panel = el('fc-result')
      if (panel) {
        panel.hidden = false
        panel.innerHTML =
          '<a class="action" href="?training">Practise again</a> <a href="./">Start a scored round</a>'
      }
      return
    }
    const passed = value >= stage[3],
      c = campaign()
    if (
      !room &&
      !duel &&
      !metrics.shared &&
      !query.has('blitz') &&
      !query.has('knockout')
    ) {
      const outcome =
        stage[4] === 'win'
          ? { wins: +!!value, losses: +!value }
          : { score: Math.floor(value) }
      window.SPAccount?.finish?.({
        ...outcome,
        ...metrics,
        titles: +(cup && c.step === 7 && index === 7 && passed),
      })
    }
    const text =
      stage[1] +
      ' · ' +
      (stage[4] === 'win' ? (value ? 'Won' : 'Lost') : value + ' ' + stage[4])
    if (value > read('record.' + slug, 0)) write('record.' + slug, value)
    let message = extra
    if (query.has('tournament') && slug === 'penalty-shootout') {
      let n = read('penaltyWins', 0)
      n = value ? n + 1 : 0
      message =
        n === 3
          ? '🏆 Penalty champions!'
          : value
            ? ['', 'Semi-final next', 'Final next'][n]
            : 'Eliminated. Start again in the quarter-finals.'
      write('penaltyWins', n % 3)
    }
    if (cup && c.step === index) {
      if (passed) {
        c.best.push(value)
        c.step++
        if (c.step === 8) c.titles++
        write('cup', c)
        message =
          c.step === 8
            ? '🏆 ' + teams[prefs.team] + ' win the SnackPack Cup!'
            : 'Through to ' + stages[c.step][2]
      } else message = 'Try again · need ' + stage[3] + ' ' + stage[4]
    }
    if (daily && stage === today)
      write('day.' + day, Math.max(read('day.' + day, 0), value))
    if (duel && !room && slug !== 'penalty-shootout') {
      if (!query.has('second')) {
        write('p1.' + slug, value)
        message = 'Pass the device to player two'
      } else {
        const first = read('p1.' + slug, 0)
        message =
          first +
          ' – ' +
          value +
          ' · ' +
          (first === value
            ? 'Draw'
            : first > value
              ? 'Player one wins'
              : 'Player two wins')
      }
    }
    if (room) FC.send?.({ score: value })
    const box = el('fc-result')
    if (!box) return
    box.hidden = false
    const rematch = room
      ? './'
      : duel
        ? href(
            slug,
            '?duel' +
              (query.has('knockout') ? '&knockout' : '') +
              (query.has('second') || index === 7 ? '' : '&second'),
          )
        : location.pathname + location.search
    box.innerHTML =
      '<b></b><div class="row"><a class="action">' +
      (room
        ? 'Leave room'
        : duel && index !== 7 && !query.has('second')
          ? 'Player two'
          : 'Play again') +
      '</a><a href="' +
      home +
      '#cup">Cup standings</a><button>Share</button></div>'
    box.querySelector('a').href = rematch
    const related = document.createElement('a')
    const suggestion = stages[[2, 4, 10, 6, 5, 7, 7, 10, 9, 8, 7][index]]
    related.href = href(suggestion[0])
    related.textContent = 'Try ' + suggestion[1] + ' →'
    box.append(related)
    box.querySelector('b').textContent = text + (message ? ' · ' + message : '')
    box.querySelector('button').onclick = async (e) => {
      const share =
        text +
        ' ' +
        (daily ? day : '') +
        ' ' +
        location.origin +
        href(
          slug,
          daily
            ? '?matchday'
            : slug === 'dribble-rush'
              ? '?race=' +
                encodeURIComponent(seed) +
                '&beat=' +
                value +
                '&ghost=' +
                (FC.ghost || '')
              : '',
        )
      if (window.SnackPackShare?.send) {
        const button = e.currentTarget
        SnackPackShare.send(share, {
          onStatus: (s) => (button.textContent = s),
          onManual: (s) => prompt('Copy your result', s),
        })
        return
      }
      try {
        await navigator.clipboard.writeText(share)
        e.target.textContent = 'Copied'
      } catch {
        prompt('Copy your result', share)
      }
    }
    if (cup && passed && c.step === index + 1 && c.step < 8) {
      const next = document.createElement('a')
      next.href = href(stages[c.step][0], '?cup')
      next.textContent = 'Next · ' + stages[c.step][1]
      next.className = 'action'
      box.querySelector('.row').prepend(next)
    }
    if (index === 7 && cup && passed && c.step === 8) {
      const d = modal(
        '<div class="trophy">🏆</div><h2>SnackPack Cup champions!</h2><p>' +
          teams[prefs.team] +
          ' · Eight stages complete</p><a href="' +
          home +
          '#cup">Trophy cabinet</a>',
      )
      if (!still())
        for (let i = 0; i < 36; i++) {
          const piece = document.createElement('span')
          piece.style.cssText =
            'position:absolute;top:0;width:6px;height:11px;background:' +
            ['#ffcb38', '#68f9a7', '#ff7060'][i % 3] +
            ';left:' +
            i * 2.7 +
            '%'
          d.append(piece)
          piece.animate(
            [
              { transform: 'translateY(-16px)' },
              { transform: 'translateY(320px) rotate(430deg)' },
            ],
            { duration: 1700, delay: i * 32 },
          ).onfinish = () => piece.remove()
        }
    }
    if (cup || daily || duel) box.scrollIntoView({ block: 'nearest' })
    sound(passed ? 'goal' : 'whistle')
  }
  function swipe(canvas, fn, min = 18) {
    let start, mid
    canvas.style.touchAction = 'none'
    function point(e) {
      const r = canvas.getBoundingClientRect()
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
    }
    canvas.addEventListener('pointerdown', (e) => {
      start = point(e)
      mid = []
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (start) mid.push(point(e))
    })
    canvas.addEventListener('pointercancel', () => (start = null))
    canvas.addEventListener('pointerup', (e) => {
      if (!start) return
      const [x, y] = point(e),
        dx = x - start[0],
        dy = y - start[1]
      const bend =
        (mid[Math.floor(mid.length / 2)]?.[0] ?? (x + start[0]) / 2) -
        (x + start[0]) / 2
      start = null
      if (Math.hypot(dx, dy) * canvas.clientWidth >= min)
        fn({ x, y, dx, dy, bend })
    })
  }
  function mount() {
    if (slug === 'football') collection()
    if (stage) {
      const game = document.querySelector('.game-stage') || el('kick')
      const bar = document.createElement('aside')
      bar.className = 'fc strip row'
      const otherModes = {
        'target-shooting-arena': '<a href="?blitz">30s time attack</a>',
        'keepy-uppy': '<a href="?blitz">60s rally</a>',
        'crossbar-challenge':
          '<a href="?knockout">First miss out</a><a href="?duel&knockout">Two-player elimination</a>',
        'soccer-trivia-sprint': '<a href="?matchday">Daily quiz</a>',
        'penalty-shootout': '<a href="?tournament">Penalty cup</a>',
      }
      const mode = query.has('blitz')
        ? 'Time attack'
        : query.has('tournament')
          ? 'Penalty cup'
          : query.has('knockout')
            ? 'Elimination'
            : cup
              ? 'Cup · ' + stage[2]
              : daily
                ? 'Daily · ' + day
                : practice
                  ? 'Practice'
                  : duel
                    ? 'Two players'
                    : 'Football'
      const versus = [1, 4, 7].includes(index)
      bar.innerHTML =
        '<a href="' +
        home +
        '">' +
        mode +
        ' ↗</a>' +
        (cup || daily
          ? '<b>Target · ' + stage[3] + ' ' + stage[4] + '</b>'
          : '') +
        '<details><summary>Club & modes</summary><div class="row">' +
        picker('team', 'Team', teams) +
        picker('ground', 'Pitch', grounds) +
        (index === 0
          ? picker(
              'ball',
              'Ball',
              read('record.keepy-uppy', 0) >= 10
                ? ['Classic', 'Gold', 'Ice']
                : ['Classic', 'Gold'],
            )
          : '') +
        '<label><input type="checkbox" data-fc="sound" ' +
        (prefs.sound ? 'checked' : '') +
        '> Sound</label><label><input type="checkbox" data-fc="still" ' +
        (prefs.still ? 'checked' : '') +
        '> Reduce motion</label>' +
        '<a href="' +
        home +
        '#cup">SnackPack Cup</a><a href="./">Classic</a>' +
        (otherModes[slug] || '') +
        (index < 8 ? '<a href="?training">Practice</a>' : '') +
        (versus ? '<a href="?duel">Two players</a>' : '') +
        ([0, 1, 2, 4, 5, 7, 9, 10].includes(index)
          ? '<button id="fc-host">Online friendly</button>'
          : '') +
        '</div></details><div id="fc-online" hidden></div>'
      game.before(bar)
      game.insertAdjacentHTML(
        'afterend',
        '<aside class="fc strip" id="fc-result" role="status" hidden></aside>',
      )
      if (index === 10 && (room || daily))
        bar.querySelector('[data-fc=team]').disabled = true
      if (el('fc-host') || room) import('./online.js').then((m) => m.connect())
      window.addEventListener('pageshow', (e) => {
        if (e.persisted && (cup || room || daily)) location.reload()
      })
    }
    document.querySelectorAll('[data-fc]').forEach(
      (control) =>
        (control.onchange = () => {
          prefs[control.dataset.fc] =
            control.type === 'checkbox'
              ? control.checked
              : Number(control.value)
          write('options', prefs)
          unlock()
          sound()
          if (slug === 'football') location.reload()
          document.dispatchEvent(new Event('clubchange'))
        }),
    )
  }
  document.addEventListener('DOMContentLoaded', mount)
  return {
    stages,
    teams,
    grounds,
    slug,
    stage,
    prefs,
    practice,
    cup,
    duel,
    daily,
    room,
    day,
    read,
    write,
    random,
    reset,
    result,
    modal,
    sound,
    still,
    swipe,
  }
})()
// Sample only an active shot. A replay never restarts simulation or changes scoring.
FC.film = function (canvas) {
  if (FC.still()) return
  const reel = []
  const until = performance.now() + 940
  const timer = setInterval(() => {
    const frame = document.createElement('canvas')
    frame.width = 360
    frame.height = (360 * canvas.height) / canvas.width
    frame.getContext('2d').drawImage(canvas, 0, 0, frame.width, frame.height)
    reel.push(frame)
    if (performance.now() < until) return
    clearInterval(timer)
    const bar = document.querySelector('.fc.strip')
    if (!bar || FC.still()) return
    let b = bar.querySelector('.replay')
    if (!b) {
      b = document.createElement('button')
      b.className = 'replay'
      b.textContent = 'Replay'
      bar.append(b)
    }
    b.onclick = () => {
      const d = FC.modal('<h2>Slow motion</h2><canvas></canvas>')
      const screen = d.querySelector('canvas')
      screen.width = frame.width
      screen.height = frame.height
      let i = 0
      const play = setInterval(() => {
        screen.getContext('2d').drawImage(reel[i++ % reel.length], 0, 0)
        if (!d.open) clearInterval(play)
      }, 120)
    }
  }, 60)
}
FC.decorate = function (ctx, w, h) {
  const ground = FC.prefs.ground
  const t = FC.still() ? 0 : performance.now() / 1000
  ctx.save()
  ctx.fillStyle = [
    'transparent',
    '#09245c6e',
    '#00436559',
    '#73593736',
    '#ffbf5770',
    '#e7faff75',
  ][ground]
  ctx.fillRect(0, 0, w, h)
  if (ground === 3 || ground === 4) {
    ctx.lineWidth = 2
    for (let x = 0; x < w; x += ground === 3 ? 18 : 42) {
      ctx.fillStyle = ground === 3 ? '#784a39' : '#ffc667'
      ctx.fillRect(x, 4, ground === 3 ? 13 : 30, ground === 3 ? 19 : 8)
      if (ground === 4) {
        ctx.fillStyle = '#168886'
        ctx.fillRect(x, 15, 42, 4)
      }
    }
  }
  if (ground === 1) {
    const light = ctx.createRadialGradient(
      w / 2,
      h * 0.55,
      0,
      w / 2,
      h * 0.55,
      w * 0.55,
    )
    light.addColorStop(0, '#ebffcf52')
    light.addColorStop(1, 'transparent')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, w, h)
  }
  if (ground === 2 || ground === 5) {
    ctx.fillStyle = '#ffffff9c'
    for (let i = 0; i < 90; i++)
      ctx.fillRect(
        (i * 53 + 10 * Math.sin(i + t) + w) % w,
        (i * 79 + t * (ground === 2 ? 320 : 35)) % h,
        2,
        ground === 2 ? 10 : 2,
      )
  }
  if (!['dribble-rush', 'kickabout'].includes(FC.slug)) {
    if (ground !== 3 && ground !== 4) {
      ctx.fillStyle = '#0a243f'
      ctx.fillRect(0, 0, w, 18)
      for (let x = 0; x < w; x += 6) {
        for (let i = 0; i < 2; i++) {
          const y = 4 + i * 8 + Math.sin(5 * t + x) * 2
          ctx.fillStyle = ['#fff', '#ffcd52', '#ed6771', '#70e2b0'][
            (i + x / 6) % 4
          ]
          ctx.fillRect(x, y, 4, 5)
        }
      }
    }
    for (let x = 20; x < w; x += w - 74) {
      ctx.fillStyle = '#f3fff4'
      ctx.fillRect(x, 1, 2, 24)
      ctx.fillStyle = '#f86c55'
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 32, 4 + Math.sin(t * 5) * 3)
      ctx.lineTo(x + 28, 14)
      ctx.lineTo(x, 12)
      ctx.fill()
    }
    ctx.fillStyle = '#082b36df'
    ctx.fillRect(w / 2 - 81, 0, 162, 20)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 12px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText(FC.teams[FC.prefs.team], w / 2, 14)
  }
  ctx.restore()
}
document.addEventListener('DOMContentLoaded', () => {
  const game = document.querySelector('.game-stage')
  if (!game) return
  if (FC.cup || FC.daily) game.scrollIntoView({ block: 'nearest' })
  game.addEventListener('click', (e) => {
    if (e.target.closest('[id$="-new"]'))
      document.getElementById('fc-result').hidden = true
  })
  if (FC.daily || FC.room || FC.duel || FC.cup)
    game
      .querySelectorAll(
        '[data-difficulty],[data-mode],[data-category],[data-smart]',
      )
      .forEach((b) => (b.disabled = true))
  const tips = {
    'penalty-shootout':
      'Tap inside the goal to place a shot. Avoid the frame. Swipe to dive.',
    'dribble-rush':
      'Swipe up to hop. Every 150 m, pick a lane for a breakaway finish.',
    'keepy-uppy':
      'Alternate left and right touches for a trick bonus. Reach 10 touches to unlock Ice.',
    'target-shooting-arena':
      'Swipe up to fire. Three hits in a row break the target for a bonus.',
    'free-kick-curl':
      'Swipe up from the ball to shoot. Bow the gesture sideways to bend the ball.',
    'goalkeeper-hero':
      'Swipe diagonally for a high or low diving save. Buttons cover both heights.',
    'header-hero': 'Aim wide for a diving header. Watch the timing ring.',
    'crossbar-challenge': 'Swipe up to shoot. A longer swipe adds power.',
  }
  const tip = tips[FC.slug]
  if (tip) {
    const p = document.createElement('p')
    p.className = 'game-hint'
    p.textContent = tip
    game.append(p)
  }
})
