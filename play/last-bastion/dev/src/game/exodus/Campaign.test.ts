import { describe, it, expect } from "vitest";
import {
  ferryCount,
  ferryGuardian,
  campaign,
  signal,
  chart,
  directive,
  commission,
  retry,
  champion,
  currentCall,
  type Run,
  chooseEvent,
  combatContext,
  dispatch,
  empty,
  ending,
  finish,
  levels,
  modes,
  read,
  regions,
  resolve,
  routes,
  schedule,
  service,
  sets,
  start,
  type Mission,
} from "./Campaign";
import { LocalSaveStore } from "../save/LocalSaveStore";
import { CombatSimulation } from "../combat/CombatSimulation";
import { expeditionBuildFromCombatSnapshot } from "../expedition/ExpeditionBuildSnapshot";
const build = () => ({
  health: 9,
  shield: 0,
  level: 1,
  experience: 0,
  scrap: 0,
  weapons: [{ weaponId: "marauder-ar", tier: 1 }],
  upgrades: [],
});
describe("Exodus", () => {
  it("can reach every ending through playable choices", () => {
    const outcomes = new Set<number>();
    for (const sequence of ["44444444", "00444444", "11114444", "11111113", "22244444", "01010100"]) {
      const f = empty(),
        r = (f.run = start(7, "marine"));
      for (const n of sequence) {
        if (r.turn === 6) chart(r, true);
        if (r.turn === 12) directive(r, "Cure");
        chooseEvent(r, Number(n));
        signal(r)?.options.at(-1)![2]();
        for (const fight of ["Horde", "Champion", "Boss"] as const) {
          expect(routes(r)).toContain(fight);
          r.fight = fight;
          const { encounter } = combatContext(r);
          expect(encounter.waves.length).toBe(1);
          resolve(f, true, r.build ?? build());
        }
      }
      outcomes.add(ending(r));
      expect(f.endings).toHaveLength(1);
      expect(f.run).toBeUndefined();
      expect(f.cores).toBe(8);
    }
    expect(outcomes.size).toBe(6);
  });
  it("offers 48 distinct seeded signals", () => {
    const names = regions.flatMap((_, i) => Array.from({ length: 6 }, (_, n) => dispatch(i, n).title));
    expect(new Set(names).size).toBe(48);
  });
  it("preserves Expedition, account settings and Daily records through an Exodus checkpoint", () => {
    const disk = new Map<string, string>();
    const storage = {
      getItem: (key: string) => disk.get(key) ?? null,
      setItem: (key: string, value: string) => {
        disk.set(key, value);
      },
    };
    const old = new LocalSaveStore(storage);
    old.updateSettings({ soundEnabled: false });
    const before = old.load();
    const fleet = empty();
    fleet.run = start(21, "medic");
    expect(old.saveExodus(JSON.stringify(fleet))).toBe(true);
    const restored = new LocalSaveStore(storage);
    expect(read(restored)).toEqual(fleet);
    expect(restored.load()).toEqual({ ...before, exodus: JSON.stringify(fleet) });
    storage.setItem = () => {
      throw Error("quota");
    };
    expect(restored.saveExodus(JSON.stringify(empty()))).toBe(false);
    expect(read(restored)).toEqual(fleet);
  });
  it("launches all combat contracts with the intended objective and rank", () => {
    for (const type of [
      "Rescue",
      "Escort",
      "Defence",
      "Salvage",
      "Liberation",
      "Elite",
      "Champion",
      "Horde",
      "Mini-boss",
      "Boss",
      "Combat",
    ] as Mission[]) {
      const r = start(213, "marine");
      r.fight = type;
      const { encounter } = combatContext(r);
      const sim = new CombatSimulation({ expeditionEncounter: encounter, fieldRules: true, seed: r.seed });
      const s = sim.snapshot();
      if (type === "Defence") expect(s.denyObjective).toBeTruthy();
      if (type === "Escort" || type === "Rescue") expect(s.escortObjective).toBeTruthy();
      if (type === "Salvage") expect(s.collectObjective).toBeTruthy();
      if (type === "Champion") expect(s.enemies[0]?.mutation).toBeTruthy();
      if (type === "Horde") expect(encounter.waves[0]?.timerEndsWave).toBe(true);
      if (type === "Boss") expect(s.enemies[0]?.type).toBe("brood-warden");
    }
  });
  it("restores inventory and health across the real simulation boundary", () => {
    const f = empty(),
      r = (f.run = start(7, "marine"));
    r.fight = "Horde";
    const encounter = combatContext(r).encounter;
    const b = expeditionBuildFromCombatSnapshot(
      new CombatSimulation({ expeditionEncounter: encounter, fieldRules: true }).snapshot(),
    );
    resolve(f, true, b);
    service(r, "Armoury");
    r.fight = "Champion";
    const next = new CombatSimulation({
      expeditionEncounter: combatContext(r).encounter,
      fieldRules: true,
      startingBuild: r.build,
    }).snapshot();
    expect(next.securedScrap).toBe(b.scrap);
    expect(next.weaponInventory.rack.find((s) => s.tile)?.tile?.tier).toBe(2);
    expect(next.playerHealth).toBe(b.health);
  });
  it("keeps a 20-wave timeline and resolves operations independently", () => {
    for (const mode of modes) {
      const f = empty(),
        r = (f.run = start(7, "marine", 0, mode));
      if (campaign(r)) continue;
      const count =
        mode === "Night Ferry"
          ? 5
          : mode === "Weekly"
            ? 10
            : mode === "Apex Hunts"
              ? 3
              : mode === "Boss Rush"
                ? 8
                : 20;
      for (let n = 0; n < count; n++) {
        r.fight = schedule(r);
        if (mode === "Long Drop" && (n === 9 || n === 19)) expect(r.fight).toBe("Boss");
        resolve(f, true, build());
      }
      expect(!!f.run).toBe(mode === "Endless");
      expect(f.endings).toHaveLength(0);
    }
  });
  it("applies set and difficulty modifiers and keeps extracted runs out of victory stats", () => {
    const f = empty(),
      r = (f.run = start(12, "marine"));
    r.build = build();
    r.fight = "Horde";
    r.build.weapons = [...r.build.weapons, { weaponId: "scattergun", tier: 2 }];
    expect(sets(r)).toContain("physical");
    let last = 0;
    for (let i = 0; i < levels.length; i++) {
      r.level = i;
      const s = combatContext(r).encounter.exodus!.scale;
      expect(s).toBeGreaterThan(last);
      last = s;
    }
    finish(f, "Extracted");
    expect(f.stars).toEqual([]);
  });
});

