// Tabletop Hole phase 0: menus, one-thumb stick, HUD, results, save and settings.
// URL options: ?level=1..12 starts that level, ?bot=careful|expert|lazy plays it
// for you, ?all=1 unlocks every level, ?fps=1 shows the frame meter,
// ?perf=1 = fps meter plus frame timings in window.__th.perf (dev/perf.mjs).
import { View, CAMERA, autoTier } from "./render3d.js";
import { GameAudio } from "./audio.js";
import { assetURL } from "./assets.js";
import { SKIN_STARS, skinName } from "./skins.js";
import { FACES } from "./faces.js";
import { SNACK_LINES } from "./snacks.js";
import { CHRISTMAS_RIMS, inSeason, bankChristmas, rimIcon } from "./christmas.js";
import { GOAL, PAR, GOLD, migrateStars, bankRun, hasPlate, worldPercent, nextAction, replayGoal, recipeCards, RECIPES, bankRoute, routeBest, routePace, honeyCue, stackCue,
  TASTER, tasterOpen, EXTRA_TIME, LOSSES_FOR_HELP } from "./progress.js";
import { previewJourney } from "./journey-preview.js";
import { coffeeReturn } from "./coffee.js";
import { arrivals, chapterMap, progress } from "./passport.js";
import { recordEntrance, journeyHistory, discover, journeyLevel, JOURNEY_RIMS, SAMPLE_AREAS } from "./journey-rewards.js";
import { study } from "./study.js";
import { createReveal } from "./reveal.js";
import { createTilt, TILT } from "./tilt.js";

const TH = window.TabletopHole;
const $ = (id) => document.getElementById(id);
const host = window.TabletopHoleHost;
const local = ["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const demo = !host && !local;
const Q = new URLSearchParams(local && !host ? location.search : "");
const mobile = () => location.assign("/apps/tabletop-hole/");
const zenFree = level => !demo || level.id === "counter-1";
const blitzUsed = () => demo && (save.blitzTried || save.blitzBest > 0);
const paidRoute = route => demo && route.id !== "bakery-tray-v1";
let fullGame = host?.fullGame === true;
const accessible = world => (!demo && !host) || !world || world === "bakery" || fullGame;
const canPlay = level => accessible(level.world) || (level.id === TASTER.id && tasterOpen(save));
const openFullGame = () => host?.send("full-game");
const SAVE_KEY = study?.preview ? "journey_study_v2" : "th_proto_v1";
const journey = study?.journey(TH);
const ownsJourney = () => fullGame || study?.preview === true;
const campaignPreview = Q.has("campaign");
const worldMap = campaignPreview || !!host;
let campaignWorld = campaignPreview && ["harbour","ridge"].includes(Q.get("world")) ? Q.get("world") : "bakery";
const dailyPreview = worldMap || Q.has("daily");
let dailyRun;
const campaignLevels = () => TH.PAID_LEVELS[campaignWorld] || TH.LEVELS;
const lastTableByWorld = new Map();
const worldNames = { bakery:"Bakery Hills", harbour: "Honey Harbour", ridge: "Chilli Ridge" };
const worldIcons = { bakery:"world_bakery", harbour: "world_harbour", ridge: "world_chilli" };
const worldMusic = { bakery:"bakery_hills", harbour:"honey_harbour", ridge:"chilli_ridge" };
const worldHighlights = {
  harbour: "Fill tea orders, take sticky shortcuts and catch drifting crates.",
  ridge: "Link chilli boosts, topple market stacks and chase the monster truck."
};
const bonusUnlocked = () => (!host ? campaignPreview : fullGame) && hasStar(TH.LEVELS.at(-1));
const isBonus = level => level.id === TH.EAT_IT_ALL.id;
const snackIds = world => Object.keys(TH.PROPS).filter(id => {
  if (TH.PROPS[id].study || TH.PROPS[id].special === "model") return false;
  if (world === "christmas" || TH.CHRISTMAS_FOOD.includes(id)) return world === "christmas" && TH.CHRISTMAS_FOOD.includes(id);
  if (world === "bakery") return !paidSnacks.has(id);
  return paidSnacks.has(id) && (TH.LOCAL_FOOD[world].includes(id) || worldExtras[world].includes(id));
});
const worldExtras = {
  harbour:["bait_bucket","bollard","fish_crate","lobster_pot","deckchair","parasol","ice_cream_cart","ticket_hut",
    "honeypot","tea_case","float_crate","pretzel","lighthouse","van","boat","toy_crab","pickup_syrup"],
  ridge:["melon","market_stool","spice_sack","cafe_table","lantern_post","hand_cart","scooter","noodle_stall",
    "popcorn","chilli","lime","pepper_crate","pepper_stall","grill","monster","toy_truck"]
};
const paidSnacks = new Set([...Object.values(TH.LOCAL_FOOD).flat(),...Object.values(worldExtras).flat()]);
const prototypeStep = ["Mechanic introduction", "Combination puzzle", "Town finale"];

// ---------- save ----------
function load() {
  try {
    const s = JSON.parse(window.TabletopHoleHost?.save ?? localStorage.getItem(SAVE_KEY));
    if (s && s.v === 1) {
      s.settings ??= {};
      if (!["auto","high","mid","low"].includes(s.settings.gfx)) s.settings.gfx = "auto";
      if (!["on","off"].includes(s.settings.zoom)) s.settings.zoom = "device";
      s.stars ??= {};
      s.best ??= {};
      s.zen ??= {};
      s.blitzBest ??= 0;
      s.paidBlitz ??= {};
      s.dailyBests ??= {};
      if (!["off", "tutorial", "always"].includes(s.settings.fitHints)) s.settings.fitHints = "tutorial";
      if (!host || s.settings.controls !== "tilt") s.settings.controls = "touch";
      return s;
    }
  } catch { /* fresh save */ }
  return { v: 1, rules: TH.RULES_VERSION, stars: {}, best: {}, zen: {}, blitzBest: 0, paidBlitz: {}, dailyBests: {}, plays: 0, settings: { zoom: "device", sound: true, vibe: true, gfx: "auto", fps: false, fitHints: "tutorial", mascotEyes: true, controls: "touch" } };
}
const save = migrateStars(load());
save.powers ??= []; // pickups met so far
save.snacks ??= {};
// Kept apart from save.stars, whose total unlocks the campaign rims.
save.christmas ??= {};
const christmasOpen = () => Q.has("christmas") || save.christmas.cleared || inSeason(new Date());
save.widest ??= 0;  // biggest the hole has ever been, in centimetres
if (worldMap && !Q.has("world") && Object.hasOwn(worldNames,save.lastWorld) && accessible(save.lastWorld)) {
  campaignWorld = save.lastWorld;
}
function store() {
  const data = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY,data); } catch { /* private mode */ }
  window.TabletopHoleHost?.send("save",data);
}

const sound = new GameAudio(save.settings.sound);
window.addEventListener("pointerup",() => sound.unlock());
window.addEventListener("keydown",() => sound.unlock());
let lastBuzz = 0;
function buzz(ms) {
  if (!save.settings.vibe || (navigator.userActivation && !navigator.userActivation.hasBeenActive) || (!window.TabletopHoleHost && !navigator.vibrate)) return;
  const now = performance.now();
  if (now - lastBuzz < 70 && !Array.isArray(ms)) return;
  lastBuzz = now;
  if (host) host.send("haptic",Array.isArray(ms) ? "reward" : ms === 18 ? "bite" : "tick");
  else try { navigator.vibrate(ms); } catch { /* not allowed */ }
}

// ---------- view ----------
const tierSetting = () => Q.get("gfx") || (save.settings.gfx === "auto" ? autoTier() : save.settings.gfx);
const view = new View($("view"), tierSetting(), worldMap || !!journey || Q.has("worlds"));
const rimUnlocked = id => Object.hasOwn(JOURNEY_RIMS,id) ? Boolean(journey && save.journeyBest >= JOURNEY_RIMS[id].area &&
  (JOURNEY_RIMS[id].area<=SAMPLE_AREAS || ownsJourney()))
  : Object.hasOwn(CHRISTMAS_RIMS,id) ? CHRISTMAS_RIMS[id].earned(save.christmas)
  : id === "patchwork" ? Boolean(save.eatItAll && (!host || fullGame))
  : id === "golden" ? fullGame : Object.hasOwn(SKIN_STARS,id) && Object.values(save.stars).reduce((sum,stars) => sum + stars,0) >= SKIN_STARS[id];
const selectedSkin = () => rimUnlocked(save.settings.skin) ? save.settings.skin : "classic";
const eyesVisible = () => save.settings.mascotEyes !== false;
view.setSkin(selectedSkin());
let game = null, bot = null, botMem = {}, botRand = TH.rng(7);
let runStart = { stars: 0, bits: 0, time: null, faces: [] };
const losses = new Map(); // in a row, by table
let acc = 0, last = performance.now(), paused = true, levelIndex = 0, ended = false;
const perf = [], perfSeconds = Number(Q.get("perf")) || 20;
// ?perf=N: after N seconds of play, freeze a frame-time summary on screen.
function summarise() {
  const f = perf.slice(30), dts = f.map((x) => x.dt).sort((a, b) => a - b), ms = f.map((x) => x.ms).sort((a, b) => a - b);
  const at = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  const mean = dts.reduce((a, b) => a + b, 0) / dts.length;
  const s = { frames: f.length, fps: 1000 / mean, low1: 1000 / at(dts, 0.99), over20: f.filter((x) => x.dt > 20).length / f.length,
    mainMedian: at(ms, 0.5), mainP95: at(ms, 0.95), alive: game.props.filter((p) => p.alive).length, total: game.props.length, tier: view.tier,
    calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles,
    ua: navigator.userAgent, size: innerWidth + "x" + innerHeight + "@" + devicePixelRatio };
  window.__th.perfSummary = s;
  $("fps").dataset.summary = `avg ${s.fps.toFixed(1)} fps · 1% low ${s.low1.toFixed(0)} · ${(s.over20 * 100).toFixed(1)}% >20ms\nmain ${s.mainMedian.toFixed(1)}/${s.mainP95.toFixed(1)} ms · ${s.alive}/${s.total} props · ${s.tier}`;
  console.log("perf", JSON.stringify(s));
}
window.__th = { TH, view, perf, get game() { return game; }, start: (i) => start(i) };

// A quiet table behind the menu.
game = TH.createGame({ level: 0 });
view.build(game);

// ---------- input: drag anywhere, keyboard on desktop ----------
const stick = { on: false, ox: 0, oy: 0, x: 0, y: 0, id: null };
const usingTilt = () => !!host && save.settings.controls === "tilt";
const tilt = createTilt();
let introTimeout;
let listening = false, tiltStarted = 0, tiltSeen = 0, lastTap = -Infinity;
function syncMotion(enabled) {
  const want = enabled && usingTilt();
  if (listening === want) return;
  listening = want;
  lastTap = -Infinity;
  tiltSeen = 0;
  tiltStarted = want ? performance.now() : 0;
  if (!want) {
    clearTimeout(introTimeout);
    tilt.suspend();
  }
  host.send("motion", want);
}
// Every playable entrance uses the same neutral grip as Start. Locked
// chapter buttons never participate in calibration.
function waitForGrip(waiting) {
  for (const button of sheet.querySelectorAll("#go,#continue-journey,[data-entrance]")) {
    button.disabled = waiting;
  }
}
function prepareTilt() {
  if (!usingTilt() || tilt.centred || listening) return;
  waitForGrip(true);
  syncMotion(true);
  // A missing sensor must never trap the player on the intro. With noisy
  // readings, keep the in-game centring cue and allow a manual recenter.
  introTimeout = setTimeout(() => {
    waitForGrip(false);
    if (!tiltSeen) host.motionUnavailable();
  }, 1800);
}
if (host) {
  host.motion = (x, y, orientation, z) => {
    if (!listening || !Number.isFinite(x) || !Number.isFinite(y)) return;
    tiltSeen = performance.now();
    tilt.read(tiltSeen, x, y, orientation, z);
    if (paused && tilt.centred) {
      syncMotion(false);
      waitForGrip(false);
      if ($("tilt-intro")) setText("tilt-intro", "Tilt ready. Double-tap the table to recenter.");
    }
  };
  host.motionUnavailable = () => {
    if (!listening) return;
    syncMotion(false);
    if ($("tilt-intro")) {
      waitForGrip(false);
      $("tilt-intro").hidden = true;
    }
    save.settings.controls = "touch";
    store();
    toast("Tilt is unavailable. Touch controls are on.");
  };
}
const R = 48;
const canvas = $("view");
canvas.addEventListener("pointerdown", (e) => {
  if (paused || e.button !== 0) return;
  if (usingTilt()) {
    if (e.timeStamp - lastTap < 350) { tilt?.recentre(); lastTap = -Infinity; }
    else lastTap = e.timeStamp;
    return;
  }
  if (stick.on) return;
  stick.on = true; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
  canvas.setPointerCapture(e.pointerId);
  const el = $("stick"); el.style.left = e.clientX + "px"; el.style.top = e.clientY + "px"; el.classList.add("on");
  el.firstElementChild.style.transform = "";
  sound.unlock();
});
canvas.addEventListener("pointermove", (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  // A relative stick: if the finger runs past the ring, the ring follows it.
  if (d > R) { stick.ox += dx * (1 - R / d); stick.oy += dy * (1 - R / d); dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; }
  stick.x = dx / R; stick.y = dy / R;
  const el = $("stick"); el.style.left = stick.ox + "px"; el.style.top = stick.oy + "px";
  el.firstElementChild.style.transform = `translate(${dx * 0.6}px, ${dy * 0.6}px)`;
});
function resetStick() {
  stick.on = false;
  stick.id = null;
  stick.x = stick.y = 0;
  $("stick").classList.remove("on");
}
const release = (e) => { if (e.pointerId === stick.id) resetStick(); };
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("lostpointercapture", release);
addEventListener("resize", resetStick);
const keys = new Set();
addEventListener("keydown", (e) => { keys.add(e.key.toLowerCase()); if (e.key === "Escape" && !paused) pause(); });
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => { keys.clear(); resetStick(); });
function input() {
  if (bot) return TH.botInput(game, bot, botRand, botMem);
  const now = performance.now();
  if (usingTilt() && now - (tiltSeen || tiltStarted) > 1800) host.motionUnavailable();
  const motion = usingTilt() ? tilt?.live(now) ? tilt.stick : {x:0,y:0} : stick;
  let { x,y } = motion;
  if (keys.has("arrowleft") || keys.has("a")) x -= 1;
  if (keys.has("arrowright") || keys.has("d")) x += 1;
  if (keys.has("arrowup") || keys.has("w")) y -= 1;
  if (keys.has("arrowdown") || keys.has("s")) y += 1;
  // A small dead zone, then a curve so small moves stay precise.
  const len = Math.hypot(x, y), deadZone = usingTilt() ? TILT.deadZone : .08;
  if (len <= deadZone) return { x: 0, y: 0 };
  const k = Math.min(1, (len - deadZone) / (1 - deadZone)) ** (usingTilt() ? 1.2 : 1.1) / len;
  steered = true;
  return view.screenToTable(x * k,y * k);
}

