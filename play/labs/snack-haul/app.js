import { WINTER_PAINTS, WINTER_TOPPERS, migrateWinterSave, seasonProgress, seasonStars, canStartWinter, winterGoals, finishWinter } from "./winter.mjs";
// Snack Haul app shell: saves, menus, audio, the driving loop and progression.
import { World3D } from "./render3d.js";
import { Assets, loadAssets, soundData, has, url, hasModel } from "./assets.js";

const SH = window.SnackHaul;
const KEY = "sp_snackhaul_v1";
const $ = (id) => document.getElementById(id);
const ui = $("ui"), veil = $("veil"), sheet = $("sheet"), driveEl = $("drive"), canvas = $("view");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// ════ Save ════════════════════════════════════════════════════════
// ════ The Android app: the game runs in a WebView there ════════════
// The app keeps its own copy of the save, outside the WebView, and passes it in
// as SNACKHAUL_NATIVE_SAVE before the page loads. On the website none of this exists.
const nativeApp = typeof window !== "undefined" && window.ReactNativeWebView ? window.ReactNativeWebView : null;
function tellApp(msg) { if (nativeApp) { try { nativeApp.postMessage(JSON.stringify(msg)); } catch (e) { /* the game carries on */ } } }

// The newer of the WebView's copy and the app's copy wins.
function load() {
  let local = null, kept = null;
  try { local = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* no local save */ }
  try { kept = window.SNACKHAUL_NATIVE_SAVE ? JSON.parse(window.SNACKHAUL_NATIVE_SAVE) : null; } catch (e) { /* no app save */ }
  if (kept && (!local || (kept.savedAt || 0) > (local.savedAt || 0))) return kept;
  return local || {};
}
const DEFAULTS = { tries: {}, offers: {}, driver: "corgi", topper: "", coins: 0, stars: {}, best: {}, express: {}, upgrades: {}, trucks: ["pickup"], truck: "pickup", achieved: {}, daily: { last: "", streak: 0 }, tutorial: 0, sound: true, quality: "auto", shake: true, days: [], medal: {}, ghost: {}, long: {}, jobs: { date: "", got: {}, paid: {} }, gifts: {}, challenge: {}, ghostOn: true, music: true, haptics: true, pro: false, v: 1, rival: {}, ghostWins: {}, crumb: {}, sfxVol: 1, musicVol: 1, hornButton: true, bigText: false, lassos: 0, lassoAuto: true, orders: {}, parts: 0, mastery: {}, paint: {}, extras: [], longBest: {}, longMile: {}, cup: { week: "", top: 0, best: {}, paid: {} }, week: { key: "", got: 0, paid: false } };
const save = Object.assign({}, DEFAULTS, load());
migrateWinterSave(save);
// 1.0.2 rebuilt the first roads. Stars, medals and challenges stay; best times,
// ghosts and Weekly Cup times from the old roads would not compare, so they go.
function migrateRoads() {
  // Each designed road has a version (rev). When it changes, that road's best time,
  // ghost and Weekly Cup time go; stars, medals and challenges stay.
  const seen = save.roadRev || (save.roadRev = {});
  const legacy = (save.roads || 0) >= 2;
  Object.keys(SH.ROADS).forEach((id) => {
    const rev = SH.ROADS[id].rev || 1;
    if ((seen[id] || (legacy && FIRST_MILE.includes(id) ? 2 : 1)) === rev) { seen[id] = rev; return; }
    if (save.ghost[id] && (save.ghost[id].rev || 1) !== rev) delete save.ghost[id];
    delete save.best[id];
    if (save.cup && save.cup.best) delete save.cup.best[id];
    seen[id] = rev;
  });
  // Anyone who already earned stars on Bakery Hills 3 got the straps gift.
  if (save.stars["bakery-3"] || save.stars["bakery-4"]) save.gifts.straps = true;
  save.roads = 2;
}
// The roads 1.0.2 rebuilt, for saves migrated before versions were tracked per road.
const FIRST_MILE = ["bakery-1", "bakery-2", "bakery-3", "bakery-4", "bakery-5", "bakery-6", "bakery-7", "bakery-8", "dunes-1", "dunes-2"];
migrateRoads();
if (save.bigText) document.documentElement.classList.add("big-text");
const deviceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
// Keep the legacy shake key for saved motion choices. Camera impacts are independent.
function syncMotion() {
  if (!world) return;
  world.reduceMotion = !save.shake;
  world.cameraShake = save.shake && save.cameraShake !== false;
  if (!world.cameraShake) world.shake = 0;
}
// A fresh save uses Full unless the device requests less motion. A saved
// Device default choice (false) stays distinct from a fresh save (undefined).
function motionMode() {
  if (save.motionPicked === true) return save.shake ? "1" : "0";
  if (save.motionPicked === false || deviceMotion?.matches) return "device";
  return "1";
}
function applyDeviceMotion() {
  const mode = motionMode();
  save.shake = mode === "device" ? !deviceMotion?.matches : mode === "1";
}
applyDeviceMotion();
// Pedals: size, see-through and layout (Q11).
function applyPedals() {
  const c = document.documentElement.classList;
  c.toggle("pedals-large", save.pedalSize === "large");
  c.toggle("pedals-clear", save.pedalClear === true);
  c.toggle("pedals-swap", save.pedalLayout === "swap");
  c.toggle("pedals-one", save.pedalLayout === "one");
}
applyPedals();
save.stats = Object.assign({ deliveries: 0, crates: 0, eggs: 0, metres: 0, earned: 0, failed: 0, bestAir: 0, topSpeed: 0, melons: 0, cakes: 0, popcorn: 0, coldIcecream: 0, bridges: 0, landings: 0, longBest: 0, longMetres: 0, contracts: 0, tuktukAway: 0, bonusLoads: 0, deepParks: 0, nearParks: 0 }, save.stats);
function persist() {
  save.savedAt = Date.now();
  const json = JSON.stringify(save);
  try { localStorage.setItem(KEY, json); } catch (e) { /* plays on without storage */ }
  tellApp({ type: "save", data: json });
}
function buzz(kind) { if (save.haptics) tellApp({ type: "haptic", kind }); }
// Vibration in the app: losses and hard hits, never coins (too often).
const BUZZ = { lost: "warning", broken: "warning", ruined: "warning", dock: "heavy", pickup: "light", bonus: "light" };
function buzzFor(ev) { if (BUZZ[ev.type]) buzz(BUZZ[ev.type]); else if (ev.type === "land" && ev.air > 0.6) buzz("medium"); }

