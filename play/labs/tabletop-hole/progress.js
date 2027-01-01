// What a player has earned. Pure functions over the save, so tests can run
// them without a browser.
export const GOAL = 1, PAR = 2, GOLD = 4, ALL = 7;

export const starCount = bits => (bits & GOAL ? 1 : 0) + (bits & PAR ? 1 : 0) + (bits & GOLD ? 1 : 0);

// Saves used to hold only a star count, and the old rules allowed one way to
// reach each: the goal, then par, then the Golden Croissant. The count is
// still written, so an older version of the game can read this save.
export function migrateStars(save) {
  save.earned ??= {};
  save.times ??= {};
  for (const [id, count] of Object.entries(save.stars)) {
    const bits = save.earned[id] || 0;
    save.earned[id] = starCount(bits) < count ? bits | [0, GOAL, GOAL | PAR, ALL][Math.min(3,count)] : bits;
    save.stars[id] = Math.max(count,starCount(save.earned[id]));
  }
  for (const [id, bits] of Object.entries(save.earned)) save.stars[id] = Math.max(save.stars[id] || 0,starCount(bits));
  return save;
}

// Keep whatever a run has won so far. `time` is null when it should not count.
export function bankRun(save, id, bits, time) {
  save.earned[id] = (save.earned[id] || 0) | bits;
  save.stars[id] = Math.max(save.stars[id] || 0,starCount(save.earned[id]));
  if (time != null) save.times[id] = Math.min(save.times[id] ?? Infinity,time);
}

export const hasPlate = (save, id) => save.earned[id] === ALL && save.zen[id] === true;

// 36 stars, 12 Zen clears and one gold Blitz medal.
export function worldPercent(save, levels, blitzGold) {
  const done = levels.reduce((sum, { id }) => sum + starCount(save.earned[id] || 0) + (save.zen[id] ? 1 : 0),0);
  return Math.floor((done + (blitzGold ? 1 : 0)) / (levels.length * 4 + 1) * 100);
}

// The table the Continue button opens: the next new one, then the one with
// most stars still to win. -1 when there is nothing left.
export function continueIndex(save, levels, open) {
  const fresh = levels.findIndex((level, i) => open(i) && !(save.stars[level.id] >= 1));
  if (fresh >= 0) return fresh;
  let best = -1, fewest = 3;
  levels.forEach((level, i) => {
    const won = starCount(save.earned[level.id] || 0);
    if (open(i) && won < fewest) { best = i; fewest = won; }
  });
  return best;
}

// Clearing the free finale opens the first Honey Harbour table to everyone.
export const TASTER = { world: "harbour", id: "harbour-honey", after: "town-3" };
export const tasterOpen = save => save.stars[TASTER.after] >= 1;

export const EXTRA_TIME = 30, LOSSES_FOR_HELP = 3;

// A plate needs a Zen clear as well as all three campaign stars.
export function replayGoal(save, level, allowZen = true) {
  const bits = save.earned[level.id] || 0;
  if (!(bits & GOAL)) return null;
  const gap = save.times[level.id] - level.par;
  if (!(bits & GOLD) && (bits & PAR || !(gap <= 3))) return { label:"Find the Golden Croissant" };
  if (!(bits & PAR)) {
    const shown = gap > 0 ? Number(save.times[level.id].toFixed(1)) - level.par : 0;
    const hint = shown > 0 ? " · " + shown.toFixed(1) + " s to go" : gap > 0 ? " · Just missed" : "";
    return { label:"Beat " + level.par + " s" + hint };
  }
  if (allowZen && !save.zen[level.id]) return { label:"Zen for the gold plate", mode:"zen" };
  return null;
}

export function nextAction(save, levels, open, blitzGold) {
  const index = continueIndex(save,levels,open);
  if (index >= 0) {
    const level = levels[index];
    return { index, ...replayGoal(save,level), detail:(index + 1) + " · " + level.name };
  }
  if (!levels.length || !levels.every((l,i) => open(i) && save.earned[l.id] === ALL)) return null;
  const zen = levels.findIndex(l => !save.zen[l.id]);
  if (zen >= 0) return { index:zen, ...replayGoal(save,levels[zen]), detail:levels[zen].name };
  return { index:"blitz", label:blitzGold ? "World mastered" : "Win Blitz gold" };
}

export const RECIPES = {
  "bakery-first-order":"Strawberry Shortcake",
  "harbour-honey-tea":"Harbour Tea Service",
  "ridge-popcorn-order":"Lime Popcorn"
};

export function recipeCards(save,levels) {
  return levels.filter(l => Object.hasOwn(RECIPES,l.id)).map(level => ({
    level, name:RECIPES[level.id], earned:Boolean(save.earned[level.id] & GOAL)
  }));
}

export function routeBest(save,level) {
  const best = level.tray ? save.tray?.best : save.remixes?.[level.id];
  return Number.isFinite(best) && best > 0 ? best : null;
}

export function bankRoute(save,level,time,tipped) {
  if (!level.parent || !Number.isFinite(time) || time <= 0) return;
  const best = Math.min(time,routeBest(save,level) ?? Infinity);
  if (level.tray) save.tray = {best, routes:(save.tray?.routes || 0) | (tipped ? 1 : 2)};
  else {
    save.remixes ??= {};
    save.remixes[level.id] = best;
  }
}

// Compare displayed tenths so a rounding tie never says "0.0 s faster".
export function routePace(previous, time) {
  if (!previous) return "First clear";
  const gap = Math.round((Number(time.toFixed(1)) - Number(previous.toFixed(1))) * 10);
  if (gap === 0) return "Matched best pace";
  return gap < 0 ? "Best by " + (-gap / 10).toFixed(1) + " s"
    : "Beat " + previous.toFixed(1) + " s · " + (gap / 10).toFixed(1) + " s to go";
}

// Use the existing HUD title row so the order list stays readable on short phones.
export function honeyCue(level,goal) {
  const done = goal.spills || 0;
  if (done < level.clearHoney && Object.entries(level.order).every(([k,n]) => goal.collected[k] >= n))
    return "Clear the honey · " + done + "/" + level.clearHoney;
  return level.name + " · Honey " + done + "/" + level.clearHoney;
}

export function stackCue(game) {
  const {goal,level,props} = game;
  const count = (goal.progress - (goal.usedChilli ? 1 : 0)) + "/" + (goal.total - (level.useChilli ? 1 : 0));
  const crates = count + (level.world ? " stack crates" : " stack cookies");
  if (game.manualClear && props.some(p => p.stacked)) return "Bump the remaining stack";
  if (level.useChilli && !goal.usedChilli) return "Swallow a chilli";
  if (props.some(p => p.stacked && p.stage <= game.stage) && !game.link?.due &&
      props.some(p => p.alive && !p.hidden && !p.spent && p.stage <= game.stage && p.type === "soda"))
    return goal.toppled ? "Pop the other soda · " + crates : "Swallow the soda";
  return crates;
}
