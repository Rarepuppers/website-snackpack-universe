import { library } from '../library-data.js'
const api = window.SPAccount
const root = document.getElementById('career')
const $ = (id) => document.getElementById(id)
const call = (action, data = {}) => api.arcade({ action, ...data })
const safe = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const name = (g) => safe(library[g]?.[0] || g)
const link = (g) =>
  library[g]
    ? '<a href="' +
      safe(
        library[g][1] +
          (library[g][1].includes('/brain-games/') &&
          library[g][1].endsWith('/index.html')
            ? '#' + (g === 'hashi' ? 'bridges' : g)
            : ''),
      ) +
      '">' +
      name(g) +
      '</a>'
    : name(g)
const date = (t) => new Date(t).toISOString().slice(0, 10)
let epoch = 0
const boards = { 'connect-4': 'Connect 4', reversi: 'Reversi', chess: 'Chess' }
const titles = [
  [100, 'Legend'],
  [75, 'Champion'],
  [50, 'Master'],
  [30, 'Expert'],
  [20, 'Veteran'],
  [10, 'Regular'],
  [5, 'Explorer'],
  [1, 'Newcomer'],
]
function combine(rows) {
  const result = {}
  for (const row of rows)
    for (const [key, value] of Object.entries(row)) {
      if (key === 'game' || key === 'd' || key === 'run') continue
      if (key.startsWith('levelBest'))
        result[key] = Math.max(result[key] ?? 0, value)
      else if (key.startsWith('levelTime'))
        result[key] = Math.min(result[key] ?? Infinity, value)
      else if (key === 'best' || key === 'wave' || key === 'last')
        result[key] = Math.max(result[key] ?? 0, value)
      else if (key === 'fastest' || key === 'fewest')
        result[key] = Math.min(result[key] ?? Infinity, value)
      else result[key] = (result[key] || 0) + value
    }
  return result
}
function summary(data, range = 0) {
  const keep = (d) => +d > data.today - range
  const local = data.records
    .map((r) => ({
      game: r.game,
      ...(range
        ? combine(
            Object.entries(r.days)
              .filter(([d]) => keep(d))
              .map(([, v]) => v),
          )
        : r.all),
    }))
    .filter((r) => r.finished)
  const groups = new Map()
  for (const row of range
    ? data.recent.filter((r) => keep(r.d))
    : data.online) {
    if (!groups.has(row.game)) groups.set(row.game, [])
    groups.get(row.game).push(row)
  }
  const online = [...groups].map(([game, rows]) => ({ game, ...combine(rows) }))
  const solo = combine(local),
    tables = combine(online)
  const days = new Set(data.recent.map((r) => r.d))
  for (const r of data.records) for (const key in r.days) days.add(+key)
  let streak = 0,
    best = 0,
    n = 0
  for (let d = data.today - 29; d <= data.today; d++) {
    n = days.has(d) ? n + 1 : 0
    best = Math.max(best, n)
    if (d >= data.today - 1 && n) streak = n
  }
  const played = new Set([...online, ...local].map((r) => r.game)).size
  const finished = (solo.finished || 0) + (tables.finishes || 0)
  // Personal progression only. Reopening a title earns nothing.
  const xp =
    10 * finished +
    25 * played +
    5 * (tables.victories || 0) +
    10 * (solo.perfect || 0) +
    5 * (solo.improvements || 0)
  const level = Math.min(100, 1 + Math.floor(xp / 250))
  return {
    local,
    online,
    solo,
    tables,
    played,
    finished,
    xp,
    level,
    best,
    streak,
  }
}
const tile = (n, s) =>
  '<div><strong>' + n + '</strong><small>' + s + '</small></div>'
const duration = (s) =>
  s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + (s % 60) + 's'