function localDate(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
// The Monday that starts this week, as a local date.
const params = new URLSearchParams(location.search);
const previewDate = params.get("date");
function eventDate() {
  if (((!nativeApp && localHost) || window.SNACKHAUL_DEBUG) && /^\d{4}-\d{2}-\d{2}$/.test(previewDate || "")) {
    const value = new Date(previewDate + "T12:00:00");
    if (localDate(value) === previewDate) return value;
  }
  return new Date();
}
const winterAccess = () => SH.winterAccess(eventDate(), !paywalled());
const currentEvent = () => SH.activeEvent(eventDate());
const decemberDressing = () => eventDate().getMonth() === 11;
const sleighOwned = () => save.trucks.includes("sleigh");
function drivingTruck() {
  if (save.truck === "sleigh" && (!sleighOwned() || !currentEvent())) return "pickup";
  if (!ownsTruck(save.truck)) return "pickup";
  return save.truck;
}
const menuMusic = () => decemberDressing() ? "music_winter_menu" : "music_menu";
function weekKey() { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return localDate(d); }
const level = (id) => save.upgrades[id] || 0;
const totalStars = () => Object.values(save.stars).reduce((n, v) => n + v, 0);
// ════ The full-game unlock (in the apps only) ═══════════════════════
// Web and mobile share access limits. Only a local filming session can bypass them.
const FREE_TRUCKS = SH.ACCESS.trucks;
const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const localFullWeb = !nativeApp && localHost && params.get("full") === "1";
const fullWeb = localFullWeb;
const crewPro = () => nativeApp ? !!save.pro : localFullWeb;
const ownsTruck = (id) => id === "rooute" ? crewPro() : save.trucks.includes(id) && !truckPaid(id);
delete save.webFull;
const PLAY_URL = "https://play.google.com/store/apps/details?id=com.snackpackuniverse.snackhaul&referrer=utm_source%3Dwebsite%26utm_medium%3Dweb-demo%26utm_campaign%3Dsnack-haul";
// iPhone and iPad get the App Store: the website demo links to its listing, and
// the iOS app (a WKWebView, whose user agent says iPhone or iPad) names it while buying.
// iPadOS reports a Mac user agent; touch points tell the two apart.
const APP_STORE_URL = "https://apps.apple.com/us/app/snack-haul-truck-driving-game/id6839986643";
const appleDevice = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const STORE_URL = appleDevice ? APP_STORE_URL : PLAY_URL;
const STORE_NAME = appleDevice ? "the App Store" : "Google Play";
// ════ The web trial (website only, never in the apps) ══════════════
// A visitor has minutes, not evenings, so the trial starts them with upgrades, every free
// road and Test Drive open, and a first road with a big drop. The apps run from file:// in
// a WebView that has ReactNativeWebView, so either check alone keeps this out of them.
const webTrial = !nativeApp && location.protocol !== "file:" && !fullWeb && !save.pro;
const TRIAL_LEVEL = 3, TRIAL_START = "bakery-3";
const CREW_IN_APPS = true;
const releasedTruckCount = SH.TRUCKS.length;
if (webTrial && !save.gifts.webTrial) {
  SH.UPGRADES.forEach((u) => { save.upgrades[u.id] = Math.max(save.upgrades[u.id] || 0, TRIAL_LEVEL); });
  save.gifts = Object.assign({}, save.gifts, { webTrial: true, straps: true });
}
const roadOpen = (d) => (webTrial && ((!d.region && d.side && !d.after) || SH.isFree(d.id))) || SH.isOpen(d.id, save.stars);
// A computer can't install either one directly, so it gets both links.
function storeLinks(primary = true) {
  const phone = appleDevice || /Android/.test(navigator.userAgent);
  const all = [[APP_STORE_URL, "App Store"], [PLAY_URL, "Google Play"]];
  return (phone ? all.filter(([url]) => url === STORE_URL) : all).map(([url, name]) =>
    `<a class="btn${primary ? " primary" : ""} store-link" href="${url}" target="_blank" rel="noopener">${phone ? "Get the app" : "Get it on " + (name === "App Store" ? "the " : "") + name}</a>`).join("");
}
const paywalled = () => !fullWeb && !save.pro;
const routePaid = (d) => paywalled() && SH.locked(d, save.tries, weekKey());
// A Test Drive opens at a number of Bakery Hills stars, and is for players without the full game.
const testOpen = (t) => webTrial || regionStars(0) >= t.at;
// A region is paid when none of its roads are free.
const regionPaid = (r) => r > 0 && paywalled() && !SH.DELIVERIES.some((d) => d.region === r && SH.isFree(d.id));
const truckPaid = (id) => id === "rooute" ? !crewPro() : paywalled() && id !== "sleigh" && !FREE_TRUCKS.includes(id);
const billing = { ready: false, price: "", busy: false, note: "" };
const regionReached = (r) => roadOpen(SH.DELIVERIES.find((d) => d.region === r));
const regionOpen = (r) => !regionPaid(r) && regionReached(r);
// Regions open in full, for orders, Long Haul and goals (a free taste does not count).
const regionFull = (r) => regionOpen(r) && !(r > 0 && paywalled());
const maxRegion = () => { let m = 0; SH.REGIONS.forEach((_, r) => { if (regionOpen(r)) m = r; }); return m; };
const canDrive = (d) => !!d && !routePaid(d) && roadOpen(d);
const routeTitle = (d) => `${d.after ? "Bonus road" : d.side ? d.track === "honey" ? "Honey Festival" : d.track === "back" ? "Back Roads" : "Extra Mile" : SH.REGIONS[d.region].name + " " + (d.index + 1)} · ${d.name}`;
const starsText = (n) => `${n} ${n === 1 ? "star" : "stars"}`;
const regionRoads = (region) => SH.DELIVERIES.filter((d) => d.region === region);
const regionRequirement = (region) => region > 0 ? Math.max(0, SH.BALANCE.regionStars - regionStars(region - 1)) : 0;
function careerProgress(region) {
  const roads = regionRoads(region);
  return `${roads.filter((d) => save.stars[d.id] > 0).length}/${roads.length} cleared · ${regionStars(region)}/${roads.length * 3} stars`;
}
function regionUnlockText(region) {
  const missing = regionRequirement(region);
  return missing ? `${starsText(missing)} needed in ${SH.REGIONS[region - 1].name}` : "";
}
function careerAction(preferred, label = "Continue Career") {
  const available = SH.DELIVERIES.filter((d) => !routePaid(d));
  const unfinished = available.filter((d) => !save.stars[d.id]);
  // The web trial starts on its third road; the two gentle openers wait until the end.
  const first = (d) => canDrive(d) && !(webTrial && (d.id === "bakery-1" || d.id === "bakery-2"));
  const road = canDrive(preferred) && !save.stars[preferred.id] ? preferred : unfinished.find(first) || unfinished.find(canDrive);
  if (road) return { kind: "drive", label, detail: routeTitle(road), road, region: road.region };

  if (paywalled() && !unfinished.length) {
    const side = ["bonus-bakery-eggs", "back-1"].map(SH.findDelivery).find(d => canDrive(d) && !save.stars[d.id]);
    const order = SH.ORDERS.find(o => orderOpen(o) && !save.orders[o.id] && (!o.truck || ownsTruck(o.truck)));
    const daily = save.daily.last !== localDate() && SH.dailyDelivery(localDate());
    const target = side || order || daily || available.find(d => canDrive(d) && save.stars[d.id] < 3);
    if (target) return {kind:"drive", label:target.daily ? "Drive today's Daily" : target.order ? "Special Order" : "Next delivery",
      road:target, detail:target.name || SH.REGIONS[target.region].name, region:maxRegion()};
  }

  if (unfinished.length) {
    // A partially cleared region can have a blocked road before another region's star gate.
    const locked = unfinished.find((d) => !regionRequirement(d.region)) || unfinished[0];
    const missing = regionRequirement(locked.region);
    const region = missing ? locked.region - 1 : locked.region;
    const roads = regionRoads(region).filter(canDrive);
    const focus = roads.find((d) => !save.stars[d.id]) || roads.find((d) => save.stars[d.id] < 3);
    return { kind: "routes", label: missing ? "Earn more stars" : "View Career progress", region, focus,
      detail: missing ? `${regionUnlockText(locked.region)} to open ${SH.REGIONS[locked.region].name}` : `Clear an earlier road to open ${locked.name}` };
  }

  const improve = available.find((d) => canDrive(d) && save.stars[d.id] < 3);
  return { kind: "routes", label: "View Career progress", region: improve?.region ?? maxRegion(), focus: improve,
    detail: improve ? `Career cleared · Replay ${improve.name} for three stars` : "Career mastered · Every Career road has three stars" };
}
function nextRoute() {
  const action = careerAction();
  return action.road || action.focus || regionRoads(action.region).find(canDrive) || SH.DELIVERIES[0];
}
const railFor = (truckId) => 0.2 + 0.14 * level("straps") + SH.truckSpec(truckId).rail;

// ════ Goals ═══════════════════════════════════════════════════════
const GOALS = [
  { id: "first", icon: "📦", name: "First Drop", desc: "Finish your first delivery.", coins: 20, test: () => save.stats.deliveries >= 1 },
  { id: "intact", icon: "⭐", name: "Not a Scratch", desc: "Deliver a whole load intact.", coins: 25, test: (r) => r && r.stars === 3 },
  { id: "express", icon: "⏱️", name: "Express Post", desc: "Win a gold medal.", coins: 40, test: (r) => r && r.express },
  { id: "air", icon: "🦅", name: "Hang Time", desc: "Stay in the air for 1.5 seconds.", coins: 30, test: () => save.stats.bestAir >= 1.5 },
  { id: "eggs", icon: "🥚", name: "Egg Whisperer", desc: "Deliver 20 trays of eggs.", coins: 60, test: () => save.stats.eggs >= 20 },
  { id: "crates", icon: "🏗️", name: "Heavy Lifter", desc: "Deliver 100 loads of cargo.", coins: 80, test: () => save.stats.crates >= 100 },
  { id: "bakery", icon: "🥐", name: "Bakery Boss", desc: "Three stars on all of Bakery Hills.", coins: 100, test: () => regionStars(0) === 24 },
  { id: "dunes", icon: "🥛", name: "Cream of the Crop", desc: "Reach Honey Harbour.", coins: 80, test: () => regionFull(2) },
  { id: "chilli", icon: "🌶️", name: "Feeling the Heat", desc: "Reach Chilli Ridge.", coins: 120, test: () => regionFull(4) },
  { id: "fleet", icon: "🚚", name: "Second Set of Wheels", desc: "Buy another truck.", coins: 50, test: () => SH.TRUCKS.some((truck) => truck.id !== "pickup" && ownsTruck(truck.id)) || sleighOwned() },
  { id: "maxed", icon: "🔧", name: "Fully Tuned", desc: "Max out one upgrade.", coins: 100, test: () => SH.UPGRADES.some((u) => level(u.id) >= SH.MAX_LEVEL) },
  { id: "streak", icon: "📅", name: "Regular Run", desc: "Do the daily delivery 3 days in a row.", coins: 90, test: () => save.daily.streak >= 3 },
  { id: "harbour", icon: "⚓", name: "Harbour Master", desc: "Reach Frosty Pass.", coins: 100, test: () => regionFull(3) },
  { id: "market", icon: "🏮", name: "Night Shift", desc: "Reach Midnight Market.", coins: 150, test: () => regionFull(5) },
  { id: "frost", icon: "❄️", name: "Cold Chain", desc: "Finish every Frosty Pass route.", coins: 150, test: () => SH.DELIVERIES.every((d) => d.region !== 3 || save.stars[d.id] > 0) },
  { id: "melon", icon: "🍉", name: "Melon Minder", desc: "Deliver 15 melons.", coins: 60, test: () => save.stats.melons >= 15 },
  { id: "cake", icon: "🎂", name: "Right Way Up", desc: "Deliver 10 cakes.", coins: 70, test: () => save.stats.cakes >= 10 },
  { id: "popcorn", icon: "🍿", name: "Light Touch", desc: "Deliver 20 bags of popcorn.", coins: 80, test: () => save.stats.popcorn >= 20 },
  { id: "icecream", icon: "🍦", name: "Brain Freeze", desc: "Deliver 10 ice creams before they start to melt.", coins: 90, test: () => save.stats.coldIcecream >= 10 },
  { id: "bridge", icon: "🌉", name: "Bridge Builder", desc: "Make 10 deliveries over bridges.", coins: 60, test: () => save.stats.bridges >= 10 },
  { id: "ramp", icon: "🛬", name: "Stuck the Landing", desc: "Land 50 jumps.", coins: 50, test: () => save.stats.landings >= 50 },
  { id: "gold", icon: "🥇", name: "Gold Standard", desc: "Win 10 gold medals.", coins: 120, test: () => Object.values(save.medal).filter((m) => m === 3).length >= 10 },
  { id: "stars", icon: "🌟", name: "Star Collector", desc: "Collect 100 stars.", coins: 150, test: () => Object.values(save.stars).reduce((n, x) => n + x, 0) >= 100 },
  { id: "longhaul", icon: "🛣️", name: "Long Way Round", desc: "Drive 1 km in one Long Haul.", coins: 80, test: () => save.stats.longBest >= 1000 },
  { id: "longhaul5", icon: "🪧", name: "Five Kilometre Club", desc: "Drive 5 km in Long Haul, all runs together.", coins: 120, test: () => save.stats.longMetres >= 5000 },
  { id: "contracts", icon: "📋", name: "Reliable", desc: "Complete 15 contracts.", coins: 100, test: () => save.stats.contracts >= 15 },
  { id: "tuktuk", icon: "🛺", name: "Small but Mighty", desc: "Three stars in the Tart Tuk-Tuk outside Bakery Hills.", coins: 80, test: () => save.stats.tuktukAway >= 1 },
  { id: "monster", icon: "🛞", name: "Big Wheels", desc: "Buy the Big Muncher.", coins: 100, test: () => save.trucks.includes("monster") },
  { id: "challenges", icon: "🎯", name: "Up for It", desc: "Complete 10 route challenges.", coins: 120, test: () => Object.keys(save.challenge).length >= 10 },
  { id: "rival", icon: "🏁", name: "Dash Dashed", desc: "Beat Dash Dalloway on 10 routes.", coins: 150, test: () => Object.keys(save.rival).length >= 10 },
  { id: "ghostwins", icon: "👻", name: "Shadow Boxer", desc: "Beat your own ghost on 10 routes.", coins: 120, test: () => Object.keys(save.ghostWins).length >= 10 },
  { id: "orders10", icon: "📦", name: "Trusted Hauler", desc: "Complete 10 Special Orders.", coins: 150, test: () => Object.keys(save.orders).length >= 10 },
  { id: "orders30", icon: "🤝", name: "Everyone's Favourite", desc: "Complete 30 Special Orders.", coins: 400, test: () => Object.keys(save.orders).length >= 30 },
  { id: "paint", icon: "🎨", name: "Fresh Coat", desc: "Earn a paint job and put it on a truck.", coins: 60, test: () => Object.values(save.paint).some(Boolean) },
  { id: "depot3", icon: "🏗️", name: "Open for Business", desc: "Grow the depot to stage 3.", coins: 150, test: () => depotStage() >= 3 },
  { id: "depot5", icon: "🌟", name: "Bright Lights", desc: "Grow the depot to stage 5.", coins: 300, test: () => depotStage() >= 5 },
  { id: "streak7", icon: "🗓️", name: "Full Week", desc: "Do the daily delivery 7 days in a row.", coins: 150, test: () => save.daily.streak >= 7 },
  { id: "cupgold", icon: "🏆", name: "Cup Winner", desc: "Win a gold Weekly Cup.", coins: 250, test: () => (save.stats.cupGolds || 0) >= 1 },
  { id: "stacked", icon: "🗼", name: "Stacked High", desc: "Deliver 25 bonus loads from Hold for more.", coins: 80, test: () => (save.stats.bonusLoads || 0) >= 25 },
  { id: "deeppark", icon: "🅿️", name: "Tight Squeeze", desc: "Park in the deep spot 10 times.", coins: 80, test: () => (save.stats.deepParks || 0) >= 10 },
  { id: "crumbs", icon: "✨", name: "Golden Crumbs", desc: "Win 10 golden crumbs: three stars, gold and the challenge in one run.", coins: 200, test: () => Object.keys(save.crumb || {}).length >= 10 },
  { id: "softlanding", icon: "🥚", name: "Soft Landing", desc: "Deliver all four eggs on The Egg Run.", coins: 50, test: () => save.stars["bonus-bakery-eggs"] === 3 },
  { id: "detours", icon: "🗺", name: "Three Detours", desc: "Finish the bonus roads in Dairy Dunes, Honey Harbour and Frosty Pass.", coins: 100,
    test: () => ["bonus-dunes-milk", "bonus-harbour-jetty", "bonus-frost-starfall"].every((id) => save.stars[id]) },
  { id: "honeyfest", icon: "🍯", name: "Festival Favourite", desc: "Finish all four Honey Festival roads.", coins: 120, test: () => SH.sideTrack("honey").every(d => save.stars[d.id] > 0) },
  { id: "nightbaker", icon: "🌙", name: "Night Baker", desc: "Finish all six Back Roads. Unlocks the Moon Pie roof topper.", coins: 120, test: () => SH.sideTrack("back").every((d) => save.stars[d.id] > 0) },
  { id: "done", icon: "🏆", name: "Haulage Legend", desc: "Finish every route.", coins: 300, test: () => SH.DELIVERIES.every((d) => save.stars[d.id] > 0) }
];
function regionStars(r) { return SH.regionStars(r, save.stars); }

// ════ Authored images: each falls back to the emoji or text it replaces ═
const ico = (name, fallback = "", cls = "ico") => (has("ui/" + name + ".webp") ? `<img class="${cls}" src="${url("ui/" + name + ".webp")}" alt="">` : fallback);
const artUrl = (name) => (has("art/" + name + ".webp") ? url("art/" + name + ".webp") : "");
const DRIVERS = [
  { id: "corgi", name: "Corgi-on-the-Cob", art: "customer_corgi" },
  { id: "barkbq", name: "Bark-B-Q" },
  { id: "waffle", name: "Belgian Waffle" },
  { id: "booklava", name: "Booklava" },
  { id: "hoptart", name: "Hop-Tart Bunny", region: "bakery", stars: 8, best: "tuktuk", line: "Horn OK, please!" },
  { id: "subzero", name: "Sub-Zero Penguin", pro: true, best: "hauler", winterBest: "sleigh", line: "Chains on, eh? Ice road ahead." },
  { id: "honeybeats", name: "Honey Beats Bear", pro: true, region: "harbour", stars: 8, best: "pickup", line: "Lekker load, hey!" },
  { id: "snackspector", name: "Snack-Spector Raccoon", pro: true, region: "market", stars: 8, best: "buggy", line: "Sweet as. Nobody saw nothing." },
];
if (!save.crew || typeof save.crew !== "object" || Array.isArray(save.crew)) save.crew = {};
const bunny = DRIVERS.find((d) => d.id === "hoptart");
const driverArt = (d) => artUrl(d.art || "crew_" + d.id);
const driverReady = (d) => d.id === "corgi" || hasModel("driver/" + d.id + "_driver");
const driverRegion = (d) => SH.REGIONS.findIndex((region) => region.id === d.region);
const driverStars = (d) => d.region ? regionStars(driverRegion(d)) : 0;
const driverUnlocked = (d) => driverReady(d) && (!d.pro || crewPro()) && (!d.region || driverStars(d) >= d.stars);
const activeDriver = () => DRIVERS.find((d) => d.id === save.driver && driverUnlocked(d)) || DRIVERS[0];
function bunnyProgress() {
  const stars = driverStars(bunny);
  const left = bunny.stars - stars;
  return driverReady(bunny) && stars >= 4 && left > 0
    ? `${left} more ${left === 1 ? "star" : "stars"} to meet ${bunny.name}` : "";
}
function pairedDriver(truckId) {
  const driver = state.runDriver;
  if (!driver?.best) return null;
  const best = driver.winterBest && currentEvent() ? driver.winterBest : driver.best;
  return truckId === best ? driver : null;
}
function crewMeeting() {
  const driver = DRIVERS.find((d) => d.best && driverUnlocked(d) && !save.crew[d.id]);
  if (!driver) return "";
  save.crew[driver.id] = true;
  const art = artUrl("crew_meet"), portrait = driverArt(driver);
  return `<section class="crew-meet"${art ? ` style="--crew-depot:url('${art}')"` : ""} aria-label="Meet ${driver.name}">
    ${portrait ? `<img src="${portrait}" alt="">` : ""}
    <div><h3>Meet ${driver.name}</h3><p>${esc(driver.line)}</p>
    <div class="row"><button class="btn" data-act="crew-drive" data-driver="${driver.id}">Drive with ${driver.name}</button>
    ${driver.id === "hoptart" && canDrive(SH.findDelivery("back-1")) ? '<button class="btn" data-act="bunny-road">Take Bunny to Duck Crossing</button>' : ""}
    <button class="btn" data-act="crew-dismiss">Not now</button></div></div>
  </section>`;
}
// Duncan Rusk runs the depot. He greets new drivers, comments on a run and marks each depot stage.
const DUNCAN = {
  name: "Duncan Rusk", role: "Depot manager",
  hello: "I run the depot. Bring the snacks back in one piece and I'll keep the kettle on.",
  story: "Duncan drove the first Snack Haul truck. On his first run he set off for Mabel Crumb's bakery with forty eggs and arrived with one. Mabel baked a very small cake and they shared it. After twenty-two years on the road he gave his keys to Corgi-on-the-Cob and took over the depot. The empty egg box is still on his shelf.",
  eggs: {
    all: "All forty? I'd better tell Mabel to find a bigger tin.",
    most: "That's a proper cake. Mabel's already got the oven on.",
    some: "More than I managed. Try it slower and with better Straps.",
  },
  stages: [
    "It's a shed and a dirt yard. The kettle works, so we're open.",
    "A pump and a sign! The sign points at the duck pond, but it's a start.",
    "A proper workshop. I've labelled every spanner. Twice.",
    "The crane lifts whole pallets. It won't lift my tea. I've asked.",
    "Neon lights and a café. Not bad for one shed and one egg.",
  ],
  says: {
    perfect: ["Every last snack. I'll get the good biscuits out.", "Nothing broken? I'm framing this delivery note.", "That's how you do it. Mabel would be proud."],
    flip: ["The wheels go on the bottom. I've made the same mistake.", "Good news: the roof works. Try the wheels next time."],
    fuel: ["I've walked back from there. Bring a hat.", "The gauge isn't a decoration. I learned that in the rain."],
    empty: ["Not one snack? I managed one egg on my first run.", "The truck's back. The snacks are having their own adventure."],
    loss: ["We've all fed the ducks by accident.", "I started with forty eggs and finished with one. You're doing fine."],
  },
};
const duncanFace = () => (artUrl("manager_duncan") ? `<img src="${artUrl("manager_duncan")}" alt="">` : "");
const duncanSays = (line, tip = "", mood = "") => `<div class="duncan"${mood ? ` data-duncan="${mood}"` : ""}>${duncanFace()}<p><b>${DUNCAN.name}</b> “${esc(line)}”${tip ? ` <span>${esc(tip)}</span>` : ""}</p></div>`;
// Match the customer voice on successful Special Orders.
const orderThanks = {
  mabel: ["Just in time for the buns.", "Every last one! Save room for a slice."],
  dot: ["The cows heard you coming.", "Full load! Even the cows are impressed."],
  comb: ["Welcome ashore, driver.", "All present and accounted for, skipper!"],
  yolanda: ["You made it! Cone or cup?", "The whole lot! Make that a double scoop."],
  pepper: ["I saved you a front row seat.", "A full house! I'll put the popcorn on."],
  nora: ["Right on cue. The market's buzzing.", "Every stall gets a share tonight!"],
  crust: ["Pull up a flour sack. Tea’s on.", "The whole load! I'll dust off my best apron."],
  brie: ["I kept a spot for you at the fair.", "All here! Time to ring the cheese bell."],
};
function deliveryReply(d, r, loss, tip, quiet) {
  const customer = d.order && SH.CUSTOMERS[d.customer];
  const lines = customer && orderThanks[customer.id];
  if (!lines || quiet || r.status !== "done" || r.stars < 2) return duncanOnRun(r, loss, tip, quiet);
  return `<div class="duncan">${customerFace(customer)}<p><b>${esc(customer.name)}</b> “${esc(lines[r.stars - 2])}”${tip ? ` <span>${esc(tip)}</span>` : ""}</p></div>`;
}

// One Duncan per result: `quiet` keeps only the tip when he or a new driver is already on the sheet.
function duncanOnRun(r, loss, tip, quiet) {
  const lines = DUNCAN.says[DUNCAN.says[r.reason] ? r.reason : loss || r.status !== "done" ? "loss" : r.stars === 3 ? "perfect" : ""];
  return lines && !quiet ? duncanSays(lines[Math.floor(Math.random() * lines.length)], tip, lines === DUNCAN.says.perfect ? "delighted" : "worried") : tip ? `<p>${esc(tip)}</p>` : "";
}
function duncanMeeting() {
  if (save.crew.duncan) return "";
  save.crew.duncan = true;
  return `<section class="crew-meet"${artUrl("crew_meet") ? ` style="--crew-depot:url('${artUrl("crew_meet")}')"` : ""} aria-label="Meet ${DUNCAN.name}" data-duncan="happy">
    ${duncanFace()}<div><h3>Meet ${DUNCAN.name}</h3><p>${esc(DUNCAN.hello)}</p>
    <div class="row"><button class="btn" data-act="crew-dismiss">Thanks, Duncan</button></div></div>
  </section>`;
}
const TOPPERS = [["", "None"], ["moonpie", "Moon Pie"], ["croissant", "Croissant"], ["corn", "Corn cob"], ["chilli", "Chilli"], ["cone", "Ice-cream cone"], ["pretzel", "Pretzel"], ["donut", "Doughnut"], ["honey", "Honey pot"], ["crown", "Crown"]];
const GARAGE_TABS = { trucks: "Trucks", style: "Style", upgrades: "Upgrades", depot: "Depot" };
function look(truckId = drivingTruck()) {
  const p = PAINTS.concat(WINTER_PAINTS).find((x) => x.id === save.paint[truckId]);
  return { pattern: p && paintOwned(p) ? p.pattern : null, driver: activeDriver().id, topper: save.topper, upgrades: save.upgrades, paint: p && paintOwned(p) ? p.colors : null };
}

// ════ Truck mastery: distance delivered in a truck, levels 1 to 10 ═
const MASTERY_KM = [0, 0.8, 2, 3.5, 5.5, 8, 11, 15, 20, 26];
function masteryLevel(truckId) { const km = (save.mastery[truckId] || 0) / 1000; return MASTERY_KM.filter((x) => km >= x).length; }
const masteryBonus = (truckId) => 0.02 * (masteryLevel(truckId) - 1);

// ════ Paint jobs: all earned, never sold ═══════════════════════════
// Three per truck from mastery (levels 3, 6 and 9), one per region for all
// 24 stars, and one per customer for all five of their Special Orders.
const PAINTS = [
  { id: "mint-check", name: "Mint Check", colors: ["#43aa91", "#fff1cb"], pattern: "check", how: { truck: "pickup", level: 5 } },
  { id: "sunburst", name: "Plum Sunburst", colors: ["#683459", "#ffbd43"], pattern: "sun", how: { truck: "tuktuk", level: 5 } },
  { id: "wave", name: "Cobalt Wave", colors: ["#204693", "#ff8934"], pattern: "wave", how: { truck: "hauler", level: 5 } },
  ...[["pickup", [["Barn Door", "#a8322a", "#e9dcc0"], ["Sage Farm", "#7f9a6a", "#f1ead7"], ["Copper Rust", "#b8693a", "#3a2a22"]]],
    ["tuktuk", [["Raspberry Tart", "#d14a6f", "#ffe9c9"], ["Lime Sorbet", "#9ccf4a", "#2f3a24"], ["Plum Jam", "#6d3a78", "#f6d8a8"]]],
    ["van", [["Fresh Loaf", "#e9c48a", "#7a4a2a"], ["Seaside", "#5fa8d3", "#fff7e6"], ["Midnight Rye", "#2e3448", "#e7a23c"]]],
    ["buggy", [["Sand Storm", "#d8b56a", "#3b2f22"], ["Coral", "#f07a5a", "#1f2a33"], ["Jungle", "#3f8a4e", "#f2d14a"]]],
    ["hauler", [["Glacier", "#a9d6e8", "#2b4a66"], ["Racing Green", "#245a3a", "#e9d9a8"], ["Royal", "#3c3f9a", "#f2c84b"]]],
    ["monster", [["Grape Soda", "#8a4fd0", "#ffe14d"], ["Lava", "#d63b1f", "#2a1d1a"], ["Toxic Lime", "#9be02f", "#202020"]]],
    ["rooute", [["Bottlebrush", "#ad3033", "#f5d6a0"], ["Blue Gum", "#477a82", "#e0d7ac"], ["Golden Wattle", "#e8ad31", "#234c3a"]]]]
    .flatMap(([truck, list]) => list.map(([name, a, b], i) => ({ id: truck + "-" + (i + 1), name, colors: [a, b], how: { truck, level: [3, 6, 9][i] } }))),
  ...[["Golden Crust", "#e0a43a", "#5a3a1e"], ["Buttermilk", "#f4ecd2", "#4f88b8"], ["Honeycomb", "#f2b42c", "#3a2a14"], ["Frostbite", "#dff2fa", "#3a78b0"], ["Ghost Pepper", "#e8452c", "#ffd23f"], ["Neon Night", "#1e1b3a", "#ff4fa3"]]
    .map(([name, a, b], r) => ({ id: "region-" + r, name, colors: [a, b], how: { region: r } })),
  ...[["Mabel's Apron", "#f3c7c9", "#7a3b3b"], ["Dairy Dot", "#ffffff", "#2a2a2a"], ["Captain's Navy", "#1f3a5f", "#e8c35a"], ["Sprinkles", "#fbe0ef", "#56b8c9"], ["Pepper Red", "#c42a22", "#2c6e2f"], ["Owl Feather", "#6b5a48", "#f2d27a"]]
    .map(([name, a, b], r) => ({ id: "customer-" + r, name, colors: [a, b], how: { customer: r } }))
];
// ════ The depot: grows in five stages with parts from Special Orders ═
const DEPOT_PARTS = [0, 3, 8, 15, 24];
const DEPOT_STAGES = ["A shed and a dirt yard", "A fuel pump and a sign", "A workshop", "A loading crane", "Neon lights and a café"];
const depotStage = () => DEPOT_PARTS.filter((n) => save.parts >= n).length;
// Extras: coins only, the late-game coin sink. Cheapest first.
const EXTRAS = [["flowers", "Flower boxes", 150], ["bench", "Bench", 200], ["bunting", "Bunting", 300], ["barrels", "Barrels", 350], ["hay", "Hay bales", 400],
  ["picnic", "Picnic table", 600], ["windsock", "Windsock", 800], ["lamp", "Lamp posts", 1100], ["lights", "String lights", 1500], ["fountain", "Fountain", 2000],
  ["tower", "Water tower", 2600], ["statue", "Golden croissant statue", 3500]];
const depotLook = () => ({ served: SH.DELIVERIES.every(d => save.stars[d.id]), stage: depotStage(), extras: save.extras.slice().sort(), winter: decemberDressing(),
  decor: ["tree","lights","wreath","snowman"].filter((id)=>save.winterRewards[id]) });

function paintOwned(p) {
  const h = p.how;
  if (!h) return !!save.winterRewards[p.id];
  if (h.truck) return masteryLevel(h.truck) >= h.level;
  if (h.region != null) return regionStars(h.region) >= 24;
  return SH.ORDERS.filter((o) => o.customer === h.customer).every((o) => save.orders[o.id]);
}
function paintHow(p) {
  const h = p.how;
  if (h.truck) return SH.truckSpec(h.truck).name + " mastery " + h.level;
  if (h.region != null) return "All 24 stars in " + SH.REGIONS[h.region].name;
  return "Every order for " + SH.CUSTOMERS[h.customer].name;
}

// ════ Contracts: three jobs a day, paid once each ═════════════════
function jobs() {
  const today = localDate();
  if (save.jobs.date !== today) save.jobs = { date: today, got: {}, paid: {} };
  if (!save.jobs.ids) {
    const roads = [...SH.DELIVERIES, ...SH.SIDE].filter(canDrive);
    const orders = SH.ORDERS.filter(o => orderOpen(o) && (!o.truck || ownsTruck(o.truck)));
    const possible = SH.contractFilter(roads, orders, save, !paywalled());
    const prior = SH.CONTRACTS.filter(c => (save.jobs.paid[c.id] || save.jobs.got[c.id]) && (save.jobs.paid[c.id] || possible(c.id)));
    save.jobs.ids = [...new Set([...prior, ...SH.contractsFor(today, maxRegion(), possible)].map(c => c.id))].slice(0,3);
    persist();
  }
  return save.jobs.ids.map(id => SH.CONTRACTS.find(c => c.id === id));
}
function weekJob() {
  const wk = weekKey();
  if (save.week.key !== wk) save.week = { key: wk, got: 0, paid: false };
  return SH.weeklyFor(wk);
}
// The Weekly Cup's legs are fixed for the week from the regions open when it is first seen.
function cup() {
  const wk = weekKey();
  if (save.cup.week !== wk || (!save.cup.ids && !Object.keys(save.cup.best).length)) {
    if (SH.DELIVERIES.filter(d => canDrive(d) && save.stars[d.id]).length < 5) return null;
    const top = maxRegion(), free = paywalled();
    const ids = SH.cupFor(wk, top, free, null, canDrive).legs.map(d => d.id);
    save.cup = {week:wk, top, free, ids, best:{}, paid:{}};
    persist();
  }
  return SH.cupFor(wk, save.cup.top, !!save.cup.free, save.cup.ids);
}
const CUP_PAY = { bronze: 120, silver: 220, gold: 360 };
function cupTotal(c) { return c && c.legs.every((d) => save.cup.best[d.id]) ? Math.round(c.legs.reduce((n, d) => n + save.cup.best[d.id], 0) * 10) / 10 : null; }
function cupTier(c) { const t = cupTotal(c); return t == null ? "" : t <= c.gold ? "gold" : t <= c.silver ? "silver" : t <= c.bronze ? "bronze" : ""; }
function countJobs(report) {
  const fresh = [];
  const w = weekJob();
  if (!save.week.paid) {
    save.week.got += w.count(report);
    if (save.week.got >= w.goal) { save.week.paid = true; save.coins += w.pay; fresh.push(w); }
  }
  jobs().forEach((c) => {
    if (save.jobs.paid[c.id]) return;
    save.jobs.got[c.id] = (save.jobs.got[c.id] || 0) + c.count(report);
    if (save.jobs.got[c.id] >= c.goal) { save.jobs.paid[c.id] = true; save.coins += c.pay; fresh.push(c); }
  });
  return fresh;
}
function checkGoals(report) {
  const fresh = [];
  GOALS.forEach((g) => {
    if (!save.achieved[g.id] && g.test(report)) { save.achieved[g.id] = true; save.coins += g.coins; fresh.push(g); }
  });
  return fresh;
}

// ════ Audio: an authored sample plays when assets.js has one, and the
// synthesiser below covers everything that has not been delivered ═══
const audio = { ctx: null, buffers: {}, decoding: {}, loops: null, music: null, musicName: "" };
function ensureAudio() {
  if (!save.sound) return;
  if (audio.ctx) { if (audio.ctx.state === "suspended") audio.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    audio.ctx = ctx;
    audio.master = ctx.createGain(); audio.master.gain.value = 0.9 * (save.sfxVol ?? 1); audio.master.connect(ctx.destination);
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 520; filter.Q.value = 1.5;
    audio.engineGain = ctx.createGain(); audio.engineGain.gain.value = 0;
    audio.o1 = ctx.createOscillator(); audio.o1.type = "sawtooth"; audio.o1.frequency.value = 60;
    audio.o2 = ctx.createOscillator(); audio.o2.type = "square"; audio.o2.frequency.value = 30;
    const sub = ctx.createGain(); sub.gain.value = 0.5;
    audio.o1.connect(filter); audio.o2.connect(sub); sub.connect(filter);
    filter.connect(audio.engineGain); audio.engineGain.connect(audio.master);
    audio.o1.start(); audio.o2.start();
    audio.filter = filter;
    // Road noise for wheelspin and gravel.
    const n = ctx.sampleRate, buffer = ctx.createBuffer(1, n, n), data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 900; nf.Q.value = 0.7;
    audio.noise = ctx.createGain(); audio.noise.gain.value = 0;
    src.connect(nf); nf.connect(audio.noise); audio.noise.connect(audio.master); src.start();
    decodeSounds();
  } catch (e) { audio.ctx = null; }
}
// Decodes every loaded sound once the audio context exists. Safe to call again.
// Music is the exception: a decoded loop holds about 25 MB, so only the track that
// is playing is decoded (see musicBuffer).
function decodeSounds() {
  if (!audio.ctx) return;
  Object.keys(Assets.sounds).forEach((name) => {
    if (name.startsWith("music/")) { if (audio.wantMusic && !audio.music) setMusic(audio.wantMusic); return; }
    if (audio.buffers[name] || audio.decoding[name]) return;
    audio.decoding[name] = true;
    try {
      audio.ctx.decodeAudioData(soundData(name).slice(0), (buffer) => {
        audio.buffers[name] = buffer;
        if (audio.wantEngine && !audio.loops) engineLoops(audio.wantEngine);
        if (audio.wantRoad && name.startsWith("road/") && !(audio.road || {})[name.slice(5)]) roadLoops(audio.wantRoad);
      }, () => {});
    } catch (e) { /* an undecodable file falls back to the synthesiser */ }
  });
}
function source(name, loop, gainValue) {
  const src = audio.ctx.createBufferSource(), gain = audio.ctx.createGain();
  src.buffer = audio.buffers[name]; src.loop = !!loop; gain.gain.value = gainValue;
  src.connect(gain); gain.connect(audio.master);
  return { src, gain };
}
// Plays an authored effect. Returns false when there is none, so callers can
// write play("coin") || beep(...).
function play(name, vol = 1, rate = 1, onEnd) {
  if (!save.sound || !audio.ctx || !audio.buffers["sfx/" + name]) return false;
  const s = source("sfx/" + name, false, vol);
  s.src.playbackRate.value = rate;
  if (onEnd) s.src.onended = onEnd;
  s.src.start();
  return true;
}
function stopLoop(loop) {
  if (!loop) return;
  try { loop.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.15); loop.src.stop(audio.ctx.currentTime + 0.8); } catch (e) { /* already stopped */ }
}
// Idle and drive loops for one truck. Without both files the oscillators stay in charge.
function engineLoops(truckId) {
  if (truckId === "rooute") truckId = "pickup";
  audio.wantEngine = truckId;
  if (!audio.ctx) return;
  if (audio.loops) { stopLoop(audio.loops.idle); stopLoop(audio.loops.drive); audio.loops = null; }
  if (!truckId || !audio.buffers["engine/" + truckId + "_idle"] || !audio.buffers["engine/" + truckId + "_drive"]) return;
  audio.loops = { idle: source("engine/" + truckId + "_idle", true, 0), drive: source("engine/" + truckId + "_drive", true, 0) };
  audio.loops.idle.src.start(); audio.loops.drive.src.start();
}
// Decodes one music track and lets every other decoded track go.
function musicBuffer(key, done) {
  const name = "music/" + key;
  Object.keys(audio.buffers).forEach((k) => { if (k.startsWith("music/") && k !== name) delete audio.buffers[k]; });
  if (audio.buffers[name]) return done(audio.buffers[name]);
  if (!Assets.sounds[name] || audio.decoding[name]) return;
  audio.decoding[name] = true;
  try {
    audio.ctx.decodeAudioData(soundData(name).slice(0), (buffer) => { audio.decoding[name] = false; audio.buffers[name] = buffer; done(buffer); }, () => { audio.decoding[name] = false; });
  } catch (e) { audio.decoding[name] = false; }
}
function setMusic(name, trackIndex = 0) {
  audio.wantMusic = name;
  if (!audio.ctx || (audio.musicName === name && !trackIndex && (audio.music || audio.musicPending === name))) return;
  stopLoop(audio.music); audio.music = null; audio.musicName = ""; audio.musicPending = "";
  if (!name || !save.sound || save.music === false) return;
  const have = (key) => !!Assets.sounds["music/" + key];
  const winter = name === "music_northpole";
  const tracks = winter ? [name, ...Object.keys(Assets.sounds).filter((key) => key.startsWith("music/music_carol_")).sort().map((key) => key.slice(6))].filter(have) : [name];
  if (!tracks.length || !have(tracks[0])) tracks[0] = winter ? "music_frost" : name === "music_winter_menu" ? "music_menu" : name;
  const track = tracks[trackIndex % tracks.length];
  if (!have(track)) return;
  audio.musicPending = name;
  musicBuffer(track, () => {
    if (audio.wantMusic !== name || audio.musicPending !== name) return;
    audio.musicPending = "";
    const loop = source("music/" + track, tracks.length === 1, 0);
    audio.music = loop;
    // A playlist changes track only at a natural end.
    if (tracks.length > 1) loop.src.onended = () => { if (audio.music === loop) setMusic(name, trackIndex + 1); };
    loop.gain.gain.setTargetAtTime(musicLevel(), audio.ctx.currentTime, .6);
    loop.src.start();
    audio.musicName = name;
  });
}
const MUSIC_LEVEL = 0.32;
const musicLevel = () => MUSIC_LEVEL * (save.musicVol ?? 1);
// Tyre noise by region, swapped on bridges and ice, plus a quiet backdrop.
const SURFACE = { northpole: "road_snow", bakery: "road_gravel", dunes: "road_sand", harbour: "road_sand", frost: "road_snow", chilli: "road_gravel", market: "road_cobble" };
const AMBIENT = { northpole: "night", dunes: "wind", harbour: "waves", frost: "wind", market: "night" };
function roadLoops(regionId) {
  audio.wantRoad = regionId;
  if (!audio.ctx) return;
  Object.values(audio.road || {}).forEach(stopLoop);
  audio.road = {}; audio.roadRegion = regionId;
  if (!regionId) return;
  const start = (name, level) => { if (!audio.buffers["road/" + name] || audio.road[name]) return; const l = source("road/" + name, true, 0); l.level = level; l.src.start(); audio.road[name] = l; };
  [SURFACE[regionId], "road_planks", "road_ice", "wind_speed", "engine_strain"].forEach((name) => start(name, 0));
  if (AMBIENT[regionId]) { start(AMBIENT[regionId], 0.22); if (audio.road[AMBIENT[regionId]]) audio.road[AMBIENT[regionId]].ambient = true; }
}
let lastSkid = 0, lastTick = 0;
function beep(freq, dur, type, vol, delay = 0) {
  if (!save.sound || !audio.ctx) return;
  const o = audio.ctx.createOscillator(), g = audio.ctx.createGain(), t = audio.ctx.currentTime + delay;
  o.type = type || "triangle"; o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + dur);
}
function thud(power) { play(power > 0.55 ? "land_hard" : "land_soft", 0.5 + power * 0.5) || beep(70 + power * 40, 0.22, "sine", Math.min(0.3, 0.1 + power * 0.14)); }
function engineSound(game, on) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime, speed = game ? Math.abs(game.speed()) : 0, gas = game && game.gasOn;
  const rev = 46 + speed * 9 + (gas ? 22 : 0), live = on && save.sound;
  if (audio.loops) {
    // Authored loops: cross-fade idle into drive and pitch both with speed.
    const pitch = 0.85 + Math.min(1.1, speed * 0.045) + (gas ? 0.12 : 0);
    audio.loops.idle.src.playbackRate.setTargetAtTime(pitch, t, 0.1);
    audio.loops.drive.src.playbackRate.setTargetAtTime(pitch, t, 0.1);
    audio.loops.idle.gain.gain.setTargetAtTime(!live ? 0 : gas ? 0.12 : 0.5, t, 0.08);
    audio.loops.drive.gain.gain.setTargetAtTime(!live ? 0 : gas ? 0.6 : Math.min(0.3, speed * 0.03), t, 0.08);
  }
  if (audio.music) audio.music.gain.gain.setTargetAtTime(save.sound ? musicLevel() : 0, t, 0.3);
  let tyres = false;
  if (audio.road) {
    const zone = game && game.zone ? game.zone.type : "", under = zone === "bridge" ? "road_planks" : zone === "slick" ? "road_ice" : SURFACE[audio.roadRegion];
    const rolling = live && game && game.grounded() ? Math.min(0.34, speed * 0.035) : 0;
    Object.keys(audio.road).forEach((name) => {
      const l = audio.road[name];
      if (name === "wind_speed" || name === "engine_strain") {
        const gain = name === "wind_speed" ? Math.min(0.17, Math.max(0, speed - 3) * 0.013)
          : gas ? Math.min(0.16, 0.07 + speed * 0.007) : 0;
        l.gain.gain.setTargetAtTime(live ? gain : 0, t, 0.15);
        return;
      }
      if (!l.ambient) tyres = true;
      l.gain.gain.setTargetAtTime(l.ambient ? (live ? l.level : 0) : name === under ? rolling : 0, t, 0.12);
    });
  }
  if (live && game && game.brakeOn && speed > 5 && game.grounded() && t - lastSkid > 1.4) { lastSkid = t; play("tyre_chirp", Math.min(0.42, speed * 0.047)) || play("brake_skid", Math.min(0.5, speed * 0.05)); }
  audio.o1.frequency.setTargetAtTime(rev, t, 0.08);
  audio.o2.frequency.setTargetAtTime(rev / 2, t, 0.08);
  audio.filter.frequency.setTargetAtTime(gas ? 900 : 420, t, 0.1);
  const sleigh=game && game.spec.runners;
  audio.engineGain.gain.setTargetAtTime(!live || audio.loops || sleigh ? 0 : gas ? 0.085 : 0.035, t, 0.06);
  if (live && sleigh && !audio.loops && speed>.5 && game.grounded() && t >= (audio.bellAt || 0)) {
    audio.bellAt=t+Math.max(.20,.78-speed*.056);
    beep(829,.10,"sine",.035);
    beep(1130,.19,"triangle",.026,.06);
  }
  audio.noise.gain.setTargetAtTime(!on || !save.sound || !game || tyres ? 0 : Math.min(0.05, game.slipRear * 0.006 + speed * 0.002), t, 0.08);
}

// ════ World ═══════════════════════════════════════════════════════
let world;
// Auto graphics start where they settled last time, or from the phone: weak phones
// (3 GB or less, or 4 cores or fewer) start on Low, 4 GB on Medium, others on High.
function autoStartTier() {
  if (["high", "medium", "low"].includes(save.autoTier)) return save.autoTier;
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  if ((mem && mem <= 3) || (cores && cores <= 4)) return "low";
  if (mem && mem <= 4) return "medium";
  return "high";
}
try { world = new World3D(canvas, save.quality, autoStartTier()); } catch (e) { world = null; }
if (world) {
  if (save.autoCeiling != null) world.autoCeiling = save.autoCeiling;
  world.onQualityChange = (name) => { save.autoTier = name; persist(); };
  world.onCeiling = (level) => { save.autoCeiling = level; persist(); };
}
const state = { mode: "menu", screen: "home", game: null, delivery: null, input: { gas: false, brake: false }, acc: 0, last: 0, toastUntil: 0, hintUntil: 0, regionTab: 0, garageTab: "trucks", paintPreview: null, endTimer: 0, hints: {} };

function sizeWorld() { world && world.resize(window.innerWidth, window.innerHeight); }
window.addEventListener("resize", sizeWorld);
sizeWorld();

function showcaseRegion() {
  const event=winterAccess();
  return state.screen==="winter" && event ? event.region : state.screen==="routes" ? state.regionTab : nextRoute().region;
}
function refreshShowcase() {
  if (!world) return;
  world.showView = state.screen === "home" ? "home" : state.screen === "garage" ? "garage" : "panel";
  world.depot = depotLook();
  const truck=state.screen==="garage" && save.truck==="sleigh" && sleighOwned() ? "sleigh" : drivingTruck();
  world.look=look(truck);
  syncMotion();
  if (state.screen === "garage" && state.garageTab === "style" && state.paintPreview) {
    world.look.paint = state.paintPreview.colors;
    world.look.pattern = state.paintPreview.pattern;
  }
  world.showcase(truck, showcaseRegion(), railFor(truck));
}

let frameId = 0;
let menuLag = 0;
let nativeSuspended = false;
const menuHidden = () => document.hidden || nativeSuspended;
function kick() {
  cancelAnimationFrame(frameId);
  menuLag = 0;
  state.last = performance.now();
  if (state.mode !== "menu" || !menuHidden()) frameId = requestAnimationFrame(tick);
}
function syncMenuAnimation() {
  if (state.mode === "menu") kick();
}
function tick(now) {
  if (state.mode === "paused" || state.mode === "result" || (state.mode === "menu" && menuHidden())) return;
  frameId = requestAnimationFrame(tick);
  // Recording builds only: draw on every other refresh of a 120 Hz screen, so a
  // 60 fps screen capture gets evenly spaced frames (see SnackHaulDebug below).
  if (state.frameCap && now - state.last < state.frameCap - 2) return;
  const dt = Math.min(0.1, (now - state.last) / 1000);
  state.last = now;
  if (state.mode === "menu") {
    // Menus render at half rate to save battery.
    menuLag += dt;
    if (menuLag >= 1 / 32 && world && world.showcasing) { world.frameShowcase(menuLag); menuLag = 0; }
    return;
  }
  if (state.mode === "replay") return replayFrame(dt);
  const g = state.game;
  if (state.slow > 0) { state.slow -= dt; state.acc += dt * 0.4; } else state.acc += dt;
  while (state.acc >= SH.STEP) {
    // Recording builds only: the bots' driver works the pedals (see SnackHaulDebug below).
    if (state.autopilot && g.status === "driving") { const b = SH.botInput(g, state.autopilot); state.input.gas = b.gas; state.input.brake = b.brake; }
    const driving = g.status === "driving";
    // The picture is drawn between the last two physics steps (see World3D.pose).
    snapBodies(g);
    if (state.ghost) snapBodies(state.ghost.game);
    g.step(state.input);
    if (driving) { stepGhost(); if (state.gap) state.gap.push(g.truck.getPosition().x, state.ghost.game.truck.getPosition().x, state.ghost.game.status === "driving"); }
    state.acc -= SH.STEP;
  }
  if (state.autopilot) syncPedals();
  world.alpha = Math.min(1, state.acc / SH.STEP);
  drainEvents(g);
  if (g.status === "driving") roadSounds(g);
  if (now > state.toastUntil) $("toast").classList.remove("on");
  if (now > state.hintUntil) $("hint").classList.remove("on");
  engineSound(g, g.status === "driving");
  world.frameGame(g, dt);
  hud(g);
  if (g.status === "driving") coach(g);
  else {
    state.endTimer += dt;
    if (state.endTimer > 1.5 && state.mode === "drive") {
      state.mode = "result";
      clearPedals();
      buzz(g.status === "done" || g.delivery.long ? "success" : "error");
      finishDelivery(g);
    }
  }
}

