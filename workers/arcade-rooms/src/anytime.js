import { start, run } from '../../../play/together/engine.js'
import { ids } from '../../../play/together/catalog.js'
import { library } from '../../../play/library-data.js'
import { sha256 } from './accounts.js'
const day = 86400000
const supported = [27, 42, 28, 29, 35, 41, 43, 45, 115, 116, 128]
const uuid = (x) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x)
const known = (x) => typeof x === 'string' && Object.hasOwn(library, x)
const capacity =
  '(SELECT count(*) FROM arcade_turns WHERE (first=? OR second=?) AND finished=0 AND expires>?)<3'
export async function arcade(db, user, b, reply, now = Date.now()) {
  const uid = user.id,
    { action, id, g, rev, nonce } = b
  const stmt = (sql, ...a) => db.prepare(sql).bind(...a)
  const fail = (message = 'That table is unavailable.', status = 409) =>
    reply({ error: message }, status)
  const cap = () => fail('Three open tables per player. Close a table first.')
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
    for (const { item, value, version } of changes) {
      if (
        typeof item !== 'string' ||
        !Number.isSafeInteger(version) ||
        version < 0 ||
        !(
          (item.startsWith('star:') && known(item.slice(5)) && typeof value === 'boolean') ||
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
    const rows = (await stmt('SELECT item,value,rev FROM arcade_library WHERE user_id=?', uid).all())
      .results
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
        'SELECT id,g,first,second,expires,due,rev,finished,state FROM arcade_turns WHERE (first=? OR second=?) AND expires>? ORDER BY finished,due LIMIT 40',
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
      tables: rows.map(({ id, g, first, second, expires, due, rev, finished, state }) => {
        const s = JSON.parse(state)
        return {
          id,
          g,
          expires,
          due,
          rev,
          finished,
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
      state = start(g, 2, id)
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
      'SELECT id,g,first FROM arcade_turns WHERE invite=? AND expires>? AND second IS NULL',
      hash,
      now,
    ).first()
    if (!row || row.first === uid) return fail('This invitation is used, expired or belongs to you.')
    if (await stmt('SELECT 1 FROM arcade_blocks WHERE user_id=? AND sender=?', uid, row.first).first())
      return fail()
    if (action === 'preview') return reply({ g: row.g })
    if (action === 'block')
      await stmt('INSERT OR IGNORE INTO arcade_blocks VALUES(?,?)', uid, row.first).run()
    if (action !== 'join') return reply({ declined: true })
    const result = await stmt(
      'UPDATE arcade_turns SET second=?, invite=NULL, rev=rev+1, expires=?, due=? WHERE id=? AND invite=? AND ' +
        capacity,
      uid,
      now + 30 * day,
      now + 3 * day,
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
  const view = () =>
    reply({ id, g: r.g, seat, rev: r.rev, due: r.due, game: run(s, seat), history: s.turnLog || [] })
  if (action === 'view' || (uuid(nonce) && nonce === r.nonce)) return view()
  if (!uuid(nonce) || rev !== r.rev || r.finished)
    return fail('Table changed. Refresh to see the latest turn.')
  const previous = s.t
  if (action === 'resign' || (action === 'claim' && seat !== s.t && now >= r.due)) {
    s.done = action === 'claim' ? 'Time claimed' : 'Resignation'
    s.points = [0, 0]
    s.points[action === 'claim' ? seat : 1 - seat] = 1
  } else if (action === 'extend' && seat !== s.t && now >= r.due) {
    r.due = now + 3 * day
  } else if (
    action === 'move' &&
    seat === s.t &&
    typeof b.move === 'string' &&
    /^\d{1,4}$/.test(b.move)
  ) {
    const a = run(s, seat).actions.find((x) => x.id === b.move)
    if (!a || !run(s, seat, b.move, typeof b.arg === 'string' ? b.arg : '').changed)
      return fail('Illegal move.')
    if (r.g !== 35)
      (s.turnLog ??= []).push(seat + 1 + ' · ' + a.label + (a.cell >= 0 ? ' #' + (a.cell + 1) : ''))
    if (s.turnLog?.length > 50) s.turnLog.shift()
    if (s.t !== previous) r.due = now + 3 * day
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
          ids[r.g],
          s.points[0] === s.points[1] ? 'draw' : s.points[i] > s.points[1 - i] ? 'win' : 'loss',
          now,
          id,
          nonce,
        ),
      )
  const results = await db.batch(writes)
  if (!results[0].meta.changes) return fail('Another device updated this table. Refresh to continue.')
  r.rev++
  return view()
}
