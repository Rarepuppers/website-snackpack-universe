import type { CombatSnapshot } from "../combat/CombatSimulation";
import { cloneTransformationAffinityState } from "../transformations/TransformationAffinity";
import type { ExpeditionBuildSnapshot } from "./ExpeditionRun";

/** Captures the run-long state that crosses an expedition node boundary. */
export function expeditionBuildFromCombatSnapshot(snapshot: CombatSnapshot): ExpeditionBuildSnapshot {
  return {
    ...(snapshot.fieldRecord?{fieldRecord:structuredClone(snapshot.fieldRecord)}:{}),
    health: snapshot.playerHealth,
    shield: snapshot.playerShield,
    level: snapshot.level,
    experience: snapshot.experience,
    scrap: snapshot.securedScrap,
    ...(snapshot.preferredDraft ? {preferredDraft: snapshot.preferredDraft} : {}),
    ...(snapshot.uraniumKitAvailable ? {storedKit: true} : snapshot.fieldKit ? {storedKit:snapshot.fieldKit} : {}),
    ...(snapshot.carriedConsumables?.length ? {carriedConsumables: [...snapshot.carriedConsumables]} : {}),
    ...(snapshot.bonusLifestealPerKill ? {bonusLifestealPerKill: snapshot.bonusLifestealPerKill} : {}),
    weapons: snapshot.weaponInventory.rack.flatMap((slot) => slot.tile
      ? [{ weaponId: slot.tile.weaponId, tier: slot.tile.tier }]
      : []),
    weaponStash: snapshot.weaponInventory.stash.map((tile) => tile
      ? { weaponId: tile.weaponId, tier: tile.tier } : null),
    upgrades: snapshot.upgradeLevels.map((upgrade) => ({
      upgradeId: upgrade.id,
      level: upgrade.level,
    })),
    transformation: cloneTransformationAffinityState(snapshot.transformation),
    relicIds: [...snapshot.relicIds],
    ownedItemIds: [...snapshot.ownedItemIds],
    itemStats: { ...snapshot.itemStats },
    bannedShopIds: [...snapshot.bannedShopIds],
    equippedArtifactId: snapshot.equippedArtifactId,
    maxHealthBonus: snapshot.rewardMaxHealthBonus,
    weaponSlotBonus: snapshot.rewardWeaponSlotBonus,
  };
}
