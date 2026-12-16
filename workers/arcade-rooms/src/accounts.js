// Optional arcade profiles, stored in D1 (binding DB). See /privacy/arcade/.
// We keep a salted hash of Google's account ID, a picked nickname, the chosen avatar
// and badge, play counts per game and unlocks. No email, photo or real name.
import { AVATARS, BADGES, COMPUTER, GUEST, nicknameText, randomNickname, unlocked, validNickname } from "./catalog.js";

const DAY = 86_400_000;
const SESSION_DAYS = 365;
const MAX_GAMES = 120;
const START_GAP_MS = 5_000;
const WIN_GAP_MS = 15_000;
const GOOGLE_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

// ── helpers ──
const enc = new TextEncoder();
function b64urlBytes(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
export async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}
export const utcDay = (now) => Math.floor(now / DAY);

// ── Google ID token ──
let cachedKeys = null, cachedAt = 0;
async function googleKeys() {
  if (cachedKeys && Date.now() - cachedAt < 3_600_000) return cachedKeys;
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!response.ok) throw new Error("keys");
  cachedKeys = (await response.json()).keys;
  cachedAt = Date.now();
  return cachedKeys;
}

export async function verifyGoogleToken(credential, clientId, now = Date.now(), getKeys = googleKeys) {
  if (!clientId || typeof credential !== "string" || credential.length > 4096) throw new Error("token");
  const parts = credential.split(".");
  if (parts.length !== 3) throw new Error("token");
  const header = JSON.parse(new TextDecoder().decode(b64urlBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlBytes(parts[1])));
  if (header.alg !== "RS256") throw new Error("token");
  const jwk = (await getKeys()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("token");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), enc.encode(parts[0] + "." + parts[1]));
  if (!ok) throw new Error("token");
  if (payload.aud !== clientId || !GOOGLE_ISSUERS.has(payload.iss)) throw new Error("token");
  if (!(payload.exp * 1000 > now) || typeof payload.sub !== "string" || !payload.sub) throw new Error("token");
  return payload;
}

// ── progress and unlocks (pure, tested in Node) ──
export function progressFrom(user, stats, now) {
  const progress = {
    signedIn: 1, wins: 0, starts: 0, gamesTried: 0, thirteenWins: 0, bastionWins: 0,
    onlineWins: user.online_wins || 0, daysPlayed: user.days_played || 0,
    memberDays: Math.max(0, Math.floor((now - user.created_at) / DAY)), supporter: 0,
  };
  for (const row of stats) {
    progress.wins += row.wins;
    progress.starts += row.starts;
    if (row.starts > 0 || row.wins > 0) progress.gamesTried++;
    if (row.game === "last-bastion") progress.bastionWins = row.wins;
    if (row.game === "thirteen") progress.thirteenWins += row.wins;
  }
  return progress;
}

export function earnedItems(progress) {
  return [
    ...AVATARS.filter((a) => unlocked(a, progress)).map((a) => "avatar:" + a.id),
    ...BADGES.filter((b) => unlocked(b, progress)).map((b) => "badge:" + b.id),
  ];
}

export function publicIdentity(user) {
  if (!user) return { name: GUEST.name, icon: GUEST.icon, badge: null };
  const avatar = AVATARS.find((a) => a.id === user.avatar) || AVATARS[0];
  const badge = BADGES.find((b) => b.id === user.badge) || null;
  return { name: nicknameText(user.adj, user.noun, user.num), icon: avatar.icon, badge: badge ? { icon: badge.icon, name: badge.name } : null };
}
export const computerIdentity = () => ({ name: COMPUTER.name, icon: COMPUTER.icon, badge: null });

// ── D1 ──
export async function userForSession(db, token, now = Date.now()) {
  if (!db || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = await sha256(token);
  return db.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?").bind(hash, now).first();
}

export async function signIn(db, sub, salt, now = Date.now()) {
  const subHash = await sha256((salt || "") + ":" + sub);
  let user = await db.prepare("SELECT * FROM users WHERE sub_hash = ?").bind(subHash).first();
  const created = !user;
  if (!user) {
    const name = randomNickname();
    const id = randomHex(12);
    await db.prepare("INSERT INTO users (id, sub_hash, adj, noun, num, avatar, badge, created_at) VALUES (?, ?, ?, ?, ?, 'fox', 'welcome', ?)")
      .bind(id, subHash, name.adj, name.noun, name.num, now).run();
    user = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  }
  const token = randomHex(32);
  await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(token), user.id, now + SESSION_DAYS * DAY).run();
  await db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(user.id, now).run();
  return { token, user, created };
}

export async function signOut(db, token) {
  if (!/^[a-f0-9]{64}$/.test(token || "")) return;
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
}

export async function deleteUser(db, userId) {
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM stats WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM unlocks WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  ]);
}

// Counts today as a day played, once per UTC day.
export async function markPlayed(db, user, now = Date.now()) {
  const today = utcDay(now);
  if (user.last_day === today) return user;
  await db.prepare("UPDATE users SET last_day = ?, days_played = days_played + 1 WHERE id = ? AND last_day <> ?").bind(today, user.id, today).run();
  return { ...user, last_day: today, days_played: (user.days_played || 0) + 1 };
}

