// Tilt Survivors progress between runs: Classic goals and earned paints,
// Survivors coins, the shop and character mastery. No power is ever sold or
// earned in Classic: goals unlock paints only.

// About 30 Classic goals. check(run, save) sees the finished run and the
// save after its totals were updated.
const used = (r, k) => (r.track.used && r.track.used[k]) || 0;
export const GOALS = [
  { id: "lv3", name: "Crumby Beginner", text: "Reach level 3", check: (r) => r.level >= 3 },
  { id: "lv6", name: "Upper Crust", text: "Reach level 6", check: (r) => r.level >= 6 },
  { id: "lv9", name: "Top Tier Cake", text: "Reach level 9", check: (r) => r.level >= 9 },
  { id: "t60", name: "One-Minute Noodles", text: "Survive 1:00", check: (r) => r.time >= 60 },
  { id: "t150", name: "Slow Cooker", text: "Survive 2:30", check: (r) => r.time >= 150 },
  { id: "t240", name: "Four-Minute Egg", text: "Survive 4:00", check: (r) => r.time >= 240 },
  { id: "s2k", name: "Appetiser", text: "Score 2,000", check: (r) => r.score >= 2000 },
  { id: "s10k", name: "Main Course", text: "Score 10,000", check: (r) => r.score >= 10000 },
  { id: "s30k", name: "Seconds, Please", text: "Score 30,000", check: (r) => r.score >= 30000 },
  { id: "ch15", name: "Food Chain", text: "Make a chain of 15", check: (r) => r.bestChain >= 15 },
  { id: "ch40", name: "Chain Restaurant", text: "Make a chain of 40", check: (r) => r.bestChain >= 40 },
  { id: "x3", name: "Close Shave Ice", text: "Reach graze x3", check: (r) => r.bestMult >= 3 },
  { id: "x5hold", name: "Hot Plate Holder", text: "Hold graze x5 for 10 seconds", check: (r) => r.track.x5Best >= 10 },
  { id: "soda25", name: "Sprinkler Sprinkler", text: "Clear 25 crumbs with one Soda Fountain", check: (r) => (r.track.bestUse.soda || 0) >= 25 },
  { id: "chili15", name: "Too Hot to Handle", text: "Clear 15 crumbs with one Spicy Chili Bomb", check: (r) => (r.track.bestUse.chili || 0) >= 15 },
  { id: "vortex20", name: "Sticky Situation", text: "Clear 20 crumbs with one Syrup Vortex", check: (r) => (r.track.bestUse.vortex || 0) >= 20 },
  { id: "shatter10", name: "Brain Freeze", text: "Shatter 10 frozen crumbs in one run", check: (r) => r.track.shatters >= 10 },
  { id: "pop50", name: "Popcorn Movie", text: "Clear 50 crumbs with Popcorn Scatter in one run", check: (r) => (r.track.killsBy.popcorn || 0) >= 50 },
  { id: "shock", name: "Season to Taste", text: "Set off a Spice Shockwave", check: (r) => r.track.shockUsed >= 1 },
  { id: "all6", name: "Full Tray-ning", text: "Use all six trays in one run", check: (r) => ["chili", "soda", "vortex", "freeze", "popcorn", "shock"].every((k) => used(r, k) > 0) },
  { id: "jelly3", name: "Jelly Good Show", text: "Clear 3 Jelly Rollers in one run", check: (r) => (r.track.kinds.jelly || 0) >= 3 },
  { id: "mini20", name: "Small Fry", text: "Clear 20 mini crumbs in one run", check: (r) => (r.track.kinds.mini || 0) >= 20 },
  { id: "flap5", name: "Flap Happy", text: "Clear 5 Flapjack Flyers in one run", check: (r) => (r.track.kinds.flap || 0) >= 5 },
  { id: "rings3", name: "Onion Ring Escape", text: "Slip out of 3 crumb rings in one run", check: (r) => r.track.ringsEscaped >= 3 },
  { id: "k200", name: "Clean Your Plate", text: "Clear 200 crumbs in one run", check: (r) => r.kills >= 200 },
  { id: "daily1", name: "Dish of the Day", text: "Play a Daily Classic", check: (r, s) => s.totals.dailyDays.length >= 1 },
  { id: "daily3", name: "Regular Customer", text: "Play Daily Classic on 3 different days", check: (r, s) => s.totals.dailyDays.length >= 3 },
  { id: "k2000", name: "Crumb Reaper", text: "Clear 2,000 crumbs in all", check: (r, s) => s.totals.kills >= 2000 },
  { id: "runs25", name: "Frequent Fryer", text: "Play 25 Classic runs", check: (r, s) => s.totals.runs >= 25 },
  { id: "tilt5", name: "Head Over Meals", text: "Reach level 5 using Tilt from the start of a Classic run", check: (r) => !!r.track.tilt5 }
];

