export const ORDERS_VERSION = 1;
export const ORDERS = [
  {
    id: "donut", title: "Make a Donut", objective: "Merge snacks to make a Donut in 20 drops.",
    container: "pantry", seed: 183, maxDrops: 20,
    sequence: [3, 2, 2, 1, 1, 0, 0, 2, 1, 0, 3, 1, 2, 0, 2, 1, 2, 1, 0, 3],
  },
  {
    id: "chain", title: "Three-merge chain", objective: "Drop onto the preset pile to build a Chain ×3.",
    container: "pantry", seed: 271, sequence: [0],
    // Cookie, Cracker and Crumb stack on the same axis from the floor up.
    pile: [{ tier: 2, x: 0, y: 0.52 }, { tier: 1, x: 0, y: 1.39 }, { tier: 0, x: 0, y: 2.04 }],
  },
];

export function orderOutcome(order, game, donutTier) {
  if (order.id === "donut" ? game.made[donutTier] > 0 : game.drops > 0 && game.maxChain >= 3) {
    return "complete";
  }
  if (game.status === "over") return "overflow";
  // Leave time for the final snack to land and its merges to resolve.
  if (order.maxDrops && game.drops >= order.maxDrops &&
      game.time - Math.max(game.lastDrop, game.lastMerge) >= 3) return "limit";
  return null;
}
