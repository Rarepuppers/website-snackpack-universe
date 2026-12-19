import { startExpeditionRun, type ExpeditionBuildSnapshot } from "../expedition/ExpeditionRun";
import { expeditionEncounterForNode } from "../expedition/ExpeditionEncounter";
import { ELITE_KINDS } from "../combat/EliteCadence";
import type { LocalSaveStore } from "../save/LocalSaveStore";
import type { BossKind, MiniBossKind, Mutation } from "../combat/CombatSimulation";
import { RELIC_CATALOG, ARTIFACT_CATALOG } from "../content/relicCatalog";
import { isHeroId } from "../hero/HeroCatalog";
import { WEAPON_CATALOG, type WeaponId } from "../content/weaponCatalog";
import { missions, dispatch } from "./Dispatch";

export const regions = [
  [
    "Outer Colony",
    "bastion-standard",
    "Brood Warden",
    "brood-warden",
    "Rescue the families waiting under the landing lights.",
    "The Brood",
  ],
  [
    "Military Stronghold",
    "bastion-logistics",
    "Siege Crusher",
    "siege-crusher",
    "Bring the orbital batteries back online.",
    "The Fallen",
  ],
  [
    "Frozen Relay",
    "arctic-relay",
    "Storm Regent",
    "storm-regent",
    "Send the evacuation code before the ice closes in.",
    "The Foundry",
  ],
  [
    "Industrial Foundry",
    "machine-foundry",
    "Foundry Sovereign",
    "foundry-sovereign",
    "Steal the drive housings for the civilian fleet.",
    "The Foundry",
  ],
  [
    "Research Complex",
    "science-wing",
    "Abomination Prime",
    "abomination-prime",
    "Trace the first infection through the laboratory logs.",
    "The Ascended",
  ],
  [
    "Toxic Wasteland",
    "toxic-bloom",
    "Plague Mother",
    "nest-weaver",
    "Recover fuel and isolate the last viable spore sample.",
    "The Brood",
  ],
  [
    "Alien Hive",
    "alien-hive",
    "The Choir",
    "the-choir",
    "Break the signal linking a billion minds.",
    "The Ascended",
  ],
  [
    "The Last Bastion",
    "void-approach",
    "Bastion Eater",
    "bastion-eater",
    "Keep the launch corridor open until the final ship clears.",
    "The Fallen",
  ],
] as const;
export const champions = [
  ["Varkos", "leech", "Drains nearby targets. Keep your distance."],
  ["Unit 07", "sniper", "A targeting beam gives away the execution shot."],
  ["Hollow Captain", "brood", "Calls reinforcements. Clear the flank."],
  ["Mother of Embers", "barrage", "Sidestep her spread of burning shells."],
  ["Iron Maw", "shield", "Break its shield and isolate it from allies."],
] as const;
export const modes = [
  "Campaign",
  "Long Drop",
  "Boss Rush",
  "Weekly",
  "Custom",
  "Ironman",
  "Endless",
  "New Game+",
  "Apex Hunts",
] as const;
export type Mode = (typeof modes)[number];
export const levels = ["Recruit", "Veteran", "Hostile", "Nightmare", "Extinction", "Apocalypse"];
export type Mission =
  | "Horde"
  | "Champion"
  | "Boss"
  | "Combat"
  | "Elite"
  | "Mini-boss"
  | "Rescue"
  | "Escort"
  | "Defence"
  | "Liberation"
  | "Salvage";