function snapBodies(g) {
  const keep = (b) => { const p = b.getPosition(); b.px = p.x; b.py = p.y; b.pa = b.getAngle(); };
  keep(g.truck); g.wheels.forEach(keep); g.cargo.forEach((c) => keep(c.body));
}
const LOST_SOUND = { melon: "melon_splat", jelly: "jelly_boing", milk: "milk_clink" };
// Sounds that follow the road rather than an engine event: logs under the wheels,
// and ice cream starting to melt once the gold time has gone.
const ROADSIDE_SOUND = {
  bakery: ["chickens", "sheep", "church_bell"], dunes: ["sheep"],
  harbour: ["gulls"], market: ["market_chatter", "tram_bell"],
};
function roadSounds(g) {
  const x = g.truck.getPosition().x;
  if (!state.replay) {
    const region = SH.regionFor(g.regionIndex).id;
    const sounds = g.delivery.light === "night" && region === "bakery" ? ["crickets"] : ROADSIDE_SOUND[region];
    if (sounds && g.clock >= state.nextRoadCue) {
      play(sounds[state.roadCue++ % sounds.length], 0.2);
      state.nextRoadCue = g.clock + 13;
    }
    const reversing = g.brakeOn && g.speed() < -0.45 && g.grounded();
    if (reversing && g.clock >= state.nextReverseBeep) {
      if (!state.reversing) play("gear_clunk", 0.35);
      play("reverse_beep", 0.22);
      state.nextReverseBeep = g.clock + 0.85;
    }
    state.reversing = reversing;
  }
  const logs = state.logs || (state.logs = g.rocks.filter((r) => r.kind === "log").map((r) => r.x));
  while (logs.length && logs[0] < x - 1) { logs.shift(); if (g.grounded() && Math.abs(g.speed()) > 1.5) play("log_bump", 0.55, 0.9 + Math.random() * 0.2); }
  if (!state.melted && g.time > g.par && g.cargo.some((c) => c.type === "icecream" && !c.lost && !c.broken)) { state.melted = true; play("icecream_melt", 0.6); toast("The ice cream is melting!", 1100); }
}
// Where each load was lost, as a tick on the progress bar, and in words on the results card.
function markLoss(g, ev) {
  const t = g.terrain, x = ev.x, zone = SH.featureAt(t, x), ahead = SH.heightAt(t, x + 3) - SH.heightAt(t, x);
  const where = zone ? { ramp: "a ramp", bridge: "a bridge", ford: "a ford", slick: "the ice", wind: "the wind", bump: "the bumps", pickup: "the pickup stop" }[zone.type] || "a feature"
    : !g.grounded() ? "a jump" : ahead < -0.4 ? "a crest" : ahead > 0.4 ? "a climb" : "flat road";
  state.losses.push({ x, where, cargo: ev.cargo, type: ev.type });
  const tick = document.createElement("b");
  tick.style.left = Math.min(100, (x / t.zoneStart) * 100).toFixed(1) + "%";
  $("prog").parentElement.appendChild(tick);
}
let knocksPlaying = 0;
const LOAD_SOUND = {
  milk: "milk_clink_soft", eggs: "egg_tick", jelly: "jelly_wobble", popcorn: "tin_rattle",
  icecream: "box_slide", cake: "box_slide", cheese: "cheese_roll", baguette: "baguette_clatter",
  soda: "soda_fizz", pizza: "pizza_slide",
};
function playKnock(ev) {
  if (state.replay || knocksPlaying >= 3) return;
  const vol = Math.min(0.55, 0.11 + ev.impulse * 0.26);
  const rate = 0.92 + Math.random() * 0.16;
  const ended = () => { knocksPlaying--; };
  const sound = LOAD_SOUND[ev.cargo] || ("crate_knock_" + (1 + Math.floor(Math.random() * 3)));
  if (play(sound, vol, rate, ended) || play("crate_knock", vol, rate, ended)
      || play("crate_thud", vol * 0.35, rate, ended)) knocksPlaying++;
}
const CARGO_IMPACT_SOUND = {
  crate: { intact: "crate_thud", compact: "crate_lost", spread: "crate_knock_3" },
  eggs: { compact: "egg_crack", spread: "egg_crack" },
  jelly: { intact: "jelly_wobble", compact: "jelly_wobble", spread: "jelly_boing" },
};
const impactAudioWindows = new WeakMap();
function playLostCargo(g, impacts) {
  if (!impacts.length) return;
  let audioWindow = impactAudioWindows.get(g);
  if (!audioWindow || g.clock >= audioWindow.until) {
    audioWindow = { until: g.clock + 0.14, left: 2 };
    impactAudioWindows.set(g, audioWindow);
  }
  impacts.sort((a, b) => b.impact.speed - a.impact.speed);
  for (const { cargo, impact } of impacts.slice(0, audioWindow.left)) {
    const volume = impact.variant === "intact" ? 0.32 : Math.min(0.82, 0.48 + impact.speed * 0.08);
    const rate = impact.variant === "spread" ? 1.06 : 0.93;
    play(CARGO_IMPACT_SOUND[cargo][impact.variant], volume, rate) ||
      beep(cargo === "eggs" ? 790 : cargo === "jelly" ? 310 : 100, 0.12, cargo === "eggs" ? "sawtooth" : "triangle", volume * 0.15);
    audioWindow.left--;
  }
}
function drainEvents(g) {
  const impacts = [];
  g.events.splice(0).forEach((ev) => {
    if (ev.type === "knock") { playKnock(ev); return; }
    if (ev.type === "done") ev.at = g.truck.getPosition();
    world.react(ev);
    if (!state.replay) buzzFor(ev);
    if (ev.type === "coin") {
      state.coinChain = g.clock - state.lastCoin < 0.72 ? Math.min(5, state.coinChain + 1) : 1;
      state.lastCoin = g.clock;
      play("coin_combo_" + state.coinChain, 0.43) || play("coin", 0.55, 0.94 + Math.random() * 0.12) || beep(1180 + Math.random() * 200, 0.08, "triangle", 0.05);
    }
    else if (ev.type === "bonus") { play("bonus_load_" + Math.min(3, ev.n), 0.8) || play("pickup_load", 0.7, 1 + ev.n * 0.08) || beep(700 + ev.n * 120, 0.12, "triangle", 0.08); toast("+" + ev.n + " bonus load" + (ev.n > 1 ? "s" : "") + (ev.n >= ev.max ? ". Full!" : ""), 900); }
    else if (ev.type === "fuel") { play("fuel", 0.8) || (beep(520, 0.12, "sine", 0.1), beep(780, 0.16, "sine", 0.1, 0.1)); toast("Fuel!", 700); }
    else if (ev.type === "lasso") { play("saved", 0.8) || beep(520, 0.2, "triangle", 0.08); toast("Lassoed! Load saved", 1200); $("lasso").hidden = true; if (!state.replay) buzz("medium"); }
    else if (ev.type === "lost") {
      if (ev.impact) impacts.push(ev);
      else play(LOST_SOUND[ev.cargo] || "crate_lost", 0.8) || play("crate_lost", 0.8) || thud(0.6);
      toast("Cargo lost!", 800);
      if (!state.replay) {
        if (!state.losses.length) play("driver_uhoh", 0.25);
        markLoss(g, ev);
      }
    }
    else if (ev.type === "broken") { play("egg_crack", 0.8) || beep(900, 0.1, "sawtooth", 0.05); toast("Eggs cracked!", 800); if (!state.replay) markLoss(g, ev); }
    else if (ev.type === "land") {
      thud(Math.min(1, ev.air));
      if (!state.replay && ev.air > 0.28) {
        play("suspension_creak_" + (1 + Math.floor(Math.random() * 3)), Math.min(0.32, ev.air * 0.34));
        if (ev.air > 0.63) { play("spring_bounce", 0.27); play("driver_whoop", 0.23); }
        if (ev.air > 0.43 && g.upgrades.straps > 0) play("strap_strain", 0.27);
      }
      if (ev.air > 0.35 && g.live()) {
        play("crate_thud", Math.min(0.7, ev.air * 0.6));
        if (g.cargo.some((c) => c.type === "pudding" && !c.lost && !c.broken)) play("pudding_wobble", Math.min(0.5, ev.air * 0.4));
      }
      const aboard = (type) => g.cargo.some((c) => c.type === type && !c.lost && !c.broken && !c.delivered);
      if (ev.air > 0.3 && aboard("melon")) play("melon_roll", 0.5);
      if (ev.air > 0.3 && aboard("popcorn")) play("popcorn_pop", 0.5, 0.95 + Math.random() * 0.1);
    }
    else if (ev.type === "pickup") { play("pickup_load", 0.8) || (beep(660, 0.12, "triangle", 0.08), beep(880, 0.16, "triangle", 0.08, 0.1)); toast("Loaded " + ev.items.length + " more!", 1100); if (g.bonusOn && !g.delivery.topup && !state.replay) firstTip("bonus", "Stay on the mat for bonus loads. They pay extra, but only your own loads count for stars."); }
    else if (ev.type === "dropoff") { play("present_drop",.75) || (beep(680,.14,"sine",.08),beep(910,.18,"triangle",.06,.05)); toast("Porch delivered!",1000); }
    else if (ev.type === "missedDrop") { play("denied", 0.36) || beep(247,.22,"triangle",.06); toast("Passed a porch",950); }
    else if (ev.type === "missed") { play("driver_gasp", 0.3) || beep(247, 0.3, "triangle", 0.07); toast("Missed the pickup!", 1200); }
    else if (ev.type === "ruined") { (ev.cargo === "pudding" && play("pudding_wobble", 0.8)) || play("cake_squash", 0.8); toast(ev.cargo==="pudding" ? "Pudding toppled!" : "Cake toppled!", 900); if (!state.replay) markLoss(g, ev); }
    else if (ev.type === "dock") { thud(1); toast("Bumped the depot!", 1000); }
    else if (ev.type === "tailgateLoose") { play("strap_strain", 0.38); toast("Tailgate loose. Ease over bumps.", 1600); if (!state.replay) buzz("warning"); }
    else if (ev.type === "tailgateLost") { thud(0.7); toast("Tailgate lost! Watch the load.", 1700); if (!state.replay) buzz("warning"); }
    else if (ev.type === "honk") { play("ducks", 0.8) || [740, 620].forEach((f, i) => beep(f, 0.12, "square", 0.05, i * 0.13)); toast("Ducks! +" + SH.BALANCE.duckPenalty + " s", 1100); if (!state.replay) buzz("light"); }
    else if (ev.type === "pop") { play("soda_pop", 0.8) || (beep(1400, 0.05, "square", 0.05), beep(500, 0.2, "sawtooth", 0.04, 0.05)); toast("The soda popped!", 900); if (!state.replay) { markLoss(g, ev); buzz("warning"); } }
    else if (ev.type === "hay") { play("hay_crash", 0.7) || thud(0.5); toast("Hay! +1 coin", 700); }
    else if (ev.type === "splash") play("splash", 0.6) || beep(300 + Math.random() * 200, 0.12, "sine", 0.04);
    else if (ev.type === "zone") {
      const say = { dropoff:"Stop on the doormat", drift:"Snowdrift: carry your speed", wind: "Gusty! Mind the load", slick: g.regionIndex === 3 || g.delivery.winter ? "Ice! Brake early" : "Wet cobbles!", bridge: "Bridge: take it steady", ford: "Ford: keep your speed up", pickup: "Pickup stop: pull up here", ducks: "Ducks crossing: wait for the gap", hay: "Hay ahead: steady, not fast", seesaw: "Seesaw bridge: ease over the middle" }[ev.feature];
      if (say) hint(say, 2600);
      const sound = { bridge: "plank_rattle", ford: "mud_squelch", seesaw: "seesaw_groan", sails: "gate_open",
        awning: "awning_boing", bump: "gravel_spray" }[ev.feature];
      const fallback = { drift: "snow_drift", bridge: "bridge_creak", wind: "wind_gust", ramp: "ramp_whoosh", bump: "speed_bump" }[ev.feature];
      if (!(sound && play(sound, 0.45)) && fallback) play(fallback, 0.6);
    }
  });
  playLostCargo(g, impacts);
}

// ════ Replay (Q14): the last 3 seconds before a loss ════════════════
// A lost run is rebuilt from its setup and recorded pedals, the way a ghost is,
// fast-forwarded to 3 s before the end and shown at 70% speed. Results are untouched:
// the card comes back exactly as it was. Tap the road to skip.
const REPLAY_SECONDS = 3, REPLAY_SPEED = 0.7;
function canReplay(g, r) {
  return r.status !== "done" && !g.delivery.long && !g.delivery.winter && !!state.runOpts && g.rec.length > 0 && g.time > 0.5;
}
function watchReplay() {
  const recorded = state.game || state.resultReplay, o = state.resultReplay?.opts || state.runOpts;
  if (!recorded || !o || state.mode !== "result" || !recorded.rec.length) return;
  const rec = recorded.rec, end = recorded.time, from = Math.max(0, end - REPLAY_SECONDS);
  let i = 0, k = 0;
  const next = () => {
    if (i >= rec.length) return { gas: false, brake: false };
    const bits = rec[i];
    if (++k >= rec[i + 1]) { i += 2; k = 0; }
    return { gas: !!(bits & 1), brake: !!(bits & 2) };
  };
  let g;
  try {
    g = SH.createGame({ ...o, cargoAudio: false });
    while (g.status === "driving" && g.time < from - 1e-6) g.step(next());
  } catch (e) { return; }
  g.events.length = 0;
  state.replay = { game: g, next, end, acc: 0, after: 0, card: sheet.innerHTML };
  state.mode = "replay";
  world.ghostGame = null; world.ghostKind = null; world.ghostLabel = "";
  world.buildRoute(g);
  veil.classList.remove("on");
  driveEl.hidden = false; driveEl.classList.add("replaying");
  engineLoops(o.truck); roadLoops(SH.regionFor(o.delivery.region).id);
  hint("Replay: the last 3 seconds. Tap to skip", 2600);
  kick();
}
function replayFrame(dt) {
  const R = state.replay, g = R.game;
  R.acc += dt * REPLAY_SPEED;
  while (R.acc >= SH.STEP) {
    snapBodies(g);
    const driving = g.status === "driving";
    g.step(driving ? R.next() : { gas: false, brake: false });
    if (!driving) R.after += SH.STEP;
    R.acc -= SH.STEP;
  }
  world.alpha = Math.min(1, R.acc / SH.STEP);
  drainEvents(g);
  if (g.status === "driving") roadSounds(g);
  const now = performance.now();
  if (now > state.toastUntil) $("toast").classList.remove("on");
  if (now > state.hintUntil) $("hint").classList.remove("on");
  engineSound(g, g.status === "driving");
  world.frameGame(g, dt);
  // A run that ended in mid-air settles for a moment; a replay that somehow kept going stops anyway.
  if (R.after > 1.2 || g.time > R.end + 1.5) endReplay();
}
function endReplay() {
  const R = state.replay;
  if (!R) return;
  state.replay = null;
  state.mode = "result";
  engineSound(null, false); engineLoops(null); roadLoops(null);
  $("toast").classList.remove("on"); $("hint").classList.remove("on");
  driveEl.classList.remove("replaying"); driveEl.hidden = true;
  sheet.innerHTML = R.card;
  veil.classList.add("on");
  focusResult();
}
canvas.addEventListener("pointerdown", () => { if (state.mode === "replay") endReplay(); });

// ════ Ghost: your best run, replayed through a second copy of the physics ═
// Until you beat him on a route, the ghost is Dash Dalloway, the rival: the bot
// driver run live at his speed for that route. After that it is your best run.
const RIVAL = "Dash Dalloway";
function makeGhost(delivery) {
  if (save.ghostOn === false || delivery.long || delivery.daily || delivery.garageTrial) return null;
  const rival = SH.rivalFor(delivery.id), saved = save.ghost[delivery.id];
  try {
    if (rival && save.stars[delivery.id] && (!save.rival[delivery.id] || delivery.raceDash)) {
      return { kind: "rival", rival, game: SH.createGame({ delivery, upgrades: SH.rivalUpgrades(rival.L), truck: "pickup", legacyDrivePhysics: true, legacyCargoPhysics: true }) };
    }
    if (saved && saved.v === 2 && (saved.rev || 1) === (delivery.rev || 1)) return { kind: "mine", time: saved.time, game: SH.createGame({ delivery, lasso: !!saved.lasso, upgrades: saved.upgrades, truck: saved.truck, drivePhysics: saved.drivePhysics, legacyDrivePhysics: !saved.drivePhysics, legacyCargoPhysics: !saved.cargoPhysics, bonus: !!saved.bonus }), rec: saved.rec, i: 0, k: 0 };
  } catch (e) { /* the run goes on without a ghost */ }
  return null;
}
function stepGhost() {
  const gh = state.ghost;
  if (!gh || gh.game.status !== "driving") return;
  if (gh.kind === "rival") gh.game.step(SH.botInput(gh.game, gh.rival.v));
  else {
    if (gh.i >= gh.rec.length) return;
    const bits = gh.rec[gh.i];
    gh.game.step({ gas: !!(bits & 1), brake: !!(bits & 2) });
    if (++gh.k >= gh.rec[gh.i + 1]) { gh.i += 2; gh.k = 0; }
  }
  gh.game.events.length = 0;
}

// ════ Delivery flow ═══════════════════════════════════════════════
function startDelivery(delivery) {
  if (!delivery) return;
  const event=winterAccess();

  if (delivery.id === "bonus-frost-starfall") delivery = { ...delivery, festive: !!currentEvent() };
  if (delivery.winter) {
    const canonical=SH.winterDelivery(delivery.id);
    if (!event || !canStartWinter(event,seasonProgress(save,event.key),canonical,sleighOwned())) return toMenu(event ? "winter" : "home");
    delivery={...canonical,eventKey:event.key};
  } else if (decemberDressing() && delivery.region===0) {
    delivery={...delivery,snowy:true};
  }
  // Paid content never starts without the unlock (Next delivery can point past Bakery Hills).
  if (delivery.cup && (delivery.cup !== weekKey() || !cup()?.legs.some(d => d.id === delivery.id))) return toMenu("events");
  if (routePaid(delivery)) return showUnlock("route");
  if (delivery.after && !roadOpen(delivery)) return toMenu("routes");
  if (delivery.truck === "rooute" && !ownsTruck("rooute")) return showUnlock("crew-truck");
  if (delivery.truck && !delivery.loan && truckPaid(delivery.truck) && !ownsTruck(delivery.truck)) return showUnlock("truck");
  if (!delivery.garageTrial) state.garageReturn = null;
  state.resultContext = state.resultReplay = null;
  state.routeSheetTrigger = null;
  // Straps arrive before the first road that needs them, however the player got there.
  if (delivery.id === "bakery-4" && !save.gifts.straps) giveStraps();
  ensureAudio();
  state.delivery = delivery;
  // A Special Order can name its truck; it must be owned to start.
  const truckId = delivery.truck || (delivery.winter && sleighOwned() && state.winterSleigh ? "sleigh" : drivingTruck());
  // The daily is driven in a loaner truck with set upgrades, the same for everyone.
  // The lasso: armed on any run that allows it while one is in the Pantry. Never in the
  // Daily, the Weekly Cup, Test Drives or Winter Haul, where everyone drives the same setup.
  const lasso = lassoAllowed(delivery) && save.lassoAuto !== false && (save.lassos || 0) > 0;
  const opts = { delivery, upgrades: Object.assign({}, delivery.loan && !delivery.garageTrial ? SH.rivalUpgrades(delivery.level) : save.upgrades), truck: truckId, lasso, bonus: true, cargoAudio: true };
  const game = SH.createGame(opts);
  // Kept for the replay of a lost run: the same setup plus the recorded pedals rebuild it exactly.
  state.runOpts = opts; state.replay = null;
  state.logs = null; state.melted = false; state.losses = [];
  state.lastSpot = null;
  lastTick = 0;
  state.nextRoadCue = 4; state.roadCue = 0; state.nextReverseBeep = 0; state.reversing = false;
  state.lastCoin = -Infinity; state.coinChain = 0;
  document.querySelectorAll(".progress b").forEach((el) => el.remove());
  state.game = game; state.acc = 0; state.endTimer = 0; state.hints = {}; state.hudExtra = -1; state.mile = 0; state.slow = 0;
  state.hintUntil = 0;
  $("hint").classList.remove("on");
  clearPedals();
  engineLoops(truckId);
  const region=SH.regionFor(delivery.region);
  setMusic("music_" + region.id);
  roadLoops(region.id);
  state.hudLoad = state.hudCoins = state.hudClock = null;
  world.look = look(truckId);
  state.runDriver = DRIVERS.find((d) => d.id === world.look.driver);
  syncMotion();
  state.ghost = delivery.winter ? null : makeGhost(delivery);
  world.ghostGame = state.ghost ? state.ghost.game : null;
  world.ghostKind = state.ghost ? state.ghost.kind : null;
  world.ghostLabel = !state.ghost ? "" : state.ghost.kind === "rival" ? RIVAL : "Your best " + state.ghost.time.toFixed(1) + "s";
  state.gap = state.ghost ? SH.ghostGap() : null;
  state.hudGap = null;
  $("gap").hidden = !state.gap;
  $("restart").hidden = false;
  $("horn").hidden = save.hornButton === false;
  $("lasso").hidden = !game.lassoLeft;
  world.buildRoute(game);
  ui.innerHTML = ""; veil.classList.remove("on");
  driveEl.hidden = false;
  const label = delivery.practice ? "Practice · " + delivery.name : delivery.topup ? "Top-Up Run: stop at each mat to load one more" : delivery.testDrive ? "Test Drive: " + delivery.name + " in the " + SH.truckSpec(truckId).name : delivery.long ? "Long Haul" : delivery.daily ? "World Tour Daily: " + SH.REGIONS[delivery.region].name + " in the " + SH.truckSpec(truckId).name : delivery.order ? SH.CUSTOMERS[delivery.customer].name + ": " + delivery.name : delivery.name || SH.REGIONS[delivery.region].name + " " + (delivery.index + 1);
  toast(label + ": " + (delivery.winter ? delivery.dropoffs + " porches" : loadSummary(delivery)), 1700);
  const ch = !delivery.long && !delivery.daily && save.stars[delivery.id] && !save.challenge[delivery.id] ? SH.challengeFor(delivery.id) : null;
  if (delivery.practice) hint("Land level beyond the blue flag. Practice earns no rewards.", 4000);
  else if (delivery.winter) hint("Stop on each doormat, then return to the depot",4500);
  else if (delivery.order) hint(SH.orderText(delivery), 4500);
  else if (state.ghost && state.ghost.kind === "rival") hint(RIVAL + " is racing you: " + state.ghost.rival.t + "s to beat", 4500);
  else if (ch) hint("Challenge: " + SH.challengeText(ch), 4500);
  else if (state.ghost) hint("Race your ghost: " + state.ghost.time.toFixed(1) + "s to beat", 4000);
  const d = localDate();
  if (!delivery.garageTrial) {
    if (!delivery.winter && !save.days.includes(d)) save.days = save.days.concat(d).slice(-60);
    persist();
  }
  edge = null;
  state.mode = "drive";
  hud(game);
  kick();
}

function toast(text, ms) { $("toast").textContent = text; $("toast").classList.add("on"); state.toastUntil = performance.now() + (ms || 1200); }
// Once per save, and never for players who have already used the feature.
function firstTip(key, text) {
  const tips = save.tips || (save.tips = {}), s = save.stats;
  if (tips[key]) return;
  tips[key] = 1;
  if (key === "bonus" ? s.bonusLoads : s.deepParks || s.nearParks) return;
  hint(text, 5200);
}
function hint(text, ms) { $("hint").textContent = text; $("hint").classList.add("on"); state.hintUntil = performance.now() + (ms || 3800); }

const ROUTE_TIPS = {
  "harbour-7": "Ease off before the bridge. Try the Long Hauler if the pickup keeps tipping.",
  "dunes-9": "Coast onto each flat top or carry speed toward the far slope.",
  "dunes-10": "Get the cheese settled before adding gas on the rise.",
  "dunes-11": "Follow the coin arcs and ease off before the gust.",
  "dunes-12": "Leave room to stop at the creamery after the first flat top.",
  "bakery-1": "Ease off before the first ramp, then brake early for the depot.",
  "bakery-2": "Aim for the coin arc. In the air, GAS lifts the nose and BRAKE lowers it.",
  "bakery-3": "Ease off before the drop and land with both wheels level to protect the eggs.",
  "bakery-5": "Brake onto the pickup mat. Wait for the required cargo, then decide whether to stay for bonus loads.",
};

// Teaches by doing, on the first deliveries only.
function coach(g) {
  if (g.delivery.garageTrial) return;
  const h = state.hints, x = g.truck.getPosition().x, id = g.delivery.id;
  if (save.tutorial < 1 && (id === "bakery-1" || webTrial && id === TRIAL_START)) {
    if (!h.gas && g.time > 0.3 && !state.input.gas) { h.gas = true; hint("Hold GAS to drive", 6000); }
    // The first ramp: the game slows for a moment and says what to do. Only the
    // picture slows; the physics keeps its fixed step.
    const ramp = g.terrain.features.find((f) => f.type === "ramp");
    if (!h.ease && ramp && x > ramp.x0 - 7 && x < ramp.x0) { h.ease = true; if (save.shake) state.slow = 0.7; hint("Ease off GAS before the ramp", 2500); }
    if (!h.brake && x > g.terrain.zoneStart - 26) { h.brake = true; hint("Depot ahead. Brake early and stop in the arrows", 5000); }
  }
  if (id === "bakery-2" && !save.stars[id] && !h.air) {
    const ramp = g.terrain.features.find((f) => f.type === "ramp");
    if (ramp && x >= ramp.x0 - 12) { h.air = true; hint(ROUTE_TIPS[id]); }
  }
  if (id === "bakery-3" && !save.stars[id] && !h.drop && !(webTrial && save.tutorial < 1 && x < 60)) { h.drop = true; hint(ROUTE_TIPS[id], 5000); }
  // Not on the very first road, which already has its own depot hint.
  if (save.tutorial >= 1 && g.parkable && g.inZone()) firstTip("park", "Stop with your front wheel in a ring for bonus coins.");
  if (g.stuckTime > 3.5 && !h.stuck) { h.stuck = true; hint("Stuck? Hold BRAKE to back up, then take a run at it", 5000); }
  if (!h.fuel && g.fuel / g.maxFuel < 0.22) { h.fuel = true; toast("Low fuel!", 1100); play("low_fuel", 0.7) || beep(330, 0.2, "square", 0.04); }
}

// What starts on the truck and what waits at the pickup stop, for the cards and the start message.
function loadSummary(d) {
  const n = d.load.length, later = d.pickup || 0;
  return later ? (n - later) + " loaded · " + later + " to pick up" : n + " load" + (n === 1 ? "" : "s");
}
// The same numbers while driving (no-break spaces keep each half whole if the label wraps), counted from the loads really on the truck.
function loadStatus(g) {
  const live = g.live(), waiting = g.pending.length;
  if (waiting) return live + "\u00a0loaded · " + waiting + "\u00a0to\u00a0pick\u00a0up";
  if (g.delivery.topup) return live + " loaded";
  return live + "/" + g.total + (g.pickupState === "missed" ? " · " + g.delivery.pickup + "\u00a0missed" : "");
}

