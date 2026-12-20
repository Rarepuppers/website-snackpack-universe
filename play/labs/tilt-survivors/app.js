import { snackIcon } from "./weapon-art.js";
// Tilt Survivors page: menus, Drag and Tilt input, the fixed-step loop,
// sound, vibration and saved progress, for Classic and Survivors.
// ?bot=1 lets the test bot play Classic (for screenshots and quick checks);
// ?bot=1&mode=survivors&table=bistro lets it play a Survivors table.
import { Renderer, look, qualityMemory } from "./render3d.js";
import { assetURL, cardIllustration, heroPortraits, menuIcon, tabletopPortrait, homeArt, proArt, upgradeArt, tableArt } from "./assets.js";
import { HeldReading, TiltInput, heldSideways, orientationGravity, tiltPresets, tiltSettings, tiltTuning } from "./tilt.js";
import { recordedAudio } from "./audio.js";
import { mountFeel } from "./feel.js";
import { Banquet } from "./banquet.js";
import { createDiagnostics } from "./diagnostics.js";
import { GOALS, PAINTS, MASTERY, SHOP, TABLE_ROUTE, paintsUnlocked, paintColor, masteryLevel, masteryOpts, shopLevel, buy, checkGoals, dayKey, tableStamps, creditTableStamps } from "./meta.js";

const TS = window.TiltSurvivors;
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const BOT = query.get("bot") === "1";
// The direct Banquet link still enables diagnostics for capture and QA.
const BANQUET_LINK = query.get("banquet") === "1";
const BOT_MODE = query.get("mode") === "survivors" ? "survivors" : "classic";
const POLISH = query.get("polish") === "1" || window.TiltSurvivorsNative?.previewPolish === true;
const DEV = query.get("dev") === "1";   // ?dev=1: frame rate, level, crumb speed and crowd on screen
// ?dev=1 on a local server also opens the full game, for testing locked content.
const DEV_UNLOCK = DEV && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// ?feel=1 opens the tuning panel. Its runs stay off the score boards.
const FEEL = query.get("feel") === "1" || window.TiltSurvivorsNative?.feel === true;
const feel = { pause: 1, brake: query.get("stop") === "firm" ? 3.75 : 3 };
const diagnostics = createDiagnostics();
let firstFrameMs = null, audioReadyMs = null, artReadyMs = null, playReadyMs = null, playRequestedAt = null;
// Test builds and test links only. Players never see the diagnostics.
// A preview has its own local profile and never writes production scores.
const trials = ["recipes", "glaze", "rush", "banquet"];
const preview = window.TiltSurvivorsNative ? (window.TiltSurvivorsNative.previewP2 ? "1" : "") : query.get("p2");
const trial = name => preview === "1" || preview === name;
const P2 = trials.some(trial);
const recipeTest = trial("recipes") ? "1" : FEEL && query.get("recipes");
const recipeList = TS.RECIPES.filter(r => recipeTest === "1" || recipeTest === r.id);
const TESTING = DEV || BANQUET_LINK || FEEL || query.get("qa") === "1";
// Recovery is isolated from ranked play and balance experiments during QA.
const casualTest = !P2 && !BOT && !FEEL && query.get("qa") === "1" && query.get("resume") === "1";
const diagnosticsOn = () => DEV || (TESTING && save.performanceDiagnostics);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ════ Save ════════════════════════════════════════════════════════
const SAVE_KEY = "sp_tiltsurvivors_v1" + (P2 ? "_p2_" + preview : "");
function blankSave() {
  return {
    v: 1, control: "drag", controlChosen: false, difficulty: "standard", bests: {}, mute: false, reduceMotion: false, sens: null, tiltDead: null, tiltPreset: "standard", invert: false, resumeSeconds: 1, stickSize: 56, stickSide: "right", colourSafe: false, trayHalo: true, arrivalGlow: true, starters: null, picks: "choose", tiltDiagnostics: false, runs: 0,
    practice: false, sideWrap: false, look: "corgi", paint: "", goals: [], totals: { kills: 0, runs: 0, dailyDays: [] }, daily: { date: "", official: null, best: null },
    table: "bistro", character: "corgi", coins: 0, shop: { reroll: 0, speed: 0, ranks: {} }, mastery: {}, records: {}, survRuns: 0,
    tod: "", bistroCard: false, bistroGuideDone: false, musicMuted: false, haptics: true, performanceDiagnostics: false, tableStamps: {}, stages: {}, stage: null, surprise: false, lastSurprise: null, banquetPro: false, banquetOffered: false, crumbTrail: true, graphics: null
  };
}
const save = (() => {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (d && d.v === 1) {
      const s = Object.assign(blankSave(), d);
      s.practice = d.practice === true;
      s.sideWrap = d.sideWrap === true;
      s.totals = Object.assign(blankSave().totals, d.totals);
      s.shop = Object.assign(blankSave().shop, d.shop);
      s.tableStamps = { ...d.tableStamps };
      if (d.musicMuted == null) s.musicMuted = d.mute === true;
      if (d.bistroGuideDone == null) s.bistroGuideDone = Object.keys(s.records || {}).some((key) => key.startsWith("bistro:"));
      if (![0, 1, 3].includes(d.resumeSeconds)) s.resumeSeconds = d.instantUpgrade ? 0 : 1;
      delete s.instantUpgrade;
      if (![44, 56, 70].includes(s.stickSize)) s.stickSize = 56;
      delete s.calib; // Older versions stored calibration in a different format.
      return s;
    }
  } catch (e) { /* fresh */ }
  const d = blankSave();
  d.reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return d;
})();
// Older trials used the display name. Only known IDs appear in the book.
if (recipeList.length) {
  const found = save.recipes;
  save.recipes = Object.fromEntries(TS.RECIPES
    .filter(r => found?.[r.id] === true || found?.[r.name] === true).map(r => [r.id, true]));
}
// Previous versions could accumulate runs without an explicit choice.
if (save.runs || save.survRuns || save.totals.runs || save.daily.official != null ||
    [save.records, save.bests, save.stages].some(data => Object.keys(data).length)) save.controlChosen = true;
// Suggest a control on a new profile, then ask before the first run.
// Drag stays one tap away; desktops start on Drag. A player's own pick sticks.
if (!save.controlChosen) {
  const phone = matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window;
  save.control = phone ? "tilt" : "drag";
}
// Prototype bests were set with hearts and a shield, so Classic starts its
// boards fresh. They are kept aside rather than deleted.
for (const k of Object.keys(save.bests)) if (/:(cozy|standard)$/.test(k)) { save.legacyBests = Object.assign(save.legacyBests || {}, { [k]: save.bests[k] }); delete save.bests[k]; }
if (!TS.DIFFICULTY[save.difficulty]) save.difficulty = "standard";
document.body.classList.toggle("reduce-motion", save.reduceMotion);
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }

// ════ The full game ═══════════════════════════════════════════════
// Free: all of Classic, and Survivors on Bistro Counter with three heroes.
// The US$2.99 unlock (in the app) adds the rest.
function fullGame() { return DEV_UNLOCK || !!(window.TiltSurvivorsNative && window.TiltSurvivorsNative.fullGame); }
const isFree = { table: (id) => TS.TABLES[id].free, character: (id) => TS.CHARACTERS[id].free, difficulty: (id) => TS.DIFFICULTY[id].free };
const open = (kind, id) => fullGame() || isFree[kind](id);
// What the unlock adds, read from the engine data so copy never drifts.
const PAID = {
  tables: TS.TABLE_IDS.filter((id) => !TS.TABLES[id].free),
  heroes: TS.CHARACTER_IDS.filter((id) => !TS.CHARACTERS[id].free)
};
const names = (list, from) => list.map((id) => from[id].name);
const andList = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
// The app counts these on the device. It shares rounded totals with its
// purchase service only after the grown-up question, or on an owning device.
function track(event, data) {
  if (P2) return;
  const native = window.TiltSurvivorsNative;
  if (native && native.send) native.send("stat", Object.assign({ event }, data));
}
// source says which button opened the offer: menu, locked_table,
// locked_character, locked_difficulty, bistro_clear, banquet_clear or table_of_day.
let nativeOfferContext = null;
function askFullGame(source, returnTo = rememberMenu(), unlockedReturn = returnTo) {
  const native = window.TiltSurvivorsNative;
  if (native && native.sellsFullGame) {
    nativeOfferContext = { title: $("sheet-title"), returnTo: unlockedReturn };
    native.send("full-game", { source, tables: names(PAID.tables, TS.TABLES), heroes: names(PAID.heroes, TS.CHARACTERS) });
    return;
  }
  show(`
    <p class="kicker">Full game</p>
    <h2 id="sheet-title">More tables and heroes</h2>
    <p><b>One purchase · no ads · no subscription.</b></p>
    <p>The Tilt Survivors app adds ${esc(andList(names(PAID.tables, TS.TABLES)))}, ${esc(andList(names(PAID.heroes, TS.CHARACTERS)))}, and Pro difficulty.</p>
    <p class="note">${native ? "Coming in an update." : "The app is on its way to Google Play and the App Store. All of Classic, Survivors on Bistro Counter and a free table each day stay free here."}</p>
    ${native ? "" : `<a class="btn" href="/apps/tilt-survivors/">About the app</a>`}
    <button type="button" class="btn primary" id="up-back">Back</button>`, false, returnTo);
  $("up-back").onclick = returnTo;
}

function refreshMenuAfterEntitlement() {
  const offer = nativeOfferContext;
  nativeOfferContext = null;
  if (state !== "menu") return;
  if (offer?.title === $("sheet-title")) offer.returnTo();
  else rememberMenu()();
}

// Table of the day: one free Standard run a day on a paid table, alternating
// Picnic Blanket and Frosty Freezer by local date, with a rotating paid hero.
function tableOfDay() {
  const date = dayKey(), [y, m, d] = date.split("-").map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return { date, table: PAID.tables[n % PAID.tables.length], character: PAID.heroes[n % PAID.heroes.length], played: save.tod === date };
}
// What a paid table adds over Bistro Counter, from the engine data.
function tableNews(id) {
  const T = TS.TABLES[id], B = TS.TABLES.bistro;
  const known = new Set([...Object.keys(B.threats), ...B.special]);
  const crumbs = [...new Set([...Object.keys(T.threats), ...T.special])].filter((k) => !known.has(k)).map((k) => TS.CRUMBS[k].name);
  return { crumbs, bosses: [TS.BOSSES[T.mid].name, TS.BOSSES[T.final].name] };
}
const countWord = (n) => ["no", "one", "two", "three", "four", "five"][n] || String(n);
const cardImage = id => snackIcon(id) || cardIllustration(id);
function illustration(file, fallback, width, height, className) {
  if (!file) return "";
  const backup = fallback ? ` data-art-fallback="${esc(assetURL(fallback))}"` : "";
  return `<img class="${className}" src="${esc(file.startsWith("data:image/") ? file : assetURL(file))}"${backup} width="${width}" height="${height}" alt="">`;
}
const uiIcon = (id) => illustration(menuIcon(id), null, 18, 18, "label-icon");
const modeTile = (id) => illustration(menuIcon(`mode_${id}`), null, 600, 400, "mode-art");
document.addEventListener("error", ({ target }) => {
  if (target.tagName !== "IMG" || !target.closest("#sheet")) return;
  if (target.dataset.artFallback && target.src !== target.dataset.artFallback) {
    const fallback = target.dataset.artFallback;
    delete target.dataset.artFallback;
    target.src = fallback;
  } else {
    target.removeAttribute("src");
    target.classList.add("art-unavailable");
  }
  if (save.tiltDiagnostics) console.debug("Tilt Survivors art unavailable", target.className);
}, true);

// Surprise me picks a hero the player owns, never the same one twice running.
const ownedHeroes = () => TS.CHARACTER_IDS.filter((id) => open("character", id));
function runHero() {
  if (!save.surprise) return save.character;
  const pool = ownedHeroes().filter((id) => id !== save.lastSurprise);
  return save.lastSurprise = pool[Math.floor(Math.random() * pool.length)];
}
const surpriseChip = () => `<button type="button" class="surprise" data-surprise aria-pressed="${save.surprise}"><span><b aria-hidden="true">?</b> Surprise me</span></button>`;
function wireSurprise() {
  sheet.querySelector("[data-surprise]").onclick = () => { save.surprise = !save.surprise; persist(); menu(); sheet.querySelector("[data-surprise]").focus({ preventScroll: true }); };
}
const runCoins = (g) => Math.floor(g.coins * (g.surprise ? 1.2 : 1));
const stagesFor = table => TS.STAGES.filter(s => s.table === table);
const earnedStars = (table = "bistro") => stagesFor(table).reduce((n, s) => n + starCount(s.id), 0);
const TRAIL_STARS = 5;
const TRAILS = {
  bistro: { name: "Crumb", color: "#fff3d6" },
  picnic: { name: "Berry", color: "#ffb3dc" },
  freezer: { name: "Mint", color: "#85ffdb" }
};
// Keep the original Bistro trail available everywhere until a local tint is earned.
function trailFor(table) {
  if (TRAILS[table] && earnedStars(table) >= TRAIL_STARS) return TRAILS[table];
  return earnedStars() >= TRAIL_STARS ? TRAILS.bistro : null;
}
// Banquet plates are for show. Either control and either difficulty counts.
const PLATES = [["bronze", "Bronze", `Reach course 3`], ["silver", "Silver", "Finish the Banquet"], ["gold", "Gold", "Finish with no hearts lost"]];
function platesWon(table) {
  const all = Object.keys(save.records).filter((k) => k.startsWith(`banquet:${table}:`)).map((k) => save.records[k]);
  const earned = save.plates?.[table] || {};
  return { bronze: earned.bronze || all.some(r => r.bestCourse >= 3),
    silver: earned.silver || all.some(r => r.clears > 0), gold: earned.gold || all.some(r => r.flawless > 0) };
}
function heroChips(field, selected) {
  return TS.CHARACTER_IDS.map((id) => {
    const locked = !open("character", id);
    return `<button type="button" data-${field}="${id}" aria-pressed="${selected === id}"${locked ? ' class="locked"' : ""}>
      ${illustration(tabletopPortrait(id), heroPortraits[id], 40, 40, "hero-chip-art")}
      <span>${esc(TS.CHARACTERS[id].name)}${locked ? " 🔒" : ""}</span>
    </button>`;
  }).join("");
}
// A locked table or hero: show it on the board first, then offer the unlock.
function lockedPreview(kind, id) {
  const back = rememberMenu();
  const daily = tableOfDay();
  let title, description, art, fallback, free = false;
  if (kind === "table") {
    const info = tableNews(id), table = TS.TABLES[id];
    renderer.setTable(id);
    title = table.name;
    description = `${TABLE_ROUTE[id].hint} New crumbs include ${andList(info.crumbs)}. Face ${andList(info.bosses)}.`;
    ({ card: art, board: fallback } = tableArt[id]);
    if (menuPage === "banquet") description = serviceHints[id] + " Five courses with two bosses.";
    free = menuPage !== "banquet" && !daily.played && daily.table === id;
  } else if (kind === "character") {
    const hero = TS.CHARACTERS[id];
    renderer.setHero(id, null);
    title = hero.name;
    description = `${hero.style}. ${hero.special}`;
    art = tabletopPortrait(id); fallback = heroPortraits[id];
    free = !daily.played && daily.character === id;
  } else {
    title = TS.DIFFICULTY.pro.name;
    description = "One heart for the whole run. Dodge crumbs, build your cards and beat both bosses without taking a hit.";
    art = proArt;
    fallback = tableArt.bistro.board;
  }
  const square = kind === "character";
  show(`
    <p class="kicker">Full game <span aria-label="locked">🔒</span></p>
    ${illustration(art, fallback, square ? 512 : 1200, square ? 512 : 800, `preview-art ${square ? "preview-hero" : "preview-table"}`)}
    <h2 id="sheet-title">${esc(title)}</h2>
    <p>${esc(description)}</p>
    ${free ? '<p class="note">Free to try today as the table of the day.</p>' : ""}
    <button type="button" class="btn primary" id="lp-full">See the full game</button>
    <button type="button" class="btn" id="lp-back">Back</button>`, false, back);
  const reopen = () => { back(); lockedPreview(kind, id); };
  $("lp-full").onclick = () => askFullGame({ table: "locked_table", character: "locked_character", difficulty: "locked_difficulty" }[kind], reopen, back);
  $("lp-back").onclick = back;
}

// ════ Sound ═══════════════════════════════════════════════════════
// Recorded cues use shared voice caps. Procedural effects cover missing audio.
const Sound = (() => {
  let ctx = null, sfx = null, noise = null, recorded = null, popIndex = 0;
  const playing = {};
  const caps = { whoosh: 1, pop: 4, blast: 2, tray: 2, hit: 1, mult: 1, dash: 2, soda: 1, cube: 3, card: 1, boss: 1, chime: 1 };
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    sfx = ctx.createGain(); sfx.gain.value = 0.5; sfx.connect(ctx.destination);
    recorded = recordedAudio(ctx, sfx);
    const started = performance.now();
    recorded.ready.then(() => { audioReadyMs = performance.now() - started; });
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function voice(name, len) {
    if (!ctx || save.mute) return false;
    const now = ctx.currentTime;
    playing[name] = (playing[name] || []).filter((t) => t > now);
    if (playing[name].length >= (caps[name] || 2)) return false;
    playing[name].push(now + len);
    return true;
  }
  function tone(type, f0, f1, len, vol, delay = 0) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(len, freq, vol, q = 1) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t); s.stop(t + len);
  }
  return {
    init,
    resume() { if (ctx && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {}); },
    play(name, fallback, options) {
      if (save.mute) return;
      if (!recorded?.play(name, fallback || name, caps[fallback], options) && fallback) this[fallback]();
    },
    sync(track, soda) { recorded?.sync(save.musicMuted ? null : track, !save.mute && soda); },
    warm(track) { if (!save.musicMuted) recorded?.warm(track); },
    duck() { if (!save.mute && !save.musicMuted) recorded?.duck(); },
    get ready() { return recorded?.ready; },
    // Each pop in a chain is a semitone higher, up to an octave.
    crumb(crumb, chain = 1) {
      if (save.mute) return;
      const options = { rate: 2 ** (Math.min(12, Math.max(0, chain - 1)) / 12) * (0.98 + Math.random() * 0.04), volume: 0.85 + Math.random() * 0.15 };
      if (crumb === "biscuit") { this.play("biscuit_split", "pop", options); return; }
      if (crumb === "flap") { this.play("flapjack_flip", "pop", options); return; }
      const sample = "crumb_pop_" + (popIndex++ % 3 + 1);
      if (!recorded?.play(sample, "crumb_pop", 4, options)) this.pop();
    },
    whoosh() { if (ctx?.state === "running" && voice("whoosh", 0.2)) hiss(0.18, 1300, 0.075, 1.5); },
    pop() { if (voice("pop", 0.08)) { tone("triangle", 700 + Math.random() * 500, 260, 0.08, 0.18); } },
    blast() { if (voice("blast", 0.5)) { hiss(0.5, 300, 0.9, 0.6); tone("sine", 140, 40, 0.4, 0.6); } },
    tray() { if (voice("tray", 0.2)) { tone("square", 440, 990, 0.15, 0.12); } },
    hit() { if (voice("hit", 0.4)) { tone("sawtooth", 420, 90, 0.35, 0.25); } },
    shield() { if (voice("hit", 0.3)) { tone("sine", 900, 300, 0.3, 0.3); } },
    mult() { if (voice("mult", 0.25)) { tone("sine", 660, 1320, 0.2, 0.18); } },
    dash() { if (voice("dash", 0.2)) { hiss(0.18, 2400, 0.25, 2); } },
    soda() { if (voice("soda", 0.5)) { hiss(0.5, 3200, 0.35, 0.8); } },
    cube() { if (voice("cube", 0.06)) { tone("sine", 1400 + Math.random() * 300, 1800, 0.06, 0.08); } },
    card() { if (voice("card", 0.3)) { tone("triangle", 520, 1040, 0.12, 0.2); tone("triangle", 780, 1560, 0.15, 0.16, 0.1); } },
    boss() { if (voice("boss", 0.8)) { tone("sawtooth", 110, 70, 0.7, 0.25); } },
    bossPart() { if (voice("hit", 0.14)) { hiss(0.14, 850, 0.32); tone("triangle", 290, 105, 0.12, 0.2); } },
    chime() { if (voice("chime", 1)) { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.25, 0.2, i * 0.12)); } }
  };
})();

