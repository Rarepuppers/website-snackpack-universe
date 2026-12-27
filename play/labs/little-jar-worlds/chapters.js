import {guests as postGuests,grants} from "./seed-post.js";
import {ids} from "./habitats.js";
import {newcomers} from "./fauna.js";
import {kits,dishes} from "./atelier.js";
import {PROPS} from "./props.js";
import {habitats,homeOf} from "./habitats.js";
// Slots 0 and 1 remain compatible with the original Woodland and Free Build saves.
import { cards, starter, visitors as woodlandGuests } from "./woodland.js";

function letter(id, title, note, goals, gifts) {
  return {id, title, note, goals, gives:gifts.split(" ")};
}
const nook = [
  letter("page","A dry page","It’s raining on my last chapter. Can you find me a cosy chair, a book and a reading light?",
    ["armchair","books","lampOn","rain"],"table mug"),
  letter("tea","Tea break","I’d love a cup within reach of my chair.",
    ["armchair","nearTable","teaTable"],"tea rug"),
  letter("bookmark","Lost bookmark","Perhaps I dropped my leaf between the shelf and the rug.",
    ["shelf","shelfRug","shelved"],"ivy globe rockrose halfpot"),
  letter("window","Window seat","Let’s watch ivy shadows dance over my chair in the morning light.",
    ["armchair","nearIvy","morning"],"player cushion"),
  letter("record","One more chapter","Two stacks to read and a record to keep me awake. Can you start the music?",
    ["player","nearBooks","music"],"throw clock"),
  letter("goodnight","Goodnight","Time to sleep. Tuck a blanket into my chair, hush the music and leave a single light.",
    ["armchair","tucked","quiet","singleLight"],"bookends glasses drawer sundial"),
];
const bakery = [
  letter("shop","Open shop","Welcome to Mabel’s! Pop a bread basket on the counter and ring me in.",
    ["counter","basketCounter","bell","ring"],"oven flour"),
  letter("loaf","First loaf","Slide some dough into the oven and tap the door. Listen for the crust!",
    ["oven","breadBaked"],"butter rack"),
  letter("slices","Two slices","Set a warm loaf and a pat of butter together on the cooling rack.",
    ["rack","loafRack","toast"],"jam stand"),
  letter("display","Window display","Bake some dough with jam. Put a tart and a loaf on the cake stand in golden light.",
    ["tartBaked","stand","showLoaf","showTart","golden"],"coffee mug"),
  letter("splash","Just a splash","Set a mug near the tart. Tap the coffee pot to pour.",
    ["tart","cupPastry","coffee","poured"],"board awning"),
  letter("closing","Last customer","Hang the awning, put out our chalkboard and ring the bell once more at dusk.",
    ["awning","board","dusk","bell","lastBell"],"basket cloth"),
];
const hollow = [
  letter("moon","Find the moon","At dusk the moonflowers open. Light the old roots so I can find them.",
    ["rootsOn","moonflower","dusk"],"ladder perch"),
  letter("reeds","Above the reeds","I like to watch the water from a perch beside the reeds.",
    ["pond","wetReed","reedPerch"],"paper crystal"),
  letter("colours","Two colours","Give me two different kinds of light to dance between.",
    ["lightPair"],"bridge door sedge arch"),
  letter("cross","Across the dark","I need a bridge over the water with a dry landing at both ends.",
    ["pond","span"],"fairy chime"),
  letter("song","Wind song","Let’s hear a chime between the raindrops under a string of lights.",
    ["fairyOn","rain","chime","chimed"],"geode star"),
  letter("sky","A quiet sky","Tap the geode to see its secret. Then turn down the lights until just one shines at dusk.",
    ["geode","cracked","dusk","singleLight"],"frame aurora skiff buoy"),
];

