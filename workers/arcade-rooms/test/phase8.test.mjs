import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { sha256 } from '../src/accounts.js'
import { arcade } from '../src/anytime.js'
import { recordEvent, deleteUser } from '../src/accounts.js'
import { library } from '../../../play/library-data.js'

const day = 86400000
function fixture(t) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  const migrations = new URL('../migrations/', import.meta.url)
  for (const name of readdirSync(migrations)
    .filter((x) => x.endsWith('.sql'))
    .sort())
    sql.exec(readFileSync(new URL(name, migrations), 'utf8'))
  for (let n = 0; n < 16; n++) {
    const id = 'account-' + n
    sql
      .prepare("INSERT INTO users VALUES (?,?,'Jade','Tiger',0,'fox','welcome',0,0,0,0)")
      .run(id, id)
  }
  const db = {
    prepare: (q) => ({
      bind: (...args) => ({
        readOnly: /^SELECT/i.test(q),
        first: async () => sql.prepare(q).get(...args),
        all: async () => ({ results: sql.prepare(q).all(...args) }),
        run: async () => ({ meta: sql.prepare(q).run(...args) }),
      }),
    }),
  }
  db.batch = async (batch) => Promise.all(batch.map((x) => x.readOnly ? x.all() : x.run()))
  const call = (n, action, more = {}, now = 0) =>
    arcade(
      db,
      { id: 'account-' + n },
      { action, ...more },
      (data, status = 200) => ({ ...data, status }),
      now,
    )
  return { call, db, sql }
}
test('catalogue including 121st, sync conflicts and account deletion', async (t) => {
  const { db, sql, call } = fixture(t)
  for (const id of Object.keys(library))
    assert.deepEqual(await recordEvent(db, { id: 'account-0' }, id, 'start'), {})
  assert.equal(sql.prepare('SELECT count(*) AS n FROM stats').get().n, Object.keys(library).length)
  assert.ok((await recordEvent(db, { id: 'account-0' }, 'bad-id', 'start')).error)
  const changes = [{ item: 'star:oware', value: true, version: 0 }]
  assert.equal((await call(0, 'settings', { changes })).items['star:oware'].version, 1)
  assert.equal((await call(0, 'settings', { changes })).conflicts.length, 1)
  assert.deepEqual((await call(1, 'settings', { changes: [] })).items, {})
  await deleteUser(db, 'account-0')
  assert.equal(sql.prepare('SELECT count(*) AS n FROM arcade_library').get().n, 0)
})
test('play anytime invitations, turns, retries, privacy and server tallies', async (t) => {
  const { call } = fixture(t)
  const { id, code } = await call(0, 'create', { g: 27 })
  assert.equal((await call(1, 'join', { code }, 8 * day)).status, 409)
  assert.equal((await call(1, 'join', { code })).status, 200)
  assert.equal((await call(2, 'join', { code })).status, 409)
  assert.equal((await call(2, 'view', { id })).status, 409)
  for (let i = 0; i < 7; i++) {
    const move = { id, move: String(i % 2), rev: 1 + i, nonce: crypto.randomUUID() }
    assert.equal((await call(1 - (i % 2), 'move', move)).status, 409)
    assert.equal((await call(i % 2, 'move', move)).rev, i + 2)
    assert.equal((await call(i % 2, 'move', move)).rev, i + 2)
    assert.equal((await call(i % 2, 'move', { ...move, nonce: crypto.randomUUID() })).status, 409)
  }
  assert.equal((await call(0, 'inbox')).totals[0].victories, 1)
  assert.equal((await call(1, 'inbox')).totals[0].victories, 0)
  const room = await call(0, 'create', { g: 35 })
  await call(1, 'join', { code: room.code })
  assert.ok((await call(0, 'view', { id: room.id })).game.secret)
  assert.ok(!(await call(1, 'view', { id: room.id })).game.secret)
  assert.equal(
    (await call(1, 'claim', { id: room.id, nonce: crypto.randomUUID(), rev: 1 }, 4 * day)).status,
    200,
  )
})
test('all supported games can be joined and moved', async (t) => {
  const { call } = fixture(t)
  for (const g of (await call(0, 'inbox')).supported) {
    const { code, id } = await call(0, 'create', { g })
    await call(1, 'join', { code })
    const v = await call(0, 'view', { id })
    const move = v.game.actions.find((x) => x.cell >= 0) || v.game.actions[0]
    assert.equal(
      (await call(0, 'move', { id, rev: 1, nonce: crypto.randomUUID(), move: move.id })).status,
      200,
    )
    await call(0, 'resign', { id, rev: 2, nonce: crypto.randomUUID() })
  }
})
test('daily stamps require opt-in, stay isolated and are deleted with the account', async (t) => {
  const { db, sql, call } = fixture(t)
  const b = { games: ['sudoku', 'sudoku'], day: '1970-01-01' }
  assert.equal((await call(0, 'daily', b)).days.length, 0)
  await call(0, 'settings', { changes: [{ item: 'daily', value: true, version: 0 }] })
  assert.equal((await call(0, 'daily', b)).days.length, 1)
  assert.equal((await call(1, 'daily')).days.length, 0)
  await deleteUser(db, 'account-0')
  assert.equal(sql.prepare('SELECT count(*) AS n FROM arcade_daily').get().n, 0)
})
test('circle admission, opt-in results, single-use links, revocation and cascade', async (t) => {
  const { call, sql, db } = fixture(t)
  const { id } = await call(0, 'circleCreate', { title: 'Team Oak', emblem: 2 })
  const { code } = await call(0, 'circleInvite', { id })
  assert.equal((await call(1, 'circleJoin', { code })).pending, true)
  assert.equal((await call(2, 'circleJoin', { code })).status, 409)
  assert.equal((await call(1, 'circleView', { id })).status, 409)
  const { players } = await call(0, 'circleView', { id })
  const seat = players.find((p) => !p.self).seat
  assert.equal((await call(0, 'circleApprove', { id, seat })).players.length, 2)
  assert.equal((await call(1, 'circleSetup', { id, plan: [], games: [] })).status, 409)
  await call(1, 'settings', { changes: [{ item: 'daily', value: true, version: 0 }] })
  await call(1, 'circleShare', { id, share: 2 })
  await call(1, 'daily', { games: ['oware'], game: 'oware', score: 4, day: '1970-01-01' })
  assert.equal((await call(0, 'circleView', { id })).marks[0].points, 4)
  await call(1, 'circleShare', { id, share: 1 })
  assert.equal((await call(0, 'circleView', { id })).marks[0].points, null)
  await call(1, 'circleShare', { id, share: 0 })
  assert.deepEqual((await call(0, 'circleView', { id })).marks, [])
  await call(0, 'circleRemove', { id, seat })
  assert.equal((await call(1, 'circleView', { id })).status, 409)
  await deleteUser(db, 'account-0')
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM game_circles').get().n, 0)
})
test('holiday requires both players, pace, personal archive and cloud conflicts', async (t) => {
  const { call } = fixture(t)
  const { id, code } = await call(0, 'create', { g: 27, pace: 7 })
  await call(1, 'join', { code })
  assert.equal((await call(0, 'turnCount')).count, 1)
  const action = (n, action, rev) =>
    call(n, action, { id, rev, nonce: crypto.randomUUID(), move: '0' })
  assert.equal((await action(0, 'holiday', 1)).due, 7 * day)
  assert.equal((await action(0, 'acceptPause', 2)).status, 409)
  assert.equal((await action(1, 'acceptPause', 2)).due, 14 * day)
  assert.equal((await action(0, 'move', 3)).status, 409)
  await action(0, 'resign', 3)
  assert.equal((await call(0, 'compare', { id, rev: 4 })).series.length, 0)
  assert.equal((await call(1, 'compare', { id, rev: 5 })).series[0].result, 'Win')
  assert.equal((await call(0, 'compare', { id, rev: 6 })).series.length, 0)
  await call(0, 'archive', { id })
  assert.equal((await call(0, 'inbox')).tables[0].archived, 1)
  assert.equal((await call(1, 'inbox')).tables[0].archived, 0)
  const input = { game: 'solitaire', data: '[]', rev: 0 }
  assert.equal((await call(0, 'cloud', input)).save.rev, 1)
  assert.equal((await call(0, 'cloud', input)).status, 409)
  assert.equal((await call(1, 'cloud', { game: 'solitaire' })).save, null)
})
test('Ur keeps the exit lane separate from start and finish counters', async () => {
  const { startUr, ur } = await import('../src/ur.js')
  for (const seat of [0,1]) {
    const s = startUr()
    s.t = seat
    s.pieces[seat] = [13,14,0,0,0,0,0]
    s.roll = 1
    const view = ur(s,seat)
    assert.deepEqual(view.grid.cells.slice(16*seat+4,16*seat+8).map(c=>c.label),
      seat ? ['↗5','✓0','◆','◆'] : ['↗5','✓0','●','●'])
    const move = view.actions.find(a=>a.cell===seat*16+6)
    ur(s,seat,move.id)
    assert.equal(s.points[seat],1)
    assert.equal(s.lastCell,seat*16+5)
  }
})

