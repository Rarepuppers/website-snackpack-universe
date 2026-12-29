import { match, step } from '../../play/kickabout/engine.mjs'
const games = new Set([
  'kickabout',
  'penalty-shootout',
  'soccer-trivia-sprint',
  'target-shooting-arena',
  'free-kick-curl',
  'crossbar-challenge',
  'keepy-uppy',
  'dribble-rush',
])
export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url)
    if (pathname === '/health') return Response.json({ games: games.size })
    const [, game, id] = pathname.split('/')
    if (
      !games.has(game) ||
      !/^[a-f0-9]{32}$/.test(id) ||
      req.headers.get('Upgrade') !== 'websocket' ||
      ![
        'https://www.snackpackuniverse.com',
        'https://snackpackuniverse.com',
      ].includes(req.headers.get('Origin'))
    )
      return new Response(null, { status: 403 })
    if (
      !(await env.JOINS.limit({ key: req.headers.get('CF-Connecting-IP') }))
        .success
    )
      return new Response(null, { status: 429 })
    return env.PITCH.get(env.PITCH.idFromName(game + id)).fetch(req)
  },
}
export class Pitch {
  sockets = []
  picks = [null, null]
  scores = [null, null]
  controls = [{}, {}]
  pending = [null, null]
  shots = 0
  goals = [0, 0]
  fetch(req) {
    if (this.closed || this.sockets.length === 2)
      return new Response(null, { status: 409 })
    this.game = new URL(req.url).pathname.split('/')[1]
    const [client, server] = Object.values(new WebSocketPair())
    const seat = this.sockets.push(server) - 1
    server.accept()
    server.addEventListener('close', () => this.close())
    server.addEventListener('error', () => this.close())
    let count = 0,
      second = 0
    server.addEventListener('message', (e) => {
      if (this.closed || this.done || this.sockets.length < 2) return
      const now = Math.floor(Date.now() / 1000)
      if (now !== second) {
        second = now
        count = 0
      }
      if (++count > 80 || typeof e.data !== 'string' || e.data.length > 320)
        return this.close()
      try {
        this.receive(seat, JSON.parse(e.data))
      } catch {
        this.close()
      }
    })
    if (seat === 0) this.expire = setTimeout(() => this.close(), 900000)
    else {
      this.broadcast({ start: true })
      if (this.game === 'kickabout') {
        this.state = match(90, 'online')
        this.timer = setInterval(() => {
          // Preserve taps that begin and end between two 40 ms broadcasts.
          step(this.state, this.controls.map((u,i)=>this.pending[i] || u))
          this.pending.fill(null)
          step(this.state, this.controls)
          // The opponent's penalty choice stays private until both lock in.
          const pk = this.state.pk
          this.broadcast({
            match: {
              ...this.state,
              pk: pk && { score: pk.score, count: pk.count },
            },
          })
          if (this.state.done) {
            clearInterval(this.timer)
            this.done = true
          }
        }, 40)
      } else if (this.game === 'penalty-shootout') this.pk()
    }
    return new Response(null, { status: 101, webSocket: client })
  }
  broadcast(data) {
    this.sockets.forEach((ws, seat) =>
      ws.send(JSON.stringify({ ...data, seat })),
    )
  }
  pk(last) {
    this.broadcast({
      pk: true,
      goals: this.goals,
      kicks: this.shots,
      turn: this.shots % 2,
      last,
      done: this.done,
    })
  }
  receive(i, m) {
    if (this.game === 'kickabout') {
      const u = m.input
      if (
        !u ||
        ![u.x, u.y].every((n) => Number.isFinite(n) && Math.abs(n) <= 1)
      )
        return
      this.controls[i] = {
        x: u.x,
        y: u.y,
        shoot: u.shoot === true,
        pass: u.pass === true,
        through: u.through === true,
        sprint: u.sprint === true,
      }
      if (u.shoot === true || u.pass === true || u.through === true) {
        this.pending[i] = this.controls[i]
      }
    } else if (this.game === 'penalty-shootout') {
      if (
        !['L', 'C', 'R'].includes(m.pick) ||
        this.picks[i] ||
        Date.now() < this.next
      )
        return
      this.picks[i] = m.pick
      if (this.picks.every(Boolean)) {
        const shooter = this.shots++ % 2
        if (this.picks[0] !== this.picks[1]) this.goals[shooter]++
        this.done =
          this.shots >= 10 &&
          this.shots % 2 === 0 &&
          this.goals[0] !== this.goals[1]
        this.pk([this.picks[shooter], this.picks[1 - shooter]])
        this.next = Date.now() + 500
        this.picks = [null, null]
      }
    } else if (
      this.scores[i] === null &&
      Number.isSafeInteger(m.score) &&
      m.score >= 0 &&
      m.score <= 1e7
    ) {
      this.scores[i] = m.score
      this.done = this.scores.every((n) => n !== null)
      this.broadcast({ scores: this.scores })
    }
  }
  close() {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.expire)
    clearInterval(this.timer)
    for (const ws of this.sockets)
      try {
        ws.close(1000, 'Match ended')
      } catch {}
  }
}