export const worlds = [
  {name:"Mossy Woodland", resident:"Fern", cards, starter, note:"I followed your little light and found a home. Thank you for every stepping stone."},
  {name:"Free Build", cards:[], starter:[]},
  {name:"Rainy Reading Nook", resident:"Pip", cards:nook, note:"I’ve saved the best page for you. There’s a warm cup waiting by the window.",
    starter:"armchair books lamp shelf fern tree birdbath lavender violet daisy pilea cactus fittonia clover".split(" ")},
  {name:"Mabel’s Bakery", resident:"Crumbs", cards:bakery, note:"Our first loaf went so fast! I saved you the last little heart of toast.",
    starter:"counter bread bell dough berry_bowl seed_dish bush thyme mint orchid poppy rose basil".split(" ")},
  {name:"Firefly Hollow", resident:"Luna", cards:hollow, note:"Every tiny reflection on the water is another star you put in my sky.",
    starter:"roots moonflower reed log stone flowers lantern hotel bark leaves birch moss_cap rosette maidenhair bonsai fern".split(" ")},
  ...habitats,
];
const banks="branch boulder pod curlfern litter barktube".split(" ");
const wetland="driftwood duckweed watermint cattail halflog waterbloom".split(" ");
import {frogs} from "./pond-life.js";
export function catalogue(slot, jars, all = false, book, full = all) {
  const home=i=>jars.find((j,n)=>homeOf(j,n)===i);
  const items = worlds.flatMap((w,i)=>{
    if (slot !== 1 && i !== slot) return [];
    const count = all && slot === 1 ? w.cards.length : home(i)?.stamps?.length||0;
    const bonus=kits[i].filter(id=>{
      const meal=dishes.some(([,result])=>result===id);
      if(slot===1&&all)return true;
      return meal?jars.some(j=>j.recipes?.includes(id)):count>=1;
    });
    return [...bonus,...w.starter,...w.cards.slice(0,count).flatMap(c=>c.gives)];
  });
  if ((slot===1 && all) || ((slot===1 || slot===3) && home(3)?.recipes?.includes("loaf"))) items.push("loaf");
  if ((slot===1 && all) || ((slot===1 || slot===3) && home(3)?.recipes?.includes("tart"))) items.push("tart");
  const earned=i=>slot===1&&all || home(i)?.stamps?.length===worlds[i].cards.length;
  if((slot===0||slot===1)&&earned(0))items.push(...banks,...wetland,...pieces);
  if((slot===2||slot===1)&&earned(2))items.push("planter","pressframe");
  if((slot===3||slot===1)&&earned(3))items.push("dryer","teapot");
  if(slot===4&&earned(4))items.push(...wetland,"planter");
  if(slot<=1&&items.includes("lily_pad")&&(home(0)?.stamps?.length>=4||all&&slot===1))
    items.push(...frogs.slice(1,full?5:2).map(f=>f[1]));
  items.push(...grants(ids[slot],book,all));
  return [...new Set(items)];
}

export const extraGuests = [
  ["bee","Bumblebee","Morning flowers close to a bug hotel.",{pollinator:1,morning:1},"hotel"],
  ["butterfly","Butterfly","Three different kinds of flowers.",{blossoms:3},"bloom"],
  ["beetle","Beetle","Bark chips beside a bug hotel.",{bugs:1},"bark"],
  ["caterpillar","Caterpillar","Two kinds of leafy plants together.",{leafBed:1},"foliage"],
  ["dragonfly","Dragonfly","Reeds by open water.",{wetReed:1,pond:1},"reed"],
  ["robin","Robin","A birdhouse or a birdbath by a tree in the morning.",{bathTree:1,morning:1},"birdbath"],
  ["mouse","Field mouse","A seed dish near a bush.",{seeds:1},"seed_dish"],
  ["hedgehog","Hedgehog","A pile of leaves beside a log at dusk.",{nest:1,dusk:1},"leaves"],
  ["gold","Golden ladybird","Two wildflower patches in Golden Hour.",{flowers:2,golden:1},"flowers","ladybird"],
  ["silk","Luna moth","A moonflower beside a lit lantern at dusk.",{moonlight:1,dusk:1},"moonflower","moth"],
  ["blue","Blue butterfly","Include violets among three flowers.",{blossoms:3,violet:1},"violet","butterfly"],
  ["snow","White hedgehog","A stone beside the leaf nest at dusk.",{stoneNest:1,dusk:1},"leaves","hedgehog"],
].map(([id,name,hint,needs,anchor,base])=>({id,name,hint,needs,anchor,base}));
import {pieces,inchworm} from "./leaf-walk.js";
export const guests = [...woodlandGuests,...extraGuests,...newcomers,...postGuests,inchworm];

