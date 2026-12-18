import { NO_PLAYER_STATS, type PlayerStatBlock } from "../stats/PlayerStatBlock";

/**
 * Shop items (Brotato overhaul — see `archive/last-bastion-shop-economy-plan.md`). An
 * item is a bundle of stat modifiers with a rarity and a price; the entire
 * economy of positive-and-negative trade-offs is expressed as data here, and
 * combat needs no per-item wiring because every modifier lands in the unified
 * `PlayerStatBlock` (Phase 1). Behavioural (non-stat) items reuse the relic hook
 * shape and are added later; this catalogue is stat items only.
 *
 * `statModifiers` values follow the block's conventions: `*Percent` fields are
 * additive percentages, flats are additive, and `critMultiplier` is an additive
 * bonus on the 1.5 crit baseline (so `0.3` means +30% crit damage).
 */
export type ItemRarity = "common" | "uncommon" | "rare" | "legendary" | "cursed";

export type ItemTag =
  | "offence" | "melee" | "ranged" | "elemental" | "crit"
  | "defence" | "sustain" | "mobility" | "economy" | "risk";

/**
 * Behavioural items (31 July 2026). Every item until now was a stat bundle,
 * which made the catalogue read like a spreadsheet: more of a number you
 * already had. An effect fires on a moment instead — a kill, a wave starting,
 * dropping low — so the item changes how a fight *feels*, not just its totals.
 *
 * Deliberately a small, closed vocabulary. Each trigger has exactly one
 * resolution point in `CombatSimulation`, so an item cannot describe a moment
 * combat does not actually have.
 */
export type ItemEffectTrigger = "on-kill" | "on-wave-start" | "on-low-health";

export type ItemEffect =
  /** Restore health. `amount` is flat HP. */
  | { trigger: ItemEffectTrigger; type: "heal"; amount: number; everyNth?: number }
  /** Grant scrap. */
  | { trigger: ItemEffectTrigger; type: "scrap"; amount: number; everyNth?: number }
  /** Temporary outgoing-damage bonus, as a fraction (0.2 = +20%). */
  | { trigger: ItemEffectTrigger; type: "damage-window"; fraction: number; seconds: number; everyNth?: number };

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  rarity: ItemRarity;
  /** Base scrap cost before any wave/shop scaling. */
  basePrice: number;
  tags: readonly ItemTag[];
  statModifiers: Partial<PlayerStatBlock>;
  /** Behavioural effects. Absent on the stat-only majority. */
  effects?: readonly ItemEffect[];
}

/** Default price floor per rarity; individual items may override via `basePrice`. */
export const ITEM_RARITY_BASE_PRICE: Readonly<Record<ItemRarity, number>> = Object.freeze({
  common: 15,
  uncommon: 30,
  rare: 55,
  legendary: 90,
  // Cursed items are cheap for their power — the trap. Their downside is the cost.
  cursed: 40,
});

const item = (
  id: string,
  name: string,
  rarity: ItemRarity,
  tags: readonly ItemTag[],
  statModifiers: Partial<PlayerStatBlock>,
  description: string,
  basePrice = ITEM_RARITY_BASE_PRICE[rarity],
): ItemDefinition => Object.freeze({ id, name, rarity, tags, statModifiers: Object.freeze(statModifiers), description, basePrice });

/** As `item`, but carrying behavioural effects instead of only stats. */
const behavioural = (
  id: string,
  name: string,
  rarity: ItemRarity,
  tags: readonly ItemTag[],
  statModifiers: Partial<PlayerStatBlock>,
  effects: readonly ItemEffect[],
  description: string,
  basePrice = ITEM_RARITY_BASE_PRICE[rarity],
): ItemDefinition => Object.freeze({
  id, name, rarity, tags,
  statModifiers: Object.freeze(statModifiers),
  effects: Object.freeze(effects),
  description, basePrice,
});

