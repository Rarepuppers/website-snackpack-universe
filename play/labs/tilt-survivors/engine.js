// Tilt Survivors engine: the whole game state on a flat 2D table.
// No DOM and no physics library, so it runs the same in the browser and in
// Node (dev/sim.js). Fixed 60 Hz step and a seeded random source: the same seed
// and the same inputs always give the same game.
//
// Two modes share this engine:
//   classic    one touch ends the run (Practice gives 3 hearts), fixed trays,
//              a formation director, no upgrades
//   survivors  hearts, hit points, Sugar Cubes and cards, champions, specials,
//              a mid and a final boss on a 10-minute table, then Overtime
//
// Units are metres-ish. x grows to the right, y grows up the screen.
// step(input) takes one of:
//   { kind: "steer", tx, ty, tap }  drag: the player chases a target point
//   { kind: "tilt", x, y, tap }     tilt: x and y in -1..1 accelerate the player
//   null                            no input (the player coasts)
// tap (Survivors) fires the stored Backpack tray, or Panda-Cake's flip.
(function (root) {
  "use strict";

  const DT = 1 / 60;
  const ARENA = { w: 9, h: 15 };
  const contactRadius = (playerRadius, threatRadius) => playerRadius + threatRadius * 0.85;

  // Tuning lives in one place so dev/sim.js can override it (BAL='{...}').
  const BALANCE = {
    rollSpeed0: 1.3, rollSpeedGrow: 0.004, rollSpeedMax: 3.1,
    rollGap0: 3.2, rollGapRamp: 0.01, rollGapMin: 0.85,
    clusterBase: 3, clusterGrow: 0.035, clusterMax: 9,
    maxAlive0: 14, maxAliveGrow: 0.45, maxAliveCap: 160,
    // A new level every 30 s. Each level unlocks the next threat (see LEVELS).
    levelEvery: 30,
    arrowGap0: 13, arrowGapMin: 7, arrowSpeed0: 5.2, arrowSpeedMax: 7.2,
    sprinkleGap: 15, sprinkleMax: 6,
    flapGap: 11, flapMax: 4, biscuitShare: 0.2, jellyShare: 0.12,
    formGap0: 30, formGapMin: 18,
    ringSize0: 14, ringSizeMax: 22, ringRadius: 4.6, ringClose: 1.5, ringTime: 2.6,
    spawnTime: 0.75, arrowWarn: 1.1, miniWarn: 0.4,
    trayFirst: 2, trayEvery: 5, trayCap0: 1, trayCapLate: 2, trayCapAt: 60,
    // An uncollected tray leaves after trayLife seconds, so one stranded in a
    // crowd or corner cannot hold the table's tray slots for the whole run.
    trayLife: 14, trayRespawn: 1.2,
    shockFrom: 60, shockGap: 90,
    chainGap: 0.8, chainMin: 8, chainPoints: 3,
    grazeBand: 0.75, grazeRate: 0.55, grazeDecay: 0.3, grazePoints: 6,
    startSafe: 1.0, hitInvuln: 2.0, hitClear: 2.4, shieldInvuln: 1.5,
    safeSpawn: 3.4, hitCd: 0.2, bossHitCd: 0.4
  };

  // Survivors runs 10 minutes, so its pressure climbs more slowly, and the
  // player grows stronger through cards. These replace BALANCE values.
  const SURVIVORS = {
    rollSpeed0: 1.2, rollSpeedGrow: 0.0022, rollSpeedMax: 2.6,
    rollGap0: 3.0, rollGapRamp: 0.003, rollGapMin: 1.0,
    clusterBase: 3, clusterGrow: 0.012, clusterMax: 9,
    maxAlive0: 15, maxAliveGrow: 0.15, maxAliveCap: 110,
    arrowGap0: 19, arrowGapMin: 12, arrowSpeed0: 5.0, arrowSpeedMax: 6.6,
    sprinkleGap: 17, sprinkleMax: 4, flapGap: 12, flapMax: 4,
    formGap0: 34, formGapMin: 24,
    trayEvery: 4.6, bossTrayEvery: 3.2, trayCapAt: 45,
    champFrom: 150, champChance0: 0.12, champChanceGrow: 0.0006, champChanceMax: 0.35,
    specialFrom: 60, specialGap: 10, specialMax: 3,
    midAt: 300, packAt: 450, finalAt: 600,
    // Card n costs xpNeed0 + xpNeedGrow*n + xpNeedCurve*n*n cubes: the first
    // cards come about every 12 s, then the gap settles near 15 to 20 s.
    xpNeed0: 1, xpNeedGrow: 1.2, xpNeedCurve: 0.04, cubeLife: 15, magnet0: 1.2, bossSpawn: 0.5,
    // A build is three tray cards and three helper or stat cards.
    slots: 3, treatEvery: 30,
    // Pressure builds and peaks in waves, with a breather at the end of each.
    waveTime: 40, waveBreather: 8, waveLow: 0.4, waveFrom: 0.7, wavePeak: 1.3
  };

  // Banquet (prototype): a board four screens big. The camera follows the hero,
  // crumbs come from just off screen, and orders give a reason to travel.
  // These replace SURVIVORS values. Pressure runs in timed courses.
  const BANQUET = {
    w: 18, h: 30, courses: 5, courseTime: 60, courseRush: [0.85, 0.92, 1, 1.06, 1.12],
    bosses: { 3: { kind: "donut", hp: 8 }, 5: { kind: "meatball", hp: 14 } }, picks: 2, offer: 4, heroSpeed: 1.1,
    rollSpeed0: 1.4, rollSpeedGrow: 0.003, rollSpeedMax: 2.6,
    rollGap0: 2.0, rollGapRamp: 0.004, rollGapMin: 1.1,
    clusterBase: 4, clusterGrow: 0.01, clusterMax: 8,
    maxAlive0: 24, maxAliveGrow: 0.13, maxAliveCap: 110,
    arrowGap0: 15, arrowGapMin: 12, formGap0: 22, formGapMin: 20,
    trayEvery: 3.5, trayCap0: 2, trayCapLate: 3, trayCapAt: 30,
    champFrom: 170, specialFrom: 75, specialGap: 14, bossSpawn: 0.35,
    orderFirst: 3, orderGap: 4, orderLife: 24, packLife: 40, barNeed: 18, barMax: 1,
    threats: { arrow: 20, sprinkle: 65, biscuit: 125 }, forms: { ring: 40, corner: 80, crossfire: 130 }
  };

  // Each course cycles its own orders. Bistro retains its continuous rotation.
  const BANQUETS = {
    bistro: { ...BANQUET, surface: "bistro", blocks: ["stand", "pot", "jar", "pot", "stand", "jar", "pot", "jar", "stand", "jar"],
      rotation: ["cherries", "stand", "jars", "pack"] },
    picnic: { ...BANQUET, surface: "picnic", blocks: ["jar", "stand", "pot", "jar", "stand", "jar", "pot", "stand"],
      bosses: { 3: { kind: "centipede", hp: 8 }, 5: { kind: "noodle", hp: 14 } },
      orders: [["stand", "cherries"], ["slide", "jars"], ["slide", "cherries"], ["cherries", "slide", "pack"], ["slide", "jars", "slide", "pack"]],
      threats: { arrow: 22, flap: 72, biscuit: 130 }, forms: { sweep: 40, ring: 85, crossfire: 140 } },
    freezer: { ...BANQUET, surface: "freezer", blocks: ["stand", "jar", "pot", "jar", "stand", "jar", "pot", "jar"],
      bosses: { 3: { kind: "mould", hp: 8 }, 5: { kind: "popper", hp: 12 } },
      orders: [["brake", "cherries"], ["bend", "jars"], ["brake", "cherries"], ["long", "short"], ["bend", "pack", "short"]],
      threats: { arrow: 25, sprinkle: 75, jelly: 135 }, forms: { spiral: 42, corner: 86, ring: 135 } }
  };

  // In Classic every hero is a look: one shared body, so scores compare.
  const CLASSIC_HERO = { r: 0.36, maxSpeed: 6.2, accel: 26, grip: 1.5, steerAccel: 75 };
  const TILT_ACCEL_SCALE = 0.88;
  const TILT_SPEED_SCALE = 0.94;
  const TILT_BRAKE_SCALE = 1.6;   // extra force when tilting against the way the hero is moving
  const TILT_TURN_GRIP = 4;       // how fast sideways drift fades in a turn, times the hero's grip

  // Survivors heroes. Each has its own feel and special (see PLAN Characters).
  const CHARACTERS = {
    corgi: { name: "Corgi-on-the-Cob", free: true, r: 0.36, maxSpeed: 6.2, accel: 26, grip: 1.5, steerAccel: 75,
      style: "Balanced, bouncy", special: "Pop-Pulse: pushes nearby crumbs away every 5 seconds." },
    ted: { name: "Ted-E-Bear", free: true, r: 0.37, maxSpeed: 5.9, accel: 24, grip: 1.9, steerAccel: 72,
      style: "Balanced, careful", special: "Lucky Button: blocks the first hit of each run." },
    waffle: { name: "Belgian-Waffle", free: true, r: 0.34, maxSpeed: 6.6, accel: 30, grip: 1.1, steerAccel: 82,
      style: "Fast, slippery", special: "Syrup Trail slows anything chasing her. Circle the table for a lap bonus." },
    panda: { name: "Panda-Cake", free: false, r: 0.41, maxSpeed: 5.4, accel: 21, grip: 1.7, steerAccel: 64, heart: 1,
      style: "Heavy tank", special: "Pancake Flip (tap): 1 second of invincibility. One extra heart." },
    pork: { name: "Pork-ulele", free: false, r: 0.37, maxSpeed: 6.1, accel: 26, grip: 1.5, steerAccel: 75,
      style: "Rhythm", special: "A shockwave on every 4th beat of the music." },
    fox: { name: "Foxy Lox", free: false, r: 0.35, maxSpeed: 6.3, accel: 27, grip: 1.5, steerAccel: 76,
      style: "Score and utility", special: "Pattern Predictor: shows the next trays. Collect them in order for a bonus." }
  };
  const CHARACTER_IDS = Object.keys(CHARACTERS);

  const DIFFICULTY = {
    cozy: { name: "Cozy", hearts: 5, spawn: 0.85, free: true },
    standard: { name: "Standard", hearts: 3, spawn: 1, free: true },
    pro: { name: "Pro", hearts: 1, spawn: 1.12, free: false }
  };

  // hp is the number of damage points a crumb takes. Most trays deal 1 to 3.
  // cube is the chance a cleared crumb drops a Sugar Cube (Survivors).
  const CRUMBS = {
    roll: { name: "Rolling Crumb", r: 0.26, points: 10, hp: 1, speed: 1, cube: 0.4 },
    arrow: { name: "Crumble Arrow", r: 0.24, points: 15, hp: 1, cube: 0.3 },
    sprinkle: { name: "Dashing Sprinkle", r: 0.3, points: 40, hp: 1, cube: 1 },
    biscuit: { name: "Splitting Biscuit", r: 0.32, points: 25, hp: 1, speed: 0.85, cube: 1 },
    mini: { name: "Mini Crumb", r: 0.17, points: 5, hp: 1, speed: 1.75, cube: 0.15 },
    jelly: { name: "Jelly Roller", r: 0.42, points: 60, hp: 2, speed: 0.62, cube: 1 },
    flap: { name: "Flapjack Flyer", r: 0.38, points: 30, hp: 1, cube: 1 },
    kernel: { name: "Popping Kernel", r: 0.28, points: 30, hp: 1, cube: 1 },
    spitter: { name: "Syrup Spitter", r: 0.34, points: 40, hp: 2, cube: 1 },
    shot: { name: "Popped kernel", r: 0.14, points: 0, hp: 1, proj: true },
    blob: { name: "Syrup blob", r: 0.22, points: 0, hp: 1, proj: true }
  };
  const CRUMB_TYPES = Object.keys(CRUMBS);

  const TRAYS = {
    chili: { name: "Spicy Chili Bomb" },
    soda: { name: "Soda Fountain" },
    vortex: { name: "Syrup Vortex" },
    freeze: { name: "Brain Freeze" },
    popcorn: { name: "Popcorn Scatter" },
    shock: { name: "Spice Shockwave" }
  };
  const TRAY_KINDS = Object.keys(TRAYS);
  // Experimental pickups are outside the shipped tray pool and Classic goals.
  const GLAZE = { name: "Golden Glaze", frames: 150, interval: 75 };
  const trayName = kind => kind === "glaze" ? GLAZE.name : TRAYS[kind].name;

  // Weapon strength. Before 0.1 a Soda Fountain cleared the whole table (29
  // crumbs a use with 16 alive on average), so trays did almost all the work.
  // Each game copies this and Survivors cards raise its own copy.
  const WEAPONS = {
    chili: { R: 2.8, embers: 6, emberSpeed: 7, emberLife: 1.3, blastDmg: 3, emberDmg: 1, patch: 0 },
    soda: { life: 3, len: 4.2, w: 0.26, dmg: 1 },
    vortex: { life: 3.0, R: 4.5, core: 2.1, dmg: 3, cores: 1, coinX: 1 },
    freeze: { R: 3.6, life: 3.2, shatter: 2, chain: false },
    popcorn: { n: 8, speed: 6.5, life: 1.8, pierce: 0, dmg: 1, turn: 7 },
    shock: { dmg: 6, boss: 4, weight: 0.35, gap: 90 }
  };

  // Classic: what each level adds, shown as a banner. Speed and crowd keep rising too.
  const LEVELS = ["", "", "Crumble Arrows join", "Dashing Sprinkles join", "Crumb rings close in",
    "Splitting Biscuits and sweeping lines", "Jelly Rollers and corner bursts",
    "Flapjack Flyers and spirals", "Crossfire!"];
  const CLASSIC_PLAN = {
    threats: { arrow: 30, sprinkle: 60, biscuit: 120, jelly: 150, flap: 180 },
    forms: { ring: 90, sweep: 120, corner: 150, spiral: 180, crossfire: 210 }
  };

  // Survivors tables. threats and forms are the table-clock second each one
  // starts. 1.0 ships three; Food Truck and Midnight Kitchen follow in 1.1.
  const TABLES = {
    bistro: { name: "Bistro Counter", free: true, grip: 1,
      threats: { arrow: 30, sprinkle: 100, biscuit: 200 }, special: ["kernel"],
      forms: { ring: 90, corner: 210, crossfire: 360 }, late: "ring", mid: "donut", final: "meatball" },
    picnic: { name: "Picnic Blanket", free: false, grip: 1,
      threats: { arrow: 30, flap: 70, biscuit: 170, sprinkle: 260 }, special: ["spitter"],
      forms: { sweep: 90, ring: 200, crossfire: 510 }, late: "sweep", mid: "centipede", final: "noodle", courseVersion: 2 },
    freezer: { name: "Frosty Freezer", free: false, grip: 0.75,
      threats: { sprinkle: 30, jelly: 90, flap: 160, arrow: 250 }, special: ["kernel", "spitter"],
      forms: { spiral: 90, corner: 200, ring: 360 }, late: "spiral", mid: "mould", final: "popper" }
  };
  const TABLE_IDS = Object.keys(TABLES);

  // Short stages: one clear job each. `balance` replaces SURVIVORS values,
  // threats and forms replace the table's. Three stars: finish, the skill, and
  // losing no hearts. A stage ends on its clock, or when its boss falls.
  function fastWin(seconds) {
    return { text: "Win before " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"),
      short: "Fast win", need: 1, deadline: seconds, value: g => Number(g.cleared && g.clearTime < seconds) };
  }
  const STAGES = [
    { id: "bistro-1", table: "bistro", name: "First Order", seconds: 45, cards: false,
      brief: "Steer into snack trays to clear the crumbs.", threats: {}, forms: {},
      skill: { text: "Use 3 trays", short: "Trays", need: 3, value: (g) => g.traysUsed },
      balance: { waveTime: 60, trayEvery: 3.5, rollGap0: 3.4 } },
    { id: "bistro-2", table: "bistro", name: "Sweet Tooth", seconds: 75,
      brief: "Cleared crumbs drop pink Sugar Cubes. Fill the bar to pick a card.", threats: {}, forms: {},
      skill: { text: "Collect 20 Sugar Cubes", short: "Cubes", need: 20, value: (g) => g.track.cubes },
      balance: { trayEvery: 3.5, clusterBase: 4, rollGap0: 2.6 } },
    { id: "bistro-3", table: "bistro", name: "Arrow Alley", seconds: 90,
      brief: "Arrows line up before they fly. Read the line, then step aside.", threats: { arrow: 6 }, forms: {},
      skill: { text: "Escape 5 arrow groups", short: "Arrows", need: 5, value: (g) => g.track.arrowsEscaped },
      balance: { arrowGap0: 9, arrowGapMin: 7, rollGap0: 3.4 } },
    { id: "bistro-4", table: "bistro", name: "Chain Reaction", seconds: 90,
      brief: "Let a crowd chase you, then lead it to a tray.", threats: {}, forms: { ring: 35 },
      skill: { text: "Make a chain of 12", short: "Chain", need: 12, value: (g) => Math.max(g.chain, g.bestChain) },
      balance: { clusterBase: 5, rollGap0: 2.2, maxAlive0: 24, rollSpeed0: 1.1, formGap0: 24 } },
    { id: "bistro-5", table: "bistro", name: "Donut Dash", seconds: 45, boss: { kind: "donut", hp: 6 },
      brief: "Runaway Donut arrives at 0:45. Only trays can hurt it.", threats: { arrow: 15 }, forms: {},
      skill: { text: "Use 6 trays", short: "Trays", need: 6, value: (g) => g.traysUsed },
      balance: {} },
    { id: "bistro-6", table: "bistro", name: "Lazy Susan", seconds: 105, spin: true,
      brief: "Trays circle the centre. Aim just ahead of the moving tray.", threats: { arrow: 30 }, forms: {},
      skill: { text: "Use 5 moving trays", short: "Trays", need: 5, value: g => g.traysUsed },
      balance: { trayEvery: 4, trayCapAt: 120 } },
    { id: "bistro-7", table: "bistro", name: "Biscuit Break", seconds: 120,
      brief: "Splitting biscuits leave tiny crumbs. Save space to turn back.", threats: { biscuit: 4 }, forms: {},
      skill: { text: "Clear 100 crumbs", short: "Clears", need: 100, value: g => g.kills },
      balance: { biscuitShare: 0.32, trayEvery: 4 } },
    { id: "bistro-8", table: "bistro", name: "Close Shave", seconds: 105,
      brief: "Skim past crumbs until the ring glows. Back away and try again.", threats: {}, forms: { ring: 35 },
      skill: { text: "Graze for 8 seconds", short: "Graze", need: 8, value: g => g.grazeTime },
      balance: { clusterBase: 5, maxAlive0: 24 } },
    { id: "bistro-9", table: "bistro", name: "Kernel Panic", seconds: 150,
      brief: "Find the gap before the ring closes. Watch for popping kernels.", threats: {}, forms: { ring: 8 }, repeat: true,
      skill: { text: "Escape 3 rings without losing a heart", short: "Rings", need: 3, value: g => g.cleanRings || 0 },
      balance: { specialFrom: 25, formGap0: 20, formGapMin: 18, specialGap: 18 } },
    { id: "bistro-10", table: "bistro", name: "Meatball Showdown", seconds: 75, boss: { kind: "meatball", hp: 20 },
      brief: "Lure the Meatball down a long lane, then turn across it to a tray.", threats: { arrow: 12 }, forms: { ring: 38 },
      skill: fastWin(150),
      balance: { bossTrayEvery: 2.8 } },
    { id: "picnic-1", table: "picnic", name: "Blanket Fold", seconds: 75, repeat: true,
      brief: "Slip through the stitched gap as each row sweeps past.", threats: {}, forms: { sweep: 3 },
      skill: { text: "Cross 3 marked gaps", short: "Gaps", need: 3, value: g => g.gaps || 0 },
      balance: { formGap0: 10, formGapMin: 10, rollGap0: 5, waveFrom: 1, waveLow: 1, wavePeak: 1 } },
    { id: "picnic-2", table: "picnic", name: "Flying Breakfast", seconds: 75,
      brief: "Draw the flyers towards a tray before you collect it.", threats: { flap: 4 }, forms: {},
      skill: { text: "Clear 3 Flapjack Flyers", short: "Flyers", need: 3, value: g => g.track.kinds.flap || 0 },
      balance: { flapGap: 9, trayEvery: 4 } },
    { id: "picnic-3", table: "picnic", name: "Checkered Lines", seconds: 90,
      brief: "Sidestep the arrows before crossing the blanket.", threats: { arrow: 6 }, forms: { sweep: 24 }, repeat: true,
      skill: { text: "Escape 5 arrow groups", short: "Arrows", need: 5, value: g => g.track.arrowsEscaped },
      balance: { arrowGap0: 10, arrowGapMin: 8, formGap0: 26 } },
    { id: "picnic-4", table: "picnic", name: "Cookie Crumble", seconds: 90,
      brief: "Break biscuits near the ring and catch the little crumbs in one chain.", threats: { biscuit: 5 }, forms: { ring: 28 },
      skill: { text: "Make a chain of 15", short: "Chain", need: 15, value: g => Math.max(g.chain, g.bestChain) },
      balance: { biscuitShare: 0.28, clusterBase: 5, trayEvery: 4 } },
    { id: "picnic-5", table: "picnic", name: "Licorice Loop", seconds: 45, boss: { kind: "centipede", hp: 8 },
      brief: "Leave room for the tail as you turn back for trays.", threats: { flap: 8 }, forms: { sweep: 15 },
      skill: fastWin(105),
      balance: { bossTrayEvery: 2.8 } },
    { id: "picnic-6", table: "picnic", name: "Basket Carousel", seconds: 105, spin: true,
      brief: "Meet a moving tray on the far side of the sweep.", threats: { flap: 16 }, forms: { sweep: 8 }, repeat: true,
      skill: { text: "Use 9 moving trays", short: "Trays", need: 9, value: g => g.traysUsed },
      balance: { trayEvery: 4, formGap0: 22, formGapMin: 18 } },
    { id: "picnic-7", table: "picnic", name: "Sticky Fingers", seconds: 105,
      brief: "Loop around syrup shots to scoop up the pink cubes.", threats: { biscuit: 7, flap: 30 }, forms: { ring: 35 },
      skill: { text: "Collect 40 Sugar Cubes", short: "Cubes", need: 40, value: g => g.track.cubes },
      balance: { specialFrom: 10, specialGap: 20, trayEvery: 4 } },
    { id: "picnic-8", table: "picnic", name: "Crisscross", seconds: 120,
      brief: "Watch both edges. Save a tray for the crossing lines.", threats: { sprinkle: 12, biscuit: 24 }, forms: { crossfire: 5 }, repeat: true,
      skill: { text: "Clear 120 crumbs", short: "Clears", need: 120, value: g => g.kills },
      balance: { formGap0: 25, clusterBase: 5, trayEvery: 4 } },
    { id: "picnic-9", table: "picnic", name: "Thread the Needle", seconds: 120,
      brief: "Line up early with the stitching. Dodge flyers between rows.", threats: { flap: 10 }, forms: { sweep: 4 }, repeat: true,
      skill: { text: "Cross 4 marked gaps", short: "Gaps", need: 4, value: g => g.gaps || 0 },
      balance: { formGap0: 13, formGapMin: 12, rollGap0: 5, waveFrom: 1, waveLow: 1, wavePeak: 1 } },
    { id: "picnic-10", table: "picnic", name: "Pasta Picnic", seconds: 75, boss: { kind: "noodle", hp: 14 },
      brief: "Follow the opening between noodle arms to the next tray.", threats: { arrow: 15, biscuit: 30 }, forms: { sweep: 5, crossfire: 30 },
      skill: fastWin(150),
      balance: { bossTrayEvery: 2.8, formGap0: 25 } },
    { id: "freezer-1", table: "freezer", name: "Ice Break", seconds: 75, ice: true,
      brief: "Grab a blue tray near crumbs. Slide through the ice to shatter them.", threats: {}, forms: {},
      skill: { text: "Shatter 6 frozen crumbs", short: "Shatters", need: 6, value: g => g.track.shatters },
      balance: { trayEvery: 3.5, clusterBase: 5, freezeRadius: 4.2, guidedTrays: 3 } },
    { id: "freezer-2", table: "freezer", name: "Sprinkle Slide", seconds: 75,
      brief: "Brake early on the ice. Turn across a sprinkle’s dash.", threats: { sprinkle: 4 }, forms: {},
      skill: { text: "Clear 3 Dashing Sprinkles", short: "Sprinkles", need: 3, value: g => g.track.kinds.sprinkle || 0 },
      balance: { sprinkleGap: 10, trayEvery: 4 } },
    { id: "freezer-3", table: "freezer", name: "Soft Serve", seconds: 90,
      brief: "Follow the curve of the spiral and collect the cubes behind it.", threats: {}, forms: { spiral: 6 }, repeat: true,
      skill: { text: "Collect 30 Sugar Cubes", short: "Cubes", need: 30, value: g => g.track.cubes },
      balance: { formGap0: 24, trayEvery: 4 } },
    { id: "freezer-4", table: "freezer", name: "Jelly on Ice", seconds: 90,
      brief: "Jelly Rollers take two hits. Lead them from one tray to the next.", threats: { jelly: 4 }, forms: { corner: 35 },
      skill: { text: "Clear 5 Jelly Rollers", short: "Rollers", need: 5, value: g => g.track.kinds.jelly || 0 },
      balance: { jellyShare: 0.22, trayEvery: 3.8 } },
    { id: "freezer-5", table: "freezer", name: "Wobble Watch", seconds: 45, boss: { kind: "mould", hp: 8 },
      brief: "Steer clear of the landing mark. Turn back for a tray after the bounce.", threats: { sprinkle: 8 }, forms: { spiral: 12 },
      skill: fastWin(105),
      balance: { bossTrayEvery: 2.8 } },
    { id: "freezer-6", table: "freezer", name: "Snow Globe", seconds: 105, spin: true, ice: true,
      brief: "Cut ahead of a circling tray, then turn through the frozen group.", threats: {}, forms: { spiral: 35 },
      skill: { text: "Shatter 10 frozen crumbs", short: "Shatters", need: 10, value: g => g.track.shatters },
      balance: { trayEvery: 3, clusterBase: 4, rollGap0: 3.5 } },
    { id: "freezer-7", table: "freezer", name: "Cold Corners", seconds: 105,
      brief: "Leave a lane down the middle as the corners fill up.", threats: { jelly: 12, flap: 36 }, forms: { corner: 6 }, repeat: true,
      skill: { text: "Make a chain of 18", short: "Chain", need: 18, value: g => Math.max(g.chain, g.bestChain) },
      balance: { formGap0: 22, formGapMin: 20, clusterBase: 5, trayEvery: 4 } },
    { id: "freezer-8", table: "freezer", name: "Slush Rush", seconds: 120, spin: true,
      brief: "Cut across the arrows to intercept a tray before it drifts away.", threats: { arrow: 6, sprinkle: 27 }, forms: { spiral: 25 },
      skill: { text: "Escape 7 arrow groups", short: "Arrows", need: 7, value: g => g.track.arrowsEscaped },
      balance: { arrowGap0: 11, arrowGapMin: 9, trayEvery: 4 } },
    { id: "freezer-9", table: "freezer", name: "Frost Rings", seconds: 135,
      brief: "Start moving as the ring forms. Leave space to dodge stray shots.", threats: { jelly: 14 }, forms: { ring: 6 }, repeat: true,
      skill: { text: "Escape 3 rings without losing a heart", short: "Rings", need: 3, value: g => g.cleanRings || 0 },
      balance: { specialFrom: 22, specialGap: 22, formGap0: 19, formGapMin: 17 } },
    { id: "freezer-10", table: "freezer", name: "Pop Freeze", seconds: 60, boss: { kind: "popper", hp: 8 },
      brief: "Plan a wide turn around the kernels before diving for a tray.", threats: { sprinkle: 10 }, forms: { spiral: 6, corner: 30 },
      skill: fastWin(150),
      balance: { bossTrayEvery: 2.8, formGap0: 25, popperLock: 0.55 } }
  ];

  // Bosses: hp in damage points, parts break off as hp falls.
  const BOSSES = {
    donut: { name: "Runaway Donut", hp: 12, parts: 4, r: 0.8 },
    meatball: { name: "Giant Meatball", hp: 20, parts: 5, r: 0.95 },
    centipede: { name: "Licorice Centipede", hp: 16, parts: 8, r: 0.48 },
    noodle: { name: "Noodle Tangle", hp: 18, parts: 6, r: 0.85 },
    mould: { name: "Jelly Mould", hp: 13, parts: 4, r: 0.85 },
    popper: { name: "Popcorn Machine", hp: 20, parts: 4, r: 0.9 }
  };

  // Survivors cards: 18 at 1.0, up to 3 ranks each. text[i] describes rank i+1.
  const CARDS = {
    chili: { group: "tray", name: "Chili", text: ["6 → 9 embers", "29% wider blast", "Leaves a hot patch"] },
    soda: { group: "tray", name: "Soda", text: ["29% longer reach", "54% wider spray", "3 → 4.5 seconds of spray"] },
    vortex: { group: "tray", name: "Vortex", text: ["24% wider pull", "Double Vortex coins", "A second core"] },
    freeze: { group: "tray", name: "Brain Freeze", text: ["3.2 → 4.6 seconds frozen", "Shatters trigger a chain", "Wider freeze radius"] },
    popcorn: { group: "tray", name: "Popcorn Scatter", text: ["8 → 12 kernels", "Kernels pierce", "Faster kernels that last longer"] },
    shock: { group: "tray", name: "Spice Shockwave", text: ["More likely · 70s minimum gap", "More likely · 50s minimum gap", "More likely · 35s minimum gap"] },
    orbit: { group: "helper", name: "Popcorn Orbit", text: ["2 kernels circle you", "3 kernels", "4 kernels"] },
    puff: { group: "helper", name: "Pepper Puff", text: ["A pulse every 4 s", "Every 3.2 s, wider", "Every 2.5 s, widest"] },
    syrup: { group: "helper", name: "Syrup Trail", text: ["Slows crumbs behind you", "A longer trail", "Slows them more"] },
    magnet: { group: "helper", name: "Crumb Magnet", text: ["Pull Sugar Cubes from further", "Further", "Furthest"] },
    lucky: { group: "helper", name: "Lucky Button", text: ["A shield every 45 s", "Every 35 s", "Every 25 s"] },
    radar: { group: "helper", name: "Tray Radar", text: ["Trays appear nearer you", "Nearer and sooner", "Nearest and soonest"] },
    speed: { group: "stat", name: "Quick Paws", text: ["+7% speed", "+14% speed", "+21% speed"] },
    grip: { group: "stat", name: "Grip", text: ["Steadier steering", "Steadier", "Steadiest"] },
    graze: { group: "stat", name: "Close Shave", text: ["Wider graze band", "Wider", "Widest"] },
    heart: { group: "stat", name: "Picnic Heart", text: ["+1 heart", "+1 heart", "+1 heart"] },
    trayfreq: { group: "stat", name: "Fresh Trays", text: ["Trays come sooner", "Sooner, one more on the table", "Soonest"] },
    sugar: { group: "stat", name: "Sweet Tooth", text: ["+30% Sugar Cubes", "+60%", "+90%"] }
  };
  const CARD_IDS = Object.keys(CARDS);
  const RECIPES = [
    { id: "cyclone", name: "Sugar Cyclone", tray: "vortex", helper: "magnet", effect: "Both cores pull nearby Sugar Cubes to you when they collapse." },
    { id: "float", name: "Root Beer Float", tray: "soda", helper: "syrup", effect: "The spray slows surviving crumbs for 1.2 seconds. Syrup Trail cannot double the slow." }
  ];
  const recipeReady = (recipe, cards) => cards[recipe.tray] === 3 && cards[recipe.helper] > 0;
  const damageSource = by => ["ember", "blast", "patch"].includes(by) ? "chili" : by === "shatter" ? "freeze" : by;

  // The bot's card order: survival first, then trays that clear crowds.
  const CARD_ORDER = ["heart", "lucky", "chili", "orbit", "soda", "puff", "trayfreq", "radar", "speed",
    "popcorn", "vortex", "freeze", "magnet", "sugar", "graze", "syrup", "grip", "shock"];

  // mulberry32: small, fast and the same everywhere.
  function rng(seed) {
    let a = seed >>> 0;
    function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    next.state = () => a;
    return next;
  }

  // The Daily Classic seed: the same for everyone on a local day.
  function dailySeed(dateKey) {
    let h = 2166136261;
    for (let i = 0; i < dateKey.length; i++) { h ^= dateKey.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) || 1;
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hyp = Math.hypot;
  const TAU = Math.PI * 2;

  // Only unranked Full Course sessions can cross a process restart.
  const CHECKPOINT_VERSION = 1;
  function restoreCourse(snapshot) {
    try {
      if (!snapshot || snapshot.version !== CHECKPOINT_VERSION || typeof snapshot.data !== "string"
        || snapshot.data.length > 500000 || dailySeed(snapshot.data) !== snapshot.checksum) return null;
      const state = JSON.parse(snapshot.data);
      const { opts, game } = state;
      if (opts.casual !== true || opts.mode !== "survivors" || opts.stage || opts.daily || game.banquet || game.stage
        || game.mode !== "survivors" || game.table !== (opts.table || "bistro")
        || game.character !== (opts.character || "corgi") || game.difficulty !== (opts.difficulty || "standard")
        || game.wave !== Math.floor(game.clock / SURVIVORS.waveTime)
        || (game.status === "cards" && (!Array.isArray(game.offer) || !game.offer.every(k => CARD_IDS.includes(k))))
        || game.cleared || game.overtime || game.bosses.length || !["playing", "cards"].includes(game.status)
        || !TABLE_IDS.includes(game.table) || !CHARACTER_IDS.includes(game.character)
        || !Object.hasOwn(DIFFICULTY, game.difficulty) || !Number.isInteger(game.wave) || game.wave < 1
        || !Number.isInteger(state.random) || !Number.isFinite(game.coins) || game.hearts <= 0) return null;
      return { opts, game: createGame(opts, state) };
    } catch { return null; }
  }

  function createGame(opts = {}, saved = null) {
    const banquet = opts.mode === "banquet";
    const service = banquet && BANQUETS[TABLE_IDS.includes(opts.table) ? opts.table : "bistro"];
    const survivors = banquet || opts.mode === "survivors";   // Banquet plays by Survivors rules
    // Training uses the real stage loop without adding campaign IDs or unlocks.
    const drill = survivors && !banquet && !opts.stage;
    const lesson = drill && STAGES.find(s => s.id === opts.training || (s.boss && s.boss.kind === opts.training));
    const training = lesson ? lesson.boss?.kind || "stage" : drill && opts.training === "weave" ? "weave" : null;
    const stage = training === "weave" ? {
      id: "weave", table: "bistro", name: "Thread the Needle", cards: false, seconds: 30,
      threats: {}, forms: {}, balance: { waveTime: 60 },
      skill: { short: "Gates", text: "Cross both stitched gates", need: 2, value: g => g.gaps || 0 }
    } : training === "stage" ? { ...lesson, seconds: 30 } : lesson ? {
      ...lesson, seconds: 3, cards: false, threats: {}, forms: {},
      balance: { trayFirst: 4, bossTrayEvery: 3, waveTime: 60, popperLock: lesson.balance?.popperLock }
    } : survivors && !banquet && STAGES.find((s) => s.id === opts.stage) || null;
    const B = stage ? Object.assign({}, BALANCE, SURVIVORS, { specialFrom: Infinity, champFrom: Infinity }, stage.balance)
      : banquet ? Object.assign({}, BALANCE, SURVIVORS, service) : survivors ? Object.assign({}, BALANCE, SURVIVORS) : BALANCE;
    const seed = (opts.seed >>> 0) || 1;
    let rand = rng(seed);
    const charId = survivors && CHARACTERS[opts.character] ? opts.character : "corgi";
    const table = banquet ? service.surface : stage ? stage.table : survivors ? (TABLES[opts.table] ? opts.table : "bistro") : null;
    const T = stage ? Object.assign({}, TABLES[table], { threats: stage.threats, forms: stage.forms }) : banquet ? Object.assign({}, TABLES[table], { threats: B.threats, forms: B.forms }) : table ? TABLES[table] : null;
    const diffId = survivors && DIFFICULTY[opts.difficulty] ? opts.difficulty : "standard";
    const practice = !survivors && !!opts.practice;
    const rushLevel = opts.mode === "classic" && !opts.daily && !practice && [4, 5].includes(opts.rushLevel) ? opts.rushLevel : 0;
    const rushOffset = rushLevel ? (rushLevel - 1) * B.levelEvery : 0;
    const sideWrap = opts.mode === "classic" && opts.practice === true && !opts.daily && opts.sideWrap === true;
    const base = survivors ? CHARACTERS[charId] : CLASSIC_HERO;
    const perks = survivors ? (opts.perks || {}) : {};
    const mastery = survivors ? (opts.mastery || {}) : {};
    const plan = survivors ? T : CLASSIC_PLAN;
    const W = banquet ? B.w : ARENA.w, H = banquet ? B.h : ARENA.h;
    // The part of the board on screen. Threats and trays arrive around it.
    const V = { x0: 0, x1: W, y0: 0, y1: H };
    const course = survivors && !stage && !banquet;
    const pickupGrace = course && opts.pickupGrace === true;
    const glaze = course && !opts.daily && !opts.casual && opts.glaze === true;
    const spawnMul = survivors ? DIFFICULTY[diffId].spawn : 1;
    let nextId = 1;
    const pool = [];        // dead crumb objects, reused so play makes no garbage

    const hearts = survivors ? DIFFICULTY[diffId].hearts + (base.heart || 0) : practice ? 3 : 1;
    const g = {
      seed, mode: survivors ? "survivors" : "classic", practice, sideWrap, table, character: charId, difficulty: survivors ? diffId : "classic",
      banquet, arena: { w: W, h: H }, blocks: [], order: null, ordersDone: 0, course: 1, courseT: 0, bars: 0, picksLeft: 0,
      status: "playing", time: 0, clock: 0, frame: 0,
      score: 0, kills: 0, traysUsed: 0, hits: 0, cause: null,
      hearts, maxHearts: hearts, shield: survivors && (charId === "ted" || !!mastery.shield), invuln: B.startSafe,
      graceFrames: 0, glazeFrames: 0, glazeDuration: glaze && opts.shortGlaze ? 120 : GLAZE.frames, glazeId: 0, nextGlaze: 45,
      graze: 0, mult: 1, bestMult: 1, grazing: false, grazeTime: 0,
      rushLevel, level: rushLevel || 1, chain: 0, chainT: 0, bestChain: 0,
      stats: { rollSpeed: 0, cap: 0, gap: 0 },
      // px/py on the player, crumbs and embers hold the previous step, so the
      // renderer can draw between steps on any screen rate.
      player: { x: W / 2, y: H * 0.4, px: W / 2, py: H * 0.4, vx: 0, vy: 0, hx: 0, hy: 1, r: base.r, ax: 0, ay: 0, sticky: 0 },
      crumbs: [], trays: [], embers: [], blasts: [], vortices: [], soda: null, pops: [], patches: [], waves: [],
      trayQueue: [], events: [],
      // What happened in the run, for goals and the end screen.
      track: { graceContacts: 0, partnerOffers: {}, kinds: {}, killsBy: {}, bossDamage: {}, bestUse: {}, shatters: 0, ringsEscaped: 0, x5Hold: 0, x5Best: 0, shockUsed: 0, cubes: 0, arrowsEscaped: 0 },
      stage, skillDone: false,
      // Survivors only.
      cards: {}, cardsTaken: 0, offer: null, rerolls: 1 + (perks.reroll || 0), countdown: 0,
      xp: 0, xpNeed: banquet ? B.barNeed : B.xpNeed0 || 0, cubes: [], coins: 0, bosses: [], bossesBeaten: 0, cleared: false, overtime: false, treatAt: 0,
      clearTime: 0, overtimeScore: 0, backpack: null, backpackOn: !!mastery.backpack, trayMagnet: !!mastery.magnet,
      special: { t: 0, ready: true }, orbit: { a: 0, pts: [] }, trail: [], lap: 0, foxStreak: 0, beat: 0,
      W: JSON.parse(JSON.stringify(WEAPONS)),
      step, pick, reroll, overtimeStart, finish
    };
    if (B.freezeRadius) g.W.freeze.R = B.freezeRadius;
    const track = g.track;
    // Character and perk stats, raised by stat cards.
    const hero = { maxSpeed: base.maxSpeed * (1 + 0.03 * (perks.speed || 0)), accel: base.accel * (1 + 0.03 * (perks.speed || 0)),
      grip: base.grip * (T ? T.grip : 1), steerAccel: base.steerAccel, grazeBand: B.grazeBand };

    if (banquet) { hero.maxSpeed *= B.heroSpeed; hero.accel *= B.heroSpeed; hero.steerAccel *= B.heroSpeed; placeBlocks(); updateView(); }

    const first = (k) => (plan.threats[k] == null ? Infinity : plan.threats[k]);
    const formFrom = Math.min(...Object.values(plan.forms));
    // Threat timers count down only once their threat has started.
    const timers = { roll: training && training !== "stage" ? Infinity : 0.6, arrow: 0, sprinkle: 0, flap: 0, form: 0, tray: B.trayFirst, special: 0,
      puff: 4, shieldCd: 45, trail: 0, pulse: 5, beat: 0, order: B.orderFirst };
    // Stagger the first pattern so the two-second tray has an escape lane.
    if (rushLevel) Object.assign(timers, { arrow: 1.5, sprinkle: 3.5, form: 5.5 });
    if (training) g.training = training;
    if (training === "weave") timers.tray = Infinity;
    let lastTray = null, lastTray2 = null, lastShock = -1e9, lastForm = null;
    const banners = {};
    for (let i = 0; i < 3; i++) g.trayQueue.push(nextTrayKind());

    // Experiments are limited to ordinary Full Course runs.
    const rampVortex = survivors && !stage && !banquet && opts.rampVortex;
    const recipes = course && !opts.daily && !opts.casual
      ? RECIPES.filter(r => opts.recipes === true || opts.recipes === r.id) : [];
    // The optional Auto trial breaks ties within the same card group only.
    if (opts.autoPair && recipes.length) g.autoPairs = recipes;
    function activeRecipe(tray) {
      return recipes.find(r => r.tray === tray && recipeReady(r, g.cards));
    }

    // Survivors starts with the ranks bought between runs.
    if (survivors && opts.ranks) for (const k of Object.keys(opts.ranks)) for (let i = 0; i < Math.min(3, opts.ranks[k] | 0); i++) applyCard(k);

    // ── helpers ───────────────────────────────────────────────────
    function emit(type, data) { g.events.push(Object.assign({ type }, data)); }
    function rank(id) { return g.cards[id] || 0; }
    // Only the difficulty clock advances in Rush. Tray and scoring clocks start at zero.
    function tnow() { return survivors ? g.clock : g.time + rushOffset; }
    function unlocked(kind) { return plan.threats[kind] != null && tnow() >= plan.threats[kind]; }

    function makeCrumb(type, x, y, champ) {
      const c = pool.pop() || {};
      const C = CRUMBS[type];
      c.id = nextId++; c.type = type; c.x = x; c.y = y; c.px = x; c.py = y; c.vx = 0; c.vy = 0;
      c.r = C.r; c.state = C.proj ? "live" : "spawn"; c.t = 0; c.mode = ""; c.mt = 0;
      c.dx = 0; c.dy = 0; c.speedVar = 0.9 + rand() * 0.2; c.hp = C.hp; c.maxHp = C.hp; c.cd = 0;
      c.leader = false; c.splitAngle = null; c.glazeId = 0; c.champ = false; c.pack = false; c.frozen = 0; c.foam = 0; c.slow = 1; c.cx = 0; c.cy = 0; c.ang = 0; c.rad = 0; c.life = 0;
      if (champ) { c.champ = true; c.hp += 2 + (rand() < 0.4 ? 1 : 0); c.maxHp = c.hp; c.r *= 1.2; }
      g.crumbs.push(c);
      return c;
    }

    function damage(c, amt, by, activation) {
      if (c.state === "dead") return;
      if (c.cd > 0 && by !== "shock") return;
      c.hp -= amt; c.cd = B.hitCd;
      if (c.hp <= 0) kill(c, true, by, activation);
      else emit("hurt", { by, x: c.x, y: c.y, crumb: c.type, champ: c.champ });
    }

    function kill(c, scored, by, activation) {
      if (c.state === "dead") return;
      c.state = "dead";
      const C = CRUMBS[c.type];
      if (scored && !C.proj) {
        const pts = C.points * (c.champ ? 3 : 1) * g.mult * (by === "shatter" ? 1.5 : 1);
        g.score += pts; g.kills++;
        g.chain++; g.chainT = B.chainGap;
        track.kinds[c.type] = (track.kinds[c.type] || 0) + 1;
        if (by) {
          const k = damageSource(by);
          track.killsBy[k] = (track.killsBy[k] || 0) + 1;
          if (activation) {
            activation.kills = (activation.kills || 0) + 1;
            track.bestUse[k] = Math.max(track.bestUse[k] || 0, activation.kills);
          }
        }
        if (survivors) {
          const n = stage && stage.cards === false ? 0 : c.champ ? 5 : rand() < C.cube ? 1 : 0;
          for (let i = 0; i < n; i++) dropCube(c.x + (rand() - 0.5) * 0.5 * (n > 1), c.y + (rand() - 0.5) * 0.5 * (n > 1));
          g.coins += (c.champ ? 2 : 0.1) * (by === "vortex" ? 2 * g.W.vortex.coinX : 1);
        }
        emit("kill", { x: c.x, y: c.y, crumb: c.type, pts: Math.round(pts), by, champ: c.champ });
        // A Splitting Biscuit breaks into three fast minis (not on a shockwave).
        if (c.type === "biscuit" && by !== "shock") {
          const off = rand() * TAU;
          for (let i = 0; i < 3; i++) {
            const a = off + (i / 3) * TAU;
            const m = makeCrumb("mini", clamp(c.x + Math.cos(a) * 0.35, 0.3, W - 0.3), clamp(c.y + Math.sin(a) * 0.35, 0.3, H - 0.3));
            m.splitAngle = a; m.t = B.spawnTime - B.miniWarn; m.vx = Math.cos(a) * 2; m.vy = Math.sin(a) * 2;
          }
        }
      } else {
        emit("poof", { by, x: c.x, y: c.y, crumb: c.type });
      }
    }


    function dropCube(x, y) {
      if (g.cubes.length >= 120) g.cubes.shift();
      g.cubes.push({ id: nextId++, x: clamp(x, 0.3, W - 0.3), y: clamp(y, 0.3, H - 0.3), px: x, py: y, t: 0 });
    }

    // ── Banquet: the big board ────────────────────────────────────
    function updateView() {
      const p = g.player, hw = ARENA.w / 2, hh = ARENA.h / 2;
      const cx = clamp(p.x, hw, W - hw), cy = clamp(p.y, hh, H - hh);
      V.x0 = cx - hw; V.x1 = cx + hw; V.y0 = cy - hh; V.y1 = cy + hh;
    }
    // Round objects on a loose grid, well apart, with the start left clear.
    function placeBlocks() {
      const place = rng(seed ^ 0x5bd1e995), p = g.player, cells = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) {
        const x = 3 + i * 6 + (place() - 0.5) * 1.8, y = 3 + j * 6 + (place() - 0.5) * 1.8;
        if (hyp(x - p.x, y - p.y) > 3.5) cells.push({ x, y, s: place() });
      }
      cells.sort((a, b) => a.s - b.s);
      const kinds = service.blocks;
      cells.slice(0, kinds.length).forEach((c, i) => g.blocks.push({ id: nextId++, kind: kinds[i], x: c.x, y: c.y, r: kinds[i] === "stand" ? 1 : kinds[i] === "pot" ? 0.8 : 0.5 }));
    }
    function clearOfBlocks(x, y, gap) {
      for (const b of g.blocks) if (hyp(x - b.x, y - b.y) < b.r + gap) return false;
      return true;
    }
    function stepBlocksPlayer() {
      const p = g.player;
      for (let i = g.blocks.length - 1; i >= 0; i--) {
        const b = g.blocks[i], dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy) || 0.01, min = b.r + p.r;
        if (d >= min) continue;
        if (b.kind === "jar") {
          g.blocks.splice(i, 1);
          for (let k = 0; k < 4; k++) dropCube(b.x + (rand() - 0.5) * 1.4, b.y + (rand() - 0.5) * 1.4);
          emit("jar", { x: b.x, y: b.y });
          continue;
        }
        const nx = dx / d, ny = dy / d, into = p.vx * nx + p.vy * ny;
        p.x = b.x + nx * min; p.y = b.y + ny * min;
        if (into < 0) { p.vx -= nx * into; p.vy -= ny * into; }
      }
    }
    // Crumbs slide round objects. Dashes, arrows and shots stop dead: cover works.
    function stepBlocksCrumbs(dt) {
      const p = g.player;
      for (const c of g.crumbs) {
        if (c.state === "dead") continue;
        const flies = c.type === "arrow" || CRUMBS[c.type].proj;
        if (flies && c.state === "spawn") continue;
        for (const b of g.blocks) {
          const dx = c.x - b.x, dy = c.y - b.y, min = b.r + (flies ? 0 : c.r);
          if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
          const d = hyp(dx, dy) || 0.01;
          if (d >= min) continue;
          if (flies) { kill(c, false); break; }
          const nx = dx / d, ny = dy / d;
          const side = nx * (p.y - c.y) - ny * (p.x - c.x) >= 0 ? 1 : -1;
          c.x = b.x + nx * min - ny * side * 1.3 * dt; c.y = b.y + ny * min + nx * side * 1.3 * dt;
          if (c.mode === "dash") { c.mode = "wander"; c.mt = 2; c.vx = c.vy = 0; } else if (c.mode === "ring" || c.mode === "burst") c.mode = "";
        }
        // A crumb left far behind comes back in just off screen, so a phone
        // never draws a crowd nobody can see.
        if (c.pack) continue;
        if (Math.abs(c.x - p.x) > 8 || Math.abs(c.y - p.y) > 12.5) {
          if (flies) { if (hyp(c.x - p.x, c.y - p.y) > 14) c.state = "dead"; continue; }
          const at = edgePoint(B.safeSpawn);
          if (!at) continue;
          c.x = c.px = at.x; c.y = c.py = at.y; c.vx = c.vy = 0; c.state = "spawn"; c.t = 0.3;
          c.mode = c.type === "sprinkle" ? "wander" : ""; if (c.type === "sprinkle" || c.type === "kernel") c.mt = 3;
        }
      }
    }
    function rushNow() {
      if (g.bosses.length) return 1;
      const s = g.courseT, left = B.courseTime - s;
      if (g.course === 1 && s < 12) return 0.25;   // time to learn the stick and find the first order
      return left < 8 ? 0.35 : (0.6 + 0.8 * Math.min(1, s / 40)) * B.courseRush[Math.min(B.courseRush.length, g.course) - 1];
    }
    // Survivors waves: build, peak, breather. Bosses and Overtime keep their own pace.
    function waveNow() {
      const s = g.clock % B.waveTime;
      if (s > B.waveTime - B.waveBreather) return B.waveLow;
      return B.waveFrom + (B.wavePeak - B.waveFrom) * s / (B.waveTime - B.waveBreather);
    }
    // A free spot near (x, y) for a jar or champion.
    function orderSpot(x, y, gap) {
      for (let k = 0; k < 30; k++) {
        const a = rand() * TAU, d = 0.6 + rand() * 2, at = { x: clamp(x + Math.cos(a) * d, 1.2, W - 1.2), y: clamp(y + Math.sin(a) * d, 1.2, H - 1.2) };
        if (clearOfBlocks(at.x, at.y, gap)) return at;
      }
      return { x, y };
    }
    function clearOrder() {
      g.order = null;
      g.blocks = g.blocks.filter((b) => !b.order);
      for (const c of g.crumbs) c.pack = false;
    }
    function nearDelivery(q, o) {
      if (o.kind === "slide") return legDistance(q, o.centre - o.span, o.y, o.centre + o.span, o.y) < 1.8;
      if (o.brake) return legDistance(q, o.x, o.y, o.x + o.length * Math.cos(o.angle), o.y + o.length * Math.sin(o.angle)) < 1.8;
      return o.kind === "stand" && hyp(q.x - o.x, q.y - o.y) < 1.8;
    }
    function delivery(kind, x, y, p, attempt) {
      if (kind === "slide") {
        // Leave both ends clear even when the hero cuts across the seam.
        const span = g.course === 2 ? 1.35 : 1.8;
        if (x < span + 1 || x > W - span - 1 ||
            g.blocks.some(b => legDistance(b, x - span, y, x + span, y) < b.r + 1.1)) return null;
        return { centre: x, span, direction: 1 };
      }
      if (!["brake", "bend", "long", "short"].includes(kind)) return {};
      // Prefer a bend behind cover. A clear angled lane also works on sparse boards.
      const angle = Math.atan2(p.y - y, p.x - x) + (kind === "bend" ? (attempt % 2 ? 1 : -1) * Math.PI / 3 : 0);
      const length = kind === "short" ? 2.2 : 3.4;
      const ax = x + length * Math.cos(angle), ay = y + length * Math.sin(angle);
      if (ax < 1 || ax > W - 1 || ay < 1 || ay > H - 1 ||
          g.blocks.some(b => legDistance(b, ax, ay, x, y) < b.r + 1.1)) return null;
      if (kind === "bend" && attempt < 32 && !g.blocks.some(b => b.kind !== "jar" && legDistance(b, p.x, p.y, x, y) < b.r + 0.5)) return null;
      return { angle, length, brake: true, held: 0 };
    }
    function spawnOrder() {
      if (B.courseTime - g.courseT < 12 || g.bosses.length) return;
      const p = g.player, firstOne = !g.orderKind;
      const sequence = service.orders?.[g.course - 1];
      const kind = sequence ? sequence[(g.orderIndex || 0) % sequence.length]
        : service.rotation[(service.rotation.indexOf(g.orderKind) + 1) % service.rotation.length];
      const min = kind === "long" ? 11 : kind === "short" ? 4 : firstOne ? 6 : 8;
      const max = kind === "short" ? 6 : firstOne ? 8 : 15;
      for (let i = 0; i < 40; i++) {
        const x = 2 + rand() * (W - 4), y = 2 + rand() * (H - 4), d = hyp(x - p.x, y - p.y);
        if (d < min || d > max || !clearOfBlocks(x, y, 1.6)) continue;
        const path = delivery(kind, x, y, p, i);
        if (!path) continue;
        if (sequence && g.trays.some(t => nearDelivery(t, { ...path, x, y, kind, centre: x }))) continue;
        g.orderKind = kind;
        if (sequence) g.orderIndex = (g.orderIndex || 0) + 1;
        const life = kind === "pack" ? B.packLife : B.orderLife;
        const o = g.order = { ...path, kind, x, y, t: 0, life: sequence ? Math.min(life, B.courseTime - g.courseT) : life,
          items: [], total: kind === "cherries" ? 6 : ["pack", "jars"].includes(kind) ? 3 : 1, left: 3 };
        if (kind === "jars") for (let k = 0; k < 3; k++) { const at = orderSpot(x, y, 0.9); g.blocks.push({ id: nextId++, kind: "jar", order: true, x: at.x, y: at.y, r: 0.5 }); }
        if (kind === "pack") for (let k = 0; k < 3; k++) { const at = orderSpot(x, y, 0.5); makeCrumb("roll", at.x, at.y, true).pack = true; }
        if (kind === "cherries") {
          let a = rand() * TAU, cx = x, cy = y;
          for (let k = 0; k < 6; k++) {
            let ix = clamp(cx, 1, W - 1), iy = clamp(cy, 1, H - 1);
            for (const b of g.blocks) { const bx = ix - b.x, by = iy - b.y, bd = hyp(bx, by) || 0.01; if (bd < b.r + 0.8) { ix = b.x + bx / bd * (b.r + 0.8); iy = b.y + by / bd * (b.r + 0.8); } }
            o.items.push({ x: ix, y: iy });
            a += (rand() - 0.5) * 1.2; cx = ix + Math.cos(a) * 1.4; cy = iy + Math.sin(a) * 1.4;
            if (cx < 1 || cx > W - 1 || cy < 1 || cy > H - 1) { a = Math.atan2(H / 2 - iy, W / 2 - ix); cx = ix + Math.cos(a) * 1.4; cy = iy + Math.sin(a) * 1.4; }
          }
        }
        emit("order", { kind });
        return;
      }
    }
    function stepOrder(dt) {
      const o = g.order, p = g.player;
      if (!o) { if ((timers.order -= dt) <= 0) spawnOrder(); return; }
      o.t += dt;
      if (o.t >= o.life) { clearOrder(); timers.order = B.orderGap; emit("order-miss", {}); return; }
      let done = false;
      if (o.kind === "slide") {
        // Point right for the first second, then follow a predictable round trip.
        const phase = Math.max(0, o.t - 1) * (g.course === 2 ? 0.85 : 1.15);
        o.x = o.centre + o.span * Math.sin(phase);
        o.direction = Math.cos(phase) < 0 ? -1 : 1;
        done = hyp(o.x - p.x, o.y - p.y) < p.r + 0.9;
      } else if (o.brake) {
        o.inside = hyp(o.x - p.x, o.y - p.y) <= 1.15;
        o.held = o.inside && hyp(p.vx, p.vy) < 1.8 ? o.held + dt : 0;
        done = o.held >= 0.25;
      } else if (o.kind === "cherries") {
        let best = 1e9;
        for (let i = o.items.length - 1; i >= 0; i--) {
          const q = o.items[i], d = hyp(q.x - p.x, q.y - p.y);
          if (d < p.r + 0.45) { o.items.splice(i, 1); gainXp(1); emit("cherry", { x: q.x, y: q.y, left: o.items.length }); }
          else if (d < best) { best = d; o.x = q.x; o.y = q.y; }
        }
        done = !o.items.length;
      } else if (o.kind === "jars" || o.kind === "pack") {
        let best = 1e9; o.left = 0;
        for (const q of o.kind === "jars" ? g.blocks : g.crumbs) {
          if (o.kind === "jars" ? !q.order : !q.pack || q.state === "dead") continue;
          o.left++;
          const d = hyp(q.x - p.x, q.y - p.y);
          if (d < best) { best = d; o.x = q.x; o.y = q.y; }
        }
        done = !o.left;
      } else done = hyp(o.x - p.x, o.y - p.y) < p.r + 0.9;
      if (!done) return;
      clearOrder(); timers.order = B.orderGap; g.ordersDone++;
      const pts = 150 * g.course * g.mult;
      g.score += pts;
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; dropCube(p.x + Math.cos(a) * 1.1, p.y + Math.sin(a) * 1.1); }
      // The reward is a tray two steps ahead.
      let kind = nextTrayKind(); if (kind === "shock") kind = "chili";
      for (let k = 0; k < 12; k++) {
        const a = Math.atan2(p.hy, p.hx) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = p.x + Math.cos(a) * 1.8, y = p.y + Math.sin(a) * 1.8;
        if (x < 1 || x > W - 1 || y < 1 || y > H - 1 || !clearOfBlocks(x, y, 0.8)) continue;
        g.trays.push({ id: nextId++, kind, x, y, t: 0, life: B.trayLife, order: g.traysSpawned = (g.traysSpawned || 0) + 1 });
        break;
      }
      emit("order-done", { x: p.x, y: p.y, pts });
    }
    function endCourse() {
      for (const c of g.crumbs) { kill(c, false); c.blastHit = null; pool.push(c); }
      g.crumbs.length = 0; clearOrder(); timers.order = B.orderFirst; g.courseT = 0; g.invuln = 1.5;
      emit("course-end", { course: g.course });
      if (g.course >= B.courses) { g.cleared = true; g.clearTime = g.time; g.status = "cleared"; emit("cleared", {}); return; }
      g.course++;
      if (service.orders) g.orderIndex = 0;
      if (g.hearts < g.maxHearts) g.hearts++;   // a breather gives one heart back
      g.picksLeft = B.picks + g.bars; g.bars = 0;
      g.offer = makeOffer(); g.status = "cards";
      emit("cards", {});
    }

    function runDrill() {
      // Each target stays put until collected or the next beat. Alternate sides to teach braking.
      const beat = Math.floor(g.clock / 5);
      if (g.drillBeat === beat) return;
      g.drillBeat = beat;
      if (g.gap) emit("banner", { text: "Missed gate · cross the stitches" });
      g.gap = null;
      g.trays.length = 0;
      if (beat < 2) {
        g.gap = { x: beat ? 6.5 : 2.5, y: beat ? 5 : 10, dy: 0, wait: 0 };
        return;
      }
      if (beat === 4) {
        const c = makeCrumb("sprinkle", g.player.x < W / 2 ? 7 : 2, 7.5);
        c.mode = "wander"; c.mt = 0.7;
      }
      const x = beat % 2 ? 7 : 2, y = beat < 4 ? 8 : beat === 4 ? 4 : 11;
      g.trays.push({ id: nextId++, kind: "chili", x, y, t: 0, life: 5, order: beat });
      emit("tray-spawn", { x, y, kind: "chili" });
      if (beat === 2 || beat === 4) emit("banner", { text: beat === 2 ? "Turn back for each tray" : "Dodge the dash and sprint!" });
    }

    function stageClear() {
      for (const c of g.crumbs) { kill(c, false); c.blastHit = null; pool.push(c); }
      g.crumbs.length = 0;
      g.cleared = true; g.clearTime = g.time; g.status = "cleared";
      emit("cleared", {});
    }
    function edgePoint(minDist) {
      const p = g.player;
      if (banquet) {
        for (let i = 0; i < 24; i++) {
          const side = Math.floor(rand() * 4), along = rand();
          const x = clamp(side === 0 ? V.x0 - 0.8 : side === 1 ? V.x1 + 0.8 : V.x0 + along * ARENA.w, 0.55, W - 0.55);
          // Tall phones show about two units past the view at the top and bottom.
          const y = clamp(side === 2 ? V.y0 - 2.8 : side === 3 ? V.y1 + 2.8 : V.y0 + along * ARENA.h, 0.55, H - 0.55);
          if (hyp(x - p.x, y - p.y) >= minDist && clearOfBlocks(x, y, 0.4)) return { x, y, side };
        }
        return null;
      }
      for (let i = 0; i < 16; i++) {
        const side = Math.floor(rand() * 4);
        const along = rand();
        const m = 0.55;
        const x = side === 0 ? m : side === 1 ? W - m : m + along * (W - 2 * m);
        const y = side === 2 ? m : side === 3 ? H - m : m + along * (H - 2 * m);
        if (hyp(x - p.x, y - p.y) >= minDist) return { x, y, side };
      }
      return null;
    }

    function liveCount() {
      let n = 0;
      for (const c of g.crumbs) if (c.state !== "dead" && c.type !== "arrow" && !CRUMBS[c.type].proj) n++;
      return n;
    }
    function countType(type) {
      let n = 0;
      for (const c of g.crumbs) if (c.type === type && c.state !== "dead") n++;
      return n;
    }
    function champChance() {
      if (!survivors || tnow() < B.champFrom) return 0;
      return Math.min(B.champChanceMax, B.champChance0 + (tnow() - B.champFrom) * B.champChanceGrow);
    }

    // ── spawning ──────────────────────────────────────────────────
    // Reserve ordinary cluster slots for the skill. Natural spawns count too.
    const jellyBy = stage?.id === "freezer-4" && !training ? [12, 25, 36, 44, 55, 65, 74] : null;
    let jellies = 0, flyers = 0, sprinkles = 0;
    const targetBy = !training && (stage?.id === "picnic-2" || stage?.id === "freezer-2")
      ? [8, 26, 48, 62] : null;
    function spawnCluster(forceJelly = false) {
      const t = tnow();
      let n = Math.min(B.clusterMax, Math.floor(B.clusterBase + t * B.clusterGrow));
      const cap = Math.min(B.maxAliveCap, B.maxAlive0 + t * B.maxAliveGrow);
      if (!forceJelly && liveCount() + n > cap) return;
      const at = edgePoint(B.safeSpawn);
      if (!at) return;
      let type = "roll";
      const r = rand();
      if (forceJelly || (unlocked("jelly") && r < B.jellyShare)) { type = "jelly"; n = Math.min(3, 1 + Math.floor(t / 150)); }
      else if (unlocked("biscuit") && r < B.jellyShare + B.biscuitShare) { type = "biscuit"; n = Math.max(2, Math.ceil(n / 2)); }
      if (jellyBy && type === "jelly") jellies += n;
      const champs = rand() < champChance() ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, d = Math.sqrt(rand()) * 0.95;
        makeCrumb(type, clamp(at.x + Math.cos(a) * d, 0.3, W - 0.3), clamp(at.y + Math.sin(a) * d, 0.3, H - 0.3), i < champs);
      }
    }

    const arrowWatch = [];
    // Consecutive IDs belong to one volley. Never infer a dodge from elapsed
    // time. A frozen arrow can still cost a heart after the warning is gone.
    function resolveArrows() {
      for (let i = arrowWatch.length - 1; i >= 0; i--) {
        const group = arrowWatch[i];
        if (g.crumbs.some(c => c.id >= group.first && c.id < group.end && c.state !== "dead")) continue;
        if (!group.hit) track.arrowsEscaped++;
        arrowWatch.splice(i, 1);
      }
    }
    function spawnArrows(forceSide) {
      const p = g.player, t = tnow();
      const from = first("arrow") === Infinity ? t : first("arrow");
      const n = Math.min(9, 5 + Math.floor(Math.max(0, t - from) / 40) * 2);
      let side = forceSide;
      if (side == null) {
        // Come from one of the two sides farthest from the player.
        const sides = [
          { side: 0, d: p.x - V.x0 }, { side: 1, d: V.x1 - p.x }, { side: 2, d: p.y - V.y0 }, { side: 3, d: V.y1 - p.y }
        ].sort((a, b) => b.d - a.d);
        side = sides[rand() < 0.65 ? 0 : 1].side;
      }
      const m = 0.6;
      const ax = side === 0 ? V.x0 + m : side === 1 ? V.x1 - m : clamp(p.x + (rand() - 0.5) * 3, 1.5, W - 1.5);
      const ay = side === 2 ? V.y0 + m : side === 3 ? V.y1 - m : clamp(p.y + (rand() - 0.5) * 3, 1.5, H - 1.5);
      let dx = p.x - ax, dy = p.y - ay;
      const len = hyp(dx, dy) || 1; dx /= len; dy /= len;
      const rows = Math.ceil((n - 1) / 2), gap = 0.55;
      const lead = { x: ax + dx * rows * gap, y: ay + dy * rows * gap };
      const speed = Math.min(B.arrowSpeedMax, B.arrowSpeed0 + t * 0.008);
      for (let i = 0; i < n; i++) {
        const k = Math.ceil(i / 2), s = i === 0 ? 0 : i % 2 ? 1 : -1;
        const c = makeCrumb("arrow", lead.x - dx * k * gap - dy * s * k * gap, lead.y - dy * k * gap + dx * s * k * gap);
        c.leader = i === 0; c.dx = dx; c.dy = dy; c.vx = dx * speed; c.vy = dy * speed;
      }
      if (stage) arrowWatch.push({ first: nextId - n, end: nextId, hit: false });
      emit("arrows", { x: lead.x, y: lead.y, dx, dy, n });
    }

    function spawnSprinkle(due) {
      const allowed = Math.min(B.sprinkleMax, 1 + Math.floor((tnow() - first("sprinkle")) / 30));
      if (countType("sprinkle") >= (due ? 3 : allowed)) return;
      const at = edgePoint(4);
      if (!at) return;
      sprinkles++;
      const c = makeCrumb("sprinkle", at.x, at.y, rand() < champChance() * 0.5);
      c.mode = "wander"; c.mt = 1.5 + rand() * 1.5;
    }

    function spawnFlap(due) {
      const allowed = Math.min(B.flapMax, 1 + Math.floor((tnow() - first("flap")) / 45));
      if (countType("flap") >= (due ? 3 : allowed)) return;
      const at = edgePoint(4);
      if (!at) return;
      flyers++;
      const c = makeCrumb("flap", at.x, at.y, rand() < champChance() * 0.5);
      flapTurn(c, true);
    }
    function flapTurn(c, toCentre) {
      const p = g.player;
      let a;
      if (toCentre) a = Math.atan2(H / 2 - c.y, W / 2 - c.x) + (rand() - 0.5);
      else if (rand() < 0.5) a = Math.atan2(p.y - c.y, p.x - c.x) + (rand() - 0.5) * 1.2;
      else a = rand() * TAU;
      c.dx = Math.cos(a); c.dy = Math.sin(a); c.mt = 1.6 + rand();
    }

    function spawnSpecial() {
      const kinds = T.special;
      let alive = 0;
      for (const c of g.crumbs) if ((c.type === "kernel" || c.type === "spitter") && c.state !== "dead") alive++;
      const allowed = Math.min(B.specialMax, 1 + Math.floor((tnow() - B.specialFrom) / 120));
      if (alive >= allowed) return;
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const at = edgePoint(4.5);
      if (!at) return;
      const c = makeCrumb(kind, at.x, at.y, rand() < champChance() * 0.4);
      c.mt = kind === "kernel" ? 3.5 + rand() * 1.5 : 2 + rand();
    }

    // ── formations ────────────────────────────────────────────────
    // A director picks from the formations the level has unlocked, never the
    // same one twice running.
    function spawnFormation(force) {
      let kind = force;
      if (!kind) {
        const open = Object.keys(plan.forms).filter((k) => tnow() >= plan.forms[k] && (stage?.repeat || k !== lastForm));
        if (!open.length) return;
        kind = open[Math.floor(rand() * open.length)];
      }
      lastForm = kind;
      if (kind === "ring") formRing();
      else if (kind === "sweep") formSweep();
      else if (kind === "spiral") formSpiral();
      else if (kind === "corner") formCorner();
      else if (kind === "crossfire") { const lr = rand() < 0.7; spawnArrows(lr ? 0 : 2); spawnArrows(lr ? 1 : 3); emit("formation", { kind }); return; }
      emit("formation", { kind });
    }

    // A ring of crumbs around the player with one gap, closing in before the
    // crumbs go back to chasing. Points outside the table are left out.
    function formRing() {
      const p = g.player;
      const n = Math.min(B.ringSizeMax, B.ringSize0 + 2 * Math.floor(Math.max(0, tnow() - plan.forms.ring) / 32));
      const gapAt = Math.floor(rand() * n), rr = B.ringRadius;
      const arcs = [];
      for (let i = 0; i < n; i++) {
        if (i === gapAt || i === (gapAt + 1) % n || i === (gapAt + n - 1) % n) continue;
        const a = (i / n) * TAU;
        const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr;
        if (x < 0.4 || x > W - 0.4 || y < 0.4 || y > H - 0.4) continue;
        const c = makeCrumb("roll", x, y);
        c.mode = "ring"; c.mt = B.ringTime; c.cx = p.x; c.cy = p.y;
        arcs.push({ id: c.id, angle: a, radius: rr });
      }
      g.ringWatch = arcs.length ? { hits: g.hits, x: p.x, y: p.y, boundary: rr, arcs } : null;
      emit("ring", { x: p.x, y: p.y });
    }

    // Keep original angular slots so a shatter leaves an opening at the
    // last radius of that crumb. Interpolate across gaps and clipped edges.
    function ringBoundary(arcs, angle) {
      let i = 0;
      while (i < arcs.length && arcs[i].angle < angle) i++;
      const left = arcs[i ? i - 1 : arcs.length - 1], right = arcs[i % arcs.length];
      const start = left.angle - (i === 0 ? TAU : 0);
      const end = right.angle + (i === arcs.length ? TAU : 0);
      return left.radius + (right.radius - left.radius) * (angle - start) / (end - start);
    }

    // Score on the crossing frame, after contacts. Returning to the center
    // or losing a heart later cannot undo a completed escape.
    function checkRingExit(w, p, dt) {
      // Ring IDs are allocated consecutively. Use IDs rather than pooled
      // crumb references so this also survives a Full Course checkpoint.
      let active = false, remaining = false;
      const first = w.arcs[0].id;
      for (const c of g.crumbs) {
        if (c.id < first || c.id >= first + w.arcs.length || c.state === "dead") continue;
        remaining = true;
        if (c.mode !== "ring") continue;
        const arc = w.arcs[c.id - first];
        arc.radius = hyp(c.x - w.x, c.y - w.y);
        active = true;
      }
      const before = hyp(p.px - w.x, p.py - w.y);
      const distance = hyp(p.x - w.x, p.y - w.y);
      const angle = Math.atan2(p.y - w.y, p.x - w.x);
      const boundary = Math.max(1.5, ringBoundary(w.arcs, angle < 0 ? angle + TAU : angle));
      if (distance > before + 1e-6 && before <= w.boundary && distance > boundary &&
          (g.status === "playing" || g.status === "cards")) {
        track.ringsEscaped++;
        if (stage && g.hits === w.hits) g.cleanRings = (g.cleanRings || 0) + 1;
        g.ringWatch = null;
        return;
      }
      w.boundary = boundary;
      // Allow time to finish crossing after the last shatter. Clearing
      // the ring alone never gives credit. Retire a naturally closed ring.
      if (!active) {
        w.clearedFor = (w.clearedFor || 0) + dt;
        if (remaining || w.clearedFor >= 1 || w.arcs.every(a => a.radius <= 1.5)) g.ringWatch = null;
      }
    }

    // A line of crumbs across the table from the far end, with one gap.
    function formSweep() {
      const p = g.player;
      const up = p.y > H / 2;            // start at the bottom and move up
      const slots = 14, sp = (W - 0.9) / (slots - 1);
      const gap = 1 + Math.floor(rand() * (slots - 4));
      if (stage?.table === "picnic") g.gap = { x: 0.45 + (gap + 1) * sp, y: up ? 0.6 : H - 0.6, dy: up ? 1.7 : -1.7, wait: B.spawnTime };
      for (let i = 0; i < slots; i++) {
        if (i >= gap && i < gap + 3) continue;
        const c = makeCrumb("roll", 0.45 + i * sp, up ? 0.6 : H - 0.6);
        c.mode = "line"; c.mt = 10; c.vx = 0; c.vy = up ? 1.7 : -1.7;
      }
    }

    // Two arms of crumbs that wind in from the rim around the player.
    function formSpiral() {
      const p = g.player;
      const per = Math.min(12, 8 + Math.floor(Math.max(0, tnow() - plan.forms.spiral) / 60));
      const a0 = rand() * TAU, dir = rand() < 0.5 ? 1 : -1;
      const leaders = [false,false];
      for (let arm = 0; arm < 2; arm++) for (let i = 0; i < per; i++) {
        const a = a0 + arm * Math.PI + i * 0.32 * dir;
        const ex = W / 2 + Math.cos(a) * (W / 2 - 0.5), ey = H / 2 + Math.sin(a) * (H / 2 - 0.5);
        if (hyp(ex - p.x, ey - p.y) < 2.6) continue;
        const c = makeCrumb("roll", ex, ey);
        c.t = -i * 0.07;
        c.leader = !leaders[arm]; leaders[arm] = true;
        c.mode = "spiral"; c.cx = p.x; c.cy = p.y; c.ang = Math.atan2(ey - p.y, ex - p.x); c.rad = hyp(ex - p.x, ey - p.y);
        c.mt = 9; c.dx = dir;
      }
    }

    // A cluster pours out of the corner farthest from the player.
    function formCorner() {
      const p = g.player;
      const mx = (V.x0 + V.x1) / 2, my = (V.y0 + V.y1) / 2;
      const cx = p.x < mx ? V.x1 - 0.8 : V.x0 + 0.8, cy = p.y < my ? V.y1 - 0.8 : V.y0 + 0.8;
      const n = Math.min(18, 11 + Math.floor(Math.max(0, tnow() - plan.forms.corner) / 45));
      const toward = Math.atan2(my - cy, mx - cx);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, d = Math.sqrt(rand()) * 0.8;
        const c = makeCrumb("roll", clamp(cx + Math.cos(a) * d, 0.3, W - 0.3), clamp(cy + Math.sin(a) * d, 0.3, H - 0.3));
        const out = toward + (rand() - 0.5) * 1.4;
        c.mode = "burst"; c.mt = 1.4; c.vx = Math.cos(out) * 3.2; c.vy = Math.sin(out) * 3.2;
      }
      emit("corner", { x: cx, y: cy });
    }

    // ── trays ─────────────────────────────────────────────────────
    // Spice Shockwave is rare: never before its start time or inside its gap.
    function shockAllowed() {
      return g.time >= (survivors ? 30 : B.shockFrom) && g.time - lastShock >= g.W.shock.gap;
    }
    function clearGlaze() {
      if (!glaze) return;
      g.glazeFrames = 0;
      for (const tray of g.trays) if (tray.kind === "glaze") tray.kind = "chili";
      g.trayQueue = g.trayQueue.map(kind => kind === "glaze" ? "chili" : kind);
    }
    function nextTrayKind() {
      if (stage?.ice) return "freeze";
      const wt = (k) => (k === "shock" ? g.W.shock.weight : 1);
      for (let tries = 0; tries < 12; tries++) {
        let sum = 0;
        for (const k of TRAY_KINDS) sum += wt(k);
        let r = rand() * sum, kind = TRAY_KINDS[0];
        for (const k of TRAY_KINDS) { r -= wt(k); if (r <= 0) { kind = k; break; } }
        if (kind === lastTray && kind === lastTray2) continue;
        if (glaze && kind !== "shock" && g.clock >= g.nextGlaze && !g.overtime && !g.bosses.length) {
          kind = "glaze";
          g.nextGlaze = g.clock + GLAZE.interval;
        }
        lastTray2 = lastTray; lastTray = kind;
        return kind;
      }
      return "chili";
    }
    function spawnTray() {
      const p = g.player;
      const capLate = B.trayCapLate + (rank("trayfreq") >= 2 ? 1 : 0);
      const cap = g.time >= B.trayCapAt ? capLate : B.trayCap0;
      const trays = banquet ? g.trays.filter((tr) => hyp(tr.x - p.x, tr.y - p.y) < 8).length : g.trays.length;
      if (trays >= cap) return;
      // The queue is what Foxy Lox's Pattern Predictor shows. A shockwave that
      // is not allowed yet swaps for the next kind.
      let kind = g.trayQueue.shift();
      g.trayQueue.push(nextTrayKind());
      if (kind === "shock" && !shockAllowed()) kind = TRAY_KINDS[Math.floor(rand() * (TRAY_KINDS.length - 1))];
      if (kind === "shock") lastShock = g.time;
      const guided = (g.traysSpawned || 0) < (B.guidedTrays || 0);
      const near = rank("radar") ? 5.2 - rank("radar") * 0.8 : 0;
      for (let i = 0; i < 30; i++) {
        let x, y;
        if (near) { const a = rand() * TAU, d = 2.6 + rand() * (near - 2.6 + 0.6); x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; }
        else { x = V.x0 + 1.1 + rand() * (V.x1 - V.x0 - 2.2); y = V.y0 + 1.1 + rand() * (V.y1 - V.y0 - 2.2); }
        if (stage?.spin) {
          const a = rand() * TAU;
          x = W / 2 + 3 * Math.cos(a); y = H / 2 + 3 * Math.sin(a);
        }
        if (x < 1.1 || x > W - 1.1 || y < 1.1 || y > H - 1.1) continue;
        if (hyp(x - p.x, y - p.y) < 2.6) continue;
        if (banquet && !clearOfBlocks(x, y, 0.9)) continue;
        if (banquet && service.orders && g.order && nearDelivery({ x, y }, g.order)) continue;
        if (g.trays.some((tr) => hyp(tr.x - x, tr.y - y) < 2)) continue;
        // Prefer a nearby target with room to approach. Reserve six ordinary
        // attempts for sparse openings. Never relax the normal placement rules.
        if (guided && i < 24 && !g.crumbs.some(c => {
          const d = hyp(c.x - x, c.y - y);
          return c.state === "live" && d > 1.6 && d < 3.2;
        })) continue;
        g.trays.push({ id: nextId++, kind, x, y, t: 0, life: B.trayLife, order: g.traysSpawned = (g.traysSpawned || 0) + 1 });
        emit("tray-spawn", { x, y, kind });
        return;
      }
    }

    // ── weapons ───────────────────────────────────────────────────
    // Skip movement while frozen, but keep the launch vector for threats
    // that cannot steer. The normal velocity fields survive checkpoints,
    // repeat freezes and any later stop by a Vortex without a stale backup.
    function holdInIce(c) {
      if (c.type === "arrow" || CRUMBS[c.type].proj) return;
      c.vx = c.vy = 0;
      if (c.type === "roll" && (c.mode === "line" || c.mode === "burst")) {
        // Break only the frozen part of a sweep or burst. Pursuit will
        // accelerate from rest on thaw. Rings and spirals keep their paths.
        c.mode = "";
        c.mt = 0;
      } else if (c.type === "sprinkle" && c.mode === "dash") {
        c.mode = "wander";
        c.mt = 1.5; // same recovery as a pulse interruption, starting at thaw
      }
    }

    function fire(kind, at) {
      if (kind === "glaze" && (!glaze || g.glazeFrames || g.bosses.length || g.overtime)) return;
      const p = g.player, Wp = g.W;
      g.traysUsed++;
      if (training === "weave" && g.drillBeat === 5 && g.gaps === 2 && !g.hits) g.threaded = true;
      track.used = track.used || {};
      track.used[kind] = (track.used[kind] || 0) + 1;
      emit("tray", { x: at.x, y: at.y, kind });
      if (kind === "glaze" && glaze) {
        g.glazeFrames = g.glazeDuration;
        g.glazeId++;
      } else if (kind === "chili") {
        const C = Wp.chili, activation = { id: g.traysUsed };
        g.blasts.push({ x: p.x, y: p.y, t: 0, life: 0.3, R: C.R, r: 0, dmg: C.blastDmg, by: "blast", activation });
        const off = rand() * TAU;
        for (let i = 0; i < C.embers; i++) {
          const a = off + (i / C.embers) * TAU;
          g.embers.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * C.emberSpeed, vy: Math.sin(a) * C.emberSpeed, t: 0, life: C.emberLife, r: 0.22, activation });
        }
        if (C.patch) g.patches.push({ kind: "fire", activation, x: p.x, y: p.y, r: 1.4, t: 0, life: 3, tick: 0 });
        emit("blast", { x: p.x, y: p.y, big: true });
      } else if (kind === "soda") {
        g.soda = { t: 0, life: Wp.soda.life, len: Wp.soda.len, w: Wp.soda.w };
        emit("soda", {});
      } else if (kind === "vortex") {
        // Both cores affect cubes, but one tray earns one activation.
        const vx = Wp.vortex, activation = { announced: false };
        g.vortices.push({ x: at.x, y: at.y, t: 0, activation, life: vx.life, R: vx.R, core: vx.core });
        if (vx.cores > 1) {
          const x2 = clamp(V.x0 + V.x1 - at.x, 1, W - 1), y2 = clamp(V.y0 + V.y1 - at.y, 1, H - 1);
          g.vortices.push({ x: x2, y: y2, t: 0, activation, life: vx.life, R: vx.R * 0.8, core: vx.core });
        }
        emit("vortex", { x: at.x, y: at.y });
      } else if (kind === "freeze") {
        const F = Wp.freeze;
        let n = 0;
        for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < F.R) {
          c.frozen = F.life;
          holdInIce(c);
          n++;
        }
        g.blasts.push({ x: p.x, y: p.y, t: 0, life: 0.35, R: F.R, r: 0, dmg: 0, by: "freeze" });
        emit("freeze", { x: p.x, y: p.y, R: F.R, n });
      } else if (kind === "popcorn") {
        const P = Wp.popcorn, off = rand() * TAU;
        for (let i = 0; i < P.n; i++) {
          const a = off + (i / P.n) * TAU;
          g.pops.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, t: 0, life: P.life, pierce: P.pierce, r: 0.15 });
        }
        emit("popcorn", { x: p.x, y: p.y });
      } else if (kind === "shock") {
        track.shockUsed++;
        g.waves.push({ x: p.x, y: p.y, t: 0, life: 0.9, r: 0 });
        for (const c of g.crumbs) if (c.state !== "dead") damage(c, Wp.shock.dmg, "shock");
        for (const b of g.bosses) hurtBoss(b, Wp.shock.boss, "shock");
        emit("shock", { x: p.x, y: p.y });
      }
    }

    function hit(src, from) {
      const p = g.player;
      if (g.shield) {
        g.shield = false; g.invuln = B.shieldInvuln; timers.shieldCd = luckyEvery();
        emit("shield", { x: p.x, y: p.y });
        clearAround(B.hitClear);
        return;
      }
      if (src === "arrow") {
        for (const group of arrowWatch) if (from.id >= group.first && from.id < group.end) group.hit = true;
      }
      g.hearts--; g.hits++;
      g.graze = 0; g.mult = 1;
      emit("hit", { x: p.x, y: p.y, fx: from.x, fy: from.y, crumb: src, hearts: g.hearts });
      if (g.hearts <= 0) {
        g.status = "over"; g.cause = src;
        emit("over", { cause: src });
        return;
      }
      g.invuln = B.hitInvuln;
      clearAround(B.hitClear);
    }

    function clearAround(R) {
      const p = g.player;
      for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < R) kill(c, false);
    }

    // ── Survivors: cards ──────────────────────────────────────────
    function luckyEvery() { const r = rank("lucky"); return r ? [45, 35, 25][r - 1] : 45; }
    function applyCard(id) {
      if (id === "treat") { g.hearts = Math.min(g.maxHearts, g.hearts + 1); g.coins += 20; return; }
      const r = (g.cards[id] || 0) + 1;
      if (r > 3) return;
      g.cards[id] = r;
      if (id === "magnet" || id === "vortex") g.cycloneReady = !!activeRecipe("vortex");
      const Wp = g.W;
      switch (id) {
        case "chili": if (r === 1) Wp.chili.embers = 9; else if (r === 2) Wp.chili.R = 3.6; else Wp.chili.patch = 1; break;
        case "soda": if (r === 1) Wp.soda.len = 5.4; else if (r === 2) Wp.soda.w = 0.4; else Wp.soda.life = 4.5; break;
        case "vortex": if (r === 1) Wp.vortex.R = 5.6; else if (r === 2) Wp.vortex.coinX = 2; else Wp.vortex.cores = 2; break;
        case "freeze": if (r === 1) Wp.freeze.life = 4.6; else if (r === 2) Wp.freeze.chain = true; else Wp.freeze.R = 4.8; break;
        case "popcorn": if (r === 1) Wp.popcorn.n = 12; else if (r === 2) Wp.popcorn.pierce = 1; else { Wp.popcorn.speed = 9; Wp.popcorn.life = 2.2; } break;
        case "shock": Wp.shock.weight = [0.7, 1.1, 1.5][r - 1]; Wp.shock.gap = [70, 50, 35][r - 1]; break;
        case "lucky": if (r === 1 && !g.shield) timers.shieldCd = 45; break;
        case "speed": hero.maxSpeed *= 1.07; hero.accel *= 1.07; hero.steerAccel *= 1.05; break;
        case "grip": hero.grip *= 1.25; break;
        case "graze": hero.grazeBand += 0.2; break;
        case "heart": g.maxHearts++; g.hearts++; break;
        case "trayfreq": timers.tray = Math.min(timers.tray, 1); break;
      }
    }
    const isTray = (id) => CARDS[id].group === "tray";
    function slotsUsed(tray) { let n = 0; for (const id in g.cards) if (isTray(id) === tray) n++; return n; }
    // Cards that can still be taken: owned and below rank 3, or new with a free slot.
    function openCards() {
      const full = { true: slotsUsed(true) >= B.slots, false: slotsUsed(false) >= B.slots };
      return CARD_IDS.filter((id) => rank(id) < 3 && (rank(id) > 0 || !full[isTray(id)]));
    }
    // Always offers something owned while it can rank up, and a tray card
    // until the tray slots fill.
    // Optional experiment. Give each missing helper one chance after its tray
    // is owned. Preserve the two guaranteed choices and the normal RNG stream.
    const partnersSeen = new Set();
    function offerPartner(offer, open) {
      if (!opts.partnerOffer) return;
      for (const r of recipes) {
        if (!rank(r.tray) || rank(r.helper) || partnersSeen.has(r.id)) continue;
        if (offer.includes(r.helper)) partnersSeen.add(r.id);
      }
      const last = offer.length - 1;
      if (["heart", "lucky", "treat"].includes(offer[last]) || recipes.some(r => r.helper === offer[last])) return;
      const pair = recipes.find(r => rank(r.tray) && !partnersSeen.has(r.id) && !rank(r.helper) && open.includes(r.helper));
      if (pair) {
        offer[last] = pair.helper;
        partnersSeen.add(pair.id);
        track.partnerOffers[pair.id] = 1;
      }
    }
    function makeOffer() {
      const open = openCards(), offer = [];
      const size = banquet ? B.offer : 3;
      const take = (list) => { if (!list.length || offer.length >= size) return; const id = list[Math.floor(rand() * list.length)]; open.splice(open.indexOf(id), 1); offer.push(id); };
      take(open.filter((id) => rank(id) > 0));
      if (slotsUsed(true) < B.slots && !offer.some((id) => isTray(id) && !rank(id))) take(open.filter((id) => isTray(id) && !rank(id)));
      while (offer.length < size && open.length) take(open);
      while (offer.length < size) offer.push("treat");
      offerPartner(offer, open);
      return offer;
    }
    function pick(id, instant = false) {
      if (g.status !== "cards" || !g.offer || g.offer.indexOf(id) < 0) return false;
      applyCard(id);
      g.cardsTaken++;
      if (g.picksLeft > 1) { g.picksLeft--; g.offer = makeOffer(); emit("card", { id, rank: rank(id) }); return true; }
      g.picksLeft = 0;
      g.offer = null;
      g.status = instant ? "playing" : "countdown";
      g.countdown = instant ? 0 : opts.resumeSeconds === 3 ? 3 : 1;
      emit("card", { id, rank: rank(id) });
      return true;
    }
    // Automatic card picks: no pause, no countdown and no extra random draws.
    function takeCards() {
      while (g.status === "cards") pick(autoCard(g), true);
    }
    function reroll() {
      if (g.status !== "cards" || g.rerolls <= 0) return false;
      g.rerolls--;
      g.offer = makeOffer();
      return true;
    }
    function gainXp(v) {
      g.xp += v * (1 + 0.3 * rank("sugar"));
      if (banquet) {
        // Cubes fill a bar. A full bar banks an extra card for the next break.
        g.xpNeed = B.barNeed;
        if (g.xp >= B.barNeed) {
          if (g.bars < B.barMax) { g.xp -= B.barNeed; g.bars++; emit("bar", { bars: g.bars }); } else g.xp = B.barNeed;
        }
        return;
      }
      if (g.xp >= g.xpNeed && g.status === "playing") {
        g.xp -= g.xpNeed;
        // A finished build never stops the run again. A full bar heals a lost
        // heart, but not often, and otherwise pays score.
        if (!openCards().length) {
          const heal = g.hearts < g.maxHearts && g.time >= g.treatAt;
          if (heal) { g.hearts++; g.treatAt = g.time + B.treatEvery; }
          const pts = heal ? 0 : 100 * g.mult;
          g.score += pts;
          emit("treat", { heal, pts });
          return;
        }
        const n = g.cardsTaken + 1;
        g.xpNeed = Math.round(B.xpNeed0 + B.xpNeedGrow * n + (B.xpNeedCurve || 0) * n * n);
        g.offer = makeOffer();
        g.status = "cards";
        emit("cards", {});
      }
    }

    // ── Survivors: bosses ─────────────────────────────────────────
    function spawnBoss(kind, final, hp) {
      clearGlaze();
      if (g.gap) g.gap = null;
      const Bd = BOSSES[kind], p = g.player;
      const at = edgePoint(5) || { x: W / 2, y: p.y > H / 2 ? 1.5 : H - 1.5 };
      const b = { id: nextId++, kind, final, x: clamp(at.x, 1.2, W - 1.2), y: clamp(at.y, 1.2, H - 1.2), px: 0, py: 0, vx: 0, vy: 0,
        r: Bd.r, hp: hp || Bd.hp, maxHp: hp || Bd.hp, parts: Bd.parts, partsLeft: Bd.parts, state: "enter", t: 0, mode: "", mt: 0, cd: 0,
        dx: 0, dy: 0, a: 0, segs: [], trail: [], arms: [], rot: 0, z: 0, tx: 0, ty: 0, targets: [] };
      b.px = b.x; b.py = b.y;
      if (kind === "donut") { if (banquet) stepRing(1e9); b.a = Math.atan2(b.y - ring.cy, b.x - ring.cx); b.mt = 5; }
      if (kind === "meatball") b.mt = 6;
      if (kind === "centipede") { b.a = Math.atan2(p.y - b.y, p.x - b.x); for (let i = 0; i < Bd.parts - 1; i++) b.segs.push({ x: b.x, y: b.y, r: 0.38 }); }
      if (kind === "noodle") for (let i = 0; i < Bd.parts; i++) b.arms.push({ alive: true, pts: [] });
      if (kind === "mould") { b.mode = "sit"; b.mt = 1.6; }
      if (kind === "popper") {
        b.lockTime = B.popperLock ?? 0.3;
        b.ty = banquet ? clamp(p.y + (p.y > H / 2 ? -5 : 5), 1.6, H - 1.6) : p.y > H / 2 ? 1.6 : H - 1.6;
        b.y = b.ty; b.py = b.y; b.mt = 2.4;
      }
      g.bosses.push(b);
      updateTargets(b);
      emit("boss", { kind, final, name: Bd.name, x: b.x, y: b.y });
    }

    function hurtBoss(b, amt, by, target) {
      const part = target?.part;
      if (b.state !== "live" || b.hp <= 0) return;
      if (b.cd > 0 && by !== "shock") return;
      if (b.kind === "mould" && b.mode === "air") return;
      const source = damageSource(by), damage = Math.min(amt, b.hp);
      track.bossDamage[source] = (track.bossDamage[source] || 0) + damage;
      b.lastDamage = damage;
      b.hp -= amt; b.cd = B.bossHitCd;
      emit("boss-hit", { x: b.x, y: b.y, kind: b.kind, source, damage, hitX: target?.x ?? b.x, hitY: target?.y ?? b.y });
      const left = Math.max(0, Math.ceil((b.hp / b.maxHp) * b.parts));
      let lastTip;
      while (b.partsLeft > left) {
        b.partsLeft--;
        let px = b.x, py = b.y;
        if (b.kind === "centipede" && b.segs.length) { const s = b.segs.pop(); px = s.x; py = s.y; }
        if (b.kind === "noodle") {
          let idx = -1;
          if (part != null && b.arms[part] && b.arms[part].alive) idx = part;
          else for (let i = b.arms.length - 1; i >= 0; i--) if (b.arms[i].alive) { idx = i; break; }
          if (idx >= 0) { b.arms[idx].alive = false; const tip = b.arms[idx].pts[b.arms[idx].pts.length - 1]; if (tip) { px = tip.x; py = tip.y; lastTip = tip; } }
        }
        if (b.kind === "meatball") for (let i = 0; i < 3; i++) { const m = makeCrumb("roll", clamp(b.x + (rand() - 0.5) * 2, 0.4, W - 0.4), clamp(b.y + (rand() - 0.5) * 2, 0.4, H - 0.4)); m.t = 0.2; }
        if (b.partsLeft > 0) emit("boss-part", { x: px, y: py, kind: b.kind, left: b.partsLeft, centerX: b.x, centerY: b.y });
      }
      if (b.hp <= 0) bossDown(b, lastTip);
    }

    function bossDown(b, tip) {
      b.state = "dead";
      g.bossesBeaten++;
      const pts = (b.final ? 2500 : 1000) * g.mult;
      g.score += pts;
      g.coins += b.final ? 50 : 25;
      for (let i = 0; i < 12; i++) dropCube(b.x + (rand() - 0.5) * 2.4, b.y + (rand() - 0.5) * 2.4);
      for (const c of g.crumbs) if (c.state !== "dead" && CRUMBS[c.type].proj) kill(c, false);
      g.patches = g.patches.filter((q) => q.kind !== "sticky");
      emit("boss-down", { x: b.x, y: b.y, tip, kind: b.kind, final: b.final, pts: Math.round(pts), name: BOSSES[b.kind].name });
      if (b.final && !g.cleared) {
        g.cleared = true; g.clearTime = g.time; g.coins += stage ? 0 : 100;
        if (stage) g.skillDone = g.skillDone || stage.skill.value(g) >= stage.skill.need;
        g.status = "cleared";
        emit("cleared", {});
      }
    }

    function updateTargets(b) {
      const tg = b.targets;
      tg.length = 0;
      if (b.kind === "centipede") {
        tg.push({ x: b.x, y: b.y, r: b.r, part: null });
        for (const s of b.segs) tg.push({ x: s.x, y: s.y, r: s.r, part: null });
      } else if (b.kind === "noodle") {
        tg.push({ x: b.x, y: b.y, r: b.r, part: null });
        b.arms.forEach((arm, i) => { if (arm.alive) for (const q of arm.pts) tg.push({ x: q.x, y: q.y, r: 0.2, part: i }); });
      } else tg.push({ x: b.x, y: b.y, r: b.r, part: null });
    }

    // Bosses fight inside one screen of table. In Banquet that patch drifts
    // after the hero, so a boss never gets left behind.
    const ring = { cx: W / 2, cy: H / 2, w: banquet ? ARENA.w : W, h: banquet ? ARENA.h : H };
    function stepRing(dt) {
      const p = g.player, tx = clamp(p.x, ring.w / 2, W - ring.w / 2), ty = clamp(p.y, ring.h / 2, H - ring.h / 2);
      const d = hyp(tx - ring.cx, ty - ring.cy);
      if (d > 0.01) { const k = Math.min(1, 2.6 * dt / d); ring.cx += (tx - ring.cx) * k; ring.cy += (ty - ring.cy) * k; }
    }
    // Teapots and stands stop a charge. A charge breaks a jar.
    function bossBlocks(b) {
      if (b.kind === "mould" && b.mode === "air") return;
      for (let i = g.blocks.length - 1; i >= 0; i--) {
        const q = g.blocks[i], dx = b.x - q.x, dy = b.y - q.y, d = hyp(dx, dy) || 0.01, min = b.r + q.r;
        if (d >= min) continue;
        if (q.kind === "jar") { if (!q.order) { g.blocks.splice(i, 1); emit("jar", { x: q.x, y: q.y }); } continue; }
        b.x = q.x + dx / d * min; b.y = q.y + dy / d * min;
        if (b.mode === "roll") { b.mode = ""; b.mt = 3; b.vx *= -0.3; b.vy *= -0.3; }
        else if (b.mode === "dash") { b.mode = "back"; b.a = Math.atan2(b.y - ring.cy, b.x - ring.cx); }
      }
    }
    function stepBoss(b, dt) {
      const p = g.player, lost = b.parts - b.partsLeft;
      b.px = b.x; b.py = b.y; b.t += dt;
      if (b.cd > 0) b.cd -= dt;
      if (b.state === "enter") { if (b.t >= 1.6) { b.state = "live"; b.t = 0; } updateTargets(b); return; }
      const toP = Math.atan2(p.y - b.y, p.x - b.x);
      if (b.kind === "donut") {
        // Laps the table near the rim, and now and then cuts across at you.
        const ex = ring.w / 2 - 1.1, ey = ring.h / 2 - 1.3;
        if (b.mode === "") {
          b.a += ((3.2 + 0.45 * lost) / ((ex + ey) / 2)) * dt;
          b.x = ring.cx + Math.cos(b.a) * ex; b.y = ring.cy + Math.sin(b.a) * ey;
          if ((b.mt -= dt) <= 0) { b.mode = "aim"; b.mt = 1.0; }
        } else if (b.mode === "aim") {
          if (b.mt > 0.45) { b.dx = Math.cos(toP); b.dy = Math.sin(toP); }
          if ((b.mt -= dt) <= 0) { b.mode = "dash"; b.mt = 1.4; emit("dash", { x: b.x, y: b.y }); }
        } else if (b.mode === "dash") {
          b.x += b.dx * 8.5 * dt; b.y += b.dy * 8.5 * dt;
          if ((b.mt -= dt) <= 0 || b.x < b.r || b.x > W - b.r || b.y < b.r || b.y > H - b.r) { b.mode = "back"; b.a = Math.atan2(b.y - ring.cy, b.x - ring.cx); }
        } else if (b.mode === "back") {
          const tx = ring.cx + Math.cos(b.a) * ex, ty = ring.cy + Math.sin(b.a) * ey, d = hyp(tx - b.x, ty - b.y);
          if (d < 0.2) { b.mode = ""; b.mt = Math.max(3, 5.5 - lost * 0.6); }
          else { b.x += ((tx - b.x) / d) * Math.min(d, 5 * dt); b.y += ((ty - b.y) / d) * Math.min(d, 5 * dt); }
        }
      } else if (b.kind === "meatball") {
        // Chases slowly and charges now and then. Sheds crumbs as it breaks.
        if (b.mode === "") {
          const s = 1.45 + 0.28 * lost, k = Math.min(1, 2 * dt);
          b.vx += (Math.cos(toP) * s - b.vx) * k; b.vy += (Math.sin(toP) * s - b.vy) * k;
          if ((b.mt -= dt) <= 0) { b.mode = "aim"; b.mt = 1.0; b.vx = 0; b.vy = 0; }
        } else if (b.mode === "aim") {
          if (b.mt > 0.45) { b.dx = Math.cos(toP); b.dy = Math.sin(toP); }
          if ((b.mt -= dt) <= 0) { b.mode = "roll"; b.mt = 1.1; b.vx = b.dx * 7; b.vy = b.dy * 7; emit("dash", { x: b.x, y: b.y }); }
        } else if (b.mode === "roll") {
          if ((b.mt -= dt) <= 0) { b.mode = ""; b.mt = Math.max(3.5, 6.5 - lost * 0.6); b.vx *= 0.2; b.vy *= 0.2; }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
      } else if (b.kind === "centipede") {
        // Crawls toward you in a wiggle; segments follow its path.
        const want = toP + Math.sin(b.t * 1.7) * 0.9;
        let da = want - b.a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        b.a += clamp(da, -1.5 * dt, 1.5 * dt);
        const s = 2.2 + 0.16 * lost;
        b.x += Math.cos(b.a) * s * dt; b.y += Math.sin(b.a) * s * dt;
        if (b.x < b.r || b.x > W - b.r) b.a = Math.PI - b.a;
        if (b.y < b.r || b.y > H - b.r) b.a = -b.a;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 260) b.trail.shift();
        let need = 0.62, acc = 0, i = b.trail.length - 1;
        for (const sg of b.segs) {
          while (i > 0 && acc + hyp(b.trail[i].x - b.trail[i - 1].x, b.trail[i].y - b.trail[i - 1].y) < need) { acc += hyp(b.trail[i].x - b.trail[i - 1].x, b.trail[i].y - b.trail[i - 1].y); i--; }
          sg.x = b.trail[i].x; sg.y = b.trail[i].y; need += 0.62;
        }
      } else if (b.kind === "noodle") {
        // A bowl drifts after you with noodle arms sweeping round it.
        const k = Math.min(1, 1.5 * dt);
        b.vx += (Math.cos(toP) * 0.7 - b.vx) * k; b.vy += (Math.sin(toP) * 0.7 - b.vy) * k;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const flip = Math.floor(b.t / 8) % 2 ? -1 : 1;
        b.rot += flip * (0.55 + 0.1 * lost) * dt;
        b.arms.forEach((arm, i) => {
          const a = b.rot + (i / b.arms.length) * TAU + Math.sin(b.t * 2 + i) * 0.15;
          arm.pts.length = 0;
          for (const d of [1.05, 1.55, 2.05, 2.55]) arm.pts.push({ x: b.x + Math.cos(a + d * 0.12 * flip) * d, y: b.y + Math.sin(a + d * 0.12 * flip) * d });
        });
      } else if (b.kind === "mould") {
        // Hops to where you are heading and leaves a sticky patch.
        if (b.mode === "sit") {
          if ((b.mt -= dt) <= 0) {
            b.mode = "air"; b.mt = 0.95;
            b.tx = clamp(p.x + p.vx * 0.5, 1, W - 1); b.ty = clamp(p.y + p.vy * 0.5, 1, H - 1);
            b.dx = b.x; b.dy = b.y;
            emit("mould-jump", { x: b.tx, y: b.ty });
          }
          b.z = 0;
        } else if (b.mode === "air") {
          b.mt -= dt;
          const e = 1 - Math.max(0, b.mt) / 0.95;
          b.x = b.dx + (b.tx - b.dx) * e; b.y = b.dy + (b.ty - b.dy) * e; b.z = Math.sin(e * Math.PI) * 2.2;
          if (b.mt <= 0) {
            b.mode = "sit"; b.mt = Math.max(0.7, 1.6 - lost * 0.25); b.z = 0;
            g.patches.push({ kind: "sticky", x: b.x, y: b.y, r: 1.15, t: 0, life: 7, tick: 0 });
            if (g.patches.length > 10) g.patches.shift();
            emit("mould-land", { x: b.x, y: b.y });
          }
        }
      } else if (b.kind === "popper") {
        // Sits at one end and fires spreads of popped kernels.
        if (banquet && Math.abs(p.y - b.ty) > 5.5) b.ty = p.y + Math.sign(b.ty - p.y) * 5;
        b.y += clamp(b.ty - b.y, -1.2 * dt, 1.2 * dt);
        b.x += clamp(p.x - b.x, -(1.4 + 0.2 * lost) * dt, (1.4 + 0.2 * lost) * dt);
        if (b.mode === "") {
          if ((b.mt -= dt) <= 0) { b.mode = "aim"; b.mt = 0.7; b.a = toP; }
        } else if (b.mode === "aim") {
          if (b.mt > b.lockTime) b.a = toP;
          if ((b.mt -= dt) <= 0) {
            const n = 5 + Math.min(2, lost);
            for (let i = 0; i < n; i++) {
              const a = b.a + (i - (n - 1) / 2) * 0.22;
              const s = makeCrumb("shot", b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r);
              s.vx = Math.cos(a) * 4.2; s.vy = Math.sin(a) * 4.2; s.life = 5;
            }
            emit("popper-fire", { x: b.x, y: b.y });
            b.mode = ""; b.mt = Math.max(1.2, 2.5 - lost * 0.3);
          }
        }
      }
      b.x = clamp(b.x, b.r, W - b.r); b.y = clamp(b.y, b.r, H - b.r);
      updateTargets(b);
    }

    // ── crumb grid for crowd separation ───────────────────────────
    const GW = Math.ceil(W), GH = Math.ceil(H);
    const grid = Array.from({ length: GW * GH }, () => []);
    function buildGrid() {
      for (const cell of grid) cell.length = 0;
      for (const c of g.crumbs) {
        if (c.state === "dead" || c.type === "arrow" || CRUMBS[c.type].proj || c.mode === "line") continue;
        const gx = clamp(Math.floor(c.x), 0, GW - 1), gy = clamp(Math.floor(c.y), 0, GH - 1);
        grid[gy * GW + gx].push(c);
      }
    }
    function separate() {
      for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
        const cell = grid[gy * GW + gx];
        for (const a of cell) {
          for (let oy = 0; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            if (oy === 0 && ox < 0) continue;
            const nx = gx + ox, ny = gy + oy;
            if (nx < 0 || ny >= GH || nx >= GW) continue;
            const other = grid[ny * GW + nx];
            for (const b of other) {
              if (other === cell && b.id <= a.id) continue;
              const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r + 0.04;
              const d2 = dx * dx + dy * dy;
              if (d2 >= min * min || d2 === 0) continue;
              const d = Math.sqrt(d2), push = (min - d) * 0.5;
              const fa = a.frozen > 0 ? 0 : 1, fb = b.frozen > 0 ? 0 : 1;
              a.x -= (dx / d) * push * fa * (fb ? 1 : 2); a.y -= (dy / d) * push * fa * (fb ? 1 : 2);
              b.x += (dx / d) * push * fb * (fa ? 1 : 2); b.y += (dy / d) * push * fb * (fa ? 1 : 2);
            }
          }
        }
      }
    }

    // Shattering a frozen crumb (by touching it) can chain to frozen neighbours.
    function shatter(c) {
      const queue = [{ target: c, from: null }];
      while (queue.length) {
        const { target: q, from } = queue.shift();
        if (q.state === "dead" || q.frozen <= 0) continue;
        q.cd = 0;
        damage(q, survivors ? g.W.freeze.shatter : 99, "shatter");
        if (q.state !== "dead") { q.frozen = 0; continue; }
        if (!CRUMBS[q.type].proj) track.shatters++;
        emit("shatter", { x: q.x, y: q.y, fromX: from?.x, fromY: from?.y });
        if (g.W.freeze.chain) for (const o of g.crumbs) if (o !== q && o.state !== "dead" && o.frozen > 0 && hyp(o.x - q.x, o.y - q.y) < 1.1) queue.push({ target: o, from: q });
      }
    }

    // Weapon contact with every boss target.
    function hitBosses(x, y, r, amt, by) {
      for (const b of g.bosses) {
        if (b.state !== "live") continue;
        for (const tg of b.targets) if (hyp(tg.x - x, tg.y - y) < tg.r + r) { hurtBoss(b, amt, by, tg); break; }
      }
    }

    // ── the step ──────────────────────────────────────────────────
    // Check each short leg at a rail independently. The centre of the board
    // is never part of a crossing, even when the two rails are far apart.
    function legDistance(q, x, y, endX, endY) {
      const dx = endX - x, dy = endY - y;
      const t = clamp(((q.x - x) * dx + (q.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      return hyp(q.x - x - t * dx, q.y - y - t * dy);
    }
    function exitBlocked(x, y, endX = x) {
      return g.crumbs.some(c => c.state === "live" && !(c.frozen > 0) &&
        legDistance(c, x, y, endX, y) < contactRadius(g.player.r, c.r));
    }
    if (sideWrap) g.exitBlocked = exitBlocked;

    function step(input) {
      g.events.length = 0;
      if (g.autoPick) takeCards();
      if (g.status === "countdown") {
        if ((g.countdown -= DT) <= 0) { g.status = "playing"; emit("go", {}); }
        return g;
      }
      if (g.status !== "playing") return g;
      const dt = DT, p = g.player;
      g.frame++; g.time = g.frame / 60;
      if (g.graceFrames) g.graceFrames--;
      if (g.glazeFrames) g.glazeFrames--;
      const bossLive = g.bosses.some((b) => b.state !== "dead");
      if (stage) g.clock = (Math.round(g.clock * 60) + 1) / 60;
      else if (survivors && !(bossLive && !g.overtime && g.clock >= B.midAt - 0.01)) g.clock += dt;
      if (!survivors) g.clock = g.time;
      if (g.overtime) g.overtimeScore = g.score - g.scoreAtClear;
      if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
      p.px = p.x; p.py = p.y;
      for (const c of g.crumbs) { c.px = c.x; c.py = c.y; if (c.cd > 0) c.cd -= dt; }
      for (const e of g.embers) { e.px = e.x; e.py = e.y; }
      for (const k of g.pops) { k.px = k.x; k.py = k.y; }
      for (const q of g.cubes) { q.px = q.x; q.py = q.y; }
      const level = 1 + Math.floor(tnow() / B.levelEvery);
      if (level > g.level) {
        g.level = level;
        if (!survivors && level === 5) track.tilt5 = !!g.tiltEligible;
        if (!survivors) emit("level", { level, text: LEVELS[level] || "Crumbs speed up" });
      }
      if (g.chainT > 0 && (g.chainT -= dt) <= 0) {
        if (g.chain >= B.chainMin) {
          const bonus = g.chain * B.chainPoints * g.mult;
          g.score += bonus;
          emit("chain", { n: g.chain, bonus });
        }
        if (g.chain > g.bestChain) g.bestChain = g.chain;
        g.chain = 0;
      }

      if (banquet) {
        updateView();
        g.courseT = Math.min(B.courseTime, g.courseT + dt);
        const boss = B.bosses[g.course];
        if (boss && g.courseT >= B.courseTime - 3 && !banners["boss" + g.course]) {
          banners["boss" + g.course] = true; emit("banner", { text: BOSSES[boss.kind].name + " incoming!", boss: true });
        }
        if (g.courseT >= B.courseTime) {
          if (boss && g.bossCourse !== g.course) { g.bossCourse = g.course; g.order = null; clearOrder(); spawnBoss(boss.kind, g.course === B.courses, boss.hp); }
          else if (!boss || !g.bosses.length) { endCourse(); return g; }
        }
      }
      // Survivors timeline.
      if (stage) {
        if (training === "weave" && g.clock < 30) runDrill();
        if (g.clock >= stage.seconds) {
          if (!stage.boss) { stageClear(); return g; }
          if (!g.bosses.length && !g.bossesBeaten) spawnBoss(stage.boss.kind, true, stage.boss.hp);
        } else if (stage.boss && g.clock >= stage.seconds - 3 && !banners.boss) {
          banners.boss = true; emit("banner", { text: BOSSES[stage.boss.kind].name + " incoming!", boss: true });
        }
      }
      if (survivors && !banquet && !stage) {
        const c = g.clock, once = (key, fn) => { if (!banners[key]) { banners[key] = true; fn(); } };
        if (c >= B.specialFrom) once("special", () => emit("banner", { text: CRUMBS[T.special[0]].name + "s arrive" }));
        if (c >= B.champFrom) once("champ", () => emit("banner", { text: "Golden champions! They take more hits" }));
        if (c >= B.midAt - 3) once("midwarn", () => emit("banner", { text: BOSSES[T.mid].name + " incoming!", boss: true }));
        if (c >= B.midAt) once("mid", () => spawnBoss(T.mid, false));
        if (c >= B.packAt) once("pack", () => {
          emit("banner", { text: "Champion pack!" });
          const at = edgePoint(4);
          if (at) for (let i = 0; i < 5; i++) makeCrumb("roll", clamp(at.x + (rand() - 0.5) * 1.6, 0.4, W - 0.4), clamp(at.y + (rand() - 0.5) * 1.6, 0.4, H - 0.4), true);
          spawnFormation(T.late);
        });
        if (c >= B.finalAt - 3) once("finalwarn", () => emit("banner", { text: BOSSES[T.final].name + " incoming!", boss: true }));
        if (c >= B.finalAt) once("final", () => spawnBoss(T.final, true));
      }

      // Player movement.
      const tap = !!(input && input.tap);
      let maxSp = hero.maxSpeed;
      if (p.sticky > 0) maxSp *= 0.55;
      p.ax = 0; p.ay = 0;
      if (input && input.kind === "tilt") {
        maxSp *= TILT_SPEED_SCALE;
        const ax = clamp(input.x, -1, 1), ay = clamp(input.y, -1, 1);
        // Budget less acceleration when gaining speed and brake harder the more the tilt opposes it.
        const along = ax * p.vx + ay * p.vy;
        const against = along < 0 ? -along / (hyp(ax, ay) * hyp(p.vx, p.vy)) : 0;
        const scale = against ? 1 + (TILT_BRAKE_SCALE - 1) * against : TILT_ACCEL_SCALE;
        p.ax = ax * hero.accel * scale; p.ay = ay * hero.accel * scale;
        p.vx += p.ax * dt; p.vy += p.ay * dt;
        // Neutral is a stop command. The table's grip still governs the slide.
        const pull = hyp(ax, ay);
        let grip = hero.grip;
        if (!pull) grip *= survivors ? (opts.tuning?.brake ?? 3) : 5;
        else if (pull < 0.08 && opts.tuning?.precision && opts.mode === "survivors" && !opts.stage) {
          // Full Course experiment only. Release the extra brake before fine positioning.
          const fast = clamp((hyp(p.vx, p.vy) - 1) / 2, 0, 1);
          grip *= 1 + 2 * (1 - pull / 0.08) * fast;
        }
        const k = Math.exp(-grip * dt); p.vx *= k; p.vy *= k;
        // Turn grip: drop the speed across the tilt, so a sharp turn does not drift wide.
        if (pull > 0) {
          const nx = ax / pull, ny = ay / pull, across = p.vy * nx - p.vx * ny;
          const lose = across * (1 - Math.exp(-TILT_TURN_GRIP * hero.grip * Math.min(1, pull * 2) * dt));
          p.vx += ny * lose; p.vy -= nx * lose;
        }
      } else if (input && input.kind === "steer") {
        const margin = sideWrap ? -p.r : p.r;
        let wx = (clamp(input.tx, margin, W - margin) - p.x) * 11, wy = (clamp(input.ty, p.r, H - p.r) - p.y) * 11;
        const ws = hyp(wx, wy), cap = maxSp * 1.15;
        if (ws > cap) { wx *= cap / ws; wy *= cap / ws; }
        let dvx = wx - p.vx, dvy = wy - p.vy;
        const dv = hyp(dvx, dvy), lim = hero.steerAccel * (T ? T.grip : 1) * dt;
        if (dv > lim) { dvx *= lim / dv; dvy *= lim / dv; }
        p.vx += dvx; p.vy += dvy; p.ax = dvx / dt; p.ay = dvy / dt;
      } else {
        const k = Math.exp(-hero.grip * 2 * dt); p.vx *= k; p.vy *= k;
      }
      const sp = hyp(p.vx, p.vy), max = input && input.kind === "steer" ? maxSp * 1.15 : maxSp;
      if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const rail = clamp(p.x, p.r, W - p.r);
      const excess = sideWrap ? p.x - rail : 0;
      if (rail !== p.x) {
        p.x = rail;
        if (!sideWrap) p.vx *= -0.35;
      }
      if (p.y < p.r) { p.y = p.r; p.vy = -p.vy * 0.35; }
      if (p.y > H - p.r) { p.y = H - p.r; p.vy = -p.vy * 0.35; }
      if (banquet) { stepBlocksPlayer(); stepOrder(dt); }
      const prevH = Math.atan2(p.hy, p.hx);
      if (sp > 0.4) {
        const k = Math.min(1, 12 * dt);
        p.hx += (p.vx / sp - p.hx) * k; p.hy += (p.vy / sp - p.hy) * k;
        const h = hyp(p.hx, p.hy) || 1; p.hx /= h; p.hy /= h;
      }
      p.sticky = 0;

      // Survivors: tap, character specials and helpers.
      if (survivors) {
        g.special.t = Math.max(0, g.special.t - dt);
        if (tap) {
          if (g.backpack) { const kind = g.backpack; g.backpack = null; fire(kind, p); emit("backpack-use", { kind }); }
          else if (charId === "panda" && g.special.t <= 0) { g.invuln = Math.max(g.invuln, 1); g.special.t = 10; emit("flip", { x: p.x, y: p.y }); }
        }
        g.special.ready = charId === "panda" ? g.special.t <= 0 : false;
        if (charId === "corgi" && (timers.pulse -= dt) <= 0) {
          timers.pulse = 5;
          for (const c of g.crumbs) {
            if (c.state === "dead" || c.frozen > 0) continue;
            const dx = c.x - p.x, dy = c.y - p.y, d = hyp(dx, dy);
            if (d < 1.9 && d > 0.01) { c.x = clamp(c.x + (dx / d) * (2.1 - d), c.r, W - c.r); c.y = clamp(c.y + (dy / d) * (2.1 - d), c.r, H - c.r); c.vx = (dx / d) * 2; c.vy = (dy / d) * 2; if (c.type === "sprinkle" && c.mode === "dash") { c.mode = "wander"; c.mt = 1.5; } }
          }
          emit("pulse", { x: p.x, y: p.y, R: 1.9 });
        }
        if (charId === "pork" && (timers.beat -= dt) <= 0) {
          timers.beat = 0.6; g.beat = (g.beat + 1) % 4;
          if (g.beat === 0) {
            for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < 1.6 + c.r) damage(c, 1, "beat");
            hitBosses(p.x, p.y, 1.6, 1, "beat");
            emit("beat", { x: p.x, y: p.y, R: 1.6 });
          }
        }
        if (charId === "waffle") {
          // Lap bonus: a full turn of heading while moving.
          const nh = Math.atan2(p.hy, p.hx);
          let d = nh - prevH; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
          g.lap = sp > 2 ? g.lap + d : g.lap * Math.exp(-0.5 * dt);
          if (Math.abs(g.lap) >= TAU) { g.lap = 0; g.score += 50 * g.mult; gainXp(1); emit("lap", { x: p.x, y: p.y, pts: 50 * g.mult }); }
        }
        const trailRank = rank("syrup") + (charId === "waffle" ? 1 : 0);
        if (trailRank) {
          if ((timers.trail -= dt) <= 0 && sp > 1) { timers.trail = 0.12; g.trail.push({ x: p.x, y: p.y, t: 0 }); }
          const life = 1.4 + 0.7 * Math.min(2, trailRank - 1);
          for (const q of g.trail) q.t += dt;
          while (g.trail.length && g.trail[0].t > life) g.trail.shift();
        } else g.trail.length = 0;
        if (rank("lucky") && !g.shield && (timers.shieldCd -= dt) <= 0) { g.shield = true; emit("shield-up", {}); }
        if (rank("puff") && (timers.puff -= dt) <= 0) {
          const r = rank("puff"), R = 1.3 + 0.25 * r;
          timers.puff = [4, 3.2, 2.5][r - 1];
          for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - p.x, c.y - p.y) < R + c.r) damage(c, 1, "puff");
          hitBosses(p.x, p.y, R, 1, "puff");
          emit("puff", { x: p.x, y: p.y, R });
        }
        const orb = rank("orbit");
        g.orbit.pts.length = 0;
        if (orb) {
          g.orbit.a += 3.3 * dt;
          for (let i = 0; i <= orb; i++) {
            const a = g.orbit.a + (i / (orb + 1)) * TAU, ox = p.x + Math.cos(a) * 1.05, oy = p.y + Math.sin(a) * 1.05;
            g.orbit.pts.push({ x: ox, y: oy });
            for (const c of g.crumbs) if (c.state !== "dead" && Math.abs(c.x - ox) < 0.6 && hyp(c.x - ox, c.y - oy) < c.r + 0.17) damage(c, 1, "orbit");
            hitBosses(ox, oy, 0.17, 1, "orbit");
          }
        }
      }

      if (g.gap && (g.gap.wait -= dt) <= 0) {
        const gap = g.gap, before = gap.y;
        gap.y += gap.dy * dt;
        // Intersect the player's path with the moving stitches within this tick.
        const start = p.py - before, end = p.y - gap.y;
        const fraction = start === end ? -1 : start / (start - end);
        if (fraction >= 0 && fraction <= 1 && Math.abs(p.px + fraction * (p.x - p.px) - gap.x) <= 0.72) {
          g.gaps = (g.gaps || 0) + 1; g.gap = null;
          emit("banner", { text: "Gap crossed!" });
        } else if (gap.y < 0.5 || gap.y > H - 0.5) g.gap = null;
      }

      // Spawning.
      const tt = tnow();
      const sm = spawnMul * (survivors && bossLive && !g.overtime ? B.bossSpawn : 1) * (banquet ? rushNow() : survivors && !bossLive && !g.overtime ? waveNow() : 1);
      const dueJelly = jellyBy && tt >= jellyBy[jellies];
      if ((timers.roll -= dt) <= 0 || dueJelly) {
        spawnCluster(dueJelly);
        timers.roll = Math.max(B.rollGapMin, B.rollGap0 - tt * B.rollGapRamp) / sm;
      }
      if (unlocked("arrow") && (timers.arrow -= dt) <= 0) {
        spawnArrows();
        timers.arrow = Math.max(B.arrowGapMin, B.arrowGap0 - (tt - first("arrow")) * 0.03) / sm;
      }
      const dueSprinkle = targetBy && tt >= targetBy[sprinkles];
      if (unlocked("sprinkle") && ((timers.sprinkle -= dt) <= 0 || dueSprinkle)) {
        spawnSprinkle(dueSprinkle);
        timers.sprinkle = B.sprinkleGap / sm;
      }
      const dueFlap = targetBy && tt >= targetBy[flyers];
      if (unlocked("flap") && ((timers.flap -= dt) <= 0 || dueFlap)) {
        spawnFlap(dueFlap);
        timers.flap = B.flapGap / sm;
      }
      if (survivors && tt >= B.specialFrom && (timers.special -= dt) <= 0) { spawnSpecial(); timers.special = B.specialGap / sm; }
      if (tt >= formFrom && (timers.form -= dt) <= 0) {
        spawnFormation();
        timers.form = Math.max(B.formGapMin, B.formGap0 - (tt - 90) * 0.04) / sm;
      }
      if ((timers.tray -= dt) <= 0) {
        spawnTray();
        const every = bossLive && survivors ? B.bossTrayEvery : B.trayEvery;
        timers.tray = Math.max(2.2, every - 0.6 * rank("trayfreq") - 0.4 * rank("radar"));
      }

      // Crumbs.
      const rollSpeed = Math.min(B.rollSpeedMax, B.rollSpeed0 + tt * B.rollSpeedGrow);
      g.stats.rollSpeed = rollSpeed;
      g.stats.cap = Math.round(Math.min(B.maxAliveCap, B.maxAlive0 + tt * B.maxAliveGrow));
      g.stats.gap = Math.max(B.rollGapMin, B.rollGap0 - tt * B.rollGapRamp) / sm;
      const trail = g.trail, slowTo = rank("syrup") >= 3 ? 0.4 : 0.55;
      for (const c of g.crumbs) {
        if (c.state === "dead") continue;
        c.t += dt;
        if (c.state === "spawn") {
          // A crumb never wakes up on top of the player: it waits until there is room.
          if (c.t >= (c.type === "arrow" ? B.arrowWarn : B.spawnTime) &&
              (c.type === "arrow" || hyp(c.x - p.x, c.y - p.y) > p.r + c.r + 0.9)) { c.state = "live"; c.t = 0; }
          if (c.type !== "arrow") continue;
          if (c.state === "spawn") continue;
        }
        if (c.frozen > 0) { c.frozen -= dt; holdInIce(c); continue; }
        if (c.foam > 0) c.foam -= dt;
        c.slow = c.foam > 0 ? slowTo : 1;
        if (trail.length && c.type !== "arrow" && !CRUMBS[c.type].proj) {
          for (const q of trail) if (Math.abs(q.x - c.x) < 0.85 && hyp(q.x - c.x, q.y - c.y) < 0.85) { c.slow = slowTo; break; }
        }
        const ty = c.type;
        if ((ty === "roll" || ty === "mini" || ty === "biscuit" || ty === "jelly") && c.mode === "ring") {
          const dx = c.cx - c.x, dy = c.cy - c.y, d = hyp(dx, dy) || 1;
          c.vx = (dx / d) * B.ringClose; c.vy = (dy / d) * B.ringClose;
          if ((c.mt -= dt) <= 0 || d < 1.2) c.mode = "";
        } else if (ty === "roll" && c.mode === "line") {
          if ((c.mt -= dt) <= 0 || (c.vy > 0 && c.y > H - 0.7) || (c.vy < 0 && c.y < 0.7)) c.mode = "";
        } else if (ty === "roll" && c.mode === "spiral") {
          c.ang += 0.6 * c.dx * dt; c.rad = Math.max(0, c.rad - 0.95 * dt);
          const nx = c.cx + Math.cos(c.ang) * c.rad, ny = c.cy + Math.sin(c.ang) * c.rad;
          c.vx = (nx - c.x) / dt; c.vy = (ny - c.y) / dt;
          const vs = hyp(c.vx, c.vy);
          if (vs > 4) { c.vx *= 4 / vs; c.vy *= 4 / vs; }
          if ((c.mt -= dt) <= 0 || c.rad < 1.2) c.mode = "";
        } else if (ty === "roll" && c.mode === "burst") {
          if ((c.mt -= dt) <= 0) c.mode = "";
        } else if (ty === "roll" || ty === "mini" || ty === "biscuit" || ty === "jelly") {
          const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
          const s = rollSpeed * c.speedVar * CRUMBS[ty].speed * (c.champ ? 1.08 : 1), k = Math.min(1, 3 * dt);
          c.vx += ((dx / d) * s - c.vx) * k; c.vy += ((dy / d) * s - c.vy) * k;
        } else if (ty === "sprinkle") {
          c.mt -= dt;
          if (c.mode === "wander") {
            const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
            c.vx += ((dx / d) * 0.8 - c.vx) * Math.min(1, 2 * dt); c.vy += ((dy / d) * 0.8 - c.vy) * Math.min(1, 2 * dt);
            if (c.mt <= 0) { c.mode = "aim"; c.mt = 0.9; c.vx = 0; c.vy = 0; }
          } else if (c.mode === "aim") {
            // Tracks the player for the first half, then locks: the warning line is honest.
            if (c.mt > 0.42) {
              const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
              c.dx = dx / d; c.dy = dy / d;
            }
            if (c.mt <= 0) { c.mode = "dash"; c.mt = 0.55; c.vx = c.dx * 9.5; c.vy = c.dy * 9.5; emit("dash", { x: c.x, y: c.y }); }
          } else if (c.mode === "dash") {
            if (c.mt <= 0) { c.mode = "wander"; c.mt = 2.4 + rand() * 1.4; c.vx *= 0.1; c.vy *= 0.1; }
          }
        } else if (ty === "flap") {
          // Wanders in straight lines, switching direction on a timer.
          if ((c.mt -= dt) <= 0) flapTurn(c, false);
          c.vx = c.dx * 2.1; c.vy = c.dy * 2.1;
          if ((c.x < c.r + 0.05 && c.dx < 0) || (c.x > W - c.r - 0.05 && c.dx > 0)) c.dx = -c.dx;
          if ((c.y < c.r + 0.05 && c.dy < 0) || (c.y > H - c.r - 0.05 && c.dy > 0)) c.dy = -c.dy;
        } else if (ty === "kernel") {
          // Drifts toward you, swells (the warning), then pops in a ring.
          c.mt -= dt;
          if (c.mode === "") {
            const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1, k = Math.min(1, 2 * dt);
            c.vx += ((dx / d) * 0.9 - c.vx) * k; c.vy += ((dy / d) * 0.9 - c.vy) * k;
            if (c.mt <= 1) { c.mode = "swell"; c.vx = 0; c.vy = 0; emit("swell", { x: c.x, y: c.y }); }
          } else if (c.mt <= 0) {
            const n = 8, off = rand() * TAU;
            for (let i = 0; i < n; i++) {
              const a = off + (i / n) * TAU, s = makeCrumb("shot", c.x + Math.cos(a) * 0.3, c.y + Math.sin(a) * 0.3);
              s.vx = Math.cos(a) * 4.4; s.vy = Math.sin(a) * 4.4; s.life = 4;
            }
            kill(c, false);
            emit("kernel-pop", { x: c.x, y: c.y });
            continue;
          }
        } else if (ty === "spitter") {
          // Keeps its distance and lobs slow syrup blobs after a warning line.
          const dx = p.x - c.x, dy = p.y - c.y, d = hyp(dx, dy) || 1;
          c.mt -= dt;
          if (c.mode === "") {
            const want = d > 4.6 ? 1 : d < 3.4 ? -1 : 0, k = Math.min(1, 2 * dt);
            c.vx += ((dx / d) * want * 1.4 + (-dy / d) * 0.6 - c.vx) * k; c.vy += ((dy / d) * want * 1.4 + (dx / d) * 0.6 - c.vy) * k;
            if (c.mt <= 0) { c.mode = "aim"; c.mt = 0.8; c.vx = 0; c.vy = 0; }
          } else if (c.mode === "aim") {
            if (c.mt > 0.35) { c.dx = dx / d; c.dy = dy / d; }
            if (c.mt <= 0) {
              const s = makeCrumb("blob", c.x + c.dx * 0.4, c.y + c.dy * 0.4);
              s.vx = c.dx * 3.2; s.vy = c.dy * 3.2; s.life = 5;
              c.mode = ""; c.mt = 3 + rand();
              emit("spit", { id: c.id, x: c.x, y: c.y });
            }
          }
        } else if (CRUMBS[ty].proj) {
          if ((c.life -= dt) <= 0) { kill(c, false); continue; }
        }
        c.x += c.vx * c.slow * dt; c.y += c.vy * c.slow * dt;
        if (ty === "arrow" || CRUMBS[ty].proj) {
          if (c.x < -1 || c.x > W + 1 || c.y < -1 || c.y > H + 1) { c.state = "dead"; }
        } else {
          c.x = clamp(c.x, c.r, W - c.r); c.y = clamp(c.y, c.r, H - c.r);
        }
      }
      buildGrid();
      separate();
      if (banquet) stepBlocksCrumbs(dt);

      // Bosses.
      if (banquet && g.bosses.length) stepRing(dt);
      for (const b of g.bosses) if (b.state !== "dead") { stepBoss(b, dt); if (banquet && b.state === "live") { bossBlocks(b); updateTargets(b); } }
      g.bosses = g.bosses.filter((b) => b.state !== "dead");

      // Weapons.
      for (const v of g.vortices) {
        v.t += dt;
        // Trial a short wind-up while the swirl expands. No change to damage or collision.
        const strength = rampVortex ? Math.min(1, v.t / 0.45) : 1;
        for (const c of g.crumbs) {
          if (c.state === "dead") continue;
          const dx = v.x - c.x, dy = v.y - c.y, d = hyp(dx, dy);
          if (d > v.R) continue;
          if (d < 0.45) { c.x = v.x + dx * 0.5; c.y = v.y + dy * 0.5; c.vx = 0; c.vy = 0; continue; }
          const pull = (4.8 * (1 - d / v.R) + 1.6) * dt * strength;
          c.x += (dx / d) * Math.min(pull, d); c.y += (dy / d) * Math.min(pull, d);
          if (c.type === "sprinkle" && c.mode === "dash") { c.mode = "wander"; c.mt = 1.5; }
        }
        if (v.t >= v.life) {
          for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - v.x, c.y - v.y) < v.core) { c.cd = 0; damage(c, g.W.vortex.dmg, "vortex", v.activation); }
          hitBosses(v.x, v.y, v.core, g.W.vortex.dmg, "vortex");
          const cyclone = activeRecipe("vortex");
          if (cyclone) {
            for (const cube of g.cubes) if (hyp(cube.x - v.x, cube.y - v.y) < v.R) cube.magnet = true;
            if (!v.activation?.announced) {
              if (v.activation) v.activation.announced = true;
              emit("recipe", { id: cyclone.id, name: cyclone.name });
            }
          }
          emit("implode", { x: v.x, y: v.y, big: true });
        }
      }
      g.vortices = g.vortices.filter((v) => v.t < v.life);

      for (const b of g.blasts) {
        b.t += dt;
        const e = Math.min(1, b.t / b.life);
        b.r = b.R * (1 - (1 - e) * (1 - e));
        if (b.dmg) {
          for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - b.x, c.y - b.y) < b.r + c.r) { if (!c.blastHit || c.blastHit !== b) { c.blastHit = b; c.cd = 0; damage(c, b.dmg, b.by, b.activation); } }
          hitBosses(b.x, b.y, b.r, b.dmg, b.by);
        }
      }
      g.blasts = g.blasts.filter((b) => b.t < b.life);
      for (const w of g.waves) { w.t += dt; w.r = 18 * Math.min(1, w.t / w.life); }
      g.waves = g.waves.filter((w) => w.t < w.life);

      for (const e of g.embers) {
        e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
        if (e.x > W - e.r) { e.x = W - e.r; e.vx = -Math.abs(e.vx); }
        if (e.y < e.r) { e.y = e.r; e.vy = Math.abs(e.vy); }
        if (e.y > H - e.r) { e.y = H - e.r; e.vy = -Math.abs(e.vy); }
        for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - e.x, c.y - e.y) < e.r + c.r) damage(c, g.W.chili.emberDmg, "ember", e.activation);
        hitBosses(e.x, e.y, e.r, g.W.chili.emberDmg, "ember");
      }
      g.embers = g.embers.filter((e) => e.t < e.life);

      for (const k of g.pops) {
        // Popcorn kernels home on the nearest crumb or boss part.
        k.t += dt;
        let tx = null, ty2 = null, bd = 36;
        for (const c of g.crumbs) {
          if (c.state === "dead" || CRUMBS[c.type].proj) continue;
          const d2 = (c.x - k.x) ** 2 + (c.y - k.y) ** 2;
          if (d2 < bd) { bd = d2; tx = c.x; ty2 = c.y; }
        }
        for (const b of g.bosses) if (b.state === "live") for (const tg of b.targets) { const d2 = (tg.x - k.x) ** 2 + (tg.y - k.y) ** 2; if (d2 < bd) { bd = d2; tx = tg.x; ty2 = tg.y; } }
        const P = g.W.popcorn;
        if (tx != null && k.t > 0.12) {
          const d = Math.sqrt(bd) || 1, s = hyp(k.vx, k.vy) || P.speed, turn = Math.min(1, P.turn * dt);
          k.vx += ((tx - k.x) / d * s - k.vx) * turn; k.vy += ((ty2 - k.y) / d * s - k.vy) * turn;
        }
        k.x += k.vx * dt; k.y += k.vy * dt;
        if (k.x < 0 || k.x > W || k.y < 0 || k.y > H) k.t = k.life;
        for (const c of g.crumbs) {
          if (c.state === "dead" || c.cd > 0 || hyp(c.x - k.x, c.y - k.y) >= k.r + c.r) continue;
          damage(c, P.dmg, "popcorn");
          if (k.pierce-- <= 0) { k.t = k.life; break; }
        }
        for (const b of g.bosses) {
          if (b.state !== "live" || k.t >= k.life) continue;
          for (const tg of b.targets) if (hyp(tg.x - k.x, tg.y - k.y) < tg.r + k.r) { hurtBoss(b, P.dmg, "popcorn", tg); k.t = k.life; break; }
        }
      }
      g.pops = g.pops.filter((k) => k.t < k.life);

      if (g.soda) {
        const s = g.soda;
        s.t += dt;
        const inBeam = (x, y, r) => {
          const rx = x - p.x, ry = y - p.y;
          const along = rx * p.hx + ry * p.hy, across = Math.abs(-rx * p.hy + ry * p.hx);
          return Math.abs(along) < s.len && across < s.w + r;
        };
        const float = activeRecipe("soda");
        if (float && !s.float) { s.float = true; emit("recipe", { id: float.id, name: float.name }); }
        for (const c of g.crumbs) if (c.state !== "dead" && inBeam(c.x, c.y, c.r)) {
          if (float) c.foam = 1.2;
          damage(c, g.W.soda.dmg, "soda", s);
        }
        for (const b of g.bosses) if (b.state === "live") for (const tg of b.targets) if (inBeam(tg.x, tg.y, tg.r)) { hurtBoss(b, g.W.soda.dmg, "soda", tg); break; }
        if (s.t >= s.life) { g.soda = null; emit("soda-end", {}); }
      }

      for (const q of g.patches) {
        q.t += dt;
        if (q.kind === "fire") {
          if ((q.tick -= dt) <= 0) {
            q.tick = 0.4;
            for (const c of g.crumbs) if (c.state !== "dead" && hyp(c.x - q.x, c.y - q.y) < q.r + c.r) damage(c, 1, "patch", q.activation);
            hitBosses(q.x, q.y, q.r, 1, "patch");
          }
        } else if (q.kind === "sticky" && hyp(p.x - q.x, p.y - q.y) < q.r) p.sticky = 1;
      }
      g.patches = g.patches.filter((q) => q.t < q.life);

      // A lethal boss hit finalizes the result before late pickups and
      // contact damage. Keep the defeat events and the boss rewards.
      if (g.status === "cleared") return g;

      // Resolve after crumbs move so the preview cannot authorise a stale exit.
      let landing = null;
      if (excess) {
        const opposite = W - rail;
        const entranceHit = g.invuln <= 0 && g.crumbs.some(c => c.state === "live" && !(c.frozen > 0) &&
          legDistance(c, p.px, p.py, rail, p.y) < contactRadius(p.r, c.r));
        if (entranceHit || exitBlocked(opposite, p.y, opposite + excess)) {
          p.vx *= -0.35;
          emit("rail-stop", { x: rail });
        } else {
          landing = opposite;
          p.x = opposite + excess;
          p.px = opposite;
          p.py = p.y;
          emit("side-wrap", { shift: opposite - rail, x: p.x, y: p.y });
        }
      }

      // Trays.
      for (let i = g.trays.length - 1; i >= 0; i--) {
        const tr = g.trays[i];
        tr.t += dt;
        if (stage?.spin) {
          const a = Math.atan2(tr.y - H / 2, tr.x - W / 2) + dt * 0.48;
          tr.x = W / 2 + 3 * Math.cos(a); tr.y = H / 2 + 3 * Math.sin(a);
        }
        if (tr.t >= tr.life) {
          g.trays.splice(i, 1);
          emit("tray-expire", { x: tr.x, y: tr.y, kind: tr.kind });
          timers.tray = Math.min(timers.tray, B.trayRespawn);
          continue;
        }
        if (g.trayMagnet) {
          const dx = p.x - tr.x, dy = p.y - tr.y, d = hyp(dx, dy);
          if (d < 5 && d > 0.6) { tr.x += (dx / d) * 0.7 * dt; tr.y += (dy / d) * 0.7 * dt; }
        }
        if (hyp(tr.x - p.x, tr.y - p.y) < p.r + 0.5 ||
            (landing !== null && (hyp(tr.x - rail, tr.y - p.y) < p.r + 0.5 ||
              legDistance(tr, landing, p.y, p.x, p.y) < p.r + 0.5))) {
          g.trays.splice(i, 1);
          if (survivors && charId === "fox") {
            const oldest = g.trays.every((o) => o.order > tr.order);
            g.foxStreak = oldest ? g.foxStreak + 1 : 0;
            if (g.foxStreak >= 3) { g.foxStreak = 0; const pts = 300 * g.mult; g.score += pts; for (let k = 0; k < 4; k++) dropCube(p.x + (rand() - 0.5) * 1.5, p.y + (rand() - 0.5) * 1.5); emit("pattern", { x: p.x, y: p.y, pts }); }
          }
          // Count the pickup frame. Storing a tray counts, releasing it does not.
          if (pickupGrace) { g.graceFrames = 6; g.graceCounted = false; }
          if (tr.kind !== "glaze" && g.backpackOn && !g.backpack) { g.backpack = tr.kind; emit("backpack", { kind: tr.kind, x: tr.x, y: tr.y }); }
          else fire(tr.kind, tr);
        }
      }

      if (g.status === "cleared") return g; // Shockwave pickup

      // Sugar Cubes.
      if (survivors) {
        const R = B.magnet0 + 0.9 * rank("magnet");
        for (let i = g.cubes.length - 1; i >= 0; i--) {
          const q = g.cubes[i];
          q.t += dt;
          const dx = p.x - q.x, dy = p.y - q.y, d = hyp(dx, dy);
          if (d < p.r + 0.2) { g.cubes.splice(i, 1); track.cubes++; emit("cube", { x: q.x, y: q.y }); gainXp(1); continue; }
          if (q.magnet || d < R) { const s = Math.min(d, (q.magnet ? 10 : 4 + 6 * (1 - d / R)) * dt); q.x += (dx / d) * s; q.y += (dy / d) * s; }
          else if (q.t > B.cubeLife) g.cubes.splice(i, 1);
        }
      }

      // Hits, shatters and grazing.
      const protectedNow = g.glazeFrames > 0 || g.graceFrames > 0;
      function countGraceContact() {
        if (!g.graceFrames || g.graceCounted || g.invuln || g.glazeFrames || g.shield) return;
        g.graceCounted = true;
        track.graceContacts++;
      }
      let grazers = 0;
      const band = hero.grazeBand;
      for (const c of g.crumbs) {
        if (c.state !== "live") continue;
        const d = excess && landing === null ? legDistance(c, p.px, p.py, p.x, p.y) :
          hyp(c.x - p.x, c.y - p.y);
        const touch = contactRadius(p.r, c.r);
        if (c.frozen > 0) { if (d < touch + 0.05) shatter(c); continue; }
        if (d < touch) {
          if (protectedNow) countGraceContact();
          if (g.glazeFrames && c.glazeId !== g.glazeId) {
            // One contact per enemy per pickup. No boss damage or projectile points.
            c.glazeId = g.glazeId;
            if (CRUMBS[c.type].proj) kill(c, false);
            else { c.cd = 0; damage(c, c.champ ? 1 : c.hp, "glaze"); }
          } else if (!protectedNow && g.invuln <= 0) {
            hit(c.type, c);
            if (CRUMBS[c.type].proj && c.state !== "dead") kill(c, false);
            if (g.status !== "playing") break;
          }
        } else if (d < p.r + c.r + band && !protectedNow && g.invuln <= 0) grazers++;
      }
      if (g.status === "playing") {
        for (const b of g.bosses) {
          if (b.state !== "live" || (b.kind === "mould" && b.mode === "air")) continue;
          for (const tg of b.targets) {
            const d = hyp(tg.x - p.x, tg.y - p.y);
            if (d < contactRadius(p.r, tg.r)) { if (protectedNow) countGraceContact(); else if (g.invuln <= 0) hit(b.kind, tg); break; }
            if (d < p.r + tg.r + band && !protectedNow && g.invuln <= 0) grazers++;
          }
          if (g.status !== "playing") break;
        }
      }
      g.grazing = grazers > 0;
      if (g.grazing) {
        g.graze = Math.min(4.999, g.graze + dt * B.grazeRate * Math.min(3, grazers));
        g.score += B.grazePoints * g.mult * dt;
        g.grazeTime = (Math.round(g.grazeTime * 60) + 1) / 60;
      } else {
        g.graze = Math.max(0, g.graze - dt * B.grazeDecay);
      }
      const mult = 1 + Math.floor(g.graze);
      if (survivors && !stage && !banquet && !bossLive && !g.overtime) {
        const wave = Math.floor(g.clock / B.waveTime);
        if (wave !== g.wave) {
          if (g.wave != null) emit("wave", { text: "Wave " + (wave + 1) });
          g.wave = wave; g.paidMult = 1; g.breather = false;
        }
        if (!g.breather && g.clock % B.waveTime >= B.waveTime - B.waveBreather) {
          g.breather = true; emit("wave", { text: "Breather" });
        }
        if (opts.grazeBonus && !g.bosses.length && mult > g.mult && mult > g.paidMult && g.status === "playing" && !protectedNow && !g.invuln) {
          g.paidMult = mult; gainXp(1); emit("graze-bonus", { x: p.x, y: p.y });
        }
      }
      if (mult > g.mult) emit("mult", { mult, x: p.x, y: p.y });
      g.mult = mult;
      if (mult > g.bestMult) g.bestMult = mult;
      if (mult >= 5) { track.x5Hold = (Math.round(track.x5Hold * 60) + 1) / 60; if (track.x5Hold > track.x5Best) track.x5Best = track.x5Hold; } else track.x5Hold = 0;
      if (arrowWatch.length) resolveArrows();
      if (g.ringWatch) checkRingExit(g.ringWatch, p, dt);
      if (stage && !g.skillDone && stage.skill.value(g) >= stage.skill.need) {
        g.skillDone = true;
        if (g.status !== "over") emit("skill", {});
      }

      // Drop the dead into the pool.
      let w = 0;
      for (let i = 0; i < g.crumbs.length; i++) {
        const c = g.crumbs[i];
        if (c.state === "dead") { c.blastHit = null; pool.push(c); } else g.crumbs[w++] = c;
      }
      g.crumbs.length = w;
      if (g.autoPick) takeCards();
      return g;
    }

    // After the final boss: keep playing for score, or finish.
    function overtimeStart() {
      if (g.status !== "cleared") return;
      clearGlaze();
      g.overtime = true; g.scoreAtClear = g.score; g.status = "playing"; g.invuln = 2;
      clearAround(3);
      emit("banner", { text: "Overtime! Play on for score" });
    }
    function finish() {
      if (g.status === "cleared" || g.status === "playing") { g.status = "over"; g.cause = g.cleared ? "finish" : "quit"; }
    }

    if (course && opts.casual && !opts.daily) {
      g.checkpoint = () => {
        if (!g.wave || g.bosses.length || g.cleared || g.overtime || !["playing", "cards"].includes(g.status)) return null;
        // Effects hold shared references. Store indices so a blast cannot damage
        // the same crumb twice and a dual-core pickup remains one activation.
        const game = { ...g, events: [], crumbs: g.crumbs.map(c => ({ ...c, blastHit: g.blasts.indexOf(c.blastHit) })) };
        const links = g.vortices.map(v => g.vortices.findIndex(other => other.activation === v.activation));
        const data = JSON.stringify({ opts, game, links, random: rand.state(), nextId, hero, timers,
          lastTray, lastTray2, lastShock, lastForm, banners, partners: [...partnersSeen] });
        return data.length <= 500000 ? { version: CHECKPOINT_VERSION, data, checksum: dailySeed(data) } : null;
      };
      if (saved) {
        rand = rng(saved.random);
        ({ nextId, lastTray, lastTray2, lastShock, lastForm } = saved);
        Object.assign(hero, saved.hero);
        Object.assign(timers, saved.timers);
        Object.assign(banners, saved.banners);
        saved.partners.forEach(id => partnersSeen.add(id));
        Object.assign(track, saved.game.track);
        Object.assign(g, saved.game, { track });
        // Old timers have no member IDs or crossing history. Keep earned
        // counters and retire only that unverified in-progress ring.
        if (g.ringWatch && !g.ringWatch.arcs) g.ringWatch = null;
        for (const c of g.crumbs) c.blastHit = g.blasts[c.blastHit] || null;
        // JSON splits the shared blast, ember and patch counter.
        const chili = new Map();
        for (const effect of [...g.blasts, ...g.embers, ...g.patches]) {
          const a = effect.activation;
          if (a) {
            if (!chili.has(a.id)) chili.set(a.id, a);
            effect.activation = chili.get(a.id);
          }
        }
        g.vortices.forEach((v, i) => { v.activation = g.vortices[saved.links[i]].activation; });
      }
    }
    return g;
  }

  // ── the test bot ────────────────────────────────────────────────
  // Tries 24 headings and picks the one whose path stays farthest from where
  // the crumbs will be (fast ones and dash lines count extra), away from walls,
  // with a pull toward the nearest tray (then Sugar Cubes). `skill` 0..1
  // shortens how far ahead it looks and adds a little dither, so a lower skill
  // plays more like a beginner.
  function botInput(g, skill = 1, pursueIce = false) {
    const p = g.player, W = g.arena.w, H = g.arena.h;
    const live = [];
    for (const c of g.crumbs) {
      if (c.state === "dead" || c.frozen > 0 || hyp(c.x - p.x, c.y - p.y) >= 6) continue;
      live.push(c);
    }
    for (const b of g.bosses) {
      if (b.state === "dead" || (b.kind === "mould" && b.mode === "air")) continue;
      const aim = b.mode === "aim" || b.mode === "dash" || b.mode === "roll";
      for (const tg of b.targets) if (hyp(tg.x - p.x, tg.y - p.y) < 7) live.push({ type: "boss", x: tg.x, y: tg.y, r: tg.r + (aim ? 0.35 : 0.1), vx: b.vx || (b.x - b.px) * 60, vy: b.vy || (b.y - b.py) * 60, mode: "" });
    }
    let best = null, bd = 1e9;
    for (const tr of g.trays) { const d = hyp(tr.x - p.x, tr.y - p.y); if (d < bd) { bd = d; best = tr; } }
    if (!best && g.cubes && g.cubes.length) for (const q of g.cubes) { const d = hyp(q.x - p.x, q.y - p.y); if (d < Math.min(bd, 4)) { bd = d; best = q; } }
    if (g.order && (!best || bd > 3)) { best = g.order; bd = hyp(best.x - p.x, best.y - p.y) || 0.01; }
    // Optional campaign probe. The demo retains its usual tray strategy.
    if (pursueIce && g.stage?.ice && !g.skillDone) {
      let nearest = 4;
      for (const c of g.crumbs) {
        const d = hyp(c.x - p.x, c.y - p.y);
        if (c.state === "live" && c.frozen > 0.35 + d / 5 && d < nearest) {
          best = c; nearest = d; bd = d || 0.001;
        }
      }
    }
    const reach = 0.9 + 1.1 * skill;
    let pick = null, pickScore = -1e9, crowd = 0;
    for (const c of live) if (hyp(c.x - p.x, c.y - p.y) < 2.5) crowd++;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (g.frame % 7) * 0.01 * (1 - skill);
      const ux = Math.cos(a), uy = Math.sin(a);
      let score = 0;
      for (const s of [0.45, 1.1, reach]) {
        const x = p.x + ux * s, y = p.y + uy * s, t = s / 6;
        if (x < p.r || x > W - p.r || y < p.r || y > H - p.r) { score -= 40; continue; }
        let clear = 9;
        for (const c of live) {
          let cx = c.x + c.vx * t, cy = c.y + c.vy * t;
          if ((c.type === "sprinkle" || c.type === "spitter") && c.mode === "aim") {
            const along = Math.max(0, (x - c.x) * c.dx + (y - c.y) * c.dy);
            // A Sprinkle dashes the whole line; a spitter's blob only covers
            // about 2 units in the half second the bot looks ahead.
            const reachLine = c.type === "spitter" ? 2 : 6;
            cx = c.x + c.dx * Math.min(along, reachLine); cy = c.y + c.dy * Math.min(along, reachLine);
          }
          const d = hyp(x - cx, y - cy) - c.r - p.r - (c.type === "roll" ? 0 : 0.25) - (c.type === "kernel" && c.mode === "swell" ? 1.2 : 0);
          if (d < clear) clear = d;
        }
        for (const b of g.blocks) if (b.kind !== "jar" && hyp(x - b.x, y - b.y) < b.r + p.r) score -= 12;
        // Close Shave needs an intentional near pass, not the usual widest berth.
        const skim = g.stage?.id === "bistro-8" && !g.skillDone;
        score += (skim ? -Math.abs(clear - 0.55) : Math.min(clear, 2.5)) * (s === 0.45 ? 3 : 1.5);
        if (clear < 0.15) score -= 6;
        const edge = Math.min(x, W - x, y, H - y);
        if (edge < 1.6) score -= (1.6 - edge) * 2.5;
        for (const q of g.patches || []) if (q.kind === "sticky" && hyp(x - q.x, y - q.y) < q.r) score -= 1.5;
      }
      if (best && !g.soda) score += ((ux * (best.x - p.x) + uy * (best.y - p.y)) / bd) * (best.frozen ? 4 : 1.6);
      else score += ((ux * (W / 2 - p.x) + uy * (H / 2 - p.y)) / (hyp(W / 2 - p.x, H / 2 - p.y) + 1)) * 0.4;
      if (g.soda) score += (ux * -p.hy + uy * p.hx) * 0.8;
      const sp = hyp(p.vx, p.vy);
      if (sp > 0.5) score += ((ux * p.vx + uy * p.vy) / sp) * 1.2; // keep going: no dithering
      if (score > pickScore) { pickScore = score; pick = [ux, uy]; }
    }
    const tap = (g.backpack && crowd >= 5) || (g.character === "panda" && g.special && g.special.ready && crowd >= 4);
    return { kind: "steer", tx: p.x + pick[0] * 2.2, ty: p.y + pick[1] * 2.2, tap };
  }

  // The bot's card pick, and the player's on Auto: the first card in the order
  // that is offered. Hearts and shields come first.
  function autoCard(g) {
    if (!g.offer) return null;
    for (const id of CARD_ORDER) {
      if (!g.offer.includes(id)) continue;
      if (g.autoPairs && id !== "heart" && id !== "lucky") {
        for (const { tray, helper } of g.autoPairs) {
          const want = !g.cards[helper] && g.cards[tray] ? helper : g.cards[helper] ? tray : null;
          if (want && g.offer.includes(want) && CARDS[want].group === CARDS[id].group) return want;
        }
      }
      return id;
    }
    return g.offer[0];
  }

  const api = { DT, ARENA, contactRadius, BALANCE, SURVIVORS, BANQUET, BANQUETS, WEAPONS, LEVELS, CHARACTERS, CHARACTER_IDS, CLASSIC_HERO, DIFFICULTY, CRUMBS, CRUMB_TYPES,
    TRAYS, TRAY_KINDS, GLAZE, trayName, TABLES, TABLE_IDS, STAGES, BOSSES, CARDS, CARD_IDS, RECIPES, recipeReady, rng, dailySeed, createGame, restoreCourse, botInput, botPick: autoCard };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TiltSurvivors = api;
})(typeof self !== "undefined" ? self : this);