const prompts = {
  redBed:["Pour red clay or lava soil","clay"],barktube:["Place a bark tunnel"], reedHide:["Place a half log beside wet reeds","halflog"],afloat:["Float a lily pad","lily_pad"],
  mintDish:["Set seeds near water mint","seed_dish"],litLantern:["Light a lantern","lantern"],
  shadeCactus:["Plant a cactus beside the boulder","cactus"],burrow:["Set leaves by a bark tunnel","leaves"],
  bugs:["Set bark chips by the hotel","bark"],highBranch:["Put a branch beside a tree","branch"],
  pollinator:["Plant flowers near the hotel","flowers"],

  armchair:["Place an armchair"], books:["Place a book stack"], lampOn:["Set a lit reading lamp","lamp"],
  rain:["Turn to Rainy Night","mood"], nearTable:["Place a table by the chair","table"],
  teaTable:["Snap a mug to the nearby table","mug"], shelf:["Place a bookshelf"],
  shelfRug:["Put a rug close to the shelf","rug"], shelved:["Snap books onto the shelf","books"],
  nearIvy:["Set ivy beside the chair","ivy"], morning:["Turn to Morning","mood"],
  player:["Place a record player"], nearBooks:["Set two book stacks by the player","books",2],
  music:["Tap the record player to start it","tap:player"], tucked:["Put a throw on the chair","throw"],
  quiet:["Tap the playing record to stop it","tap:player"], singleLight:["Keep exactly one light on","lights"],
  counter:["Place a bakery counter"], basketCounter:["Snap bread to the counter","bread"],
  bell:["Place a shop bell"], ring:["Tap the shop bell","tap:bell"], oven:["Place an oven"],
  breadBaked:["Bake dough in the oven","bake"], rack:["Place a cooling rack"],
  loafRack:["Snap a baked loaf to the rack","loaf"], toast:["Set butter beside the loaf","butter"],
  tartBaked:["Bake dough with jam","jamBake"], stand:["Place a cake stand"],
  showLoaf:["Put a loaf on the stand","loaf"], showTart:["Add a tart to the same stand","tart"],
  golden:["Choose Golden Hour","mood"], tart:["Place a jam tart"],
  cupPastry:["Set a mug by the tart","mug"], coffee:["Place a coffee pot"], poured:["Tap the pot to pour","tap:coffee"],
  awning:["Hang the awning on the rim"], board:["Put out the shop chalkboard"],
  dusk:["Turn to Firefly Dusk","mood"], lastBell:["Ring the bell at dusk","tap:bell"],
  rootsOn:["Place glowing roots","roots"], moonflower:["Plant a moonflower"],
  pond:["Tap low ground with Water","water"], wetReed:["Plant reeds at the water’s edge","reed"],
  reedPerch:["Put a perch beside those reeds","perch"], lightPair:["Light two different lamp types","lights"],
  span:["Bridge water between two banks","bridge"], fairyOn:["Hang lit fairy lights","fairy"],
  chime:["Hang a chime on the rim"], chimed:["Tap the chime in the rain","tap:chime"],
  geode:["Place a geode"], cracked:["Tap the geode to open it","tap:geode"],
};

export function chapterChecks(card,f) {
  return card.goals.map(key=>{
    let [label,item=key,need=1] = prompts[key]||["Place "+PROPS[key].name];
    if (key==="breadBaked" || key==="tartBaked") {
      if (!f.doughOven) [label,item]=["Snap dough into the oven","dough"];
      else if (key==="tartBaked" && !f.jamOven) [label,item]=["Add jam to the same oven","jam"];
      else [label,item]=["Tap the loaded oven","tap:oven"];
    }
    return {key,label,item,need,count:f[key]||0,ok:f[key]>=need};
  });
}