// Earned paints: one for every three goals. Never power, only looks.
export const PAINTS = [
  { id: "toffee", name: "Toffee", color: "#b5713a", need: 3 },
  { id: "blueberry", name: "Blueberry", color: "#5a6fd1", need: 6 },
  { id: "mint", name: "Mint", color: "#6fd0a8", need: 9 },
  { id: "strawberry", name: "Strawberry", color: "#ef6f8e", need: 12 },
  { id: "lemon", name: "Lemon", color: "#f2d64b", need: 15 },
  { id: "grape", name: "Grape", color: "#8f5ac6", need: 18 },
  { id: "matcha", name: "Matcha", color: "#8fae4a", need: 21 },
  { id: "licorice", name: "Licorice", color: "#3a2a30", need: 24 },
  { id: "caramel", name: "Caramel", color: "#d8913a", need: 27 },
  { id: "sprinkle", name: "Sprinkle Gold", color: "#f2c14e", need: 30 }
];
// Mastery's last level earns each hero a golden paint.
export const MASTERY_PAINT = { id: "golden", name: "Golden", color: "#f0bf3a" };

export function paintsUnlocked(save) {
  const n = save.goals.length;
  const list = PAINTS.filter((p) => n >= p.need);
  if (Object.keys(save.mastery).some((id) => masteryLevel(save, id) >= 4)) list.push({ ...MASTERY_PAINT, need: 0 });
  return list;
}
export function paintColor(save) {
  if (!save.paint) return null;
  const p = paintsUnlocked(save).find((q) => q.id === save.paint);
  return p ? p.color : null;
}

// Character mastery: seconds played in Survivors with that hero.
export const MASTERY = [
  { at: 180, name: "Backpack", text: "Store one tray, tap to use it" },
  { at: 480, name: "Magnet", text: "Trays drift toward you" },
  { at: 900, name: "Shield start", text: "Start each run with a shield" },
  { at: 1500, name: "Golden paint", text: "Unlock Golden paint for every hero" }
];
export function masteryLevel(save, id) {
  const s = save.mastery[id] || 0;
  let n = 0;
  for (const m of MASTERY) if (s >= m.at) n++;
  return n;
}
export function masteryOpts(save, id) {
  const n = masteryLevel(save, id);
  return { backpack: n >= 1, magnet: n >= 2, shield: n >= 3 };
}

// Table stamps record a play style, a mid-boss win, and a full table clear.
// They grant a visible badge on the table without changing the run's power.
export const TABLE_ROUTE = {
  bistro: { hint: "Use open lanes to turn snack trays into safe routes.",
    task: "Use six snack trays in one run", reached: (run) => run.traysUsed >= 6 },
  picnic: { hint: "Slip through gaps and lead crumbs across the blanket for big chains.",
    task: "Build a chain of eight", reached: (run) => Math.max(run.bestChain, run.chain) >= 8 },
  freezer: { hint: "Steer early and leave room to brake on the ice.",
    task: "Graze crumbs for eight seconds in one run", reached: (run) => run.grazeTime >= 8 }
};

export function tableStamps(save, table) {
  const stamps = { ...save.tableStamps[table] };
  for (const [key, record] of Object.entries(save.records)) {
    if (!key.startsWith(table + ":")) continue;
    if (record.midBeaten || record.bestTime > 300 || record.clears > 0) stamps.mid = true;
    if (record.clears > 0) stamps.clear = true;
  }
  return stamps;
}

export function creditTableStamps(save, run) {
  const before = tableStamps(save, run.table);
  const after = { ...before };
  if (TABLE_ROUTE[run.table].reached(run)) after.route = true;
  if (run.bossesBeaten > 0) after.mid = true;
  if (run.cleared) after.clear = true;
  save.tableStamps[run.table] = after;
  return Object.keys(after).filter((key) => after[key] && !before[key]);
}

// The coin shop: small, capped permanent upgrades. Cards stay the main power.
export const SHOP = [
  { id: "reroll", name: "Extra reroll", text: "One more card reroll each run", costs: [300] },
  { id: "speed", name: "Quick feet", text: "A little more speed (+3% a level)", costs: [200, 400] },
  ...["chili", "soda", "vortex", "freeze", "popcorn", "shock"].map((k) => ({ id: "rank:" + k, tray: k, text: "Start every run with this tray card at rank 1", costs: [250] }))
];
export function shopLevel(save, item) {
  return item.tray ? save.shop.ranks[item.tray] || 0 : save.shop[item.id] || 0;
}
export function buy(save, item) {
  const lv = shopLevel(save, item), cost = item.costs[lv];
  if (cost == null || save.coins < cost) return false;
  save.coins -= cost;
  if (item.tray) save.shop.ranks[item.tray] = lv + 1; else save.shop[item.id] = lv + 1;
  return true;
}

// Runs the goals after a Classic run. Returns the goals newly reached.
export function checkGoals(save, run) {
  const fresh = [];
  for (const g of GOALS) {
    if (save.goals.includes(g.id)) continue;
    if (g.check(run, save)) { save.goals.push(g.id); fresh.push(g); }
  }
  return fresh;
}

// Local calendar day, so the Daily Classic turns over at the player's midnight.
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
