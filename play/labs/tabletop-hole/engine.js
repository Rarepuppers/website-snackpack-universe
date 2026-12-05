/* Tabletop Hole: Eat It All, phase 0 rules and physics. No DOM and no storage,
 * so dev/sim.js can play real levels in Node and the file can move to the app.
 * Physics: Planck.js (Box2D), vendored in vendor/, used top-down on the table
 * plane with no gravity. x runs left to right, y runs from the far end of the
 * table (negative, top of the screen) to the near end (positive). Units are
 * roughly 10 cm and seconds.
 * The hole has no body. It pulls props that fit (prop.minRadius <= hole
 * radius); once a prop is mostly over the hole it leaves the physics world and
 * render3d.js plays its fall. Props that do not fit ignore the hole.
 * Deterministic: the same seed, level and inputs always give the same game. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./vendor/planck-1.5.1.min.js"));
  else root.TabletopHole = factory(root.planck);
})(typeof self !== "undefined" ? self : this, function (planck) {
  "use strict";

  var STEP = 1 / 60;
  // Bump whenever a change alters how a level plays out. Saves carry it.
  var RULES_VERSION = 1;

  var BALANCE = {
    r0: 0.25,          // starting hole radius
    tierGrow: 1.2,     // each size-up multiplies the radius by this
    tiers: 15,
    growth: 40,        // mass for tier n = growth * (r_n^growPow - r0^growPow)
    growPow: 1.6,
    growEase: 6,       // how fast the radius eases to the new tier (per second)
    speed: 2.0,        // world units per second at full stick...
    speedPerR: 1.5,    // ...plus this much per unit of radius
    reach: 0.35,       // pull reaches this fraction of the radius beyond the rim
    reachAbs: 0.12,
    pull: 26,          // pull acceleration at the rim
    inPull: 40,        // pull acceleration once over the hole
    swallowDepth: 0.4, // swallowed once the centre is this many minRadii inside the rim
    damping: 5,        // table friction
    frenzyCount: 8, frenzyWindow: 2.5, frenzyTime: 4, frenzyMax: 6, frenzyExtend: 0.25, frenzyPull: 1.35,
    sodaRadius: 2.4, sodaPush: 7
  };

  // Every prop the prototype knows. Sizes are full widths (box w x h) or radii
  // (circle r); `height` is only for drawing. `minRadius` is the hole radius a
  // prop needs; `mass` is what it adds when swallowed (footprint area x value).
  var PROPS = {
    // Bakery counter, smallest to biggest.
    crumb:      { name: "Crumb", shape: "circle", r: 0.06, height: 0.04 },
    sprinkle:   { name: "Sprinkle", shape: "box", w: 0.16, h: 0.05, height: 0.04 },
    chip:       { name: "Chocolate chip", shape: "circle", r: 0.07, height: 0.07 },
    blueberry:  { name: "Blueberry", shape: "circle", r: 0.08, height: 0.14 },
    sugar:      { name: "Sugar cube", shape: "box", w: 0.15, h: 0.15, height: 0.15 },
    raspberry:  { name: "Raspberry", shape: "circle", r: 0.1, height: 0.16 },
    strawberry: { name: "Strawberry", shape: "circle", r: 0.14, height: 0.22 },
    egg:        { name: "Egg", shape: "circle", r: 0.19, height: 0.26 },
    macaron:    { name: "Macaron", shape: "circle", r: 0.21, height: 0.17 },
    cookie:     { name: "Cookie", shape: "circle", r: 0.28, height: 0.07 },
    cupcake:    { name: "Cupcake", shape: "circle", r: 0.27, height: 0.42 },
    soda:       { name: "Soda can", shape: "circle", r: 0.3, height: 0.55, special: "soda" },
    scone:      { name: "Scone", shape: "circle", r: 0.31, height: 0.24 },
    donut:      { name: "Donut", shape: "circle", r: 0.35, height: 0.14 },
    muffin:     { name: "Muffin", shape: "circle", r: 0.36, height: 0.42 },
    croissant:  { name: "Croissant", shape: "box", w: 0.78, h: 0.38, height: 0.22 },
    golden:     { name: "Golden Croissant", shape: "box", w: 0.78, h: 0.38, height: 0.22, value: 3, special: "golden" },
    jam:        { name: "Jam jar", shape: "circle", r: 0.38, height: 0.55 },
    cream:      { name: "Cream jug", shape: "circle", r: 0.42, height: 0.6 },
    mug:        { name: "Mug", shape: "circle", r: 0.45, height: 0.52 },
    butter:     { name: "Butter dish", shape: "box", w: 1.0, h: 0.6, height: 0.3 },
    teapot:     { name: "Teapot", shape: "circle", r: 0.62, height: 0.75 },
    loaf:       { name: "Loaf", shape: "box", w: 1.4, h: 0.75, height: 0.6 },
    cake:       { name: "Cake", shape: "circle", r: 0.78, height: 0.62 },
    bowl:       { name: "Mixing bowl", shape: "circle", r: 0.86, height: 0.55 },
    pin:        { name: "Rolling pin", shape: "box", w: 2.0, h: 0.26, height: 0.26 },
    toaster:    { name: "Toaster", shape: "box", w: 1.9, h: 1.2, height: 1.3 },
    // Bakery Hills town model (level 3 finale), in the same units.
    flowers:    { name: "Flower pot", shape: "circle", r: 0.4, height: 0.6, town: true },
    barrel:     { name: "Barrel", shape: "circle", r: 0.46, height: 0.8, town: true },
    crate:      { name: "Crate", shape: "box", w: 0.9, h: 0.9, height: 0.9, town: true },
    lamp:       { name: "Lamp post", shape: "circle", r: 0.3, height: 2.6, value: 4, town: true },
    hay:        { name: "Hay bale", shape: "box", w: 1.3, h: 0.85, height: 0.85, town: true },
    bench:      { name: "Bench", shape: "box", w: 1.8, h: 0.55, height: 0.7, town: true },
    bush:       { name: "Bush", shape: "circle", r: 0.9, height: 1.1, town: true },
    fence:      { name: "Fence", shape: "box", w: 2.4, h: 0.25, height: 0.8, value: 2, town: true },
    oak:        { name: "Oak tree", shape: "circle", r: 1.25, height: 3.2, town: true },
    cottage:    { name: "Cottage", shape: "box", w: 3.2, h: 2.5, height: 3.0, town: true },
    windmill:   { name: "Windmill", shape: "circle", r: 1.8, height: 6, town: true },
    figurine_corgi: { name: "Corgi-on-the-Cob figurine", shape: "box", w: .72, h: .66, height: 1.2, town: true },
    figurine_barkbq: { name: "Bark-B-Q figurine", shape: "box", w: .72, h: .66, height: 1.2, town: true },
    figurine_waffle: { name: "Belgian Waffle figurine", shape: "box", w: .72, h: .66, height: 1.2, town: true },
    figurine_booklava: { name: "Booklava figurine", shape: "box", w: .72, h: .66, height: 1.2, town: true },
    tuktuk:     { name: "Mabel's tuk-tuk", shape: "box", w: 4.4, h: 2.3, height: 2.4, town: true, special: "finale" }
  };
  Object.keys(PROPS).forEach(function (id) {
    var p = PROPS[id];
    p.id = id;
    p.minRadius = p.shape === "circle" ? p.r * 0.95 : Math.max(p.w, p.h) * 0.5 * 0.92;
    p.reachR = p.shape === "circle" ? p.r : Math.hypot(p.w, p.h) / 2; // bounding circle
    p.area = p.shape === "circle" ? Math.PI * p.r * p.r : p.w * p.h;
    p.mass = p.area * (p.value || 1);
  });

  // Hole radius for each size tier and the mass that reaches it.
  function tierRadius(n) { return BALANCE.r0 * Math.pow(BALANCE.tierGrow, n); }
  function tierMass(n) { return BALANCE.growth * (Math.pow(tierRadius(n), BALANCE.growPow) - Math.pow(BALANCE.r0, BALANCE.growPow)); }

  // Levels. pieces = hand-placed [prop, x, y, angle]; groups = seeded clusters
  // [prop, count, x, y, spread] (a plate of berries); fill = [prop, count]
  // seeded anywhere free. target = mass for 1 star; par = seconds to reach it
  // for 2 stars; the third star also needs the Golden Croissant.
  var TOWN_BAKERY = { x: 0, y: 1.5, scale: .22 };
  var LEVELS = [
    {
      id: "counter-1", name: "Breakfast Rush", host: "Mabel Crumb",
      line: "Clear my counter before the Breakfast Rush!",
      time: 60, par: 25, target: 11, seed: 101,
      table: { w: 7, h: 11 }, start: { x: 0, y: 3.6 },
      pieces: [["mug", -2.3, -4.1, 0], ["mug", 2.2, -1.0, 0], ["mug", -2.0, 2.0, 0], ["butter", 1.9, -4.4, 0.2],
        ["jam", -0.4, -4.6, 0], ["jam", 2.6, 2.6, 0], ["soda", 0.3, -1.6, 0], ["soda", -2.5, -0.4, 0], ["golden", 3.0, -5.1, 0.4],
        ["cream", -2.9, -2.6, 0]],
      groups: [["crumb", 60, 0, 3.0, 1.2], ["blueberry", 18, -1.4, -2.2, 0.5], ["raspberry", 14, 1.1, 0.6, 0.45],
        ["sprinkle", 30, 1.6, 3.8, 0.6], ["chip", 24, -2.0, 3.6, 0.55], ["sugar", 16, 1.9, -2.9, 0.45],
        ["strawberry", 10, -2.4, -1.4, 0.5], ["crumb", 30, 0.4, -3.3, 0.9]],
      fill: [["crumb", 40], ["cookie", 8], ["macaron", 8], ["egg", 5], ["cupcake", 5], ["donut", 4], ["croissant", 3], ["scone", 4], ["muffin", 4]]
    },
    {
      id: "counter-2", name: "The Wedding Bake", host: "Mabel Crumb",
      line: "The wedding cake is done. Now tidy everything else away!",
      time: 90, par: 42, target: 24, seed: 202,
      table: { w: 9, h: 14 }, start: { x: 0, y: 5.2 },
      pieces: [["toaster", -2.8, -5.6, 0.15], ["cake", 2.6, -2.2, 0], ["teapot", -2.6, -1.0, 0], ["bowl", 2.7, -5.6, 0],
        ["pin", 0.2, -3.6, 0.1], ["loaf", -2.5, 2.4, 0.4], ["loaf", 2.6, 1.8, -0.3], ["mug", -0.8, -5.9, 0], ["mug", 0.9, 0.2, 0],
        ["mug", -3.6, 4.2, 0], ["mug", 3.6, 4.6, 0], ["butter", 0.4, -1.8, 0.1], ["soda", -1.2, -0.2, 0], ["soda", 1.6, -4.4, 0],
        ["soda", -0.2, 2.4, 0], ["golden", -3.9, -6.6, 0.3], ["cream", 3.7, -0.6, 0], ["jam", -3.8, 0.6, 0]],
      groups: [["crumb", 70, 0, 4.4, 1.4], ["blueberry", 20, -1.6, 0.9, 0.55], ["raspberry", 16, 1.6, -0.9, 0.5],
        ["sprinkle", 34, 2.0, 5.2, 0.7], ["chip", 26, -2.2, 5.4, 0.6], ["sugar", 18, 2.2, 3.4, 0.5],
        ["strawberry", 14, 0.8, -5.6, 0.6], ["macaron", 10, -1.3, -3.0, 0.6], ["cookie", 8, 1.9, -6.2, 0.7]],
      fill: [["crumb", 40], ["egg", 6], ["cupcake", 8], ["donut", 6], ["croissant", 5], ["scone", 5], ["muffin", 6], ["jam", 3], ["cream", 2]]
    },
    {
      id: "town-3", name: "Bakery Hills in Miniature", host: "Mabel Crumb",
      line: "Eat my counter. Then, well... the rest of Bakery Hills.",
      time: 130, par: 75, target: 120, seed: 303,
      table: { w: 8, h: 12 }, start: { x: 0, y: 4.2 },
      // Stage 2: the counter's lip lifts and the camera pulls back to show the
      // counter stands in a model of the whole town.
      town: { w: 26, h: 38, opensAt: 16,
        pieces: [["windmill", -8, -13, 0],
          ["figurine_corgi", -3.25, -8.6, .34], ["figurine_barkbq", 3.52, -8.24, -.46],
          ["figurine_waffle", -5.98, 2.89, .21], ["figurine_booklava", 5.96, 1.78, -.26], ["tuktuk", 7, -15.5, 0.25], ["cottage", -8.5, -5, 0.1], ["cottage", 8.5, -6, -0.1],
          ["cottage", -9, 4, 0], ["cottage", 9, 5, 0.15], ["cottage", -7, 13, -0.1], ["cottage", 7.5, 14, 0.05],
          ["oak", -2.5, -13, 0], ["oak", 2.8, -10.5, 0], ["oak", -11, -10, 0], ["oak", 11, -1, 0], ["oak", -11.2, 9.5, 0],
          ["oak", 11, 10, 0], ["oak", -3, 15.5, 0], ["oak", 3.5, 17, 0], ["oak", -10.5, 16.5, 0], ["oak", 10.5, -12, 0],
          ["fence", -5.5, -9.2, 0], ["fence", -3, -9.2, 0], ["fence", 3, -9.2, 0], ["fence", 5.5, -9.2, 0],
          ["fence", -5.5, 9.4, 0], ["fence", -3, 9.4, 0], ["fence", 3, 9.4, 0], ["fence", 5.5, 9.4, 0],
          ["fence", -5.6, 0, 1.5708], ["fence", 5.6, 0, 1.5708], ["fence", -5.6, -4, 1.5708], ["fence", 5.6, 4, 1.5708],
          ["lamp", -5, -7.5, 0], ["lamp", 5, -7.5, 0], ["lamp", -5, 7.8, 0], ["lamp", 5, 7.8, 0],
          ["lamp", 0, -11.5, 0], ["lamp", 0, 12, 0], ["lamp", -12, 0, 0], ["lamp", 12, -7, 0],
          ["bench", -2, -10.6, 0], ["bench", 2.2, 10.8, 0], ["bench", -11.5, -3, 1.5708], ["bench", 11.6, 2.5, 1.5708],
          ["golden", -0.2, -16.5, 0.8]],
        groups: [["flowers", 10, -7, -9, 1.2], ["flowers", 10, 7, 9, 1.2], ["barrel", 8, 9, -9.5, 1.0], ["barrel", 8, -9, 8, 1.0],
          ["crate", 8, -4, -15, 1.0], ["crate", 8, 4, 15.5, 1.0], ["hay", 7, -6, -16, 1.2], ["hay", 7, 9, 16, 1.2]],
        fill: [["bush", 14], ["flowers", 14], ["barrel", 10], ["crate", 10], ["hay", 6]] },
      pieces: [["toaster", -2.3, -4.6, 0.1], ["cake", 2.2, -1.8, 0], ["teapot", -2.4, -0.4, 0], ["bowl", 2.4, -4.8, 0],
        ["loaf", -2.3, 2.4, 0.3], ["pin", 0.5, -3.0, -0.1], ["mug", 0.6, 0.4, 0], ["mug", -3.2, 4.6, 0], ["mug", 3.2, 4.4, 0],
        ["butter", 2.6, 1.8, -0.2], ["soda", -0.8, -1.4, 0], ["soda", 1.2, -5.2, 0], ["cream", -0.6, -5.3, 0], ["jam", 3.3, -0.2, 0]],
      groups: [["crumb", 60, 0, 3.6, 1.3], ["blueberry", 16, -1.4, 1.0, 0.5], ["raspberry", 14, 1.4, -0.6, 0.45],
        ["sprinkle", 28, 1.8, 4.6, 0.6], ["chip", 22, -2.0, 4.6, 0.55], ["sugar", 14, 2.1, 3.0, 0.45],
        ["strawberry", 12, -0.6, -3.4, 0.5], ["macaron", 8, 1.2, -2.6, 0.5]],
      fill: [["crumb", 30], ["egg", 5], ["cookie", 6], ["cupcake", 6], ["donut", 5], ["croissant", 4], ["scone", 4], ["muffin", 5]]
    }
  ];

  var COOKIE_STACK_SIZE = 3;
  var PLAYTESTS = {
    order: {
      id: "bakery-order", name: "Bakery Order", host: "Mabel Crumb",
      line: "I need three strawberries, two sugar cubes and a muffin. Eat some crumbs first so the muffin fits.",
      goal: "order", order: { strawberry: 3, sugar: 2, muffin: 1 },
      time: 85, seed: 401, table: { w: 7, h: 10 }, start: { x: 0, y: 3.7 },
      pieces: [["crumb", 0, 3.7], ["strawberry", -1.5, 1.8], ["strawberry", -.9, 1.5],
        ["strawberry", -1.35, .95], ["sugar", 1.65, .15], ["sugar", 2.1, -.15], ["muffin", .25, -3.5],
        ["macaron", -1.6, -1.6], ["macaron", -1.2, -2.15], ["egg", 1.75, -2.3],
        ["egg", 2.4, -2.1], ["cupcake", -2.3, -3.3], ["cookie", 1.5, -3.4],
        ["cookie", -1.5, -3.7], ["macaron", -.4, -1.7], ["macaron", .2, -1.8],
        ["egg", -.7, -3.1], ["egg", 1.02, -2.4]],
      groups: [["crumb", 48, 0, 3.1, 1.05], ["chip", 26, -1.3, 2.05, .76],
        ["sprinkle", 22, 1.3, 1.3, .69], ["blueberry", 22, .75, -.85, .71],
        ["raspberry", 16, -.7, -2.45, .8]]
    },
    chain: {
      id: "soda-chain", name: "Soda Chain Reaction", host: "Mabel Crumb",
      line: "Grow on the snacks, then swallow the soda by the stack. Catch the three cookies when it tumbles.",
      goal: "chain", time: 75, seed: 402, table: { w: 7, h: 10 }, start: { x: 0, y: 3.5 },
      stacks: [[.25, -2.3]],
      pieces: [["crumb", 0, 3.5], ["soda", 0, -1.35], ["macaron", -1.1, .4],
        ["macaron", -.7, -.05], ["macaron", -1.6, .1], ["egg", 1.45, .55], ["egg", 1.7, -.1]],
      groups: [["crumb", 48, 0, 3.1, 1.02], ["chip", 28, -.8, 2, .78],
        ["blueberry", 22, .85, 1.25, .72], ["sugar", 13, .42, -.65, .55]]
    },
    zen: Object.assign({}, LEVELS[0], {
      id: "bakery-zen", name: "Zen Clear", goal: "clear", time: null,
      line: "Take your time and leave the breakfast counter completely clear."
    })
  };

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // mulberry32
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Lay a level out: hand-placed pieces first, then clusters, then filler, each
  // seeded and never overlapping what is already there.
  function layout(level, seed) {
    var rand = rng(seed);
    var placed = [];
    var free = function (x, y, rr, area) {
      if (x - rr < area.x0 || x + rr > area.x1 || y - rr < area.y0 || y + rr > area.y1) return false;
      if (area.hole && x + rr > area.hole.x0 && x - rr < area.hole.x1 && y + rr > area.hole.y0 && y - rr < area.hole.y1) return false;
      for (var i = 0; i < placed.length; i++) {
        var p = placed[i], dx = p.x - x, dy = p.y - y, m = p.rr + rr + 0.02;
        if (dx * dx + dy * dy < m * m) return false;
      }
      return true;
    };
    function put(type, x, y, a, stage) { placed.push({ type: type, x: x, y: y, a: a, stage: stage, rr: PROPS[type].reachR }); }
    function section(def, area, stage) {
      (def.pieces || []).forEach(function (p) { put(p[0], p[1], p[2], p[3] || 0, stage); });
      (def.stacks || []).forEach(function (xy) {
        for (var i = 0; i < COOKIE_STACK_SIZE; i++) {
          put("cookie", xy[0], xy[1], i * .24, stage);
          placed[placed.length - 1].stackIndex = i;
        }
      });
      (def.groups || []).forEach(function (g) {
        var t = PROPS[g[0]];
        for (var n = 0, tries = 0; n < g[1] && tries < g[1] * 60; tries++) {
          var ang = rand() * Math.PI * 2, d = Math.sqrt(rand()) * g[4] * (1 + tries / (g[1] * 20));
          var x = g[2] + Math.cos(ang) * d, y = g[3] + Math.sin(ang) * d;
          if (free(x, y, t.reachR, area)) { put(g[0], x, y, rand() * Math.PI * 2, stage); n++; }
        }
      });
      var fill = (def.fill || []).slice().sort(function (a, b) { return PROPS[b[0]].reachR - PROPS[a[0]].reachR; });
      fill.forEach(function (f) {
        var t = PROPS[f[0]];
        for (var n = 0, tries = 0; n < f[1] && tries < f[1] * 200; tries++) {
          var x = area.x0 + rand() * (area.x1 - area.x0), y = area.y0 + rand() * (area.y1 - area.y0);
          if (free(x, y, t.reachR, area)) { put(f[0], x, y, rand() * Math.PI * 2, stage); n++; }
        }
      });
    }
    var W = level.table.w / 2, H = level.table.h / 2;
    section(level, { x0: -W + 0.05, x1: W - 0.05, y0: -H + 0.05, y1: H - 0.05 }, 0);
    if (level.town) {
      var TW = level.town.w / 2, TH = level.town.h / 2, m = 0.9;
      section(level.town, { x0: -TW + 0.2, x1: TW - 0.2, y0: -TH + 0.2, y1: TH - 0.2,
        hole: { x0: -W - m, x1: W + m, y0: -H - m, y1: H + m } }, 1);
    }
    return placed;
  }

  function levelById(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id || i === id) return LEVELS[i];
    return LEVELS[0];
  }

  function createGame(opts) {
    opts = opts || {};
    var level = typeof opts.level === "object" ? opts.level : levelById(opts.level == null ? 0 : opts.level);
    var seed = opts.seed == null ? level.seed : opts.seed;
    var world = new planck.World({ gravity: { x: 0, y: 0 }, allowSleep: true });
    var W = level.table.w / 2, H = level.table.h / 2;

    // The table edge, and in the finale the counter's lip inside the town.
    function walls(w, h) {
      var b = world.createBody();
      var t = 0.3;
      b.createFixture({ shape: new planck.Box(w + t, t, { x: 0, y: -h - t }, 0) });
      b.createFixture({ shape: new planck.Box(w + t, t, { x: 0, y: h + t }, 0) });
      b.createFixture({ shape: new planck.Box(t, h + t, { x: -w - t, y: 0 }, 0) });
      b.createFixture({ shape: new planck.Box(t, h + t, { x: w + t, y: 0 }, 0) });
      return b;
    }
    var lip = walls(W, H);
    if (level.town) walls(level.town.w / 2, level.town.h / 2);

    function fixture(body, shape) {
      body.createFixture({ shape: shape.shape === "circle" ? new planck.Circle(shape.r) : new planck.Box(shape.w / 2, shape.h / 2), density: 1, friction: .3, restitution: .05 });
    }
    var props = layout(level, seed).map(function (p, i) {
      var t = PROPS[p.type];
      var stacked = p.stackIndex != null;
      var body = world.createBody({ type: stacked ? "static" : "dynamic",
        position: { x: p.x, y: p.y }, angle: p.a, linearDamping: BALANCE.damping, angularDamping: BALANCE.damping });
      if (p.stackIndex > 0) body.setActive(false);
      fixture(body,t);
      body.setSleepingAllowed(true);
      body.setAwake(false);
      return { i: i, type: p.type, t: t, body: body, x: p.x, y: p.y, a: p.a, alive: true, stage: p.stage, fall: null,
        stackIndex: p.stackIndex, stacked: stacked, toppledAt: null };
    });
    var edible = 0, goldenIn = false;
    props.forEach(function (p) { edible += p.t.mass; if (p.t.special === "golden") goldenIn = true; });

    var g = {
      level: level, seed: seed, rules: RULES_VERSION, world: world, props: props, edibleMass: edible,
      time: 0, left: level.time, status: "playing", steps: 0,
      hole: { x: level.start.x, y: level.start.y, r: BALANCE.r0, vx: 0, vy: 0, tier: 0 },
      bounds: { w: W, h: H }, stage: 0, stageAt: null,
      mass: 0, eaten: 0, tierAt: [0], targetAt: null, golden: false, hasGolden: goldenIn,
      frenzy: 0, frenzies: 0, recent: [], sodas: 0, finale: false, events: [], lastSwallow: null
    };

    if (level.goal) {
      var counts = level.order ? Object.keys(level.order) : [];
      var total = counts.reduce(function (sum, type) { return sum + level.order[type]; }, 0);
      if (level.goal === "chain") total = props.filter(function (p) { return p.stacked; }).length;
      if (level.goal === "clear") total = props.length;
      g.goal = { kind: level.goal, total: total, progress: 0, collected: {}, toppled: false };
    }

    function reach(r) { return r * BALANCE.reach * (g.frenzy > 0 ? BALANCE.frenzyPull : 1) + BALANCE.reachAbs; }
    g.reach = function () { return reach(g.hole.r); };
    g.fits = function (p) { return !p.stacked && p.t.minRadius <= g.hole.r; };
    g.speed = function () { return BALANCE.speed + BALANCE.speedPerR * g.hole.r; };
    g.nextMass = function () { return g.hole.tier < BALANCE.tiers - 1 ? tierMass(g.hole.tier + 1) : null; };
    g.tierMass = function () { return tierMass(g.hole.tier); };

    function emit(e) { g.events.push(e); }
    g.drain = function () { var e = g.events; g.events = []; return e; };

    function swallow(p) {
      p.alive = false;
      var pos = p.body.getPosition();
      p.x = pos.x; p.y = pos.y; p.a = p.body.getAngle();
      p.fall = { t0: g.time, x: p.x, y: p.y, a: p.a, scale: p.scale || 1 };
      world.destroyBody(p.body);
      p.body = null;
      g.mass += p.t.mass;
      g.eaten++;
      if (level.order && level.order[p.type] > (g.goal.collected[p.type] || 0)) {
        g.goal.collected[p.type] = (g.goal.collected[p.type] || 0) + 1;
        g.goal.progress++;
      } else if (level.goal === "clear" || (level.goal === "chain" && p.stackIndex != null)) {
        g.goal.progress++;
      }
      g.lastSwallow = g.time;
      // Frenzy: 8 swallows in 2.5 s widens the pull for a few seconds.
      g.recent.push(g.time);
      while (g.recent.length && g.recent[0] < g.time - BALANCE.frenzyWindow) g.recent.shift();
      if (g.frenzy > 0) g.frenzy = Math.min(BALANCE.frenzyMax, g.frenzy + BALANCE.frenzyExtend);
      else if (g.recent.length >= BALANCE.frenzyCount) { g.frenzy = BALANCE.frenzyTime; g.frenzies++; g.recent.length = 0; emit({ type: "frenzy" }); }
      emit({ type: "swallow", i: p.i, prop: p.type, x: p.x, y: p.y, mass: p.t.mass, size: p.t.minRadius / g.hole.r });
      if (p.t.special === "golden") { g.golden = true; emit({ type: "golden" }); }
      if (p.t.special === "soda") burst(p.x, p.y);
      if (p.t.special === "finale") g.finale = true;
      while (g.hole.tier < BALANCE.tiers - 1 && g.mass >= tierMass(g.hole.tier + 1)) {
        g.hole.tier++;
        g.tierAt.push(g.time);
        emit({ type: "tier", tier: g.hole.tier });
      }
      if (g.targetAt == null && g.mass >= level.target) { g.targetAt = g.time; emit({ type: "target" }); }
    }

    // The soda can bursts: everything nearby is pushed outward from the hole.
    function burst(x, y) {
      g.sodas++;
      var R = BALANCE.sodaRadius + g.hole.r, toppled = false;
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive) continue;
        var pos = p.body.getPosition(), dx = pos.x - x, dy = pos.y - y, d = Math.hypot(dx, dy);
        if (d > R || d < 1e-4) continue;
        if (p.stacked) {
          p.stacked = false;
          p.toppledAt = g.time;
          toppled = true;
          p.body.setType("dynamic");
          if (p.stackIndex > 0) {
            // Release the upper cookies to either side of the blast direction.
            var side = (p.stackIndex === 1 ? 1 : -1) * p.t.r * 1.15;
            p.body.setTransform({ x: pos.x - dy / d * side, y: pos.y + dx / d * side }, p.body.getAngle());
            p.body.setActive(true);
          }
        }
        var k = BALANCE.sodaPush * p.body.getMass() * (1 - d / R);
        p.body.applyLinearImpulse({ x: dx / d * k, y: dy / d * k }, pos, true);
        p.body.applyAngularImpulse((((i * 7) % 5) - 2) * 0.02 * k, true);
      }
      if (toppled && g.goal?.kind === "chain") g.goal.toppled = true;
      emit({ type: "soda", x: x, y: y, r: R, toppled: toppled });
    }

    function openTown() {
      var size = TOWN_BAKERY.scale;
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || p.stage !== 0) continue;
        var pos = p.body.getPosition(), a = p.body.getAngle(), t = p.t;
        p.revealFrom = { x:pos.x, y:pos.y };
        p.scale = size;
        p.t = Object.assign({},t,{ r:t.r*size, w:t.w*size, h:t.h*size,
          height:t.height*size, minRadius:t.minRadius*size, reachR:t.reachR*size });
        p.body.destroyFixture(p.body.getFixtureList());
        fixture(p.body,p.t);
        p.body.setTransform({ x:TOWN_BAKERY.x+pos.x*size, y:TOWN_BAKERY.y+pos.y*size },a);
        p.body.setLinearVelocity({x:0,y:0});
        p.body.setAngularVelocity(0);
      }
      g.stage = 1;
      g.stageAt = g.time;
      world.destroyBody(lip);
      lip = null;
      g.bounds = { w: level.town.w / 2, h: level.town.h / 2 };
      emit({ type: "stage", stage: 1 });
    }

    function canContinue() {
      if (!props.some(function (prop) { return prop.alive; })) return false;
      // A later town reveal can change the remaining footprints. During play,
      // the current tier's destination radius is reachable even while it eases.
      if (level.town && g.stage === 0) return true;
      var max = tierRadius(g.hole.tier);
      return props.some(function (prop) { return prop.alive && !prop.stacked && prop.t.minRadius <= max; });
    }

    // One fixed step. input = { x, y } stick, length up to 1, in table axes.
    g.step = function (input) {
      if (g.status !== "playing") return;
      var h = g.hole, ix = input ? input.x || 0 : 0, iy = input ? input.y || 0 : 0;
      var len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }
      var sp = g.speed();
      h.vx = ix * sp; h.vy = iy * sp;
      var inset = h.r; // the pit never pokes past the table edge
      h.x = Math.max(-g.bounds.w + inset, Math.min(g.bounds.w - inset, h.x + h.vx * STEP));
      h.y = Math.max(-g.bounds.h + inset, Math.min(g.bounds.h - inset, h.y + h.vy * STEP));
      // Radius eases toward the current tier's size.
      var want = tierRadius(h.tier);
      h.r += (want - h.r) * Math.min(1, BALANCE.growEase * STEP);
      if (g.frenzy > 0) g.frenzy = Math.max(0, g.frenzy - STEP);

      var r = h.r, rr = reach(r), pullK = g.frenzy > 0 ? BALANCE.frenzyPull : 1;
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || !g.fits(p)) continue;
        var pos = p.body.getPosition(), dx = h.x - pos.x, dy = h.y - pos.y;
        var lim = r + rr + p.t.reachR;
        if (dx > lim || dx < -lim || dy > lim || dy < -lim) continue;
        var d = Math.hypot(dx, dy);
        if (d < r - BALANCE.swallowDepth * p.t.minRadius) { swallow(p); continue; }
        if (d > r + rr) continue;
        var m = p.body.getMass(), inside = d < r;
        var a = (inside ? BALANCE.inPull : BALANCE.pull * (1 - (d - r) / rr)) * pullK;
        var ux = d > 1e-4 ? dx / d : 0, uy = d > 1e-4 ? dy / d : 0;
        p.body.applyForceToCenter({ x: ux * a * m, y: uy * a * m }, true);
        if (inside) {
          // Over the hole the prop has lost the table: it drifts with the hole.
          var v = p.body.getLinearVelocity();
          p.body.setLinearVelocity({ x: v.x + (h.vx - v.x) * 0.15, y: v.y + (h.vy - v.y) * 0.15 });
        }
      }
      world.step(STEP, 6, 2);
      g.time += STEP;
      g.steps++;
      if (level.time != null) g.left = Math.max(0, level.time - g.time);
      if (level.town && g.stage === 0 && g.mass >= level.town.opensAt) openTown();

      var goalMet = g.goal && g.goal.progress === g.goal.total;
      if (goalMet || g.finale || g.left === 0 || (level.goal !== "clear" && !canContinue())) {
        g.status = "over";
        g.result = result();
        emit({ type: "end", result: g.result });
      }
    };

    function result() {
      var hit = g.targetAt != null, par = hit && g.targetAt <= level.par;
      var stars = !hit ? 0 : 1 + (par ? 1 : 0) + (par && g.golden ? 1 : 0);
      return { stars: stars, mass: g.mass, target: level.target, targetAt: g.targetAt, par: level.par, golden: g.golden,
        eaten: g.eaten, total: props.length, cleared: g.eaten / props.length, tier: g.hole.tier, time: g.time,
        frenzies: g.frenzies, finale: g.finale, rules: RULES_VERSION, goal: g.goal };
    }
    g.stars = function () { return result().stars; };

    // Positions for drawing and for the determinism check.
    g.sync = function () {
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive) continue;
        var pos = p.body.getPosition();
        p.x = pos.x; p.y = pos.y; p.a = p.body.getAngle();
      }
    };
    g.fingerprint = function () {
      g.sync();
      var s = g.mass.toFixed(6) + "|" + g.hole.x.toFixed(6) + "," + g.hole.y.toFixed(6) + "|" + g.eaten;
      for (var i = 0; i < props.length; i += 7) s += "|" + props[i].x.toFixed(5) + "," + props[i].y.toFixed(5);
      return hash(s);
    };
    return g;
  }

  // Bots. Each returns a stick input for this step and keeps its own memory.
  //   expert:  plans for clusters of food it can eat, grabs the Golden Croissant
  //   careful: heads for the nearest thing that fits, with a person's reaction time
  //   lazy:    drifts about at half stick, rarely changing direction
  function botInput(g, style, rand, mem) {
    var h = g.hole;
    mem.t = (mem.t || 0) - STEP;
    if (style === "lazy") {
      if (mem.t <= 0 || mem.dir == null) { mem.dir = rand() * Math.PI * 2; mem.t = 2.5 + rand() * 2.5; }
      var bx = g.bounds.w - h.r, by = g.bounds.h - h.r;
      if (h.x <= -bx && Math.cos(mem.dir) < 0 || h.x >= bx && Math.cos(mem.dir) > 0) mem.dir = Math.PI - mem.dir;
      if (h.y <= -by && Math.sin(mem.dir) < 0 || h.y >= by && Math.sin(mem.dir) > 0) mem.dir = -mem.dir;
      return { x: Math.cos(mem.dir) * 0.45, y: Math.sin(mem.dir) * 0.45 };
    }
    var think = style === "expert" ? 0.1 : 0.45;
    var target = mem.target;
    if (target && !target.alive) target = null;
    if (mem.t <= 0 || !target) {
      mem.t = think;
      target = style === "expert" ? pickExpert(g) : pickNearest(g);
      mem.target = target;
      mem.noise = style === "careful" ? (rand() - 0.5) * 0.5 : 0;
    }
    if (!target) return { x: 0, y: 0 };
    var pos = target.body.getPosition(), dx = pos.x - h.x, dy = pos.y - h.y, d = Math.hypot(dx, dy);
    if (d < 1e-3) return { x: 0, y: 0 };
    var ang = Math.atan2(dy, dx) + mem.noise;
    var mag = style === "expert" ? 1 : 0.7;
    if (d < h.r * 0.3) mag *= d / (h.r * 0.3);
    return { x: Math.cos(ang) * mag, y: Math.sin(ang) * mag };
  }
  function pickNearest(g) {
    var h = g.hole, best = null, bd = Infinity;
    for (var i = 0; i < g.props.length; i++) {
      var p = g.props[i];
      if (!p.alive || !g.fits(p) || p.stage > g.stage) continue;
      var pos = p.body.getPosition(), d = (pos.x - h.x) * (pos.x - h.x) + (pos.y - h.y) * (pos.y - h.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function pickExpert(g) {
    var h = g.hole, list = [];
    for (var i = 0; i < g.props.length; i++) {
      var p = g.props[i];
      if (!p.alive || !g.fits(p) || p.stage > g.stage) continue;
      var pos = p.body.getPosition();
      list.push({ p: p, x: pos.x, y: pos.y, m: p.t.mass * (p.t.special === "golden" ? 30 : 1) });
    }
    if (!list.length) return null;
    // Cluster value: mass near each candidate, on a coarse grid.
    var cell = Math.max(0.5, h.r * 1.2), grid = new Map();
    for (var j = 0; j < list.length; j++) {
      var k = Math.floor(list[j].x / cell) + "," + Math.floor(list[j].y / cell);
      grid.set(k, (grid.get(k) || 0) + list[j].m);
    }
    var best = null, bs = -1;
    for (var n = 0; n < list.length; n++) {
      var c = list[n], cx = Math.floor(c.x / cell), cy = Math.floor(c.y / cell), sum = 0;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) sum += grid.get((cx + ox) + "," + (cy + oy)) || 0;
      var d = Math.hypot(c.x - h.x, c.y - h.y);
      var s = (c.m + sum * 0.35) / Math.pow(d + h.r, 1.4);
      if (s > bs) { bs = s; best = c.p; }
    }
    return best;
  }

  return {
    TOWN_BAKERY: TOWN_BAKERY, STEP: STEP, RULES_VERSION: RULES_VERSION, BALANCE: BALANCE, PROPS: PROPS, LEVELS: LEVELS, PLAYTESTS: PLAYTESTS,
    tierRadius: tierRadius, tierMass: tierMass, createGame: createGame, botInput: botInput, hash: hash, rng: rng
  };
});
