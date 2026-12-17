/* Bobber Bay, phase 0 rules. No DOM and no storage, so dev/sim.cjs can play
 * real casts in Node and the file can move into the app unchanged.
 *
 * The water is a vertical slice. x runs left (-) to right (+) across the
 * slice, in metres. d is depth below the surface, in metres, growing down.
 * A cast has three phases:
 *   drop   the hook sinks; the player steers it sideways. Touching a fish
 *          snags it and ends the drop early (it still counts as a catch).
 *   reel   the hook rises on its own; every fish it touches is caught until
 *          the line's catch slots are full.
 *   done   back at the surface.
 * Deterministic: the same seed, upgrades and inputs give the same cast. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BobberBay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STEP = 1 / 60;
  var RULES_VERSION = 1;
  var HALF = 5.6;          // half width of the slice the hook can use
  var HOOK_R = 0.32;

  var BALANCE = {
    drop: 3.6,             // m/s at Hook 0
    dropPerHook: 0.35,
    reel: 5.2,             // m/s
    side: 7.5,             // max sideways hook speed, m/s
    sideAccel: 40,
    headStart: 6,          // metres added by a full-power cast
    perfectBonus: 3,       // extra metres for a perfect cast
    turtleSlow: 0.35, turtleTime: 1.1,
    logSlowTime: 0.35,
    density: 0.95,         // fish per metre of depth
    dropHit: 0.8,          // fish hitboxes shrink on the way down (near misses feel fair)
    rareColour: 0.04,
    bubblePearls: 2
  };

  // Line sets how deep the hook can go; Hook sets catch slots and drop speed.
  var UPGRADES = {
    line: { name: "Line", levels: [18, 26, 34, 42, 50, 60], cost: [220, 480, 840, 1350, 2100], unit: "m" },
    hook: { name: "Hook", levels: [3, 4, 5, 6], cost: [400, 900, 1500], unit: "slots" }
  };

  var SIZES = [
    { id: "bronze", name: "Bronze", w: 55, scale: 0.9, pay: 1 },
    { id: "silver", name: "Silver", w: 30, scale: 1.0, pay: 1.5 },
    { id: "gold", name: "Gold", w: 12, scale: 1.12, pay: 2.5 },
    { id: "crown", name: "Crown", w: 3, scale: 1.3, pay: 5 }
  ];

  var PERSONALITIES = [
    { id: "grumpy", name: "Grumpy", speed: 0.9 },
    { id: "zoomies", name: "Zoomies", speed: 1.6 },
    { id: "sleepy", name: "Sleepy", speed: 0.55 },
    { id: "shy", name: "Shy", speed: 1.0, flee: true },
    { id: "showoff", name: "Show-off", speed: 1.15 },
    { id: "curious", name: "Curious", speed: 0.9, follow: true }
  ];

  var RARITY_PAY = { common: 4, uncommon: 8, rare: 16, legend: 60 };

  // body: [length m, depth ratio, colour, belly, accent, pattern, tail shape]
  var SPECIES = [
    { id: "minnow", name: "Pond Minnow", rarity: "common", min: 0, max: 16, w: 10, len: 0.55, speed: 2.4,
      look: { depth: 0.26, body: "#9fb7c2", belly: "#eef3f0", accent: "#5d7f8f", pattern: "stripe", tail: "fork" },
      note: "Always in a hurry. Usually in a crowd." },
    { id: "perch", name: "Puddle Perch", rarity: "common", min: 2, max: 22, w: 8, len: 0.8, speed: 1.6,
      look: { depth: 0.34, body: "#a9b84a", belly: "#f2e6a6", accent: "#3f5a2c", pattern: "bars", tail: "round" },
      note: "Wears its stripes like a jumper." },
    { id: "carp", name: "Butter Carp", rarity: "common", min: 6, max: 28, w: 8, len: 1.15, speed: 1.1,
      look: { depth: 0.38, body: "#d9a648", belly: "#f6e2a4", accent: "#a8702c", pattern: "scales", tail: "fork" },
      note: "Smells faintly of toast. Nobody knows why." },
    { id: "bream", name: "Sunny Bream", rarity: "uncommon", min: 10, max: 32, w: 5, len: 0.9, speed: 1.4,
      look: { depth: 0.46, body: "#e8b23c", belly: "#fde9a8", accent: "#e0603a", pattern: "spot", tail: "fork" },
      note: "Follows sunbeams down as far as they go." },
    { id: "koi", name: "Lily Koi", rarity: "uncommon", min: 8, max: 34, w: 5, len: 1.2, speed: 1.2,
      look: { depth: 0.3, body: "#f4efe6", belly: "#ffffff", accent: "#e5562f", pattern: "patches", tail: "veil" },
      note: "The pond's pride. Each one's patches are unique." },
    { id: "loach", name: "Bubble Loach", rarity: "common", min: 16, max: 40, w: 7, len: 0.75, speed: 1.0,
      look: { depth: 0.22, body: "#8a6f52", belly: "#d8c4a4", accent: "#4f3b2a", pattern: "spots", tail: "round" },
      note: "Blows one bubble an hour and watches it rise." },
    { id: "pike", name: "Reed Pike", rarity: "uncommon", min: 22, max: 48, w: 5, len: 1.8, speed: 2.0,
      look: { depth: 0.2, body: "#6d8a4a", belly: "#e3e8c4", accent: "#3a5230", pattern: "spots", tail: "fork" },
      note: "Long, quick and very sure of itself." },
    { id: "goldie", name: "Teacup Goldfish", rarity: "rare", min: 4, max: 44, w: 1.2, len: 0.6, speed: 1.3,
      look: { depth: 0.48, body: "#f08a2a", belly: "#ffd28a", accent: "#ffffff", pattern: "plain", tail: "veil" },
      note: "Escaped from a teacup at the café. Not coming back." },
    { id: "catfish", name: "Mossback Catfish", rarity: "rare", min: 34, max: 58, w: 3, len: 1.6, speed: 0.7,
      look: { depth: 0.3, body: "#58604a", belly: "#c9c2a2", accent: "#7fae5a", pattern: "moss", tail: "round", whiskers: true },
      note: "Moss grows on its back. It does not mind." },
    { id: "marigold", name: "Old Marigold", rarity: "legend", min: 52, max: 60, w: 1, len: 2.4, speed: 0.6,
      look: { depth: 0.34, body: "#f2b630", belly: "#fff0b8", accent: "#ffffff", pattern: "patches", tail: "veil", glow: true },
      note: "The oldest koi in the pond. Some say she is the pond." }
  ];
  var BY_ID = {};
  SPECIES.forEach(function (s) { BY_ID[s.id] = s; });

  var WATERS = [
    { id: "lily", name: "Lily Pond", depth: 60, species: SPECIES.map(function (s) { return s.id; }),
      relics: [
        { id: "teacup", name: "Chipped Teacup", d: 24, note: "From the café on the pier. Goldfish not included." },
        { id: "compass", name: "Rusty Compass", d: 40, note: "Points to the bakery, whichever way you hold it." },
        { id: "duck", name: "Brass Bath Duck", d: 56, note: "Nobody remembers losing it. Everybody wants it." }
      ] }
  ];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6d2b79f5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashSeed(s) {
    s = String(s); var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function pick(rng, list, weight) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += weight(list[i]);
    var r = rng() * total;
    for (i = 0; i < list.length; i++) { r -= weight(list[i]); if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function lineDepth(up) { return UPGRADES.line.levels[(up && up.line) || 0]; }
  function slots(up) { return UPGRADES.hook.levels[(up && up.hook) || 0]; }
  function upgradeCost(up, key) {
    var lv = (up && up[key]) || 0, c = UPGRADES[key].cost;
    return lv < c.length ? c[lv] : null;
  }

  function fishValue(f) {
    var sp = BY_ID[f.sp], size = SIZES[f.size];
    return Math.round(RARITY_PAY[sp.rarity] * size.pay * (f.rare ? 3 : 1));
  }

  // A fish living in the slice. Fish exist below the line's reach too, so the
  // player sees what the next Line upgrade opens.
  function makeFish(rng, id, sp, d) {
    var size = SIZES.indexOf(pick(rng, SIZES, function (s) { return s.w; }));
    var pers = Math.floor(rng() * PERSONALITIES.length);
    var len = sp.len * SIZES[size].scale * (0.92 + rng() * 0.16);
    return {
      id: id, sp: sp.id, d: d, x: (rng() * 2 - 1) * (HALF - 0.3), dir: rng() < 0.5 ? -1 : 1,
      speed: sp.speed * PERSONALITIES[pers].speed * (0.75 + rng() * 0.5),
      len: len, h: len * sp.look.depth, size: size, pers: pers, rare: rng() < BALANCE.rareColour,
      caught: false, snag: false, wob: rng() * 6.28
    };
  }

  function createCast(o) {
    o = o || {};
    var water = WATERS[0];
    var rng = mulberry32(hashSeed(o.seed == null ? 1 : o.seed));
    var up = o.upgrades || { line: 0, hook: 0 };
    var found = o.relics || {};
    var g = {
      v: RULES_VERSION, water: water, up: up, rng: rng, t: 0, phase: "drop",
      limit: lineDepth(up), slots: slots(up), hook: { x: 0, d: 0, vx: 0 },
      slowT: 0, fish: [], hazards: [], bubbles: [], relic: null,
      caught: [], pearls: 0, events: [], deepest: 0, tick: 0
    };
    // Power: 0..1 from the cast meter. Perfect casts land deeper.
    var power = clamp(o.power == null ? 0.7 : o.power, 0, 1);
    g.perfect = power >= 0.88 && power <= 0.97;
    g.hook.d = Math.min(g.limit - 4, 1 + power * BALANCE.headStart + (g.perfect ? BALANCE.perfectBonus : 0));
    g.hook.x = clamp(o.x || 0, -HALF, HALF);
    g.start = g.hook.d;

    var pool = water.species.map(function (id) { return BY_ID[id]; });
    var id = 0;
    for (var d = 2.5; d < water.depth - 0.8; d += 1 / BALANCE.density * (0.6 + rng() * 0.8)) {
      var here = pool.filter(function (s) { return d >= s.min && d <= s.max; });
      if (!here.length) continue;
      var sp = pick(rng, here, function (s) { return s.w; });
      var lead = makeFish(rng, id++, sp, d);
      g.fish.push(lead);
      // Minnows come in little schools that swim together.
      if (sp.id === "minnow" && rng() < 0.6) {
        for (var k = 0; k < 2; k++) {
          var m = makeFish(rng, id++, sp, d + (rng() - 0.5) * 0.8);
          m.x = clamp(lead.x + (k ? 0.9 : -0.9) + (rng() - 0.5) * 0.4, -HALF, HALF);
          m.dir = lead.dir; m.speed = lead.speed;
          g.fish.push(m);
        }
      }
    }
    // Hazards: floating logs block near the top, turtles slow the hook.
    for (var i = 0; i < 3; i++) {
      var ld = 4 + i * 7 + rng() * 4;
      g.hazards.push({ kind: "log", d: ld, x: (rng() * 2 - 1) * 3.4, w: 2.4 + rng() * 1.2, h: 0.5 });
    }
    for (i = 0; i < 4; i++) {
      g.hazards.push({ kind: "turtle", d: 10 + i * 11 + rng() * 6, x: (rng() * 2 - 1) * 4, r: 0.75, dir: rng() < 0.5 ? -1 : 1, speed: 0.6 + rng() * 0.5, hitT: 0 });
    }
    for (i = 0; i < 14; i++) g.bubbles.push({ d: 3 + rng() * (water.depth - 6), x: (rng() * 2 - 1) * (HALF - 0.4), got: false });
    // One unfound relic waits at its depth on most casts.
    var missing = water.relics.filter(function (r) { return !found[r.id]; });
    if (missing.length && rng() < 0.55) {
      var rel = missing[Math.floor(rng() * missing.length)];
      g.relic = { id: rel.id, d: rel.d + (rng() - 0.5) * 2, x: (rng() * 2 - 1) * 4, got: false };
    }
    return g;
  }

  function hitsFish(g, f) {
    var dx = f.x - g.hook.x, dd = f.d - g.hook.d, k = g.phase === "drop" ? BALANCE.dropHit : 1;
    var a = f.len * 0.5 * k + HOOK_R, b = f.h * 0.5 * k + HOOK_R;
    return (dx * dx) / (a * a) + (dd * dd) / (b * b) < 1;
  }

  function moveFish(g, f, dt) {
    var p = PERSONALITIES[f.pers], dx = g.hook.x - f.x, near = Math.abs(f.d - g.hook.d) < 1.6 && Math.abs(dx) < 2.6;
    if (p.flee && near && g.phase !== "done") f.dir = dx > 0 ? -1 : 1;
    if (p.follow && near && g.phase === "reel" && Math.abs(dx) > 0.4) f.dir = dx > 0 ? 1 : -1;
    f.x += f.dir * f.speed * dt * (p.flee && near ? 1.8 : 1);
    var lim = HALF + 0.2 - f.len * 0.5;
    if (f.x > lim) { f.x = lim; f.dir = -1; } else if (f.x < -lim) { f.x = -lim; f.dir = 1; }
    f.wob += dt * (2 + f.speed);
  }

  function catchFish(g, f, snag) {
    f.caught = true; f.snag = !!snag;
    g.caught.push(f);
    g.events.push({ t: g.t, type: snag ? "snag" : "catch", id: f.id, sp: f.sp, rare: f.rare, size: f.size });
  }

  // input: { x: target hook x in metres }   (null = hold position)
  function step(g, input) {
    if (g.phase === "done") return g;
    var dt = STEP, B = BALANCE, h = g.hook;
    g.t += dt; g.tick++;
    var tx = input && input.x != null ? clamp(input.x, -HALF, HALF) : h.x;
    // Sideways: a critically damped chase of the finger, capped in speed.
    var want = clamp((tx - h.x) * 9, -B.side, B.side);
    h.vx += clamp(want - h.vx, -B.sideAccel * dt, B.sideAccel * dt);
    h.x = clamp(h.x + h.vx * dt, -HALF, HALF);
    var slow = g.slowT > 0 ? B.turtleSlow : 1;
    g.slowT = Math.max(0, g.slowT - dt);

    var i, f;
    for (i = 0; i < g.fish.length; i++) { f = g.fish[i]; if (!f.caught) moveFish(g, f, dt); }
    for (i = 0; i < g.hazards.length; i++) {
      var z = g.hazards[i];
      if (z.kind === "turtle") {
        z.x += z.dir * z.speed * dt; if (Math.abs(z.x) > HALF - 0.6) z.dir = -z.dir;
        z.hitT = Math.max(0, z.hitT - dt);
      }
    }

    if (g.phase === "drop") {
      h.d += (B.drop + B.dropPerHook * (g.up.hook || 0)) * slow * dt;
      if (h.d >= g.limit) { h.d = g.limit; g.phase = "reel"; g.events.push({ t: g.t, type: "bottom" }); }
    } else {
      h.d -= B.reel * slow * dt;
    }
    g.deepest = Math.max(g.deepest, h.d);

    // Hazards act in both directions.
    for (i = 0; i < g.hazards.length; i++) {
      z = g.hazards[i];
      if (z.kind === "log") {
        if (Math.abs(h.d - z.d) < z.h * 0.5 + HOOK_R && Math.abs(h.x - z.x) < z.w * 0.5 + HOOK_R) {
          // Slide off the nearer end, and lose a little time.
          var edge = h.x < z.x ? z.x - z.w * 0.5 - HOOK_R - 0.02 : z.x + z.w * 0.5 + HOOK_R + 0.02;
          if (Math.abs(edge) > HALF) edge = h.x < z.x ? z.x + z.w * 0.5 + HOOK_R + 0.02 : z.x - z.w * 0.5 - HOOK_R - 0.02;
          h.x = clamp(edge, -HALF, HALF); h.vx = 0;
          if (g.slowT < B.logSlowTime) { g.slowT = B.logSlowTime; g.events.push({ t: g.t, type: "log" }); }
        }
      } else if (z.hitT <= 0) {
        var ddx = h.x - z.x, ddd = h.d - z.d;
        if (ddx * ddx + ddd * ddd < (z.r + HOOK_R) * (z.r + HOOK_R)) {
          g.slowT = B.turtleTime; z.hitT = 1.5; z.dir = ddx > 0 ? -1 : 1;
          g.events.push({ t: g.t, type: "turtle" });
        }
      }
    }
    for (i = 0; i < g.bubbles.length; i++) {
      var bb = g.bubbles[i];
      if (!bb.got && Math.abs(bb.d - h.d) < 0.5 && Math.abs(bb.x - h.x) < 0.5) {
        bb.got = true; g.pearls += B.bubblePearls; g.events.push({ t: g.t, type: "bubble" });
      }
    }
    if (g.relic && !g.relic.got && Math.abs(g.relic.d - h.d) < 0.6 && Math.abs(g.relic.x - h.x) < 0.6) {
      g.relic.got = true; g.events.push({ t: g.t, type: "relic", id: g.relic.id });
    }

    for (i = 0; i < g.fish.length; i++) {
      f = g.fish[i];
      if (f.caught || !hitsFish(g, f)) continue;
      if (g.phase === "drop") { catchFish(g, f, true); g.phase = "reel"; break; }
      if (g.caught.length < g.slots) catchFish(g, f, false);
    }
    // Caught fish trail under the hook.
    for (i = 0; i < g.caught.length; i++) {
      f = g.caught[i];
      f.x += (h.x - f.x) * Math.min(1, dt * 10); f.d += (h.d + 0.35 + i * 0.25 - f.d) * Math.min(1, dt * 10);
    }
    if (g.phase === "reel" && h.d <= 0) { h.d = 0; g.phase = "done"; g.events.push({ t: g.t, type: "surface" }); }
    return g;
  }

  // Pearls the cast earns if every catch is released.
  function castValue(g) {
    var v = g.pearls;
    g.caught.forEach(function (f) { v += fishValue(f); });
    return v;
  }

  /* The bot used by dev/sim.cjs and the demo autoplay. skill 1 = careful,
   * reads 1.2 s ahead; lower skill reads less, reacts late and aims loosely. */
  function botInput(g, o) {
    o = o || {};
    var skill = o.skill == null ? 1 : o.skill, h = g.hook, B = BALANCE;
    var rng = o.rng || Math.random;
    if (g.phase === "drop") {
      var speed = B.drop + B.dropPerHook * (g.up.hook || 0);
      var look = 0.4 + 0.9 * skill, best = h.x, bestScore = -1e9;
      for (var cx = -HALF; cx <= HALF + 1e-6; cx += 0.5) {
        var tHit = look, x = h.x, d = h.d;
        for (var t = 0; t < look; t += 0.05) {
          x += clamp(cx - x, -B.side * 0.05, B.side * 0.05); d += speed * 0.05;
          for (var i = 0; i < g.fish.length; i++) {
            var f = g.fish[i]; if (f.caught || Math.abs(f.d - d) > 1.4) continue;
            var fx = f.x + f.dir * f.speed * t;
            var dx = fx - x, dd = f.d - d, a = f.len * 0.5 + HOOK_R + 0.15, b = f.h * 0.5 + HOOK_R + 0.1;
            if ((dx * dx) / (a * a) + (dd * dd) / (b * b) < 1) { tHit = Math.min(tHit, t); break; }
          }
          if (tHit < look) break;
        }
        var score = tHit * 10 - Math.abs(cx - h.x) * 0.15 - Math.abs(cx) * 0.05;
        if (score > bestScore) { bestScore = score; best = cx; }
      }
      return { x: best + (1 - skill) * (rng() - 0.5) * 2.4 };
    }
    if (g.phase === "reel") {
      if (g.caught.length >= g.slots) return { x: h.x };
      var target = null, tv = -1;
      for (var j = 0; j < g.fish.length; j++) {
        var q = g.fish[j]; if (q.caught || q.d > h.d || h.d - q.d > 6) continue;
        var tt = (h.d - q.d) / B.reel, qx = q.x + q.dir * q.speed * tt;
        if (Math.abs(qx - h.x) > B.side * 0.7 * tt + 0.5) continue;
        var val = fishValue(q) + (o.want && o.want[q.sp] ? 40 : 0);
        if (val > tv) { tv = val; target = qx; }
      }
      if (target == null) return { x: h.x };
      return { x: target + (1 - skill) * (rng() - 0.5) * 2.2 };
    }
    return null;
  }

  return {
    STEP: STEP, RULES_VERSION: RULES_VERSION, HALF: HALF, HOOK_R: HOOK_R,
    BALANCE: BALANCE, UPGRADES: UPGRADES, SIZES: SIZES, PERSONALITIES: PERSONALITIES,
    SPECIES: SPECIES, BY_ID: BY_ID, WATERS: WATERS, RARITY_PAY: RARITY_PAY,
    createCast: createCast, step: step, botInput: botInput, fishValue: fishValue,
    castValue: castValue, lineDepth: lineDepth, slots: slots, upgradeCost: upgradeCost,
    hashSeed: hashSeed, mulberry32: mulberry32
  };
});
