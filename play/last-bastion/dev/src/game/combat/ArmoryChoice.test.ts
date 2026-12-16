import { expect, it } from "vitest";
import { CombatSimulation } from "./CombatSimulation";

it("respects starter choice without disabling signature passives", () => {
  for (const heroId of ["marine","medic","assault","tactician","scout"] as const) {
    for (const armoryChoice of [undefined,"scattergun","arc-carbine","patrol-blade"] as const) {
      const sim = new CombatSimulation({ heroId, armoryChoice });
      const weapons = sim.snapshot().equippedWeapons;
      expect(weapons).toHaveLength(1);
      const expected = heroId === "medic" ? "injector-carbine" : heroId === "tactician" ? "event-horizon" : armoryChoice;
      if (expected) expect(weapons[0]?.weaponId).toBe(expected);
    }
  }
});
