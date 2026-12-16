const TICKS = 60;
const RAMP = 30 * TICKS;
const FLOOR = 2 * TICKS;
const VARIANTS = ["survival", "basket", "cyclone"];
export const SURVIVAL_VERSION = 1;

export function createSurvival(SD, { seed, start = 5, variant = "survival", stash } = {}) {
  if (!VARIANTS.includes(variant) || ![4, 5, 7].includes(start)) throw new Error("Unknown Rush build");
  if (stash && (stash.version !== SURVIVAL_VERSION || stash.variant !== variant ||
      stash.start !== start || stash.game?.rules !== SD.RULES_VERSION)) throw new Error("Incompatible Rush save");
  const game = SD.createGame({ seed, container: "pantry", survivalPrototype: true, restore: stash?.game });
  const port = game.survivalPrototype;
  const tools = SD.rng(SD.hash("survival-basket-" + seed));
  if (stash) tools.set(stash.toolSeed);
  const state = stash ? structuredClone(stash.state) : {
    elapsed: 0, left: start * TICKS, interval: start * TICKS, fastest: start * TICKS, aim: 0,
    manual: 0, auto: 0, swap: 1, swapEarned: false, charge: variant === "survival" ? 0 : 1,
    action: null, pending: null,
  };
  if (state.action?.type === "cyclone") port.lid(true);
  let paused = false;
  function reset() {
    state.interval = Math.max(FLOOR, start * TICKS - Math.floor(state.elapsed / RAMP) * 30);
    state.fastest = Math.min(state.fastest, state.interval);
    state.left = state.interval;
  }
  function preview(cluster = 2) {
    const peek = SD.rng(tools.get());
    return [cluster - 1, cluster, cluster + 1].map(lane => ({ lane, tier: 1 + Math.floor(peek() * 3) }));
  }
  function armBasket(cluster) {
    if (variant !== "basket" || ![1, 2, 3].includes(cluster) || !state.charge || state.action || paused) return false;
    state.pending = preview(cluster);
    return true;
  }
  function confirmBasket() {
    if (!state.pending || !state.charge || state.action || paused) return false;
    state.action = { type: "basket", slots: state.pending, index: 0, next: state.elapsed, due: null, spent: false };
    state.pending = null;
    return true;
  }
  function cyclone() {
    if (variant !== "cyclone" || !state.charge || state.action || paused || !port.dangerous() || !port.lid(false)) return false;
    state.charge--;
    state.action = { type: "cyclone", started: state.elapsed };
    port.pulse();
    return true;
  }
  function runAction() {
    const action = state.action;
    if (action.type === "cyclone") {
      const elapsed = state.elapsed - action.started;
      if (elapsed >= 60 && (elapsed >= 90 || !port.moving()) && port.safeToOpen()) {
        port.openLid();
        state.action = null;
        game.guard = 0;
      } else game.guard = elapsed >= 90 ? 0 : 2;
      return;
    }
    if (state.elapsed < action.next) return;
    if (port.spawn(action.slots[action.index])) {
      if (!action.spent) {
        state.charge--;
        action.spent = true;
        for (let i = 0; i < 3; i++) tools();
        game.dropMerges = 0;
      }
      action.index++;
    } else {
      action.due ??= state.elapsed + 15;
      if (state.elapsed < action.due) return;
      if (!action.spent) {
        state.action = null;
        return;
      }
      action.index++;
    }
    action.due = null;
    action.next = state.elapsed + 12;
    if (action.index >= action.slots.length) state.action = null;
  }
  function step({ aim, manual = false, swap = false } = {}) {
    if (paused || game.status !== "playing") return;
    if (Number.isFinite(aim)) state.aim = game.clampAim(aim, game.current);
    state.aim = game.clampAim(state.aim, game.current);
    state.elapsed++;
    if (state.action) {
      runAction();
      game.step();
    } else {
      if (swap && state.swap && game.canDrop()) {
        [game.current, game.next] = [game.next, game.current];
        state.swap--;
      }
      state.left = Math.max(0, state.left - 1);
      const before = game.drops;
      game.step({ aim: state.aim, drop: manual || state.left === 0 ? state.aim : null });
      if (game.drops > before) {
        state[manual ? "manual" : "auto"]++;
        reset();
      }
    }
    if (!state.swapEarned && game.maxChain >= 6) {
      state.swap = Math.max(1, state.swap);
      state.swapEarned = true;
    }
  }
  return { game, state, step, preview, armBasket, confirmBasket, cyclone,
    cancelBasket() { state.pending = null; },
    get pendingBasket() { return state.pending; },
    setPaused(value) { paused = value; },
    snapshot() {
      const gameSave = game.snapshot();
      return { version: SURVIVAL_VERSION, variant, start, seed, toolSeed: tools.get(),
        state: structuredClone(state), game: gameSave };
    },
  };
}
