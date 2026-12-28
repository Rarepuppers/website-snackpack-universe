import { arcade } from './anytime.js'
import { bastion } from "./bastion.js";
// Thirteen tables and optional arcade profiles for the SnackPack arcade.
//   Room:  one Durable Object per table (friend tables and open tables).
//   Lobby: one Durable Object that sends Play online players to an open table.
//   DB:    D1 database of optional profiles (src/accounts.js).
import { DurableObject } from "cloudflare:workers";
import { createRoom, expired, identify, join, leave, openStatus, passTurn, playCards, say, sortHand, start, tick, viewFor } from "./room-logic.js";
import { catalog } from "./catalog.js";
import { privatePlay, advanceDue } from "./private-play.js";
import { backup } from "./thirteen-backup.js";
import { privateRooms, pruneRooms } from './private-rooms.js';
import { atlas } from "./atlas.js";
import { keeping } from "./keeping.js";
import { sha256, deleteUser, markPlayed, profile, publicIdentity, recordEvent, recordOnlineWin, signIn, signOut, updateProfile, userForSession, verifyGoogleToken } from "./accounts.js";

const ORIGINS = new Set(["https://www.snackpackuniverse.com", "https://snackpackuniverse.com", "http://localhost:4191", "http://127.0.0.1:4173"]);
const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
const PLACE = { locationHint: "enam" }; // most Thirteen players are in the US
const OPEN_TABLE_HOLD_MS = 20_000;

function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join("");
}

