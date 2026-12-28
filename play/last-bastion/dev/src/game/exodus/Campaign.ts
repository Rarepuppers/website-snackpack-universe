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
  "Night Ferry",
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
  aftermath?: boolean;
  doctrine?: "Courier" | "Field lab";
  contract?: Contract;
  signed?: boolean;
  alternative?: WeaponId;
  order?: number[];
  priority?: Priority;
  notices?: string[];
  path?: string[];
  stories?: string[];
  pending?: { at: number; id: string };
  lastRole?: string;
  lastChoice?: number;
  lastChampion?: number;

  origin?: number;
  initial?: number[];
  hits?: Record<string, number>;
  loss?: string;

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
  ferryBest?: Summary;
  crossings?: number[];
  starts?: number;
  clears?: number;
  retries?: number;
  exits?: Record<string, number>;
  awards?: string[];
  last?: Summary;
  previous?: Summary;
  best?: Summary;
  weekly?: Summary;
  badge?: string;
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
    (fleet.run?.mode === "Night Ferry" &&
      (!Number.isInteger(fleet.run.turn) ||
        fleet.run.turn < 0 ||
        fleet.run.turn > 4 ||
        (fleet.run.path?.length ?? 0) !== fleet.run.turn ||
        (fleet.run.fight && !routes(fleet.run).includes(fleet.run.fight)))) ||
    !Array.isArray(fleet.log) ||
    !Array.isArray(fleet.endings) ||
    (fleet.run && (!regions[fleet.run.sector] || !modes.includes(fleet.run.mode)))
  )
    throw Error("Unknown fleet record");
  fleet.specs ??= {};
  fleet.stars ??= [];
  fleet.upgrades ??= [];
  fleet.favourites ??= [];
  fleet.memorial ??= [];
  fleet.starsByHero ??= {};
  if (fleet.run) {
    fleet.run.flags ??= [];
    fleet.run.stats ??= {};
  }
  return fleet;
}
export function start(seed: number, hero: string, level = 0, mode: Mode = "Campaign"): Run {
  return {
    aftermath: true,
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
export type Contract = "Lifeline" | "Light touch";
export type Priority = "Rescue" | "Fortify" | "Cure";
type Summary = Pick<
  Run,
  | "hero"
  | "mode"
  | "level"
  | "seed"
  | "turn"
  | "people"
  | "kit"
  | "limit"
  | "doctrine"
  | "contract"
  | "alternative"
  | "origin"
  | "path"
  | "loss"
  | "hits"
  | "signed"
  | "priority"
> & { outcome: string; reason: string; top: string; earnings: number[] };
export function commission(f: Fleet, r: Run) {
  f.run = r;
  if (r.mode === "Campaign") f.starts = (f.starts ?? 0) + 1;
  r.origin = r.sector;
  r.initial = [f.data, f.cores, f.marks];

  delete f.debrief;
  if (r.mode === "Weekly") {
    r.hero = "marine";
    r.level = 0;
    return;
  }
  r.flags = [...f.upgrades, ...(f.specs[r.hero] ?? [])];
  if (r.mode === "Campaign" && f.awards?.includes(r.hero)) {
    if (r.doctrine === "Courier") r.people += 6;
    if (r.doctrine === "Field lab") r.science++;
  }
  if (r.flags.includes("gunner")) r.guard++;
  if (r.flags.includes("biologist")) r.science++;
  if ((f.starsByHero[r.hero] ?? 0) >= 12) r.flags.push("quartermaster");
}
export function retry(f: Fleet) {
  const s = f.last!;
  const r = start(s.seed, s.hero, s.level, s.mode);
  Object.assign(r, {
    doctrine: s.doctrine,
    kit: s.kit,
    limit: s.limit,
    contract: s.contract,
    alternative: s.alternative,
    sector: s.origin ?? 0,
  });
  if (r.mode === "Campaign") f.retries = (f.retries ?? 0) + 1;
  commission(f, r);
}
export const week = () => Math.floor((Date.now() / 86400000 + 3) / 7);
export const weekRule = (seed: number) =>
  [
    "Blockade · 20% more ordinary enemies by threat budget",
    "Brownout · no service stops",
    "Armoured patrol · ranked contacts gain 20% health",
  ][seed % 3]!;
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
// Each berth has one distress call and one opportunity to refit.
export const berths = [
  ["Pier Nine", "The last dockhands are pushing a lifeboat through the wreckage.", "Escort", "Salvage"],
  ["Battery Hill", "Finch can cover the stairwell while the night shift climbs out.", "Defence", "Elite"],
  ["Ice Station", "Juno hears knocking inside a sealed cargo container.", "Salvage", "Horde"],
  ["Casting Hall", "A patrol has the furnace crew pinned behind the moulds.", "Champion", "Combat"],
] as const;
export function ferryPair(r: Run, turn = r.turn): [Mission, Mission] {
  const berth = berths[turn]!;
  return [
    berth[2],
    (r.seed >> turn) % 2 ? (["Combat", "Salvage", "Elite", "Mini-boss"] as const)[turn]! : berth[3],
  ];
}
export function ferryCount(r: Pick<Run, "path">) {
  return berths.filter((b, i) => r.path?.[i] === b[2]).length;
}
export const crossings = [
  [
    "Harbour lights",
    "Pier Nine rang the old shift bell. From orbit we could see the lights coming back on, one window at a time.",
  ],
  [
    "The last gun",
    "Finch turned the last battery away from the sea. The first ship through the gap was a fishing boat towing a hospital raft.",
  ],
  [
    "Open channel",
    "The ice went quiet. Juno left the channel open anyway. A minute later someone on the far side whistled the all-clear.",
  ],
] as const;
export function ferryGuardian(seed: number) {
  return seed % crossings.length;
}
export function schedule(r: Run, w = r.turn + 1): Mission {
  if (r.mode === "Night Ferry") return w >= 5 ? "Boss" : ferryPair(r, w - 1)[0];
  if (r.aftermath && r.mode === "Weekly") {
    if (w === 10) return "Boss";
    if (w === 3 || w === 7) return "Champion";
    return (["Combat", "Elite", "Horde", "Salvage", "Defence", "Combat", "Mini-boss"] as const)[
      (w + r.seed) % 7
    ]!;
  }
  if (r.mode === "Boss Rush" || r.mode === "Apex Hunts" || w % 10 === 0 || w === lengthOf(r)) return "Boss";
  if (w % 5 === 0) return "Mini-boss";
  if ([9, 14, 19].includes(w % 20)) return w % 20 === 19 || (r.seed + w) % 2 ? "Horde" : "Champion";
  if (w % 4 === 0) return "Elite";
  return "Combat";
}
export const lengthOf = (r: Run) =>
  r.mode === "Night Ferry"
    ? 5
    : r.mode === "Endless"
      ? Infinity
      : r.mode === "Boss Rush"
        ? 8
        : r.mode === "Apex Hunts"
          ? 3
          : r.mode === "Weekly"
            ? 10
            : r.limit;
export function champion(r: Run) {
  const i =
    (r.mode === "Night Ferry"
      ? r.seed
      : r.aftermath && r.mode === "Weekly"
        ? r.seed + (r.turn === 2 ? 0 : 2)
        : r.sector + r.branch + r.turn) % champions.length;
  return champions[r.aftermath && i === r.lastChampion ? (i + 1) % champions.length : i]!;
}
export function routes(r: Run): Mission[] {
  if (r.mode === "Night Ferry" && r.turn < 4) return ferryPair(r);
  if (!campaign(r)) return [schedule(r)];
  if (r.step === 1 && r.flags.includes("tow")) return ["Escort"];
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
  const column = Math.min(7, (r.order?.indexOf(r.sector) ?? r.sector) + 1);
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
  const weekly = !!r.aftermath && r.mode === "Weekly";
  const ferry = r.mode === "Night Ferry";
  const supported = r.mode === "Campaign" || ferry;
  const ferrySupport = ferry && r.level === 1;
  const starterSupport = !!r.aftermath && supported && (!r.level || ferrySupport);
  const siege = r.sector === 7 && campaign(r);
  const pressure =
    Number((r.order && r.turn >= 9 && r.turn < 12) || r.flags.includes("outbreak")) +
    r.level +
    (r.mode === "New Game+" ? 2 : r.mode === "Apex Hunts" ? 3 : 0);
  const budget = Math.min(240, (horde ? 96 : 34) + column * 8 + pressure * 10 + Math.floor(r.turn / 20) * 15);
  encounter.waves = [
    {
      ...wave,
      threatBudget:
        wave.kind === "ordinary"
          ? Math.round(
              budget *
                (ferry && encounter.objectiveMode ? (r.level === 0 ? 0.7 : 0.9) : 1) *
                (weekly && r.seed % 3 === 0
                  ? 1.2
                  : (horde && r.flags.includes("redirect") ? 0.65 : 1) *
                    (siege && r.priority === "Rescue" ? 0.75 : 1)),
            )
          : 0,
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
    ferrySupport,
    requireObjective: ferry && !!encounter.objectiveMode,
    weekly,
    aftermath: r.aftermath,
    tacticalSupport: starterSupport && r.hero === "tactician",
    scoutShield: starterSupport && r.hero === "scout",
    opening: !!r.aftermath && supported && horde && r.sector < 2 && !r.level,
    wave: r.turn + 1,
    threat: r.level,
    iron: r.mode === "Ironman",
    kit: weekly ? "bastion-service-rifle" : r.mode === "Custom" ? r.kit : r.alternative,
    row: boss && r.sector === 5 ? 5 : type === "Champion" ? champions.indexOf(champion(r)) : -1,
    title: boss ? sector[2] : type === "Champion" ? champion(r)[0] : type,
    scale: Math.max(
      0.55,
      (1 +
        pressure * 0.17 +
        Math.floor(r.turn / 20) * 0.25 +
        Number(r.flags.includes("nest")) * 0.15 -
        Math.min(4, r.guard) * 0.055) *
        (ferry && !r.level ? 0.85 : 1) *
        (weekly && r.seed % 3 === 2 && wave.kind !== "ordinary" ? 1.2 : 1) *
        (siege && r.priority === "Fortify" ? 0.8 : 1) *
        (siege && r.priority === "Cure" && boss && r.science >= 3 ? 0.7 : 1) *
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
  if (r.aftermath) {
    const reason =
      win && campaign(r)
        ? [
            "Fewer than twenty passengers reached the gate without a restored grid.",
            "Your passenger convoy cleared the gate before the grid could be rebuilt.",
            "Four working batteries kept the colony in human hands.",
            "The armed reactors overrode every other evacuation order.",
            "Three or more mutations let the Choir rewrite the fleet.",
            "At least forty survivors, three samples and two batteries carried the cure. Contamination stayed below three.",
          ][ending(r)]!
        : (r.loss ?? outcome);
    const summary: Summary = {
      outcome,
      reason,
      hero: r.hero,
      seed: r.seed,
      mode: r.mode,
      level: r.level,
      turn: r.turn,
      people: r.people,
      kit: r.kit,
      limit: r.limit,
      doctrine: r.doctrine,
      contract: r.contract,
      alternative: r.alternative,
      origin: r.origin,
      path: r.path,
      hits: r.hits,
      signed: r.signed,
      priority: r.priority,
      top: Object.entries(r.stats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, d]) => WEAPON_CATALOG[id as WeaponId]?.displayName + " " + Math.round(d))
        .join(" · "),
      earnings: [f.data, f.cores, f.marks].map((v, i) => v - (r.initial?.[i] ?? 0)),
    };
    if (r.mode === "Campaign") {
      if (win) f.clears = (f.clears ?? 0) + 1;
      else if (outcome === "Extracted") {
        const exits = (f.exits ??= {});
        const name = regions[r.sector]![0];
        exits[name] = (exits[name] ?? 0) + 1;
      }
    }
    if (r.mode === "Night Ferry" && win) {
      const count = ferryCount(r);
      const records = (f.crossings ??= []);
      if (count >= 3 && !records.includes(r.sector)) records.push(r.sector);
      summary.reason =
        count +
        " of 4 crews home. " +
        (count === 4
          ? "All hands accounted for. Dawn livery available in Command HQ."
          : "Take a distress call instead of a refit to bring another crew home.");
      const best = f.ferryBest;
      if (!best || count > ferryCount(best) || (count === ferryCount(best) && r.level > best.level))
        f.ferryBest = summary;
      if (count === 4 && !(f.awards ??= []).includes("Dawn")) f.awards.push("Dawn");
    }
    f.previous = f.last;
    f.last = summary;
    if (
      r.mode === "Campaign" &&
      (!f.best || r.turn > f.best.turn || (r.turn === f.best.turn && r.people > f.best.people))
    )
      f.best = summary;
    if (r.mode === "Weekly" && (f.weekly?.seed !== r.seed || r.turn > f.weekly.turn)) f.weekly = summary;
  }
  f.debrief = outcome;
  delete f.run;
}
export function resolve(
  f: Fleet,
  won: boolean,
  build: ExpeditionBuildSnapshot,
  max = 12,
  damage: Readonly<Partial<Record<WeaponId, number>>> = {},
) {
  const r = f.run!;
  if (r.aftermath) {
    const path = (r.path ??= []);
    if (campaign(r) && r.step === 1) path.push(regions[r.sector]![0]);
    path.push(r.fight!);
    if (path.length > 32) path.shift();
  }
  if (!won) {
    finish(f, "Convoy lost");
    return;
  }
  r.build = build;
  r.max = max;
  const type = r.fight!;
  if (r.aftermath) {
    if (type === "Champion") r.lastChampion = champions.indexOf(champion(r));
    if (type === "Horde") r.flags = r.flags.filter((x) => x !== "redirect");
    if (type === "Escort" && r.flags.includes("tow")) {
      r.flags = r.flags.filter((x) => x !== "tow");
      r.pending = { at: r.turn + 3, id: "workshop" };
    }
    r.flags = r.flags.filter((x) => x !== "outbreak");
    if (
      !r.signed &&
      r.contract &&
      ((r.contract === "Light touch" &&
        type === "Champion" &&
        Object.entries(damage).some(
          ([id, d]) => d > 0 && WEAPON_CATALOG[id as WeaponId]?.weaponClass === "light",
        )) ||
        (r.contract === "Lifeline" && (type === "Rescue" || type === "Escort") && r.people >= 12))
    ) {
      r.signed = true;
      const awards = (f.awards ??= []);
      for (const unlock of [r.hero, r.contract]) if (!awards.includes(unlock)) awards.push(unlock);
      f.badge = r.contract;
      f.log.unshift("Contract complete · " + r.contract + " · new pilot log and livery");
    }
    if (r.flags.includes("repair") && type === "Boss" && r.turn >= 8)
      build.health = Math.min(max, build.health + 2);
  }
  r.turn++;
  if (r.mode === "Endless") f.record = Math.max(f.record, r.turn);
  f.starsByHero[r.hero] = (f.starsByHero[r.hero] ?? 0) + 1;
  const boss = type === "Boss";
  if (r.mode === "Night Ferry" && !boss) {
    if (type === ferryPair(r, r.turn - 1)[0]) r.people += 10;
    else {
      build.health = Math.min(max, build.health + 3);
      if (build.weapons[0]) build.weapons[0].tier = Math.min(5, build.weapons[0].tier + 1);
    }
  } else if (type === "Rescue" || type === "Escort") r.people += 10;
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
  if (r.flags.includes("strip")) {
    build.scrap += 35;
    r.flags = r.flags.filter((x) => x !== "strip");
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
      r.sector = r.order?.[r.turn / 3] ?? r.sector + 1;
    } else r.step++;
  } else {
    if (r.turn >= lengthOf(r)) {
      finish(f, r.mode + " complete", true);
      return;
    }
    r.sector =
      r.mode === "Night Ferry"
        ? r.turn === 4
          ? ferryGuardian(r.seed)
          : r.turn
        : r.mode === "Boss Rush"
          ? r.turn
          : r.mode === "Apex Hunts"
            ? [3, 6, 7][r.turn]!
            : r.mode === "Custom"
              ? r.sector
              : Math.min(7, Math.floor((r.turn * 8) / Math.min(20, lengthOf(r))));
  }
}
export function chooseEvent(r: Run, choice: number) {
  const incident = currentCall(r);
  if (r.aftermath) {
    (r.stories ??= []).push(incident.title);
    r.lastRole = incident.flag;
    r.lastChoice = choice;
  }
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
    case "Field medicine":
      if (
        r.mode !== "Night Ferry" ||
        r.science < 1 ||
        b.health >= r.max ||
        r.flags.includes("stop-" + r.turn)
      )
        return;
      r.science--;
      b.health = Math.min(r.max, b.health + 4);
      break;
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

// Sector order and transmissions are part of the checkpoint. Opening the bridge is read-only.
export function currentCall(r: Run) {
  if (!r.aftermath) return dispatch(r.sector, r.seed);
  const candidates = Array.from({ length: 6 }, (_, i) => dispatch(r.sector, r.seed + i));
  const wants = ["clinic", "gunner", "biologist"].filter((flag) =>
    flag === "clinic"
      ? r.build && r.build.health < r.max / 2
      : flag === "gunner"
        ? r.guard === 0 && r.turn >= 6
        : r.science < 2 && r.turn >= 12,
  );
  for (const flag of wants) {
    if (!r.flags.includes(flag) && flag !== r.lastRole) return candidates.find((d) => d.flag === flag)!;
  }
  return (
    candidates.find((d) => !r.flags.includes(d.flag) && d.flag !== r.lastRole) ??
    candidates.find((d) => d.flag !== r.lastRole)!
  );
}
export function chart(r: Run, foundry: boolean) {
  r.order = foundry ? [0, 1, 3, 2, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  r.sector = r.order[2]!;
  r.flags.push(foundry ? "repair" : "radar");
}
export function directive(r: Run, p: Priority) {
  r.priority = p;
  if (p === "Rescue") r.people += 8;
  if (p === "Fortify") r.guard++;
  if (p === "Cure") r.science++;
}
export type Signal = { title: string; body: string; options: [string, string, () => void][] };
export function signal(r: Run): Signal | undefined {
  if (!r.aftermath || !campaign(r) || r.fight) return;
  const flags = r.flags,
    b = r.build;
  const message = (title: string, body: string, options: Signal["options"]): Signal => ({
    title,
    body,
    options: options.map(([name, desc, act]) => [
      name,
      desc,
      () => {
        delete r.pending;
        (r.stories ??= []).push(title);
        (r.notices ??= []).push(title + " · " + name);
        act();
      },
    ]),
  });
  const later = (id: string) => {
    r.pending = { at: r.turn + 3, id };
  };
  if (r.pending && r.turn >= r.pending.at && b) {
    switch (r.pending.id) {
      case "workshop":
        return message(
          "The shutters rise",
          "Inez has the stronghold workshop running. There is time for one job.",
          [
            [
              "Tune the lead weapon",
              "Gain one tier, up to tier five.",
              () => {
                const w = b.weapons[0];
                if (w) w.tier = Math.min(5, w.tier + 1);
              },
            ],
            [
              "Patch the hull",
              "Repair to full health.",
              () => {
                b.health = r.max;
              },
            ],
          ],
        );
      case "beacon":
        return message(
          "Borrowed orders",
          "The Fallen still recognise Juno’s stolen code. One transmission left.",
          [
            ["Divert the patrol", "Reduce the next Horde budget by 35%.", () => flags.push("redirect")],
            [
              "Open their stores",
              "Recover 60 scrap.",
              () => {
                b.scrap += 60;
              },
            ],
          ],
        );
      case "medics":
        return message("All clear", "Sato’s patients are walking again. The survivors volunteer for duty.", [
          [
            "Join the clinic",
            "Restore 4 HP and gain a sample.",
            () => {
              b.health = Math.min(r.max, b.health + 4);
              r.science++;
            },
          ],
          [
            "Crew the guns",
            "Restore one battery.",
            () => {
              r.guard++;
            },
          ],
        ]);
      case "leak":
        return message(
          "Containment breach",
          "The sealed pod is cracking. Sato has minutes before the vents open.",
          [
            [
              "Purge the lab",
              "Destroy one sample to protect the fleet.",
              () => {
                r.science = Math.max(0, r.science - 1);
              },
            ],
            ["Save the research", "Face one extra threat level next battle.", () => flags.push("outbreak")],
          ],
        );
      case "cache":
        return message("A light in the Hive", "Pax used your fuel to bring the last ferry through.", [
          [
            "Board the families",
            "Gain 12 civilians.",
            () => {
              r.people += 12;
            },
          ],
          [
            "Take the cargo",
            "Gain 55 scrap.",
            () => {
              b.scrap += 55;
            },
          ],
        ]);
    }
  }
  if (r.step !== 1 || r.turn % 6 || r.stories?.includes("link-" + r.turn)) return;
  const offer = (title: string, body: string, options: Signal["options"]) => {
    const choices: Signal["options"] = [
      ...options,
      ["Pass the signal", "Continue without cost or reward.", () => {}],
    ];
    return message(
      title,
      body,
      choices.map(([a, d, act]) => [
        a,
        d,
        () => {
          r.stories!.push("link-" + r.turn);
          act();
        },
      ]),
    );
  };
  if (r.turn === 0)
    return offer(
      "Silent convoy",
      "A disabled workshop drifts under the colony guns. Inez asks for a tow before the Brood reach her.",
      [
        [
          "Tow the workshop",
          "Replace this Horde choice with an escort. Reach the stronghold for a free workshop visit.",
          () => flags.push("tow"),
        ],
        [
          "Strip the transport",
          "Recover 35 scrap after the first battle. Lose the workshop.",
          () => flags.push("strip"),
        ],
      ],
    );
  if (!b) return;
  if (r.turn === 6)
    return offer(
      "Counterfeit beacon",
      flags.includes("signals")
        ? "Juno recognises a Fallen ambush and can copy its codes."
        : "A rescue beacon is repeating an old military order.",
      [
        ...(flags.includes("signals") || r.science
          ? [
              [
                "Intercept orders",
                flags.includes("signals")
                  ? "Juno can redirect a patrol next sector for free."
                  : "Spend one sample to decode a command for next sector.",
                () => {
                  if (!flags.includes("signals")) r.science--;
                  later("beacon");
                },
              ] as Signal["options"][number],
            ]
          : []),
        [
          "Board the decoy",
          "Recover a relic if available. The ambush raises the next threat by one.",
          () => {
            const relic = stock(r);
            if (relic) b.relicIds = [...(b.relicIds ?? []), relic.id];
            flags.push("outbreak");
          },
        ],
      ],
    );
  if (r.turn === 12)
    return offer(
      "Quarantine",
      "Sato’s crew are coughing through their masks. The lab wants the pod sealed.",
      [
        ...(b.health > 2
          ? [
              [
                "Share medical supplies",
                "Spend 2 HP to save six patients. They can help next sector.",
                () => {
                  b.health -= 2;
                  r.people += 6;
                  later("medics");
                },
              ] as Signal["options"][number],
            ]
          : []),
        [
          "Seal the pod",
          "Take two samples. Containment may fail next sector.",
          () => {
            r.science += 2;
            later("leak");
          },
        ],
      ],
    );
  return offer("Last ferry", "Pax is pinned under the launch ramp. The reserve tug needs fuel.", [
    ...(b.scrap >= 30
      ? [
          [
            "Fuel the tug",
            "Spend 30 scrap. Pax can reach the gate with passengers or supplies.",
            () => {
              b.scrap -= 30;
              later("cache");
            },
          ] as Signal["options"][number],
        ]
      : []),
    [
      "Recover the transmitter",
      "Gain one sample. Leave the ferry behind.",
      () => {
        r.science++;
      },
    ],
  ]);
}
