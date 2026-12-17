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
  var RULES_VERSION = 2;

  var BALANCE = {
    r0: 0.25,          // starting hole radius
    tierGrow: 1.2,     // each size-up multiplies the radius by this
    tiers: 15,
    growth: 40,        // mass for tier n = growth * (r_n^growPow - r0^growPow)
    growPow: 1.6,
    growEase: 6,       // how fast the radius eases to the new tier (per second)
    speed: 2.0,        // world units per second at full stick...
    speedPerR: 1.5,    // ...plus this much per unit of radius
    crossTime: 7,      // at full stick, crossing a place takes no longer than this (seconds)...
    crossEase: 1.1,    // ...building up over the reveal
    reach: 0.35,       // pull reaches this fraction of the radius beyond the rim
    reachAbs: 0.12,
    pull: 26,          // pull acceleration at the rim
    inPull: 40,        // pull acceleration once over the hole
    swallowDepth: 0.4, // swallowed once the centre is this many minRadii inside the rim
    damping: 5,        // table friction
    frenzyCount: 6, frenzyBite: 0.3, frenzyWindow: 2.5, frenzyTime: 4, frenzyMax: 6, frenzyExtend: 0.25, frenzyPull: 1.35,
    sodaRadius: 2.4, sodaPush: 7,
    powerTime: 6, whiskReach: 2, syrupFit: 1.35,
    chilliSpeed: 1.6, chilliTime: 5,
    honeySpeed: 0.52, crabSpeed: 0.65, crabTime: 1, truckBump: 0.46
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
    // A layer already played, shrunk to a miniature (see layersOf).
    cake_board: { name: "Cake board", shape: "box", w: 1.8, h: 1.8, height: .12, special: "model" },
    tray_model: {name:"Baking tray",shape:"box",w:1.8,h:2.4,height:.13,special:"model"},
    tea_model: {name:"Tea table",shape:"box",w:1.8,h:2.4,height:.13,special:"model"},
    cart_model: {name:"Popcorn cart",shape:"box",w:1.8,h:2.4,height:.13,special:"model"},
    counter_model: {name:"Bakery counter",shape:"box",w:2.4,h:3.6,height:.30,special:"model"},
    room_model: {name:"Kitchen",shape:"box",w:3.52,h:4.84,height:.55,special:"model"},
    pier_model: {name:"Pier",shape:"box",w:3.52,h:4.84,height:.20,special:"model"},
    market_model: {name:"Market street",shape:"box",w:3.52,h:4.84,height:.55,special:"model"},
    // Version 1.2 places, food, pickups and toys. No table uses these yet; the
    // sizes are the contract for the models being made.
    wooden_spoon: { name: "Wooden spoon", shape: "box", w: .8, h: .16, height: .1 },
    saucepan: { name: "Saucepan", shape: "circle", r: .42, height: .45 },
    flour_sack: { name: "Flour sack", shape: "circle", r: .5, height: .8 },
    stool: { name: "Stool", shape: "circle", r: .55, height: 1 },
    bread_basket: { name: "Bread basket", shape: "box", w: 1.2, h: .8, height: .6 },
    kitchen_table: { name: "Kitchen table", shape: "box", w: 2.8, h: 1.8, height: 1.5 },
    oven: { name: "Oven", shape: "box", w: 2.4, h: 1.7, height: 2.3 },
    fridge: { name: "Fridge", shape: "box", w: 1.9, h: 1.7, height: 3.6 },
    bait_bucket: { name: "Bait bucket", shape: "circle", r: .28, height: .4 },
    bollard: { name: "Bollard", shape: "circle", r: .3, height: .6 },
    fish_crate: { name: "Fish crate", shape: "box", w: .8, h: .6, height: .4 },
    lobster_pot: { name: "Lobster pot", shape: "box", w: .9, h: .6, height: .5 },
    deckchair: { name: "Deckchair", shape: "box", w: 1.1, h: .9, height: 1 },
    parasol: { name: "Parasol", shape: "circle", r: .9, height: 2 },
    ice_cream_cart: { name: "Ice cream cart", shape: "box", w: 2, h: 1.1, height: 2 },
    ticket_hut: { name: "Ticket hut", shape: "box", w: 2.4, h: 2, height: 2.8 },
    melon: { name: "Melon", shape: "circle", r: .26, height: .45 },
    market_stool: { name: "Market stool", shape: "circle", r: .35, height: .5 },
    spice_sack: { name: "Spice sack", shape: "circle", r: .4, height: .6 },
    cafe_table: { name: "Cafe table", shape: "circle", r: .65, height: .8 },
    lantern_post: { name: "Lantern post", shape: "circle", r: .3, height: 2.4 },
    hand_cart: { name: "Handcart", shape: "box", w: 1.6, h: .9, height: 1 },
    scooter: { name: "Scooter", shape: "box", w: 1.6, h: .6, height: 1.1 },
    noodle_stall: { name: "Noodle stall", shape: "box", w: 2.8, h: 1.9, height: 2.4 },
    shell: { name: "Cockle shell", shape: "circle", r: .13, height: .1 },
    lemon: { name: "Lemon slice", shape: "box", w: .3, h: .24, height: .06 },
    oyster: { name: "Oyster", shape: "circle", r: .2, height: .12 },
    fish_chips: { name: "Fish and chips", shape: "box", w: .5, h: .34, height: .3 },
    ships_bell: { name: "Ship's bell", shape: "circle", r: .36, height: .5 },
    buoy: { name: "Buoy", shape: "circle", r: .4, height: .65 },
    rope_coil: { name: "Rope coil", shape: "circle", r: .42, height: .22 },
    lifebuoy: { name: "Lifebuoy", shape: "circle", r: .55, height: .2 },
    nacho: { name: "Nacho", shape: "box", w: .24, h: .22, height: .05 },
    hot_sauce: { name: "Hot sauce", shape: "circle", r: .17, height: .6 },
    spice_jar: { name: "Spice jar", shape: "circle", r: .24, height: .4 },
    taco: { name: "Taco", shape: "box", w: .56, h: .3, height: .32 },
    corn: { name: "Corn on the cob", shape: "box", w: .62, h: .2, height: .2 },
    paper_lantern: { name: "Paper lantern", shape: "circle", r: .38, height: .6 },
    skewer: { name: "Skewer", shape: "box", w: .95, h: .18, height: .16 },
    pepper_wreath: { name: "Pepper wreath", shape: "circle", r: .6, height: .18 },
    pickup_whisk: { name: "Whisk", shape: "box", w: .6, h: .24, height: .2, special: "whisk" },
    pickup_syrup: { name: "Shrink Syrup", shape: "circle", r: .2, height: .5, special: "syrup" },
    toy_ant: { name: "Wind-up ant", shape: "box", w: .34, h: .2, height: .16 },
    toy_crab: { name: "Wind-up crab", shape: "box", w: .9, h: .6, height: .4 },
    toy_truck: { name: "Toy taco truck", shape: "box", w: 1.5, h: .8, height: .9 },
    // Christmas, listed again in CHRISTMAS_FOOD. The train is long along h,
    // the way it drives.
    gingerbread: { name: "Gingerbread biscuit", shape: "box", w: .5, h: .4, height: .08 },
    candy_cane: { name: "Candy cane", shape: "box", w: .5, h: .22, height: .07 },
    carrot: { name: "Reindeer carrot", shape: "box", w: .72, h: .2, height: .18 },
    milk: { name: "Glass of milk", shape: "circle", r: .4, height: .8 },
    bauble: { name: "Bauble", shape: "circle", r: .3, height: .62 },
    gift_small: { name: "Small present", shape: "box", w: .6, h: .6, height: .5 },
    gift_large: { name: "Big present", shape: "box", w: 1.3, h: 1.1, height: .9 },
    toy_train: { name: "Toy train", shape: "box", w: .7, h: 1.6, height: .8 },
    armchair: { name: "Armchair", shape: "box", w: 2.2, h: 2, height: 2 },
    xmas_tree: { name: "Christmas tree", shape: "circle", r: 1.4, height: 4.4 },
    supper_model: {name:"Supper tray",shape:"box",w:1.8,h:2.4,height:.13,special:"model"},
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
    pretzel: { name: "Pretzel", shape: "box", w: .38, h: .24, height: .085 },
    honeypot: { name: "Honey jar", shape: "circle", r: .3, height: .57 },
    tea_case: { name: "Tea display case", shape: "box", w: 1.42, h: .90, height: .79 },
    popcorn: { name: "Popcorn", shape: "circle", r: .07, height: .08 },
    lime: { name: "Lime", shape: "box", w: .42, h: .3, height: .25 },
    pepper_crate: { name: "Market crate", shape: "box", w: .9, h: .9, height: .9 },
    pepper_stall: { name: "Chilli stall", shape: "box", w: 2.76, h: 1.88, height: 2.22, town: true },
    chilli:     { name: "Chilli", shape: "box", w: .36, h: .14, height: .12, special: "chilli" },
    float_crate: { name: "Floating crate", shape: "box", w: .66, h: .6, height: .52 },
    grill:      { name: "Smoker grill", shape: "box", w: 3.1, h: 2.4, height: 2.4, town: true },
    lighthouse: { name: "Lighthouse", shape: "circle", r: 1.6, height: 5.5, town: true },
    boat:       { name: "Boat", shape: "box", w: 2.8, h: 1.45, height: 1.15, town: true },
    van:        { name: "Delivery van", shape: "box", w: 4.3, h: 2.3, height: 2.5, town: true, special: "finale" },
    monster:    { name: "Monster truck", shape: "box", w: 4.7, h: 2.6, height: 2.9, town: true, special: "finale" },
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
  // The layers that open around a table, nearest first. Two kinds:
  //   level.town    the finale: the counter shrinks and its food stays edible
  //   level.layers  each is a bigger place. The one just played becomes a
  //                 miniature prop (`model`) with its leftovers packed on it.
  // A layer: { w, h, opensAt, at: {x, y, scale}, enter: {x, y}, model, addTime,
  // place, toast, shrinkHole } plus the same props lists as a table.
  function layersOf(level) {
    return level.layers || (level.town ? [level.town] : []);
  }
  var LEVELS = [
    {
      id: "counter-1", name: "Breakfast Rush", host: "Mabel Crumb",
      line: "Start with the crumbs. Each size-up lets you swallow bigger snacks.",
      time: 60, par: 25, target: 11, seed: 101,
      table: { w: 7, h: 11 }, start: { x: 0, y: 3.6 },
      pieces: [["mug", -2.3, -4.1, 0], ["mug", 2.2, -1.0, 0], ["mug", -2.0, 2.0, 0], ["butter", 1.9, -4.4, 0.2],
        ["jam", -0.4, -4.6, 0], ["jam", 2.6, 2.6, 0], ["soda", 0.3, -1.6, 0], ["soda", -2.5, -0.4, 0], ["golden", 3.0, -5.1, 0.4],
        ["cream", -2.9, -2.6, 0]],
      groups: [["crumb", 60, 0, 3.17, 1.05], ["blueberry", 18, -1.4, -2.2, 0.5], ["raspberry", 14, 1.1, 0.6, 0.45],
        ["sprinkle", 30, 1.6, 3.8, 0.6], ["chip", 24, -2.0, 3.6, 0.55], ["sugar", 16, 1.9, -2.9, 0.45],
        ["strawberry", 10, -2.4, -1.4, 0.5], ["crumb", 30, 0.4, -3.3, 0.9]],
      fill: [["crumb", 40], ["cookie", 8], ["macaron", 8], ["egg", 5], ["cupcake", 5], ["donut", 4], ["croissant", 3], ["scone", 4], ["muffin", 4]]
    },
    {
      id: "counter-2", name: "The Wedding Bake", host: "Mabel Crumb",
      line: "Start with crumbs, then work up to the bigger bakes. They fill the goal bar faster!",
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
      town: { w: 26, h: 38, opensAt: 16, place: "Bakery Hills",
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
      line: "Try my whisk: it pulls snacks in from further away! Then swallow the soda to topple the cookies.",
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

  // The Wedding Bake starts on the cake board, then finds the counter under it.
  // The Daily Plate keeps the original single counter.
  var weddingCounter = LEVELS[1];
  LEVELS[1] = {
    id: "counter-2", name: "The Wedding Bake", host: "Mabel Crumb",
    line: "Clear the trimmings off my cake board. Grow enough and you’ll see where it’s standing!",
    time: 60, par: 45, target: 24, seed: 202, place: "the cake board",
    table: { w: 6, h: 6 }, start: { x: 0, y: 2 },
    pieces: [["sprinkle", 0, 2, 0]],
    groups: [["sprinkle", 50, 0, 1.7, 1.15], ["chip", 24, -1.7, 1.2, .7], ["sugar", 30, 1.7, 1, .75],
      ["blueberry", 30, -1.6, -.5, .75], ["raspberry", 30, 1.6, -.8, .8], ["strawberry", 26, 0, -1.2, .95],
      ["macaron", 18, 0, -2, 1.7]],
    layers: [{ w: 9, h: 14, opensAt: 5.6, addTime: 30, model: "cake_board",
      at: { x: 2.9, y: 4.9, scale: .3 }, enter: { x: .2, y: 4.6 },
      place: "Mabel’s counter", toast: "Zoom out! The cake board is on Mabel’s counter",
      pieces: [["toaster", -2.8, -5.6, 0.15], ["cake", 2.6, -2.2, 0], ["teapot", -2.6, -1.0, 0], ["bowl", 2.7, -5.6, 0],
        ["pin", 0.2, -3.6, 0.1], ["loaf", -2.5, 2.4, 0.4], ["loaf", 2.6, 1.8, -0.3], ["mug", -0.8, -5.9, 0], ["mug", 0.9, 0.2, 0],
        ["mug", -3.6, 4.2, 0], ["butter", 0.4, -1.8, 0.1], ["soda", -1.2, -0.2, 0], ["soda", 1.6, -4.4, 0],
        ["soda", -0.2, 2.4, 0], ["golden", -3.9, -6.6, 0.3], ["cream", 3.7, -0.6, 0], ["jam", -3.8, 0.6, 0]],
      groups: [["egg", 12, 0, 3.6, 1.2], ["cookie", 9, -2, 5.6, .9], ["cookie", 8, 1.9, -6.2, .7]],
      fill: [["egg", 10], ["cupcake", 10], ["donut", 8], ["croissant", 5], ["scone", 8], ["muffin", 8], ["jam", 3], ["cream", 2]] }]
  };

  // Campaign IDs from the first preview stay stable for existing saves.
  var opening = LEVELS[0], wedding = LEVELS[1], finale = LEVELS[2];
  function bakery(def) {
    return Object.assign({
      host: "Mabel Crumb", table: {w: 8, h: 12}, start: {x: 0, y: 4.6},
      time: 80, par: 45
    }, def);
  }

  LEVELS = [
    opening,
    bakery(Object.assign({}, PLAYTESTS.order, {
      id: "bakery-first-order", par: 24,
      pieces: PLAYTESTS.order.pieces.concat([["golden", -2.9, 4.2]])
    })),
    wedding,
    bakery(Object.assign({}, PLAYTESTS.chain, {
      id: "bakery-fizz", par: 19,
      pieces: PLAYTESTS.chain.pieces.concat([["pickup_whisk",0,1.9],["golden", 1.6, -3.25],
        ["macaron", -.9, -3.3], ["egg", .4, -3.75], ["cookie", -1.8, -4.05]])
    })),
    bakery({
      id: "bakery-two-trays", name: "Two Trays to Clear", seed: 505, target: 9, par: 32,
      line: "Follow berries to the macaron tray, or sugar to the biscuit tray. Cross over when the bigger bites fit.",
      pieces: [["crumb",0,4.6],["soda",-.2,.15],["mug",-2.9,-4.75],["golden",0,-2.5]],
      groups: [["crumb",58,0,4,1.2],["blueberry",28,-2.05,2.45,.84],["sugar",34,2.04,2.2,.88],
        ["strawberry",20,-2.12,.15,.85],["cookie",12,2.07,-.75,.98],
        ["macaron",12,-2.04,-2.35,.9],["muffin",9,2.03,-2.85,.99]],
      fill: [["crumb",32],["egg",8],["croissant",5],["cupcake",6]]
    }),
    bakery({
      id: "bakery-picnic-order", name: "Picnic Boxes", seed: 606, goal: "order",
      order: { blueberry: 5, macaron: 3, cookie: 5, mug: 1 }, time: 60, par: 30,
      line: "Blueberries, macarons, cookies and a mug for the picnic. Eat plenty first, because the mug needs a big hole.",
      pieces: [["crumb",0,4.6],["golden",3.35,.6],["mug",2,-3],["soda",-2.5,-2]],
      groups: [["crumb",63,0,4.1,1.1],["blueberry",17,-1.9,2.05,.9],["sugar",19,1.7,1.7,1.1],
        ["macaron",9,1.9,-.85,1.1],["cookie",10,-1.8,-3.05,1.15]],
      fill: [["raspberry",14],["egg",10],["strawberry",12],["muffin",5],["scone",4]]
    }),
    bakery({
      id: "bakery-rush", name: "Rush Hour", seed: 707, target: 19, time: 85, par: 36,
      line: "The counter is packed. Follow the little snacks to build a Frenzy before the big bakes.",
      pieces: [["pickup_whisk",0,1.5],["crumb",0,4.6],["golden",0,-1.9],["soda",-.5,.25],["soda",2.45,-2.3],["cake",-2.55,-4.4]],
      groups: [["crumb",75,0,4.2,1.18],["chip",30,-1.75,2,.78],["sugar",32,1.8,1.6,.84],
        ["macaron",18,-1.5,-.65,1],["cookie",20,1.65,-1.5,1.15],["muffin",12,0,-3.9,1.2]],
      fill: [["crumb",36],["scone",9],["croissant",8],["egg",12],["cupcake",8]]
    }),
    bakery({
      id: "bakery-pantry-sweep", name: "The Big Bake", seed: 808, target: 21, time: 100, par: 43,
      line: "Clear a path through the small bakes, then tuck away the loaves and the five-tier cake.",
      pieces: [["crumb",0,4.6],["loaf",-2.6,-1.45],["loaf",2.55,-.9],["cake",0,-4.7],
        ["cake",2.55,-4.2],["golden",0,-5.72],["soda",0,-.5]],
      groups: [["crumb",66,0,4,1.27],["sugar",30,1.78,2.4,.85],["blueberry",32,-1.8,2.25,1],
        ["macaron",15,-1.8,.2,.8],["cookie",14,1.8,.15,1],["muffin",14,.1,-2.55,1.15]],
      fill: [["crumb",30],["egg",12],["strawberry",16],["cupcake",10],["scone",10],["croissant",8]]
    }),
    bakery({
      id: "bakery-bistro", name: "Bistro After Hours", host: "Mabel Crumb", seed: 909, target: 22, par: 35,
      counter: "bistro", table: {w: 7.5,h: 12}, time: 80,
      line: "The Bistro has closed. Finish the sugar, then clear the pastries and the last cups of tea.",
      pieces: [["pickup_whisk",0,.4],["crumb",0,4.6],["golden",-3.2,-5.45],["teapot",-2.4,-4.2],["mug",1.9,-2.2],["mug",-1.95,-1.2]],
      groups: [["crumb",57,0,4.3,1.15],["sugar",61,-1.7,2.35,.93],["chip",32,1.75,2.4,1.09],
        ["cookie",19,-1.5,-1.6,1.2],["croissant",12,1.6,-3.6,1.18],["donut",12,0,-3.3,1]],
      fill: [["egg",12],["macaron",13],["scone",12],["muffin",11]]
    }),
    bakery({
      id: "bakery-double-fizz", name: "Double Fizz", seed: 1010, goal: "chain", time: 90, par: 33,
      line: "Each soda is beside a cookie stack. Pop both cans and catch all six cookies.",
      stacks: [[-2,-2.75],[2,-2.85]],
      pieces: [["crumb",0,4.6],["soda",-2,-1.79],["soda",2,-1.9],["golden",0,-2.3],["muffin",.5,-3.3]],
      groups: [["crumb",60,0,4.2,1.12],["chip",32,-1.65,2.58,.95],["blueberry",34,1.65,2.22,.93],
        ["sugar",25,-1.5,.25,.86],["macaron",16,1.5,.1,.92]],
      fill: [["raspberry",15],["egg",12],["strawberry",16],["donut",8]]
    }),
    bakery({
      id: "bakery-last-delivery", name: "The Last Delivery", seed: 1111, target: 25, time: 105, par: 45,
      line: "Empty the counter before the tuk-tuk leaves. Start at the near end and work up to the toaster.",
      pieces: [["pickup_whisk",3.3,.9],["crumb",0,4.6],["golden",-3.4,-5.55],["toaster",-2.6,-4.32,.1],
        ["teapot",2.7,-3.9],["cake",.35,-4.1],["bowl",-2.5,-1.8],["soda",-1.2,.35],["mug",1.72,-1.6]],
      groups: [["crumb",73,0,4.2,1.3],["sprinkle",36,1.93,3.1,.79],["sugar",42,-1.6,2.38,.91],
        ["macaron",16,-1.7,.05,.8],["cookie",20,1.7,-.35,1.12],["muffin",16,0,-2.25,1.32]],
      fill: [["egg",14],["blueberry",18],["cupcake",10],["scone",12],["croissant",10],["loaf",5]]
    }),
    finale
  ];

  LEVELS.forEach(function (level) { level.campaign = true; });

  var BAKERY_BLITZ = bakery({
    id: "bakery-blitz", name: "Bakery Blitz", mode: "blitz", seed: 1213,
    time: 90, table: {w: 10,h: 16}, start: {x: 0,y: 6.5},
    line: "Eat as much as you can in 90 seconds. Every run starts with the same counter.",
    pieces: [["crumb",0,6.5],["toaster",-3.6,-6.35,.1],["cake",2.9,-5.7],["bowl",-3,-3.75],
      ["soda",-2,1.45],["soda",2.2,-.65],["soda",-.3,-4.7],["loaf",1.1,-3.1],["teapot",3.6,-2.6]],
    groups: [["crumb",77,0,5.8,1.3],["chip",24,-2.5,4.2,.8],["sugar",38,2.4,3.7,1],
      ["blueberry",33,-2.55,1.85,.85],["macaron",21,2.15,1.1,1.08],["cookie",21,-2.8,-.8,1.25],
      ["muffin",19,2.3,-2.65,1.15],["croissant",14,-.34,-5.8,1.12]],
    fill: [["crumb",45],["strawberry",22],["cupcake",11],["scone",9],["donut",8],["jam",6],["loaf",5]]
  });

  // The prototype reuses the campaign's authored routes with a one-minute
  // score goal. Each plate has its own seed and personal best.
  var DAILY_PLATES = [
    [0, "Morning Crumbs", 2501], [1, "Berry Basket", 2502], [3, "Cookie Fizz", 2503],
    [4, "Pick a Tray", 2504], [5, "Picnic Spread", 2505], [8, "Bistro Shift", 2506],
    [2, "Wedding Leftovers", 2507]
  ].map(function (plate, i) {
    var source = plate[0] === 2 ? weddingCounter : LEVELS[plate[0]];
    return Object.assign({}, source, {
      id: "daily-" + i, name: plate[1], seed: plate[2], time: 60,
      mode: "blitz", daily: true, campaign: false, goal: null, target: null,
      order: null, par: null, pieces: source.pieces.filter(function (piece) { return piece[0] !== "golden"; }),
      line: "Swallow as much as you can in one minute. Beat your best when this plate comes back."
    });
  });

  function dailyPlate(date) {
    var day = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
    return DAILY_PLATES[(day % DAILY_PLATES.length + DAILY_PLATES.length) % DAILY_PLATES.length];
  }

  function zenLevel(level) {
    return Object.assign({}, level, { mode: "zen", name: level.name, goal: "clear",
      order: null, time: null, target: null, par: null, clearHoney: null, useChilli: false,
      line: "Take your time. Swallow every prop to clear the table." });
  }

  function harbour(def) {
    return Object.assign({ world: "harbour", host: "Captain Comb", time: 75,
      table: {w: 8,h: 12}, start: {x: 0,y: 4.65} },def);
  }

  function ridge(def) {
    return Object.assign({ world: "ridge", host: "Pepper Pete", time: 75,
      table: {w: 8,h: 12}, start: {x: 0,y: 4.65} },def);
  }

  var WORLD_TESTS = {
    "harbour-honey": harbour({
      id: "harbour-honey", name: "The Sticky Shortcut", seed: 1301,
      line: "Honey slows you down. Go round it, wade in for the Golden Croissant, or grow big enough to swallow a spill.",
      goal: "order", order: { macaron: 5 }, clearHoney: 1,
      honey: [[-1.75, .3, 1.5, .42],[1.75, -.35, 1.35, .42]],
      pieces: [["crumb",0,4.65],["macaron",-2.6,2.6],["macaron",2.7,2.1],["macaron",-2.5,-2.5],["macaron",0,-3.3],
        ["macaron",2.5,-2.8],["honeypot",-3.1,-4.8],["tea_case",2.6,-4.9],["teapot",.2,-5]],
      groups: [["crumb",46,0,4.1,1.1],["blueberry",26,-2,3.4,.7],["sugar",28,2,3.3,.7],["strawberry",12,.1,.9,.5],
        ["strawberry",14,-1.2,-2.2,.8],["egg",9,1.3,-2.4,.8],["cookie",11,0,-4.1,1.4],["muffin",4,-1.8,-4.4,.8]],
      fill: [["pretzel",8],["sugar",10]]
    }),
    "harbour-tide": harbour({
      id: "harbour-tide", name: "Tea at High Tide", seed: 1302, time: 90,
      line: "Grow with macarons on the dry boards. Clear either honey spill and meet both crates on the marked water lanes.",
      goal: "order", order: { macaron: 4, float_crate: 2, mug: 1 }, clearHoney: 1,
      honey: [[.65,.05,1.3,.39],[-2.52,-1.85,1.06,.42]],
      pieces: [["crumb",0,4.65],["jam",2.55,-2.9],["soda",-2.1,-.8],["mug",1.1,-3.9]],
      drifts: [[-1.4,-3.9,1.55],[1.3,-4.9,1.45]],
      groups: [["crumb",64,0,4.18,1.16],["sugar",41,-1.75,2.45,.97],
        ["blueberry",35,1.7,2.45,.96],["macaron",15,-1,1.45,.95],["cookie",13,1.8,-1.4,1.1]],
      fill: [["strawberry",12],["egg",12],["cupcake",10],["muffin",6]]
    }),
    "harbour-finale": harbour({
      id: "harbour-finale", name: "Last Van at the Lighthouse", seed: 1303, time: 150,
      line: "Eat enough to reveal the whole harbour. Swallow the lighthouse to open the route to my van.",
      goal: "finale", honey: [[0,-.35,1.06,.45]],
      pieces: [["crumb",0,4.65],["soda",-1.3,.2],["loaf",2.7,-3.75],["teapot",-2.5,-4.25],
        ["mug",2,-1.15],["jam",-1.8,-2.6]],
      groups: [["crumb",65,0,4.15,1.25],["sugar",43,-1.8,2.4,1.13],
        ["blueberry",36,1.7,2.1,1.02],["macaron",22,-1.9,-.8,1.17],["cookie",16,2.05,-1.55,1.04]],
      fill: [["egg",12],["cupcake",12],["muffin",11],["croissant",9],["scone",10]],
      town: { w:26,h:38,opensAt:12,landmark:"lighthouse",
        pieces: [["lighthouse",8,-9],["golden",11,-11.5],["van",-.2,-15,.4],["boat",-9,-11,1.15],["boat",-9,-4,.8],
          ["boat",-9,5,.45],["cottage",8,3],["cottage",8.5,9],["cottage",7,14],["cottage",3.1,-9],
          ["oak",4,-5],["oak",7,-3],["oak",-3,-13],["oak",10,5]],
        groups: [["crate",17,5,7,2.3],["barrel",16,-5,-11,2.5],["hay",11,-6,9,2.2]],
        fill: [["flowers",20],["lamp",12],["crate",15],["hay",12],["bench",6],["bush",9],["oak",7]] }
    }),
    "ridge-chilli": ridge({
      id: "ridge-chilli", name: "Pepper Pete’s Dash", seed: 1401,
      line: "Swallow a chilli to speed up for five seconds. Use the long lane to reach the snacks at the far end.",
      goal: "order", order: { chilli: 1, cookie: 5, mug: 1 },
      pieces: [["crumb",0,4.65],["chilli",0,2.6],["cookie",-1.65,-3.2],["cookie",.05,-4.1],["cookie",1.65,-3.35],
        ["mug",2.45,-4.25]],
      groups: [["crumb",69,0,4.25,1.13],["chip",34,-1.55,2.15,.79],["sugar",39,1.68,2.15,.81],
        ["macaron",18,-1.7,-.65,.91],["blueberry",27,1.55,-1.0,.87]],
      fill: [["egg",6],["strawberry",12],["macaron",8],["cookie",6],["scone",3]]
    }),
    "ridge-stack": ridge({
      id: "ridge-stack", name: "Hot Cart, Cold Soda", seed: 1402, time: 90,
      line: "Eat a chilli, pop the marked soda by the stack, then swallow three crates. There’s another chilli by the far edge.",
      goal: "chain", useChilli: true, stacks: [[0,-3.45,"crate"]],
      pieces: [["crumb",0,4.65],["chilli",.3,2.6],["chilli",2.58,-2.89],["soda",.15,-2.10],["muffin",-2.7,-3.1],["mug",2.68,-4.66]],
      groups: [["crumb",72,0,4,1.24],["sugar",48,-1.74,2.16,1.12],
        ["macaron",19,1.65,.48,1.05],["cookie",15,-1.67,-.85,1.15],
        ["strawberry",20,2.49,-2.01,1.06]],
      fill: [["egg",12],["cupcake",11],["scone",9],["donut",4],["muffin",8]]
    }),
    "ridge-finale": ridge({
      id: "ridge-finale", name: "The Ridge Monster Run", seed: 1403, time: 150,
      line: "Grow on the popcorn cart, then clear the grill on the Ridge to open a route to the monster truck.",
      goal: "finale",
      pieces: [["crumb",0,4.65],["chilli",-.25,2.35],["chilli",1.2,-1.95],["soda",-2.1,.05],
        ["mug",2.6,-2.1],["cake",-2.7,-3.9],["loaf",2.6,-4.5]],
      groups: [["crumb",68,0,4.12,1.25],["sugar",44,1.76,2.34,1],
        ["chip",44,-1.8,2.39,1],["macaron",21,-1.83,-1.45,1.15],["cookie",19,1.75,-.72,1.05]],
      fill: [["egg",12],["scone",12],["cupcake",11],["croissant",8],["muffin",9]],
      town: { w:26,h:38,opensAt:13,landmark:"grill",
        pieces: [["grill",-6.7,-9.8],["golden",-10.5,-12.4],["monster",7.7,-15.4,.31],["chilli",-.3,-5.3],["chilli",-6.5,5.9],
          ["chilli",5.4,-6.1],["cottage",-8.8,4.4],["cottage",9.2,3.5],["cottage",-8.1,12],["cottage",7.8,13],
          ["oak",8.3,-5.2],["oak",-9.6,-3.55],["hay",-.4,-12.4]],
        groups: [["hay",12,-6,6,2.2],["crate",16,5,-10,2.3],["barrel",14,-5,-14,1.8]],
        fill: [["flowers",17],["lamp",12],["crate",12],["hay",12],["bench",7],["bush",10],["oak",8]] }
    })
  };

  // Production chapters reuse the six approved routes and add nine tables per world.
  function chapterLevel(make, def) {
    return make(Object.assign({ campaign: true, time: 90, par: 38 }, def, {
      pieces: (def.pieces || []).concat(def.golden ? [["golden", ...def.golden]] : [])
    }));
  }

  function harbourTable(def) { return chapterLevel(harbour,def); }
  function ridgeTable(def) { return chapterLevel(ridge,def); }

  var PAID_LEVELS = {
    harbour: [
      harbourTable(Object.assign({},WORLD_TESTS["harbour-honey"],{par:30,golden:[1.75,-.35]})),
      harbourTable({
        id:"harbour-lee", golden:[3.4,-.2], name:"Sheltered Side", seed:1312, target:15, par:28,
        line:"The boards beside the spill stay dry. Grow on the pier or take the sticky shortcut to the pretzels.",
        honey:[[.85,1.55,1.42,.38],[1.35,-1.28,1.18,.54]],
        pieces:[["crumb",0,4.65],["honeypot",2.32,-1.5],["mug",-2.45,-3.8],["tea_case",1.55,-4.2]],
        groups:[["crumb",54,-.4,4.3,1.08],["sugar",36,-2.18,2.5,.83],["macaron",19,-1.92,.6,1.05],
          ["pretzel",27,1.62,.32,1.16],["blueberry",24,2.15,2.65,.75],["cookie",20,.7,-3.36,1.07]],
        fill:[["egg",9],["muffin",10],["croissant",8]]
      }),
      harbourTable({
        id:"harbour-mooring", golden:[-.4,-5.4], name:"Loose at the Mooring", seed:1313, goal:"order", order:{float_crate:1,pretzel:8,teapot:1},
        line:"A loose crate, eight pretzels and the teapot. Meet the crate as it comes back around.",
        drifts:[[-.5,-3.45,2.45]],
        pieces:[["crumb",0,4.65],["honeypot",-2.6,-4.55],["teapot",2.15,-3.0]],
        groups:[["crumb",59,0,4.2,1.2],["sugar",34,-1.9,2.5,1],["pretzel",24,1.9,1.7,1.12],
          ["macaron",21,-1.65,-.65,1.03],["cookie",16,1.6,-1.3,1.05]],
        fill:[["egg",12],["strawberry",12],["scone",9],["muffin",7]]
      }),
      harbourTable(Object.assign({},WORLD_TESTS["harbour-tide"],{par:41,golden:[-3.3,-5.2]})),
      harbourTable({
        id:"harbour-honey-tea", golden:[-3.4,3.6], name:"Honey for Tea", seed:1315, goal:"order", order:{honeypot:2,pretzel:7,teapot:1},
        line:"I need two honey jars, a teapot and seven pretzels. The purple syrup shrinks things that are a little too big.",
        pieces:[["pickup_syrup",-.4,-3.5],["crumb",0,4.65],["honeypot",-2.6,1.2],["honeypot",2.42,-2.9],["teapot",-1.3,-4.18],
          ["mug",2.6,-.7],["tea_case",.58,-4.72]],
        honey:[[0,1,.98,.45]],
        groups:[["crumb",63,0,4.15,1.16],["blueberry",35,1.96,2.5,1],["pretzel",29,-1.9,2.55,1.05],
          ["macaron",20,-1.8,-1.08,1.25],["cookie",20,1.96,-1.43,1.08]],
        fill:[["strawberry",14],["cupcake",11],["scone",8],["muffin",7]]
      }),
      harbourTable({
        id:"harbour-jar-trail", golden:[-3.4,-2.2], name:"The Runaway Jar Trail", seed:1316, goal:"order", order:{honeypot:3}, clearHoney:2,
        line:"Clear two spills and collect three jars. The far spill needs a larger hole.",
        honey:[[-1.45,1.25,1.25,.39],[1.42,-.98,1.4,.61]],
        pieces:[["pickup_syrup",.6,-3.2],["crumb",0,4.65],["honeypot",-1.42,.3],["honeypot",1.42,-2.1],["honeypot",-.3,-4.5],
          ["soda",-2.65,-1.2],["tea_case",1.9,-3.92]],
        groups:[["crumb",68,0,4.2,1.28],["sugar",41,-2.08,2.5,.9],["pretzel",34,1.77,2.2,1.04],
          ["cookie",22,-1.73,-2.9,1.14],["macaron",23,2.1,-.2,1.15]],
        fill:[["egg",13],["muffin",11],["donut",9],["scone",10]]
      }),
      harbourTable({
        id:"harbour-three-berths", golden:[3.4,-4.3], name:"Three Berths", seed:1317, goal:"order", order:{float_crate:3,macaron:5,mug:1},
        line:"Three crates are drifting at different berths. Start with the near one and work down the pier.",
        drifts:[[-1.5,.54,1.35],[1.45,-1.75,1.58],[-.3,-4.28,2.45]],
        honey:[[2.05,1.2,.68,.44]],
        pieces:[["crumb",0,4.65],["mug",2.9,-3.2],["honeypot",-2.68,-4.8]],
        groups:[["crumb",62,0,4.23,1.28],["pretzel",34,-1.9,2.56,.92],["macaron",22,1.8,2.14,1.08],
          ["cookie",14,-2.44,-1.4,1.03],["scone",15,.22,-3.28,1.17]],
        fill:[["sugar",27],["cupcake",13],["egg",9],["muffin",8]]
      }),
      harbourTable({
        id:"harbour-pier-sweep", golden:[-.6,-5.5], name:"Pier Sweep", seed:1318,target:28,time:105,par:45,
        line:"Work up through both tea trays so the cases and cargo on the far pier fit.",
        drifts:[[-1.7,-2.28,1.36],[1.52,-3.16,1.45]],
        honey:[[-1.13,.78,.98,.39],[1.37,-1.22,.88,.57]],
        pieces:[["pickup_whisk",2.9,.9],["crumb",0,4.65],["honeypot",2.1,-.3],["tea_case",-2.35,-4.45],["tea_case",1.2,-4.54],["teapot",2.7,-2.04]],
        groups:[["crumb",73,0,4.16,1.3],["blueberry",32,-1.83,2.4,1],["pretzel",29,1.83,2.36,1.1],
          ["macaron",23,-2.07,-.48,1.18],["cookie",24,1.22,-1.26,1.28]],
        fill:[["egg",13],["donut",13],["muffin",13],["loaf",8],["scone",12]]
      }),
      harbourTable({
        id:"harbour-pantry", name:"Captain’s Pantry", seed:1319,goal:"order",order:{jam:2,cream:2,butter:2},time:95,
        counter:"pantry",table:{w:7.5,h:11.4},golden:[1.6,-4.52],
        line:"A smaller pantry with two of everything for the tea service. Start on the sugar shelf.",
        pieces:[["pickup_whisk",0,1.1],["crumb",0,4.65],["jam",-2.1,1.08],["cream",2,1.25],["butter",-2.05,-1.8],
          ["jam",1.85,-2.28],["cream",-1.56,-4.31],["butter",2.45,-3.37],["teapot",.22,-3.1]],
        groups:[["crumb",63,0,4.12,1.07],["sugar",37,-1.82,2.6,.89],["pretzel",27,1.78,2.81,1.1],
          ["macaron",20,-1.76,-.5,.81],["cookie",17,1.54,-.36,.95]],
        fill:[["egg",13],["scone",13],["muffin",9],["croissant",10]]
      }),
      harbourTable({
        id:"harbour-neap", golden:[.05,.3], name:"Neap Tide", seed:1320,goal:"order",order:{float_crate:2,tea_case:1},clearHoney:1,par:45,
        line:"Two drifting crates and a display case. The tight middle lane opens when you can clear honey.",
        honey:[[.05,.3,1.63,.6]],drifts:[[-1.3,-2.3,1.47],[1.38,-3.6,1.56]],
        pieces:[["pickup_syrup",-2.6,-3.7],["crumb",0,4.65],["honeypot",-2.72,-.5],["tea_case",-1.34,-4.9],["mug",2.65,-1.66]],
        groups:[["crumb",68,0,4.16,1.27],["sugar",42,-1.84,2.56,.9],["pretzel",35,1.82,2.38,.94],
          ["macaron",22,-2,-.83,.96],["cookie",25,1.91,-.98,1.07]],
        fill:[["scone",13],["strawberry",14],["egg",10],["muffin",11],["croissant",8]]
      }),
      harbourTable({
        id:"harbour-last-loading", name:"Last Loading Call", seed:1321, goal:"order", order:{honeypot:2,jam:2}, time:85, par:45, docks:true,
        line:"Four crates are crossing between the docks with my order on top. Catch each one as it turns.",
        drifts:[[0,2.1,2.5,{cargo:"honeypot",rate:.75,phase:0}],[0,.3,2.5,{cargo:"jam",rate:.85,phase:3.14}],
          [0,-1.5,2.5,{cargo:"honeypot",rate:.95,phase:1.2}],[0,-3.3,2.5,{cargo:"jam",rate:1.05,phase:4.2}],
          [0,-5.1,2.5,{cargo:"golden",rate:1.25,phase:2.2}]],
        pieces:[["crumb",0,4.65]],
        groups:[["crumb",50,0,4.6,1.1],["sugar",30,-2.4,4.3,.8],["blueberry",30,2.4,4.3,.8],["macaron",8,0,3.2,1.8],
          ["strawberry",14,-1.5,1.2,1],["egg",10,1.5,1.2,1],["pretzel",14,-1.5,-.6,1.1],["cookie",7,1.4,-.6,1.1],
          ["cookie",8,-1.4,-2.4,1.1],["scone",5,1.6,-2.4,1.1],["muffin",6,-1.4,-4.2,1.1],["croissant",5,1.6,-4.2,1.1]],
        fill:[["pretzel",8],["strawberry",8]]
      }),
      harbourTable(Object.assign({},WORLD_TESTS["harbour-finale"],{par:88}))
    ],
    ridge: [
      ridgeTable(Object.assign({},WORLD_TESTS["ridge-chilli"],{par:23,golden:[3.3,5.2]})),
      ridgeTable({
        id:"ridge-long-lane",name:"Across the Cart",seed:1412,goal:"order",order:{lime:10,muffin:2,chilli:1},
        time:60,par:30,table:{w:12,h:7},start:{x:-4.8,y:0},golden:[.2,-3.05],
        line:"Limes and a muffin sit at both ends of the cart. There’s one chilli in the middle, so pick your crossing.",
        pieces:[["crumb",-4.8,0],["chilli",0,0],["muffin",-5.3,-2.7],["muffin",5.3,2.6],
          ["lime",-5.2,2.7],["lime",-4.2,2.9],["lime",-3.3,2.3],["lime",-3.4,-2.5],["lime",-2.5,-2.9],
          ["lime",5.4,-2.6],["lime",4.3,-2.9],["lime",3.4,-2.4],["lime",4.3,2.9],["lime",3.2,2.5],["lime",5.4,0],
          ["bowl",-.1,2.4],["mug",-1.6,-2.2],["mug",1.8,-2.2],["loaf",2.1,2.8]],
        groups:[["crumb",42,-4.6,0,1],["popcorn",30,-3.1,.7,.8],["sugar",20,-4,-1.5,.6],["egg",5,-2.4,1.4,.7],
          ["cookie",5,-.9,-.9,.7],["cookie",5,1.2,.8,.7],["popcorn",24,4,.9,.8],["macaron",8,3.6,-.9,.8],["scone",4,4.4,-1.4,.7]],
        fill:[["sugar",10],["strawberry",8]]
      }),
      ridgeTable({
        id:"ridge-first-stack", golden:[-.85,-3.65],name:"Crate Practice",seed:1413,goal:"chain",stacks:[[-.85,-2.62,"pepper_crate"]],
        line:"Get big enough for the soda first. It will topple the whole stack when it pops.",
        pieces:[["crumb",0,4.65],["soda",-.85,-1.39],["lime",-2.68,.65],["chilli",1.93,2.48],["bowl",2.54,-3.6]],
        groups:[["crumb",58,0,4.21,1.2],["popcorn",36,1.83,2.39,1.04],["sugar",31,-1.93,2.44,.91],
          ["cookie",20,1.59,-.79,1.12],["macaron",21,-2.06,-.85,1.03]],
        fill:[["egg",11],["strawberry",16],["muffin",11],["scone",10]]
      }),
      ridgeTable({
        id:"ridge-two-stalls", golden:[0,-2.4],name:"Two Stall Shuffle",seed:1414,goal:"chain",
        stacks:[[-2.1,-1.65,"pepper_crate"],[1.99,-3.69,"pepper_crate"]],par:47,
        line:"Each stall has a soda by its crates. Pick a stack and open a route to the other.",
        pieces:[["pickup_syrup",0,-.7],["crumb",0,4.65],["soda",-2.1,-.37],["soda",1.98,-2.48],["chilli",.38,1.28],["mug",-2.42,-4.41]],
        groups:[["crumb",63,0,4.11,1.2],["popcorn",48,-1.87,2.48,1.02],["lime",29,1.81,2.1,1],
          ["cookie",19,1.62,-.74,1.08],["macaron",22,-1.5,-2.96,1.04]],
        fill:[["egg",12],["strawberry",18],["muffin",12],["scone",10],["croissant",6]]
      }),
      ridgeTable({
        id:"ridge-popcorn-order",name:"Popcorn and Lime",seed:1415,goal:"order",order:{popcorn:28,lime:6},
        time:70,par:34,table:{w:8,h:10.5},start:{x:0,y:4.1},golden:[-3.3,-4.6],
        line:"Most of the popcorn is boxed up in the crates. Pop a soda to knock them over, then sweep up the spill.",
        stacks:[[-2.2,-.5,"pepper_crate",["popcorn",16]],[2.1,-3,"pepper_crate",["popcorn",16]]],
        pieces:[["crumb",0,4.1],["soda",-2.2,.85],["soda",2.1,-1.7],["lime",-3.4,3.2],["lime",3.4,2.4],["lime",3.3,.2],
          ["lime",-.4,-1.6],["lime",-3.3,-2.6],["lime",-1,-4.5],["lime",3.4,-4.6],["mug",.3,-4]],
        groups:[["crumb",48,0,3.7,1.1],["sugar",30,1.9,2.6,.8],["popcorn",8,-1.7,2.7,.7],["egg",7,.5,1.1,.8],
          ["macaron",8,1.2,-.4,.9],["cookie",9,-1.3,-3,1],["scone",4,2.9,-.6,.7],["muffin",3,.6,-2.8,.8]],
        fill:[["strawberry",12],["sugar",10]]
      }),
      ridgeTable(Object.assign({},WORLD_TESTS["ridge-stack"],{
        par:43,golden:[-3.3,.4],stacks:[[0,-3.45,"pepper_crate"]]
      })),
      ridgeTable({
        id:"ridge-sampler", golden:[0,.2],name:"Four Corners",seed:1417,target:28,time:95,
        line:"Snack pockets sit in each corner. Take a chilli across the middle when you are ready to switch sides.",
        pieces:[["pickup_whisk",-.9,-2.7],["crumb",0,4.65],["chilli",-.48,2.25],["chilli",.39,-1.35],["soda",2.56,-1.06],
          ["bowl",-2.49,-4.44],["loaf",2.24,-3.06]],
        groups:[["crumb",56,0,4.25,1.15],["popcorn",50,-2.2,2.72,.91],["lime",36,2.1,2.31,1.03],
          ["cookie",25,-2.05,-2.15,1.29],["scone",25,2.17,-3.78,1.15]],
        fill:[["sugar",30],["strawberry",16],["egg",14],["muffin",11],["cupcake",10]]
      }),
      ridgeTable({
        id:"ridge-rattle", golden:[.6,-1.9],name:"Market Rattle",seed:1418,goal:"chain",time:108,par:50,useChilli:true,
        stacks:[[-2.54,-.5,"pepper_crate"],[2.27,-1.8,"pepper_crate"],[-.95,-4.27,"pepper_crate"]],
        line:"Three stacks, three sodas. Work up the market and take a chilli for the middle crossing.",
        pieces:[["pickup_syrup",2.7,-3.2],["crumb",0,4.65],["soda",-2.54,.79],["soda",2.27,-.51],["soda",-.95,-2.94],
          ["chilli",-.1,2.55],["chilli",1.55,1.36],["mug",2.59,-4.2]],
        groups:[["crumb",65,0,4.12,1.25],["popcorn",43,-1.94,2.46,.93],["lime",32,2.08,2.25,1.12],
          ["macaron",24,-1.8,-2.21,1.07],["cookie",24,1.6,-3.16,1.12]],
        fill:[["egg",14],["strawberry",18],["muffin",12],["scone",11],["croissant",8],["loaf",5]]
      }),
      ridgeTable({
        id:"ridge-lanterns",name:"Night Market",seed:1419,night:true,goal:"order",order:{popcorn:20,lime:10,mug:2},
        time:75,par:38,golden:[-3.3,-5.3],pools:[[-1.9,2.3,1.35],[1.9,.5,1.35],[-1.8,-1.7,1.35],[1.8,-3.9,1.4]],
        line:"Everything on the order is under a lantern. Cross from light to light, and don’t forget the dark corners.",
        pieces:[["crumb",0,4.65],["chilli",0,1.4],["soda",0,-.6],["mug",-1.8,-1.7],["mug",1.8,-3.9],["loaf",-2.9,-3.9],["cake",2.9,3.4]],
        groups:[["crumb",50,0,4.4,1.1],["popcorn",16,-1.9,2.3,.8],["sugar",22,-1.9,2.3,1],["lime",8,1.9,.5,.9],["macaron",7,1.9,.5,1.1],
          ["popcorn",14,-1.8,-1.7,1],["cookie",8,-1.8,-1.7,1.2],["lime",6,1.8,-3.9,1],["scone",5,1.8,-3.9,1.2]],
        fill:[["egg",9],["strawberry",14],["muffin",4],["croissant",4]]
      }),
      ridgeTable({
        id:"ridge-switchback",name:"Pepper Switchback",seed:1420,table:{w:6.7,h:12.7},goal:"order",
        order:{chilli:3,lime:8,loaf:2},time:105,par:45,golden:[1.8,-5.53],
        line:"Use the short boosts between tight bends. Grow through the limes before heading for the far loaves.",
        pieces:[["pickup_whisk",0,1.2],["crumb",0,4.65],["chilli",-.58,3.18],["chilli",1.73,.64],["chilli",-1.86,-2.45],["chilli",-.55,-3.64],
          ["loaf",-1.8,-4.75],["loaf",1.75,-4.17],["chilli",.25,-4.75]],
        groups:[["crumb",62,0,4.12,1.1],["popcorn",41,-1.58,2.62,.91],["lime",34,1.36,1.93,1],
          ["cookie",20,-1.49,-.59,.87],["macaron",24,1.38,-1.15,1.12]],
        fill:[["egg",12],["strawberry",14],["donut",11],["muffin",11],["scone",10]]
      }),
      ridgeTable({
        id:"ridge-loading", golden:[-3.35,1.2],name:"Last Cart Out",seed:1421,target:33,time:112,par:48,stacks:[[1.35,-3.47,"pepper_crate"]],
        line:"Clear the cart for the monster run. Pop the soda when you can reach the last stack.",
        pieces:[["pickup_syrup",-1.2,-3.4],["crumb",0,4.65],["chilli",-.35,2.84],["chilli",2.34,1.36],["soda",1.35,-2.23],["loaf",-2.34,-4.39],
          ["bowl",-2.63,-2.29],["cake",-.1,-4.66]],
        groups:[["crumb",62,0,4.11,1.24],["popcorn",45,-1.88,2.47,1.17],["lime",33,1.98,2.25,1.06],
          ["cookie",23,-1.87,-.54,1.15],["macaron",25,1.83,-.74,1.11]],
        fill:[["egg",14],["strawberry",19],["scone",12],["croissant",12],["muffin",12],["loaf",7]]
      }),
      ridgeTable(Object.assign({},WORLD_TESTS["ridge-finale"],{
        par:91,town:Object.assign({},WORLD_TESTS["ridge-finale"].town,{
          pieces:WORLD_TESTS["ridge-finale"].town.pieces.concat([["pepper_stall",8.8,-.7],["pepper_stall",-8.3,1.6]])
        })
      }))
    ]
  };

  var BLITZ = {
    bakery: BAKERY_BLITZ,
    harbour: harbour({
      id:"harbour-blitz",name:"Harbour Blitz",mode:"blitz",seed:1330,time:90,
      table:{w:10,h:16},start:{x:0,y:6.5},
      line:"Fill your score in 90 seconds. Grow around the honey, then sweep the far end of the pier.",
      honey:[[-1.45,2.6,1.45,.43],[1.45,-1.75,1.68,.59]],drifts:[[-2.1,-2.82,1.9],[1.9,-4.7,2.17]],
      pieces:[["crumb",0,6.5],["honeypot",-3.3,1.3],["soda",-.55,-2.1],["tea_case",-3.27,-5.55],
        ["tea_case",.45,-6.15],["teapot",2.58,-3.51],["mug",3.12,1.21]],
      groups:[["crumb",81,0,5.7,1.3],["sugar",55,-2.85,4.1,1.05],["pretzel",42,2.35,4.02,1.3],
        ["macaron",31,-2.35,.33,1.31],["cookie",28,2.44,-1.23,1.39],["muffin",21,-1.78,-4.58,1.45]],
      fill:[["egg",17],["strawberry",24],["scone",17],["donut",12],["loaf",8],["croissant",14]]
    }),
    ridge: ridge({
      id:"ridge-blitz",name:"Ridge Blitz",mode:"blitz",seed:1430,time:90,
      table:{w:10,h:16},start:{x:0,y:6.5},
      line:"Score what you can in 90 seconds. Use the chillies to cross between crate stacks.",
      stacks:[[-2.84,-2.41,"pepper_crate"],[2.48,-4.21,"pepper_crate"]],
      pieces:[["crumb",0,6.5],["chilli",-.28,4.65],["chilli",2.38,2.32],["chilli",-2.31,-.12],
        ["soda",-2.82,-1.18],["soda",2.48,-2.88],["cake",-2.69,-5.81],["bowl",1.8,-6.15],["loaf",.5,-4.63]],
      groups:[["crumb",80,0,5.82,1.3],["popcorn",49,-2.45,3.88,1.14],["lime",43,2.5,3.52,1.12],
        ["macaron",27,-2.21,-.04,1.34],["cookie",25,2.27,-.57,1.3],["muffin",23,-1.6,-4.5,1.45]],
      fill:[["egg",17],["sugar",26],["strawberry",25],["scone",17],["croissant",14],["loaf",9],["cupcake",14]]
    })
  };

  // The clock and par for every campaign table, [seconds, par], in play order.
  // Tuned with dev/sim.js: the careful bot should use 40 to 55% of the clock
  // in Bakery Hills, 50 to 65% in Honey Harbour and 55 to 70% in Chilli Ridge.
  var BIG_GOLDEN = 1.4;
  var CLOCKS = {
    bakery: [[70,35], [55,24], [60,41], [40,20], [60,29], [65,31], [70,34], [90,45], [65,33], [60,32], [70,36], [198,120]],
    harbour: [[75,34], [75,35], [80,39], [75,37], [70,36], [65,34], [65,34], [85,46], [60,33], [75,41], [65,37], [180,115]],
    ridge: [[60,28], [70,34], [55,26], [70,35], [60,32], [50,26], [60,31], [60,34], [55,29], [50,29], [85,49], [180,123]]
  };
  [["bakery",LEVELS,6],["harbour",PAID_LEVELS.harbour,1],["ridge",PAID_LEVELS.ridge,1]].forEach(function (row) {
    row[1].forEach(function (level, i) {
      var clock = CLOCKS[row[0]][i];
      if (clock) { level.time = clock[0]; level.par = clock[1]; }
      // From here on the Golden Croissant is bigger: it needs a size 5 hole.
      level.bigGolden = i >= row[2] && i < 11;
    });
  });

  function cameraPlace(art,w,h,name,pieces,groups,fill) {
    return {art:art,w:w,h:h,place:name,pieces:pieces,groups:groups,fill:fill};
  }
  var kitchen = cameraPlace("place_kitchen",16,22,"Mabel’s kitchen",
    [["wooden_spoon",-.7,4.4],["saucepan",1.7,3.8],["flour_sack",-2.5,2.4],["stool",3.5,-1],
     ["bread_basket",-3.8,-1.1],["kitchen_table",.4,-4.6],["oven",-4.65,-7.6],["fridge",4.8,-7.3]],
    [["crumb",22,0,5.4,1.7],["cookie",8,2.4,1.5,1.6]],
    [["scone",5],["loaf",6],["muffin",6],["bowl",3],["toaster",2]]);
  var pier = cameraPlace("place_pier",16,22,"the pier",
    [["bait_bucket",.6,4],["bollard",1.45,2.4],["fish_crate",-2.4,.9],["lobster_pot",3.4,.6],
     ["deckchair",-4,-2],["parasol",3.9,-3],["ice_cream_cart",-.5,-5.2],["ticket_hut",3.9,-8]],
    [["shell",32,-1,6.0,1.5],["lemon",25,2.1,5.1,1.5]],
    [["oyster",16],["fish_chips",16],["ships_bell",12],["buoy",10],["rope_coil",15],["lifebuoy",9]]);
  pier.playWidth = 13.4;
  var street = cameraPlace("place_market",16,22,"the market street",
    [["melon",.75,4.6],["market_stool",2.1,3.2],["spice_sack",-2.5,2.7],["cafe_table",3.3,-.7],
     ["lantern_post",-4.4,-.5],["hand_cart",2.2,-3.4],["scooter",-3.2,-5.6],["noodle_stall",3.25,-7.6]],
    [["nacho",38,.8,5.4,1.7],["corn",20,-2.9,4.2,1.5]],
    [["taco",18],["skewer",16],["hot_sauce",16],["spice_jar",13],["paper_lantern",10],["pepper_wreath",10]]);
  var boardOpeners = {
    layer_cake_board: wedding,
    layer_tray: {table:{w:6,h:8},start:{x:0,y:2.8},place:"the baking tray",
      groups:[["crumb",39,0,2.45,1.3],["sugar",20,-1.3,1.4,.75],["cookie",17,1.2,.1,.85],["muffin",12,0,-1.55,.97]]},
    layer_tea_table: {table:{w:6,h:8},start:{x:0,y:2.8},place:"the tea table",
      groups:[["shell",43,0,2.45,1.4],["lemon",24,-1.33,.9,.78],["oyster",23,1.22,.18,1.04],["fish_chips",18,0,-1.8,1.02]]},
    layer_popcorn_cart: {table:{w:6,h:8},start:{x:0,y:2.8},place:"the popcorn cart",
      groups:[["popcorn",36,0,2.55,1.11],["nacho",34,-1.22,.98,.79],["taco",22,1.23,-.21,1.03],["corn",17,0,-1.65,.97]]},
  };
  function reveal(place,model,opensAt,addTime,scale,offset,reset) {
    return Object.assign({},place,{model:model,opensAt:opensAt,addTime:addTime,shrinkHole:reset,
      at:{x:offset || 0,y:place.h === 38 ? 1.5 : place.h / 2 - 2.1,scale:scale},
      enter:{x:0,y:place.h === 38 ? 4 : place.h / 2 - 3.5},
      toast:"Zoom out! You found " + place.place});
  }
  function layered(level,art,layers) {
    var opening=boardOpeners[art];
    return Object.assign({},level,{
      town:null,landmark:level.town?.landmark,art:art,table:opening.table,start:opening.start,
      place:opening.place,pieces:opening.pieces,groups:opening.groups,fill:opening.fill,
      stacks:null,drifts:null,honey:null,layers:layers
    });
  }
  function finalPlace(level,art) {
    return Object.assign({},level.town,{art:art,place:level.town.place ||
      (level.world === "harbour" ? "Honey Harbour" : "Chilli Ridge")});
  }
  function moveGolden(level,place) {
    return Object.assign({},place,{pieces:place.pieces.concat(level.pieces.filter(function (p) {
      return p[0] === "golden";
    }))});
  }
  var bakeryFinal = LEVELS[11], oldBake = LEVELS[7];
  var counterStage = Object.assign({},oldBake,{w:9,h:14,art:"bakery-counter",oven:true,place:"Mabel’s counter"});
  wedding.art = "layer_cake_board";
  wedding.layers[0].art = "bakery-counter";
  var trayReveal = reveal(counterStage,"tray_model",4.9,0,.30,-.5,false);
  trayReveal.at.y = -3.38;
  LEVELS[7] = layered(oldBake,"layer_tray",[trayReveal]);
  function trim(section,ratio) {
    return Object.assign({},section,{
      groups:(section.groups || []).map(function ([type,count,...position]) { return [type,Math.ceil(count*ratio),...position]; }),
      fill:(section.fill || []).map(function ([type,count]) { return [type,Math.ceil(count*ratio)]; })
    });
  }
  var bakeryTown = trim(finalPlace(bakeryFinal,"bakery-town"),.49);
  LEVELS[11] = Object.assign(trim(bakeryFinal,.70),{town:null,art:"bakery-counter",place:"Mabel’s counter",target:78,
    layers:[reveal(kitchen,"counter_model",10,12,.30,0,false),
      reveal(bakeryTown,"room_model",32,0,.22,0,true)]});
  var oldPier = PAID_LEVELS.harbour[7], oldStreet = PAID_LEVELS.ridge[10];
  PAID_LEVELS.harbour[7] = layered(oldPier,"layer_tea_table",
    [reveal(moveGolden(oldPier,pier),"tea_model",4.9,0,.30,0,false)]);
  PAID_LEVELS.ridge[10] = layered(Object.assign({},oldStreet,{target:25}),"layer_popcorn_cart",
    [reveal(moveGolden(oldStreet,street),"cart_model",5.2,0,.30,0,false)]);
  var harbourFinal = PAID_LEVELS.harbour[11], ridgeFinal = PAID_LEVELS.ridge[11];
  PAID_LEVELS.harbour[11] = layered(harbourFinal,"layer_tea_table",[
    reveal(pier,"tea_model",5.2,10,.30,0,false),
    reveal(finalPlace(harbourFinal,"harbour-town"),"pier_model",31,0,.22,0,true)]);
  PAID_LEVELS.ridge[11] = layered(ridgeFinal,"layer_popcorn_cart",[
    reveal(street,"cart_model",5.4,20,.30,0,false),
    reveal(finalPlace(ridgeFinal,"ridge-town"),"market_model",33,0,.22,0,true)]);
  var EAT_IT_ALL = layered({id:"eat-it-all",name:"Eat It All",host:"Mabel Crumb",seed:2211,
    time:190,par:130,target:115,bonus:true,line:"Start on my cake board. Then see how far out you can go."},
    "layer_cake_board",[
      reveal(Object.assign(trim(counterStage,.34),{oven:false}),"cake_board",4.1,15,.30,2.5,false),
      reveal(kitchen,"counter_model",12.8,15,.30,0,true),
      reveal(trim(bakeryTown,.55),"room_model",35,15,.22,0,true)]);
  EAT_IT_ALL.pieces = [["sprinkle",0,2]];
  EAT_IT_ALL.groups = trim(boardOpeners.layer_cake_board,.40).groups;

  // The Christmas table. It is its own game: no campaign stars, and it ends
  // when the tree goes down.
  var CHRISTMAS_FOOD = ["gingerbread","candy_cane","carrot","milk","bauble","gift_small","gift_large","toy_train","armchair","xmas_tree"];
  var livingRoom = Object.assign(cameraPlace("place_christmas",16,22,"Mabel’s living room",
    [["xmas_tree",0,-5.2],["armchair",-5.4,1.2,.35],["armchair",5.2,4.6,-.4],
     ["figurine_corgi",-2.2,-8.9,.2],["figurine_barkbq",2.3,-8.8,-.2],["figurine_waffle",-5.6,-6.2,.3],["figurine_booklava",5.5,-6.4,-.3],
     ["gift_small",-1.85,-4.4],["gift_small",1.8,-4.2,.3],["gift_small",.5,-3.2,.1],["gift_small",-.9,-7,.2],["gift_small",1.5,-6.6],
     ["cake",3.8,.6]],
    [["candy_cane",20,0,5.4,1.6],["bauble",18,-3.2,5,1.6],["gift_small",16,2.6,3.2,1.6],["bauble",14,2.6,-.8,1.5],
     ["gift_large",8,-3.6,-1.2,2],["gift_large",7,4.8,-2.6,1.8],["gift_large",5,-5.4,-9,1.8],["gift_large",4,5.4,-9.2,1.6]],
    [["gingerbread",20],["cookie",10],["bauble",10],["mug",8],["gift_small",12],["cupcake",8],["gift_large",4]]),
    {toys:[["toy_train",0,-5.2,3.1,3.1]]});
  var CHRISTMAS = {id:"christmas",name:"The Night Before Christmas",host:"Mabel Crumb",seed:2512,christmas:true,
    time:120,par:75,goal:"prop",prop:"xmas_tree",savour:1.1,art:"layer_supper_tray",place:"Santa’s supper tray",
    line:"That’s Santa’s supper you’re eyeing up! Be quick. He lands in two minutes.",
    table:{w:6,h:8},start:{x:0,y:2.8},
    pieces:[["milk",-1.75,-2.7],["carrot",1.7,-2.2,.5],["carrot",1.9,-2.7,.3],["milk",1.5,-3.3]],
    groups:[["crumb",46,0,2.5,1.4],["sprinkle",30,-1.5,1.2,.8],["sugar",16,1.5,1.2,.7],["candy_cane",14,-1.3,-.4,.9],
      ["cookie",12,1.3,-.5,.8],["gingerbread",16,0,-2.1,1.2]],
    layers:[reveal(livingRoom,"supper_model",7.4,0,.30,0,false)]};

  var LOCAL_FOOD = {
    harbour:["shell","lemon","oyster","fish_chips","ships_bell","buoy","rope_coil","lifebuoy"],
    ridge:["nacho","hot_sauce","spice_jar","taco","corn","paper_lantern","skewer","pepper_wreath"]
  };
  function regionalFood(level,section) {
    var options=LOCAL_FOOD[level.world];
    if (!options || !level.campaign || /town$/.test(section.art || "")) return;
    var protectedIds = new Set(["crumb",...Object.keys(level.order || {})]);
    function replacement(id) {
      if (protectedIds.has(id) || options.includes(id) || PROPS[id].special) return id;
      var original = PROPS[id];
      return options.reduce(function (best,type) {
        function difference(food) {
          var p=PROPS[food];
          return Math.abs(Math.log(p.mass/original.mass)) + 1.4*Math.abs(Math.log(p.minRadius/original.minRadius));
        }
        return difference(type)<difference(best) ? type : best;
      },options[0]);
    }
    ["groups","fill"].forEach(function (key) {
      section[key]=(section[key] || []).flatMap(function (row) {
        var type=replacement(row[0]);
        if (type===row[0]) return [row];
        return [[type,row[1],...row.slice(2)]];
      });
    });
  }
  Object.values(PAID_LEVELS).flat().forEach(function (level) {
    regionalFood(level,level);
    (level.layers || []).forEach(function (layer) { regionalFood(level,layer); });
  });
  [["toy_ant",LEVELS,[4,8]],["toy_crab",PAID_LEVELS.harbour,[3,7]],
   ["toy_truck",PAID_LEVELS.ridge,[5,10]]].forEach(function ([type,levels,indices]) {
    indices.forEach(function (index) {
      var level=levels[index], stage=level.layers?.at(-1) || level;
      stage.toys = type === "toy_ant"
        ? [-.68,-.34,0,.34,.68].map(function (x,i) { return [type,x,2.7+i*.13,0,.39]; })
        : [[type,type==="toy_crab" ? 1.4 : -1.30,-.30,type==="toy_truck" ? .94 : 0,1.02]];
      if (type==="toy_truck") {
        stage.pieces=(stage.pieces || []).concat([["pepper_crate",-1.30,-1.58]]);
      }
    });
  });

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
        if (p.lane && Math.abs((p.traffic || p.drift).x - x) < p.lane + m && Math.abs(dy) < m) return false;
        if (!p.lane && dx * dx + dy * dy < m * m) return false;
      }
      return true;
    };
    function put(type, x, y, a, stage) { placed.push({ type: type, x: x, y: y, a: a, stage: stage,
      rr: PROPS[type].reachR * (type === level.prop && level.prizeScale ? level.prizeScale : type === "golden" && level.bigGolden ? BIG_GOLDEN : 1) }); }
    function section(def, area, stage) {
      if (def.cart) {
        const path = def.cart;
        put(def.prop,path.x+path.span,path.y,0,stage);
        placed[placed.length-1].cart = true;
      }
      if (def.tray) {
        for (var row=0;row<3;row++) for (var col=0;col<2;col++) {
          put("cookie",def.tray.x + (col-.5)*.62,def.tray.y + (row-1)*.62,0,stage);
          placed[placed.length-1].onTray = true;
        }
      }
      (def.pieces || []).forEach(function (p) { put(p[0], p[1], p[2], p[3] || 0, stage); });
      (def.stacks || []).forEach(function (xy) {
        for (var i = 0; i < COOKIE_STACK_SIZE; i++) {
          put(xy[2] || "cookie", xy[0], xy[1], i * .24, stage);
          placed[placed.length - 1].stackIndex = i;
        }
        // Food boxed inside the stack spills out when it falls.
        if (xy[3]) for (var b = 0; b < xy[3][1]; b++) {
          var turn = b * 2.4, far = .3 + .6 * Math.sqrt(b / xy[3][1]);
          put(xy[3][0], xy[0] + Math.cos(turn) * far, xy[1] + Math.sin(turn) * far, turn, stage);
          placed[placed.length - 1].boxedIn = xy[0] + "," + xy[1];
        }
      });
      for (const [type,x,y,span,rate,depth=0] of def.traffic || []) {
        put(type,x,y,0,stage);
        const car = placed[placed.length-1];
        car.lane = span;
        car.traffic = {x,y,span,rate,depth};
      }
      (def.drifts || []).forEach(function (drift) {
        put("float_crate", drift[0], drift[1], 0, stage);
        var p = placed[placed.length - 1];
        p.drift = { x: p.x, y: p.y, width: drift[2], rate: 1.3, phase: 0 };
        if (!drift[3]) { p.rr += drift[2]; return; }
        // A loading crate crosses on its own timing and carries something.
        Object.assign(p.drift, drift[3]);
        p.lane = drift[2];
        p.x += Math.sin(p.drift.phase) * drift[2];
        p.cargo = drift[3].cargo;
        put(p.cargo, p.x, p.y, 0, stage);
        var load = placed[placed.length - 1];
        load.rides = placed.length - 2;
        load.rr = 0;
      });
      (def.toys || []).forEach(function ([type,x,y,rise,span],i) {
        put(type,x,y,0,stage);
        placed[placed.length-1].toy={x:x,y:y,rise:rise,span:span,phase:i*.22};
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
    var W = (level.table.playWidth || level.table.w) / 2, H = level.table.h / 2;
    section(level, { x0: -W + 0.05, x1: W - 0.05, y0: -H + 0.05, y1: H - 0.05 }, 0);
    if (level.town) {
      var TW = level.town.w / 2, TH = level.town.h / 2, m = 0.9;
      section(level.town, { x0: -TW + 0.2, x1: TW - 0.2, y0: -TH + 0.2, y1: TH - 0.2,
        hole: { x0: -W - m, x1: W + m, y0: -H - m, y1: H + m } }, 1);
    }
    if (level.layers) level.layers.forEach(function (layer, n) {
      var inner = n ? level.layers[n - 1] : level.table, half = Math.max(inner.w, inner.h) * layer.at.scale / 2 + .2;
      placed = placed.filter(function (p) { return p.stage <= n; });
      var done = placed;
      placed = [];
      put(layer.model, layer.at.x, layer.at.y, 0, n + 1);
      section(layer, { x0: -(layer.playWidth || layer.w) / 2 + .05, x1: (layer.playWidth || layer.w) / 2 - .05, y0: -layer.h / 2 + .05, y1: layer.h / 2 - .05,
        hole: { x0: layer.at.x - half, x1: layer.at.x + half, y0: layer.at.y - half, y1: layer.at.y + half } }, n + 1);
      placed = done.concat(placed);
    });
    return placed;
  }

  // A side table, never indexed as a campaign level. The left-hand picnic
  // route alone contains enough mass for the prize without tipping the tray.
  var TIPPING_TRAY = {
    parent:"bakery-first-order", id:"bakery-tray-v1", name:"Mabel’s Tipping Tray", host:"Mabel Crumb",
    line:"Eat the giant muffin! Take the picnic path or fill my ticket to tip the cookie tray.",
    table:{w:7,h:10}, start:{x:0,y:3.7}, seed:402, time:60, goal:"prop", prop:"muffin",
    tray:{x:2.5,y:-1.65,delay:.45}, order:{strawberry:3,sugar:2}, prizeScale:1.24,
    pieces:[["muffin",0,-3.95],["strawberry",.6,2.55],["strawberry",1,2.2],["strawberry",1.4,1.85],
      ["sugar",1.8,1.25],["sugar",1.8,.85],["crumb",0,3.7]],
    groups:[["crumb",52,0,3.45,1.1],["chip",35,0,2.2,1.1],["blueberry",40,0,1,1.1],
      ["raspberry",44,.2,-.7,1.05],["egg",14,.25,-2.1,1.1],["macaron",12,-1.5,2.3,.98],
      ["egg",15,-2.45,1,.88],["cookie",10,-2.35,-.65,1.1],["cupcake",12,-2.3,-2.7,1.25],
      ["macaron",10,-1.35,-3.95,.75],["blueberry",22,-2.55,3.9,.85]]
  };

  // Separate from the campaign arrays, so replays never change stars or pars.
  function remix(parent, config) {
    const base = [...LEVELS,...Object.values(PAID_LEVELS).flat()].find(l => l.id === parent);
    return {
      parent, world:base.world, host:base.host, table:base.table, start:base.start,
      time:base.time, groups:base.groups, fill:base.fill, ...config
    };
  }
  var REMIXES = [
    TIPPING_TRAY,
    remix("bakery-last-delivery", {
      id:"cake-cart-v1", name:"Last Cake Cart", seed:2402, goal:"prop", prop:"cake",
      line:"Catch the cake cart! Sweep the cupcakes on the inside bend or take the whisk around the outside.",
      cart:{x:0,y:-2.55,span:2.18,rise:1.62,period:10},
      pieces:[["crumb",0,4.6],["pickup_whisk",3.2,.65],["cupcake",-.7,-2.55],
        ["cupcake",0,-2.55],["cupcake",.7,-2.55],["soda",-2.6,.9]]
    }),
    remix("harbour-honey-tea", {
      id:"bell-berth-v1", name:"Bell at the Berth", seed:2403, goal:"order",
      line:"Bring my teapot and tea case. Eat the ship’s bell to swing the bridge over the honey, or go round the edge.",
      order:{teapot:1,tea_case:1}, bridge:true, honey:[[0,0,1.5,.9]],
      pieces:[["crumb",0,4.65],["ships_bell",0,2.25],["pickup_syrup",3.1,-2.8],
        ["teapot",-1.5,-4.2],["tea_case",1.5,-4.2]],
      fill:[["lemon",22],["pretzel",30],["oyster",22],["fish_chips",14]]
    }),
    remix("harbour-three-berths", {
      id:"ferry-v1", name:"High Tide Delivery", seed:2404, goal:"order",
      line:"Meet all three cargo rafts at the docks. A missed delivery always comes back.",
      order:{float_crate:3}, docks:true, ferry:true,
      pieces:[["crumb",0,4.65],["pickup_whisk",2.85,3.4]],
      drifts:[[0,.5,2.95,{cargo:"macaron",rate:.75,phase:0}],
        [0,-1.85,2.95,{cargo:"lemon",rate:.9,phase:Math.PI}],
        [0,-4.15,2.95,{cargo:"pretzel",rate:1.1,phase:0}]]
    }),
    remix("ridge-first-stack", {
      id:"two-pops-v1", name:"Two Pops", seed:2405, goal:"chain", linked:true,
      line:"Pop the marked pair together, or take one side at a time. Swallow all six loose crates.",
      stacks:[[-2.1,-3,"pepper_crate"],[2.1,-3,"pepper_crate"]],
      pieces:[["crumb",0,4.65],["soda",-1.12,-1.7],["soda",1.12,-1.7],["chilli",2.6,3]]
    }),
    remix("ridge-rattle", {
      id:"closing-v1", name:"Market Closing", seed:2406, goal:"prop", prop:"hand_cart",
      line:"Pop the soda and clear the three crates. Then catch my trolley. A chilli helps you cut across the market.",
      cart:{x:0,y:-3.5,span:2.35,rise:1.05,period:7}, crates:3,
      stacks:[[0,-.45,"pepper_crate"]],
      pieces:[["crumb",0,4.65],["soda",0,1],["chilli",2.45,1.8],["chilli",-2.5,-1.4]]
    })
  ];

  function levelById(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id || i === id) return LEVELS[i];
    return LEVELS[0];
  }

  function createGame(opts) {
    opts = opts || {};
    var level = typeof opts.level === "object" ? opts.level : levelById(opts.level == null ? 0 : opts.level);
    if (opts.mode === "zen") level = zenLevel(level);
    var seed = opts.seed == null ? level.seed : opts.seed;
    var world = new planck.World({ gravity: { x: 0, y: 0 }, allowSleep: true });
    var W = (level.table.playWidth || level.table.w) / 2, H = level.table.h / 2;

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
    var layers = layersOf(level);
    var lip = walls(W, H);
    if (layers.length) var nextLip = walls((layers[0].playWidth || layers[0].w) / 2, layers[0].h / 2);

    function fixture(body, shape) {
      body.createFixture({ shape: shape.shape === "circle" ? new planck.Circle(shape.r) : new planck.Box(shape.w / 2, shape.h / 2), density: 1, friction: .3, restitution: .05 });
    }
    function makeBody(p,t,hidden) {
      const body = world.createBody({ type: p.stackIndex != null ? "static" : p.drift || p.traffic || p.toy || p.cart ? "kinematic" : "dynamic",
        position:{x:p.x,y:p.y}, angle:p.a, linearDamping:BALANCE.damping, angularDamping:BALANCE.damping });
      if (p.stackIndex > 0 || p.rides != null) body.setActive(false);
      fixture(body,t);
      body.setSleepingAllowed(true);
      body.setAwake(false);
      if (hidden) body.setActive(false);
      return body;
    }
    var props = layout(level, seed).map(function (p, i) {
      var t = PROPS[p.type];
      // On most tables the Golden Croissant only fits from size 5.
      var big = t.special === "golden" && level.bigGolden ? BIG_GOLDEN : 0;
      if (big) t = Object.assign({}, t, { w: t.w * big, h: t.h * big, height: t.height * big, minRadius: t.minRadius * big, reachR: t.reachR * big });
      if (p.type === level.prop && level.prizeScale) {
        big = level.prizeScale;
        t = Object.assign({}, t, { r:t.r*big, height:t.height*big, minRadius:t.minRadius*big, reachR:t.reachR*big, mass:t.mass*big*big });
      }
      var stacked = p.stackIndex != null;
      var hidden = Boolean(p.onTray || p.boxedIn || level.layers && p.stage > 0);
      var body = level.journey && p.stage > 1 ? null : makeBody(p,t,hidden);
      return { traffic:p.traffic, onTray:p.onTray, hidden: hidden, packed: null, scale: big || undefined, i: i, type: p.type, t: t, body: body, x: p.x, y: p.y, a: p.a, alive: true, stage: p.stage, fall: null,
        stackIndex: p.stackIndex, stacked: stacked, toppledAt: null, drift: p.drift,
        boxedIn: p.boxedIn, rides: p.rides, cargo: p.cargo, toy:p.toy };
    });
    var edible = 0, goldenIn = false;
    props.forEach(function (p) { edible += p.t.mass; if (p.t.special === "golden") goldenIn = true; });

    var g = {
      level: level, seed: seed, rules: RULES_VERSION, world: world, props: props, edibleMass: edible,
      time: 0, left: level.time, bonusTime: 0, status: "playing", steps: 0,
      hole: { x: level.start.x, y: level.start.y, r: BALANCE.r0, vx: 0, vy: 0, tier: 0 },
      bounds: { w: W, h: H }, stage: 0, stageAt: null, layers: layers, slide: null,
      power: null, massShift: 0, sizeShift: 0, shrunk: 1, // set when a reveal shrinks the hole with the world
      mass: 0, eaten: 0, tierAt: [0], targetAt: null, golden: false, hasGolden: goldenIn,
      frenzy: 0, frenzies: 0, recent: [], sodas: 0, finale: false, events: [], lastSwallow: null
    };

    if (level.cart) {
      g.cart = props.find(p => p.type === level.prop);
      g.crates = 0;
    }
    if (level.bridge) g.bridgeAt = null;
    if (level.linked) g.link = { due:null, second:null, fired:false };
    if (level.tray) g.tray = { tipAt:null, released:false };
    const vehicles = props.filter(p => p.traffic);
    g.toys = props.filter(function (p) { return p.toy; });
    g.toySlow = 0;
    if (level.world) {
      g.honey = (level.honey || []).map(function (patch) {
        return { x: patch[0], y: patch[1], r: patch[2], fitsAt: patch[3], cleared: false };
      });
      g.slowed = false;
      g.boostLeft = 0;
      g.landmark = false;
      g.drifters = props.filter(function (p) { return p.drift; });
    }
    if (level.goal) {
      var counts = level.order ? Object.keys(level.order) : [];
      var total = counts.reduce(function (sum, type) { return sum + level.order[type]; }, 0);
      if (level.goal === "chain") total = props.filter(function (p) { return p.stacked; }).length;
      if (level.goal === "clear") total = props.length;
      if (level.goal === "finale") total = 2;
      if (level.goal === "prop") total = 1;
      total += (level.clearHoney || 0) + (level.useChilli ? 1 : 0);
      g.goal = { kind: level.goal, total: total, progress: 0, collected: {}, toppled: false };
    }

    function reach(r) {
      var base = r * BALANCE.reach * (g.frenzy > 0 ? BALANCE.frenzyPull : 1) + BALANCE.reachAbs;
      return g.power?.type === "whisk" ? base * BALANCE.whiskReach : base;
    }
    // Shrink Syrup lets the hole take things up to this many times its radius.
    function fitScale() { return g.power?.type === "syrup" ? BALANCE.syrupFit : 1; }
    g.reach = function () { return reach(g.hole.r); };
    g.fits = function (p) {
      return (!p.t.lastBite || g.eaten === props.length-1) && !(level.crates && p === g.cart && g.crates < level.crates) && !p.hidden && !p.stacked && p.rides == null && p.t.minRadius <= g.hole.r * fitScale() &&
        (p.t.special !== "finale" || !(level.landmark || level.town?.landmark) || g.landmark);
    };
    g.speed = function () {
      var own = BALANCE.speed + BALANCE.speedPerR * g.hole.r;
      var wanted = 2 * Math.max(g.bounds.w,g.bounds.h) / BALANCE.crossTime;
      var eased = g.stageAt == null ? 1 : Math.min(1,(g.time - g.stageAt) / BALANCE.crossEase);
      return (own + Math.max(0,wanted - own) * eased) * (g.slowed ? BALANCE.honeySpeed : g.toySlow > 0 ? BALANCE.crabSpeed : 1) * (g.boostLeft > 0 ? BALANCE.chilliSpeed : 1);
    };
    g.nextMass = function () { return g.hole.tier < BALANCE.tiers - 1 ? g.massShift + tierMass(g.hole.tier + 1) : null; };
    g.tierMass = function () { return g.massShift + tierMass(g.hole.tier); };
    // Across the hole in centimetres, counting every place left behind.
    g.width = function (tier) { return tierRadius(tier == null ? g.hole.tier : tier) * 20 / g.shrunk; };
    g.size = function () { return g.hole.tier + g.sizeShift + 1; };
    g.place = function () { return g.stage ? layers[g.stage - 1].place : level.place; };

    function emit(e) { g.events.push(e); }
    g.drain = function () { var e = g.events; g.events = []; return e; };

    function swallow(p) {
      p.alive = false;
      var pos = p.rides == null ? p.body.getPosition() : props[p.rides];
      p.x = pos.x; p.y = pos.y; p.a = p.body.getAngle();
      p.fall = { t0: g.time, x: p.x, y: p.y, a: p.a, scale: (p.scale || 1) * Math.min(1, fitScale() > 1 ? g.hole.r / p.t.minRadius : 1) };
      world.destroyBody(p.body);
      p.body = null;
      g.mass += p.t.mass;
      g.eaten++;
      if (p.t.special === "model") swallowContents(p.stage - 1);

      function swallowContents(stage) {
        if (stage < 0) return;
        props.forEach(function (item) {
          if (!item.packed || item.stage !== stage) return;
          item.packed = null;
          g.mass += item.t.mass;
          g.eaten++;
          if (item.t.special === "model") swallowContents(stage - 1);
          if (item.t.special === "golden") { g.golden = true; emit({type:"golden"}); }
          if (level.goal === "clear") g.goal.progress++;
          emit({type:"collect",prop:item.type});
        });
      }
      if (p.cargo) props.forEach(function (item) { if (item.rides === p.i) swallow(item); });
      var orderItem = Boolean(level.order && level.order[p.type] > (g.goal.collected[p.type] || 0));
      if (orderItem) {
        g.goal.collected[p.type] = (g.goal.collected[p.type] || 0) + 1;
        if (!level.tray) g.goal.progress++;
        else if (g.tray.tipAt == null && Object.keys(level.order).every(key => g.goal.collected[key] >= level.order[key])) {
          g.tray.tipAt = g.time;
          emit({type:"tray_tip"});
        }
      } else if (level.goal === "clear" || (level.goal === "chain" && p.stackIndex != null) ||
          (level.goal === "prop" && p.type === level.prop)) {
        g.goal.progress++;
      }
      g.lastSwallow = g.time;
      // Frenzy widens the pull after a quick run of bites that are a fair size
      // for the hole. It opens up at the first size-up, so crumbs never set it off.
      if (g.hole.tier > 0 && p.t.minRadius >= BALANCE.frenzyBite * g.hole.r) g.recent.push(g.time);
      while (g.recent.length && g.recent[0] < g.time - BALANCE.frenzyWindow) g.recent.shift();
      if (g.frenzy > 0) g.frenzy = Math.min(BALANCE.frenzyMax, g.frenzy + BALANCE.frenzyExtend);
      else if (g.recent.length >= BALANCE.frenzyCount) { g.frenzy = BALANCE.frenzyTime; g.frenzies++; g.recent.length = 0; emit({ type: "frenzy" }); }
      if (p.type === "toy_ant" && g.hole.tier > 0 && !g.toys.some(function (toy) { return toy.alive; })) {
        if (!g.frenzy) { g.frenzies++; emit({type:"frenzy"}); }
        g.frenzy = BALANCE.frenzyTime;
      }
      emit({ type: "swallow", i: p.i, prop: p.type, x: p.x, y: p.y, mass: p.t.mass, size: p.t.minRadius / g.hole.r, orderItem: orderItem });
      if (p.t.special === "golden") { g.golden = true; emit({ type: "golden" }); }
      if (level.crates && p.stackIndex != null) g.crates++;
      if (level.bridge && p.type === "ships_bell") {
        g.bridgeAt = g.time;
        emit({type:"bridge"});
      }
      if (p.t.special === "soda" && !p.spent) {
        if (g.link && !g.link.second) {
          const other = props.find(item => item.alive && item.type === "soda");
          if (other) {
            const pos = other.body.getPosition();
            if (Math.hypot(pos.x-p.x,pos.y-p.y) <= BALANCE.sodaRadius + g.hole.r) {
              g.link.second = other;
              g.link.due = g.time + .32;
            }
          }
        }
        burst(p.x, p.y);
      }
      // Capture before replacing the slot. Several bites can share a render frame.
      const previousPickup = g.power?.type || (g.boostLeft > 0 ? "chilli" : null);
      if (p.t.special === "chilli") {
        g.boostLeft = BALANCE.chilliTime;
        g.power = null;
        if (level.useChilli && !g.goal.usedChilli) { g.goal.usedChilli = true; g.goal.progress++; }
        emit({ type: "chilli", previousPickup });
      }
      if (p.t.special === "whisk" || p.t.special === "syrup") {
        // One power-up at a time.
        g.power = { type: p.t.special, left: BALANCE.powerTime };
        g.boostLeft = 0;
        emit({ type: "power", power: p.t.special, previousPickup });
      }
      if ((level.landmark || level.town?.landmark) === p.type && !g.landmark) {
        g.landmark = true;
        if (level.goal === "finale") g.goal.progress++;
        emit({ type: "landmark" });
      }
      if (p.t.special === "finale") {
        g.finale = true;
        if (level.goal === "finale") g.goal.progress++;
      }
      while (g.hole.tier < BALANCE.tiers - 1 && g.mass - g.massShift >= tierMass(g.hole.tier + 1)) {
        g.hole.tier++;
        g.tierAt.push(g.time);
        emit({ type: "tier", tier: g.hole.tier });
      }
      if (g.targetAt == null && (level.goal && level.goal !== "clear"
        ? g.goal.progress === g.goal.total : level.target != null && g.mass >= level.target && g.stage === layers.length)) {
        g.targetAt = g.time;
        emit({ type: "target" });
      }
    }

    function releaseCookie(p, sideX, sideY) {
      p.stacked = false;
      p.toppledAt = g.time;
      p.body.setType("dynamic");
      if (p.stackIndex > 0) {
        var pos = p.body.getPosition();
        var side = (p.stackIndex === 1 ? 1 : -1) * (p.t.r || p.t.w / 2) * 1.15;
        p.body.setTransform({x: pos.x + sideX * side, y: pos.y + sideY * side}, p.body.getAngle());
        p.body.setActive(true);
        p.from = null;
      }
      if (p.stackIndex === 0) {
        var base = p.body.getPosition();
        props.forEach(function (item) {
          if (item.boxedIn !== base.x + "," + base.y) return;
          item.boxedIn = null;
          item.hidden = false;
          item.body.setActive(true);
          var at = item.body.getPosition(), dx = at.x - base.x, dy = at.y - base.y, d = Math.hypot(dx, dy);
          item.body.setLinearVelocity({ x: dx / d * 5, y: dy / d * 5 });
        });
      }
    }

    // The soda can bursts: everything nearby is pushed outward from the hole.
    function burst(x, y) {
      g.sodas++;
      var R = BALANCE.sodaRadius + g.hole.r, toppled = false;
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || p.hidden || p.drift || p.rides != null) continue;
        var pos = p.body.getPosition(), dx = pos.x - x, dy = pos.y - y, d = Math.hypot(dx, dy);
        if (d > R || d < 1e-4) continue;
        if (p.stacked) {
          releaseCookie(p,-dy / d,dx / d);
          toppled = true;
        }
        var k = BALANCE.sodaPush * p.body.getMass() * (1 - d / R);
        p.body.applyLinearImpulse({ x: dx / d * k, y: dy / d * k }, pos, true);
        p.body.applyAngularImpulse((((i * 7) % 5) - 2) * 0.02 * k, true);
      }
      if (toppled && (g.goal?.kind === "chain" || level.crates)) g.goal.toppled = true;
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
        p.from = null; // a jump, so nothing to blend
      }
      g.shrunk *= size;
      g.stage = 1;
      g.stageAt = g.time;
      world.destroyBody(lip);
      lip = null;
      g.bounds = { w: level.town.w / 2, h: level.town.h / 2 };
      emit({ type: "stage", stage: 1 });
    }

    // Move out of the place just cleared and into the bigger one around it.
    function openLayer() {
      var layer = layers[g.stage], k = layer.at.scale, h = g.hole, enter = layer.enter || layer.at;
      props.forEach(function (p) {
        if (p.alive && p.stage === g.stage) {
          var pos = p.body.getPosition();
          p.packed = { x: pos.x, y: pos.y, a: p.body.getAngle() };
          p.alive = false;
          world.destroyBody(p.body);
          p.body = null;
        } else if (level.journey && p.stage === g.stage + 2) {
          p.body = makeBody(p,p.t,true);
        } else if (p.stage === g.stage + 1) {
          p.hidden = Boolean(p.boxedIn);
          p.body.setActive(!p.boxedIn && !p.stacked && p.rides == null || p.stackIndex === 0);
          p.body.setAwake(false);
        }
      });
      world.destroyBody(lip);
      lip = nextLip;
      g.shrunk *= k;
      g.stage++;
      nextLip = layers[g.stage] ? walls((layers[g.stage].playWidth || layers[g.stage].w) / 2, layers[g.stage].h / 2) : null;
      g.stageAt = g.time;
      g.bounds = { w: (layer.playWidth || layer.w) / 2, h: layer.h / 2 };
      g.slide = { x: h.x, y: h.y };
      h.x = enter.x + h.x * k;
      h.y = enter.y + h.y * k;
      g.holeFrom = null;
      if (layer.shrinkHole) {
        // The hole shrinks with the world, so it can grow through this place too.
        var tier = layer.entryTier ?? Math.max(0,h.tier-1);
        if (layer.entryWidth) g.shrunk = tierRadius(tier)*20/layer.entryWidth;
        g.sizeShift += h.tier - tier;
        g.massShift = g.mass - tierMass(tier);
        g.slide.r = h.r;
        h.tier = tier;
        h.r = tierRadius(tier);
      }
      // Never land under the miniature: step out of its nearest clear side.
      var was = g.stage > 1 ? layers[g.stage - 2] : level.table, gap = h.r + .3;
      var halfW = was.w * k / 2 + gap, halfH = was.h * k / 2 + gap;
      if (Math.abs(h.x - layer.at.x) < halfW && Math.abs(h.y - layer.at.y) < halfH) {
        var spots = [{ x: h.x, y: layer.at.y - halfH }, { x: h.x, y: layer.at.y + halfH },
          { x: layer.at.x - halfW, y: h.y }, { x: layer.at.x + halfW, y: h.y }].filter(function (s) {
          return Math.abs(s.x) <= g.bounds.w - h.r && Math.abs(s.y) <= g.bounds.h - h.r;
        });
        spots.sort(function (a, b) { return Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y); });
        if (spots.length) { h.x = spots[0].x; h.y = spots[0].y; }
      }
      if (level.time != null) {
        g.bonusTime += layer.addTime || 0;
        g.left = Math.max(0, level.time + g.bonusTime - g.time);
      }
      g.recent.length = 0;
      // A slow frame can deliver this event after the next bite. Save the entrance now.
      const arrival = { type: "stage", stage: g.stage, toast: layer.toast };
      if (level.journey && opts.capture) arrival.checkpoint = opts.capture(g);
      emit(arrival);
    }

    function shouldOpenLayer() {
      const limit = layers[g.stage].packLimit;
      if (limit != null) {
        let left = 0;
        for (const p of props) {
          if (p.stage !== g.stage || !p.alive) continue;
          if (p.traffic || p.t.special === "model" || ++left > limit) return false;
        }
        return true;
      }
      if (g.mass >= layers[g.stage].opensAt) return true;
      return !props.some(function (p) { return p.alive && p.stage === g.stage && g.fits(p) });
    }

    function canContinue() {
      if (g.tray?.tipAt != null && !g.tray.released) return true;
      if ((level.linked || level.crates) && props.some(p => p.stacked)) return true;
      if (level.clearHoney && (g.goal.spills || 0) < level.clearHoney && g.honey.some(function (patch) {
        return !patch.cleared && patch.fitsAt <= tierRadius(g.hole.tier);
      })) return true;
      if (!props.some(function (prop) { return prop.alive; })) return false;
      // A later town reveal can change the remaining footprints. During play,
      // the current tier's destination radius is reachable even while it eases.
      if (g.stage < layers.length) return true;
      var max = tierRadius(g.hole.tier) * fitScale();
      return props.some(function (prop) { return prop.alive && (!prop.onTray || !prop.hidden) && !prop.stacked && !prop.boxedIn && prop.rides == null && prop.t.minRadius <= max; });
    }

    // In Zen, the last few props must stay reachable even if the timed layout
    // normally ends with the hole one size too small.
    function makeRoomInZen() {
      if (level.goal !== "clear" || g.goal.progress === g.goal.total) return;
      var remainingSize = Infinity, radius = tierRadius(g.hole.tier);
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || p.stage > g.stage || p.stacked || p.boxedIn || p.rides != null) continue;
        if (p.t.lastBite && g.eaten < props.length-1) continue;
        if (p.t.minRadius <= radius) return;
        remainingSize = Math.min(remainingSize,p.t.minRadius);
      }
      if (!Number.isFinite(remainingSize)) {
        // A soda can burst out of range of a stack. In Zen, let any final
        // standing cookies tumble once the loose food has all been cleared.
        for (var j = 0; j < props.length; j++) {
          var cookie = props[j];
          if (!cookie.alive || !cookie.stacked || cookie.stage > g.stage) continue;
          releaseCookie(cookie,1,0);
          remainingSize = Math.min(remainingSize,cookie.t.minRadius);
        }
        if (!Number.isFinite(remainingSize)) return;
        emit({ type: "zen_stack" });
      }
      if (radius >= remainingSize) return;
      while (g.hole.tier < BALANCE.tiers - 1 && tierRadius(g.hole.tier) < remainingSize) g.hole.tier++;
      g.tierAt[g.hole.tier] = g.time;
      emit({ type: "tier", tier: g.hole.tier });
    }

    function updateWorldMechanic() {
      g.boostLeft = Math.max(0, g.boostLeft - STEP);
      g.slowed = false;
      if (g.stage === 0) for (var i = 0; i < g.honey.length; i++) {
        var patch = g.honey[i], dx = g.hole.x - patch.x, dy = g.hole.y - patch.y;
        if (patch.cleared || dx * dx + dy * dy > patch.r * patch.r) continue;
        if (level.bridge && g.bridgeAt != null && g.time-g.bridgeAt >= .45 && Math.abs(dx) <= .65) continue;
        if (g.hole.r < patch.fitsAt) {
          g.slowed = true;
        } else {
          patch.cleared = true;
          if (level.clearHoney && (g.goal.spills || 0) < level.clearHoney) {
            g.goal.spills = (g.goal.spills || 0) + 1;
            g.goal.progress++;
          }
          emit({ type: "honey" });
        }
      }
      for (var j = 0; j < g.drifters.length; j++) {
        var p = g.drifters[j];
        if (!p.alive || p.hidden) continue;
        var offset = Math.sin(g.time * p.drift.rate + p.drift.phase);
        if (level.ferry) offset = Math.max(-1,Math.min(1,offset * 1.16));
        var x = p.drift.x + offset * p.drift.width;
        p.body.setLinearVelocity({ x: (x - p.body.getPosition().x) / STEP, y: 0 });
      }
    }

    function moveCart() {
      const cart = g.cart, path = level.cart;
      const phase = g.time % path.period / path.period * 2;
      // Pause at each end of the oval. Freeze in place for the last ten seconds.
      const angle = (Math.floor(phase)+Math.max(0,(phase%1-.18)/.82))*Math.PI;
      const pos = cart.body.getPosition();
      const x = path.x + path.span*Math.cos(angle), y = path.y + path.rise*Math.sin(angle);
      cart.body.setLinearVelocity(g.left <= 10 ? {x:0,y:0} : {x:(x-pos.x)/STEP,y:(y-pos.y)/STEP});
    }

    function moveToys() {
      g.toySlow = Math.max(0,g.toySlow-STEP);
      for (var p of g.toys) {
        if (!p.alive || p.hidden) continue;
        var path=p.toy, phase=g.time*(p.type==="toy_truck" ? 1.9 : 1.4)+path.phase;
        var x=path.x+Math.sin(phase)*path.span, y=path.y+Math.cos(phase)*path.rise;
        if (!p.wound) {
          // Start on the path: a jump to it would fling the food nearby.
          p.wound=true;
          p.body.setPosition({x:x,y:y});
          p.from=null;
          if (p===g.toys.find(function (toy) { return toy.alive && !toy.hidden; })) emit({type:"toy_wind"});
        }
        var pos=p.body.getPosition();
        if (p.crashed) {
          p.body.setLinearVelocity({x:0,y:0});
        } else {
          p.body.setLinearVelocity({x:(x-pos.x)/STEP,y:(y-pos.y)/STEP});
          var vx=Math.cos(phase)*path.span, vy=-Math.sin(phase)*path.rise;
          if (Math.hypot(vx,vy)>.04) p.body.setAngle(Math.atan2(-vx,vy));
        }
        var dx=g.hole.x-pos.x, dy=g.hole.y-pos.y, dist=Math.hypot(dx,dy);
        if (p.type === "toy_truck" && !p.crashed && level.mode!=="zen" && g.time>5) {
          for (var crate of props) {
            if (!crate.alive || crate.hidden || crate.type!=="pepper_crate") continue;
            var other=crate.body.getPosition();
            if (Math.hypot(pos.x-other.x,pos.y-other.y) > p.t.reachR+crate.t.reachR) continue;
            p.crashed=true;
            burst(pos.x,pos.y);
            emit({type:"toy_bonk"});
            break;
          }
        }
        if (level.mode==="zen" || p.crashed || p.type==="toy_ant" || g.fits(p) || dist>=g.hole.r+p.t.minRadius ||
            g.time<(p.bumpedUntil || 0)) continue;
        p.bumpedUntil=g.time+1;
        if (p.type==="toy_crab") g.toySlow=BALANCE.crabTime;
        else if (dist>.001) { g.hole.x+=dx/dist*BALANCE.truckBump; g.hole.y+=dy/dist*BALANCE.truckBump; }
        emit({type:"toy_bonk"});
      }
    }

    // One fixed step. input = { x, y } stick, length up to 1, in table axes.
    g.step = function (input) {
      if (g.status !== "playing") return;
      var h = g.hole, ix = input ? input.x || 0 : 0, iy = input ? input.y || 0 : 0;
      var len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }
      if (level.world) updateWorldMechanic();
      // A can may have rolled away. Once all bursts are spent, allow the
      // player to knock a stranded stack over by reaching its base.
      if ((level.linked || level.crates) && !g.manualClear && !g.link?.due &&
          !props.some(p => p.alive && p.type === "soda" && !p.spent)) {
        g.manualClear = true;
        if (props.some(p => p.stacked)) emit({type:"stack_rescue"});
      }
      if (g.manualClear) {
        for (const p of props) {
          if (!p.stacked || p.stackIndex !== 0) continue;
          const pos = p.body.getPosition();
          if (Math.hypot(pos.x-h.x,pos.y-h.y) > h.r+p.t.minRadius) continue;
          for (const part of props) {
            if (part.stacked && Math.hypot(part.x-p.x,part.y-p.y)<.01) releaseCookie(part,1,0);
          }
          g.goal.toppled = true;
          emit({type:"toy_bonk"});
        }
      }
      // Side-to-side traffic follows a reserved lane. Park after two passes
      // so a player who misses the moving prize can always finish.
      for (const car of vehicles) {
        if (car.hidden || !car.alive) continue;
        const {x,y,span,rate,depth} = car.traffic;
        // One last orbit, then park so the final catch is always possible.
        if (car.t.lastBite && g.eaten===props.length-1 && car.finalAt==null) car.finalAt=g.time;
        const phase = car.finalAt==null ? Math.min(Math.PI*4,(g.time-g.stageAt)*rate)
          : Math.min(Math.PI*2,(g.time-car.finalAt)*rate);
        car.body.setLinearVelocity({x:(x+span*Math.sin(phase)-car.body.getPosition().x)/STEP,
          y:depth ? (y+depth*(1-Math.cos(phase))-car.body.getPosition().y)/STEP : 0});
      }
      if (g.cart?.alive) moveCart();
      if (g.link?.due != null && g.time >= g.link.due) {
        const second = g.link.second;
        g.link.due = null;
        if (second.alive) {
          // The signal fires one burst. Leave the empty can to be eaten normally.
          second.spent = true;
          g.link.fired = true;
          const pos = second.body.getPosition();
          burst(pos.x,pos.y);
          emit({type:"linked_pop"});
        }
      }
      moveToys();
      if (g.tray && !g.tray.released && g.tray.tipAt != null && g.time >= g.tray.tipAt + level.tray.delay) {
        g.tray.released = true;
        props.forEach(function (p) {
          if (!p.onTray) return;
          p.hidden = false;
          p.body.setActive(true);
          p.body.setLinearVelocity({x:-6.5, y:(p.y-level.tray.y)*1.4});
          p.body.setAngularVelocity(4);
        });
        emit({type:"tray_drop"});
      }
      var sp = g.speed();
      h.vx = ix * sp; h.vy = iy * sp;
      var inset = h.r; // the pit never pokes past the table edge
      h.x = Math.max(-g.bounds.w + inset, Math.min(g.bounds.w - inset, h.x + h.vx * STEP));
      h.y = Math.max(-g.bounds.h + inset, Math.min(g.bounds.h - inset, h.y + h.vy * STEP));
      // Radius eases toward the current tier's size.
      var want = tierRadius(h.tier);
      h.r += (want - h.r) * Math.min(1, BALANCE.growEase * STEP);
      if (g.frenzy > 0) g.frenzy = Math.max(0, g.frenzy - STEP);
      if (g.power && (g.power.left -= STEP) <= 0) g.power = null;

      var r = h.r, rr = reach(r) * (layers[g.stage-1]?.gravity || 1), pullK = g.frenzy > 0 ? BALANCE.frenzyPull : 1;
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || p.hidden || !g.fits(p)) continue;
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
      if (level.time != null) g.left = Math.max(0, level.time + g.bonusTime - g.time);
      if (level.town && g.stage === 0 && g.mass >= level.town.opensAt) openTown();
      if (level.layers && g.stage < layers.length && shouldOpenLayer()) openLayer();

      if (g.targetAt == null && g.goal && level.goal !== "clear" && g.goal.progress === g.goal.total) {
        g.targetAt = g.time;
        emit({ type: "target" });
      }
      var goalMet = g.goal && g.goal.progress === g.goal.total &&
        (level.goal === "clear" || !level.campaign || g.golden);
      // Let the last big bite finish falling before the run ends.
      if (goalMet && level.savour && g.time - g.targetAt < level.savour) return;
      if (goalMet || (g.finale && level.goal !== "clear") || g.left === 0 ||
          (level.goal !== "clear" && !canContinue())) {
        g.status = "over";
        g.result = result();
        emit({ type: "end", result: g.result });
      } else if (level.goal === "clear" && g.lastSwallow != null && g.lastSwallow >= g.time - STEP * 1.01) {
        makeRoomInZen();
      }
    };

    function result() {
      var score = level.mode === "blitz" ? Math.round(g.mass * 100 + (g.eaten === props.length ? g.left * 20 : 0)) : null;
      // Three separate stars: 1 the goal, 2 par, 4 the Golden Croissant.
      var hit = g.targetAt != null, par = hit && !level.helped && g.targetAt <= level.par, gold = hit && g.golden;
      var stars = (hit ? 1 : 0) + (par ? 1 : 0) + (gold ? 1 : 0);
      return { stars: stars, earned: (hit ? 1 : 0) | (par ? 2 : 0) | (gold ? 4 : 0), mass: g.mass, target: level.target, targetAt: g.targetAt, par: level.par, golden: g.golden,
        eaten: g.eaten, total: props.length, cleared: g.eaten / props.length, tier: g.hole.tier, size: g.size(), width: g.width(), place: g.place(), time: g.time,
        frenzies: g.frenzies, finale: g.finale, rules: RULES_VERSION, goal: g.goal, score: score };
    }
    g.earned = function () { return result().earned; };
    // A Classic run can stop as soon as its goal is met.
    g.canFinish = function () {
      return g.status === "playing" && Boolean(level.campaign || level.bonus) && !level.mode && g.targetAt != null;
    };
    g.finish = function () {
      if (!g.canFinish()) return;
      g.status = "over";
      g.result = result();
      emit({ type: "end", result: g.result });
    };

    // Screens can refresh faster than the rules step. remember() keeps the
    // last positions so drawing can blend from them; the rules never read it.
    g.remember = function () {
      g.holeFrom = { x: g.hole.x, y: g.hole.y, r: g.hole.r };
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || !p.body) continue;
        if (!p.body.isAwake()) { p.from = null; continue; }
        var pos = p.body.getPosition(), from = p.from || (p.from = {});
        from.x = pos.x; from.y = pos.y; from.a = p.body.getAngle();
      }
    };
    g.drawnHole = function (blend) {
      var h = g.hole, from = g.holeFrom;
      if (!from) return h;
      return { x: from.x + (h.x - from.x) * blend, y: from.y + (h.y - from.y) * blend,
        r: from.r + (h.r - from.r) * blend, vx: h.vx, vy: h.vy, tier: h.tier };
    };

    // Positions for drawing (blended) and for the determinism check (exact).
    g.sync = function (blend) {
      for (var i = 0; i < props.length; i++) {
        var p = props[i];
        if (!p.alive || !p.body) continue;
        var pos = p.body.getPosition();
        p.x = pos.x; p.y = pos.y; p.a = p.body.getAngle();
        if (p.rides != null) { p.x = props[p.rides].x; p.y = props[p.rides].y; continue; }
        if (blend != null && p.from) {
          p.x = p.from.x + (p.x - p.from.x) * blend;
          p.y = p.from.y + (p.y - p.from.y) * blend;
          p.a = p.from.a + (p.a - p.from.a) * blend;
        }
      }
    };
    g.fingerprint = function () {
      g.sync();
      var s = g.mass.toFixed(6) + "|" + g.hole.x.toFixed(6) + "," + g.hole.y.toFixed(6) + "|" + g.eaten;
      for (var i = 0; i < props.length; i += 7) s += "|" + props[i].x.toFixed(5) + "," + props[i].y.toFixed(5);
      return hash(s);
    };
    // Only the local untimed journey supplies a validated area-entry snapshot.
    if (level.journey && opts.checkpoint && level.mode === "zen") {
      const c = opts.checkpoint;
      if (opts.validate?.(g,c) && c.hole.tier < BALANCE.tiers) {
        while (g.stage < c.stage) openLayer();
        g.drain();
        g.slide = null;
        g.mass = c.mass;
        g.massShift = c.massShift;
        g.sizeShift = c.sizeShift;
        g.eaten = g.goal.progress = c.eaten;
        Object.assign(g.hole, {x:c.hole.x, y:c.hole.y, tier:c.hole.tier, r:tierRadius(c.hole.tier)});
        for (const p of props) p.packed = null;
        for (const [i,x,y,a] of c.packed) props[i].packed = {x,y,a};
      }
    }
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
    if (g.level.clearHoney && (g.goal.spills || 0) < g.level.clearHoney) {
      var patch = g.honey.find(function (p) { return !p.cleared && p.fitsAt <= h.r; });
      if (patch) {
        var px = patch.x - h.x, py = patch.y - h.y, pd = Math.hypot(px,py) || 1;
        return { x: px / pd, y: py / pd };
      }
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
  // On a table won by eating one thing, go for it as soon as it fits.
  function prize(g) {
    return g.level.prop && g.props.find(function (p) { return p.alive && p.type === g.level.prop && g.fits(p); });
  }
  function pickNearest(g) {
    if (prize(g)) return prize(g);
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
    if (prize(g)) return prize(g);
    var h = g.hole, list = [];
    for (var i = 0; i < g.props.length; i++) {
      var p = g.props[i];
      if (!p.alive || !g.fits(p) || p.stage > g.stage) continue;
      var pos = p.body.getPosition();
      var item = p.cargo || p.type, wanted = g.level.order?.[item] > (g.goal?.collected[item] || 0) || item === "golden";
      var chainProp = g.goal?.kind === "chain" && (p.type === "soda" || p.stackIndex != null);
      list.push({ p: p, x: pos.x, y: pos.y, m: p.t.mass * (p.t.special === "golden" ? 30 : /whisk|syrup/.test(p.t.special) ? 40 : wanted || chainProp ? 8 : 1) });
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
    TOWN_BAKERY: TOWN_BAKERY, layersOf: layersOf, STEP: STEP, RULES_VERSION: RULES_VERSION, BALANCE: BALANCE, PROPS: PROPS, LEVELS: LEVELS, PLAYTESTS: PLAYTESTS, WORLD_TESTS: WORLD_TESTS, PAID_LEVELS: PAID_LEVELS, BLITZ: BLITZ, BAKERY_BLITZ: BAKERY_BLITZ,
    tierRadius: tierRadius, tierMass: tierMass, createGame: createGame, botInput: botInput, hash: hash, rng: rng,
    dailyPlate: dailyPlate, EAT_IT_ALL:EAT_IT_ALL, LOCAL_FOOD:LOCAL_FOOD,
    REMIXES:REMIXES, TIPPING_TRAY:TIPPING_TRAY, CHRISTMAS:CHRISTMAS, CHRISTMAS_FOOD:CHRISTMAS_FOOD
  };
});