test('weekly pilot accepts only paired server finishes after opt-in, dedupes rivals and removes departed accounts', async (t) => {
  const { call, sql, db } = fixture(t)
  const game = 'chess'
  const pair = (id, u, v, g = game, at = 300) => {
    for (const [n, outcome] of [
      [u, 'win'],
      [v, 'loss'],
    ])
      sql
        .prepare('INSERT INTO arcade_results VALUES(?,?,?,?,?)')
        .run('account-' + n, id, g, outcome, at)
  }
  const board = async (g = game, now = 500) =>
    (await call(2, 'careerBoard', { game: g }, now)).rows
  pair('earlier', 0, 1, game, 100)
  await call(0, 'careerJoin', { on: true }, 200)
  assert.deepEqual(await board(), [])
  await call(
    0,
    'careerFinish',
    { game, score: 999999, round: crypto.randomUUID() },
    250,
  )
  assert.deepEqual(await board(), [])
  pair('one', 0, 1)
  pair('again', 0, 1)
  pair('another', 0, 3)
  pair('other', 1, 0)
  pair('four', 0, 2, 'connect-4')
  pair('disc', 0, 1, 'reversi')
  const rows = await board()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].points, 2)
  assert.equal(JSON.stringify(rows).includes('account-'), false)
  for (const g of ['connect-4', 'reversi'])
    assert.equal((await board(g))[0].points, 1)
  assert.equal(
    (await call(2, 'careerReport', { game, ref: rows[0].ref }, 600)).ok,
    true,
  )
  assert.equal(
    (await call(2, 'careerReport', { game, ref: rows[0].ref }, 610)).status,
    429,
  )
  assert.deepEqual(await board(game, 8 * day), [])
  assert.equal((await call(1, 'careerBoard', { game: 'pinball' })).status, 400)
  await call(0, 'careerJoin', { on: false }, 700)
  assert.deepEqual(await board(game, 800), [])
  await call(0, 'careerJoin', { on: true }, 900)
  assert.deepEqual(await board(game, 910), [])
  pair('new', 0, 1, game, 950)
  await deleteUser(db, 'account-0')
  assert.deepEqual(await board(game, 1000), [])
})
test('private finish summary is bounded, independent of online results and cleared with profile', async (t) => {
  const { call, sql, db } = fixture(t)
  const data = {
    round: crypto.randomUUID(),
    game: 'kickabout',
    goals: 3,
    wins: 1,
    seconds: 90,
  }
  await call(0, 'careerFinish', data, day)
  await call(0, 'careerFinish', data, day + 6000)
  await call(
    0,
    'careerFinish',
    { ...data, round: crypto.randomUUID() },
    day + 1000,
  )
  await call(
    0,
    'careerFinish',
    { ...data, round: crypto.randomUUID(), goals: 1 },
    day * 33,
  )
  const r = await call(0, 'career', {}, day * 33)
  assert.equal(r.records[0].all.goals, 4)
  assert.equal(r.records[0].all.finished, 2)
  assert.equal(Object.keys(r.records[0].days).length, 1)
  assert.equal(r.online.length, 0)
  assert.equal(
    (
      await call(0, 'settings', {
        changes: [{ item: '@league', value: true, version: 0 }],
      })
    ).status,
    400,
  )
  assert.deepEqual((await call(0, 'settings', { changes: [] })).items, {})
  await deleteUser(db, 'account-0')
  assert.equal(sql.prepare('SELECT count(*) n FROM arcade_library').get().n, 0)
})

