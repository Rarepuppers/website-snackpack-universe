/* Lilyhook Bay rules (phase 2). No DOM and no storage, so dev/sim.cjs can play
 * real casts in Node and the file can move into the app unchanged.
 *
 * Every water is a vertical slice 60 engine metres deep. x runs left (-) to
 * right (+) across the slice; d is depth below the surface, growing down.
 * Each water shows depth in its own display metres (WATER.scale): the Lily
 * Pond is 60 m, the Midnight Deep 300 m, but every cast keeps the same feel.
 * A cast has three phases:
 *   drop   the hook sinks; the player steers it sideways. Touching a fish
 *          snags it and ends the drop early (it still counts as a catch).
 *   reel   the hook rises on its own; every fish it touches is caught until
 *          the line's catch slots are full.
 *   done   back at the surface.
 * Deterministic: the same seed, choices, upgrades and inputs give the same cast. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LilyhookBay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STEP = 1 / 60;
  var RULES_VERSION = 5;
  var HALF = 5.6;          // half width of the slice the hook can use
  var HOOK_R = 0.32;
  var SLICE = 60;          // engine metres in every water

  var BALANCE = {
    drop: 3.1,             // engine m/s at Hook 0
    dropPerHook: 0.3,
    reel: 4.65,            // Allow time to steer through returning visitors.
    side: 7.5,             // max sideways hook speed
    sideAccel: 40,
    headStart: 6,          // engine metres added by a full-power cast
    perfectBonus: 3,
    turtleSlow: 0.35, turtleTime: 1.1,
    logSlowTime: 0.35,
    pufferLift: 3.2, pufferStun: 0.45,
    currentPush: 2.4,
    eelSlow: 0.8,
    density: 0.95,         // fish per engine metre
    dropHit: 0.8,          // fish hitboxes shrink on the way down (near misses feel fair)
    rareColour: 0.04,
    rainRare: 2,
    bubblePearls: 2,
    relicChance: 0.55
  };

  /* Line reach is in display metres, so each new water starts at about half
   * reach with the line that finished the one before. Levels above 60 m only
   * matter in Full Game waters, and only Full Game can buy them. */
  var UPGRADES = {
    line: { name: "Line", levels: [18, 30, 45, 60, 90, 120, 180, 240, 300], cost: [520, 1800, 4800, 8000, 15000, 28000, 38000, 60000], unit: "m", fullFrom: 4 },
    hook: { name: "Hook", levels: [3, 4, 5, 6, 7, 8], cost: [400, 1000, 2400, 9000, 20000], unit: "slots" },
    lantern: { name: "Lantern", levels: [2.2, 3, 3.8, 4.6, 5.6, 6.8], cost: [2000, 5000, 10000, 17000, 26000], unit: "light", fullFrom: 0 }
  };

  var LURES = [
    { id: "plain", name: "Plain hook", note: "No tricks. Every fish is fair game." },
    { id: "shiny", name: "Shiny lure", note: "Rare colours bite three times as often." },
    { id: "sweet", name: "Sweet lure", note: "Sleepy fish can't resist it." },
    { id: "heavy", name: "Heavy sinker", note: "Drops much faster, carries one fish fewer." },
    { id: "big", name: "Big bait", note: "Bigger fish, but fewer of them." },
    { id: "glow", name: "Glow lure", note: "Lights up the dark: a much bigger lantern." },
    { id: "lucky", name: "Lucky charm", note: "Relics and pearl bubbles turn up more." }
  ];
  var LURE_BY_ID = {}; LURES.forEach(function (l) { LURE_BY_ID[l.id] = l; });

  var WEATHER = [
    { id: "clear", name: "Clear" },
    { id: "rain", name: "Rain", note: "Rare colours twice as often" },
    { id: "night", name: "Night", note: "Dark water: your lantern lights the way" }
  ];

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
  var PERS_BY_ID = {}; PERSONALITIES.forEach(function (p, i) { PERS_BY_ID[p.id] = i; });

  var RARITY_PAY = { common: 4, uncommon: 8, rare: 16, legend: 60 };

  /* min and max are display metres in the fish's own water. len is the
   * engine length (hitbox), the same scale in every water. `only` limits a
   * fish to one weather. `school` fish come in threes. */
  function F(water, id, name, rarity, min, max, w, len, speed, look, note, extra) {
    var s = { water: water, id: id, name: name, rarity: rarity, min: min, max: max, w: w, len: len, speed: speed, look: look, note: note };
    if (extra) for (var k in extra) s[k] = extra[k];
    return s;
  }
  var SPECIES = [
    // Lily Pond: tuned in phase 0, unchanged.
    F("lily", "minnow", "Pond Minnow", "common", 0, 16, 10, 0.55, 2.4, { depth: 0.26, body: "#9fb7c2", belly: "#eef3f0", accent: "#5d7f8f", pattern: "stripe", tail: "fork" }, "Always in a hurry. Usually in a crowd.", { school: true }),
    F("lily", "perch", "Puddle Perch", "common", 2, 22, 8, 0.8, 1.6, { depth: 0.34, body: "#a9b84a", belly: "#f2e6a6", accent: "#3f5a2c", pattern: "bars", tail: "round" }, "Wears its stripes like a jumper."),
    F("lily", "carp", "Butter Carp", "common", 6, 28, 8, 1.15, 1.1, { depth: 0.38, body: "#d9a648", belly: "#f6e2a4", accent: "#a8702c", pattern: "scales", tail: "fork" }, "Smells faintly of toast. Nobody knows why."),
    F("lily", "bream", "Sunny Bream", "uncommon", 10, 32, 5, 0.9, 1.4, { depth: 0.46, body: "#e8b23c", belly: "#fde9a8", accent: "#e0603a", pattern: "spot", tail: "fork" }, "Follows sunbeams down as far as they go."),
    F("lily", "koi", "Lily Koi", "uncommon", 8, 34, 5, 1.2, 1.2, { depth: 0.3, body: "#f4efe6", belly: "#ffffff", accent: "#e5562f", pattern: "patches", tail: "veil" }, "The pond's pride. Each one's patches are unique."),
    F("lily", "loach", "Bubble Loach", "common", 16, 40, 7, 0.75, 1.0, { depth: 0.22, body: "#8a6f52", belly: "#d8c4a4", accent: "#4f3b2a", pattern: "spots", tail: "round" }, "Blows one bubble an hour and watches it rise."),
    F("lily", "pike", "Reed Pike", "uncommon", 22, 48, 5, 1.8, 2.0, { depth: 0.2, body: "#6d8a4a", belly: "#e3e8c4", accent: "#3a5230", pattern: "spots", tail: "fork" }, "Long, quick and very sure of itself."),
    F("lily", "goldie", "Teacup Goldfish", "rare", 4, 44, 1.2, 0.6, 1.3, { depth: 0.48, body: "#f08a2a", belly: "#ffd28a", accent: "#ffffff", pattern: "plain", tail: "veil" }, "Escaped from a teacup at the café. Not coming back."),
    F("lily", "catfish", "Mossback Catfish", "rare", 34, 58, 3, 1.6, 0.7, { depth: 0.3, body: "#58604a", belly: "#c9c2a2", accent: "#7fae5a", pattern: "moss", tail: "round", whiskers: true }, "Moss grows on its back. It does not mind."),
    F("lily", "marigold", "Old Marigold", "legend", 52, 60, 1, 2.4, 0.6, { depth: 0.34, body: "#f2b630", belly: "#fff0b8", accent: "#ffffff", pattern: "patches", tail: "veil", glow: true }, "The oldest koi in the pond. Some say she is the pond."),

    // Kelp Cove, 0-120 m.
    F("kelp", "sprat", "Kelp Sprat", "common", 0, 40, 10, 0.5, 2.6, { depth: 0.24, body: "#9fc9c0", belly: "#eef8f4", accent: "#3f7f7a", pattern: "stripe", tail: "fork" }, "Travels in a glittering crowd and never stops talking.", { school: true }),
    F("kelp", "wrasse", "Ribbon Wrasse", "common", 10, 64, 8, 0.9, 1.6, { depth: 0.3, body: "#4fae7a", belly: "#d8f0c2", accent: "#f2c94a", pattern: "bars", tail: "round" }, "Tidies the kelp every morning. Nobody asked it to."),
    F("kelp", "damsel", "Tangerine Damsel", "uncommon", 6, 52, 5, 0.6, 1.4, { depth: 0.5, body: "#f28a2a", belly: "#ffc070", accent: "#ffd9a0", pattern: "plain", tail: "round" }, "Small, bright orange and extremely brave about it."),
    F("kelp", "snapper", "Copper Snapper", "common", 30, 92, 8, 1.1, 1.3, { depth: 0.4, body: "#d9744a", belly: "#f8d2b0", accent: "#a8442c", pattern: "scales", tail: "fork" }, "Shines like a new penny in the sunbeams."),
    F("kelp", "moonwrasse", "Moon Wrasse", "uncommon", 40, 100, 5, 1.0, 1.5, { depth: 0.32, body: "#6fa9d8", belly: "#e8f4ff", accent: "#f3e07a", pattern: "spots", tail: "fork" }, "Its spots spell out a constellation nobody has named."),
    F("kelp", "pipefish", "Ribbon Pipefish", "uncommon", 30, 90, 5, 1.2, 0.9, { depth: 0.1, body: "#8ab04a", belly: "#e6f0b0", accent: "#4f6f2a", pattern: "bars", tail: "round" }, "Pretends to be kelp. Very good at it."),
    F("kelp", "mackerel", "Bluefin Mackerel", "common", 50, 112, 8, 1.3, 2.3, { depth: 0.26, body: "#3c78a8", belly: "#e6eef4", accent: "#1f3f5f", pattern: "stripe", tail: "fork" }, "Always late for something important."),
    F("kelp", "sunfish", "Opal Sunfish", "rare", 64, 118, 2, 1.4, 0.5, { depth: 0.7, body: "#b8c4d8", belly: "#f4f6fa", accent: "#8fa8d0", pattern: "patches", tail: "round" }, "Floats about, thinking big round thoughts."),
    F("kelp", "starsnapper", "Star Snapper", "rare", 20, 100, 3, 0.9, 1.2, { depth: 0.38, body: "#2c4a7a", belly: "#c8d8f0", accent: "#fff3b0", pattern: "spots", tail: "fork", glow: true }, "Only comes out when the stars do.", { only: "night" }),
    F("kelp", "kelpbeard", "Old Kelpbeard", "legend", 106, 120, 1, 2.6, 0.6, { depth: 0.32, body: "#4f8a5a", belly: "#d8e8b0", accent: "#f2c94a", pattern: "moss", tail: "veil", whiskers: true, glow: true }, "Captain of the cove. Has never once been on a boat."),

    // Lantern Garden, 0-180 m.
    F("lantern", "blossom", "Blossom Minnow", "common", 0, 54, 10, 0.5, 2.3, { depth: 0.26, body: "#f2b6c6", belly: "#fff0f4", accent: "#d0708a", pattern: "stripe", tail: "fork" }, "Swims in petals' shadows, one school per tree.", { school: true }),
    F("lantern", "lanterngold", "Lantern Goldfish", "common", 12, 84, 8, 0.7, 1.2, { depth: 0.5, body: "#f05a3a", belly: "#ffd0a0", accent: "#ffffff", pattern: "patches", tail: "veil" }, "Glows warm, like a paper lantern after supper."),
    F("lantern", "inkloach", "Ink Loach", "common", 30, 116, 8, 0.8, 1.0, { depth: 0.2, body: "#4a4a5a", belly: "#c8c8d0", accent: "#1f1f2a", pattern: "spots", tail: "round" }, "Leaves tiny ink dots wherever it naps."),
    F("lantern", "teacarp", "Teahouse Carp", "common", 44, 146, 8, 1.3, 1.0, { depth: 0.38, body: "#8a7a5a", belly: "#e8dcc0", accent: "#5a4a2a", pattern: "scales", tail: "fork" }, "Waits by the steps every evening for crumbs."),
    F("lantern", "ghostkoi", "Ghost Koi", "uncommon", 64, 164, 5, 1.3, 1.1, { depth: 0.3, body: "#e8eef6", belly: "#ffffff", accent: "#9fb4d8", pattern: "patches", tail: "veil", glow: true }, "Pale as moonlight. Not at all spooky, just shy."),
    F("lantern", "betta", "Plum Betta", "uncommon", 20, 124, 5, 0.6, 1.2, { depth: 0.45, body: "#8a3a7a", belly: "#e0a0d0", accent: "#f2c0e0", pattern: "plain", tail: "veil" }, "Dresses for dinner, every night, without fail."),
    F("lantern", "tetra", "Raindrop Tetra", "rare", 10, 104, 3, 0.45, 1.6, { depth: 0.3, body: "#7ad0f0", belly: "#e8faff", accent: "#ff5a7a", pattern: "stripe", tail: "fork" }, "Appears with the first raindrop. Gone by the rainbow.", { only: "rain" }),
    F("lantern", "gourami", "Puddle Gourami", "uncommon", 50, 154, 5, 0.8, 1.0, { depth: 0.5, body: "#a8c070", belly: "#f0f4d0", accent: "#f28a5a", pattern: "bars", tail: "round" }, "Loves rain so much it hums.", { only: "rain" }),
    F("lantern", "sculpin", "Stone Sculpin", "rare", 120, 178, 2.5, 0.9, 0.8, { depth: 0.3, body: "#7a7f70", belly: "#c8c4b0", accent: "#4a5040", pattern: "moss", tail: "round", whiskers: true }, "Sits so still the moss thinks it's a rock."),
    F("lantern", "lanternfin", "Lady Lanternfin", "legend", 160, 180, 1, 2.3, 0.6, { depth: 0.34, body: "#f6d0a0", belly: "#fff4e0", accent: "#e5683f", pattern: "patches", tail: "veil", glow: true }, "Lights the garden's oldest lantern every dusk."),

    // Midnight Deep, 0-300 m. Always dark below the surface glow.
    F("deep", "hatchet", "Glass Hatchet", "common", 0, 110, 10, 0.5, 2.0, { depth: 0.55, body: "#9fb8d8", belly: "#e8f0ff", accent: "#5a7ab0", pattern: "plain", tail: "fork", glow: true }, "You can read a book through it, if the book is small.", { school: true }),
    F("deep", "lanternfish", "Lanternfish", "common", 30, 160, 9, 0.6, 1.8, { depth: 0.26, body: "#3a4a7a", belly: "#a8b8e0", accent: "#8fe0ff", pattern: "spots", tail: "fork", glow: true }, "Wears its own fairy lights."),
    F("deep", "smelt", "Sapphire Smelt", "common", 90, 240, 8, 0.6, 2.0, { depth: 0.24, body: "#4a7ad0", belly: "#d0e0ff", accent: "#ffffff", pattern: "stripe", tail: "fork" }, "Glitters blue whenever a lantern swings past."),
    F("deep", "grouper", "Indigo Grouper", "common", 60, 210, 8, 1.4, 0.9, { depth: 0.42, body: "#3a4a8a", belly: "#8a9ad0", accent: "#1f2a5a", pattern: "scales", tail: "round" }, "Grumbles at everything, kindly."),
    F("deep", "eelpout", "Ruin Eelpout", "common", 120, 270, 7, 1.2, 0.8, { depth: 0.2, body: "#5a5070", belly: "#a8a0b8", accent: "#3a3050", pattern: "bars", tail: "round" }, "Lives in the old ruins and keeps them neat."),
    F("deep", "dragonfish", "Velvet Dragonfish", "uncommon", 80, 230, 5, 1.5, 1.2, { depth: 0.16, body: "#2a2040", belly: "#5a4a7a", accent: "#ff6aa8", pattern: "spots", tail: "round", whiskers: true, glow: true }, "Soft as a sofa cushion, sparkly as a party."),
    F("deep", "angler", "Little Angler", "uncommon", 150, 286, 5, 0.9, 0.7, { depth: 0.6, body: "#3a3046", belly: "#6a6078", accent: "#ffe38a", pattern: "plain", tail: "round", whiskers: true, glow: true }, "Carries a lamp everywhere and lends it to anyone."),
    F("deep", "comet", "Comet Tail", "rare", 40, 266, 2.2, 1.1, 1.9, { depth: 0.24, body: "#f0f4ff", belly: "#ffffff", accent: "#8fd8ff", pattern: "stripe", tail: "veil", glow: true }, "Streaks past like a wish you forgot to make."),
    F("deep", "oarfish", "Abyss Oarfish", "rare", 200, 296, 2, 2.2, 0.8, { depth: 0.12, body: "#c8d0e0", belly: "#f0f4ff", accent: "#ff5a4a", pattern: "stripe", tail: "round", glow: true }, "Long enough to reach the bottom and the top at once."),
    F("deep", "grandglow", "Grandmother Glow", "legend", 282, 300, 1, 2.8, 0.5, { depth: 0.45, body: "#2a2a5a", belly: "#6a6aa8", accent: "#fff1b0", pattern: "patches", tail: "veil", whiskers: true, glow: true }, "The light at the very bottom of everything.")
  ];
  // Expanded resident ranges are also used by the Book and map.
  var ranges = {carp:[4,28],loach:[16,60],pike:[22,60],wrasse:[4,64],snapper:[12,120],
    pipefish:[30,120],lanterngold:[4,84],inkloach:[8,180],teacarp:[15,180],
    lanternfish:[6,160],smelt:[10,300],eelpout:[120,300]};
  SPECIES.forEach(function(s){
    s.homeMin=s.min; s.homeMax=s.max;
    if(ranges[s.id]){s.min=ranges[s.id][0];s.max=ranges[s.id][1];}
  });
  var BY_ID = {};
  SPECIES.forEach(function (s) { BY_ID[s.id] = s; });

  // Bonus catches do not enter the core pools, daily picks or completion counts.
  BY_ID.bass = F("lily","bass","Willow Bass","uncommon",2,16,0,1.65,3,
    { depth:.36, body:"#70934b", belly:"#fff0bf", accent:"#203f32", pattern:"stripe", tail:"round" },
    "Follows a darting minnow. The 30 m Line upgrade reinforces your rod.");

  // Optional side spots use their parent water for progression and tank access.
  var SPOTS = {
    inlet:{water:"lily",name:"Reed Inlet",fish:["stickleback","dace"],reward:"minnowpot"},
    reef:{paid:true,water:"kelp",name:"Coral Atoll",fish:["clown","tang","butterfly","goby","hawkfish","parrotfish"],reward:"coralarch"},
    river:{paid:true,water:"lily",name:"River Bend",fish:["trout","sockeye","grayling","sturgeon"],reward:"riverboulder"}
  };
  // One side-spot fish visits each cast. Rarer fish take fewer turns.
  const TURNS={common:3,uncommon:2,rare:1};
  // The spot reward still to give, once every fish there is in the Book.
  function spotReward(save,key){
    const s=SPOTS[key];
    return s && s.reward && !save.decos[s.reward] && s.fish.every(id=>save.guide[id]) ? s.reward : null;
  }
  function spotOpen(save,key,full){
    if(typeof key!=="string" || !Object.hasOwn(SPOTS,key))return false;
    return SPOTS[key].paid ? !!full : guideCount(save,"lily")>=5;
  }
  // A pass names exactly one route. Never use it as a general entitlement.
  const TRIPS={
    kelp:{line:3,tip:"Look for silver schools above the broken mast."},
    lantern:{line:4,tip:"Watch the lotus roots for darting fish."},
    deep:{line:5,tip:"Follow the little lights around the basalt ridge."},
    reef:{line:3,tip:"Look for clownfish near the anemones."},
    river:{line:2,tip:"Watch for sockeye darting past the boulders."}
  };
  const TRIP_CASTS=3;
  function remaining(save,key){
    if(typeof key!=="string" || !Object.hasOwn(TRIPS,key) || !(save.casts>=3))return 0;
    if(save.freeTrip ? save.freeTrip!==key : key==="river")return 0;
    return TRIP_CASTS-(save.tripUses[key]||0);
  }
  function activeTrip(save){
    const key=save.trip;
    if(!remaining(save,key))return null;
    const side=SPOTS[key];
    return save.water===(side?.water||key) && save.spot===(side?key:null) ? key : null;
  }
  function tripGear(save,key){
    if(!key)return save.up;
    return {...save.up,line:Math.max(save.up.line,TRIPS[key].line),
      lantern:Math.max(save.up.lantern,key==="deep"?3:0)};
  }
  function resident(spot,id,name,rarity,min,max,len,speed,depth,body,belly,accent,tail,note){
    BY_ID[id]=F(SPOTS[spot].water,id,name,rarity,min,max,0,len,speed,
      {depth,body,belly,accent,pattern:id,tail},note,{spot});
  }
  resident("inlet","stickleback","Reed Stickleback","common",3,8,.87,1.45,.29,"#548976","#ffb06a","#20383c","fork","Watch for three little spines along the reed fringe.");
  resident("inlet","dace","Fan-tail Dace","uncommon",9,16,1.12,1.9,.28,"#77b9cc","#fffadd","#275582","veil","A silver flick just beyond the inlet reeds.");
  resident("reef","clown","Ocellaris Clownfish","common",3,8,1.1,1.35,.45,"#ff792a","#ffb442","#35223a","round","Look for three white bands looping around the anemone.");
  resident("reef","tang","Pacific Blue Tang","uncommon",9,16,1.32,1.8,.49,"#206fe9","#69b9ff","#14204d","fork","Follow the yellow tail banking past the reef.");
  resident("reef","butterfly","Sunspot Butterflyfish","uncommon",6,14,1.19,1.12,.59,"#ffcd34","#fff9cf","#36213d","round","The spot near the tail looks like an extra eye.");
  resident("reef","goby","Pebble Goby","common",12,18,1,.98,.26,"#c58759","#ffeaca","#643e38","round","Watch for the eyes at the cave mouth.");
  resident("river","sockeye","Sockeye Salmon","uncommon",8,17,1.65,2.05,.31,"#d34442","#f59273","#406249","fork","Wait downstream of the boulder for a dash into the current.");
  resident("river","trout","Speckled Trout","common",4,14,1.2,1.9,.31,"#9c9a4e","#fff0c9","#4a3426","fork","Rests in the calm water behind a boulder, then darts across.");
  resident("river","grayling","Silver Grayling","uncommon",6,20,1.3,1.35,.28,"#8fa9bd","#f3f7ee","#7a4f8c","fork","Look for a tall fin, raised like a sail.");
  resident("river","sturgeon","River Sturgeon","rare",20,38,2.2,.85,.2,"#8b9384","#fbf3dd","#efe3b8","fork","Feels for food along the gravel with four little whiskers.");
  resident("reef","hawkfish","Longnose Hawkfish","uncommon",5,15,1.1,1.05,.27,"#fff3e6","#ffffff","#d8322f","round","Perches on coral, then hops to the next branch.");
  resident("reef","parrotfish","Reef Parrotfish","rare",10,20,1.55,1,.43,"#1fae9f","#8fe3cf","#ee6f9f","round","Nibbles algae from the rock and leaves little puffs of sand.");

  /* Each water's palette drives the renderer until Codex art lands. */
  var WATERS = [
    { id: "lily", name: "Lily Pond", depth: 60, scale: 1, pay: 1, free: true, dark: false,
      look: { sky: ["#ffc785", "#fa9a6b", "#739ed9"], top: "#54a899", mid: "#1f6b78", deep: "#081f33", fog: "#1f6670", surface: "#5fb3a6", weed: "#4f8a46", rock: "#6f7e6a", floor: "#c9a46e" },
      hazards: { log: 3, turtle: 4 },
      local: { name: "Maple", role: "runs the café on the pier", colour: "#e5683f" },
      relics: [
        { id: "teacup", name: "Chipped Teacup", d: 24, note: "From the café on the pier. Goldfish not included." },
        { id: "compass", name: "Rusty Compass", d: 40, note: "Points to the bakery, whichever way you hold it." },
        { id: "duck", name: "Brass Bath Duck", d: 56, note: "Nobody remembers losing it. Everybody wants it." }
      ] },
    { id: "kelp", name: "Kelp Cove", depth: 120, scale: 2, pay: 1.5, free: false, dark: false,
      look: { sky: ["#c9f0e0", "#8fd8c8", "#5aa8d8"], top: "#3fae8c", mid: "#14705e", deep: "#042a2a", fog: "#126a5a", surface: "#4fc0a0", weed: "#3f8a3a", rock: "#7a8a70", floor: "#e0d0a0" },
      hazards: { puffer: 5, current: 3 },
      local: { name: "Captain Brine", role: "sails the Honey Harbour ferry", colour: "#2f7f86" },
      relics: [
        { id: "bell", name: "Ship's Bell", d: 50, note: "Still rings for lunch, if you ask nicely." },
        { id: "bottle", name: "Message in a Bottle", d: 86, note: "It says: 'Wish you were here. The kelp is lovely.'" },
        { id: "spyglass", name: "Captain's Spyglass", d: 112, note: "Makes everything look a little more like treasure." }
      ] },
    { id: "lantern", name: "Lantern Garden", depth: 180, scale: 3, pay: 2.1, free: false, dark: false,
      look: { sky: ["#f2b0a8", "#b87aa8", "#4a4a8a"], top: "#5a8aa0", mid: "#2a4a6a", deep: "#0c1428", fog: "#2a4a66", surface: "#7a9ab8", weed: "#5a7a4a", rock: "#8a8a80", floor: "#a89a80" },
      hazards: { eel: 4, log: 2 },
      local: { name: "Old Juniper", role: "keeps the lantern teahouse", colour: "#b8506a" },
      relics: [
        { id: "frog", name: "Stone Frog", d: 70, note: "Has sat by the garden steps for a hundred rains." },
        { id: "chime", name: "Wind Chime", d: 120, note: "Plays a tune nobody has written down." },
        { id: "jadekey", name: "Jade Key", d: 170, note: "Opens the teahouse's smallest cupboard. Inside: more tea." }
      ] },
    { id: "deep", name: "Midnight Deep", depth: 300, scale: 5, pay: 2.9, free: false, dark: true,
      look: { sky: ["#3a4a8a", "#24285a", "#0c0c24"], top: "#2a3a8a", mid: "#141a4a", deep: "#04040f", fog: "#0e1238", surface: "#3a4aa0", weed: "#3a4a7a", rock: "#4a4a6a", floor: "#5a5070" },
      hazards: { pillar: 4, eel: 3 },
      local: { name: "Professor Pip", role: "runs the harbour aquarium", colour: "#6a4fd0" },
      relics: [
        { id: "helmet", name: "Brass Diving Helmet", d: 120, note: "Someone left a sandwich in it. Long ago." },
        { id: "crown", name: "Sunken Crown", d: 210, note: "Too small for a person. Just right for a fish." },
        { id: "starmap", name: "Star Map", d: 290, note: "A map of the sky, kept at the bottom of the sea." }
      ] }
  ];
  var WATER_BY_ID = {};
  WATERS.forEach(function (w) { WATER_BY_ID[w.id] = w; w.species = SPECIES.filter(function (s) { return s.water === w.id; }).map(function (s) { return s.id; }); });

  /* Orders: six per water, delivered in order. A fish matches if it is the
   * species and at least the size, and has the personality when one is named. */
  function O(sp, extra, pearls, reward) { var o = { sp: sp, pearls: pearls }; for (var k in extra) o[k] = extra[k]; for (k in reward) o[k] = reward[k]; return o; }
  var ORDERS = {
    lily: [
      O("minnow", {}, 60, { deco: "lilypads", text: "Any Pond Minnow for the window jar, please!" }),
      O("perch", { size: 1 }, 90, { deco: "cattails", text: "A Silver Puddle Perch or bigger. The regulars want to meet one." }),
      O("carp", { pers: "sleepy" }, 120, { lure: "shiny", deco: "cannon", text: "A Sleepy Butter Carp. The café tank needs calming down." }),
      O("koi", { size: 2 }, 220, { deco: "footbridge", text: "A Gold Lily Koi. Only the best for the café window." }),
      O("goldie", {}, 260, { deco: "mossylog", text: "Could you find my Teacup Goldfish? Any size. It misses its teacup." }),
      O("pike", { pers: "showoff" }, 340, { lure: "sweet", deco: "pierlamp", text: "A Show-off Reed Pike to impress the bakers." })
    ],
    kelp: [
      O("sprat", {}, 160, { deco: "kelptuft", text: "Kelp Sprats for the ferry! Passengers love a sparkle." }),
      O("wrasse", { size: 1 }, 240, { deco: "seaglass", text: "A Silver Ribbon Wrasse or bigger, to tidy the boat." }),
      O("damsel", { pers: "curious" }, 320, { lure: "heavy", text: "A Curious Tangerine Damsel. It can be first mate." }),
      O("snapper", { size: 2 }, 520, { deco: "starfish", text: "A Gold Copper Snapper. Polished, like my bell." }),
      O("moonwrasse", { pers: "zoomies" }, 640, { deco: "sandcastle", text: "A Moon Wrasse with the zoomies. It can race the ferry." }),
      O("sunfish", {}, 900, { lure: "big", deco: "chest", text: "An Opal Sunfish. I've waited forty years to see one." })
    ],
    lantern: [
      O("blossom", {}, 420, { deco: "stonelantern", text: "Blossom Minnows for the teahouse pond, please." }),
      O("lanterngold", { pers: "shy" }, 620, { deco: "moonbridge", text: "A Shy Lantern Goldfish. It can hide behind the teapot." }),
      O("inkloach", { size: 1 }, 820, { lure: "glow", deco: "fountain", text: "A Silver Ink Loach or bigger. For writing poems." }),
      O("ghostkoi", {}, 1100, { deco: "blossombranch", text: "A Ghost Koi. Our garden hasn't seen one in years." }),
      O("tetra", {}, 1400, { deco: "paperboat", text: "A Raindrop Tetra. Come back on a rainy day." }),
      O("sculpin", {}, 1800, { deco: "kettle", text: "A Stone Sculpin. I'll put it by the steps, next to the frog." })
    ],
    deep: [
      O("hatchet", {}, 700, { deco: "glowcoral", text: "Glass Hatchets for the aquarium's front window!" }),
      O("lanternfish", { size: 1 }, 1000, { deco: "column", text: "A Silver Lanternfish or bigger, to light the gallery." }),
      O("grouper", { pers: "grumpy" }, 1400, { lure: "lucky", deco: "pagoda", text: "A Grumpy Indigo Grouper. For research. And company." }),
      O("angler", {}, 1900, { deco: "crystals", text: "A Little Angler. We need someone to hold the lamp." }),
      O("comet", {}, 2500, { deco: "anglerlamp", text: "A Comet Tail. Quick, before it's gone again!" }),
      O("oarfish", {}, 3200, { deco: "statue", text: "An Abyss Oarfish. We'll need a much longer tank." })
    ]
  };

  /* Tanks and decorations. A tank opens when you've met half its water's
   * fish. Decorations come from orders, relic sets, Guide pages and Daily
   * Spot stamps (`from` says which). */
  var TANKS = [
    { id: "bowl", name: "Round Bowl", size: 5, expanded: 8, spots: 3, water: "lily", free: true },
    { id: "galleon", name: "Pirate Galleon", size: 12, spots: 6, water: "kelp" },
    { id: "zen", name: "Bamboo Zen", size: 10, spots: 5, water: "lantern" },
    { id: "abyss", name: "Neon Abyss", size: 15, spots: 7, water: "deep" },
    { id: "panorama", name: "Panorama", size: 24, spots: 9, water: "kelp", complete: 2 }
  ];
  var TANK_BY_ID = {}; TANKS.forEach(function (t) { TANK_BY_ID[t.id] = t; });

  function D(id, name, set, kind, colour, from) { return { id: id, name: name, set: set, kind: kind, colour: colour, from: from }; }
  var DECOS = [
    D("lilypads", "Lily Pad Cluster", "pond", "pads", "#5f9a3e", "order:lily:0"),
    D("cattails", "Cattail Clump", "pond", "reeds", "#7d9a4a", "order:lily:1"),
    D("footbridge", "Little Footbridge", "pond", "arch", "#b07a4a", "order:lily:3"),
    D("mossylog", "Mossy Log", "pond", "log", "#7a5236", "order:lily:4"),
    D("pierlamp", "Pier Lamp", "pond", "lamp", "#ffe3a0", "order:lily:5"),
    D("minnowpot", "Minnow Pot", "pond", "pot", "#d97846", "spot:inlet"),
    D("riverboulder", "River Boulder", "pond", "rock", "#8d968f", "spot:river"),
    D("kelptuft", "Kelp Tuft", "kelp", "kelp", "#3f8a3a", "order:kelp:0"),
    D("seaglass", "Sea Glass Pile", "kelp", "pile", "#8fd8c8", "order:kelp:1"),
    D("starfish", "Starfish Rock", "kelp", "rock", "#e5683f", "order:kelp:3"),
    D("sandcastle", "Sand Castle", "kelp", "castle", "#e0c890", "order:kelp:4"),
    D("clams", "Clam Bed", "kelp", "pile", "#d8c0e0", "daily:3"),
    D("coralarch", "Coral Arch", "kelp", "arch", "#ee8f7e", "spot:reef"),
    D("chest", "Treasure Chest", "galleon", "chest", "#9c6a3e", "order:kelp:5"),
    D("anchor", "Old Anchor", "galleon", "anchor", "#5a6068", "relics:kelp"),
    D("wheel", "Ship's Wheel", "galleon", "wheel", "#b07a4a", "relics:lily"),
    D("cannon", "Sleepy Cannon", "galleon", "column", "#3a3a40", "order:lily:2"),
    D("bow", "Galleon Bow", "galleon", "arch", "#8a5a34", "daily:7"),
    D("stonelantern", "Stone Lantern", "lantern", "lamp", "#ffcf80", "order:lantern:0"),
    D("moonbridge", "Moon Bridge", "lantern", "arch", "#c8504a", "order:lantern:1"),
    D("blossombranch", "Blossom Branch", "lantern", "branch", "#f4b6c6", "order:lantern:3"),
    D("paperboat", "Paper Boat", "lantern", "boat", "#fff4e0", "order:lantern:4"),
    D("kettle", "Tea Kettle", "lantern", "kettle", "#4a6a5a", "order:lantern:5"),
    D("raked", "Raked Sand Stone", "zen", "rock", "#9a9a90", "relics:lantern"),
    D("fountain", "Bamboo Fountain", "zen", "reeds", "#a8c060", "order:lantern:2"),
    D("bonsai", "Bonsai Rock", "zen", "branch", "#5a8a4a", "daily:14"),
    D("pagoda", "Tiny Pagoda", "zen", "pagoda", "#c8504a", "order:deep:2"),
    D("pebbles", "Zen Pebbles", "zen", "pile", "#e8e4d8", "guide:lily"),
    D("glowcoral", "Glow Coral", "abyss", "coral", "#ff6aa8", "order:deep:0"),
    D("column", "Ruin Column", "abyss", "column", "#8a88a8", "order:deep:1"),
    D("crystals", "Crystal Cluster", "abyss", "crystal", "#8fe0ff", "order:deep:3"),
    D("anglerlamp", "Angler Lamp", "abyss", "lamp", "#ffe38a", "order:deep:4"),
    D("statue", "Sunken Statue", "abyss", "statue", "#7a8aa0", "order:deep:5")
  ];
  var DECO_BY_ID = {}; DECOS.forEach(function (d) { DECO_BY_ID[d.id] = d; });
  function harmonyState(slots) {
    const counts = {};
    let active = null;
    for (const id of slots) {
      const set = DECO_BY_ID[id]?.set;
      if (!set) continue;
      counts[set] = (counts[set] || 0) + 1;
      if (counts[set] === 3 && !active) active = set;
    }
    return {counts, active};
  }
  // Finding all three relics in a water gives its relic decoration.
  var RELIC_DECO = { lily: "wheel", kelp: "anchor", lantern: "raked" };

  /* Finishing a water's ten fish: a bobber and a photo frame. */
  var BOBBERS = [
    { id: "classic", name: "Classic", colours: ["#e5432f", "#fff7ea"] },
    { id: "lily", name: "Lily Pad", colours: ["#f2b630", "#5f9a3e"], water: "lily" },
    { id: "kelp", name: "Sea Glass", colours: ["#3fae8c", "#e8fff6"], water: "kelp" },
    { id: "lantern", name: "Paper Lantern", colours: ["#c8504a", "#ffe3a0"], water: "lantern" },
    { id: "deep", name: "Moonstone", colours: ["#6a4fd0", "#cfe8ff"], water: "deep" }
  ];
  /* Photo frames for tank photos: Cream is free, each water's frame comes
   * with its finished Guide (with the bobber). Drawn in code for now. */
  var FRAMES = [
    { id: "cream", name: "Cream", colours: ["#fff7e8", "#23383d"] },
    { id: "lily", name: "Lily Pad", colours: ["#8fc46a", "#2f5a24"], water: "lily" },
    { id: "kelp", name: "Driftwood", colours: ["#b98a5a", "#fff2dc"], water: "kelp" },
    { id: "lantern", name: "Paper Lantern", colours: ["#b8433e", "#ffe3a0"], water: "lantern" },
    { id: "deep", name: "Starlight", colours: ["#1c1a48", "#cfe8ff"], water: "deep" }
  ];
  var FRAME_BY_ID = {}; FRAMES.forEach(function (f) { FRAME_BY_ID[f.id] = f; });
  var DAILY_REWARDS = { 3: "clams", 7: "bow", 14: "bonsai" };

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
  function slots(up, lure) { return UPGRADES.hook.levels[(up && up.hook) || 0] - (lure === "heavy" ? 1 : 0); }
  function lanternRadius(up, lure) { return UPGRADES.lantern.levels[(up && up.lantern) || 0] * (lure === "glow" ? 1.6 : 1); }
  function upgradeCost(up, key) {
    var lv = (up && up[key]) || 0, c = UPGRADES[key].cost;
    return lv < c.length ? c[lv] : null;
  }
  // Whether buying the next level needs the Full Game.
  function upgradeNeedsFull(up, key) {
    var U = UPGRADES[key], lv = (up && up[key]) || 0;
    return U.fullFrom != null && lv + 1 >= U.fullFrom;
  }
  /* Engine reach in a water for a line: display metres / scale, capped. */
  function reach(water, up) { var w = typeof water === "string" ? WATER_BY_ID[water] : water; return Math.min(SLICE, lineDepth(up) / w.scale); }

  function fishValue(f) {
    if(!Object.hasOwn(BY_ID,f.sp))return 0;
    var sp = BY_ID[f.sp], size = SIZES[f.size];
    return Math.round(RARITY_PAY[sp.rarity] * WATER_BY_ID[sp.water].pay * size.pay * (f.rare ? 3 : 1));
  }
  function matchesOrder(order, f) {
    if (!order || f.sp !== order.sp) return false;
    if (order.size && f.size < order.size) return false;
    if (order.pers && PERSONALITIES[f.pers].id !== order.pers) return false;
    return true;
  }
  function orderOf(water, index) { var list = ORDERS[water]; return list && index < list.length ? list[index] : null; }

  /* The Daily Spot: one water, weather and target fish per local day, the
   * same for everyone. dayKey is the player's local YYYY-MM-DD. */
  function stampDaily(save,g,ds){
    if(save.daily.last===ds.day || ds.water!==g.water.id ||
       (!g.water.dark && ds.weather!==g.weather) || !g.caught.some(f=>f.sp===ds.sp))return false;
    save.daily.last=ds.day;save.daily.stamps++;
    return true;
  }
  function dailyFor(dayKey,full){
    if(full)return dailySpot(dayKey);
    const rng=mulberry32(hashSeed("lily-daily:"+dayKey));
    const weather=WEATHER[Math.floor(rng()*3)].id;
    const pool=WATER_BY_ID.lily.species.filter(id=>{
      const s=BY_ID[id];
      return s.min<=10 && !["legend","rare"].includes(s.rarity) && (!s.only||s.only===weather);
    });
    return {day:dayKey,water:"lily",weather,sp:pool[Math.floor(rng()*pool.length)]};
  }
  function dailySpot(dayKey) {
    var rng = mulberry32(hashSeed("daily:" + dayKey));
    var water = WATERS[Math.floor(rng() * WATERS.length)];
    var weather = water.dark ? "clear" : WEATHER[Math.floor(rng() * 3)].id;
    var pool = water.species.map(function (id) { return BY_ID[id]; }).filter(function (s) {
      return s.rarity !== "legend" && s.rarity !== "rare" && (!s.only || s.only === weather) && s.min <= water.depth * 0.6;
    });
    var sp = pool[Math.floor(rng() * pool.length)];
    return { day: dayKey, water: water.id, weather: weather, sp: sp.id };
  }

  // Species that can bite in this water and weather.
  function poolFor(water, weather) {
    return water.species.map(function (id) { return BY_ID[id]; }).filter(function (s) { return !s.only || s.only === weather; });
  }

  // A fish living in the slice. Fish exist below the line's reach too, so the
  // player sees what the next Line upgrade opens.
  function makeFish(g, rng, id, sp, d) {
    var sizeW = g.lure === "big" ? function (s) { return s.w * (s.id === "gold" ? 2.5 : s.id === "crown" ? 3 : 1); } : function (s) { return s.w; };
    var size = SIZES.indexOf(pick(rng, SIZES, sizeW));
    var pers = g.lure === "sweet"
      ? PERSONALITIES.indexOf(pick(rng, PERSONALITIES, function (p) { return p.id === "sleepy" ? 5 : 1; }))
      : Math.floor(rng() * PERSONALITIES.length);
    var len = sp.len * SIZES[size].scale * (0.92 + rng() * 0.16);
    return {
      id: id, sp: sp.id, d: d, x: (rng() * 2 - 1) * (HALF - 0.3), dir: rng() < 0.5 ? -1 : 1,
      speed: sp.speed * PERSONALITIES[pers].speed * (0.75 + rng() * 0.5),
      len: len, h: len * sp.look.depth, size: size, pers: pers, finish: rng(),
      glow: !!sp.look.glow, caught: false, snag: false, wob: rng() * 6.28
    };
  }

  var FINISHES = ["Common","Uncommon","Rare","Unique","Legendary","Mythical"];
  function finishFor(roll,chance) {
    // The old rare interval and RNG stream remain exactly intact.
    var m=Math.round(chance*25);
    if(roll>=chance)return roll<(2500+400*m)/10000?1:0;
    if(roll<2*m/10000)return 5;
    if(roll<15*m/10000)return 4;
    return roll<75*m/10000?3:2;
  }
  // Visitors enter from either bank on the way back.
  function spaceSchool(g, seed, scatter) {
    var rng = mulberry32(hashSeed("arrival:" + seed)), groups = {}, extras = [];
    var short = g.limit < 10;
    g.fish.forEach(function(f) {
      var sp = BY_ID[f.sp];
      var key = Math.floor(f.d / 2.25);
      var rank = (sp.rarity === "legend" ? 20 : sp.rarity === "rare" ? 10 : sp.only ? 4 : 0)
        + (f.rare ? 3 : 0) + (f.d <= g.limit ? 2 : 0) + rng();
      if (short && f.id >= g.fish.length-3 && f.d<=g.limit) key = -1-f.id;
      if (!groups[key] || groups[key].rank < rank) {
        if (groups[key]) extras.push(groups[key].f);
        groups[key]={f:f,rank:rank};
      } else extras.push(f);
    });
    var early = Object.values(groups).map(function(a){return a.f;})
      .sort(function(a,b){return a.d-b.d;});
    early.forEach(function(f,i){
      if(i<4){
        // Keep the entry corridor open, even on a perfect cast.
        if(Math.abs(f.x-g.hook.x)<1.15 && Math.abs(f.d-g.start)<2.6)
          f.x=g.hook.x+(f.x<g.hook.x?-1.7:1.7);
        f.x=clamp(f.x,-4.3,4.3);
      } else if(f.d<g.start+13){
        f.arrival=.36+Math.floor((i-4)/2)*.75+rng()*.32;
      }
    });
    // One existing shallow resident can investigate an empty first return.
    // It still swims to the hook and uses the normal collision test.
    if(g.firstVisit && early.length)early[0].greeter=true;
    var byDepth=extras.sort(function(a,b){return b.d-a.d;});
    var lastVisitor=Infinity;
    byDepth.forEach(function(f){
      f.arrival=Infinity;
      var sp=BY_ID[f.sp],lead=7+rng()*3.5;
      // Reserves are candidates, not active swimmers. Leave a gap on the
      // return too, unless it would cost a rare or weather-only encounter.
      if(lastVisitor-f.d>5.6 || f.rare || sp.only || sp.rarity==="legend" || sp.rarity==="rare"){
        f.lead=lead;
        lastVisitor=f.d;
      }
    });
    if(scatter){
      var pocket={x:rng()<.5?-1.9:1.9,d:Math.max(.65,g.limit*.32)};
      g.scatter=pocket;
      var candidates=byDepth.filter(function(f){return f.d<=g.limit;});
      candidates.sort(function(a,b){return Math.abs(a.d-pocket.d)-Math.abs(b.d-pocket.d);});
      candidates.filter(function(f){return !!f.lead;}).slice(0,2).forEach(function(f){f.curious=true;});
    }
  }

  function arrive(g,f,dt){
    if(f.arrival===Infinity && f.lead && g.phase==="reel" && f.d<=g.hook.d && g.hook.d-f.d<f.lead){
      f.arrival=g.t;
    }
    if(g.t<f.arrival)return;
    if(!f.entered){
      f.entered=true;
      f.x=(f.curious?Math.sign(g.scatter.x):Math.sign(f.x)||1)*(HALF+f.len*.55);
      f.px=f.x; f.dir=f.x>0?-1:1;
    }

    if(Math.abs(f.x)>HALF-.5*f.len){
      f.x+=f.dir*dt*3.9;
      return;
    }
    f.arrival=null;
    f.ready=g.t+.6;
  }

  var FINDS={
    bottle:{name:"Sealed bottle",value:3},
    boot:{name:"Muddy boot",value:4,text:"One left boot. The right one has left. Sent to lost property."},
    net:{name:"Lost net",value:6,text:"The crew lifted the net. There’s room for the whole shoal again."},
    rings:{name:"Plastic rings",value:5,text:"Those loops can catch a flipper. The crew took them ashore."}
  };
  var LETTERS={
    brine:"Captain Brine · To whoever finds this, please tell me where I tied up my boat.",
    reach:"Tansy · A longer line reaches deeper fish. A bigger hook brings more friends home.",
    pip:"Pip · Every fish gets a page in the Book, even the ones you release.",
    history:"Captain Brine · Our first lighthouse was a lantern on a very tall sandwich.",
    rig:"Tansy · Shiny triples the odds of Rare or higher. It won’t summon a particular species.",
    bowl:"Pip · Try three decorations from one set in your tank. Then watch the water."
  };
  function planFind(g,o) {
    var s=o.cleanup;
    if(!s || o.casts<3 || s.wait || o.tutorial || g.sighting || g.relic && g.relic.d<=g.limit)return;
    // Independent of the cast timestamp. Reopening cannot reroll a better item.
    var rng=mulberry32(hashSeed("shore:"+s.seed+":"+o.casts+":"+g.water.id));
    if(rng()>=(g.water.dark?.06:.12))return;
    var last=s.history[g.water.id]||[];
    var kinds=g.water.id==="kelp"?["bottle","boot","net","rings"]:["bottle","boot","rings"];
    var options=kinds.filter(function(k){return !last.includes(k);});
    var id=options[Math.floor(rng()*options.length)]||"bottle";
    var x=(rng()<.5?-1:1)*(1.85+rng()*1.4);
    var d=Math.min(g.limit-.85,1.5+rng()*Math.min(13,g.limit*.62));
    for(var j=0;j<5;j++){
      var blocked=g.hazards.concat(g.bubbles).some(function(h){
        return Math.abs(h.d-d)<1.15 && (h.x==null || Math.abs(h.x-x)<1.2+(h.len||0)*.5);
      });
      if(!blocked)break;
      x=-x;d=1.15+rng()*(g.limit-2);
    }
    if(blocked)return;
    g.find={id:id,x:x,d:d,got:false};
    if(id==="bottle"){
      var letters=Object.keys(LETTERS).filter(function(k){return !s.letters.includes(k);});
      if(!letters.length)letters=Object.keys(LETTERS).filter(function(k){return k!==s.last;});
      g.find.letter=letters[Math.floor(rng()*letters.length)];
    }
  }
  function bankFind(save,g){
    if(g.banked || g.phase!=="done")return 0;
    g.banked=true;
    var s=save.cleanup,f=g.find;
    if(!f){s.wait=Math.max(0,s.wait-1);return 0;}
    s.wait=2;
    var key=g.water.id;
    s.history[key]=(s.history[key]||[]).concat(f.id).slice(-2);
    if(!f.got)return 0;
    s.count++;
    if(f.letter){
      s.last=f.letter;
      if(!s.letters.includes(f.letter))s.letters.push(f.letter);
    }
    return FINDS[f.id].value;
  }

  function createCast(o) {
    o = o || {};
    var water = WATER_BY_ID[o.water] || WATERS[0];
    var weather = water.dark ? "clear" : (o.weather || "clear");
    var lure = LURE_BY_ID[o.lure] ? o.lure : "plain";
    var rng = mulberry32(hashSeed(o.seed == null ? 1 : o.seed));
    var up = o.upgrades || { line: 0, hook: 0, lantern: 0 };
    var found = o.relics || {};
    var B = BALANCE, scale = water.scale;
    var g = {
      v: RULES_VERSION, water: water, weather: weather, lure: lure, scale: scale, up: up, rng: rng, t: 0, phase: "drop",
      limit: reach(water, up), slots: slots(up, lure), hook: { x: 0, d: 0, vx: 0, vd: 0 },
      dark: water.dark || weather === "night", vision: lanternRadius(up, lure),
      dropSpeed: (B.drop + B.dropPerHook * (up.hook || 0)) * (lure === "heavy" ? 1.4 : 1),
      rareChance: B.rareColour * (lure === "shiny" ? 3 : 1) * (weather === "rain" ? B.rainRare : 1),
      slowT: 0, stunT: 0, fish: [], hazards: [], bubbles: [], relic: null,
      caught: [], lost: [], pearls: 0, events: [], deepest: 0, tick: 0
    };
    // Power: 0..1 from the cast meter. Perfect casts land deeper.
    var power = clamp(o.power == null ? 0.7 : o.power, 0, 1);
    g.perfect = power >= 0.88 && power <= 0.97;
    g.hook.d = Math.min(Math.max(0,g.limit - 4), 1 + power * B.headStart + (g.perfect ? B.perfectBonus : 0));
    g.hook.x = clamp(o.x || 0, -HALF, HALF);
    g.start = g.hook.d;

    var pool = poolFor(water, weather);
    var density = B.density * (lure === "big" ? 0.85 : 1);
    var id = 0;
    for (var d = 2.5; d < SLICE - 0.8; d += 1 / density * (0.6 + rng() * 0.8)) {
      var dm = d * scale;
      var here = pool.filter(function (s) { return dm >= s.homeMin && dm <= s.homeMax; });
      if (!here.length) continue;
      var sp = pick(rng, here, function (s) { return s.w; });
      var lead = makeFish(g, rng, id++, sp, d);
      g.fish.push(lead);
      if (sp.school && rng() < 0.6) {
        for (var k = 0; k < 2; k++) {
          var m = makeFish(g, rng, id++, sp, d + (rng() - 0.5) * 0.8);
          m.x = clamp(lead.x + (k ? 0.9 : -0.9) + (rng() - 0.5) * 0.4, -HALF, HALF);
          m.dir = lead.dir; m.speed = lead.speed;
          g.fish.push(m);
        }
      }
    }
    // Roll the original pools first so extending habitats cannot dilute a
    // legend, alter colour odds, or consume the physics/hazard RNG stream.
    var mix = mulberry32(hashSeed("shoal:" + (o.seed == null ? 1 : o.seed)));
    var recent = [], ordinary = pool.filter(function(s){ return s.rarity === "common" || s.rarity === "uncommon"; });
    g.fish.forEach(function(f){
      var original = BY_ID[f.sp], metres = f.d * scale;
      if (original.rarity === "legend") return;
      var last = recent[recent.length-1];
      var repeated = recent.indexOf(f.sp) >= 0;
      // Keep the occasional pair. Break up long strings of the same fish.
      if (repeated && (last === f.sp || original.school) && mix() < (original.school ? .72 : .83)) {
        var choices = ordinary.filter(function(s){return s.id !== f.sp && metres >= s.min && metres <= s.max;});
        if (choices.length) {
          var next = pick(mix,choices,function(s){return s.w * (recent.includes(s.id) ? .2 : 1);});
          f.sp=next.id; f.len*=next.len/original.len; f.h=f.len*next.look.depth;
          f.speed*=next.speed/original.speed; f.glow=!!next.look.glow;
        }
      }
      recent.push(f.sp);
      if(recent.length>3)recent.shift();
    });
    // In compressed waters give a short line a small, reachable nursery.
    if(g.limit < 10){
      var nursery = ordinary.filter(function(s){return s.min<=g.limit*scale && s.max>=g.limit*scale;});
      var count = Math.min(nursery.length,3);
      for(var j=0;j<count;j++){
        var young=nursery.splice(Math.floor(mix()*nursery.length),1)[0];
        var depth=Math.max(young.min/scale,g.limit*(.38+j*.26));
        var juvenile=makeFish(g,mix,id++,young,depth);
        juvenile.x=(j-1)*1.4; juvenile.dir=j===0?1:-1;
        if(g.limit<=6){
          juvenile.x=[-1.6,1.4,-.55][j];
          juvenile.dir=j===1?-1:1;
          juvenile.speed*=.34;
        }
        g.fish.push(juvenile);
      }
    }
    // A visual encounter uses its own stream and never enters g.fish.
    var wildlife = mulberry32(hashSeed("wildlife:"+(o.seed == null ? 1 : o.seed)));
    if(wildlife()<.125){
      var options = {lily:["newt"],kelp:["squid","squid","squid","maris"],lantern:["shrimp"],deep:["squid","dangler","blobfish"]};
      var kinds = options[water.id];
      var kind = kinds[Math.floor(wildlife()*kinds.length)];
      if(water.id==="kelp" && kind==="squid"){
        var pass=mulberry32(hashSeed("passage:"+o.seed))();
        if(pass<.4)kind=pass<.2?"pup":"hammerhead";
      }
      var at = g.limit*(.65+.26*wildlife());
      if(kind==="dangler"||kind==="blobfish"){
        if(g.limit<32)kind="squid";
        else at=Math.max(31,at);
      }
      g.sighting={kind:kind,depth:at,side:wildlife()<.5?-1:1};
    }
    var H = water.hazards, i, n;
    // A separate shuffle preserves the original school and later hazard rolls.
    var river=o.spot==="river" && water.id==="lily";
    var wood=mulberry32(hashSeed("drift:"+o.seed)),profiles=[0,1,2,3];
    var lengthOffset=Math.floor(wood()*3),flow=river?1:wood()<.5?-1:1;
    for (i = 0, n = H.log || 0; i < n; i++) {
      var ld = 4 + i * (21 / n) + rng() * 4;
      var x=(rng()*2-1)*3.4, width=1.95+.65*((i+lengthOffset)%3)+rng()*.42;
      var profile=profiles.splice(Math.floor(wood()*profiles.length),1)[0];
      // Leave room for steering past either end, even at maximum excursion.
      var bound=HALF-width*.5-HOOK_R-.58;
      var origin=clamp(x,-bound,bound);
      var travel=Math.min(river?3.3:2.6,bound-flow*origin);
      g.hazards.push({kind:"log",d:ld,x:origin,w:width,h:.5,profile,
        origin,dx:flow*travel,rate:o.calm || o.tutorial || o.casts===0 ? 0 : (river?.18:.13)+wood()*.035});
    }
    if(river){
      // A mild downstream seam between the first and second log.
      g.hazards.push({kind:"current",dir:1,d:(g.hazards[0].d+g.hazards[1].d)/2,h:1.25,push:.95});
    }
    for (i = 0, n = H.pillar || 0; i < n; i++) {
      g.hazards.push({ kind: "pillar", d: 8 + i * (46 / n) + rng() * 6, x: (rng() * 2 - 1) * 3.6, w: 1.1 + rng() * 0.5, h: 1.6 + rng() * 0.8 });
    }
    for (i = 0, n = H.turtle || 0; i < n; i++) {
      g.hazards.push({ kind: "turtle", d: 10 + i * 11 + rng() * 6, x: (rng() * 2 - 1) * 4, r: 0.75, dir: rng() < 0.5 ? -1 : 1, speed: 0.6 + rng() * 0.5, hitT: 0 });
    }
    for (i = 0, n = H.puffer || 0; i < n; i++) {
      g.hazards.push({ kind: "puffer", d: 7 + i * (48 / n) + rng() * 5, x: (rng() * 2 - 1) * 4, r: 0.55, dir: rng() < 0.5 ? -1 : 1, speed: 0.4 + rng() * 0.4, hitT: 0 });
    }
    for (i = 0, n = H.current || 0; i < n; i++) {
      g.hazards.push({ kind: "current", d: 12 + i * (40 / n) + rng() * 6, h: 2.2 + rng() * 1.2, dir: rng() < 0.5 ? -1 : 1 });
    }
    for (i = 0, n = H.eel || 0; i < n; i++) {
      g.hazards.push({ kind: "eel", d: 9 + i * (46 / n) + rng() * 6, x: (rng() * 2 - 1) * 4, len: 2.4, dir: rng() < 0.5 ? -1 : 1, speed: 1.6 + rng() * 0.8, hitT: 0 });
    }
    var nb = lure === "lucky" ? 24 : 14;
    for (i = 0; i < nb; i++) g.bubbles.push({ d: 3 + rng() * (SLICE - 6), x: (rng() * 2 - 1) * (HALF - 0.4), got: false });
    // One unfound relic waits at its depth on most casts.
    var missing = water.relics.filter(function (r) { return !found[r.id]; });
    if (missing.length && rng() < (lure === "lucky" ? 0.9 : B.relicChance)) {
      var rel = missing[Math.floor(rng() * missing.length)];
      g.relic = { id: rel.id, d: rel.d / scale + (rng() - 0.5) * 2, x: (rng() * 2 - 1) * 4, got: false };
    }
    g.firstVisit=o.casts===0 && water.free;
    planFind(g,o);
    // After variety substitutions and nursery additions, before ranking.
    for(var swimmer of g.fish){
      swimmer.finish=finishFor(swimmer.finish,g.rareChance);
      swimmer.rare=swimmer.finish>=2;
    }
    spaceSchool(g, o.seed == null ? 1 : o.seed, o.scatter);
    sideSpot(g,o,id);
    if(!g.bank)planRun(g,o,id);
    planTactic(g,o);
    // Cleaner shrimp are scenery with their own roll. A request always finds one.
    if(g.spot==="reef" && !g.tactic && (o.request || !g.sighting)){
      var station=mulberry32(hashSeed("station:"+o.seed));
      if(o.request || station()<.18)g.sighting={kind:"cleaner",depth:g.limit*(.5+.3*station()),side:station()<.5?-1:1};
    }
    return g;
  }

  function sideSpot(g,o,id){
    var spot=SPOTS[o.spot];
    if(!spot || spot.water!==g.water.id)return;
    var rng=mulberry32(hashSeed("bank:"+o.seed)),near=spot.fish.map(id=>BY_ID[id]).filter(s=>s.min<g.limit*g.scale),
      s=pick(rng,near,f=>spot.paid?TURNS[f.rarity]:1),key=s.id;
    g.spot=o.spot;
    var d=(s.min+(Math.min(g.limit*g.scale,s.max)-s.min)*(.2+.6*rng()))/g.scale;
    if(d>g.limit)return;
    var f=makeFish(g,rng,id,s,d);
    f.finish=finishFor(f.finish,g.rareChance);
    f.rare=f.finish>=2;
    f.x=rng()<.5?-3:3;
    f.dir=-Math.sign(f.x);
    f.home=f.x;
    f.ready=.48;
    g.fish.push(f);
    g.bank={id:key,x:f.home,d};
  }

  function planTactic(g,o){
    if(!(o.casts>=10) || o.tutorial || o.request || g.run || g.sighting || g.find ||
       g.relic && g.relic.d<=g.limit)return;
    if(g.bank){
      // One optional retreat on the reef. Reuse the existing goby and its home.
      if(g.bank.id!=="goby" || (o.protectedFish||[]).includes("goby"))return;
      var goby=g.fish[g.fish.length-1];
      if(goby.rare || g.limit-goby.d<reelSpeed(g)*1.3 ||
        g.hazards.some(z=>Math.abs(z.d-goby.d)<1.1))return;
      g.tactic={id:goby.id,kind:"cave",x:goby.home,side:Math.sign(goby.home),
        d:goby.d,len:goby.len,calm:!!o.calm};
      return;
    }
    if(g.water.id!=="lily")return;
    var rng=mulberry32(hashSeed("shelter:"+o.seed));
    if(rng()>=.15)return;
    var choices=g.fish.filter(function(f){
      return (f.sp==="loach" || f.sp==="perch") && !f.rare && !(o.protectedFish||[]).includes(f.sp)
        && f.arrival==null && f.d<g.limit-1 && f.d>g.start+.3
        && !g.hazards.some(function(z){return Math.abs(z.d-f.d)<1.1;});
    });
    if(!choices.length)return;
    var f=choices[Math.floor(choices.length*rng())];
    var hide=f.d<g.limit-reelSpeed(g)*1.3 && (f.sp==="loach" || f.pers!==PERS_BY_ID.shy || rng()<.5);
    if(!hide && (f.sp!=="perch" || f.pers!==PERS_BY_ID.shy))return;
    g.tactic={id:f.id,kind:hide?(f.sp==="loach"?"sand":"grass"):"feint",calm:!!o.calm};
    if(hide){
      // Pick a fixed bank before the camera arrives. Skip if the swimmer
      // veers away from that lane rather than chasing it with the scenery.
      var projected=f.x+f.dir*f.speed*(f.d+1.2-g.start)/g.dropSpeed;
      var side=projected<0?-1:1;
      Object.assign(g.tactic,{x:side*clamp(Math.abs(projected),2.4,3.85),side,d:f.d,len:f.len});
    }
  }

  // The departing hook has already passed the fish before it can shelter.
  function tacticStep(g,f,dt){
    var a=g.tactic;
    if(!a || a.id!==f.id || a.done)return false;
    var feint=a.kind==="feint",gap=g.hook.d-f.d;
    if(a.at==null){
      if(g.phase!=="drop"){a.done=true;return false;}
      if(feint){
        if(gap< -2.4 || Math.abs(g.hook.x-f.x)>3)return false;
        if(gap>0 || Math.abs(f.x)>3.7){a.done=true;return false;}
      }else{
        if(gap<1.2 || (a.kind==="cave" && (g.t<.5 || gap>6)))return false;
        if(Math.abs(f.x-a.x)>Math.min(.75,f.len))return false;
        if((g.limit-g.hook.d)/g.dropSpeed+(g.limit-f.d)/reelSpeed(g)<2.4)return false;
        a.from=f.x;
        f.dir=-a.side;
        a.bait=!!g.scatter && Math.hypot(g.scatter.x-f.x,g.scatter.d-f.d)<3.5;
        g.events.push({type:"peek",kind:a.kind,bait:a.bait,t:g.t});
      }
      a.at=g.t;
    }
    var t=g.t-a.at;
    f.wob+=dt*(a.calm?2:7);
    if(feint){
      if(t>=.25 && !a.turned){f.dir*=-1;a.turned=true;}
      var pace=t<.25?.35:t<.7&&!a.calm?1.3:1;
      f.x+=f.dir*Math.min(BALANCE.side*.9,f.speed*pace)*dt;
      if(t>=1.15 || Math.abs(f.x)>4.6)a.done=true;
    }else{
      if(g.phase==="reel" && gap<reelSpeed(g)*1.5){
        a.leave=true;
        if(gap<reelSpeed(g)*1.2)a.mask=0;
      }
      if(t>(a.bait?.4:.92))a.leave=true;
      f.x=a.from+(a.x-a.from)*Math.min(1,t/.22);
      a.mask=clamp((a.mask||0)+(a.leave?-1:1)*dt/.22,0,1);
      if(a.leave && !a.mask){
        a.done=true;f.glance=g.t;
        // Restart the home loop at the lip without snapping to its old phase.
        if(a.kind==="cave"){
          f.departed=g.t;
          // An early reel can interrupt the retreat halfway to the lip.
          f.exitOffset=f.x-f.home;
        }
      }
    }
    return true;
  }

  // Reserve the meshes before flight, but only enter from the bank on ascent.
  // This stream never rerolls a resident, cleanup item, relic or visitor.
  function planRun(g,o,id) {
    if(!(o.casts>=5) || o.tutorial || g.sighting || (g.relic && g.relic.d<=g.limit))return;
    var roll=mulberry32(hashSeed("rush:"+o.seed)), water=g.water.id;
    if(roll()>=.18)return;
    var chase=water==="lily" && roll()<.55;
    var run=g.run={chase,dir:roll()<.5?-1:1,kind:water==="deep" && roll()<.5?"eel":"fish"};
    if(run.kind==="eel")return;
    var prey={lily:"minnow",kelp:"sprat",lantern:"blossom",deep:"hatchet"}[water];
    for(var key of chase?[prey,"bass"]:[prey]){
      var f=makeFish(g,roll,++id,BY_ID[key],0);
      f.finish=finishFor(f.finish,g.rareChance);
      f.rare=f.finish>=2;
      f.arrival=Infinity; f.lead=1; f.runner=true;
      f.dir=run.dir; f.speed=6; f.x=-run.dir*(HALF+1+(key==="bass"?2.35:0));
      g.fish.push(f);
    }
  }

  function moveRunner(g,f,dt,slow){
    var run=g.run;
    if(!run.started || f.gone)return;
    if(!f.entered){
      f.d=f.pd=run.depth;
      f.entered=true;
    }
    f.x+=f.dir*f.speed*dt*slow;
    f.wob+=dt*10;
    if(f.x*f.dir>HALF+1){f.gone=true;f.entered=false;f.arrival=Infinity;}
    else if(Math.abs(f.x)<=HALF+.2)f.arrival=null;
  }

  // In the dark only fish inside the lantern, or that glow, can be seen.
  function visible(g, f) {
    if(f.arrival!=null && !f.entered)return false;
    if (!g.dark || f.glow) return true;
    var dx = f.x - g.hook.x, dd = f.d - g.hook.d;
    return dx * dx + dd * dd < g.vision * g.vision;
  }

  // Allow a full steering sweep even when 18 displayed metres span only 3.6 units.
  function reelSpeed(g) { return BALANCE.reel * Math.min(1,g.limit/11); }
  function hitsFish(g, f) {
    if(g.tactic && g.tactic.id===f.id && g.tactic.mask>.5)return false;
    var dx = f.x - g.hook.x, dd = f.d - g.hook.d, k = g.phase === "drop" ? BALANCE.dropHit : 1;
    var a = f.len * 0.5 * k + HOOK_R, b = f.h * 0.5 * k + HOOK_R;
    return (dx * dx) / (a * a) + (dd * dd) / (b * b) < 1;
  }

  function moveFish(g, f, dt, slow) {
    if(tacticStep(g,f,dt))return;
    if(f.home!=null){
      var sign=Math.sign(f.home),span={clown:1.2,goby:.65,sockeye:5.5,tang:5.9,stickleback:1.5,trout:5,grayling:5.2,sturgeon:5.8,hawkfish:3.2,parrotfish:5}[f.sp]||4;
      var u=(g.t-(f.departed||0))*f.speed/span;
      var progress=(1-Math.cos(u*2))*.5;
      if(f.sp==="sockeye")progress=Math.pow(progress,3);
      if(f.sp==="trout")progress=Math.pow(progress,4);
      // Rest on each perch, then move on.
      var stops={hawkfish:4,parrotfish:3}[f.sp];
      if(stops){
        var leg=Math.min(progress*stops,stops-.0001),part=clamp((leg%1-.3)/.7,0,1);
        progress=(Math.floor(leg)+part*part*(3-2*part))/stops;
      }
      var next=f.home-sign*span*progress;
      if(f.exitOffset)next+=f.exitOffset*Math.max(0,1-(g.t-f.departed)/.3);
      if(Math.abs(next-f.x)>.00001)f.dir=Math.sign(next-f.x);
      f.x=next;f.wob+=dt*(3+f.speed);
      return;
    }
    if(f.runner){moveRunner(g,f,dt,slow);return;}
    if(f.arrival!=null){arrive(g,f,dt);return;}
    if(f.greeter && !g.caught.length && g.phase==="reel" && g.hook.d>f.d){
      var target=g.hook.x-f.x;
      f.dir=target<0?-1:1;
      f.x+=clamp(target,-3.2*dt,3.2*dt);
      f.wob+=dt*4;
      return;
    }
    if(f.curious && g.phase==="reel" && Math.abs(f.x-g.scatter.x)>.24){
      if(!f.approached)f.approached=g.t;
      if(g.t-f.approached>1.85){f.curious=false;f.dir=f.x<0?-1:1;return;}
      f.dir=f.x<g.scatter.x?1:-1;
      f.x+=f.dir*dt*3;
      f.wob+=dt*4;
      return;
    }
    var p = PERSONALITIES[f.pers], dx = g.hook.x - f.x, near = Math.abs(f.d - g.hook.d) < 1.6 && Math.abs(dx) < 2.6;
    var flee=p.flee && near && !(g.tactic && g.tactic.id===f.id && g.tactic.turned);
    if (flee && g.phase !== "done") f.dir = dx > 0 ? -1 : 1;
    if (p.follow && near && g.phase === "reel" && Math.abs(dx) > 0.4) f.dir = dx > 0 ? 1 : -1;
    f.x += f.dir * f.speed * dt * (flee ? 1.8 : 1);
    var lim = HALF + 0.2 - f.len * 0.5;
    if (f.x > lim) { f.x = lim; f.dir = -1; } else if (f.x < -lim) { f.x = -lim; f.dir = 1; }
    f.wob += dt * (2 + f.speed);
  }

  function catchFish(g, f, snag) {
    f.caught = true; f.snag = !!snag;
    g.caught.push(f);
    g.events.push({ t: g.t, type: snag ? "snag" : "catch", id: f.id, sp: f.sp, rare: f.rare, finish:f.finish, size: f.size });
  }

  // input: { x: target hook x in metres }   (null = hold position)
  function step(g, input) {
    if (g.phase === "done") return g;
    var dt = STEP, B = BALANCE, h = g.hook;
    g.t += dt; g.tick++;
    var tx = input && input.x != null ? clamp(input.x, -HALF, HALF) : h.x;
    var want = g.stunT > 0 ? h.vx : clamp((tx - h.x) * 9, -B.side, B.side);
    h.vx += clamp(want - h.vx, -B.sideAccel * dt, B.sideAccel * dt);
    var drift = 0, i, z;
    for (i = 0; i < g.hazards.length; i++) {
      z = g.hazards[i];
      if (z.kind === "current" && Math.abs(h.d - z.d) < z.h * 0.5) drift = z.dir * (z.push??B.currentPush);
    }
    h.x = clamp(h.x + (h.vx + drift) * dt, -HALF, HALF);
    var slow = g.slowT > 0 ? B.turtleSlow : 1;
    g.slowT = Math.max(0, g.slowT - dt);
    g.stunT = Math.max(0, g.stunT - dt);

    var run=g.run;
    if(run && !g.find && !run.started && g.phase==="reel" && h.d>=reelSpeed(g)*1.55 &&
       h.d<=Math.min(g.limit,14/g.scale+reelSpeed(g)*1.28) && g.caught.length<g.slots){
      run.started=true;run.at=g.t;
      run.depth=h.d-reelSpeed(g)*1.28;
      g.events.push({type:"rush",chase:run.chase,kind:run.kind,t:g.t});
    }
    var f;
    for (i = 0; i < g.fish.length; i++) { f = g.fish[i]; if (!f.caught) moveFish(g, f, dt, slow); }
    for (i = 0; i < g.hazards.length; i++) {
      z = g.hazards[i];
      if(z.kind==="log" && z.rate){
        z.x=z.origin+z.dx*(1-Math.exp(-z.rate*g.t));
      }
      if (z.kind === "turtle" || z.kind === "puffer" || z.kind === "eel") {
        z.x += z.dir * z.speed * dt;
        var lim = HALF - (z.kind === "eel" ? 0.2 : 0.6);
        if (Math.abs(z.x) > lim) { z.x = clamp(z.x, -lim, lim); z.dir = -z.dir; }
        z.hitT = Math.max(0, z.hitT - dt);
      }
    }

    if (h.vd) { h.d += h.vd * dt; h.vd *= Math.pow(0.02, dt); if (Math.abs(h.vd) < 0.2) h.vd = 0; if (h.d < 0.5) h.d = 0.5; }
    if (g.phase === "drop") {
      if (g.stunT <= 0) h.d += g.dropSpeed * slow * dt;
      if (h.d >= g.limit) { h.d = g.limit; g.phase = "reel"; g.events.push({ t: g.t, type: "bottom" }); }
    } else {
      h.d -= reelSpeed(g) * slow * dt;
    }
    g.deepest = Math.max(g.deepest, h.d);

    // Hazards act in both directions.
    for (i = 0; i < g.hazards.length; i++) {
      z = g.hazards[i];
      if (z.kind === "log" || z.kind === "pillar") {
        if (Math.abs(h.d - z.d) < z.h * 0.5 + HOOK_R && Math.abs(h.x - z.x) < z.w * 0.5 + HOOK_R) {
          // Slide off the nearer end, and lose a little time.
          var edge = h.x < z.x ? z.x - z.w * 0.5 - HOOK_R - 0.02 : z.x + z.w * 0.5 + HOOK_R + 0.02;
          if (Math.abs(edge) > HALF) edge = h.x < z.x ? z.x + z.w * 0.5 + HOOK_R + 0.02 : z.x - z.w * 0.5 - HOOK_R - 0.02;
          h.x = clamp(edge, -HALF, HALF); h.vx = 0;
          if(z.kind==="log" && z.contactPhase===g.phase)continue;
          if(z.kind==="log")z.contactPhase=g.phase;
          if (g.slowT < B.logSlowTime) { g.slowT = B.logSlowTime; g.events.push({ t: g.t, type: z.kind }); }
        }
      } else if (z.kind === "turtle" || z.kind === "puffer") {
        if (z.hitT > 0) continue;
        var ddx = h.x - z.x, ddd = h.d - z.d;
        if (ddx * ddx + ddd * ddd < (z.r + HOOK_R) * (z.r + HOOK_R)) {
          z.hitT = 1.5; z.dir = ddx > 0 ? -1 : 1;
          if (z.kind === "turtle") { g.slowT = B.turtleTime; g.events.push({ t: g.t, type: "turtle" }); }
          else {
            // Puff! The hook bounces up and sideways.
            h.vd = -B.pufferLift * 2.2; h.vx = (ddx >= 0 ? 1 : -1) * B.side * 0.7; g.stunT = B.pufferStun;
            g.events.push({ t: g.t, type: "puffer" });
          }
        }
      } else if (z.kind === "eel") {
        if (z.hitT > 0) continue;
        if (Math.abs(h.d - z.d) < 0.35 + HOOK_R && Math.abs(h.x - z.x) < z.len * 0.5 + HOOK_R) {
          z.hitT = 2;
          if (g.phase === "reel" && g.caught.length) {
            // Zap: the last fish on the line wriggles free.
            var lostFish = g.caught.pop(); lostFish.caught = false; lostFish.snag = false; lostFish.d = h.d + 0.6;
            g.lost.push(lostFish.id);
            g.events.push({ t: g.t, type: "shock", id: lostFish.id, sp: lostFish.sp });
          } else { g.slowT = B.eelSlow; g.events.push({ t: g.t, type: "shock" }); }
        }
      }
    }
    for (i = 0; i < g.bubbles.length; i++) {
      var bb = g.bubbles[i];
      if (!bb.got && Math.abs(bb.d - h.d) < 0.5 && Math.abs(bb.x - h.x) < 0.5) {
        bb.got = true; g.pearls += Math.round(B.bubblePearls * g.water.pay); g.events.push({ t: g.t, type: "bubble" });
      }
    }
    if(g.phase==="reel" && g.find && !g.find.got && Math.abs(g.find.x-h.x)<.83 && Math.abs(g.find.d-h.d)<.68){
      g.find.got=true;
      g.events.push({type:"cleanup",id:g.find.id,t:g.t});
    }
    if (g.relic && !g.relic.got && Math.abs(g.relic.d - h.d) < 0.6 && Math.abs(g.relic.x - h.x) < 0.6) {
      g.relic.got = true; g.events.push({ t: g.t, type: "relic", id: g.relic.id });
    }

    for (i = 0; i < g.fish.length; i++) {
      f = g.fish[i];
      if (f.caught || f.arrival!=null || g.t<f.ready || g.lost.indexOf(f.id) >= 0 || !hitsFish(g, f)) continue;
      if(f.sp==="bass" && !(g.up.line>=1)){
        if(!f.escaped && g.caught.length<g.slots){
          f.escaped=true;
          g.events.push({type:"weakRod",t:g.t});
        }
        continue;
      }
      if (g.phase === "drop") { catchFish(g, f, true); g.phase = "reel"; h.vd = 0; break; }
      if (g.caught.length < g.slots) catchFish(g, f, false);
    }
    // Caught fish trail under the hook.
    for (i = 0; i < g.caught.length; i++) {
      f = g.caught[i];
      f.x += (h.x - f.x) * Math.min(1, dt * 10); f.d += (h.d + 0.35 + i * 0.25 - f.d) * Math.min(1, dt * 10);
    }
    if (g.phase === "reel" && h.d <= 0.01) { h.d = 0; g.phase = "done"; g.events.push({ t: g.t, type: "surface" }); }
    return g;
  }

  // Pearls the cast earns if every catch is released.
  function castValue(g) {
    var v = g.pearls;
    g.caught.forEach(function (f) { v += fishValue(f); });
    return v;
  }

  /* The bot used by dev/sim.cjs and the demo autoplay. skill 1 = careful,
   * reads 1.2 s ahead; lower skill reads less, reacts late and aims loosely.
   * In the dark it only knows about fish it can see. o.want(fish) marks fish
   * the player is after (new species, an order). */
  function botInput(g, o) {
    o = o || {};
    var skill = o.skill == null ? 1 : o.skill, h = g.hook, B = BALANCE;
    var rng = o.rng || Math.random;
    var i, f;
    if (g.phase === "drop") {
      var look = 0.4 + 0.9 * skill, best = h.x, bestScore = -1e9;
      // All steering choices share the same vertical trajectory. Cull once
      // per decision instead of scanning the whole bay for every time step.
      var nearFish=[];
      for(i=0;i<g.fish.length;i++){
        f=g.fish[i];
        if(!f.caught && f.d>=h.d-1.41 && f.d<=h.d+g.dropSpeed*(look+.051)+1.41 && visible(g,f))nearFish.push(f);
      }
      for (var cx = -HALF; cx <= HALF + 1e-6; cx += 0.5) {
        var tHit = look, x = h.x, d = h.d;
        for (var t = 0; t < look; t += 0.05) {
          x += clamp(cx - x, -B.side * 0.05, B.side * 0.05); d += g.dropSpeed * 0.05;
          for (i=0;i<nearFish.length;i++) {
            f=nearFish[i]; if(Math.abs(f.d-d)>1.4)continue;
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
        var q = g.fish[j]; if (q.caught || q.d > h.d || h.d - q.d > 6 || !visible(g, q) || g.lost.indexOf(q.id) >= 0) continue;
        var tt = (h.d - q.d) / reelSpeed(g), qx = q.x + q.dir * q.speed * tt;
        if (Math.abs(qx - h.x) > B.side * 0.7 * tt + 0.5) continue;
        var val = fishValue(q) + (o.want && o.want(q) ? 4000 : 0);
        if (val > tv) { tv = val; target = qx; }
      }
      if (target == null) return { x: h.x };
      return { x: target + (1 - skill) * (rng() - 0.5) * 2.2 };
    }
    return null;
  }

  /* Saves. v1 was the phase 0 prototype (Lily Pond only); v2 the phase 2
   * build; v3 adds photo frames and the steering, motion, text and tips
   * settings. Migration keeps every fish, pearl and relic and never loses
   * line reach. */
  const COLLECTIONS=[
    ["breakfast","Pier Breakfast","perch carp bream","Toasted Sand","dba256 f6cb88 a36132 ffe0a0 bc7b3b"],
    ["kettle","Copper Kettle","snapper teacarp damsel","Copper","c46a3a e08a50 8f4526 f0b080 a85530"],
    ["reef","Reef Neighbours","clown tang parrotfish","Coral Pink","ff7282 ef466a ffafaa bf3456 ff9295"],
    ["river","River Run","sockeye grayling sturgeon","River Slate","344e65 57819b 233c56 7ca3b5 436885"],
    ["moon","Moonlit Swim","moonwrasse ghostkoi comet","Moonstone","cfd6ff 9aa6e8 f4f2ff 7d86c8 b8c0f4"],
    ["parade","Lantern Parade","lanterngold lanternfish angler","Lantern Glow","26bba2 63f6c2 21a8af 9affde 20ceb5"],
    ["legends","Bay Legends","marigold kelpbeard lanternfin grandglow","Legend Gold","ffd820 ffaf00 fff891 df9300 ffef49"]
  ].map(([id,name,fish,reward,colors])=>({id,name,fish:fish.split(" "),reward,
    colors:colors.split(" ").map(hex=>"#"+hex),paid:id!=="breakfast"}));
  function awardGravel(save,full){
    const earned=COLLECTIONS.filter(c=>!save.gravel[c.id]&&(!c.paid||full)&&c.fish.every(id=>save.guide[id]));
    for(const c of earned)save.gravel[c.id]=1;
    return earned;
  }
  function freshSave() {
    var tanks = {};
    TANKS.forEach(function (t) { var deco = []; for (var i = 0; i < t.spots; i++) deco.push(null); tanks[t.id] = { fish: [], deco: deco }; });
    return {
      v: 3, savedAt: 0, gravel:{}, pending:null, freeTrip:null, trip:null, tripUses:{}, pearls: 0, up: { line: 0, hook: 0, lantern: 0 },
      lures: { plain: 1 }, lure: "plain", water: "lily", spot:null, weather: "clear",
      nextResident:1, guide: {}, relics: {}, furniture: {}, tanks: tanks, tank: "bowl", decos: {}, orders: { lily: 0, kelp: 0, lantern: 0, deep: 0 },
      bobbers: { classic: 1 }, bobber: "classic", frames: { cream: 1 }, frame: "cream", done: {},
      daily: { stamps: 0, last: "" }, day: { key: "", taps: 0, gift: false },
      cleanup:{seed:0,wait:0,letters:[],history:{},count:0},
      journal:{offers:{},visitors:{},depths:{},returns:0,invited:false,memories:{}},
      casts: 0, settings: { evening: false, sound: true, buzz: true, quality: "auto", tilt: false, calm: false, big: false, tips: true, tipsFrom: 0 }
    };
  }
  function migrateSave(s) {
    var save=restoreSave(s);
    if(!save.journal.offers || typeof save.journal.offers!=="object")save.journal.offers={};
    if(guideCount(save,"lily")===10 && !save.journal.offers.pageDue)save.journal.offers.page=true;
    if(!save.gravel || typeof save.gravel!=="object" || Array.isArray(save.gravel))save.gravel={};
    for(const tank of Object.values(save.tanks)){
      if(!COLLECTIONS.some(c=>c.id===tank.gravel && save.gravel[c.id]))delete tank.gravel;
    }
    var used=new Set();
    if(!Number.isSafeInteger(save.nextResident)||save.nextResident<1)save.nextResident=1;
    for(var home of TANKS){
      for(var resident of save.tanks[home.id].fish){
        if(Number.isSafeInteger(resident.uid))save.nextResident=Math.max(save.nextResident,resident.uid+1);
      }
    }
    for(var tank of TANKS.map(t=>save.tanks[t.id])){
      for(var fish of tank.fish){
        if(!Number.isInteger(fish.finish)||!FINISHES[fish.finish])fish.finish=fish.rare?2:0;
        fish.rare=fish.finish>=2;
        if(!Number.isSafeInteger(fish.uid)||fish.uid<=0||used.has(fish.uid))fish.uid=nextResident(save);
        used.add(fish.uid);

      }
    }
    for(var entry of Object.values(save.guide)){
      if(!entry || !entry.finishes)continue;
      entry.finishes=FINISHES.map((_,i)=>Math.max(0,entry.finishes[i]|0));
      if(!Number.isInteger(entry.latestFinish)||!FINISHES[entry.latestFinish])delete entry.latestFinish;
    }
    if(!spotOpen(save,save.spot,true) || SPOTS[save.spot].water!==save.water)save.spot=null;
    const uses=save.tripUses;
    save.tripUses={};
    for(const key of Object.keys(TRIPS)){
      if(Number.isInteger(uses?.[key]))save.tripUses[key]=clamp(uses[key],0,TRIP_CASTS);
    }
    if(typeof save.freeTrip!=="string" || !Object.hasOwn(TRIPS,save.freeTrip)){
      const keys=Object.keys(TRIPS),used=k=>save.tripUses[k]||0;
      const partial=keys.filter(k=>used(k)>0 && used(k)<TRIP_CASTS);
      save.freeTrip=partial.includes(save.trip) ? save.trip :
        partial.sort((a,b)=>used(b)-used(a))[0] || keys.find(k=>used(k)===TRIP_CASTS) || null;
    }
    save.trip=activeTrip(save);
    return save;
  }
  function restoreSave(s) {
    var out = freshSave();
    if (!s || typeof s !== "object") return out;
    if (s.v === 2 || s.v === 3) {
      for (var k in out) if (s[k] !== undefined && s[k] !== null) out[k] = s[k];
      // Existing Inlet collectors need no repeat catches or free tank slot.
      const reward = spotReward(out, "inlet");
      if (reward) out.decos[reward] = 1;
      // Tolerate partial objects from older v2 builds.
      var fresh = freshSave();
      TANKS.forEach(function (t) {
        var x = out.tanks[t.id] = out.tanks[t.id] || { fish: [], deco: [] };
        x.fish = Array.isArray(x.fish) ? x.fish.slice(0, t.expanded||t.size) : []; x.deco = Array.isArray(x.deco) ? x.deco.slice(0, t.spots) : [];
        while (x.deco.length < t.spots) x.deco.push(null);
      });
      if (!TANK_BY_ID[out.tank]) out.tank = "bowl";
      if (!WATER_BY_ID[out.water]) out.water = "lily";
      out.up = Object.assign(fresh.up, out.up);
      ["line", "hook", "lantern"].forEach(function (k2) { out.up[k2] = clamp(out.up[k2] | 0, 0, UPGRADES[k2].levels.length - 1); });
      var journal=out.journal;
      out.journal=Object.assign(fresh.journal,journal);
      for(var key of ["visitors","depths","memories"]){
        if(!out.journal[key] || typeof out.journal[key]!=="object")out.journal[key]={};
      }
      out.journal.returns=Math.max(0,out.journal.returns|0);
      if(!s.journal && s.casts>=3)out.journal.invited=true;
      out.cleanup=Object.assign(fresh.cleanup,out.cleanup);
      if(!Array.isArray(out.cleanup.letters))out.cleanup.letters=[];
      var oldHistory=out.cleanup.history;
      out.cleanup.history={};
      WATERS.forEach(function(w){
        var ids=oldHistory && oldHistory[w.id];
        if(Array.isArray(ids))out.cleanup.history[w.id]=ids.slice(-2);
      });
      out.cleanup.wait=clamp(out.cleanup.wait|0,0,2);
      out.cleanup.count=Math.max(0,out.cleanup.count|0);
      out.orders = Object.assign(fresh.orders, out.orders);
      out.settings = Object.assign(fresh.settings, out.settings);
      out.daily = Object.assign(fresh.daily, out.daily); out.day = Object.assign(fresh.day, out.day);
      out.pearls = Math.max(0, out.pearls | 0);
      // v2 had no frames: a finished Guide earns its frame either way.
      out.frames = Object.assign({ cream: 1 }, out.frames);
      WATERS.forEach(function (w) { if (out.done[w.id]) out.frames[w.id] = 1; });
      if (!out.frames[out.frame]) out.frame = "cream";
      // An older save with no tips setting has played: no need for the tutorial.
      if (s.v === 2 && out.casts >= 3) out.settings.tips = false;
      out.v = 3;
      return out;
    }
    // v1 (phase 0 prototype).
    out.pearls = Math.max(0, s.pearls | 0);
    var oldLine = [18, 26, 34, 42, 50, 60][(s.up && s.up.line) | 0] || 18;
    var lv = 0; while (UPGRADES.line.levels[lv] < oldLine) lv++;
    out.up.line = Math.min(lv, 3);
    out.up.hook = clamp((s.up && s.up.hook) | 0, 0, 3);
    out.guide = s.guide || {}; out.relics = s.relics || {};
    out.journal.invited=true;
    out.tanks.bowl.fish = (s.bowl || []).slice(0, 5);
    out.casts = s.casts | 0;
    out.settings.sound = s.sound !== false; out.settings.buzz = s.buzz !== false;
    if (out.casts >= 3) out.settings.tips = false;
    return out;
  }
  function guideCount(save, water) {
    var w = WATER_BY_ID[water]; return w.species.filter(function (id) { return save.guide[id]; }).length;
  }
  function nextResident(save) {
    return save.nextResident++;
  }
  function completedWaters(save) {
    return WATERS.filter(w=>guideCount(save,w.id)===w.species.length).length;
  }
  function largeEarned(save) {
    return guideCount(save,"lily")===WATER_BY_ID.lily.species.length || save.tanks.bowl.fish.length>TANK_BY_ID.bowl.size;
  }
  function capacity(save,id) {
    if(id==="bowl" && largeEarned(save) && (!save.tanks.bowl.compact || save.tanks.bowl.fish.length>TANK_BY_ID.bowl.size))return TANK_BY_ID.bowl.expanded;
    return TANK_BY_ID[id].size;
  }
  function tankOpen(save, tank, full) {
    var t = TANK_BY_ID[tank];
    if (t.free) return true;
    if(t.complete)return !!full && completedWaters(save)>=t.complete;
    return !!full && guideCount(save, t.water) >= 5;
  }

  return {
    STEP: STEP, RULES_VERSION: RULES_VERSION, HALF: HALF, HOOK_R: HOOK_R, SLICE: SLICE,
    FINDS:FINDS, LETTERS:LETTERS, bankFind:bankFind,
    BALANCE: BALANCE, UPGRADES: UPGRADES, SIZES: SIZES, PERSONALITIES: PERSONALITIES, PERS_BY_ID: PERS_BY_ID,
    COLLECTIONS, awardGravel, TRIPS, TRIP_CASTS, remaining, activeTrip, tripGear, spotOpen, spotReward, SPOTS: SPOTS, SPECIES: SPECIES, BY_ID: BY_ID, WATERS: WATERS, WATER_BY_ID: WATER_BY_ID, RARITY_PAY: RARITY_PAY,
    LURES: LURES, LURE_BY_ID: LURE_BY_ID, WEATHER: WEATHER, ORDERS: ORDERS, TANKS: TANKS, TANK_BY_ID: TANK_BY_ID,
    harmonyState, DECOS: DECOS, DECO_BY_ID: DECO_BY_ID, RELIC_DECO: RELIC_DECO, BOBBERS: BOBBERS, FRAMES: FRAMES, FRAME_BY_ID: FRAME_BY_ID, DAILY_REWARDS: DAILY_REWARDS,
    createCast: createCast, step: step, botInput: botInput, fishValue: fishValue, visible: visible,
    castValue: castValue, lineDepth: lineDepth, slots: slots, lanternRadius: lanternRadius, reach: reach,
    upgradeCost: upgradeCost, upgradeNeedsFull: upgradeNeedsFull, matchesOrder: matchesOrder, orderOf: orderOf,
    FINISHES, finishFor, stampDaily, dailyFor, dailySpot: dailySpot, poolFor: poolFor, freshSave: freshSave, migrateSave: migrateSave,
    nextResident, completedWaters, largeEarned, capacity, guideCount: guideCount, tankOpen: tankOpen,
    hashSeed: hashSeed, mulberry32: mulberry32
  };
});
