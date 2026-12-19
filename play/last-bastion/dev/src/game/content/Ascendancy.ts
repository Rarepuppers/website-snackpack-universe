import type { WeaponId } from "./weaponCatalog";
import { ENEMY_CATALOG } from "./enemyCatalog";
import { brood } from "../combat/VanguardBrood";

// Each horizontal pair is a base / evolved model in the foundry atlas.
export const evolutions = {
  "bastion-service-rifle": { name: "Last Authority", ability: "Every fifth hit deals 2.25× damage and pierces three extra targets", frame: 0 },
  "marauder-ar": { name: "Warpath", ability: "Sustained fire builds a second alternating stream of bullets", frame: 2 },
  "scattergun": { name: "Thunderclap", ability: "Close-range hits produce a directional shockwave", frame: 4 },
  "bolt-carbine": { name: "Dead Reckoning", ability: "Bolts ricochet towards wounded enemies", frame: 6 },
  "bulwark-rotary-cannon": { name: "Iron Tempest", ability: "Spools into alternating twin rotary barrels", frame: 8 },
  "railspike": { name: "Godbreaker", ability: "Leaves a temporary damaging electromagnetic trail", frame: 10 },
  "injector-carbine": { name: "Lifeline", ability: "Direct kills restore 1 HP, at most once every two seconds", frame: 12 },
  "flechette-rail": { name: "Shatterline", ability: "Piercing rounds fragment behind struck enemies", frame: 14 },
  "breach-pistol": { name: "Last Word", ability: "Periodically fires a high-damage expanding round", frame: 16 },
  "pulse-driver": { name: "Aftershock", ability: "Impact produces a delayed second pressure wave", frame: 18 },
  "arc-carbine": { name: "Chain Reaction", ability: "Chained enemies become temporary electrical conductors", frame: 20 },
  "tesla-coil": { name: "Tempest Engine", ability: "Periodically discharges a circular lightning storm", frame: 22 },
  "event-horizon": { name: "Singularity Core", ability: "Collapsing gravity wells implode and release stored energy", frame: 24 },
  "storm-coil-beam": { name: "Heaven's Current", ability: "Splits into branching electrical beams", frame: 26 },
  "fission-lance": { name: "Critical Mass", ability: "Repeated hits trigger a controlled fission burst", frame: 28 },
  "ion-net": { name: "Faraday Cage", ability: "Creates an electrified containment field", frame: 30 },
  "wisp-battery": { name: "Ghost Reactor", ability: "Releases three homing wisps on impact", frame: 32 },
  "thunderhead": { name: "Supercell", ability: "Calls delayed lightning onto recent impact locations", frame: 34 },
  "storm-chaser": { name: "Ball Lightning", ability: "Sends a wave of electrical bursts through the impact point", frame: 36 },
  "shock-web": { name: "Blackout", ability: "Connected targets periodically discharge into their neighbours", frame: 38 },
  "voltage-driver": { name: "Overload", ability: "Repeated hits charge a target until it detonates", frame: 40 },
  "solstice": { name: "Binary Star", ability: "Generates two converging energy streams", frame: 42 },
  "shard-battery": { name: "Prism Array", ability: "Redirects fragments between nearby enemies", frame: 44 },
  "grenade-tube": { name: "Rolling Thunder", ability: "Grenades bounce before releasing secondary charges", frame: 46 },
  "seeker-swarm": { name: "Black Squadron", ability: "Missiles divide into smaller pursuit rockets", frame: 48 },
  "cryo-mortar": { name: "Absolute Zero", ability: "Creates expanding freezing impact zones", frame: 50 },
  "bunker-buster": { name: "Planet Cracker", ability: "Penetrates its target before a directional explosion", frame: 52 },
  "caustic-shell": { name: "Dead Earth", ability: "Leaves spreading corrosive pools", frame: 54 },
  "meteor-rack": { name: "Extinction Protocol", ability: "Hits call down three staggered incendiary blasts", frame: 56 },
  "concussion-drum": { name: "Siege Engine", ability: "Generates successive expanding pressure rings", frame: 58 },
  "reactor-vent": { name: "Meltdown", ability: "Periodically erupts around the pilot while hitting enemies", frame: 60 },
  "flamethrower": { name: "Dragon's Breath", ability: "Burning enemies leave short-lived fire trails", frame: 62 },
  "emberlance": { name: "Solar Flare", ability: "Pierced enemies erupt after a delay", frame: 64 },
  "cinder-fan": { name: "Firestorm", ability: "Overlapping flames form rotating fire pockets", frame: 66 },
  "sunray": { name: "Helios", ability: "Repeated hits on one target build up to 55% extra damage", frame: 68 },
  "torchline": { name: "Scorched Earth", ability: "Draws a persistent burning line through targets", frame: 70 },
  "cryo-lance": { name: "Permafrost", ability: "Hitting frozen enemies launches a fan of five shards", frame: 72 },
  "hoarfrost-scatter": { name: "Whiteout", ability: "Concentrated pellet hits create miniature blizzards", frame: 74 },
  "glacier-ward": { name: "Ice Citadel", ability: "Hits grant up to 2 temporary shield points every four seconds", frame: 76 },
  "cold-snap": { name: "Deep Winter", ability: "Periodically releases a rapidly expanding frost pulse", frame: 78 },
  "frostbite-array": { name: "Polar Vortex", ability: "Pulls chilled enemies towards a freezing centre", frame: 80 },
  "polar-beam": { name: "Glacial Rift", ability: "Leaves a damaging frozen fissure", frame: 82 },
  "glacier-drill": { name: "Icebreaker", ability: "Faster rounds pierce two more targets and split on frozen enemies", frame: 84 },
  "frost-wasp": { name: "Arctic Swarm", ability: "Summons returning crystalline projectiles", frame: 86 },
  "corrosive-lobber": { name: "Acid Rain", ability: "Acid globules split into smaller corrosive droplets", frame: 88 },
  "scourge-repeater": { name: "Pandemic", ability: "Defeated infected enemies transfer poison", frame: 90 },
  "bile-lance": { name: "Venomheart", ability: "Deals 75% extra damage to corroded enemies", frame: 92 },
  "brood-dart": { name: "Parasite Queen", ability: "Infected enemies release pursuing parasites", frame: 94 },
  "needle-storm": { name: "Black Thorn", ability: "Embedded needles detonate together", frame: 96 },
  "basilisk": { name: "Medusa", ability: "Concentrated venom temporarily immobilises ordinary enemies", frame: 98 },
  "hive-cloud": { name: "The Infestation", ability: "Toxic clouds follow heavily infected enemies", frame: 100 },
  "needle-choir": { name: "Death Chorus", ability: "Needles resonate between affected targets", frame: 102 },
  "spore-mine": { name: "Bloom of Ruin", ability: "Spore impacts leave three timed toxic bursts", frame: 104 },
  "patrol-blade": { name: "Vanguard", ability: "Every third swing launches a cutting wave", frame: 106 },
  "sawblade": { name: "Meat Grinder", ability: "Alternates between tight and expanded cutting orbits", frame: 108 },
  "combat-knife": { name: "Ghost Fang", ability: "Executes sufficiently weakened ordinary enemies", frame: 110 },
  "machete": { name: "Reaper", ability: "Consecutive kills temporarily increase swing speed", frame: 112 },
  "fire-axe": { name: "Infernal Cleaver", ability: "Heavy strikes split the ground with fire", frame: 114 },
  "shock-baton": { name: "Judgement", ability: "Charged strikes release a stunning electrical cone", frame: 116 },
  "breaching-maul": { name: "Earthshaker", ability: "Creates delayed seismic eruptions", frame: 118 },
  "plasma-saber": { name: "Starfall", ability: "Releases a delayed plasma burst at the point of contact", frame: 120 },
  "rime-cleaver": { name: "Frost Reaver", ability: "Frozen kills release circular shatter damage", frame: 122 },
  "blight-scythe": { name: "Pale Harvest", ability: "Harvests poisoned enemies for limited temporary shields", frame: 124 },
  "ice-pick": { name: "Cold Blood", ability: "Strikes against frozen enemies launch piercing spikes", frame: 126 },
  "arc-saw": { name: "Lightning Disc", ability: "Electrical arcs connect the blade to nearby targets", frame: 128 },
  "sun-wheel": { name: "Corona", ability: "Leaves a rotating trail of solar fire", frame: 130 },
  "winter-axe": { name: "Ragnarok", ability: "Every third strike on a target calls down a frost blast", frame: 132 },
  "venom-shiv": { name: "Widowmaker", ability: "Strikes against corroded enemies deal 75% extra damage", frame: 134 },
  "thunder-pike": { name: "Stormbreaker", ability: "Thrusts call down lightning along their path", frame: 136 },
  "tether-harpoon": { name: "Leviathan", ability: "Links targets and pulls lighter enemies together", frame: 138 },
  "sentry-stake": { name: "Fortress", ability: "Deploys an upgraded rotating defensive turret", frame: 140 },
  "auxiliary-drone": { name: "Valkyrie", ability: "Drone Controller rank III adds a second drone that hunts wounded enemies", frame: 142 },
} as const satisfies Record<WeaponId, {name:string; ability:string; frame:number}>;

export const contacts = [
  ...Object.keys(ENEMY_CATALOG),
  ...brood.map(([name])=>name.toLowerCase().replaceAll(" ","-")),
].map((id,index)=>{
  const sheet=index<12?"ascendancy-colonies":index<28?"ascendancy-foundry-life":index<38?"ascendancy-siege":"ascendancy-brood";
  const boss=sheet==="ascendancy-siege";
  const start=(index-(index<12?0:index<28?12:index<38?28:38))*(boss?64:32);
  const lengths=boss?[8,12,8,8,6,6,16]:[4,8,4,4,3,3,6];
  let cursor=start;
  const clips=lengths.map(length=>{
    const offset=cursor;
    cursor+=length;
    return {offset,length};
  });
  return {id,index,sheet,clips} as const;
});