function hud(g) {
  const live = g.live();
  const loadText = g.delivery.winter ? g.homes + "/" + g.delivery.dropoffs + " porches" : loadStatus(g);
  if (state.hudLoad !== loadText) { state.hudLoad = loadText; $("load").innerHTML = ico("load", "📦") + "\u00a0" + loadText; $("load").setAttribute("aria-label", g.delivery.winter ? loadText + " visited" : g.pending.length ? loadText : loadText.replace("/", " of ") + " loads on the truck"); }
  // Warnings carry a shape as well as a colour (Q19).
  $("load").className = (!g.delivery.winter && live + g.pending.length - 1 < g.need && g.total > 1 ? "chip warn" : "chip") + (g.pending.length && !g.delivery.winter ? " split" : "");
  // Hold for more: bonus loads get their own chip, so they never mix with the route's loads.
  const extra = g.bonusOn && !g.delivery.topup ? g.bonusLive() : 0;
  if (state.hudExtra !== extra) { state.hudExtra = extra; $("extra").hidden = !extra; $("extra").textContent = "+" + extra + " extra"; $("extra").setAttribute("aria-label", extra + " bonus load" + (extra > 1 ? "s" : "") + " on board"); }
  if (state.hudCoins !== g.coinsTaken) { state.hudCoins = g.coinsTaken; $("coins").innerHTML = ico("coin", "🪙") + " " + g.coinsTaken; }
  if (g.delivery.topup) {
    $("clock").textContent = "Stop " + (g.stops || 0) + " · " + g.live() + " on board";
  } else if (g.delivery.long) {
    const metres = Math.max(0, Math.round(g.truck.getPosition().x - 8)), mile = Math.floor(metres / 250);
    $("clock").textContent = metres + " m · next " + (mile + 1) * 250;
    if (mile > (state.mile || 0)) { state.mile = mile; toast(mile * 250 + " m!", 1100); play("medal", 0.5); }
  } else {
    // The clock shows the medal still in reach, and turns as each one passes.
    const m = g.medals, t = g.time, tier = t <= m.gold ? 3 : t <= m.silver ? 2 : t <= m.bronze ? 1 : 0;
    const text = Math.floor(t) + "s" + (tier ? " / " + ["", "bronze ", "silver ", "gold "][tier] + [0, m.bronze, m.silver, m.gold][tier] + "s" : "");
    if (state.hudClock !== text) { state.hudClock = text; $("clock").textContent = text; $("clock").className = "chip m" + tier; }
  }
  // The gap to the ghost at the same point on the road: minus means you are ahead.
  if (state.gap && g.status === "driving") {
    const gap = Math.round(state.gap.gap() * 10) / 10;
    if (state.hudGap !== gap) {
      state.hudGap = gap;
      const el = $("gap");
      el.textContent = (gap > 0 ? "+" : gap < 0 ? "\u2212" : "") + Math.abs(gap).toFixed(1) + "s";
      el.className = "chip gap " + (gap < 0 ? "ahead" : gap > 0 ? "behind" : "");
      el.setAttribute("aria-label", gap < 0 ? Math.abs(gap).toFixed(1) + " seconds ahead of the ghost" : gap > 0 ? gap.toFixed(1) + " seconds behind the ghost" : "Level with the ghost");
    }
  }
  // Soda fizz: a gauge that fills with every knock and pops the crate when full.
  const hasSoda = g.cargo.some((c) => c.type === "soda" && !c.lost && !c.broken && !c.delivered);
  if ($("fizz").hidden === hasSoda) $("fizz").hidden = !hasSoda;
  if (hasSoda) {
    const fz = Math.round((g.fizz || 0) * 20) / 20;
    if (state.hudFizz !== fz) { state.hudFizz = fz; $("fizz").firstChild.style.width = (fz * 100) + "%"; $("fizz").className = "chip fizz" + (fz > 0.7 ? " warn" : ""); $("fizz").setAttribute("aria-label", "Soda fizz " + Math.round(fz * 100) + "%"); }
  }
  const f = g.fuel / g.maxFuel;
  $("fuel").style.width = (f * 100).toFixed(1) + "%";
  $("fuel").className = f < 0.25 ? "low" : "";
  $("prog").style.width = Math.min(100, (g.truck.getPosition().x / g.terrain.zoneStart) * 100).toFixed(1) + "%";
  const loading = g.status === "driving" && g.inPickup();
  const bonus = g.status === "driving" && g.bonusInfo();
  const dropping = g.status === "driving" && g.inDropoff();
  const showStop = dropping || loading || !!bonus || (g.status === "driving" && g.inZone());
  $("stop").hidden = !showStop;
  const spot = !bonus && g.status === "driving" && g.inZone() && g.spotAt();
  $("stop").firstElementChild.textContent = dropping ? "Stop on the doormat" : loading ? "Stop to load" : bonus ? "Stay for more: +" + bonus.n + " of " + bonus.max : g.delivery.winter ? "Stop at the depot" : spot ? "Stop here: " + spot + " spot" : "Stop to unload";
  if (spot && spot !== state.lastSpot && g.speed() < 2) { play("spot_ring", 0.6) || play("stop_tick", 0.5, 1.5) || beep(1320, 0.08, "triangle", 0.06); buzz("selection"); }
  state.lastSpot = spot;
  if (showStop) {
    const progress = bonus ? bonus.progress : g.stopProgress();
    $("stopbar").style.width = (progress * 100).toFixed(0) + "%";
    if (progress > 0.02 && progress < 1 && g.time - lastTick > 0.3) { lastTick = g.time; play("stop_tick", 0.35, 0.9 + progress * 0.4); }
  }
}

function finishDelivery(g) {
  engineSound(null, false);
  const d = state.delivery;
  const dailyDate = d.daily ? d.id.slice("daily-".length) : "";
  if (d.daily && save.daily.last >= dailyDate) d.paid = true;
  const r = SH.report(g);
  if (paywalled() && !d.cup) SH.recordTry(d, r, save.tries);
  if (d.garageTrial) { persist(); return finishGarageTrial(g, r); }
  const resultGame = state.game;
  const resultSound = (fn, delay) => setTimeout(() => {
    if (state.game === resultGame && state.mode === "result") fn();
  }, delay);
  if (r.parked) resultSound(() => play("park_" + r.parked, 0.7), 700);
  if (d.winter) return finishWinterRun(r,d);
  const s = save.stats;
  s.metres += Math.round(Math.max(0, g.truck.getPosition().x - 8));
  s.bestAir = Math.max(s.bestAir, r.bestAir);
  s.topSpeed = Math.max(s.topSpeed, r.topSpeed);
  s.landings += r.landings || 0;
  // Mastery grows with distance driven on a delivery made, or any Long Haul.
  const truckId = g.spec.id, mBefore = masteryLevel(truckId);
  let masteryPay = 0, masteryUp = 0;
  if ((r.status === "done" || d.long) && ownsTruck(truckId)) {
    save.mastery[truckId] = (save.mastery[truckId] || 0) + r.metres;
    masteryPay = Math.round(r.earned * masteryBonus(truckId));
    if (masteryPay) { save.coins += masteryPay; s.earned += masteryPay; }
    if (masteryLevel(truckId) > mBefore) masteryUp = masteryLevel(truckId);
  }
  const newPaints = masteryUp ? PAINTS.filter((p) => p.how.truck === truckId && p.how.level > mBefore && p.how.level <= masteryUp) : [];
  save.coins += r.earned; s.earned += r.earned;
  const beforeRegion = maxRegion();
  const previousStars = save.stars[d.id] || 0;
  let streakLine = "", longBest = false, gift = "", orderPay = 0, tip = 0, cupLine = "", eggs = null, eggPay = 0;
  const milestones = [];
  if (d.topup) {
    // Top-Up Run: the best score of the day in each region.
    const key = d.id, best = save.topupBest || (save.topupBest = {});
    if (r.score > (best[key] || 0)) { best[key] = r.score; longBest = r.score > 0; }
    s.topupStops = Math.max(s.topupStops || 0, r.stops);
  } else if (d.long) {
    s.longBest = Math.max(s.longBest, r.metres); s.longMetres += r.metres;
    // Every 250 m reached for the first time in a region pays once.
    const reg = d.region, before = save.longMile[reg] || 0, mile = Math.floor(r.metres / 250);
    for (let k = before + 1; k <= mile; k++) { const pay = Math.round(20 * k * SH.REGIONS[reg].pay); milestones.push({ m: k * 250, pay }); save.coins += pay; s.earned += pay; }
    save.longMile[reg] = Math.max(before, mile);
    save.longBest[reg] = Math.max(save.longBest[reg] || 0, r.metres);
    if (r.score > (save.long[r.truck] || 0)) { save.long[r.truck] = r.score; longBest = r.score > 0; }
  } else if (r.status === "done") {
    s.deliveries += 1; s.crates += r.kept; s.eggs += r.kinds.eggs;
    s.bonusLoads = (s.bonusLoads || 0) + (r.bonusKept || 0);
    if (r.parked === "deep") s.deepParks = (s.deepParks || 0) + 1; else if (r.parked === "near") s.nearParks = (s.nearParks || 0) + 1;
    s.melons += r.kinds.melon; s.cakes += r.kinds.cake; s.popcorn += r.kinds.popcorn;
    if (r.time <= r.par) s.coldIcecream += r.kinds.icecream;
    if (r.featMax && r.featMax.bridge != null) s.bridges += 1;
    if (r.truck === "tuktuk" && r.stars === 3 && d.region > 0) s.tuktukAway += 1;
    if (d.order) {
      // A Special Order: paid and a depot part given the first time, with two stars.
      if (r.stars >= 2 && !save.orders[d.id]) {
        save.orders[d.id] = true; save.parts += 1;
        orderPay = Math.round(30 * SH.REGIONS[d.region].pay);
        save.coins += orderPay; s.earned += orderPay;
      }
      if (d.eggs) {
        // Forty Eggs pays once for beating Duncan's one egg and once for all forty.
        eggs = SH.eggCount(d, r.kept);
        const before = save.fortyEggs || 0, all = d.load.length * d.eggs;
        eggPay = (before < 2 && eggs > 1 ? 20 : 0) + (before < all && eggs === all ? 60 : 0);
        save.fortyEggs = Math.max(before, eggs);
        save.coins += eggPay; s.earned += eggPay;
      }
      if (d.twist === "rush" && r.stars >= 2 && r.time <= r.medals.gold && !r.dockHit) {
        tip = Math.round(10 * SH.REGIONS[d.region].pay);
        save.coins += tip; s.earned += tip;
      }
    } else if (d.testDrive) {
      save.testDrives = save.testDrives || {};
      if (r.stars > (save.testDrives[d.id] || 0)) save.testDrives[d.id] = r.stars;
    } else if (d.daily) {
      if (!save.daily.last || save.daily.last < dailyDate) {
        const yesterday = new Date(dailyDate + "T12:00:00");
        yesterday.setDate(yesterday.getDate() - 1);
        save.daily.streak = save.daily.last === localDate(yesterday) ? save.daily.streak + 1 : 1;
        save.daily.last = dailyDate;
        streakLine = save.daily.streak + "-day daily streak";
        if (save.daily.streak % 7 === 0) { save.coins += 150; s.earned += 150; streakLine += ": a full week! +150"; }
      }
    } else {
      if (r.stars > (save.stars[d.id] || 0)) save.stars[d.id] = r.stars;
      // Best time per truck, for the route sheet (Q17).
      if (r.stars >= 2) { save.truckBest = save.truckBest || {}; const tb = (save.truckBest[d.id] ||= {}), tt = Math.round(r.time * 10) / 10; if (!tb[r.truck] || tt < tb[r.truck]) tb[r.truck] = tt; }
      if (!save.best[d.id] || r.time < save.best[d.id]) { if (save.best[d.id] && r.stars >= 2) resultSound(() => play("saved", 0.6), 2000); save.best[d.id] = Math.round(r.time * 10) / 10; }
      if (r.express) save.express[d.id] = true;
      if (r.medal > (save.medal[d.id] || 0)) save.medal[d.id] = r.medal;
      // Keep the pedals of the fastest run, for the ghost.
      // The ghost replays these pedals through the same physics, so it needs the upgrades too.
      if (d.cup) cup();
      if (d.cup && d.cup !== weekKey()) cupLine = "That Cup closed at midnight. Your road record still counts.";
      else if (d.cup && d.cup === save.cup.week && r.stars >= 2 && !r.dockHit) {
        const t = Math.round(r.time * 10) / 10, c = cup();
        if (!save.cup.best[d.id] || t < save.cup.best[d.id]) save.cup.best[d.id] = t;
        const total = cupTotal(c), tier = cupTier(c), got = c.legs.filter((x) => save.cup.best[x.id]).length;
        if (paywalled()) SH.recordTry(d, r, save.tries, total != null);
        cupLine = "Weekly Cup leg: " + t + "s" + (total != null ? ". Total " + total + "s" : ". " + got + " of 5 legs done");
        ["bronze", "silver", "gold"].forEach((k) => {
          if (tier && ["bronze", "silver", "gold"].indexOf(k) <= ["bronze", "silver", "gold"].indexOf(tier) && !save.cup.paid[k]) {
            save.cup.paid[k] = true; save.coins += CUP_PAY[k]; s.earned += CUP_PAY[k]; cupLine += ". " + k[0].toUpperCase() + k.slice(1) + " cup +" + CUP_PAY[k];
            if (k === "gold") s.cupGolds = (s.cupGolds || 0) + 1;
          }
        });
      } else if (d.cup) cupLine = "Cup legs count with two stars and a clean stop.";
      if (save.best[d.id] === Math.round(r.time * 10) / 10 && g.rec.length < 6000) save.ghost[d.id] = { v: 2, rev: d.rev || 1, drivePhysics: g.drivePhysics, cargoPhysics: g.cargoPhysics, bonus: !!g.bonusOn, lasso: !!g.lassoLeft || !!g.lassoUsed, truck: r.truck, upgrades: Object.assign({}, save.upgrades), rec: g.rec.slice(), time: r.time };
    }
    // Bakery Hills 4 is the first route where a bare truck loses its load, so the farm hands over spare straps first.
    if (d.id === "bakery-3" && !save.gifts.straps) gift = giveStraps();
    if (save.tutorial < 1 && (d.id === "bakery-1" || webTrial && d.id === TRIAL_START)) save.tutorial = 1;
    else if (save.tutorial < 2 && d.id === "bakery-2") save.tutorial = 2;
  } else s.failed += 1;
  // Route challenge: paid once, the first time it is met.
  const ch = !d.long && !d.daily ? SH.challengeFor(d.id) : null;
  let chPay = 0;
  // The golden crumb: three stars, gold and the route challenge, all in one run.
  const crumbNew = !!ch && !d.order && !d.cup && r.stars === 3 && r.medal === 3 && SH.challengeMet(ch, r) && !save.crumb[d.id];
  if (crumbNew) { save.crumb[d.id] = true; save.coins += 25; s.earned += 25; }
  // Lassos: one is used up when it saves a load; new ones come from rare milestones.
  const lassoLines = [];
  if (r.lassoUsed) { save.lassos = Math.max(0, (save.lassos || 0) - 1); lassoLines.push("Your lasso saved a load. " + save.lassos + " left"); }
  const earnLasso = (key, why) => { if (save.gifts[key]) return; const line = giveLasso(why); if (line) { save.gifts[key] = true; lassoLines.push(line); } };
  if (crumbNew && Object.keys(save.crumb).length % 5 === 0) earnLasso("lasso-crumb-" + Object.keys(save.crumb).length, Object.keys(save.crumb).length + " golden crumbs");
  if (d.id === "bakery-8" && r.stars === 3) earnLasso("lasso-bigbake", "Three stars on The Big Bake");
  if (d.topup && r.stops >= 10) earnLasso("lasso-topup10", "Top-Up Run stop 10");
  if (d.order && r.stars === 3 && Object.keys(save.orders).length >= 10) earnLasso("lasso-orders10", "Ten Special Orders");
  r.challengeDone = !!ch && SH.challengeMet(ch, r);
  if (r.challengeDone && !save.challenge[d.id]) {
    save.challenge[d.id] = true;
    chPay = Math.round(20 * SH.REGIONS[d.region].pay);
    save.coins += chPay; s.earned += chPay;
  }
  // The rival: paid once, the first time you beat his time with a clean delivery.
  const raced = state.ghost && state.ghost.kind === "rival" ? state.ghost.rival : null;
  let rivalLine = "", rivalPay = 0;
  if (raced) {
    const gap = Math.abs(r.time - raced.t).toFixed(1);
    if (r.status === "done" && r.stars >= 2 && !r.dockHit && r.time < raced.t) {
      r.beatRival = true;
      rivalPay = save.rival[d.id] ? 0 : Math.round(15 * SH.REGIONS[d.region].pay);
      save.rival[d.id] = true;
      save.coins += rivalPay; s.earned += rivalPay;
      rivalLine = "You beat " + RIVAL + " by " + gap + "s" + (rivalPay ? " +" + rivalPay : "");
    } else if (r.status === "done" && r.time < raced.t) rivalLine = "Faster than " + RIVAL + ", but it only counts with two stars and a clean stop";
    else if (r.status === "done") rivalLine = RIVAL + " was " + gap + "s faster";
  }
  // Your own ghost: same rules as the rival, so it only counts with two stars and a clean stop.
  const mine = state.ghost && state.ghost.kind === "mine" ? state.ghost : null;
  let ghostLine = "", beatGhost = false;
  if (mine && r.status === "done") {
    const gap = Math.abs(r.time - mine.time).toFixed(1);
    if (r.time < mine.time && r.stars >= 2 && !r.dockHit) { beatGhost = true; save.ghostWins[d.id] = true; ghostLine = "You beat your ghost by " + gap + "s"; }
    else if (r.time < mine.time) ghostLine = "Faster than your ghost, but it only counts with two stars and a clean stop";
    else ghostLine = gap === "0.0" ? "Dead level with your ghost" : "Your ghost was " + gap + "s faster";
  }
  // Fast lane: three stars on the very first try at route 1 offers route 3 straight away.
  const fastLane = d.id === "bakery-1" && r.stars === 3 && !save.stars["bakery-2"] && !save.stars["bakery-3"] && s.deliveries === 1;
  const offer = offerCard(r, d) || trialCard(r, d);
  if (!offer) askForReview(r, d);
  const stageNow = depotStage(), stageUp = d.order && orderPay && DEPOT_PARTS[stageNow - 1] === save.parts && stageNow > 1 ? stageNow : 0;
  r.beatGhost = beatGhost; r.orderDone = !!d.order && r.status === "done" && r.stars >= 2;
  const done = countJobs(r);
  s.contracts += done.length;
  const goals = checkGoals(r);
  const newRegion = maxRegion() > beforeRegion ? SH.REGIONS[maxRegion()].name : null;
  if (newRegion && maxRegion() === 1) earnLasso("lasso-dunes", "Welcome to Dairy Dunes");
  const meeting = r.status === "done" ? duncanMeeting() || crewMeeting() : "";
  const pair = r.status === "done" ? pairedDriver(truckId) : null;
  const crewProgress = bunnyProgress();
  persist();

  const why = { empty: "You reached the depot empty. You keep your road coins. Deliver at least one item to clear the route.", porches: "Make at least one porch delivery to clear this route.", flip: "The truck ended up on its roof.", fuel: "You ran out of fuel." }[r.reason] || "";
  const list = r.lines.map((l) => `<li><span>${esc(l.label)}</span><b>+${l.coins}</b></li>`).join("");
  const context = { delivery: d, cleared: r.status === "done", previousStars, openedRegion: newRegion ? maxRegion() : null };
  state.resultContext = context;
  const onward = resultAction(context);
  const career = d.side || isCareer(d);
  const progress = career && r.status === "done"
    ? `${previousStars && r.stars > previousStars ? "New best" : "Route cleared"} · Best ${starsText(save.stars[d.id])} of 3` : "";
  const medalName = ["", "Bronze", "Silver", "Gold"][r.medal];
  const loss = state.losses?.[0];
  if (career) {
    state.suggestedPart = r.reason === "fuel" ? "tank" : loss?.type === "broken" ? "suspension"
      : loss?.type === "lost" || loss?.type === "ruined" ? "straps" : null;
  }
  const upcoming = nextBest(r, d);
  const tipAfterLoss = r.status !== "done" || loss || (career && r.stars < 3) ? failTip(r, d, loss) : "";
  const stars = "★".repeat(r.stars) + "☆".repeat(3 - r.stars);
  sheet.innerHTML = `<div class="delivery-details" tabindex="0" role="region" aria-label="Delivery details">
    ${offer}
    <h2 tabindex="-1">${d.topup ? "Top-Up Run: stop " + r.stops : d.long ? "Long Haul: " + r.metres + " m" : d.daily && r.status === "done" ? "Daily complete" : r.status === "done" ? "Delivered!" : "Delivery failed"}</h2>
    ${receipt(r, d)}
    ${d.topup ? `<p>Score ${r.score}${longBest ? ". Your best today!" : ", today's best " + ((save.topupBest || {})[d.id] || 0) + "."} Every load on board at a stop scores. Same road all day, a new one tomorrow.</p>` : d.long ? `<p>Score ${r.score}${longBest ? ". New best for this truck!" : ", best " + (save.long[r.truck] || 0) + "."} Best distance in ${esc(SH.REGIONS[d.region].name)}: ${save.longBest[d.region] || 0} m</p>` : `<div class="stars" aria-label="${r.stars} stars">${[...stars].map((c) => `<span>${c === "★" ? ico("star_on", c, "ico star") : ico("star_off", c, "ico star")}</span>`).join("")}</div>`}
    ${progress ? `<p class="career-result" role="status">${esc(progress)}</p>` : ""}
    ${onward ? `<p class="career-next" data-result-next>${esc(onward.detail)}</p>` : ""}
    ${isCareer(d) && r.status === "done" && d.id === SH.DELIVERIES[SH.DELIVERIES.length - 1].id ? deliveryBoard() : ""}
    ${meeting || (crewProgress ? `<p class="nextbest">${esc(crewProgress)}</p>` : "")}
    ${pair ? `<p class="nextbest">${pair.name} · ${esc(pair.line)}</p>` : ""}
    ${career ? `<p class="sub">${esc(starGuide(r.total, d.dropoffs))}</p>` : ""}
    ${d.daily && r.status === "done" ? `<p class="sub">${save.daily.streak}-day streak · The next Daily opens at local midnight.</p>` : ""}
    ${why && !d.long ? `<p>${esc(why)}</p>` : ""}
    ${r.dockHit && r.status === "done" && !d.long ? "<p>You hit the depot wall, so no medal this time. Brake and stop inside the arrows.</p>" : ""}
    ${loss && !d.long ? `<p class="challenge">${esc(lossSummary(loss))}</p>` : ""}
    ${d.long ? "" : deliveryReply(d, r, loss, tipAfterLoss, !!meeting || stageUp > 0 || eggs != null)}
    ${r.missedPickup ? "<p>You drove past the pickup stop, so those loads were left behind.</p>" : ""}
    ${r.status === "done" && !d.long ? `<p>${r.time.toFixed(1)}s${medalName ? ", " + ico("medal_" + medalName.toLowerCase()) + " " + medalName + " medal" : ""}. Gold ${r.medals.gold}s, silver ${r.medals.silver}s, bronze ${r.medals.bronze}s</p>` : ""}
    ${list ? `<ul class="lines">${list}<li class="total"><span>Earned</span><span>${ico("coin", "🪙")} ${r.earned}</span></li></ul>` : ""}
    ${masteryPay ? `<div class="unlocked">${ico("garage", "🚚")} ${esc(SH.truckSpec(truckId).name)} mastery ${masteryLevel(truckId)} bonus +${masteryPay}</div>` : ""}
    ${masteryUp ? `<div class="unlocked">${ico("garage", "🚚")} ${esc(SH.truckSpec(truckId).name)} reached mastery level ${masteryUp}</div>` : ""}
    ${newPaints.map((p) => `<div class="unlocked">${ico("paint", "🎨")} New paint: ${esc(p.name)}</div>`).join("")}
    ${orderPay ? `<div class="unlocked">${SH.CUSTOMERS[d.customer].icon} ${esc(SH.CUSTOMERS[d.customer].name)} · +${orderPay} coins and a depot part</div>` : ""}
    ${milestones.map((x) => `<div class="unlocked">${ico("long_haul", "🛣️")} First time past ${x.m} m here +${x.pay}</div>`).join("")}
    ${cupLine ? `<div class="${/cup \+/.test(cupLine) ? "unlocked" : "challenge"}">${ico("medal_gold", "🏆")} ${esc(cupLine)}</div>` : ""}
    ${eggs != null ? `<div class="unlocked">🥚 ${eggs} of ${d.load.length * d.eggs} eggs. Duncan managed 1.${eggPay ? " +" + eggPay : ""}</div>${duncanSays(DUNCAN.eggs[eggs === d.load.length * d.eggs ? "all" : eggs >= 30 ? "most" : "some"])}` : ""}
    ${stageUp ? `<div class="unlocked">${ico("garage", "🏗️")} Your depot grew: ${esc(DEPOT_STAGES[stageUp - 1])}</div>${duncanSays(DUNCAN.stages[stageUp - 1])}` : ""}
    ${tip ? `<div class="unlocked">${ico("clock", "⏱️")} Rush tip +${tip}</div>` : ""}
    ${d.order && r.status === "done" && r.stars < 2 && !save.orders[d.id] ? `<p class="challenge">${esc(SH.CUSTOMERS[d.customer].name)} needs at least two stars.</p>` : ""}
    ${rivalLine ? `<div class="${rivalPay ? "unlocked" : "challenge"}">${ico("ghost", "🏁")} ${esc(rivalLine)}</div>` : ""}
    ${ghostLine ? `<div class="${beatGhost ? "unlocked" : "challenge"}">${ico("ghost", "👻")} ${esc(ghostLine)}</div>` : ""}
    ${crumbNew ? `<div class="unlocked">${ico("medal_crumb", "✨")} Golden crumb! Three stars, gold and the challenge in one run +25</div>` : ""}
    ${chPay ? `<div class="unlocked">${ico("challenge", "🎯")} Challenge done: ${esc(SH.challengeText(ch))} +${chPay}</div>` : ""}
    ${ch && !save.challenge[d.id] && r.status === "done" ? `<p class="challenge">${ico("challenge", "🎯")} Challenge: ${esc(SH.challengeText(ch))}</p>` : ""}
    ${gift ? `<div class="unlocked">${ico("up_straps", "🪢")} ${esc(gift)}</div>` : ""}
    ${streakLine ? `<div class="unlocked">${ico("daily", "📅")} ${esc(streakLine)}</div>` : ""}
    ${newRegion ? `<div class="unlocked">${ico("map", "🗺️")} New region: ${esc(newRegion)}</div>` : ""}
    ${lassoLines.map((l) => `<div class="unlocked">${ico("lasso", "🪢")} ${esc(l)}</div>`).join("")}
    ${done.map((c) => `<div class="unlocked">${ico("contracts", "📋")} ${esc(c.text)} +${c.pay}</div>`).join("")}
    ${goals.map((g2) => `<div class="unlocked">${ico("goal_" + g2.id, g2.icon)} ${esc(g2.name)} +${g2.coins}</div>`).join("")}
    ${d.daily ? `<p class="nextbest">${ico("daily", "📅")} Tomorrow: ${esc(SH.REGIONS[SH.dailyRegion(localDate(new Date(Date.now() + 864e5)))].name)}.</p>` : ""}
    ${fastLane ? `<div class="unlocked">Three stars first time. You can skip ahead to Egg Farm Drop. <button class="btn" data-act="skip" style="margin-top:6px">Skip ahead</button></div>` : ""}
    ${upcoming ? `<p class="nextbest">${esc(upcoming)}</p>` : ""}
    </div>
    <div class="row delivery-actions">
      ${onward ? `<button class="btn primary" data-act="next">${esc(onward.label)}</button>` : ""}
      <button class="btn${onward ? "" : " primary"}" data-act="retry">${d.daily ? r.status === "done" ? "Replay Daily" : "Retry Daily" : d.long ? "Same road" : r.status === "done" ? "Replay" : "Try again"}</button>
      ${onward?.kind === "side" ? '<button class="btn" data-act="career">Continue Career</button>' : ""}
      ${canReplay(g, r) ? '<button class="btn" data-act="replay">Watch the last 3 s</button>' : ""}
      ${d.long && !d.topup ? '<button class="btn" data-act="newroad">New road</button>' : ""}
      <button class="btn" data-act="garage">Garage</button>
      <button class="btn" data-act="delivery-back">${d.long ? "Long Haul" : d.order ? "Orders" : d.daily || d.cup ? "Events" : "Routes"}</button>
    </div>`;
  veil.classList.add("on");
  focusResult();
  watchOffer();
  engineLoops(null); roadLoops(null);
  if (r.status === "done" && !d.long) for (let i = 0; i < r.stars; i++) {
    resultSound(() => play("star_" + (i + 1), 0.52) || play("star", 0.6, 1 + i * 0.08), 500 + i * 170);
  }
  // His greeting and comments have a voice too, unless an order's customer is already speaking.
  const duncan = !d.order && sheet.querySelector("[data-duncan]");
  if (duncan) resultSound(() => play("duncan_" + duncan.dataset.duncan, 0.34), 1000);
  if (d.order) {
    const voice = SH.CUSTOMERS[d.customer].id + "_" + (orderPay ? "delighted" : r.status === "done" ? "happy" : "worried");
    resultSound(() => play(voice, 0.34), 1000);
  }
  if (chPay) resultSound(() => play("stamp", 0.42), 1250);
  if (save.crumb[d.id] && r.medal === 3 && r.stars === 3) resultSound(() => play("crumb", 0.52), 1450);
  if (r.dockHit) resultSound(() => play("near_miss", 0.33), 380);
  if (r.medal) resultSound(() => play("medal", 0.7), 1150);
  if (goals.length) resultSound(() => play("goal", 0.7), 1500);
  if (done.length) resultSound(() => play("contract_done", 0.7), 1800);
  if (r.status === "done" || d.long) play("delivered", 0.9) || [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.24, "triangle", 0.07, i * 0.1));
  else play("failed", 0.8) || [294, 247].forEach((f, i) => beep(f, 0.3, "triangle", 0.07, i * 0.16));
  $("drive").hidden = true;
}
// A run can cross midnight. Keep its report and rewards, but retire expired actions.
function retireWinterActions() {
  if (!state.delivery?.winter || winterAccess()?.key === state.delivery.eventKey) return;
  $("restart").hidden = true;
  if (state.mode !== "result" && state.mode !== "paused") return;
  sheet.querySelector('[data-act="retry"]')?.remove();
  sheet.querySelector('[data-act="winter-next"]')?.remove();
  const back = sheet.querySelector('[data-act="winter"]');
  if (back) {
    back.dataset.act = "home";
    back.textContent = "Home";
  }
}

