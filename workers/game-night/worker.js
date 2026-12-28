import { active, room, update, snapshot, cpu } from '../../play/together/room.js'
import { ids, bots, cooperative } from '../../play/together/catalog.js'
const lifetime = 2 * 3600 * 1000
export default {
  async fetch(req, env) {
    const u = new URL(req.url)
    if (u.pathname === '/health') return Response.json({ games: ids.length })
    if (
      !/^\/\d{6}$/.test(u.pathname) ||
      req.headers.get('Upgrade') !== 'websocket' ||
      !/^https:\/\/(www\.)?snackpackuniverse\.com$|^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(
        req.headers.get('Origin'),
      )
    )
      return new Response('Private rooms only', { status: 403 })
    if (
      env.JOINS &&
      !(await env.JOINS.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' })).success
    )
      return new Response('Try again shortly', { status: 429 })
    return env.NIGHT.get(env.NIGHT.idFromName(u.pathname)).fetch(req)
  },
}
export class Night {
  constructor(ctx, env) {
    this.db = env.DB
    this.ctx = ctx
    ctx.blockConcurrencyWhile(async () => {
      this.data = await ctx.storage.get('room')
      if (this.data?.parts) {
        this.parts = this.data.parts
        const chunks = await ctx.storage.get(
          Array.from({ length: this.data.parts }, (_, i) => 'p' + i),
        )
        this.data = JSON.parse(
          Array.from({ length: this.data.parts }, (_, i) => chunks.get('p' + i)).join(''),
        )
      }
    })
  }
  fetch() {
    if (this.ctx.getWebSockets().length >= 36) return new Response('Full', { status: 429 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }
  count(event, n = 1) {
    const g = this.data?.r.g
    if (g == null || !this.db || this.data.qa) return
    this.ctx.waitUntil(
      this.db
        .prepare(
          'INSERT INTO night_counts VALUES(?,?,?,?) ON CONFLICT(day,game,event) DO UPDATE SET total=total+excluded.total',
        )
        .bind(new Date().toISOString().slice(0, 10), g, event, n)
        .run()
        .catch(() => console.warn('aggregate unavailable')),
    )
  }
  async save() {
    const d = this.data
    if (!d) return
    const s = d.r.game
    // Split large drawing chains and overwrite any leftover chunks when cleared.
    const json = JSON.stringify(d),
      parts = Math.ceil(json.length / 24000)
    const values = {}
    if (this.parts !== parts) values.room = { parts }
    for (let i = 0; i < Math.max(this.parts || 0, parts); i++) {
      let chunk = json.slice(24000 * i, 24000 * (i + 1))
      if (chunk !== this.chunks?.[i]) values['p' + i] = chunk
    }
    d.writes = (d.writes || 0) + Object.keys(values).length
    this.parts = parts
    if (Object.keys(values).length) await this.ctx.storage.put(values)
    this.chunks = Array.from({ length: parts }, (_, i) => json.slice(24000 * i, 24000 * (i + 1)))
    await this.schedule()
    if (s?.done && d.lastSaved !== d.r.round) {
      d.lastSaved = d.r.round
      const r = d.r,
        win = r.history[0]?.win || []
      const results = r.players.flatMap((p, j) => {
        const user = d.members?.[d.keys[j]]
        if (!user || (r.pair && !r.pair.includes(j)) || !r.last?.[j]) return []
        const outcome = !win.includes(p.avatar)
          ? 'loss'
          : cooperative.includes(r.g) || s.coop
            ? 'team'
            : win.length > 1 && win.length === r.players.length
              ? 'draw'
              : 'win'
        return [
          this.db
            .prepare('INSERT OR IGNORE INTO arcade_results SELECT id,?,?,?,? FROM users WHERE id=?')
            .bind(r.id + ':' + r.round, ids[r.g], outcome, Date.now(), user),
        ]
      })
      if (results.length)
        try {
          await this.db.batch(results)
        } catch {
          delete d.lastSaved
          console.warn('result delayed')
        }
      if (r.players.filter((p) => !p.cpu).length > 1) {
        if (!d.finishedNight) {
          this.count('completedNight')
          d.finishedNight = true
        }
        this.count('finish')
        this.count('moves', s.moves)
        this.count('stateWrites', d.writes || 0)
      }
      d.writes = 0
    }
  }
  async schedule() {
    const d = this.data,
      s = d.r.game
    const desired = Math.min(
      d.transfer || Infinity,
      d.subAt || Infinity,
      d.until,
      d.r.paused
        ? Infinity
        : s && !s.done && (d.r.players[active(d.r)]?.cpu || d.r.players[active(d.r)]?.sub)
          ? Date.now() + 650
          : s?.deadline || Infinity,
    )
    if (this.alarmTime === desired) return
    d.writes = (d.writes || 0) + 1
    await this.ctx.storage.setAlarm(desired)
    this.alarmTime = desired
  }
  async webSocketClose(ws) {
    if (!this.data) return
    if (ws.deserializeAttachment()?.key && !ws.deserializeAttachment()?.tv) this.count('disconnect')
    this.broadcast(ws)
    await this.save()
  }
  broadcast(skip) {
    const { r, keys } = this.data
    const live = this.ctx.getWebSockets().filter((x) => x !== skip && x.readyState === 1)
    const connected = new Set(live.map((x) => x.deserializeAttachment()?.key))
    const now = Date.now()
    delete this.data.subAt
    r.players.forEach((p, j) => {
      p.online = p.cpu || connected.has(keys[j])
      if (p.online) delete p.away
      else p.away ??= now
      if (p.away && p.away + 10000 > now && r.game && !r.game.done && bots.includes(r.g))
        this.data.subAt = Math.min(this.data.subAt || Infinity, p.away + 10000)
      p.sub = !p.online && now - p.away >= 10000 && !!r.game && !r.game.done && bots.includes(r.g)
    })
    if (!r.players[r.owner || 0]?.online) {
      const j = r.players.findIndex((p) => p.online && !p.cpu)
      if (j >= 0) {
        this.data.transfer ??= now + 4000
        if (this.data.transfer <= now) {
          r.owner = j
          delete this.data.transfer
        }
      } else delete this.data.transfer
    } else delete this.data.transfer
    for (const ws of live) {
      const a = ws.deserializeAttachment()
      if (!a?.key || a.waiting) continue
      let i = keys.indexOf(a.key)
      if (a.tv && r.allowTV === false) {
        ws.close(4001, 'Spectators disabled')
        continue
      }
      if (i < 0 && !a.tv) {
        ws.close(4001, 'Seat removed')
        continue
      }
      try {
        const host = i === (r.owner || 0)
        const data = snapshot(r, i, host)
        data.rotated = !!this.data.inviteKey
        data.inviteKey = a.tv ? undefined : this.data.inviteKey
        data.screen = a.tv ? undefined : this.data.screen
        if (a.tv) data.display = a.display?.slice(0, 4)
        if (host) {
          data.approval = !!r.approval
          data.requests = live
            .map((x) => x.deserializeAttachment())
            .filter((x) => x?.waiting)
            .map((x) => x.request)
          data.displays = live
            .map((x) => x.deserializeAttachment())
            .filter((x) => x?.tv && x.display)
            .map((x) => x.display)
          data.viewers = live.filter((x) => x.deserializeAttachment()?.tv).length
        }
        ws.send(JSON.stringify(data))
      } catch {}
    }
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4096) return ws.close(4001, 'Invalid message')
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (!m || typeof m.type !== 'string') return
    let a = ws.deserializeAttachment() || {},
      now = Date.now()
    if (!a.time || now - a.time >= 1000) {
      a.count = 0
      a.time = now
    }
    if (++a.count > 20) return
    ws.serializeAttachment(a)
    if (a.waiting) return
    if (!a.key) {
      if (m.type !== 'hello') return
      let key = crypto.randomUUID()
      if (m.create) {
        if (this.data) return ws.close(4002, 'Code already in use')
        this.data = {
          qa: m.qa === true,
          r: room(Number.isInteger(m.g) && ids[m.g] ? m.g : 0),
          keys: [key],
        }
      } else {
        if (!this.data) return ws.close(4001, 'Room unavailable')
        let { r, keys } = this.data
        if (
          (m.tv || !keys.includes(m.token)) &&
          (m.tv ? this.data.screen : this.data.inviteKey) &&
          m.invite !== (m.tv ? this.data.screen : this.data.inviteKey)
        )
          return ws.close(4001, 'Invitation replaced. Ask for a new link.')
        if (m.tv) {
          if (r.allowTV === false) return ws.close(4001, 'Spectators disabled')
          a.tv = true
          a.display = crypto.randomUUID()
        } else if (keys.includes(m.token)) key = m.token
        else {
          if (!r.locked && (r.approval || (r.game && !r.game.done))) {
            a.waiting = true
            a.key = key
            a.request = crypto.randomUUID()
            a.ticket = m.ticket
            ws.serializeAttachment(a)
            ws.send(
              JSON.stringify({
                waiting: a.request.slice(0, 5),
                nextRound: !!r.game && !r.game.done,
              }),
            )
            this.broadcast()
            return
          }
          if (r.locked || !update(r, 0, { type: 'joinSeat' }, true)) {
            this.count('joinRefused')
            return ws.close(4001, 'Room locked or full. Ask the host for TV view.')
          }
          keys.push(key)
        }
      }
      a.key = key
      ws.serializeAttachment(a)
      if (!a.tv) {
        const p = this.data.r.players[this.data.keys.indexOf(key)]
        if (
          Number.isInteger(m.avatar) &&
          m.avatar >= 0 &&
          m.avatar < 24 &&
          !this.data.r.players.some((x) => x.avatar === m.avatar) &&
          !this.data.r.game
        )
          p.avatar = m.avatar
        delete this.data.members?.[key]
        if (m.ticket) await this.link(key, m.ticket)
        if (m.create) {
          this.count('host')
          if (m.returnWeek === true) this.count('returnWithinWeek')
          if (
            Array.isArray(m.lineup) &&
            m.lineup.length <= 24 &&
            m.lineup.every((g) => Number.isInteger(g) && ids[g])
          )
            this.data.r.lineup = m.lineup
        } else if (m.token === key) this.count('reconnect')
      }
      if (!a.tv) ws.send(JSON.stringify({ token: key }))
    } else {
      if (!this.data || a.tv || m.type === 'joinSeat' || m.type === 'timeout') return
      let { r, keys } = this.data,
        i = keys.indexOf(a.key)
      if (i < 0) return
      if (i === (r.owner || 0) && m.type === 'close') return this.clear()
      if (
        i === (r.owner || 0) &&
        ['removeTV', 'approval', 'renew', 'resetTV', 'admit', 'deny'].includes(m.type)
      ) {
        if (m.type === 'removeTV' && typeof m.x === 'string') {
          const peer = this.ctx
            .getWebSockets()
            .find((p) => p.deserializeAttachment()?.display === m.x)
          if (!peer?.deserializeAttachment()?.tv) return
          this.data.screen = crypto.randomUUID()
          peer.close(4001, 'TV disconnected by host')
        }
        if (m.type === 'approval') r.approval = !r.approval
        if (m.type === 'renew' || m.type === 'resetTV') {
          if (m.type === 'renew') this.data.inviteKey = crypto.randomUUID()
          else this.data.screen = crypto.randomUUID()
          for (const peer of this.ctx.getWebSockets()) {
            const b = peer.deserializeAttachment()
            if (m.type === 'renew' ? b?.waiting : b?.tv) peer.close(4001, 'Invitation replaced')
          }
        }
        if (m.type === 'admit' || m.type === 'deny') {
          const peer = this.ctx
            .getWebSockets()
            .find((x) => x.deserializeAttachment()?.request === m.x)
          const b = peer?.deserializeAttachment()
          if (!b?.waiting) return
          if (m.type === 'admit' && r.game && !r.game.done) return
          if (m.type === 'deny' || r.locked || !update(r, i, { type: 'joinSeat' }, true))
            peer.close(4001, 'Seat unavailable')
          else {
            keys.push(b.key)
            b.waiting = false
            delete b.request
            peer.serializeAttachment(b)
            if (b.ticket) await this.link(b.key, b.ticket)
            peer.send(JSON.stringify({ token: b.key }))
          }
        }
        r.rev++
      } else if (!update(r, i, m, i === (r.owner || 0))) {
        this.broadcast()
        return
      }
      if (m.type === 'start' && r.players.filter((p) => !p.cpu).length > 1) {
        this.count('start')
        this.count('size' + r.players.filter((p) => !p.cpu).length)
        this.count(r.round === 1 ? 'firstRound' : 'anotherRound')
      }
      if (m.type === 'react') {
        this.broadcast()
        return
      }
      if (m.type === 'remove') {
        delete this.data.members?.[keys[m.x]]
        keys.splice(m.x, 1)
      }
      if (m.type === 'bot') keys.push(crypto.randomUUID())
    }
    if (!this.data.joined && this.data.r.players.filter((p) => !p.cpu).length >= 2) {
      this.data.joined = true
      this.count('joined')
    }
    if (!a.tv) this.data.until = now + lifetime
    this.broadcast()
    await this.save()
  }
  async link(key, ticket) {
    if (typeof ticket !== 'string' || ticket.length !== 36) return
    try {
      const row = await this.db
        .prepare('DELETE FROM arcade_seats WHERE ticket=? AND expires>? RETURNING user_id')
        .bind(ticket, Date.now())
        .first()
      if (row && this.data?.keys.includes(key)) (this.data.members ??= {})[key] = row.user_id
    } catch {
      console.warn('Seat stays guest')
    }
  }
  async clear() {
    this.data = null
    for (let ws of this.ctx.getWebSockets()) ws.close(4001, 'Room closed')
    await this.ctx.storage.deleteAll()
  }
  async alarm() {
    if (!this.data || Date.now() >= this.data.until) return this.clear()
    this.alarmTime = 0
    const r = this.data.r
    if (!cpu(r)) update(r, -2, { type: 'timeout' })
    this.broadcast()
    await this.save()
  }
}
