import '/play/account.js'
import {
  daily,
  freeInput,
  newGame,
  portrait,
  cast,
  surfaces,
  formats,
  cooperative,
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
import { Chess, QR } from './vendor.js'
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
  '<button class="' +
  cl +
  '" data-do="' +
  cmd +
  '" data-x="' +
  esc(x) +
  '">' +
  esc(name) +
  '</button>'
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
let rehearsal = false,
  demoTV = false,
  launchPlan = false
const nights = {
  'Great Oak Family Night': [31, 62, 129, 46, 71, 30],
  'Friday Night Showdown': [63, 27, 39, 88, 62, 76],
  'The Great Quiz Show': [62, 69, 76, 63, 129],
  'Rainy Day Club': [129, 90, 91, 92, 96, 89],
  'School Holiday Special': [46, 76, 31, 84, 30, 62],
  'Grandparents’ Challenge': [46, 36, 32, 39, 54, 48, 127],
  'World Games Festival': [128, 43, 112, 113, 114, 44, 82],
  'The SnackPack Cup': [27, 42, 115, 116, 117, 29, 28],
}
const fits = (g, n) => limits(g)[0] <= n && limits(g)[1] >= n
function setPlan(list) {
  if (!list.length) return toast('Try another group size or theme')
  planned = list
  save('plan', list)
  $('[data-do=plan]').click()
}
let lastBall,
  seatFilter = 0,
  modeFilter = 'Any mode',
  planned = read('plan', [])
const url = (watch = false) =>
  location.origin +
  '/play/together/?room=' +
  code +
  (watch ? '&tv=1' : '') +
  ((watch ? state?.screen : state?.inviteKey)
    ? '#key=' + (watch ? state.screen : state.inviteKey)
    : '')
function profilePrefs() {
  try {
    return (
      JSON.parse(
        (sessionStorage.getItem('sp_tab_only') ? sessionStorage : localStorage).getItem(
          'arc-prefs-' + window.SPAccount.cached()?.profile?.libraryKey,
        ),
      ) || {}
    )
  } catch {
    return {}
  }
}
const rulesText = {
  26: '3 or 18 holes',
  28: 'Untimed or a custom turn clock',
  33: 'Automatic or manual fleet placement',
  34: 'Compact rack or two sets with jokers and a 30-point opening',
  46: 'Line, full card or four corners',
  47: 'Single hand or match with passing',
  48: 'Single hand or match scoring',
  53: '3 or 10 points',
  54: 'Quick hand or first to 121',
  129: '6 or 10 space milestones',
}
const hosts = (g) =>
  g === 129
    ? 4
    : [0, 1, 75].includes(g)
      ? 2
      : category(g) === 2
        ? 3
        : g === 62 || g === 69
          ? 5
          : g % 2
const cue = (g) =>
  prefs.hideHosts
    ? ''
    : '<span class="host-cue"><img src="' +
      '/play/together/art/host-' +
      hosts(g) +
      '.webp' +
      '" alt="">' +
      cast[hosts(g)] +
      '</span>'
const lengthOf = (g) =>
  [28, 35, 37, 44, 47, 48, 54, 55, 77, 78, 79, 82, 87, 112, 113, 126, 127].includes(g)
    ? 30
    : category(g) === 1
      ? 5
      : 10
const details = (g) =>
  [
    lengthOf(g) + ' min',
    bots.includes(g) ? 'CPU available' : '',
    cooperative.includes(g) ? 'Co-op' : '',
    freeInput.includes(g) ? 'Drawing or typing' : '',
    rulesText[g] || '',
  ]
    .filter(Boolean)
    .join(' · ')
var previousGame
let reconnect = 0

const panels = ['All games', 'Party', 'Puzzles', 'Tabletop', 'Cards']
const headline = (g) =>
  descriptions[g] || editions[g - 27] || 'Play a quick house edition with friends.'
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
  document.body.classList.toggle('contrast', !!prefs.contrast)
  document.documentElement.style.setProperty(
    '--bg',
    'url("/play/together/art/' + prefs.theme + '.webp")',
  )
  document.body.classList.toggle('material', !!prefs.surface && prefs.surface !== 'automatic')
  document.documentElement.style.setProperty(
    '--material',
    'url("/play/together/art/' + (prefs.surface || 'oak') + '.webp")',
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
      '<p>Room and playing surface</p>' +
      (state ? btn('Remember for ' + names[state.g], 'remember') : '') +
      row(
        pick('theme', themes, prefs.theme) +
          pick('surface', surfaces, prefs.surface || 'automatic'),
      ) +
      row(
        ['vibrate', 'caller', 'contrast', 'hideHosts']
          .map((k) => btn(k + (prefs[k] ? ' on' : ' off'), 'toggle', k))
          .join(''),
      ) +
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
    row(
      pick(
        'seats',
        ['Any group', ...Array.from({ length: 12 }, (_, j) => j + 1 + ' players')],
        seatFilter ? seatFilter + ' players' : 'Any group',
      ) +
        pick(
          'mode',
          [
            'Any mode',
            'New arrivals',
            'Cooperative',
            'Computer',
            'Daily',
            'Drawing',
            'Talking',
            'Quick games',
            'Strategy',
            'Teams',
            'Younger players',
            'Advanced',
          ],
          modeFilter,
        ),
    ) +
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
          (seatFilter && (limits(g)[0] > seatFilter || limits(g)[1] < seatFilter)) ||
          (state?.safe && freeInput.includes(g)) ||
          !{
            'Any mode': true,
            'New arrivals': g >= 127 || (g >= 62 && g < 97),
            Cooperative: cooperative.includes(g),
            Computer: bots.includes(g),
            Daily: daily(g),
            Drawing: [0, 1, 75].includes(g),
            Talking: category(g) === 1,
            'Quick games': [2, 9, 13, 14, 27, 41, 62, 64, 71, 74, 76, 88, 119].includes(g),
            Strategy: category(g) === 3,
            Teams: [8, 48, 53, 64, 77, 78, 82, 87, 125, 126].includes(g),
            'Younger players': [
              0, 2, 3, 26, 27, 30, 31, 46, 74, 75, 76, 84, 88, 90, 94, 95,
            ].includes(g),
            Advanced: [28, 37, 55, 77, 78, 82, 112, 113, 126].includes(g),
          }[modeFilter] ||
          (filter && filter !== category(g))
        )
          return ''
        return (
          '<button class="cover ' +
          (!newGame(g) ? 'classic' : '') +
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
    '<section class="hero"><img class="portrait" src="' +
    (has ? art[g] : '/play/together/art/host-0.webp') +
    '" alt=""><div class="stack"><small>' +
    (has ? size(g) + ' • Game Night' : 'Private tables • 130 games') +
    '</small><h1>' +
    esc(has ? names[g] : 'Game Night') +
    '</h1><p>' +
    (has
      ? headline(g) + ' ' + details(g) + ' · Free · No ads or sign-up'
      : 'Pass one device, share a live room or take turns across days. Free, with no ads or sign-up.') +
    '</p>' +
    row(
      btn('Create a room', 'host', '', 'primary') +
        btn('One device', 'local', '', 'mint') +
        '<a class="btn" href="/play/profile/#ar-room">Play Anytime</a>' +
        (g >= 97 && g <= 111 ? btn('Time trial', 'trial') : '') +
        (has && limits(g)[0] === 1 ? btn('Play solo', 'solo') : '') +
        (daily(g) ? btn('Daily challenge', 'daily') : ''),
    ) +
    '<form id="join"><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="123456" aria-label="Room code"><button>Join</button><button name="tv">TV view</button></form>' +
    row(
      btn('Party mode', 'partyMode') +
        btn('Daily showdown', 'dailySolo') +
        btn('Plan a night', 'plan') +
        btn('Host rehearsal', 'practice') +
        btn('Season & records', 'season') +
        '<a class="btn" href="/play/thirteen/">Thirteen ↗</a>',
    ) +
    '<a href="/snackverse/#website-play">Meet the hosts at Great Oak Meadow →</a>' +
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
  let socket = (ws = new WebSocket(
    'wss://snackpack-game-night.snackpackuniverse.workers.dev/' + id,
  ))
  socket.onopen = async () => {
    let ticket
    if (!tv && window.SPAccount?.signedIn())
      try {
        ticket = (await window.SPAccount.arcade({ action: 'ticket' })).ticket
      } catch {}
    if (socket.readyState !== 1) return
    socket.send(
      JSON.stringify({
        type: 'hello',
        qa: location.hostname === 'localhost' || location.hostname === '127.0.0.1' || q.has('qa'),
        returnWeek: Date.now() - read('hosted', 0) < 7 * 86400000,
        lineup: launchPlan ? planned : [],
        ticket,
        avatar: profilePrefs().portrait,
        invite: location.hash.slice(5),
        create,
        token: read('key' + id, ''),
        g: Math.max(0, selected),
        tv,
      }),
    )
  }
  socket.onmessage = (e) => {
    if (ws !== socket) return
    let data = JSON.parse(e.data)
    if (data.waiting) {
      main.innerHTML =
        '<section class="panel"><h2>Waiting for host approval</h2>' +
        (data.nextRound
          ? '<p>Round in progress. Keep this tab open to request a seat in the next round.</p>'
          : '') +
        '<p>Your request • ' +
        esc(data.waiting) +
        '</p><a href="/play/together/">Leave</a></section>'
      return
    }
    if (data.token) {
      if (create) save('hosted', Date.now())
      save('key' + id, data.token)
      save('last', id)
      return
    }
    let redraw =
      JSON.stringify(state?.requests) !== JSON.stringify(data.requests) ||
      state?.viewers !== data.viewers ||
      state?.owner !== data.owner ||
      JSON.stringify(state?.players) !== JSON.stringify(data.players) ||
      state?.rev !== data.rev ||
      state?.round !== data.round ||
      state?.players.length !== data.players.length ||
      !$('.play') ||
      data.report !== state?.report ||
      JSON.stringify(data.votes) !== JSON.stringify(state?.votes)
    if (data.game?.active && !state?.game?.active && prefs.vibrate) navigator.vibrate?.(45)
    acceptSnapshot(data)
    if (state.lineup?.length) planned = state.lineup
    reconnect = 0
    history.replaceState(null, '', tv ? location.href : url())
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
    reconnect = Date.now() + 3000
    toast('Connection lost • retrying in 3s')
    retry = setTimeout(() => connect(id, create && !state && !read('key' + id, '')), 3000)
  }
}
function host() {
  connect(String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)), true)
}
function openLocal(n, day = '') {
  local = room(Math.max(0, selected), n)
  const av = profilePrefs().portrait
  if (av != null) {
    if (av < n) local.players[av].avatar = 0
    local.players[0].avatar = av
  }
  sync()
  if (day || n === 1) send('start', { daily: day, race: q.get('challenge') })
}
function privateTurn(r) {
  return (
    r.players.filter((p) => !p.cpu).length > 1 &&
    (r.g < 21 || [22, 23, 24, 25, 32, 33, 34, 35, 38, 46].includes(r.g) || r.g >= 47)
  )
}
// Keep analytics optional if a blocker or offline connection prevents loading it.
import('../brain-offer.js').catch(() => {})
const counts = Promise.all([import('./counts.js'), import('../game-events.js').catch(() => {})])
  .then(([module]) => module.countRound, () => null)
