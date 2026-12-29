// Shared by private cloud records and device-only guest records. Never used for weekly points.
const count = (x, cap = 10000) =>
  Number.isSafeInteger(x) && x >= 0 && x <= cap ? x : 0
const fields = [
  'hints',
  'fish',
  'goals',
  'conceded',
  'saves',
  'shots',
  'titles',
  'correct',
  'questions',
  'wins',
  'losses',
  'draws',
  'cleanSheets',
  'perfect',
  'moves',
  'improvements',
]
const aggregate = (row, data) => {
  row.finished = (row.finished || 0) + 1
  row.seconds = (row.seconds || 0) + count(data.seconds, 14400)
  if (Number.isSafeInteger(data.score) && data.score >= 0 && data.score <= 1e9)
    row.best = Math.max(row.best ?? 0, data.score)
  if (count(data.solve, 86400))
    row.fastest = Math.min(row.fastest || Infinity, data.solve)
  if (count(data.moves) && !data.losses && !data.draws)
    row.fewest = Math.min(row.fewest || Infinity, data.moves)
  if (count(data.wave)) row.wave = Math.max(row.wave || 0, data.wave)
  if (count(data.difficulty, 4)) {
    const level = data.difficulty
    row['level' + level] = (row['level' + level] || 0) + 1
    if (count(data.solve, 86400))
      row['levelTime' + level] = Math.min(
        row['levelTime' + level] || Infinity,
        data.solve,
      )
    if (
      Number.isSafeInteger(data.score) &&
      data.score >= 0 &&
      data.score <= 1e9
    )
      row['levelBest' + level] = Math.max(
        row['levelBest' + level] || 0,
        data.score,
      )
  }
  for (const key of fields)
    if (count(data[key])) row[key] = (row[key] || 0) + data[key]
}

export function addFinish(v, input, now) {
  const today = Math.floor(now / 86400000)
  if (v.ids.includes(input.round) || now - v.last < 3000) return null
  v.last = now
  v.ids = [input.round, ...v.ids.slice(0, 7)]
  for (const d in v.days) if (+d < today - 29) delete v.days[d]
  const all = v.all
  const before = {
    best: all.best,
    fastest: all.fastest,
    fewest: all.fewest,
    wave: all.wave,
  }
  const data = { ...input, improvements: 0 }
  all.first ??= now
  all.last = now
  if (data.wins || data.losses || data.draws) {
    all.streak = data.wins ? (all.streak || 0) + 1 : 0
    all.longest = Math.max(all.longest || 0, all.streak)
  }
  aggregate(all, data)
  const records = []
  for (const [key, old] of Object.entries(before)) {
    if (old != null && old !== all[key]) {
      all['previous_' + key] = old
      records.push({ key, old, value: all[key] })
    }
  }
  if (records.length) {
    all.improvements = (all.improvements || 0) + 1
    data.improvements = 1
  }
  aggregate((v.days[today] ??= {}), data)
  return { ok: true, records, finished: all.finished }
}