document.addEventListener("pointerdown", () => { Sound.init(); Sound.resume(); }, { once: true });

let lastBuzzAt = -Infinity, lastBuzzStrength = 0;
function buzz(ms) {
  if (!save.haptics || !navigator.vibrate || BOT) return;
  const now = performance.now();
  if (now - lastBuzzAt < 110 && ms <= lastBuzzStrength) return;
  lastBuzzAt = now; lastBuzzStrength = ms;
  try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
}

// The app has richer haptics than a web page's plain vibration.
function haptic(kind, ms) {
  const native = window.TiltSurvivorsNative;
  if (!native?.richHaptics) { buzz(ms); return; }
  if (save.haptics && !BOT) native.send("haptic", kind);
}

// ════ Tilt ════════════════════════════════════════════════════════
// Device orientation gives the same angles on Android and iOS. Calibrate
// stores how the player holds the phone, and tilt is measured from there.
const tilt = new TiltInput();
const heldReading = new HeldReading();   // browser readings only; native ones never go quiet
let motionSettings = tiltSettings(save);
let motionActive = true, verifyGrip = false;
const tiltAngle = () => screen.orientation?.angle ?? window.orientation ?? 0;
const rememberedTilt = () => save.tiltNeutral?.angle === tiltAngle() ? save.tiltNeutral.neutral : null;
const Tilt = {
  keys: { x: 0, y: 0 },
  read(now) { return this.keys.x || this.keys.y ? this.keys : tilt.read(now, motionSettings); }
};
function receiveTilt(x, y, z) {
  if (motionActive && !document.hidden) tilt.sample(x, y, z, performance.now());
}
window.addEventListener("deviceorientation", (event) => {
  if (window.TiltSurvivorsNative?.motionSource === "native") return;
  if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
  const v = orientationGravity(event.beta, event.gamma);
  if (motionActive && !document.hidden) heldReading.set(v, performance.now());
  receiveTilt(v.x, v.y, v.z);
});
function repeatTilt() {
  const v = heldReading.repeat(performance.now());
  if (v) receiveTilt(v.x, v.y, v.z);
}
function requestTilt() {
  const native = window.TiltSurvivorsNative;
  if (native?.motionSource === "native") {
    native.send("motion", true);
    return Promise.resolve(true);
  }
  const request = window.DeviceOrientationEvent?.requestPermission;
  return typeof request === "function"
    ? request.call(window.DeviceOrientationEvent).then((r) => r === "granted", () => false)
    : Promise.resolve("DeviceOrientationEvent" in window);
}
function setMotionActive(active) {
  if (motionActive === active) return;
  motionActive = active;
  heldReading.clear();
  tilt.resetSamples({ checkPose: true });
  resetInputs();
  if (!active) {
    verifyGrip = true;
    if (state === "calibrate") tilt.needsCalibration = true;
    Sound.sync(null, false);
    if (state === "play" && !BOT) pause();
  }
}
const keyMap = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["y", 1], ArrowDown: ["y", -1], a: ["x", -1], d: ["x", 1], w: ["y", 1], s: ["y", -1] };
const held = new Set();
function syncKeys() {
  Tilt.keys.x = 0; Tilt.keys.y = 0;
  for (const k of held) { const m = keyMap[k]; if (m) Tilt.keys[m[0]] += m[1]; }
}
window.addEventListener("keydown", (e) => {
  if (keyMap[e.key] && state === "play") { held.add(e.key); syncKeys(); e.preventDefault(); }
  if (e.key === " " && state === "play") { tapQueued = true; e.preventDefault(); }
  if ((e.key === "Escape" || e.key === "p") && state === "play") pause();
});
window.addEventListener("keyup", (e) => { held.delete(e.key); syncKeys(); });