describe("Aftermath", () => {
  const sim = (r: Run) => {
    r.fight = "Horde";
    return new CombatSimulation({
      heroId: "scout",
      expeditionEncounter: combatContext(r).encounter,
      startingBuild: r.build,
      fieldRules: true,
      seed: r.seed,
    });
  };
  it("limits Scout protection to new Recruit Campaign sorties and carries partial charges", () => {
    const r = start(17, "scout");
    const first = sim(r).snapshot();
    expect(first.playerShield).toBe(2);
    r.build = expeditionBuildFromCombatSnapshot(first);
    r.build.shield = 0.75;
    expect(sim(r).snapshot().playerShield).toBe(0.75);
    const old = start(17, "scout");
    delete old.aftermath;
    for (const other of [
      old,
      start(17, "scout", 1),
      start(17, "scout", 0, "Ironman"),
      start(17, "scout", 0, "Weekly"),
    ]) {
      expect(sim(other).snapshot().playerMaxShield).toBe(0);
      expect(signal(other)).toBeUndefined();
    }
  });
  it("waits three seconds then recharges at 0.8 points per second", () => {
    const s = sim(start(11, "scout"));
    const test = s as unknown as {
      damagePlayer: (d: number) => void;
      updateShieldRecharge: (dt: number) => void;
    };
    test.damagePlayer(4);
    expect(s.snapshot().playerShield).toBe(0);
    test.updateShieldRecharge(2.95);
    expect(s.snapshot().playerShield).toBe(0);
    test.updateShieldRecharge(0.05);
    test.updateShieldRecharge(1);
    expect(s.snapshot().playerShield).toBeCloseTo(0.8, 1);
  });
  it("makes the rescue, callback and livery persist across checkpoints", () => {
    const f = empty(),
      r = start(22, "marine");
    r.contract = "Lifeline";
    commission(f, r);
    chooseEvent(r, 0);
    signal(r)!.options[0]![2]();
    expect(routes(r)).toEqual(["Escort"]);
    for (const fight of ["Escort", "Champion", "Boss"] as const) {
      r.fight = fight;
      resolve(f, true, r.build ?? build());
    }
    expect(f.awards).toContain("Lifeline");
    const restored = JSON.parse(JSON.stringify(r));
    expect(signal(restored)?.title).toBe("The shutters rise");
    signal(restored)!.options[0]![2]();
    expect(signal(restored)).toBeUndefined();
    expect(restored.build.weapons[0].tier).toBe(3);
    finish(f, "Extracted");
    retry(f);
    expect(f.run?.seed).toBe(22);
    expect(f.run?.turn).toBe(0);
    expect(f.run?.contract).toBe("Lifeline");
    expect(f.run?.signed).toBeUndefined();
  });
  it("requires actual light weapon damage and prevents consecutive champions", () => {
    const f = empty(),
      r = (f.run = start(10, "scout"));
    r.contract = "Light touch";
    r.fight = "Champion";
    const c = champion(r);
    resolve(f, true, build(), 12, { "marauder-ar": 10 });
    expect(f.awards).toBeUndefined();
    r.turn = 5;
    r.fight = "Champion";
    expect(champion(r)).not.toBe(c);
    resolve(f, true, build(), 12, { "arc-carbine": 1 });
    expect(f.awards).toContain("Light touch");
  });
  it("pays for the beacon only once and reduces the next Horde", () => {
    const r = start(2, "marine");
    r.build = build();
    r.sector = 2;
    r.turn = 6;
    r.step = 1;
    r.science = 1;
    signal(r)!.options[0]![2]();
    expect(r.science).toBe(0);
    expect(signal(r)).toBeUndefined();
    r.turn = 9;
    r.sector = 3;
    r.step = 0;
    signal(r)!.options[0]![2]();
    r.fight = "Horde";
    const budget = () => combatContext(r).encounter.waves[0]!.threatBudget;
    const diverted = budget();
    r.flags = [];
    expect(diverted).toBe(Math.round(budget() * 0.65));
  });
  it("retains quarantine consequences, persistent route choice and a working cure", () => {
    const r = start(4, "marine");
    r.turn = 6;
    chart(r, true);
    expect(r.order).toEqual([0, 1, 3, 2, 4, 5, 6, 7]);
    r.sector = 4;
    r.turn = 12;
    r.step = 1;
    r.build = build();
    directive(r, "Cure");
    signal(r)!.options[1]![2]();
    expect(r.science).toBe(3);
    r.turn = 15;
    r.sector = 5;
    r.step = 0;
    signal(r)!.options[1]![2]();
    expect(r.flags).toContain("outbreak");
    r.flags = [];
    r.sector = 7;
    r.turn = 23;
    r.fight = "Boss";
    const health = () => combatContext(r).encounter.exodus!.scale;
    const cured = health();
    r.science = 2;
    expect(cured).toBeCloseTo(health() * 0.7);
  });
  it("prioritises missing medical support while keeping legacy events stable", () => {
    const r = start(1, "marine");
    r.turn = 9;
    r.sector = 3;
    r.build = build();
    r.build.health = 1;
    expect(currentCall(r).flag).toBe("clinic");
    delete r.aftermath;
    expect(currentCall(r)).toEqual(dispatch(3, 1));
  });
  it("keeps weekly resources equal and changes pairings with the week", () => {
    const pairs = new Set();
    for (let i = 1; i <= 5; i++) {
      const f = empty();
      f.upgrades = ["gunner"];
      f.starsByHero.marine = 99;
      const r = start(i, "scout", 5, "Weekly");
      commission(f, r);
      expect([r.hero, r.level, r.guard, r.flags]).toEqual(["marine", 0, 0, []]);
      const list = [2, 6].map((turn) => {
        r.turn = turn;
        expect(schedule(r)).toBe("Champion");
        return champion(r)[0];
      });
      expect(list[0]).not.toBe(list[1]);
      pairs.add(list.join());
    }
    expect(pairs.size).toBe(5);
  });
});

