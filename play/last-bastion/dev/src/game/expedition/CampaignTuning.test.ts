import { describe, expect, it } from "vitest";
import { combatNodeBudgets } from "./ExpeditionNodeDirector";
import { generateExpeditionMap } from "./ExpeditionMap";
import {
  CAMPAIGN_REFERENCE_BUILDS,
  campaignNodeClearScrap,
  projectCampaignRoutes,
  referenceBuildBossSeconds,
} from "./CampaignTuning";
import { ITEM_RARITY_BASE_PRICE } from "../content/itemCatalog";
import { HELD_WEAPONS_IN_POOL, WEAPON_CHEST_POOL } from "../content/weaponCatalog";

describe("Task 49 campaign tuning", () => {
  it("protects the opening while preserving the late pressure ceiling", () => {
    expect(combatNodeBudgets(0)).toEqual([30, 45, 65]);
    expect(combatNodeBudgets(1)).toEqual([30, 45, 65]);
    expect(combatNodeBudgets(2)).toEqual([45, 65, 90]);
    expect(Math.max(...combatNodeBudgets(2))).toBeLessThanOrEqual(90);
    expect(combatNodeBudgets(7)).toEqual([120, 140, 160, 180]);
  });

  it("gives every seeded route a shop per fight, affordable recovery, and a boss-ready growth band", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      for (const route of projectCampaignRoutes(generateExpeditionMap(seed))) {
        expect(route.nodeIds).toHaveLength(7);
        expect(route.nodeIds).not.toContain(generateExpeditionMap(seed).startNodeId);
        expect(route.shopVisits).toBe(route.nodeTypes.filter(t => !["event", "shrine", "boss"].includes(t)).length);
        expect(route.shopVisits).toBeGreaterThanOrEqual(3);
        expect(route.shopVisits).toBeLessThanOrEqual(6);
        expect(route.scrapPerShopVisit).toBeGreaterThan(ITEM_RARITY_BASE_PRICE.common);
        expect(route.guaranteedScrap).toBeGreaterThanOrEqual(61);
        expect(route.healingOpportunities).toBeGreaterThanOrEqual(2);
        expect(route.projectedBossEntryLevel).toBeGreaterThanOrEqual(6);
        expect(route.projectedBossEntryLevel).toBeLessThanOrEqual(20);
      }
    }
  });

  it("keeps all live weapons in the chest pool and makes safe routes economically useful", () => {
    // Size follows the art gate rather than a literal, so art day stays a
    // one-constant change; uniqueness is the part that must always hold.
    // 28 -> 31 on 8 Aug 2026 with the three Tier 1 hole-filling weapons.
    expect(WEAPON_CHEST_POOL).toHaveLength(HELD_WEAPONS_IN_POOL ? 69 : 46);
    expect(new Set(WEAPON_CHEST_POOL).size).toBe(WEAPON_CHEST_POOL.length);
    expect(campaignNodeClearScrap("supply-depot", 3)).toBe(15);
    expect(campaignNodeClearScrap("weapon-cache", 5)).toBe(15);
  });

  it("keeps every distinct reference build inside the authored boss window", () => {
    const seconds = CAMPAIGN_REFERENCE_BUILDS.map(referenceBuildBossSeconds);
    expect(seconds.filter((value) => value <= 120)).toHaveLength(4);
    expect(new Set(CAMPAIGN_REFERENCE_BUILDS.map((build) => build.id)).size).toBe(4);
    // The close-quarters build joined with the 26 July weapon release: half the
    // rack is melee now, so projecting pacing from ranged builds alone would
    // measure a game the player need not be playing.
    expect(CAMPAIGN_REFERENCE_BUILDS.map((build) => build.id)).toContain("close-quarters");
  });
});