// ════ Drag ════════════════════════════════════════════════════════
// Relative drag: the hero moves by how far the finger moves, from wherever it
// touches down. Lifting the finger leaves the hero where it was heading.
// With Tilt, a tap anywhere is the action (stored tray or special).
const Drag = { id: null, sx: 0, sy: 0, ax: 0, ay: 0, tx: null, ty: null, x: 0, y: 0, gain: 1.3 };
let tapQueued = false;
const canvas = $("view");
canvas.addEventListener("pointerdown", (e) => {
  Sound.init(); Sound.resume();
  if (state !== "play") return;
  if (game.banquet && runControl !== "tilt") {
    if (!save.stickLearned) { save.stickLearned = true; persist(); }
    banquet.hintSide = null;
    banquet.press(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    return;
  }
  if (runControl === "tilt") { tapQueued = true; return; }
  if (Drag.id !== null) return;
  Drag.x = e.clientX; Drag.y = e.clientY;
  const ground = renderer.groundAt(Drag.x, Drag.y);
  Drag.id = e.pointerId; Drag.sx = ground.x; Drag.sy = ground.y;
  Drag.ax = game.player.x; Drag.ay = game.player.y;
  Drag.tx = Drag.ax; Drag.ty = Drag.ay;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener("pointermove", (e) => {
  if (game.banquet) { banquet.move(e); return; }
  if (e.pointerId !== Drag.id) return;
  Drag.x = e.clientX; Drag.y = e.clientY;
  const ground = renderer.groundAt(Drag.x, Drag.y);
  const rx = Drag.ax + (ground.x - Drag.sx) * Drag.gain, ry = Drag.ay + (ground.y - Drag.sy) * Drag.gain;
  const { w, h } = TS.ARENA, r = game.player.r;
  const margin = game.sideWrap ? -r : r;
  const cx = Math.min(w - margin, Math.max(margin, rx)), cy = Math.min(h - r, Math.max(r, ry));
  // Pushing past a wall moves the anchor, so turning back responds at once.
  if (cx !== rx) Drag.sx += (rx - cx) / Drag.gain;
  if (cy !== ry) Drag.sy += (ry - cy) / Drag.gain;
  Drag.tx = cx; Drag.ty = cy;
});
const endDrag = (e) => { banquet.release(e); if (e.pointerId === Drag.id) Drag.id = null; };
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
$("act").addEventListener("pointerdown", (e) => { e.stopPropagation(); if (state === "play") tapQueued = true; });

// ════ Game loop ═══════════════════════════════════════════════════
// A step down in graphics is remembered. A new graphics version tries one step up.
const GRAPHICS_VERSION = 1;
qualityMemory.step = save.graphics ? Math.max(0, save.graphics.step - (save.graphics.v === GRAPHICS_VERSION ? 0 : 1)) : 0;
qualityMemory.save = (step) => { if (!BOT) { save.graphics = { v: GRAPHICS_VERSION, step }; persist(); } };
const renderer = new Renderer(canvas);
renderer.artReady.then(() => { artReadyMs = performance.now(); });
// The iPhone app builds its renderer later, so Banquet asks for it when needed.
const banquet = new Banquet(() => renderer);
const hudEl = $("hud");
const hudObserver = new ResizeObserver(() => {
  const before = Drag.id === null ? null : renderer.groundAt(Drag.x, Drag.y);
  renderer.fitBoard();
  if (before) {
    // Keep the current target under a held finger when the HUD changes height.
    const after = renderer.groundAt(Drag.x, Drag.y);
    Drag.sx += after.x - before.x;
    Drag.sy += after.y - before.y;
  }
});
hudObserver.observe(hudEl);
window.addEventListener("resize", () => { resetInputs(); renderer.resize(); });
window.addEventListener("tilt-safe-area", () => renderer.resize());
let game = TS.createGame({ seed: 1 });
let state = "menu";            // menu | calibrate | play | paused | cards | cleared | over
const heartIcon = (gone) => `<img src="${assetURL(menuIcon("heart"))}" alt=""${gone ? ' class="gone"' : ""}>`;
let wasGrazing = false, lastGrazeSoundAt = -Infinity;
let menuPage = "home";         // home | classic | survivors | goals | shop | look
let screenLit = false;
let acc = 0, last = performance.now(), resultAt = 0, runDaily = null, runTod = false;
let runControl = save.control, lastRender = last, lastHudAt = -Infinity;
let controlSwitched = false;
let diagnosticAt = 0, liveRunSince = last;
let bistroGuide = false;
// Big moments hold or slow the clock. The engine just gets fewer steps, so a
// run still depends only on its seed and inputs.
let freezeUntil = 0, slowUntil = 0, clearedAt = 0, runOpts = null;
function hold(ms, slowMs = 0) {
  if (save.reduceMotion) return;
  const now = performance.now();
  freezeUntil = Math.max(freezeUntil, now + ms * feel.pause);
  if (slowMs) slowUntil = freezeUntil + slowMs * feel.pause;
}
function createRun(opts) {
  const ordinary = opts.mode === "survivors" && !opts.stage && !runTod && !opts.casual;
  const test = FEEL && ordinary;
  runOpts = { ...opts, resumeSeconds: save.resumeSeconds,
    tuning: test ? feel : null,
    pickupGrace: test && query.get("grace") === "1",
    glaze: ordinary && (trial("glaze") || (FEEL && ["1", "short"].includes(query.get("glaze")))),
    shortGlaze: trial("glaze") ? query.get("glaze") !== "long" : test && query.get("glaze") === "short",
    rampVortex: test && query.get("vortex") === "ramp",
    autoPair: ordinary && trial("recipes") && query.get("autopair") === "1",
    partnerOffer: ordinary && (FEEL || trial("recipes")) && query.get("partner") === "1",
    grazeBonus: test && query.get("graze") === "1",
    recipes: ordinary && recipeList.length > 0 && (recipeTest === "1" || recipeTest) };
  return TS.createGame(runOpts);
}
let hurtTimer = 0;
function flashHurt() {
  $("hurt").classList.add("on");
  clearTimeout(hurtTimer);
  hurtTimer = setTimeout(() => $("hurt").classList.remove("on"), 90);
}

function resetInputs() {
  held.clear(); syncKeys();
  const id = Drag.id;
  Drag.id = Drag.tx = Drag.ty = null;
  tapQueued = false;
  banquet.release();
  if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}
window.addEventListener("blur", resetInputs);
window.addEventListener("orientationchange", () => {
  tilt.needsCalibration = true;
  heldReading.clear();
  tilt.resetSamples();
  resetInputs();
});
function resumeRun() {
  verifyGrip = false;
  banquet.radius = save.stickSize;
  resetInputs();
  if (game.banquet && runControl === "drag" && !save.stickLearned && !BOT) {
    banquet.hintSide = save.stickSide;
  } else banquet.hintSide = null;
  Sound.resume();
  hide();
  last = lastRender = liveRunSince = performance.now();
  lastHudAt = -Infinity;
  acc = 0;
  state = "play";
  updateBistroGuide();
}
function renewTiltIfNeeded() {
  if (runControl !== "tilt") return false;
  const now = performance.now();
  if (tilt.needsCalibration || tilt.checkPose || now - tilt.lastSample > 180) return true;
  // A valid orientation after wake may still command a sprint. Never adopt it as neutral.
  return verifyGrip && !tilt.restore(rememberedTilt(), tilt.stableNeutral(now), motionSettings.dead);
}

function input(now) {
  const tap = tapQueued; tapQueued = false;
  if (BOT) return TS.botInput(game, 1);
  if (runControl === "tilt") { const t = Tilt.read(now); return { kind: "tilt", x: t.x, y: t.y, tap }; }
  if (game.banquet) return banquet.input(game, Tilt.keys, tap);
  if (Drag.tx == null) return tap ? { kind: "coast", tap } : null;
  return { kind: "steer", tx: Drag.tx, ty: Drag.ty, tap };
}

function frame(now) {
  repeatTilt();
  if (firstFrameMs === null) firstFrameMs = now;
  const frameMs = now - last;
  const dt = Math.max(0, Math.min(0.1, frameMs / 1000));
  last = now;
  const measure = diagnosticsOn() && state === "play" && game.status === "playing"
    && motionActive && !document.hidden && now - liveRunSince > 250;
  const updateAt = measure ? performance.now() : 0;
  if (state === "play" && !BOT && runControl === "tilt") {
    if (tilt.needsCalibration) pause();
    else if (tilt.turnedAway(now)) {
      verifyGrip = true;
      tilt.checkPose = true;   // back in the old position, the run carries on with the same calibration
      pause("Your phone turned sideways. Hold it in portrait again, or recalibrate.");
    }
  }
  if (state === "play") {
    if (game.status === "over") {
      if (now >= resultAt) gameOver();
    } else {
      acc += now < freezeUntil ? 0 : now < slowUntil ? dt * 0.35 : dt;
      let steps = 0;
      const events = [];
      while (acc >= TS.DT && steps < 5) {
        const previousWave = game.wave;
        game.step(input(now));
        if (game.checkpoint && game.wave && game.wave !== previousWave) saveBoundary(game);
        for (const e of game.events) {
          // Rebase before the next fixed step, even if the finger just lifted.
          if (Drag.tx != null && (e.type === "side-wrap" || e.type === "rail-stop")) {
            const shift = e.type === "side-wrap" ? e.shift : e.x - Drag.tx;
            Drag.ax += shift;
            Drag.tx += shift;
          }
          events.push(e);
        }
        acc -= TS.DT; steps++;
        if (game.status !== "playing" && game.status !== "countdown") break;
      }
      if (steps === 5 && acc >= TS.DT) acc %= TS.DT;
      if (events.length) react(events);
      const grazing = game.status === "playing" && game.grazing && game.invuln <= 0;
      if (grazing && !wasGrazing && now - lastGrazeSoundAt >= 450) {
        lastGrazeSoundAt = now;
        Sound.play("graze_whoosh", "whoosh", { volume: 0.5 + game.mult * 0.1 });
      }
      wasGrazing = grazing;
      if (game.status === "cards" && state === "play" && !game.autoPick) cardsScreen();
      else if (game.status === "cleared" && state === "play" && now >= clearedAt) clearedScreen();
    }
    if (now - lastHudAt >= 31) { hud(); lastHudAt = now; }
  } else if (state === "calibrate") {
    meter(now);
  }
  const renderAt = measure ? performance.now() : 0;
  const live = state === "play";
  if (motionActive && !document.hidden && (live || now - lastRender >= 1000 / 24)) {
    renderer.render(game, state === "paused" || state === "cards" ? 0 : Math.min(0.1, (now - lastRender) / 1000), {
      colourSafe: save.colourSafe, reduceMotion: save.reduceMotion, trayHalo: save.trayHalo, arrivalGlow: save.arrivalGlow, trackQuality: live && now - liveRunSince > 1000,
      alpha: live && game.status === "playing" ? Math.min(1, acc / TS.DT) : 1
    });
    lastRender = now;
    banquet.overlay(game, live);
    drawRails(live && game.sideWrap);
    if (measure) diagnostics.add(frameMs, renderAt - updateAt, performance.now() - renderAt, renderer.gl.info.render, game.crumbs.length);
  }
  if (motionActive && save.tiltDiagnostics && now >= diagnosticAt) {
    diagnosticAt = now + 200;
    const raw = tilt.raw, movement = Tilt.read(now);
    $("tilt-diagnostics").textContent = raw
      ? `Tilt ${Math.round(now - tilt.lastSample)} ms · raw ${[raw.x, raw.y, raw.z].map(n => n.toFixed(2)).join(" ")} · input ${movement.x.toFixed(2)} ${movement.y.toFixed(2)} · speed ${Math.hypot(game.player.vx, game.player.vy).toFixed(2)}`
      : "Waiting for tilt data";
  }
  const running = state === "play";
  // Tilt players never touch the screen, so ask the app to keep it lit.
  if (running !== screenLit) { screenLit = running; window.TiltSurvivorsNative?.send?.("awake", running); }
  const audible = !document.hidden && window.TiltSurvivorsNative?.active !== false;
  const track = game.bosses.length ? "boss" : game.table === "picnic" || game.table === "freezer" ? game.table : "play";
  Sound.sync(BOT || !audible ? null : running ? track : state === "menu" ? "menu" : null,
    audible && running && !!game.soda);
  if (DEV && measure) devFps(frameMs / 1000);
  if (live || !document.hidden) tickPops(dt);
  requestAnimationFrame(frame);
}

function drawRails(visible) {
  const rails = $("wrap-rails");
  if (!rails) return;
  if (rails.hidden !== !visible) rails.hidden = !visible;
  if (!visible) return;
  const { w, h } = game.arena, p = game.player;
  const pos = (x, y) => renderer.project(x, y, 0.03);
  for (const [i, x] of [0, w].entries()) {
    const top = pos(x, h), bottom = pos(x, 0);
    const strip = rails.children[i];
    strip.style.height = Math.hypot(bottom.x - top.x, bottom.y - top.y) + "px";
    strip.style.transform = "translate(" + top.x + "px," + top.y + "px) rotate(" +
      Math.atan2(top.x - bottom.x, bottom.y - top.y) + "rad)";
  }
  const mark = rails.lastElementChild;
  const left = p.vx < 0;
  mark.hidden = Math.abs(p.vx) < 0.01 || (left ? p.x : w - p.x) > 5 * p.r;
  if (mark.hidden) return;
  const exit = left ? w - p.r : p.r;
  const at = pos(exit, p.y);
  mark.style.transform = "translate(" + at.x + "px," + at.y + "px)";
  mark.classList.toggle("blocked", game.exitBlocked(exit, p.y));
}

const pickupPitch = { chili: 1, soda: 1.12, vortex: 0.8, freeze: 1.26, popcorn: 1.19, shock: 0.89 };
function react(events) {
  renderer.handle(events, save.reduceMotion);
  let pops = 0;
  // The engine's chain already counts every kill in this batch.
  let chain = game.chain - events.filter((e) => e.type === "kill").length;
  for (const e of events) {
    switch (e.type) {
      case "kill":
        Sound.crumb(e.crumb, ++chain);
        if (chain > 0 && chain % 5 === 0) haptic("tick", 10);
        if (pops++ < 6) pop(e.x, e.y, "+" + e.pts);
        break;
      case "side-wrap":
        Sound.play("graze_whoosh", "whoosh", { volume: 0.45, rate: 1.35 });
        haptic("tick", 10);
        break;
      case "tray":
        Sound.play("tray_pickup", "tray", { rate: pickupPitch[e.kind] || 1, volume: 0.85 });
        haptic("medium", 35);
        if (e.kind !== "glaze" && e.kind !== "freeze") toast(TS.trayName(e.kind) + "!", e.kind);
        updateBistroGuide();
        break;
      case "blast": case "implode": case "shock":
        Sound.play({ blast: "chili_blast", implode: "vortex_implode", shock: "shockwave" }[e.type], "blast", { delay: 0.06 });
        break;
      case "freeze":
        toast(e.n ? "Freeze · " + e.n + " frozen" : game.bosses.length ? "Freeze · Crumbs only" : "Freeze · Out of range", "freeze");
        Sound.play("freeze_burst", "soda", { delay: 0.06 });
        if (e.n && game.stage?.ice && !game.skillDone && !game.iceCoach) {
          game.iceCoach = true;
          coach(runControl === "tilt" ? "Level to brake. Slide through the ice!" : "Slide through the ice!", 2400);
        } else if (e.n && !save.iceHint) {
          coach("Steer through blue ice before it thaws!", 2700);
        }
        if (e.n && !save.iceHint) { save.iceHint = true; persist(); }
        break;
      case "wave":
        if (game.status === "playing" && !$("toast").classList.contains("on")) {
          toast(e.text, "level"); Sound.play("graze_whoosh", "whoosh", { volume: 0.35 });
        }
        break;
      case "recipe":
        if (!save.recipes[e.id]) {
          save.recipes[e.id] = true;
          (game.discoveries ??= []).push(e.name);
          persist();
          toast("Discovered · " + e.name, "upgrade");
        }
        break;
      case "graze-bonus": pop(e.x, e.y, "+1 cube"); break;
      case "popcorn": Sound.play("popcorn_scatter", "tray", { delay: 0.06 }); break;
      case "soda": Sound.play("soda_start", "soda", { delay: 0.06 }); break;
      case "soda-end": Sound.play("soda_stop"); break;
      case "shatter":
        Sound.play("ice_shatter");
        if (game.stage?.ice) game.shatterUntil = game.time + 1.4;
        break;
      case "hurt":
        if (e.champ) Sound.play("champion_hit", "hit");
        else if (e.crumb === "jelly") Sound.play("jelly_ping");
        break;
      case "arrows": Sound.play("dash_warn", "dash"); break;
      case "tray-spawn": Sound.play("spawn_warn", "tray"); break;
      case "dash": case "spit": case "popper-fire": Sound.play("dash", "dash"); break;
      case "mult":
        Sound.play(e.mult === 5 ? "graze_max" : "graze_up", "mult"); toast("Graze x" + e.mult + "!"); haptic("tick", 10);
        $("mult").classList.add("up"); setTimeout(() => $("mult").classList.remove("up"), 200);
        break;
      case "shield":
        Sound.play(game.character === "ted" ? "ted_boop" : "shield", "shield"); haptic("medium", 40); hold(60); toast("Lucky shield popped!");
        break;
      case "shield-up": toast("Lucky Button ready"); break;
      case "hit": {
        const from = renderer.project(e.fx, e.fy, 0.3), hero = renderer.project(e.x, e.y, 0.3);
        const angle = Math.atan2(from.y - hero.y, from.x - hero.x);
        game.lastSide = Math.abs(e.fx - e.x) > Math.abs(e.fy - e.y)
          ? e.fx > e.x ? "right" : "left" : e.fy > e.y ? "above" : "below";
        const mark = $("impact");
        mark.style.transform = `translate(${from.x - 15}px, ${from.y - 15}px) rotate(${angle}rad)`;
        mark.hidden = false;
        clearTimeout(impactTimer);
        impactTimer = setTimeout(() => { mark.hidden = true; }, 400);
        Sound.play("hit", "hit"); Sound.duck();
        if (e.hearts === 1) Sound.play("last_heart", null, { delay: 0.22 }); haptic("error", 80); hold(90); flashHurt();
        pop(e.x, e.y, "−♥", "heart-lost");
        if (e.hearts > 0) toast(e.hearts === 1 ? "Last heart!" : e.hearts + " hearts left");
        break;
      }
      case "level":
        if (e.level > 1) toast(`Level ${e.level}: ${e.text}`, "level");
        break;
      case "banner":
        toast(e.text, e.boss ? "boss" : "level");
        if (e.boss) { Sound.warm("boss"); Sound.duck(); Sound.play("boss_warn", "boss"); }
        break;
      case "boss": buzz(60); break;
      case "boss-hit": Sound.play("boss_hit", "hit"); break;
      case "boss-part": Sound.play("boss_part_off", "bossPart"); haptic("heavy", 60); hold(70); break;
      case "boss-down":
        if (!e.final) Sound.play("boss_defeat", "chime");
        Sound.duck(); haptic("success", 90); hold(180, 500);
        toast(`${e.name} beaten! +${e.pts}`, "level"); break;
      case "chain":
        Sound.play("chain_bonus");
        toast(`Chain ${e.n}! +${e.bonus}`);
        break;
      case "ring":
        Sound.dash();
        break;
      case "cube": if (game.cards.sugar) { sweetGame = game; sugarUntil = game.time + 0.24; } Sound.play("cube_collect", "cube"); break;
      case "backpack": toast(TS.trayName(e.kind) + " in your backpack"); break;
      case "pulse": Sound.play("corgi_pop", "pop"); break;
      case "beat": Sound.play("pork_strum", "tray"); break;
      case "flip": Sound.play("panda_flip", "tray"); buzz(20); break;
      case "lap": Sound.play("waffle_chirp", "mult"); pop(e.x, e.y, "Lap +" + e.pts); break;
      case "pattern": Sound.play("fox_yip", "mult"); toast(`Pattern bonus! +${e.pts}`); break;
      case "go": toast(game.banquet ? `Course ${game.course} of ${TS.BANQUET.courses}!` : "Go!", game.banquet ? "level" : ""); break;
      case "order": Sound.play("order_up", "tray"); break;
      case "order-done": toast(`Order served! +${e.pts}`, "level"); Sound.play("order_done", "chime"); haptic("success", 60); renderer.heroGlow(); break;
      case "order-miss": toast("Order missed"); break;
      case "cherry": Sound.play("cube_collect", "cube"); haptic("tick", 10); break;
      case "jar": renderer.burst(e.x, e.y, "#e9e0cf", 14); Sound.play("jar_break"); haptic("medium", 30); break;
      case "card": gotCard(e.id, e.rank); break;   // only automatic picks land here
      case "treat": if (e.heal) { toast("Picnic Treat: +1 heart", "upgrade"); Sound.play("card_pick", "card"); } break;
      case "bar": toast("Extra card at the next break!", "upgrade"); Sound.play("level_bar_full", "card"); break;
      case "skill":
        if (game.training) break;
        toast("Skill done · Finish for ★", "level"); Sound.play("goal_earned", "chime"); haptic("success", 40); break;
      case "course-end": Sound.play("course_clear", "chime"); break;
      case "cleared":
        // Let the boss fall before the result covers the table.
        clearedAt = performance.now() + (BOT ? 0 : 900);
        break;
      case "over":
        resultAt = performance.now() + 450;
        break;
    }
  }
}

// ════ HUD, toasts and pops ════════════════════════════════════════
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
// The stage's clock, then how far its skill star is.
function stageClock(g) {
  if (g.training === "weave") {
    const goal = g.clock < 10 ? `Gates ${g.gaps || 0}/2` : `Trays ${g.traysUsed}/4`;
    return `${mmss(Math.max(0, Math.ceil(30 - g.clock)))} · ${goal}`;
  }
  if (g.training === "stage") return "Practice · " + mmss(Math.max(0, Math.ceil(30 - g.clock)));
  if (g.training) return "Boss practice";
  const st = g.stage, skill = st.skill, boss = st.boss && g.clock >= st.seconds;
  if (boss && skill.deadline) {
    const left = Math.ceil(skill.deadline - g.time);
    return "Fast win " + (g.skillDone ? "★" : left > 0 ? mmss(left) : "· Time up");
  }
  const time = boss ? "Boss" : mmss(Math.max(0, Math.ceil(st.seconds - g.clock)));
  if (skill.deadline) return "Boss in " + time;
  const value = Math.min(skill.need, skill.value(g));
  // Reuse the clock so a chain updates one count and leaves the playfield clear.
  if (st.ice && g.time < g.shatterUntil && value < skill.need) {
    const left = skill.need - value;
    return time + " · " + left + (left === 1 ? " shatter left" : " shatters left");
  }
  const label = skill.short === "Chain" ? "Best chain" : skill.short;
  const progress = skill.short === "Graze" ? (Math.floor(value * 10) / 10).toFixed(1) : Math.floor(value);
  return time + " · " + label + " " + progress + "/" + skill.need + (skill.short === "Graze" ? "s" : "") + (g.skillDone ? " ★" : "");
}
let lastHud = "", lastHearts = "", lastQueue = "", sugarUntil = 0, sweetGame = null;
function hud() {
  const g = game;
  const boss = g.bosses && g.bosses[0];
  const hit = boss && boss.cd > 0 && boss.lastDamage;
  const glazeTenths = Math.ceil(g.glazeFrames / 6);
  const sweet = sweetGame === g && g.time < sugarUntil;
  const objective = g.stage ? stageClock(g) : "";
  const key = `${objective}|${g.character}|${runControl}|${sweet}|${g.foxStreak}|${g.gaps || 0}|${g.traysUsed}|${glazeTenths}|${hit || 0}|${Math.floor(g.score)}|${Math.floor(g.clock)}|${g.hearts}|${g.shield}|${g.mult}|${g.graze.toFixed(2)}|${Math.floor(g.xp)}|${boss ? boss.hp : ""}|${g.backpack}|${g.special && g.special.ready}|${g.trayQueue.join()}|${g.status}|${g.countdown > 0 ? Math.ceil(g.countdown * 3) : 0}`;
  if (key === lastHud) return;
  lastHud = key;
  const surv = g.mode === "survivors";
  $("score").textContent = Math.floor(g.score).toLocaleString();
  $("clock").textContent = g.banquet ? `Course ${g.course}/${TS.BANQUET.courses} · ${g.bosses.length ? "Boss" : mmss(Math.max(0, Math.ceil(TS.BANQUET.courseTime - g.courseT)))}` : g.stage ? objective : surv ? (g.overtime ? `Overtime ${mmss(g.time - g.clearTime)}` : `${mmss(Math.min(600, g.clock))} / 10:00`) : `${mmss(g.time)} · ${g.rushLevel ? "Rush" : "Level"} ${g.level}`;
  $("mult").textContent = "x" + g.mult;
  $("graze-fill").style.width = (g.mult >= 5 ? 100 : (g.graze % 1) * 100) + "%";
  const hearts = `${g.hearts}|${g.maxHearts}|${g.shield}`;
  if (hearts !== lastHearts) {
    lastHearts = hearts;
    let h = "";
    // A count keeps the pause button and clock on one row with extra hearts.
    if (g.maxHearts > 3) h = `${heartIcon()}<b class="count-h">${g.hearts}/${g.maxHearts}</b>`;
    else if (g.maxHearts > 1 || g.shield) for (let i = 0; i < g.maxHearts; i++) h += heartIcon(i >= g.hearts);
    if (g.shield) h += `<span class="shield" title="Lucky shield">◆</span>`;
    $("hearts").innerHTML = h;
    $("hearts").setAttribute("aria-label", `${g.hearts} of ${g.maxHearts} hearts${g.shield ? ", shield up" : ""}`);
  }
  // Survivors: Sugar Cube bar, boss bar, action button and Foxy Lox's preview.
  $("xp").hidden = !surv || (g.stage && g.stage.cards === false);
  $("xp").classList.toggle("sweet-pickup", sweet);
  if (surv) $("xp-fill").style.width = Math.min(100, (g.xp / g.xpNeed) * 100) + "%";
  $("glaze-time").hidden = !glazeTenths;
  if (glazeTenths) {
    const leaving = g.glazeFrames <= 30;
    $("glaze-time").classList.toggle("ending", leaving);
    $("glaze-time").textContent = (leaving ? "↗ Break away" : "Golden Glaze · Touch crumbs") + " · " + (glazeTenths / 10).toFixed(1) + " s";
  }
  $("boss").hidden = !boss;
  if (boss) {
    $("boss-name").textContent = TS.BOSSES[boss.kind].name + (hit ? " · −" + hit + " HP" : "");
    $("boss").classList.toggle("hit", !!hit);
    $("boss").style.setProperty("--boss-part", (100 / boss.parts) + "%");
    $("boss-fill").style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + "%";
  }
  const act = surv && (g.backpack || g.character === "panda");
  $("act").hidden = !act || runControl === "tilt";
  if (act) {
    const action = g.backpack || (g.special.ready ? "ready" : "wait");
    if ($("act").dataset.action !== action) {
      $("act").dataset.action = action;
      $("act").innerHTML = g.backpack ? illustration(cardImage(g.backpack), null, 40, 40, "held-snack")
        : g.special.ready ? "✓ Flip" : "…";
      $("act").setAttribute("aria-label", g.backpack ? "Use " + TS.trayName(g.backpack) : "Pancake Flip");
    }
    $("act").disabled = !g.backpack && !g.special.ready;
  }
  const fox = surv && g.character === "fox";
  const reserve = act && runControl === "tilt";
  $("next").hidden = !fox && !reserve;
  const queue = [fox, reserve, g.foxStreak, g.backpack, g.special?.ready, ...g.trayQueue].join();
  if (queue !== lastQueue) {
    lastQueue = queue;
    const held = reserve ? (g.backpack ? illustration(cardImage(g.backpack), null, 22, 22, "held-snack")
      : g.special.ready ? "✓ Flip" : "…") : "";
    const forecast = fox ? "Next " + g.trayQueue.map((k,i) =>
      `<span class="chip ${k}" aria-label="${i+1} ${esc(TS.trayName(k))}">${i+1}${illustration(cardImage(k), null, 21, 21, "held-snack")}</span>`
    ).join("") + `<span aria-label="${g.foxStreak} of 3 in order">${"✓".repeat(g.foxStreak)}${"·".repeat(3-g.foxStreak)}</span>` : "";
    $("next").innerHTML = forecast + held;
  }
  $("count").hidden = g.status !== "countdown";
  if (g.status === "countdown") $("count").textContent = save.resumeSeconds === 3 ? Math.ceil(g.countdown) : "Ready…";
  $("hearts").classList.toggle("last-heart", surv && g.hearts === 1);
}

const impact = document.createElement("span");
impact.id = "impact"; impact.hidden = true; impact.setAttribute("aria-hidden", "true");
$("hurt").before(impact);
let impactTimer = 0, toastTimer = 0, coachTimer = 0;
function toast(text, kind = "") {
  const t = $("toast");
  t.textContent = text; t.className = "toast on " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast"; }, kind === "boss" ? 2200 : kind === "order" ? 2600 : 1100);
}

// Automatic picks say what they were without stopping the run.
const got = document.createElement("div");
got.className = "got"; got.setAttribute("role", "status"); got.setAttribute("aria-live", "polite");
$("toast").before(got);
let gotQueue = [], gotTimer = 0;
function gotCard(id, rank) {
  if (bistroGuide) finishBistroGuide();
  gotQueue.push({ id, rank });
  if (gotQueue.length > 3) gotQueue.shift();
  if (!gotTimer) nextGot();
}
function nextGot() {
  const card = gotQueue.shift();
  gotTimer = 0;
  if (!card) { got.classList.remove("on"); return; }
  const C = TS.CARDS[card.id];
  got.innerHTML = `${illustration(cardImage(card.id), null, 44, 44, "got-art")}<span><b>${C ? `${esc(C.name)} ${card.rank}/3` : "Picnic Treat"}</b><small>${C ? esc(C.text[card.rank - 1]) : "A heart and 20 coins"}</small></span>`;
  // Stay clear of a hero at the top of the table.
  const low = renderer.project(game.player.x, game.player.y).y < innerHeight * .32;
  got.className = `got on ${C ? C.group : ""}${low ? " low" : ""}`;
  Sound.play("card_pick", "card"); renderer.heroGlow(); haptic("light", 20);
  gotTimer = setTimeout(nextGot, gotQueue.length ? 1000 : 1700);
}
function clearGot() { clearTimeout(gotTimer); gotTimer = 0; gotQueue = []; got.className = "got"; got.textContent = ""; }

function coach(text, ms = 3500, repeatBrief = false) {
  const c = $("coach");
  c.textContent = text;
  // Short screens already showed this lesson before Play. Never cover the exit.
  if (repeatBrief && c.getBoundingClientRect().top < renderer.project(4.5, 0, 0).y + 4) return;
  c.classList.add("on");
  clearTimeout(coachTimer);
  coachTimer = setTimeout(() => c.classList.remove("on"), ms);
}

function updateBistroGuide() {
  const tip = $("bistro-guide");
  tip.hidden = !bistroGuide;
  if (!bistroGuide) return;
  const text = game.traysUsed > 0 ? "Collect pink Sugar Cubes from cleared crumbs."
    : runControl === "tilt" ? "Tilt to dodge crumbs and grab a tray." : "Drag to dodge crumbs and grab a tray.";
  if (tip.textContent !== text) tip.textContent = text;
}

function finishBistroGuide() {
  bistroGuide = false;
  save.bistroGuideDone = true;
  updateBistroGuide();
  persist();
}

const popPool = Array.from({ length: 24 }, () => { const s = document.createElement("span"); $("pops").appendChild(s); return { el: s, t: 1, life: 0.7, x: 0, y: 0 }; });
let popNext = 0;
function pop(x, y, text, kind = "") {
  const p = popPool[popNext]; popNext = (popNext + 1) % popPool.length;
  const s = renderer.project(x, y);
  p.x = s.x; p.y = s.y; p.t = 0; p.el.textContent = text; p.el.className = kind;
}
function tickPops(dt) {
  for (const p of popPool) {
    if (p.t >= p.life) { if (p.el.style.opacity !== "0") p.el.style.opacity = "0"; continue; }
    p.t += dt;
    const k = p.t / p.life;
    p.el.style.opacity = String(1 - k * k);
    p.el.style.transform = `translate(${p.x - 14}px, ${p.y - 30 - (save.reduceMotion ? 0 : k * 36)}px)`;
  }
}

// ════ Screens ═════════════════════════════════════════════════════
const veil = $("veil"), sheet = $("sheet");
let screenBack = null, shopReturn = null;
function rememberMenu() {
  const page = menuPage, scroll = sheet.scrollTop;
  const selected = sheet.contains(document.activeElement) ? document.activeElement : null;
  const target = selected && (selected.id || Object.entries(selected.dataset)[0]);
  return () => {
    menu(page);
    sheet.scrollTop = scroll;
    const el = typeof target === "string" ? $(target) : target && Array.from(sheet.querySelectorAll("button")).find(button => button.dataset[target[0]] === target[1]);
    el?.focus({ preventScroll: true });
  };
}
function parentMenu() {
  if (menuPage === "shop" && shopReturn) { shopReturn(); return; }
  menu(menuPage === "goals" || menuPage === "look" ? "classic" : menuPage === "shop" ? "survivors" : "home");
}
function requestBack() {
  if (!screenBack || veil.classList.contains("off")) return false;
  screenBack();
  return true;
}
let backTouch = null;
veil.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  backTouch = screenBack && e.touches.length === 1 && t.clientX < 34 && !e.target.closest("input, select, button")
    ? { x: t.clientX, y: t.clientY } : null;
}, { passive: true });
veil.addEventListener("touchend", (e) => {
  const start = backTouch, t = e.changedTouches[0];
  backTouch = null;
  if (start && t.clientX - start.x > 60 && Math.abs(t.clientY - start.y) < (t.clientX - start.x) / 2) requestBack();
}, { passive: true });
veil.addEventListener("touchcancel", () => { backTouch = null; }, { passive: true });
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && requestBack()) e.preventDefault();
});
function show(html, home = false, back = !home && state === "menu" && menuPage !== "home" ? parentMenu : null) {
  const keepPosition = home && veil.classList.contains("home-menu") && !veil.classList.contains("off");
  const scroll = keepPosition ? sheet.scrollTop : 0;
  const active = keepPosition && sheet.contains(document.activeElement) ? document.activeElement : null;
  const control = active?.dataset.control;
  veil.classList.remove("postcard-view");
  screenBack = back;
  sheet.classList.toggle("shop-sheet", state === "menu" && menuPage === "shop");
  sheet.innerHTML = (back ? '<div class="sheet-nav"><button class="sheet-back" type="button" aria-label="Back">‹ Back</button></div>' : "") + html;
  if (back) sheet.querySelector(".sheet-back").onclick = requestBack;
  veil.classList.toggle("home-menu", home);
  veil.classList.remove("off");
  const next = control ? sheet.querySelector(`[data-control="${control}"]`)
    : active?.id ? $(active.id) : sheet.querySelector(".primary");
  next?.focus({ preventScroll: true });
  sheet.scrollTop = scroll;
}
function hide() { screenBack = null; veil.classList.add("off"); }