it("ties the two specialities to the pilot log and tracks campaign retries locally", () => {
  const f = empty();
  f.awards = ["marine"];
  const r = start(9, "marine");
  r.doctrine = "Courier";
  commission(f, r);
  expect(r.people).toBe(6);
  finish(f, "Extracted");
  retry(f);
  expect(f.run?.people).toBe(6);
  expect(f.starts).toBe(2);
  expect(f.exits?.["Outer Colony"]).toBe(1);
  expect(f.retries).toBe(1);
  const other = start(8, "scout");
  other.doctrine = "Field lab";
  commission(f, other);
  expect(other.science).toBe(0);
});

it("keeps the new Tactician kit local to fresh Recruit campaigns", () => {
  for (const mode of ["Campaign", "Long Drop", "Weekly"] as const) {
    const r = start(9, "tactician", 0, mode);
    const f = empty();
    commission(f, r);
    r.fight = "Horde";
    const encounter = combatContext(r).encounter;
    if (mode === "Weekly") {
      expect(encounter.exodus!.kit).toBe("bastion-service-rifle");
      continue;
    }
    const sim = new CombatSimulation({
      heroId: "tactician",
      fieldRules: true,
      expeditionEncounter: encounter,
    });
    expect(sim.snapshot().equippedWeapons.map((w) => w.weaponId)).toEqual([
      "event-horizon",
      mode === "Campaign" ? "marauder-ar" : "arc-carbine",
    ]);
  }
});

