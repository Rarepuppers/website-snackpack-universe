// Only the listed progress fields cross the save boundary. No raw local export.
import { nicknameText } from "./catalog.js";
import { countries, stamps, seals, achievements } from "./atlas-catalog.js";

const integer = (x, max = 1e9) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const object = x => x && typeof x === "object" && !Array.isArray(x);
function requireValid(ok) { if (!ok) throw new TypeError("Invalid Atlas progress"); }
function records(data, max, validate) {
  requireValid(object(data) && Object.keys(data).length <= max);
  return Object.fromEntries(Object.entries(data).map(([id, value]) => {
    requireValid(validate(id, value));
    return [id, value];
  }));
}
function date(id) {
  return /^20\d\d-\d\d-\d\d$/.test(id) && Number.isFinite(Date.parse(id))
    && new Date(id).toISOString().slice(0,10) === id;
}
const tuple = (v, n) => Array.isArray(v) && v.length === n && v.every(x => integer(x));
export function checked(x) {
  requireValid(object(x) && x.v === 1 && integer(x.best) && integer(x.returns, 100000));
  requireValid(object(x.daily) && (x.returns === 0 || Object.keys(x.daily).length > 0));
  const items = list => (id, day) => list.includes(id) && typeof day === "string" && date(day);
  return {
    v: 1, best: x.best, returns: x.returns,
    stamps: records(x.stamps, stamps.length, items(stamps)),
    seals: records(x.seals, seals.length, items(seals)),
    achievements: records(x.achievements, achievements.length, items(achievements)),
    countries: records(x.countries, countries.length, (id, v) =>
      countries.includes(id) && tuple(v, 3) && v[0] > 0 && v[0] >= v[1] && v[1] >= v[2]),
    daily: records(x.daily, 400, (id, v) => date(id) && tuple(v, 4)
      && v[1] <= v[2] && v[2] > 0 && v[2] <= 100 && v[3] <= v[1]),
    outlines: records(x.outlines, 400, (id, v) => date(id) && tuple(v, 3)
      && v[0] <= 1 && v[1] >= 1 && v[1] <= 6 && v[2] <= 100),
  };
}
function union(a, b, pick) {
  const out = { ...a };
  for (const [id, v] of Object.entries(b)) out[id] = Object.hasOwn(out, id) ? pick(out[id], v) : v;
  return out;
}
const earliest = (a,b) => a < b ? a : b;
const latest = values => Object.fromEntries(Object.keys(values).sort().slice(-400).map(k => [k, values[k]]));
export function merge(a, b) {
  if (!a) return { ...b, returns: Math.max(b.returns, Object.keys(b.daily).length) };
  // A day's first synced result is final, including on replay. Never add device totals.
  const daily = union(a.daily, b.daily, old => old);
  const days = Object.keys(a.daily).sort();
  const newDays = Object.keys(b.daily).filter(d => !a.daily[d] && (days.length < 400 || d > days[0]));
  return {
    v: 1, best: Math.max(a.best,b.best),
    returns: Math.min(100000, Math.max(a.returns + newDays.length, b.returns, Object.keys(latest(daily)).length)),
    daily: latest(daily), outlines: latest(union(a.outlines,b.outlines,old => old)),
    stamps: union(a.stamps,b.stamps,earliest), seals: union(a.seals,b.seals,earliest),
    achievements: union(a.achievements,b.achievements,earliest),
    // Prefer the more practised sample, then correct and first-try counts on ties.
    countries: union(a.countries,b.countries,(old,next) =>
      (next[0]-old[0] || next[1]-old[1] || next[2]-old[2]) > 0 ? next : old),
  };
}
const read = (db,id) => db.prepare("SELECT generation, revision, snapshot, updated FROM atlas_saves WHERE user_id=?").bind(id).first();
export async function atlas(db, user, input, json) {
  const id = user.id;
  if (input.action === "preview") {
    await db.prepare("INSERT OR IGNORE INTO atlas_saves(user_id,generation) VALUES (?,?)").bind(id,crypto.randomUUID()).run();
  }
  const nickname = nicknameText(user.adj, user.noun, user.num);
  for (let i = 0; i < 4; i++) {
    const row = await read(db,id);
    const snapshot = row?.snapshot ? JSON.parse(row.snapshot) : null;
    if (input.action === "profile") return json({ snapshot, generation: row?.generation, updated: row?.updated });
    if (input.action === "preview" && row) return json({ nickname, generation: row.generation, saved: !!snapshot });
    if (!row || row.generation !== input.generation) return json({ error: "Reconnect Atlas Quest." },409);
    if (input.action === "delete") {
      const result = await db.prepare("DELETE FROM atlas_saves WHERE user_id=? AND generation=?").bind(id,row.generation).run();
      return result.meta.changes ? json({deleted:true}) : json({error:"Reload your profile."},409);
    }
    if (input.action !== "sync") return json({error:"Unknown action."},400);
    let incoming;
    try { incoming = checked(input.snapshot); } catch { return json({error:"Invalid Atlas progress."},400); }
    const next = merge(snapshot,incoming);
    const value = JSON.stringify(next);
    if (row.snapshot === value) return json({snapshot:next,nickname});
    const result = await db.prepare("UPDATE atlas_saves SET snapshot=?,revision=revision+1,updated=? WHERE user_id=? AND generation=? AND revision=?")
      .bind(value,Date.now(),id,row.generation,row.revision).run();
    if (result.meta.changes) return json({snapshot:next,nickname});
  }
  return json({error:"Try again shortly."},503);
}
