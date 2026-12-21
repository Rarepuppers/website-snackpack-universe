#!/usr/bin/env node
// read-site-events.mjs — summarise the anonymous GoatCounter counts sent by
// play/game-events.js and read/read-events.js (see /privacy/arcade/).
//
//   node scripts/read-site-events.mjs [--from 2026-11-06] [--to 2026-11-26] [--json]
//
// Token: GOATCOUNTER_TOKEN, else the "### read access" key in
// ~/billing/goatcounter.txt. Read-only is enough. The site's day boundaries are
// Australia/Sydney (GoatCounter site setting).
//
// Prints, per game: starts, wins, wins per visit (a start is counted once per
// page visit and a player can win several games in one, so this is not a win
// rate; Asteroid Destroyer "wins" are new bests), dailies, friend tables and
// play-time bands, with Honduras counts for starts, dailies and bands.
// Teacher-link starts and daily finishes are shown for the classroom games.
// Books show starts, finishes and finish rate worldwide and in Honduras,
// plus read-to-me and PDF. Hub clicks are grouped by tile and position.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const arg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const today = new Date().toISOString().slice(0, 10);
const FROM = arg("--from", "2026-11-06");
const TO = arg("--to", today);
const JSON_OUT = args.includes("--json");
const SITE = "https://snackpack.goatcounter.com/api/v0";