const tiltRuleset = "tilt-v5";
const scoreControl = (control) => control === "tilt" ? tiltRuleset : control;
let rushSelected = false;
const rushStart = query.get("rush") === "5" ? 5 : 4;
const classicBestKey = (control, rush = 0) => (rush ? `rush-v1-l${rush}:` : "classic:") + scoreControl(control);
function bestFor(control, rush = 0) { return save.bests[classicBestKey(control, rush)] || null; }
const dailyBestKey = (control) => control === "tilt" ? "tiltBestV5" : "best";
function recordKey(table, control, difficulty) {
  const course = TS.TABLES[table].courseVersion;
  const variant = P2 ? [
    trial("glaze") && query.get("glaze") === "long" && "long",
    trial("recipes") && query.get("partner") === "1" && "partner",
    trial("recipes") && query.get("autopair") === "1" && "autopair"
  ].filter(Boolean).join("-") : "";
  return `${table}:${scoreControl(control)}:${difficulty}${course ? `:course-v${course}` : ""}${variant ? ":" + variant : ""}`;
}
// One Full Course target per current table, ruleset, input and difficulty.
// The clock stops during a boss, so reaching its time is not a victory.
function courseTarget(table, rec = {}) {
  const rules = TS.TABLES[table], best = rec.bestTime || 0;
  if (rec.clears > 0) {
    const next = (Math.floor((rec.bestOvertime || 0) / 1000) + 1) * 1000;
    return "Score " + next.toLocaleString() + " in Overtime";
  }
  if (best < TS.SURVIVORS.midAt) return "Reach " + mmss((Math.floor(best / 60) + 1) * 60);
  if (!rec.midBeaten && best === TS.SURVIVORS.midAt) return "Beat " + TS.BOSSES[rules.mid].name;
  if (best < TS.SURVIVORS.finalAt) return "Reach " + mmss((Math.floor(best / 60) + 1) * 60);
  return "Beat " + TS.BOSSES[rules.final].name;
}
function stampLabels(table) {
  const rules = TS.TABLES[table];
  return { route: TABLE_ROUTE[table].task, mid: `Beat ${TS.BOSSES[rules.mid].name}`, clear: `Clear ${rules.name}` };
}
const seg = (name, value, label, sub, locked) =>
  `<button type="button" data-${name}="${value}" aria-pressed="${save[name] === value}"${locked ? ' class="locked"' : ""}>${label}${locked ? ' <span aria-label="locked">🔒</span>' : ""}<small>${sub}</small></button>`;

// ════ Table stages ══════════════════════════════════════════════
// Short runs with three stars: finish, the skill, and no hearts lost. They use
// no upgrades, so a star always means the same thing.
const STAGE_COINS = 20;
const stageStars = (id) => save.stages[id] || {};
const starCount = (id) => ["finish", "skill", "clean"].filter((k) => stageStars(id)[k]).length;
function stageOpen(st) {
  if (!st || !open("table", st.table)) return false;
  const list = stagesFor(st.table), index = list.indexOf(st);
  return index === 0 || !!stageStars(list[index - 1].id).finish;
}
const starRow = (n) => `<span class="stars" role="img" aria-label="${n} of 3 stars"><i>${"★".repeat(n)}</i>${"★".repeat(3 - n)}</span>`;
function stageGoals(st, fresh = []) {
  const stars = stageStars(st.id);
  const labels = Object.entries(starLabels(st));
  const next = labels.find(([key]) => !stars[key])?.[0];
  return `<ul class="star-list">${labels.map(([key, text]) => `<li class="${stars[key] ? "got-star" : key === next ? "next-star" : ""}">
    <i aria-hidden="true">★</i><span>${esc(text)}</span>
    <small>${fresh.includes(key) ? "New!" : stars[key] ? "Earned" : key === next ? "Next" : ""}</small>
  </li>`).join("")}</ul>${next && next !== "finish" ? '<p class="note">Finish the stage to keep new stars.</p>' : ""}`;
}
const starLabels = (st) => ({ finish: st.boss ? `Beat ${TS.BOSSES[st.boss.kind].name}` : `Last ${mmss(st.seconds)}`, skill: st.skill.text, clean: "Lose no hearts" });
// A new player starts on the first stage. Anyone with runs behind them starts
// on the Full Course they already know.
function chosenStage() {
  if (save.stage === null) save.stage = save.survRuns > 0 || Object.keys(save.records).length ? "" : TS.STAGES[0].id;
  const st = stagesFor(save.table).find(s => s.id === save.stage);
  return stageOpen(st) ? st : null;
}
// Re-enter at the next lesson, then revisit missed stars in stage order.
function suggestedStage(table) {
  const available = stagesFor(table).filter(stageOpen);
  return available.find(s => !stageStars(s.id).finish)
    || available.find(s => starCount(s.id) < 3) || available[0];
}
function stageHint(stages, total) {
  const table = stages[0].table;
  if (total < TRAIL_STARS) return TRAILS[table].name + " trail at " + TRAIL_STARS + " stars";
  if (table === "bistro" && total < 15) return "Chef’s hat at 15 stars";
  const target = suggestedStage(table);
  if (!target || !stageStars(target.id).finish) return "";
  if (total === stages.length * 3) return "All stars earned!";
  const labels = starLabels(target);
  return "Stage " + (stages.indexOf(target) + 1) + " · " + (stageStars(target.id).skill ? labels.clean : labels.skill);
}
function lastHit(g) {
  const name = TS.CRUMBS[g.cause]?.name || TS.BOSSES[g.cause]?.name;
  if (!name) return "";
  const tip = g.cause === "arrow" ? "Step across the arrow path." :
    ["sprinkle", "donut", "meatball"].includes(g.cause) ? "Cut sideways when the chevrons appear." :
    g.cause === "roll" ? "Lead the pack away from a tray, then turn back." : "";
  return `<p class="note last-hit">${esc(name)}${g.lastSide ? " · " + g.lastSide : ""}${tip ? " · " + tip : ""}</p>`;
}

// Read only banked stars. No second inventory or repeated reward credit.
const recentSweet = {};
function sugarJar(table, hero) {
  const pieces = [];
  for (const st of stagesFor(table)) for (const key of ["finish", "skill", "clean"]) {
    if (stageStars(st.id)[key]) pieces.push({ id: st.id + key, key });
  }
  const n = pieces.length, latest = recentSweet[table];
  if (latest) pieces.sort((a, b) => Number(a.id === latest) - Number(b.id === latest));
  const treats = pieces.map(({ id, key }, i) =>
    `<i class="sweet ${key}${latest === id ? " drop" : ""}" style="--col:${i % 5};--row:${Math.floor(i / 5)}"></i>`).join("");
  return `<div class="keepsake" aria-hidden="true">
    ${illustration(heroPortraits[hero], tabletopPortrait(hero), 110, 110, "jar-friend")}
    <div class="glass">${treats}<span class="lid"></span>
      ${n >= TRAIL_STARS ? `<span class="sash" style="--trail:${TRAILS[table].color}"></span>` : ""}
      ${n === 30 ? '<b class="seal">★</b>' : ""}
      ${table === "bistro" && n >= 15 ? '<span class="jar-hat"></span>' : ""}
    </div></div>`;
}

function jarPage(table, hero, back, photo = false) {
  if (!open("table", table)) return menu("survivors");
  const count = earnedStars(table), stages = stagesFor(table);
  const goal = count < 5 ? [5, TRAILS[table].name + " trail"] :
    table === "bistro" && count < 15 ? [15, "Chef’s hat"] : [30, "Gold seal"];
  const remaining = goal[0] - count;
  const caption = remaining ? `${remaining} more ${remaining === 1 ? "star" : "stars"} for the ${goal[1]}` : "Gold seal earned!";
  const rows = stages.map((st, i) => {
    const labels = starLabels(st), missing = Object.keys(labels).filter(k => !stageStars(st.id)[k]);
    if (!missing.length || !stageOpen(st)) return "";
    return `<button type="button" class="btn missing" data-missing="${st.id}"><b>${i + 1} · ${esc(st.name)}</b><small>${missing.map(k => esc(labels[k])).join(" · ")}</small></button>`;
  }).join("");
  const detail = () => jarPage(table, hero, back);
  show(`<section class="souvenir ${table}${photo ? " photo" : ""}">
      <p class="kicker">Tilt Survivors · ${esc(TS.TABLES[table].name)}</p>
      <h2 id="sheet-title">${count === 30 ? "Sweet perfection!" : "My Sugar Jar"}</h2>
      ${sugarJar(table, hero)}
      <b>${count} / 30 stars</b><p>${esc(TS.CHARACTERS[hero].name)}</p>
    </section>
    ${photo ? '<p class="note">Take a screenshot to keep your postcard.</p>' :
      `<p><b>${esc(caption)}</b></p>
      <p class="note">Pink hearts for finishing, gold stars for skill and mint diamonds for no hits.</p>
      <button type="button" class="btn" id="postcard">View postcard</button>
      ${recentSweet[table] && !save.reduceMotion ? '<button type="button" class="chip" id="replay-drop">Replay sweet drop</button>' : ""}
      ${rows ? '<p class="kicker">Choose a missing star</p>' + rows : '<button type="button" class="btn primary" id="jar-course">Try the Full Course</button>'}`}`, false, photo ? detail : back);
  if (photo) {
    veil.classList.add("postcard-view");
    return;
  }
  $("postcard").onclick = () => jarPage(table, hero, back, true);
  if ($("replay-drop")) $("replay-drop").onclick = detail;
  function select(id) {
    if (!open("table", table)) return menu("survivors");
    save.table = table; save.stage = id; persist(); menu("survivors");
    $("play").focus();
  }
  if ($("jar-course")) $("jar-course").onclick = () => select("");
  for (const b of sheet.querySelectorAll("[data-missing]")) b.onclick = () => select(b.dataset.missing);
}

function stagePicker(now) {
  const stages = stagesFor(save.table);
  const total = earnedStars(save.table), hint = stageHint(stages, total);
  return `<div class="choose"><span>${esc(TS.TABLES[save.table].name)} · ${total}/${stages.length * 3} stars</span>
    ${hint ? `<small>${esc(hint)}</small>` : ""}
    ${POLISH ? `<div class="extras"><button class="chip" id="jar">Sugar Jar</button>${save.table === "bistro" ? '<button class="chip" id="drill">Practice · 30s</button>' : ""}</div>` : ""}
    <div class="stage-grid">
    ${stages.map((s, i) => `<button type="button" data-stage="${s.id}" aria-pressed="${now === s}" aria-label="Stage ${i + 1}, ${esc(s.name)}, ${stageOpen(s) ? `${starCount(s.id)} of 3 stars` : "locked"}" class="${stageOpen(s) ? "" : "locked"}"><b>${i + 1}</b>${stageOpen(s) ? starRow(starCount(s.id)) : "<small>🔒</small>"}</button>`).join("")}
    <button type="button" data-stage="" class="full" aria-pressed="${!now}"><b>Full Course</b><small>10 minutes</small></button>
  </div></div>`;
}
function wireStages() {
  if ($("jar")) $("jar").onclick = () => jarPage(save.table, save.character, rememberMenu());
  if ($("drill")) $("drill").onclick = () => trainingIntro("weave", rememberMenu());
  sheet.querySelectorAll("[data-stage]").forEach((b) => b.onclick = () => {
    const list = stagesFor(save.table), i = list.findIndex(s => s.id === b.dataset.stage);
    if (b.dataset.stage && !stageOpen(list[i])) return toast(`Finish stage ${i} first`);
    save.stage = b.dataset.stage; persist(); menu();
    sheet.querySelector(`[data-stage="${b.dataset.stage}"]`).focus({ preventScroll: true });
  });
}
function stageBrief(st, control) {
  if (control === "tilt" && st.ice) return st.brief + " Level the phone to brake.";
  return st.brief;
}
function startStage(id) {
  const st = TS.STAGES.find((s) => s.id === id);
  if (!stageOpen(st)) { menu("survivors"); return; }
  runDaily = null; runTod = false;
  save.table = st.table; save.stage = id;
  if (!open("character", save.character)) save.character = "corgi";
  renderer.setTable(st.table); renderer.setHero(save.character, paintColor(save));
  begin(createRun({ seed: (Date.now() & 0x7fffffff) || 1, mode: "survivors", stage: id, character: save.character, difficulty: "standard" }));
  save.survRuns++; persist();
  coach(st.id === "bistro-2" ? "Collect pink cubes to pick a card." : stageBrief(st, runControl), 5000, true);
}
function masteryProgress(g) {
  const next = MASTERY[masteryLevel(save, g.character)];
  return next ? `<p class="note">${esc(next.name)} · ${mmss(save.mastery[g.character])} / ${mmss(next.at)} with ${esc(TS.CHARACTERS[g.character].name)}</p>` : "";
}
function trainingIntro(kind, back, st = null) {
  const weave = kind === "weave";
  const hero = weave ? "corgi" : save.character;
  const table = st?.table || "bistro";
  const name = weave ? "Thread the Needle" : st.boss ? TS.BOSSES[st.boss.kind].name : st.name;
  const instructions = weave ? "Cross the two stitched gates, reverse for the trays, then dodge the dash. Take the last tray without a hit to earn a clean finish." :
    st.boss ? "Boss in three seconds. " + (kind === "donut" ? "Step across its locked lane, then collect a damaging tray." : st.brief) :
    "Practise the first 30 seconds. " + st.brief;
  function startTraining() {
    if (!open("character", hero) || (st && !stageOpen(st))) return menu("survivors");
    runDaily = null; runTod = false;
    renderer.setTable(table); renderer.setHero(hero, paintColor(save));
    runOpts = null;
    const run = TS.createGame({ mode: "survivors", character: hero, seed: 101, training: kind });
    run.exitTraining = back;
    run.retryTraining = () => playButton(startTraining, back);
    begin(run);
    coach(weave ? "Cross the dark stitches." : st.boss ? "Steer into trays to attack." : "Practice · 30 seconds", 2800, true);
  }
  show(`<p class="kicker">${esc(TS.TABLES[table].name)} practice · ${esc(TS.CHARACTERS[hero].name)}</p>
    <h2 id="sheet-title">${name}</h2><p>${instructions}</p>
    <p class="note">No coins, stars or records. Retry as often as you like.</p>
    <button class="btn primary" id="begin-training">Start practice</button>`, false, back);
  $("begin-training").onclick = () => playButton(startTraining, back);
}

function trainingOver(g) {
  const weave = g.training === "weave";
  const clean = g.threaded && !g.hits;
  const title = weave ? clean ? "Thread the Needle!" : "Practice complete" : g.cleared ? "Practice complete!" : "Try another route";
  const tip = weave ? (g.gaps || 0) < 2 ? "Cross the stitches before they move." :
    g.hits ? "Wait for the chevrons, then cut sideways." : !clean ? "Catch the last tray at the top right." : "Both gates and a clean escape!" :
    g.cleared ? `Ready for ${g.stage.name}.` : g.stage.boss ? "Leave a path to your next damaging tray." : g.stage.brief;
  show(`<p class="kicker">${esc(g.stage.name)} · Practice</p><h2 id="sheet-title">${title}</h2>
    <p>${weave ? `${g.gaps || 0}/2 gates · ${g.traysUsed}/4 trays` : `Trays used · ${g.traysUsed}`} · Hits taken · ${g.hits}</p>
    <p class="note">${tip}</p>
    <button class="btn primary" id="again">Retry practice</button>
    <button class="btn" id="tomenu">${weave ? "Back to stages" : "Back to results"}</button>`, false, g.exitTraining);
  $("again").onclick = g.retryTraining;
  $("tomenu").onclick = g.exitTraining;
}

function stageOver() {
  const g = game, st = g.stage, list = stagesFor(st.table), i = list.indexOf(st), had = { ...stageStars(st.id) }, labels = starLabels(st);
  const now = g.cleared ? { finish: true, skill: g.skillDone || st.skill.value(g) >= st.skill.need, clean: !g.hits } : {};
  const beforeStars = earnedStars(st.table);
  const fresh = Object.keys(labels).filter((k) => now[k] && !had[k]);
  const stars = save.stages[st.id] = { ...had };
  for (const k of fresh) stars[k] = true;
  const coins = Math.floor(g.coins) + fresh.length * STAGE_COINS;
  save.coins += coins;
  save.mastery[g.character] = (save.mastery[g.character] || 0) + Math.floor(g.time);
  const next = g.cleared && stageOpen(list[i + 1]) ? list[i + 1] : null, last = g.cleared && !next;
  persist();
  if (!g.cleared) Sound.play("run_end"); else if (fresh.length) Sound.play("goal_earned");
  if (fresh.length) recentSweet[st.table] = st.id + fresh[fresh.length - 1];
  // Rebuild the result on Back without banking the same run twice.
  const result = () => {
    game = g; state = "over"; hudEl.hidden = true;
    show(`
      <p class="kicker">Stage ${i + 1} · ${esc(st.name)}</p>
      <h2 id="sheet-title">${g.cleared ? "Stage cleared!" : "Out of hearts!"}</h2>
      ${!g.cleared ? lastHit(g) : ""}
      ${stageGoals(st, fresh)}
      ${!stars.skill ? `<p class="note">${esc(st.skill.short)} · ${Math.min(st.skill.need, Math.floor(st.skill.value(g)))}/${st.skill.need} this run. ${esc(st.brief)}</p>` : ""}
      ${beforeStars < TRAIL_STARS && earnedStars(st.table) >= TRAIL_STARS ? `<p class="won">${TRAILS[st.table].name} trail unlocked!</p>` : ""}
      ${st.table === "bistro" && beforeStars < 15 && earnedStars() >= 15 ? '<p class="won">Chef’s hat unlocked! Equip it beside your hero.</p>' : ""}
      ${masteryProgress(g)}
      <p class="note coins-earned">${coinArt(18)} +${coins} coins${next ? ` · Next: ${esc(next.name)}` : ""}</p>
      ${next ? '<button type="button" class="btn primary" id="next-stage">Next stage</button>' : ""}
      ${last ? '<button type="button" class="btn primary" id="full-course">Play the Full Course</button>'
        : next && st.id === "bistro-5" ? '<button type="button" class="btn" id="full-course">Try the full Bistro</button>' : ""}
      <button type="button" class="btn${g.cleared ? "" : " primary"}" id="again">${g.cleared ? "Play again" : "Retry"}</button>
      ${st.boss || !g.cleared ? `<button class="btn" id="rematch">${st.boss ? "Practise " + esc(TS.BOSSES[st.boss.kind].name) : "Practice · 30 seconds"}</button>` : ""}
      ${POLISH ? `<button class="btn" id="result-jar">Sugar Jar · ${earnedStars(st.table)}/30</button>` : ""}
      <button type="button" class="btn" id="tomenu">Menu</button>`);
    if ($("result-jar")) $("result-jar").onclick = () => jarPage(st.table, g.character, result);
    if ($("rematch")) $("rematch").onclick = () => trainingIntro(st.boss?.kind || st.id, result, st);
    if (next) $("next-stage").onclick = () => playButton(() => startStage(next.id));
    if ($("full-course")) $("full-course").onclick = () => { save.stage = ""; save.table = open("table", st.table) ? st.table : "bistro"; persist(); playButton(() => startSurvivors(false)); };
    $("again").onclick = () => playButton(() => startStage(st.id));
    $("tomenu").onclick = () => { if (next) { save.stage = next.id; persist(); } menu("survivors"); };
  };
  result();
}

