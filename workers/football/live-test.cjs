// Explicit smoke test only. Two ephemeral guests, no saved identity.
const { ws: Socket } = require('playwright-core/lib/utilsBundle')
const assert = require('node:assert/strict')
async function verify(game) {
  const url =
    'wss://snackpack-football.snackpackuniverse.workers.dev/' +
    game +
    '/' +
    crypto.randomUUID().replaceAll('-', '')
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(game + ' timed out')),
      12000,
    )
    const clients = [],
      confirmed = new Set()
    for (let i = 0; i < 2; i++) {
      const socket = new Socket(url, {
        origin: 'https://www.snackpackuniverse.com',
      })
      clients.push(socket)
      socket.on('error', reject)
      socket.on('message', (raw) => {
        const m = JSON.parse(raw)
        if (m.start) {
          const data =
            game === 'kickabout'
              ? { input: { x: 1, y: 0, shoot: true } }
              : game === 'penalty-shootout'
                ? { pick: m.seat ? 'R' : 'L' }
                : { score: m.seat + 1 }
          socket.send(JSON.stringify(data))
        }
        if (
          m.match?.shots[0] ||
          m.goals?.[0] ||
          m.scores?.every((n) => n != null)
        ) {
          if (m.goals) assert.deepEqual(m.goals, [1, 0])
          if (m.scores) assert.deepEqual(m.scores, [1, 2])
          confirmed.add(m.seat)
          if (confirmed.size === 2) {
            clearTimeout(timer)
            clients.forEach((s) => s.close())
            resolve()
          }
        }
      })
    }
  })
  console.log(game, 'two clients passed')
}
;(async () => {
  for (const id of ['kickabout', 'penalty-shootout', 'soccer-trivia-sprint'])
    await verify(id)
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
