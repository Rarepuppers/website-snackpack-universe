import { sha256 } from './accounts.js'
import { nicknameText } from './catalog.js'
import { ids } from '../../../play/together/catalog.js'
import { library } from '../../../play/library-data.js'
const day = 86400000
const date = (x) => new Date(x).toISOString().slice(0, 10)
const limited = '(SELECT COUNT(*) FROM circle_players WHERE player=?)<8'
const uid = () => crypto.randomUUID()
const known = (g) => typeof g === 'string' && Object.hasOwn(library, g)
export const plan = (v) =>
  Array.isArray(v) && v.length <= 24 && v.every((g) => Number.isInteger(g) && !!ids[g])
export async function social(db, me, b, reply, now, token) {
  const { action: a, id } = b
  const q = (sql, ...args) => db.prepare(sql).bind(...args)
  const fail = () =>
    reply({ error: 'Unavailable. Check your invitation, membership or saved version.' }, 409)
  const week = date(now - ((new Date(now).getUTCDay() + 6) % 7) * day)
  if (a === 'devices' || a === 'revoke') {
    if (!token) return fail()
    const current = await sha256(token)
    const devices = []
    for (const r of (
      await q(
        'SELECT token_hash,expires_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY expires_at DESC',
        me,
        now,
      ).all()
    ).results) {
      const ref = await sha256('device:' + r.token_hash)
      if (a === 'revoke' && id === ref && r.token_hash !== current)
        await q('DELETE FROM sessions WHERE user_id=? AND token_hash=?', me, r.token_hash).run()
      else devices.push({ id: ref, current: r.token_hash === current, expires: r.expires_at })
    }
    return reply({ devices })
  }
  if (a === 'cloud') {
    if (!['solitaire', 'freecell', 'sudoku', 'minesweeper', 'killer-sudoku'].includes(b.game))
      return fail()
    const load = () =>
      q('SELECT data,rev,saved FROM arcade_cloud WHERE player=? AND game=?', me, b.game).first()
    if (b.data !== undefined) {
      if (
        !Number.isSafeInteger(b.rev) ||
        b.rev < 0 ||
        typeof b.data !== 'string' ||
        b.data.length > 110000
      )
        return fail()
      const res = await (
        b.rev
          ? q(
              'UPDATE arcade_cloud SET data=?,rev=rev+1,saved=? WHERE player=? AND game=? AND rev=?',
              b.data,
              now,
              me,
              b.game,
              b.rev,
            )
          : q('INSERT OR IGNORE INTO arcade_cloud VALUES(?,?,?,1,?)', me, b.game, b.data, now)
      ).run()
      if (!res.meta.changes) return fail()
    }
    return reply({ save: (await load()) ?? null })
  }
  if (a === 'roomExport')
    return reply({
      saves: (await q('SELECT game,data,rev,saved FROM arcade_cloud WHERE player=?', me).all())
        .results,
      memberships: (
        await q(
          'SELECT title,sharing,approved,since FROM circle_players JOIN game_circles ON id=circle WHERE player=?',
          me,
        ).all()
      ).results,
      scores: (await q('SELECT day,game,points FROM circle_scores WHERE player=?', me).all())
        .results,
    })
  if (a === 'circles') {
    const rows = await q(
      'SELECT id,title,emblem,approved,sharing,owner=? AS host FROM game_circles JOIN circle_players ON circle=id WHERE player=? ORDER BY created',
      me,
      me,
    ).all()
    return reply({ groups: rows.results })
  }
  if (a === 'circleCreate') {
    if (
      typeof b.title !== 'string' ||
      !/^[-\p{L}\p{N} ’']{2,32}$/u.test(b.title) ||
      !b.title.trim() ||
      !Number.isInteger(b.emblem) ||
      b.emblem < 0 ||
      b.emblem > 9
    )
      return fail()
    const group = uid()
    const [result] = await db.batch([
      q(
        'INSERT INTO game_circles(id,owner,title,emblem,created) SELECT ?,?,?,?,? WHERE ' + limited,
        group,
        me,
        b.title.trim(),
        b.emblem,
        now,
        me,
      ),
      q(
        'INSERT INTO circle_players SELECT ?,?,?,1,0,? WHERE EXISTS(SELECT 1 FROM game_circles WHERE id=?)',
        group,
        me,
        uid(),
        date(now),
        group,
      ),
    ])
    return result.meta.changes ? reply({ id: group }) : fail()
  }
  if (a === 'circlePreview' || a === 'circleJoin') {
    if (typeof b.code !== 'string' || b.code.length !== 36) return fail()
    const hash = await sha256(b.code)
    const row = await q(
      'SELECT id,title,emblem FROM game_circles WHERE invite=? AND until_at>?',
      hash,
      now,
    ).first()
    if (!row) return fail()
    if (a === 'circlePreview') return reply(row)
    const [insert] = await db.batch([
      q(
        'INSERT OR IGNORE INTO circle_players SELECT id,?,?,0,0,? FROM game_circles WHERE invite=? AND until_at>? AND (SELECT COUNT(*) FROM circle_players WHERE circle=id)<16 AND ' +
          limited,
        me,
        uid(),
        date(now),
        hash,
        now,
        me,
      ),
      q(
        'UPDATE game_circles SET invite=NULL WHERE invite=? AND EXISTS(SELECT 1 FROM circle_players WHERE circle=id AND player=?)',
        hash,
        me,
      ),
    ])
    return insert.meta.changes ? reply({ pending: true }) : fail()
  }
  if (typeof id !== 'string' || id.length !== 36) return fail()
  const group = await q(
    'SELECT c.*,p.approved,p.sharing FROM game_circles c JOIN circle_players p ON p.circle=c.id WHERE c.id=? AND p.player=?',
    id,
    me,
  ).first()
  if (!group) return fail()
  const host = group.owner === me
  if (a === 'circleLeave') {
    if (host) await q('DELETE FROM game_circles WHERE id=? AND owner=?', id, me).run()
    else
      await db.batch([
        q('DELETE FROM circle_players WHERE circle=? AND player=?', id, me),
        q('DELETE FROM circle_nights WHERE circle=? AND player=?', id, me),
      ])
    return reply({ left: true })
  }
  if (!group.approved) return fail()
  if (a === 'circleInvite' && host) {
    const code = uid()
    await q(
      'UPDATE game_circles SET invite=?,until_at=? WHERE id=?',
      b.cancel ? null : await sha256(code),
      now + 7 * day,
      id,
    ).run()
    return reply({ code })
  }
  if (host && ['circleRemove', 'circleApprove'].includes(a) && typeof b.seat === 'string') {
    if (a === 'circleRemove')
      await db.batch([
        q(
          'DELETE FROM circle_nights WHERE circle=? AND player IN (SELECT player FROM circle_players WHERE circle=? AND seat=? AND player<>?)',
          id,
          id,
          b.seat,
          me,
        ),
        q('DELETE FROM circle_players WHERE circle=? AND seat=? AND player<>?', id, b.seat, me),
      ])
    else await q('UPDATE circle_players SET approved=1 WHERE circle=? AND seat=?', id, b.seat).run()
  } else if (a === 'circleShare' && [0, 1, 2].includes(b.share)) {
    await q(
      'UPDATE circle_players SET sharing=?,since=? WHERE circle=? AND player=?',
      b.share,
      date(now),
      id,
      me,
    ).run()
  } else if (
    a === 'circleSetup' &&
    host &&
    plan(b.plan) &&
    Array.isArray(b.games) &&
    b.games.length <= 10 &&
    b.games.every(known)
  ) {
    await q(
      'UPDATE game_circles SET plan=?, games=? WHERE id=?',
      JSON.stringify(b.plan),
      JSON.stringify(b.games),
      id,
    ).run()
  } else if (
    a === 'circleNight' &&
    plan(b.games) &&
    b.games.length &&
    Number.isInteger(b.rounds) &&
    b.rounds > 0 &&
    b.rounds <= 500
  ) {
    await q(
      'INSERT OR IGNORE INTO circle_nights VALUES(?,?,?,?,?)',
      id,
      me,
      Math.floor(now / 60000) * 60000,
      b.rounds,
      JSON.stringify(b.games),
    ).run()
  } else if (a !== 'circleView') return fail()
  const players = (
    await q(
      'SELECT seat,approved,sharing,adj,noun,num,player=? AS self,player=? AS host FROM circle_players JOIN users ON users.id=player WHERE circle=? AND (approved=1 OR ?=1)',
      me,
      group.owner,
      id,
      +host,
    ).all()
  ).results.map(({ adj, noun, num, ...p }) => ({ ...p, name: nicknameText(adj, noun, num) }))
  const marks = (
    await q(
      'SELECT seat,d.day,d.game,CASE WHEN sharing=2 THEN s.points END AS points FROM circle_players JOIN arcade_daily d ON d.user_id=circle_players.player LEFT JOIN circle_scores s ON s.player=d.user_id AND s.day=d.day AND s.game=d.game WHERE circle=? AND approved=1 AND sharing>0 AND d.day>=? AND d.day>=since ORDER BY d.day DESC LIMIT 8400',
      id,
      week,
    ).all()
  ).results
  const nights = (
    await q(
      'SELECT played,rounds,games FROM circle_nights WHERE circle=? ORDER BY played DESC LIMIT 8',
      id,
    ).all()
  ).results
  const updated = await q(
    'SELECT games,plan,sharing FROM game_circles JOIN circle_players ON circle=id WHERE id=? AND player=? AND approved=1',
    id,
    me,
  ).first()
  if (!updated) return fail()
  return reply({
    id,
    title: group.title,
    emblem: group.emblem,
    host,
    week,
    players,
    marks,
    nights,
    share: updated.sharing,
    games: JSON.parse(updated.games),
    plan: JSON.parse(updated.plan),
  })
}
