import { pairing } from './season.js'
import { daily, formats, freeInput, simultaneous } from './catalog.js'
import { start, run } from './engine.js'
import { ids, limits, bots, icons, lists } from './catalog.js'
export const presets = ['👏', '❤️', '😆', '😮', 'Good game!', 'Your turn', 'One more?', 'Nice move!']
export const today = () => new Date().toISOString().slice(0, 10)
export function room(g = 0, n = 1) {
  return {
    g,
    format: formats[0],
    matches: [],
    rules: 'Quick',
    owner: 0,
    allowTV: true,
    players: Array.from({ length: n }, (_, j) => ({ avatar: j, total: 0 })),
    votes: {},
    seconds: 60,
    teams: false,
    rev: 0,
    round: 0,
    playlist: '',
    history: [],
    id: crypto.randomUUID(),
  }
}
// A rotation maps the seats in a match to their permanent room positions.
export const active = (r) => r.pair?.[r.game?.t] ?? r.game?.t
export function snapshot(r, i, host) {
  const { g, players, votes, seconds, teams, rev, round, playlist, history, id, reaction, report, day } =
    r
  const seat = r.pair ? r.pair.indexOf(i) : i
  let game = r.game ? run(r.game, seat) : null
  if (game) game.humanPlayed = !!r.game.humanPlayed
  if (game && g !== 3) {
    // References in prompts follow the fruit a player chose for this room.
    const translate = (x) =>
      typeof x === 'string'
        ? x.replace(
            /[🍓🍋🍇🥝🍉🍑🍎🍒🥥🍊🍐🫐]/gu,
            (a) => icons[players[r.pair?.[icons.indexOf(a)] ?? icons.indexOf(a)]?.avatar] || a,
          )
        : x
    for (const key of ['help', 'note', 'result', 'secret']) game[key] = translate(game[key])
    for (const a of game.actions) a.label = translate(a.label)
    if (game.grid) game.grid.cells = game.grid.cells.map((c) => ({ ...c, label: translate(c.label) }))
  }
  if (game && r.pair) {
    game.t = active(r)
    game.points = players.map((_, j) => game.points[r.pair.indexOf(j)] ?? '–')
  }
  if (
    game &&
    i !== r.game.t &&
    [3, 4, 5, 6, 7, 9, 10, 11, 15, 16, 17, 18, 25].includes(g) &&
    !game.result &&
    i < 0
  )
    game.note = ''
  return {
    lineup:r.lineup,
    race: r.race,
    began: r.began,
    elapsed: r.elapsed,
    owner: r.owner || 0,
    requireReady: r.requireReady,
    locked: r.locked,
    allowTV: r.allowTV !== false,
    safe: r.safe,
    paused: r.paused,
    format: r.format || formats[0],
    rules: r.rules || 'Quick',
    coop: r.coop,
    matches: r.matches || [],
    champion: r.players.length >= 2 && r.tournament ? pairing(r).champion : null,
    tournament: !!r.tournament,
    pair: r.pair,
    g,
    players,
    votes,
    seconds,
    teams,
    rev,
    round,
    playlist,
    history,
    id,
    reaction,
    day,
    report: host ? report : null,
    game,
    i,
    host,
  }
}
export function update(r, i, m, host = false, local = false) {
  const { players: a, game: s, g } = r,
    n = a.length,
    open = !s || s.done
  const add = (cpu) => {
    if (n >= 12) return false
    a.push({ avatar: icons.findIndex((_, j) => !a.some((p) => p.avatar === j)), total: 0, cpu })
    return true
  }
  const valid = (j) => Number.isInteger(j) && !!ids[j]
  if (m.type === 'ready' && i >= 0 && open) {
    a[i].ready = !a[i].ready
    r.rev++
    return true
  }
  if (host && m.type === 'host' && Number.isInteger(m.x) && a[m.x] && !a[m.x].cpu) {
    r.owner = m.x
    r.rev++
    return true
  }
  if (host && ['locked', 'requireReady', 'allowTV', 'safe', 'coop'].includes(m.type) && open) {
    r[m.type] = !(r[m.type] ?? m.type === 'allowTV')
    r.rev++
    return true
  }
  if (host && m.type === 'pause' && s && !s.done) {
    if (r.paused) r.began += Date.now() - r.paused
    if (r.paused && s.deadline) s.deadline += Date.now() - r.paused
    r.paused = r.paused ? 0 : Date.now()
    r.rev++
    return true
  }
  if (r.paused && ['play', 'timeout'].includes(m.type)) return false
  if (m.type === 'timeout' && i === -2 && s && !s.done) {
    if (!run(s, s.t, 'timeout').changed) return false
  } else if (
    m.type === 'play' &&
    s &&
    !s.done &&
    i >= 0 &&
    a[i] &&
    typeof m.action === 'string' &&
    /^\d+$/.test(m.action) &&
    (m.rev === r.rev ||
      (m.round === r.round &&
        Number.isInteger(m.rev) &&
        m.rev >= r.started &&
        m.rev < r.rev &&
        ((((g >= 15 && g <= 18) || (simultaneous.includes(g) && g !== 122 && !s.coop)) &&
          m.rev >= (r.last[i] || 0)) ||
          (g <= 1 && i === s.t && !s.phase && m.action === '0' && Array.isArray(m.arg)))))
  ) {
    const stage = s.round
    if (!run(s, r.pair ? r.pair.indexOf(i) : i, m.action, m.arg ?? '').changed) return false
    if (!a[i].cpu && !a[i].sub) s.humanPlayed = true
    if (stage !== s.round) r.started = r.rev + 1
    if (r.last) r.last[i] = r.rev + 1
    if (s.moves >= ([20, 29, 44].includes(g) ? 300 : g >= 97 && g <= 111 ? 4000 : 1500) && !s.done)
      s.done = 'Move limit • final score'
  } else if (m.type === 'react' && i >= 0 && Number.isInteger(m.x) && presets[m.x]) {
    r.reaction = { i, x: m.x, at: Date.now() }
    return true
  } else if (m.type === 'report' && i >= 0) {
    r.report = 'Flagged by ' + icons[a[i].avatar] + ' • Review the table or clear this round.'
    return true
  } else if (m.type === 'vote' && i >= 0 && valid(m.x)) {
    r.votes[i] = m.x
    return true
  } else if (
    m.type === 'avatar' &&
    i >= 0 &&
    open &&
    !s &&
    Number.isInteger(m.x) &&
    icons[m.x] &&
    !a.some((p) => p.avatar === m.x)
  ) {
    a[i].avatar = m.x
  } else if (!host) return false
  else if (m.type === 'rotate' && open) {
    r.tournament = !r.tournament
    r.format = r.tournament ? 'Round robin' : 'Free play'
    r.matches = []
    r.match = 0
    delete r.game
  } else if (m.type === 'clear') {
    delete r.game
    delete r.report
    r.paused = 0
  } else if (!open) return false
  else if (m.type === 'joinSeat') return !r.locked && add(false)
  else if (m.type === 'bot' && bots.includes(g)) return add(true)
  else if (
    m.type === 'remove' &&
    Number.isInteger(m.x) &&
    m.x >= 0 &&
    m.x !== (r.owner || 0) &&
    a[m.x]
  ) {
    a.splice(m.x, 1)
    if (m.x < r.owner) r.owner--
    r.matches = []
    delete r.reaction
    r.votes = {}
    delete r.game
  } else if (m.type === 'set' && valid(m.x)) {
    r.rules = 'Quick'
    r.g = m.x
    r.matches = []
    delete r.game
  } else if (m.type === 'options') {
    if(Array.isArray(m.lineup)&&m.lineup.length<=24&&m.lineup.every(valid))r.lineup=m.lineup
    if (Object.hasOwn(lists, m.list) || m.list === '') r.playlist = m.list
    if ([30, 60, 90, 120].includes(m.seconds)) r.seconds = m.seconds
    if (formats.includes(m.format) && r.format !== m.format) {
      r.format = m.format
      r.matches = []
      r.tournament = !['Free play', 'Team championship'].includes(m.format)
    }
    if (['Quick', 'Classic', 'Custom'].includes(m.rules)) r.rules = m.rules
    r.teams = !!m.teams || r.format === 'Team championship'
  } else if (m.type === 'start') {
    if (!local && r.requireReady && a.some((p, j) => j !== (r.owner || 0) && !p.cpu && !p.ready))
      return false
    let [min, max] = limits(g)
    if (r.safe && freeInput.includes(g)) return false
    r.race =
      g >= 97 && g <= 111
        ? local && /^[a-z0-9-]{1,40}$/i.test(m.race || '')
          ? m.race
          : crypto.randomUUID()
        : ''
    if (local && ((m.daily && daily(g)) || r.race)) min = 1
    let rotate = r.tournament && min === 2 && max === 2 && n >= 2
    if (n < min || (!rotate && n > max) || (!bots.includes(g) && a.some((p) => p.cpu))) return false
    r.day =
      daily(g) && (m.daily || r.playlist === 'Daily Race')
        ? local && /^\d{4}-\d\d-\d\d$/.test(m.daily)
          ? m.daily
          : today()
        : ''
    r.pair = null
    if (rotate) {
      if (pairing(r).champion != null) r.matches = []
      r.pair = pairing(r).pair
    }
    r.game = start(g, rotate ? 2 : n, r.day || r.race || crypto.randomUUID(), r.seconds, r.rules, r.coop)
    r.paused = 0
    r.began = Date.now()
    r.elapsed = 0
    r.started = r.rev + 1
    r.last = {}
    r.round++
    a.forEach((p) => (p.ready = false))
    r.votes = {}
    delete r.report
    r.paused = 0
  } else return false
  if (s?.done && !open && r.game === s) {
    r.elapsed = Date.now() - r.began
    let best = Math.max(...s.points),
      win = []
    a.forEach((p, j) => {
      let seat = r.pair ? r.pair.indexOf(j) : j
      if (seat < 0) return
      if (!s.failed && s.points[seat] === best && (!(g >= 15 && g <= 18) || best > 0)) {
        p.total += 3
        win.push(j)
      } else p.total++
    })
    if (r.pair) (r.matches ??= []).push([...r.pair, win.length === 1 ? win[0] : -1])
    r.history.unshift({ g, win: win.map((j) => a[j].avatar), points: s.points })
    r.history.length = Math.min(30, r.history.length)
  }
  r.rev++
  return true
}
export function cpu(r) {
  let s = r.game,
    i = active(r)
  if (!s || s.done || r.paused || !(r.players[i]?.cpu || r.players[i]?.sub)) return false
  let actions = run(s, s.t).actions,
    weight = Math.max(...actions.map((a) => a.weight)),
    choices = actions.filter((a) => a.weight === weight)
  let a = choices[Math.floor(Math.random() * choices.length)]
  return (
    a &&
    update(r, i, {
      type: 'play',
      rev: r.rev,
      action: a.id,
      arg:
        a.kind === 'golf'
          ? [s.pos[s.t][0] < 160 ? 155 : s.hole[0], s.pos[s.t][0] < 160 ? 30 : s.hole[1]]
          : '',
    })
  )
}
