// Snack Stacker web demo (built as Snack Drop): menus, input, the fixed-step loop, sound and saved bests.
// ?bot=1 lets the careful bot play (for screenshots and quick checks).
import { Renderer, TIER_COLORS } from "./render3d.js";
import { loadAssets, soundData, has, url } from "./assets.js";
import { CHRISTMAS_EVENT, christmasOpen, christmasSnack } from "./christmas.js";
import { ORDERS as ALL_ORDERS, ORDERS_VERSION, orderOutcome, unlocked, goldEarned, lessonFor, LESSONS } from "./orders.js";
import { regularKey, dailyKey, scoreRows, recordScore, recentDates, trimDaily, cleanInitials, pendingScore } from "./scoreboards.js";

const SD = window.SnackDrop;
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const BOT = query.get("bot") === "1";
const DEV = query.get("dev") === "1";
const RUSH_ENABLED = DEV && query.get("rush") === "1";
const PERF = query.get("perf") === "1" ? [] : null;  // ?perf=1: main-thread milliseconds per frame, for dev/perf.mjs
const NATIVE = Boolean(window.SnackDropNative);
// The website is a short demo of the app: Classic and Arcade in the Pantry Box
// and the first three Orders. The app and ?dev=1 keep everything.
const DEMO = !NATIVE && !DEV;
const ORDERS = DEMO ? ALL_ORDERS.slice(0, 3) : ALL_ORDERS;
// iPhone and iPad have no download yet, so they get the app page instead.
const APPLE_TOUCH = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const APP_LINK = (!APPLE_TOUCH && $("app-link")?.getAttribute("href")) || "/apps/snack-stacker/";
const appOffer = (lead) => DEMO ? `<div class="app-offer"><p>${lead}</p>
  <a class="btn primary" href="${APP_LINK}">Get the full game</a>
  <small>Free to start, with an optional one-time purchase. No ads.</small></div>` : "";
const feelChoice = query.get("feel");
const FEEL_PROFILE = DEV && !NATIVE && ["1", "baseline"].includes(feelChoice) ? feelChoice : null;
const FEEL_TRIAL = FEEL_PROFILE === "1";
if (NATIVE) document.body.classList.add("native-game");
if (DEMO) document.body.classList.add("web-demo");

// ════ Save ════════════════════════════════════════════════════════
// Everything lives in one versioned entry, so the app shell has one thing to
// read and back up. Bests and saved games carry the rules version, so results
// from older rules are never mixed with new ones.
const SAVE_KEY = FEEL_PROFILE ? `sp_snackdrop_feel_v1_${FEEL_PROFILE}` : "sp_snackdrop_v1";
function blankSave() { return { v: 1, container: "pantry", mode: FEEL_PROFILE ? "classic" : "arcade", startTool: "swap", bests: {}, daily: {}, biggest: 0, mute: false, faces: true, resume: null, counters: { games: 0, finished: 0, days: [], first: "" } }; }
function loadSave() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === 1) return Object.assign(blankSave(), d); } catch (e) { /* fall through */ }
  if (FEEL_PROFILE) return blankSave();
  // First run on this version: bring over the prototype's separate keys.
  const d = blankSave(), old = (k) => { try { const v = localStorage.getItem("sp_snackdrop_" + k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  if (old("best")) d.bests["pantry:classic"] = { score: old("best"), rules: 1 };
  d.biggest = old("biggest") || 0; d.mute = !!old("mute");
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const m = /^sp_snackdrop_daily_(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i));
      if (m) d.daily[m[1]] = { best: old("daily_" + m[1]) || 0, first: old("daily_" + m[1]) || 0, rules: 1 };
    }
  } catch (e) { /* private mode */ }
  return d;
}
const save = loadSave();
if (save.resume?.mode === "daily") {
  save.dailyResume ??= save.resume;
  save.resume = null;
}
if (NATIVE) save.tips ??= { off: false, dropped: Boolean(save.resume?.snap?.drops || save.counters.finished), merged: Boolean(save.resume?.snap?.merges || save.counters.finished), tools: [] };
function writeSave() {
  // Keep the daily history short.
  const days = Object.keys(save.daily).sort();
  while (days.length > 60) delete save.daily[days.shift()];
  persistSave();
}
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode or full */ }
}
// Preserve the published four-container schedule until the Daily rules change.
const BOXES = SD.CONTAINERS, ORDER = DEMO ? ["pantry"] : SD.CONTAINER_ORDER;
const CHRISTMAS_BOXES = SD.CHRISTMAS_CONTAINERS;
const DAILY_ORDER = ["pantry", "toybox", "icecooler", "market"];
if (!ORDER.includes(save.container)) save.container = "pantry";
function dailyContainer(key = dayKey()) {
  const [y, m, d] = key.split("-").map(Number);
  return DAILY_ORDER[Math.floor(Date.UTC(y, m - 1, d) / 86400000) % DAILY_ORDER.length];
}
function containerFor(m) { return m === "rush" ? "pantry" : m === "daily" ? dailyContainer() : save.container; }
function rushSave() {
  if (!save.rush || typeof save.rush !== "object" || Array.isArray(save.rush)) save.rush = {};
  return save.rush;
}
const GUIDE_BONUS = 10;
const arcadeBoardRules = (guideOff) => guideOff ? SD.RULES_VERSION + "-guide-off" : SD.RULES_VERSION;
const guideBestKey = crate => crate + ":arcade:guide-off";
function guideBest(crate) {
  const entry = save.bests[guideBestKey(crate)];
  return entry?.rules === SD.RULES_VERSION ? entry.score : 0;
}
function proBestKey(c) { return c + ":pro:" + SD.PRO_VERSION; }
function legacyProBest(c) { return save.bests[c + ":pro"]?.score ?? 0; }
function bestOf(m, c = containerFor(m)) {
  if (m === "rush") return save.rush?.best?.rules === SD.RUSH_VERSION ? save.rush.best.score : 0;
  if (m === "christmas") return christmasSave()?.results?.[c]?.best ?? 0;
  if (m === "daily") { const d = save.daily[dayKey()]; return d && d.rules === SD.RULES_VERSION ? d.best : 0; }
  const b = save.bests[m === "pro" ? proBestKey(c) : c + ":" + m];
  return b && b.rules === SD.RULES_VERSION ? b.score : 0;
}
// A best from older rules is kept and shown as such, never mixed with new ones.
function oldBest(m, c) { const b = save.bests[c + ":" + m]; return b && b.rules !== SD.RULES_VERSION ? b.score : 0; }
function bestLabel(m, c) { const b = bestOf(m, c), o = m === "pro" ? legacyProBest(c) : oldBest(m, c); return b ? "best " + b : o ? "best " + o + (m === "pro" ? " (Legacy Pro)" : " (old rules)") : "no best yet"; }
// Pro opens in a container once you score this much in Classic there (PLAN 4b).
const PRO_GATE = 2500;
function proOpen(c) { return DEV || Math.max(bestOf("classic", c), oldBest("classic", c)) >= PRO_GATE; }
if (!(DEMO ? ["classic", "arcade"] : ["classic", "arcade", "pro"]).includes(save.mode)) save.mode = "arcade";
if (!SD.TOOLS[save.startTool]) save.startTool = "swap";

// Local calendar day, not UTC, so the Daily Drop changes at the player's midnight.
function dayKey(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function christmasSave(create = false) {
  if (!create) return save.events?.[CHRISTMAS_EVENT.id];
  save.events ??= {};
  return save.events[CHRISTMAS_EVENT.id] ??= { results: {}, resume: null, biggest: 0 };
}

function christmasAvailable() { return (NATIVE || DEV) && christmasOpen(dayKey()); }

function snackAppearance(i) {
  const tier = SD.TIERS[i];
  return (mode === "christmas" && christmasSnack(tier)) || tier;
}

let runDay, dailyPractice;
function dailyResult(day = dayKey()) {
  const result = save.daily[day];
  return result?.rules === SD.RULES_VERSION ? result : null;
}

// ════ Sound ═══════════════════════════════════════════════════════
// C major pentatonic, two octaves up from G4.
const CHAIN_NOTES = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319];
// Authored sounds (assets/audio/sfx/*.ogg) play when present; otherwise the
// synthesised tones below stand in.
const buffers = {};
function sample(name, rate = 1, vol = 1) {
  if (sound.muted || !sound.ctx) return false;
  const b = buffers[name];
  if (b === undefined) {
    const data = soundData(name);
    if (!data) return false;
    buffers[name] = null;
    sound.ctx.decodeAudioData(data.slice(0)).then((d) => { buffers[name] = d; }, () => { buffers[name] = false; });
    return false;
  }
  if (!b) return false;
  const src = sound.ctx.createBufferSource(), g = sound.ctx.createGain();
  src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
  src.connect(g).connect(sound.ctx.destination); src.start();
  return true;
}
const sound = {
  ctx: null, muted: save.mute, lastContact: -Infinity,
  wake() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); } if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); },
  tone(freq, dur, type = "sine", vol = 0.18, slide = 0) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  drop(tier) {
    if (!sample(SD.TIERS[tier].shape === "circle" ? "sfx/drop_soft" : "sfx/drop_clack", 1.15, 0.45)) {
      this.tone(285, 0.06, "triangle", 0.045, 0.68);
    }
  },
  contact(speed) {
    if (this.muted || this.ctx?.state !== "running" || this.ctx.currentTime - this.lastContact < 0.09) return;
    this.lastContact = this.ctx.currentTime;
    this.tone(127, 0.075, "sine", 0.035 + 0.045 * Math.min(1, speed / 18), 0.53);
  },
  merge(tier, chain) {
    if (!sample(tier >= 6 ? "sfx/merge_big" : "sfx/merge_small", Math.pow(1.06, tier))) {
      const f = 330 * Math.pow(1.122, tier); this.tone(f, 0.18, "sine", 0.2, 1.5); this.tone(f * 1.5, 0.12, "triangle", 0.08, 1.2);
    }
    // Each chain step plays the next note of a scale, so a long chain sounds like a little tune.
    if (chain >= 2) { const n = CHAIN_NOTES[Math.min(chain - 2, CHAIN_NOTES.length - 1)]; setTimeout(() => this.tone(n, 0.22, "triangle", 0.13), 40); }
  },
  packed() {
    if (sample("sfx/hamper_fanfare")) return; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, "triangle", 0.16), i * 90)); },
  tool(kind) {
    if (sample("sfx/tool_" + kind)) return;
    if (kind === "get") [784, 988].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, "triangle", 0.1), i * 70));
    else if (kind === "levelup") [523, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, "sine", 0.13), i * 60));
    else if (kind === "spatula") this.tone(440, 0.2, "triangle", 0.12, 1.8);
    else this.tone(660, 0.12, "triangle", 0.1, 0.7);
  },
  shake(kind, lead) {
    if (sample("sfx/shake_" + kind)) return;
    if (kind === "rumble") for (let i = 0; i < 6; i++) setTimeout(() => this.tone(70 + (i % 2) * 15, 0.08, "sawtooth", 0.06), i * 80);
    else if (kind === "bump") setTimeout(() => { this.tone(90, 0.25, "sine", 0.3, 0.5); this.tone(240, 0.12, "triangle", 0.08, 0.6); }, (lead || 0) * 1000);
    else for (let i = 0; i < 12; i++) setTimeout(() => this.tone(45 + (i * 7) % 30, 0.14, "sawtooth", 0.08), i * 100);
  },
  fever() { if (!sample("sfx/fever_start")) [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, "triangle", 0.12), i * 55)); },
  feverEnd() { if (!sample("sfx/fever_end")) this.tone(880, 0.35, "sine", 0.08, 0.5); },
  over() {
    if (sample("sfx/game_over")) return; [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, "sine", 0.16), i * 160)); }
};

// ════ State ═══════════════════════════════════════════════════════
const view = new Renderer($("view"), { strongerGuides: NATIVE, hudPreview: NATIVE });
view.faces.enabled = save.faces !== false;
let game = null, mode = "classic", paused = true, acc = 0, last = performance.now();
let aimX = 0, botRand = SD.rng(99), overShown = false;
// Slow motion and hit-stop only change how many fixed physics steps run per
// frame, never the step itself, so the game plays out the same either way.
let steps = 0, dropLog = [], dirty = false, realGame = false;  // realGame: not the demo crate behind the menu  // physics steps this game and the drops made, for the save and bug reports
let timeScale = 1, hitStop = 0, slowFor = 0, overAt = 0, cardUrl = "", cardBlob = null;
let rushPreview = null, pendingRush = false, rushResult = null, runResult = null;
let runId = "";
let scoresState = null;
let initialsTarget = null;
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;