describe("Night Ferry", () => {
  it("resumes every branch and rewards only completed rescues across all guardians", () => {
    for (const seed of [1, 2, 3])
      for (let choices = 0; choices < 16; choices++) {
        let fleet = empty();
        commission(fleet, start(seed, "marine", 0, "Night Ferry"));
        let crews = 0;
        for (let turn = 0; turn < 5; turn++) {
          const run = fleet.run!;
          const refit = (choices >> turn) & 1;
          const options = routes(run);
          expect(new Set(options).size).toBe(turn === 4 ? 1 : 2);
          if (turn === 4) expect(run.sector).toBe(ferryGuardian(seed));
          else if (!refit) crews++;
          run.fight = options[refit]!;
          const disk = new LocalSaveStore(null);
          const saved = JSON.stringify(fleet);
          const restored = read({ load: () => ({ ...disk.load(), exodus: saved }) } as LocalSaveStore);
          expect(restored.run).toEqual(run);
          fleet = restored;
          const b = build();
          resolve(fleet, true, b);
          if (turn < 4) {
            expect(b.health).toBe(refit ? 12 : 9);
            expect(b.weapons[0]!.tier).toBe(refit ? 2 : 1);
            expect(fleet.run!.people).toBe(crews * 10);
          }
        }
        expect(fleet.crossings).toEqual(crews >= 3 ? [ferryGuardian(seed)] : []);
        expect(fleet.endings).toEqual([]);
        expect(ferryCount(fleet.ferryBest!)).toBe(crews);
        expect(fleet.awards ?? []).toEqual(choices ? [] : ["Dawn"]);
        retry(fleet);
        expect(fleet.run).toMatchObject({ seed, turn: 0, mode: "Night Ferry" });
        const best = fleet.ferryBest;
        finish(fleet, "Extracted");
        expect(fleet.ferryBest).toBe(best);
      }
  });
  it("keeps the second weapon on Veteran ferries only", () => {
    for (const mode of ["Night Ferry", "Weekly", "Campaign"] as const) {
      const r = start(101, "scout", 1, mode);
      r.fight = "Escort";
      const encounter = combatContext(r).encounter;
      const sim = new CombatSimulation({ expeditionEncounter: encounter, heroId: "scout" });
      expect(sim.snapshot().playerMaxShield).toBe(mode === "Night Ferry" ? 2 : 0);
      expect(sim.snapshot().equippedWeapons.length).toBe(mode === "Night Ferry" ? 2 : 1);
    }
  });
  it("requires the actual ferry objective even after a timed wave or a full clear", () => {
    for (const type of ["Escort", "Defence", "Salvage"] as const) {
      const r = start(101, "marine", 0, "Night Ferry");
      r.fight = type;
      const encounter = combatContext(r).encounter;
      const sim = new CombatSimulation({ expeditionEncounter: encounter, fieldRules: true });
      expect(sim.snapshot().density.timerEndsWave).toBe(false);
      const test = sim as unknown as {
        spawnQueue: unknown[];
        waveEndsOnTimer: boolean;
        waveElapsedSeconds: number;
        waveDurationSeconds: number;
        updateEncounterProgress: (delta: number) => void;
      };
      test.spawnQueue = [];
      for (const enemy of sim.snapshot().enemies) sim.dealDamage(enemy.id, 10000);
      for (const timer of [false, true]) {
        test.waveEndsOnTimer = timer;
        test.waveDurationSeconds = 20;
        test.waveElapsedSeconds = 21;
        test.updateEncounterProgress(0.05);
        expect(sim.snapshot().status).toBe("combat");
        expect(sim.snapshot().pendingDecision).toBeFalsy();
      }
      const campaign = start(101, "marine");
      campaign.fight = type;
      expect(combatContext(campaign).encounter.exodus?.requireObjective).toBe(false);
    }
  });
  it("spends one sample at most once per stop", () => {
    const r = start(21, "marine", 0, "Night Ferry");
    r.build = build();
    r.build.health = 3;
    r.science = 2;
    service(r, "Field medicine");
    service(r, "Field medicine");
    expect(r.build.health).toBe(7);
    expect(r.science).toBe(1);
  });
  it("keeps the livery locked if the guardian stops the ferry", () => {
    const f = empty();
    commission(f, start(5, "marine", 0, "Night Ferry"));
    for (let i = 0; i < 5; i++) {
      f.run!.fight = routes(f.run!)[0]!;
      resolve(f, i < 4, build());
    }
    expect(f.awards).toBeUndefined();
    expect(f.ferryBest).toBeUndefined();
  });
});