function token() {
  if (process.env.GOATCOUNTER_TOKEN) return process.env.GOATCOUNTER_TOKEN.trim();
  const file = path.join(process.env.SNACKPACK_BILLING_DIR || path.join(os.homedir(), "billing"), "goatcounter.txt");
  const text = fs.readFileSync(file, "utf8");
  const section = text.split(/^### /m).find((s) => /^read access/i.test(s));
  const m = section && /^key:\s*(\S+)/m.exec(section);
  if (!m) throw new Error("No read-access key in " + file + " and no GOATCOUNTER_TOKEN");
  return m[1];
}
const TOKEN = token();

async function api(endpoint, params = {}) {
  const url = new URL(SITE + "/" + endpoint);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(url, { headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" } });
    if (r.status === 429) { await new Promise((res) => setTimeout(res, 1500 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error(endpoint + " → HTTP " + r.status);
    return r.json();
  }
  throw new Error(endpoint + " → rate limited");
}

// Fetch a margin around the report to avoid partial first and last days.
const library = args.includes("--library");
const offset = (date, days) => new Date(Date.parse(date+"T00:00:00Z")+days*86400000).toISOString().slice(0,10);
// A long exclude_paths URL can return 404 on a busy month. Use bounded
// weekly windows, splitting again if pagination approaches the proxy limit.
async function discoveryHits(start, end, allEvents = false) {
  const result = new Map();
  for (let from=start; from<=end; from=offset(from,7)) {
    const to=offset(from,6)<end ? offset(from,6) : end;
    const rows = await windowHits(from,to);
    for (const h of rows) {
      if (!h.event || (!allEvents && !/^\/?(?:storefront\/|arcade\/[^/]+\/(?:start$|guide-to-play$|store-|offer-)|library\/.*(?:app-info|apple-tap|play-tap))/.test(h.path))) continue;
      result.set(h.path,(result.get(h.path)||0)+h.count);
    }
  }
  return Object.fromEntries(result);
}

async function windowHits(start,end) {
  const rows = [], ids = new Set();
  for (;;) {
    const exclude_paths = [...ids].join(',');
    if (encodeURIComponent(exclude_paths).length > 2900) {
      if (start===end) throw Error('Too many event paths on '+start);
      const mid = offset(start, Math.floor((Date.parse(end)-Date.parse(start))/172800000));
      return [...await windowHits(start,mid), ...await windowHits(offset(mid,1),end)];
    }
    const page = await api('stats/hits',{start,end,limit:100,...(ids.size?{exclude_paths}:{})});
    for(const h of page.hits) {
      if (ids.has(h.path_id)) throw Error('Repeated event page');
      ids.add(h.path_id);
      rows.push(h);
    }
    if (!page.more) return rows;
    if (!page.hits.length) throw Error('Incomplete event page');
  }
}
// Include all anonymous events for the combined weekly report, without page URLs.
if (args.includes('--weekly-events')) {
  console.log(JSON.stringify(await discoveryHits(FROM,TO,true)));
  process.exit(0);
}
if (args.includes('--discovery')) {
  console.log(JSON.stringify(await discoveryHits(FROM,TO)));
  process.exit(0);
}

async function allHits() {
  const hits = [];
  let exclude = [];
  for (;;) {
    const page = await api("stats/hits", { start: library ? offset(FROM,-1) : FROM, end: library ? offset(TO,1) : TO, limit: 100, ...(exclude.length ? { exclude_paths: exclude.join(",") } : {}) });
    hits.push(...page.hits);
    if (!page.more || !page.hits.length) break;
    exclude = hits.map((h) => h.path_id);
  }
  return hits.filter((h) => h.event);
}

async function honduras(pathId) {
  const r = await api("stats/locations", { start: FROM, end: TO, limit: 50, include_paths: pathId });
  const total = r.stats.reduce((n, s) => n + s.count, 0);
  const hn = (r.stats.find((s) => s.id === "HN") || { count: 0 }).count;
  return { total, hn };
}

const hits = await allHits();
if (library) {
  const rows = hits.filter(h => /^\/?(?:books|library|printables)\//.test(h.path))
    .map(({path,stats}) => ({path,count:stats.filter(s => s.day >= FROM && s.day <= TO)
      .reduce((n,s) => n + s.daily,0)})).filter(r => r.count);
  if (JSON_OUT) console.log(JSON.stringify({from:FROM,to:TO,rows},null,2));
  else console.table(rows);
  process.exit(0);
}
// --stores skips per-game location queries and keeps arcade taps separate
// from catalogue and app-page counts. Missing events have no rows.
if (args.includes("--stores")) {
  const stores = hits.filter(h => /^\/?(?:storefront\/|arcade\/[^/]+\/(?:store|offer|tip)-)/.test(h.path))
    .map(({path, count}) => ({path, count}));
  if (JSON_OUT) console.log(JSON.stringify({from: FROM, to: TO, stores}, null, 2));
  else console.table(stores);
  process.exit(0);
}
const home = {}, games = {}, books = {}, hub = {}, hubPosition = {}, printables = {};
const BANDS = ["under-1m", "1-5m", "5-15m", "15m-plus"];
const gamePaths = {};
const bookPaths = {};
for (const h of hits) {
  const p = h.path.replace(/^\//, "").split("/");
  if (p[0] === "home" && p.length === 3) home[p.slice(1).join("/")] = h.count;
  else if (p[0] === "arcade" && p[1] === "hub") hub[p[2]] = (hub[p[2]] || 0) + h.count;
  else if (p[0] === "arcade" && p[1] === "hub-position") hubPosition[p[2]] = (hubPosition[p[2]] || 0) + h.count;
  else if (p[0] === "arcade" && p.length === 3) {
    const g = (games[p[1]] ||= { start: 0, win: 0, daily: 0, friends: 0, bands: {} });
    if (p[2].startsWith("time-")) g.bands[p[2].slice(5)] = h.count;
    else g[p[2]] = h.count;
    (gamePaths[p[1]] ||= {})[p[2]] = h.path_id;
  } else if (p[0] === "printables" && p.length === 4) {
    const placement = ((printables[p[1]] ||= {})[p[2]] ||= { view: 0, download: 0 });
    placement[p[3]] = h.count;
  } else if (p[0] === "books" && p.length === 3) {
    const b = (books[p[1]] ||= { start: 0, finish: 0, listen: 0, pdf: 0 });
    b[p[2]] = h.count;
    (bookPaths[p[1]] ||= {})[p[2]] = h.path_id;
  }
}
for (const [slug, g] of Object.entries(games)) {
  const paths = gamePaths[slug];
  if (paths.start) g.where = await honduras(paths.start);
  if (paths.daily) g.dailyWhere = await honduras(paths.daily);
  if (paths["class-start"]) g.classStartWhere = await honduras(paths["class-start"]);
  if (paths["class-daily"]) g.classDailyWhere = await honduras(paths["class-daily"]);
  g.bandWhere = {};
  for (const band of BANDS) {
    if (paths["time-" + band]) g.bandWhere[band] = await honduras(paths["time-" + band]);
  }
}
for (const [slug, b] of Object.entries(books)) {
  const paths = bookPaths[slug];
  if (paths.start) b.where = await honduras(paths.start);
  if (paths.finish) b.finishWhere = await honduras(paths.finish);
}

if (JSON_OUT) { console.log(JSON.stringify({ from: FROM, to: TO, home, games, books, hub, hubPosition, printables }, null, 2)); process.exit(0); }

console.log("Homepage selections", home);
const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
console.log(`GoatCounter events ${FROM} → ${TO} (time bands, daily, hub and books only exist from 2026-11-26)\n`);
console.log("GAME".padEnd(24) + "start  win win/vis daily friends  HN start   HN%  HN daily  time bands (all | HN)");
console.log("Time bands: " + BANDS.join(" / "));
for (const [slug, g] of Object.entries(games).sort((a, b) => b[1].start - a[1].start)) {
  console.log(slug.padEnd(24) + String(g.start).padStart(5) + String(g.win).padStart(5) + pct(g.win, g.start).padStart(6) +
    String(g.daily).padStart(6) + String(g.friends).padStart(8) +
    String(g.where?.hn ?? 0).padStart(10) + pct(g.where?.hn ?? 0, g.where?.total).padStart(6) +
    String(g.dailyWhere?.hn ?? 0).padStart(10) + "  " +
    BANDS.map((k) => g.bands[k] || 0).join(" / ") + " | " +
    BANDS.map((k) => g.bandWhere[k]?.hn ?? 0).join(" / "));
}
console.log("\nAFTER THE GAME · selections, not unique players");
for (const [slug, g] of Object.entries(games)) {
  if (g.replay || g["invite-choice"] || g["return-hub"] || g["next-game"]) {
    console.log(slug, "replay", g.replay || 0, "invite choice", g["invite-choice"] || 0,
      "related", g["next-game"] || 0, "arcade", g["return-hub"] || 0);
  }
}
console.log("\nFIRST BOARD MOVES (once per page visit)");
for (const slug of ["2048", "killer-sudoku", "snacky-worm", "solitaire"]) {
  const g = games[slug];
  const replay = slug === "snacky-worm" ? `, ${g?.["first-replay"] ?? 0} visits with a replay` : "";
  console.log(`${slug}: ${g?.["first-move"] ?? 0} first moves, ${g?.start ?? 0} starts${replay}`);
}
console.log("\nKEEPER ROUNDS · first in-time dive starts an attempt");
const keeper = games["goalkeeper-hero"] || {};
for (const mode of ["weekly", "classic"]) {
  const first = keeper[mode + "-attempt"] || 0;
  const retries = keeper[mode + "-retry"] || 0;
  const finishes = keeper[mode + "-finish"] || 0;
  console.log(mode, "first attempts", first, "retries", retries, "finishes", finishes,
    "finishes per attempt", pct(finishes, first + retries));
}
console.log(`Thirteen Android reminder displays: ${games.thirteen?.["app-reminder-shown"] ?? 0}`);
console.log(`Thirteen Google Play taps: ${games.thirteen?.["store-badge-click"] ?? 0} badge, ${games.thirteen?.["store-reminder-click"] ?? 0} reminder`);
console.log(`Thirteen rules guide to game: ${games.thirteen?.["guide-to-play"] ?? 0} guide visits with a play click`);

for (const slug of ["typing", "math-facts"]) {
  const g = games[slug];
  if (!g || (!g["class-start"] && !g["class-daily"])) continue;
  console.log(`${slug} teacher links: ${g["class-start"] ?? 0} starts, ${g["class-daily"] ?? 0} daily finishes (HN: ${g.classStartWhere?.hn ?? 0} starts, ${g.classDailyWhere?.hn ?? 0} finishes)`);
}
if (Object.keys(books).length) {
  console.log("\nBOOK".padEnd(41) + "start finish  fin%  listen  pdf  HN start   HN%  HN finish  HN fin%");
  let hnStarts = 0;
  let hnFinishes = 0;
  for (const [slug, b] of Object.entries(books).sort((a, c) => c[1].start - a[1].start)) {
    const starts = b.where?.hn ?? 0;
    const finishes = b.finishWhere?.hn ?? 0;
    hnStarts += starts;
    hnFinishes += finishes;
    console.log(slug.slice(0, 39).padEnd(40) + String(b.start).padStart(5) + String(b.finish).padStart(7) + pct(b.finish, b.start).padStart(6) +
      String(b.listen).padStart(8) + String(b.pdf).padStart(5) +
      String(starts).padStart(10) + pct(starts, b.where?.total).padStart(6) +
      String(finishes).padStart(11) + pct(finishes, starts).padStart(9));
  }
  console.log(`Honduras books: ${hnFinishes} finishes / ${hnStarts} starts (${pct(hnFinishes, hnStarts)})`);
}
if (Object.keys(hub).length) {
  console.log("\nHUB TILES: " + Object.entries(hub).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(", "));
  console.log("HUB POSITION: " + Object.entries(hubPosition).map(([k, v]) => k + " " + v).join(", "));
}

if (Object.keys(printables).length) {
  console.log("\nMONTHLY PRINTABLES");
  for (const [month, placements] of Object.entries(printables).sort()) {
    for (const [page, counts] of Object.entries(placements).sort()) {
      console.log(`${month} ${page}: ${counts.view} views, ${counts.download} downloads`);
    }
  }
}