function buildLadder() {
  const ol = $("ladder");
  ol.innerHTML = SD.TIERS.map((_, i) => {
    const art = snackAppearance(i);
    return `<li style="--c:${art.color || TIER_COLORS[i]}" title="${art.name}"></li>`;
  }).join("");
  applyLadderIcons();
}
function updateLadder(newTier) {
  const progress = mode === "christmas" ? christmasSave(true) : save;
  if (NATIVE && mode !== "order" && game.drops && game.best > progress.biggest) progress.biggest = game.best;
  const nextMilestone = progress.biggest + 1;
  [...$("ladder").children].forEach((li, i) => {
    li.classList.toggle("got", i <= game.best);
    li.classList.toggle("new", i === newTier);
    if (NATIVE) li.classList.toggle("milestone-tier", i === nextMilestone);
  });
  if (NATIVE) $("milestone").textContent = nextMilestone < SD.TIERS.length
    ? "Next milestone · " + snackAppearance(nextMilestone).name : "Top snack reached";
  if (newTier != null) setTimeout(() => $("ladder").children[newTier] && $("ladder").children[newTier].classList.remove("new"), 400);
}

function updatePreview() {
  if (!NATIVE && mode !== "pro" && mode !== "order" && $("next-preview").hidden) return;
  const count = !realGame || game.status !== "playing" || game.rules.hideNext ? 0
    : mode === "order" ? (activeOrder.maxDrops ? Number(game.drops + 1 < activeOrder.maxDrops) : 1)
    : mode === "pro" ? game.proSetup?.previews ?? 0 : NATIVE ? mode === "daily" ? 1 : 3 : 0;
  $("next-preview").hidden = !count;
  const row = $("next-snacks");
  row.innerHTML = game.peekUpcoming(count).map((id) => {
    const { name, id: snack } = snackAppearance(id);
    return `<li>${artIcon("snack_" + snack, `<span>${name}</span>`, name)}</li>`;
  }).join("");
  applyIcons(row);
}

let toastTimer = 0;
function toast(text) {
  const t = $("toast"); t.textContent = text; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 1200);
}

