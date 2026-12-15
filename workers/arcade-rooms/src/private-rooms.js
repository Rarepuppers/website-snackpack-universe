import { publicIdentity, sha256 } from "./accounts.js";

const DAY = 86_400_000;
const LIFETIME = 30 * DAY;
const INVITE = 7 * DAY;
const HOST_LIMIT = 5;
const JOIN_LIMIT = 10;
const capacities = new Map([["thirteen", 4], ["atlas", 8]]);
const uuid = value => typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);

// Keep the quota check and write in the same SQL statement. Two devices
// trying for the last seat must never both succeed.
const hosted = "(SELECT count(*) FROM private_rooms WHERE host=? AND game=? AND expires>?)";
const joined = `(SELECT count(*) FROM private_members m JOIN private_rooms r ON r.id=m.room
  WHERE m.user_id=? AND r.host<>m.user_id AND r.game=? AND r.expires>?)`;
const owner = "id=? AND game=? AND host=? AND revision=? AND expires>?";

export async function pruneRooms(db, now = Date.now()) {
  await db.prepare("DELETE FROM private_results WHERE finished<=?").bind(now-90*DAY).run();
  return db.prepare(`DELETE FROM private_rooms WHERE id IN
    (SELECT id FROM private_rooms WHERE expires<=? ORDER BY expires LIMIT 100)`).bind(now).run();
}