export const ITEM_CATALOG: readonly ItemDefinition[] = Object.freeze([
  behavioural("v-ranger-warhead", "Ranger Warhead", "uncommon", ["offence"], {damagePercent:9}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+9% damage. Restore 1 HP at wave start."),
  behavioural("v-ranger-scope", "Ranger Scope", "uncommon", ["crit"], {critChancePercent:7}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+7% crit chance. Restore 1 HP at wave start."),
  behavioural("v-ranger-cycler", "Ranger Cycler", "uncommon", ["offence"], {attackSpeedPercent:9}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+9% fire rate. Restore 1 HP at wave start."),
  behavioural("v-ranger-catalyst", "Ranger Catalyst", "uncommon", ["elemental"], {elementalDamagePercent:14}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+14% elemental damage. Restore 1 HP at wave start."),
  behavioural("v-ranger-thrusters", "Ranger Thrusters", "uncommon", ["mobility"], {moveSpeedPercent:10}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+10% speed. Restore 1 HP at wave start."),
  behavioural("v-ranger-drill", "Ranger Drill", "uncommon", ["economy"], {harvestingPercent:14}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+14% scrap. Restore 1 HP at wave start."),
  behavioural("v-ranger-lens", "Ranger Lens", "uncommon", ["ranged"], {rangePercent:15}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+15% range. Restore 1 HP at wave start."),
  behavioural("v-ranger-gauntlet", "Ranger Gauntlet", "uncommon", ["melee"], {meleeDamagePercent:14}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+14% melee damage. Restore 1 HP at wave start."),
  behavioural("v-ranger-barrel", "Ranger Barrel", "uncommon", ["ranged"], {rangedDamagePercent:12}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+12% ranged damage. Restore 1 HP at wave start."),
  behavioural("v-ranger-siphon", "Ranger Siphon", "uncommon", ["sustain"], {lifestealPercent:2}, [{trigger:"on-wave-start",type:"heal",amount:1}], "+2% lifesteal. Restore 1 HP at wave start."),
  behavioural("v-prospector-warhead", "Prospector Warhead", "rare", ["offence"], {damagePercent:9}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+9% damage. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-scope", "Prospector Scope", "rare", ["crit"], {critChancePercent:7}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+7% crit chance. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-cycler", "Prospector Cycler", "rare", ["offence"], {attackSpeedPercent:9}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+9% fire rate. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-catalyst", "Prospector Catalyst", "rare", ["elemental"], {elementalDamagePercent:14}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+14% elemental damage. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-thrusters", "Prospector Thrusters", "rare", ["mobility"], {moveSpeedPercent:10}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+10% speed. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-drill", "Prospector Drill", "rare", ["economy"], {harvestingPercent:14}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+14% scrap. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-lens", "Prospector Lens", "rare", ["ranged"], {rangePercent:15}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+15% range. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-gauntlet", "Prospector Gauntlet", "rare", ["melee"], {meleeDamagePercent:14}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+14% melee damage. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-barrel", "Prospector Barrel", "rare", ["ranged"], {rangedDamagePercent:12}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+12% ranged damage. Gain 2 scrap every 16 kills."),
  behavioural("v-prospector-siphon", "Prospector Siphon", "rare", ["sustain"], {lifestealPercent:2}, [{trigger:"on-kill",type:"scrap",amount:2,everyNth:16}], "+2% lifesteal. Gain 2 scrap every 16 kills."),
  behavioural("v-riot-warhead", "Riot Warhead", "rare", ["offence"], {damagePercent:9}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+9% damage. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-scope", "Riot Scope", "rare", ["crit"], {critChancePercent:7}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+7% crit chance. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-cycler", "Riot Cycler", "rare", ["offence"], {attackSpeedPercent:9}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+9% fire rate. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-catalyst", "Riot Catalyst", "rare", ["elemental"], {elementalDamagePercent:14}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+14% elemental damage. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-thrusters", "Riot Thrusters", "rare", ["mobility"], {moveSpeedPercent:10}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+10% speed. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-drill", "Riot Drill", "rare", ["economy"], {harvestingPercent:14}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+14% scrap. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-lens", "Riot Lens", "rare", ["ranged"], {rangePercent:15}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+15% range. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-gauntlet", "Riot Gauntlet", "rare", ["melee"], {meleeDamagePercent:14}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+14% melee damage. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-barrel", "Riot Barrel", "rare", ["ranged"], {rangedDamagePercent:12}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+12% ranged damage. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-riot-siphon", "Riot Siphon", "rare", ["sustain"], {lifestealPercent:2}, [{trigger:"on-kill",type:"damage-window",fraction:0.18,seconds:3,everyNth:18}], "+2% lifesteal. Every 18 kills grant +18% damage for 3s."),
  behavioural("v-sentinel-warhead", "Sentinel Warhead", "legendary", ["offence"], {damagePercent:18}, [{trigger:"on-low-health",type:"heal",amount:3}], "+18% damage. Restore 3 HP on low health."),
  behavioural("v-sentinel-scope", "Sentinel Scope", "legendary", ["crit"], {critChancePercent:14}, [{trigger:"on-low-health",type:"heal",amount:3}], "+14% crit chance. Restore 3 HP on low health."),
  behavioural("v-sentinel-cycler", "Sentinel Cycler", "legendary", ["offence"], {attackSpeedPercent:18}, [{trigger:"on-low-health",type:"heal",amount:3}], "+18% fire rate. Restore 3 HP on low health."),
  behavioural("v-sentinel-catalyst", "Sentinel Catalyst", "legendary", ["elemental"], {elementalDamagePercent:28}, [{trigger:"on-low-health",type:"heal",amount:3}], "+28% elemental damage. Restore 3 HP on low health."),
  behavioural("v-sentinel-thrusters", "Sentinel Thrusters", "legendary", ["mobility"], {moveSpeedPercent:20}, [{trigger:"on-low-health",type:"heal",amount:3}], "+20% speed. Restore 3 HP on low health."),
  behavioural("v-sentinel-drill", "Sentinel Drill", "legendary", ["economy"], {harvestingPercent:28}, [{trigger:"on-low-health",type:"heal",amount:3}], "+28% scrap. Restore 3 HP on low health."),
  behavioural("v-sentinel-lens", "Sentinel Lens", "legendary", ["ranged"], {rangePercent:30}, [{trigger:"on-low-health",type:"heal",amount:3}], "+30% range. Restore 3 HP on low health."),
  behavioural("v-sentinel-gauntlet", "Sentinel Gauntlet", "legendary", ["melee"], {meleeDamagePercent:28}, [{trigger:"on-low-health",type:"heal",amount:3}], "+28% melee damage. Restore 3 HP on low health."),
  behavioural("v-sentinel-barrel", "Sentinel Barrel", "legendary", ["ranged"], {rangedDamagePercent:24}, [{trigger:"on-low-health",type:"heal",amount:3}], "+24% ranged damage. Restore 3 HP on low health."),
  behavioural("v-sentinel-siphon", "Sentinel Siphon", "legendary", ["sustain"], {lifestealPercent:4}, [{trigger:"on-low-health",type:"heal",amount:3}], "+4% lifesteal. Restore 3 HP on low health."),
  behavioural("v-revenant-warhead", "Revenant Warhead", "cursed", ["offence"], {damagePercent:18,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+18% damage. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-scope", "Revenant Scope", "cursed", ["crit"], {critChancePercent:14,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+14% crit chance. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-cycler", "Revenant Cycler", "cursed", ["offence"], {attackSpeedPercent:18,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+18% fire rate. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-catalyst", "Revenant Catalyst", "cursed", ["elemental"], {elementalDamagePercent:28,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+28% elemental damage. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-thrusters", "Revenant Thrusters", "cursed", ["mobility"], {moveSpeedPercent:20,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+20% speed. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-drill", "Revenant Drill", "cursed", ["economy"], {harvestingPercent:28,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+28% scrap. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-lens", "Revenant Lens", "cursed", ["ranged"], {rangePercent:30,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+30% range. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-gauntlet", "Revenant Gauntlet", "cursed", ["melee"], {meleeDamagePercent:28,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+28% melee damage. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-barrel", "Revenant Barrel", "cursed", ["ranged"], {rangedDamagePercent:24,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+24% ranged damage. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-revenant-siphon", "Revenant Siphon", "cursed", ["sustain"], {lifestealPercent:4,armourFlat:-3}, [{trigger:"on-low-health",type:"damage-window",fraction:0.45,seconds:3}], "+4% lifesteal. -3 armour. Gain +45% damage for 3s on low health."),
  behavioural("v-raider-warhead", "Raider Warhead", "uncommon", ["offence"], {damagePercent:9}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+9% damage. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-scope", "Raider Scope", "uncommon", ["crit"], {critChancePercent:7}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+7% crit chance. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-cycler", "Raider Cycler", "uncommon", ["offence"], {attackSpeedPercent:9}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+9% fire rate. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-catalyst", "Raider Catalyst", "uncommon", ["elemental"], {elementalDamagePercent:14}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+14% elemental damage. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-thrusters", "Raider Thrusters", "uncommon", ["mobility"], {moveSpeedPercent:10}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+10% speed. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-drill", "Raider Drill", "uncommon", ["economy"], {harvestingPercent:14}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+14% scrap. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-lens", "Raider Lens", "uncommon", ["ranged"], {rangePercent:15}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+15% range. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-gauntlet", "Raider Gauntlet", "uncommon", ["melee"], {meleeDamagePercent:14}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+14% melee damage. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-barrel", "Raider Barrel", "uncommon", ["ranged"], {rangedDamagePercent:12}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+12% ranged damage. Open each wave with +25% damage for 3s."),
  behavioural("v-raider-siphon", "Raider Siphon", "uncommon", ["sustain"], {lifestealPercent:2}, [{trigger:"on-wave-start",type:"damage-window",fraction:0.25,seconds:3}], "+2% lifesteal. Open each wave with +25% damage for 3s."),
  // --- Common, pure-positive (small bumps, cheap) ---
  item("whetstone", "Whetstone", "common", ["offence"], { damagePercent: 8 }, "+8% damage."),
  item("targeting-chip", "Targeting Chip", "common", ["offence", "crit"], { critChancePercent: 6 }, "+6% crit chance."),
  item("ration-pack", "Ration Pack", "common", ["defence", "sustain"], { maxHpFlat: 8 }, "+8 max HP."),
  item("plate-fragment", "Plate Fragment", "common", ["defence"], { armourFlat: 2 }, "+2 armour."),
  item("combat-stims", "Combat Stims", "common", ["offence"], { attackSpeedPercent: 8 }, "+8% attack speed."),
  item("track-shoes", "Track Shoes", "common", ["mobility"], { moveSpeedPercent: 10 }, "+10% move speed."),
  item("scrap-magnet", "Scrap Magnet", "common", ["economy"], { harvestingPercent: 15 }, "+15% scrap gained."),
  item("field-dressing", "Field Dressing", "common", ["sustain"], { hpRegenPerSecond: 0.4 }, "+0.4 HP regen per second."),

  // --- Uncommon, focused or mild trade-off ---
  item("bayonet", "Bayonet", "uncommon", ["offence", "melee"], { meleeDamagePercent: 20 }, "+20% melee damage."),
  item("scope-mount", "Scope Mount", "uncommon", ["offence", "ranged"], { rangedDamagePercent: 20 }, "+20% ranged damage."),
  item("thermal-core", "Thermal Core", "uncommon", ["offence", "elemental"], { elementalDamagePercent: 22 }, "+22% elemental damage."),
  item("evasion-servos", "Evasion Servos", "uncommon", ["defence", "mobility"], { dodgePercent: 8 }, "+8% dodge."),
  item("leech-rounds", "Leech Rounds", "uncommon", ["sustain"], { lifestealPercent: 5 }, "+5% lifesteal."),
  item("weighted-boots", "Weighted Boots", "uncommon", ["defence", "risk"], { armourFlat: 3, moveSpeedPercent: -8 }, "+3 armour, -8% move speed."),
  item("adrenaline-pump", "Adrenaline Pump", "uncommon", ["offence", "risk"], { attackSpeedPercent: 20, damagePercent: -8 }, "+20% attack speed, -8% damage."),
  // Range axis, opened 26 July 2026. `rangePercent` had zero read sites and no
  // granting item, so weapon reach was a stat the game claimed and never varied.
  // Sawn-Off is the deliberate inverse: the close-quarters and scattergun enabler.
  item("long-barrel", "Long Barrel", "uncommon", ["offence", "ranged"], { rangePercent: 20, attackSpeedPercent: -8 }, "+20% weapon range, -8% attack speed."),
  item("sawn-off-stock", "Sawn-Off Stock", "uncommon", ["offence", "risk"], { rangePercent: -25, damagePercent: 25 }, "-25% weapon range, +25% damage."),
  // Luck axis, opened 31 July 2026. `rarityDrawWeight` bends shop odds by
  // `(luck - curse)`, but only the curse half had a granting item — so the
  // upside of the whole mechanic was unreachable in a real run.
  item("lucky-token", "Lucky Token", "uncommon", ["economy"], { luck: 15 }, "+15 luck. Better shop stock."),
  item("prospectors-kit", "Prospector's Kit", "uncommon", ["economy"], { harvestingPercent: 20, luck: 8 }, "+20% scrap gained, +8 luck."),
  item("coolant-sheath", "Coolant Sheath", "uncommon", ["defence", "elemental"], { armourFlat: 3, elementalDamagePercent: 12 }, "+3 armour, +12% elemental damage."),
  // Engineering carriers, opened 31 July 2026 alongside the Sentry Stake. The
  // stat existed and was explicitly "reserved for engineering items" for months
  // with no weapon to read it and no item to grant it.
  item("field-toolkit", "Field Toolkit", "uncommon", ["defence"], { engineering: 20 }, "+20 engineering. Sturdier, longer-lived deployables."),

  // --- Rare, sharper trade-offs and multi-stat ---
  item("glass-cannon", "Glass Cannon", "rare", ["offence", "risk"], { damagePercent: 25, maxHpFlat: -15 }, "+25% damage, -15 max HP."),
  item("sniper-scope", "Sniper Scope", "rare", ["offence", "ranged", "risk"], { rangedDamagePercent: 30, attackSpeedPercent: -15 }, "+30% ranged damage, -15% attack speed."),
  item("berserkers-brand", "Berserker's Brand", "rare", ["offence", "melee", "risk"], { meleeDamagePercent: 25, rangedDamagePercent: -12 }, "+25% melee damage, -12% ranged damage."),
  item("focusing-lens", "Focusing Lens", "rare", ["crit"], { critChancePercent: 12, critMultiplier: 0.3 }, "+12% crit chance, +30% crit damage."),
  item("reflex-sight", "Reflex Sight", "rare", ["offence", "ranged", "crit"], { rangePercent: 12, critChancePercent: 6 }, "+12% weapon range, +6% crit chance."),
  item("featherweight-frame", "Featherweight Frame", "rare", ["mobility", "risk"], { moveSpeedPercent: 18, armourFlat: -3 }, "+18% move speed, -3 armour."),
  item("bulwark-plating", "Bulwark Plating", "rare", ["defence", "risk"], { armourFlat: 6, attackSpeedPercent: -18 }, "+6 armour, -18% attack speed."),
  item("loaded-dice", "Loaded Dice", "rare", ["economy", "risk"], { luck: 30, damagePercent: -10 }, "+30 luck, -10% damage."),
  item("reactive-weave", "Reactive Weave", "rare", ["defence", "mobility"], { dodgePercent: 12, moveSpeedPercent: 8 }, "+12% dodge, +8% move speed."),
  item("vital-lattice", "Vital Lattice", "rare", ["sustain", "risk"], { hpRegenPerSecond: 1.2, damagePercent: -10 }, "+1.2 HP regen per second, -10% damage."),
  item("fabricator-core", "Fabricator Core", "rare", ["offence", "risk"], { engineering: 45, moveSpeedPercent: -10 }, "+45 engineering, -10% move speed."),

  // --- Legendary, powerful multi-stat ---
  item("titan-serum", "Titan Serum", "legendary", ["defence", "sustain", "risk"], { maxHpFlat: 25, armourFlat: 3, attackSpeedPercent: -15 }, "+25 max HP, +3 armour, -15% attack speed."),
  item("bloodthirster", "Bloodthirster", "legendary", ["offence", "melee", "sustain", "risk"], { lifestealPercent: 12, meleeDamagePercent: 15, maxHpFlat: -12 }, "+12% lifesteal, +15% melee damage, -12 max HP."),
  item("overclock-module", "Overclock Module", "legendary", ["offence", "risk"], { attackSpeedPercent: 30, maxHpPercent: -20 }, "+30% attack speed, -20% max HP."),
  item("fortunes-ledger", "Fortune's Ledger", "legendary", ["economy"], { luck: 40, harvestingPercent: 25 }, "+40 luck, +25% scrap gained."),
  item("executioners-loadout", "Executioner's Loadout", "legendary", ["offence", "crit", "risk"], { critChancePercent: 18, critMultiplier: 0.6, maxHpFlat: -20 }, "+18% crit chance, +60% crit damage, -20 max HP."),

  // --- Cursed, huge power, harsh downside ---
  // These are the only source of the `curse` stat, which drags future shop stock
  // toward worse rarities (and cursed stock toward better odds). Without it the
  // whole curse half of the rarity weighting is unreachable in a real run.
  item("cursed-idol", "Cursed Idol", "cursed", ["offence", "risk"], { damagePercent: 40, maxHpFlat: -25, armourFlat: -2, curse: 20 }, "+40% damage, -25 max HP, -2 armour, +20 curse."),
  item("blood-pact", "Blood Pact", "cursed", ["offence", "sustain", "risk"], { lifestealPercent: 15, damagePercent: 20, maxHpPercent: -30, curse: 15 }, "+15% lifesteal, +20% damage, -30% max HP, +15 curse."),
  item("martyrs-chain", "Martyr's Chain", "cursed", ["sustain", "risk"], { lifestealPercent: 20, maxHpPercent: -40, curse: 25 }, "+20% lifesteal, -40% max HP, +25 curse."),
  // The only item that writes both sides of the shop-odds equation. Net -5 is
  // deliberate: it buys raw damage at the price of a slightly souring shop.
  item("hollow-reliquary", "Hollow Reliquary", "cursed", ["offence", "economy", "risk"], { damagePercent: 35, luck: 25, armourFlat: -4, curse: 30 }, "+35% damage, +25 luck, -4 armour, +30 curse."),

  // --- Behavioural: these fire on a moment, not on a total ---
  behavioural("wave-rations", "Wave Rations", "uncommon", ["sustain"], {},
    [{ trigger: "on-wave-start", type: "heal", amount: 4 }],
    "Heal 4 HP when a wave begins."),
  behavioural("kill-clock", "Kill Clock", "rare", ["offence"], {},
    [{ trigger: "on-kill", type: "damage-window", fraction: 0.12, seconds: 3 }],
    "Every kill grants +12% damage for 3 seconds."),
  behavioural("tithe-collector", "Tithe Collector", "uncommon", ["economy"], {},
    [{ trigger: "on-kill", type: "scrap", amount: 1, everyNth: 8 }],
    "Every eighth kill drops 1 extra Scrap."),
  behavioural("battlefield-triage", "Battlefield Triage", "rare", ["sustain"], { maxHpFlat: 5 },
    [{ trigger: "on-kill", type: "heal", amount: 1, everyNth: 12 }],
    "+5 max HP. Every twelfth kill heals 1 HP."),
  behavioural("deadmans-switch", "Deadman's Switch", "legendary", ["offence", "risk"], {},
    [{ trigger: "on-low-health", type: "damage-window", fraction: 0.5, seconds: 6 }],
    "Dropping below a quarter health grants +50% damage for 6 seconds. Once per wave."),
  behavioural("scavengers-rite", "Scavenger's Rite", "cursed", ["sustain", "economy", "risk"], { curse: 15 },
    [
      { trigger: "on-kill", type: "heal", amount: 1, everyNth: 6 },
      { trigger: "on-wave-start", type: "scrap", amount: 3 },
    ],
    "+15 curse. Every sixth kill heals 1 HP, and each wave begins with 3 Scrap."),
  item("tech-tracer-film", "Tracer Film", "common", ["offence", "crit"], { damagePercent: 4, critChancePercent: 2 }, "+4% damage, +2% crit."),
  item("tech-brass-feeder", "Brass Feeder", "common", ["ranged", "offence"], { rangedDamagePercent: 5, attackSpeedPercent: 3 }, "+5% ranged, +3% fire rate."),
  item("tech-spark-pin", "Spark Pin", "common", ["elemental", "offence"], { elementalDamagePercent: 6, attackSpeedPercent: 2 }, "+6% elemental, +2% fire rate."),
  item("tech-duelist-guard", "Duelist Guard", "uncommon", ["melee", "defence"], { meleeDamagePercent: 8, armourFlat: 1 }, "+8% melee, +1 armour."),
  item("tech-burst-trigger", "Burst Trigger", "common", ["offence"], { attackSpeedPercent: 6, damagePercent: -2 }, "+6% fire rate, -2% damage."),
  item("tech-wildfire-lens", "Wildfire Lens", "uncommon", ["elemental", "crit"], { elementalDamagePercent: 7, critChancePercent: 2 }, "+7% elemental, +2% crit."),
  item("tech-sabot-fins", "Sabot Fins", "common", ["ranged", "melee"], { rangedDamagePercent: 8, meleeDamagePercent: -4 }, "+8% ranged, -4% melee."),
  item("tech-pulse-edge", "Pulse Edge", "uncommon", ["melee", "offence"], { meleeDamagePercent: 9, attackSpeedPercent: 3 }, "+9% melee, +3% fire rate."),
  item("tech-split-sight", "Split Sight", "uncommon", ["crit", "ranged"], { critChancePercent: 4, rangedDamagePercent: 4 }, "+4% crit, +4% ranged."),
  item("tech-stalker-optic", "Stalker Optic", "uncommon", ["ranged", "mobility"], { rangedDamagePercent: 6, moveSpeedPercent: 3 }, "+6% ranged, +3% speed."),
  item("tech-crossfeed", "Crossfeed", "uncommon", ["offence", "crit"], { attackSpeedPercent: 4, critChancePercent: 3 }, "+4% fire rate, +3% crit."),
  item("tech-needle-array", "Needle Array", "uncommon", ["elemental", "ranged"], { elementalDamagePercent: 5, rangedDamagePercent: 5 }, "+5% elemental, +5% ranged."),
  item("tech-gunner-harness", "Gunner Harness", "uncommon", ["ranged", "defence", "mobility"], { rangedDamagePercent: 9, armourFlat: 1, moveSpeedPercent: -3 }, "+9% ranged, +1 armour, -3% speed."),
  item("tech-arc-bayonet", "Arc Bayonet", "uncommon", ["melee", "elemental"], { meleeDamagePercent: 7, elementalDamagePercent: 7 }, "+7% melee, +7% elemental."),
  item("tech-heat-sink", "Heat Sink", "uncommon", ["elemental", "offence"], { elementalDamagePercent: 10, attackSpeedPercent: 4 }, "+10% elemental, +4% fire rate."),
  item("tech-breach-ram", "Breach Ram", "uncommon", ["melee", "mobility"], { meleeDamagePercent: 15, moveSpeedPercent: -3 }, "+15% melee, -3% speed."),
  item("tech-hull-seal", "Hull Seal", "common", ["defence"], { armourFlat: 1, maxHpFlat: 1 }, "+1 armour, +1 HP."),
  item("tech-reflex-mesh", "Reflex Mesh", "common", ["defence", "mobility"], { dodgePercent: 3, moveSpeedPercent: 3 }, "+3% dodge, +3% speed."),
  item("tech-suture-wire", "Suture Wire", "uncommon", ["sustain", "defence"], { hpRegenPerSecond: 0.12, armourFlat: 1 }, "+0.12 HP/s, +1 armour."),
  item("tech-flexible-plates", "Flexible Plates", "uncommon", ["defence"], { dodgePercent: 4, armourFlat: 1 }, "+4% dodge, +1 armour."),
  item("tech-frost-lining", "Frost Lining", "uncommon", ["defence", "elemental", "mobility"], { armourFlat: 2, elementalDamagePercent: 5, moveSpeedPercent: -3 }, "+2 armour, +5% elemental, -3% speed."),
  item("tech-pressure-suit", "Pressure Suit", "common", ["defence", "mobility"], { maxHpFlat: 3, moveSpeedPercent: -2 }, "+3 HP, -2% speed."),
  item("tech-triage-light", "Triage Light", "uncommon", ["sustain", "defence"], { hpRegenPerSecond: 0.15, dodgePercent: 2 }, "+0.15 HP/s, +2% dodge."),
  item("tech-elastic-greaves", "Elastic Greaves", "common", ["mobility", "defence"], { moveSpeedPercent: 5, dodgePercent: 2 }, "+5% speed, +2% dodge."),
  item("tech-field-serum", "Field Serum", "uncommon", ["sustain", "defence"], { hpRegenPerSecond: 0.2, maxHpFlat: 1 }, "+0.2 HP/s, +1 HP."),
  item("tech-trauma-foam", "Trauma Foam", "uncommon", ["defence"], { maxHpFlat: 2, armourFlat: 1 }, "+2 HP, +1 armour."),
  item("tech-bone-graft", "Bone Graft", "uncommon", ["defence", "offence"], { maxHpFlat: 4, attackSpeedPercent: -4 }, "+4 HP, -4% fire rate."),
  item("tech-vein-tap", "Vein Tap", "uncommon", ["sustain", "offence"], { lifestealPercent: 1, damagePercent: 3 }, "+1% lifesteal, +3% damage."),
  item("tech-eva-jets", "Eva Jets", "common", ["mobility", "defence"], { moveSpeedPercent: 9, armourFlat: -1 }, "+9% speed, -1 armour."),
  item("tech-hush-soles", "Hush Soles", "uncommon", ["defence", "crit"], { dodgePercent: 4, critChancePercent: 2 }, "+4% dodge, +2% crit."),
  item("tech-vacuum-sled", "Vacuum Sled", "common", ["mobility", "economy"], { moveSpeedPercent: 6, harvestingPercent: 7 }, "+6% speed, +7% scrap."),
  item("tech-cargo-sling", "Cargo Sling", "common", ["economy", "mobility"], { harvestingPercent: 12, moveSpeedPercent: -3 }, "+12% scrap, -3% speed."),
  item("tech-broker-seal", "Broker Seal", "uncommon", ["economy"], { harvestingPercent: 8, luck: 3 }, "+8% scrap, +3 luck."),
  item("tech-probe-swarm", "Probe Swarm", "uncommon", ["economy", "crit"], { luck: 5, critChancePercent: 3 }, "+5 luck, +3% crit."),
  item("tech-scout-beacon", "Scout Beacon", "uncommon", ["mobility", "economy"], { moveSpeedPercent: 4, luck: 4 }, "+4% speed, +4 luck."),
  item("tech-bounty-chip", "Bounty Chip", "uncommon", ["economy", "ranged"], { harvestingPercent: 9, rangedDamagePercent: 4 }, "+9% scrap, +4% ranged."),
  item("tech-ration-printer", "Ration Printer", "uncommon", ["defence", "economy"], { maxHpFlat: 2, harvestingPercent: 6 }, "+2 HP, +6% scrap."),
  item("tech-scrap-furnace", "Scrap Furnace", "uncommon", ["economy", "elemental"], { harvestingPercent: 10, elementalDamagePercent: 7 }, "+10% scrap, +7% elemental."),
  item("tech-kinetic-dynamo", "Kinetic Dynamo", "rare", ["mobility", "offence"], { moveSpeedPercent: 8, attackSpeedPercent: 7 }, "+8% speed, +7% fire rate."),
  item("tech-shock-bracers", "Shock Bracers", "rare", ["melee", "defence"], { meleeDamagePercent: 13, dodgePercent: 5 }, "+13% melee, +5% dodge."),
  item("tech-redline-motor", "Redline Motor", "rare", ["offence", "mobility", "defence"], { attackSpeedPercent: 15, moveSpeedPercent: 5, maxHpFlat: -2 }, "+15% fire rate, +5% speed, -2 HP."),
  item("tech-neural-relay", "Neural Relay", "rare", ["crit", "elemental"], { critChancePercent: 8, elementalDamagePercent: 8 }, "+8% crit, +8% elemental."),
  item("tech-toxin-pump", "Toxin Pump", "rare", ["elemental", "sustain", "defence"], { elementalDamagePercent: 18, lifestealPercent: 1, armourFlat: -1 }, "+18% elemental, +1% lifesteal, -1 armour."),
  item("tech-phase-weave", "Phase Weave", "rare", ["defence", "mobility"], { dodgePercent: 7, moveSpeedPercent: 7 }, "+7% dodge, +7% speed."),
  item("tech-reactor-jacket", "Reactor Jacket", "rare", ["defence", "offence", "mobility"], { armourFlat: 3, attackSpeedPercent: 6, moveSpeedPercent: -5 }, "+3 armour, +6% fire rate, -5% speed."),
  item("tech-hunter-gland", "Hunter Gland", "rare", ["sustain", "crit"], { lifestealPercent: 2, critChancePercent: 4 }, "+2% lifesteal, +4% crit."),
  item("tech-heavy-counterweight", "Heavy Counterweight", "rare", ["defence", "melee", "mobility"], { armourFlat: 4, meleeDamagePercent: 12, moveSpeedPercent: -8 }, "+4 armour, +12% melee, -8% speed."),
  item("tech-fortune-engine", "Fortune Engine", "rare", ["economy"], { luck: 10, harvestingPercent: 14 }, "+10 luck, +14% scrap."),
  item("tech-lightning-rod", "Lightning Rod", "legendary", ["elemental", "offence"], { elementalDamagePercent: 18, attackSpeedPercent: 12 }, "+18% elemental, +12% fire rate."),
  item("tech-black-ice", "Black Ice", "legendary", ["defence", "crit"], { dodgePercent: 8, critChancePercent: 9 }, "+8% dodge, +9% crit."),
  item("tech-solar-battery", "Solar Battery", "legendary", ["offence"], { damagePercent: 14, attackSpeedPercent: 10 }, "+14% damage, +10% fire rate."),
  item("tech-marrow-engine", "Marrow Engine", "legendary", ["sustain", "defence"], { lifestealPercent: 3, maxHpFlat: 4 }, "+3% lifesteal, +4 HP."),
  item("tech-mercury-spine", "Mercury Spine", "legendary", ["mobility", "melee"], { moveSpeedPercent: 14, meleeDamagePercent: 22 }, "+14% speed, +22% melee."),
]);

/** Folds owned items into the behavioural effects the simulation should honour. */
export function collectItemEffects(ownedItemIds: readonly string[]): readonly ItemEffect[] {
  const effects: ItemEffect[] = [];
  for (const id of ownedItemIds) {
    const definition = itemById(id);
    if (definition?.effects) effects.push(...definition.effects);
  }
  return effects;
}

export const ITEM_IDS: readonly string[] = Object.freeze(ITEM_CATALOG.map((entry) => entry.id));

export function itemById(id: string): ItemDefinition | null {
  return ITEM_CATALOG.find((entry) => entry.id === id) ?? null;
}

export function isItemId(value: unknown): value is string {
  return typeof value === "string" && ITEM_CATALOG.some((entry) => entry.id === value);
}

/**
 * Folds a list of owned item ids into one accumulated `Partial<PlayerStatBlock>`
 * — the shape carried on the run build as `itemStats`. Duplicate ids stack (you
 * can own two of an item), unknown ids are ignored, and only fields an item
 * actually touches appear in the result.
 */
export function foldItemStats(ownedItemIds: readonly string[]): Partial<PlayerStatBlock> {
  const totals: Partial<PlayerStatBlock> = {};
  for (const id of ownedItemIds) {
    const definition = itemById(id);
    if (!definition) continue;
    for (const key of Object.keys(definition.statModifiers) as (keyof PlayerStatBlock)[]) {
      const value = definition.statModifiers[key];
      if (typeof value !== "number") continue;
      totals[key] = (totals[key] ?? 0) + value;
    }
  }
  return totals;
}

/** Every stat key an item may modify — the keys of the resolved stat block. */
export const ITEM_STAT_KEYS: readonly (keyof PlayerStatBlock)[] = Object.freeze(
  Object.keys(NO_PLAYER_STATS) as (keyof PlayerStatBlock)[],
);