function acceptSnapshot(next) {
  const previous = state, preview = rehearsal || tv || demoTV || q.has('qa')
  state = next
  counts.then(count => {
    count?.(previous, next, preview, (id, action) => {
      window.gameNightEvent?.(id, action)
      if (action === 'complete' && state === next && main.querySelector('.podium'))
        window.SnackPack?.askTip?.(main, id)
    })
  })
}
function sync() {
  if (!rehearsal) save('local', local)
  const i = active(local) || 0
  acceptSnapshot(snapshot(local, demoTV ? -1 : i, !demoTV))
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
          '"><img src="' +
          portrait(p.avatar) +
          '" alt="' +
          cast[p.avatar] +
          '" title="' +
          cast[p.avatar] +
          '"><span>' +
          icons[p.avatar] +
          '</span>' +
          (state.owner === j ? '♛ ' : '') +
          (p.ready ? '✓ ' : '') +
          (p.online === false ? (p.sub ? 'CPU • ' : 'Away • ') : '') +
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
  if (tv && code && !state.game && !state.locked && !state.rotated)
    return (
      '<div class="stack"><h2>' +
      esc(code) +
      '</h2><img class="qr" alt="Scan to join the lobby"></div>'
    )
  if (!code || tv) return ''
  return (
    '<div class="stack"><small>Invite code</small><h2>' +
    code +
    '</h2><img class="qr" alt="Scan to join">' +
    row(
      (state.inviteKey
        ? '<small>Use the new link or QR. The code alone no longer works.</small>'
        : '') +
        btn('Copy link', 'copy') +
        '<a class="btn" target="_blank" rel="noopener" href="' +
        url(true) +
        '">TV view</a>',
    ) +
    '</div>'
  )
}
function lobby() {
  let { g, players: a, host: h, seconds, playlist, teams } = state,
    [min, max] = limits(g),
    rotate = max === 2 && state.tournament,
    valid =
      !(state.safe && freeInput.includes(g)) &&
      a.length >= min &&
      (rotate || a.length <= max) &&
      (bots.includes(g) || !a.some((p) => p.cpu))
  return (
    '<section class="panel table"><img src="' +
    art[g] +
    '" width="135" style="border-radius:26px" alt=""><small>' +
    size(g) +
    (!newGame(g) ? ' • ' + state.rules + ' table' : '') +
    '</small><h2>' +
    esc(names[g]) +
    '</h2><p>' +
    headline(g) +
    ' ' +
    details(g) +
    '</p>' +
    seatbar() +
    (!tv
      ? row(
          btn('Character', 'fruit') +
            (local
              ? ''
              : btn(state.players[state.i]?.ready ? 'Ready ✓' : 'Ready up', 'readySeat')) +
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
              .map((p, j) =>
                j === state.owner ? '' : btn('Remove ' + cast[p.avatar], 'remove', j),
              )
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
        (state.lineup?.length
          ? '<p>Coming up · ' +
            state.lineup
              .map((j) => esc(names[j]) + (fits(j, a.length) ? '' : ' (needs ' + size(j) + ')'))
              .join(' → ') +
            '</p>'
          : '') +
        (playlist ? '<p>' + lists[playlist].map((x) => names[x]).join(' → ') + '</p>' : '') +
        (valid &&
        !local &&
        state.requireReady &&
        a.some((p, j) => j !== state.owner && !p.cpu && !p.ready)
          ? '<p>Waiting for ready players</p>'
          : valid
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
      (category(g) === 4
        ? v.secret
            .split(' ')
            .map(
              (x) =>
                '<span class="card ' + (/[♦♥]/.test(x) ? 'red' : '') + '">' + esc(x) + '</span>',
            )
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
  if (v.scene)
    html += '<img src="/play/together/art/' + v.scene + '.webp" width="220" alt="Caption prompt">'
  if (v.sound != null)
    html +=
      btn('▶ Listen', 'soundEffect', v.sound, 'mint') +
      '<details><summary>Visual sound clue</summary><p>' +
      [
        'Two high rings repeated',
        'A rapid low roll',
        'An upward swoop then a fall',
        'Steady ticking',
        'A low rumble',
        'Two descending chimes',
        'Rising pops',
        'Three long notes',
      ][v.sound] +
      '</p></details>'
  if (v.arena || v.lines || v.golf)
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
    list = planned.includes(g) && !playlist ? planned : lists[playlist] || [],
    next = list[(list.indexOf(g) + 1) % list.length]
  if (
    !rehearsal &&
    !tv &&
    (!state.pair || state.pair.includes(i)) &&
    !stats.seen.includes(id + round)
  ) {
    if (
      local &&
      players.length === 1 &&
      win.includes(players[i]?.avatar) &&
      read('lastProfileRound', '') === id + ':' + round
    )
      window.SPAccount?.report(ids[g], 'win')
    if (local && players.length===1 && read('lastProfileRound','')===id+':'+round)
      window.SPAccount?.finish?.(win.includes(players[i]?.avatar)?{wins:1}:{},ids[g])
    stats.seen.unshift(id + round)
    stats.seen.length = Math.min(100, stats.seen.length)
    stats.played++
    const records = read('records', [])
    records.unshift({
      g,
      at: Date.now(),
      win: win.includes(players[i]?.avatar),
      day,
      time: state.elapsed,
      score: v.points[i],
      race: state.race,
    })
    save('records', records.slice(0, 500))
    save('summary', {
      rounds: round,
      games: [...new Set(history.map((r) => r.g).reverse())].slice(0, 24),
    })
    if (win.includes(players[i]?.avatar)) stats.wins++
    if (!stats.types.includes(g)) stats.types.push(g)
    save('stats', stats)
    if (day === today() && v.points[i] > 0)
      window.SnackPackDaily.record(ids[g], v.points[i] + ' points')
    celebrate()
  }
  return (
    '<div class="podium"><small>Round ' +
    round +
    '</small><h2>' +
    win.map((j) => cast[j]).join(' ') +
    (!win.length ? 'Try again' : win.length > 1 ? ' • Tie' : ' wins!') +
    '</h2><p>' +
    esc(v.result) +
    '</p></div>' +
    awards() +
    scores() +
    row(
      (v.replay?.length ? btn('Replay moves', 'replay', 0) : '') +
        (state.race ? btn('Challenge a friend • ' + seconds(state.elapsed), 'challenge') : '') +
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
  const screen = state.id + '-' + state.round + '-' + (v?.result ? 'end' : v ? 'game' : 'lobby')
  if (screen !== render.screen || cover) {
    render.screen = screen
    window.scrollTo(0, 0)
  }
  if (rehearsal) {
    let bar = $('#trial-bar')
    if (!bar) {
      bar = document.createElement('div')
      bar.id = 'trial-bar'
      main.before(bar)
    }
    bar.innerHTML = row(
      'Practice only ' +
        btn(demoTV ? 'Player view' : 'Preview TV', 'previewTV') +
        '<a class="btn" href="/play/together/?game=' +
        ids[g] +
        '">End rehearsal</a>',
    )
  }
  if (cover) {
    main.innerHTML =
      '<section class="panel table"><small>Pass the device</small><h1>' +
      cast[a[i].avatar] +
      '</h1><p>Only player ' +
      (i + 1) +
      ' should look now.</p>' +
      btn('Ready', 'ready', '', 'primary') +
      '</section>'
    return
  }
  if (previousGame !== g) {
    previousGame = g
    const saved = prefs.tables?.[g]
    if (saved) {
      ;[prefs.theme, prefs.surface] = saved
      theme()
    }
  }
  let old = $('#answer input'),
    value = old?.value,
    focus = old && document.activeElement === old
  let done = v?.result
  // Shared-device multiplayer has no reliable link between a seat and the signed-in player.
  if (
    v &&
    local &&
    !rehearsal &&
    local.game.moves > 0 &&
    !tv &&
    a.length === 1 &&
    (!state.pair || state.pair.includes(i))
  ) {
    const key = state.id + ':' + state.round
    if (read('lastProfileRound', '') !== key) {
      save('lastProfileRound', key)
      window.SPAccount?.report(ids[g], 'start')
    }
  }
  if (
    v?.ball &&
    lastBall !== state.id + ':' + state.round + ':' + v.ball &&
    prefs.caller &&
    window.speechSynthesis
  ) {
    lastBall = state.id + ':' + state.round + ':' + v.ball
    speechSynthesis.speak(new SpeechSynthesisUtterance('Number ' + v.ball))
  }
  let left = !v
    ? lobby()
    : '<section class="panel table g' +
      g +
      (category(g) === 4 ? ' cards' : '') +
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
      (state.day
        ? esc(state.day)
        : 'Round ' + state.round + (!newGame(g) ? ' • ' + state.rules + ' table' : '')) +
      '</small><h2><img class="medal" src="' +
      art[g] +
      '" alt="">' +
      esc(names[g]) +
      '</h2>' +
      seatbar() +
      (g >= 97 && g <= 111 && !done && !tv
        ? btn(prefs.focusBoard ? 'Normal size' : 'Large board', 'focusBoard')
        : '') +
      (state.paused
        ? '<h2>Paused</h2>'
        : done
          ? finish(v)
          : '<strong>' +
            (v.active ? 'Your turn' : cast[a[v.t].avatar] + ' playing') +
            ' <span id="clock"></span></strong><p>' +
            esc(v.help) +
            '</p>' +
            (v.spin != null
              ? '<div class="wheel" style="--turn:' +
                -45 * v.spin +
                'deg">' +
                (v.spin || '★') +
                '</div>'
              : '') +
            (v.ball ? '<div class="called">' + v.ball + '</div>' : '') +
            board(v) +
            '<p>' +
            esc(v.note) +
            '</p>') +
      '</section>'
  const puzzle = g >= 97 && g <= 111 && v && !done
  main.innerHTML =
    '<div class="play' +
    (puzzle && prefs.focusBoard ? ' expanded' : '') +
    '">' +
    (tv
      ? '<div class="tv-banner">TV ' +
        esc(state.display || 'preview') +
        ' · ' +
        (done ? 'Round highlights' : v ? 'Now playing' : 'Meet the players') +
        '</div>'
      : '') +
    left +
    '<aside class="panel">' +
    (report ? '<b>' + esc(report) + '</b>' : '') +
    cue(g) +
    (tv
      ? ''
      : row(
          btn('How to play', 'helper') +
            ([28, 29, 42].includes(g) ? btn('Flip board', 'flip') : '') +
            (g === 28 ? btn('Coordinates', 'coords') : ''),
        )) +
    hostTools() +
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
  if (tv && v && !done && state.began && Date.now() - state.began < 3000) {
    const clock = document.createElement('span')
    const until = state.began + 3000
    clock.className = 'tv-countdown'
    main.append(clock)
    const tick = () => {
      const n = Math.ceil((until - Date.now()) / 1000)
      if (!clock.isConnected || n <= 0) return clock.remove()
      clock.textContent = n
      setTimeout(tick, 180)
    }
    tick()
  }
  if (v?.trail && !prefs.quiet && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const pits = document.querySelectorAll('.board .cell')
    v.trail.forEach((j, k) =>
      pits[j]?.animate(
        [{ transform: 'scale(1.16)', background: '#ffd451' }, { transform: 'scale(1)' }],
        { duration: 280, delay: Math.min(k * 90, 1200) },
      ),
    )
  }
  if ([28, 29, 42].includes(g) && v?.grid) {
    const board = $('.table .board')
    if (board) {
      if (prefs.flip) board.classList.add('flipped')
      if (g === 28 && prefs.coords)
        board
          .querySelectorAll('.cell')
          .forEach((cell, j) => (cell.dataset.coord = 'abcdefgh'[j % 8] + (8 - (j >> 3))))
    }
  }
  if (v?.lastCell != null)
    document.querySelectorAll('.board .cell')[v.lastCell]?.classList.add('landed')
  if (v?.star)
    document.querySelectorAll('.board .cell').forEach((x, j) => {
      let [c, r] = v.star[j]
      x.style.gridColumn = 1 + Math.round(2 * c) + ' / span 2'
      x.style.gridRow = r + 1
    })
  if (v?.gallery) showGallery(v.gallery)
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
      w = v.golf || v.arena ? 400 : 600
    return [
      Math.round(Math.max(0, Math.min(w, ((e.clientX - b.left) * w) / b.width))),
      Math.round(Math.max(0, Math.min(0.75 * w, ((e.clientY - b.top) * w) / b.width))),
    ]
  }
  if (v.arena) return arena(canvas, ctx, v, xy, a)
  if (v.golf) {
    const { hole, pos, stage, path } = v.golf
    ctx.scale(1.5, 1.5)
    function frame(k) {
      ctx.clearRect(0, 0, 400, 300)
      ctx.fillStyle = ['#2a8563', '#a86f41', '#397997'][stage % 3]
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
      ctx.fillRect(180, 65 + (stage % 3) * 28, 40, 165 - (stage % 3) * 28)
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
async function download(gallery) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    items = state.game?.gallery || []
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
    x.fillText(state.round + (state.round === 1 ? ' round' : ' rounds'), 40, 115)
    const ranked = [...state.players].sort((a, b) => b.total - a.total)
    await Promise.all(
      ranked.map(async (p, j) => {
        const y = 173 + j * 46
        const img = new Image()
        img.src = portrait(p.avatar)
        try {
          await img.decode()
          x.drawImage(img, 40, y - 32, 42, 42)
        } catch {
          x.fillText(icons[p.avatar], 40, y)
        }
        x.fillStyle = p.total === ranked[0].total ? '#975300' : '#322141'
        x.fillText(cast[p.avatar], 100, y, 320)
        x.fillText(p.total + (p.total === 1 ? ' point' : ' points'), 440, y, 200)
      }),
    )
  }
  let link = document.createElement('a')
  link.download = gallery ? 'drawings.png' : 'game-night.png'
  link.href = c.toDataURL()
  link.click()
}
function options() {
  let list = $('#playlist')?.value || state.playlist
  send('options', {
    list: list === 'Free play' ? '' : list,
    seconds: parseInt($('#timer')?.value) || state.seconds,
    format: $('#format')?.value,
    rules: $('#rules')?.value,
    teams: state.teams,
  })
}
document.onchange = (e) => {
  if (e.target.id === 'seats' || e.target.id === 'mode') {
    seatFilter = parseInt($('#seats').value) || 0
    modeFilter = $('#mode').value
    shelf()
  }
  if (['rules', 'format'].includes(e.target.id)) options()
  if (e.target.id === 'surface') {
    prefs.surface = e.target.value
    theme()
    save('prefs', prefs)
  }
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
    case 'remember':
      prefs.tables ??= {}
      prefs.tables[state.g] = [prefs.theme, prefs.surface]
      save('prefs', prefs)
      toast('Table saved')
      break
    case 'practice':
      rehearsal = true
      if (selected < 0) selected = 62
      local = room(selected, Math.min(limits(selected)[1], Math.max(2, limits(selected)[0])))
      if (bots.includes(selected)) local.players.slice(1).forEach((p) => (p.cpu = true))
      sync()
      modal(
        '<h2>Rehearse ' +
          esc(names[selected]) +
          '</h2><p>' +
          esc(headline(selected)) +
          '</p><p>' +
          esc(details(selected)) +
          '</p><p>Try the controls and scoring. ' +
          (bots.includes(selected)
            ? 'Computer players fill the other seats.'
            : 'Play each practice seat in turn.') +
          ' Scores and records stay out of your real night.</p>' +
          btn('Start practice', 'practiceStart'),
      )
      break
    case 'practiceStart':
      dialog.close()
      send('start')
      break
    case 'previewTV':
      tv = demoTV = !demoTV
      cover = false
      theme()
      sync()
      break
    case 'removeTV':
      if (confirm('Disconnect this TV and rotate the TV invitation? Other screens stay connected.'))
        send(k, { x })
      break
    case 'themeNight': {
      const n = Number($('#groupSize').value),
        mins = parseInt($('#duration').value)
      let left = mins
      setPlan(
        nights[$('#nightPack').value].filter(
          (g) => fits(g, n) && lengthOf(g) <= left && (left -= lengthOf(g)) >= 0,
        ),
      )
      break
    }
    case 'admit':
    case 'deny':
      send(k, { x })
      break
    case 'renew':
    case 'resetTV':
      if (
        confirm(
          k === 'renew'
            ? 'Require a new link for future joins? Existing seats stay.'
            : 'Disconnect all TVs and replace their link?',
        )
      )
        send(k)
      break
    case 'generate': {
      const n = Number($('#groupSize').value),
        minutes = parseInt($('#duration').value),
        style = $('#style').value,
        ages = $('#audience').value,
        mood = $('#mood').value
      const options = ids
        .map((_, g) => g)
        .filter(
          (g) =>
            limits(g)[0] <= n &&
            limits(g)[1] >= n &&
            lengthOf(g) <= minutes &&
            (ages === 'Adults' || !freeInput.includes(g)) &&
            (ages !== 'Kids' ||
              [2, 15, 22, 26, 27, 30, 31, 36, 40, 46, 62, 69, 76, 84, 88, 89, 92, 129].includes(
                g,
              )) &&
            (mood === 'Any mood' ||
              (mood === 'Cooperative'
                ? cooperative.includes(g)
                : mood === 'Silly'
                  ? category(g) === 1
                  : mood === 'Relaxed'
                    ? lengthOf(g) <= 10
                    : !cooperative.includes(g))) &&
            (style === 'Family'
              ? !freeInput.includes(g) &&
                [
                  2, 15, 22, 23, 26, 27, 30, 31, 36, 39, 40, 46, 62, 63, 69, 71, 74, 76, 84, 88, 89,
                  90, 92, 94, 95, 129,
                ].includes(g)
              : style === 'Co-op'
                ? cooperative.includes(g)
                : style === 'Talking'
                  ? category(g) === 1
                  : style === 'Tabletop'
                    ? category(g) === 3
                    : style === 'Drawing'
                      ? [0, 1, 75].includes(g)
                      : true),
        )
      let left = minutes,
        plan = []
      while (options.length && left > 0) {
        const g = options.splice(Math.floor(Math.random() * options.length), 1)[0]
        if (lengthOf(g) <= left) {
          plan.push(g)
          left -= lengthOf(g)
        }
      }
      if (!plan.length) {
        toast('Try another group size or style')
        return
      }
      plan.sort((a, b) => lengthOf(a) - lengthOf(b))
      planned = plan
      save('plan', plan)
      $('[data-do=plan]').click()
      break
    }
    case 'helper':
      modal(
        '<h2>How to play</h2><p>' +
          esc(headline(state.g)) +
          '</p><p>' +
          esc(details(state.g)) +
          '</p><p>' +
          esc(state.game?.help || '') +
          '</p>',
      )
      break
    case 'flip':
      prefs.flip = !prefs.flip
      save('prefs', prefs)
      render()
      break
    case 'coords':
      prefs.coords = !prefs.coords
      save('prefs', prefs)
      render()
      break
    case 'season':
      season()
      break
    case 'trial':
      openLocal(1)
      break
    case 'challenge': {
      const u = new URL('/play/together/', location.origin)
      u.search = new URLSearchParams({
        game: ids[state.g],
        challenge: state.race,
        time: state.elapsed,
      })
      try {
        await navigator.clipboard.writeText(u.href)
        toast('Challenge link copied')
      } catch {
        modal('<p>' + esc(u.href) + '</p>')
      }
      break
    }
    case 'replay': {
      let moves = state.game.replay,
        c = new Chess()
      moves.slice(0, j).forEach((m) => c.move(m))
      modal(
        '<h2>Move ' +
          j +
          ' / ' +
          moves.length +
          '</h2><div class="board" style="--n:8">' +
          c
            .board()
            .flat()
            .map(
              (a, k) =>
                '<span class="cell ' +
                ((k + (k >> 3)) % 2 ? 'alt' : '') +
                '">' +
                (a
                  ? String.fromCodePoint((a.color === 'w' ? 9812 : 9818) + 'kqrbnp'.indexOf(a.type))
                  : '') +
                '</span>',
            )
            .join('') +
          '</div>' +
          row(
            (j ? btn('Previous', 'replay', j - 1) : '') +
              (j < moves.length ? btn(moves[j] + ' →', 'replay', j + 1) : ''),
          ),
      )
      break
    }
    case 'archive':
      dialog.close()
      selected = Number(x.split('/')[0])
      openLocal(1, x.split('/')[1])
      break
    case 'hostSeat':
      send('host', { x: j })
      break
    case 'readySeat':
      send('ready')
      break
    case 'soundEffect':
      mysterySound(j)
      break
    case 'partyMode':
      selected = 62
      host()
      break
    case 'dailySolo':
      selected = daily(selected) ? selected : 62
      openLocal(1, today())
      break
    case 'plan':
      modal(
        '<h2>Plan a night</h2><p>Choose the group size and time, then pick a theme or customise your lineup. Times are estimates.</p>' +
          row(
            pick(
              'groupSize',
              Array.from({ length: 11 }, (_, j) => j + 2),
              4,
            ) + pick('duration', ['15 min', '30 min', '60 min', '120 min'], '30 min'),
          ) +
          row(
            pick('nightPack', Object.keys(nights), 'Great Oak Family Night') +
              btn('Use theme', 'themeNight'),
          ) +
          '<h3>Custom lineup</h3>' +
          row(
            pick('audience', ['Mixed ages', 'Kids', 'Family', 'Adults'], 'Mixed ages') +
              pick(
                'mood',
                ['Any mood', 'Relaxed', 'Competitive', 'Silly', 'Cooperative'],
                'Any mood',
              ) +
              pick(
                'style',
                ['Family', 'Co-op', 'Talking', 'Drawing', 'Tabletop', 'Anything'],
                'Anything',
              ) +
              btn('Suggest lineup', 'generate'),
          ) +
          '<p>' +
          planned.reduce((n, g) => n + lengthOf(g), 0) +
          ' min • ' +
          planned.map((g) => esc(names[g])).join(' → ') +
          '</p>' +
          pick('planGame', names, names[62]) +
          row(
            btn('Add game', 'planAdd') +
              btn('Clear', 'planReset') +
              (planned.length
                ? btn('Rotate order', 'shufflePlan') + btn('Host playlist', 'plannedHost')
                : ''),
          ),
      )
      break
    case 'shufflePlan':
      planned = planned.slice(1).concat(planned.slice(0, 1))
      save('plan', planned)
      $('[data-do=plan]').click()
      break
    case 'planAdd':
      if (planned.length >= 24) return toast('Playlist full')
      planned.push(names.indexOf($('#planGame').value))
      save('plan', planned)
      $('[data-do=plan]').click()
      break
    case 'planReset':
      planned = []
      save('plan', planned)
      $('[data-do=plan]').click()
      break
    case 'plannedHost':
      dialog.close()
      selected = planned[0]
      launchPlan = true
      host()
      break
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
      cover =
        !!local.game && !local.game.done && privateTurn(local) && !local.players[active(local)].cpu
      sync()
      break
    case 'ready':
      cover = false
      render()
      break
    case 'fruit':
      modal(
        '<h2>Choose a character</h2>' +
          row(
            icons
              .map((x, j) =>
                state.players.some((p) => p.avatar === j)
                  ? ''
                  : '<button data-do="avatar" data-x="' +
                    j +
                    '"><img width="48" height="48" src="' +
                    portrait(j) +
                    '" alt=""><br>' +
                    cast[j] +
                    '</button>',
              )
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
          newGame(j) ? '/play/together/' + ids[j] + '/' : '/play/together/?game=' + ids[j],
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
    case 'focusBoard':
      prefs.focusBoard = !prefs.focusBoard
      save('prefs', prefs)
      render()
      break
    case 'repeatNight':
      planned = [
        ...new Set(
          state.history
            .slice()
            .reverse()
            .map((entry) => entry.g),
        ),
      ].slice(0, 24)
      save('plan', planned)
      dialog.close()
      send('options', { list: '', lineup: planned, teams: state.teams })
      send('set', { x: planned[0] })
      break
    case 'recap':
      modal(
        '<div class="podium"><h2>Game Night</h2>' +
          awards() +
          scores() +
          '</div>' +
          row(
            (state.host && state.history.length && (!state.game || state.game.result)
              ? btn('Play lineup again', 'repeatNight')
              : '') +
              (state.game?.replay?.length ? btn('Replay moves', 'replay', 0) : '') +
              (state.race
                ? btn('Challenge a friend • ' + seconds(state.elapsed), 'challenge')
                : '') +
              btn('Save scorecard', 'score') +
              btn('Share', 'share'),
          ) +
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
  if (reconnect > Date.now())
    toast('Reconnecting in ' + Math.ceil((reconnect - Date.now()) / 1000) + 's')
  const g = state?.game
  if (!g || g.result || state.paused) return
  if (state.race && $('#clock')) {
    let goal = Number(q.get('time')),
      ms = Date.now() - state.began
    $('#clock').textContent =
      ' • ' + seconds(ms) + (goal > 0 && Number.isFinite(goal) ? ' • Beat ' + seconds(goal) : '')
  }
  if (g.deadline) {
    let left = Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000))
    if ($('#clock')) $('#clock').textContent = ' • ' + left + 's'
    if (local && !left) send('timeout')
  }
  if (local && cpu(local)) {
    cover = !demoTV && privateTurn(local) && !local.game.done && !local.players[active(local)].cpu
    sync()
  }
}, 500)
if (profilePrefs().visual) [prefs.quiet, prefs.contrast, prefs.hideHosts] = profilePrefs().visual
theme()
if (/^\d{6}$/.test(q.get('room'))) connect(q.get('room'))
else if (daily(selected) && q.has('daily')) openLocal(1, q.get('daily') || today())
else {
  intro()
  if (q.has('planner')) $('[data-do=plan]')?.click()
}
window.addEventListener('online', () => {
  if (code && ws?.readyState === 3) {
    clearTimeout(retry)
    connect(code)
  }
})
function category(g) {
  if (g === 129) return 1
  if (g === 128) return 3
  if (g < 15 || (g >= 62 && g <= 76)) return 1
  if (g < 19 || (g >= 97 && g <= 111)) return 2
  if ((g >= 47 && g <= 61) || (g >= 77 && g <= 87) || g >= 122) return 4
  return 3
}
function hostTools() {
  const { host, players, owner, game, format, matches } = state
  let enabled = !game || game.result
  let table = matches.length
    ? '<details><summary>' +
      esc(format) +
      ' • ' +
      matches.length +
      ' games</summary>' +
      matches
        .map(
          ([a, b, w]) =>
            '<p>' +
            icons[players[a]?.avatar] +
            ' vs ' +
            icons[players[b]?.avatar] +
            ' • ' +
            (w < 0 ? 'Tie' : icons[players[w]?.avatar] + ' won') +
            '</p>',
        )
        .join('') +
      '</details>'
    : ''
  if (state.champion != null)
    table += '<h3>🏆 ' + cast[players[state.champion].avatar] + ' wins the series</h3>'
  if (!host) return table
  let controls = enabled
    ? (rulesText[state.g]
        ? pick(
            'rules',
            state.g === 28
              ? ['Quick', 'Custom']
              : state.g === 46
                ? ['Quick', 'Classic', 'Custom']
                : ['Quick', 'Classic'],
            state.rules,
          )
        : '') +
      pick('format', formats, state.format) +
      btn(state.locked ? 'Unlock room' : 'Lock room', 'locked') +
      btn(state.allowTV ? 'Disable spectators' : 'Allow spectators', 'allowTV') +
      btn(state.safe ? 'Open prompts' : 'Preset games only', 'safe') +
      (state.g >= 97 && state.g <= 111 ? btn(state.coop ? 'Co-op on' : 'Co-op off', 'coop') : '')
    : btn(state.paused ? 'Resume' : 'Pause', 'pause')
  if (!local) {
    controls +=
      btn('Replace player link', 'renew') +
      btn('Reset TV links (' + (state.viewers || 0) + ')', 'resetTV') +
      (state.displays || []).map((x) => btn('Remove TV ' + x.slice(0, 4), 'removeTV', x)).join('')
    if (enabled)
      controls +=
        btn(state.approval ? 'Approval on' : 'Require approval', 'approval') +
        btn(state.requireReady ? 'Ready required' : 'Require ready', 'requireReady')
    table += (state.requests || [])
      .map((x) =>
        row(
          (enabled
            ? btn('Admit ' + x.slice(0, 5), 'admit', x)
            : 'Waiting for next round · ' + x.slice(0, 5)) + btn('Decline', 'deny', x),
        ),
      )
      .join('')
  }
  if (!local)
    controls += players
      .map((p, j) =>
        j !== owner && p.online && !p.cpu ? btn('Host → ' + cast[p.avatar], 'hostSeat', j) : '',
      )
      .join('')
  return (
    table +
    '<details class="controls"><summary>Host controls</summary>' +
    row(controls) +
    '</details>'
  )
}
function arena(canvas, ctx, v, xy, action) {
  const { tank, balls, start, path, hp } = v.arena
  ctx.scale(1.5, 1.5)
  function draw(j) {
    ctx.fillStyle = tank ? '#b99160' : '#ebcc93'
    ctx.fillRect(0, 0, 400, 300)
    function disc(x, y, r, c) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let x of [14, 386]) for (let y of [14, 286]) disc(x, y, 14, '#452532')
    balls.forEach(([x, y], k) => {
      if (tank && !hp[k]) return
      disc(x, y, tank ? 16 : 10, tank ? '#263d43' : k % 2 ? '#a42821' : '#fff2d2')
      if (tank) {
        ctx.fillStyle = '#fff'
        ctx.font = '13px sans-serif'
        ctx.fillText(k + 1 + ' • ' + hp[k], x - 13, y + 4)
      }
    })
    disc(...start, 7, '#ffbf35')
    if (path && j < path.length && canvas.isConnected) {
      disc(...path[j], 6, '#e93521')
      requestAnimationFrame(() => draw(j + 3))
    }
  }
  draw(prefs.quiet || matchMedia('(prefers-reduced-motion: reduce)').matches ? 999 : 0)
  if (action) canvas.onpointerdown = (e) => send('play', { action: action.id, arg: xy(e) })
}
function mysterySound(k) {
  audio ??= new AudioContext()
  audio.resume()
  const notes = [
    [1200, 1600, 1200, 1600],
    [84, 90, 95, 95, 90, 80, 85, 90],
    [350, 1100],
    [900, 600, 900, 600],
    [42, 51, 45, 36],
    [660, 523],
    [390, 590, 860, 1150],
    [390, 390, 390],
  ][k]
  notes.forEach((f, j) => {
    let o = audio.createOscillator(),
      a = audio.createGain(),
      at = audio.currentTime + j * [0.16, 0.06, 0.36, 0.5, 0.11, 0.42, 0.14, 0.3][k],
      d = [0.8, 0.06, 0.4, 0.04, 0.5, 1, 0.12, 0.45][k]
    o.type = k === 4 ? 'sawtooth' : k === 7 ? 'triangle' : 'sine'
    o.frequency.value = f
    if ([2, 6].includes(k))
      o.frequency.exponentialRampToValueAtTime(k === 6 ? f * 1.6 : j ? 340 : 1100, at + d)
    o.connect(a)
    a.connect(audio.destination)
    a.gain.setValueAtTime(0.1, at)
    a.gain.exponentialRampToValueAtTime(0.001, at + d)
    o.start(at)
    o.stop(at + d)
  })
}

function seconds(ms) {
  return (Math.max(0, ms || 0) / 1000).toFixed(1) + 's'
}
function season() {
  const records = read('records', []),
    now = new Date(),
    mid = Date.parse(today()),
    d = 86400000,
    monday = mid - ((now.getUTCDay() + 6) % 7) * d
  const tally = (label, since) => {
    const games = records.filter((x) => x.at >= since)
    return (
      '<p>' +
      label +
      ' • ' +
      games.length +
      ' played • ' +
      games.filter((x) => x.win).length +
      ' wins</p>'
    )
  }
  const schedule = ids.map((_, g) => g).filter(daily)
  modal(
    '<h2>Season & records</h2><small>Last 500 rounds on this device</small>' +
      tally('Month', Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)) +
      tally('Week', monday) +
      tally('Weekend', monday + 5 * d) +
      '<h3>Seven days of challenges</h3>' +
      Array.from({ length: 7 }, (_, j) => {
        const day = new Date(mid - j * d).toISOString().slice(0, 10)
        const g = schedule[(mid / d - j) % schedule.length]
        return btn(
          day +
            ' • ' +
            names[g] +
            (records.some((x) => x.g === g && x.day === day && x.win) ? ' ✓' : ''),
          'archive',
          g + '/' + day,
        )
      }).join('') +
      '<h3>Fastest finishes</h3>' +
      Array.from(new Set(records.filter((x) => x.race && x.win).map((x) => x.g)))
        .map(
          (g) =>
            '<p>' +
            esc(names[g]) +
            ' • ' +
            seconds(
              Math.min(...records.filter((x) => x.g === g && x.race && x.win).map((x) => x.time)),
            ) +
            '</p>',
        )
        .join(''),
  )
}

function awards() {
  const ranked = state.players.map((p, j) => ({ ...p, j })).sort((a, b) => b.total - a.total)
  return (
    '<div class="awards">' +
    ranked
      .map(
        (p, k) =>
          '<div><img src="' +
          portrait(p.avatar) +
          '" alt=""><b>' +
          cast[p.avatar] +
          '</b><small>' +
          (p.total === ranked[0].total
            ? 'Night leader'
            : state.history[0]?.win.includes(p.avatar)
              ? 'Round winner'
              : p.j === state.owner
                ? 'Host extraordinaire'
                : state.history.some((x) => x.win.includes(p.avatar))
                  ? 'Game winner'
                  : 'Team spirit') +
          '</small></div>',
      )
      .join('') +
    '</div>'
  )
}