// ---------- HUD ----------
let resultsTimer = 0;
let toastTimer = 0, growCueAt = -Infinity, bumpAt = -Infinity, blockedProp = null, previousClock = null;
let tutorialRun = false, tutorialFadeAt = null, openingTable = false, steered = false;
function fitHintOpacity() {
  if (paused) return 0;
  if (save.settings.fitHints === "always") return 1;
  if (save.settings.fitHints === "off" || (!tutorialRun && !(openingTable && game.level.order && game.targetAt == null))) return 0;
  return tutorialFadeAt == null ? 1 : Math.max(0, 1 - (game.time - tutorialFadeAt) / .45);
}
function placeToast() {
  const panel = $("goal-text").parentElement.getBoundingClientRect();
  $("toast").style.top = panel.height ? panel.bottom + 8 + "px" : "";
}
// A pickup can add a timer row after the toast has already appeared.
new ResizeObserver(() => {
  if ($("toast").classList.contains("on")) placeToast();
}).observe($("goal-text").parentElement);
function toast(text, cls = "", ms = 1500) {
  const t = $("toast");
  t.textContent = text; t.className = "toast on " + cls;
  placeToast();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), ms);
}
function setText(id, text) {
  const el = $(id);
  if (el.textContent !== text) el.textContent = text;
}
function coach() {
  const cue = $("steering");
  const centring = usingTilt() && (!tilt?.centred || !tilt.live(performance.now()));
  const showCue = centring || (tutorialRun && !steered && game.time < 6);
  cue.hidden = !showCue;
  if (showCue) {
    const message = centring ? "Hold steady to centre Tilt" : usingTilt() ? "Tilt to move"
      : "Drag anywhere on the table to move";
    setText("steering",message);
  }
}
const POWERS = {
  whisk: ["Whisk","Pull snacks from farther away"],
  syrup: ["Shrink Syrup","Fit larger bites"],
  chilli: ["Chilli","Move faster"]
};
function showPickup(type, previous) {
  const [name,hint] = POWERS[type];
  const seconds = type === "chilli" ? TH.BALANCE.chilliTime : TH.BALANCE.powerTime;
  const first = !save.powers.includes(type);
  const intro = previous && previous !== type ? POWERS[previous][0] + " → " + name
    : previous === type ? name + " refreshed" : name;
  toast(intro + (first ? " · " + hint : "") + " · " + seconds + " s", "", first ? 3000 : 1800);
  if (first) { save.powers.push(type); store(); }
}
// The hole's size, as you would measure it.
function sizeText(cm) { return study && cm >= 1e5 ? study.distance(cm) : cm < 100 ? `${Math.round(cm)} cm` : `${(cm / 100).toFixed(1)} m`; }
// Progress toward the size needed for a single prize.
function prizeProgress() {
  if (game.goal.progress) return 1;
  let tier = 0;
  while (TH.tierRadius(tier) < TH.PROPS[game.level.prop].minRadius * (game.level.prizeScale || 1)) tier++;
  return Math.min(.97,game.mass / TH.tierMass(tier));
}
function hud() {
  const L = game.level, left = Math.ceil(game.left), goal = game.goal;
  if (game.left != null) {
    setText("clock",L.christmas ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2,"0")}` : String(left));
    if (L.christmas && left === 10 && previousClock === 11) { sound.play("sleigh_bells"); toast("Sleigh bells! Santa’s nearly here"); }
    $("clock").classList.toggle("low", left <= 10);
    if (left > 0 && left <= 10 && previousClock !== left && !paused) sound.play("tick");
    previousClock = left;
  }
  const points = Math.round(game.mass * 100);
  const f = goal?.kind === "prop" ? prizeProgress() : goal ? goal.progress / goal.total : L.daily ? 1 - game.left / L.time
    : Math.min(1, L.mode === "blitz" ? points / medalsFor(L).gold : game.mass / L.target);
  $("bar").style.width = (f * 100).toFixed(1) + "%";
  $("bar").classList.toggle("done", f >= 1);
  if (L.journey) {
    setText("goal-text", (game.stage+1) + "/" + (game.layers.length+1) + " · " + game.place() + " · " + game.eaten + "/" + game.props.length);
  } else if (game.manualClear && game.props.some(p => p.stacked)) {
    setText("goal-text","Bump the remaining stack");
  } else if (L.tray) {
    const ready = game.fits(view.prize);
    setText("goal-text",ready ? "Swallow the giant muffin!" : game.tray.released ? "Keep growing for the muffin!" : "Grow for the muffin · Optional ticket");
  } else if (L.cart) {
    const cart = L.crates ? "market trolley" : "cake cart";
    setText("goal-text", L.crates && game.crates < L.crates ?
      game.goal.toppled ? `Loose crates · ${game.crates}/${L.crates}` : "Pop the soda by the crates"
      : game.fits(game.cart) ? `Catch the ${cart}!` : `Grow for the ${cart}`);
  } else if (L.bridge) {
    setText("goal-text",game.bridgeAt == null ? "Tea delivery · Bell opens bridge" : "Collect the tea delivery");
  } else if (L.ferry) {
    setText("goal-text","Catch the three rafts at the docks");
  } else if (L.order && L.mode !== "zen") {
    setText("goal-text",game.targetAt == null ? L.clearHoney ? honeyCue(L,goal) : openingTable ? orderCue(L.order, goal.collected) : L.name
      : game.golden ? "Order filled!" : "Order filled · hunt the Golden Croissant");
  } else if (goal) {
    const count = `${goal.progress}/${goal.total}`;
    setText("goal-text",goal.kind === "prop" ? goal.progress ? "You ate the Christmas tree!"
        : !game.stage ? "Eat Santa’s supper to grow"
        : game.props.some(p => p.type === L.prop && game.fits(p)) ? "Swallow the Christmas tree!" : "Grow until the tree fits"
      : goal.kind === "finale"
      ? game.stage < game.layers.length ? "Grow to reveal the town" : !game.landmark ? `Swallow the ${TH.PROPS[L.landmark || L.town.landmark].name.toLowerCase()}`
        : L.world === "harbour" ? "Swallow the delivery van" : "Swallow the monster truck"
      : goal.kind === "chain" ? stackCue(game)
      : `${count} props cleared`);
  } else if (L.mode === "blitz") {
    setText("goal-text",`${points.toLocaleString()} points`);
  } else {
    setText("goal-text",game.targetAt != null ? openingTable && !game.golden ? "Goal reached · hunt the Golden Croissant" : "Goal reached!"
      : openingTable ? `${game.hole.tier === 0 ? "Eat crumbs to grow" : "Swallow bigger bites"} · ${Math.round(f * 100)}%`
      : `Eat ${Math.round(f * 100)}% · par ${L.par} s`);
  }
  const nm = game.nextMass(), cur = game.tierMass();
  const power = game.power, frenzy = game.frenzy > 0 && !power;
  $("sizebar").classList.toggle("whisk",power?.type === "whisk");
  $("sizebar").classList.toggle("syrup",power?.type === "syrup");
  $("sizebar").classList.toggle("frenzy",frenzy);
  const icon = `assets/ui/${power?.type || (frenzy ? "frenzy" : "size")}.webp`;
  if ($("size-icon").getAttribute("src") !== icon) $("size-icon").src = icon;
  setText("size-label",power ? POWERS[power.type][0] + " · " + Math.ceil(power.left) + " s" : frenzy ? "Snack Frenzy!" : sizeText(game.width()) + (openingTable && nm != null ? ` → ${sizeText(game.width(game.hole.tier + 1))}` : ""));
  $("sizefill").style.width = power ? power.left / TH.BALANCE.powerTime * 100 + "%" : frenzy ? Math.min(100,game.frenzy / TH.BALANCE.frenzyTime * 100) + "%" : nm == null ? "100%" : Math.min(100, ((game.mass - cur) / (nm - cur)) * 100).toFixed(1) + "%";
  $("gold-chip").classList.toggle("got", game.golden);
  const goldenLabel = game.golden ? "Golden Croissant found" : "Golden Croissant to find";
  if ($("gold-chip").getAttribute("aria-label") !== goldenLabel) {
    $("gold-chip").setAttribute("aria-label", goldenLabel);
    $("gold-chip").title = goldenLabel;
  }
  const status = $("world-status");
  setText("world-status",game.level.journey ? study.guide(game,view.wide) : game.slowed ? "Sticky honey · slowed"
    : game.boostLeft > 0 ? `Chilli boost · ${Math.ceil(game.boostLeft)} s` : "");
  status.hidden = !status.textContent;
  $("finish").hidden = !game.canFinish();
  coach();
}

const reveal = createReveal();
// Only the camera zoom can override the device preference.
const reducedReveal = () => save.settings.zoom === "off" ||
  (save.settings.zoom !== "on" && view.reduceMotion.matches);
const skipReveal = $("skip-reveal");
skipReveal.addEventListener("click", () => reveal.skip());

function revealPlace(event) {
  if (game.status !== "playing") return;
  const place = game.layers[event.stage - 1]?.place || game.level.town?.place || worldNames[game.level.world || "bakery"];
  if (game.level.journey) {
    selectTableMusic();
    if (event.stage+1 > (save.journeyBest || 0)) event.greeting = arrivals[event.stage+1];
    const earned = discover(save,event.stage+1);
    if (earned) event.rimName=earned.name;
    recordEntrance(save,event.checkpoint,game.level.sample);
    store();
  }
  reveal.begin(game.level.id + "/" + event.stage, reducedReveal());
  acc = 0;
  sound.duck();
  sound.play(game.level.layers ? "layer_reveal" : game.level.world ? game.level.world + "_reveal" : "town_reveal");
  buzz([20, 40, 60]);
  const label = place + " · " + (event.rimName ? event.rimName+" rim!" : event.greeting || sizeText(game.width()));
  if (!reveal.active) return toast(label, "growth");
  $("toast").classList.remove("on");
  setText("arrival", label);
}

function onEvents(events) {
  view.fx(events);
  let bite, orderChanged = false, majorCue = false, collected = false;
  for (const e of events) {
    if (!game.level.journey && (e.type === "swallow" || e.type === "collect") && TH.PROPS[e.prop]?.special !== "model" && !save.snacks[e.prop]) {
      save.snacks[e.prop] = true;
      collected = true;
    }
    if (e.type === "swallow") {
      if (!bite || (e.orderItem && !bite.orderItem) || (e.orderItem === bite.orderItem && e.mass > bite.mass)) bite = e;
      orderChanged ||= e.orderItem;
    } else if (e.type === "tier") {
      if (tutorialRun && e.tier === 1 && !save.fitTutorialDone) {
        save.fitTutorialDone = true;
        tutorialFadeAt = game.time;
        store();
      }
      sound.duck(); sound.play("size_up"); buzz([18, 24, 24]);
      toast(openingTable ? `${sizeText(game.width())} · bigger bites fit` : `${sizeText(game.width())} wide!`, "growth");
    }
    else if (e.type === "frenzy") { sound.play("frenzy"); buzz([10, 30, 10]); }
    else if (e.type === "bridge") { sound.play("target"); toast("Bridge open! Cross the planks"); }
    else if (e.type === "stack_rescue") toast("Bump a stack to topple it");
    else if (e.type === "linked_pop") { toast("Double pop! Sweep up the crates"); }
    else if (e.type === "tray_tip") { sound.play("target"); toast("Ticket filled! Tray tipping…"); }
    else if (e.type === "tray_drop") { sound.play("layer_reveal"); buzz([12,20,12]); }
    else if (e.type === "soda") { sound.play("soda_burst"); buzz([30, 40, 30]); toast(e.toppled ? game.level.world ? "Crate stack toppled!" : "Stack toppled! Catch the cookies" : "Fizz! The soda burst"); }
    else if (e.type === "power") {
      sound.play("pickup_" + e.power);
      buzz([12,20,12]);
      showPickup(e.power,e.previousPickup);
    }
    else if (e.type === "zen_stack") toast("The last cookies rolled free");
    else if (e.type === "honey") { sound.play("honey_release"); toast("Honey cleared"); }
    else if (e.type === "chilli") { sound.play("chilli_boost"); showPickup("chilli",e.previousPickup); }
    else if (e.type === "landmark") { sound.play("target"); toast("Delivery vehicle unlocked!"); }
    else if (e.type === "golden") { sound.play("golden"); buzz([15, 30, 15]); toast("Golden Croissant!", "gold"); }
    else if (e.type === "target") {
      sound.play("target");
      toast(game.level.cart ? "Delivery caught!" : game.level.tray ? "Giant muffin!" : game.goal?.kind === "prop" ? "Star and all!" : game.goal?.kind === "order" ? "Order filled!" : game.goal?.kind === "chain"
        ? game.level.world ? "Stack crates collected!" : "Stack cookies collected!"
        : game.goal?.kind === "finale" ? "Delivery complete!" : "Target reached! Keep eating");
    }
    else if (e.type === "stage") revealPlace(e);
    else if (e.type === "toy_wind" || e.type === "toy_bonk") sound.play(e.type);
    else if (e.type === "end") finish(e.result);
    if (e.type !== "swallow" && e.type !== "collect") majorCue = true;
    if (e.type === "target" || e.type === "golden") bankStars();
  }
  if (collected && !ended) store();
  if (orderChanged) updateOrderCounts();
  if (bite && !majorCue) {
    sound.swallow(bite.prop,bite.size,bite.mass);
    buzz(bite.orderItem || bite.mass > 2 ? 18 : 6);
  }
}

// ---------- loop ----------
let fpsFrames = 0, fpsT = performance.now(), fpsShow = 0, slowFor = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (ending) {
    const dt = document.hidden ? 0 : Math.min(.1,(now-last)/1000);
    last=now;
    const reduced=reducedReveal();
    ending.elapsed+=dt;
    if (!reduced && ending.elapsed<1.05) {
      view.frame(game,dt,0,false,false,1,1,ending.elapsed);
    } else {
      ending.scene ??= coffeeReturn(view.renderer);
      if (ending.scene.draw(dt,reduced)) endCoffee();
      else if (ending.scene.settled) $("coffee-skip").dataset.settled="true";
    }
    return;
  }
  const frameMs = now - last;
  const dt = Math.min(0.1, frameMs / 1000);
  last = now;
  const t0 = performance.now();
  if (!paused) {
    // Discard reveal frames instead of paying them back as a burst of physics.
    if (reveal.active) {
      const previous = reveal.open;
      reveal.advance(dt, reducedReveal());
      if (previous < 1 && reveal.open === 1 && !reducedReveal()) {
        sound.play("star_1", .9 + .05 * game.stage);
        buzz(16);
      }
    }
    else acc += dt;
    let n = 0;
    while (game.status === "playing" && acc >= TH.STEP && n < 6) {
      const stage = game.stage;
      game.remember();
      game.step(input());
      acc -= TH.STEP;
      n++;
      if (stage !== game.stage) break;
    }
    if (n === 6) acc = 0;
    onEvents(game.drain());
    if (!ended) {
      sound.setFrenzy(game.frenzy > 0);
      hud();
    }
  }
  if (skipReveal.hidden !== (paused || !reveal.active)) skipReveal.hidden = paused || !reveal.active;
  if (!paused && $("sizebar").hidden !== reveal.active) $("sizebar").hidden = reveal.active;
  const fitOpacity = reveal.active ? 0 : fitHintOpacity();
  const blocked = view.frame(game, paused && reveal.active ? 0 : dt, fitOpacity, !paused && !reveal.active, openingTable && Boolean(game.level.order),
    game.status === "playing" && !reveal.active ? Math.min(1,acc / TH.STEP) : 1, reveal.open);
  if (blocked != null && blockedProp == null && !paused && !reveal.active && game.time - bumpAt >= .8) {
    bumpAt = game.time;
    sound.play("bump");
  }
  if (blocked != null && blockedProp == null && fitOpacity === 1 &&
      game.time - growCueAt >= 4 && !$("toast").classList.contains("on")) {
    growCueAt = game.time;
    toast("Eat smaller bites to grow");
  }
  blockedProp = blocked;
  if (Q.has("perf") && !paused && game.status === "playing") {
    perf.push({ ms: performance.now() - t0, dt: frameMs });
    if (!window.__th.perfSummary && game.time >= perfSeconds) summarise();
  }
  fpsFrames++;
  if (now - fpsT >= 1000) {
    fpsShow = (fpsFrames * 1000) / (now - fpsT);
    fpsFrames = 0; fpsT = now;
    if (save.settings.fps || Q.has("fps") || Q.has("perf")) {
      const alive = game.props.filter((p) => p.alive).length;
      $("fps").hidden = false;
      $("fps").textContent = `${fpsShow.toFixed(0)} fps · ${view.tier}\n${alive}/${game.props.length} props` + ($("fps").dataset.summary ? "\n" + $("fps").dataset.summary : "");
    } else $("fps").hidden = true;
    // Auto graphics: step down a tier if a level runs slow for 4 seconds.
    if (save.settings.gfx === "auto" && !Q.get("gfx") && !paused) {
      slowFor = fpsShow < 48 ? slowFor + 1 : 0;
      if (slowFor >= 4 && view.tier !== "low") { view.setTier(view.tier === "high" ? "mid" : "low"); slowFor = 0; }
    }
  }
}
requestAnimationFrame(frame);

// ---------- sheets ----------
const veil = $("veil"), sheet = $("sheet");
let onWorldMap = false;
function show(html) { skipReveal.hidden = true; onWorldMap = false; sheet.innerHTML = html; sheet.scrollTop = 0; veil.classList.add("on"); $("hud").hidden = true; $("sizebar").hidden = true; $("steering").hidden = true; }
function hide() { veil.classList.remove("on"); }
const stars = (n, max = 3) => Array.from({ length: max }, (_, i) => `<span class="${i < n ? "" : "off"}">★</span>`).join("");
const hasStar = (level) => (save.stars[level.id] || 0) >= 1;
const unlocked = (i) => Q.has("all") || hasStar(campaignLevels()[i]) || campaignLevels().slice(0,i).every(hasStar);
const totalStars = () => Object.values(save.stars).reduce((sum, value) => sum + value, 0);
const blitzMedals = {
  bakery:{bronze:1500,silver:3500,gold:5650},
  harbour:{bronze:1600,silver:3450,gold:5500},
  ridge:{bronze:1800,silver:3950,gold:6600}
};
const medalsFor = (level) => blitzMedals[level.world || "bakery"];
const bestBlitz = (level) => level.world ? (save.paidBlitz[level.world] || 0) : save.blitzBest;
const bestDaily = (level) => save.dailyBests[level.id] || 0;
const blitzMedal = (level, score) => {
  const { gold,silver,bronze } = medalsFor(level);
  return score >= gold ? "Gold" : score >= silver ? "Silver" : score >= bronze ? "Bronze" : "";
};
const faceAccess = () => fullGame || (!host && campaignPreview);
const faceUnlocked = id => {
  const face = FACES[id];
  return Boolean(face && (!face.paid || faceAccess()) &&
    (!face.earned || face.earned(save,TH.LEVELS,TH.PAID_LEVELS.harbour,blitzMedals.bakery.bronze)));
};
const selectedFace = () => Object.hasOwn(FACES,save.settings.face) && faceUnlocked(save.settings.face)
  ? save.settings.face : "googly";
const applyFace = () => view.setFace(selectedFace(),eyesVisible());
const unlockedFaces = () => Object.keys(FACES).filter(faceUnlocked);
applyFace();

function recipeShelf() {
  const levels = worldMap ? [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()] : TH.LEVELS;
  const cards = recipeCards(save,levels).filter(c => c.earned || canPlay(c.level));
  return `<section class="recipes"><h3>Recipe cards · ${cards.filter(c=>c.earned).length}/${cards.length}</h3>
    ${cards.map(({level,name,earned}) => {
      const list = TH.PAID_LEVELS[level.world] || TH.LEVELS;
      const index = list.indexOf(level);
      const playable = canPlay(level) && (earned || list.slice(0,index).every(hasStar));
      const ingredients = Object.entries(level.order).map(([id,n]) =>
        `<span><img src="assets/ui/ingredient_${id}.webp" alt="${orderName(id,n)}">×${n}</span>`).join("");
      return `<button class="recipe-card${earned ? " collected" : ""}" data-recipe="${level.id}" ${playable ? "" : "disabled"}>
        <span><strong>${earned ? "✓ " : ""}${name}</strong><small>${earned ? playable ? "Replay" : "Collected" : playable ? "Play" : "Clear"} · ${level.name}</small></span>
        <span class="recipe-food">${ingredients}</span></button>`;
    }).join("")}</section>`;
}

function showStickers() {
  const entries = snackIds(campaignWorld);
  const festive = christmasOpen() || TH.CHRISTMAS_FOOD.some(id => save.snacks[id]) ? snackIds("christmas") : [];
  const hostName = campaignLevels()[0].host;
  show(`<header class="sheet-head"><h2 id="sheet-title" tabindex="-1">Snack-opedia</h2>
    <p>${hostName}’s collection · ${entries.filter(id => save.snacks[id]).length}/${entries.length}</p></header>
    ${recipeShelf()}
    <ul class="world-stickers">${[...entries,...festive].map(id => `<li>
      <img loading="lazy" ${save.snacks[id] ? `data-snack="${id}"` : ""} src="assets/ui/${save.snacks[id] ? "stickers" : "lock"}.webp" alt="">
      <strong>${TH.PROPS[id].name}</strong><small>${save.snacks[id] ? `“${SNACK_LINES[id]}”` : "Swallow one to discover it"}</small></li>`).join("")}</ul>
    <button class="btn" id="back">Back to levels</button>`);
  $("sheet-title").focus({preventScroll:true});
  sheet.querySelectorAll("[data-recipe]").forEach(button => button.addEventListener("click",() => {
    const id = button.dataset.recipe;
    const world = Object.keys(TH.PAID_LEVELS).find(k => TH.PAID_LEVELS[k].some(l => l.id === id)) || "bakery";
    if (!accessible(world)) return;
    campaignWorld = world;
    start(campaignLevels().findIndex(l => l.id === id));
  }));
  void view.modelsReady.then(() => {
    const queue = [...sheet.querySelectorAll("[data-snack]")];
    function next() {
      const img = queue.shift();
      if (!img?.isConnected) return;
      const icon = view.propIcon(img.dataset.snack);
      if (icon) img.src = icon;
      requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  });
  $("back").addEventListener("click",home);
}

function passportStats() {
  return progress(save,{bakery:TH.LEVELS,...TH.PAID_LEVELS},world=>{
    const arena = TH.BLITZ[world];
    return blitzMedal(arena,bestBlitz(arena)) === "Gold";
  });
}

function adventures() {
  const p=passportStats();
  const recent=save.lastAdventure || (p.areas ? "journey" : p.tables ? "tables" : "");
  const card=(id,title,art,detail)=>`<button class="adventure" id="${id}" ${recent===id ? 'aria-current="true"' : ""}>
    <img src="${art}" alt=""><span>${title}<small>${detail}</small></span></button>`;
  return `<nav class="adventures" aria-label="Adventures">
    ${card("tables","Tabletop Challenges","assets/art/world_"+campaignWorld+"_map.webp",p.tables+"/"+p.total+" cleared · "+worldNames[campaignWorld])}
    ${card("journey","Cosmic Journey",assetURL("assets/art/journey/galaxies.webp"),p.areas+"/18 reached · "+(!ownsJourney() ? "3 free areas" : save.coffeeReturned ? "Complete" : "Explore"))}
    <button id="passport">Universe Passport ›</button></nav>`;
}

function passport(back=home) {
  syncMotion(false);
  const p=passportStats();
  show(`<div class="book"><header class="sheet-head"><h2 id="sheet-title" tabindex="-1">Universe Passport</h2>
    <p>Explore · ${p.tables}/${p.total} tables cleared · ${p.areas}/18 areas reached</p></header>
    <div class="destinations">${Object.entries(worldNames).map(([world,name])=>{
      const levels=TH.PAID_LEVELS[world] || TH.LEVELS;
      return `<button data-destination="${world}"><img alt="" src="assets/art/host_${world==="bakery"?"mabel":world}.webp">
        ${name}<small>${levels.filter(hasStar).length}/${levels.length} cleared</small></button>`;
    }).join("")}</div>
    <h3>Table mastery</h3><div class="tallies">${p.mastery.map(([name,n,total])=>
      `<span><b>${n}/${total}</b>${name}</span>`).join("")}</div>
    <p>Earn all three stars and clear Zen on the same table for a gold plate.</p>
    <h3>Journey rims · ${p.rims.length}/4 earned</h3>
    <p>${Object.values(JOURNEY_RIMS).map(r=>p.rims.includes(r)?"✓ "+r.name:r.hint).join(" · ")}</p>
    </div><footer class="level-intro-actions actions split"><button class="btn" id="book-back">Back</button>
    <button class="btn primary" id="open-map">Journey map</button></footer>`);
  $("sheet-title").focus({preventScroll:true});
  $("book-back").onclick=back;
  $("open-map").onclick=()=>start("journey","zen",false,null,()=>passport(back));
  sheet.querySelectorAll("[data-destination]").forEach(button=>button.onclick=()=>{
    campaignWorld=button.dataset.destination;
    home();
  });
}

function home() {
  discardCoffee();
  syncMotion(false);
  clearTimeout(resultsTimer);
  reveal.skip();
  paused = true; bot = null;
  sound.select("menu");
  if (Q.has("worlds")) {
    showWorldTests();
    return;
  }
  if (Q.has("playtest")) {
    showPlaytests();
    return;
  }
  const levels = campaignLevels();
  const completed = levels.filter(hasStar).length;
  const locked = !accessible(campaignWorld);
  const nextIndex = levels.findIndex((level, i) => !hasStar(level) && unlocked(i));
  const blitz = TH.BLITZ[campaignWorld];
  const gold = blitzMedal(blitz,bestBlitz(blitz)) === "Gold";
  const percent = worldPercent(save,levels,gold);
  const suggested = locked ? null : nextAction(save,levels,unlocked,gold);
  const action = !demo || !suggested ? suggested :
    suggested.mode && !zenFree(levels[suggested.index]) || suggested.index === "blitz" && blitzUsed()
      ? {index:0,label:"Replay Breakfast Rush",detail:"Bakery Hills"} : suggested;
  const blitzHint = gold ? "Replay " + blitz.name : blitz.name + " · " + medalsFor(blitz).gold.toLocaleString() + " points";
  const taster = locked && campaignWorld === TASTER.world ? levels.find(level => level.id === TASTER.id) : null;
  const worldStars = levels.reduce((sum, level) => sum + (save.stars[level.id] || 0), 0);
  const tabs = worldMap ? `<nav class="world-tabs" aria-label="Worlds">
    ${Object.entries(worldNames).map(([id,name]) => `<button type="button" class="btn" data-world="${id}"
      aria-pressed="${id === campaignWorld}">${name}${accessible(id) ? "" : '<img class="glyph" src="assets/ui/lock.webp" alt="Locked">'}</button>`).join("")}</nav>` : "";
  const card = (L, i) => {
    const open = unlocked(i) && canPlay(L), earned = save.stars[L.id] || 0, zen = hasStar(L);
    const time = save.times[L.id];
    const route = open && zen && TH.REMIXES.find(r => r.parent === L.id);
    const record = route && routeBest(save,route);
    const hint = open && replayGoal(save,L,zenFree(L));
    const detail = !canPlay(L) ? "Clear Bakery Hills to play this one free" : !open ? "Complete the earlier levels to open"
      : L.goal === "order" ? L.world ? "Order" : "Bakery order" : L.goal === "chain" ? "Soda chain reaction" : L.town ? "Town finale" : L.time + " s";
    const best = time == null ? "" : ` · Best ${time.toFixed(1)} s`;
    return `<div class="level-entry${i === nextIndex ? " next-table" : ""}">
      <button class="level" data-level="${i}" ${open ? "" : "disabled"}>
        <span class="level-number${hasPlate(save,L.id) ? " plate" : ""}">${i + 1}</span>
        <span class="level-copy"><strong>${L.name}</strong><small>${i === nextIndex && completed ? "Up next · " : ""}${hint ? hint.label : detail + best}</small></span>
        ${open ? `<span class="stars" role="img" aria-label="${earned} of 3 stars${hasPlate(save,L.id) ? ", gold plate" : ""}">${stars(earned)}</span>` :
                  '<img class="glyph" src="assets/ui/lock.webp" alt="">'}
      </button>
      <button type="button" class="zen-entry" data-zen="${i}" ${zen || !zenFree(L) ? "" : "disabled"}
        aria-label="Zen · ${L.name}${!zenFree(L) ? " · Full Game" : zen ? save.zen[L.id] ? " · Cleared" : "" : " · Earn a star to unlock"}">
        <img class="glyph" src="assets/ui/${zen && zenFree(L) ? "zen" : "lock"}.webp" alt="">
        <span>${save.zen[L.id] ? "Cleared" : "Zen"}</span>
      </button>
      ${route ? `<button class="btn tray-entry" ${route.tray ? 'id="tray"' : ""} data-route="${route.id}">${route.name}${paidRoute(route) ? " · Full Game" : ""} · ${record ? "Best " + record.toFixed(1) + " s" : "Bonus route"}</button>` : ""}
    </div>`;
  };
  const cards = locked ? "" : levels.map(card).join("");
  const christmas = save.christmas;
  const bestChristmas = Number.isFinite(christmas.best) ? ` · Best ${christmas.best.toFixed(1)} s` : "";
  const treeIcon = view.manifest?.interface?.christmas ?? "assets/ui/christmas.webp";
  const christmasCard = christmasOpen() ? `<div class="level-entry christmas-entry">
      <button class="level christmas-card" id="christmas">
        <img class="christmas-tree" src="${assetURL(treeIcon)}" width="40" height="40" alt="">
        <span class="level-copy"><strong>${TH.CHRISTMAS.name}</strong><small>${christmas.cleared
          ? `Cleared${bestChristmas}${christmas.fast ? "" : ` · Elf rim at ${TH.CHRISTMAS.par} s`}`
          : "Free Christmas table · Three rims to earn"}</small></span></button>
      <button type="button" class="zen-entry" id="christmas-zen" ${demo || christmas.cleared ? "" : "disabled"}
        aria-label="Zen · ${TH.CHRISTMAS.name}${demo ? " · Full Game" : christmas.cleared ? "" : " · Clear it to unlock"}">
        <img class="glyph" src="assets/ui/${!demo && christmas.cleared ? "zen" : "lock"}.webp" alt="">
        <span>${save.zen.christmas ? "Cleared" : "Zen"}</span></button>
    </div>` : "";
  show(`<div class="home-screen campaign-home">
    <div class="home-top">
      <h1 id="sheet-title" tabindex="-1"><img src="assets/art/title_logo.webp" alt="Tabletop Hole: Eat It All" width="1200" height="600" fetchpriority="high"></h1>
      <button class="icon" id="settings" aria-label="Settings" title="Settings"><img class="glyph" src="assets/ui/settings.webp" alt=""></button>
      ${buildLabel()}
    </div>
    ${journey ? adventures() : ""}
    ${tabs}
    ${journey ? "" : christmasCard}
    <section class="world campaign-world" aria-labelledby="world-title">
      <div class="campaign-world-summary">
      <div class="world-title">
        <img class="world-symbol" src="assets/ui/${worldIcons[campaignWorld]}.webp" alt="">
        <div><h2 id="world-title">${worldNames[campaignWorld]}</h2><small class="world-progress">${locked ? `${levels.length} levels · Full Game` : `${completed}/${levels.length} cleared · ${worldStars}/${levels.length * 3} stars${demo ? "" : ` · ${percent}%`}`}</small></div>
      </div>
      ${locked ? '<button type="button" class="btn primary continue" id="full-game">See the Full Game</button>' : ""}
      ${!action ? "" : `<button type="button" class="btn primary continue" id="continue"><span>${action.label || (completed ? "Continue" : "Play")}<small>${action.detail || blitzHint}</small></span><img class="glyph" src="assets/ui/next.webp" alt=""></button>`}
      <div class="world-map${percent === 100 ? " complete" : ""}" data-map="${campaignWorld}">
        ${locked ? "" : `<div class="map-pins">${levels.map((level,i) => `<button type="button"
          class="map-pin" data-map-level="${i}" ${unlocked(i) && canPlay(level) ? "" : "disabled"}
          aria-label="${level.name}"><img src="assets/ui/map_pin${hasStar(level) ? "_done" : ""}.webp" alt=""></button>`).join("")}</div>`}
      </div>
      ${locked ? `<p class="level-note">${worldHighlights[campaignWorld]}</p>` : `
      <div class="world-actions">
        <button class="btn" id="blitz"><img class="glyph" src="assets/ui/blitz.webp" alt="">${TH.BLITZ[campaignWorld].name}${demo ? blitzUsed() ? " · Full Game" : " · 1 free run" : ""}${demo && save.blitzBest ? ` · Best ${save.blitzBest}` : ""}</button>
        ${dailyPreview && campaignWorld === "bakery" ? '<button class="btn" id="daily"><img class="glyph" src="assets/ui/clock.webp" alt="">Daily Plate</button>' : ""}
        <button class="btn" id="skins"><img class="glyph" src="assets/ui/skins.webp" alt="">Skins</button>
        <button class="btn" id="stickers">Snack-opedia</button>
      </div>`}
      </div>
      ${taster ? `<div class="campaign-levels"><p class="level-note">Your free taste of Honey Harbour</p><div class="level-list">${card(taster,0)}</div></div>` : ""}
      ${locked ? "" : `<div class="campaign-levels">
        <p class="level-note">${demo ? "Earn a star on Breakfast Rush for free Zen. Full Game opens Zen everywhere in the app." : "Earn one star on a level to unlock its untimed Zen clear."}</p>
        <div class="level-list">${cards}</div>
        ${campaignWorld === "bakery" && (worldMap || hasStar(levels.at(-1))) ? `<button class="bonus-card level" id="eat-it-all"
          ${demo || bonusUnlocked() ? "" : "disabled"}><img src="assets/art/eat_it_all.webp" alt="">
          <span><strong>Eat It All</strong><small>${bonusUnlocked() ? "Four places · Patchwork rim" : "Full Game · Clear Bakery Hills first"}</small></span></button>` : ""}
      </div>`}
    </section>
    ${journey ? christmasCard : ""}
  </div>`);
  $("passport")?.addEventListener("click",()=>passport());
  $("tables")?.addEventListener("click",()=>action ? start(action.index,action.mode) : showFullGame());
  $("journey")?.addEventListener("click", () => start("journey","zen"));
  sheet.querySelectorAll("[data-level]").forEach(button =>
    button.addEventListener("click", () => start(Number(button.dataset.level))));
  sheet.querySelectorAll("[data-zen]").forEach(button =>
    button.addEventListener("click", () => start(Number(button.dataset.zen),"zen")));
  $("settings").addEventListener("click", settings);
  onWorldMap = true;
  $("full-game")?.addEventListener("click", showFullGame);
  $("continue")?.addEventListener("click",() => start(action.index,action.mode));
  $("skins")?.addEventListener("click", () => showSkins());
  $("stickers")?.addEventListener("click",showStickers);
  $("christmas")?.addEventListener("click",() => start("christmas"));
  $("christmas-zen")?.addEventListener("click",() => start("christmas","zen"));
  $("eat-it-all")?.addEventListener("click",() => start("eat-it-all"));
  sheet.querySelectorAll("[data-map-level]").forEach(pin =>
    pin.addEventListener("click",() => start(Number(pin.dataset.mapLevel))));
  sheet.querySelectorAll("[data-world]").forEach(button => button.addEventListener("click",() => {
    campaignWorld = button.dataset.world;
    home();
    sheet.querySelector('[aria-pressed="true"]')?.focus();
  }));
  sheet.querySelectorAll("[data-route]").forEach(button =>
    button.addEventListener("click",() => start(button.dataset.route)));
  $("blitz")?.addEventListener("click", () => start("blitz"));
  $("daily")?.addEventListener("click", () => {
    dailyRun = TH.dailyPlate(new Date());
    start("daily");
  });
  $("sheet-title").focus({ preventScroll: true });
  const mapIndex = lastTableByWorld.get(campaignWorld) ?? nextIndex;
  if (mapIndex > 0) {
    const row = sheet.querySelector(`[data-level="${mapIndex}"]`);
    const list = row?.closest(".level-list");
    if (journey && list) list.scrollTop = row.getBoundingClientRect().top-list.getBoundingClientRect().top;
    else row?.scrollIntoView({block:"nearest"});
  }
}

function showFullGame() {
  if (fullGame) { home(); return; }
  const paid = Object.values(TH.PAID_LEVELS).flat().filter(level => level.id !== TASTER.id).length;
  show(`<div class="offer"><header class="sheet-head"><h2 id="sheet-title" tabindex="-1">The Full Game</h2></header>
    <img class="offer-art" src="assets/art/full_game.webp" alt="A cake board nested on Mabel’s counter, kitchen and town">
    <div class="offer-maps">
      <figure><div class="world-map" data-map="harbour"></div><figcaption>Honey Harbour</figcaption></figure>
      <figure><div class="world-map" data-map="ridge"></div><figcaption>Chilli Ridge</figcaption></figure>
    </div>
    <ul class="checks offer-list">
      <li><img class="glyph" src="assets/ui/play.webp" alt="">${paid} more tables in two worlds</li>
      <li><img class="glyph" src="assets/ui/star_on.webp" alt="">Up to ${paid * 3} more stars</li>
      ${journey ? '<li><img class="glyph" src="assets/ui/skins.webp" alt="">All 18 Cosmic Journey areas and four rims to earn</li>' : ""}
      <li><img class="glyph" src="assets/ui/blitz.webp" alt="">Two more Blitz arenas</li>
      <li><img class="glyph" src="assets/ui/target.webp" alt="">Eat It All, a bonus table with four places</li>
      <li><img class="glyph" src="assets/ui/skins.webp" alt="">The Golden Vortex rim and two faces to earn</li>
    </ul>
    <p class="how">One purchase. No ads or subscriptions.</p>
    <div class="actions split">
      <button class="btn" id="back">Back</button>
      <button class="btn primary" id="buy">Get the Full Game</button>
    </div></div>`);
  onWorldMap = true;
  $("sheet-title").focus({preventScroll:true});
  $("back").addEventListener("click",home);
  $("buy").addEventListener("click",openFullGame);
}

function showPlaytests() {
  const descriptions = {
    order: "Fill Mabel’s order before time runs out.",
    chain: "Pop the soda and catch the falling cookies.",
    zen: "Clear the Breakfast Rush counter at your own pace."
  };
  const icons = { order: "target", chain: "frenzy", zen: "zen" };
  show(`<div class="home-screen">
    <div class="home-top">
      <h1 id="sheet-title" tabindex="-1"><img src="assets/art/title_logo.webp" alt="Tabletop Hole: Eat It All" width="1200" height="600" fetchpriority="high"></h1>
      <button class="icon" id="settings" aria-label="Settings"><img class="glyph" src="assets/ui/settings.webp" alt=""></button>
    </div>
    <section class="world" aria-labelledby="playtest-title">
      <div class="world-title"><img class="world-symbol" src="assets/ui/world_bakery.webp" alt="">
        <h2 id="playtest-title">Bakery playtest</h2></div>
      <div class="level-list">${Object.entries(TH.PLAYTESTS).map(([id, level]) => `
        <button type="button" class="level" data-playtest="${id}">
          <img class="glyph" src="assets/ui/${icons[id]}.webp" alt="">
          <span class="level-copy"><strong>${level.name}</strong><small>${descriptions[id]}</small></span>
        </button>`).join("")}</div>
    </section>
    <a class="btn skin-link" href="./">Bakery Hills levels</a>
  </div>`);
  sheet.querySelectorAll("[data-playtest]").forEach(button =>
    button.addEventListener("click", () => start(button.dataset.playtest)));
  $("settings").addEventListener("click", settings);
  $("sheet-title").focus({ preventScroll: true });
}

function showWorldTests() {
  const worlds = Object.entries(worldNames).filter(([world]) => world !== "bakery").map(([world,name]) => `
    <section class="world" aria-labelledby="world-${world}">
      <div class="world-title"><img class="world-symbol" src="assets/ui/${worldIcons[world]}.webp" alt="">
        <h2 id="world-${world}">${name}</h2></div>
      <div class="level-list">${Object.entries(TH.WORLD_TESTS).filter(([,level]) => level.world === world)
        .map(([id,level],index) => `<button type="button" class="level" data-world-test="${id}">
          <span class="level-copy"><strong>${level.name}</strong><small>${prototypeStep[index]}</small></span>
        </button>`).join("")}</div>
    </section>`).join("");
  show(`<div class="home-screen world-test-menu">
    <div class="home-top">
      <h1 id="sheet-title" tabindex="-1"><img src="assets/art/title_logo.webp" alt="Tabletop Hole: Eat It All" width="1200" height="600" fetchpriority="high"></h1>
      <button class="icon" id="settings" aria-label="Settings"><img class="glyph" src="assets/ui/settings.webp" alt=""></button>
    </div>
    ${worlds}
    <a class="btn skin-link" href="./">Bakery Hills levels</a>
  </div>`);
  sheet.querySelectorAll("[data-world-test]").forEach(button =>
    button.addEventListener("click",() => start(button.dataset.worldTest)));
  $("settings").addEventListener("click",settings);
  $("sheet-title").focus({preventScroll:true});
}

const demoRim = id => demo && !rimUnlocked(id) && (id === "golden" || id === "patchwork" || SKIN_STARS[id] > 36);
function showSkins(tab = "rim") {
  const total = totalStars();
  const nextRim = Object.entries(SKIN_STARS).find(([,need]) => need > total);
  const selected = selectedSkin();
  const currentFace = selectedFace();
  const rimTiles = () => [...Object.keys(CHRISTMAS_RIMS).filter(id => christmasOpen() || rimUnlocked(id)).map(id => [id,0]),
    ...Object.entries(SKIN_STARS),["golden",0],["patchwork",0],...(journey ? Object.keys(JOURNEY_RIMS).map(id=>[id,0]) : [])].map(([id,need]) =>
    `<button type="button" class="skin-tile" data-skin="${id}" aria-pressed="${id === selected}" ${rimUnlocked(id) || demoRim(id) ? "" : "disabled"}>
      <img src="${(JOURNEY_RIMS[id] || CHRISTMAS_RIMS[id]) && !view.manifest?.skins[id] ? rimIcon(id) : `assets/ui/skin_${id}.webp`}" width="64" height="64" alt=""><strong>${JOURNEY_RIMS[id]?.name || CHRISTMAS_RIMS[id]?.name || skinName(id)}</strong>
      ${rimUnlocked(id) ? "" : `<small>${demoRim(id) ? "Full Game" : JOURNEY_RIMS[id] ? (!ownsJourney() && JOURNEY_RIMS[id].area>SAMPLE_AREAS ? "Full Game" : JOURNEY_RIMS[id].hint) : CHRISTMAS_RIMS[id] ? CHRISTMAS_RIMS[id].hint : id === "golden" ? "Full Game" : id === "patchwork" ? "Clear Eat It All" : need + " stars"}</small>`}
    </button>`).join("");
  const faceTiles = () => Object.entries(FACES).map(([id,face]) => {
    const owned = faceUnlocked(id);
    return `<li class="skin-tile face-tile">
      <img src="assets/ui/face_${id}.webp" width="72" height="72" alt="">
      <strong>${face.name}</strong>
      ${owned ? `<button type="button" class="btn" data-face="${id}" aria-pressed="${id === currentFace}"
        aria-label="${id === currentFace ? "Equipped" : "Equip"} ${face.name}">${id === currentFace ? "Equipped" : "Equip"}</button>`
        : demo && (face.paid || id === "bobble" && blitzUsed()) ? `<a class="btn" href="/apps/tabletop-hole/">Full Game · ${face.hint}</a>`
        : `<small>${face.paid && !faceAccess() ? "Full Game · " : ""}${face.hint}</small>`}
    </li>`;
  }).join("");
  show(`<header class="sheet-head"><h2 id="sheet-title" tabindex="-1">Skins</h2>
    ${tab === "rim" ? `<p>${total} stars earned${nextRim ? ` · ${skinName(nextRim[0])} at ${nextRim[1]}` : ""}</p>` : ""}</header>
    <div class="seg skin-tabs" role="group" aria-label="Skin type">
      <button type="button" data-skin-tab="rim" aria-pressed="${tab === "rim"}">Rim</button>
      <button type="button" data-skin-tab="face" aria-pressed="${tab === "face"}">Face</button>
    </div>
    ${tab === "rim" ? `<div class="skin-grid">${rimTiles()}</div>` :
      `<p class="how">Meet Gulp, the very polite hole. Pick a face to wear.</p>
       ${eyesVisible() ? "" : '<p class="how">Mascot eyes are off in Settings.</p>'}
       <ul class="skin-grid face-grid">${faceTiles()}</ul>`}
    <div class="actions"><button class="btn primary" id="skin-done">Done</button></div>`);
  sheet.querySelectorAll("[data-skin-tab]").forEach(button => button.addEventListener("click", () => {
    showSkins(button.dataset.skinTab);
    sheet.querySelector('[data-skin-tab][aria-pressed="true"]')?.focus({preventScroll:true});
  }));
  sheet.querySelectorAll("[data-face]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.face;
    if (!faceUnlocked(id)) return;
    save.settings.face = id;
    applyFace();
    store();
    sound.play("tap");
    sheet.querySelectorAll("[data-face]").forEach(choice => {
      const active = choice === button;
      const label = active ? "Equipped" : "Equip";
      choice.textContent = label;
      choice.setAttribute("aria-pressed",String(active));
      choice.setAttribute("aria-label",`${label} ${FACES[choice.dataset.face].name}`);
    });
  }));
  sheet.querySelectorAll("[data-skin]:enabled").forEach(button => button.addEventListener("click", () => {
    if (demoRim(button.dataset.skin)) return mobile();
    save.settings.skin = button.dataset.skin;
    view.setSkin(save.settings.skin);
    store();
    sound.play("tap");
    sheet.querySelectorAll("[data-skin]").forEach(choice => choice.setAttribute("aria-pressed",String(choice === button)));
  }));
  $("skin-done").addEventListener("click",home);
  $("sheet-title").focus({preventScroll:true});
}

// The app sets data-build to its store version, such as "v1.2.1 (10)".
function buildLabel(kind = "build-label") {
  const build = document.documentElement.dataset.build;
  return build ? `<small class="${kind}">${build.replace(/[^\w .()-]/g, "")}</small>` : "";
}

function settings() {
  const s = save.settings;
  const seg = (key, name, opts) => `<span class="seg" role="group" aria-label="${name}" data-key="${key}">${opts.map(([v, label]) =>
    `<button type="button" data-v="${v}" aria-pressed="${String(key === "mascotEyes" ? eyesVisible() : s[key]) === String(v)}">${label}</button>`).join("")}</span>`;
  show(`<div class="settings-screen"><header class="sheet-head">
      <span class="panel-icon"><img class="glyph" src="assets/ui/settings.webp" alt=""></span>
      <h2 id="sheet-title" tabindex="-1">Settings</h2>
    </header>
    <div class="setting-list">
      <div class="row"><span><img class="glyph" src="assets/ui/sound_${s.sound ? "on" : "off"}.webp" alt="">Sound</span>
        ${seg("sound", "Sound", [[true, "On"], [false, "Off"]])}</div>
      <div class="row"><span><img class="glyph" src="assets/ui/vibe_${s.vibe ? "on" : "off"}.webp" alt="">Vibration</span>
        ${seg("vibe", "Vibration", [[true, "On"], [false, "Off"]])}</div>
      ${host ? `<div class="row"><span>Controls</span>${seg("controls", "Controls", [["touch", "Touch"], ["tilt", "Tilt"]])}</div>` : ""}
      <div class="row row-wrap"><span>Cinematic zoom</span>
        ${seg("zoom", "Cinematic zoom", [["device", "Device"], ["on", "On"], ["off", "Off"]])}</div>
      <div class="row"><span>Mascot eyes</span>
        ${seg("mascotEyes", "Mascot eyes", [[true, "On"], [false, "Off"]])}</div>
      <div class="row row-wrap"><span><img class="glyph" src="assets/ui/graphics.webp" alt="">Graphics</span>
        ${seg("gfx", "Graphics", [["auto", "Auto"], ["low", "Low"], ["mid", "Mid"], ["high", "High"]])}</div>
      <div class="row row-wrap"><span>Fit hints</span>
        ${seg("fitHints", "Fit hints", [["off", "Off"], ["tutorial", "Tutorial"], ["always", "Always"]])}</div>
      <div class="row"><span><img class="glyph" src="assets/ui/clock.webp" alt="">Frame meter</span>
        ${seg("fps", "Frame meter", [[true, "On"], [false, "Off"]])}</div>
    </div>
    <p class="how">Graphics now: ${view.tier}. Auto lowers detail if play slows down.</p>
    ${buildLabel("how")}
    <div class="actions"><button class="btn primary" id="done">Done</button>
      ${host ? '<button class="btn" id="settings-full-game">Full Game and Restore Purchases</button><button class="btn" id="privacy" role="link">Privacy policy</button>' : ""}</div></div>`);
  sheet.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    const key = b.parentElement.dataset.key, raw = b.dataset.v;
    s[key] = raw === "true" ? true : raw === "false" ? false : raw;
    store();
    if (key === "controls") tilt.recentre();
    if (key === "gfx") view.setTier(tierSetting());
    if (key === "sound") sound.setEnabled(s.sound);
    if (key === "vibe" && s.vibe) buzz(20);
    if (key === "mascotEyes") applyFace();
    settings();
    sheet.querySelector(`[data-key="${key}"] [aria-pressed="true"]`)?.focus();
  }));
  $("sheet-title").focus({ preventScroll: true });
  $("done").addEventListener("click", home);
  $("privacy")?.addEventListener("click",() => host.send("privacy"));
  $("settings-full-game")?.addEventListener("click",() => host.send("full-game", "settings"));
}

function orderName(type, quantity) {
  const name = TH.PROPS[type].name;
  return quantity === 1 || type === "popcorn" ? name : type === "chilli" ? "Chillies"
    : name.endsWith("y") ? name.slice(0,-1) + "ies" : name + "s";
}

function orderItems(order, collected) {
  return Object.entries(order).map(([type, quantity]) => {
    const count = collected?.[type] || 0;
    const name = orderName(type, quantity);
    const icon = `<img class="ingredient" alt="" src="assets/ui/ingredient_${type}.webp" width="22" height="22">`;
    if (!collected) return `<li>${icon}<span>${name}</span><b>${quantity}</b></li>`;
    return `<li class="${count === quantity ? "ok" : ""}">${icon}<span>${name}</span><b>${count}/${quantity}</b></li>`;
  }).join("");
}

function missingIngredients(order, collected) {
  return Object.entries(order).filter(([type, quantity]) => (collected[type] || 0) < quantity);
}

function orderCue(order, collected) {
  const missing = missingIngredients(order, collected);
  const ready = missing.filter(([type]) => TH.PROPS[type].minRadius <= game.hole.r);
  if (!ready.length) return "Eat smaller bites to grow for the order";
  if (ready.length > 1) return "Collect the ingredients below";
  const [[type, quantity]] = ready;
  const left = quantity - (collected[type] || 0);
  return `Collect ${left} ${orderName(type,left).toLowerCase()}`;
}

function updateOrderCounts() {
  $("order-counts").innerHTML = orderItems(game.level.order, game.goal.collected);
}

function objectives(L) {
  const check = (icon, label) => `<li><img class="glyph" src="assets/ui/${icon}.webp" alt="">${label}</li>`;
  const won = bit => save.earned[L.id] & bit ? ' <span class="won">Won</span>' : "", time = save.times[L.id];
  const mastery = (L.helped ? "" : check("clock", `Beat par in ${L.par} s${time == null ? "" : ` · best ${time.toFixed(1)} s`}${won(PAR)}`)) +
    check("golden", `Find the Golden Croissant${won(GOLD)}`);
  if (L.tray) return check("target","Swallow the giant muffin in 60 seconds") +
    check("clock","Optional shortcut · 3 strawberries and 2 sugar cubes");
  if (L.cart) return (L.crates ? check("frenzy","Pop the soda and eat all three crates") : "") +
    check("target",`Catch the ${L.crates ? "trolley" : "cake cart"} in ${L.time} s`) +
    check("clock","It parks for the last 10 seconds");
  if (L.goal === "clear") return check("zen", `Clear all ${game.goal.total} props at your own pace`);
  if (L.christmas) return check("target","Grow until you can swallow the Christmas tree") +
    check("clock",`Santa arrives in ${Math.floor(L.time / 60)}:${String(L.time % 60).padStart(2,"0")}`) +
    check("skins",save.christmas.fast ? (Number.isFinite(save.christmas.best) ? `Beat your best of ${save.christmas.best.toFixed(1)} s` : "Set a new best time")
      : save.christmas.cleared ? `Finish within ${L.par} s for the Elf rim` : "Win the Santa Suit rim");
  if (L.daily) {
    const best = bestDaily(L);
    return check("clock","Score as much as you can in 60 seconds") +
      (best ? check("star_on", `Personal best ${best.toLocaleString()}`) : "");
  }
  if (L.mode === "blitz") {
    const { bronze,silver,gold } = medalsFor(L), best = bestBlitz(L);
    return check("clock","Score as much as you can in 90 seconds") +
      check("target", `Bronze ${bronze.toLocaleString()} · Silver ${silver.toLocaleString()} · Gold ${gold.toLocaleString()}`) +
      (best ? check("star_on", `Personal best ${best.toLocaleString()}`) : "");
  }
  const extra = (L.layers || []).reduce((sum, layer) => sum + (layer.addTime || 0), 0);
  const deadline = check("clock", `${L.time} seconds`);
  if (L.goal === "finale") return check("target", `Swallow the ${TH.PROPS[L.landmark || L.town.landmark].name.toLowerCase()}`) +
    check("play","Finish with the delivery vehicle") + deadline + (L.campaign ? mastery : "");
  if (L.order) return orderItems(L.order) + (L.clearHoney ? check("target",L.clearHoney > 1 ? `Clear ${L.clearHoney} honey spills` : "Clear a honey spill") : "") +
    deadline + (L.campaign ? mastery : "");
  if (L.goal === "chain") return (L.useChilli ? check("play","Swallow a chilli") : "") +
    check("frenzy", "Topple the stacks with soda bursts") +
    check("target", `Collect ${game.goal.total - (L.useChilli ? 1 : 0)} stack ${L.world ? "crates" : "cookies"}`) +
    deadline + (L.campaign ? mastery : "");
  return check("target", openingTable ? `Swallow enough food to fill the goal bar in ${L.time} s` : extra ? `Reach the target in ${L.time} s, plus ${extra} s when the view opens up` : `Reach the target in ${L.time} s`) + mastery;
}

function start(i, mode, helped = false, checkpoint = null, back = home) {
  const inJourney = i === "journey" && journey && journeyLevel(journey,ownsJourney());
  if (inJourney) {
    syncMotion(false);
    mode="zen";
    if (checkpoint && checkpoint.stage>inJourney.layers.length) return;
  }
  const route = TH.REMIXES.find(r => r.id === i);
  if (route && (mode || !save.stars[route.parent] || (route.world || "bakery") !== campaignWorld)) return;
  if (host && !route && !inJourney && typeof i !== "number" && !["blitz","daily","eat-it-all","christmas"].includes(i)) return;
  if (demo) {
    if ((route && paidRoute(route)) || (i === "blitz" && blitzUsed()) || (mode === "zen" && i !== 0) || i === "eat-it-all") return mobile();
    if (!route && !["christmas","blitz"].includes(i) && !(Number.isInteger(i) && TH.LEVELS[i] && unlocked(i))) return;
  }
  if (i === "christmas" && !(mode === "zen" ? save.christmas.cleared : christmasOpen())) return;
  if (i === "eat-it-all" && !bonusUnlocked()) return;
  const level = inJourney || (route ? route : i === "daily" ? dailyRun : i === "eat-it-all" ? TH.EAT_IT_ALL : i === "christmas" ? TH.CHRISTMAS : i === "blitz" ? TH.BLITZ[campaignWorld]
    : TH.WORLD_TESTS[i] || TH.PLAYTESTS[i] || campaignLevels()[i]);
  if (!level || !canPlay(level)) return;
  if (host && typeof i === "number" && (mode === "zen" ? !hasStar(level) : !unlocked(i))) return;
  clearTimeout(resultsTimer);
  reveal.skip();
  levelIndex = i;
  game = TH.createGame({ level: helped ? { ...level, time: level.time + EXTRA_TIME, helped } : level, mode, checkpoint, validate:study?.valid, capture:study?.capture });
  const L = game.level;
  if (typeof i === "number") lastTableByWorld.set(campaignWorld,i);
  if (route) lastTableByWorld.set(campaignWorld,campaignLevels().findIndex(l => l.id === route.parent));
  openingTable = !!L.tray || typeof i === "number" && i < 3 && !L.world && !mode;
  steered = false;
  tutorialRun = i === 0 && !L.world && !mode && !save.fitTutorialDone && !save.stars[L.id];
  tutorialFadeAt = null;
  blockedProp = null;
  bumpAt = -Infinity;
  previousClock = null;
  growCueAt = -Infinity;
  clearTimeout(toastTimer);
  $("toast").classList.remove("on");
  view.build(game);
  christmasWon = []; christmasBest = save.christmas.best ?? null;
  ended = false; acc = 0; botMem = {}; botRand = TH.rng(save.plays * 31 + 7);
  resetStick();
  runStart = { stars: save.stars[L.id] || 0, bits: save.earned[L.id] || 0, time: save.times[L.id] ?? null, faces: unlockedFaces() };
  $("hud").classList.toggle("no-clock", L.time == null);
  $("clock-panel").hidden = L.time == null;
  $("gold-chip").hidden = !L.campaign || L.mode === "zen";
  $("parmark").hidden = !L.campaign || Boolean(L.goal);
  $("order-counts").hidden = !L.order;
  $("world-status").hidden = true;
  if (L.order) updateOrderCounts();
  if (L.campaign && !L.mode) {
    save.plays++;
    save.lastWorld = campaignWorld;
    store();
  }
  if (L.christmas && !save.christmas.started) { save.christmas.started = true; store(); }
  const {resume,places} = inJourney && !checkpoint ? journeyHistory(save,game,study.valid) : {};
  const choosing = resume || places?.size || (places && back !== home);
  const offerZoom = game.layers.length && view.reduceMotion.matches && !checkpoint;
  const explainZoom = offerZoom && save.settings.zoom === "device" && !save.settings.zoomSeen;
  const heading = choosing ? "Cosmic Journey" : inJourney ? "Cosmic Journey · " + (game.stage+1) + "/" + (game.layers.length+1) : route ? `${worldNames[campaignWorld]} · Bonus route` : L.christmas && !L.mode ? "Christmas table" : L.bonus ? "Bonus table" : L.daily ? "Daily Plate" : L.mode === "zen" ? "Zen Clear" : L.mode === "blitz" ? "Blitz arena"
    : L.campaign ? `${worldNames[campaignWorld]} · Level ${i + 1}` : worldNames[L.world] || "Bakery playtest";
  show(`<div class="level-intro${choosing ? " choose-place" : ""}"><header class="sheet-head">
      <span class="eyebrow">${heading}</span>
      <h2 id="sheet-title" tabindex="-1">${choosing ? "Choose a starting place" : L.name}</h2>
    </header>
    ${choosing ? "" : `<div class="host-note">
      <img src="${L.world ? `assets/art/host_${L.world}.webp` : "assets/art/host_mabel.webp"}" alt="" width="64" height="64">
      <div><strong>${L.host}</strong><p>“${L.journey ? "Start with crumbs. When the world pulls back, eat the little place you just left!" : L.line}”</p></div>
    </div>
    <ul class="checks objectives">${objectives(L)}</ul>`}
    ${places ? chapterMap(journey,save,places,resume,L.sample,assetURL) : ""}
    </div>
    <footer class="level-intro-actions">
    ${explainZoom ? `<p id="zoom-note" role="status">Your device reduces motion. Turn on cinematic zoom to see each new area unfold.</p>` : ""}
    ${L.sample ? '<button class="btn" id="unlock-journey">Full Game · All 18 areas</button>' : ""}
    ${resume ? `<button class="btn primary" id="continue-journey">Continue · ${game.layers[resume.stage-1].place}</button>` : ""}
    ${usingTilt() ? `<p class="how" id="tilt-intro">${tilt.centred ? "Tilt ready. Double-tap the table to recenter." : "Hold steady to centre Tilt. Double-tap the table to recenter."}</p>` : ""}
    <div class="actions split"${offerZoom ? ' style="grid-template-columns:1fr 1fr 1fr"' : ""}>
      <button class="btn" id="back"><img class="glyph" src="assets/ui/back.webp" alt="">Back</button>
      ${offerZoom ? `<button class="btn" id="preview-zoom" aria-pressed="${!reducedReveal()}">Zoom ${reducedReveal() ? "off" : "on"}</button>` : ""}
      <button class="btn primary" id="go"><img class="glyph" src="assets/ui/play.webp" alt="">${choosing ? "From plate" : "Start"}</button>
    </div></footer>`);
  $("sheet-title").focus({ preventScroll: true });
  // Learn the first neutral grip before Start, while the clock is stopped.
  // Subsequent tables can start with a steering lean already held.
  prepareTilt();
  function acknowledgeZoom() {
    if (explainZoom && !save.settings.zoomSeen) {
      save.settings.zoomSeen = true;
      store();
    }
  }
  function enterPlace(c) {
    acknowledgeZoom();
    start("journey","zen",false,c);
    resumePlay(); hud(); sound.unlock();
  }
  sheet.querySelectorAll("[data-replay-stage]").forEach(button=>button.onclick=()=>{
    const stage=Number(button.dataset.replayStage);
    if (!stage) $("go").click();
    else if (places.has(stage)) enterPlace(places.get(stage));
  });
  $("preview-zoom")?.addEventListener("click", ({currentTarget:button}) => {
    const enabled = reducedReveal();
    save.settings.zoom = enabled ? "on" : "off";
    save.settings.zoomSeen = true;
    store();
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "Zoom on" : "Zoom off";
    if ($("zoom-note")) setText("zoom-note", enabled
      ? "Cinematic zoom is on for Tabletop Hole. Your device settings are unchanged."
      : "Zoom is off. New areas will appear instantly.");
  });
  $("unlock-journey")?.addEventListener("click",openFullGame);
  $("continue-journey")?.addEventListener("click", () => enterPlace(resume));
  $("go").addEventListener("click", () => { acknowledgeZoom(); resumePlay(); hud(); sound.unlock(); });
  $("back").addEventListener("click", back);
  if (Q.get("bot")) { bot = Q.get("bot"); $("go").click(); }
}

function selectTableMusic() {
  let world = game.level.world || "bakery";
  if (game.level.journey && game.stage >= 4) world = game.stage >= 6 && game.stage < 11 ? "harbour" : "ridge";
  sound.select(game.level.christmas ? "christmas" : worldMusic[world]);
}

function resumePlay() {
  if (journey) {
    const adventure = game.level.journey ? "journey" : "tables";
    if (save.lastAdventure !== adventure || (game.level.journey && !save.journeyBest)) {
      save.lastAdventure = adventure;
      if (game.level.journey) discover(save,1);
      store();
    }
  }
  hide();
  $("hud").hidden = false;
  $("sizebar").hidden = false;
  paused = false;
  last = performance.now();
  syncMotion(true);
  coach();
  selectTableMusic();
}

function pause() {
  if (paused || ended) return;
  paused = true;
  resetStick();
  keys.clear();
  syncMotion(false);
  sound.select("menu");
  show(`<header class="sheet-head">
      <span class="panel-icon"><img class="glyph" src="assets/ui/pause.webp" alt=""></span>
      <h2 id="sheet-title" tabindex="-1">Paused</h2>
      <p>${game.level.name}${game.left == null ? "" : ` · ${Math.ceil(game.left)} s left`}</p>
      ${usingTilt() ? '<p>Tilt keeps its centre. Double-tap the table to recenter.</p>' : ""}
    </header>
    <div class="actions">
      <button class="btn primary" id="resume"><img class="glyph" src="assets/ui/play.webp" alt="">Resume</button>
      <div class="actions split">
        <button class="btn" id="restart"><img class="glyph" src="assets/ui/restart.webp" alt="">Restart</button>
        <button class="btn" id="quit"><img class="glyph" src="assets/ui/home.webp" alt="">Levels</button>
      </div>
    </div>`);
  $("sheet-title").focus({ preventScroll: true });
  $("resume").addEventListener("click", resumePlay);
  $("restart").addEventListener("click", () => start(levelIndex,game.level.mode,game.level.helped));
  $("quit").addEventListener("click", home);
}
$("pause").addEventListener("click", pause);
$("finish").addEventListener("click", () => {
  if (paused || ended) return;
  game.finish();
  onEvents(game.drain());
});
let christmasWon = [], christmasBest = null; // this run's new rims, and the time to beat
// Stars count from the moment they are earned, however the player leaves.
function bankStars() {
  const { level } = game;
  if (isBonus(level) && game.targetAt != null) {
    if (!save.eatItAll) { save.eatItAll = true; store(); sound.play("gold_plate"); }
    return;
  }
  if (level.christmas && !level.mode && game.targetAt != null) {
    christmasWon = [...christmasWon,...bankChristmas(save.christmas,game.targetAt,level.par)];
    store();
    return;
  }
  if (!level.campaign || level.mode || game.targetAt == null) return;
  bankRun(save,level.id,game.earned(),level.helped ? null : game.targetAt);
  store();
}
function lifecycle(active) {
  sound.setSuspended(!active);
  if (!active) {
    pause();
    syncMotion(false);
  } else if (paused && $("go")) prepareTilt();
}
document.addEventListener("visibilitychange", () => lifecycle(!document.hidden));
if (window.TabletopHoleHost) {
  window.TabletopHoleHost.lifecycle = lifecycle;
  window.TabletopHoleHost.back = () => {
    if ($("preview-back")) $("preview-back").click();
    else if ($("book-back")) $("book-back").click();
    else if (sheet.querySelector(".chapters") && veil.classList.contains("on")) $("back").click();
    else if (ending) endCoffee();
    else if (!paused && !ended) pause();
    else if ($("resume")) $("resume").click();
    else home();
  };
}

function finishPlaytest(r) {
  const goal = r.goal, win = goal ? goal.progress === goal.total : r.targetAt != null;
  const level = game.level;
  const headlines = { order: "Order filled!", chain: level.world ? "Crate stack cleared!" : "Cookie stack cleared!",
    clear: "Counter cleared!", finale: "Delivery complete!" };
  const tipped = game.tray?.released;
  const previous = level.parent && routeBest(save,level);
  if (level.parent && win) {
    bankRoute(save,level,r.targetAt,tipped);
    store();
  }
  const headline = win ? level.cart ? "Delivery caught!" : level.tray ? "Giant muffin swallowed!" : headlines[goal?.kind] || "Eat It All cleared!" : game.left === 0 ? "Time’s up" : "Try another route";
  sound.play(win ? "win" : "lose");
  buzz(win ? [20, 40, 20] : 60);
  const summary = level.parent && !level.tray ?
    `<li class="${win ? "ok" : ""}"><span>${win ? routePace(previous,r.targetAt) : "Time’s up"}</span><b>${win ? r.targetAt.toFixed(1)+" s" : "Try again"}</b></li>
      <li><span>${level.cart ? "Catch the cart at either stop" : level.bridge ? "The bell opens a safe crossing" : level.ferry ? "Wait where each raft stops" : "Pop the cans close together"}</span></li>`
    : level.tray ? `<li class="${win ? "ok" : ""}"><span>${tipped ? "Cookie tray" : "Picnic path"}</span><b>${win ? r.targetAt.toFixed(1)+" s" : "Time’s up"}</b></li>
      ${win ? '<li><span>' + routePace(previous,r.targetAt) + '</span></li>' : ""}
      <li><span>${tipped ? "Try the picnic path without the ticket" : "Tip the tray with 3 strawberries and 2 sugar cubes"}</span></li>`
    : !goal ? `<li><span>Furthest place</span><b>${r.place}</b></li>
      <li><span>Target</span><b>${Math.round(Math.min(1,r.mass / r.target)*100)}%</b></li>` :
    goal.kind === "order" ? orderItems(level.order, goal.collected) +
      (level.clearHoney ? `<li class="${goal.spills ? "ok" : ""}"><span>Honey cleared</span><b>${goal.spills || 0}/1</b></li>` : "")
    : level.world ? `<li class="${win ? "ok" : ""}"><span>${goal.kind === "finale" ? "Finale goals" : "Objectives completed"}</span><b>${goal.progress}/${goal.total}</b></li>`
    : goal.kind === "chain" ? `<li class="${goal.toppled ? "ok" : ""}"><span>Stack</span><b>${goal.toppled ? "Toppled" : "Still standing"}</b></li>
      <li class="${win ? "ok" : ""}"><span>Stack cookies</span><b>${goal.progress}/${goal.total}</b></li>`
    : `<li class="ok"><span>Props cleared</span><b>${goal.progress}/${goal.total}</b></li>`;
  resultsTimer = setTimeout(() => {
    show(`<header class="sheet-head result-head">
        <span class="eyebrow">${game.level.name}</span>
        <h2 id="sheet-title" tabindex="-1">${headline}</h2>
      </header>
      <ul class="checks results">${summary}</ul>
      <div class="actions split">
        <button class="btn primary" id="again">Play again</button>
        <button class="btn" id="menu">${level.parent ? "Levels" : "Playtest menu"}</button>
      </div>`);
    $("sheet-title").focus({ preventScroll: true });
    $("again").addEventListener("click", () => start(levelIndex,game.level.mode));
    $("menu").addEventListener("click", home);
  }, 600);
}

function finishChristmas(r) {
  const won = r.targetAt != null, c = save.christmas;
  const faster = won && christmasBest != null && r.targetAt < christmasBest;
  store();
  sound.select("menu");
  sound.play(won ? "win" : "lose");
  if (christmasWon.length) sound.play("gold_plate",1,640);
  buzz(won ? [20,40,20,40,60] : 60);
  const rims = christmasWon.map(id => CHRISTMAS_RIMS[id].name);
  resultsTimer = setTimeout(() => {
    show(`<header class="sheet-head result-head">
        <span class="eyebrow">${game.level.name}</span>
        <h2 id="sheet-title" tabindex="-1">${won ? "You ate Christmas!" : game.stage ? "Santa’s here!" : "Santa wants his supper!"}</h2>
        <p>${won ? "“I’d better bake another batch before Santa lands!”" : game.stage ? "Grow a little more and the tree will fit." : "Start with the crumbs, then work up to the gingerbread."}</p>
      </header>
      <ul class="checks results">
        <li class="${won ? "ok" : ""}"><span>Christmas tree</span><b>${won ? "Swallowed" : "Still standing"}</b></li>
        ${won ? `<li class="${r.targetAt <= r.par ? "ok" : ""}"><span>${faster ? "New best time" : "Time"}</span><b>${r.targetAt.toFixed(1)} s</b></li>` : ""}
        ${won && !c.fast ? `<li><span>Elf rim</span><b>Finish within ${r.par} s</b></li>` : ""}
      </ul>
      ${rims.length ? `<div class="face-reward"><p><strong>${rims.join(" and ")}</strong> unlocked</p>
        <button type="button" class="btn" id="reward-skins">View Skins</button></div>` : ""}
      <div class="actions split">
        <button class="btn primary" id="again">Play again</button>
        <button class="btn" id="menu">Levels</button>
      </div>`);
    $("sheet-title").focus({ preventScroll: true });
    $("again").addEventListener("click",() => start("christmas"));
    $("menu").addEventListener("click",home);
    $("reward-skins")?.addEventListener("click",() => showSkins());
  },700);
}

function faceReward(previous) {
  const earned = unlockedFaces().filter(id => !previous.includes(id));
  return earned.length ? `<div class="face-reward">
    <p><strong>${earned.map(id => FACES[id].name).join(" and ")}</strong> unlocked</p>
    <button type="button" class="btn" id="reward-skins">View Skins</button>
  </div>` : "";
}

let ending=null;
function discardCoffee() {
  ending?.scene?.dispose();
  ending=null;
  $("coffee-skip").hidden=true;
}
function endCoffee() {
  if (!ending) return;
  const done=ending.done;
  discardCoffee();
  done();
}
$("coffee-skip").addEventListener("click",endCoffee);

function finishJourney(r) {
  const sample=game.level.sample;
  const first=!save.coffeeReturned;
  if (sample) save.journeySampleCleared=true;
  else {
    delete save.journey;
    // Keep the independent sample cursor for a later change in ownership.
    save.coffeeReturned=true;
    discover(save,19);
  }
  store();
  sound.select("menu");
  sound.play("win");
  buzz([20,40,20]);
  function result() {
    show(`${sample ? "" : `<div class="finish-banner"><img alt="" src="${assetURL("assets/art/journey/galaxies.webp")}"><strong>Universe swallowed!</strong></div>`}
      <header class="sheet-head">
      <span class="eyebrow">${sample ? "✓ Breakfast stamped" : "✓ 6 chapters · 18 areas"} · ${r.eaten}/${r.total} objects</span>
      <h2 id="sheet-title" tabindex="-1">${sample ? "Kitchen cleared!" : "Back at Mabel’s"}</h2>
      <p>${sample ? "Keep your Honeycomb rim. Full Game continues beyond the kitchen." : "“All that in one cup of coffee?” — Mabel Crumb"}</p>
      ${sample ? "" : `<strong>Largest bite · Black hole</strong>
      <p>${first ? "Mabel’s Mocha rim unlocked! · " : ""}${passportStats().rims.length}/4 Journey rims earned</p>`}
      </header>
      <div class="actions">
      ${sample ? '<button class="btn journey-trailer" id="preview-tour">▶ Preview the universe</button>' : ""}
      <button class="btn primary" id="journey-reward">${sample ? "Full Game · All 18 areas" : "View earned rims"}</button>
      ${sample ? "" : '<button class="btn" id="finish-book">Universe Passport</button>'}
      <div class="actions split"><button class="btn" id="again">Replay</button>
      <button class="btn" id="menu">Back to tables</button></div></div>`);
    $("sheet-title").focus({preventScroll:true});
    $("finish-book")?.addEventListener("click",()=>passport(result));
    $("preview-tour")?.addEventListener("click",()=>previewJourney(show,()=>{
      result();
      $("preview-tour").focus({preventScroll:true});
    },openFullGame,()=>view.reduceMotion.matches || reducedReveal()));
    $("journey-reward").addEventListener("click",sample ? openFullGame : ()=>showSkins("rim"));
    $("again").addEventListener("click",()=>start("journey","zen"));
    $("menu").addEventListener("click",home);
  }
  if (sample) return fullGame ? start("journey","zen") : result();
  $("hud").hidden=$("sizebar").hidden=$("steering").hidden=true;
  $("toast").classList.remove("on");
  delete $("coffee-skip").dataset.settled;
  $("coffee-skip").hidden=false;
  ending={elapsed:0,done:result};
}

function finishMode(r) {
  const level = game.level, zen = level.mode === "zen";
  const before = unlockedFaces();
  const previous = zen ? 0 : level.daily ? bestDaily(level) : bestBlitz(level);
  if (level.daily) save.dailyBests[level.id] = Math.max(previous,r.score);
  else if (zen) save.zen[level.id] = true;
  else if (level.world) save.paidBlitz[level.world] = Math.max(previous,r.score);
  else { save.blitzTried = true; save.blitzBest = Math.max(previous,r.score); }
  const reward = faceReward(before);
  store();
  sound.select("menu");
  sound.play("win");
  buzz([20,40,20]);
  const medal = zen || level.daily ? "" : blitzMedal(level,r.score);
  const score = zen ? `<li class="ok"><span>Props cleared</span><b>${r.eaten}/${r.total}</b></li>`
    : `<li><span>Score</span><b>${r.score.toLocaleString()}</b></li>
      ${r.eaten === r.total ? '<li class="ok"><span>Table clear</span><b>Time bonus earned</b></li>' : ""}
      <li><span>Personal best</span><b>${(level.daily ? bestDaily(level) : bestBlitz(level)).toLocaleString()}</b></li>`;
  resultsTimer = setTimeout(() => {
    show(`<header class="sheet-head result-head">
        <span class="eyebrow">${level.name}</span>
        <h2 id="sheet-title" tabindex="-1">${zen ? "Counter cleared!" : level.daily ? "Plate finished!" : medal ? medal + " medal" : "Blitz finished!"}</h2>
        ${!zen && r.score > previous ? "<p>New personal best</p>" : ""}
        ${r.place ? `<p>Reached ${r.place}</p>` : ""}
      </header>
      <ul class="checks results">${score}</ul>
      ${reward}
      <div class="actions split">
        <button class="btn primary" id="again">Play again</button>
        <button class="btn" id="menu">Levels</button>
      </div>`);
    $("sheet-title").focus({ preventScroll: true });
    if (level.id === "bakery-blitz" && blitzUsed()) $("again").textContent = "Unlimited Blitz in Full Game";
    $("again").addEventListener("click",() => start(levelIndex,level.mode));
    $("menu").addEventListener("click",home);
    $("reward-skins")?.addEventListener("click",() => showSkins("face"));
  },600);
}

function finish(r) {
  ended = true; paused = true;
  resetStick();
  syncMotion(false);
  const level = game.level;
  if (isBonus(level) && r.targetAt != null && !save.eatItAll) {
    save.eatItAll = true;
    store();
    sound.play("gold_plate");
  }
  if (level.journey) return finishJourney(r);
  const widest = r.width > save.widest;
  if (widest) save.widest = r.width;
  if (level.mode) {
    finishMode(r);
    return;
  }
  if (level.christmas) {
    finishChristmas(r);
    return;
  }
  if (!level.campaign) {
    sound.select("menu");
    finishPlaytest(r);
    return;
  }
  const L = level, prev = runStart.stars;
  const before = runStart.faces;
  bankRun(save,L.id,r.earned,L.helped ? null : r.targetAt);
  losses.set(L.id,r.stars ? 0 : (losses.get(L.id) || 0) + 1);
  const help = !r.stars && losses.get(L.id) >= LOSSES_FOR_HELP;
  const newBits = r.earned & ~runStart.bits, owned = save.earned[L.id] || 0;
  const bestTime = r.targetAt != null && !L.helped && runStart.time != null && r.targetAt < runStart.time;
  save.best[L.id] = Math.max(save.best[L.id] || 0, r.goal ? r.goal.progress : r.mass);
  save.rules = TH.RULES_VERSION;
  const reward = faceReward(before);
  store();
  sound.select("menu");
  sound.play(r.stars ? "win" : "lose");
  if (newBits) sound.play(hasPlate(save,L.id) ? "gold_plate" : "star_"+Math.max(1,save.stars[L.id]),1,640);
  buzz(r.stars > 0 ? [20, 40, 20, 40, 60] : 60);
  const following = campaignLevels()[levelIndex + 1];
  const showNext = r.stars > 0 && following && unlocked(levelIndex + 1) && canPlay(following);
  const showOffer = r.stars > 0 && following && !canPlay(following);
  const nextTable = showNext ? campaignLevels()[levelIndex + 1].name : "";
  const nextWorld = worldMap && r.stars > 0 && !following ? {bakery:"harbour",harbour:"ridge"}[campaignWorld] : null;
  const headline = r.finale ? `You ate ${worldNames[campaignWorld]}!` : r.stars === 0 ? "Not quite!"
    : r.goal?.kind === "order" ? "Order filled!" : r.goal?.kind === "chain" ? L.world ? "Crate stacks cleared!" : "Cookie stacks cleared!"
    : r.cleared >= 0.999 ? "Counter cleared!" : "Target reached!";
  const objective = L.order ? orderItems(L.order,r.goal.collected) + (L.clearHoney
      ? `<li class="${r.goal.spills === L.clearHoney ? "ok" : ""}"><span>Honey cleared</span><b>${r.goal.spills || 0}/${L.clearHoney}</b></li>` : "")
    : r.goal ? `<li class="${r.targetAt != null ? "ok" : ""}"><span>${r.goal.kind === "finale" ? "Delivery goals"
      : L.world ? "Stack objectives" : "Stack cookies"}</span><b>${r.goal.progress}/${r.goal.total}</b></li>`
    : `<li class="${r.targetAt != null ? "ok" : ""}"><span>Target</span><b>${Math.round(Math.min(1,r.mass / r.target) * 100)}%</b></li>`;
  const missing = L.order ? missingIngredients(L.order,r.goal.collected).map(([type, quantity]) => {
      const left = quantity - (r.goal.collected[type] || 0);
      return `${left} ${orderName(type,left).toLowerCase()}`;
    }) : [];
  if (L.clearHoney && (r.goal.spills || 0) < L.clearHoney) missing.push("clear the remaining honey");
  const replay = r.stars ? replayGoal(save,L,zenFree(L)) : null;
  const resultTip = r.stars === 0 ? missing.length ? `Still needed · ${missing.join(", ")}`
    : L.goal === "chain" ? !r.goal.toppled ? "Grow until the soda fits, then pop it by the stack." : "Grow a little more to swallow the loose pieces."
    : L.town ? "Grow on the table to reach the final delivery." : "Start with crumbs, then swallow bigger bites to fill the goal bar."
    : replay?.label || (hasPlate(save,L.id) ? "Gold plate earned!" : "");
  const nextRim = Object.entries(SKIN_STARS).find(([,need]) => need > totalStars() && (fullGame || !host || need <= 36));
  const rimGap = nextRim && nextRim[1] - totalStars();
  const rewardLine = r.stars && !prev && RECIPES[L.id] ? `<p class="next-reward">Recipe earned · ${RECIPES[L.id]} in Snack-opedia</p>`
    : r.stars && rimGap > 0 ? `<p class="next-reward">${rimGap} more star${rimGap === 1 ? "" : "s"} for the ${skinName(nextRim[0])} Rim</p>` : "";
  const starSlots = [[GOAL,"Goal"],[PAR,"Par"],[GOLD,"Golden Croissant"]];
  resultsTimer = setTimeout(() => {
    show(`<div class="campaign-result-details" tabindex="0" role="region" aria-label="Level results">
      <header class="sheet-head result-head">
        <span class="eyebrow">${L.name}</span>
        <h2 id="sheet-title" tabindex="-1">${headline}</h2>
        ${resultTip ? `<p>${resultTip}</p>` : ""}
        <div class="big-stars" role="img" aria-label="${save.stars[L.id] || 0} of 3 stars">${starSlots.map(([bit,label]) => `<span class="${newBits & bit ? "on" : ""}"><img alt="" src="assets/ui/star_${owned & bit ? "on" : "off"}.webp"><small>${label}</small></span>`).join("")}</div>
        ${rewardLine}
      </header>
      <div class="result-rows"><ul class="checks results">
        ${objective}
        <li class="${r.earned & PAR ? "ok" : ""}"><span>${L.helped ? "Time, with extra seconds" : bestTime ? "New best time" : "Par time"}</span><b>${r.targetAt != null ? r.targetAt.toFixed(1) + (L.helped ? " s" : " / ") : L.helped ? "–" : ""}${L.helped ? "" : r.par + " s"}</b></li>
        <li class="${r.golden ? "ok" : ""}"><span>Golden Croissant</span><b>${r.earned & GOLD ? "Found" : r.golden ? "Found, goal missed" : runStart.bits & GOLD ? "Found before" : "Missed"}</b></li>
      </ul>
      ${reward}
      ${!host && r.stars && levelIndex === 11 ? '<p><a class="btn" href="/apps/tabletop-hole/">Play on mobile · No ads</a></p>' : ""}
      <div class="stats">
        <span><b>${r.eaten}/${r.total}</b> swallowed</span>
        <span><b>${sizeText(r.width)}</b> wide${widest ? " · new best" : ""}</span>
        ${L.layers ? `<span>Reached <b>${r.place}</b></span>` : `<span><b>${r.frenzies}</b> frenz${r.frenzies === 1 ? "y" : "ies"}</span>`}
      </div>
      ${L.world ? "" : '<figure class="cellar"><img src="assets/art/crumb_cellar.webp" width="1024" height="768" alt=""><figcaption>Crumb Cellar</figcaption></figure>'}
      ${r.stars && !prev && zenFree(L) && !replay?.mode ? '<button class="btn" id="try-zen"><img class="glyph" src="assets/ui/zen.webp" alt="">Zen unlocked</button>' : ""}
      </div></div>
      <div class="campaign-result-actions${nextTable || help || showOffer || nextWorld ? " opening-next" : ""}">
        ${showNext ? `<button class="btn primary" id="next">${nextTable ? `<span>Next<small>${nextTable}</small></span>` : "Next level"}<img class="glyph" src="assets/ui/next.webp" alt=""></button>` : ""}
        ${showOffer ? '<button class="btn primary" id="offer">See the Full Game</button>' : ""}
        ${help ? `<button class="btn primary" id="help"><span>Retry<small>${EXTRA_TIME} extra seconds</small></span></button>` : ""}
        ${nextWorld ? `<button class="btn primary" id="next-world">Visit ${worldNames[nextWorld]}</button>` : ""}
        <button class="btn ${showNext || nextWorld || showOffer || help ? "" : "primary"}" id="again"><img class="glyph" src="assets/ui/restart.webp" alt="">${replay?.mode ? "Play Zen" : r.stars ? "Play again" : "Retry"}</button>
        <button class="btn" id="menu"><img class="glyph" src="assets/ui/home.webp" alt="">Levels</button>
      </div>`);
    $("sheet-title").focus({ preventScroll: true });
    $("again").addEventListener("click", () => start(levelIndex,replay?.mode));
    $("menu").addEventListener("click", home);
    $("reward-skins")?.addEventListener("click",() => showSkins("face"));
    $("try-zen")?.addEventListener("click", () => start(levelIndex,"zen"));
    if (showNext) $("next").addEventListener("click", () => {
      start(levelIndex + 1);
      if (!reducedReveal()) sheet.querySelector(".level-intro")?.animate(
        [{opacity:.3, transform:"translateY(14px)"}, {opacity:1, transform:"translateY(0)"}],
        {duration:850, easing:"cubic-bezier(.2,.75,.25,1)"});
    });
    $("offer")?.addEventListener("click",showFullGame);
    $("help")?.addEventListener("click",() => start(levelIndex,undefined,true));
    $("next-world")?.addEventListener("click",() => { campaignWorld = nextWorld; home(); });
  }, r.finale ? 1400 : 700);
}

if (!host && Q.has("tune")) void import("./dev/tune.js").then(m => m.tune(TH.BALANCE,CAMERA));

const want = Number(Q.get("level"));
if (study?.preview) start("journey","zen");
else if (Q.get("christmas") === "play") start("christmas");
else if (want >= 1 && want <= campaignLevels().length) start(want - 1);
else home();

if (host) {
  host.updateAccess = unlocked => {
    if (fullGame === (unlocked === true)) return;
    fullGame = unlocked === true;
    void view.setSkin(selectedSkin());
    applyFace();
    if (fullGame && game?.level.sample && veil.classList.contains("on") && ($("unlock-journey") || $("journey-reward"))) {
      start("journey","zen");
      return;
    }
    const lost = !fullGame && game && (isBonus(game.level) || !canPlay(game.level) ||
      (game.level.journey && !game.level.sample));
    if (onWorldMap || lost || $("book-back")) {
      if (lost) {
        paused = true;
        syncMotion(false);
        ended = true;
        game = TH.createGame({ level: 0 });
        view.build(game);
      }
      home();
    } else if ($("skin-done")) showSkins(sheet.querySelector('[data-skin-tab][aria-pressed="true"]')?.dataset.skinTab);
  };
  host.send("ready", { paidLevels:Object.values(TH.PAID_LEVELS).flat().length });
}