function finishWinterRun(report, delivery) {
  const { rewards, coins } = finishWinter(save,delivery.eventKey,delivery,report,masteryLevel);
  persist();
  const done=report.status==="done";
  const reason={porches:"No porches received a load. Brake before the doormat and stop until the meter fills.",
    flip:"The truck ended up on its roof.",fuel:"You ran out of fuel."}[report.reason] || "";
  const next=delivery.orderKind==="route" && SH.WINTER_ROUTES[delivery.index+1];
  const event=winterAccess();
  const canAdvance=done && next && event && canStartWinter(event,seasonProgress(save,event.key),next,sleighOwned());
  const pair = done ? pairedDriver(report.truck) : null;
  sheet.innerHTML = `<div class="delivery-details" tabindex="0" role="region" aria-label="Delivery details">
    <h2>${done ? "Present round complete" : "Delivery failed"}</h2>
    <div class="stars" aria-label="${report.stars} stars">${"★".repeat(report.stars)}${"☆".repeat(3-report.stars)}</div>
    <p>${report.kept} of ${report.total} presents delivered · ${coins} coins</p>
    ${done && report.kept < report.total ? "<p>Brake before the parcel sign and wait for the window to light up.</p>" : ""}
    ${reason ? `<p>${esc(reason)}</p>` : ""}
    ${rewards.map((reward)=>`<div class="unlocked">${esc(reward)}</div>`).join("")}
    ${pair ? `<p class="nextbest">${pair.name} · ${esc(pair.line)}</p>` : ""}
    ${delivery.orderKind==="workshop" && report.stars<2 ? "<p>Earn two stars to complete this order.</p>" : ""}
    </div>
    <div class="row delivery-actions">
      ${canAdvance ? '<button class="btn primary" data-act="winter-next">Next route</button>' : ""}
      <button class="btn" data-act="retry">Try again</button>
      <button class="btn" data-act="winter">Back to Winter Haul</button>
    </div>`;
  retireWinterActions();
  veil.classList.add("on"); driveEl.hidden=true;
  engineLoops(null); roadLoops(null);
  if (done) play("jingle_sting",.7) || [523,659,784].forEach((f,i)=>beep(f,.16,"triangle",.07,i*.09));
  else play("failed",.6);
}

const LASSO_MAX = 3;
function lassoAllowed(d) { return !d.daily && !d.cup && !d.testDrive && !d.winter; }
// Lassos are rare and earned, never bought and never random. Returns a results line, or "".
function giveLasso(why) {
  if ((save.lassos || 0) >= LASSO_MAX) return "";
  save.lassos = (save.lassos || 0) + 1;
  return why + ": a Lucky Lasso (" + save.lassos + " in the Pantry)";
}
function giveStraps() {
  save.gifts.straps = true;
  if (level("straps") >= 1) return "";
  save.upgrades.straps = 1;
  persist();
  if (state.mode !== "result") toast("The egg farm gave you spare straps!", 2200);
  return "The egg farm gave you spare straps: Cargo Straps level 1";
}
// The garage's "Best next": straps first, then suspension and tyres. More engine
// throws more cargo, so it waits until Cargo Straps reach level 2.
function bestNext() {
  const order = level("straps") < 2 ? ["straps"] : ["suspension", "tyres", "straps", "engine", "tank"];
  const pick = [state.suggestedPart, ...order, "engine", "tank"].filter(Boolean).map((id) => SH.UPGRADES.find((u) => u.id === id)).find((u) => SH.upgradeCost(level(u.id)) != null);
  return pick ? { id: pick.id, name: pick.name, level: level(pick.id) + 1, cost: SH.upgradeCost(level(pick.id)) } : null;
}
// A store review is asked for once, after a good run on route 5 or a Dunes road,
// never after a failure, and never in the same session as the unlock sheet.
function askForReview(r, d) {
  // Android versions through 1.2.0 marked the request as made without showing it, so Android has its own mark.
  const asked = appleDevice ? "review" : "reviewPlay";
  if (!nativeApp || save.gifts[asked] || state.priceShown || state.offerShown || r.stars < 3) return;
  if (d.id !== "bakery-5" && d.region !== 1) return;
  const game = state.game;
  setTimeout(() => {
    if (game !== state.game || state.mode !== "result" || state.priceShown || state.offerShown || document.hidden) return;
    save.gifts[asked] = true;
    persist();
    tellApp({ type: "review" });
  }, 2600);
}
function cheapestUpgrade() {
  return SH.UPGRADES.map((u) => ({ name: u.name, level: level(u.id) + 1, cost: SH.upgradeCost(level(u.id)) })).filter((u) => u.cost != null).sort((a, b) => a.cost - b.cost)[0] || null;
}
function receipt(r, d) {
  if (d.long || d.topup) return "";
  const done = r.status === "done";
  const count = d.dropoffs ? "homes visited" : done ? "delivered" : "on board";
  const tier = ["Bronze", "Silver", "Gold"][r.medal];
  let target = "Gold earned";
  if (!done) target = "Bronze target · " + r.medals.bronze + "s";
  else if (r.dockHit) target = "Stop clear of the wall";
  else if (r.stars < 2) target = "Two stars for a medal";
  else if (tier) {
    const gap = r.time - r.medals[tier.toLowerCase()];
    target = tier + " · " + (gap > 0 ? (Math.ceil(gap * 10) / 10).toFixed(1) + "s faster" : "time met");
    if (tier === "Gold" && r.stars < 3) target += " + three stars";
  }
  return `<div class="receipt"><b>${r.kept}/${r.total} ${count}</b><span>${target}</span></div>`;
}

// Point to the last stars, challenge or next upgrade.
function nextBest(r, d) {
  if (d.long || d.daily || d.order || d.testDrive) return "";
  if (r.status === "done" && r.stars < 3) {
    const need = r.total - r.kept;
    return (d.dropoffs ? "Visit " : "Keep ") + need + " more " + (d.dropoffs ? "home" : d.id === "bakery-1" ? "crate" : "load") + (need === 1 ? "" : "s") + " for three stars.";
  }
  const ch = SH.challengeFor(d.id);
  if (r.status === "done" && r.medal === 3 && ch && !save.challenge[d.id]) return "Next: the route challenge.";
  const u = bestNext() || cheapestUpgrade();
  if (!u) return "";
  return save.coins >= u.cost ? "You can afford " + u.name + " level " + u.level + " in the garage." : (u.cost - save.coins) + " coins to " + u.name + " level " + u.level + ".";
}
function lossSummary(loss) {
  const where = loss.where === "flat road" ? "on flat road" : "at " + loss.where;
  const cargo = loss.cargo[0].toUpperCase() + loss.cargo.slice(1);
  const action = { broken: " cracked ", ruined: " toppled ", lost: " fell out " }[loss.type];
  return cargo + action + where + " (" + Math.max(0, Math.round(loss.x - 8)) + " m).";
}
function failTip(r, d, loss) {
  if (r.reason === "fuel") return "Coast downhill to save fuel. A bigger tank also helps.";
  if (r.reason === "flip") return "Ease off before steep crests, and use BRAKE in the air to level out.";
  if (loss?.type === "broken") return "Brake before the drop and land with your wheels level to protect the eggs.";
  if (loss?.type === "ruined") return "Ease off over bumps and brake gradually to keep the load upright.";
  if (loss?.where === "flat road") return "Use short presses on GAS and ease onto BRAKE to keep the load steady.";
  if (ROUTE_TIPS[d.id]) return ROUTE_TIPS[d.id];
  return level("straps") < 2 ? "Cargo Straps in the garage hold your load down." : "Slow down before crests and let the truck settle.";
}
function finishGarageTrial(g, r) {
  const done = r.status === "done";
  const loss = state.losses[0];
  sheet.innerHTML = `<div class="delivery-details" tabindex="0" role="region" aria-label="Test drive details">
    ${offerCard(r, g.delivery)}
    <h2>${done ? "Test drive complete" : "Test drive ended"}</h2>
    ${done ? `<p>${r.kept} of ${r.total} loads delivered · ${r.time.toFixed(1)}s</p>` : ""}
    ${loss ? `<p>${esc(lossSummary(loss))}</p>` : ""}
    ${!done ? `<p>${esc(failTip(r, state.delivery, loss))}</p>` : ""}
    <p class="sub">Practice runs don't affect coins, stars or records.</p></div>
    <div class="row delivery-actions"><button class="btn primary" data-act="delivery-back">Back to ${g.delivery.practice ? "Routes" : "Garage"}</button>
    <button class="btn" data-act="retry">Try again</button>
    ${canReplay(g, r) ? '<button class="btn" data-act="replay">Watch the last 3 s</button>' : ""}</div>`;
  engineLoops(null);
  roadLoops(null);
  veil.classList.add("on");
  watchOffer();
}
function following(d) {
  const list = d.side ? SH.sideTrack(d.track) : SH.DELIVERIES;
  return list[list.findIndex((item) => item.id === d.id) + 1];
}
const isCareer = (d) => !d.daily && !d.long && !d.order && !d.cup && !d.testDrive && !d.winter && !d.side;
function starGuide(total, porches) {
  const two = Math.ceil(total * .75);
  const all = porches ? `Deliver to all ${total} porches` : `Deliver all ${total} required loads`;
  const clear = porches ? "One porch delivery clears the route." : "One load at the depot clears the route.";
  return `${all} for 3 stars. ${two < total ? `${two}/${total} earns 2. ` : ""}${clear}`;
}
function resultAction(context) {
  if (context && routePaid(context.delivery)) return careerAction();
  if (!context?.cleared) return null;
  const { delivery: d, previousStars, openedRegion } = context;
  if (d.daily) return careerAction();
  if (d.side) {
    const next = following(d);
    if (canDrive(next)) return { kind: "drive", label: "Next delivery", detail: routeTitle(next), road: next };
    const track = d.after ? "Bonus road" : d.track === "honey" ? "Honey Festival" : d.track === "back" ? "Back Roads" : "Extra Mile";
    return { kind: "side", label: `View ${track}`, detail: `See your stars on ${track}`, region: d.region, focus: d };
  }
  if (!isCareer(d)) return null;
  if (openedRegion != null) return careerAction(regionRoads(openedRegion)[0], "Next delivery");
  if (!previousStars) {
    const next = following(d);
    if (canDrive(next) && !save.stars[next.id]) return careerAction(next, "Next delivery");
  }
  return careerAction();
}
function startDaily() {
  const today = localDate();
  return startDelivery({ ...SH.dailyDelivery(today), paid: save.daily.last >= today });
}
function retryDelivery(d) {
  if (d.daily) return startDaily();
  if ((isCareer(d) || d.side) && !canDrive(d)) return followAction(careerAction());
  return startDelivery(d);
}
function focusResult() {
  sheet.querySelector("h2[tabindex]")?.focus({ preventScroll: true });
}
function showRoutes(region, focus) {
  state.regionTab = region;
  state.routeFocus = focus?.id || null;
  toMenu("routes");
  focusRoute();
}
function focusRoute() {
  if (!state.routeFocus) return;
  const card = Array.from(ui.querySelectorAll("[data-go]")).find((el) => el.dataset.go === state.routeFocus);
  if (!card) return;
  card.focus({ preventScroll: true });
  const panel = card.closest(".panel").getBoundingClientRect();
  if (card.getBoundingClientRect().top >= panel.bottom) card.scrollIntoView({ block: "nearest" });
}
function followAction(action) {
  if (action.road?.daily) return startDaily();
  if (action.road?.order && orderOpen(action.road)) return startDelivery(action.road);
  if (action.kind === "drive" && canDrive(action.road)) return startDelivery(action.road);
  if (action.kind === "retry") return retryDelivery(action.road);
  return showRoutes(action.region, action.focus);
}
function garageAction() {
  const context = state.garageReturn?.context;
  if (context && !context.cleared) {
    const d = context.delivery;
    // Use today's prescribed road even if Garage was left open across midnight.
    if (d.daily) return { kind: "retry", label: d.id === "daily-" + localDate() ? "Retry Daily" : "Drive today's Daily",
      detail: `World Tour Daily · ${SH.REGIONS[SH.dailyRegion(localDate())].name}`, road: d };
    if ((isCareer(d) || d.side) && canDrive(d)) return { kind: "retry", label: `Retry ${d.name}`, detail: routeTitle(d), road: d };
  }
  return resultAction(context) || careerAction();
}
function openGarageFromResult() {
  sheet.querySelector(".offer")?.remove();
  state.garageReturn = {
    delivery: state.delivery, context: state.resultContext, card: sheet.innerHTML,
    replay: state.game && sheet.querySelector('[data-act="replay"]')
      ? { rec: state.game.rec.slice(), time: state.game.time, opts: state.runOpts } : state.resultReplay,
  };
  state.unlockOpen = false;
  state.garageTab = "upgrades";
  state.paintPreview = null;
  return toMenu("garage");
}
function leaveGarage() {
  const previous = state.garageReturn;
  state.garageReturn = null;
  if (!previous) return toMenu("home");
  state.mode = "result";
  state.delivery = previous.delivery;
  state.resultContext = previous.context;
  state.resultReplay = previous.replay;
  ui.innerHTML = "";
  sheet.innerHTML = previous.card;
  refreshResultAction();
  veil.classList.add("on");
  focusResult();
  kick();
}
function refreshResultAction() {
  const button = sheet.querySelector('[data-act="next"]');
  const action = resultAction(state.resultContext);
  if (!button || !action) return;
  button.textContent = action.label;
  sheet.querySelector("[data-result-next]").textContent = action.detail;
}
function toMenu(screen) {
  veil.classList.remove("on");
  driveEl.hidden = true;
  state.mode = "menu"; state.game = null; state.screen = screen || "home";
  engineLoops(null); roadLoops(null); setMusic(menuMusic());
  engineSound(null, false);
  renderScreen();
  kick();
}
function backToDeliveries() {
  const d = state.delivery;
  if (d.practice) return showRoutes(d.region, d);
  if (d.garageTrial) return toMenu("garage");
  if (d.winter) return toMenu(winterAccess() ? "winter" : "home");
  if (d.long) return toMenu("long");
  if (d.order) return toMenu("orders");
  if (d.daily || d.cup) return toMenu("events");
  return showRoutes(d.testDrive ? 0 : d.region, d);
}
// ════ More SnackPack games (Settings, in the apps only) ════════════
// The app holds the store links and, on Android, checks for an adult before opening one.
const MORE_GAMES = [
  { id: "snack-karts", name: "Snack Karts", text: "Drift and race mini karts." },
  { id: "good-luck-parking", name: "Good Luck Parking", text: "Squeeze into tricky parking spots." },
  { id: "tabletop-hole", name: "Tabletop Hole", text: "Grow a hole and swallow the table." },
];
// ════ Unlock sheet ════════════════════════════════════════════════
// The paid set, counted from the game data.
function paidCounts() {
  const routes = SH.DELIVERIES.filter((d) => !SH.isFree(d.id)).length + SH.SIDE.filter(d => !SH.isFree(d.id)).length;
  const customers = new Set(SH.ORDERS.filter(o => !SH.isFree(o.id)).map(o => o.customer)).size;
  return { routes, customers, regions: SH.REGIONS.length - 1, orders: SH.ORDERS.filter((o) => !SH.isFree(o.id)).length, trucks: SH.TRUCKS.filter((t) => !FREE_TRUCKS.includes(t.id)) };
}
// The web trial points to the app twice: after the third delivery, and once Bakery Hills is done.
function trialCard(r, d) {
  if (!webTrial || r.status !== "done" || d.testDrive) return "";
  const finished = SH.DELIVERIES.filter((route) => route.region === 0).every((route) => save.stars[route.id]);
  const key = finished ? "trialDone" : save.stats.deliveries >= 3 ? "trialThree" : "";
  if (!key || save.gifts[key]) return "";
  save.gifts[key] = save.gifts.trialThree = true;
  persist();
  return `<div class="offer trial-card"><b>${finished ? "You cleared Bakery Hills!" : "Enjoying the drive?"}</b> Keep going in the app: ${SH.REGIONS.length} regions, ${SH.DELIVERIES.length} routes and ${releasedTruckCount} trucks, with bigger jumps. Start free with no ads or subscriptions.
    <div class="row">${storeLinks()}<button class="btn" data-act="trial-close">Not now</button></div></div>`;
}
function trialWelcome() {
  save.gifts.trialWelcome = true;
  persist();
  const fresh = !save.stats.deliveries && !save.stats.failed && !Object.keys(save.stars).length;
  sheet.innerHTML = `<h2>Welcome to the web trial!</h2>
    <p>Your truck is already upgraded, so you can hit the big jumps straight away. Bakery Hills and a few roads beyond it are open to explore.</p>
    <p>For the full adventure, get the app: ${SH.REGIONS.length} regions, ${SH.DELIVERIES.length} routes and ${releasedTruckCount} trucks. Start free with no ads or subscriptions.</p>
    <div class="row trial-row"><button class="btn primary" data-act="${fresh ? "trial-start" : "close"}">${fresh ? "Start driving" : "Keep driving"}</button>${storeLinks(false)}</div>`;
  veil.classList.add("on");
  sheet.querySelector(".btn").focus({ preventScroll: true });
}
// A single optional offer after completing every Bakery Hills career route.
function offerCard(r, d) {
  if (!nativeApp || !paywalled()) return "";
  const key = SH.tryKey(d);
  const count = paidCounts();
  let id, title, detail;
  if (key && save.tries[key] && !d.practice && (!d.cup || d.cup === save.tries.cup)) {
    id = key;
    if (d.cup) {
      title = "Cup complete!";
      detail = "A new Cup starts every Monday in the Full Game.";
    } else if (d.long) {
      title = (d.topup ? r.stops + (r.stops === 1 ? " stop" : " stops") : r.metres + " m") + ". Nice run!";
      detail = "The Full Game opens this mode in all six regions.";
    } else {
      const name = SH.truckSpec(d.truck).name;
      title = d.garageTrial ? `Like the ${name}?` : `That was the ${name} in ${SH.REGIONS[d.region].name}.`;
      detail = d.truck === "van" ? "The Full Game parks one in your garage." :
        FREE_TRUCKS.includes(d.truck) ? "Explore the rest of this region with the Full Game." : "The Full Game lets you buy it with coins.";
    }
  } else if (r.status === "done" && !key && !d.daily && !d.order) {
    if (d.id === "back-1") {
      id = "duck"; title = "More Back Roads ahead.";
      detail = "Five more country roads and Old Crust’s orders are in the Full Game.";
    } else if (d.id === "dunes-2") {
      id = "dunes"; title = "That’s the free career done.";
      detail = "Dairy Dunes carries on in the Full Game, with four more regions after it.";
    } else if (isCareer(d) && !d.region && regionRoads(0).every(x => save.stars[x.id])) {
      id = "bakery"; title = "Bakery Hills complete!";
      detail = `Two Dairy Dunes roads are still free. The Full Game opens ${count.routes} more roads, ${count.orders} Special Orders and access to every truck.`;
    }
  }
  if (!id || save.offers[id]) return "";
  if (key) {
    save.pendingOffers ||= {};
    save.pendingOffers[key] ||= {title, detail};
    persist();
  }
  if (state.offerShown) return "";
  return `<div class="offer" data-offer="${id}"><b>${esc(title)}</b>${esc(detail)}
    <button class="btn" data-unlock="results">See Full Game</button></div>`;
}
let offerObserver;
function watchOffer() {
  offerObserver?.disconnect();
  const card = sheet.querySelector("[data-offer]");
  if (!card || state.offerShown || !paywalled()) return;
  offerObserver = new IntersectionObserver(entries => {
    if (!card.isConnected || !paywalled() || state.offerShown || !entries.some(e => e.intersectionRatio >= .5)) return;
    save.offers[card.dataset.offer] = true;
    if (save.pendingOffers) delete save.pendingOffers[card.dataset.offer];
    state.offerShown = true;
    offerObserver.disconnect();
    persist();
  }, {threshold:.5});
  offerObserver.observe(card);
}
const regionStrip = () => `<div class="strip">${SH.REGIONS.slice(1).map((r) => `<i style="background-image:url('${artUrl("region_" + r.id)}')"><span>${esc(r.name)}</span></i>`).join("")}</div>`;
function unlockSheet() {
  const price = billing.price || "";
  const hero = artUrl("unlock_hero_crew") || artUrl("unlock_hero");
  const heroClass = artUrl("unlock_hero_crew") ? "unlock-hero crew-hero" : "unlock-hero";
  const remainingDrivers = DRIVERS.filter((d) => d.pro && d.region && driverReady(d)).length;
  const crewInfo = driverReady(DRIVERS.find((d) => d.id === "subzero")) && hasModel("trucks/truck_rooute");
  // Same shape as the other apps' custom unlock screens: hero, what you get, one-time
  // price, restore, and a plain message when the store can't be reached.
  if (save.pro) {
    sheet.innerHTML = `${hero ? `<div class="${heroClass}" style="background-image:url('${hero}')"></div>` : ""}
      <h2>You're all set</h2><p>Every region, Special Order, Long Haul and truck is open, and the Bread Van is parked in your garage.${crewInfo && crewPro() ? " Sub-Zero Penguin and the Roo Ute are ready to drive." : ""} Thanks for supporting Snack Haul.</p>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-act="unlock-close">Let's drive</button></div>`;
    return;
  }
  const c = paidCounts(), from = state.unlockFrom;
  const title = from === "truck" || from === "crew-truck" ? "Keep every truck" : from === "route" || from === "routes" ? "Open every road" : from === "long" ? "Long Haul everywhere" : from === "orders" ? "Meet every customer" : "Full Game";
  const list = `<ul class="lines">
      ${crewInfo && nativeApp ? "<li><span>Sub-Zero Penguin and the Roo Ute, yours straight away</span><b>✓</b></li>" : ""}
      <li><span>${c.regions} more regions and ${c.routes} more routes</span><b>✓</b></li>
      <li><span>${c.orders} Special Orders from ${c.customers} customers</span><b>✓</b></li>
      <li><span>${c.trucks.filter((t) => t.id !== "rooute").map((t) => t.name).join(", ")}. The Bread Van is yours straight away</span><b>✓</b></li>
      ${nativeApp && remainingDrivers ? `<li><span>${remainingDrivers === 2 ? "Two" : remainingDrivers} more ${remainingDrivers === 1 ? "driver" : "drivers"} to meet</span><b>✓</b></li>` : ""}
      <li><span>Winter Haul all year · Long Haul in every region</span><b>✓</b></li>
      <li><span>Future regions included</span><b>✓</b></li>
    </ul>`;
  if (!nativeApp) {
    const crewPreview = from === "crew-driver" || from === "crew-truck";
    sheet.innerHTML = `${crewPreview && hero ? `<div class="${heroClass}" style="background-image:url('${hero}')"></div>` : ""}
      <h2>${crewPreview ? (CREW_IN_APPS ? "Crew in the app" : "Coming soon to the app") : esc(title)}</h2>
      ${crewPreview ? `<p>${CREW_IN_APPS ? "The Roo Ute and three more drivers come with the full game." : "The Roo Ute and three more drivers are on the way. Here's what the full game has today:"}</p>` : ""}${regionStrip()}${list}
      <div class="row" style="margin-top:10px">${storeLinks()}<button class="btn" data-act="unlock-close">Not now</button></div>
      <p class="note">This web trial has the free part of the game. In the app, one payment opens the rest, with no ads.</p>`;
    return;
  }
  const unavailable = !billing.ready && billing.waited;
  const buy = billing.busy ? "Waiting for " + STORE_NAME + "…" : unavailable ? "Try again" : !billing.ready ? "Loading the store…" : "Buy Full Game";
  const focus = ["[data-restore]", "[data-buy], [data-retry]", "[data-act=unlock-close]", ".benefits"]
    .find((selector) => sheet.contains(document.activeElement) && document.activeElement.matches(selector));
  const scroll = sheet.querySelector(".benefits")?.scrollTop || 0;
  sheet.innerHTML = `<div class="showroom">
      ${hero ? `<div class="${heroClass}" style="background-image:url('${hero}')"></div>` : ""}
      <div><h2>${esc(title)}</h2><strong>${price ? esc(price) + " once" : "One payment"}</strong> · No ads</div>
    </div>
    <div class="benefits" tabindex="0" role="region" aria-label="Full Game benefits">${state.pendingCard}${list}${regionStrip()}</div>
    ${billing.note ? `<p class="challenge">${esc(billing.note)}</p>` : unavailable ? `<p class="challenge">The store price isn't available right now. You can keep playing and try again later.</p>` : ""}
    <div class="row purchase-actions">
      <button class="btn primary" ${unavailable ? "data-retry" : "data-buy"}${billing.busy || (!billing.ready && !unavailable) ? " disabled" : ""}>${esc(buy)}</button>
      <button class="btn" data-restore${billing.busy ? " disabled" : ""}>Restore purchase</button>
      <button class="btn" data-act="unlock-close">Back</button>
    </div>`;
  sheet.querySelector(".benefits").scrollTop = scroll;
  watchOffer();
  if (focus) {
    const target = sheet.querySelector(focus);
    (target?.disabled ? sheet.querySelector("[data-act=unlock-close]") : target)?.focus({ preventScroll: true });
  }
}
// Ask the app for the price; if it hasn't come within 6 s, say so and offer Try again.
function askForPrice() {
  billing.waited = false;
  tellApp({ type: "billing-hello" });
  clearTimeout(state.priceTimer);
  state.priceTimer = setTimeout(() => { if (!billing.ready) { billing.waited = true; if (state.unlockOpen) unlockSheet(); } }, 6000);
}
function showUnlock(from, trigger) {
  if (["drive","paused","replay"].includes(state.mode)) return;
  state.unlockTarget = trigger?.dataset.target;
  state.unlockOrigin = {trigger, index:[...ui.querySelectorAll("[data-unlock]")].indexOf(trigger), scroll:ui.querySelector(".panel")?.scrollTop,
    html:veil.classList.contains("on") && state.mode === "menu" ? sheet.innerHTML : ""};
  if (!paywalled() && (crewPro() || (from !== "crew-driver" && from !== "crew-truck"))) return;
  if (state.mode === "result" && !state.unlockOpen) {
    state.unlockResult = sheet.innerHTML;
    state.unlockResultScroll = sheet.querySelector(".delivery-details")?.scrollTop || 0;
  }
  state.unlockOpen = true;
  state.unlockFrom = from;
  const key = from === "testdrive" ? "test:" + state.unlockTarget :
    from === "truck" ? "truck:" + state.unlockTarget : from;
  const pending = !state.offerShown && save.pendingOffers?.[key];
  state.pendingCard = pending ? `<div class="offer" data-offer="${key}"><b>${esc(pending.title)}</b>${esc(pending.detail)}</div>` : "";
  state.priceShown = true;
  billing.note = "";
  tellApp({ type: "unlock-view", from });
  if (nativeApp && !billing.ready) askForPrice();
  unlockSheet();
  veil.classList.add("on");
}
function closeUnlock() {
  state.unlockOpen = false;
  tellApp({ type: "unlock-closed" });
  if (state.mode === "result" && state.unlockResult) {
    sheet.innerHTML = state.unlockResult;
    state.unlockResult = null;
    if (save.pro) sheet.querySelector(".offer")?.remove();
    refreshResultAction();
    const details = sheet.querySelector(".delivery-details");
    if (details) details.scrollTop = state.unlockResultScroll;
    focusResult();
    watchOffer();
    return;
  }
  veil.classList.remove("on");
  if (state.mode !== "menu") return;
  const id = state.unlockTarget, origin = state.unlockOrigin;
  if (!save.pro) {
    if (origin.html) {
      sheet.innerHTML = origin.html;
      veil.classList.add("on");
      sheet.querySelector("[data-unlock]")?.focus({preventScroll:true});
    } else {
      // Artwork can finish loading and replace the menu behind the sheet.
      const panel = ui.querySelector(".panel");
      if (panel) panel.scrollTop = origin.scroll || 0;
      const matches = el => el?.dataset.unlock === state.unlockFrom && el.dataset.target === id;
      const locks = [...ui.querySelectorAll("[data-unlock]")];
      const trigger = origin.trigger?.isConnected ? origin.trigger :
        matches(locks[origin.index]) ? locks[origin.index] : locks.find(matches);
      trigger?.focus({preventScroll:true});
    }
    return;
  }
  if (state.unlockFrom === "winter") { state.winterParent = "routes"; return toMenu("winter"); }
  renderScreen();
  const panel = ui.querySelector(".panel");
  if (panel) panel.scrollTop = origin.scroll || 0;
  if (!id) return;
  const road = SH.findDelivery(id), order = SH.findOrder(id);
  const target = ui.querySelector(`[data-go="${id}"],[data-test="${id}"],[data-order="${id}"],[data-truck="${id}"],[data-compare="${id}"],[data-driver="${id}"]`);
  target?.scrollIntoView({block:"nearest"});
  target?.focus({preventScroll:true});
  if (road && canDrive(road)) routeSheet(road, target);
  if (order && orderOpen(order) && (!order.truck || ownsTruck(order.truck))) {
    sheet.innerHTML = `<h2>${esc(order.name)}</h2><p>${esc(SH.orderText(order))}</p>
      <button class="btn primary" data-act="start-order" data-id="${id}">Drive</button>
      <button class="btn" data-act="close">Back</button>`;
    veil.classList.add("on");
  }
}
// The app answers with { ready, price, pro, busy, note }.
window.SnackHaulBilling = (b) => {
  const wasPro = !!save.pro;
  Object.assign(billing, b);
  if (typeof b.pro === "boolean" && b.pro !== wasPro) {
    save.pro = b.pro;
    // The owner's gift: the Bread Van, so the garage changes the moment the game is bought.
    if (b.pro && !save.gifts.van) { save.gifts.van = true; if (!ownsTruck("van")) save.trucks.push("van"); }
    if (!b.pro) {
      if (truckPaid(save.truck)) save.truck = "pickup";
      if (DRIVERS.some((d) => d.id === save.driver && d.pro)) save.driver = "corgi";
    }
    persist();
    if (b.pro) sheet.querySelector(".offer")?.remove();
    retireWinterActions();
    if (b.pro) { toast("Full game unlocked! The Bread Van, Roo Ute and Sub-Zero Penguin are ready.", 3200); play("unlock", 0.8) || play("goal", 0.7); }
  }
  if (state.unlockOpen) unlockSheet();
  else if (state.mode === "menu") {
    const scrollTop = ui.querySelector(".panel")?.scrollTop ?? 0;
    renderScreen();
    const panel = ui.querySelector(".panel");
    if (panel) panel.scrollTop = scrollTop;
    if (state.screen === "settings" && b.note) panel?.querySelector(".billing-note")?.scrollIntoView({ block: "nearest" });
  }
};
function buyFullGame() { billing.busy = true; billing.note = ""; unlockSheet(); tellApp({ type: "buy" }); }
function restoreFullGame() { billing.busy = true; billing.note = ""; if (state.unlockOpen) unlockSheet(); tellApp({ type: "restore" }); }
tellApp({ type: "billing-hello" });

function pause() {
  if (state.mode !== "drive") return;
  state.mode = "paused";
  clearPedals();
  engineSound(null, false);
  const d = state.delivery, ch = d && !d.long && !d.daily && !d.winter ? SH.challengeFor(d.id) : null;
  const what = d.order ? SH.orderText(d) : ch ? "Challenge: " + SH.challengeText(ch) + (save.challenge[d.id] ? " ✓" : "") : "";
  const m = state.game.medals;
  sheet.innerHTML = `<h2>Paused</h2>${what ? `<p class="challenge">${esc(what)}</p>` : ""}${d.long || d.winter ? "" : `<p>Gold ${m.gold}s with the whole load, silver ${m.silver}s, bronze ${m.bronze}s.</p>`}
    <div class="row pause-actions"><button class="btn primary" data-act="resume">Resume</button><button class="btn" data-act="retry">Restart</button>${d.garageTrial ? '<button class="btn" data-act="delivery-back">Leave practice</button>' : '<button class="btn" data-act="home">Leave delivery</button>'}</div>
    <div class="row pause-settings" role="group" aria-label="Quick settings">${quickSettings()}</div>`;
  retireWinterActions();
  veil.classList.add("on");
}
// Sound, music and vibration on the pause card: changing them keeps the run going.
function quickSettings() {
  const one = (group, label, on) => `<button class="tab" data-quick="${group}" aria-pressed="${on}">${label} <span>${on ? "On" : "Off"}</span></button>`;
  return one("sound", "Sound", !!save.sound) + one("music", "Music", save.music !== false) +
    (nativeApp ? one("haptics", "Vibration", save.haptics !== false) : "");
}
sheet.addEventListener("click", (e) => {
  if (e.target.closest("[data-buy]") && !e.target.closest("[data-buy]").disabled) return buyFullGame();
  if (e.target.closest("[data-retry]")) { askForPrice(); return unlockSheet(); }
  if (e.target.closest("[data-restore]") && !e.target.closest("[data-restore]").disabled) return restoreFullGame();
  if (e.target.closest("[data-unlock]")) return showUnlock(e.target.closest("[data-unlock]").dataset.unlock, e.target.closest("[data-unlock]"));
  const quick = e.target.closest("[data-quick]");
  if (quick) {
    const group = quick.dataset.quick;
    applyAudioSetting(group, quick.getAttribute("aria-pressed") !== "true");
    persist();
    const row = sheet.querySelector(".pause-settings");
    row.innerHTML = quickSettings();
    row.querySelector(`[data-quick="${group}"]`)?.focus({ preventScroll: true });
    return;
  }
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act;
  ensureAudio();
  if (a === "unlock-close") return closeUnlock();
  if (a === "trial-close") return b.closest(".offer").remove();
  if (a === "bunny-road" && driverUnlocked(bunny) && canDrive(SH.findDelivery("back-1"))) {
    save.driver = bunny.id;
    persist();
    return startDelivery(SH.findDelivery("back-1"));
  }
  if (a === "crew-drive" || a === "crew-dismiss") {
    const card = b.closest(".crew-meet");
    if (!card) return;
    const driver = DRIVERS.find((d) => d.id === b.dataset.driver);
    if (a === "crew-drive" && driver && driverUnlocked(driver)) {
      save.driver = driver.id;
      persist();
    }
    card.remove();
    focusResult();
    watchOffer();
    return;
  }
  if (a === "trial-start") return startDelivery(SH.findDelivery(TRIAL_START));
  if (a === "winter") return toMenu(winterAccess() ? "winter" : "home");
  if (a === "winter-next") return startDelivery(SH.WINTER_ROUTES[state.delivery.index+1]);
  if (a === "garage") return openGarageFromResult();
  if (a === "delivery-back") return backToDeliveries();
  if (a === "practice") {
    const road = SH.findDelivery(b.dataset.id);
    if (!canDrive(road)) return;
    return startDelivery({ ...road, practice: true, testDrive: true, garageTrial: true });
  }
  if (a === "garage-try") {
    const truck = SH.TRUCKS.find((t) => t.id === b.dataset.truck);
    if (!truck || (truck.id === "rooute" && !ownsTruck("rooute"))) return;
    const road = SH.TEST_DRIVES.find((d) => d.truck === truck.id && testOpen(d)) || SH.findDelivery("bakery-1");
    return startDelivery({ ...road, truck: truck.id, loan: true, testDrive: true, garageTrial: true });
  }
  if (a === "start-order") return startDelivery(SH.findOrder(b.dataset.id));
  if (a === "garage-buy") return selectGarageTruck(b.dataset.truck);
  if (a === "home") { state.unlockOpen = false; toMenu("home"); }
  if (a === "play") { state.unlockOpen = false; return location.assign(STORE_URL); }
  if (a === "skip") return startDelivery(SH.findDelivery("bakery-3"));
  // Long Haul: the same road again, or a new one.
  if (a === "retry") return retryDelivery(state.delivery);
  if (a === "replay") return watchReplay();
  if (a === "newroad") startDelivery(SH.longHaul(state.delivery.region, Date.now().toString(36)));
  if (a === "next") {
    const next = resultAction(state.resultContext);
    if (next) return followAction(next);
  }
  if (a === "career") return followAction(careerAction());
  if (a === "resume") { veil.classList.remove("on"); state.mode = "drive"; kick(); }
  // An empty save with a newer timestamp, so an older copy held by the app can never win.
  if (a === "reset-yes") { try { localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now() })); } catch (x) { /* ignore */ } tellApp({ type: "reset" }); setTimeout(() => location.reload(), 150); }
  if (a === "close") return closeSheet();
  if (a === "copycode") {
    const box = sheet.querySelector(".savecode"); box.select();
    try { (navigator.clipboard ? navigator.clipboard.writeText(box.value) : Promise.reject()).then(() => toast("Copied", 900), () => document.execCommand("copy")); } catch (x) { /* the code stays selected to copy by hand */ }
    return;
  }
  if (a === "loadcode") {
    const raw = sheet.querySelector(".savecode").value.trim(), msg = sheet.querySelector(".savemsg");
    try {
      if (!raw.startsWith("SH1.")) throw new Error("code");
      const data = JSON.parse(decodeURIComponent(escape(atob(raw.slice(4)))));
      if (!data || typeof data !== "object" || !data.stars) throw new Error("code");
      data.pro = !!save.pro; // The purchase stays with the store account on this device.
      data.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(data));
      tellApp({ type: "save", data: JSON.stringify(data) });
      setTimeout(() => location.reload(), 150);
    } catch (x) { msg.textContent = "That code doesn't look right. Copy the whole code, starting SH1."; }
    return;
  }
  if (a === "route-lasso") {
    save.lassoAuto = save.lassoAuto === false;
    persist();
    b.setAttribute("aria-pressed", String(save.lassoAuto));
    b.textContent = lassoLabel();
    return;
  }
  if (a === "dash" || a === "drive") {
    const road = SH.findDelivery(b.dataset.id);
    if (canDrive(road)) return startDelivery(a === "dash" ? {...road, raceDash:true} : road);
    closeSheet();
    if (routePaid(road)) return showUnlock("route");
  }
});
$("pause").addEventListener("click", pause);
// The horn on screen, for phones (the H key does the same on a keyboard).
$("horn").addEventListener("pointerdown", (e) => { e.preventDefault(); ensureAudio(); horn(); });
// Restart at once in the first seconds of a run; after that, through the pause sheet.
$("restart").addEventListener("click", () => { if (state.mode !== "drive") return; if (state.game.time < 5) startDelivery(state.delivery); else pause(); });
deviceMotion?.addEventListener("change", () => {
  applyDeviceMotion();
  syncMotion();
  if (state.screen === "settings") renderScreen();
});
let calendarDay = localDate();
let calendarTimer;
function refreshCalendar(redraw = true) {
  const now = new Date();
  const today = localDate(now);
  clearTimeout(calendarTimer);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  calendarTimer = setTimeout(refreshCalendar, midnight - now + 100);
  if (today === calendarDay) return;
  calendarDay = today;
  if (state.mode === "menu") setMusic(menuMusic());
  retireWinterActions();
  if (redraw && world && state.mode === "menu" && ["home", "routes", "winter", "garage", "events"].includes(state.screen)) renderScreen();
}
refreshCalendar();
window.addEventListener("pageshow", refreshCalendar);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshCalendar(false);
  if (document.hidden) {
    if (state.mode === "replay") endReplay();
    pause();
  } else if (state.mode === "menu" && world) {
    if (state.screen === "settings") refreshShowcase();
    else renderScreen();
  }
  syncMenuAnimation();
});

// The app calls these for the Android back button and when it goes to the background.
// Claim only a single horizontal swipe that starts and ends on the same menu.
let edge;
window.addEventListener("touchstart", e => {
  const t = e.touches[0];
  edge = e.touches.length === 1 && t.clientX <= 28 && state.mode === "menu" &&
    (state.screen !== "home" || veil.classList.contains("on")) &&
    !e.target.closest(".tabs,.opts,.swatches,input,select,[role=slider]") ?
    {x:t.clientX,y:t.clientY,screen:state.screen,modal:veil.classList.contains("on")} : null;
}, {passive:true});
window.addEventListener("touchcancel", () => { edge = null; });
window.addEventListener("touchend", e => {
  const start = edge, t = e.changedTouches[0];
  edge = null;
  if (!start || state.mode !== "menu" || state.screen !== start.screen || start.modal !== veil.classList.contains("on")) return;
  const dx = t.clientX - start.x;
  if (dx < 64 || dx < 2 * Math.abs(t.clientY - start.y)) return;
  if (e.cancelable) e.preventDefault();
  window.SnackHaulBack();
}, {passive:false});
window.SnackHaulBack = () => {
  if (state.mode === "drive") return pause();
  if (state.mode === "replay") return endReplay();
  if (state.mode === "paused") { veil.classList.remove("on"); state.mode = "drive"; return kick(); }
  if (state.unlockOpen) return closeUnlock();
  if (state.mode === "result") return backToDeliveries();
  if (veil.classList.contains("on")) return closeSheet();
  if (state.screen === "winter" && state.winterParent === "routes") return toMenu("routes");
  if (state.screen === "garage") return leaveGarage();
  if (state.screen !== "home") return toMenu("home");
  tellApp({ type: "exit" });
};
function closeSheet() {
  veil.classList.remove("on");
  if (state.routeSheetTrigger?.isConnected) state.routeSheetTrigger.focus();
  else if (state.routeSheetTrigger) focusRoute();
  state.routeSheetTrigger = null;
}
// Debug and recording builds only: the app sets SNACKHAUL_DEBUG when built with
// EXPO_PUBLIC_WEBVIEW_DEBUG=1. The website never does, so this does not exist there.
if (window.SNACKHAUL_DEBUG) window.SnackHaulDebug = {
  autopilot: (speed) => { state.autopilot = speed || 0; if (!speed) state.input.gas = state.input.brake = false; },
  fps: (cap) => { state.frameCap = cap ? 1000 / cap : 0; }
};
window.SnackHaulPause = () => {
  nativeSuspended = true;
  pause();
  syncMenuAnimation();
  if (audio.ctx && audio.ctx.state === "running") audio.ctx.suspend();
};
window.SnackHaulResume = () => {
  nativeSuspended = false;
  refreshCalendar();
  syncMenuAnimation();
  if (audio.ctx && save.sound) audio.ctx.resume();
};

// ════ Controls: each pedal tracks its own pointers, so both work together ═
function syncPedals() {
  $("gas").classList.toggle("on", state.input.gas);
  $("brake").classList.toggle("on", state.input.brake);
}
const heldPointers = { gas: new Set(), brake: new Set() };
const heldKeys = new Set();
function clearPedals() {
  heldKeys.clear();
  heldPointers.gas.clear();
  heldPointers.brake.clear();
  state.input.gas = state.input.brake = false;
  syncPedals();
}
function updatePedals() {
  state.input.gas = heldPointers.gas.size > 0;
  state.input.brake = heldPointers.brake.size > 0;
  for (const code of heldKeys) state.input[KEYS[code]] = true;
  syncPedals();
}
function bindPedal(button, name) {
  const held = heldPointers[name];
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (state.mode !== "drive") return;
    held.add(e.pointerId);
    try { button.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ }
    ensureAudio(); updatePedals();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => button.addEventListener(type, (e) => {
    if (held.delete(e.pointerId)) updatePedals();
  }));
  button.addEventListener("contextmenu", (e) => e.preventDefault());
}
bindPedal($("gas"), "gas"); bindPedal($("brake"), "brake");
const KEYS = { ArrowRight: "gas", KeyD: "gas", ArrowLeft: "brake", KeyA: "brake" };
const HORNS = { rooute: "horn_rooute", pickup: "horn_pickup", van: "horn_pickup", hauler: "horn_monster", monster: "horn_monster", tuktuk: "horn_tuktuk", buggy: "horn_tuktuk" };
function horn() {
  if (state.mode !== "drive") return;
  const pair = pairedDriver(state.game.spec.id);
  if (pair && play("horn_" + pair.id, .7)) return;
  if (state.game.spec.runners) play("horn_sleigh",.65) || [682,886,1082].forEach((f,i)=>beep(f,.20,"triangle",.05,i*.07));
  else play(HORNS[state.game.spec.id] || "horn_pickup", .7) || play("horn_pickup", .7);
}
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyH" && !e.repeat) horn();
  if (KEYS[e.code] && state.mode === "drive") {
    if (!e.repeat) { heldKeys.add(e.code); updatePedals(); }
    e.preventDefault();
  }
  if (e.code === "Escape") pause();
});
window.addEventListener("keyup", (e) => { if (heldKeys.delete(e.code)) updatePedals(); });
window.addEventListener("blur", clearPedals);

// ════ Screens ═════════════════════════════════════════════════════
function renderScreen() {
  ({ home: homeScreen, routes: routesScreen, orders: ordersScreen, long: longScreen, events: eventsScreen, winter: winterScreen, garage: garageScreen, goals: goalsScreen, settings: settingsScreen })[state.screen]();
  refreshShowcase();
}
const purse = () => `<div class="purse"><span class="pill">${ico("coin", "🪙")} ${save.coins}</span><span class="pill">${ico("star_on", "★")} ${totalStars()}/${(SH.DELIVERIES.length + SH.SIDE.length) * 3}</span></div>`;
const panelHead = (title, back = "home") => `<div class="phead"><button class="back" data-nav="${back}">${ico("home", "←")} Back</button><h2>${esc(title)}</h2>${purse()}</div>`;

// ════ Next up (Q16): the three closest rewards across every progress track ═
// Each candidate is { text, left } where left is the share still to go (0 to 1).
function nextUp() {
  const c = [], stars = (n) => n + (n === 1 ? " more star" : " more stars");
  const regionsOpen = SH.REGIONS.filter((_, r) => regionOpen(r)).length;
  if (regionsOpen < SH.REGIONS.length && !regionPaid(regionsOpen)) {
    const have = regionStars(regionsOpen - 1), need = SH.BALANCE.regionStars;
    if (have < need) c.push({ text: `${stars(need - have)} in ${SH.REGIONS[regionsOpen - 1].name} open ${SH.REGIONS[regionsOpen].name}`, left: (need - have) / need });
  }
  SH.CUSTOMERS.forEach((cu, r) => {
    if (cu.track || !regionFull(r)) return;
    const have = regionStars(r), next = SH.REP_STARS.find((x) => x > have);
    if (next != null) c.push({ text: `${stars(next - have)} in ${SH.REGIONS[r].name} for ${cu.name}'s next order`, left: (next - have) / next });
  });
  Object.entries(SH.SIDE_OPEN || {}).forEach(([track, need]) => {
    if (paywalled()) return;
    if (track === "honey") {
      const left = need - regionStars(2);
      if (left > 0 && regionFull(2)) c.push({text:stars(left) + " in Honey Harbour open the Honey Festival", left:left/need});
      else if (left <= 0) {
        const road = SH.sideTrack(track).find(d => canDrive(d) && !save.stars[d.id]);
        if (road) c.push({text:"Honey Festival · " + road.name, left:0});
      }
      return;
    }
    if (track === "fair") {
      const left = need - regionStars(1);
      if (left > 0 && regionFull(1)) c.push({ text: stars(left) + " in Dairy Dunes open the Cheese Fair", left: left / need });
      return;
    }
    const have = regionStars(0), name = { back: "the Back Roads", extra: "the Extra Mile" }[track];
    if (name && have < need) c.push({ text: `${stars(need - have)} in Bakery Hills open ${name}`, left: (need - have) / need });
  });
  const eggs = SH.ORDERS.find((o) => o.track === "depot"), eggsLeft = eggs.at - regionStars(eggs.region);
  if (eggsLeft > 0) c.push({ text: `${stars(eggsLeft)} in ${SH.REGIONS[eggs.region].name} for ${DUNCAN.name}'s order`, left: eggsLeft / eggs.at });
  const t = drivingTruck(), lvl = masteryLevel(t), km = (save.mastery[t] || 0) / 1000;
  if (lvl < MASTERY_KM.length) { const to = MASTERY_KM[lvl], from = MASTERY_KM[lvl - 1] || 0; c.push({ text: `${(to - km).toFixed(1)} km in the ${SH.truckSpec(t).name} to mastery ${lvl + 1}`, left: (to - km) / Math.max(0.1, to - from) }); }
  const stage = depotStage();
  if (stage < DEPOT_PARTS.length) { const need = DEPOT_PARTS[stage]; c.push({ text: `${need - save.parts} depot part${need - save.parts === 1 ? "" : "s"} to depot stage ${stage + 1}`, left: (need - save.parts) / Math.max(1, need - (DEPOT_PARTS[stage - 1] || 0)) }); }
  const upgrade = bestNext();
  if (upgrade) {
    const remaining = upgrade.cost - save.coins;
    const target = upgrade.name + " level " + upgrade.level;
    c.push({ text: remaining > 0 ? `${remaining} coins to ${target}` : `${target} is affordable`, left: Math.max(0, remaining / upgrade.cost) });
  }
  const progress = bunnyProgress();
  const ranked = c.sort((a, b) => a.left - b.left);
  return progress ? [{ text: progress }, ...ranked.slice(0, 2)] : ranked.slice(0, 3);
}

