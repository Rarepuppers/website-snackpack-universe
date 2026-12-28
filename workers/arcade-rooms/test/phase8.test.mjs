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
    sql.prepare("INSERT INTO users VALUES (?,?,'Jade','Tiger',0,'fox','welcome',0,0,0,0)").run(id, id)
  }
  const db = {
    prepare: (q) => ({
      bind: (...args) => ({
        first: async () => sql.prepare(q).get(...args),
        all: async () => ({ results: sql.prepare(q).all(...args) }),
        run: async () => ({ meta: sql.prepare(q).run(...args) }),
      }),
    }),
  }
  db.batch = async (batch) => Promise.all(batch.map((x) => x.run()))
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
  assert.equal(sql.prepare('SELECT count(*) AS n FROM stats').get().n, 272)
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
