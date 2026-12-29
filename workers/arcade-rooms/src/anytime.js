import { career } from './career.js'
import { social, plan } from './circles.js'
import { startUr, ur } from './ur.js'
const run = (s, ...args) => (s.g === 130 ? ur(s, ...args) : engine(s, ...args))
const gameId = (g) => (g === 130 ? 'royal-game-of-ur' : ids[g])
import { start, run as engine } from '../../../play/together/engine.js'
import { ids, themes, surfaces } from '../../../play/together/catalog.js'
import { library } from '../../../play/library-data.js'
import { sha256 } from './accounts.js'
const day = 86400000
const supported = [
  27, 42, 28, 29, 35, 41, 43, 45, 115, 116, 128, 33, 37, 51, 54, 112, 114, 117, 113, 130,
]
const uuid = (x) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x)
const known = (x) => typeof x === 'string' && Object.hasOwn(library, x)
const capacity =
  '(SELECT count(*) FROM arcade_turns WHERE (first=? OR second=?) AND finished=0 AND expires>?)<3'
export async function arcade(db, user, b, reply, now = Date.now(), token) {
  const uid = user.id,
    { action, id, g, rev, nonce } = b
  const stmt = (sql, ...a) => db.prepare(sql).bind(...a)
  const fail = (message = 'That table is unavailable.', status = 409) =>
    reply({ error: message }, status)
  const cap = () => fail('Three open tables per player. Close a table first.')
  if (action.startsWith('career')) return career(db,user,b,reply,now)
  if (action.startsWith('circle') || ['cloud', 'devices', 'revoke', 'roomExport'].includes(action))
    return social(db, uid, b, reply, now, token)
  if (action === 'turnCount') {
    const { n } = await stmt(
      "SELECT COUNT(*) n FROM arcade_turns WHERE finished=0 AND second IS NOT NULL AND expires>? AND (first=? OR second=?) AND json_extract(state,'$.t')=(second=?)",
      now,
      uid,
      uid,
      uid,
    ).first()
    return reply({ count: n })
  }
  if (action === 'logoutAll') {
    await stmt('DELETE FROM sessions WHERE user_id=?', uid).run()
    return reply({ ok: true })
  }
  if (action === 'ticket') {
    const ticket = crypto.randomUUID()
    await stmt('INSERT INTO arcade_seats VALUES(?,?,?)', ticket, uid, now + 60000).run()
    return reply({ ticket })
  }
  if (action === 'daily') {
    const today = new Date(now).toISOString().slice(0, 10)
    const enabled = await stmt(
      "SELECT value FROM arcade_library WHERE user_id=? AND item='daily'",
      uid,
    ).first()
    if (enabled?.value !== 'true') return reply({ days: [] })
    if (
      Array.isArray(b.games) &&
      b.games.length <= 75 &&
      b.games.every(known) &&
      b.games.length &&
      b.day === today
    )
      await db.batch(
        [...new Set(b.games)].map((game) =>
          stmt('INSERT OR IGNORE INTO arcade_daily VALUES(?,?,?)', uid, game, today),
        ),
      )
    if (
      b.day === today &&
      known(b.game) &&
      Array.isArray(b.games) &&
      b.games.includes(b.game) &&
      Number.isSafeInteger(b.score) &&
      b.score >= 0 &&
      b.score < 10000000
    ) {
      await stmt(
        'INSERT OR IGNORE INTO circle_scores SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM circle_players WHERE player=? AND sharing=2 AND approved=1)',
        uid,
        b.game,
        today,
        b.score,
        uid,
      ).run()
    }
    return reply({
      days: (
        await stmt(
          'SELECT day,game FROM arcade_daily WHERE user_id=? AND day>=? ORDER BY day DESC',
          uid,
          new Date(now - 365 * day).toISOString().slice(0, 10),
        ).all()
      ).results,
    })
  }
  if (action === 'settings') {
    const changes = b.changes
    if (!Array.isArray(changes) || changes.length > 64) return fail('Check selection.', 400)
    const writes = []
    if (changes.some((c) => !c || typeof c !== 'object')) return fail('Invalid preferences.', 400)
    for (const { item, value, version } of changes) {
      if (
        typeof item !== 'string' ||
        !Number.isSafeInteger(version) ||
        version < 0 ||
        !(
          (item.startsWith('star:') && known(item.slice(5)) && typeof value === 'boolean') ||
          (['plan1', 'plan2', 'plan3'].includes(item) && plan(value)) ||
          (['pins', 'recent'].includes(item) &&
            Array.isArray(value) &&
            value.length <= 12 &&
            value.every(known)) ||
          (item === 'room' && Number.isInteger(value) && value >= 0 && value <= 12) ||
          (['history', 'relaxed'].includes(item) && typeof value === 'boolean') ||
          (item === 'decor' &&
            Array.isArray(value) &&
            value.length === 4 &&
            themes.includes(value[0]) &&
            surfaces.includes(value[1]) &&
            typeof value[2] === 'string' &&
            /^[a-z0-9-]{1,40}$/.test(value[2]) &&
            typeof value[3] === 'boolean') ||
          (item === 'visual' &&
            Array.isArray(value) &&
            value.length === 3 &&
            value.every((v) => typeof v === 'boolean')) ||
          (item === 'portrait' && Number.isInteger(value) && value >= 0 && value < 24) ||
          (item === 'plan' &&
            Array.isArray(value) &&
            value.length <= 24 &&
            value.every((x) => Number.isInteger(x) && !!ids[x])) ||
          (['daily', 'sync'].includes(item) && typeof value === 'boolean')
        )
      )
        return fail('Unknown setting.', 400)
      writes.push(
        version
          ? stmt(
              'UPDATE arcade_library SET value=?, rev=rev+1 WHERE user_id=? AND item=? AND rev=?',
              JSON.stringify(value),
              uid,
              item,
              version,
            )
          : stmt(
              'INSERT OR IGNORE INTO arcade_library VALUES(?,?,?,1)',
              uid,
              item,
              JSON.stringify(value),
            ),
      )
    }
    const results = writes.length ? await db.batch(writes) : []
    const rows = (
      await stmt("SELECT item,value,rev FROM arcade_library WHERE user_id=? AND item NOT LIKE '@%'", uid).all()
    ).results
    return reply({
      items: Object.fromEntries(
        rows.map((r) => [r.item, { value: JSON.parse(r.value), version: r.rev }]),
      ),
      conflicts: changes.filter((_, j) => !results[j].meta.changes).map((x) => x.item),
    })
  }
  if (action === 'inbox') {
    const rows = (
      await stmt(
        'SELECT id,g,first,second,expires,due,rev,finished,state,EXISTS(SELECT 1 FROM arcade_archive WHERE match=id AND player=?) archived FROM arcade_turns WHERE (first=? OR second=?) AND expires>? ORDER BY finished,due LIMIT 40',
        uid,
        uid,
        uid,
        now,
      ).all()
    ).results
    const totals = (
      await stmt(
        'SELECT game,finishes,draws,cooperative,victories FROM arcade_totals WHERE user_id=?',
        uid,
      ).all()
    ).results
    return reply({
      supported,
      totals,
      tables: rows.map(({ id, g, first, second, expires, due, rev, finished, state, archived }) => {
        const s = JSON.parse(state)
        return {
          id,
          g,
          expires,
          due,
          rev,
          finished,
          archived,
          pace: s.pace || 3,
          pause: s.until > now ? s.until : 0,
          requested: s.request,
          waiting: !second,
          turn: s.t === Number(first !== uid),
          result: s.done,
        }
      }),
    })
  }
  if (action === 'create' && supported.includes(g)) {
    const id = crypto.randomUUID(),
      code = crypto.randomUUID(),
      state = g === 130 ? startUr() : start(g, 2, id)
    state.pace = [1, 3, 7].includes(b.pace) ? b.pace : 3
    if (uuid(b.again)) {
      const prior = await stmt(
        'SELECT first,second FROM arcade_turns WHERE id=? AND g=? AND finished=1 AND (first=? OR second=?)',
        b.again,
        g,
        uid,
        uid,
      ).first()
      if (!prior) return fail()
      state.invited = prior.first === uid ? prior.second : prior.first
    }
    const row = await stmt(
      'INSERT INTO arcade_turns(id,g,first,invite,expires,due,state) SELECT ?,?,?,?,?,?,? WHERE ' +
        capacity,
      id,
      g,
      uid,
      await sha256(code),
      now + 7 * day,
      0,
      JSON.stringify(state),
      uid,
      uid,
      now,
    ).run()
    return row.meta.changes ? reply({ id, code }) : cap()
  }
  if (['preview', 'join', 'decline', 'block'].includes(action) && uuid(b.code)) {
    const hash = await sha256(b.code)
    const row = await stmt(
      'SELECT id,g,first,state FROM arcade_turns WHERE invite=? AND expires>? AND second IS NULL',
      hash,
      now,
    ).first()
    if (!row || row.first === uid)
      return fail('This invitation is used, expired or belongs to you.')
    if (
      await stmt('SELECT 1 FROM arcade_blocks WHERE user_id=? AND sender=?', uid, row.first).first()
    )
      return fail()
    const data = JSON.parse(row.state)
    if (data.invited && uid !== data.invited) return fail()
    if (action === 'preview') return reply({ g: row.g, pace: data.pace || 3 })
    if (action === 'block')
      await stmt('INSERT OR IGNORE INTO arcade_blocks VALUES(?,?)', uid, row.first).run()
    if (action !== 'join') return reply({ declined: true })
    const result = await stmt(
      'UPDATE arcade_turns SET second=?, invite=NULL, rev=rev+1, expires=?, due=? WHERE id=? AND invite=? AND ' +
        capacity,
      uid,
      now + 30 * day,
      now + (data.pace || 3) * day,
      row.id,
      hash,
      uid,
      uid,
      now,
    ).run()
    return result.meta.changes
      ? reply({ id: row.id })
      : fail('Invitation used or three active tables already.')
  }
  if (!uuid(id)) return fail()
  const r = await stmt(
    'SELECT * FROM arcade_turns WHERE id=? AND (first=? OR second=?) AND expires>?',
    id,
    uid,
    uid,
    now,
  ).first()
  if (!r || r.engine !== 1) return fail()
  const seat = Number(uid !== r.first),
    s = JSON.parse(r.state)
  if (action === 'archive' && r.finished) {
    await stmt(
      b.restore
        ? 'DELETE FROM arcade_archive WHERE player=? AND match=?'
        : 'INSERT OR IGNORE INTO arcade_archive VALUES(?,?)',
      uid,
      id,
    ).run()
    return reply({ ok: true })
  }
  if (action === 'close' && (r.finished || !r.second)) {
    await stmt('DELETE FROM arcade_turns WHERE id=? AND rev=?', id, r.rev).run()
    return reply({ closed: true })
  }
  if (action === 'invite' && !r.second) {
    const code = crypto.randomUUID()
    const out = await stmt(
      'UPDATE arcade_turns SET invite=?,rev=rev+1 WHERE id=? AND rev=? AND second IS NULL',
      await sha256(code),
      id,
      r.rev,
    ).run()
    return out.meta.changes ? reply({ id, code }) : fail()
  }
  if (!r.second) return fail('Waiting for your opponent.')
  const view = async () => {
    let series = []
    if (s.compare?.every(Boolean) && s.compare.length === 2) {
      const rows = await stmt(
        'SELECT state,first,g FROM arcade_turns WHERE finished=1 AND expires>? AND ((first=? AND second=?) OR (first=? AND second=?)) ORDER BY expires DESC LIMIT 30',
        now,
        r.first,
        r.second,
        r.second,
        r.first,
      ).all()
      series = rows.results.flatMap((x) => {
        const other = JSON.parse(x.state)
        if (!other.compare?.every(Boolean) || other.compare.length !== 2) return []
        const mine = Number(x.first !== uid)
        return [
          {
            g: x.g,
            result:
              other.points[mine] === other.points[1 - mine]
                ? 'Draw'
                : other.points[mine] > other.points[1 - mine]
                  ? 'Win'
                  : 'Loss',
          },
        ]
      })
    }
    return reply({
      series,
      compare: s.compare || [false, false],
      id,
      g: r.g,
      seat,
      rev: r.rev,
      due: r.due,
      pace: s.pace || 3,
      pause: s.until > now ? s.until : 0,
      requested: s.request,
      usedPause: s.usedPause,
      last: s.last,
      game: run(s, seat),
      history: s.turnLog || [],
    })
  }
  if (action === 'view' || (uuid(nonce) && nonce === r.nonce)) return view()
  if (action === 'compare' && rev === r.rev) {
    s.compare ??= [false, false]
    s.compare[seat] = !s.compare[seat]
    const res = await stmt(
      'UPDATE arcade_turns SET state=?,rev=rev+1 WHERE id=? AND rev=?',
      JSON.stringify(s),
      id,
      rev,
    ).run()
    if (!res.meta.changes) return fail()
    r.rev++
    return view()
  }
  if (!uuid(nonce) || rev !== r.rev || r.finished)
    return fail('Table changed. Refresh to see the latest turn.')
  const previous = s.t
  if (s.until > now && action !== 'resign')
    return fail('Match on holiday until ' + new Date(s.until).toISOString().slice(0, 10))
  if (action === 'holiday' && !s.usedPause && s.request == null && now < r.due) s.request = seat
  else if (action === 'acceptPause' && s.request === 1 - seat && now < r.due) {
    s.usedPause = true
    s.until = now + 7 * day
    r.due += 7 * day
    delete s.request
  } else if (action === 'cancelPause' && s.request != null) delete s.request
  else if (action === 'resign' || (action === 'claim' && seat !== s.t && now >= r.due)) {
    s.done = action === 'claim' ? 'Time claimed' : 'Resignation'
    s.points = [0, 0]
    s.points[action === 'claim' ? seat : 1 - seat] = 1
  } else if (action === 'extend' && seat !== s.t && now >= r.due) {
    r.due = now + (s.pace || 3) * day
  } else if (
    action === 'move' &&
    seat === s.t &&
    typeof b.move === 'string' &&
    /^\d{1,4}$/.test(b.move)
  ) {
    const before = run(s, seat)
    const a = before.actions.find((x) => x.id === b.move)
    if (!a || !run(s, seat, b.move, typeof b.arg === 'string' ? b.arg : '').changed)
      return fail('Illegal move.')
    // Never publish intermediate card choices or private rack actions.
    if (![33, 35, 51, 54].includes(r.g)) {
      const after = run(s, seat)
      const delta = []
      if (after.grid && before.grid)
        after.grid.cells.forEach((c, j) => {
          const old = before.grid.cells[j]?.label
          if (old !== c.label) delta.push([j, old])
        })
      s.last = { seat, cell: after.lastCell ?? a.cell, label: a.label, delta }
    } else if (s.t !== previous) s.last = { seat, cell: -1, label: 'Turn completed' }
    if (![33, 35, 51, 54].includes(r.g))
      (s.turnLog ??= []).push(seat + 1 + ' · ' + a.label + (a.cell >= 0 ? ' #' + (a.cell + 1) : ''))
    if (s.turnLog?.length > 50) s.turnLog.shift()
    if (s.moves >= 4000 && !s.done) s.done = 'Move limit · final score'
    if (s.t !== previous) r.due = now + (s.pace || 3) * day
  } else return fail('Please refresh the table.')
  const writes = [
    stmt(
      'UPDATE arcade_turns SET state=?,finished=?,rev=rev+1,due=?,expires=?,nonce=? WHERE id=? AND rev=?',
      JSON.stringify(s),
      +!!s.done,
      r.due,
      now + 30 * day,
      nonce,
      id,
      rev,
    ),
  ]
  if (s.done)
    for (const [i, u] of [r.first, r.second].entries())
      writes.push(
        stmt(
          'INSERT OR IGNORE INTO arcade_results SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM arcade_turns WHERE id=? AND nonce=?)',
          u,
          id,
          gameId(r.g),
          s.points[0] === s.points[1] ? 'draw' : s.points[i] > s.points[1 - i] ? 'win' : 'loss',
          now,
          id,
          nonce,
        ),
      )
  const results = await db.batch(writes)
  if (!results[0].meta.changes)
    return fail('Another device updated this table. Refresh to continue.')
  r.rev++
  return view()
}
