import { nicknameText } from "./catalog.js";
import { verify } from "./keeping-engine.js";
const weeks = (x) => x.actions.filter((a) => a.type === "endWeek").length;
const setup = (x) =>
  JSON.stringify([
    x.cityId,
    x.characterId,
    x.lifePlan,
    x.mode,
    x.difficulty,
    x.seed,
    x.replayHash,
  ]);
const through = (actions, n) => {
  if (!n) return [];
  let count = 0;
  const last = actions.findIndex((a) => a.type === "endWeek" && ++count === n);
  return actions.slice(0, last + 1);
};
function active([a, b]) {
  if (weeks(a) > weeks(b)) return 1;
  return a.result || b.result ? null : 0;
}
function validate(raw, checked) {
  const x = checked(raw);
  if (
    x.mode !== "quick" ||
    x.difficulty !== "striver" ||
    x.cityId === "legacy-fictional" ||
    x.actions.length > 1500
  )
    throw Error();
  verify(x);
  return x;
}
function pair(raw, checked) {
  if (typeof raw.ai !== "boolean" || raw.seats.length !== 2) throw Error();
  const seats = raw.seats.map((x) => validate(x, checked));
  const [a, b] = seats,
    gap = weeks(a) - weeks(b);
  if (
    setup(a) !== setup(b) ||
    gap < 0 ||
    gap > 1 ||
    (gap && (raw.ai || b.result))
  )
    throw Error();
  const rival = raw.rival ?? "Morgan";
  if (!["Morgan", "Devi", "Ivy", "Sam", "Juno", "Zara", "Theo"].includes(rival)) throw Error();
  return { ai: raw.ai, seats, rival };
}
function view(row, id) {
  if (!row) return null;
  const data = JSON.parse(row.data),
    seat = row.host === id ? 0 : 1;
  const next = active(data.seats);
  const round = weeks(data.seats[1]);
  const other = data.seats[1 - seat];
  other.actions = through(other.actions, round);
  if (next !== null) delete other.result;
  return {
    id: row.id,
    revision: row.revision,
    seat,
    active: row.guest ? next : null,
    waiting: !row.guest,
    code: row.guest ? null : row.code,
    round,
    data,
    updated: row.updated,
  };
}
export async function matches(db, user, input, json, checked) {
  const id = user.id,
    now = Date.now(),
    op = input.snapshot?.op;
  const bad = () => json({ error: "Invalid match." }, 400);
  const conflict = () => json({ error: "Check the current match." }, 409);
  const find = (roomId) =>
    db
      .prepare("SELECT * FROM keeping_rooms WHERE id=? AND (host=? OR guest=?)")
      .bind(roomId, id, id)
      .first();
  if (op === "check") {
    await db
      .prepare(
        "INSERT OR IGNORE INTO keeping_saves(user_id,generation) VALUES (?,?)",
      )
      .bind(id, crypto.randomUUID())
      .run();
    await db
      .prepare("INSERT OR IGNORE INTO keeping_matches(user_id) VALUES (?)")
      .bind(id)
      .run();
  }
  const profile = await db
    .prepare(
      "SELECT s.generation,m.revision,m.data,m.updated FROM keeping_matches m JOIN keeping_saves s ON s.user_id=m.user_id WHERE m.user_id=?",
    )
    .bind(id)
    .first();
  if (!profile) return conflict();
  // Old rows are a single pair. Existing clients keep reading and writing slot one.
  const stored = JSON.parse(profile.data);
  const backups =
    stored?.version === 2
      ? stored.slots
      : [
          stored ? { data: stored, updated: profile.updated } : null,
          null,
          null,
        ];
  const slot = input.snapshot?.slot ?? 0;
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return bad();
  if (op === "check") {
    const rows = (
      await db
        .prepare(
          "SELECT * FROM keeping_rooms WHERE host=? OR guest=? ORDER BY updated DESC,id",
        )
        .bind(id, id)
        .all()
    ).results;
    const selected = input.snapshot.roomId;
    const rooms = rows.map((row) => {
      const { id, revision, seat, active, waiting, round, data } = view(
        row,
        user.id,
      );
      return {
        id,
        revision,
        seat,
        active,
        waiting,
        round,
        character: data.seats[0].characterId,
        city: data.seats[0].cityId,
      };
    });
    return json({
      generation: profile.generation,
      revision: profile.revision,
      backup: backups[0]?.data ?? null,
      backups,
      updated: backups[0]?.updated ?? null,
      nickname: nicknameText(user.adj, user.noun, user.num),
      rooms,
      room: view(selected ? rows.find((r) => r.id === selected) : rows[0], id),
    });
  }
  if (
    input.generation !== profile.generation ||
    !Number.isSafeInteger(input.revision)
  )
    return conflict();
  const { data, code, roomId } = input.snapshot;
  const identity =
    " EXISTS(SELECT 1 FROM keeping_saves WHERE user_id=? AND generation=?)";
  const identityArgs = [id, input.generation];
  const free =
    " (SELECT COUNT(*) FROM keeping_rooms WHERE host=? OR guest=?) < 4";
  let write;
  if (op === "backup" || op === "clear") {
    let payload = null;
    if (op === "backup")
      try {
        payload = pair(data, checked);
      } catch {
        return bad();
      }
    backups[slot] = payload ? { data: payload, updated: now } : null;
    const filled = backups.filter(Boolean);
    const body = filled.length
      ? JSON.stringify({ version: 2, slots: backups })
      : null;
    if (body && new TextEncoder().encode(body).length > 1500000) return bad();
    write = db
      .prepare(
        "UPDATE keeping_matches SET data=?,updated=?,revision=revision+1 WHERE user_id=? AND revision=? AND" +
          identity,
      )
      .bind(
        body,
        filled.length ? Math.max(...filled.map((b) => b.updated)) : null,
        id,
        input.revision,
        ...identityArgs,
      );
  } else if (op === "create") {
    let payload;
    try {
      const match = pair(data, checked);
      if (match.ai || match.seats.some((s) => s.actions.length)) return bad();
      payload = JSON.stringify(match);
    } catch {
      return bad();
    }
    const invite = crypto
      .randomUUID()
      .replaceAll("-", "")
      .slice(0, 16)
      .toUpperCase();
    write = db
      .prepare(
        "INSERT INTO keeping_rooms(id,code,host,data,updated) SELECT ?,?,?,?,? WHERE" +
          identity +
          " AND" +
          free +
          " RETURNING id",
      )
      .bind(
        crypto.randomUUID(),
        invite,
        id,
        payload,
        now,
        ...identityArgs,
        id,
        id,
      );
  } else if (op === "join") {
    if (typeof code !== "string" || !/^[A-F0-9]{16}$/.test(code)) return bad();
    write = db
      .prepare(
        "UPDATE keeping_rooms SET guest=?,code=NULL,revision=revision+1,updated=? WHERE code=? AND guest IS NULL AND host<>? AND" +
          identity +
          " AND" +
          free +
          " RETURNING id",
      )
      .bind(id, now, code, id, ...identityArgs, id, id);
  } else if (op === "turn" || op === "close") {
    if (typeof roomId !== "string") return bad();
    const row = await find(roomId);
    if (!row || row.id !== roomId || row.revision !== input.revision)
      return conflict();
    const where =
      " WHERE id=? AND revision=? AND (host=? OR guest=?) AND" + identity;
    const args = [roomId, input.revision, id, id, ...identityArgs];
    if (op === "close")
      write = db.prepare("DELETE FROM keeping_rooms" + where).bind(...args);
    else {
      const seat = row.host === id ? 0 : 1;
      const match = JSON.parse(row.data);
      if (!row.guest || active(match.seats) !== seat) return conflict();
      const previous = match.seats[seat];
      try {
        const updated = validate(data, checked);
        const n = weeks(previous),
          delta = weeks(updated) - n;
        if (
          setup(updated) !== setup(previous) ||
          updated.runId !== previous.runId ||
          delta < 0 ||
          delta > 1 ||
          (delta === 1 && updated.actions.at(-1)?.type !== "endWeek") ||
          JSON.stringify(updated.actions.slice(0, previous.actions.length)) !==
            JSON.stringify(previous.actions)
        )
          return bad();
        match.seats[seat] = updated;
      } catch {
        return bad();
      }
      write = db
        .prepare(
          "UPDATE keeping_rooms SET data=?,revision=revision+1,updated=?" +
            where,
        )
        .bind(JSON.stringify(match), now, ...args);
    }
  } else return bad();
  if (op === "create" || op === "join") {
    const created = await write.first();
    return created ? json({ saved: true, roomId: created.id }) : conflict();
  }
  const r = await write.run();
  return r.meta.changes ? json({ saved: true }) : conflict();
}
