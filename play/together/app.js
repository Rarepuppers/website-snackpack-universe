import {
  editions,
  ids,
  names,
  icons,
  descriptions,
  themes,
  limits,
  bots,
  lists,
  art,
} from './catalog.js'
import { active, room, update, snapshot, cpu, presets, today } from './room.js'
import { QR } from './vendor.js'
const $ = (x) => document.querySelector(x),
  main = $('main'),
  dialog = $('dialog'),
  q = new URLSearchParams(location.search)
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (a) => '&#' + a.charCodeAt(0) + ';')
const read = (key, d) => {
  try {
    return JSON.parse(localStorage.getItem('gn_' + key)) ?? d
  } catch {
    return d
  }
}
const save = (key, x) => {
  try {
    localStorage.setItem('gn_' + key, JSON.stringify(x))
  } catch {}
}
const btn = (name, cmd, x = '', cl = '') =>
  '<button class="' + cl + '" data-do="' + cmd + '" data-x="' + esc(x) + '">' + esc(name) + '</button>'
const pick = (key, arr, val) =>
  '<select aria-label="' +
  key +
  '" id="' +
  key +
  '">' +
  arr.map((x) => '<option ' + (x == val ? 'selected' : '') + '>' + esc(x) + '</option>').join('') +
  '</select>'
const row = (x) => '<div class="row">' + x + '</div>'
const size = (g) => [...new Set(limits(g))].join('–') + ' players'
const stats = read('stats', { played: 0, wins: 0, seen: [], types: [] }),
  prefs = read('prefs', { theme: 'lounge', sound: true })
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
let selected = ids.indexOf(q.get('game') || location.pathname.split('/').filter(Boolean)[2]),
  local,
  state,
  ws,
  code = '',
  tv = q.has('tv'),
  cover = false,
  filter = 0,
  color = 0,
  lastReaction = 0,
  notice,
  audio,
  music,
  beat = 0,
  retry,
  previous