function settingsPage() {
  const paused = state === "paused";
  const done = paused ? () => returnToPause("pause-settings") : parentMenu;
  const focus = sheet.contains(document.activeElement) && document.activeElement.id;
  const option = (key, label, values) => `<div class="choose"><span>${label}</span><div class="seg ${values.length === 3 ? "three" : ""}">${values.map(([v, name]) =>
    `<button type="button" id="${key}-${v}" data-pref="${key}" data-value="${v}" aria-pressed="${save[key] === v}">${name}</button>`).join("")}</div></div>`;
  show(`<p class="kicker">Tilt Survivors</p><h2 id="sheet-title">Game settings</h2>
    <button class="btn primary" id="settings-controls">Controls · ${controlName(paused ? runControl : save.control)}</button>
      <div class="toggles">
        <button type="button" id="mute">${uiIcon("sound")}${save.mute ? "Effects off" : "Effects on"}</button>
        <button type="button" id="music">${uiIcon("music")}${save.musicMuted ? "Music off" : "Music on"}</button>
        <button type="button" id="haptics">${save.haptics ? "Haptics on" : "Haptics off"}</button>
        ${sightButtons()}
        <button type="button" id="motion">${save.reduceMotion ? "Reduce motion on" : "Reduce motion off"}</button>
      </div>
    ${option("resumeSeconds", "Countdown after a card", [[0, "Off"], [1, "1 second"], [3, "3 seconds"]])}
    ${option("stickSize", "Banquet thumbstick", [[44, "Small"], [56, "Medium"], [70, "Large"]])}
    ${option("stickSide", "Thumb hint", [["left", "Left"], ["right", "Right"]])}
    <button type="button" class="btn" id="back">Done</button>`, false, done);
  $("back").onclick = done;
  $("settings-controls").onclick = () => controlsPage(settingsPage);
  sheet.querySelectorAll("[data-pref]").forEach(b => b.onclick = () => {
    const { pref, value } = b.dataset;
    save[pref] = pref === "stickSide" ? value : Number(value);
    if (paused && runOpts && pref === "resumeSeconds") runOpts.resumeSeconds = save.resumeSeconds;
    persist(); settingsPage();
  });
  $("mute").onclick = () => { save.mute = !save.mute; persist(); settingsPage(); };
  $("music").onclick = () => { save.musicMuted = !save.musicMuted; persist(); settingsPage(); };
  $("haptics").onclick = () => { save.haptics = !save.haptics; persist(); settingsPage(); };
  $("motion").onclick = () => { save.reduceMotion = !save.reduceMotion; document.body.classList.toggle("reduce-motion", save.reduceMotion); persist(); settingsPage(); };
  wireSight(settingsPage);
  if (focus) $(focus)?.focus({ preventScroll: true });
}

// The menu redraws the page it is on, so the app can refresh it after a purchase.
function menu(page) {
  state = "menu";
  clearGot();
  if (page) menuPage = page;
  $("hud").hidden = true;
  if (menuPage === "classic") return classicPage();
  if (menuPage === "survivors") return survivorsPage();
  if (menuPage === "settings") return settingsPage();
  if (menuPage === "goals") return goalsPage();
  if (menuPage === "shop") return shopPage();
  if (menuPage === "banquet") return banquetPage();
  menuPage = "home";
  renderer.setTable("classic"); renderer.setHero(save.look, paintColor(save));
  show(`
    <header class="home-hero">
      ${illustration(homeArt.card, homeArt.board, 1200, 800, "home-art")}
      <h1 id="sheet-title"><span>Tilt</span><br>Survivors</h1>
    </header>
    <div class="home-panel">
      <p class="home-blurb">${P2 ? "Gameplay preview · Separate save" : "Dodge the crumbs. Steer into trays to clear a path."}</p>
      <div class="modes">
        <button type="button" class="mode" id="go-classic">${modeTile("classic")}<b>Classic</b><small>One touch ends it. Chase a high score.</small></button>
        <button type="button" class="mode" id="go-survivors">${modeTile("survivors")}<b>Survivors</b><small>Learn in short stages or survive 10 minutes.</small></button>
        <button type="button" class="mode" id="go-banquet">${modeTile("banquet")}<span><b>Banquet</b><small>${trial("banquet") ? "Choose a table and serve five courses." : "Roam the Bistro and serve five courses."}</small></span></button>
      </div>
      <div class="choose"><span>Controls</span><div class="seg">
        ${seg("control", "drag", "Drag", "Thumb anywhere")}
        ${seg("control", "tilt", "Tilt", "Calibrate first")}
      </div></div>
      <div class="home-actions">
        <button type="button" id="preferences">Game settings</button>
        ${save.control === "tilt" ? '<button type="button" id="tilt-setup">Tilt controls</button>' : ""}
      </div>
      ${TESTING ? `<details class="qa-settings" ${save.performanceDiagnostics ? "open" : ""}>
        <summary>Performance diagnostics</summary>
        <label><input type="checkbox" id="performance-diagnostics" ${save.performanceDiagnostics ? "checked" : ""}> Record local frame timings</label>
        ${diagnosticsOn() ? '<button type="button" class="btn" id="qa-report">View report</button>' : ""}
      </details>` : ""}
      <!-- Native menu actions -->
    </div>`, true);
  $("go-classic").onclick = () => menu("classic");
  $("go-survivors").onclick = () => menu("survivors");
  $("go-banquet").onclick = () => menu("banquet");
  sheet.querySelectorAll("[data-control]").forEach((b) => b.onclick = () => { save.control = b.dataset.control; save.controlChosen = true; persist(); menu(); });
  $("preferences").onclick = () => menu("settings");
  if ($("tilt-setup")) $("tilt-setup").onclick = () => calibrateScreen(() => menu("home"), { practice: true });
  if ($("performance-diagnostics")) $("performance-diagnostics").onchange = (event) => { save.performanceDiagnostics = event.target.checked; persist(); menu(); };
  if ($("qa-report")) $("qa-report").onclick = () => reportScreen(rememberMenu());
  $("tilt-diagnostics").hidden = !save.tiltDiagnostics;
}
// Android Back on a menu page goes up a level; true when it did.
function menuBack() {
  return requestBack();
}
function controlName(control) {
  return control === "tilt" ? "Tilt" : (state === "paused" ? game.banquet : menuPage === "banquet") ? "Thumbstick" : "Drag";
}
function returnToPause(id = "pause-controls") {
  state = "paused";
  pause();
  $(id)?.focus();
}
function chooseControl(control) {
  save.control = control;
  save.controlChosen = true;
  persist();
}
function switchControl(control) {
  if (control !== runControl) {
    controlSwitched = true;
    game.tiltEligible = false;
  }
  runControl = control;
  chooseControl(control);
  lastHud = "";
  resetInputs();
  returnToPause();
}
function confirmSwitch(control, back) {
  if (game.practice || game.training || game.stage || controlSwitched) return switchControl(control);
  show(`<h2 id="sheet-title">Switch to ${controlName(control)}?</h2>
    <p>Changing controls now means this run won’t count toward a best score.${runDaily ? " Daily participation counts, but this won’t set your official Daily score." : game.banquet ? " You can still earn plates." : ""}</p>
    <button class="btn primary" id="switch-now">Switch now</button>
    <button class="btn" id="switch-next">Use next run</button>
    <button class="btn" id="switch-cancel">Cancel</button>`, false, back);
  $("switch-now").onclick = () => switchControl(control);
  $("switch-next").onclick = () => { chooseControl(control); returnToPause(); };
  $("switch-cancel").onclick = back;
}
function controlsPage(back, start = null) {
  const parent = state, paused = parent === "paused" && !start;
  const current = paused ? runControl : save.control;
  const touch = controlName("drag");
  const again = () => { state = parent; controlsPage(back, start); };
  function select(control) {
    state = parent;
    if (paused && control !== runControl) return confirmSwitch(control, again);
    chooseControl(control);
    if (start) start(); else back();
  }
  show(`<p class="kicker">Controls</p>
    <h2 id="sheet-title">${start ? "How do you want to steer?" : "Choose controls"}</h2>
    <button class="btn ${current === "drag" ? "primary" : ""}" id="choose-touch">Touch · ${touch}</button>
    <p class="note">${touch === "Thumbstick" ? "Press anywhere and slide your thumb to roam." : "Drag anywhere to steer your hero."}</p>
    <button class="btn ${current === "tilt" ? "primary" : ""}" id="choose-tilt">${!start && current === "tilt" ? "Tilt · Recenter & tune" : "Tilt"}</button>
    <p class="note">Hold still at your playing angle, then tilt to steer. Requires a motion sensor.</p>
    ${start ? '<p>Change anytime in Pause → Controls or Home → Game settings.</p>' : ""}`, false, back);
  $("choose-touch").onclick = () => select("drag");
  $("choose-tilt").onclick = () => calibrateScreen(() => select("tilt"), {
    practice: !start, cancel: again, touch: () => select("drag")
  });
}
function playButton(start, cancel) {
  playRequestedAt = performance.now();
  Sound.init(); Sound.resume();
  if (!BOT && !save.controlChosen) return controlsPage(cancel || rememberMenu(), start);
  if (save.control !== "tilt" || BOT || tilt.restore(rememberedTilt(), tilt.stableNeutral(performance.now()), motionSettings.dead)) start();
  else calibrateScreen(start, { reuse: true, cancel });
}

function trayGuide(back) {
  const tips = {
    chili: "Blast a crowd and send embers outwards.",
    soda: "Sweep a spray across the table.",
    vortex: "Pull nearby crumbs into the syrup.",
    freeze: "Freeze crumbs, then run through them to shatter them.",
    popcorn: "Send kernels chasing nearby targets.",
    shock: "Hit the whole table. Rare after the first minute."
  };
  show(`<h2 id="sheet-title">Tray guide</h2>
    <p>Steer into a tray to use it.</p>
    <div class="cards">${TS.TRAY_KINDS.map(id => `<div class="card">
      ${illustration(cardImage(id), null, 48, 48, "card-art")}
      <b>${esc(TS.trayName(id))}</b><span>${tips[id]}</span></div>`).join("")}</div>
    <button class="btn primary" id="guide-done">Back to practice</button>`, false, back);
  $("guide-done").onclick = back;
}
function classicPage() {
  if (!open("character", save.look)) save.look = "corgi";
  renderer.setTable("classic"); renderer.setHero(save.look, paintColor(save));
  const best = bestFor(save.control, rushSelected ? rushStart : 0), today = dayKey(), d = save.daily.date === today ? save.daily : null;
  const previous = !rushSelected && save.control === "tilt" ? (save.bests["classic:tilt-v4"] || save.bests["classic:tilt-v3"] || save.bests["classic:tilt"]) : null;
  const dailyBest = d?.[dailyBestKey(save.control)];
  const heroes = heroChips("look", save.look);
  const paints = [{ id: "", name: "Canon", color: "" }, ...paintsUnlocked(save)].map((p) => `<button type="button" data-paint="${p.id}" aria-pressed="${save.paint === p.id}"${p.color ? ` style="--paint:${p.color}"` : ""}><i></i>${esc(p.name)}</button>`).join("");
  show(`
    <p class="kicker">Classic</p>
    <h2 id="sheet-title">${rushSelected ? "Classic Rush" : save.practice ? "Classic practice" : "One touch ends it"}</h2>
    <p>${rushSelected ? `Start at level ${rushStart}. One hit ends the run. Rush has its own best scores and gives no Classic goals.` : save.practice ? "Try a route with three hearts. Practice scores stay off the board." : "No hearts and no upgrades: trays are your only weapons. Every hero plays the same here, so scores compare."}</p>
    <div class="choose"><span>Rules</span><div class="seg${trial("rush") ? " three rush-rules" : ""}">
      <button type="button" data-practice="0" aria-pressed="${!save.practice && !rushSelected}">Classic<small>${trial("rush") ? "Level 1" : "One touch, on the board"}</small></button>
      ${trial("rush") ? `<button type="button" data-practice="rush" aria-pressed="${rushSelected}">Rush<small>Level ${rushStart}</small></button>` : ""}
      <button type="button" data-practice="1" aria-pressed="${save.practice}">Practice<small>${trial("rush") ? "3 hearts" : "3 hearts, no board"}</small></button>
    </div></div>
    ${save.practice ? `<div class="choose"><span>Side walls</span><div class="seg">
      <button type="button" data-wrap="0" aria-pressed="${!save.sideWrap}">Solid</button>
      <button type="button" data-wrap="1" aria-pressed="${save.sideWrap}">Side wrap</button>
    </div></div>
    <p class="note">${save.sideWrap ? "Cross either side to appear opposite. A paw marks the exit. A cross means it’s blocked. Top and bottom still bounce." : "Bounce off all four walls."}</p>` : ""}
    <button type="button" class="btn primary" id="play">${rushSelected ? "Play Rush" : save.practice ? "Play practice" : "Play"}</button>
    ${save.practice ? '<button class="btn" id="tray-guide">Tray guide</button>' : ""}
    <button type="button" class="btn" id="daily">${uiIcon("daily")}Daily Classic · ${d && d.official != null ? `today ${Math.floor(d.official).toLocaleString()}${dailyBest != null && dailyBest !== d.official ? ` · best ${Math.floor(dailyBest).toLocaleString()}` : ""}` : "not played today"}</button>
    <p class="note">${rushSelected ? "Rush · " : ""}${best ? `${save.control === "tilt" ? "Tilt" : "Drag"} best ${Math.floor(best.score).toLocaleString()} · ${mmss(best.time)} · level ${best.level}` : "Graze close to crumbs to raise your multiplier."}</p>
    ${previous ? `<p class="note">Previous tilt rules · best ${Math.floor(previous.score).toLocaleString()}</p>` : ""}
    <div class="choose"><span>Look</span><div class="chips">${heroes}</div><div class="chips paints">${paints}</div></div>
    <button type="button" class="btn" id="goals">${uiIcon("goals")}Goals ${save.goals.length}/${GOALS.length} · paints ${paintsUnlocked(save).length}</button>
    <button type="button" class="btn" id="back">Back</button>`);
  sheet.querySelectorAll("[data-wrap]").forEach(b => b.onclick = () => {
    save.sideWrap = b.dataset.wrap === "1"; persist(); menu();
    sheet.querySelector('[data-wrap][aria-pressed="true"]').focus({ preventScroll: true });
  });
  sheet.querySelectorAll("[data-practice]").forEach((b) => b.onclick = () => { rushSelected = b.dataset.practice === "rush"; save.practice = b.dataset.practice === "1"; persist(); menu(); });
  sheet.querySelectorAll("[data-look]").forEach((b) => b.onclick = () => { if (!open("character", b.dataset.look)) return lockedPreview("character", b.dataset.look); save.look = b.dataset.look; persist(); menu(); });
  sheet.querySelectorAll("[data-paint]").forEach((b) => b.onclick = () => { save.paint = b.dataset.paint; persist(); menu(); });
  $("play").onclick = () => playButton(() => startClassic(false));
  if ($("tray-guide")) $("tray-guide").onclick = () => trayGuide(rememberMenu());
  $("daily").onclick = () => playButton(() => startClassic(true));
  $("goals").onclick = () => menu("goals");
  $("back").onclick = () => menu("home");
}

function goalsPage() {
  const list = GOALS.map((g) => `<li class="${save.goals.includes(g.id) ? "done" : ""}">${save.goals.includes(g.id) ? "✓" : "○"} <span><b>${esc(g.name)}</b><small>${esc(g.text)}</small></span></li>`).join("");
  const next = PAINTS.find((p) => save.goals.length < p.need);
  show(`
    <p class="kicker">Classic goals</p>
    <h2 id="sheet-title">${save.goals.length} of ${GOALS.length} goals</h2>
    <p class="note">Every three goals earn a paint for your hero. ${next ? `Next: ${esc(next.name)} at ${next.need}.` : "Every paint earned!"} Practice runs do not count.</p>
    <ul class="goals">${list}</ul>
    <button type="button" class="btn primary" id="back">Back</button>`);
  $("back").onclick = () => menu("classic");
}

