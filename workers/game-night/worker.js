import { active, room, update, snapshot, cpu } from '../../play/together/room.js'
import { ids, bots } from '../../play/together/catalog.js'
const lifetime = 2 * 3600 * 1000
export default {
  fetch(req, env) {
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
    return env.NIGHT.get(env.NIGHT.idFromName(u.pathname)).fetch(req)
  },
}
export class Night {
  constructor(ctx) {
    this.ctx = ctx
    ctx.blockConcurrencyWhile(async () => {
      this.data = await ctx.storage.get('room')
      if (this.data?.parts) {
        this.parts = this.data.parts
        const chunks = await ctx.storage.get(Array.from({ length: this.data.parts }, (_, i) => 'p' + i))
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
  async save() {
    const d = this.data
    if (!d) return
    const s = d.r.game
    // Split large drawing chains and overwrite any leftover chunks when cleared.
    const json = JSON.stringify(d),
      parts = Math.ceil(json.length / 24000)
    const values = { room: { parts } }
    for (let i = 0; i < Math.max(this.parts || 0, parts); i++)
      values['p' + i] = json.slice(24000 * i, 24000 * (i + 1))
    this.parts = parts
    await this.ctx.storage.put(values)
    await this.ctx.storage.setAlarm(
      Math.min(
        d.until,
        d.r.paused
          ? Infinity
          : s && !s.done && (d.r.players[active(d.r)]?.cpu || d.r.players[active(d.r)]?.sub)
            ? Date.now() + 650
            : s?.deadline || Infinity,
      ),
    )
  }
  async webSocketClose(ws) {
    if (!this.data) return
    this.broadcast(ws)
    await this.save()
  }
  broadcast(skip) {
    const { r, keys } = this.data
    const live = this.ctx.getWebSockets().filter((x) => x !== skip && x.readyState === 1)
    const connected = new Set(live.map((x) => x.deserializeAttachment()?.key))
    r.players.forEach((p, j) => {
      p.online = p.cpu || connected.has(keys[j])
      p.sub = !p.online && !!r.game && !r.game.done && bots.includes(r.g)
    })
    if (!r.players[r.owner || 0]?.online) {
      const j = r.players.findIndex((p) => p.online && !p.cpu)
      if (j >= 0) r.owner = j
    }
    for (const ws of live) {
      const a = ws.deserializeAttachment()
      if (!a?.key) continue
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
        ws.send(JSON.stringify(snapshot(r, i, i === (r.owner || 0))))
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
    if (!a.key) {
      if (m.type !== 'hello') return
      let key = crypto.randomUUID()
      if (m.create) {
        if (this.data) return ws.close(4002, 'Code already in use')
        this.data = { r: room(Number.isInteger(m.g) && ids[m.g] ? m.g : 0), keys: [key] }
      } else {
        if (!this.data) return ws.close(4001, 'Room unavailable')
        let { r, keys } = this.data
        if (m.tv) {
          if (r.allowTV === false) return ws.close(4001, 'Spectators disabled')
          a.tv = true
        } else if (keys.includes(m.token)) key = m.token
        else {
          if (r.locked || !update(r, 0, { type: 'joinSeat' }, true))
            return ws.close(4001, 'Round active or room full. Try TV view.')
          keys.push(key)
        }
      }
      a.key = key
      ws.serializeAttachment(a)
      if (!a.tv) ws.send(JSON.stringify({ token: key }))
    } else {
      if (!this.data || a.tv || m.type === 'joinSeat' || m.type === 'timeout') return
      let { r, keys } = this.data,
        i = keys.indexOf(a.key)
      if (i < 0) return
      if (i === (r.owner || 0) && m.type === 'close') return this.clear()
      if (!update(r, i, m, i === (r.owner || 0))) {
        ws.send(JSON.stringify(snapshot(r, i, i === (r.owner || 0))))
        return
      }
      if (m.type === 'remove') keys.splice(m.x, 1)
      if (m.type === 'bot') keys.push(crypto.randomUUID())
    }
    if (!a.tv) this.data.until = now + lifetime
    this.broadcast()
    await this.save()
  }
  async clear() {
    this.data = null
    for (let ws of this.ctx.getWebSockets()) ws.close(4001, 'Room closed')
    await this.ctx.storage.deleteAll()
  }
  async alarm() {
    if (!this.data || Date.now() >= this.data.until) return this.clear()
    const r = this.data.r
    if (!cpu(r)) update(r, -2, { type: 'timeout' })
    this.broadcast()
    await this.save()
  }
}