function detail(r) {
  const parts = []
  for (const [k, label] of Object.entries({
    hints: 'hints used',
    fish: 'fish caught',
    outlines: 'outlines solved',
    wins: 'wins',
    losses: 'losses',
    draws: 'draws',
    goals: 'goals',
    conceded: 'conceded',
    shots: 'shots',
    saves: 'saves',
    titles: 'Cup titles',
    cleanSheets: 'clean sheets',
    perfect: 'perfect',
    improvements: 'new personal bests',
    level1: 'easy',
    level2: 'medium',
    level3: 'hard',
    level4: 'expert',
  }))
    if (r[k]) parts.push(r[k] + ' ' + label)
  if (r.questions)
    parts.push(
      (r.correct || 0) +
        ' of ' +
        r.questions +
        ' correct (' +
        Math.round((100 * (r.correct || 0)) / r.questions) +
        '%)',
    )
  for (const [i, label] of ['Easy', 'Medium', 'Hard', 'Expert'].entries()) {
    const best = r['levelBest' + (i + 1)],
      fastest = r['levelTime' + (i + 1)]
    if (best != null) parts.push(label + ' best ' + best)
    if (fastest) parts.push(label + ' fastest ' + duration(fastest))
  }
  const competitive = (r.wins || 0) + (r.losses || 0) + (r.draws || 0)
  if (competitive)
    parts.push(Math.round((100 * (r.wins || 0)) / competitive) + '% wins')
  if (r.longest) parts.push('Win streak ' + r.streak + ' · best ' + r.longest)
  if (r.best != null)
    parts.push('Best ' + r.best + (r.game === 'typing' ? ' WPM' : ''))
  if (r.wave) parts.push('Furthest wave ' + r.wave)
  for (const [key, label] of [
    ['best', 'score'],
    ['fastest', 'time'],
    ['fewest', 'moves'],
    ['wave', 'wave'],
  ]) {
    const prev = r['previous_' + key]
    if (prev != null)
      parts.push(
        'Previous ' + label + ' ' + (key === 'fastest' ? duration(prev) : prev),
      )
  }
  if (r.fastest) parts.push('Fastest ' + duration(r.fastest))
  if (r.fewest) parts.push('Fewest moves ' + r.fewest)
  if (r.seconds) parts.push(duration(r.seconds) + ' active')
  if (r.first) parts.push('First finish ' + date(r.first))
  if (r.last) parts.push('Latest ' + date(r.last))
  return parts.join(' · ')
}
function stats(data, range) {
  const s = summary(data, range)
  const runs = new Map()
  for (const row of data.recent) {
    if (range && row.d <= data.today - range) continue
    const run = runs.get(row.game) || { streak: 0, longest: 0 }
    for (const c of row.run || '') {
      run.streak = c === 'W' ? run.streak + 1 : 0
      run.longest = Math.max(run.longest, run.streak)
    }
    run.last = row.last
    runs.set(row.game, run)
  }
  const online = s.online
    .map((r) => {
      const run = runs.get(r.game)
      const count = r.finishes - r.cooperative
      const text = count
        ? [
            r.victories + ' W',
            count - r.victories - r.draws + ' L',
            r.draws + ' D',
            Math.round((100 * r.victories) / count) + '% wins',
          ].join(' · ')
        : ''
      return (
        '<li><strong>' +
        link(r.game) +
        '</strong><span>' +
        text +
        (r.cooperative ? ' · ' + r.cooperative + ' co-op' : '') +
        (run?.longest
          ? ' · Win streak ' +
            run.streak +
            ' · best ' +
            run.longest +
            ' (' +
            (range || 30) +
            'd)'
          : '') +
        (run?.last ? ' · Latest ' + date(run.last) : '') +
        '</span></li>'
      )
    })
    .join('')
  const history = Array.from({ length: Math.min(range || 30, 30) }, (_, j) => {
    const d = data.today - j
    const n =
      data.recent.filter((r) => r.d === d).reduce((a, r) => a + r.finishes, 0) +
      data.records.reduce((a, r) => a + (r.days[d]?.finished || 0), 0)
    return [date(d * 86400000), n]
  }).reverse()
  const peak = Math.max(1, ...history.map((x) => x[1]))
  const chart =
    '<h3>Recent activity · UTC</h3><div class="career-chart">' +
    history
      .map(
        ([dt, n]) =>
          '<span title="' +
          dt +
          ' · ' +
          n +
          ' finishes" style="height:' +
          Math.max(4, Math.round((n * 100) / peak)) +
          '%"></span>',
      )
      .join('') +
    '</div><details><summary>Daily totals · last ' +
    history.length +
    ' days</summary>' +
    history
      .map(([dt, n]) => '<p>' + dt + ' · ' + n + ' finishes</p>')
      .join('') +
    '</details>'
  const solo = s.local
    .sort((a, b) => b.finished - a.finished)
    .map(
      (r) =>
        '<li><strong>' +
        link(r.game) +
        ' · ' +
        r.finished +
        ' finished</strong><span>' +
        safe(detail(r)) +
        '</span></li>',
    )
    .join('')
  $('career-stats').innerHTML =
    '<div class="career-grid">' +
    tile(s.finished, 'Finishes') +
    tile(s.played, 'Distinct titles') +
    tile(s.tables.victories || 0, 'Online wins') +
    tile(duration(s.solo.seconds || 0), 'Est. solo time') +
    '</div>' +
    chart +
    '<label class="record-search">Find a game <input id="career-search" type="search" placeholder="Search your records"></label><p id="career-match" role="status"></p>' +
    '<h3>Verified online rounds</h3><p>Win rate excludes co-op rounds. W, L and D mean wins, losses and draws.</p>' +
    (online
      ? '<ul class="career-list">' + online + '</ul>'
      : '<p>No recorded online rounds in this period.</p>') +
    '<h3>Personal records</h3><p>Includes recorded finishes and synced Atlas challenges. Solo time estimates up to 30 seconds between inputs. Each game shows the results it can measure. Personal records never enter the weekly boards.</p>' +
    (solo
      ? '<ul class="career-list">' + solo + '</ul>'
      : '<p>Finish a round of ' +
        link('keepy-uppy') +
        ', ' +
        link('sudoku') +
        ' or ' +
        link('pinball') +
        ' to begin.</p>')
  $('career-search').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase()
    let count = 0
    for (const row of $('career-stats').querySelectorAll('li')) {
      row.hidden = !row
        .querySelector('strong')
        .textContent.toLowerCase()
        .includes(q)
      if (!row.hidden) count++
    }
    $('career-match').textContent = q
      ? count
        ? count + ' matching ' + (count === 1 ? 'record' : 'records')
        : 'No matching records for this period.'
      : ''
  }
}
function trophies(s) {
  const awards = [
    ['First finish', s.finished, 1],
    ['Explorer', s.played, 10],
    ['Record breaker', s.solo.improvements || 0, 10],
    ['Winning run', Math.max(0, ...s.local.map((r) => r.longest || 0)), 5],
    ['World traveller', s.solo.outlines || 0, 10],
    ['Angler', s.solo.fish || 0, 25],
    ['Arcade regular', s.finished, 500],
    ['Arcade adventurer', s.played, 50],
    ['Centurion', (s.tables.victories || 0) + (s.solo.wins || 0), 100],
    ['Cup champion', s.solo.titles || 0, 1],
    ['Perfect ten', s.solo.perfect || 0, 10],
    [
      'Puzzle master',
      s.local
        .filter((r) =>
          [
            'sudoku',
            'solitaire',
            'flag-frenzy',
            'minesweeper',
            '2048',
          ].includes(r.game),
        )
        .reduce((n, r) => n + r.finished, 0),
      100,
    ],
    ['Social player', s.tables.finishes || 0, 10],
    ['Goal getter', s.solo.goals || 0, 25],
    ['Clean sheet', s.solo.cleanSheets || 0, 1],
    [
      'All-rounder',
      [
        ['chess', 'connect-4', 'reversi', 'thirteen'],
        ['sudoku', '2048', 'minesweeper'],
        ['kickabout', 'keepy-uppy', 'penalty-shootout'],
        ['pinball', 'snacky-worm'],
      ].filter((ids) =>
        [...s.local, ...s.online].some((r) => ids.includes(r.game)),
      ).length,
      4,
    ],
  ]
  return awards
    .map(
      ([label, n, target]) =>
        '<div class="' +
        (n >= target ? 'earned' : '') +
        '"><strong>' +
        (n >= target ? '★ ' : '☆ ') +
        label +
        '</strong><small>' +
        Math.min(n, target) +
        ' / ' +
        target +
        '</small><progress aria-label="' +
        label +
        '" value="' +
        Math.min(n, target) +
        '" max="' +
        target +
        '"></progress></div>',
    )
    .join('')
}
function competition(data, current) {
  const status = $('season-message'),
    list = $('season-results'),
    join = $('season-join'),
    pick = $('season-game'),
    load = $('season-load')
  function update() {
    join.textContent = data.joined
      ? 'Leave weekly boards'
      : 'Join weekly boards'
    join.setAttribute('aria-pressed', String(data.joined))
  }
  update()
  async function perform(fn) {
    if (!current() || load.disabled) return
    pick.disabled = load.disabled = join.disabled = true
    status.textContent = 'Updating…'
    try {
      await fn()
    } catch (e) {
      status.textContent = e.message || 'Unable to load competition.'
    } finally {
      pick.disabled = load.disabled = join.disabled = false
    }
  }
  join.onclick = () =>
    perform(async () => {
      const result = await call('careerJoin', { on: !data.joined })
      if (!current()) return
      data.joined = result.joined
      update()
      list.replaceChildren()
      status.textContent = data.joined
        ? 'Joined. New qualifying wins count from now.'
        : 'You have left all three boards.'
    })
  pick.onchange = () => {
    list.replaceChildren()
    status.textContent = ''
  }
  load.onclick = () =>
    perform(async () => {
      const game = pick.value
      const result = await call('careerBoard', { game })
      if (!current()) return
      list.replaceChildren()
      status.textContent =
        'Week of ' +
        date(result.week) +
        ' UTC · ' +
        (result.rows.length
          ? 'Top 25 · tied scores share a rank.'
          : 'No qualifying wins yet.')
      for (const [i, r] of result.rows.entries()) {
        const row = document.createElement('li'),
          label = document.createElement('strong')
        label.textContent =
          '#' +
          (1 + result.rows.findIndex((x) => x.points === r.points)) +
          '  ' +
          r.icon +
          ' ' +
          r.name +
          (r.self ? ' · You' : '') +
          ' · ' +
          r.points +
          ' pts'
        row.append(label)
        if (!r.self) {
          const report = document.createElement('button')
          report.textContent = 'Report'
          report.setAttribute(
            'aria-label',
            'Report ' + r.name + ' at position ' + (i + 1),
          )
          report.onclick = () =>
            perform(async () => {
              if (
                !confirm('Report this entry for review? One report per day.')
              ) {
                status.textContent = 'Report cancelled.'
                return
              }
              await call('careerReport', { game, ref: r.ref })
              status.textContent = 'Report recorded.'
              report.disabled = true
            })
          row.append(report)
        }
        list.append(row)
      }
    })
}
async function render(profile) {
  const version = ++epoch,
    session = api.session()
  const current = () =>
    epoch === version && session && session === api.session()
  if (!current()) return
  root.innerHTML = '<p role="status">Loading your playing record…</p>'
  let data
  try {
    data = await call('career')
  } catch {
    if (current())
      root.innerHTML =
        '<p>Your records are temporarily unavailable. You can still use your room.</p>'
    return
  }
  if (!current()) return
  const s = summary(data),
    title = titles.find(([n]) => s.level >= n)[1]
  root.innerHTML = `
 <div id="career-overview">
 <div class="career-level"><div class="career-medallion"><span aria-hidden="true">${safe(profile.profile.avatarIcon || '🎮')}</span><div><small>LEVEL ${s.level} · ${s.xp.toLocaleString()} XP</small><h2>${title}</h2></div></div><div><small>${s.level === 100 ? 'Top level reached' : 250 - (s.xp % 250) + ' XP to level ' + (s.level + 1)}</small><progress aria-label="Level progress" max="250" value="${s.level === 100 ? 250 : s.xp % 250}"></progress></div></div>
 <div class="career-grid">${tile(s.finished, 'Recorded finishes') + tile(s.played, 'Distinct titles') + tile(s.streak, 'Current streak') + tile(s.best, 'Best streak · 30 days')}</div>
 <details><summary>How progress works</summary><p>10 XP per finish, 25 per new title finished, 5 per finish with an improved personal best or verified online win and 10 per perfect round. Streaks use finish days in the last 30 UTC days, including yesterday while today is open. Silver and gold profile frames unlock at levels 10 and 30. Levels are personal. Old starts and wins remain in your original totals.</p></details></div>
 <nav aria-label="Player dashboard"><a href="#career-overview">Overview</a><a href="#nine-library">My games</a><a href="#career-records">Statistics</a><a href="#career-trophies">Trophies</a><a href="#competition">Competition</a><a href="#nine-settings">Settings</a><a href="#identity">Identity</a></nav>
 <details id="career-records"><summary>Statistics &amp; personal records</summary>
 <label>Period <select id="career-range"><option value="0">All time</option><option value="1">Today</option><option value="7">7 days</option><option value="30">30 days</option></select></label>
 <div id="career-stats"></div><a href="#pf-progress">Original starts and wins</a></details>
 <details id="career-trophies"><summary>Trophy cabinet</summary><div class="career-grid awards">${trophies(s)}</div><p>All-rounder rewards a table game, number puzzle, football game and arcade action game. Puzzle Master counts Sudoku, Solitaire, Flag Frenzy, Minesweeper and 2048 finishes.</p><a href="#pf-badges">Choose a badge</a></details>
 <details id="competition"><summary>Weekly global boards · Pilot</summary>
 <p>Signed-in players can see the chosen nickname, avatar and points of participating winners. Off by default. Leaving removes your listing on refresh.</p>
 <p>One point per different signed-in opponent beaten in a completed server-scored match, per game, from when you join. Resets Monday UTC. Solo scores, draws and guest opponents do not count.</p>
 <button id="season-join"></button> <a href="../together/">Play Game Night</a> · <a href="#nine-circles">Private Circles</a>
 <div><label>Game <select id="season-game">${Object.entries(boards)
   .map(([k, v]) => '<option value="' + k + '">' + v + '</option>')
   .join(
     '',
   )}</select></label> <button id="season-load">Show standings</button></div>
 <p role="status" id="season-message"></p><ol class="career-list" id="season-results"></ol></details>`
  root.dataset.frame =
    s.level >= 30 ? 'gold' : s.level >= 10 ? 'silver' : 'starter'
  stats(data, 0)
  $('career-range').onchange = (e) => stats(data, +e.target.value)
  competition(data, current)
  root.onclick = (e) => {
    const a = e.target.closest('a[href^="#"]')
    if (!a) return
    const dest = $(a.hash.slice(1))
    if (!dest) return
    e.preventDefault()
    if (dest.tagName === 'DETAILS') dest.open = true
    dest.scrollIntoView({ block: 'start' })
  }
  const section = $(location.hash.slice(1))
  if (section && root.contains(section) && section.tagName === 'DETAILS') {
    section.open = true
    section.scrollIntoView()
  }
}
window.addEventListener('room-profile', (e) => render(e.detail))
window.addEventListener('career-clear', () => {
  epoch++
  root.replaceChildren()
})
window.addEventListener('records-refresh', () => {
  if (window.arcadeProfile) render(window.arcadeProfile)
})
if (window.arcadeProfile) render(window.arcadeProfile)