const daily = (g) => g >= 15 && g <= 18
const url = () => location.origin + '/play/together/?room=' + code
const panels = ['All games', 'Party', 'Puzzles', 'Tabletop', 'Cards']
const headline = (g) => descriptions[g] || editions[g - 27] || 'Play a quick house edition with friends.'
function toast(x) {
  $('output').textContent = x
  clearTimeout(notice)
  notice = setTimeout(() => ($('output').textContent = ''), 2600)
}
function tone(f = 540, d = 0.1) {
  try {
    audio ??= new AudioContext()
    audio.resume()
    let o = audio.createOscillator(),
      a = audio.createGain()
    o.frequency.value = f
    o.connect(a)
    a.connect(audio.destination)
    a.gain.value = 0.043
    a.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d)
    o.start()
    o.stop(audio.currentTime + d)
  } catch {}
}
function theme() {
  document.body.classList.toggle('quiet', !!prefs.quiet)
  document.body.classList.toggle('tv', tv)
  document.documentElement.style.setProperty(
    '--bg',
    'url("/play/together/art/' + prefs.theme + '.webp")',
  )
  clearInterval(music)
  if (prefs.music)
    music = setInterval(() => tone([220, 330, 440, 494, 392, 330, 294, 247][beat++ % 8], 1.15), 740)
}
function modal(content) {
  dialog.innerHTML = '<div class="stack">' + content + btn('Done', 'hide') + '</div>'
  if (!dialog.open) dialog.showModal()
}
function settings() {
  modal(
    '<h2>Make it yours</h2>' +
      row(pick('theme', themes, prefs.theme)) +
      row(
        ['sound', 'music', 'quiet']
          .map((k, j) =>
            btn(
              ['Effects', 'Music', 'Reduced motion'][j] + (prefs[k] ? ' on' : ' off'),
              'toggle',
              k,
              prefs[k] ? 'mint' : '',
            ),
          )
          .join(''),
      ) +
      '<h3>On this device</h3><p>' +
      stats.played +
      ' rounds • ' +
      stats.wins +
      ' wins • ' +
      stats.types.length +
      ' games</p>' +
      row(
        [
          stats.played && '🎖 First night',
          stats.wins >= 3 && '🏆 Hat trick',
          stats.types.length >= 5 && '🎪 Explorer',
        ]
          .filter(Boolean)
          .join(' · '),
      ) +
      btn('Full screen', 'full') +
      '<p>Share room codes only with friends. The host can clear a round, remove a seat and close the room. Flags go to the host.</p>',
  )
}
function library() {
  return (
    '<section class="panel"><div class="bar"><h2>' +
    (state && !state.host ? 'Vote for the next game' : 'Pick a game') +
    '</h2><input type="search" id="search" placeholder="Find a game" aria-label="Find a game"></div>' +
    row(panels.map((p, j) => btn(p, 'filter', j, filter === j ? 'mint' : '')).join('')) +
    '<div class="shelf"></div></section>'
  )
}
function shelf() {
  if (!$('.shelf')) return
  let query = $('#search').value.toLowerCase()
  $('.shelf').innerHTML =
    ids
      .map((id, g) => {
        if (
          !names[g].toLowerCase().includes(query) ||
          (filter && filter !== (g < 15 ? 1 : g < 19 ? 2 : g < 47 ? 3 : 4))
        )
          return ''
        return (
          '<button class="cover ' +
          (g >= 27 ? 'classic' : '') +
          '" data-do="choose" data-x="' +
          g +
          '"><img loading="lazy" src="' +
          art[g] +
          '" alt="">' +
          esc(names[g]) +
          '<small>' +
          size(g) +
          (daily(g) ? ' • Daily' : '') +
          '</small></button>'
        )
      })
      .join('') || 'No matching games'
}
function intro() {
  const g = selected,
    has = g >= 0
  main.innerHTML =
    '<section class="hero"><img src="' +
    (has ? art[g] : '/play/together/art/party.webp') +
    '" alt=""><div class="stack"><small>' +
    (has ? size(g) + ' • Game Night' : 'Private tables • 62 games') +
    '</small><h1>' +
    esc(has ? names[g] : 'Game Night') +
    '</h1><p>' +
    (has ? headline(g) : 'Gather around one screen or invite friends to play from anywhere.') +
    '</p>' +
    row(
      btn('Create a room', 'host', '', 'primary') +
        btn('One device', 'local', '', 'mint') +
        (has && limits(g)[0] === 1 ? btn('Play solo', 'solo') : '') +
        (daily(g) ? btn('Daily challenge', 'daily') : ''),
    ) +
    '<form id="join"><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="123456" aria-label="Room code"><button>Join</button><button name="tv">TV view</button></form>' +
    (read('local', null) ? btn('Resume shared table', 'resume') : '') +
    (read('last', '') ? btn('Rejoin ' + read('last', ''), 'rejoin') : '') +
    '</div></section>' +
    library()
  shelf()
}
function connect(id, create = false) {
  clearTimeout(retry)
  code = id
  main.innerHTML =
    '<section class="panel"><h2>Connecting to ' +
    esc(id) +
    '…</h2><a href="/play/together/">Back to Game Night</a></section>'
  let socket = (ws = new WebSocket('wss://snackpack-game-night.snackpackuniverse.workers.dev/' + id))
  socket.onopen = () =>
    socket.send(
      JSON.stringify({
        type: 'hello',
        create,
        token: read('key' + id, ''),
        g: Math.max(0, selected),
        tv,
      }),
    )
  socket.onmessage = (e) => {
    let data = JSON.parse(e.data)
    if (data.token) {
      save('key' + id, data.token)
      save('last', id)
      return
    }
    let redraw =
      state?.rev !== data.rev ||
      state?.round !== data.round ||
      state?.players.length !== data.players.length ||
      !$('.play') ||
      data.report !== state?.report ||
      JSON.stringify(data.votes) !== JSON.stringify(state?.votes)
    state = data
    history.replaceState(null, '', url() + (tv ? '&tv=1' : ''))
    if (redraw) render()
    else if (data.reaction && data.reaction.at > lastReaction) {
      lastReaction = data.reaction.at
      toast(icons[data.players[data.reaction.i].avatar] + ' ' + presets[data.reaction.x])
    }
  }
  socket.onclose = (e) => {
    if (ws !== socket) return
    if (e.code === 4002) return host()
    if (e.code === 4001) {
      if (read('last', '') === id) save('last', '')
      state = null
      code = ''
      tv = false
      history.replaceState(null, '', '/play/together/')
      intro()
      toast(e.reason)
      return
    }
    toast('Connection lost • retrying')
    retry = setTimeout(() => connect(id, create && !state && !read('key' + id, '')), 3000)
  }
}
function host() {
  connect(String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)), true)
}
function openLocal(n, day = '') {
  local = room(Math.max(0, selected), n)
  sync()
  if (day || n === 1) send('start', { daily: day })
}
function privateTurn(r) {
  return (
    r.players.filter((p) => !p.cpu).length > 1 &&
    (r.g < 21 || [22, 23, 24, 25, 32, 33, 34, 35, 38, 46].includes(r.g) || r.g >= 47)
  )
}
function sync() {
  save('local', local)
  const i = active(local) || 0
  state = snapshot(local, i, true)
  render()
}
function send(type, extra = {}) {
  const m = { type, round: state?.round, rev: state?.rev, ...extra }
  if (!local) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m))
    return
  }
  let turn = active(local)
  if (update(local, type === 'timeout' ? -2 : state.i, m, true, true)) {
    if (
      privateTurn(local) &&
      local.game &&
      !local.game.done &&
      (turn !== active(local) || type === 'start') &&
      !local.players[active(local)].cpu
    )
      cover = true
    sync()
  }
}
function seatbar() {
  let { players, game: g, i, teams } = state
  return (
    '<div class="seatbar">' +
    players
      .map(
        (p, j) =>
          '<div class="seat ' +
          (g && !g.result && g.t === j ? 'active' : '') +
          '"><span>' +
          icons[p.avatar] +
          '</span>' +
          (p.cpu
            ? 'CPU'
            : !local && i === j
              ? 'You'
              : teams
                ? j % 2
                  ? 'Gold'
                  : 'Blue'
                : 'P' + (j + 1)) +
          ' <b>' +
          (g ? g.points[j] : p.total) +
          '</b></div>',
      )
      .join('') +
    '</div>'
  )
}
function invites() {
  if (!code) return ''
  return (
    '<div class="stack"><small>Invite code</small><h2>' +
    code +
    '</h2><img class="qr" alt="Scan to join">' +
    row(
      btn('Copy link', 'copy') +
        '<a class="btn" target="_blank" rel="noopener" href="' +
        url() +
        '&tv=1">TV view</a>',
    ) +
    '</div>'
  )
}
function lobby() {
  let { g, players: a, host: h, seconds, playlist, teams } = state,
    [min, max] = limits(g),
    rotate = max === 2 && state.tournament,
    valid = a.length >= min && (rotate || a.length <= max) && (bots.includes(g) || !a.some((p) => p.cpu))
  return (
    '<section class="panel table"><img src="' +
    art[g] +
    '" width="135" style="border-radius:26px" alt=""><small>' +
    size(g) +
    (g >= 27 ? ' • House edition' : '') +
    '</small><h2>' +
    esc(names[g]) +
    '</h2><p>' +
    headline(g) +
    '</p>' +
    seatbar() +
    (!tv
      ? row(
          btn('Choose fruit', 'fruit') +
            (h && max === 2
              ? btn(rotate ? 'Round robin on' : 'Round robin', 'rotate', '', rotate ? 'mint' : '')
              : ''),
        )
      : '') +
    (rotate ? '<p>Each pair plays once. Next pair advances the rotation.</p>' : '') +
    (h
      ? row(
          (local && a.length < (rotate ? 12 : max) ? btn('+ Player', 'add') : '') +
            (bots.includes(g) && a.length < max ? btn('+ CPU', 'bot') : '') +
            a
              .slice(1)
              .map((p, j) => btn('Remove ' + icons[p.avatar], 'remove', j + 1))
              .join(''),
        ) +
        row(
          pick('playlist', ['Free play', ...Object.keys(lists)], playlist || 'Free play') +
            pick(
              'timer',
              [30, 60, 90, 120].map((x) => x + ' sec'),
              seconds + ' sec',
            ) +
            btn(teams ? 'Teams on' : 'Teams off', 'teams'),
        ) +
        (playlist ? '<p>' + lists[playlist].map((x) => names[x]).join(' → ') + '</p>' : '') +
        (valid
          ? row(
              btn('Start game', 'start', '', 'primary') +
                (daily(g) ? btn('Daily race', 'dailyStart') : '') +
                '',
            )
          : '<p>Needs ' + size(g) + (!bots.includes(g) ? ' • human seats only' : '') + '</p>')
      : '<p>Waiting for the host to start…</p>') +
    '</section>'
  )
}
function board(v) {
  const { g } = state
  let html = ''
  if (v.forehead) html += '<h1>' + esc(v.forehead) + '</h1>'
  if (v.secret)
    html +=
      '<div class="secret">' +
      (g >= 47
        ? v.secret
            .split(' ')
            .map((x) => '<span class="card ' + (/[♦♥]/.test(x) ? 'red' : '') + '">' + esc(x) + '</span>')
            .join('')
        : esc(v.secret)) +
      '</div>'
  if (g === 18 && v.grid) {
    const places = {
      Tokyo: [140, 36],
      Paris: [2, 49],
      Sydney: [151, -34],
      London: [0, 51],
      Cairo: [31, 30],
      Lima: [-77, -12],
      Nairobi: [37, -1],
      Rome: [12, 42],
      Oslo: [11, 60],
      Seoul: [127, 38],
      Toronto: [-79, 44],
      Chicago: [-88, 42],
      Bangkok: [101, 14],
      Lisbon: [-9, 39],
      Athens: [24, 38],
      'Buenos Aires': [-58, -35],
      Wellington: [175, -41],
    }
    html +=
      '<svg viewBox="0 0 360 180" aria-label="Map of candidate cities"><image href="/play/together/art/earth.svg" width="360" height="180"/>' +
      v.grid.cells
        .map(({ label }, j) => {
          const [lon, lat] = places[label]
          let x = lon + 180,
            y = 90 - lat
          return (
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="2.2" class="' +
            (v.note.includes(label) ? 'marked' : '') +
            '"/><text class="pin" x="' +
            x +
            '" y="' +
            (y + (label === 'Paris' ? 9 : -4)) +
            '" text-anchor="middle">' +
            (j + 1) +
            '</text>'
          )
        })
        .join('') +
      '</svg>'
  }
  if (v.lines || v.golf)
    html +=
      '<canvas width="600" height="450" id="pad" aria-label="' +
      (v.golf ? 'Aim putt' : 'Drawing') +
      '"></canvas>'
  if (v.grid?.cells.length) {
    let { cols, cells } = v.grid
    html +=
      '<div class="board" style="--n:' +
      cols +
      '">' +
      cells
        .map(({ label }, j) => {
          let move = v.actions.find((x) => x.cell === j),
            tag = move ? 'button' : 'div'
          return (
            '<' +
            tag +
            ' class="cell ' +
            (move ? 'move ' : '') +
            (String(label).length > 3 || [8, 18, 34, 51, 52, 55, 59].includes(g) ? 'long ' : '') +
            (((j % cols) + Math.floor(j / cols)) % 2 ? 'alt ' : '') +
            (previous?.[j] !== label ? 'changed' : '') +
            '" ' +
            (move
              ? 'data-do="move" data-x="' +
                move.id +
                '" aria-label="' +
                esc(move.label) +
                ' ' +
                (j + 1) +
                '"'
              : '') +
            '>' +
            (g === 18 ? j + 1 + ' ' : '') +
            esc(label) +
            '</' +
            tag +
            '>'
          )
        })
        .join('') +
      '</div>'
    previous = cells.map((c) => c.label)
  }
  let actions = v.actions.filter((a) => a.cell < 0)
  html +=
    '<div class="row actions">' +
    actions
      .map((a) =>
        a.kind === 'draw'
          ? ['Ink', 'Red', 'Blue', 'Green']
              .map((x, j) => btn(x, 'ink', j, color === j ? 'mint' : ''))
              .join('')
          : a.kind === 'golf'
            ? ''
            : a.kind === 'text'
              ? '<form id="answer" data-id="' +
                a.id +
                '"><input name="word" required autocomplete="off" maxlength="65" aria-label="' +
                esc(a.label) +
                '"><button class="gold">' +
                esc(a.label) +
                '</button></form>'
              : btn(a.label, 'move', a.id, 'action'),
      )
      .join('') +
    '</div>'
  return html
}
function scores() {
  const { players, history, teams } = state
  let winners = players.map((p, j) => ({ j, total: p.total })).sort((a, b) => b.total - a.total)
  return (
    '<h3>Night standings</h3>' +
    winners
      .map(({ j, total }, k) => (k === 0 ? '🏆 ' : '') + icons[players[j].avatar] + ' ' + total)
      .join(' · ') +
    (teams
      ? '<p>' +
        ['Blue', 'Gold']
          .map((x, j) => x + ' ' + players.reduce((a, p, i) => a + (i % 2 === j ? p.total : 0), 0))
          .join(' • ') +
        '</p>'
      : '') +
    '<small>' +
    state.round +
    ' rounds • 3 win / 1 play</small>'
  )
}
function finish(v) {
  const { host: h, history, playlist, g, players, round, id, day, i } = state
  const win = history[0]?.win || [],
    list = lists[playlist] || [],
    next = list[(list.indexOf(g) + 1) % list.length]
  if (!tv && (!state.pair || state.pair.includes(i)) && !stats.seen.includes(id + round)) {
    stats.seen.unshift(id + round)
    stats.seen.length = Math.min(100, stats.seen.length)
    stats.played++
    if (win.includes(players[i]?.avatar)) stats.wins++
    if (!stats.types.includes(g)) stats.types.push(g)
    save('stats', stats)
    if (day === today() && v.points[i] > 0) window.SnackPackDaily.record(ids[g], v.points[i] + ' points')
    celebrate()
  }
  return (
    '<div class="podium"><small>Round ' +
    round +
    '</small><h2>' +
    win.map((j) => icons[j]).join(' ') +
    (!win.length ? 'Try again' : win.length > 1 ? ' • Tie' : ' wins!') +
    '</h2><p>' +
    esc(v.result) +
    '</p></div>' +
    scores() +
    row(
      btn('Save scorecard', 'score') +
        btn('Share', 'share') +
        (v.gallery?.length ? btn('Save gallery', 'gallery') : '') +
        (h
          ? btn(state.pair ? 'Next pair' : 'Rematch', 'start', '', 'gold') +
            btn('Lobby', 'clear') +
            (next != null ? btn('Next • ' + names[next], 'choose', next) : '')
          : ''),
    )
  )
}
function render() {
  const { g, game: v, players: a, host: h, report, reaction, i, votes } = state
  if (cover) {
    main.innerHTML =
      '<section class="panel table"><small>Pass the device</small><h1>' +
      icons[a[i].avatar] +
      '</h1><p>Only player ' +
      (i + 1) +
      ' should look now.</p>' +
      btn('Ready', 'ready', '', 'primary') +
      '</section>'
    return
  }
  let old = $('#answer input'),
    value = old?.value,
    focus = old && document.activeElement === old
  let done = v?.result
  let left = !v
    ? lobby()
    : '<section class="panel table g' +
      g +
      (g >= 47 ? ' cards' : '') +
      '" style="--surface:url(/play/table-art/' +
      (g < 15
        ? 'burgundy-baize'
        : g < 19
          ? 'navy-felt'
          : g < 27
            ? 'slate-stone'
            : g < 47
              ? 'walnut-wood'
              : 'classic-felt') +
      '-wide.webp)"><small>' +
      (state.day ? esc(state.day) : 'Round ' + state.round + (g >= 27 ? ' • House edition' : '')) +
      '</small><h2><img class="medal" src="' +
      art[g] +
      '" alt="">' +
      esc(names[g]) +
      '</h2>' +
      seatbar() +
      (done
        ? finish(v)
        : '<strong>' +
          (v.active ? 'Your turn' : icons[a[v.t].avatar] + ' playing') +
          ' <span id="clock"></span></strong><p>' +
          esc(v.help) +
          '</p>' +
          board(v) +
          '<p>' +
          esc(v.note) +
          '</p>') +
      '</section>'
  main.innerHTML =
    '<div class="play">' +
    left +
    '<aside class="panel">' +
    (report ? '<b>' + esc(report) + '</b>' : '') +
    (!v || tv ? invites() : '') +
    (!done ? scores() : '') +
    (Object.keys(votes).length
      ? '<h3>Next game votes</h3>' +
        Object.entries(votes)
          .map(([p, x]) => icons[a[p].avatar] + ' ' + esc(names[x]))
          .join(' • ')
      : '') +
    (!tv ? row(presets.map((p, j) => btn(p, 'react', j)).join('')) : '') +
    row(
      (state.history.length ? btn('Night results', 'recap') : '') +
        (h && v && !done ? btn('Clear round', 'confirmClear') : '') +
        (code && !tv ? btn('Flag', 'report') : '') +
        (local && h ? btn('Family group', 'family') : '') +
        btn('Leave', 'leave') +
        (code && h ? btn('Close room', 'close') : ''),
    ) +
    '</aside></div>' +
    (!tv ? library() : '')
  if (focus && $('#answer input')) {
    $('#answer input').value = value
    $('#answer input').focus()
  }
  if ($('.qr')) {
    let el = $('.qr')
    QR.toDataURL(url(), { margin: 2, width: 250 }).then((x) => (el.src = x))
  }
  if (v?.gallery && done) showGallery(v.gallery)
  if (reaction && reaction.at > lastReaction) {
    lastReaction = reaction.at
    toast(icons[a[reaction.i].avatar] + ' ' + presets[reaction.x])
  }
  if ($('#pad')) pad(v)
  shelf()
}
function showGallery(items) {
  const gallery = document.createElement('div')
  gallery.className = 'stack'
  for (const item of items) {
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 450
    for (const l of item.lines) stroke(canvas.getContext('2d'), l)
    let p = document.createElement('p')
    p.textContent = item.word + (item.caption ? ' → ' + item.caption : '')
    gallery.append(canvas, p)
  }
  $('.table').append(gallery)
}
function celebrate() {
  if (prefs.sound) [440, 550, 660].forEach((f, j) => setTimeout(() => tone(f, 0.4), j * 130))
  if (prefs.quiet || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let j = 0; j < 30; j++) {
    let x = document.createElement('span')
    x.className = 'spark'
    x.style.left = Math.random() * 96 + '%'
    x.style.animationDelay = Math.random() + 's'
    x.textContent = ['✨', '🎉', '⭐'][j % 3]
    document.body.append(x)
    setTimeout(() => x.remove(), 3200)
  }
}
function stroke(ctx, line) {
  ctx.beginPath()
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ['#201934', '#c63b3f', '#3568c8', '#187454'][line[0]] || 'black'
  for (let j = 1; j < line.length; j += 2) ctx.lineTo(line[j], line[j + 1])
  ctx.stroke()
}
function pad(v) {
  const canvas = $('#pad'),
    ctx = canvas.getContext('2d'),
    a = v.actions.find((a) => ['draw', 'golf'].includes(a.kind))
  const xy = (e) => {
    let b = canvas.getBoundingClientRect(),
      w = v.golf ? 400 : 600
    return [
      Math.round(Math.max(0, Math.min(w, ((e.clientX - b.left) * w) / b.width))),
      Math.round(Math.max(0, Math.min(0.75 * w, ((e.clientY - b.top) * w) / b.width))),
    ]
  }
  if (v.golf) {
    const { hole, pos, stage, path } = v.golf
    ctx.scale(1.5, 1.5)
    function frame(k) {
      ctx.clearRect(0, 0, 400, 300)
      ctx.fillStyle = ['#2a8563', '#a86f41', '#397997'][stage]
      ctx.globalAlpha = 0.72
      ctx.fillRect(0, 0, 400, 300)
      ctx.globalAlpha = 1
      ctx.fillStyle = '#fff8e8'
      ctx.fillRect(hole[0] - 1, hole[1] - 38, 2, 36)
      ctx.beginPath()
      ctx.moveTo(hole[0], hole[1] - 38)
      ctx.lineTo(hole[0] + 26, hole[1] - 30)
      ctx.lineTo(hole[0], hole[1] - 23)
      ctx.fillStyle = '#e44a39'
      ctx.fill()
      ctx.fillStyle = '#ffcf8b'
      ctx.fillRect(180, 65 + stage * 28, 40, 165 - stage * 28)
      function ball(x, y, r, c) {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 7)
        ctx.fill()
      }
      ball(...hole, 15, '#1b1733')
      pos.forEach(([x, y], p) => ball(x, y, 8, p === v.t ? 'white' : '#e9b452'))
      if (path && k < path.length && canvas.isConnected) {
        ball(...path[k], 7, 'white')
        requestAnimationFrame(() => frame(k + 3))
      }
    }
    frame(prefs.quiet || matchMedia('(prefers-reduced-motion: reduce)').matches ? 999 : 0)
    if (a) canvas.onpointerdown = (e) => send('play', { action: a.id, arg: xy(e) })
    return
  }
  v.lines.forEach((l) => stroke(ctx, l))
  if (!a) return
  let line
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    line = [color, ...xy(e)]
  }
  canvas.onpointermove = (e) => {
    if (line && line.length < 401) {
      line.push(...xy(e))
      stroke(ctx, line)
    }
  }
  canvas.onpointerup = (e) => {
    if (line) {
      if (line.length < 5) line.push(...xy(e))
      send('play', { action: a.id, arg: line })
      line = null
    }
  }
}
function download(gallery) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    items = state.game.gallery || []
  c.width = 680
  c.height = gallery ? items.length * 560 : 200 + state.players.length * 46
  x.fillStyle = '#fff4da'
  x.fillRect(0, 0, c.width, c.height)
  x.font = 'bold 25px system-ui'
  x.fillStyle = '#322141'
  if (gallery)
    items.forEach((item, j) => {
      x.save()
      x.translate(40, 560 * j + 50)
      x.fillText(item.word, 0, -10, 590)
      item.lines.forEach((l) => stroke(x, l))
      x.fillText(item.caption || '', 0, 480, 590)
      x.restore()
    })
  else {
    x.fillText('SnackPack • Game Night', 40, 60)
    x.fillText(state.round + ' rounds', 40, 115)
    state.players.forEach((p, j) =>
      x.fillText(icons[p.avatar] + '   ' + p.total + ' points', 40, 173 + j * 46),
    )
  }
  let link = document.createElement('a')
  link.download = gallery ? 'drawings.png' : 'game-night.png'
  link.href = c.toDataURL()
  link.click()
}
function options() {
  let list = $('#playlist').value
  send('options', {
    list: list === 'Free play' ? '' : list,
    seconds: parseInt($('#timer').value),
    teams: state.teams,
  })
}
document.onchange = (e) => {
  if (e.target.id === 'theme') {
    prefs.theme = e.target.value
    theme()
    save('prefs', prefs)
  }
  if (e.target.id === 'playlist' || e.target.id === 'timer') {
    let list = $('#playlist').value
    options()
    if (e.target.id === 'playlist' && lists[list]) send('set', { x: lists[list][0] })
  }
}
document.oninput = (e) => {
  if (e.target.id === 'search') shelf()
}
document.onsubmit = (e) => {
  e.preventDefault()
  let f = e.target
  if (f.id === 'join') {
    tv = e.submitter?.name === 'tv'
    theme()
    connect(f.elements.code.value)
  }
  if (f.id === 'answer') {
    let arg = f.elements.word.value
    f.reset()
    send('play', { action: f.dataset.id, arg })
  }
}
$('#settings').onclick = settings
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]')
  if (!b) return
  const { do: k, x } = b.dataset,
    j = Number(x)
  if (prefs.sound) tone()
  switch (k) {
    case 'host':
      host()
      break
    case 'rejoin':
      connect(read('last', ''))
      break
    case 'solo':
      openLocal(1)
      break
    case 'daily':
      openLocal(1, today())
      break
    case 'local':
      openLocal(Math.max(2, limits(Math.max(0, selected))[0]))
      break
    case 'resume':
      local = read('local')
      cover = !!local.game && !local.game.done && privateTurn(local) && !local.players[active(local)].cpu
      sync()
      break
    case 'ready':
      cover = false
      render()
      break
    case 'fruit':
      modal(
        '<h2>Choose your fruit</h2>' +
          row(
            icons
              .map((x, j) => (state.players.some((p) => p.avatar === j) ? '' : btn(x, 'avatar', j)))
              .join(''),
          ),
      )
      break
    case 'avatar':
      dialog.close()
      send('avatar', { x: j })
      break
    case 'toggle':
      prefs[x] = !prefs[x]
      save('prefs', prefs)
      theme()
      settings()
      break
    case 'hide':
      dialog.close()
      break
    case 'full':
      dialog.close()
      document.documentElement.requestFullscreen?.()
      break
    case 'filter':
      filter = j
      document
        .querySelectorAll('[data-do=filter]')
        .forEach((x) => x.classList.toggle('mint', +x.dataset.x === j))
      shelf()
      break
    case 'choose':
      if (!state) {
        selected = j
        history.replaceState(
          null,
          '',
          j < 27 ? '/play/together/' + ids[j] + '/' : '/play/together/?game=' + ids[j],
        )
        intro()
      } else send(state.host && (!state.game || state.game.result) ? 'set' : 'vote', { x: j })
      window.scrollTo(0, 0)
      break
    case 'dailyStart':
      send('start', { daily: today() })
      break
    case 'teams':
      state.teams = !state.teams
      options()
      break
    case 'add':
      send('joinSeat')
      break
    case 'move':
      send('play', { action: x })
      break
    case 'ink':
      color = j
      render()
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(url())
        toast('Invite copied')
      } catch {
        prompt('Invite link', url())
      }
      break
    case 'confirmClear':
      if (confirm('Clear this round and return to the lobby?')) send('clear')
      break
    case 'close':
      if (confirm('Close this room for everyone?')) send('close')
      break
    case 'leave':
      location.href = '/play/together/'
      break
    case 'report':
      send('report')
      toast('Flag sent to the host')
      break
    case 'recap':
      modal(
        '<div class="podium"><h2>Game Night</h2>' +
          scores() +
          '</div>' +
          row(btn('Save scorecard', 'score') + btn('Share', 'share')) +
          state.history
            .map(
              (entry, k) =>
                '<p>' +
                esc(names[entry.g]) +
                ' • ' +
                entry.win.map((x) => icons[x]).join(' ') +
                ' ' +
                entry.points.join(' / ') +
                '</p>',
            )
            .join(''),
      )
      break
    case 'score':
    case 'gallery':
      download(k === 'gallery')
      break
    case 'family': {
      const key = prompt('Family group name on this device')
      if (!key) break
      const group = read('family.' + key)
      if (group && !local.game && confirm('Load this group and standings?')) {
        local = group
        sync()
      } else {
        save('family.' + key, { ...local, game: null })
        toast('Group saved on this device')
      }
      break
    }
    case 'share': {
      let text =
        'SnackPack Game Night • ' +
        state.players.map((p, j) => icons[p.avatar] + ' ' + p.total).join(' · ')
      try {
        if (navigator.share) await navigator.share({ text })
        else {
          await navigator.clipboard.writeText(text)
          toast('Scores copied')
        }
      } catch {}
      break
    }
    default:
      send(k, { x: j })
  }
})
setInterval(() => {
  const g = state?.game
  if (!g || g.result) return
  if (g.deadline) {
    let left = Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000))
    if ($('#clock')) $('#clock').textContent = ' • ' + left + 's'
    if (local && !left) send('timeout')
  }
  if (local && cpu(local)) {
    cover = privateTurn(local) && !local.game.done && !local.players[active(local)].cpu
    sync()
  }
}, 500)
theme()
if (/^\d{6}$/.test(q.get('room'))) connect(q.get('room'))
else if (daily(selected) && q.has('daily')) openLocal(1, q.get('daily') || today())
else intro()
