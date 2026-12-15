import { publicIdentity } from "./accounts.js";
import { createRoom, start, playCards, passTurn, sortHand, say, tick, viewFor } from "./room-logic.js";
import { seriesScores } from "./thirteen-session.js";
import { atlasRound } from "./atlas-round.js";

const DAY = 86400000;
const stale = { error: "The table changed. Refresh and try again." };
const token = seat => "seat-" + seat;
const playing = room => room.game && room.game.winner === null;

function thirteen(row, members, me, move, now) {
  const room = row.state ? JSON.parse(row.state) : createRoom(now);
  const seats = room.seats;
  room.seats = [null,null,null,null];
  for (const m of members) {
    const connected = m.seen != null && now - m.seen < 15000;
    if (m.hosting) room.host = m.seat;
    if (row.locked && room.resigned?.includes(m.seat)) continue;
    room.seats[m.seat] = { token: token(m.seat), connected, goneAt: m.seen ?? 0,
      saidAt: seats[m.seat]?.saidAt, who: m.user_id ? publicIdentity(m) : null, userId: m.user_id };
  }
  const key = token(me?.seat);
  // A player who resigned keeps their lobby seat but cannot see the computer hand.
  if (!row.locked && room.resigned?.length && room.game) {
    room.game = null;
    room.series = null;
    room.resigned = [];
  }
  let changed = false;
  // Advance only server deadlines. Never time out a human in an untimed game.
  function schedule() {
    if (!playing(room)) { room.deadline = null; return; }
    const player = room.seats[room.game.turn];
    if (!player) room.deadline ??= now + 1100;
    else if (room.async) room.deadline = null;
    else if (!player.connected) room.deadline = Math.min(room.deadline, Math.max(player.goneAt + 30000, now + 1100));
  }
  if (playing(room) && !room.seats[room.game.turn] && room.deadline == null) {
    room.deadline = now;
  }
  if (playing(room) && !room.async && room.seats[room.game.turn] && !room.seats[room.game.turn].connected) {
    const grace = room.seats[room.game.turn].goneAt + 30000;
    if (grace < room.deadline) { room.deadline = grace; changed = true; }
  }
  if (playing(room) && room.deadline != null && now >= room.deadline) {
    // A late request cannot extend a timer by reconnecting.
    const current = room.seats[room.game.turn];
    if (current && !current.connected) current.goneAt = Math.min(current.goneAt, now - 30000);
    tick(room, now);
    schedule();
    changed = true;
  } else if (move) {
    if (move.revision !== room.revision || move.roster !== row.revision) return stale;
    let result;
    if (move.t === "start") {
      if (!row.locked) {
        room.async = move.turnLimit === 0;
        room.resigned = [];
      }
      if (!room.async && members.some(m => m.seen == null || now - m.seen >= 15000))
        return { error: "Everyone must be here for a timed deal. Try Play when ready." };
      result = start(room, key, move.mode, now, move.scoring, move.revision, move.turnLimit);
    } else if (move.t === "play") result = playCards(room, key, move.ids, now, move.revision);
    else if (move.t === "pass") result = passTurn(room, key, now, move.revision);
    else if (move.t === "sort") sortHand(room, key);
    else if (move.t === "say") result = say(room, key, move.id, now);
    else if (move.t === "resign" && playing(room) && !room.series && room.async && room.seats[me.seat]) {
      room.resigned.push(me.seat);
      room.seats[me.seat] = null;
      room.revision++;
    } else return stale;
    if (result?.error) return result;
    schedule();
    changed = true;
  }
  const locked = !!(playing(room) || (room.series && room.series.results.length < 3));
  const view = me && viewFor(room, key, "", now);
  if (view) Object.assign(view, { async: room.async, seat: me.seat, resigned: !room.seats[me.seat], host: room.host });
  if (!locked && row.locked && room.game) {
    room.summary = room.series ? "Series · Winning seat " + (view?.series?.leaders || seriesScores(room.series).leaders).map(n=>n+1).join(" & ")
      : room.game.mode + " · Seat " + (room.game.winner+1) + " won";
  }
  const win = room.settle ? room.game.winner : null;
  room.settle = null;
  // Never persist profile data or account IDs in match snapshots.
  room.seats = room.seats.map(s => s && ({ saidAt: s.saidAt }));
  return { state: room, changed, locked, timed: !!playing(room) && !room.async, due: room.deadline, win, view };
}