function start(m, resume, christmasBox, runOptions) {
  if (m === "rush" && !RUSH_ENABLED) return;
  if (DEMO && !(m === "order" ? runOptions?.order : ["classic", "arcade"].includes(m) &&
      (resume?.snap.container ?? runOptions?.container ?? "pantry") === "pantry")) return home();
  if (m === "christmas" && !resume && (!christmasAvailable() || !CHRISTMAS_BOXES.includes(christmasBox))) {
    return christmasSheet();
  }
  const appearanceChanged = (m === "christmas") !== (mode === "christmas");
  clearTimeout(lessonTimer); lesson = ""; pendingLessons.clear();
  showFirstMergeGoal = !resume && (m === "classic" || m === "arcade");
  clearRunInput();
  activeOrder = m === "order" ? runOptions.order : null;
  $("hud").classList.toggle("ticket-hud", !!activeOrder);
  tray.classList.remove("full-tray");
  rushPreview = null; pendingRush = false; rushResult = runResult = null;
  mode = m; realGame = true;
  runDay = resume?.day || dayKey();
  dailyPractice = m === "daily" && (resume?.dailyPractice ?? Boolean(dailyResult(runDay)));
  if (resume) {
    game = SD.createGame({ seed: resume.snap.seed, mode: m, container: resume.snap.container || "pantry", restore: resume.snap, order: activeOrder, feel: FEEL_TRIAL });
    steps = resume.steps; dropLog = resume.log.slice();
  } else {
    const container = m === "christmas" ? christmasBox : m === "daily" ? dailyContainer(runDay) : runOptions?.container ?? containerFor(m);
    const trialSeed = FEEL_PROFILE && m === "classic" && container === "pantry" ? 410 : null;
    const seed = m === "daily" ? SD.hash("snackdrop-" + runDay) : activeOrder?.seed ?? trialSeed ?? ((Math.random() * 2 ** 31) | 0);
    game = SD.createGame({ seed, mode: m, container, startTool: save.startTool, proSetup: runOptions?.setup, guideOff: runOptions?.guideOff ?? save.guideOff, order: activeOrder, feel: FEEL_TRIAL });
    steps = 0; dropLog = [];
    if (!BOT && m !== "rush" && m !== "order") {
      const c = save.counters, d = dayKey();
      c.games++; if (!c.first) c.first = d;
      if (!c.days.includes(d)) { c.days.push(d); if (c.days.length > 90) c.days.shift(); }
    }
  }
  runId = resume?.runId ?? (resume ? `legacy-${m}-${runDay}-${game.container}-${game.seed}` :
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
  if (!NATIVE && !resume && m !== "rush" && m !== "christmas" && m !== "order") { save[resumeSlot(m)] = null; writeSave(); }
  view.reset(game);
  view.hudPreview = NATIVE || m === "pro" || m === "order";
  view.setContainer(game.container);
  aimX = (NATIVE || m === "rush" || m === "order") && resume ? game.aim : 0; acc = 0; overShown = false; paused = false;
  dirty = false;
  timeScale = 1; hitStop = 0; slowFor = 0; overAt = 0;
  feverEl.classList.remove("on"); $("score").classList.remove("hot");
  $("hud").classList.toggle("no-next", !!game.rules.hideNext);
  disarm(); pendingTool = null; game.events.length = 0; updateTray();
  chainEl.classList.remove("on");
  for (const cue of [...popPool, ...contactPool]) cue.classList.remove("go");
  $("hud").hidden = false; $("ladder").hidden = false;
  $("milestone").hidden = !NATIVE || m === "order";
  $("score").textContent = String(game.score);
  $("bestline").textContent = m === "daily"
    ? dailyPractice ? "Practice best " + (dailyResult(runDay)?.best ?? 0) : "First finish counts"
    : (m === "rush" ? "Rush best " : m === "daily" ? "Today's best " : "Best ") +
      (game.guideOff ? guideBest(game.container) : m === "pro" && !game.proSetup ? legacyProBest(game.container) : bestOf(m, game.container));
  if (activeOrder) updateOrderHud();
  if (appearanceChanged) buildLadder();
  updateLadder();
  updatePreview();
  closeSheet();
  updateTip();
  if (m === "rush" || ((NATIVE || m === "christmas" || m === "pro" || m === "daily" || m === "order") && !resume)) saveGame();
  renderRush();
  sound.wake();
}

// The game in progress, saved after every drop and when the page is hidden,
// so closing the tab or the app picks up where it left off.
function resumeSlot(m) { return m === "daily" ? "dailyResume" : "resume"; }
function resumeOwner(m, create = false) { return m === "christmas" ? christmasSave(create) : save; }
function saveGame() {
  if (BOT || !realGame || !game || game.status !== "playing") return;
  if (mode === "order") {
    if (activeOrder.tool) { dirty = false; return; }
    orderProgress(true).runs[activeOrder.id] = { revision: 1, steps, log: dropLog.slice(-512), snap: game.snapshot() };
    persistSave();
  } else if (mode === "rush") {
    rushSave().resume = { mode, steps, log: dropLog, snap: game.snapshot() };
    persistSave();
  } else {
    // A shake has moving fixtures the snapshot cannot restore. Keep the last
    // stable checkpoint until the guard ends, then save the settled result.
    if ((!NATIVE && mode !== "christmas" && mode !== "pro" && mode !== "daily" && !game.drops) || game.shake || game.guard > 0) return;
    const record = { mode, day: mode === "daily" || mode === "christmas" ? runDay : dayKey(),
      runId, steps, log: dropLog.slice(), snap: game.snapshot() };
    if (mode === "daily") record.dailyPractice = dailyPractice;
    if (mode === "christmas") record.eventId = CHRISTMAS_EVENT.id;
    resumeOwner(mode, true)[resumeSlot(mode)] = record;
    writeSave();
  }
  dirty = false;
}
function checkpoint(m) {
  const r = resumeOwner(m)?.[resumeSlot(m)];
  if (!r || !r.snap || r.snap.rules !== SD.RULES_VERSION) return null;
  if (r.mode === "pro" && r.snap.proVersion !== undefined &&
      (r.snap.proVersion !== SD.PRO_VERSION || !SD.validProSetup(r.snap.proSetup))) return null;
  if (m === "christmas" && (r.eventId !== CHRISTMAS_EVENT.id || r.mode !== m || r.snap.mode !== m ||
      !CHRISTMAS_BOXES.includes(r.snap.container) || !Array.isArray(r.log))) return null;
  return r;
}
function savedGame(m) {
  const r = checkpoint(m);
  if (DEMO && r && (!["classic", "arcade"].includes(r.mode) || (r.snap.container || "pantry") !== "pantry")) return null;
  return r;
}
function savedRush() {
  const r = RUSH_ENABLED && save.rush?.resume;
  return r?.mode === "rush" && r.snap?.mode === "rush" && r.snap.rules === SD.RUSH_VERSION &&
    r.snap.rush && Array.isArray(r.log) ? r : null;
}

let activeOrder = null;
const DONUT_TIER = SD.TIERS.findIndex((tier) => tier.id === "donut");
function orderProgress(create = false) {
  const progress = save.orders;
  if (progress?.version === ORDERS_VERSION &&
      progress.completed && typeof progress.completed === "object" && !Array.isArray(progress.completed) &&
      progress.runs && typeof progress.runs === "object" && !Array.isArray(progress.runs)) return progress;
  if (create) return save.orders = { version: ORDERS_VERSION, completed: {}, runs: {} };
  return null;
}

function savedOrder(order) {
  const record = orderProgress()?.runs[order.id], snap = record?.snap;
  if ((record?.revision ?? 1) === 1 && snap?.mode === "order" && snap.rules === SD.RULES_VERSION && snap.seed === order.seed &&
      snap.container === order.container && Number.isSafeInteger(record.steps) && record.steps >= 0 &&
      Array.isArray(record.log) && record.log.length <= 512 &&
      record.log.every(row => Array.isArray(row) && row.length === 2 && row.every(Number.isFinite)) &&
      Number.isSafeInteger(snap.drops) && snap.drops >= 0 && snap.drops <= (order.maxDrops ?? 100000) &&
      [snap.time,snap.lastMerge,snap.lastDrop,snap.rand,snap.nextId,snap.aim,snap.wait,snap.chain,snap.maxChain].every(Number.isFinite) &&
      SD.TIERS[snap.current] && SD.TIERS[snap.next] && Array.isArray(snap.tray) && !snap.tray.length &&
      (!snap.ticket || typeof snap.ticket === "object" && Object.values(snap.ticket).every(v => typeof v === "boolean")) &&
      Array.isArray(snap.made) && snap.made.length === SD.TIERS.length && snap.made.every(Number.isSafeInteger) && Array.isArray(snap.snacks) && snap.snacks.length < 256 &&
      snap.snacks.every((snack) => Array.isArray(snack) && snack.length === 11 &&
        Number.isInteger(snack[1]) && SD.TIERS[snack[1]] && snack.every(Number.isFinite))) return record;
  return null;
}

function bestOrder(order) {
  const drops = orderProgress()?.completed[order.id]?.drops;
  return Number.isInteger(drops) && drops > 0 ? drops : null;
}

let orderScroll = 0;
function shopStats() {
  const completed = orderProgress()?.completed ?? {};
  const cleared = ORDERS.filter(o => bestOrder(o));
  const stars = cleared.filter(o => completed[o.id].gold === true || goldEarned(o, bestOrder(o)));
  const available = ORDERS.filter(o => unlocked(o, completed));
  const next = available.find(savedOrder) ?? available.find(o => !bestOrder(o));
  return { cleared, stars, next };
}

function startOrder(id, fresh = false) {
  const order = ORDERS.find(o => o.id === id);
  if (!order || !unlocked(order, orderProgress()?.completed ?? {})) return;
  if (ordersPickerOpen()) orderScroll = $("sheet").scrollTop;
  start("order", fresh ? null : savedOrder(order), null, { order, container: order.container });
}

function ordersPickerOpen() {
  return $("veil").classList.contains("on") && Boolean($("sheet").querySelector(".orders-picker"));
}

function orderLabel() {
  const { cleared, next } = shopStats();
  return next ? (savedOrder(next) ? "Continue" : "Next") + " · " + next.title : cleared.length + (DEMO ? " stamps · Demo complete" : " stamps · Shop complete");
}

function ordersSheet() {
  paused = true;
  const { cleared, stars, next } = shopStats();
  const progress = orderProgress(true);
  const count = cleared.length;
  const biggest = Number.isInteger(save.biggest) && SD.TIERS[save.biggest] ? save.biggest : 0;
  const fitted = count === ORDERS.length;
  const selected = Number.isInteger(progress.display) && progress.display >= 0 && progress.display <= biggest ? progress.display : 0;
  const item = SD.TIERS[selected];
  const trim = stars.length >= 3 && progress.trim === "berry" ? "berry" : "mint";
  const milestone = DEMO ? (fitted ? "Demo complete" : "Three Orders to try") : fitted ? "Window complete" : count >= 4 ? "6 stamps · Display case" : count ? "4 stamps · Light the sign" : "First stamp · Pin a receipt";
  openSheet(`
    <h2 id="sheet-title">Orders</h2>
    <div class="stack orders-picker">
      <section class="shop-case ${trim} ${count >= 4 ? "lit" : ""} ${stars.length === ORDERS.length ? "gilded" : ""}">
        <strong>Corner Snack Shop</strong>
        <div class="shop-keeper">
          <span data-art="art/menu/nell-nougat.webp" aria-hidden="true"></span>
          <div><b>Nell Hobbs</b><br>“I stack by eye. Who needs a ladder?”</div>
        </div>
        <div class="stamp-rail" aria-hidden="true">${ORDERS.map(o => `<i class="${cleared.includes(o) ? "ink" : ""}">${stars.includes(o) ? "★" : cleared.includes(o) ? "✓" : "·"}</i>`).join("")}</div>
        <b>${count}/${ORDERS.length} stamps · ${stars.length} gold</b>
        <small>${milestone}</small>
        ${save.packedHamper ? "<small>★ Golden Hamper pair packed in Classic</small>" : ""}
        ${fitted ? `<div class="showcase">
          <button data-display="-1" aria-label="Previous snack">‹</button>
          <div>${artIcon("snack_" + item.id, "●")}<b>${item.name}</b></div>
          <button data-display="1" aria-label="Next snack">›</button>
        </div><small>${selected ? "Two " + SD.TIERS[selected-1].name + " → " + item.name : "Starter snack"} · ${item.shape === "circle" ? "Rolls into gaps" : item.shape === "box" ? "Build a steady base" : "Tips on a slope"}</small>
        <small>${biggest < SD.TOP ? "Discover more in Classic or Arcade" : "All snacks discovered"}</small>` : ""}
        ${stars.length >= 3 ? `<button class="chip" data-trim="${trim === "mint" ? "berry" : "mint"}">Switch to ${trim === "mint" ? "berry" : "mint"} trim</button>` : "<small>3 gold · Choose a trim</small>"}
      </section>
      <div class="ticket-actions"><button class="btn" data-act="home">Menu</button>
        <button class="btn" data-act="practice">Try tools</button></div>
      ${ORDERS.map((order,index) => {
        const ready = unlocked(order, progress.completed), best = bestOrder(order);
        const status = !ready ? "Finish " + order.requires.map(id => ORDERS.find(o => o.id === id).title).join(" or ")
          : savedOrder(order) ? "Continue saved Order" : best ? "Best · " + best + (best === 1 ? " drop" : " drops")
          : progress.runs[order.id] ? "Board updated · Restart" : BOXES[order.container].name;
        const gold = typeof order.gold === "number" ? order.gold + (order.gold === 1 ? " drop" : " drops") : order.gold;
        return `<button class="btn ticket${next === order ? " primary" : ""}" data-order="${order.id}"${ready ? "" : " disabled"}>
          <span>${stars.includes(order) ? "★" : best ? "✓" : index+1}</span>
          <b>${order.title}</b><small>${order.objective}</small><small>${status}${ready ? " · Gold · " + gold : ""}</small></button>`;
      }).join("")}
      ${appOffer("Keep going in the app with more Orders, moving machines and a train to load.")}
    </div>`);
  $("sheet").scrollTop = orderScroll;
}

function toolsSheet() {
  if (realGame) {
    saveGame();
    demo(containerFor(save.mode));
    $("hud").hidden = $("ladder").hidden = $("milestone").hidden = true;
  }
  openSheet(`<h2 id="sheet-title">Tool practice</h2>
    <p>Try a tool on a sample pile. Your runs stay saved.</p>
    <div class="stack lessons"><button class="btn" data-act="orders">Back to Orders</button>
    ${Object.entries(LESSONS).map(([id,copy]) => `<button class="btn" data-lesson="${id}">${toolGlyph(id)} ${SD.TOOLS[id].name}<small>${copy}</small></button>`).join("")}</div>`);
}

function finishLesson() {
  game.status = "over";
  overShown = true;
  clearRunInput();
  const tool = activeOrder.tool;
  openSheet(`<h2 id="sheet-title">${game.toolsUsed ? SD.TOOLS[tool].name + " used" : "Try again"}</h2>
    <p>${activeOrder.objective}</p>
    <div class="stack"><button class="btn primary" data-act="practice">Try another tool</button>
      <button class="btn" data-lesson="${tool}">Try again</button>
      <button class="btn" data-act="orders">Orders</button></div>`);
}

function updateOrderHud() {
  if (activeOrder.tool) {
    const name = SD.TOOLS[activeOrder.tool].name;
    if ($("score").textContent !== name) $("score").textContent = name;
    if ($("bestline").textContent !== "Practice") $("bestline").textContent = "Practice";
    return;
  }
  const o = activeOrder, state = game.ticket, left = o.maxDrops - game.drops;
  const count = o.maxDrops ? left + " left" : `${game.maxChain} / 3`;
  const goals = {
    donut: "Make a Donut", chain: "Best chain",
    counters: state.left ? "Right Wedge" : state.right ? "Left Wedge" : "Both Wedges",
    lunch: state.donut ? "Sandwich" : "Make a Donut",
    bank: "Corner Crumb", closing: game.maxChain >= 2 ? "Below green" : "Chain ×2",
  };
  const goal = left === 0 ? "Settling…" : goals[o.id];
  if ($("score").textContent !== count) $("score").textContent = count;
  if ($("bestline").textContent !== goal) $("bestline").textContent = goal;
}

function finishOrder(outcome) {
  const progress = orderProgress(true), id = activeOrder.id;
  delete progress.runs[id];
  const complete = outcome === "complete", best = bestOrder(activeOrder);
  const gold = goldEarned(activeOrder, game.drops, game.ticket.banked);
  if (complete) {
    progress.completed[id] = { drops: Math.min(game.drops, best ?? Infinity),
      gold: gold || progress.completed[id]?.gold === true || Boolean(best && goldEarned(activeOrder,best)) };
  }
  persistSave();
  game.status = "over";
  overShown = true;
  clearRunInput();
  updatePreview();
  if (!complete) sound.over();
  else sample("sfx/new_best", 1, 0.16);
  const { next, cleared, stars } = shopStats();
  const result = complete
    ? `${activeOrder.title} · ${game.drops} ${game.drops === 1 ? "drop" : "drops"}${best && game.drops < best ? " · New best" : ""}`
    : (outcome === "limit" ? "Out of drops. " : "Too long above the line. ") + activeOrder.hint;
  const reward = !best && ({1:"First receipt pinned!",4:"Shop sign lit!",6:"Display case unlocked!"})[cleared.length];
  openSheet(`
    <h2 id="sheet-title">${complete ? "Order complete" : "Try this Order again"}</h2>
    <p>${result}</p>
    ${complete ? `<div class="receipt"><b>${gold ? "★ Gold" : best ? "✓ Served" : "✓ Stamped"}</b> · ${cleared.length}/${ORDERS.length} stamps · ${stars.length} gold
      ${reward ? `<strong>${reward}</strong>` : ""}</div>` : ""}
    ${complete && !next ? appOffer("That’s the last demo Order. The next ones are waiting in the app.") : ""}
    <div class="stack">
      ${complete && next ? `<button class="btn primary" data-order="${next.id}">Next Order · ${next.title}</button>` : ""}
      ${complete && !next ? `<button class="btn${DEMO ? "" : " primary"}" data-act="orders" data-window>View shop window</button>` : ""}
      <button class="btn${complete ? "" : " primary"}" data-order-retry="${id}">Retry Order</button>
      ${complete && !next ? "" : '<button class="btn" data-act="orders">Orders</button>'}
      <button class="btn" data-act="home">Menu</button>
    </div>`);
}
// Dev only (?dev=1): the seed and every drop, which replays this exact game in dev/sim.js.
function gameCode() {
  return JSON.stringify({ rules: mode === "rush" ? SD.RUSH_VERSION : SD.RULES_VERSION, seed: game.seed, mode, container: game.container,
    ...(game.feel ? { feel: true } : {}), ...(game.proSetup ? { proVersion: SD.PRO_VERSION, proSetup: game.proSetup } : {}), steps, log: dropLog });
}

// ════ Sheets ══════════════════════════════════════════════════════
function openSheet(html, shop = false) {
  const sheet = $("sheet"), veil = $("veil");
  const scroll = shop && veil.classList.contains("on") && veil.classList.contains("shop") ? sheet.scrollTop : 0;
  veil.classList.toggle("shop", shop);
  sheet.innerHTML = html;
  veil.removeAttribute("inert");
  veil.classList.add("on");
  const start = sheet.querySelector("[data-sheet-start]");
  (start ?? sheet.querySelector(shop ? "#sheet-title" : "button"))?.focus({ preventScroll: shop || Boolean(start) });
  if (shop || start) sheet.scrollTop = scroll;
  applyIcons(sheet);
  if (NATIVE) $("coach").hidden = true;
}
function closeSheet() { $("veil").classList.remove("on"); if (NATIVE) $("veil").setAttribute("inert", ""); }

// The mode the Play button starts: the last one picked, if open in this container.
function playMode() { return save.mode === "pro" ? (proOpen(save.container) ? "pro" : "arcade") : save.mode; }

function christmasEntry() {
  if (DEMO) return "";
  if (christmasAvailable()) {
    return '<button class="btn christmas-entry" data-act="christmas">Christmas Stack<small>Free event · Two festive containers</small></button>';
  }
  return (NATIVE || DEV) && checkpoint("christmas")
    ? '<button class="btn christmas-entry" data-act="continue-christmas">Continue Christmas Stack<small>Finish your saved run</small></button>' : "";
}

function christmasSheet() {
  const checkpointRun = checkpoint("christmas");
  const open = christmasAvailable();
  if (!open && !checkpointRun) return home();
  const results = christmasSave()?.results;
  openSheet(`
    <h2 id="sheet-title" data-christmas-picker>Christmas Stack</h2>
    <p>${open ? "Choose a container and stack festive snacks in Arcade." : "The event has ended. You can finish your saved run."}</p>
    <div class="stack">
      ${checkpointRun ? `<button class="btn primary" data-act="continue-christmas">Continue<small>${BOXES[checkpointRun.snap.container].name} · ${checkpointRun.snap.score} points</small></button>` : ""}
      ${open ? CHRISTMAS_BOXES.map(id => `
        <button class="box christmas-box${checkpointRun?.snap.container === id ? " on" : ""}" data-go="christmas" data-christmas-box="${id}">
          <b>${artIcon("container_" + id)}${BOXES[id].name}</b>
          <small>${BOXES[id].blurb}</small>
          <small>${results?.[id] ? "Completed · Best " + results[id].best : "No best yet"}</small>
        </button>`).join("") : ""}
      <button class="btn" data-act="home">Main menu</button>
    </div>`);
}

function christmasPickerOpen() {
  return $("veil").classList.contains("on") && Boolean($("sheet").querySelector("[data-christmas-picker]"));
}

function shopHero(best) {
  const festive = christmasAvailable();
  const cookie = festive ? "christmas_cookie" : "cookie";
  const pile = ["pizza", "burger", festive ? "christmas_hamper" : "pie", "sandwich",
    festive ? "christmas_donut" : "donut", "cheese", festive ? "christmas_cracker" : "cracker", cookie];
  return `<header class="shop-hero">
    <span class="shop-scene" data-art="art/menu/storefront.webp" aria-hidden="true"></span>
    ${festive ? '<span class="shop-garland" data-art="art/menu/garland.webp" aria-hidden="true"></span>' : ""}
    <h1 id="sheet-title" tabindex="-1">Snack Stacker</h1>
    <div class="shop-intro">
      <p>Merge matching snacks. Keep the pile below the line.</p>
      <p class="shop-best">${artIcon("star_on")} ${best}</p>
    </div>
    <div class="shop-crate" aria-hidden="true">
      <span class="shop-crate-back" data-art="art/menu/pantry-display.webp"></span>
      <div class="shop-danger">Keep it below</div>
      <div class="shop-pile">${pile.map((snack) => artIcon("snack_" + snack)).join("")}</div>
      <span class="shop-drop">${artIcon("snack_" + cookie)}</span>
      <span class="shop-crate-label">Pantry Box</span>
    </div>
  </header>`;
}

function home(keepStarterOpen = false) {
  paused = true;
  scoresState = null;
  initialsTarget = null;
  const today = dailyResult(), resume = savedGame(), dailyRun = savedGame("daily");
  const rush = savedRush();
  renderRush();
  const daily = today ? (NATIVE ? `First score ${today.first} · best ${today.best}` : today.first === today.best ? "Today " + today.best : "First try " + today.first + " · best " + today.best) : "";
  const featured = dailyRun?.snap.container || dailyContainer();
  const trial = featured === "icecooler" || featured === "market"
    ? '<small class="daily-trial">Try this crate in Daily Drop</small>' : "";
  const dailyButton = `<button class="btn shop-daily" ${dailyRun ? 'data-act="continue-daily"' : 'data-go="daily"'}>
    <span class="shop-daily-stub">${artIcon("daily")}</span>
    <span><span class="shop-special" aria-hidden="true">Today’s special</span><strong>${dailyRun ? "Continue Daily Drop" : "Daily Drop"}</strong>
    <small>${dailyRun ? `${BOXES[featured].name} · ${dailyRun.snap.score} points` : daily ? BOXES[featured].name + " · " + daily : BOXES[featured].name + (NATIVE ? " · free daily challenge" : " · same snacks for everyone")}</small>${trial}</span>
  </button>`;
  const playLine = `${SD.MODES[playMode()].name} · ${BOXES[save.container].name}`;
  const starter = playMode() === "arcade" ? `<div class="start-tool" role="radiogroup" aria-label="Starting tool"><span>Start with</span>${SD.TOOL_ORDER.map((t) => `<button class="chip${t === save.startTool ? " on" : ""}" role="radio" aria-checked="${t === save.startTool}" data-start="${t}">${toolGlyph(t)} ${SD.TOOLS[t].name}</button>`).join("")}</div>` : "";
  const guideOff = save.guideOff === true;
  const guide = playMode() === "arcade" ? `<div class="aim-choice">
    <div class="start-tool" role="group" aria-label="Aim guide">
      <span>Aim guide</span>
      <button class="chip${!guideOff ? " on" : ""}" aria-pressed="${!guideOff}" data-guide="on">On</button>
      <button class="chip${guideOff ? " on" : ""}" aria-pressed="${guideOff}" data-guide="off">Off</button>
    </div>
    <small>Off hides the landing guides and adds 10% to your Arcade score.</small>
  </div>` : "";
  openSheet(`
    ${shopHero(bestLabel(playMode(), save.container))}
    <main class="shop-ticket">
      <div class="shop-heading">Order up</div>
      ${FEEL_PROFILE ? `<p>${FEEL_TRIAL ? "Tuned physics" : "Current physics"} · Classic in Pantry Box · separate saves</p>` : ""}
      <div class="stack">
      ${resume ? `<button class="btn shop-play" data-act="continue"><span class="shop-play-icon">${artIcon("play")}</span>
        <span><strong>Continue</strong><small>${SD.MODES[resume.mode].name} · ${BOXES[resume.snap.container || "pantry"].name} · ${resume.snap.score} points</small></span>
        <span class="shop-arrow" aria-hidden="true">›</span>
      </button>
      <button class="btn" data-go="${playMode()}">New game<small>${playLine}</small></button>` : `<button class="btn shop-play" data-go="${playMode()}"><span class="shop-play-icon">${artIcon("play")}</span>
        <span><strong>Play</strong><small>${playLine}</small></span>
        <span class="shop-arrow" aria-hidden="true">›</span>
      </button>`}
      ${DEMO ? "" : dailyButton}
      ${!DEMO && dailyRun && dailyRun.day !== dayKey() ? '<button class="btn" data-go="daily">Today’s Daily Drop</button>' : ""}
      <button class="btn" data-act="orders">Orders<small>${orderLabel()}</small></button>
      <button class="btn" data-act="scores">Scores</button>
      </div>
      <div class="shop-heading">Mode</div>
      <div class="modes" role="radiogroup" aria-label="Mode">${(DEMO ? ["classic", "arcade"] : ["classic", "arcade", "pro"]).map((m) => {
        const locked = m === "pro" && !proOpen(save.container);
        return `<button class="mode${m === playMode() ? " on" : ""}" role="radio" aria-checked="${m === playMode()}" data-mode="${m}"${locked ? " disabled" : ""}>${artIcon("mode_" + m)}<b>${SD.MODES[m].name}</b><small>${m === "classic" ? "Merge and chain" : m === "arcade" ? "With tools" : locked ? "Score " + PRO_GATE.toLocaleString("en-US") + " in Classic here to open" : "Choose recovery and previews"}</small></button>`;
      }).join("")}</div>
      ${NATIVE && starter ? `<details class="starter"${keepStarterOpen ? " open" : ""}><summary>${toolGlyph(save.startTool)}<span>Starting tool: ${SD.TOOLS[save.startTool].name}</span><span class="shop-change" aria-hidden="true">Change ›</span></summary>${starter}</details>` : starter}
      ${guide}
      ${DEMO ? appOffer("Play Daily Drop, more crates and more Orders in the app.") : `<div class="shop-heading">Pick a crate</div>
      <div class="boxes" role="radiogroup" aria-label="Container">${ORDER.map((id) => `<button class="box${id === save.container ? " on" : ""}" role="radio" aria-checked="${id === save.container}" data-box="${id}"><span class="shop-box-art">${artIcon("container_" + id)}</span><b>${BOXES[id].name}</b><small>${BOXES[id].blurb}</small>${BOXES[id].free ? "" : '<i>Full game</i>'}</button>`).join("")}</div>`}
      <div class="stack">
      ${christmasEntry()}
      ${RUSH_ENABLED ? `${rush ? `<button class="btn" data-act="continue-rush">Continue Rush<small>${rush.snap.score} points</small></button>` : ""}<button class="btn" data-go="rush">${rush ? "New Rush game" : "Play Rush"}<small>Rapid Drop · Pantry Box · Best ${bestOf("rush")}</small></button>` : ""}
    </div>
    <p class="how">Move to aim, let go to drop. Keyboard: ← → and Space.</p>
    ${DEMO ? '<p class="how"><a href="/play/">More games</a></p>' : ""}
    </main>`, true);
}

function leaveRun() {
  const fromChristmas = realGame && mode === "christmas";
  const fromOrder = realGame && mode === "order";
  saveGame();
  if (NATIVE || fromChristmas || fromOrder) {
    demo(containerFor(save.mode));
    $("hud").hidden = $("ladder").hidden = $("milestone").hidden = true;
  }
  if (fromChristmas) christmasSheet();
  else home();
}

function pauseSheet() {
  paused = true;
  clearRunInput();
  if (mode === "rush") { saveGame(); renderRush(); }
  else if (NATIVE || mode === "order") saveGame();
  openSheet(`
    <h2 id="sheet-title">Paused</h2>
    <p>${activeOrder ? activeOrder.objective : `Score ${game.score}`}</p>
    <div class="stack">
      <button class="btn primary" data-act="resume">Keep going</button>
      ${mode !== "order" && (mode !== "christmas" || christmasAvailable())
        ? `<button class="btn" data-go="${mode}" data-from-pause>Start again</button>` : ""}
      <button class="btn" data-act="faces" aria-pressed="${view.faces.enabled}">Snack faces</button>
      ${NATIVE ? `<button class="btn" data-act="tips" aria-pressed="${!save.tips.off}">Play tips</button>` : ""}
      ${activeOrder ? '<button class="btn" data-act="orders">Orders</button>' : ""}
      <button class="btn" data-act="home">Menu</button>
      ${DEV ? '<button class="btn" data-act="code">Copy game code</button>' : ""}
    </div>`);
}

let restartRequest = null;
function requestStart(m, fromPause, christmasBox, runOptions) {
  if (m === "pro" && !runOptions && !fromPause) return proSetupSheet();
  if (m === "pro" && fromPause && game.proSetup) runOptions = { container: game.container, setup: game.proSetup };
  if (m === "arcade" && fromPause) runOptions = { container: game.container, guideOff: game.guideOff };
  if (m === "christmas") {
    if (!christmasAvailable()) return fromPause ? pauseSheet() : leaveRun();
    christmasBox ??= game.container;
  }
  const previous = (NATIVE || m === "christmas" || m === "daily" || m === "pro") && m !== "rush" && checkpoint(m);
  if (!previous) return start(m, null, christmasBox, runOptions);
  restartRequest = { mode: m, fromPause, christmasBox, runOptions };
  openSheet(`
    <h2 id="sheet-title">Replace saved run?</h2>
    <p>${SD.MODES[previous.mode].name} · ${BOXES[previous.snap.container || "pantry"].name} · ${previous.snap.score} points</p>
    <div class="stack">
      <button class="btn primary" data-act="cancel-restart">Keep saved run</button>
      <button class="btn" data-act="confirm-restart">Start new run</button>
    </div>`);
}

const PRO_PRESETS = {
  'More time': { recovery: 5, previews: 3 },
  Standard: { recovery: 3, previews: 3 },
  Expert: { recovery: 1, previews: 0 },
};

function proSetupSheet() {
  const crate = containerFor("pro");
  if (!proOpen(crate) || (NATIVE && !window.SnackDropNative.fullGame)) return home();
  const setup = SD.proSetup(save.proSetup);
  const options = (key, values) => values.map(value => `<button class="chip${setup[key] === value ? " on" : ""}"
    role="radio" aria-checked="${setup[key] === value}" data-pro-setting="${key}" data-pro-value="${value}">
    ${key === "recovery" ? value + (value === 1 ? " second" : " seconds") : value}</button>`).join("");
  openSheet(`
    <h2 id="sheet-title">Pro difficulty</h2>
    <p>${BOXES[crate].name}</p>
    <div class="pro-setup">
      <div class="pro-options" aria-label="Quick picks">${Object.keys(PRO_PRESETS).map(name =>
        `<button class="chip" data-pro-preset="${name}">${name}</button>`).join("")}</div>
      <fieldset><legend>Recovery time</legend><div class="pro-options" role="radiogroup" aria-label="Recovery time">${options("recovery", [5, 3, 1])}</div></fieldset>
      <fieldset><legend>Next snacks shown</legend><div class="pro-options" role="radiogroup" aria-label="Next snacks shown">${options("previews", [3, 2, 1, 0])}</div></fieldset>
      <p role="status">Score bonus +${SD.proBonus(setup)}%</p>
    </div>
    <div class="stack">
      <button class="btn primary" data-act="start-configured-pro">Play Pro</button>
      <button class="btn" data-act="home">Back</button>
    </div>`);
}

function cancelRestart() {
  if (!restartRequest) return false;
  const { fromPause, mode, runOptions } = restartRequest;
  restartRequest = null;
  if (fromPause) pauseSheet();
  else if (mode === "christmas") christmasSheet();
  else if (mode === "pro" && runOptions && !realGame) proSetupSheet();
  else home();
  return true;
}

// The score card: a picture of the crate as it ended plus the numbers, made on
// a 2D canvas so it can be shared as an image.
function makeCard(isBest) {
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#f6e3c8"; x.fillRect(0, 0, W, H);
  // The crate at the normal camera, rendered this instant so the WebGL buffer
  // is still there to copy, cropped around the crate.
  view.release(); view.push.amount = 0;
  view.draw(game, 0, false);
  const src = view.renderer.domElement, sw = src.width, sh = src.height, r = src.getBoundingClientRect();
  const tl = view.toScreen(-SD.CRATE.half - 0.6, SD.CRATE.height + 0.6), br = view.toScreen(SD.CRATE.half + 0.6, -0.4);
  const sx0 = (tl.x - r.left) / r.width * sw, sy0 = (tl.y - r.top) / r.height * sh;
  const cw = (br.x - tl.x) / r.width * sw, ch = (br.y - tl.y) / r.height * sh;
  const box = { x: 90, y: 260, w: 900, h: 720 }, k = Math.min(box.w / cw, box.h / ch);
  const dw = cw * k, dh = ch * k;
  x.save(); roundRect(x, box.x, box.y, box.w, box.h, 40); x.clip();
  x.fillStyle = "#f3dcc0"; x.fillRect(box.x, box.y, box.w, box.h);
  x.drawImage(src, sx0, sy0, cw, ch, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
  x.restore();
  x.textAlign = "center"; x.fillStyle = "#3a2414";
  x.font = "700 64px Fraunces, Georgia, serif"; x.fillText("Snack Stacker", W / 2, 110);
  x.font = "700 34px 'DM Sans', system-ui, sans-serif"; x.fillStyle = "#7a5a40";
  const dailyLabel = mode === "daily" ? dailyPractice ? "Practice" : "Daily" :
    mode === "pro" && !game.proSetup ? "Legacy Pro" : SD.MODES[mode].name;
  x.fillText(dailyLabel + " · " + BOXES[game.container].name + " · " + (mode === "daily" || mode === "christmas" ? runDay : dayKey()), W / 2, 170, W - 100);
  if (isBest) { x.fillStyle = "#f7b73d"; roundRect(x, W / 2 - 150, 196, 300, 48, 24); x.fill(); x.fillStyle = "#33210a"; x.font = "800 28px 'DM Sans', system-ui, sans-serif"; x.fillText("New best!", W / 2, 230); }
  x.fillStyle = "#3a2414"; x.font = "700 150px Fraunces, Georgia, serif"; x.fillText(String(runResult?.score ?? game.score), W / 2, 1120);
  const stats = [["Best snack", snackAppearance(game.best).name], ["Longest chain", game.maxChain >= 2 ? "×" + game.maxChain : "—"], ["Fevers", String(game.fevers)], ["Drops", String(game.drops)]];
  stats.forEach(([label, value], i) => {
    const cx = [190, 450, 690, 900][i];
    x.font = "700 28px 'DM Sans', system-ui, sans-serif"; x.fillStyle = "#7a5a40"; x.fillText(label, cx, 1190);
    x.font = "800 40px 'DM Sans', system-ui, sans-serif"; x.fillStyle = "#3a2414"; x.fillText(value, cx, 1245, W / stats.length - 32);
  });
  x.fillStyle = TIER_COLORS[game.best]; x.beginPath(); x.arc(190 - x.measureText(stats[0][1]).width / 2 - 24, 1231, 13, 0, Math.PI * 2); x.fill();
  x.font = "600 26px 'DM Sans', system-ui, sans-serif"; x.fillStyle = "#7a5a40"; x.fillText("snackpackuniverse.com/play", W / 2, 1310);
  return c;
}
function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

function shareText() {
  return `Snack Stacker ${mode === "daily" ? (dailyPractice ? "Practice " : "Daily ") + runDay : mode === "pro" && !game.proSetup ? "Legacy Pro" : SD.MODES[mode].name} in the ${BOXES[game.container].name}: ${runResult?.score ?? game.score} points, made a ${snackAppearance(game.best).name}${game.maxChain >= 2 ? ", chain ×" + game.maxChain : ""}${game.fevers ? ", " + game.fevers + " Fever" + (game.fevers > 1 ? "s" : "") : ""}. https://www.snackpackuniverse.com/play/labs/snack-drop/`;
}

function recordRunScore(score, legacy) {
  if (legacy || (mode === "daily" && !dailyPractice)) return null;
  const group = mode === "daily" ? "daily" : "regular";
  const key = group === "daily" ? dailyKey(runDay, game.container, SD.RULES_VERSION) :
    regularKey(mode, game.container, mode === "pro" ? SD.PRO_VERSION : arcadeBoardRules(game.guideOff));
  const row = { id: runId, score, endedAt: Date.now(), initials: null };
  if (game.proSetup) row.pro = game.proSetup;
  const map = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
  save.scoreboards = map(save.scoreboards);
  const store = save.scoreboards[group] = map(save.scoreboards[group]);
  const qualified = recordScore(store, key, row);
  if (group === "daily") trimDaily(store);
  return qualified && store[key]?.includes(row) ? { group, key, row } : null;
}

function initialsForm(entry) {
  if (!entry || entry.row.initials !== null) return "";
  return `<form class="score-initials">
    <label>New score · Your initials <input name="initials" maxlength="3" autocomplete="off" autocapitalize="characters"></label>
    <div class="pro-options"><button class="btn" type="submit">Save initials</button>
      <button class="btn" type="button" data-act="skip-initials">Skip</button></div>
  </form>`;
}

const SCORE_MODES = DEMO ? ["classic", "arcade"] : ["classic", "arcade", "pro", "daily"];
function showScores(selectedMode = "classic", crate = save.container, date = dayKey(), back = home, prompt = null, guide = "on") {
  if (!SCORE_MODES.includes(selectedMode)) selectedMode = "classic";
  const crates = NATIVE && !window.SnackDropNative.fullGame ? ORDER.filter(id => BOXES[id].free) : ORDER;
  if (!crates.includes(crate)) crate = crates[0];
  const dates = recentDates([dayKey(), date, ...Object.keys(save.daily), ...Object.keys(save.scoreboards?.daily ?? {}).map(key => key.split(":")[0])]);
  const daily = selectedMode === "daily";
  const selectedDay = dates.includes(date) ? date : dates[0];
  const selectedCrate = daily ? dailyContainer(selectedDay) : crate;
  scoresState = { mode: selectedMode, crate, date: selectedDay, back, prompt, guide };
  initialsTarget = prompt;
  const key = daily ? dailyKey(selectedDay, selectedCrate, SD.RULES_VERSION) :
    regularKey(selectedMode, selectedCrate, selectedMode === "pro" ? SD.PRO_VERSION : arcadeBoardRules(selectedMode === "arcade" && guide === "off"));
  const rows = scoreRows(save.scoreboards?.[daily ? "daily" : "regular"], key);
  const options = (values, current, label) => values.map(value =>
    `<option value="${value}"${value === current ? " selected" : ""}>${label(value)}</option>`).join("");
  const score = value => value.toLocaleString("en-US");
  const first = dailyResult(selectedDay);
  const personal = selectedMode === "pro" ? legacyProBest(selectedCrate) :
    selectedMode === "arcade" && guide === "off" ? guideBest(selectedCrate) :
    Math.max(bestOf(selectedMode, selectedCrate), oldBest(selectedMode, selectedCrate));
  openSheet(`
    <h2 id="sheet-title" tabindex="-1" data-sheet-start>Scores</h2>
    <section class="score-ticket" aria-label="Lunch order scoreboard">
      <div class="score-filters">
        <label>Mode<select data-score-filter="mode">${options(SCORE_MODES, selectedMode, value => SD.MODES[value].name)}</select></label>
        ${selectedMode === "arcade" ? `<label>Aim guide<select data-score-filter="guide">${options(["on", "off"], guide, value => value === "off" ? "Off" : "On")}</select></label>` : ""}
        ${daily ? `<label>Day<select data-score-filter="date">${options(dates, selectedDay, value => value)}</select></label>` :
          `<label>Crate<span class="score-crate-picker">
            <span aria-hidden="true" class="score-crate-name">${BOXES[selectedCrate].name}</span>
            <select data-score-filter="crate">${options(crates, selectedCrate, value => BOXES[value].name)}</select>
          </span></label>`}
      </div>
      ${daily ? `<p>${BOXES[selectedCrate].name} · Daily ${first ? score(first.first) : "—"}</p><h3>Practice top five</h3>` :
        personal ? `<p>${selectedMode === "pro" ? "Legacy Pro best" : "Personal best"} ${score(personal)}</p>` : ""}
      <ol class="score-rows">
        ${Array.from({ length: 5 }, (_, i) => {
          const row = rows[i];
          const setup = row && SD.validProSetup(row.pro) ? `<small>${row.pro.recovery}s · ${row.pro.previews} next</small>` : "";
          return `<li><span aria-label="Rank ${i + 1}">${i + 1}</span><span>${cleanInitials(row?.initials) || "—"}${setup}</span><b>${row ? score(row.score) : "—"}</b></li>`;
        }).join("")}
      </ol>
      ${initialsForm(prompt)}
    </section>
    <button class="btn" data-act="scores-back">Back</button>`);
}

function closeScoreSheet() {
  // The native Back handler also uses this path for secondary menu sheets.
  if ($("veil").classList.contains("on") && $("sheet").querySelector(".lessons")) { ordersSheet(); return true; }
  if (ordersPickerOpen()) { home(); return true; }
  if (!scoresState) return false;
  const back = scoresState.back;
  scoresState = null;
  initialsTarget = null;
  back();
  return true;
}

function saveInitials(value) {
  if (!initialsTarget) return;
  initialsTarget.row.initials = cleanInitials(value);
  initialsTarget = null;
  writeSave();
  $("sheet").querySelector(".score-initials")?.remove();
  if (scoresState) {
    const { mode, crate, date, back, guide } = scoresState;
    showScores(mode, crate, date, back, null, guide);
  }
}

function finishRun() {
  const legacy = mode === "pro" && !game.proSetup;
  const prev = legacy ? legacyProBest(game.container) :
    game.guideOff ? guideBest(game.container) : mode === "daily" ? dailyResult(runDay)?.best ?? 0 : bestOf(mode, game.container);
  const base = game.score;
  const bonus = game.guideOff ? Math.floor(base * GUIDE_BONUS / 100) : SD.proResult(base, game.proSetup).bonus;
  const score = base + bonus;
  const isBest = score > prev && score > 0;
  if (mode === "christmas") {
    const event = christmasSave(true);
    event.results[game.container] = { best: Math.max(prev, game.score) };
    event.biggest = Math.max(event.biggest, game.best);
    event.resume = null;
    writeSave();
    return { prev, isBest, score, base, bonus };
  }
  if (mode === "daily") {
    // The first finished game of the day is the one that counts; replays are practice.
    const day = runDay;
    let d = dailyResult(day);
    if (!d) d = save.daily[day] = { best: game.score, first: game.score, rules: SD.RULES_VERSION };
    d.best = Math.max(d.best, game.score);
  } else if (isBest) {
    const key = game.guideOff ? guideBestKey(game.container) : game.proSetup ? proBestKey(game.container) : game.container + ":" + mode;
    save.bests[key] = { score, rules: SD.RULES_VERSION };
  }
  const entry = recordRunScore(score, legacy);
  if (game.best > save.biggest) save.biggest = game.best;
  save.counters.finished++; save[resumeSlot(mode)] = null; writeSave();
  return { prev, isBest, score, base, bonus, entry };
}

function resultStats({ base, bonus }) {
  const biggest = mode === "christmas" ? christmasSave()?.biggest ?? 0 : save.biggest;
  const next = biggest + 1;
  const milestone = next < SD.TIERS.length ? snackAppearance(next).name : "Top snack reached";
  const crate = game.container;
  const classicBest = mode === "classic" ? Math.max(bestOf("classic", crate), oldBest("classic", crate)) : PRO_GATE;
  const proTarget = !DEMO && classicBest < PRO_GATE
    ? `${classicBest.toLocaleString("en-US")} / ${PRO_GATE.toLocaleString("en-US")} for Pro in ${BOXES[crate].name}`
    : "";
  const fullGameRequired = proTarget && NATIVE && !window.SnackDropNative.fullGame;
  return `<dl class="result-stats">
    <div><dt>Best chain</dt><dd>${game.maxChain ? "×" + game.maxChain : "None"}</dd></div>
    <div><dt>Largest snack</dt><dd>${snackAppearance(game.best).name}</dd></div>
    <div><dt>Next milestone</dt><dd>${proTarget || milestone}${fullGameRequired ? '<small class="pro-requirement">Full Game required</small>' : ""}</dd></div>
    ${game.proSetup || game.guideOff ? `<div><dt>Base score</dt><dd>${base.toLocaleString("en-US")}</dd></div>
      <div><dt>${game.guideOff ? "Guide" : "Pro"} bonus (+${game.guideOff ? GUIDE_BONUS : SD.proBonus(game.proSetup)}%)</dt><dd>${bonus.toLocaleString("en-US")}</dd></div>` : ""}
  </dl>`;
}

function overSheet() {
  if (mode === "rush") {
    const { prev, isBest } = rushResult;
    openSheet(`
      <h2 id="sheet-title">${isBest ? "New Rush best!" : "Rush complete"}</h2>
      <p>${game.score} points · Best ${Math.max(prev, game.score)}</p>
      <p>${game.drops} manual drops · ${game.rush.drops} conveyor drops</p>
      <div class="stack">
        <button class="btn primary" data-go="rush">Play Rush again</button>
        <button class="btn" data-act="home">Menu</button>
      </div>`);
    return;
  }
  const { prev, isBest, score } = runResult ??= finishRun();
  initialsTarget = runResult.entry;
  view.release();
  const card = makeCard(isBest);
  if (cardUrl) URL.revokeObjectURL(cardUrl);
  cardUrl = ""; cardBlob = null;
  card.toBlob((b) => { cardBlob = b; if (b) { cardUrl = URL.createObjectURL(b); const img = $("card"); if (img) img.src = cardUrl; } }, "image/png");
  const retry = game.proSetup ? '<button class="btn primary" data-act="retry-configured-pro">Retry same settings</button>' : game.guideOff
    ? '<button class="btn primary" data-act="retry-guide-off">Play Guide Off again</button>'
    : mode !== "christmas" || christmasAvailable()
    ? `<button class="btn primary" data-go="${mode}" data-from-result>${mode === "daily" ? NATIVE ? runDay === dayKey() ? "Practise this drop" : "Play today's drop" : "Try today's again" : "Play again"}</button>` : "";
  const context = [BOXES[game.container].name];
  if (mode === "daily") context.unshift(runDay);
  else if (mode !== "christmas" && (mode !== "pro" || game.proSetup)) context.unshift(SD.MODES[mode].name);
  if (game.guideOff) context.push("Aim guide Off");
  if (game.proSetup) context.push(`${game.proSetup.recovery} s recovery · ${game.proSetup.previews} next snacks`);
  openSheet(`
    <header class="result-summary${mode === "daily" ? " daily-result" : ""}">
      <h2 id="sheet-title" tabindex="-1" data-sheet-start>${mode === "pro" && !game.proSetup ? "Legacy Pro" : mode === "christmas" ? "Christmas Stack complete" : mode === "daily" ? dailyPractice ? "Practice" : "Daily" : isBest ? "New best!" : "Crate's full"}</h2>
      <p class="result-score${isBest ? " result-score--best" : ""}">${score.toLocaleString("en-US")} points</p>
      ${mode === "daily" ? `<p>First score ${dailyResult(runDay).first} · Daily best ${dailyResult(runDay).best}</p>` : ""}
      <p>${context.join(" · ")}</p>
      <p class="how">A snack stayed above the line too long.</p>
    </header>
    ${retry ? `<div class="stack result-retry">${retry}</div>` : ""}
    ${(mode === "classic" || mode === "arcade") && shopStats().next ? `<button class="btn result-order" data-act="orders">Orders · ${orderLabel()}</button>` : ""}
    <div class="stack result-actions">
      ${SCORE_MODES.includes(mode) ? '<button class="btn" data-act="result-scores">Scores</button>' : ""}
      <button class="btn" data-act="home">${mode === "christmas" && christmasAvailable() ? "Christmas crates" : "Menu"}</button>
    </div>
    ${mode === "christmas" && CHRISTMAS_BOXES.every(id => christmasSave()?.results[id]) ? "<p>Both Christmas crates completed</p>" : ""}
    ${!SCORE_MODES.includes(mode) ? `<p>Personal best ${Math.max(prev, score).toLocaleString("en-US")}</p>` : ""}
    ${appOffer("More crates, a Daily Drop and trickier Orders are in the app.")}
    ${resultStats(runResult)}
    ${initialsForm(initialsTarget)}
    <img class="card" id="card" alt="Score card: ${score} points, best snack ${snackAppearance(game.best).name}">
    ${!NATIVE || typeof navigator.share === "function" ? '<div class="stack"><button class="btn" data-act="share">Share card</button></div>' : ""}
    ${NATIVE && mode === "daily" && runDay === dayKey() ? '<p class="how">A new Daily Drop starts tomorrow.</p>' : ""}`);
}

$("sheet").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  sound.wake();
  if (b.dataset.lesson) {
    const order = lessonFor(b.dataset.lesson);
    if (order) start("order", null, null, {order, container: order.container});
    return;
  }
  if (b.dataset.act === "practice") {
    if (ordersPickerOpen()) orderScroll = $("sheet").scrollTop;
    return toolsSheet();
  }
  if (b.dataset.display || b.dataset.trim) {
    const progress = orderProgress(true);
    orderScroll = $("sheet").scrollTop;
    const max = (save.biggest ?? 0) + 1;
    if (b.dataset.display) progress.display = ((progress.display || 0) + Number(b.dataset.display) + max) % max;
    if (b.dataset.trim) progress.trim = b.dataset.trim;
    persistSave();
    ordersSheet();
    $("sheet").querySelector(b.dataset.trim ? "[data-trim]" : `[data-display="${b.dataset.display}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (b.dataset.order) return startOrder(b.dataset.order);
  if (b.dataset.orderRetry) return startOrder(b.dataset.orderRetry, true);
  if (b.dataset.go) {
    const replayCrate = b.hasAttribute("data-from-result") && (mode === "classic" || mode === "arcade");
    const runOptions = replayCrate ? { container: game.container, guideOff: game.guideOff } : undefined;
    return requestStart(b.dataset.go, b.hasAttribute("data-from-pause"), b.dataset.christmasBox, runOptions);
  }
  if (b.dataset.guide) {
    save.guideOff = b.dataset.guide === "off";
    writeSave();
    home();
    $("sheet").querySelector(`[data-guide="${b.dataset.guide}"]`)?.focus();
    return;
  }
  if (b.dataset.start) { save.startTool = b.dataset.start; writeSave(); home(true); const f = $("sheet").querySelector(`[data-start="${save.startTool}"]`); if (f) f.focus(); return; }
  if (b.dataset.mode) { save.mode = b.dataset.mode; writeSave(); home(); const f = $("sheet").querySelector(`[data-mode="${save.mode}"]`); if (f) f.focus(); return; }
  if (b.dataset.box) { save.container = b.dataset.box; writeSave(); demo(save.container); home(); const f = $("sheet").querySelector(`[data-box="${save.container}"]`); if (f) f.focus(); return; }
  const act = b.dataset.act;
  if (act === "orders") {
    if (realGame) {
      saveGame();
      demo(containerFor(save.mode));
      $("hud").hidden = $("ladder").hidden = $("milestone").hidden = true;
    }
    if (b.classList.contains("result-order") || b.closest(".shop") || b.hasAttribute("data-window")) orderScroll = 0;
    return ordersSheet();
  }
  if (act === "cancel-restart") return cancelRestart();
  if (act === "confirm-restart" && restartRequest) {
    const { mode, fromPause, christmasBox, runOptions } = restartRequest;
    restartRequest = null;
    if (mode === "christmas" && !christmasAvailable()) return fromPause ? pauseSheet() : christmasSheet();
    return start(mode, null, christmasBox, runOptions);
  }
  if (act === "christmas") return christmasSheet();
  if (b.dataset.proPreset || b.dataset.proSetting) {
    const setup = b.dataset.proPreset ? PRO_PRESETS[b.dataset.proPreset] :
      { ...SD.proSetup(save.proSetup), [b.dataset.proSetting]: Number(b.dataset.proValue) };
    save.proSetup = SD.proSetup(setup);
    writeSave();
    proSetupSheet();
    const selector = b.dataset.proPreset ? `[data-pro-preset="${b.dataset.proPreset}"]` :
      `[data-pro-setting="${b.dataset.proSetting}"][data-pro-value="${b.dataset.proValue}"]`;
    $("sheet").querySelector(selector)?.focus();
    return;
  }
  if (act === "start-configured-pro") {
    return requestStart("pro", false, null, { container: containerFor("pro"), setup: SD.proSetup(save.proSetup) });
  }
  if (act === "retry-configured-pro" && game.proSetup) {
    return requestStart("pro", false, null, { container: game.container, setup: game.proSetup });
  }
  if (act === "continue-christmas") {
    const r = checkpoint("christmas");
    return r ? start("christmas", r) : christmasSheet();
  }
  if (act === "faces") {
    save.faces = view.faces.enabled = !view.faces.enabled;
    b.setAttribute("aria-pressed", String(save.faces));
    writeSave();
  }
  if (act === "tips") {
    save.tips.off = !save.tips.off;
    b.setAttribute("aria-pressed", String(!save.tips.off));
    writeSave();
  }
  if (act === "resume") { closeSheet(); paused = false; renderRush(); updateTip(); }
  if (act === "continue") { const r = savedGame(); if (r) start(r.mode, r); return; }
  if (act === "continue-daily") { const r = savedGame("daily"); if (r) start(r.mode, r); return; }
  if (act === "continue-rush") { const r = savedRush(); if (r) start("rush", r); return; }
  if (act === "code" && navigator.clipboard) navigator.clipboard.writeText(gameCode()).then(() => { b.textContent = "Copied"; });
  if (act === "scores") return showScores(playMode(), containerFor(playMode()));
  if (act === "retry-guide-off" && game.guideOff) {
    return requestStart("arcade", false, null, { container: game.container, guideOff: true });
  }
  if (act === "result-scores") return showScores(mode, game.container, runDay, overSheet, initialsTarget, game.guideOff ? "off" : "on");
  if (act === "scores-back") return closeScoreSheet();
  if (act === "skip-initials") return saveInitials("");
  if (act === "home") return leaveRun();
  if (act === "share") {
    const text = shareText();
    const file = cardBlob && typeof File === "function" ? new File([cardBlob], "snack-stacker-" + game.score + ".png", { type: "image/png" }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text }).catch(() => {});
    else if (navigator.share) navigator.share({ text }).catch(() => {});
    else {
      // Desktop: save the picture and copy the text.
      if (cardUrl) { const a = document.createElement("a"); a.href = cardUrl; a.download = "snack-stacker-" + game.score + ".png"; a.click(); }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { b.textContent = "Saved and copied"; });
    }
  }
});

$("sheet").addEventListener("submit", (event) => {
  if (!event.target.matches(".score-initials")) return;
  event.preventDefault();
  saveInitials(event.target.elements.initials.value);
});
$("sheet").addEventListener("change", (event) => {
  const key = event.target.dataset.scoreFilter;
  if (!scoresState || !key) return;
  const selected = { ...scoresState, [key]: event.target.value };
  showScores(selected.mode, selected.crate, selected.date, selected.back, selected.prompt, selected.guide);
  $("sheet").querySelector(`[data-score-filter="${key}"]`)?.focus();
});

$("pause").addEventListener("click", () => { if (game && game.status === "playing") pauseSheet(); });
function muteLabel() {
  const f = sound.muted ? "ui/sound_off.webp" : "ui/sound_on.webp";
  if (has(f)) $("mute").innerHTML = `<img src="${url(f)}" alt="">`; else $("mute").textContent = sound.muted ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", sound.muted ? "Sound off" : "Sound on"); }
$("mute").addEventListener("click", () => { sound.muted = !sound.muted; save.mute = sound.muted; writeSave(); muteLabel(); sound.wake(); });
muteLabel();

// ════ Input ═══════════════════════════════════════════════════════
// Tap and hold: the snack follows the finger (or mouse) for as long as it is
// held, and letting go drops it. A quick tap drops where you tapped. A press
// that starts on a button never drops a snack.
// Phones would otherwise turn a long press into a context menu (Android) or a
// callout and text selection (iOS), which cancels the touch mid-hold, so those
// are switched off and the pointer is captured for the whole press.
let pressing = false, armedPress = false, pendingDrop = null;
const canvas = $("view");
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if ((NATIVE && !e.isPrimary) || paused || game?.rush?.active || pendingRush) return;
  // With a tool armed, a press picks a snack and never drops one.
  if (armed) { armedPress = true; return; }
  pressing = true; aimX = view.worldX(e.clientX, e.clientY); sound.wake();
  updateTip();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
});
canvas.addEventListener("pointermove", (e) => { if (paused) return; if (pressing || e.pointerType === "mouse") aimX = view.worldX(e.clientX, e.clientY); });
canvas.addEventListener("pointerup", (e) => {
  if (NATIVE && !e.isPrimary) return;
  if (armedPress) { armedPress = false; if (!paused && armed) pickTarget(e.clientX, e.clientY); return; }
  if (paused || !pressing) return;
  pressing = false;
  if (game?.rush?.active || pendingRush) return;
  aimX = view.worldX(e.clientX, e.clientY);
  queueDrop();
  updateTip();
});
function queueDrop() {
  // Preserve the first release while the previous drop cools down.
  if (game?.status === "playing") pendingDrop ??= game.clampAim(aimX, game.current);
}
canvas.addEventListener("pointercancel", (e) => {
  if (NATIVE && !e.isPrimary) return;
  pressing = false; armedPress = false; updateTip();
});
const keys = {};
function clearRunInput() {
  pressing = armedPress = false;
  pendingDrop = null;
  pendingTool = null;
  for (const key of Object.keys(keys)) keys[key] = false;
  if (armed) disarm();
}
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && (closeScoreSheet() || cancelRestart())) return;
  if (e.key === "Escape" && rushPreview && !paused) { cancelRushPreview(); return; }
  if (e.key === "Escape" && armed) return disarm();
  if (e.key === "Escape" && game && game.status === "playing" && !paused) return pauseSheet();
  if (paused) return;
  if (NATIVE && e.target instanceof Element && e.target.closest("button")) return;
  keys[e.key] = true;
  if ((e.key === " " || e.key === "ArrowDown" || e.key === "Enter") && !armed) {
    if (game?.rush && (e.key === " " || e.key === "Enter") &&
      (e.target === $("rush-action") || e.target === $("rush-cancel"))) return;
    e.preventDefault();
    if (!game?.rush?.active && !pendingRush) queueDrop();
  }
});
window.addEventListener("keyup", (e) => { keys[e.key] = false; });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden || !realGame || !game || game.status !== "playing" || BOT) return;
  saveGame();
  if (!paused) pauseSheet();
});
window.addEventListener("pagehide", () => { if (game && game.status === "playing" && !paused) saveGame(); });

function renderRush() {
  const controls = $("rush-controls"), action = $("rush-action"), cancel = $("rush-cancel");
  const active = game?.rush?.active;
  controls.hidden = !(game?.rush && realGame && !paused && game.status === "playing");
  const slots = rushPreview || active?.slots;
  $("rush-rail").hidden = controls.hidden || !slots;
  if (controls.hidden) return;
  const { charges, queued } = game.rush;
  $("rush-count").textContent = `${charges}/${SD.RUSH.stock} charges · ${queued ? "Next burst queued"
    : active ? `Conveyor ${active.index}/${active.slots.length}`
    : charges ? "Earn a charge every 8 manual drops" : `${game.drops % SD.RUSH.earnEvery}/${SD.RUSH.earnEvery} manual drops to recharge`}`;
  action.disabled = pendingRush || !game.canRush();
  action.textContent = rushPreview ? (active ? "Queue burst" : "Start burst") : active ? "Preview next burst" : "Rapid Drop";
  cancel.hidden = !rushPreview;
  const lanes = $("rush-lanes");
  lanes.hidden = !slots;
  if (!slots) return;
  const labels = slots.map(({ lane, tier }, i) => ({ lane, tier, order: i + 1 })).sort((a, b) => a.lane - b.lane);
  const next = (order) => !rushPreview && order === active.index + 1 ? ' class="next"' : "";
  lanes.innerHTML = labels.map(({ tier, order }) => `<li${next(order)}>
    <b>${order}</b> ${SD.TIERS[tier].name}</li>`).join("");
  $("rush-rail").innerHTML = labels.map(({ order }) => `<span${next(order)}>${order}</span>`).join("");
}

function positionRushRail() {
  const rail = $("rush-rail");
  if (rail.hidden) return;
  const lanes = SD.RUSH.lanes, y = SD.CRATE.dropY + .82;
  const left = view.toScreen(lanes[0], y), right = view.toScreen(lanes.at(-1), y);
  rail.style.left = `${left.x - 11}px`;
  rail.style.top = `${(left.y + right.y) / 2 - 11}px`;
  rail.style.width = `${right.x - left.x + 22}px`;
}

function cancelRushPreview() { rushPreview = null; renderRush(); $("rush-action").focus(); }
$("rush-cancel").addEventListener("click", cancelRushPreview);
$("rush-action").addEventListener("click", () => {
  if (paused || pendingRush || !game?.canRush?.()) return;
  if (!rushPreview) rushPreview = game.rushPreview();
  else {
    rushPreview = null; pendingRush = true; pendingDrop = null; pressing = false;
    sound.wake();
  }
  renderRush();
});

// ════ Tools ═══════════════════════════════════════════════════════
// Arcade and Daily Drop (PLAN 9). Tap a tool to use it: Swap works straight
// away; Spatula and Level Up arm, the snacks they can act on get a ring, and
// the next tap on one of them uses the tool. Tap the tool again, or outside
// the crate, to cancel. While a tool is armed, nothing drops.
let armed = null, pendingTool = null;
const tray = $("tray"), hint = $("hint"), cancelTool = $("tool-cancel");
const coach = $("coach"), coachText = $("coach-text");
const TOOL_TIPS = {
  swap: "Tap Swap to trade the current snack for the next one.",
  spatula: "Tap Spatula to lift a snack out of the crate.",
  levelup: "Tap Level Up to make a snack one size bigger.",
  rumble: "Tap Rumble to shake the pile.",
  bump: "Tap Bump to nudge one side of the crate.",
  quake: "Tap Earthquake for a big shake."
};
let lesson = "", lessonTimer = 0;
let showFirstMergeGoal = false;
const pendingLessons = new Map();
function teach(stage, copy) {
  if (!NATIVE || BOT || mode === "order" || save.tips.off || save.tips[stage]) return;
  pendingLessons.set(stage, copy);
  updateTip();
}
function updateTip() {
  if (!NATIVE) return;
  let text = "";
  const tips = save.tips;
  if (!BOT && mode !== "order" && realGame && !paused && game.status === "playing" && !tips.off && !armed && !game.danger && !(game.chain >= 2 && game.time - game.lastMerge < 1.1)) {
    if (!tips.dropped) text = pressing ? "Let go to drop." : "Touch and drag to aim.";
    else if (lesson || pendingLessons.size) {
      if (!lesson) {
        const [stage, copy] = pendingLessons.entries().next().value;
        pendingLessons.delete(stage);
        save.tips[stage] = true;
        lesson = copy;
        lessonTimer = setTimeout(() => { lesson = ""; updateTip(); }, 2600);
        persistSave();
      }
      text = lesson;
    }
    else if (!tips.merged && showFirstMergeGoal) {
      text = "Drop matching snacks together. First goal: make a Donut.";
    } else if (tips.merged) {
      const tool = game.tray.find((id) => !tips.tools.includes(id));
      if (tool) text = TOOL_TIPS[tool];
    }
  }
  if (coachText.textContent !== text) coachText.textContent = text;
  coach.hidden = !text;
}
$("coach-dismiss").addEventListener("click", () => {
  if (!NATIVE) return;
  save.tips.off = true;
  writeSave();
  updateTip();
});
const GLYPH = {
  rumble: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="8" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3 9v6M21 9v6M1 11v2M23 11v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  bump: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="10" y="7" width="11" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2 13h6M5.5 10 8.5 13l-3 3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  quake: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2 20l4-3 3 3 3-3 3 3 3-3 4 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h12l-3-3M19 15H7l3 3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  spatula: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="9" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 11v1.5l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  levelup: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 17V8M8 11.5 12 7.5l4 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
function artIcon(id, fallback = "", name = "") {
  return `<span class="art-icon" data-art="ui/${id}.webp" ${name ? `data-name="${name}"` : 'aria-hidden="true"'}>${fallback}</span>`;
}
function toolGlyph(id) { return artIcon("tool_" + (id === "quake" ? "earthquake" : id), GLYPH[id]); }
function applyIcons(root) {
  for (const slot of root.querySelectorAll("[data-art]")) {
    const file = slot.dataset.art;
    if (!has(file)) continue;
    delete slot.dataset.art;
    const img = new Image();
    img.alt = slot.dataset.name || "";
    img.onload = () => slot.replaceChildren(img);
    img.src = url(file);
  }
}
let shakeReady;
function canShake() { return !game.shake && game.time - game.lastDrop >= SD.SHAKE.gap; }
function updateTray() {
  const on = !!(game && game.rules && game.rules.tools && realGame);
  tray.hidden = !on;
  if (!on) return;
  if (game.tray.length < SD.TOOL_EARN.slots) tray.classList.remove("full-tray");
  shakeReady = canShake();
  if (NATIVE) tray.setAttribute("aria-label", `Tools, ${game.tray.length} of ${SD.TOOL_EARN.slots} slots filled`);
  const slots = [];
  for (let i = 0; i < SD.TOOL_EARN.slots; i++) {
    const id = game.tray[i];
    const waiting = id && SD.TOOLS[id].shake && !shakeReady;
    slots.push(id
      ? `<button class="tool${armed === id && game.tray.indexOf(id) === i ? " armed" : ""}${SD.TOOLS[id].rare ? " rare" : ""}${waiting ? " wait" : ""}" data-tool="${id}" aria-label="${SD.TOOLS[id].name}${NATIVE && waiting ? " · wait for the drop to settle" : ""}"${NATIVE && waiting ? ' aria-disabled="true"' : ""}>${toolGlyph(id)}<small>${NATIVE && waiting ? "Wait" : SD.TOOLS[id].name}</small></button>`
      : `<span class="tool empty" aria-hidden="true"></span>`);
  }
  tray.innerHTML = slots.join("");
  applyIcons(tray);
}
function disarm() { armed = null; view.armed = null; hint.classList.remove("on"); cancelTool.hidden = true; document.body.classList.remove("arming"); updateTray(); updateTip(); }
function arm(id) {
  pendingDrop = null;
  armed = id; document.body.classList.add("arming");
  hint.textContent = id === "spatula" ? "Tap a snack to lift it out" : id === "bump" ? "Tap the side of the crate to knock" : "Tap a snack to make it one bigger";
  cancelTool.hidden = !NATIVE;
  hint.classList.add("on"); updateTray(); updateTip();
}
cancelTool.addEventListener("click", disarm);
tray.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tool]");
  if (!b || paused || !game || game.status !== "playing") return;
  sound.wake();
  const id = b.dataset.tool;
  if (armed === id) return disarm();
  const T = SD.TOOLS[id];
  if (NATIVE && T.shake && !canShake()) return toast(game.shake ? "Wait for the crate to stop" : "Wait for the snack to settle");
  if (NATIVE && T.target && !game.snacks.some((snack) => game.canUse(id, snack.id))) return toast("Drop a snack this tool can use");
  if (T.shake && !T.side) { if (!game.canUse(id)) return; disarm(); pendingTool = { id }; return; }
  if (!T.target && !T.side) { disarm(); pendingTool = { id }; return; }
  arm(id);
});
// Which snack a tap means: the one under the finger, or the nearest one it can act on.
function pickTarget(cx, cy) {
  const p = view.worldPoint(cx, cy), C = SD.CRATE;
  if (armed === "bump") {
    // Bump: whichever side of the crate was tapped is the side that gets knocked.
    if (p.y < -1 || p.y > C.height + 2) return disarm();
    const side = p.x < 0 ? "l" : "r";
    if (game.canUse("bump", side)) { pendingTool = { id: "bump", target: side }; disarm(); }
    return;
  }
  if (Math.abs(p.x) > C.half + 0.5 || p.y < -0.6 || p.y > C.height + 1.5) return disarm();
  let best = null, bestD = 1e9;
  for (const sn of game.snacks) {
    if (!game.canUse(armed, sn.id)) continue;
    const q = sn.body.getPosition(), t = SD.TIERS[sn.tier];
    const d = sn.fixture.testPoint(p) ? 0 : Math.hypot(q.x - p.x, q.y - p.y) - Math.max(t.halfW, t.halfH);
    if (d < bestD) { bestD = d; best = sn; }
  }
  if (best && bestD < 0.45) { pendingTool = { id: armed, target: best.id }; disarm(); }
}

// ════ Pop-ups and the chain counter ═════════════════════════════════
const popLayer = $("pops"), chainEl = $("chain");
const popPool = Array.from({ length: 14 }, () => { const d = document.createElement("div"); d.className = "pop"; popLayer.appendChild(d); return d; });
const contactPool = Array.from({ length: 6 }, () => {
  const cue = document.createElement("span");
  cue.className = "contact";
  popLayer.appendChild(cue);
  return cue;
});
let popNext = 0, contactNext = 0, chainTimer = 0;
function contactPop(ev) {
  const cue = contactPool[contactNext];
  contactNext = (contactNext + 1) % contactPool.length;
  const at = view.toScreen(ev.x, ev.y, 0);
  cue.style.left = at.x + "px";
  cue.style.top = at.y + "px";
  cue.style.setProperty("--contact-size", ev.type === "drop" ? "22px" : (16 + 14 * Math.min(1, ev.speed / 18)) + "px");
  cue.className = "contact " + ev.type;
  void cue.offsetWidth;
  cue.classList.add("go");
}
function scorePop(ev) {
  const d = popPool[popNext]; popNext = (popNext + 1) % popPool.length;
  const at = view.toScreen(ev.x, ev.y);
  d.textContent = "+" + ev.points + (ev.mult > 1 ? " ×" + ev.mult.toFixed(2).replace(/\.?0+$/, "") : "");
  d.className = "pop" + (ev.mult > 1 || ev.type === "packed" ? " gold" : "") + (ev.tier >= 8 ? " big" : "");
  d.style.left = at.x + "px"; d.style.top = at.y + "px";
  void d.offsetWidth; d.classList.add("go");
}
// Fever badge: shows while it lasts, with a bar that drains.
const feverEl = $("fever"), feverBar = feverEl.querySelector("i");
let feverMax = SD.FEVER.time;
function feverHud() {
  const on = game && game.fever > 0 && game.status === "playing";
  feverEl.classList.toggle("on", on);
  $("score").classList.toggle("hot", on);
  if (on) feverBar.style.transform = `scaleX(${Math.min(1, game.fever / feverMax)})`;
}
// Colours climb with the chain, from cream to gold to hot pink.
const CHAIN_COLORS = ["#fff8ee", "#ffe39a", "#f7b73d", "#f28c3a", "#ee6b5f", "#e0448f"];
function showChain(n) {
  chainEl.textContent = "Chain ×" + n;
  chainEl.style.setProperty("--c", CHAIN_COLORS[Math.min(n - 2, CHAIN_COLORS.length - 1)]);
  chainEl.style.setProperty("--s", String(1 + Math.min(n - 2, 6) * 0.12));
  chainEl.classList.remove("bump"); void chainEl.offsetWidth; chainEl.classList.add("on", "bump");
  clearTimeout(chainTimer); chainTimer = setTimeout(() => chainEl.classList.remove("on"), (SD.BALANCE.chainWindow + 0.5) * 1000);
}

// ════ Loop ════════════════════════════════════════════════════════
function handle(ev, mergeThisStep) {
  if (ev.type !== "land" || !mergeThisStep) view.onEvent(ev);
  if (ev.type === "drop") {
    contactPop(ev);
    sound.drop(ev.tier); updateLadder(); dirty = true;
    updatePreview();
    if (NATIVE && !BOT && mode !== "order" && !save.tips.dropped) {
      save.tips.dropped = true;
      persistSave();
      updateTip();
    }
  }
  if (ev.type === "land" && ev.speed >= 2) {
    contactPop(ev);
    if (!mergeThisStep) sound.contact(ev.speed);
  }
  if (ev.type === "rush" && ev.action === "blocked") toast("Conveyor blocked · charge kept");
  if (ev.type === "merge") {
    if (NATIVE) dirty = true;
    teach("merged", "Two matching snacks make a bigger one.");
    sound.merge(ev.tier, ev.chain);
    scorePop(ev);
    if (ev.chain >= 2) {
      showChain(ev.chain);
      teach("chain", "Quick successive merges build a chain.");
    }
    if (ev.tier === game.best && game.made[ev.tier] === 1 && ev.tier >= 4) toast(`First ${snackAppearance(ev.tier).name}!`);
    updateLadder(game.made[ev.tier] === 1 ? ev.tier : null);
    // Hit-stop from Layer Cake up; a short slow motion and camera push for Big Burger.
    if (!REDUCED && ev.tier >= 8) hitStop = 0.06;
    if (!REDUCED && ev.tier >= 9) { slowFor = 0.3; view.pushTo(ev.x, ev.y, 0.25); }
  }
  if (ev.type === "toolFull" && NATIVE) tray.classList.add("full-tray");
  if (ev.type === "tool") { updateTray(); if (ev.why !== "start") toast(ev.why === "rare" ? "Rare tool: Earthquake!" : "New tool: " + SD.TOOLS[ev.id].name); sound.tool("get"); }
  if (ev.type === "swap" || ev.type === "spatula" || ev.type === "levelup") { updateTray(); sound.tool(ev.type); }
  if (ev.type === "swap") updatePreview();
  if (ev.type === "levelup" && NATIVE) updateLadder(ev.tier);
  if (ev.type === "shake") { updateTray(); sound.shake(ev.kind, ev.lead); if (ev.kind === "quake") toast("Earthquake!"); }
  if (ev.type === "shakeEnd") updateTray();
  if (NATIVE && !BOT) {
    const used = ev.type === "shake" ? ev.kind : ev.type;
    if (TOOL_TIPS[used] || ev.type === "packed") dirty = true;
    if (TOOL_TIPS[used]) teach("toolTray", "The tray holds up to three tools. Chains and scores earn more.");
    if (mode !== "order" && TOOL_TIPS[used] && !save.tips.tools.includes(used)) {
      save.tips.tools.push(used);
      persistSave();
      updateTip();
    } else if (ev.type === "tool") updateTip();
  }
  if (ev.type === "fever") {
    feverMax = ev.time;
    if (ev.start) {
      sound.fever();
      toast("Fever! ×" + SD.FEVER.mult + " for " + SD.FEVER.time + " s");
      teach("fever", "Three merges from one drop start Fever.");
      view.shake = Math.max(view.shake, 0.12);
    }
    else toast("Fever +" + SD.FEVER.extend + " s");
  }
  if (ev.type === "feverEnd") sound.feverEnd();
  if (ev.type === "packed") {
    if (mode === "classic" && !BOT) { save.packedHamper = true; dirty = true; }
    sound.packed(); scorePop(ev); toast(`Hamper packed! +${ev.points}`);
    if (!REDUCED) { hitStop = 0.06; slowFor = 0.3; view.pushTo(ev.x, ev.y, 0.25); }
  }
  if (ev.type === "over") {
    if (mode === "order") return;
    if (game.rush) {
      const prev = bestOf("rush"), isBest = game.score > prev;
      rushResult = { prev, isBest };
      if (isBest) rushSave().best = { rules: SD.RUSH_VERSION, score: game.score };
      rushSave().resume = null;
      persistSave();
      renderRush();
    } else if (!BOT) runResult = finishRun();
    // Slow motion and a camera push onto the snack that went over the line.
    let worst = null;
    for (const s of game.snacks) if (!worst || s.over > worst.over) worst = s;
    if (worst) { const p = worst.body.getPosition(); view.pushTo(p.x, p.y, 0.55); }
    feverEl.classList.remove("on"); $("score").classList.remove("hot");
    disarm(); tray.hidden = true; updatePreview();
    if (!runResult?.isBest || !sample("sfx/new_best", 1, 0.18)) sound.over();
  }
}

function frame(now) {
  const t0 = PERF ? performance.now() : 0;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (game && !paused && game.status === "playing") {
    const speed = 6 * dt;
    if (keys.ArrowLeft) aimX -= speed;
    if (keys.ArrowRight) aimX += speed;
    if (hitStop > 0) { hitStop -= dt; timeScale = 0; }
    else if (slowFor > 0) { slowFor -= dt; timeScale = 0.35; if (slowFor <= 0) view.release(); }
    else timeScale = 1;
    acc += dt * timeScale;
    let n = 0;
    while (acc >= SD.STEP && n < 6) {
      view.beforeStep(game);
      let drop = null;
      if (BOT) { if (game.canDrop() && game.snacks.every((s) => s.landed)) { aimX = SD.botAim(game, "careful", botRand); drop = aimX; } }
      else if (pendingDrop !== null && game.canDrop()) { drop = pendingDrop; pendingDrop = null; }
      let tool = null;
      if (pendingTool && !BOT) { tool = pendingTool; pendingTool = null; drop = null; dropLog.push([steps, "t", tool.id, tool.target == null ? null : tool.target]); }
      if (drop != null && game.status === "playing") dropLog.push([steps, drop]);
      const rush = pendingRush;
      if (rush) { pendingRush = false; dropLog.push([steps, "rush"]); }
      game.step({ aim: aimX, drop, tool, rush });
      steps++;
      aimX = game.aim;
      const mergeThisStep = game.events.some((ev) => ev.type === "merge" || ev.type === "packed");
      for (const ev of game.events) handle(ev, mergeThisStep);
      if (game.rush && (rush || game.events.some((ev) => ev.type === "rush" || ev.type === "drop"))) {
        renderRush();
        saveGame();
      }
      game.events.length = 0;
      acc -= SD.STEP; n++;
      if (activeOrder?.tool) {
        if (game.status === "over" || (game.toolsUsed && !game.shake && game.time - game.ticket.usedAt >= 1.4)) {
          finishLesson();
          break;
        }
      } else if (activeOrder) {
        const outcome = orderOutcome(activeOrder, game, DONUT_TIER);
        if (outcome) { finishOrder(outcome); break; }
      }
    }
    if (n === 6) acc = 0;
    view.alpha = Math.min(1, acc / SD.STEP);
    if (NATIVE && (game.danger || game.chain >= 2 && game.time - game.lastMerge < 1.1)) coach.hidden = true;
    if (activeOrder) updateOrderHud();
    else $("score").textContent = game.score;
    feverHud();
    // The shake buttons wait while the last drop is still falling.
    if (game.rules.tools && canShake() !== shakeReady) updateTray();
    if (armed) {
      const ids = new Set(); for (const sn of game.snacks) if (game.canUse(armed, sn.id)) ids.add(sn.id);
      view.armed = ids;
      if (!game.tray.includes(armed)) disarm();
    }
    // Save once the drop has settled a little, not mid-fall.
    if (dirty && game.status === "playing" && game.snacks.every((s) => s.landed)) saveGame();
  } else if (realGame && game && game.status === "over") {
    // The pile keeps settling in slow motion while the camera moves in.
    overAt += dt;
    acc += dt * (REDUCED ? 1 : 0.3);
    while (acc >= SD.STEP) { view.beforeStep(game); game.step({}); acc -= SD.STEP; }
    view.alpha = Math.min(1, acc / SD.STEP);
    game.events.length = 0;
    if (!overShown && overAt > 1.3) { overShown = true; overSheet(); }
  } else view.alpha = 1;
  if (game) {
    const dropsLeft = !activeOrder?.maxDrops || game.drops < activeOrder.maxDrops;
    view.draw(game, dt, !paused && !game.rush?.active && dropsLeft);
    if (game.rush) positionRushRail();
  }
  else view.renderer.render(view.scene, view.camera);
  if (PERF && PERF.length < 20000) PERF.push(performance.now() - t0);
  requestAnimationFrame(frame);
}

buildLadder();
// A demo crate behind the menu, so the first thing you see is the game, in
// the container the player has picked.
function demo(c) {
  realGame = false;
  game = SD.createGame({ seed: 7, container: c });
  const r = SD.rng(99);
  for (let i = 0; i < 60 * 14; i++) { if (game.canDrop() && game.snacks.every((s) => s.landed)) game.step({ drop: SD.botAim(game, "careful", r) }); else game.step({}); }
  game.events.length = 0;
  view.reset(game); view.setContainer(c);
  if (typeof updateTray === "function") updateTray();
}
demo(save.container);
if (BOT) start("classic");
else {
  const pending = pendingScore(save.scoreboards?.regular, save.scoreboards?.daily);
  if (!pending || DEMO && !/^(classic|arcade):pantry:/.test(pending.key)) home();
  else {
    const [kind, crate, rules] = pending.key.split(":");
    showScores(pending.group === "daily" ? "daily" : kind, crate, pending.group === "daily" ? kind : dayKey(), home, pending, rules === arcadeBoardRules(true) ? "off" : "on");
  }
}
requestAnimationFrame(frame);
window.__snackdrop = { get game() { return game; }, view, save, gameCode, perf: PERF };

// Authored art and sound, when the manifest lists any. Until then, and if
// anything fails, the code-built models and synthesised sounds stay.
function applyLadderIcons() {
  [...$("ladder").children].forEach((li, i) => {
    const f = "ui/snack_" + snackAppearance(i).id + ".webp";
    if (has(f)) { li.style.backgroundImage = `url("${url(f)}")`; li.classList.add("pic"); }
  });
}

function applyAssets() {
  view.refreshAssets();
  applyIcons($("sheet"));
  applyIcons(tray);
  applyIcons($("next-snacks"));
  applyLadderIcons();
  [["pause", "ui/pause.webp"], ["mute", sound.muted ? "ui/sound_off.webp" : "ui/sound_on.webp"]].forEach(([id, f]) => {
    const b = $(id);
    if (has(f)) b.innerHTML = `<img src="${url(f)}" alt="">`;
  });
}
loadAssets(applyAssets);