test('busy weeks pause standings without blocking opt-out or private stats', async (t) => {
  const { call, sql } = fixture(t)
  await call(0, 'careerJoin', { on: true }, 100)
  sql.exec(`WITH RECURSIVE seq(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM seq WHERE i<2001)
    INSERT INTO arcade_results SELECT 'account-0','busy-'||i,'chess','draw',200 FROM seq`)
  assert.equal((await call(0, 'careerBoard', { game: 'chess' }, 300)).status, 503)
  assert.equal((await call(0, 'careerJoin', { on: false }, 310)).joined, false)
  assert.equal((await call(0, 'career', {}, 320)).joined, false)
})

test('every catalogue title has a private record path, with no duplicate Atlas or Game Night totals', async (t) => {
  const { call, sql } = fixture(t)
  const { ids } = await import('../../../play/together/catalog.js')
  const now = Date.UTC(2026,11,10,14)
  let online = 0, solo = 0
  for (const [game,[,url]] of Object.entries(library)) {
    if (game === 'atlas-quest') continue
    if (url.startsWith('/play/together/')) {
      assert.ok(ids.includes(game),game)
      sql.prepare("INSERT INTO arcade_results VALUES('account-0',?,?,'win',?)").run(game,game,now)
      online++
    } else {
      const result = await call(0,'careerFinish',{game,score:10,round:crypto.randomUUID()},now)
      assert.equal(result.ok,true,game)
      solo++
    }
  }
  const atlas = {best:30,returns:1,daily:{'2026-12-10':[30,3,8,2]},outlines:{'2026-12-10':[1,3,80]}}
  sql.prepare("INSERT INTO atlas_saves VALUES('account-0','a',1,?,?)").run(JSON.stringify(atlas),now)
  assert.equal((await call(0,'careerFinish',{game:'atlas-quest',round:crypto.randomUUID()},now)).status,400)
  const data=await call(0,'career',{},now)
  assert.equal(data.online.length,online)
  assert.equal(data.records.length,solo+1)
  const records=[...data.online,...data.records]
  assert.deepEqual(records.map(r=>r.game).sort(),Object.keys(library).sort())
  const synced=data.records.find(r=>r.game==='atlas-quest')
  assert.equal(synced.all.finished,2)
  assert.equal(synced.days[data.today].finished,2)
  assert.equal(synced.all.correct,3)
  assert.equal(synced.all.outlines,1)
  assert.deepEqual((await call(0,'careerBoard',{game:'chess'},now)).rows,[])
  sql.exec('DELETE FROM atlas_saves')
  assert.ok(!(await call(0,'career',{},now)).records.some(r=>r.game==='atlas-quest'))
  assert.deepEqual((await call(1,'career',{},now)).records,[])
})

test('private improvements retain previous bests, active streaks and times across day boundaries', async (t) => {
  const { call }=fixture(t)
  const submit=(at,metrics)=>call(0,'careerFinish',{game:'fifteen-puzzle',round:crypto.randomUUID(),...metrics},at)
  const win = {wins:1,solve:45,moves:19,score:30}
  assert.deepEqual((await submit(day,win)).records,[])
  const better=await submit(day*2,{...win,solve:27,moves:11,score:50})
  assert.deepEqual(better.records.map(x=>x.key),['best','fastest','fewest'])
  assert.equal((await submit(day*2+5000,{losses:1,moves:1})).finished,3)
  const {all}= (await call(0,'career',{},day*3)).records[0]
  assert.equal(all.longest,2)
  assert.equal(all.streak,0)
  assert.equal(all.previous_fastest,45)
  assert.equal(all.previous_fewest,19)
  assert.equal(all.fewest,11)
  assert.equal(all.previous_best,30)
  assert.equal(all.improvements,1)
  assert.equal(all.first,day)
  assert.equal(all.last,day*2+5000)
  assert.equal((await submit(day*3,{wins:1,losses:1})).status,400)
})