function cors(origin, response) {
  if (ORIGINS.has(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
  }
  return response;
}

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const bearer = (request) => (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
async function body(request) { try { return await request.json(); } catch { return {}; } }

// Separate object IDs keep private invalidations out of the six-letter table namespace.
// No cards, answers, session credentials or profile data travel over this channel.
function channel(env, id) {
  return env.ROOM.get(env.ROOM.idFromName("private:" + id), PLACE);
}
async function notify(env, id, device) {
  try { await channel(env,id).refreshPrivate(device); }
  catch { /* The client's fallback refresh will recover missed notifications. */ }
}

async function handle(request, env, url, ctx) {
  const path = url.pathname, method = request.method;

  if (method === "POST" && path === "/rooms") return json({ code: makeCode() });
  if (method === "POST" && path === "/lobby") {
    return json(await env.LOBBY.get(env.LOBBY.idFromName("main"), PLACE).find());
  }
  if (method === "GET" && path === "/catalog") return json({ ...catalog(), privateRooms: env.PRIVATE_ROOMS === "enabled", googleClientId: env.GOOGLE_CLIENT_ID || "" });

  // ── profiles ──
  if (!env.DB) return json({ error: "Profiles are not available." }, 503);
  if (method === "POST" && path === "/auth/google") {
    const { credential } = await body(request);
    let payload;
    try { payload = await verifyGoogleToken(credential, env.GOOGLE_CLIENT_ID); } catch { return json({ error: "Google sign-in didn't work. Try again." }, 401); }
    const { token, user, created } = await signIn(env.DB, payload.sub, env.SUB_SALT);
    return json({ session: token, created, ...(await profile(env.DB, user)) });
  }
  const token = bearer(request);
  if (method === "POST" && path === "/auth/logout") { await signOut(env.DB, token); return json({}); }
  const user = await userForSession(env.DB, token);
  if (method === "POST" && ["/me/rooms","/me/thirteen"].includes(path) && env.PRIVATE_ROOMS === "enabled") {
    const limit = path === "/me/thirteen" ? 131072 : 2048;
    if (Number(request.headers.get("Content-Length")) > limit) return json({ error: "Request too large." }, 413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > limit) return json({ error: "Request too large." }, 413);
    let input;
    try { input = JSON.parse(raw); } catch { return json({ error: "Invalid room request." }, 400); }
    let actor = user;
    if ((!token || input?.asGuest === true) && typeof input?.guest === "string" && /^[a-f0-9-]{36}$/.test(input.guest) && path === "/me/rooms") {
      actor = { guestHash: await sha256("guest:" + input.guest) };
    }
    if (!actor) return json({ error:"Signed out." },401);
    if (path === "/me/thirteen") return backup(env.DB,user,input,json);
    if (input?.action === "move") {
      if (typeof input.id !== "string" || !/^[a-f0-9-]{36}$/.test(input.id))
        return json({error:"Invalid table."},400);
      const identity = actor.guestHash ? {guestHash:actor.guestHash} : {id:actor.id};
      const {guest, ...move} = input;
      const result = await channel(env,input.id).submitPrivate(identity,move);
      return json(result.data,result.status);
    }
    if (["claim","poll"].includes(input?.action)) {
      return privatePlay(env.DB,actor,input,json,Date.now(),
        () => ctx.waitUntil(notify(env,input.id,input.device)));
    }
    return privateRooms(env.DB, actor, input, (data,status=200) => {
      if (status===200 && ["transfer","close","leave","removeGuest","link","revoke","invite"].includes(input.action))
        ctx.waitUntil(notify(env,input.id));
      return json(data,status);
    });
  }
  if (!user) return json({ error: "Signed out." }, 401);
  if (method==="POST" && path==="/me/arcade"){
    const raw=await request.text()
    if(raw.length>135000)return json({error:"Request too large."},413)
    let b
    try{b=JSON.parse(raw)}catch{return json({error:"Invalid action."},400)}
    if(!b||typeof b.action!=='string')return json({error:"Invalid action."},400)
    if(b.action!=='cloud'&&raw.length>16000)return json({error:"Request too large."},413)
    return arcade(env.DB,user,b,json,Date.now(),token)
  }
  if (method === "POST" && path === "/me/bastion") {
    const limit = 710000;
    if (Number(request.headers.get("Content-Length")) > limit) return json({error:"Save too large."},413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > limit) return json({error:"Save too large."},413);
    let input;
    try { input = JSON.parse(raw); } catch { return json({error:"Invalid request."},400); }
    return bastion(env.DB, user, input, json);
  }
  if (method === "POST" && path === "/me/keeping") {
    const limit = 1500000;
    if (Number(request.headers.get("Content-Length")) > limit) return json({error:"Save too large."},413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > limit) return json({error:"Save too large."},413);
    let input;
    try { input = JSON.parse(raw); } catch { return json({error:"Invalid request."},400); }
    return keeping(env.DB, user, input || {}, json);
  }
  if (method === "POST" && path === "/me/atlas") {
    if (Number(request.headers.get("Content-Length")) > 65536) return json({error:"Save too large."},413);
    return atlas(env.DB, user, (await body(request)) || {}, (data,status) =>
      json({ ...data, privateRooms: env.PRIVATE_ROOMS === "enabled" },status));
  }
  if (method === "GET" && path === "/me") return json(await profile(env.DB, user));
  if (method === "POST" && path === "/me") {
    const result = await updateProfile(env.DB, user, await body(request));
    if (result.error) return json({ error: result.error }, 400);
    return json(await profile(env.DB, result.user));
  }
  if (method === "POST" && path === "/me/event") {
    const { game, action } = await body(request);
    const result = await recordEvent(env.DB, user, game, action);
    if (result.error) return json(result, 400);
    const fresh = await userForSession(env.DB, token);
    return json({ newlyUnlocked: (await profile(env.DB, fresh)).newlyUnlocked });
  }
  if (method === "POST" && path === "/me/delete") { await deleteUser(env.DB, user.id); return json({ deleted: true }); }
  return json({ error: "Not found" }, 404);
}

export default {
  async scheduled(event, env) {
    if (env.PRIVATE_ROOMS === "enabled") {
      if(new Date(event.scheduledTime).getUTCMinutes()===0){
        const now=Date.now()
        // Estimated storage writes only. Do not confuse these with account-wide usage.
        try{
          const usage=await env.DB.prepare("SELECT sum(total) AS writes FROM night_counts WHERE day=? AND event='stateWrites'").bind(new Date(now).toISOString().slice(0,10)).first()
          const level=[90,75,50].find(n=>usage?.writes>=n*1000)
          if(level)console.warn('Completed room write estimate crossed '+level+'% of daily free allowance')
        }catch{console.warn('Night usage check unavailable')}
        await env.DB.batch([env.DB.prepare('DELETE FROM circle_nights WHERE played<?').bind(now-35*86400000),env.DB.prepare('DELETE FROM circle_scores WHERE day<?').bind(new Date(now-8*86400000).toISOString().slice(0,10))])
        await env.DB.prepare('DELETE FROM arcade_daily WHERE day<?').bind(new Date(now-365*86400000).toISOString().slice(0,10)).run()
        await env.DB.batch(['DELETE FROM arcade_turns WHERE expires<?','DELETE FROM arcade_seats WHERE expires<?','DELETE FROM arcade_results WHERE at<?'].map((sql,i)=>env.DB.prepare(sql).bind(now-(i===2?35*86400000:0))))
      }
      await pruneRooms(env.DB);
      await advanceDue(env.DB,Date.now(),id=>notify(env,id));
    }
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return cors(origin, new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400" } }));
    }
    if (!ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });
    const watch = /^\/watch\/([a-f0-9-]{36})$/.exec(url.pathname);
    if (watch && env.PRIVATE_ROOMS === "enabled" && request.headers.get("Upgrade") === "websocket")
      return channel(env,watch[1]).fetch(request);
    const match = /^\/rooms\/([A-Z]{6})$/.exec(url.pathname);
    if (match && request.headers.get("Upgrade") === "websocket") {
      return env.ROOM.get(env.ROOM.idFromName(match[1]), PLACE).fetch(request);
    }
    try {
      return cors(origin, await handle(request, env, url, ctx));
    } catch (error) {
      console.error(error);
      return cors(origin, json({ error: "Something went wrong. Try again." }, 500));
    }
  },
};

export class Lobby extends DurableObject {
  // Returns an open table with a free seat, or makes a new one. A table handed out
  // in the last 20 s counts as taken even before its player connects, so two people
  // arriving together sit at the same table.
  async find() {
    const now = Date.now();
    const tables = (await this.ctx.storage.get("tables")) || [];
    const kept = [];
    let chosen = null;
    for (const table of tables) {
      const status = await this.env.ROOM.get(this.env.ROOM.idFromName(table.code), PLACE).status();
      const held = now - table.handedOut < OPEN_TABLE_HOLD_MS;
      if (!status.alive && !held) continue;
      kept.push(table);
      if (!chosen && (status.usable || (held && status.people < 4))) chosen = table;
    }
    if (!chosen) {
      chosen = { code: makeCode(), handedOut: now };
      await this.env.ROOM.get(this.env.ROOM.idFromName(chosen.code), PLACE).openTable();
      kept.unshift(chosen);
    }
    chosen.handedOut = now;
    await this.ctx.storage.put("tables", kept.slice(0, 12));
    return { code: chosen.code };
  }
}

export class Room extends DurableObject {
  // Serialize competing submissions for one room. D1 still checks the roster,
  // revision and controlling device against concurrent administration and timers.
  async submitPrivate(actor,input) {
    return this.ctx.blockConcurrencyWhile(async () => {
      try {
        return await privatePlay(this.env.DB,actor,input,(data,status=200)=>({data,status}),
          Date.now(),()=>this.refreshPrivate(input.device));
      } catch (error) {
        console.error("Private move failed",error.name);
        return {data:{error:"Table unavailable. Refresh and try again."},status:503};
      }
    });
  }

  refreshPrivate(except) {
    for (const peer of this.ctx.getWebSockets()) {
      if (peer.deserializeAttachment()?.device === except) continue;
      try { peer.send("refresh"); } catch { /* already disconnected */ }
    }
  }

  async watch(request, id) {
    const protocol = request.headers.get("Sec-WebSocket-Protocol") || "";
    const device = /^seat-([a-f0-9-]{36})$/.exec(protocol)?.[1];
    if (!device) return new Response("Missing seat", {status:403});
    const member = await this.env.DB.prepare(`SELECT seat FROM private_members m
      JOIN private_rooms r ON r.id=m.room WHERE m.room=? AND m.controller=? AND r.expires>?`)
      .bind(id,device,Date.now()).first();
    if (!member) return new Response("Seat unavailable", {status:403});
    for (const peer of this.ctx.getWebSockets()) {
      if (peer.deserializeAttachment()?.seat===member.seat) peer.close(4003,"Seat reopened");
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ device, seat:member.seat });
    this.refreshPrivate(device);
    return new Response(null,{status:101,webSocket:pair[0],headers:{"Sec-WebSocket-Protocol":protocol}});
  }

  async openTable() {
    if (!(await this.ctx.storage.get("room"))) await this.ctx.storage.put("room", createRoom(Date.now(), true));
  }

  async status() {
    const room = await this.ctx.storage.get("room");
    const now = Date.now();
    return { alive: !!room && !expired(room, now), ...openStatus(room, now) };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const code = url.pathname.split("/").pop();
    if (url.pathname.startsWith("/watch/")) return this.watch(request,code);
    const token = url.searchParams.get("token") || "";
    if (!/^[a-z0-9]{16,40}$/.test(token)) return new Response("Bad token", { status: 400 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ token, code });
    const room = (await this.ctx.storage.get("room")) || createRoom(Date.now());
    const result = join(room, token, Date.now());
    if (result.error) {
      pair[1].send(JSON.stringify({ t: "error", fatal: true, message: result.error }));
      pair[1].close(4000, "closed");
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    await this.save(room);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(socket, raw) {
    if (socket.deserializeAttachment()?.device) { socket.close(1008,"Listen only"); return; }
    const { token } = socket.deserializeAttachment();
    const room = await this.ctx.storage.get("room");
    if (!room || typeof raw !== "string" || raw.length > 400) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    const now = Date.now();
    let result = {};
    if (message.t === "start") result = start(room, token, message.mode, now, message.scoring, message.revision, message.turnLimit);
    else if (message.t === "play") result = playCards(room, token, message.ids, now, message.revision);
    else if (message.t === "pass") result = passTurn(room, token, now, message.revision);
    else if (message.t === "sort") sortHand(room, token);
    else if (message.t === "say") result = say(room, token, message.id, now);
    else if (message.t === "hello") result = await this.hello(room, token, message.session);
    else return;
    if (result.ignored) return;
    if (result.error) { socket.send(JSON.stringify({ t: "error", message: result.error })); return; }
    await this.save(room);
  }

  // A signed-in player sends their session once connected; guests send nothing.
  async hello(room, token, session) {
    if (!session || !this.env.DB) return { ignored: true };
    let user = null;
    try { user = await userForSession(this.env.DB, session); } catch (error) { console.error(error); }
    if (!user) return { ignored: true };
    identify(room, token, publicIdentity(user), user.id);
    try { await markPlayed(this.env.DB, user); } catch (error) { console.error(error); }
    return {};
  }

  async webSocketClose(socket) { await this.dropped(socket); }
  async webSocketError(socket) { await this.dropped(socket); }

  async dropped(socket) {
    if (socket.deserializeAttachment()?.device) return;
    const { token } = socket.deserializeAttachment();
    const stillHere = this.ctx.getWebSockets().some((s) => s !== socket && s.deserializeAttachment().token === token);
    if (stillHere) return;
    const room = await this.ctx.storage.get("room");
    if (!room) return;
    leave(room, token, Date.now());
    await this.save(room);
  }

  async alarm() {
    const room = await this.ctx.storage.get("room");
    if (!room) return;
    const now = Date.now();
    if (expired(room, now)) {
      for (const socket of this.ctx.getWebSockets()) socket.close(4001, "expired");
      await this.ctx.storage.deleteAll();
      return;
    }
    tick(room, now);
    await this.save(room);
  }

  async save(room) {
    if (room.settle) {
      const { userId } = room.settle;
      room.settle = null;
      if (this.env.DB) {
        try { await recordOnlineWin(this.env.DB, userId); } catch (error) { console.error(error); }
      }
    }
    await this.ctx.storage.put("room", room);
    const wake = room.deadline ?? room.touched + 2 * 60 * 60 * 1000 + 1000;
    await this.ctx.storage.setAlarm(wake);
    const now = Date.now();
    for (const socket of this.ctx.getWebSockets()) {
      const { token, code } = socket.deserializeAttachment();
      try { socket.send(JSON.stringify(viewFor(room, token, code, now))); } catch { /* the close handler tidies up */ }
    }
  }
}
