// Operator-only, no public route. Run in workers/game-night after Wrangler login.
import { execFileSync } from 'node:child_process'
import { names } from '../../play/together/catalog.js'
const day =
  process.argv.slice(2).find((s) => !s.startsWith('--')) || new Date().toISOString().slice(0, 10)
if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw Error('Supply a UTC date as YYYY-MM-DD')
const sql = "SELECT game,event,total FROM night_counts WHERE day='" + day + "'"
const result = JSON.parse(
  execFileSync(
    'wrangler',
    ['d1', 'execute', 'snackpack-arcade-profiles', '--remote', '--json', '--command', sql],
    { encoding: 'utf8' },
  ),
)
const rows = {},
  sums = {}
for (const { game, event, total } of result[0].results) {
  const gameRow = (rows[names[game]] ??= {})
  gameRow[event] = total
  sums[event] = (sums[event] || 0) + total
}
console.log(day, 'UTC • live table events by current game. Events can span days or games.')
console.table({ ...rows, Total: sums })
if (sums.finish)
  console.log(
    'Approximate state writes per completed multiplayer match',
    Math.round(sums.stateWrites / sums.finish),
  )
const check = (label, n, max) => {
  const pct = (n * 100) / max
  const warning = [90, 75, 50].find((x) => pct >= x)
  console.log(label, Math.round(pct) + '%', warning ? 'WARNING at ' + warning + '%' : '')
  if (warning) process.exitCode = 2
}
check('Estimated DO writes from completed matches only', sums.stateWrites || 0, 100000)
// Optional aggregate usage from the Cloudflare dashboard or the operator's billing export.
for (const [key, max] of Object.entries({
  WORKER_REQUESTS: 100000,
  OBJECT_REQUESTS: 100000,
  OBJECT_GB_SECONDS: 13000,
  OBJECT_READS: 5000000,
  OBJECT_WRITES: 100000,
  D1_READS: 5000000,
  D1_WRITES: 100000,
})) {
  if (process.env[key] != null) check(key, Number(process.env[key]), max)
  else console.log(key, 'account total unavailable')
}

// Local operator dashboard. No public endpoint, profile identifiers or room keys.
if (process.argv.includes('--dashboard')) {
  const { writeFileSync } = await import('node:fs')
  const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const metrics = [
    'host',
    'joined',
    'firstRound',
    'anotherRound',
    'completedNight',
    'returnWithinWeek',
    'start',
    'finish',
    'joinRefused',
    'disconnect',
    'reconnect',
    'moves',
    'stateWrites',
  ]
  const headers = [
    'Hosted',
    'Second player',
    'First round',
    'Extra rounds',
    'Completed nights',
    'Repeat hosts*',
    'Starts',
    'Finishes',
    'Join refusals',
    'Disconnects',
    'Reconnects',
    'Moves',
    'Estimated writes',
  ]
  const cells = (data) => metrics.map((m) => '<td>' + (Number(data[m]) || 0) + '</td>').join('')
  const file = '/tmp/snackpack-night-' + day + '.html'
  writeFileSync(
    file,
    '<!doctype html><meta charset=utf-8><title>Game Night usage</title><style>body{background:#fff5de;color:#342445;padding:3vw;font:16px system-ui}table{background:white;border-collapse:collapse}th,td{padding:12px;border:1px solid #dcccca}th{background:#422f50;color:white}td{text-align:right}footer{max-width:65ch;margin-top:2em}b{color:#176454}</style><h1>Game Night · ' +
      day +
      ' UTC</h1><b>Private operations report</b><p>Live rooms only. QA-tagged rooms excluded after Phase 9.</p><table><tr><th>Table</th>' +
      headers.map((s) => '<th>' + s + '</th>').join('') +
      '</tr>' +
      Object.entries({ ...rows, Total: sums })
        .map(([name, row]) => '<tr><th>' + escape(name) + '</th>' + cells(row) + '</tr>')
        .join('') +
      '</table><footer>* Hosts using a browser that hosted within the previous seven days. Counts are events, not unique people. A night can span different games and UTC dates. Writes exclude unfinished rooms and other services.</footer>',
    { mode: 0o600 },
  )
  console.log(file)
}
