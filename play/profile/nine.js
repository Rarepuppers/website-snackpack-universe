import { library } from '../library-data.js'
import { names, portrait, cast } from '../together/catalog.js'
const scenes = [
  'Great Oak Treehouse',
  'Attic Arcade',
  'Family Living Room',
  'Rainy Cabin',
  'Grandparents’ Games Room',
  'School Games Club',
  'Beach House',
  'Retro Arcade',
  'Rooftop Lounge',
  'Winter Fireplace',
  'Glasshouse',
  'Observatory',
  'Dashboard only',
]
const symbols = ['🌳', '🌙', '🎻', '🎨', '🎲', '🏅', '🪁', '🏝️', '🦊', '🦉']
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const btn = (a, label, id = '') =>
  '<button type="button" data-nine="' +
  a +
  '" data-value="' +
  esc(id) +
  '">' +
  esc(label) +
  '</button>'
const opts = (a, n) =>
  a
    .map(
      (s, i) =>
        '<option value="' + i + '" ' + (i === n ? 'selected' : '') + '>' + esc(s) + '</option>',
    )
    .join('')
const read = (k, d = []) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d
  } catch {
    return d
  }
}
const date = (t) => new Date(t).toLocaleDateString()
const iso = (d) => d.toISOString().slice(0, 10)
const safe = (g) => Object.hasOwn(library, g)
const title = (g) => (safe(g) ? library[g][0] : g)
const link = (g) =>
  safe(g) ? '<a href="' + esc(library[g][1]) + '">' + esc(title(g)) + '</a>' : ''
const picker = (id) =>
  '<select aria-label="Game" id="' +
  id +
  '">' +
  Object.keys(library)
    .sort((a, b) => title(a).localeCompare(title(b)))
    .map((g) => '<option value="' + g + '">' + esc(title(g)) + '</option>')
    .join('') +
  '</select>'
const call = (action, args = {}) => window.SPAccount.arcade({ action, ...args })
const jump = (s) => {
  const el = $(s)
  if (!el) return
  if (el.tagName === 'DETAILS') el.open = true
  el.scrollIntoView({ block: 'start' })
  el.tabIndex = -1
  el.focus({ preventScroll: true })
}
const invite = () => (location.hash.startsWith('#circle=') ? location.hash.slice(8) : '')
let context,
  active,
  serial = 0,
  month = 0