export type Run = {
  seed: number;
  step: number;
  sector: number;
  people: number;
  guard: number;
  science: number;
  changed: number;
  hero: string;
  level: number;
  build: ExpeditionBuildSnapshot | null;
  fight?: Mission;
  mode: Mode;
  turn: number;
  flags: string[];
  max: number;
  limit: number;
  kit: WeaponId;
  branch: number;
  stats: Record<string, number>;
  launched?: boolean;
};
export type Fleet = {
  version: 1;
  run?: Run;
  data: number;
  cores: number;
  log: string[];
  endings: string[];
  upgrades: string[];
  stars: string[];
  marks: number;
  starsByHero: Record<string, number>;
  favourites: string[];
  record: number;
  memorial: string[];
  specs: Record<string, string[]>;
  debrief?: string;
};
export function empty(): Fleet {
  return {
    version: 1,
    data: 0,
    cores: 0,
    log: [],
    endings: [],
    upgrades: [],
    stars: [],
    marks: 0,
    starsByHero: {},
    favourites: [],
    record: 0,
    memorial: [],
    specs: {},
  };
}
export function read(store: LocalSaveStore): Fleet {
  const encoded = store.load().exodus;
  if (!encoded) return empty();
  const fleet = JSON.parse(encoded) as Fleet;
  if (fleet.run && !isHeroId(fleet.run.hero)) throw Error("Unknown pilot");
  if (
    fleet.version !== 1 ||
    !Array.isArray(fleet.log) ||
    !Array.isArray(fleet.endings) ||
    (fleet.run && (!regions[fleet.run.sector] || !modes.includes(fleet.run.mode)))
  )
    throw Error("Unknown fleet record");
  fleet.specs ??= {};
  return fleet;
}
export function start(seed: number, hero: string, level = 0, mode: Mode = "Campaign"): Run {
  return {
    seed,
    hero,
    step: 0,
    sector: 0,
    people: 0,
    guard: 0,
    science: 0,
    changed: 0,
    level,
    mode,
    turn: 0,
    flags: [],
    max: 12,
    limit: 20,
    kit: "bastion-service-rifle",
    branch: 0,
    stats: {},
    build: null,
  };
}
export const campaign = (r: Run) => ["Campaign", "Ironman", "New Game+"].includes(r.mode);
export function key(r: Run) {
  return [r.seed, r.sector, r.step, r.fight, r.turn].join("-");
}
export function sortie(r: Run) {
  return (
    "?screen=game&sortie=" +
    key(r) +
    "&theme=" +
    regions[r.sector]![1] +
    "&hero=" +
    encodeURIComponent(r.hero)
  );
}
export function schedule(r: Run, w = r.turn + 1): Mission {
  if (r.mode === "Boss Rush" || r.mode === "Apex Hunts" || w % 10 === 0 || w === lengthOf(r)) return "Boss";
  if (w % 5 === 0) return "Mini-boss";
  if ([9, 14, 19].includes(w % 20)) return w % 20 === 19 || (r.seed + w) % 2 ? "Horde" : "Champion";
  if (w % 4 === 0) return "Elite";
  return "Combat";
}
export const lengthOf = (r: Run) =>
  r.mode === "Endless"
    ? Infinity
    : r.mode === "Boss Rush"
      ? 8
      : r.mode === "Apex Hunts"
        ? 3
        : r.mode === "Weekly"
          ? 10
          : r.limit;