export async function privatePlay(db, user, input, json, now = Date.now(), signal = null, retries = 4) {
  const { game, id, device, action, move } = input;
  const background = !user;
  if ((!background && !["move","claim","poll"].includes(action)) ||
      !["thirteen","atlas"].includes(game) || typeof id !== "string" ||
      (!background && (typeof device !== "string" || !/^[a-f0-9-]{36}$/.test(device))))
    return json({ error: "Invalid table request." }, 400);
  if (move && action!=="move") return json({error:"Invalid action."},400);
  const uid = user?.guestHash || user?.id;
  const q = (sql,...args) => db.prepare(sql).bind(...args);
  const denied = () => json({ error: "This seat is unavailable." }, 403);
  if (!background && action === "claim") {
    await q("UPDATE private_members SET controller=?,seen=? WHERE room=? AND coalesce(user_id,guest_hash)=?",
      device,now,id,uid).run();
  }
  const { results } = await q(`SELECT r.state,r.revision,r.version,r.locked,r.timed,m.seat,m.controller,m.seen,
    m.user_id,m.guest_hash,m.user_id=r.host AS hosting,u.adj,u.noun,u.num,u.avatar,u.badge
    FROM private_rooms r JOIN private_members m ON r.id=m.room LEFT JOIN users u ON u.id=m.user_id
    WHERE r.id=? AND r.game=? AND r.expires>? ORDER BY m.seat`,id,game,now).all();
  const row = results[0];
  const me = results.find(m => (m.user_id || m.guest_hash) === uid);
  if (!row || (!background && !me)) return denied();
  if (me && me.controller !== device) return json({ error: "This seat is open on another device. Reload to take control." }, 423);
  if (me && now - me.seen >= 7000) {
    await q("UPDATE private_members SET seen=? WHERE room=? AND seat=? AND controller=?",now,id,me.seat,device).run();
    me.seen = now;
  }
  const run = game === "atlas" ? atlasRound : thirteen;
  const result = run(row, results, me, move, now);
  if (result.error) return json(result,409);
  const { state, changed, locked, timed, due, win, view } = result;
  if (changed) {
    const args = [JSON.stringify(state),+locked,+timed,due ?? null,now+30*DAY,win ?? null,now,
      id,row.version,row.revision];
    let guard = "";
    if (me) {
      guard = " AND EXISTS (SELECT 1 FROM private_members WHERE room=? AND seat=? AND controller=?)";
      args.push(id,me.seat,device);
    }
    try {
      const saved = await q(`UPDATE private_rooms SET state=?,locked=?,timed=?,due=?,expires=?,winner=?,modified=?,
        version=version+1 WHERE id=? AND version=? AND revision=?` + guard,...args).run();
      if (!saved.meta.changes) {
        // Parallel answers share a question revision. Recheck it and the seat
        // against the winning write. Never replay an answer on the next prompt.
        if (game==="atlas" && move?.t==="answer" && retries>0)
          return privatePlay(db,user,input,json,now,signal,retries-1);
        return json(stale,409);
      }
    } catch (e) {
      if (/private_live.user_id/.test(e.message)) return json({error:"A player already has a live match."},409);
      throw e;
    }
  }
  // Avoid a fan-out for every individual answer. Other players need the
  // next question immediately, but a partial count can wait for a heartbeat.
  const partialAnswer = game==="atlas" && move?.t==="answer" && locked && move.revision===state.revision;
  if (changed && signal && !partialAnswer) await signal();
  return json({ ...view, now, locked, roster: row.revision });
}

export async function advanceDue(db, now = Date.now(), signal = null) {
  const { results } = await db.prepare("SELECT id,game FROM private_rooms WHERE due<=? AND expires>? ORDER BY due LIMIT 12").bind(now,now).all();
  for (const row of results) await privatePlay(db,null,row,()=>{},now,signal && (()=>signal(row.id)));
}
