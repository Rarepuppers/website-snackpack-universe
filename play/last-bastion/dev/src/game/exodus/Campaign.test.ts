import { describe, it, expect } from "vitest";
import {
  campaign,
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
        chooseEvent(r, Number(n));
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
      const count = mode === "Weekly" ? 10 : mode === "Apex Hunts" ? 3 : mode === "Boss Rush" ? 8 : 20;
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