function deviceRecords() {
  const box = $('device-records')
  if (!box) return
  box.hidden = !!api.session()
  $('device-list').replaceChildren()
  if (box.hidden) return
  try {
    const enabled = $('device-save')
    enabled.checked = !localStorage.getItem('sp.device.records.off')
    enabled.onchange = () => {
      if (enabled.checked) localStorage.removeItem('sp.device.records.off')
      else localStorage.setItem('sp.device.records.off', '1')
    }
    const prefix = 'sp.device.record.'
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix))
    for (const k of keys) {
      const game = k.slice(prefix.length)
      if (!Object.hasOwn(library, game)) continue
      try {
        const { all } = JSON.parse(localStorage.getItem(k))
        const r = Object.fromEntries(
          Object.entries(all).filter(
            ([, v]) =>
              Number.isSafeInteger(v) && v >= 0 && v < 8640000000000000,
          ),
        )
        if (!r.finished) continue
        const row = document.createElement('li')
        row.innerHTML =
          '<strong>' +
          link(game) +
          ' · ' +
          r.finished +
          ' finished</strong><span>' +
          safe(detail({ ...r, game })) +
          '</span>'
        $('device-list').append(row)
      } catch {}
    }
    if (!$('device-list').children.length)
      $('device-list').textContent = 'No guest results yet.'
    $('clear-device-records').disabled = !keys.length
    $('clear-device-records').onclick = () => {
      if (
        !confirm(
          'Clear guest records in this browser? Game saves and signed-in records will stay.',
        )
      )
        return
      for (const k of keys) localStorage.removeItem(k)
      deviceRecords()
    }
  } catch {
    box.hidden = true
  }
}
window.addEventListener('career-clear', deviceRecords)
window.addEventListener('room-profile', deviceRecords)
deviceRecords()