function dispatchLabel(action) {
  const d = action.road;
  const detail = `<small>${esc(action.detail)}</small>`;
  if (!d || d.daily || d.long || d.winter || d.order) return detail;
  return detail + `<small class="manifest">${ico("load", "📦")} ${loadSummary(d)} · ${ico("medal_gold", "🥇")} Gold ${SH.medalTimes(d).gold}s</small>`;
}

function homeScreen() {
  const action = careerAction(undefined, "Drive"), today = localDate(), doneToday = save.daily.last === today;
  ui.innerHTML = `<div class="home">
    <div class="topbar"><div class="brand"><h1>${artUrl("logo") ? `<img class="logo" src="${artUrl("logo")}" alt="Snack Haul">` : "Snack Haul"}</h1><p>${webTrial ? "Web trial · upgrades included" : "Get the load there in one piece."}</p></div>${purse()}</div>
    <div class="menu">
      <button class="btn primary" data-nav="play">${esc(action.label)}${dispatchLabel(action)}</button>
      <button class="btn dispatch-art" data-nav="daily" style="--scene:url('${artUrl("postcard_"+SH.REGIONS[SH.dailyRegion(today)].id)}')">World Tour Daily<small>${esc(SH.REGIONS[SH.dailyRegion(today)].name)} · ${doneToday ? "Done ✓" : "+" + SH.BALANCE.dailyPay}</small></button>
      <button class="btn dispatch-art" data-nav="honey" style="--scene:url('${artUrl("tab_honeyfestival") || artUrl("region_harbour")}')">Honey Festival<small>${paywalled() ? "🔒 Full Game" : "Honey Harbour"}</small></button>
      <button class="btn career-progress" data-nav="routes">${ico("routes")} Career progress<small>${esc(SH.REGIONS[action.region].name)} · ${esc(careerProgress(action.region))}</small></button>
      <button class="btn" data-nav="events">${ico("daily")} Daily and weekly<small>Contracts and Weekly Cup</small></button>
      <button class="btn" data-nav="long">${ico("long_haul")} Long Haul and Top-Up<small>${Object.keys(save.longBest).length ? "Best " + Math.max(...Object.values(save.longBest)) + " m" : "How far can you get?"}</small></button>
      <button class="btn" data-nav="orders">${ico("contracts", "📋")} Special Orders<small>${ordersReady() ? '<i class="dot"></i> ' + esc(SH.CUSTOMERS[SH.ORDERS.find((o) => orderOpen(o) && !save.orders[o.id]).customer].name) + " has an order" : Object.keys(save.orders).length + " of " + SH.ORDERS.length + " done"}</small></button>
      ${currentEvent() ? `<button class="btn winter-entry"${artUrl("event_winter") ? ` style="--winter-art:url('${artUrl("event_winter")}')"` : ""} data-nav="winter">${ico("event_winter","❄")} Winter Haul<small>North Pole · Advent calendar</small></button>` : ""}
      ${(() => { const n = nextUp(); return n.length && save.stats.deliveries ? `<div class="nextup" aria-label="Next up"><b>Next up</b>${n.map((x) => `<span>${esc(x.text)}</span>`).join("")}</div>` : ""; })()}
    </div>
    <nav class="dock" aria-label="Depot">
      <button class="btn" data-nav="garage">${ico("garage")} Garage</button>
      <button class="btn" data-nav="goals">${ico("goals")} Goals</button>
      <button class="btn" data-nav="settings">${ico("settings", "⚙️")} Settings</button>
      ${paywalled() ? `<button class="btn dock-pro" data-unlock="home">${webTrial ? "Get the app" : ico("lock", "🔒") + " Unlock Pro"}</button>` : ""}
    </nav></div>`;
}

// ════ Customers and Special Orders ════════════════════════════════
function orderOpen(o) {
  if (routePaid(o)) return false;
  if (o.track === "depot") return regionStars(o.region) >= o.at;
  if (o.track) return !routePaid(o) && SH.sideStars(o.track, save.stars) >= o.at;
  return regionFull(o.region) && SH.repLevel(o.region, save.stars) > o.slot;
}
function customerFace(customer) {
  const portrait = artUrl(customer.art || "customer_" + customer.id);
  return portrait
    ? `<span class="face" aria-hidden="true"><img src="${portrait}" alt="" data-portrait-fallback="${esc(customer.icon)}"></span>`
    : `<span class="face" aria-hidden="true">${customer.icon}</span>`;
}
for (const panel of [ui, sheet]) panel.addEventListener("error", (ev) => {
  const icon = ev.target.dataset?.portraitFallback;
  if (icon) ev.target.replaceWith(document.createTextNode(icon));
}, true);
function ordersReady() { return SH.ORDERS.some((o) => orderOpen(o) && !save.orders[o.id]); }
function ordersScreen() {
  const cards = SH.CUSTOMERS.map((c, r) => {
    if (c.track === "depot") return depotCustomer(c, r);
    if (c.track) return sideCustomer(c, r);
    const region = SH.REGIONS[r];
    if (paywalled() && r > 0) return lockedOrders(c, r);
    if (!regionOpen(r) && SH.findOrder(state.unlockTarget)?.customer !== r) return `<div class="customer locked"><b>${ico("lock", "🔒")} ${esc(region.name)}</b><small>Reach ${esc(region.name)} to meet ${esc(c.name)}.</small></div>`;
    const lvl = SH.repLevel(r, save.stars), stars = regionStars(r), next = SH.REP_STARS[lvl];
    const list = SH.ORDERS.filter((o) => o.customer === r).map((o) => {
      const open = orderOpen(o), done = !!save.orders[o.id], needTruck = o.truck && !save.trucks.includes(o.truck);
      const why = !open ? "Reputation " + (o.slot + 1) : needTruck ? "Needs the " + SH.truckSpec(o.truck).name : done ? "Done ✓" : SH.orderText(o);
      return `<button class="order${done ? " done" : ""}" data-order="${o.id}"${open && !needTruck ? "" : " disabled"}><b>${esc(o.name)}</b><small>${esc(why)}</small></button>`;
    }).join("");
    return `<div class="customer"><div class="who">${customerFace(c)}<div><b>${esc(c.name)}</b><small>${esc(c.role)}, ${esc(region.name)}</small></div>
      <div class="rep" aria-label="Reputation ${lvl} of 5">${"★".repeat(lvl)}${"☆".repeat(5 - lvl)}<small>${next ? next - stars + " more stars here for the next order" : "Top reputation"}</small></div></div>
      <div class="orders">${list}</div></div>`;
  });
  // Duncan runs the depot, so his card leads the list.
  const lead = SH.CUSTOMERS.findIndex((c) => c.track === "depot");
  cards.unshift(...cards.splice(lead, 1));
  ui.innerHTML = `<section class="panel">${panelHead("Special Orders")}
    <p class="sub">Stars in a region raise your reputation with its customer. Each level opens a Special Order. Orders pay well and give depot parts. ${save.parts} part${save.parts === 1 ? "" : "s"} so far.</p>${cards.join("")}</section>`;
}

// Duncan Rusk: free, and his order opens on Bakery Hills stars.
function depotCustomer(c, r) {
  const list = SH.ORDERS.filter((o) => o.customer === r).map((o) => {
    const open = orderOpen(o), best = save.fortyEggs;
    const why = !open ? `${o.at} ${SH.REGIONS[o.region].name} stars` : best ? `Best ${best} of ${o.load.length * o.eggs} eggs` : SH.orderText(o);
    return `<button class="order${save.orders[o.id] ? " done" : ""}" data-order="${o.id}"${open ? "" : " disabled"}><b>${esc(o.name)}</b><small>${esc(why)}</small></button>`;
  }).join("");
  return `<div class="customer"><div class="who">${customerFace(c)}<div><b>${esc(c.name)}</b><small>${esc(c.role)}</small></div></div>
    <div class="orders">${list}</div></div>`;
}