// Called with the authenticated Arcade user only. No browser-supplied account IDs.
export async function privateRooms(db, user, input, json, now = Date.now()) {
  const { action, game, id, revision, seat, invite } = input ?? {};
  const capacity = capacities.get(game);
  const invalid = () => json({ error: "Invalid room request." }, 400);
  const conflict = () => json({ error: "Table unavailable or changed. Refresh your tables." }, 409);
  if (!capacity) return invalid();
  const guest = user.guestHash;
  const uid = guest || user.id;
  if (guest && !["join","details","leave"].includes(action)) return invalid();
  const query = (sql, ...args) => db.prepare(sql).bind(...args);
  const write = async (sql, ...args) => (await query(sql, ...args).run()).meta.changes > 0;
  const expires = now + LIFETIME;

  if (action === "list") {
    const { results } = await query(`SELECT r.id,r.revision,r.expires,r.locked,r.timed,
      json_extract(r.state,'$.done') AS done,
      json_array_length(r.state,'$.questions') AS total,
      CASE WHEN r.timed THEN json_extract(r.state,'$.index')
        ELSE json_array_length(r.state,'$.answers."'||m.seat||'"') END AS position,
      CASE WHEN r.timed THEN json_type(r.state,'$.answers."'||m.seat||'"['||coalesce(json_extract(r.state,'$.index'),0)||']') IS NOT NULL END AS answered,
      EXISTS(SELECT 1 FROM json_each(r.state,'$.resigned') WHERE value=m.seat) AS resigned,
      json_extract(r.state,'$.game.turn') AS turn,json_extract(r.state,'$.game.mode') AS mode,
      json_extract(r.state,'$.game.winner') AS winner,m.seat,r.host=m.user_id AS hosting,
      (SELECT count(*) FROM private_members WHERE room=r.id) AS members
      FROM private_members m JOIN private_rooms r ON r.id=m.room
      WHERE m.user_id=? AND r.game=? AND r.expires>? ORDER BY r.expires DESC,r.id`, uid, game, now).all();
    return json({ rooms: results });
  }

  if (action === "create") {
    const room = crypto.randomUUID();
    const created = await write(`INSERT INTO private_rooms (id,game,host,expires)
      SELECT ?,?,?,? WHERE ${hosted} < ?`, room, game, uid, expires, uid, game, now, HOST_LIMIT);
    return created ? json({ id: room }) : json({ error: "You already host five tables." }, 409);
  }

  if (action === "join") {
    if (!uuid(invite)) return invalid();
    const hash = await sha256(invite);
    const active = "r.game=? AND r.invite_hash=? AND r.invite_until>? AND r.expires>?";
    const args = [game, hash, now, now];
    // Returning members keep their seat, even if the room or their quota is full.
    const existing = () => query(`SELECT r.id,m.seat FROM private_rooms r
      JOIN private_members m ON m.room=r.id WHERE ${active} AND coalesce(m.user_id,m.guest_hash)=?`, ...args, uid).first();
    const current = await existing();
    if (current) return json(current);
    const member = await query(`WITH slots(n) AS (VALUES (0),(1),(2),(3),(4),(5),(6),(7))
      INSERT INTO private_members (room,user_id,guest_hash,seat)
      SELECT r.id,?,?,slots.n FROM private_rooms r CROSS JOIN slots
      WHERE ${active} AND r.locked=0 AND (?=0 OR r.allow_guests=1) AND slots.n<? AND ${joined} < ?
      AND NOT EXISTS (SELECT 1 FROM private_members WHERE room=r.id AND seat=slots.n)
      ORDER BY slots.n LIMIT 1 ON CONFLICT DO NOTHING RETURNING room AS id,seat`,
      guest ? null : uid, guest || null, ...args, guest ? 1 : 0, capacity, uid, game, now, JOIN_LIMIT).first();
    if (member) return json(member);
    const retry = await existing();
    return retry ? json(retry) : conflict();
  }

  if (!uuid(id)) return invalid();
  if (action === "link" && !guest && uuid(input.guest)) {
    const hash = await sha256("guest:" + input.guest);
    const linked = await write(`UPDATE private_members SET user_id=?,guest_hash=NULL,controller=NULL
      WHERE room=? AND guest_hash=? AND EXISTS
      (SELECT 1 FROM private_rooms WHERE id=? AND game=? AND expires>? AND timed=0)
      AND NOT EXISTS (SELECT 1 FROM private_members WHERE room=? AND user_id=?) AND ${joined} < ?`,
      uid,id,hash,id,game,now,id,uid,uid,game,now,JOIN_LIMIT);
    return linked ? json({ok:true}) : conflict();
  }
  if (action === "details") {
    const { results } = await query(`SELECT r.revision,r.expires,r.locked,m.guest_hash IS NOT NULL AS guest,m.seat,m.user_id=r.host AS hosting,
      coalesce(m.user_id,m.guest_hash)=? AS self,u.adj,u.noun,u.num,u.avatar,u.badge
      FROM private_rooms r JOIN private_members m ON m.room=r.id LEFT JOIN users u ON u.id=m.user_id
      WHERE r.id=? AND r.game=? AND r.expires>?
      AND EXISTS (SELECT 1 FROM private_members WHERE room=r.id AND coalesce(user_id,guest_hash)=?) ORDER BY m.seat`,
      uid, id, game, now, uid).all();
    if (!results.length) return conflict();
    const history = await query(`SELECT finished,summary FROM private_results
      WHERE room=? AND finished>? ORDER BY version DESC LIMIT 20`,id,now-90*DAY).all();
    return json({ history:history.results,id, locked: !!results[0].locked, revision: results[0].revision, expires: results[0].expires,
      members: results.map(row => ({ seat: row.seat, hosting: !!row.hosting, self: !!row.self,
        guest: !!row.guest, ...publicIdentity(row.guest ? null : row) })) });
  }

  if (!Number.isSafeInteger(revision) || revision < 1) return invalid();
  const args = [id, game, uid, revision, now];
  let changed;
  if (action === "invite" || action === "revoke") {
    const token = action === "invite" ? crypto.randomUUID() : null;
    const until = token ? now + INVITE : null;
    changed = await write(`UPDATE private_rooms SET invite_hash=?,invite_until=?,expires=?,allow_guests=?,
      revision=revision+1 WHERE ${owner}`, token ? await sha256(token) : null, until, expires, input.guests === true ? 1 : 0, ...args);
    return changed ? json({ invite: token, until, revision: revision + 1 }) : conflict();
  }
  if (action === "removeGuest" && Number.isInteger(seat)) {
    changed = await write(`DELETE FROM private_members WHERE room=? AND seat=? AND guest_hash IS NOT NULL
      AND EXISTS (SELECT 1 FROM private_rooms WHERE locked=0 AND ${owner})`,id,seat,...args);
  } else if (action === "close") {
    changed = await write(`DELETE FROM private_rooms WHERE locked=0 AND ${owner}`, ...args);
  } else if (action === "leave") {
    changed = await write(`DELETE FROM private_members WHERE room=? AND coalesce(user_id,guest_hash)=? AND EXISTS
      (SELECT 1 FROM private_rooms WHERE locked=0 AND id=? AND game=? AND host<>? AND revision=? AND expires>?)`,
      id, uid, ...args);
  } else if (action === "transfer") {
    if (!Number.isInteger(seat) || seat < 0 || seat >= capacity) return invalid();
    // Revision binds the chosen seat to the roster the host actually saw.
    changed = await write(`UPDATE private_rooms SET host=target.user_id,invite_hash=NULL,
      invite_until=NULL,revision=revision+1,expires=? FROM private_members AS target
      WHERE locked=0 AND ${owner} AND target.room=private_rooms.id AND target.seat=? AND target.user_id<>?
      AND (SELECT count(*) FROM private_rooms h WHERE h.host=target.user_id AND h.game=? AND h.expires>?) < ?
      AND ${joined} < ?`, expires, ...args, seat, uid, game, now, HOST_LIMIT, uid, game, now, JOIN_LIMIT);
  } else return invalid();
  return changed ? json({ ok: true }) : conflict();
}