export const champion = (r: Run) => champions[(r.sector + r.branch + r.turn) % champions.length]!;
export function routes(r: Run): Mission[] {
  if (!campaign(r)) return [schedule(r)];
  if (r.step === 1)
    return [
      "Horde",
      (["Escort", "Defence", "Liberation", "Salvage", "Rescue"] as const)[(r.seed + r.sector) % 5]!,
    ];
  if (r.step === 2) return ["Champion", r.branch ? "Elite" : "Mini-boss"];
  return ["Boss"];
}
export function sets(r: Run) {
  const types: Record<string, number> = {};
  for (const w of r.build?.weapons ?? []) {
    const type = WEAPON_CATALOG[w.weaponId as WeaponId]?.damageType;
    if (type) types[type] = (types[type] ?? 0) + 1;
  }
  return Object.keys(types).filter((t) => types[t]! >= 2);
}
export function combatContext(r: Run) {
  const run = startExpeditionRun(r.seed, 0, true, 2);
  run.state.build = r.build;
  const sector = regions[r.sector]!;
  const column = Math.min(7, r.sector + 1);
  const type = r.fight!;
  const boss = type === "Boss";
  const major = ["the-choir", "foundry-sovereign", "bastion-eater"].includes(sector[3]);
  const kind = boss
    ? major
      ? "boss"
      : "mini-boss"
    : type === "Mini-boss"
      ? "mini-boss"
      : type === "Champion" || type === "Elite"
        ? "elite"
        : type === "Liberation"
          ? "liberation"
          : "combat";
  const encounter = expeditionEncounterForNode(
    r.seed,
    { type: kind, column, id: r.turn + 1, themeId: sector[1], lane: 2, next: [], chartVersion: 2 },
    0,
  );
  const wave = { ...encounter.waves[encounter.waves.length - 1]! };
  encounter.objectiveMode =
    type === "Escort" || type === "Rescue"
      ? "escort"
      : type === "Defence"
        ? "deny"
        : type === "Salvage"
          ? "collect"
          : null;
  encounter.eliteKind = wave.eliteKind =
    kind === "elite" ? ELITE_KINDS[(r.seed + r.turn) % ELITE_KINDS.length]! : null;
  encounter.miniBossKind = wave.miniBossKind =
    kind === "mini-boss"
      ? boss
        ? r.sector === 5
          ? "brood-warden"
          : (sector[3] as MiniBossKind)
        : wave.miniBossKind
      : null;
  encounter.bossKind = kind === "boss" ? (sector[3] as BossKind) : null;
  const horde = type === "Horde";
  const pressure = r.level + (r.mode === "New Game+" ? 2 : r.mode === "Apex Hunts" ? 3 : 0);
  const budget = Math.min(240, (horde ? 96 : 34) + column * 8 + pressure * 10 + Math.floor(r.turn / 20) * 15);
  encounter.waves = [
    {
      ...wave,
      threatBudget: wave.kind === "ordinary" ? budget : 0,
      timerEndsWave: wave.kind === "ordinary",
      spawnCadenceMultiplier: Math.min(2, (horde ? 1.6 : 1) + pressure * 0.13),
    },
  ];
  const mutant: Mutation | undefined =
    type === "Champion"
      ? champion(r)[1]
      : boss && r.sector === 5
        ? "venom"
        : pressure >= 3 || r.mode === "Weekly"
          ? "spines"
          : undefined;
  encounter.exodus = {
    wave: r.turn + 1,
    threat: r.level,
    iron: r.mode === "Ironman",
    kit: r.mode === "Custom" ? r.kit : undefined,
    row: boss && r.sector === 5 ? 5 : type === "Champion" ? champions.indexOf(champion(r)) : -1,
    title: boss ? sector[2] : type === "Champion" ? champion(r)[0] : type,
    scale: Math.max(
      0.55,
      (1 +
        pressure * 0.17 +
        Math.floor(r.turn / 20) * 0.25 +
        Number(r.flags.includes("nest")) * 0.15 -
        Math.min(4, r.guard) * 0.055) *
        (boss && r.sector === 5 ? 6 : 1) *
        (r.sector === 0 && pressure === 0 ? 0.74 : 1),
    ),
    mutant,
    plague: boss && r.sector === 5,
    apex: r.mode === "Apex Hunts" || pressure >= 5,
    bonus: sets(r).length,
    guard: r.guard,
  };
  return { run, encounter };
}
export const finales = [
  [
    "The Last Stand",
    "One shuttle slips past the burning gate. Its children carry the names of those who held it.",
  ],
  [
    "Exodus",
    "The colony beacons wink out behind the fleet. On the bridge, a child maps the first star of their new home.",
  ],
  [
    "Reclamation",
    "The batteries turn as one and cut the swarm in two. The fleet circles back. Bastion is a home again.",
  ],
  [
    "Scorched Earth",
    "The reactors light the horizon. The Hive dies with the city, and nobody on the bridge looks back.",
  ],
  [
    "Ascension",
    "The voices fall silent. Then you hear them breathing with you. Humanity crosses the gate changed.",
  ],
  [
    "A New Dawn",
    "The cure travels along the Choir’s own signal. Across the colonies the lost answer by name. The fleet turns back to collect them.",
  ],
] as const;
export function ending(r: Run) {
  return r.flags.includes("burn")
    ? 3
    : r.changed >= 3
      ? 4
      : r.people >= 40 && r.science >= 3 && r.guard >= 2
        ? 5
        : r.guard >= 4
          ? 2
          : r.people >= 20
            ? 1
            : 0;
}
export function finish(f: Fleet, outcome: string, win = false) {
  const r = f.run!;
  f.log.unshift(outcome + " · " + r.hero + " · " + r.turn + " battles · " + r.people + " rescued");
  f.log = f.log.slice(0, 30);
  if (!win && outcome !== "Extracted") f.memorial = [f.log[0]!, ...f.memorial].slice(0, 16);
  if (win) {
    const mark = r.hero + " / " + levels[r.level];
    if (campaign(r) && !f.stars.includes(mark)) f.stars.push(mark);
    if (campaign(r) && !f.endings.includes(outcome)) f.endings.push(outcome);
  }
  f.debrief = outcome;
  delete f.run;
}
export function resolve(f: Fleet, won: boolean, build: ExpeditionBuildSnapshot, max = 12) {
  const r = f.run!;
  if (!won) {
    finish(f, "Convoy lost");
    return;
  }
  r.build = build;
  r.max = max;
  const type = r.fight!;
  r.turn++;
  if (r.mode === "Endless") f.record = Math.max(f.record, r.turn);
  f.starsByHero[r.hero] = (f.starsByHero[r.hero] ?? 0) + 1;
  const boss = type === "Boss";
  if (type === "Rescue" || type === "Escort") r.people += 10;
  if (type === "Defence" || type === "Liberation") r.guard++;
  if (type === "Salvage") r.science++;
  build.scrap = Math.floor(build.scrap) + (type === "Horde" ? 45 : type === "Salvage" ? 55 : 15);
  if (type === "Champion" || type === "Mini-boss" || type === "Elite") {
    const pool = RELIC_CATALOG.filter((a) => !build.relicIds?.includes(a.id));
    const reward = pool[(r.seed + r.turn) % pool.length];
    if (reward) {
      build.relicIds = [...(build.relicIds ?? []), reward.id];
      f.log.unshift("Recovered " + reward.name);
    }
  }
  if (boss) {
    f.cores++;
    const gun = build.weapons[0];
    if (gun) gun.tier = Math.min(5, gun.tier + 1);
    build.health = Math.min(max, build.health + 4);
  }
  if (r.flags.includes("engineer")) build.scrap += 8;
  if (r.flags.includes("clinic")) build.health = Math.min(max, build.health + 1);
  if (r.flags.includes("triage") && build.health < max * 0.45) build.health = Math.min(max, build.health + 2);
  if (r.flags.includes("hunter") && type === "Champion") f.data += 2;
  if (r.flags.includes("scavenger") && type === "Horde") build.scrap += 20;
  if (r.flags.includes("nest")) r.flags = r.flags.filter((k) => k !== "nest");
  f.data += type === "Champion" ? 3 : 1;
  f.marks += boss ? 5 : 1;
  f.log.unshift(type + " cleared · " + regions[r.sector]![0]);
  f.log = f.log.slice(0, 30);
  delete r.fight;
  delete r.launched;
  if (campaign(r)) {
    if (boss && r.sector === 7) {
      finish(f, finales[ending(r)]![0], true);
      return;
    }
    if (boss) {
      r.step = 0;
      r.sector++;
    } else r.step++;
  } else {
    if (r.turn >= lengthOf(r)) {
      finish(f, r.mode + " complete", true);
      return;
    }
    r.sector =
      r.mode === "Boss Rush"
        ? r.turn
        : r.mode === "Apex Hunts"
          ? [3, 6, 7][r.turn]!
          : r.mode === "Custom"
            ? r.sector
            : Math.min(7, Math.floor((r.turn * 8) / Math.min(20, lengthOf(r))));
  }
}
export function chooseEvent(r: Run, choice: number) {
  const incident = dispatch(r.sector, r.seed);
  if (choice === 0) {
    r.people += 12;
    if (incident.flag === "biologist") r.science += 2;
    if (incident.flag === "gunner") r.guard++;
    if (!r.flags.includes(incident.flag)) r.flags.push(incident.flag);
  } else if (choice === 1) {
    r.guard++;
    r.science++;
    if (r.build) r.build.scrap += 15;
  } else if (choice === 2) {
    r.changed++;
    r.science += 2;
    r.flags.push("nest");
  } else if (choice === 3) r.flags.push("burn");
  else {
    r.flags.push("nest");
    if (r.build) r.build.scrap += 40;
  }
  r.branch = choice;
  r.step++;
}
export function stock(r: Run) {
  const pool = RELIC_CATALOG.filter((a) => !r.build?.relicIds?.includes(a.id));
  return pool[(r.seed + r.turn) % pool.length];
}
export function service(r: Run, name: string) {
  const b = r.build!;
  switch (name) {
    case "Medical":
      b.health = r.max;
      break;
    case "Research":
      r.science++;
      break;
    case "Safe Haven":
      b.health = Math.min(r.max, b.health + 3);
      r.people += 5;
      break;
    case "Shrine":
      b.health = Math.max(1, b.health - 2);
      r.guard += 2;
      break;
    case "Anomaly":
      r.changed++;
      b.equippedArtifactId = ARTIFACT_CATALOG[(r.seed + r.turn) % ARTIFACT_CATALOG.length]!.id;
      break;
    case "Secret":
      r.people += 8;
      r.science++;
      break;
    case "Armoury":
      if (b.weapons[0]) b.weapons[0].tier = Math.min(5, b.weapons[0].tier + 1);
      break;
    case "Shop": {
      const item = stock(r);
      if (item) b.relicIds = [...(b.relicIds ?? []), item.id];
      break;
    }
  }
  r.flags.push("stop-" + r.turn);
}
export { missions, dispatch };