function saveBoundary(g) {
  const snapshot = g.checkpoint();
  if (!snapshot) return;
  save.casual = snapshot;
  persist();
}
function savedCourse() {
  if (!casualTest || !save.casual) return null;
  const recovered = TS.restoreCourse(save.casual);
  if (!recovered) { delete save.casual; persist(); return null; }
  return recovered;
}
function canResume(g) {
  return open("table", g.table) && open("character", g.character) && open("difficulty", g.difficulty);
}
function resumeCourse() {
  const saved = savedCourse();
  if (!saved || !canResume(saved.game)) return menu("survivors");
  // Consume before play. A reload before the next boundary cannot replay credit.
  const snapshot = save.casual;
  try {
    const current = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (current?.casual?.data !== snapshot.data) return toast("This save is no longer available.");
    delete save.casual;
    persist();
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!stored || stored.casual) throw new Error("Save unavailable");
  } catch {
    save.casual = snapshot;
    return toast("Could not save. Try again.");
  }
  const g = saved.game;
  runTod = false; runDaily = null;
  runOpts = saved.opts;
  save.table = g.table; save.difficulty = g.difficulty;
  renderer.setTable(g.table); renderer.setHero(g.character, paintColor(save));
  if (g.status === "playing") { g.status = "countdown"; g.countdown = 3; }
  begin(g);
  if (g.status === "cards") cardsScreen();
}
function survivorsPage() {
  for (const [k, def] of [["table", "bistro"], ["character", "corgi"], ["difficulty", "standard"]]) if (!open(k, save[k])) save[k] = def;
  renderer.setTable(save.table); renderer.setHero(save.character, paintColor(save));
  const st = chosenStage();
  const pending = !st && savedCourse()?.game;
  if (st) renderer.setTable(st.table);
  const C = TS.CHARACTERS[save.character], ml = masteryLevel(save, save.character);
  const rec = save.records[recordKey(save.table, save.control, save.difficulty)];
  const priorCourse = TS.TABLES[save.table].courseVersion && save.records[`${save.table}:${scoreControl(save.control)}:${save.difficulty}`];
  const previous = priorCourse || (save.control === "tilt"
    ? (save.records[recordKey(save.table, "tilt-v4", save.difficulty)] || save.records[`${save.table}:tilt-v3:${save.difficulty}`] || save.records[`${save.table}:tilt:${save.difficulty}`]) : null);
  const tables = TS.TABLE_IDS.map((id) => seg("table", id, esc(TS.TABLES[id].name), id === "bistro" ? "Free" : id === "picnic" ? "Grassy" : "Slippery", !open("table", id))).join("");
  const heroes = heroChips("character", save.surprise && !st ? null : save.character);
  const nextM = MASTERY[ml];
  const tod = fullGame() ? null : tableOfDay();
  const stamps = tableStamps(save, save.table), labels = stampLabels(save.table);
  show(`
    <p class="kicker">Survivors</p>
    <h2 id="sheet-title">${st ? esc(st.name) : "Survive 10 minutes"}</h2>
    <div class="choose"><span>Table</span><div class="seg three">${tables}</div></div>
    ${stagePicker(st)}
    ${st ? `<p class="table-brief"><span>${st.ice ? "Only Brain Freeze trays appear. " : ""}${esc(stageBrief(st, save.control))}</span></p>
    <button type="button" class="btn primary" id="play">Play stage ${stagesFor(st.table).indexOf(st) + 1}</button>
    ${stageGoals(st)}` : ""}
    ${st ? "" : `<p class="table-brief">${!save.bistroGuideDone && save.table === "bistro" ? illustration(tabletopPortrait("hooten"), null, 47, 47, "guide-host") : ""}
      <span>${esc(TABLE_ROUTE[save.table].hint)} Beat the final boss to clear the table.</span></p>
    ${trial("glaze") ? `<p class="note"><b>Golden Glaze</b> · Touch crumbs for ${query.get("glaze") === "long" ? "2.5" : "2"} seconds. Break away when the ring turns white.</p>` : ""}
    ${recipeList.length ? recipeBook(starterRanks()) : ""}
    ${pending ? `<button type="button" class="btn primary" id="recover" ${canResume(pending) ? "" : "disabled"}>Resume ${esc(TS.TABLES[pending.table].name)}<br>${mmss(pending.clock)}</button>
      <p class="note">${canResume(pending) ? "Starting a new course replaces this save." : "Restore Full Game to resume this course."}</p>` : ""}
    <button type="button" class="btn${pending ? "" : " primary"}" id="play">${casualTest ? "Start " + esc(TS.TABLES[save.table].name) : "Play " + esc(TS.TABLES[save.table].name)}</button>
    ${casualTest ? '<p class="note">Unranked · Saves at each new wave</p>' : `<p class="note course-target"><b>${save.control === "tilt" ? "Tilt" : "Drag"} target · ${esc(TS.DIFFICULTY[save.difficulty].name)}</b><br>${esc(courseTarget(save.table, rec))}</p>`}
    <details class="table-stamps"><summary>${uiIcon("star")}Table stamps · ${Object.keys(labels).filter(id => stamps[id]).length}/3</summary>
      <ul>${Object.entries(labels).map(([id, label]) => `<li>${stamps[id] ? "✓" : "○"} ${esc(label)}</li>`).join("")}</ul></details>
`}
    <div class="choose"><span>Hero</span><div class="chips">${heroes}${st ? "" : surpriseChip()}</div>
      ${!st && save.surprise ? `<p class="hero-note"><b>Surprise me.</b> A hero you own, picked each run, for 20% more coins.</p>` : ""}${trailFor(save.table) ? `<button type="button" class="chip" id="trail" aria-pressed="${save.crumbTrail}">★ ${trailFor(save.table).name} trail ${save.crumbTrail ? "on" : "off"}</button>` : ""}
      ${earnedStars() >= 15 ? `<button type="button" class="chip" id="toque" aria-pressed="${!!save.toque}">Chef’s hat ${save.toque ? "on" : "off"}</button>` : ""}
      <p class="hero-note"><b>${esc(C.style)}.</b> ${esc(C.special)}<br><small>Mastery ${ml}/4${nextM ? ` · next ${esc(nextM.name)} at ${Math.round(nextM.at / 60)} min (${Math.floor((save.mastery[save.character] || 0) / 60)} played)` : " · complete"}</small></p></div>
    ${st ? '<p class="note">Stages are Standard, with no shop or mastery upgrades.</p>' : `<div class="choose"><span>Difficulty</span><div class="seg three">
      ${seg("difficulty", "cozy", "Cozy", "5 hearts")}
      ${seg("difficulty", "standard", "Standard", "3 hearts")}
      ${seg("difficulty", "pro", "Pro", "1 heart", !open("difficulty", "pro"))}
    </div></div>`}
    ${!st && ownedTrays().length > TS.SURVIVORS.slots ? `<div class="choose"><span>Starting trays: pick up to ${TS.SURVIVORS.slots}</span><div class="chips">${ownedTrays().map((id) => `<button type="button" class="chip" data-starter="${id}" aria-pressed="${starters().includes(id)}">${esc(TS.CARDS[id].name)} ${save.shop.ranks[id]}</button>`).join("")}</div></div>` : ""}
    <div class="choose"><span>Card picks</span><div class="seg">
      ${seg("picks", "choose", "Choose", "Pause and pick one")}
      ${seg("picks", "auto", "Auto", "Keep playing")}
    </div></div>
    ${tod && !st ? `<button type="button" class="btn tod" id="tod"${tod.played ? " disabled" : ""}>${tod.played ? "Today's free table played" : `Today's free table: ${esc(TS.TABLES[tod.table].name)}`}<small>${tod.played ? "A new one tomorrow" : `With ${esc(TS.CHARACTERS[tod.character].name)} · Standard · one run`}</small></button>` : ""}
    ${rec && !st ? `<p class="note">Cleared ${rec.clears}× · longest ${mmss(rec.bestTime)}${rec.bestOvertime ? ` · best Overtime ${Math.floor(rec.bestOvertime).toLocaleString()}` : ""}</p>` : ""}
    ${previous && !st ? `<p class="note">${priorCourse ? "Previous table rules" : "Previous tilt rules"} · cleared ${previous.clears}× · longest ${mmss(previous.bestTime)}</p>` : ""}
    <button type="button" class="btn" id="shop">Shop · ${save.coins.toLocaleString()} coins</button>
    <button type="button" class="btn" id="back">Back</button>`);
  for (const k of ["table", "character", "difficulty"]) {
    sheet.querySelectorAll(`[data-${k}]`).forEach((b) => b.onclick = () => { const v = b.dataset[k]; if (!open(k, v)) return lockedPreview(k, v); if (k === "table" && save.table !== v) save.stage = st ? suggestedStage(v).id : ""; save[k] = v; if (k === "character") save.surprise = false; persist(); menu(); });
  }
  sheet.querySelectorAll("[data-starter]").forEach((b) => b.onclick = () => {
    const id = b.dataset.starter, now = starters();
    if (now.includes(id)) save.starters = now.filter((k) => k !== id);
    else if (now.length < TS.SURVIVORS.slots) save.starters = [...now, id];
    else return toast(`Turn one off first. A run starts with up to ${TS.SURVIVORS.slots}.`);
    persist(); menu();
  });
  sheet.querySelectorAll("[data-picks]").forEach((b) => b.onclick = () => { save.picks = b.dataset.picks; persist(); menu(); });
  wireStages();
  if (!st) wireSurprise();
  if ($("toque")) $("toque").onclick = () => { save.toque = !save.toque; persist(); menu(); };
  if ($("trail")) $("trail").onclick = () => { save.crumbTrail = !save.crumbTrail; persist(); menu(); };
  if ($("recover")) $("recover").onclick = () => {
    Sound.init(); Sound.resume();
    if (save.control === "tilt") calibrateScreen(resumeCourse);
    else resumeCourse();
  };
  $("play").onclick = () => playButton(() => st ? startStage(st.id) : startSurvivors(false));
  if ($("tod") && !tod.played) $("tod").onclick = () => playButton(() => startSurvivors(true));
  $("shop").onclick = () => { shopReturn = rememberMenu(); menu("shop"); };
  $("back").onclick = () => menu("home");
}

const coinArt = (size) => illustration(upgradeArt.coin, null, size, size, "coin-art");
const itemName = (item) => item.tray ? TS.TRAYS[item.tray].name : item.name;
const itemArt = (item, size) => illustration(item.tray ? upgradeArt.trays[item.tray] : upgradeArt[item.id], null, size, size, "upgrade-art");
function itemState(item) {
  const level = shopLevel(save, item), cost = item.costs[level], canBuy = cost != null && save.coins >= cost;
  const status = cost == null ? "Owned" : canBuy ? `${cost} coins` : `${cost} coins · need ${cost - save.coins} more`;
  return { level, cost, canBuy, status };
}
function shopPage() {
  const rows = (trays) => SHOP.filter(item => !!item.tray === trays).map(item => {
    const { level, status } = itemState(item);
    const detail = item.tray ? "Starting card · Rank 1" : item.id === "speed" ? `Run speed · Level ${level}/${item.costs.length}` : "One extra card reroll";
    return `<button type="button" class="shop-item" data-shop-item="${esc(item.id)}">
      ${itemArt(item, 58)}<span class="shop-item-text"><b>${esc(itemName(item))}</b><small>${detail}</small><small class="shop-price">${coinArt(18)} ${status}</small></span>
    </button>`;
  }).join("");
  show(`
    <h2 id="sheet-title">Bistro Upgrade Counter</h2>
    <div class="shop-wallet">${coinArt(42)}<strong>${save.coins.toLocaleString()} coins</strong></div>
    <p class="note">Earn coins by playing Survivors.</p>
    <section class="shop-group" aria-labelledby="run-perks"><h3 id="run-perks">Run perks</h3><div class="shop-grid">${rows(false)}</div></section>
    <section class="shop-group" aria-labelledby="start-trays"><h3 id="start-trays">Starting trays</h3><div class="shop-grid">${rows(true)}</div></section>
  `);
  for (const button of sheet.querySelectorAll("[data-shop-item]")) {
    button.onclick = () => shopDetail(SHOP.find(item => item.id === button.dataset.shopItem), rememberMenu());
  }
}
function shopDetail(item, back, purchased = false) {
  const { level, cost, canBuy, status } = itemState(item);
  const details = item.id === "speed"
    ? `Current speed bonus +${level * 3}%. ${cost == null ? "Fully upgraded." : `Next level +${(level + 1) * 3}%.`}`
    : item.text;
  show(`
    ${itemArt(item, 116)}
    <h2 id="sheet-title">${esc(itemName(item))}</h2>
    <p>${esc(details)}</p>
    <div class="shop-wallet">${coinArt(34)}<strong>${save.coins.toLocaleString()} coins</strong></div>
    ${purchased ? '<p role="status" class="shop-receipt">Upgrade added</p>' : ""}
    <p>${status}</p>
    ${canBuy ? `<button type="button" class="btn primary" id="shop-purchase">Spend ${cost} coins</button>` : ""}
  `, false, back);
  const button = $("shop-purchase");
  if (button) button.onclick = () => {
    if (!button.isConnected || shopLevel(save, item) !== level) return;
    button.disabled = true;
    if (buy(save, item)) { persist(); Sound.card(); shopDetail(item, back, true); }
  };
}

function calibrateScreen(then, { practice = false, reuse = false, cancel, touch } = {}) {
  const prev = state, parent = menuPage;
  const back = cancel || (() => {
    if (prev === "paused") pause();
    else menu(parent);
  });
  tilt.resetSamples();
  meterCheckAt = 0;
  state = "calibrate";
  const remembered = reuse && rememberedTilt();
  const allowed = Promise.resolve().then(requestTilt).catch(() => false);
  const retry = () => { state = prev; calibrateScreen(then, { practice, reuse, cancel, touch }); };
  show(`
    <h2 id="sheet-title">${practice ? "Tilt controls" : "Calibrate tilt"}</h2>
    <p id="cal-grip">Hold your phone still in <b>portrait</b> at your usual playing angle.</p>
    <div class="tilt-meter" aria-hidden="true"><i id="dot"></i><b></b><b></b></div>
    <strong id="cal-input" hidden></strong>
    <p class="note" id="cal-note" role="status">${remembered ? "Checking saved calibration…" : "Waiting for a steady phone…"}</p>
    <p class="cal-sideways" id="cal-sideways" role="status"></p>
    <button type="button" class="btn primary" id="cal" disabled>Calibrate</button>
    <button type="button" class="btn" id="cal-continue" hidden>${practice ? "Done" : "Play"}</button>
    <button type="button" class="btn" id="cal-drag">Use Touch instead</button>
    <button class="btn" id="cal-retry" hidden>Retry motion</button>
    <details class="tilt-options" ${practice ? "open" : ""}>
      <summary>Tilt settings</summary>
      <label>Preset <select id="tilt-preset">${Object.keys(tiltPresets).map((id) =>
        `<option value="${id}" ${save.tiltPreset === id ? "selected" : ""}>${id[0].toUpperCase() + id.slice(1)}</option>`).join("")}</select></label>
      <p class="note">Use Calm for smaller movements or Quick for a faster response.</p>
      <label>Sensitivity <input id="tilt-sensitivity" type="range" min="0.6" max="1.6" step="0.05" value="${motionSettings.sensitivity}"><output id="tilt-sensitivity-value">${motionSettings.sensitivity}×</output></label>
      <label>Dead zone <input id="tilt-dead" type="range" min="1.5" max="5" step="0.1" value="${motionSettings.dead}"><output id="tilt-dead-value">${motionSettings.dead}°</output></label>
      <label><input id="tilt-invert" type="checkbox" ${save.invert ? "checked" : ""}> Invert vertical tilt</label>
      <label><input id="tilt-show-diagnostics" type="checkbox" ${save.tiltDiagnostics ? "checked" : ""}> Show local tilt diagnostics</label>
      <button type="button" class="btn" id="tilt-reset">Reset tilt settings</button>
    </details>`, false, back);
  const note = $("cal-note"), cal = $("cal");
  trySavedTilt = null;
  function unavailable() {
    if (!note.isConnected || !cal.disabled || !$("cal-continue").hidden) return;
    note.textContent = "No steady motion reading. Check permissions, retry or use Touch.";
    $("cal-retry").hidden = false;
  }
  $("cal-retry").onclick = retry;
  setTimeout(unavailable, 5000);
  allowed.then((ok) => {
    if (!note.isConnected) return;
    if (!ok) unavailable();
    else if (remembered) trySavedTilt = (sample) => {
      if (tilt.restore(rememberedTilt(), sample, motionSettings.dead)) {
        trySavedTilt = null;
        hide(); then();
        return true;
      }
      if (note.textContent.startsWith("Checking")) note.textContent = "Hold your saved position or tap Calibrate for this one.";
      return false;
    };
  });
  cal.onclick = () => {
    if (!tilt.calibrate(performance.now())) return;
    trySavedTilt = null;
    save.tiltNeutral = { angle: tiltAngle(), neutral: tilt.neutral };
    persist();
    note.textContent = "Aim at a ring. Centre to brake.";
    $("cal-continue").hidden = false;
    $("cal-continue").focus();
  };
  $("cal-continue").onclick = () => {
    if (!motionActive || tilt.needsCalibration || tilt.checkPose || performance.now() - tilt.lastSample > 180) return;
    hide(); then();
  };
  $("cal-drag").onclick = () => {
    trySavedTilt = null;
    if (touch) return touch();
    if (prev === "paused") {
      state = "paused";
      return confirmSwitch("drag", returnToPause);
    }
    chooseControl("drag");
    hide(); then();
  };
  const update = () => {
    motionSettings = tiltSettings(save);
    $("tilt-sensitivity").value = motionSettings.sensitivity;
    $("tilt-dead").value = motionSettings.dead;
    $("tilt-sensitivity-value").value = `${motionSettings.sensitivity}×`;
    $("tilt-dead-value").value = `${motionSettings.dead}°`;
    $("tilt-diagnostics").hidden = !save.tiltDiagnostics;
    persist();
  };
  $("tilt-preset").onchange = (e) => { save.tiltPreset = e.target.value; save.sens = save.tiltDead = null; update(); };
  $("tilt-sensitivity").oninput = (e) => { save.sens = Number(e.target.value); update(); };
  $("tilt-dead").oninput = (e) => { save.tiltDead = Number(e.target.value); update(); };
  $("tilt-invert").onchange = (e) => { save.invert = e.target.checked; update(); };
  $("tilt-show-diagnostics").onchange = (e) => { save.tiltDiagnostics = e.target.checked; update(); };
  $("tilt-reset").onclick = () => {
    save.tiltPreset = "standard"; save.sens = save.tiltDead = null; save.invert = false;
    delete save.tiltNeutral;
    trySavedTilt = null;
    tilt.needsCalibration = true;
    $("cal-continue").hidden = true;
    note.textContent = "Waiting for a steady phone…";
    $("tilt-preset").value = "standard"; $("tilt-invert").checked = false; update();
  };
}

// A browser can also turn the page itself.
const screenSideways = () => tiltAngle() % 180 !== 0 && matchMedia("(orientation: landscape) and (pointer: coarse)").matches;
let meterCheckAt = 0, trySavedTilt = null;
function meter(now) {
  const el = $("dot");
  if (!el) return;
  if (now >= meterCheckAt) {
    const sample = tilt.stableNeutral(now);
    const ready = !!sample && Math.abs(sample.x) < 0.96;
    if (ready && trySavedTilt?.(sample)) return;
    $("cal").disabled = !ready;
    const sideways = (tilt.raw && heldSideways(tilt.raw)) || screenSideways();
    const warning = sideways ? "Your phone is sideways. Turn it to portrait, or calibrate here if you're lying down." : "";
    if ($("cal-sideways").textContent !== warning) $("cal-sideways").textContent = warning;
    if (ready) $("cal-retry").hidden = true;
    if (ready && /^(Waiting|No steady)/.test($("cal-note").textContent)) $("cal-note").textContent = "Phone steady. Tap Calibrate.";
    meterCheckAt = now + 80;
  }
  if (!$("cal-continue").hidden && tilt.needsCalibration) {
    $("cal-continue").hidden = true;
    $("cal-note").textContent = "Phone position changed. Calibrate again.";
  }
  const live = Tilt.read(now);
  const label = $("cal-input"), next = $("cal-continue");
  if (label.hidden !== next.hidden) {
    label.hidden = next.hidden;
    $("cal-grip").hidden = !next.hidden;
  }
  if (!next.hidden) {
    const lost = tilt.checkPose || now - tilt.lastSample > 180;
    if (next.disabled !== lost) next.disabled = lost;
    const amount = Math.hypot(live.x, live.y);
    const text = lost ? "Waiting for motion" : !amount ? "Centred" :
      amount < 0.08 ? "Slight tilt" : amount < 0.999 ? "Steering" : "Full tilt";
    if (label.textContent !== text) label.textContent = text;
  }
  el.style.transform = `translate(${live.x * 49}px, ${-live.y * 49}px)`;
}

function begin(g, { guide = false } = {}) {
  hide();
  game = g;
  $("coach").classList.remove("on"); impact.hidden = true;
  g.autoPick = !BOT && save.picks === "auto";
  if (renderer) renderer.wearHat = !BOT && g.mode === "survivors" && save.toque && earnedStars() >= 15;
  if (renderer) {
    const trail = trailFor(g.table);
    renderer.heroTrail = !BOT && g.mode === "survivors" && save.crumbTrail && !!trail;
    if (renderer.heroTrail) renderer.heroTrailMesh.material.color.set(trail.color);
  }
  clearGot();
  banquet.radius = save.stickSize;
  if (g.banquet) banquet.start(g); else banquet.stop();
  document.body.classList.toggle("banquet", !!g.banquet);
  wasGrazing = false; lastGrazeSoundAt = -Infinity;
  hudEl.dataset.bossStage = g.stage?.boss ? "yes" : "no";
  hudEl.dataset.table = g.mode === "classic" ? "bistro" : g.table;
  bistroGuide = guide;
  runControl = BOT ? "bot" : save.control;
  controlSwitched = FEEL || !!g.checkpoint;
  g.tiltEligible = runControl === "tilt";
  freezeUntil = slowUntil = clearedAt = 0;
  Drag.id = null; Drag.tx = null; Drag.ty = null; tapQueued = false;
  acc = 0; resultAt = 0; lastHud = lastHearts = lastQueue = "";
  resumeRun();
  hud();
  hudEl.hidden = false;
  renderer.fitBoard(); renderer.warmUp();
  if (diagnosticsOn()) diagnostics.begin({ mode: g.mode, table: g.table, difficulty: g.difficulty, control: runControl, seed: g.seed });
  playReadyMs = playRequestedAt === null ? null : performance.now() - playRequestedAt;
  playRequestedAt = null;
  if (!g.training) { save.runs++; persist(); }
}

