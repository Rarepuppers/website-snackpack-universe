export const ORDERS_VERSION = 1;
export const ORDERS = [
  {
    id: "donut", gold: 3, requires: [], hint: "Join the Cookies beside the first Wedge.", title: "Make a Donut", objective: "Merge snacks to make a Donut in 20 drops.",
    container: "pantry", seed: 183, maxDrops: 20,
    sequence: [3, 2, 2, 1, 1, 0, 0, 2, 1, 0, 3, 1, 2, 0, 2, 1, 2, 1, 0, 3],
  },
  {
    id: "chain", gold: 1, requires: ["donut"], hint: "Aim straight down the middle.", title: "Three-merge chain", objective: "Drop onto the preset pile to build a Chain ×3.",
    container: "pantry", seed: 271, sequence: [0],
    // Cookie, Cracker and Crumb stack on the same axis from the floor up.
    pile: [{ tier: 2, x: 0, y: 0.52 }, { tier: 1, x: 0, y: 1.39 }, { tier: 0, x: 0, y: 2.04 }],
  },
  {
    id: "counters", title: "Two Counters", objective: "Drop on each side to make two Wedges in 4 drops.",
    requires: ["chain"], hint: "Aim at one Cookie, then switch sides.", gold: 2,
    container: "pantry", seed: 398, maxDrops: 4, sequence: [2,2,2,2],
    pile: [{tier:2,x:-2.4,y:0.52},{tier:5,x:0,y:0.625},{tier:8,x:0,y:2.125},{tier:2,x:2.4,y:0.52}],
  },
  {
    id: "lunch", title: "Lunch Pair", objective: "Make a Donut, then a Sandwich in 6 drops.",
    requires: ["chain"], hint: "Build a Donut right next to the waiting one.", gold: 4,
    container: "pantry", seed: 420, maxDrops: 6, sequence: [2,2,3,2,2,3],
    pile: [{tier:3,x:-2.4,y:0.37},{tier:4,x:0,y:0.74},{tier:3,x:1.4,y:0.37}],
  },
  {
    id: "bank", title: "Bank Shot", objective: "Match the corner Crumb in 5 drops. Bank off the wall for gold.",
    requires: ["counters","lunch"], hint: "Graze the right edge of the Cookie to bounce off the wall.", gold: "Wall first",
    container: "toybox", seed: 511, maxDrops: 5, sequence: [0,1,0,2,0],
    pile: [{tier:0,x:2.72,y:0.31},{tier:2,x:1.70,y:0.52}],
  },
  {
    id: "closing", title: "Closing Time", objective: "Chain ×2 and settle both towers below green in 8 drops.",
    requires: ["counters","lunch"], hint: "Drop a Crumb on each tower. Park the Cookie in the middle.", gold: 5,
    container: "toybox", seed: 620, maxDrops: 8, sequence: [0,2,0,0,1,0,1,0],
    pile: [-1.42,1.42].flatMap(x => [
      {tier:8,x,y:0.875},{tier:5,x,y:2.375},{tier:1,x,y:3.35},{tier:0,x,y:4.0},
    ]),
    shelf: 4.2,
  },
];

export function unlocked(order, completed) {
  return !order.requires.length || order.requires.some(id => Number.isSafeInteger(completed[id]?.drops) && completed[id].drops > 0);
}

export function goldEarned(order, drops, banked = false) {
  return order.id === "bank" ? banked : drops <= order.gold;
}

export function orderOutcome(order, game, donutTier) {
  const settled = game.time - Math.max(game.lastDrop, game.lastMerge);
  const state = game.ticket;
  let done;
  switch (order.id) {
    case "donut": done = game.made[donutTier] > 0; break;
    case "chain": done = game.maxChain >= 3; break;
    case "counters": done = state.left && state.right; break;
    case "lunch": done = state.sandwich; break;
    case "bank": done = state.matched; break;
    case "closing": done = game.maxChain >= 2 && settled >= 1.4 && game.belowShelf; break;
    default: throw new Error("Unknown ticket " + order.id);
  }
  if (game.drops && done) return "complete";
  if (game.status === "over") return "overflow";
  if (order.maxDrops && game.drops >= order.maxDrops && settled >= 3) return "limit";
  return null;
}

// These are disposable demonstrations. They never occupy a ticket or score slot.
export const LESSONS = {
  swap: "Trade the Crumb for the Cookie in the preview.",
  spatula: "Lift a snack out. Spatula works up to Pie.",
  levelup: "Grow one snack by one tier. Choose Pie or smaller.",
  rumble: "Shake the tray gently to settle loose snacks.",
  bump: "Choose a side to nudge the pile.",
  quake: "Shake the whole crate. Earn it at Chain ×6 or 4,000 points.",
};

export function lessonFor(tool) {
  if (!Object.hasOwn(LESSONS, tool)) return null;
  return {
    id: tool, tool, title: "Tool practice", objective: LESSONS[tool],
    container: "pantry", seed: 712, sequence: [0,2],
    pile: [{tier:2,x:-2,y:0.52},{tier:5,x:0,y:0.625},{tier:1,x:2,y:0.35},
      {tier:0,x:0.5,y:1.55},{tier:4,x:-1.35,y:2.1}],
  };
}
