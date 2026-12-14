// Woodland story catalogue. Conditions use settled scene facts, never event counts.
export const { starter, cards, visitors } = {
  "starter": ["fern", "lantern", "pine", "tree", "rock", "succulent", "toadstool", "vine", "fence", "bench", "birdhouse", "crystal", "books"],
  "cards": [
    {
      "id": "welcome", "title": "A light for Fern",
      "note": "I can see your jar from the windowsill! Could you light the way to a soft bed of moss?",
      "needs": {"soil": 1, "moss": 1, "fern": 1, "litLantern": 1},
      "moment": "Fern hops in and tucks under a frond.", "gives": ["log", "stone"]
    },
    {
      "id": "crossing", "title": "One big hop",
      "note": "Those stones look just close enough. Can you put two by my log?",
      "needs": {"stonesByLog": 2},
      "moment": "Fern jumps from stone to stone.", "gives": ["flowers", "stump"]
    },
    {
      "id": "sun", "title": "Spots in the sunshine",
      "note": "Two bunches of wildflowers catch the morning sun. Who hides among the petals?",
      "needs": {"flowers": 2, "morning": 1},
      "moment": "Fern points out a ladybird landing site.", "gives": ["mug", "berry_bowl"]
    },
    {
      "id": "picnic", "title": "Table for two",
      "note": "A mug on my stump makes rain tea. Berries make a picnic. Either one will do in the rain.",
      "needs": {"picnicOnStump": 1, "rain": 1},
      "moment": "Fern drums on the stump in time with the drops.", "gives": ["reed", "lily_pad"]
    },
    {
      "id": "pond", "title": "My first swim",
      "note": "Pour a little pond. Float a lily pad where I can climb out.",
      "needs": {"floatingPad": 1},
      "moment": "Fern swims one lap and shakes off a drop.", "gives": ["glowshrooms", "hanglantern","buttons","marigold"]
    },
    {
      "id": "evening", "title": "Lights out, lights on",
      "note": "At dusk, can you light the shore and leave a glow up high?",
      "needs": {"dusk": 1, "litByWater": 1, "litOnRim": 1},
      "moment": "Fern sings from the bank. A signed print goes on the shelf.", "gives": ["signpost", "boat","acorn","gauge"]
    }
  ],
  "visitors": [
    {"id": "ladybird", "hint": "Two wildflower patches in Morning.", "needs": {"flowers": 2, "morning": 1}},
    {"id": "snail", "hint": "Rain on a patch of moss.", "needs": {"rain": 1, "moss": 1}},
    {"id": "moth", "hint": "Leave a lantern lit on a rainy night.", "needs": {"rain": 1, "litLantern": 1}},
    {"id": "firefly", "hint": "Look over open water at Dusk.", "needs": {"dusk": 1, "pond": 1}}
  ]
};

export const steps = {
  soil: ["Pour a patch of soil", "soil"],
  moss: ["Pour moss over the soil", "moss"],
  fern: ["Plant a fern", "fern"],
  litLantern: ["Place a lit lantern", "lantern"],
  stonesByLog: ["Set two stones beside one log", "stone"],
  flowers: ["Plant two wildflower patches", "flowers"],
  morning: ["Turn to Sunny Morning", "mood"],
  picnicOnStump: ["Set a mug or berries on a stump", "berry_bowl"],
  rain: ["Turn to Rainy Night", "mood"],
  floatingPad: ["Float a lily pad on water", "lily_pad"],
  dusk: ["Turn to Firefly Dusk", "mood"],
  litByWater: ["Light the dry bank beside the water", "glowshrooms"],
  litOnRim: ["Hang a lit lantern on the rim", "hanglantern"],
};

export function checklist(card, facts) {
  return Object.entries(card.needs).map(([key, need]) => {
    let [label, item] = steps[key];
    if (key === "stonesByLog" && !facts.log) [label, item] = ["Place a log for Fern", "log"];
    if (key === "picnicOnStump" && !facts.stump) [label, item] = ["Place a stump for the picnic", "stump"];
    if (["floatingPad", "litByWater"].includes(key) && !facts.pond) [label, item] = ["Tap low ground with Water", "water"];
    return { key, item, label, need, count: facts[key] || 0, ok: facts[key] >= need };
  });
}

export function survey(props, ground, pond, mood) {
  const records = [...props.values()].map(p => p.rec);
  const of = type => records.filter(r => r.t === type);
  const picnic = records.find(r => ["berry_bowl", "mug"].includes(r.t) && props.get(r.p)?.rec.t === "stump");
  const stones = of("stone");
  const crossings = of("log").map(log => stones.filter(s => Math.hypot(s.x-log.x, s.z-log.z) <= .45));
  const crossing = crossings.sort((a, b) => b.length - a.length)[0] || [];
  const floating = of("lily_pad").find(r => pond.at(r.x, r.z));
  const lantern = records.find(r => r.on && ["lantern", "hanglantern"].includes(r.t));
  const bank = records.find(r => r.on && r.p == null && pond.bank(r.x, r.z));
  const facts = {
    [mood]: 1,
    soil: +ground.cols.some(stack => stack.some(layer => layer.m === "soil")),
    moss: +(ground.coverage("moss") > 0),
    pond: +!!pond.cells.length, floatingPad: +!!floating,
    fern: of("fern").length, flowers: of("flowers").length,
    log: of("log").length, stump: of("stump").length,
    stonesByLog: crossing.length, picnicOnStump: +!!picnic,
    litLantern: +!!lantern, litByWater: +!!bank,
    litOnRim: +of("hanglantern").some(r => r.p === "jar" && r.on),
  };
  return { facts, crossing, floating, bank, lantern, picnic, of };
}

export const eligible = (visitor, facts) =>
  Object.entries(visitor.needs).every(([key, n]) => facts[key] >= n);

// Growth time advances separately from construction and never goes backwards.
const step = 4 * 3600000, mistBonus = 1800000;
export function nextGrowthAt(rec,stage){
  if(stage>=2)return Infinity;
  return rec.planted+(stage+(rec.sprout?1:0))*step-(rec.mists[0]+rec.mists[1])*mistBonus;
}
export function growth(rec, now, mist = false) {
  const age = Math.max(0, now - rec.planted) + (rec.sprout ? 0 : step);
  let bonus = 0;
  for (let i = 0; i < 2; i++) {
    if (mist && Math.floor((age + bonus) / step) === i) {
      rec.mists[i] = Math.min(3, rec.mists[i] + 1);
      mist = false;
    }
    bonus += rec.mists[i] * mistBonus;
  }
  return Math.min(2, Math.floor((age + bonus) / step));
}