function findCatalogItem(key) {
  const [kind, id] = key.split(":");
  return (kind === "avatar" ? AVATARS : BADGES).find((x) => x.id === id);
}

export async function profile(db, user, now = Date.now()) {
  const stats = (await db.prepare("SELECT game, starts, wins FROM stats WHERE user_id = ? ORDER BY wins DESC, starts DESC").bind(user.id).all()).results;
  const progress = progressFrom(user, stats, now);
  const have = new Set((await db.prepare("SELECT item FROM unlocks WHERE user_id = ?").bind(user.id).all()).results.map((r) => r.item));
  const fresh = earnedItems(progress).filter((item) => !have.has(item));
  if (fresh.length) {
    await db.batch(fresh.map((item) => db.prepare("INSERT OR IGNORE INTO unlocks (user_id, item, at) VALUES (?, ?, ?)").bind(user.id, item, now)));
    fresh.forEach((item) => have.add(item));
  }
  // Earned unlocks, newest first. The sign-in freebies are left out.
  const recent = (await db.prepare("SELECT item, at FROM unlocks WHERE user_id = ? ORDER BY at DESC LIMIT 40").bind(user.id).all()).results
    .filter((r) => { const item = findCatalogItem(r.item); return item && item.unlock.key !== "signedIn"; }).slice(0, 6);
  const avatar = AVATARS.find((a) => a.id === user.avatar), badge = BADGES.find((b) => b.id === user.badge);
  return {
    profile: {
      adj: user.adj, noun: user.noun, num: user.num, avatar: user.avatar, badge: user.badge,
      avatarIcon: avatar ? avatar.icon : "👤", badgeIcon: badge ? badge.icon : "",
      nickname: nicknameText(user.adj, user.noun, user.num),
      memberSince: user.created_at, daysPlayed: user.days_played || 0,
    },
    progress, unlocked: [...have], newlyUnlocked: fresh, recent, stats,
  };
}

export async function updateProfile(db, user, body, now = Date.now()) {
  const next = { adj: user.adj, noun: user.noun, num: user.num, avatar: user.avatar, badge: user.badge };
  if ("adj" in body || "noun" in body || "num" in body) {
    const adj = body.adj ?? user.adj, noun = body.noun ?? user.noun, num = Number(body.num ?? user.num);
    if (!validNickname(adj, noun, num)) return { error: "Pick a nickname from the lists." };
    Object.assign(next, { adj, noun, num });
  }
  if ("avatar" in body || "badge" in body) {
    const have = new Set((await profile(db, user, now)).unlocked);
    if ("avatar" in body) {
      if (!have.has("avatar:" + body.avatar)) return { error: "That avatar isn't unlocked yet." };
      next.avatar = body.avatar;
    }
    if ("badge" in body) {
      if (!have.has("badge:" + body.badge)) return { error: "That badge isn't unlocked yet." };
      next.badge = body.badge;
    }
  }
  await db.prepare("UPDATE users SET adj = ?, noun = ?, num = ?, avatar = ?, badge = ? WHERE id = ?")
    .bind(next.adj, next.noun, next.num, next.avatar, next.badge, user.id).run();
  return { user: { ...user, ...next } };
}

// A browser game reports a start or a win. Gaps stop a page from inflating counts.
export async function recordEvent(db, user, game, action, now = Date.now()) {
  if (!/^[a-z0-9-]{1,40}$/.test(game || "") || !["start", "win"].includes(action)) return { error: "bad event" };
  const row = await db.prepare("SELECT starts, wins, last_start, last_win FROM stats WHERE user_id = ? AND game = ?").bind(user.id, game).first();
  if (!row) {
    const count = await db.prepare("SELECT COUNT(*) AS n FROM stats WHERE user_id = ?").bind(user.id).first();
    if (count.n >= MAX_GAMES) return { ignored: true };
    await db.prepare("INSERT INTO stats (user_id, game) VALUES (?, ?)").bind(user.id, game).run();
  }
  if (action === "start") {
    if (row && now - row.last_start < START_GAP_MS) return { ignored: true };
    await db.prepare("UPDATE stats SET starts = starts + 1, last_start = ? WHERE user_id = ? AND game = ?").bind(now, user.id, game).run();
    await markPlayed(db, user, now);
  } else {
    if (row && now - row.last_win < WIN_GAP_MS) return { ignored: true };
    await db.prepare("UPDATE stats SET wins = wins + 1, last_win = ? WHERE user_id = ? AND game = ?").bind(now, user.id, game).run();
  }
  return {};
}

// A deal won at an online table with another person seated. Recorded by the server.
export async function recordOnlineWin(db, userId, now = Date.now()) {
  await db.batch([
    db.prepare("UPDATE users SET online_wins = online_wins + 1 WHERE id = ?").bind(userId),
    db.prepare("INSERT INTO stats (user_id, game, wins, last_win) VALUES (?, 'thirteen', 1, ?) ON CONFLICT(user_id, game) DO UPDATE SET wins = wins + 1, last_win = excluded.last_win").bind(userId, now),
  ]);
}