function lockedOrders(c, r) {
  const rows = SH.ORDERS.filter(o => o.customer === r).map(o =>
    `<button class="order" data-unlock="orders" data-target="${o.id}"><b>${esc(o.name)}</b><small>🔒 Full Game ${save.orders[o.id] ? "· Done ✓" : ""}</small></button>`).join("");
  return `<div class="customer"><b>${esc(c.name)}</b><div class="orders">${rows}</div></div>`;
}
function sideCustomer(c, r) {
  const label = c.track === "fair" ? "Cheese Fair" : "Back Roads";
  if (paywalled()) return lockedOrders(c, r);
  const total = SH.sideTrack(c.track).length * 3, got = SH.sideStars(c.track, save.stars);
  if (!roadOpen(SH.sideTrack(c.track)[0]) && SH.findOrder(state.unlockTarget)?.customer !== r) return `<div class="customer locked"><b>${ico("lock", "🔒")} ${label}</b><small>Earn ${SH.SIDE_OPEN[c.track]} ${SH.REGIONS[c.region].name} stars to open the ${label} and meet ${esc(c.name)}.</small></div>`;
  const list = SH.ORDERS.filter((o) => o.customer === r).map((o) => {
    const open = orderOpen(o), done = !!save.orders[o.id];
    const why = !open ? o.at + (o.track === "extra" ? " Extra Mile stars" : ` ${label} stars`) : done ? "Done ✓" : SH.orderText(o);
    return `<button class="order${done ? " done" : ""}" data-order="${o.id}"${open ? "" : " disabled"}><b>${esc(o.name)}</b><small>${esc(why)}</small></button>`;
  }).join("");
  const next = SH.ORDERS.filter((o) => o.customer === r && o.track === c.track && got < o.at)[0];
  return `<div class="customer"><div class="who">${customerFace(c)}<div><b>${esc(c.name)}</b><small>${esc(c.role)}, ${label}</small></div>
    <div class="rep" aria-label="${got} of ${total} ${label} stars">${got}/${total} ★<small>${next ? next.at - got + ` more ${label} stars for the next order` : "Every order open"}</small></div></div>
    <div class="orders">${list}</div></div>`;
}

// ════ Long Haul: one road per region, milestones every 250 m ══════
function longScreen() {
  const today = localDate();
  const tops = SH.REGIONS.map((r, i) => {
    if (paywalled() && (i > 0 || save.tries.topup)) return `<button class="order" data-unlock="topup"><b>${ico("region_" + r.id)} ${esc(r.name)}</b><small>${ico("lock", "🔒")} Full game</small></button>`;
    const best = (save.topupBest || {})[SH.topUpRun(i, today).id] || 0;
    return `<button class="order" data-topup="${i}"${regionFull(i) || i === 0 ? "" : " disabled"}><b>${ico("region_" + r.id)} ${esc(r.name)}</b><small>${best ? "Today's best " + best : "Start with 2 crates"}</small></button>`;
  }).join("");
  const rows = SH.REGIONS.map((r, i) => {
    const open = regionFull(i), best = save.longBest[i] || 0, mile = save.longMile[i] || 0;
    if (paywalled() && (i > 0 || save.tries.long)) return `<button class="order" data-unlock="long"><b>${ico("region_" + r.id)} ${esc(r.name)}</b><small>${ico("lock", "🔒")} Full game</small></button>`;
    return `<button class="order" data-long="${i}"${open ? "" : " disabled"}><b>${ico("region_" + r.id)} ${esc(r.name)}</b><small>${open ? (best ? "Best " + best + " m. " : "") + "Next milestone " + (mile + 1) * 250 + " m, +" + Math.round(20 * (mile + 1) * r.pay) : "Not reached yet"}</small></button>`;
  }).join("");
  const banner = artUrl("topup");
  ui.innerHTML = `<section class="panel">${panelHead("Long Haul")}<h3 class="small">Top-Up Run</h3>
    ${banner ? `<div class="banner open-road-banner" style="background-image:url('${banner}')"></div>` : ""}<p class="sub">${paywalled() ? "One Bakery try through your first stop. " : ""}Start with two crates. Every stop on the way adds one more, and the road keeps climbing. Three loads lost ends the run.</p><div class="customer"><div class="orders">${tops}</div></div>
    <h3 class="small">Long Haul</h3><p class="sub">${paywalled() ? "One Bakery try of 300 m or more. " : ""}One long road that keeps getting steeper. Go as far as you can. Every 250 m pays a bonus the first time you pass it in a region.</p><div class="customer"><div class="orders">${rows}</div></div></section>`;
}

// ════ Daily and weekly: the daily delivery, the Weekly Cup, contracts ═
function eventsScreen() {
  const today = localDate(), doneToday = save.daily.last === today, tour = SH.dailyDelivery(today);
  // A streak only stands if the last daily was today or yesterday.
  const y = new Date(); y.setDate(y.getDate() - 1);
  const live = save.daily.last === today || save.daily.last === localDate(y) ? save.daily.streak : 0;
  const filled = live ? (live - 1) % 7 + 1 : 0;
  const cal = Array.from({ length: 7 }, (_, i) => `<i class="day${i < filled ? " on" : ""}${i === 6 ? " big" : ""}">${i === 6 ? "+150" : i + 1}</i>`).join("");
  const c = cup(), total = cupTotal(c), tier = cupTier(c);
  const legs = !c ? "" : paywalled() && save.tries.cup && save.tries.cup !== weekKey() ? '<button class="order" data-unlock="cup">🔒 Weekly Cup · Full Game</button>' : c.legs.map((d, i) => `<button class="order" data-cup="${d.id}"><b>${i + 1}. ${esc(d.name)}</b><small>${esc(SH.REGIONS[d.region].name)} · ${save.cup.best[d.id] ? "Best " + save.cup.best[d.id] + "s" : "Not driven"} · gold ${SH.medalTimes(d).gold}s</small></button>`).join("");
  const job = (c2, got, paid, when) => `<div class="goal${paid ? " done" : ""}"><span class="ic">${ico("contracts", "📋", "ico badge")}</span><b>${esc(c2.text)}${paid ? " ✓" : ""}</b><small>${Math.min(c2.goal, Math.floor(got))} of ${c2.goal} ${when}</small><em>+${c2.pay}</em></div>`;
  const w = weekJob();
  ui.innerHTML = `<section class="panel">${panelHead("Daily and weekly")}
    <h3 class="small">${ico("daily_tour", ico("daily"))} World Tour Daily</h3>
    <p class="sub">Today: ${esc(SH.REGIONS[SH.dailyRegion(today)].name)} in the ${esc(SH.truckSpec(tour.truck).name)}. The same road and the same loaner truck for everyone, in a different region each day. Day 7 of a streak pays 150 more.</p>
    <p class="sub" data-daily-load>${ico("load", "📦")} ${esc(loadSummary(tour))}</p>
    <div class="cal">${cal}</div>
    <button class="btn${doneToday ? "" : " primary"}" data-nav="daily">${doneToday ? "Drive it again" : "Drive today's delivery +" + SH.BALANCE.dailyPay}</button>
    ${c ? `<h3 class="small">${ico("medal_gold", "🏆")} Weekly Cup</h3>
    <p class="sub">${paywalled() ? "One free Cup. Improve your times until Sunday. " : ""}Five routes this week. Your best time on each, with two stars and a clean stop, adds up. Bronze ${c.bronze}s, silver ${c.silver}s, gold ${c.gold}s. ${total != null ? "Your total: " + total + "s" + (tier ? ", " + tier + " cup." : ".") : ""}</p>
    <div class="customer"><div class="orders">${legs}</div></div>` : '<p class="sub">Clear five career roads to enter the Weekly Cup.</p>'}
    <h3 class="small">${ico("contracts", "📋")} Contracts</h3>
    ${jobs().map((c2) => job(c2, save.jobs.got[c2.id] || 0, save.jobs.paid[c2.id], "today")).join("")}
    ${job(w, save.week.got, save.week.paid, "this week")}
  </section>`;
}

// Region art stays decorative. Route buttons below remain the single focus and launch path.
function routeMap(region, routes) {
  const art = artUrl("region_" + region.id);
  const target = routes.find(d => d.id === state.routeFocus && canDrive(d))
    || routes.find(d => canDrive(d) && !save.stars[d.id]) || routes.find(canDrive);
  const truck = artUrl("portrait_" + drivingTruck());
  const stops = routes.map((road, i) => {
    const x = 6 + i * 88 / (routes.length - 1), y = [66, 53, 61, 74, 59, 47, 61, 55][i];
    return { road, x, y };
  });
  return `<div class="roadmap"${art ? ` style="background-image:url('${art}')"` : ""} aria-hidden="true">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${stops.map(p => p.x + "," + p.y).join(" ")}"/></svg>
    ${stops.map(({road, x, y}) => `<span class="${save.stars[road.id] ? "served" : ""} ${target === road ? "here" : ""}" style="left:${x}%;top:${y}%">${road.index+1}${target === road && truck ? `<img src="${truck}" alt="">` : ""}</span>`).join("")}
    </div>`;
}

function deliveryBoard() {
  const total = SH.DELIVERIES.length, served = SH.DELIVERIES.filter(d => save.stars[d.id]).length;
  const stars = SH.DELIVERIES.reduce((sum, d) => sum + (save.stars[d.id] || 0), 0);
  const names = SH.REGIONS.map((_, i) => regionRoads(i).every(d => save.stars[d.id]) ? SH.CUSTOMERS[i].name : "").filter(Boolean);
  return `<section class="delivery-board"><b>${served === total ? "★ Every town served ★" : "Delivery board"}</b>
    <div>${served}/${total} roads · ${stars}/${total * 3} stars</div>
    ${names.length ? `<small>Signed by ${names.map(esc).join(" · ")}</small>` : ""}</section>`;
}

function routesScreen() {
  const tabs = SH.REGIONS.map((r, i) => `<button class="tab" data-region="${i}" aria-pressed="${state.regionTab === i}"
    aria-label="${esc(r.name)}, ${esc(careerProgress(i))}${regionOpen(i) ? "" : ", locked"}">${ico("region_" + r.id)} ${esc(r.name)}${regionOpen(i) ? "" : " " + ico("lock", "🔒")}</button>`).join("");
  const region = SH.REGIONS[state.regionTab];
  const routes = regionRoads(state.regionTab);
  const postcard = routes.every((d) => save.stars[d.id] === 3) && (artUrl("postcard_" + region.id) || artUrl("region_" + region.id));
  const cells = routes.map((d) => {
    const open = roadOpen(d), st = save.stars[d.id] || 0, md = save.medal[d.id] || 0, exp = md === 3, crumb = save.crumb[d.id];
    const ch = SH.challengeFor(d.id), chDone = !!save.challenge[d.id];
    const paid = routePaid(d), requirement = open ? "" : regionUnlockText(d.region) || "Clear one of the previous two roads";
    const status = [paid ? "Full Game" : "", requirement].filter(Boolean).join(" · ")
      || (st === 3 ? "3 stars" : st ? `Cleared · ${starsText(st)}` : "Ready");
    const highlight = state.routeFocus === d.id;
    return `<button class="route${exp ? " express" : ""}${highlight ? " route-focus" : ""}${paid ? " paid" : ""}"
      ${paid ? `data-unlock="routes" data-target="${d.id}"` : `data-go="${d.id}"`}${open || paid ? "" : " disabled"}
      aria-label="${esc(d.name)}, ${esc(status)}${ch ? ", challenge " + (chDone ? "done" : "not done") : ""}">
      <b>${d.index + 1}</b><i class="rname">${esc(d.name)}</i><strong class="route-status">${esc(status)}</strong>
      <small aria-hidden="true">${paid || !open ? ico("lock", "🔒") + (st ? " " + "★".repeat(st) : "") + medalLabel(d) : "★".repeat(st) + "☆".repeat(3 - st)}</small>
      ${!paid && open && ch ? `<span class="ch${chDone ? " on" : ""}" title="${esc(SH.challengeText(ch))}">${ico("challenge", "🎯")}${chDone ? " ✓" : ""}</span>` : ""}
      ${!paid && open ? `<em>${crumb ? ico("medal_crumb", "✨") + " Golden crumb" : md ? ico("medal_" + ["", "bronze", "silver", "gold"][md]) + " " + ["", "Bronze", "Silver", "Gold"][md] + " medal" : d.load.length + " loads · " + d.len + "m" + (d.pickup ? " · pickup" : "")}</em>` : ""}</button>`;
  }).join("");
  const next = SH.REGIONS[state.regionTab + 1];
  const gate = next ? `${Math.min(regionStars(state.regionTab), SH.BALANCE.regionStars)}/${SH.BALANCE.regionStars} stars to ${next.name}${regionPaid(state.regionTab + 1) ? " · Full Game required" : ""}` : "";
  ui.innerHTML = `<section class="panel">${panelHead("Routes")}<div class="tabs">${tabs}</div>
    ${routeMap(region, routes)}
    <p class="career-summary"><b>${esc(region.name)}</b> · ${esc(careerProgress(state.regionTab))}</p>
    ${gate && !webTrial ? `<p class="sub">${esc(gate)}</p>` : ""}<p class="sub">${esc(region.blurb)} One star clears a road. ${webTrial ? "Every free road is open in this web trial." : "Clear either of the two previous roads to open a locked road."}</p><div class="routes">${cells}</div>
    ${postcard ? `<figure class="region-postcard"><img src="${postcard}" alt=""><figcaption>${esc(region.name)} postcard · all ${routes.length * 3} stars</figcaption></figure>` : ""}
    ${bonusSection(state.regionTab)}
    ${state.regionTab === 0 ? sideSection("back", "Back Roads", "Six country roads at different times of day, for Old Crust the miller. Ducks, hay and a seesaw bridge.") : ""}
    ${state.regionTab === 0 ? sideSection("extra", "The Extra Mile: the Village Fair", "Four more roads to the harvest fair, with baguettes and the windmill's sails. These stars count in your total, not towards new regions.") : ""}
    ${state.regionTab === 1 ? sideSection("fair", "The Extra Mile · Cheese Fair", "Bring Brie Fromage’s wheels through the dunes. Ease off before the flat tops.") : ""}
    ${state.regionTab === 2 ? sideSection("honey", "Honey Festival", "Opens at 18 Honey Harbour stars. Try level 2 Straps and slow down for soda crates.") : ""}
    ${paywalled() ? testDriveCards() : ""}
    ${paywalled() ? `<p class="note">Free career: Bakery Hills and two Dairy Dunes roads. ${nativeApp ? "The rest is one payment." : "The rest is in the app."}</p>` : ""}
    <button class="btn winter-entry" ${winterAccess() ? 'data-nav="winter"' : 'data-unlock="winter"'}>Winter Haul
      <small>${winterAccess() ? "North Pole, 24 calendar drives and more" : "🔒 Free in December, or any time with the Full Game"}</small></button></section>`;
}

function testDriveCards() {
  if (!SH.TEST_DRIVES.length) return "";
  const cards = SH.TEST_DRIVES.map((d) => {
    const region = SH.REGIONS[d.region], image = artUrl("testdrive_" + region.id);
    if (routePaid(d)) return `<button class="order" data-unlock="testdrive" data-target="${d.id}">🔒 ${esc(d.name)} · Full Game</button>`;
    const stars = save.testDrives?.[d.id], unlocked = testOpen(d);
    const status = unlocked ? (stars ? "★".repeat(stars) : "Ready") : d.at + " Bakery stars";
    return `<button class="order${image ? " test-drive-art" : ""}"${image ? ` style="--test-drive-image:url('${image}')"` : ""} data-test="${d.id}"${unlocked ? "" : " disabled"}><b>${esc(d.name)}</b><small>${esc(region.name)} · ${esc(SH.truckSpec(d.truck).name)} · ${status}</small></button>`;
  }).join("");
  return `<h3 class="small">Test Drives</h3><p class="sub">One finished drive per region in upgraded trucks. ${webTrial ? "All four are open in this web trial." : "One opens every 6 Bakery Hills stars."}</p><div class="customer"><div class="orders">${cards}</div></div>`;
}

// ════ Route sheet (Q2): what's ahead, the targets, and your times, then Drive ═
const CARGO_EMOJI = { crate: "📦", eggs: "🥚", milk: "🥛", jelly: "🍮", melon: "🍉", cake: "🎂", popcorn: "🍿", icecream: "🍦", baguette: "🥖", cheese: "🧀", pizza: "🍕", soda: "🥤" };
const AHEAD_NAMES = { tabletop: "flat-topped jumps", ramp: "ramps", bridge: "plank bridges", ford: "a ford", slick: "ice", wind: "gusts", bump: "speed bumps", pickup: "a pickup stop", ducks: "a duck crossing",
  hay: "hay stacks", seesaw: "a seesaw bridge", sails: "windmill sails", rollers: "rollers", drop: "a big drop", hill: "a long hill", dip: "a dip" };
function lassoLabel() {
  return "Lucky Lasso · " + save.lassos + " left · " + (save.lassoAuto === false ? "Save for later" : "Automatic");
}
function routeSheet(d, trigger) {
  if (!canDrive(d)) return;
  state.routeSheetTrigger = trigger;
  state.routeFocus = d.id;
  const p = SH.routePreview(d), m = p.medals, ch = SH.challengeFor(d.id), rival = SH.rivalFor(d.id), best = save.best[d.id];
  const ahead = p.ahead.map((k) => {
    const label = k === "slick" && d.region === 5 ? "wet cobbles" : AHEAD_NAMES[k] || k;
    return `<span class="route-feature">${ico("feature_" + k)}${esc(label)}</span>`;
  });
  const loads = p.load.map((k, i) => `<span class="ld${i >= p.load.length - p.pickup ? " later" : ""}">${ico("cargo_" + k, CARGO_EMOJI[k] || "📦")}</span>`).join("");
  const trucks = Object.entries((save.truckBest || {})[d.id] || {}).sort((a, b) => a[1] - b[1]).map(([id, t]) => esc(SH.truckSpec(id).name) + " " + t + "s").join(" · ");
  sheet.innerHTML = `<div class="delivery-details" tabindex="0" role="region" aria-label="Route details"><h2>${esc(d.name || "")}</h2>
    <div class="loads" aria-label="${p.load.length} loads">${loads}${p.pickup ? `<small> last ${p.pickup} at the pickup stop</small>` : ""}</div>
    <p>${ico("medal_gold", "🥇")} Gold ${m.gold}s with the whole load · silver ${m.silver}s · bronze ${m.bronze}s</p>
    <p class="career-result">${save.stars[d.id] ? `Best · ${starsText(save.stars[d.id])} of 3` : "Ready to drive"}</p>
    <p class="sub">${esc(starGuide(d.dropoffs || d.load.length, d.dropoffs))}</p>
    <p class="sub">For ${esc(SH.CUSTOMERS[d.track === "fair" ? 7 : d.side && !d.after ? 6 : d.region].name)} · ${p.len} m${ahead.length ? ". Ahead: " + ahead.join(", ") : ""}.</p>
    ${ROUTE_TIPS[d.id] ? `<p>${esc(ROUTE_TIPS[d.id])}</p>` : ""}
    ${p.pickup && !d.long && !d.dropoffs ? `<p class="sub">${ico("cargo_" + SH.bonusCargoFor(d), CARGO_EMOJI[SH.bonusCargoFor(d)] || "📦")} ${esc(SH.stopName(d))}: up to ${SH.bonusCapFor(d)} bonus loads</p>` : ""}
    ${ch ? `<p class="challenge">${ico("challenge", "🎯")} ${esc(SH.challengeText(ch))}${save.challenge[d.id] ? " ✓" : ""}</p>` : ""}
    <p class="sub">${best ? "Your best " + best + "s" : "Not driven yet"}${rival ? " · Dash Dalloway " + rival.t + "s" : ""}</p>
    ${d.id === "harbour-7" ? "<p>Try the Pickup with level 3 Engine and Tyres. Ease off at the crest.</p>" : ""}
    ${rival && save.rival[d.id] && save.ghostOn !== false ? `<button class="tab" data-act="dash" data-id="${d.id}">Race Dash again</button>` : ""}
    ${d.ramps?.length ? `<button class="tab" data-act="practice" data-id="${d.id}">Practise with landing flags · no rewards</button>` : ""}
    ${lassoAllowed(d) && save.lassos > 0 ? `<button class="tab" data-act="route-lasso" aria-pressed="${save.lassoAuto !== false}">${lassoLabel()}</button>` : ""}
    ${trucks ? `<p class="sub">By truck: ${trucks}</p>` : ""}
    </div><div class="row delivery-actions"><button class="btn primary" data-act="drive" data-id="${d.id}">${save.stars[d.id] ? "Replay route" : "Drive"}</button><button class="btn" data-act="close">Close</button></div>`;
  veil.classList.add("on");
}

// Back Roads and the Extra Mile: side tracks on the Bakery Hills tab. Their stars
// count in the total, never towards opening regions.
function medalLabel(d) { return ["", " · Bronze", " · Silver", " · Gold"][save.medal[d.id] || 0]; }
function bonusSection(region) {
  const d = SH.SIDE.find((road) => road.after && road.region === region);
  if (!d) return "";
  const prerequisite = SH.findDelivery(d.after);
  const tip = ["Ease off before the ramp to protect all four eggs.", "Watch the windsock above the dune.",
    "Keep the jelly steady over the bridge and through the ford.", "Brake before the ice and climb to the lookout."][region];
  const paid = routePaid(d), open = roadOpen(d);
  const status = [paid && "Full Game", !open && "Finish " + prerequisite.name].filter(Boolean).join(" · ");
  return `<h3 class="small">Bonus road</h3><p class="sub">${tip}</p><div class="routes">
    <button class="route${paid ? " paid" : ""}" ${paid ? `data-unlock="routes" data-target="${d.id}"` : `data-go="${d.id}"`} ${paid || open ? "" : "disabled"}>
      <b>+</b><i class="rname">${esc(d.name)}</i><strong class="route-status">${esc(status || "Ready")}</strong>
      <small>${starsText(save.stars[d.id] || 0)}${medalLabel(d)}</small></button></div>`;
}

function sideSection(track, title, blurb) {
  const list = SH.sideTrack(track);
  if (!list.length) return "";
  const need = SH.SIDE_OPEN[track], have = regionStars(list[0].region);
  const head = `<h3 class="small" id="${track}" tabindex="-1">${esc(title)}</h3>`;

  if (track !== "honey" && have < need && !webTrial && !paywalled() && !list.some(d => d.id === state.unlockTarget)) return `${head}<p class="sub">${esc(blurb)} Opens at ${need} ${esc(SH.REGIONS[list[0].region].name)} stars: ${have} of ${need}.</p>`;
  const cells = list.map((d, k) => {
    const open = roadOpen(d), st = save.stars[d.id] || 0, exp = (save.medal[d.id] || 0) === 3;
    if (routePaid(d)) return `<button class="route paid" data-unlock="routes" data-target="${d.id}"><b>🔒</b><i class="rname">${esc(d.name)}</i><strong class="route-status">Full Game</strong><small>${starsText(st)}${medalLabel(d)}</small></button>`;
    const status = !open ? have < need ? need + " region stars needed" : "Clear an earlier road" : st === 3 ? "3 stars" : st ? `Cleared · ${starsText(st)}` : "Ready";
    return `<button class="route${exp ? " express" : ""}${state.routeFocus === d.id ? " route-focus" : ""}" data-go="${d.id}"${open ? "" : " disabled"} aria-label="${esc(title)} ${k + 1}, ${esc(d.name)}, ${esc(status)}"><b>${k + 1}</b><i class="rname">${esc(d.name)}</i><strong class="route-status">${esc(status)}</strong><small>${"★".repeat(st)}${"☆".repeat(3 - st)}</small></button>`;
  }).join("");
  const art = track === "honey" ? (artUrl("tab_honeyfestival") || artUrl("region_harbour")) : track === "back" && artUrl("tab_backroads");
  return `${head}${art ? `<div class="banner open-road-banner" style="background-image:url('${art}')"></div>` : ""}<p class="sub">${esc(blurb)} ${SH.sideStars(track, save.stars)} of ${list.length * 3} stars.</p><div class="routes">${cells}</div>`;
}

function winterScreen() {
  const event=winterAccess();
  if (!event) { state.screen="home"; return homeScreen(); }
  const progress=seasonProgress(save,event.key);
  const tile=(d, label, detail, rating) => {
    const open=canStartWinter(event,progress,d,sleighOwned());
    return `<button class="route winter-tile" data-winter="${d.id}" ${open ? "" : "disabled"} aria-label="${esc(label)}${open ? "" : ", locked"}"><b>${esc(label)}</b><small>${esc(rating ? "★".repeat(rating) : detail)}</small></button>`;
  };
  const routes=SH.WINTER_ROUTES.map((d)=>tile(d,d.name,d.index===7 && event.openDoors<24?"Opens 24 December":d.dropoffs+" porches",progress.routes[d.id])).join("");
  const doors=SH.WINTER_DOORS.map((d)=>tile(d,d.door===24?"24 · Christmas Eve":String(d.door),
    d.door>event.openDoors?"Locked":d.door===3?"Jingle Sleigh":"Open",progress.doors[d.door])).join("");
  const orders=["Santa","Tinsel"].map((customer)=>{
    const image=artUrl("customer_"+customer.toLowerCase());
    const cards=SH.WINTER_ORDERS.filter((d)=>d.customer===customer).map((d)=>tile(d,d.name,
      d.truck&&!sleighOwned()?"Requires the Jingle Sleigh":
      seasonStars(progress)<d.requiredStars?d.requiredStars+" North Pole stars":d.dropoffs+" porches",progress.orders[d.id])).join("");
    return `<div class="customer"><h4>${image?`<img class="ico" src="${image}" alt="">`:""}${customer}</h4><div class="orders">${cards}</div></div>`;
  }).join("");
  const goals=winterGoals(progress).map(([id,name,desc,done])=>`<div class="goal${done?" done":""}"><span class="ic">${ico("goal_"+id,"❄")}</span><b>${esc(name)}${done?" ✓":""}</b><small>${esc(desc)}</small></div>`).join("");
  ui.innerHTML=`<section class="panel winter-panel">${panelHead("Winter Haul", state.winterParent === "routes" ? "routes" : "home")}
    ${artUrl("region_northpole") ? `<div class="banner winter-banner" style="background-image:url('${artUrl("region_northpole")}')"><span>${["present","sack","pudding"].map((k) => ico("cargo_" + k)).join("")}${ico("truck_sleigh")}</span></div>` : ""}
    <div class="winter-heading"><h3>North Pole</h3><p>Stop on each doormat to deliver a load, then return to the depot. Winter drives have their own goals and don’t count towards contracts, weekly jobs or lifetime totals.</p><small>${seasonStars(progress)} of 24 North Pole stars</small></div>
    ${!currentEvent() && sleighOwned() ? `<button class="tab" data-act="winter-sleigh" aria-pressed="${!!state.winterSleigh}">Jingle Sleigh · ${state.winterSleigh ? "On" : "Off"}</button>` : ""}
    <div class="routes">${routes}</div>
    <h3 class="small">Free bonus road</h3>
    <p class="sub">${save.winterRewards.star_parcel ? "Star Parcel unlocked · Equip it in the Garage." : "Light all four houses in one run to earn the Star Parcel roof topper."}</p>
    <div class="routes">${tile(SH.WINTER_BONUS, SH.WINTER_BONUS.name, "4 porches", progress.lights || 0)}</div>
    <h3 class="small">${ico("advent")} Advent calendar</h3><p class="sub">${paywalled() ? "Missed days stay open through 6 January." : "Missed days stay open until the next December."}</p>
    <div class="winter-doors${artUrl("advent_bg") ? " with-art" : ""}"${artUrl("advent_bg") ? ` style="background-image:url('${artUrl("advent_bg")}')"` : ""}>${doors}</div>
    <h3 class="small">Workshop Orders</h3>${orders}
    <h3 class="small">Winter goals</h3>${goals}</section>`;
}

