import { addFinish } from '../../../play/record-summary.js'
import { library } from '../../../play/library-data.js'
import { AVATARS, nicknameText } from './catalog.js'

const day = 86400000
const boards = ['connect-4', 'reversi', 'chess']
// All @ keys belong to the service. The settings allowlist cannot write them.
// One bounded aggregate per title. A stale client must re-read before writing.
export async function career(db, user, b, reply, now) {
  const uid = user.id,
    today = Math.floor(now / day)
  const monday = (today - ((today + 3) % 7)) * day
  const q = (sql, ...args) => db.prepare(sql).bind(...args)
  const get = (k) =>
    q(
      'SELECT value,rev FROM arcade_library WHERE user_id=? AND item=?',
      uid,
      '@' + k,
    ).first()
  const put = (key, v, rev) =>
    q(
      'INSERT INTO arcade_library(user_id,item,value,rev) VALUES(?,?,?,1) ON CONFLICT(user_id,item) DO UPDATE SET value=excluded.value,rev=rev+1 WHERE rev=?',
      uid,
      '@' + key,
      JSON.stringify(v),
      rev,
    )
  const fail = (error, status = 400) => reply({ error }, status)
  if (b.action === 'careerFinish') {
    const game = b.game
    if (
      typeof game !== 'string' ||
      !Object.hasOwn(library, game) ||
      game === 'atlas-quest' ||
      typeof b.round !== 'string' ||
      !/^[-a-f0-9]{36}$/.test(b.round)
    )
      return fail('Invalid round.')
    if (
      ['wins', 'losses', 'draws', 'titles', 'perfect', 'cleanSheets'].some(
        (k) => b[k] != null && ![0, 1].includes(b[k]),
      ) ||
      (b.wins || 0) + (b.losses || 0) + (b.draws || 0) > 1
    )
      return fail('Invalid outcome.')
    for (let attempt = 0; attempt < 3; attempt++) {
      const key = 'game:' + game,
        stored = await get(key)
      const v = stored
        ? JSON.parse(stored.value)
        : { all: {}, days: {}, ids: [] }
      const result = addFinish(v, b, now)
      if (!result) return reply({ ignored: true })
      if ((await put(key, v, stored?.rev || 0).run()).meta.changes)
        return reply(result)
    }
    return fail('Try again.', 409)
  }
  if (b.action === 'career') {
    const [list, online, recent, atlasRows, membership] = await db.batch([
      q(
        "SELECT item,value FROM arcade_library WHERE user_id=? AND item>='@game:' AND item<'@game;'",
        uid,
      ),
      q(
        'SELECT game,finishes,draws,cooperative,victories FROM arcade_totals WHERE user_id=?',
        uid,
      ),
      q(
        "SELECT game,CAST(at/86400000 AS INTEGER) d,count(*) finishes,sum(outcome='win') victories,sum(outcome='draw') draws,sum(outcome='team') cooperative, MAX(at) last, group_concat(CASE WHEN outcome='team' THEN '' WHEN outcome='win' THEN 'W' ELSE '-' END,'') run FROM (SELECT * FROM arcade_results WHERE user_id=? AND at>=? ORDER BY at,match_id) GROUP BY game,d ORDER BY d",
        uid,
        (today - 29) * day,
      ),
      q('SELECT snapshot FROM atlas_saves WHERE user_id=?', uid),
      q("SELECT 1 FROM arcade_library WHERE user_id=? AND item='@league'", uid),
    ])
    // Atlas is a separate origin. Derive its records from the player's existing sync consent.
    // No shadow copies survive deletion and replays cannot increase the daily count.
    const atlas = atlasRows.results[0]
    const records = list.results.map((r) => {
      const { all, days } = JSON.parse(r.value)
      return {
        game: r.item.slice(6),
        all,
        days: Object.fromEntries(
          Object.entries(days).filter(([d]) => +d >= today - 29),
        ),
      }
    })
    if (atlas?.snapshot) {
      const { daily, outlines, best, returns } = JSON.parse(atlas.snapshot)
      const all = { finished: returns, best },
        days = {}
      for (const [key, results] of Object.entries({ daily, outlines })) {
        for (const [date, values] of Object.entries(results)) {
          const at = Date.parse(date),
            d = at / day
          const item =
            key === 'daily'
              ? { correct: values[1], questions: values[2], best: values[0] }
              : { outlines: values[0] }
          if (key === 'outlines') all.finished++
          all.first = Math.min(all.first ?? at, at)
          all.last = Math.max(all.last ?? at, at)
          for (const field of ['correct', 'questions', 'outlines'])
            if (item[field]) all[field] = (all[field] || 0) + item[field]
          if (d >= today - 29 && d <= today)
            days[d] = {
              ...days[d],
              ...item,
              finished: (days[d]?.finished || 0) + 1,
            }
        }
      }
      if (all.finished) records.push({ game: 'atlas-quest', all, days })
    }
    return reply({
      today,
      records,
      online: online.results,
      recent: recent.results,
      joined: !!membership.results.length,
      week: monday,
    })
  }
  if (b.action === 'careerJoin' && typeof b.on === 'boolean') {
    if (b.on)
      await q(
        "INSERT OR IGNORE INTO arcade_library VALUES(?,'@league',?,1)",
        uid,
        JSON.stringify({ since: now, key: crypto.randomUUID() }),
      ).run()
    else
      await q(
        "DELETE FROM arcade_library WHERE user_id=? AND item='@league'",
        uid,
      ).run()
    return reply({ joined: b.on })
  }
  if (
    !['careerBoard', 'careerReport'].includes(b.action) ||
    !boards.includes(b.game)
  )
    return fail('Choose a weekly game.')
  // No browser scores. Pair the two server results. Count a different signed-in opponent once a week.
  // Bound the scan by the existing arcade_result_time index. Never publish partial standings.
  const volume = await q(
    'SELECT count(*) n FROM (SELECT 1 FROM arcade_results WHERE at>=? LIMIT 2001)',
    monday,
  ).first()
  const threshold = [90, 75, 50].find((n) => volume.n >= n * 20)
  if (threshold)
    console.warn('Weekly pilot read safeguard at ' + threshold + '%')
  if (volume.n > 2000)
    return fail('Weekly pilot paused at its free usage limit.', 503)
  const result = await q(
    `WITH games AS MATERIALIZED (
 SELECT match_id,user_id,outcome,at FROM arcade_results WHERE at>=? AND game=? AND at<=?
 ), pairs AS (
 SELECT match_id,MAX(CASE WHEN outcome='win' THEN user_id END) winner,
 MAX(CASE WHEN outcome='loss' THEN user_id END) opponent,MAX(at) stamp
 FROM games GROUP BY match_id HAVING count(*)=2
 )
 SELECT u.adj,u.noun,u.num,u.avatar,u.id=? self,json_extract(l.value,'$.key') ref,count(DISTINCT opponent) points
 FROM pairs JOIN users u ON u.id=winner JOIN arcade_library l ON l.user_id=winner AND l.item='@league'
 WHERE opponent IS NOT NULL AND winner<>opponent AND stamp>=json_extract(l.value,'$.since')
 GROUP BY winner ORDER BY points DESC,ref LIMIT 25`,
    monday,
    b.game,
    now,
    uid,
  ).all()
  if (b.action === 'careerReport') {
    if (!result.results.some((r) => !r.self && r.ref === b.ref))
      return fail('Entry unavailable.')
    const last = await get('report')
    if (last && JSON.parse(last.value).at > now - day)
      return fail('One report per day.', 429)
    const written = await put(
      'report',
      { game: b.game, ref: b.ref, week: monday, at: now },
      last?.rev || 0,
    ).run()
    if (!written.meta.changes) return fail('Report already received.', 429)
    console.warn('Weekly entry flagged for review', b.game, monday)
    return reply({ ok: true })
  }
  return reply({
    week: monday,
    rows: result.results.map(
      ({ adj, noun, num, avatar, self, points, ref }) => ({
        name: nicknameText(adj, noun, num),
        icon: AVATARS.find((x) => x.id === avatar)?.icon || '🎮',
        self: !!self,
        points,
        ref,
      }),
    ),
  })
}
