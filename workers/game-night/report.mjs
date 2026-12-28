// Operator-only, no public route. Run in workers/game-night after Wrangler login.
import { execFileSync } from 'node:child_process'
import { names } from '../../play/together/catalog.js'
const day = process.argv[2] || new Date().toISOString().slice(0, 10)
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