function garageScreen() {
  const event=currentEvent();
  const fleet = event || sleighOwned() ? SH.TRUCKS.concat(SH.EVENT_TRUCKS) : SH.TRUCKS;
  const trucks = fleet.map((t) => {
    if (t.id === "rooute" && !hasModel("trucks/truck_rooute")) return "";
    const owned = ownsTruck(t.id), selected = owned && save.truck === t.id;
    if (t.id==="sleigh" && (!owned || !event)) return `<button class="truck" disabled><b>Jingle Sleigh</b><small>${owned?(winterAccess()?"Drive it in Winter Haul":"Back next winter"):"Earn it at Advent door 3"}</small></button>`;
    const action = owned ? `data-truck="${t.id}" aria-pressed="${selected}"` : `data-compare="${t.id}"`;
    const price = selected ? "✓ Driving" : owned ? "Owned" : truckPaid(t.id) ? ico("lock", "🔒") + (t.id === "rooute" && !nativeApp ? (CREW_IN_APPS ? " In the app" : " Coming soon") : " Full game") : ico("coin", "🪙") + " " + t.cost;
    return `<button class="truck" ${action}>
      ${artUrl("portrait_" + t.id) ? `<img class="portrait" src="${artUrl("portrait_" + t.id)}" alt="">` : ""}<b>${esc(t.name)}</b><small>${esc(t.desc)}</small>
      ${t.id === "rooute" ? `<small>Speed ${t.stats.speed} · Grip ${t.stats.grip} · Load ${t.stats.load}</small>` : ""}
      ${owned ? `<small class="mastery">Mastery ${masteryLevel(t.id)}${masteryLevel(t.id) < 10 ? " · " + (MASTERY_KM[masteryLevel(t.id)] - (save.mastery[t.id] || 0) / 1000).toFixed(1) + " km to " + (masteryLevel(t.id) + 1) : ""}</small>` : ""}<span class="price">${price}</span></button>`;
  }).join("");
  const best = bestNext();
  const ups = SH.UPGRADES.map((u) => {
    const lv = level(u.id), cost = SH.upgradeCost(lv);
    return `<div class="up"><b>${ico("up_" + u.id, u.icon)} ${esc(u.name)}${best && best.id === u.id ? '<span class="best">Best next</span>' : ""}</b><span class="pips">${"●".repeat(lv)}${"○".repeat(SH.MAX_LEVEL - lv)}</span><small>${esc(u.desc)}${cost != null ? `<span class="next">${esc(UPGRADE_NEXT[u.id](lv))}</span>` : ""}</small>
      ${cost == null ? '<button class="btn" disabled>Max</button>' : `<button class="btn" data-up="${u.id}"${save.coins < cost ? " disabled" : ""}>${ico("coin", "🪙")} ${cost}</button>`}</div>`;
  }).join("");
  const pickTopper = (list) => {
    // The Moon Pie comes from the Night Baker goal, and has a code-built stand-in.
    const have = list.filter(([id]) => id === "" || save.winterRewards[id] || (id === "moonpie" ? !!save.achieved.nightbaker : hasModel("toppers/topper_" + id)));
    if (have.length < 2) return "";
    return `<div class="set"><b>${ico("topper")} Roof topper</b><div class="opts">${have.map(([id, name]) => `<button class="tab" data-look="topper" data-val="${id}" aria-pressed="${save.topper === id}">${esc(name)}</button>`).join("")}</div></div>`;
  };
  const preview = state.paintPreview;
  const paintRow = `<div class="set paintset"><b>${ico("paint", "🎨")} Paint for the ${esc(SH.truckSpec(save.truck).name)}</b>
    ${preview ? `<p class="sub">${esc(preview.name)} preview · ${esc(paintHow(preview))} <button class="tab" data-preview-paint="">End preview</button></p>` : ""}
    <div class="swatches">
    <button class="swatch" data-paint="" aria-pressed="${!preview && !save.paint[save.truck]}" title="Factory"><i style="background:#888"></i>Factory</button>
    ${PAINTS.concat(WINTER_PAINTS.filter((p)=>save.winterRewards[p.id])).map((p) => {
      const own = save.winterRewards[p.id] || paintOwned(p);
      const action = own ? `data-paint="${p.id}"` : `data-preview-paint="${p.id}"`;
      return `<button class="swatch" ${action} aria-pressed="${preview ? preview.id === p.id : save.paint[save.truck] === p.id}"><i style="background:linear-gradient(135deg, ${p.colors[0]} 60%, ${p.colors[1]} 60%)"></i>${own ? esc(p.name) : ico("lock", "🔒") + ` ${esc(p.name)}<span class="how">${esc(paintHow(p))}</span>`}</button>`;
    }).join("")}
    </div><small class="sub">${PAINTS.filter(paintOwned).length} of ${PAINTS.length} paints earned.</small></div>`;
  const selectedDriver = activeDriver().id;
  const drivers = DRIVERS.filter(driverReady).map((d) => {
    const unlocked = driverUnlocked(d), paid = d.pro && !crewPro(), selected = selectedDriver === d.id;
    const status = selected ? "Driving" : unlocked ? "Ready" : paid ? (nativeApp ? "Full game" : CREW_IN_APPS ? "In the app" : "Coming soon")
      : `${d.stars} ${SH.REGIONS[driverRegion(d)].name} stars · ${d.stars - driverStars(d)} to go`;
    const action = unlocked ? `data-look="driver" data-val="${d.id}" aria-pressed="${selected}"`
      : paid ? 'data-unlock="crew-driver"' : "disabled";
    const portrait = driverArt(d);
    return `<button class="crew-driver" data-target="${d.id}" data-driver="${d.id}" ${action}>
      ${portrait ? `<img src="${portrait}" alt="">` : ""}
      <b>${d.name}</b><small>${unlocked ? "" : ico("lock", "🔒")} ${status}</small>
    </button>`;
  }).join("");
  const style = `<div class="set crew-set"><b>${ico("driver")} Driver</b><div class="crew-drivers">${drivers}</div></div>`
    + paintRow + pickTopper(TOPPERS.concat(WINTER_TOPPERS.filter(([id]) => save.winterRewards[id])));
  const stage = depotStage(), nextParts = DEPOT_PARTS[stage];
  const depot = `${deliveryBoard()}${duncanSays(DUNCAN.stages[stage - 1])}<details class="duncan-story"><summary>Duncan's story</summary><p>${esc(DUNCAN.story)}</p></details><h3 class="small">Depot</h3><p class="sub">Stage ${stage} of 5: ${esc(DEPOT_STAGES[stage - 1])}. ${nextParts != null ? (nextParts - save.parts) + " more depot part" + (nextParts - save.parts === 1 ? "" : "s") + " from Special Orders for the next stage." : "Fully built."}</p>
    <div class="swatches extras">${EXTRAS.map(([id, name, cost]) => { const own = save.extras.includes(id); return `<button class="swatch" data-extra="${id}"${own || save.coins < cost ? " disabled" : ""} aria-pressed="${own}">${esc(name)}<small>${own ? "Built ✓" : ico("coin", "🪙") + " " + cost}</small></button>`; }).join("")}</div>`;
  const tabs = Object.entries(GARAGE_TABS).map(([id, label]) => `<button class="tab" data-garage-tab="${id}" aria-pressed="${state.garageTab === id}">${label}</button>`).join("");
  const content = {
    trucks: `<div class="tiles">${trucks}</div>`,
    style,
    upgrades: `<p class="sub">Upgrades apply to every truck.${best && best.cost > save.coins ? " " + (best.cost - save.coins) + " more coins for " + esc(best.name) + "." : ""}</p>${ups}`,
    depot,
  };
  const rewards = nextUp();
  const action = garageAction();
  ui.innerHTML = `<div class="truck-bay" aria-hidden="true"><b>${esc(SH.truckSpec(save.truck).name)}</b></div>
    <section class="panel garage-panel">${panelHead("Garage", "garage-back")}
    <button class="btn primary garage-continue" data-nav="garage-continue">${esc(action.label)}${dispatchLabel(action)}</button>
    <nav class="tabs garage-tabs" aria-label="Garage">${tabs}</nav>
    ${rewards.length ? `<div class="garage-goals" aria-label="Next up"><b>Next up</b><ul>${rewards.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul></div>` : ""}
    ${content[state.garageTab]}</section>`;
}

function compareGarageTruck(id) {
  const truck = SH.TRUCKS.find((t) => t.id === id);
  if (!truck) return;
  const current = SH.truckSpec(drivingTruck());
  const stats = [["speed", "Speed"], ["grip", "Grip"], ["load", "Load"]].map(([key, label]) => {
    const difference = truck.stats[key] - current.stats[key];
    return `<li><span>${label}</span><b>${difference === 0 ? "Same" : difference > 0 ? "+" + difference : difference}</b></li>`;
  }).join("");
  const lockedCrewTruck = id === "rooute" && !ownsTruck(id);
  const buy = lockedCrewTruck ? `<button class="btn primary" data-unlock="crew-truck" data-target="${id}">${nativeApp ? "See Full Game" : CREW_IN_APPS ? "Crew in the app" : "Coming soon"}</button>`
    : truckPaid(id) ? `<button class="btn" data-unlock="truck" data-target="${id}">See Full Game</button>`
    : `<button class="btn" data-act="garage-buy" data-truck="${id}"${save.coins < truck.cost ? " disabled" : ""}>Buy for ${truck.cost} coins</button>`;
  sheet.innerHTML = `<h2>${esc(truck.name)}</h2><p>${esc(truck.desc)}</p>
    <p class="sub">Ratings compared with your ${esc(current.name)}</p><ul class="lines">${stats}</ul>
    <div class="row">${lockedCrewTruck || (truckPaid(id) && save.tries["truck:" + id]) ? "" : `<button class="btn primary" data-act="garage-try" data-truck="${id}">${truckPaid(id) ? "Try once" : "Try it"}</button>`}
    ${buy}<button class="btn" data-act="close">Close</button></div>`;
  veil.classList.add("on");
}

function selectGarageTruck(id) {
  const spec = SH.truckSpec(id);
  if (spec.id !== id || (id === "sleigh" && (!sleighOwned() || !currentEvent()))) return;
  if (!ownsTruck(id)) {
    if (truckPaid(id) || save.coins < spec.cost) return;
    save.coins -= spec.cost;
    save.trucks.push(id);
    play("buy", 0.8) || beep(880, 0.2, "triangle", 0.08);
  }
  save.truck = id;
  checkGoals(null);
  persist();
  veil.classList.remove("on");
  renderScreen();
}

// What the next level of each upgrade does, in numbers from the engine.
const UPGRADE_NEXT = {
  engine: (lv) => "Level " + (lv + 1) + ": " + Math.round(20 * (lv + 1)) + "% more pull. More speed throws more cargo",
  suspension: (lv) => "Level " + (lv + 1) + ": eggs " + Math.round(16 * (lv + 1)) + "% tougher, softer landings",
  tyres: (lv) => "Level " + (lv + 1) + ": " + Math.round(25 * (lv + 1)) + "% more grip",
  straps: (lv) => "Level " + (lv + 1) + ": rails " + Math.round((0.2 + 0.14 * (lv + 1)) * 100) + " cm, loads held down harder",
  tank: (lv) => "Level " + (lv + 1) + ": " + (SH.BALANCE.tankSeconds + 9 * (lv + 1)) + " s of fuel (now " + (SH.BALANCE.tankSeconds + 9 * lv) + ")"
};
function goalsScreen() {
  const s = save.stats;
  const stats = [[s.deliveries, "Deliveries"], [s.crates, "Loads delivered"], [(s.metres / 1000).toFixed(1) + " km", "Distance"], [s.bestAir.toFixed(1) + "s", "Best air"], [(s.topSpeed * 3.6).toFixed(0) + " km/h", "Top speed"], [s.earned, "Coins earned"]]
    .map(([v, l]) => `<div><b>${v}</b><span>${esc(l)}</span></div>`).join("");
  const list = GOALS.map((g) => `<div class="goal${save.achieved[g.id] ? " done" : ""}"><span class="ic">${ico("goal_" + g.id, g.icon, "ico badge")}</span><b>${esc(g.name)}${save.achieved[g.id] ? " ✓" : ""}</b><small>${esc(g.desc)}${paywalled() && !save.achieved[g.id] && ["dunes","chilli","harbour","market","frost","stars","monster","orders10","orders30","detours","nightbaker","done","honeyfest"].includes(g.id) ? " 🔒 Full Game" : ""}</small><em>+${g.coins}</em></div>`).join("");
  ui.innerHTML = `<section class="panel">${panelHead("Goals")}<div class="stats">${stats}</div><h3 class="small">Goals</h3>${list}</section>`;
}

// Website only: Google Play does not allow an outside payment link inside the app.
const TIP_URL = "https://buy.stripe.com/14A00k7Gi4TF3wl6AL0VO04?client_reference_id=snack-haul";
function settingsScreen() {
  const opt = (group, value, label, on) => `<button class="tab" data-set="${group}" data-val="${value}" aria-pressed="${on}">${label}</button>`;
  const toggle = (group, on) => opt(group, 1, "On", on) + opt(group, 0, "Off", !on);
  const row = (label, controls, help = "", kind = "") => `<div class="settings-row${kind ? " " + kind : ""}">
    <b class="settings-label">${label}</b><div class="settings-actions" role="group" aria-label="${label}">${controls}</div>
    ${help ? `<p class="sub settings-help">${help}</p>` : ""}</div>`;
  const section = (title, rows) => `<section class="settings-section"><h3>${title}</h3>${rows}</section>`;
  const motion = motionMode();
  const graphics = ["auto", "high", "medium", "low"].map((q) =>
    opt("quality", q, q[0].toUpperCase() + q.slice(1), save.quality === q)).join("");
  const proControls = save.pro ? '<span class="settings-value">Unlocked ✓</span>' : '<button class="tab" data-unlock="settings">Unlock</button>';
  ui.innerHTML = `<section class="panel settings-panel">${panelHead("Settings")}
    ${section(nativeApp ? "Audio and vibration" : "Audio",
      row("Sound", toggle("sound", save.sound)) +
      row("Music", toggle("music", save.music !== false)) +
      (nativeApp ? row("Vibration", toggle("haptics", save.haptics !== false)) : "") +
      row("Volume", `<label>Sound <input type="range" min="0" max="100" step="5" value="${Math.round((save.sfxVol ?? 1) * 100)}" data-vol="sfxVol" aria-label="Sound volume"></label>
        <label>Music <input type="range" min="0" max="100" step="5" value="${Math.round((save.musicVol ?? 1) * 100)}" data-vol="musicVol" aria-label="Music volume"></label>`, "", "settings-volume"))}
    ${section("Driving",
      row("Lucky Lasso", opt("lasso", 1, "Automatic", save.lassoAuto !== false) + opt("lasso", 0, "Save for later", save.lassoAuto === false),
        `${save.lassos || 0} of ${LASSO_MAX} in the Pantry. Automatic uses one Lasso on the first eligible falling load. The Daily, Weekly Cup and Test Drives never use one.`) +
      row("Pedal size", opt("pedalSize", "normal", "Normal", save.pedalSize !== "large") + opt("pedalSize", "large", "Large", save.pedalSize === "large")) +
      row("Pedal opacity", opt("pedalClear", 0, "Solid", save.pedalClear !== true) + opt("pedalClear", 1, "See-through", save.pedalClear === true)) +
      row("Pedal layout", opt("pedalLayout", "std", "Brake left", !save.pedalLayout || save.pedalLayout === "std") +
        opt("pedalLayout", "swap", "Brake right", save.pedalLayout === "swap") + opt("pedalLayout", "one", "One thumb", save.pedalLayout === "one")) +
      row("Horn button", opt("horn", 1, "Show", save.hornButton !== false) + opt("horn", 0, "Hide", save.hornButton === false)) +
      row("Ghost and rival", toggle("ghost", save.ghostOn !== false)))}
    ${section("Display and accessibility",
      row("Graphics", graphics, save.quality === "auto" && world ? `Auto is using ${world.quality.name} quality.` : "Auto adjusts graphics for your device.") +
      row("Text size", opt("text", 0, "Normal", !save.bigText) + opt("text", 1, "Large", !!save.bigText)) +
      row("Motion", opt("shake", "device", "Device default", motion === "device") + opt("shake", 1, "Full", motion === "1") + opt("shake", 0, "Reduced", motion === "0"),
        "Full animates the team and Home camera. Device default follows your system. Reduced limits movement and turns off camera shake.") +
      (save.shake ? row("Camera shake", toggle("cameraShake", save.cameraShake !== false), "Turn off landing shake and keep full animation.") : ""))}
    ${nativeApp ? section("More SnackPack games", MORE_GAMES.map((g) =>
      row(esc(g.name), `<button class="tab" data-more-game="${g.id}" aria-label="${esc(g.name)} on ${STORE_NAME}">${STORE_NAME.replace(/^the /, "")}</button>`, esc(g.text))).join("")) : ""}
    ${section("Save and support",
      row("Save code", '<button class="tab" data-savecode="copy">Copy my save</button><button class="tab" data-savecode="paste">Load a save</button>', "Move your progress to another phone or browser.") +
      (nativeApp ? row("Full Game", `${proControls}<button class="tab" data-restore>Restore purchase</button>`) +
        (billing.note ? `<p class="note billing-note" role="status">${esc(billing.note)}</p>` : "") +
        row("Version and build", `<span class="settings-value" data-settings-build>${esc(window.SNACKHAUL_BUILD_LABEL || "Unavailable")}</span>`) +
        row("Legal", '<button class="tab" data-privacy>Privacy policy</button>') :
        '<p class="note">Your progress stays on this device. Turn your phone sideways for the best view. Arrow keys drive on a computer.</p>') +
      row("Progress", '<button class="tab" data-reset>Reset game</button>', "", "settings-reset"))}
    ${nativeApp ? "" : `<p class="note">Enjoying Snack Haul? <a href="${TIP_URL}" target="_blank" rel="noopener" style="color:inherit">Tip the studio</a> · <a href="../../" style="color:inherit">Back to the arcade</a></p>`}
    </section>`;
}

function applyAudioSetting(group, on) {
  save[group] = on;
  if (group === "haptics") { if (on) buzz("light"); return; }
  const keep = audio.wantMusic;
  if (on) {
    ensureAudio();
    if (group === "music") audio.musicName = "";
    setMusic(keep || menuMusic());
  } else {
    if (group === "sound") engineSound(null, false);
    setMusic(""); audio.wantMusic = keep;
  }
}

ui.addEventListener("click", (e) => {
  const t = (s) => e.target.closest(s);
  if (t("[data-privacy]")) return tellApp({ type: "privacy" });
  let b;
  if ((b = t("[data-more-game]"))) return tellApp({ type: "more-game", id: b.dataset.moreGame });
  ensureAudio();
  if ((b = t("button")) && !b.disabled) {
    const sound = b.matches(".back") ? "close" : b.matches("[data-look]") ? "equip"
      : b.matches("[data-paint]") ? "spray_can" : b.matches("[data-region]") ? "page_turn"
      : b.matches("[data-nav]") ? "open" : "tick";
    play(sound, 0.35) || play("button", 0.45);
  }
  if ((b = t("[data-unlock]"))) return showUnlock(b.dataset.unlock, b);
  if ((b = t("[data-restore]"))) return restoreFullGame();
  if ((b = t("[data-look]")) && !b.disabled) {
    const { look: kind, val } = b.dataset;
    if (kind === "driver" && !DRIVERS.some((d) => d.id === val && driverUnlocked(d))) return;
    save[kind] = val;
    persist();
    return renderScreen();
  }
  if ((b = t("[data-act=winter-sleigh]"))) { state.winterSleigh = !state.winterSleigh; return renderScreen(); }
  if ((b = t("[data-nav]"))) {
    const nav = b.dataset.nav;
    if (nav === "winter") state.winterParent = state.screen;
    if (nav === "routes" && state.screen === "winter") return toMenu("routes");
    if (nav === "honey") {
      showRoutes(2, SH.sideTrack("honey")[0]);
      const banner = ui.querySelector("#honey");
      banner.scrollIntoView({block:"start"});
      banner.focus({preventScroll:true});
      return;
    }
    if (nav === "play") return followAction(careerAction());
    if (nav === "daily") return startDaily();
    if (nav === "routes") {
      const career = careerAction();
      state.regionTab = career.region;
      state.routeFocus = (career.road || career.focus)?.id || null;
      return toMenu("routes");
    }
    if (nav === "garage-back") return leaveGarage();
    if (nav === "garage-continue") {
      const action = garageAction();
      if (action.kind === "routes" || action.kind === "side") state.garageReturn = null;
      return followAction(action);
    }
    state.screen = nav;
    return renderScreen();
  }
  if ((b = t("[data-test]")) && !b.disabled) return startDelivery(SH.findTestDrive(b.dataset.test));
  if ((b = t("[data-winter]")) && !b.disabled) {
    if (b.closest(".winter-doors")) play("door_open", 0.7);
    return startDelivery(SH.winterDelivery(b.dataset.winter));
  }
  if ((b = t("[data-go]")) && !b.disabled) return routeSheet(SH.findDelivery(b.dataset.go), b);
  if ((b = t("[data-extra]")) && !b.disabled) {
    const e = EXTRAS.find((x) => x[0] === b.dataset.extra);
    if (e && save.coins >= e[2] && !save.extras.includes(e[0])) { save.coins -= e[2]; save.extras.push(e[0]); play("upgrade", 0.7); persist(); refreshShowcase(); checkGoals(null); persist(); }
    return renderScreen();
  }
  if ((b = t("[data-garage-tab]"))) {
    state.garageTab = b.dataset.garageTab;
    state.paintPreview = null;
    renderScreen();
    ui.querySelector(`[data-garage-tab="${state.garageTab}"]`).focus({ preventScroll: true });
    return;
  }
  if ((b = t("[data-preview-paint]"))) {
    const selection = b.dataset.previewPaint;
    const control = selection || state.paintPreview?.id;
    const preview = PAINTS.find((p) => p.id === selection);
    if (preview && paintOwned(preview)) return;
    state.paintPreview = preview || null;
    const scroll = b.closest(".panel").scrollTop;
    renderScreen();
    ui.querySelector(".garage-panel").scrollTop = scroll;
    ui.querySelector(`[data-preview-paint="${control || ""}"]`)?.focus({ preventScroll: true });
    return;
  }
  if ((b = t("[data-paint]")) && !b.disabled) {
    state.paintPreview = null;
    if (b.dataset.paint) save.paint[save.truck] = b.dataset.paint;
    else delete save.paint[save.truck];
    persist();
    return renderScreen();
  }
  if ((b = t("[data-topup]")) && !b.disabled) return startDelivery(SH.topUpRun(Number(b.dataset.topup), localDate()));
  if ((b = t("[data-long]")) && !b.disabled) return startDelivery(SH.longHaul(Number(b.dataset.long), Date.now().toString(36)));
  if ((b = t("[data-cup]")) && !b.disabled) return startDelivery(Object.assign({}, SH.findDelivery(b.dataset.cup), { cup: save.cup.week }));
  if ((b = t("[data-order]")) && !b.disabled) return startDelivery(SH.findOrder(b.dataset.order));
  if ((b = t("[data-region]")) && !b.disabled) {
    state.regionTab = Number(b.dataset.region);
    state.routeFocus = null;
    renderScreen();
    ui.querySelector(`[data-region="${state.regionTab}"]`)?.focus({ preventScroll: true });
    return;
  }
  if ((b = t("[data-compare]"))) return compareGarageTruck(b.dataset.compare);
  if ((b = t("[data-truck]")) && !b.disabled) return selectGarageTruck(b.dataset.truck);
  if ((b = t("[data-up]")) && !b.disabled) {
    const id = b.dataset.up, cost = SH.upgradeCost(level(id));
    if (cost != null && save.coins >= cost) {
      save.coins -= cost; save.upgrades[id] = level(id) + 1;
      play("buy", 0.8) || beep(740, 0.14, "triangle", 0.08);
      checkGoals(null); persist(); renderScreen();
    }
    return;
  }
  if ((b = t("[data-set]"))) {
    const group = b.dataset.set, v = b.dataset.val;
    if (["music", "haptics", "sound"].includes(group)) applyAudioSetting(group, v === "1");
    if (group === "shake") {
      save.motionPicked = v !== "device";
      if (save.motionPicked) save.shake = v === "1";
      else applyDeviceMotion();
    }
    if (group === "cameraShake") save.cameraShake = v === "1";
    if (group === "cameraShake" || group === "shake") syncMotion();
    if (group === "pedalSize") save.pedalSize = v;
    if (group === "pedalClear") save.pedalClear = v === "1";
    if (group === "pedalLayout") save.pedalLayout = v;
    if (group.startsWith("pedal")) applyPedals();
    if (group === "horn") save.hornButton = v === "1";
    if (group === "lasso") save.lassoAuto = v === "1";
    if (group === "text") { save.bigText = v === "1"; document.documentElement.classList.toggle("big-text", save.bigText); }
    if (group === "ghost") save.ghostOn = v === "1";
    if (group === "quality") { save.quality = v; world && world.setQuality(v, autoStartTier()); }
    persist();
    const settings = state.screen === "settings";
    const scrollTop = settings ? ui.querySelector(".settings-panel").scrollTop : 0;
    renderScreen();
    if (settings) {
      const panel = ui.querySelector(".settings-panel");
      panel.scrollTop = scrollTop;
      panel.querySelector(`[data-set="${group}"][data-val="${v}"]`)?.focus({ preventScroll: true });
    }
    return;
  }
  if ((b = t("[data-savecode]"))) {
    if (b.dataset.savecode === "copy") {
      persist();
      const code = "SH1." + btoa(unescape(encodeURIComponent(JSON.stringify(save))));
      sheet.innerHTML = `<h2>Your save code</h2><p class="sub">Copy all of it and keep it somewhere safe. Load it on another phone or browser with Load a save.</p>
        <textarea class="savecode" readonly rows="5">${esc(code)}</textarea><div class="row" style="margin-top:10px"><button class="btn primary" data-act="copycode">Copy</button><button class="btn" data-act="close">Done</button></div>`;
    } else {
      sheet.innerHTML = `<h2>Load a save</h2><p class="sub">Paste a save code. It replaces the progress on this device.</p>
        <textarea class="savecode" rows="5" placeholder="SH1..."></textarea><p class="sub savemsg"></p><div class="row" style="margin-top:10px"><button class="btn primary" data-act="loadcode">Load</button><button class="btn" data-act="close">Cancel</button></div>`;
    }
    veil.classList.add("on");
    return;
  }
  if (t("[data-reset]")) {
    sheet.innerHTML = '<h2>Reset the game?</h2><p>This deletes your coins, trucks and stars on this device.</p><div class="row" style="margin-top:12px"><button class="btn" data-act="close">Keep playing</button><button class="btn primary" data-act="reset-yes">Reset</button></div>';
    veil.classList.add("on");
  }
});

// Volume sliders: sound sets the master level, music its own level on top.
ui.addEventListener("input", (e) => {
  const el = e.target.closest("[data-vol]");
  if (!el) return;
  save[el.dataset.vol] = Number(el.value) / 100;
  ensureAudio();
  if (audio.master) audio.master.gain.setTargetAtTime(0.9 * save.sfxVol, audio.ctx.currentTime, 0.05);
  if (audio.music) audio.music.gain.gain.setTargetAtTime(save.sound ? musicLevel() : 0, audio.ctx.currentTime, 0.05);
  persist();
});
ui.addEventListener("change", (e) => { if (e.target.closest('[data-vol="sfxVol"]')) play("coin", 0.6); });

// ════ Start ═══════════════════════════════════════════════════════
if (!world) {
  ui.innerHTML = '<div class="veil on"><div class="sheet"><h2>3D is not available</h2><p>Snack Haul needs WebGL, which this browser has turned off.</p></div></div>';
} else {
  if (params.get("winter")==="1" && winterAccess()) state.screen="winter";
  renderScreen();
  kick();
  // Authored models and sounds arrive in the background. The menu truck is
  // rebuilt once they are in; a delivery already under way keeps what it has.
  loadAssets((a) => {
    decodeSounds();
    if (!a.done) return;
    // Icons, portraits and models are in: redraw the menu and dress the pedals.
    if (has("ui/gas.webp") && !$("gas").querySelector("img")) $("gas").insertAdjacentHTML("afterbegin", ico("gas", "", "ico pedal-ico"));
    if (has("ui/brake.webp") && !$("brake").querySelector("img")) $("brake").insertAdjacentHTML("afterbegin", ico("brake", "", "ico pedal-ico"));
    if (has("ui/pause.webp")) $("pause").innerHTML = ico("pause", "II");
    if (has("ui/restart.webp")) $("restart").innerHTML = ico("restart", "↻");
    world.assetStamp = a.version || String(a.files.size);
    // First launch: straight onto the first road once the trucks are in. The home screen comes after it.
    if (!save.stats.deliveries && !save.stats.failed && !Object.keys(save.stars).length && state.mode === "menu" && state.screen === "home" && !veil.classList.contains("on")) {
      if (webTrial) return trialWelcome();
      return startDelivery(SH.findDelivery("bakery-1"));
    }
    if (webTrial && !save.gifts.trialWelcome && state.mode === "menu" && state.screen === "home" && !veil.classList.contains("on")) trialWelcome();
    if (a.files.size && state.mode === "menu") renderScreen();
  });
}
window.__snackHaul = { state, save: () => save, world: () => world, kick, startDelivery, finishDelivery, SH, assets: Assets, audio };