function startClassic(daily) {
  runDaily = daily ? dayKey() : null;
  const seed = daily ? TS.dailySeed(runDaily) : (Date.now() & 0x7fffffff) || 1;
  renderer.setTable("classic"); renderer.setHero(save.look, paintColor(save));
  const practice = !daily && save.practice === true;
  const rushLevel = !daily && rushSelected && !practice ? rushStart : 0;
  begin(createRun({ seed, mode: "classic", daily, practice, rushLevel, sideWrap: practice && save.sideWrap }));
  if (daily) coach(save.daily.date === runDaily && save.daily.official != null ? "Daily Classic retry: only your best counts now." : "Daily Classic: the same table for everyone today. This first run is your official one.");
  else if (rushLevel) coach(`Rush · Level ${rushLevel}. Find the first tray!`, 1800);
  else if (!BOT && save.runs <= 3) {
    coach(save.control === "tilt" ? "Tilt to steer. Touch snack trays to clear crumbs." : "Drag anywhere to steer. Touch snack trays to clear crumbs.");
    setTimeout(() => state === "play" && coach("Brush past crumbs without touching to build your Graze multiplier."), 6000);
  }
}

function startSurvivors(todRun) {
  runDaily = null;
  for (const [k, def] of [["table", "bistro"], ["character", "corgi"], ["difficulty", "standard"]]) if (!open(k, save[k])) save[k] = def;
  const tod = todRun === true && !BOT && !fullGame() ? tableOfDay() : null;
  if (tod && tod.played) return menu("survivors");
  runTod = !!tod;
  const hero = tod || BOT ? null : runHero(), surprise = !!hero && save.surprise;
  if (tod) save.tod = tod.date;
  const opts = tod
    ? { mode: "survivors", table: tod.table, character: tod.character, difficulty: "standard",
      perks: { reroll: save.shop.reroll, speed: save.shop.speed }, ranks: starterRanks(), mastery: masteryOpts(save, tod.character) }
    : BOT
    ? { mode: "survivors", table: TS.TABLES[query.get("table")] ? query.get("table") : "bistro", character: "corgi", difficulty: "standard" }
    : { mode: "survivors", table: save.table, character: hero, difficulty: save.difficulty,
      perks: { reroll: save.shop.reroll, speed: save.shop.speed }, ranks: starterRanks(), mastery: masteryOpts(save, hero) };
  renderer.setTable(opts.table); renderer.setHero(opts.character, BOT ? null : paintColor(save));
  const guide = !BOT && !tod && opts.table === "bistro" && !save.bistroGuideDone;
  const seed = (Date.now() & 0x7fffffff) || 1;
  const casual = casualTest && !tod;
  if (casual) delete save.casual;
  begin(createRun({ seed, ...opts, casual }), { guide });
  if (surprise) { game.surprise = true; if (!guide) coach(`Surprise! You are ${TS.CHARACTERS[hero].name}.`); }
  save.survRuns++; persist();
  if (tod) coach(`Today's free table: ${TS.TABLES[tod.table].name} with ${TS.CHARACTERS[tod.character].name}.`);
}

// Ways to make the table easier to read, on Home and in Pause.
const sightButtons = (cls = "") => [["colourSafe", "Colour-safe cues"], ["trayHalo", "Highlight trays"], ["arrivalGlow", "New crumb glow"]]
  .map(([key, label]) => `<button type="button" class="${cls}" data-sight="${key}" aria-pressed="${save[key]}">${label} ${save[key] ? "on" : "off"}</button>`).join("");
function wireSight(redraw) {
  sheet.querySelectorAll("[data-sight]").forEach((b) => b.onclick = () => {
    const key = b.dataset.sight;
    save[key] = !save[key]; persist(); redraw();
    sheet.querySelector(`[data-sight="${key}"]`).focus();
  });
}
// Bought tray ranks start a run, but a build holds three trays. The player
// chooses which; until then, the three highest ranks.
const ownedTrays = () => Object.keys(save.shop.ranks).filter((id) => save.shop.ranks[id] > 0);
function starters() {
  const owned = ownedTrays();
  return (save.starters || [...owned].sort((a, b) => save.shop.ranks[b] - save.shop.ranks[a])).filter((id) => owned.includes(id)).slice(0, TS.SURVIVORS.slots);
}
const starterRanks = () => Object.fromEntries(starters().map((id) => [id, save.shop.ranks[id]]));
// Describe the build after a proposed pick, including the two separate slot limits.
function recipeStep(recipe, cards) {
  const { tray, helper } = recipe;
  if (TS.recipeReady(recipe, cards)) return "Ready · Collect " + TS.TRAYS[tray].name;
  const ids = Object.keys(cards).filter(id => cards[id] > 0);
  const trays = ids.filter(id => TS.CARDS[id].group === "tray").length;
  if (!cards[tray] && trays >= TS.SURVIVORS.slots) return "Tray slots full · Try next run";
  if (!cards[helper] && ids.length - trays >= TS.SURVIVORS.slots) return "Support slots full · Try next run";
  if (!cards[helper] && cards[tray]) return "Add " + TS.CARDS[helper].name;
  return TS.CARDS[tray].name + " " + (cards[tray] || 0) + "/3 · Reach rank 3";
}
function recipeBook(cards) {
  const count = recipeList.filter(r => save.recipes?.[r.id]).length;
  return `<details class="table-stamps recipe-book"><summary>Recipe book · ${count}/${recipeList.length} discovered</summary>
    <ul>${recipeList.map(r => {
      const found = save.recipes?.[r.id];
      return `<li>${illustration(cardImage(r.tray), null, 42, 42, "rank-art")}
        <div><b>${found ? "✓ " : ""}${r.name}</b>
        <span>${TS.CARDS[r.tray].name} ${cards[r.tray] || 0}/3 · ${TS.CARDS[r.helper].name} ${cards[r.helper] ? "✓" : "needed"}</span>
        ${found ? `<span>${r.effect}</span>` : ""}
        <strong>${recipeStep(r, cards)}</strong></div></li>`;
    }).join("")}</ul></details>`;
}
// Choose pauses for each card. Auto takes one and keeps playing.
function setPicks(picks) { save.picks = picks; game.autoPick = !BOT && picks === "auto"; persist(); }

// How full the build is: three tray cards and three helper or stat cards.
function slotNote(g) {
  const ids = Object.keys(g.cards), trays = ids.filter((id) => TS.CARDS[id].group === "tray").length, n = TS.SURVIVORS.slots;
  const row = (name, used) => `<span aria-label="${name} ${used} of ${n}">${name} <b aria-hidden="true">${"●".repeat(used)}${"○".repeat(Math.max(0, n - used))}</b></span>`;
  return row("Trays", trays) + " · " + row("Helpers & stats", ids.length - trays);
}
// A full Sugar Cube bar pauses the run and offers three cards.
function cardsScreen() {
  state = "cards";
  resetInputs();
  Sound.play(game.cardsTaken === 0 ? "level_bar_full" : "card_open", "card");
  if (BOT) { setTimeout(() => { game.pick(TS.botPick(game)); state = "play"; last = performance.now(); }, 250); return; }
  const g = game;
  const cards = g.offer.map((id) => {
    const art = illustration(cardImage(id), null, 56, 56, "card-art");
    if (id === "treat") return `<button type="button" class="card" data-card="treat">${art}<small>Snack</small><b>Picnic Treat</b><span>Heal a heart and gain 20 coins</span></button>`;
    const C = TS.CARDS[id], r = g.cards[id] || 0;
    const pair = runOpts?.recipes && recipeList.find(p => p.tray === id || p.helper === id);
    const hint = pair ? `<span class="recipe-hint">${pair.name} · ${recipeStep(pair, { ...g.cards, [id]: r + 1 })}</span>` : "";
    return `<button type="button" class="card ${C.group}" data-card="${id}">${art}<small>${C.group === "tray" ? "Tray card" : C.group === "helper" ? "Helper" : "Stat"} · ${r ? "Same slot" : "1 slot"} · ${r + 1}/3</small><b>${esc(C.name)}</b><span>Next · ${esc(C.text[r])}</span>${hint}</button>`;
  }).join("");
  show(`
    <p class="kicker">${g.banquet ? `Course ${g.course - 1} cleared!${g.picksLeft > 1 ? ` ${g.picksLeft} cards to pick` : ""}` : `Sugar rush! Card ${g.cardsTaken + 1}`}</p>
    <h2 id="sheet-title">Pick a card</h2>
    <p class="note">${slotNote(g)}</p>
    ${!g.stage && g.offer.some(id => TS.CARDS[id]?.group === "tray") ? '<p class="note">All trays can appear. Cards improve them for this run.</p>' : ""}
    <div class="cards">${cards}</div>
    ${g.rerolls > 0 ? `<button type="button" class="btn" id="reroll">${uiIcon("reroll")}Reroll (${g.rerolls} left)</button>` : ""}
    ${save.survRuns > 2 ? '<button type="button" class="btn" id="autopick">Auto-pick from now on</button>' : ""}`);
  const done = () => {
    if (renewTiltIfNeeded()) {
      state = "paused";
      calibrateScreen(resumeRun, { reuse: true });
    } else {
      resumeRun();
    }
  };
  sheet.querySelectorAll("[data-card]").forEach((b) => b.onclick = () => {
    if (state !== "cards" || game !== g || !motionActive || document.hidden) return;
    if (!game.pick(b.dataset.card, save.resumeSeconds === 0)) return;
    if (bistroGuide) finishBistroGuide();
    Sound.play("card_pick", "card");
    const name = b.dataset.card === "treat" ? "Picnic Treat" : TS.CARDS[b.dataset.card].name;
    toast(`${name} ready`, "upgrade");
    done();
    renderer.heroGlow();
    haptic("light", 20);
  });
  if ($("autopick")) $("autopick").onclick = () => {
    if (state !== "cards" || game !== g || !motionActive || document.hidden) return;
    setPicks("auto");   // the next step takes this card too
    done();
  };
  if ($("reroll")) $("reroll").onclick = () => { if (game.reroll()) cardsScreen(); };
}

// After the final boss: Overtime for score, or finish with the clear.
function clearedScreen() {
  if (game.banquet || game.stage) { if (game.stage) Sound.play("table_cleared", "chime"); game.finish(); gameOver(); return; }
  state = "cleared";
  Sound.play("table_cleared", "chime"); buzz(120);
  if (BOT) { setTimeout(() => { game.finish(); state = "play"; gameOver(); }, 800); return; }
  const g = game;
  show(`
    <p class="kicker">${esc(TS.TABLES[g.table].name)} · ${esc(TS.DIFFICULTY[g.difficulty].name)}</p>
    <h2 id="sheet-title">Table cleared!</h2>
    <div class="stats">
      <div><b>${Math.floor(g.score).toLocaleString()}</b><small>Score</small></div>
      <div><b>${g.bossesBeaten}</b><small>Bosses beaten</small></div>
    </div>
    <p>Keep going in Overtime for score, or finish here.</p>
    <button type="button" class="btn primary" id="ot">Play Overtime</button>
    <button type="button" class="btn" id="fin">Finish</button>`);
  $("ot").onclick = () => { game.overtimeStart(); hide(); last = performance.now(); state = "play"; };
  $("fin").onclick = () => { game.finish(); state = "play"; gameOver(); };
}

function pause(message) {
  if (state !== "play" && state !== "paused") return;
  state = "paused";
  resetInputs();
  const g = game, surv = g.mode === "survivors";
  const owned = surv ? Object.keys(g.cards).map((id) => `<span class="chip">${esc(TS.CARDS[id].name)} ${g.cards[id]}</span>`).join("") : "";
  show(`
    <h2 id="sheet-title">${g.rushLevel ? "Rush · " : ""}Paused</h2>
    ${g.practice ? `<p class="note">Classic practice · ${g.sideWrap ? "Side wrap" : "Solid walls"}</p>` : ""}
    ${typeof message === "string" ? `<p role="status">${esc(message)}</p>` : ""}
    <div class="stats"><div><b>${Math.floor(g.score).toLocaleString()}</b><small>Score</small></div><div><b>${mmss(surv ? g.clock : g.time)}</b><small>Time</small></div></div>
    <button type="button" class="btn primary" id="resume">Resume</button>
    <button class="btn" id="pause-controls">Controls · ${controlName(runControl)}</button>
    ${save.control !== runControl ? `<p class="note">Next run · ${controlName(save.control)}</p>` : ""}
    <button class="btn" id="pause-settings">Game settings</button>
    ${g.training ? `<p>Practice · ${esc(g.stage.name)}</p>` : g.stage ? stageGoals(g.stage) : ""}
    ${owned ? `<div class="chips owned">${owned}</div>` : ""}
    ${runOpts?.recipes ? recipeBook(g.cards) : ""}
    ${surv && !g.training ? `<button type="button" class="btn" id="picks">Card picks: ${save.picks === "auto" ? "Auto" : "Choose"}</button>` : ""}
    ${sightButtons("btn")}
    ${runControl === "tilt" ? `<button type="button" class="btn" id="recal">Recalibrate tilt</button>` : ""}
    ${bistroGuide ? '<button type="button" class="btn" id="skip-tips">Hide Bistro tips</button>' : ""}
    ${diagnosticsOn() ? '<button type="button" class="btn" id="qa-report">Performance report</button>' : ""}
    ${g.banquet ? '<button type="button" class="btn" id="restart">Start again</button>' : ""}
    ${g.training ? '<button class="btn" id="restart-training">Retry practice</button>' : ""}
    <button type="button" class="btn" id="quit">${g.training ? "Leave practice" : "Quit to menu"}</button>`, false, g.training ? g.exitTraining : null);
  if (g.training) $("restart-training").onclick = g.retryTraining;
  if ($("restart")) $("restart").onclick = () => { recordBanquet(g); playButton(startBanquet); };
  $("resume").onclick = () => renewTiltIfNeeded() ? calibrateScreen(resumeRun, { reuse: true }) : resumeRun();
  $("pause-controls").onclick = () => controlsPage(returnToPause);
  $("pause-settings").onclick = settingsPage;
  wireSight(pause);
  if ($("picks")) $("picks").onclick = () => { setPicks(save.picks === "auto" ? "choose" : "auto"); pause(); $("picks").focus(); };
  if ($("recal")) $("recal").onclick = () => calibrateScreen(returnToPause, { practice: true });
  if ($("skip-tips")) $("skip-tips").onclick = () => { finishBistroGuide(); pause(); $("resume").focus(); };
  if ($("qa-report")) $("qa-report").onclick = () => reportScreen(pause);
  $("quit").onclick = () => { if (g.training) return g.exitTraining(); if (g.checkpoint) { delete save.casual; persist(); } if (g.banquet) recordBanquet(g); menu(g.banquet ? "banquet" : g.mode === "survivors" ? "survivors" : "classic"); };
}
$("pause").onclick = pause;
document.addEventListener("visibilitychange", () => setMotionActive(!document.hidden && window.TiltSurvivorsNative?.active !== false));

function gameOver() {
  if (state !== "play") return;
  state = "over";
  $("coach").classList.remove("on");
  if (game.training) { hudEl.hidden = true; return trainingOver(game); }
  if (game.banquet) return banquetOver();
  if (game.stage) return stageOver();
  if (BOT) { setTimeout(BOT_MODE === "survivors" ? () => startSurvivors(false) : () => startClassic(false), 1500); return; }
  if (game.mode === "survivors") return survivorsOver();
  const g = game, daily = runDaily;
  let isBest = false, prev = null, title = "Table's full!", note = "";
  if (controlSwitched) {
    note = "Controls changed during this run. Scores count when you use one control throughout.";
  } else if (daily) {
    if (save.daily.date !== daily) save.daily = { date: daily, official: null, best: null };
    const first = save.daily.official == null;
    if (first) {
      save.daily.official = Math.floor(g.score);
      save.daily.officialRuleset = runControl === "tilt" ? tiltRuleset : "classic-v1";
    }
    const key = dailyBestKey(runControl);
    isBest = save.daily[key] == null || g.score > save.daily[key];
    if (isBest) save.daily[key] = Math.floor(g.score);
    title = first ? "Daily Classic done!" : isBest ? "New daily best!" : "Daily retry";
    note = `Today's official ${save.daily.official.toLocaleString()} · best ${save.daily[key].toLocaleString()}`;
  } else if (!g.practice) {
    prev = bestFor(runControl, g.rushLevel);
    isBest = !prev || g.score > prev.score;
    if (isBest) save.bests[classicBestKey(runControl, g.rushLevel)] = { score: Math.floor(g.score), time: Math.floor(g.time), level: g.level };
    title = isBest ? "New best!" : "Table's full!";
    note = isBest ? "" : `Best ${Math.floor(prev.score).toLocaleString()} · ${mmss(prev.time)}`;
  } else note = "Practice: no board.";
  let fresh = [];
  if (!g.practice && !g.rushLevel) {
    if (daily && !save.totals.dailyDays.includes(daily)) save.totals.dailyDays = save.totals.dailyDays.concat(daily).slice(-60);
    save.totals.kills += g.kills; save.totals.runs++;
    fresh = checkGoals(save, { score: g.score, time: g.time, level: g.level, kills: g.kills, bestChain: Math.max(g.bestChain, g.chain), bestMult: g.bestMult, track: g.track, control: runControl });
  }
  persist();
  track("classic_end", { daily: !!daily, practice: !!g.practice });
  Sound.play(isBest ? "new_best" : "run_end");
  if (fresh.length) Sound.play("goal_earned");
  show(`
    <p class="kicker">${daily ? "Daily Classic" : g.rushLevel ? "Classic Rush" : g.practice ? (g.sideWrap ? "Practice · Side wrap" : "Practice · Solid walls") : "Classic"} · ${runControl === "tilt" ? "Tilt" : "Drag"}</p>
    <h2 id="sheet-title">${title}</h2>
    ${lastHit(g)}
    <div class="stats">
      <div><b>${Math.floor(g.score).toLocaleString()}</b><small>Score</small></div>
      <div><b>${mmss(g.time)}</b><small>Survived</small></div>
      <div><b>${g.kills}</b><small>Crumbs cleared</small></div>
      <div><b>x${g.bestMult}</b><small>Best graze</small></div>
      <div><b>${g.level}</b><small>Level reached</small></div>
      <div><b>${Math.max(g.bestChain, g.chain)}</b><small>Best chain</small></div>
    </div>
    ${fresh.length ? `<div class="won"><b>Goal${fresh.length > 1 ? "s" : ""} reached</b>${fresh.map((f) => `<span>✓ <b>${esc(f.name)}</b> ${esc(f.text)}</span>`).join("")}</div>` : ""}
    <p class="note">${esc(note)}</p>
    <button type="button" class="btn primary" id="again">${daily ? "Retry today's table" : "Retry"}</button>
    <button type="button" class="btn" id="tomenu">Menu</button>`);
  $("again").onclick = () => playButton(() => startClassic(!!daily));
  $("tomenu").onclick = () => menu("classic");
}