const val = (k, f) => context.prefs.items[k]?.value ?? f
function calendar() {
  const book = read('sp.daily.journal.v1', {}),
    today = new Date()
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + month, 1)),
    last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0))
  const days = Array.from({ length: last.getUTCDate() }, (_, i) =>
    iso(new Date(+first + i * 86400000)),
  )
  const total = days.reduce((n, d) => n + (book.days?.[d]?.length || 0), 0)
  const weekStart = iso(new Date(+today - ((today.getUTCDay() + 6) % 7) * 86400000))
  const played = new Set(
    Object.entries(book.days || {})
      .filter(([d]) => d >= weekStart)
      .flatMap(([, a]) => a),
  )
  const weekend = new Set(
    Object.entries(book.days || {})
      .filter(([d]) => d >= weekStart && [0, 6].includes(new Date(d).getUTCDay()))
      .flatMap(([, gs]) => gs),
  )
  const picks = [
    ['sudoku', 'killer-sudoku', 'kakuro'],
    ['word-grid', 'word-groups', 'word-search'],
    ['train-tracks', 'picross', 'domino-pairs'],
    ['2048', 'math-cages', 'minesweeper'],
  ][Math.floor(Date.parse(weekStart) / 604800000) % 4]
  return (
    '<h3>' +
    first.toLocaleString(undefined, { timeZone: 'UTC', month: 'long', year: 'numeric' }) +
    ' · ' +
    total +
    ' stamps</h3><p>On this device · UTC</p><div class="ar-row">' +
    (month > -11 ? btn('prev', '← Earlier') : '') +
    (month < 0 ? btn('next', 'Later →') : '') +
    btn('relax', val('relaxed', false) ? 'Show goals' : 'Relaxed mode') +
    btn('share', 'Share summary') +
    '</div><div class="nine-grid">' +
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => '<b>' + d + '</b>').join('') +
    '<i style="display:contents"></i>' +
    days
      .map(
        (d, i) =>
          '<button style="' +
          (i ? '' : 'grid-column:' + (((first.getUTCDay() + 6) % 7) + 1)) +
          '" data-nine="day" data-value="' +
          d +
          '" class="' +
          (book.days?.[d]?.length ? 'stamped' : '') +
          '" aria-label="' +
          d +
          ' · ' +
          (book.days?.[d]?.length || 0) +
          ' stamps">' +
          (i + 1) +
          '</button>',
      )
      .join('') +
    '</div><p id="nine-day"></p>' +
    (val('relaxed', false)
      ? ''
      : '<p>Weekly trio · ' +
        picks.filter((g) => played.has(g)).length +
        ' / 3 · ' +
        esc(picks.map(title).join(' · ')) +
        '</p><p>Monthly goal · ' +
        Math.min(30, total) +
        ' / 30 stamps</p><p>Weekend family challenge · Complete three different daily games together · ' +
        Math.min(3, weekend.size) +
        ' / 3</p>') +
    '<div class="ar-row"><a href="/play/daily/">Today’s challenges</a><a href="/play/stats/">Personal bests</a></div>'
  )
}
function showRoom() {
  const { inbox, profile, prefs } = context,
    scene = val('room', 0),
    who = val('portrait', 5)
  const turns = inbox.tables.filter((t) => !t.waiting && !t.finished && t.turn && !t.pause).length
  const picks = val('pins', []),
    stats = profile.stats || [],
    top = stats.slice().sort((a, b) => b.starts - a.starts)[0]
  const types = {}
  for (const r of stats) {
    const g = names.indexOf(title(r.game))
    const category =
      (g >= 47 && g <= 61) ||
      (g >= 77 && g <= 87) ||
      (g >= 122 && g <= 127) ||
      /solitaire|cell|rummy|poker|whist|aces|mahjong|pyramid|tripeaks|euchre|scopa|spades|hearts|thirteen|cribbage/i.test(
        title(r.game),
      )
        ? 'Cards and tiles'
        : (g >= 0 && g < 15) || (g >= 62 && g < 77)
          ? 'Party'
          : (g >= 27 && g <= 46) || (g >= 112 && g < 122) || g === 128
            ? 'Boards and dice'
            : /sudoku|word|kakuro|grid|picross|cages|sweeper|2048|train|logic|puzzle/i.test(
                  title(r.game),
                )
              ? 'Puzzles'
              : null
    if (category) types[category] = (types[category] || 0) + r.starts
  }
  const favoriteType = Object.keys(types).sort((a, b) => types[b] - types[a])[0]
  const records = read('gn_records'),
    medals = [
      ['Explorer', profile.progress.gamesTried, 10],
      ['Table regular', inbox.totals.reduce((a, t) => a + t.finishes, 0), 5],
      ['Team player', inbox.totals.reduce((a, t) => a + t.cooperative, 0), 1],
      ['Daily collector', Object.keys(read('sp.daily.journal.v1', {}).days || {}).length, 7],
      ['Game Night', records.length, 5],
      [
        'World traveller',
        stats.filter((x) =>
          ['go', 'oware', 'xiangqi', 'royal-game-of-ur', 'senet', 'mancala', 'bagh-chal'].includes(
            x.game,
          ),
        ).length,
        3,
      ],
    ]
  const props = [
    ['Shelf', 'library', 14, 34],
    ['TV', '/play/together/', 48, 46],
    ['Awards', 'awards', 75, 31],
    ['Mail' + (turns ? ' · ' + turns : ''), 'inbox', 10, 72],
    ['Arcade', '/play/', 90, 61],
    ['Tables', '/play/?browse=board', 49, 74],
    ['Circles', 'circles', 36, 17],
    ['Daily', 'calendar', 57, 17],
    ['Settings', 'settings', 80, 89],
    ['Cards', '/play/?browse=cards', 29, 89],
  ]
  $('#nine-home').innerHTML =
    '<div class="nine-heading"><img src="' +
    portrait(who) +
    '" alt=""><div><strong>' +
    esc(profile.profile.nickname) +
    '</strong><br>' +
    turns +
    ' turns waiting · ' +
    profile.progress.gamesTried +
    ' games explored</div><select aria-label="My room" id="nine-scene">' +
    opts(scenes, scene) +
    '</select></div>' +
    (scene === 12
      ? ''
      : '<div class="nine-scene theme' +
        scene +
        '" style="background-image:url(/play/profile/rooms/' +
        scene +
        '.webp)"><i></i>' +
        props
          .map(
            ([s, k, x, y]) =>
              '<a ' +
              (k.startsWith('/')
                ? 'href="' + k + '"'
                : 'href="#nine-' + k + '" data-nine="jump" data-value="' + k + '"') +
              ' style="left:' +
              x +
              '%;top:' +
              y +
              '%">' +
              esc(s) +
              '</a>',
          )
          .join('') +
        '</div>') +
    '<div class="ar-row">' +
    [
      ['inbox', 'My turns · ' + turns],
      ['circles', 'Game Circles'],
      ['library', 'Library'],
      ['calendar', 'Calendar'],
      ['awards', 'Trophies'],
      ['settings', 'Settings'],
    ]
      .map(([k, s]) => btn('jump', s, k))
      .join('') +
    '</div><div class="ar-row">' +
    picks.map(link).join('') +
    '</div>'
  $('#nine-extra').innerHTML =
    '<details id="nine-library"><summary>My pins and playlists</summary><p>Pin up to 12 games across devices.</p><div class="ar-row">' +
    picker('nine-pin') +
    btn('pin', 'Pin game') +
    picks.map((g) => btn('unpin', '× ' + title(g), g)).join('') +
    '</div>' +
    [1, 2, 3]
      .map(
        (n) =>
          '<h4>Playlist ' +
          n +
          '</h4>' +
          esc(
            val('plan' + n, [])
              .map((i) => names[i])
              .join(' → '),
          ) +
          '<div class="ar-row">' +
          btn('store', 'Save current lineup', n) +
          (val('plan' + n, []).length ? btn('use', 'Use lineup', n) : '') +
          '</div>',
      )
      .join('') +
    '<p>Recent games · ' +
    (val('history', false) ? 'Shared across your devices' : 'This browser') +
    '</p><div class="ar-row">' +
    (val('history', false) ? val('recent', []) : read('sp_recent').map((x) => x.slug))
      .slice(0, 12)
      .map(link)
      .join('') +
    btn('history', val('history', false) ? 'Stop and clear synced history' : 'Sync recent titles') +
    '</div></details>' +
    '<details id="nine-calendar"><summary>My daily calendar</summary><div id="nine-month">' +
    calendar() +
    '</div></details>' +
    '<details id="nine-awards"><summary>Trophy cabinet and records</summary><div class="nine-medals">' +
    medals
      .map(
        ([s, v, t], i) =>
          '<div class="' +
          (v >= t ? 'earned' : '') +
          '"><b>' +
          ['✦', '♜', '♡', '☀', '♛', '⚑'][i] +
          '</b>' +
          s +
          '<small>' +
          Math.min(v, t) +
          ' / ' +
          t +
          '</small></div>',
      )
      .join('') +
    '</div><p>Most played · ' +
    (top ? link(top.game) + ' · ' + top.starts + ' reported starts' : 'Play a game to begin') +
    '</p>' +
    (favoriteType ? '<p>Leading tracked category · ' + favoriteType + '</p>' : '') +
    '<p>Game Night on this device · ' +
    records.length +
    ' rounds · ' +
    records.filter((r) => r.win).length +
    ' winning rounds</p>' +
    inbox.totals
      .filter((r) => r.finishes > r.cooperative)
      .map(
        (r) =>
          '<p>' +
          link(r.game) +
          ' · ' +
          Math.round((100 * r.victories) / (r.finishes - r.cooperative)) +
          '% wins across ' +
          (r.finishes - r.cooperative) +
          ' competitive finishes</p>',
      )
      .join('') +
    '</details>' +
    '<details id="nine-settings"><summary>Accessibility, cloud saves and sessions</summary><p>Sync Game Night display choices. Each save slot is optional. Open a game and use Cloud save to preview or restore its position.</p><div class="ar-row">' +
    ['Reduced motion', 'High contrast', 'Hide host cues']
      .map(
        (s, i) =>
          '<label><input type="checkbox" id="visual' +
          i +
          '" ' +
          (val('visual', [])[i] ? 'checked' : '') +
          '>' +
          s +
          '</label>',
      )
      .join('') +
    btn('visual', 'Sync display settings') +
    btn('decor', 'Save table, deck and text size') +
    (val('decor', null) ? btn('applyDecor', 'Apply saved design here') : '') +
    '</div><div class="ar-row">' +
    ['solitaire', 'freecell', 'sudoku', 'killer-sudoku', 'minesweeper'].map(link).join('') +
    '</div>' +
    btn('devices', 'Manage signed-in sessions') +
    '<div id="nine-devices"></div></details>'
}
export async function dashboard(ctx) {
  context = ctx
  const n = ++serial
  showRoom()
  active = null
  const code = invite()
  if (code) {
    const g = await call('circlePreview', { code })
    if (n !== serial) return
    $('#nine-circles').innerHTML =
      '<h3>' +
      symbols[g.emblem] +
      ' ' +
      esc(g.title) +
      '</h3><p>Ask to join only if you know the host. Your arcade nickname will be visible. Sharing starts off.</p>' +
      btn('join', 'Request to join') +
      btn('dismiss', 'Dismiss')
    jump('#nine-circles')
  } else await groups(n)
}
async function groups(n = serial) {
  const { groups } = await call('circles')
  if (n !== serial) return
  active = null
  $('#nine-circles').innerHTML =
    '<h3>My Game Circles</h3><p>Private groups · 16 seats each · use nicknames only.</p><div class="ar-row">' +
    groups
      .map((g) =>
        btn(
          g.approved ? 'open' : 'leave',
          symbols[g.emblem] + ' ' + g.title + (g.approved ? '' : ' · Pending · Withdraw'),
          g.id,
        ),
      )
      .join('') +
    '</div><details><summary>Create a circle</summary><div class="ar-row"><input id="nine-title" aria-label="Group name" maxlength="32" placeholder="Sunday Puzzle Club"><select id="nine-symbol" aria-label="Emblem">' +
    opts(symbols, 0) +
    '</select>' +
    btn('create', 'Create circle') +
    '</div></details>'
}
function group(g) {
  active = g
  const rows = g.players
    .map((p) => ({ ...p, marks: g.marks.filter((x) => x.seat === p.seat) }))
    .sort((a, b) => b.marks.length - a.marks.length)
  const sharers = rows.filter((p) => p.approved && p.sharing && p.marks.length)
  const board = sharers
    .map((p) => {
      const rank =
        1 + sharers.filter((x) => x.marks.length > p.marks.length).length
      const days = new Set(p.marks.map((x) => x.day)).size
      return (
        '<li><strong>#' +
        rank +
        ' ' +
        esc(p.name) +
        (p.self ? ' · You' : '') +
        '</strong><span>' +
        p.marks.length +
        ' stamps · ' +
        days +
        ' active ' +
        (days === 1 ? 'day' : 'days') +
        '</span></li>'
      )
    })
    .join('')
  const total = g.marks.length,
    goal = 7 * Math.max(1, rows.filter((p) => p.sharing).length)
  $('#nine-circles').innerHTML =
    '<div class="ar-row">' +
    btn('groups', '← Circles') +
    '<h3>' +
    symbols[g.emblem] +
    ' ' +
    esc(g.title) +
    '</h3>' +
    btn('open', 'Refresh', g.id) +
    '</div><p>Week of ' +
    g.week +
    ' UTC · ' +
    total +
    ' shared stamps · ' +
    (total >= goal ? '🏆 Weekly goal reached' : 'Team goal ' + goal) +
    '</p><progress max="' +
    goal +
    '" value="' +
    Math.min(total, goal) +
    '"></progress>' +
    (board
      ? '<h4>Weekly Circle standings</h4><p>Shared daily completions only. Ties share a place.</p><ul class="career-list">' +
        board +
        '</ul>'
      : '') +
    '<p>Daily sharing from today. Requires daily sync. Scores are self-reported where available.</p><div class="ar-row"><select aria-label="Share with group" id="nine-share">' +
    opts(['Private', 'Completions', 'Completions and scores'], g.share) +
    '</select>' +
    btn('shareGroup', 'Save sharing') +
    '</div>' +
    rows
      .map(
        (p) =>
          '<article><b>' +
          esc(p.name) +
          (p.self ? ' · You' : '') +
          (p.host ? ' · Host' : '') +
          '</b> · ' +
          (!p.approved
            ? 'Waiting for approval'
            : !p.sharing
              ? 'Private'
              : p.marks.length + ' stamps') +
          (p.marks.length
            ? '<details><summary>Week in review</summary>' +
              p.marks
                .map(
                  (m) =>
                    '<p>' +
                    m.day +
                    ' · ' +
                    link(m.game) +
                    (m.points != null ? ' · ' + m.points + ' pts' : '') +
                    '</p>',
                )
                .join('') +
              '</details>'
            : '') +
          (g.host && !p.self
            ? '<div class="ar-row">' +
              (!p.approved ? btn('approve', 'Approve', p.seat) : '') +
              btn('remove', 'Remove', p.seat) +
              '</div>'
            : '') +
          '</article>',
      )
      .join('') +
    '<h4>Group picks</h4><div class="ar-row">' +
    g.games.map(link).join('') +
    '</div><p>' +
    esc(g.plan.map((i) => names[i]).join(' → ')) +
    '</p><div class="ar-row">' +
    (g.plan.length ? btn('useGroup', 'Play group lineup') : '') +
    '<a href="/play/together/">Host a guest night</a>' +
    btn('night', 'Share latest night summary') +
    '</div>' +
    g.nights
      .map(
        (n) =>
          '<p>' +
          date(n.played) +
          ' · ' +
          n.rounds +
          ' rounds · ' +
          esc(
            JSON.parse(n.games)
              .map((i) => names[i])
              .join(' → '),
          ) +
          '</p>',
      )
      .join('') +
    (g.host
      ? '<div class="ar-row">' +
        btn('invite', 'New single-use invitation') +
        btn('cancelInvite', 'Revoke invitation') +
        btn('setup', 'Share my pins and lineup') +
        '</div><div id="nine-link"></div>'
      : '') +
    btn('leave', g.host ? 'Delete circle' : 'Leave circle', g.id)
}
document.addEventListener('change', async (e) => {
  if (e.target.id === 'nine-scene') await save({ room: +e.target.value }, 'home').catch(error)
})
function error(e) {
  $('#ar-info').textContent = e.message
  $('#ar-info').scrollIntoView({ block: 'nearest' })
}
async function save(changes, key) {
  context.prefs = await context.refresh(changes)
  context.updated(context.prefs)
  showRoom()
  if (key !== 'home') jump('#nine-' + key)
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-nine]')
  if (!b || b.disabled) return
  e.preventDefault()
  const { nine: a, value: v } = b.dataset,
    id = active?.id
  b.disabled = true
  try {
    if (a === 'jump') return jump(v === 'inbox' ? '#ar-inbox' : '#nine-' + v)
    if (a === 'groups') return await groups()
    if (a === 'create') {
      const g = await call('circleCreate', {
        title: $('#nine-title').value.trim(),
        emblem: +$('#nine-symbol').value,
      })
      return group(await call('circleView', { id: g.id }))
    }
    if (a === 'dismiss' || a === 'join') {
      if (a === 'join') await call('circleJoin', { code: invite() })
      history.replaceState(null, '', location.pathname)
      return await groups()
    }
    if (a === 'leave') {
      if (!confirm('Leave this circle? If you are the host this deletes it for everyone.')) return
      await call('circleLeave', { id: v })
      return await groups()
    }
    if (a === 'invite' || a === 'cancelInvite') {
      if (!confirm('Invalidate any earlier invitation?')) return
      const data = await call('circleInvite', { id, cancel: a === 'cancelInvite' })
      const box = $('#nine-link')
      if (a === 'cancelInvite') {
        box.textContent = 'Link revoked'
        return
      }
      const url = location.origin + '/play/profile/#circle=' + data.code
      box.innerHTML =
        '<p>One request · expires in seven days</p><input aria-label="Circle invitation" id="nine-url" readonly value="' +
        esc(url) +
        '">' +
        btn('copy', 'Copy link') +
        '<br><img alt="Scan to request membership" class="nine-qr">'
      const { QR } = await import('../together/vendor.js')
      box.querySelector('img').src = await QR.toDataURL(url, { width: 220, margin: 2 })
      return
    }
    if (a === 'copy') {
      const input = $('#nine-url')
      input.select()
      await navigator.clipboard.writeText(input.value)
      b.textContent = 'Copied'
      return
    }
    if (a === 'open') return group(await call('circleView', { id: v }))
    if (a === 'approve' || a === 'remove') {
      if (a === 'remove' && !confirm('Remove this member?')) return
      return group(await call(a === 'approve' ? 'circleApprove' : 'circleRemove', { id, seat: v }))
    }
    if (
      a === 'setup' &&
      confirm('Share up to ten pins and the current device playlist with members?')
    )
      return group(
        await call('circleSetup', {
          id,
          games: val('pins', []).slice(0, 10),
          plan: read('gn_plan'),
        }),
      )
    if (a === 'shareGroup') {
      const share = +$('#nine-share').value
      if (share && !val('daily', false)) {
        if (!confirm('Enable daily stamp sync? This saves game titles and UTC dates for a year.'))
          return
        context.prefs = await context.refresh({ daily: true })
        context.updated(context.prefs)
      }
      return group(await call('circleShare', { id, share }))
    }
    if (a === 'night') {
      const n = read('gn_summary', null)
      if (!n) throw Error('Complete a Game Night round first.')
      if (
        confirm(
          'Share ' +
            n.rounds +
            ' rounds and these game titles only? ' +
            n.games.map((j) => names[j]).join(', '),
        )
      )
        group(await call('circleNight', { id, ...n }))
      return
    }
    if (a === 'pin' || a === 'unpin') {
      const pins = val('pins', []).filter((g) => g !== v)
      if (a === 'pin') pins.unshift($('#nine-pin').value)
      return await save({ pins: [...new Set(pins)].slice(0, 12) }, 'library')
    }
    if (a === 'history') {
      const history = !val('history', false)
      if (history && !confirm('Include up to 12 recent titles from this device in your account?'))
        return
      return await save(
        {
          history,
          recent: history
            ? read('sp_recent')
                .map((x) => x.slug)
                .filter(safe)
                .slice(0, 12)
            : [],
        },
        'library',
      )
    }
    if (a === 'decor') {
      const p = read('gn_prefs', {})
      return await save(
        {
          decor: [
            p.theme || 'lounge',
            p.surface || 'automatic',
            localStorage.sp_cards_back || 'emerald-arcade',
            localStorage.sp_accessibility_large === '1',
          ],
        },
        'settings',
      )
    }
    if (a === 'applyDecor') {
      const [theme, surface, deck, big] = val('decor')
      localStorage.gn_prefs = JSON.stringify({ ...read('gn_prefs', {}), theme, surface })
      localStorage.sp_cards_back = deck
      localStorage.sp_accessibility_large = big ? '1' : '0'
      b.textContent = 'Applied to this browser'
      return
    }
    if (a === 'visual')
      return await save({ visual: [0, 1, 2].map((i) => $('#visual' + i).checked) }, 'settings')
    if (a === 'store') {
      const plan = read('gn_plan')
      if (!plan.length) throw Error('Build a Game Night playlist first.')
      if (!val('plan' + v, []).length || confirm('Replace this playlist?'))
        await save({ ['plan' + v]: plan }, 'library')
      return
    }
    if (a === 'use' || a === 'useGroup') {
      localStorage.setItem(
        'gn_plan',
        JSON.stringify(a === 'use' ? val('plan' + v, []) : active.plan),
      )
      location.href = '/play/together/?planner=1'
      return
    }
    if (a === 'prev' || a === 'next') {
      month += a === 'prev' ? -1 : 1
      $('#nine-month').innerHTML = calendar()
      return
    }
    if (a === 'day') {
      $('#nine-day').innerHTML =
        v +
        ' · ' +
        (read('sp.daily.journal.v1', {}).days?.[v]?.map(link).join(' · ') || 'No stamps')
      return
    }
    if (a === 'relax') return await save({ relaxed: !val('relaxed', false) }, 'calendar')
    if (a === 'share') {
      const text =
        $('#nine-month h3').textContent + ' · SnackPack Arcade ' + location.origin + '/play/daily/'
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        b.textContent = 'Copied'
      }
      return
    }
    if (a === 'devices' || a === 'revoke') {
      const { devices } = await call(a, { id: v })
      $('#nine-devices').innerHTML = devices
        .map(
          (d) =>
            '<p>' +
            (d.current ? 'This session' : 'Other session') +
            ' · expires ' +
            date(d.expires) +
            ' ' +
            (d.current ? '' : btn('revoke', 'Sign out', d.id)) +
            '</p>',
        )
        .join('')
    }
  } catch (e) {
    error(e)
  } finally {
    b.disabled = false
  }
})
