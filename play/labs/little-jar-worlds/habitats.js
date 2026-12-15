// Saved IDs are independent of physical slot numbers. An old slot >= 5 is a sandbox.
export const ids=["woodland","build","nook","bakery","hollow","stillwater","sunstone","cloud"];
export function homeOf(j,i){
  const n=ids.indexOf(j?.worldId);
  return n<0?(i<5?i:1):n;
}
export function migrateHomes(jars){
  while(jars.length<5)jars.push({log:[]});
  jars.forEach((j,i)=>j.worldId??=ids[homeOf(j,i)]);
  for(const worldId of ids.slice(5)){
    if(!jars.some(j=>j.worldId===worldId))jars.push({worldId,log:[]});
  }
}
export const shapeFor=i=>[0,0,1,2,3,6,7,8][i];
export const moodFor=i=>[0,0,2,1,3,0,1,2][i];
export const focus={
  Ripple:["reed","halflog","lily_pad","duckweed","watermint","lantern"],
  Saffron:["boulder","cactus","barktube","hotel","rockrose","crystal"],
  Pico:["branch","vine","orchid","cattail","flowers","perch"]
};
const home=(name,resident,starter,note,letters)=>({
  name,resident,note,starter:starter.split(" "),
  cards:letters.map(([title,note,goals,gifts],i)=>({
    id:resident.toLowerCase()+i,title,note,goals:goals.split(" "),gives:gifts.split(" ")
  }))
});
export const habitats=[
  home("Stillwater Pond","Ripple","reed stone moss_cap driftwood","I saved you the first silver bubble from my little cove.",[
    ["Shallow end","Pour a pool and tuck reeds into its edge. Leave a still corner for my tail.","pond wetReed","halflog cattail"],
    ["Under cover","A half log beside the reeds would make a perfect hide.","reedHide","lily_pad waterbloom"],
    ["Floating roof","Float a lily pad. Can you see the sky through the leaves?","pond afloat","duckweed watermint"],
    ["Breakfast raft","Grow duckweed on the pool and plant water mint for our grazers.","pond duckweed watermint","seed_dish branch"],
    ["First hatch","Keep the lily pad afloat. Set seeds beside the mint for the morning hatch.","afloat mintDish morning","lantern buoy"],
    ["Night watch","Light a lantern at dusk. Count the rings from your floating buoy.","pond litLantern buoy dusk","skiff arch"]
  ]),
  home("Sunstone Desert","Saffron","boulder stone rosette succulent","My ears caught a song between the stones. It’s yours to keep.",[
    ["Sun trap","Pour red clay or lava soil. Warm a boulder in golden light for my paws.","redBed boulder golden","cactus rockrose"],
    ["Spines and shade","Plant a cactus by the boulder. The shadow keeps its roots cool.","shadeCactus","barktube leaves"],
    ["Burrow","Line a bark tunnel with a pile of leaves close by.","barktube burrow","hotel bark"],
    ["Night shift","Bark chips by a bug hotel bring the dusk beetles out.","hotel bugs dusk","marigold flowers"],
    ["First bloom","Bring morning to the rock rose and a patch of marigolds.","rockrose marigold morning","crystal geode"],
    ["Desert star","Open the geode with a tap and give it a crystal companion in golden light.","geode cracked crystal golden","sundial star"]
  ]),
  home("Cloud Forest","Pico","branch bush maidenhair tree","I pressed a rainbow feather between the pages of your journal.",[
    ["High branch","Give me a branch beside a tree. I’ll keep watch from the crown.","tree highBranch","vine ivy"],
    ["Green ladder","Suspend a vine from the rim and root ivy below.","vine ivy","orchid curlfern"],
    ["Mist garden","Rain on an orchid and a fern makes the whole canopy shine.","orchid curlfern rain","cattail driftwood"],
    ["Rain pool","Catch the rain in a waterfall pool and plant a cattail.","rain pond waterfall cattail","flowers hotel"],
    ["Pollen trail","Leave flowers close to a bug hotel in the morning.","flowers hotel pollinator morning","perch chime"],
    ["Canopy concert","Set my perch, hang a chime and tap it in the rain for our portrait.","perch rain chime chimed","frame aurora"]
  ])
];

export const gardens={
  cove:{name:"Ripple’s cove",note:"A lotus nursery with a shaded jetty and reeds.",mood:0,water:2,soil:"mud",cover:"moss",
    pieces:[["tree",-.61,-.42,1.55],["rush",-.38,-.19],["papyrus",.53,-.34,1.45],["pier",.52,.03],["lily_pad",-.31,.31],["lotus",.19,.35],["duckweed",.48,.52],["reed",-.72,.06],["halflog",-.75,.26],["iris",-.26,-.42],["driftwood",.02,-.48],["lantern",.72,-.26]]},
  oasis:{name:"Saffron’s lookout",note:"A golden desert camp sheltered by a sandstone arch.",mood:1,soil:"volcanic",cover:"sand",
    pieces:[["archrock",-.52,-.34,1.72],["spire",-.82,-.22,1.45],["sandstone",.44,-.36,1.4],["tent",.39,-.11,1.38],["cactus",-.69,.08,1.25],["prickly",-.4,.18],["barrel",-.61,.41],["dune",.65,.36],["aloe",.19,.43],["lithops",-.22,.43],["yucca",.8,-.18],["lantern",.07,.02]]},
  canopy:{name:"Pico’s rainforest",note:"Bamboo, a waterfall and a hammock above a forest pool.",mood:2,water:1,soil:"compost",cover:"moss",
    pieces:[["tree",-.61,-.39,1.7],["bamboo",.52,-.48,1.6],["waterfall",-.04,-.38,1.56],["hammock",.56,-.03],["orchid",-.45,.03],["birdfern",-.77,.31],["hibiscus",.68,.22],["lotus",.12,.49],["fern",-.41,.3],["glowshrooms",.42,.33],["ivy",-.28,-.24],["branch",.77,-.46]]}
};