// Banquet: its own start and result pages.
// Banquet bests live in the main save, apart for Tilt and Thumbstick and for Pro, so the
// app keeps them between launches.
const serviceHints = {
  bistro: "Reach the bell, collect cherries, break jars and beat champions. Hide behind teapots to block dashes.",
  picnic: "Reach the bell. From course 2 it slides along the stitched seam. Cut across to meet it.",
  freezer: "Brake at the chevrons. Ease off the stick or level your phone and settle inside the ring."
};
function serviceTable() {
  const table = save.service;
  return trial("banquet") && TS.TABLE_IDS.includes(table) && open("table", table) ? table : "bistro";
}
const banquetKey = (table, control, pro) => `banquet:${table}:${scoreControl(control)}${pro ? ":pro" : ""}`;
const banquetRecord = (table, control, pro) => ({ bestScore: 0, bestCourse: 0, runs: 0, clears: 0, flawless: 0, ...save.records[banquetKey(table, control, pro)] });
// Called once a run ends, including a run quit or restarted from Pause.
// Returns the record as it stood before, and whether this run beat it.
function recordBanquet(g) {
  const pro = g.difficulty === "pro", before = banquetRecord(g.table, runControl, pro), score = Math.floor(g.score);
  if (g.recorded || BOT) return { before, isBest: false };
  g.recorded = true;
  if (controlSwitched) {
    const medals = platesWon(g.table);
    if (g.course >= 3) medals.bronze = true;
    if (g.cleared) medals.silver = true;
    if (g.cleared && !g.hits) medals.gold = true;
    (save.plates ??= {})[g.table] = medals;
    persist();
    return { before, isBest: false };
  }
  save.records[banquetKey(g.table, runControl, pro)] = {
    bestScore: Math.max(before.bestScore, score), bestCourse: Math.max(before.bestCourse, g.course), runs: before.runs + 1,
    clears: before.clears + (g.cleared ? 1 : 0), flawless: before.flawless + (g.cleared && !g.hits ? 1 : 0)
  };
  persist();
  return { before, isBest: score > before.bestScore };
}
function banquetPage() {
  banquet.prepareArt();
  if (!open("character", save.character)) save.character = "corgi";
  if (!open("difficulty", "pro")) save.banquetPro = false;
  const table = save.service = serviceTable();
  renderer.setTable(table); renderer.setHero(save.character, paintColor(save));
  const rec = banquetRecord(table, save.control, save.banquetPro);
  const previous = save.control === "tilt" ? banquetRecord(table, "tilt-v4", save.banquetPro) : null;
  const plates = platesWon(table), rules = TS.BANQUETS[table];
  show(`
    <p class="kicker">Banquet</p>
    <h2 id="sheet-title">${trial("banquet") ? TS.TABLES[table].name : "A table four screens big"}</h2>
    ${trial("banquet") ? `<div class="choose"><span>Table</span><div class="seg three">
      ${TS.TABLE_IDS.map(id => seg("service", id, { bistro: "Bistro", picnic: "Picnic", freezer: "Freezer" }[id],
        { bistro: "Original", picnic: "Moving bell", freezer: "Ice stops" }[id], !open("table", id))).join("")}
    </div></div>` : ""}
    <p>Follow the gold arrow. ${serviceHints[table]}</p>
    <div class="choose"><span>Controls</span><div class="seg">
      ${seg("control", "drag", "Thumbstick", "Thumb anywhere")}
      ${seg("control", "tilt", "Tilt", "Calibrate first")}
    </div></div>
    <button type="button" class="btn primary" id="play">Play Banquet</button>
    <p class="note">Serve orders for Sugar Cubes and trays. ${trial("banquet") ? "Bosses · " + Object.values(rules.bosses).map(b => TS.BOSSES[b.kind].name).join(" &amp; ") : "Bump sugar jars to break them."}</p>
    <div class="choose"><span>Hero</span><div class="chips">${heroChips("character", save.surprise ? null : save.character)}${surpriseChip()}</div>${save.surprise ? '<p class="hero-note"><b>Surprise me.</b> A hero you own, picked each run, for 20% more coins.</p>' : ""}</div>
    <div class="choose"><span>Difficulty</span><div class="seg">
      <button type="button" data-pro="0" aria-pressed="${!save.banquetPro}">Standard<small>3 hearts</small></button>
      <button type="button" data-pro="1" aria-pressed="${save.banquetPro}"${open("difficulty", "pro") ? "" : ' class="locked"'}>Pro${open("difficulty", "pro") ? "" : " 🔒"}<small>1 heart</small></button>
    </div></div>
    <ul class="plates" aria-label="Banquet plates">${PLATES.map(([id, name, how]) => `<li class="${plates[id] ? `plate-${id}` : ""}"><i aria-hidden="true"></i><b>${name}</b><small>${plates[id] ? "Earned" : how}</small></li>`).join("")}</ul>
    ${rec.bestScore ? `<p class="note"><b>Best ${rec.bestScore.toLocaleString()}</b> with ${save.control === "tilt" ? "Tilt" : "Thumbstick"} · ${rec.clears ? `served ${rec.clears} ${rec.clears === 1 ? "time" : "times"}` : `reached course ${rec.bestCourse} of ${TS.BANQUET.courses}`}</p>` : ""}
    ${previous?.bestScore ? `<p class="note">Previous tilt rules · best ${previous.bestScore.toLocaleString()}</p>` : ""}
    <p class="note">Five courses and two bosses. About seven minutes.</p>
    <button type="button" class="btn" id="back">All modes</button>`);
  sheet.querySelectorAll("[data-control]").forEach((b) => b.onclick = () => { save.control = b.dataset.control; save.controlChosen = true; persist(); menu(); });
  sheet.querySelectorAll("[data-character]").forEach((b) => b.onclick = () => { const v = b.dataset.character; if (!open("character", v)) return lockedPreview("character", v); save.character = v; save.surprise = false; persist(); menu(); });
  sheet.querySelectorAll("[data-service]").forEach(button => button.onclick = () => {
    const id = button.dataset.service;
    if (!open("table", id)) return lockedPreview("table", id);
    save.service = id;
    persist();
    menu();
  });
  sheet.querySelectorAll("[data-pro]").forEach((b) => b.onclick = () => { const pro = b.dataset.pro === "1"; if (pro && !open("difficulty", "pro")) return lockedPreview("difficulty", "pro"); save.banquetPro = pro; persist(); menu(); });
  wireSurprise();
  $("play").onclick = () => playButton(startBanquet);
  $("back").onclick = () => menu("home");
}
async function startBanquet() {
  const previousGame = game, previousState = state, previousPage = menuPage, previousScreen = sheet.firstElementChild;
  await banquet.prepareArt();
  if (game !== previousGame || state !== previousState || menuPage !== previousPage || sheet.firstElementChild !== previousScreen) return;
  runDaily = null; runTod = false;
  const hero = BOT ? "corgi" : runHero(), pro = !BOT && save.banquetPro && open("difficulty", "pro");
  const table = serviceTable();
  if (!BOT && trial("banquet") && (table !== save.service || !open("character", hero) || (save.banquetPro && !pro))) return menu("banquet");
  renderer.setTable(table); renderer.setHero(hero, BOT ? null : paintColor(save));
  begin(createRun({ seed: (Date.now() & 0x7fffffff) || 1, mode: "banquet", table, character: hero, difficulty: pro ? "pro" : "standard" }));
  if (BOT) return;
  game.surprise = save.surprise; persist();
  coach(`${save.surprise ? `Surprise! You are ${TS.CHARACTERS[hero].name}. ` : ""}${runControl === "tilt" ? "Tilt to roam." : "Press and slide anywhere."} Follow the gold arrow.`, 2900);
}
function banquetOver() {
  const g = game, score = Math.floor(g.score), had = platesWon(g.table), { before, isBest } = recordBanquet(g), best = before.bestScore;
  if (BOT) { setTimeout(startBanquet, 1500); return; }
  const coins = runCoins(g), now = platesWon(g.table), won = PLATES.filter(([id]) => now[id] && !had[id]);
  save.coins += coins;
  // The offer appears once, after a first clear.
  const offer = g.cleared && !fullGame() && !save.banquetOffered;
  if (offer) save.banquetOffered = true;
  persist();
  Sound.play(g.cleared ? "table_cleared" : isBest && best ? "new_best" : "run_end", "chime");
  show(`
    <p class="kicker">${trial("banquet") ? TS.TABLES[g.table].name + " · " : ""}Banquet${g.difficulty === "pro" ? " · Pro" : ""} · ${runControl === "tilt" ? "Tilt" : "Thumbstick"}</p>
    <h2 id="sheet-title">${g.cleared ? "Banquet served!" : isBest && best ? "New best!" : "Out of hearts!"}</h2>
    ${lastHit(g)}
    <div class="stats">
      <div><b>${score.toLocaleString()}</b><small>Score</small></div>
      <div><b>${g.course}/${TS.BANQUET.courses}</b><small>Course reached</small></div>
      <div><b>${g.ordersDone}</b><small>Orders served</small></div>
      <div><b>${g.kills}</b><small>Crumbs cleared</small></div>
      <div><b>${mmss(g.time)}</b><small>Time</small></div>
      <div><b>+${coins}</b><small class="coins-earned">${coinArt(18)} Coins</small></div>
    </div>
    ${won.length ? `<div class="won"><b>Banquet plate${won.length > 1 ? "s" : ""} earned</b>${won.map(([, name, how]) => `<span>✓ ${name}: ${how}</span>`).join("")}</div>` : ""}
    ${offer ? `<div class="next-card" id="next-card"><b>You served the whole Banquet!</b><span>The full game adds ${esc(andList(names(PAID.heroes, TS.CHARACTERS)))} as Banquet heroes, Pro Banquet, and two more Survivors tables.</span>
      <div class="pair"><button type="button" class="btn" id="next-full">See the full game</button><button type="button" class="btn" id="next-later">Not now</button></div></div>` : ""}
    <p class="note">${controlSwitched ? "Controls changed during this run, so the score does not count." : isBest ? (best ? `New best! Beat ${best.toLocaleString()} by ${(score - best).toLocaleString()}.` : "Your first score to beat.") : `Best ${best.toLocaleString()} · ${(best - score).toLocaleString()} to go`}</p>
    <button type="button" class="btn primary" id="again">${g.cleared ? "Play again" : "Retry"}</button>
    <button type="button" class="btn" id="tomenu">Menu</button>`);
  $("again").onclick = () => playButton(startBanquet);
  if (offer) { $("next-full").onclick = () => askFullGame("banquet_clear"); $("next-later").onclick = () => $("next-card").remove(); }
  $("tomenu").onclick = () => menu("banquet");
}

function survivorsOver() {
  const g = game;
  // Removal and reward credit share the same save write below.
  if (g.checkpoint) delete save.casual;
  const coins = runCoins(g);
  save.coins += coins;
  const before = masteryLevel(save, g.character);
  save.mastery[g.character] = (save.mastery[g.character] || 0) + Math.floor(g.time);
  const after = masteryLevel(save, g.character);
  const newStamps = creditTableStamps(save, g), labels = stampLabels(g.table);
  const key = recordKey(g.table, runControl, g.difficulty);
  const rec = save.records[key] || { clears: 0, bestTime: 0, bestOvertime: 0, bestScore: 0 };
  const targetBefore = courseTarget(g.table, rec);
  const isBest = !controlSwitched && g.score > rec.bestScore;
  if (!controlSwitched) {
    if (g.cleared) rec.clears++;
    if (g.bossesBeaten > 0) rec.midBeaten = true;
    rec.bestTime = Math.max(rec.bestTime, Math.floor(Math.min(600, g.clock)));
    if (g.overtime) rec.bestOvertime = Math.max(rec.bestOvertime, Math.floor(g.overtimeScore));
    rec.bestScore = Math.max(rec.bestScore, Math.floor(g.score));
    save.records[key] = rec;
  }
  const targetAfter = courseTarget(g.table, rec);
  const tod = runTod, owner = fullGame();
  runTod = false;
  // The first Bistro clear shows a one-time look at the next table.
  const nextCard = !owner && g.cleared && g.table === "bistro" && !save.bistroCard;
  if (nextCard) save.bistroCard = true;
  persist();
  track("survivors_end", { table: g.table, cleared: !!g.cleared, minutes: Math.floor(Math.min(600, g.clock) / 60), tod });
  const unlockedNow = MASTERY.slice(before, after);
  const next = PAID.tables[0], news = tableNews(next);
  const offer = nextCard
    ? `<div class="next-card" id="next-card"><b>Bistro cleared! ${esc(TS.TABLES[next].name)} is next</b><span>${countWord(news.crumbs.length)[0].toUpperCase() + countWord(news.crumbs.length).slice(1)} new crumbs (${esc(andList(news.crumbs))}) and two new bosses (${esc(andList(news.bosses))}).</span>
        <div class="pair"><button type="button" class="btn" id="next-full">See the full game</button><button type="button" class="btn" id="next-later">Not now</button></div></div>`
    : tod && !owner ? `<div class="next-card"><b>Today's free table</b><span>${esc(TS.TABLES[g.table].name)} and ${esc(TS.CHARACTERS[g.character].name)} are part of the full game. A different free table comes tomorrow.</span></div>` : "";
  let retryTip = "";
  if (!g.cleared && g.table === "bistro") {
    if (!g.traysUsed) retryTip = "Next run, steer into a snack tray to clear a path.";
    else if (!g.cardsTaken) retryTip = "Next run, collect the pink Sugar Cubes left by crumbs to pick a card.";
    else if (!g.bossesBeaten) retryTip = "Aim to beat Runaway Donut at 5:00.";
    else retryTip = "Aim to beat Giant Meatball at 10:00.";
  }
  const upcomingMastery = MASTERY[after];
  const masteryNote = upcomingMastery ? `${mmss(save.mastery[g.character])} / ${mmss(upcomingMastery.at)} played with ${TS.CHARACTERS[g.character].name} for ${upcomingMastery.name}` : "";
  show(`
    <p class="kicker">${esc(TS.TABLES[g.table].name)} · ${esc(TS.DIFFICULTY[g.difficulty].name)} · ${runControl === "tilt" ? "Tilt" : "Drag"}</p>
    <h2 id="sheet-title">${g.cleared ? (g.overtime ? "Overtime over!" : "Table cleared!") : isBest ? "New best score!" : "Out of hearts!"}</h2>
    ${lastHit(g)}
    <div class="stats">
      <div><b>${Math.floor(g.score).toLocaleString()}</b><small>Score</small></div>
      <div><b>${mmss(Math.min(600, g.clock))}</b><small>On the clock</small></div>
      <div><b>${g.kills}</b><small>Crumbs cleared</small></div>
      <div><b>${g.cardsTaken}</b><small>Cards picked</small></div>
      <div><b>${g.bossesBeaten}</b><small>Bosses beaten</small></div>
      <div><b>+${coins}</b><small class="coins-earned">${coinArt(18)} Coins</small></div>
    </div>
    ${!controlSwitched && !tod ? `<p class="note course-target"><b>${isBest ? "New best" : "Best score"} · ${Math.floor(rec.bestScore).toLocaleString()}</b><br>${targetAfter !== targetBefore ? "✓ Target reached · " : ""}Next · ${esc(targetAfter)}</p>` : ""}
    ${g.discoveries?.length ? `<p class="won">Discovered · ${g.discoveries.map(esc).join(" · ")}</p>` : ""}
    ${runOpts?.recipes ? recipeBook(g.cards) : ""}
    ${unlockedNow.length ? `<div class="won"><b>${esc(TS.CHARACTERS[g.character].name)} mastery</b>${unlockedNow.map((m) => `<span>✓ ${esc(m.name)}: ${esc(m.text)}</span>`).join("")}</div>` : ""}
    ${newStamps.length ? `<div class="won"><b>${uiIcon("star")}Table stamps earned</b>${newStamps.map((id) => `<span>✓ ${esc(labels[id])}</span>`).join("")}</div>` : ""}
    ${offer}
    ${retryTip ? `<p class="note">${esc(retryTip)}</p>` : ""}
    ${g.cardsTaken ? `<div class="run-build">${Object.entries(g.cards).map(([id, rank]) => `<span>${illustration(cardImage(id), null, 24, 24, "rank-art")}${esc(TS.CARDS[id].name)} ×${rank}</span>`).join("")}</div>` : ""}
    ${masteryNote ? `<p class="note">${esc(masteryNote)}</p>` : ""}
    ${g.checkpoint ? '<p class="note">Casual run · Coins and mastery saved. No record.</p>' : controlSwitched ? '<p class="note">Controls changed during this run. Coins and mastery were saved.</p>' : g.overtime ? `<p class="note">Overtime score ${Math.floor(g.overtimeScore).toLocaleString()}</p>` : !g.cleared ? `<p class="note">Cleared ${rec.clears}× · longest ${mmss(rec.bestTime)}</p>` : ""}
    ${tod && !owner ? `<button type="button" class="btn primary" id="tod-full">See the full game</button>` : `<button type="button" class="btn primary" id="again">Play again</button>`}
    <button type="button" class="btn" id="tomenu">Menu</button>`);
  if ($("again")) $("again").onclick = () => playButton(() => startSurvivors(false));
  if ($("tod-full")) $("tod-full").onclick = () => askFullGame("table_of_day");
  if ($("next-full")) $("next-full").onclick = () => askFullGame("bistro_clear");
  if ($("next-later")) $("next-later").onclick = () => $("next-card").remove();
  $("tomenu").onclick = () => menu("survivors");
}

if (FEEL) mountFeel({ TS, look, tilt: tiltTuning, feel, precisionTrial: query.get("stop") === "precision", refit() { renderer?.resize(); },
  restart: () => { if (game.training) return game.retryTraining(); if (runOpts) begin(TS.createGame(runOpts)); else toast("Start a run first"); } });
if (BANQUET_LINK) { if (BOT) startBanquet(); else menu("banquet"); }
else if (BOT) BOT_MODE === "survivors" ? startSurvivors(false) : startClassic(false); else menu();
requestAnimationFrame(frame);
// For dev scripts and quick checks in the console.
window.__ts = { get game() { return game; }, get state() { return state; }, get page() { return menuPage; }, renderer, save, get audioReady() { return Sound.ready; }, endRun: () => gameOver(), report: performanceReport };

function performanceReport() {
  const native = window.TiltSurvivorsNative;
  const round = (value) => value == null ? null : Math.round(value);
  return {
    gameRevision: native?.gameRevision ?? null,
    platform: native?.platform ?? "web",
    viewport: [innerWidth, innerHeight], qualityTier: renderer.qualityStep, pixelRatio: renderer.gl.getPixelRatio(),
    webViewStartup: { firstFrameMs: round(firstFrameMs), artReadyMs: round(artReadyMs), playRequestToReadyMs: round(playReadyMs), audioDecodeMs: round(audioReadyMs) },
    javascriptHeapBytes: performance.memory?.usedJSHeapSize ?? null,
    elapsedSeconds: Math.floor(game.time), ...diagnostics.summary()
  };
}

function reportScreen(back) {
  const native = window.TiltSurvivorsNative;
  show(`
    <h2 id="sheet-title">Performance report</h2>
    <p>Frame times cover up to the last 2,048 active gameplay frames. The game records them locally.</p>
    <textarea id="qa-data" class="qa-report" aria-label="Local performance report" rows="12" readonly></textarea>
    <button type="button" class="btn primary" id="qa-copy">${native?.canSharePerformance ? "Share report" : "Copy report"}</button>
    <p class="note" id="qa-copy-status" role="status"></p>`, false, back);
  const field = $("qa-data"), status = $("qa-copy-status");
  field.value = JSON.stringify(performanceReport(), null, 2);
  $("qa-copy").onclick = async () => {
    if (native?.canSharePerformance) { native.send("share-performance", field.value); return; }
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = "Report copied.";
    } catch {
      field.focus(); field.select();
      status.textContent = document.execCommand("copy") ? "Report copied." : "Select the report text to copy it.";
    }
  };
}

// ════ Dev overlay (?dev=1) ════════════════════════════════════════
let devEl = null, fpsAcc = 0, fpsN = 0, fpsShown = 0;
function devFps(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; devLine(); }
}
function devLine() {
  if (!devEl) { devEl = document.createElement("div"); devEl.className = "dev"; document.body.appendChild(devEl); }
  const g = game, st = g.stats;
  devEl.textContent = `${fpsShown} fps · Lv ${g.level} · crumbs ${g.crumbs.length}/${st.cap} · speed ${st.rollSpeed.toFixed(2)} · spawn ${st.gap.toFixed(2)}s · trays ${g.trays.length}${g.mode === "survivors" ? ` · xp ${Math.floor(g.xp)}/${g.xpNeed} · cards ${g.cardsTaken}` : ""}`;
}
