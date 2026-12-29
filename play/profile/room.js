import { library } from '../library-data.js'
import { dashboard } from './nine.js'
import { names as tables, cast, portrait, ids } from '../together/catalog.js'
import { refresh } from '../sync.js'
const names = [...tables, 'Royal Game of Ur']
let archived = false
const A = window.SPAccount,
  $ = (s) => document.querySelector(s),
  root = $('#ar-room')
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const button = (cmd, label, id = '') =>
  '<button type="button" data-ar="' +
  cmd +
  '" data-key="' +
  esc(id) +
  '">' +
  esc(label) +
  '</button>'
const row = (s) => '<div class="ar-row">' + s + '</div>'
const call = (action, x = {}) => A.arcade({ action, ...x })
const link = (id) =>
  Object.hasOwn(library, id)
    ? '<a href="' + esc(library[id][1]) + '">' + esc(library[id][0]) + '</a>'
    : ''
const read = (key, d) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? d
  } catch {
    return d
  }
}
const code = () => (location.hash.startsWith('#join=') ? location.hash.slice(6) : '')
const info = (s) => ($('#ar-info').textContent = s)
let profile,
  inbox,
  prefs,
  current,
  epoch = 0
function date(t) {
  return new Date(t).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
function totals() {
  const entries = inbox.totals
  return (
    '<details><summary>Verified table results · ' +
    entries.reduce((n, r) => n + r.finishes, 0) +
    ' finishes</summary>' +
    entries
      .map(
        (r) =>
          '<p>' +
          link(r.game) +
          ' · ' +
          r.victories +
          ' wins · ' +
          r.draws +
          ' draws · ' +
          r.cooperative +
          ' team successes · ' +
          (r.finishes - r.draws - r.victories - r.cooperative) +
          ' losses</p>',
      )
      .join('') +
    '</details>'
  )
}
function menu() {
  current = null
  const active = inbox.tables.filter((r) => !r.finished).length
  const games = inbox.tables
    .filter((r) => !!r.archived === archived)
    .map((r) => {
      const line = r.waiting
        ? 'Invitation expires ' + date(r.expires)
        : r.finished
          ? r.result
          : r.pause
            ? 'Holiday until ' + date(r.pause)
            : (r.turn && r.due > Date.now() && r.due - Date.now() < 86400000 ? 'Due soon · ' : '') +
              (r.turn ? 'Your turn' : 'Waiting') +
              ' · ' +
              (r.due < Date.now() ? 'Overdue' : date(r.due))
      return (
        '<article><strong>' +
        esc(names[r.g]) +
        '</strong> · ' +
        esc(line) +
        row(
          (r.waiting
            ? button('invite', 'Replace invitation', r.id)
            : button('view', r.finished ? 'Result' : 'Open table', r.id)) +
            (r.finished
              ? button('rematch', 'Rematch', r.id) +
                button('archive', archived ? 'Restore' : 'Archive', r.id)
              : '') +
            (r.waiting || r.finished ? button('close', r.waiting ? 'Cancel' : 'Remove', r.id) : ''),
        ) +
        '</article>'
      )
    })
    .join('')
  $('#ar-inbox').innerHTML =
    '<h3>Play Anytime · ' +
    active +
    ' / 3</h3><p>Invite one friend. Choose 1, 3 or 7 days per turn. After that your opponent can extend or claim. Tables expire after 30 inactive days.</p>' +
    row(
      '<select aria-label="Challenge game" id="ar-choice">' +
        inbox.supported
          .map((g) => '<option value="' + g + '">' + esc(names[g]) + '</option>')
          .join('') +
        '</select>' +
        '<select id="ar-pace" aria-label="Time per turn"><option value="1">1 day</option><option value="3" selected>3 days</option><option value="7">7 days</option></select>' +
        button('toggleArchive', archived ? 'Current tables' : 'Archive') +
        button('create', 'Challenge a friend') +
        button('home', 'Refresh'),
    ) +
    games
}
function panel() {
  const guest = [...new Set([...read('sp_favs', []), ...read('brain.arcade.stars', [])])].filter(
    (x) => Object.hasOwn(library, x),
  )
  const stars = prefs.on ? prefs.stars : guest
  const person = prefs.items.portrait?.value ?? 5
  const recent = read('sp_recent', [])
    .slice(0, 5)
    .map((x) => link(x.slug))
    .join('')
  const plan = prefs.items.plan?.value || []
  const pr = profile.progress
  const daily = !!prefs.items.daily?.value
  const achievements = [
    ...['Explorer', 'Regular', 'Collector', 'Navigator', 'Champion'].map((l, i) => [
      l,
      pr.gamesTried,
      [1, 5, 10, 25, 50][i],
    ]),
    ['Week in play', pr.daysPlayed, 7],
    ['First victory', pr.wins, 1],
    ['Table regular', inbox.totals.reduce((n, x) => n + x.finishes, 0), 5],
  ]
  for (const [label, n, levels] of [
    ['Games tried', pr.gamesTried, [2, 8, 15, 40, 75, 100, 150, 200]],
    ['Days played', pr.daysPlayed, [2, 3, 5, 14, 30, 60, 90, 180]],
    ['Wins', pr.wins, [3, 5, 10, 20, 50, 75, 100, 200]],
    [
      'Verified finishes',
      inbox.totals.reduce((n, r) => n + r.finishes, 0),
      [1, 3, 10, 15, 25, 40, 60, 100],
    ],
  ])
    for (const goal of levels) achievements.push([label, n, goal])
  $('#ar-tools').innerHTML =
    '<div class="ar-columns"><article><h3>Continue on this device</h3>' +
    row(
      (read('gn_local', null) ? '<a href="/play/together/">Resume Game Night</a>' : '') +
        recent +
        '<a href="/play/daily/">Daily challenges</a><a href="/play/stats/">Device records</a>',
    ) +
    '</article><article><h3>My favourites</h3>' +
    row(stars.map(link).join('') || '<a href="/play/">Star a game to pin it here</a>') +
    button('merge', prefs.on ? 'Pause favourites sync' : 'Preview favourites sync') +
    '</article></div>' +
    '<details><summary><img src="' +
    portrait(person) +
    '" alt=""> ' +
    esc(cast[person]) +
    ' · Game Night portrait and playlist</summary>' +
    row(
      cast
        .map(
          (x, j) =>
            '<button data-ar="portrait" data-key="' +
            j +
            '"><img alt="" src="' +
            portrait(j) +
            '">' +
            esc(x) +
            '</button>',
        )
        .join(''),
    ) +
    '<p>' +
    esc(plan.map((g) => names[g]).join(' → ') || 'No saved playlist') +
    '</p>' +
    row(
      button('plan', 'Save device playlist') +
        (plan.length ? button('restore', 'Use saved playlist') : '') +
        '<a href="/play/together/">Game Night</a>',
    ) +
    '</details>' +
    '<details><summary>Daily stamps · ' +
    (daily ? 'Sync enabled' : 'On this device') +
    '</summary><p>Save completed game names and UTC dates from now on for one year. Optional circle scores are separate. Puzzle answers stay here. Pausing keeps existing stamps.</p>' +
    button('daily', daily ? 'Pause daily sync' : 'Enable daily sync') +
    (daily ? button('dailyRead', 'View saved stamps') : '') +
    '<div id="ar-days"></div></details>' +
    '<details><summary>My trophy shelf · ' +
    achievements.filter((x) => x[1] >= x[2]).length +
    ' / ' +
    achievements.length +
    '</summary>' +
    row(
      achievements
        .map(
          ([label, n, target]) =>
            '<span>' +
            (n >= target ? '🏆 ' : '◇ ') +
            label +
            ' · ' +
            Math.min(n, target) +
            ' / ' +
            target +
            '</span>',
        )
        .join(''),
    ) +
    '</details>' +
    totals() +
    '<details><summary>Data and devices</summary><p>Export your profile, library and table summaries. Includes cloud slots and your circle memberships. Keep your download private.</p>' +
    row(
      button('export', 'Download records') +
        button('switch', 'Switch Google account') +
        button('logoutAll', 'Sign out everywhere'),
    ) +
    '</details>'
}
async function load(data) {
  const e = ++epoch
  profile = data
  info('Refreshing your room…')
  try {
    const [i, p] = await Promise.all([call('inbox'), refresh()])
    if (e !== epoch || !A.signedIn()) return
    inbox = i
    prefs = p
    menu()
    panel()
    info('')
    await dashboard({
      profile,
      inbox,
      prefs,
      refresh,
      updated: (p) => {
        prefs = p
        panel()
      },
    })
    const target = new URLSearchParams(location.search).get('anytime')
    if (target) {
      const g = target === 'royal-game-of-ur' ? 130 : ids.indexOf(target)
      if (i.supported.includes(g)) {
        $('#ar-choice').value = g
        $('#ar-inbox').scrollIntoView()
      }
    }
    if (code()) {
      const result = await call('preview', { code: code() })
      $('#ar-inbox').innerHTML =
        '<h3>Invitation · ' +
        esc(names[result.g]) +
        ' · ' +
        result.pace +
        ' days per turn</h3><p>Accept only if you know who sent this link.</p>' +
        row(button('join', 'Join') + button('decline', 'Decline') + button('block', 'Block sender'))
      root.scrollIntoView()
    }
  } catch (e) {
    info(e.message)
  }
}
function board(r) {
  current = r
  const { game: v, seat, rev, g } = r
  let html =
    row(button('home', 'My tables') + button('view', 'Refresh', r.id)) +
    '<h3>' +
    esc(names[g]) +
    ' · Player ' +
    (seat + 1) +
    '</h3><p>' +
    esc(v.result || (v.active ? 'Your turn' : 'Waiting') + ' · ' + date(r.due)) +
    '</p><p>' +
    v.points.join(' – ') +
    ' · ' +
    esc(v.help) +
    '</p>'
  if (r.last)
    html +=
      '<p>Last move · P' +
      (r.last.seat + 1) +
      ' · ' +
      esc(r.last.label) +
      (r.last.cell >= 0 ? ' · square ' + (r.last.cell + 1) : '') +
      '</p>'
  if (r.pause) html += '<p>Paused until ' + date(r.pause) + '</p>'
  if (r.pause) {
    v.actions = []
    v.active = false
  }
  if (v.secret) html += '<strong>' + esc(v.secret) + '</strong>'
  if (v.grid)
    html +=
      '<div class="ar-board" style="--cols:' +
      v.grid.cols +
      '">' +
      v.grid.cells
        .map((c, j) => {
          const a = v.actions.find((a) => a.cell === j)
          return a
            ? '<button data-ar="move" data-key="' +
                a.id +
                '" aria-label="' +
                esc(a.label) +
                '">' +
                esc(c.label || '·') +
                '</button>'
            : '<span>' + esc(c.label) + '</span>'
        })
        .join('') +
      '</div>'
  html +=
    row(
      v.actions
        .filter((x) => x.cell < 0)
        .map((x) => button('move', x.label, x.id))
        .join(''),
    ) +
    '<p>' +
    esc(v.note) +
    '</p><details><summary>Move history</summary>' +
    esc(r.history.join(' · ')) +
    '</details>'
  html +=
    '<details><summary>Private head-to-head</summary><p>Both players must opt in per table. Only shared matches still in the 30-day history appear.</p>' +
    button('compare', r.compare?.[seat] ? 'Stop sharing this result' : 'Include this result') +
    r.series.map((x) => '<p>' + esc(names[x.g]) + ' · ' + x.result + '</p>').join('') +
    '</details>'
  if (v.grid && r.last?.delta?.length) html += button('replay', 'Replay last move')
  if (!v.result && !r.pause && !r.usedPause)
    html += row(
      r.requested == null
        ? button('holiday', 'Request 7-day break')
        : (r.requested !== seat ? button('acceptPause', 'Accept break') : 'Break requested') +
            button('cancelPause', 'Cancel break'),
    )
  html += v.result
    ? button('rematch', 'Rematch invitation', r.id)
    : row(
        (!v.active && r.due <= Date.now()
          ? button('extend', 'Extend by ' + r.pace + ' days') + button('claim', 'Claim match')
          : '') + button('resign', 'Resign'),
      )
  $('#ar-inbox').innerHTML = html
  const cells = document.querySelectorAll('.ar-board>*')
  for (const [j] of r.last?.delta || []) cells[j]?.classList.add('nine-last')
  cells[v.lastCell]?.classList.add('nine-last')
}
root.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ar]')
  if (!b || root.hasAttribute('aria-busy')) return
  const a = b.dataset.ar,
    k = b.dataset.key
  info('')
  root.setAttribute('aria-busy', 'true')
  try {
    if (a === 'home') return await load(profile)
    if (a === 'view') return board(await call(a, { id: k }))
    if (a === 'toggleArchive') {
      archived = !archived
      return menu()
    }
    if (a === 'archive') {
      await call(a, { id: k, restore: archived })
      return await load(profile)
    }
    if (a === 'compare') return board(await call('compare', { id: current.id, rev: current.rev }))
    if (a === 'replay') {
      const cells = document.querySelectorAll('.ar-board>*')
      const replay = current
      for (const [j, old] of replay.last.delta) if (cells[j]) cells[j].textContent = old || '·'
      await new Promise((resolve) => setTimeout(resolve, 900))
      if (current === replay) board(replay)
      return
    }
    if (a === 'create' || a === 'invite' || a === 'rematch') {
      if (a === 'invite' && !confirm('Invalidate the old invitation?')) return
      const prior = inbox.tables.find((r) => r.id === k)
      const r = await call(a === 'rematch' ? 'create' : a, {
        id: k,
        again: a === 'rematch' ? k : null,
        g: prior?.g ?? Number($('#ar-choice').value),
        pace: prior?.pace || Number($('#ar-pace')?.value),
      })
      const url = location.origin + '/play/profile/#join=' + r.code
      $('#ar-inbox').innerHTML =
        '<h3>Private invitation</h3><p>Share this once with a friend. Valid for seven days.</p><input readonly aria-label="Invitation" id="ar-url" value="' +
        esc(url) +
        '">' +
        row(button('copy', 'Copy link') + button('home', 'My tables'))
      return
    }
    if (a === 'copy') {
      $('#ar-url').select()
      await navigator.clipboard.writeText($('#ar-url').value)
      return info('Copied')
    }
    if (['join', 'decline', 'block'].includes(a)) {
      const r = await call(a, { code: code() })
      history.replaceState(null, '', location.pathname)
      if (r.id) return board(await call('view', { id: r.id }))
      return await load(profile)
    }
    if (
      ['move', 'claim', 'extend', 'resign', 'holiday', 'acceptPause', 'cancelPause'].includes(a)
    ) {
      if (['resign', 'claim'].includes(a) && !confirm('End this match?')) return
      const arg =
        a === 'move' && current.game.actions.find((x) => x.id === k)?.kind === 'text'
          ? prompt('Word to play')
          : ''
      if (arg === null) return
      return board(
        await call(a, {
          move: k,
          arg,
          id: current.id,
          rev: current.rev,
          nonce: crypto.randomUUID(),
        }),
      )
    }
    if (a === 'close') {
      if (confirm('Remove this table for both players?')) {
        await call(a, { id: k })
        await load(profile)
      }
      return
    }
    if (a === 'daily') {
      prefs = await refresh({ daily: !prefs.items.daily?.value })
      panel()
      return
    }
    if (a === 'dailyRead') {
      const { days } = await call('daily')
      $('#ar-days').innerHTML =
        days
          .slice(0, 100)
          .map((x) => '<p>' + esc(x.day) + ' · ' + link(x.game) + '</p>')
          .join('') || '<p>No saved stamps yet.</p>'
      return
    }
    if (a === 'merge') {
      const changes = { sync: !prefs.on }
      if (!prefs.on) {
        const list = [
          ...new Set([...read('sp_favs', []), ...read('brain.arcade.stars', []), ...prefs.stars]),
        ].filter((id) => Object.hasOwn(library, id))
        if (
          !confirm(
            'Combine these favourites with your profile? Guest favourites stay on this device.\n' +
              list.map((x) => library[x][0]).join(', '),
          )
        )
          return
        list.forEach((x) => (changes['star:' + x] = true))
      }
      prefs = await refresh(changes)
      panel()
      return
    }
    if (a === 'portrait' || a === 'plan') {
      prefs = await refresh(
        a === 'portrait' ? { portrait: Number(k) } : { plan: read('gn_plan', []).slice(0, 24) },
      )
      panel()
      info('Saved to profile')
      return
    }
    if (a === 'restore') {
      localStorage.setItem('gn_plan', JSON.stringify(prefs.items.plan.value))
      return info('Playlist ready in Game Night')
    }
    if (a === 'export') {
      const daily = await call('daily')
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                profile, items: prefs.items, inbox, daily,
                career: await call('career'),
                extra: await call('roomExport'),
              },
              null,
              2,
            ),
          ],
          {
            type: 'application/json',
          },
        ),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = 'my-arcade-room.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      return
    }
    if (a === 'switch' || a === 'logoutAll') {
      if (a === 'logoutAll') {
        if (!confirm('Sign out on every device?')) return
        await call(a)
      }
      await A.signOut()
      location.reload()
    }
  } catch (err) {
    info(err.message)
  } finally {
    root.removeAttribute('aria-busy')
  }
})
window.addEventListener('hashchange', () => {
  if (A.signedIn() && profile) load(profile)
})
window.addEventListener('room-profile', (e) => load(e.detail))
if (window.arcadeProfile) load(window.arcadeProfile)