const flowering = ["marigold","rockrose","flowers","lavender","daisy","moonflower","rose","poppy","violet","orchid"];
const leafy = ["sedge","buttons","bush","fern","maidenhair","ivy","mint","basil","pilea","fittonia","clover","thyme"];
export function inspect(habitat, props, pond, recipes) {
  const {facts:f,of} = habitat;
  const all = [...props.values()].map(p=>p.rec);
  const parent = r => props.get(r.p)?.rec;
  const root = r => r && parent(r) ? root(parent(r)) : r;
  const near = (a,b,d=.59) => Math.hypot(root(a).x-root(b).x,root(a).z-root(b).z)<=d;
  const beside = (a,b) => of(a).find(r=>of(b).some(q=>near(r,q)));
  const holds = (r,t) => of(t).some(c=>c.p===r.id);
  const has = (t,...types)=> of(t).some(r=>types.every(type=>holds(r,type)));
  const on = t=>of(t).some(r=>r.on);
  const lights = all.filter(r=>r.on && r.isLight && r.t!=="podlamp");
  const blossoms = all.filter(r=>flowering.includes(r.t));
  const foliage = all.filter(r=>leafy.includes(r.t));
  const reeds = of("reed").filter(r=>pond.at(r.x,r.z)||pond.bank(r.x,r.z));
  const nests = of("leaves").filter(l=>of("log").some(r=>near(l,r)));
  const sheltered = nests.find(l=>of("stone").some(r=>near(l,r)));
  const nest = sheltered || nests[0];
  const seated = of("table").filter(r=>of("armchair").some(q=>near(q,r)));
  const under = of("shelf").filter(r=>of("rug").some(q=>near(q,r)));
  const bridge = of("bridge").find(r=>{
    const dx=.255*r.sc*Math.cos(r.r), dz=-.255*r.sc*Math.sin(r.r);
    return pond.at(r.x,r.z) && !pond.at(r.x+dx,r.z+dz) && !pond.at(r.x-dx,r.z-dz);
  });
  for (const r of all) if (!(r.t in f)) f[r.t]=of(r.t).length;
  Object.assign(f,{
    lampOn:+on("lamp"),nearTable:seated.length,teaTable:+seated.some(t=>holds(t,"mug")),
    shelfRug:under.length,shelved:+under.some(s=>holds(s,"books")),nearIvy:+!!beside("ivy","armchair"),
    nearBooks:Math.max(0,...of("player").map(p=>of("books").filter(b=>near(p,b)).length)),
    music:+on("player"),tucked:+has("armchair","throw"),quiet:+!on("player"),
    singleLight:+(lights.length===1),basketCounter:+has("counter","bread"),ring:+of("bell").some(r=>r.rang),
    doughOven:+has("oven","dough"),jamOven:+has("oven","dough","jam"),
    breadBaked:+recipes.includes("loaf"),tartBaked:+recipes.includes("tart"),
    loafRack:+has("rack","loaf"),toast:+has("rack","loaf","butter"),
    showLoaf:+has("stand","loaf"),showTart:+has("stand","loaf","tart"),
    cupPastry:+!!beside("mug","tart"),poured:+of("coffee").some(r=>r.poured),
    lastBell:+of("bell").some(r=>r.lastBell),rootsOn:+on("roots"),wetReed:reeds.length,
    reedPerch:+reeds.some(r=>of("perch").some(p=>near(r,p))),
    lightPair:+(new Set(lights.map(r=>r.t)).size>=2),span:+!!bridge,fairyOn:+on("fairy"),
    chimed:+of("chime").some(r=>r.chimed),cracked:+on("geode"),
    pollinator:+of("hotel").some(h=>blossoms.some(b=>near(b,h))),blossoms:new Set(blossoms.map(r=>r.t)).size,
    reedHide:+reeds.some(r=>of("halflog").some(q=>near(r,q))),afloat:f.floatingPad,
    mintDish:+!!beside("seed_dish","watermint"),shadeCactus:+!!beside("boulder","cactus"),
    burrow:+!!beside("leaves","barktube"),highBranch:+!!beside("tree","branch"),
    bugs:+!!beside("bark","hotel"),leafBed:+foliage.some(a=>foliage.some(b=>a.t!==b.t&&near(a,b))),
    bathTree:+(of("birdhouse").length>0 || ["tree","pine","birch","bonsai"].some(t=>beside("birdbath",t))),seeds:+!!beside("seed_dish","bush"),
    nest:+!!nest,stoneNest:+!!sheltered,
    moonlight:+of("moonflower").some(m=>of("lantern").some(l=>l.on&&near(l,m))),
  });
  habitat.anchors = {birdbath:of("birdhouse")[0]||of("birdbath").find(b=>["tree","pine","birch","bonsai"].some(t=>of(t).some(q=>near(b,q)))),
    hotel:of("hotel").find(h=>blossoms.some(b=>near(b,h))),bark:beside("bark","hotel"),seed_dish:beside("seed_dish","bush"),
    moonflower:of("moonflower").find(m=>of("lantern").some(l=>l.on&&near(l,m))),
    bloom:blossoms[0],foliage:foliage.find(a=>foliage.some(b=>a.t!==b.t&&near(a,b))),reed:reeds[0],leaves:nest};
  habitat.lights = lights;
  return habitat;
}
