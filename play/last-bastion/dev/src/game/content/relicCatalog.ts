/**
 * Relics and Artifacts (Task 94 reward pool), the run-long item layer distinct
 * from level-up upgrades and pre-drop perks. Designed in `last-bastion-game.md`
 * ("Progression") and `last-bastion-content.md` ("First relic set" / "First
 * Artifact set"); magnitudes here are the tuning-pass proposals that will move
 * to `wave_balance.md` when balance opens.
 *
 * This mirrors `perkCatalog`: the catalog is pure data, and
 * `resolveRelicModifiers` folds the owned relics plus the single equipped
 * artifact into one flat `RelicRunModifiers` bag that combat reads at the same
 * kind of resolution points it already reads `PerkRunModifiers`. Numeric fields
 * combine directly; behavioural effects that need a combat hook are exposed as
 * flags the simulation consumes when each is wired. Keeping this a pure
 * boundary means the resolver is unit-testable and the event catalogue,
 * codex, and future in-run reward screen all request the same stable ids.
 */

export type RelicId =
  | "rel-ash-halo"
  | "rel-arc-furnace"
  | "rel-blood-circuit"
  | "rel-bunker-cache"
  | "rel-cold-front"
  | "rel-hunting-party"
  | "rel-execution-order"
  | "rel-wrecker"
  | "rel-safe-passage"
  | "rel-iron-harvest"
  | "rel-polar-relay"
  | "rel-grave-robber"
  | "rel-storm-runner"
  | "rel-falling-star"
  | "rel-dead-reckoning"
  | "rel-signal-flare"
  | "rel-redoubt-key"
  | "rel-drift-compass"
  | "rel-wildfire"
  | "rel-backdraft"
  | "rel-shatterpoint"
  | "rel-duelist-seal"
  | "rel-storm-cell"
  | "rel-deep-reserves"
  | "rel-core-sample"
  | "rel-raptor-claw"
  | "rel-leech-nest"
  | "rel-last-patrol"
  | "rel-faraday-mesh"
  | "rel-tidal-lock"
  | "rel-breach-team"
  | "rel-emergency-exit"
  | "rel-drone-salvage"
  | "rel-rescue-coil"
  | "rel-gut-hook"
  | "rel-beam-splitter"
  | "rel-scrap-sieve"
  | "rel-combat-spindle"
  | "rel-impact-web"
  | "rel-prism-seed"
  | "rel-brace-clamp"
  | "rel-fuel-siphon"
  | "rel-jump-cable"
  | "rel-stone-drill"
  | "rel-backfeed"
  | "rel-recycler"
  | "rel-red-filter"
  | "rel-fracture-plate"
  | "rel-power-shunt"
  | "rel-sentinel-band"
  | "rel-prospector"
  | "rel-wound-battery"
  | "rel-shock-glass"
  | "rel-drone-compass"
  | "rel-adrenal-lens"
  | "rel-breakwater"
  | "rel-wire-mesh"
  | "rel-lance-coupler"
  | "rel-stabiliser-gyro"
  | "rel-salvaged-capacitor"
  | "rel-blast-baffle"
  | "rel-hunters-beacon"
  | "rel-field-lattice"
  | "rel-kinetic-greaves"
  | "rel-butchers-rig"
  | "rel-riot-plating"
  | "rel-executioners-mark"
  | "rel-breachers-wedge"
  | "rel-coolant-loop"
  | "rel-element-primer"
  | "rel-salvage-optics"
  | "rel-overwatch-rig";

export type ArtifactId =
  | "art-helios-array"
  | "art-siege-mandate"
  | "art-predator-crown"
  | "art-gravity-spurs"
  | "art-tithe-engine"
  | "art-last-light"
  | "art-hive-needle"
  | "art-thorn-shell"
  | "art-ion-bloom"
  | "art-ghost-drive"
  | "art-hunter-matrix"
  | "art-field-crucible"
  | "art-iron-pulse"
  | "art-phoenix-drive"
  | "art-vortex-heart"
  | "art-reflex-crown"
  | "art-thunder-forge"
  | "art-dead-zone"
  | "art-overrun"
  | "art-night-shift"
  | "art-war-treasury"
  | "art-iron-avalanche"
  | "art-ice-age"
  | "art-feral-instinct"
  | "art-event-horizon-core"
  | "art-broodbreaker-seal"
  | "art-last-bastion-protocol"
  | "art-scavengers-manifest"
  | "art-symbiote-heart"
  | "art-berserkers-chip"
  | "art-aegis-reactor"
  | "art-overclock-core"
  | "art-chrono-capacitor"
  | "art-bastion-beacon"
  | "art-null-field"
  | "art-warp-anchor";

export interface RelicDefinition {
  id: RelicId;
  name: string;
  /** Player-facing rule change, matching the codex copy. */
  description: string;
}

export interface ArtifactDefinition {
  id: ArtifactId;
  name: string;
  description: string;
}

export const RELIC_CATALOG: readonly RelicDefinition[] = Object.freeze([
  { id: "rel-stabiliser-gyro", name: "Stabiliser Gyro", description: "Weapon spread narrows while you are moving." },
  { id: "rel-salvaged-capacitor", name: "Salvaged Capacitor", description: "Every fifth non-melee hit arcs a small chain to a nearby enemy." },
  { id: "rel-blast-baffle", name: "Blast Baffle", description: "Self and explosive damage to you is halved; your explosions are slightly larger." },
  { id: "rel-hunters-beacon", name: "Hunter's Beacon", description: "Elites are marked earlier and take bonus damage right after a telegraphed miss." },
  { id: "rel-field-lattice", name: "Field Lattice", description: "Picking up health emits a short slowing pulse around you." },
  { id: "rel-kinetic-greaves", name: "Kinetic Greaves", description: "Your evasive move travels further, but its recovery is slightly longer." },
  { id: "rel-butchers-rig", name: "Butcher's Rig", description: "Melee weapons hit considerably harder." },
  { id: "rel-riot-plating", name: "Riot Plating", description: "You gain armour while anything is inside arm's reach." },
  { id: "rel-executioners-mark", name: "Executioner's Mark", description: "You deal bonus damage to badly wounded enemies." },
  // 31 July 2026. Wedge and Coolant Loop were designed alongside the released
  // weapons and never built; the other three back build directions the rack
  // now supports but nothing rewarded — terrain play, status stacking, and
  // holding a firing position.
  { id: "rel-breachers-wedge", name: "Breacher's Wedge", description: "You tear through cover and world objects far faster." },
  { id: "rel-coolant-loop", name: "Coolant Loop", description: "Sustained beam weapons run hotter without falling off." },
  { id: "rel-element-primer", name: "Element Primer", description: "Your elemental hits build status effects much faster." },
  { id: "rel-salvage-optics", name: "Salvage Optics", description: "Destroying a world object shakes loose a little Scrap." },
  { id: "rel-overwatch-rig", name: "Overwatch Rig", description: "Holding still briefly sharpens your ranged damage." },
  { id: "rel-ash-halo", name: "Ash Halo", description: "Blast radius +12%." },
  { id: "rel-arc-furnace", name: "Arc Furnace", description: "Every fourth attack arcs for 2. Mark elites early." },
  { id: "rel-blood-circuit", name: "Blood Circuit", description: "Restore 0.025 HP per kill. +20% execution bonus." },
  { id: "rel-bunker-cache", name: "Bunker Cache", description: "Gain 1 scrap per destroyed object. +60% terrain damage." },
  { id: "rel-cold-front", name: "Cold Front", description: "Health pickups pulse cold. +12% dodge distance." },
  { id: "rel-hunting-party", name: "Hunting Party", description: "Mark elites early. +10% scrap." },
  { id: "rel-execution-order", name: "Execution Order", description: "+20% execution bonus. +20% status buildup." },
  { id: "rel-wrecker", name: "Wrecker", description: "+60% terrain damage. +10% melee damage." },
  { id: "rel-safe-passage", name: "Safe Passage", description: "+12% dodge distance. +15% shield recharge." },
  { id: "rel-iron-harvest", name: "Iron Harvest", description: "+10% scrap. +10% blast radius." },
  { id: "rel-polar-relay", name: "Polar Relay", description: "+20% status buildup. Moving spread −25%." },
  { id: "rel-grave-robber", name: "Grave Robber", description: "+10% melee damage. +15% beam damage." },
  { id: "rel-storm-runner", name: "Storm Runner", description: "+15% shield recharge. +2 close armour." },
  { id: "rel-falling-star", name: "Falling Star", description: "+10% blast radius. Every fourth attack arcs for 2." },
  { id: "rel-dead-reckoning", name: "Dead Reckoning", description: "Moving spread −25%. Restore 0.025 HP per kill." },
  { id: "rel-signal-flare", name: "Signal Flare", description: "+15% beam damage. Gain 1 scrap per destroyed object." },
  { id: "rel-redoubt-key", name: "Redoubt Key", description: "+2 close armour. Health pickups pulse cold." },
  { id: "rel-drift-compass", name: "Drift Compass", description: "Every fourth attack arcs for 2. +12% dodge distance." },
  { id: "rel-wildfire", name: "Wildfire", description: "Restore 0.025 HP per kill. +10% scrap." },
  { id: "rel-backdraft", name: "Backdraft", description: "Gain 1 scrap per destroyed object. +20% status buildup." },
  { id: "rel-shatterpoint", name: "Shatterpoint", description: "Health pickups pulse cold. +10% melee damage." },
  { id: "rel-duelist-seal", name: "Duelist Seal", description: "Mark elites early. +15% shield recharge." },
  { id: "rel-storm-cell", name: "Storm Cell", description: "+20% execution bonus. +10% blast radius." },
  { id: "rel-deep-reserves", name: "Deep Reserves", description: "+60% terrain damage. Moving spread −25%." },
  { id: "rel-core-sample", name: "Core Sample", description: "+12% dodge distance. +15% beam damage." },
  { id: "rel-raptor-claw", name: "Raptor Claw", description: "+10% scrap. +2 close armour." },
  { id: "rel-leech-nest", name: "Leech Nest", description: "+20% status buildup. Every fourth attack arcs for 2." },
  { id: "rel-last-patrol", name: "Last Patrol", description: "+10% melee damage. Restore 0.025 HP per kill." },
  { id: "rel-faraday-mesh", name: "Faraday Mesh", description: "+15% shield recharge. Gain 1 scrap per destroyed object." },
  { id: "rel-tidal-lock", name: "Tidal Lock", description: "+10% blast radius. Health pickups pulse cold." },
  { id: "rel-breach-team", name: "Breach Team", description: "Moving spread −25%. Mark elites early." },
  { id: "rel-emergency-exit", name: "Emergency Exit", description: "+15% beam damage. +20% execution bonus." },
  { id: "rel-drone-salvage", name: "Drone Salvage", description: "+2 close armour. +60% terrain damage." },
  { id: "rel-rescue-coil", name: "Rescue Coil", description: "Shield recharge +20%." },
  { id: "rel-gut-hook", name: "Gut Hook", description: "Melee damage +14%." },
  { id: "rel-beam-splitter", name: "Beam Splitter", description: "Beam damage +18%." },
  { id: "rel-scrap-sieve", name: "Scrap Sieve", description: "Scrap income +10%." },
  { id: "rel-combat-spindle", name: "Combat Spindle", description: "Moving spread reduced 18%." },
  { id: "rel-impact-web", name: "Impact Web", description: "Self explosive damage reduced 30%." },
  { id: "rel-prism-seed", name: "Prism Seed", description: "Status buildup +30%." },
  { id: "rel-brace-clamp", name: "Brace Clamp", description: "+2 close armour." },
  { id: "rel-fuel-siphon", name: "Fuel Siphon", description: "Restore 0.025 HP per kill." },
  { id: "rel-jump-cable", name: "Jump Cable", description: "Evade distance +12%." },
  { id: "rel-stone-drill", name: "Stone Drill", description: "Terrain damage +80%." },
  { id: "rel-backfeed", name: "Backfeed", description: "Shorten shield delay by 20%." },
  { id: "rel-recycler", name: "Recycler", description: "One extra scrap per destroyed object." },
  { id: "rel-red-filter", name: "Red Filter", description: "+18% execution damage." },
  { id: "rel-fracture-plate", name: "Fracture Plate", description: "Blast radius +10% and terrain damage +50%." },
  { id: "rel-power-shunt", name: "Power Shunt", description: "Beam damage +25% but melee damage −10%." },
  { id: "rel-sentinel-band", name: "Sentinel Band", description: "+1 close armour and +10% melee damage." },
  { id: "rel-prospector", name: "Prospector", description: "Scrap +15% but evade distance −5%." },
  { id: "rel-wound-battery", name: "Wound Battery", description: "+10% damage at zero health, scaled by missing HP." },
  { id: "rel-shock-glass", name: "Shock Glass", description: "Status +20% and beam damage +8%." },
  { id: "rel-drone-compass", name: "Drone Compass", description: "Moving spread −10% and evade distance +8%." },
  { id: "rel-adrenal-lens", name: "Adrenal Lens", description: "Execution bonus +10% and melee damage +8%." },
  { id: "rel-breakwater", name: "Breakwater", description: "Reduce shield delay 10% and self blast damage 15%." },
  { id: "rel-wire-mesh", name: "Wire Mesh", description: "Recharge +12% and terrain damage +25%." },
  { id: "rel-lance-coupler", name: "Lance Coupler", description: "Status +18% and blast radius +8%." },
]);

export const ARTIFACT_CATALOG: readonly ArtifactDefinition[] = Object.freeze([
  { id: "art-event-horizon-core", name: "Event Horizon Core", description: "Periodically turns your next projectile impact into a pull-and-implode event." },
  { id: "art-broodbreaker-seal", name: "Broodbreaker Seal", description: "Destroyed eggs damage nearby aliens and cannot hatch during their final crack window." },
  { id: "art-last-bastion-protocol", name: "Last Bastion Protocol", description: "At critical health your weapons brace into a tighter, faster formation; long cooldown." },
  { id: "art-scavengers-manifest", name: "Scavenger's Manifest", description: "Doubles the Scrap you collect." },
  { id: "art-symbiote-heart", name: "Symbiote Heart", description: "Killing an enemy restores a sliver of health." },
  { id: "art-berserkers-chip", name: "Berserker's Chip", description: "The lower your health, the more damage you deal — up to +50% at critical." },
  { id: "art-aegis-reactor", name: "Aegis Reactor", description: "Your shield recharges faster and starts sooner after taking damage." },
  { id: "art-overclock-core", name: "Overclock Core", description: "Each kill briefly stacks fire rate; the stacks decay if you stop killing." },
  { id: "art-chrono-capacitor", name: "Chrono Capacitor", description: "Dodging an attack refunds part of your evasive cooldown." },
  { id: "art-bastion-beacon", name: "Bastion Beacon", description: "The first death in a run leaves you standing at a sliver of health. Once only." },
  { id: "art-null-field", name: "Null Field", description: "The first hit you take each wave is negated entirely." },
  { id: "art-warp-anchor", name: "Warp Anchor", description: "Taking a hit blinks you a short distance away from the attacker." },
  { id: "art-helios-array", name: "Helios Array", description: "Beam damage +45% and status +30%." },
  { id: "art-siege-mandate", name: "Siege Mandate", description: "Blast radius +35% and triple terrain damage." },
  { id: "art-predator-crown", name: "Predator Crown", description: "Melee damage +40% and +3 close armour." },
  { id: "art-gravity-spurs", name: "Gravity Spurs", description: "Evade distance +35% and moving spread −50%." },
  { id: "art-tithe-engine", name: "Tithe Engine", description: "Scrap +40% and +2 scrap per destroyed object." },
  { id: "art-last-light", name: "Last Light", description: "Shield recharge +40% and restore 0.05 HP per kill." },
  { id: "art-hive-needle", name: "Hive Needle", description: "Execution bonus +40% and status +40%." },
  { id: "art-thorn-shell", name: "Thorn Shell", description: "+5 close armour and halve self blast damage." },
  { id: "art-ion-bloom", name: "Ion Bloom", description: "Status buildup doubled and blast radius +12%." },
  { id: "art-ghost-drive", name: "Ghost Drive", description: "Halve shield delay and evade 20% further." },
  { id: "art-hunter-matrix", name: "Hunter Matrix", description: "Execution bonus +35% and melee damage +20%." },
  { id: "art-field-crucible", name: "Field Crucible", description: "Scrap +25% and beam damage +25%." },
  { id: "art-iron-pulse", name: "Iron Pulse", description: "+3 close armour and shield recharge +30%." },
  { id: "art-phoenix-drive", name: "Phoenix Drive", description: "Revive once. +10% melee damage." },
  { id: "art-vortex-heart", name: "Vortex Heart", description: "Implode every 6s. +15% shield recharge." },
  { id: "art-reflex-crown", name: "Reflex Crown", description: "Dodge refunds half recovery. +10% blast radius." },
  { id: "art-thunder-forge", name: "Thunder Forge", description: "Every third attack arcs for 3. Moving spread −25%." },
  { id: "art-dead-zone", name: "Dead Zone", description: "Halve self blast damage. +15% beam damage." },
  { id: "art-overrun", name: "Overrun", description: "Gain 5% fire rate per kill up to six stacks. +2 close armour." },
  { id: "art-night-shift", name: "Night Shift", description: "Shield delay −40%. Every fourth attack arcs for 2." },
  { id: "art-war-treasury", name: "War Treasury", description: "+35% scrap. Restore 0.025 HP per kill." },
  { id: "art-iron-avalanche", name: "Iron Avalanche", description: "+5 close armour. Gain 1 scrap per destroyed object." },
  { id: "art-ice-age", name: "Ice Age", description: "Health pickups pulse cold. +60% status buildup." },
  { id: "art-feral-instinct", name: "Feral Instinct", description: "Heal 0.08 HP per kill. Mark elites early." },
]);

export const RELIC_IDS: readonly RelicId[] = Object.freeze(RELIC_CATALOG.map((relic) => relic.id));
export const ARTIFACT_IDS: readonly ArtifactId[] = Object.freeze(ARTIFACT_CATALOG.map((artifact) => artifact.id));

/**
 * The flat, resolved effect bag combat reads. Numeric multipliers default to 1
 * (no change); additive bonuses default to 0; behavioural hooks default off.
 * A `null` cadence means "this relic is not owned".
 */
export interface RelicRunModifiers {
  /** Stabiliser Gyro: spread multiplier applied while the hero is moving. */
  movingSpreadMultiplier: number;
  /** Salvaged Capacitor: fire a chain arc on every Nth non-melee hit, or null. */
  chainArcEveryNthAttack: number | null;
  /** Salvaged Capacitor: damage of that chain arc, on the 2-damage baseline. */
  chainArcDamage: number;
  /** Blast Baffle: multiplier on explosive/self damage the hero takes. */
  selfExplosiveDamageMultiplier: number;
  /** Blast Baffle: multiplier on the hero's own explosion radius. */
  explosionRadiusMultiplier: number;
  /** Hunter's Beacon: elites acquire their mark sooner. */
  eliteMarkedEarlier: boolean;
  /** Hunter's Beacon: extra fraction of damage to an elite just after it whiffs. */
  eliteBonusDamageAfterMiss: number;
  /** Field Lattice: health pickups emit a slowing pulse. */
  healthPickupSlowPulse: boolean;
  /** Kinetic Greaves: evasive-move distance multiplier. */
  evasiveDistanceMultiplier: number;
  /** Kinetic Greaves: evasive-move recovery multiplier (the cost). */
  evasiveRecoveryMultiplier: number;
  /** Breacher's Wedge: multiplier on damage dealt to terrain and world objects. */
  terrainDamageMultiplier: number;
  /** Coolant Loop: multiplier on sustained beam damage. */
  beamDamageMultiplier: number;
  /** Element Primer: multiplier on status buildup dealt by elemental hits. */
  statusBuildupMultiplier: number;
  /** Scavenger's Eye: Scrap granted when a destructible world object dies. */
  scrapPerWorldObjectDestroyed: number;
  /** Overwatch Rig: seconds stationary before the ranged bonus applies. */
  stationaryRangedBonusAfterSeconds: number | null;
  /** Overwatch Rig: extra ranged damage fraction once that threshold is met. */
  stationaryRangedBonusDamage: number;
  /** The single equipped artifact, or null. */
  equippedArtifactId: ArtifactId | null;
  /** Event Horizon Core: seconds between implosion charges, or null. */
  /** Butcher's Rig: multiplies melee-pattern weapon damage. */
  meleeDamageMultiplier: number;
  /** Riot Plating: extra armour while an enemy is within arm's reach. */
  closeQuartersArmour: number;
  /** Executioner's Mark: bonus damage fraction against badly wounded enemies. */
  executeBonusDamage: number;
  /** Overclock Core: fire-rate gained per kill stack, and how many stack. */
  fireRatePerKill: number;
  fireRateKillStackCap: number;
  /** Chrono Capacitor: fraction of the evasive cooldown refunded on a dodge. */
  evasiveRefundOnDodge: number;
  /** Bastion Beacon: survive the first lethal hit of the run once. */
  revivesOnce: boolean;
  /** Null Field: negate the first hit taken each wave. */
  negatesFirstHitPerWave: boolean;
  /** Warp Anchor: metres blinked away from an attacker when hit. */
  blinkOnHitMetres: number;
  implosionEverySeconds: number | null;
  /** Broodbreaker Seal: damage dealt to nearby aliens when an egg dies. */
  eggDeathDamage: number;
  /** Broodbreaker Seal: eggs cannot hatch during their final crack window. */
  preventHatchDuringCrack: boolean;
  /** Last Bastion Protocol: brace the weapon ring at critical health. */
  criticalHealthBraceFormation: boolean;
  /** Scavenger's Manifest: multiplier on all Scrap collected. */
  scrapMultiplier: number;
  /** Symbiote Heart: health restored per enemy kill. */
  lifestealPerKill: number;
  /** Berserker's Chip: extra outgoing-damage fraction at 0 health, scaling with missing health. */
  berserkerMaxBonusDamage: number;
  /** Aegis Reactor: multiplier on shield recharge rate (>1 is faster). */
  shieldRechargeMultiplier: number;
  /** Aegis Reactor: multiplier on the post-damage shield recharge delay (<1 is sooner). */
  shieldRechargeDelayMultiplier: number;
}

export const NO_RELIC_MODIFIERS: Readonly<RelicRunModifiers> = Object.freeze({
  movingSpreadMultiplier: 1,
  chainArcEveryNthAttack: null,
  chainArcDamage: 0,
  selfExplosiveDamageMultiplier: 1,
  explosionRadiusMultiplier: 1,
  eliteMarkedEarlier: false,
  eliteBonusDamageAfterMiss: 0,
  healthPickupSlowPulse: false,
  evasiveDistanceMultiplier: 1,
  evasiveRecoveryMultiplier: 1,
  terrainDamageMultiplier: 1,
  beamDamageMultiplier: 1,
  statusBuildupMultiplier: 1,
  scrapPerWorldObjectDestroyed: 0,
  stationaryRangedBonusAfterSeconds: null,
  stationaryRangedBonusDamage: 0,
  equippedArtifactId: null,
  meleeDamageMultiplier: 1,
  closeQuartersArmour: 0,
  executeBonusDamage: 0,
  fireRatePerKill: 0,
  fireRateKillStackCap: 0,
  evasiveRefundOnDodge: 0,
  revivesOnce: false,
  negatesFirstHitPerWave: false,
  blinkOnHitMetres: 0,
  implosionEverySeconds: null,
  eggDeathDamage: 0,
  preventHatchDuringCrack: false,
  criticalHealthBraceFormation: false,
  scrapMultiplier: 1,
  lifestealPerKill: 0,
  berserkerMaxBonusDamage: 0,
  shieldRechargeMultiplier: 1,
  shieldRechargeDelayMultiplier: 1,
});

export function isRelicId(value: unknown): value is RelicId {
  return typeof value === "string" && RELIC_CATALOG.some((relic) => relic.id === value);
}

export function isArtifactId(value: unknown): value is ArtifactId {
  return typeof value === "string" && ARTIFACT_CATALOG.some((artifact) => artifact.id === value);
}

export function relicById(id: RelicId): RelicDefinition {
  return RELIC_CATALOG.find((relic) => relic.id === id)!;
}

export function artifactById(id: ArtifactId): ArtifactDefinition {
  return ARTIFACT_CATALOG.find((artifact) => artifact.id === id)!;
}

/**
 * Folds owned relics and one equipped artifact into a single modifier bag.
 * Duplicate relic ids apply once (the design allows one copy unless stated),
 * unknown ids are ignored, and a null/absent artifact leaves the artifact
 * fields at their neutral defaults.
 */
export function resolveRelicModifiers(
  ownedRelicIds: readonly RelicId[] | null | undefined,
  equippedArtifactId: ArtifactId | null | undefined,
): RelicRunModifiers {
  const modifiers: RelicRunModifiers = { ...NO_RELIC_MODIFIERS };
  const owned = new Set((ownedRelicIds ?? []).filter(isRelicId));

  if (owned.has("rel-stabiliser-gyro")) {
    modifiers.movingSpreadMultiplier = 0.65;
  }
  if (owned.has("rel-salvaged-capacitor")) {
    modifiers.chainArcEveryNthAttack = 5;
    modifiers.chainArcDamage = 2;
  }
  if (owned.has("rel-blast-baffle")) {
    modifiers.selfExplosiveDamageMultiplier = 0.5;
    modifiers.explosionRadiusMultiplier = 1.15;
  }
  if (owned.has("rel-hunters-beacon")) {
    modifiers.eliteMarkedEarlier = true;
    modifiers.eliteBonusDamageAfterMiss = 0.15;
  }
  if (owned.has("rel-field-lattice")) {
    modifiers.healthPickupSlowPulse = true;
  }
  if (owned.has("rel-butchers-rig")) {
    modifiers.meleeDamageMultiplier = 1.25;
  }
  if (owned.has("rel-riot-plating")) {
    modifiers.closeQuartersArmour = 4;
  }
  if (owned.has("rel-executioners-mark")) {
    modifiers.executeBonusDamage = 0.5;
  }
  if (owned.has("rel-kinetic-greaves")) {
    modifiers.evasiveDistanceMultiplier = 1.25;
    modifiers.evasiveRecoveryMultiplier = 1.2;
  }
  if (owned.has("rel-breachers-wedge")) {
    modifiers.terrainDamageMultiplier = 2.5;
  }
  if (owned.has("rel-coolant-loop")) {
    modifiers.beamDamageMultiplier = 1.3;
  }
  if (owned.has("rel-element-primer")) {
    modifiers.statusBuildupMultiplier = 2;
  }
  if (owned.has("rel-salvage-optics")) {
    modifiers.scrapPerWorldObjectDestroyed = 1;
  }
  if (owned.has("rel-overwatch-rig")) {
    modifiers.stationaryRangedBonusAfterSeconds = 1.5;
    modifiers.stationaryRangedBonusDamage = 0.25;
  }

  if (equippedArtifactId && isArtifactId(equippedArtifactId)) {
    modifiers.equippedArtifactId = equippedArtifactId;
    switch (equippedArtifactId) {
      case "art-event-horizon-core":
        modifiers.implosionEverySeconds = 8;
        break;
      case "art-overclock-core":
        modifiers.fireRatePerKill = 0.06;
        modifiers.fireRateKillStackCap = 5;
        break;
      case "art-chrono-capacitor":
        modifiers.evasiveRefundOnDodge = 0.5;
        break;
      case "art-bastion-beacon":
        modifiers.revivesOnce = true;
        break;
      case "art-null-field":
        modifiers.negatesFirstHitPerWave = true;
        break;
      case "art-warp-anchor":
        modifiers.blinkOnHitMetres = 3;
        break;
      case "art-broodbreaker-seal":
        modifiers.eggDeathDamage = 4;
        modifiers.preventHatchDuringCrack = true;
        break;
      case "art-last-bastion-protocol":
        modifiers.criticalHealthBraceFormation = true;
        break;
      case "art-scavengers-manifest":
        modifiers.scrapMultiplier = 2;
        break;
      case "art-symbiote-heart":
        modifiers.lifestealPerKill = 0.15;
        break;
      case "art-berserkers-chip":
        modifiers.berserkerMaxBonusDamage = 0.5;
        break;
      case "art-aegis-reactor":
        modifiers.shieldRechargeMultiplier = 1.6;
        modifiers.shieldRechargeDelayMultiplier = 0.5;
        break;
    }
  }

  if(owned.has("rel-ash-halo")){modifiers.explosionRadiusMultiplier*=1.12;}
  if(owned.has("rel-rescue-coil")){modifiers.shieldRechargeMultiplier*=1.2;}
  if(owned.has("rel-gut-hook")){modifiers.meleeDamageMultiplier*=1.14;}
  if(owned.has("rel-beam-splitter")){modifiers.beamDamageMultiplier*=1.18;}
  if(owned.has("rel-scrap-sieve")){modifiers.scrapMultiplier*=1.1;}
  if(owned.has("rel-combat-spindle")){modifiers.movingSpreadMultiplier*=.82;}
  if(owned.has("rel-impact-web")){modifiers.selfExplosiveDamageMultiplier*=.7;}
  if(owned.has("rel-prism-seed")){modifiers.statusBuildupMultiplier*=1.3;}
  if(owned.has("rel-brace-clamp")){modifiers.closeQuartersArmour+=2;}
  if(owned.has("rel-fuel-siphon")){modifiers.lifestealPerKill+=.025;}
  if(owned.has("rel-jump-cable")){modifiers.evasiveDistanceMultiplier*=1.12;}
  if(owned.has("rel-stone-drill")){modifiers.terrainDamageMultiplier*=1.8;}
  if(owned.has("rel-backfeed")){modifiers.shieldRechargeDelayMultiplier*=.8;}
  if(owned.has("rel-recycler")){modifiers.scrapPerWorldObjectDestroyed+=1;}
  if(owned.has("rel-red-filter")){modifiers.executeBonusDamage+=.18;}
  if(owned.has("rel-fracture-plate")){modifiers.explosionRadiusMultiplier*=1.1;modifiers.terrainDamageMultiplier*=1.5;}
  if(owned.has("rel-power-shunt")){modifiers.beamDamageMultiplier*=1.25;modifiers.meleeDamageMultiplier*=.9;}
  if(owned.has("rel-sentinel-band")){modifiers.closeQuartersArmour+=1;modifiers.meleeDamageMultiplier*=1.1;}
  if(owned.has("rel-prospector")){modifiers.scrapMultiplier*=1.15;modifiers.evasiveDistanceMultiplier*=.95;}
  if(owned.has("rel-wound-battery")){modifiers.berserkerMaxBonusDamage+=.1;}
  if(owned.has("rel-shock-glass")){modifiers.statusBuildupMultiplier*=1.2;modifiers.beamDamageMultiplier*=1.08;}
  if(owned.has("rel-drone-compass")){modifiers.movingSpreadMultiplier*=.9;modifiers.evasiveDistanceMultiplier*=1.08;}
  if(owned.has("rel-adrenal-lens")){modifiers.executeBonusDamage+=.1;modifiers.meleeDamageMultiplier*=1.08;}
  if(owned.has("rel-breakwater")){modifiers.shieldRechargeDelayMultiplier*=.9;modifiers.selfExplosiveDamageMultiplier*=.85;}
  if(owned.has("rel-wire-mesh")){modifiers.shieldRechargeMultiplier*=1.12;modifiers.terrainDamageMultiplier*=1.25;}
  if(owned.has("rel-lance-coupler")){modifiers.statusBuildupMultiplier*=1.18;modifiers.explosionRadiusMultiplier*=1.08;}
  if(equippedArtifactId==="art-helios-array"){modifiers.beamDamageMultiplier*=1.45;modifiers.statusBuildupMultiplier*=1.3;}
  if(equippedArtifactId==="art-siege-mandate"){modifiers.explosionRadiusMultiplier*=1.35;modifiers.terrainDamageMultiplier*=3;}
  if(equippedArtifactId==="art-predator-crown"){modifiers.meleeDamageMultiplier*=1.4;modifiers.closeQuartersArmour+=3;}
  if(equippedArtifactId==="art-gravity-spurs"){modifiers.evasiveDistanceMultiplier*=1.35;modifiers.movingSpreadMultiplier*=.5;}
  if(equippedArtifactId==="art-tithe-engine"){modifiers.scrapMultiplier*=1.4;modifiers.scrapPerWorldObjectDestroyed+=2;}
  if(equippedArtifactId==="art-last-light"){modifiers.shieldRechargeMultiplier*=1.4;modifiers.lifestealPerKill+=.05;}
  if(equippedArtifactId==="art-hive-needle"){modifiers.executeBonusDamage+=.4;modifiers.statusBuildupMultiplier*=1.4;}
  if(equippedArtifactId==="art-thorn-shell"){modifiers.closeQuartersArmour+=5;modifiers.selfExplosiveDamageMultiplier*=.5;}
  if(equippedArtifactId==="art-ion-bloom"){modifiers.statusBuildupMultiplier*=2;modifiers.explosionRadiusMultiplier*=1.12;}
  if(equippedArtifactId==="art-ghost-drive"){modifiers.shieldRechargeDelayMultiplier*=.5;modifiers.evasiveDistanceMultiplier*=1.2;}
  if(equippedArtifactId==="art-hunter-matrix"){modifiers.executeBonusDamage+=.35;modifiers.meleeDamageMultiplier*=1.2;}
  if(equippedArtifactId==="art-field-crucible"){modifiers.scrapMultiplier*=1.25;modifiers.beamDamageMultiplier*=1.25;}
  if(equippedArtifactId==="art-iron-pulse"){modifiers.closeQuartersArmour+=3;modifiers.shieldRechargeMultiplier*=1.3;}
  const m=modifiers;
  if(owned.has("rel-arc-furnace")){m.chainArcEveryNthAttack=4;m.chainArcDamage=2;m.eliteMarkedEarlier=true;}
  if(owned.has("rel-blood-circuit")){m.lifestealPerKill+=.025;m.executeBonusDamage+=.2;}
  if(owned.has("rel-bunker-cache")){m.scrapPerWorldObjectDestroyed+=1;m.terrainDamageMultiplier*=1.6;}
  if(owned.has("rel-cold-front")){m.healthPickupSlowPulse=true;m.evasiveDistanceMultiplier*=1.12;}
  if(owned.has("rel-hunting-party")){m.eliteMarkedEarlier=true;m.scrapMultiplier*=1.1;}
  if(owned.has("rel-execution-order")){m.executeBonusDamage+=.2;m.statusBuildupMultiplier*=1.2;}
  if(owned.has("rel-wrecker")){m.terrainDamageMultiplier*=1.6;m.meleeDamageMultiplier*=1.1;}
  if(owned.has("rel-safe-passage")){m.evasiveDistanceMultiplier*=1.12;m.shieldRechargeMultiplier*=1.15;}
  if(owned.has("rel-iron-harvest")){m.scrapMultiplier*=1.1;m.explosionRadiusMultiplier*=1.1;}
  if(owned.has("rel-polar-relay")){m.statusBuildupMultiplier*=1.2;m.movingSpreadMultiplier*=.75;}
  if(owned.has("rel-grave-robber")){m.meleeDamageMultiplier*=1.1;m.beamDamageMultiplier*=1.15;}
  if(owned.has("rel-storm-runner")){m.shieldRechargeMultiplier*=1.15;m.closeQuartersArmour+=2;}
  if(owned.has("rel-falling-star")){m.explosionRadiusMultiplier*=1.1;m.chainArcEveryNthAttack=4;m.chainArcDamage=2;}
  if(owned.has("rel-dead-reckoning")){m.movingSpreadMultiplier*=.75;m.lifestealPerKill+=.025;}
  if(owned.has("rel-signal-flare")){m.beamDamageMultiplier*=1.15;m.scrapPerWorldObjectDestroyed+=1;}
  if(owned.has("rel-redoubt-key")){m.closeQuartersArmour+=2;m.healthPickupSlowPulse=true;}
  if(owned.has("rel-drift-compass")){m.chainArcEveryNthAttack=4;m.chainArcDamage=2;m.evasiveDistanceMultiplier*=1.12;}
  if(owned.has("rel-wildfire")){m.lifestealPerKill+=.025;m.scrapMultiplier*=1.1;}
  if(owned.has("rel-backdraft")){m.scrapPerWorldObjectDestroyed+=1;m.statusBuildupMultiplier*=1.2;}
  if(owned.has("rel-shatterpoint")){m.healthPickupSlowPulse=true;m.meleeDamageMultiplier*=1.1;}
  if(owned.has("rel-duelist-seal")){m.eliteMarkedEarlier=true;m.shieldRechargeMultiplier*=1.15;}
  if(owned.has("rel-storm-cell")){m.executeBonusDamage+=.2;m.explosionRadiusMultiplier*=1.1;}
  if(owned.has("rel-deep-reserves")){m.terrainDamageMultiplier*=1.6;m.movingSpreadMultiplier*=.75;}
  if(owned.has("rel-core-sample")){m.evasiveDistanceMultiplier*=1.12;m.beamDamageMultiplier*=1.15;}
  if(owned.has("rel-raptor-claw")){m.scrapMultiplier*=1.1;m.closeQuartersArmour+=2;}
  if(owned.has("rel-leech-nest")){m.statusBuildupMultiplier*=1.2;m.chainArcEveryNthAttack=4;m.chainArcDamage=2;}
  if(owned.has("rel-last-patrol")){m.meleeDamageMultiplier*=1.1;m.lifestealPerKill+=.025;}
  if(owned.has("rel-faraday-mesh")){m.shieldRechargeMultiplier*=1.15;m.scrapPerWorldObjectDestroyed+=1;}
  if(owned.has("rel-tidal-lock")){m.explosionRadiusMultiplier*=1.1;m.healthPickupSlowPulse=true;}
  if(owned.has("rel-breach-team")){m.movingSpreadMultiplier*=.75;m.eliteMarkedEarlier=true;}
  if(owned.has("rel-emergency-exit")){m.beamDamageMultiplier*=1.15;m.executeBonusDamage+=.2;}
  if(owned.has("rel-drone-salvage")){m.closeQuartersArmour+=2;m.terrainDamageMultiplier*=1.6;}
  if(equippedArtifactId==="art-phoenix-drive"){m.revivesOnce=true;m.meleeDamageMultiplier*=1.1;}
  if(equippedArtifactId==="art-vortex-heart"){m.implosionEverySeconds=6;m.shieldRechargeMultiplier*=1.15;}
  if(equippedArtifactId==="art-reflex-crown"){m.evasiveRefundOnDodge=.5;m.explosionRadiusMultiplier*=1.1;}
  if(equippedArtifactId==="art-thunder-forge"){m.chainArcEveryNthAttack=3;m.chainArcDamage=3;m.movingSpreadMultiplier*=.75;}
  if(equippedArtifactId==="art-dead-zone"){m.selfExplosiveDamageMultiplier*=.5;m.beamDamageMultiplier*=1.15;}
  if(equippedArtifactId==="art-overrun"){m.fireRatePerKill=.05;m.fireRateKillStackCap=6;m.closeQuartersArmour+=2;}
  if(equippedArtifactId==="art-night-shift"){m.shieldRechargeDelayMultiplier*=.6;m.chainArcEveryNthAttack=4;m.chainArcDamage=2;}
  if(equippedArtifactId==="art-war-treasury"){m.scrapMultiplier*=1.35;m.lifestealPerKill+=.025;}
  if(equippedArtifactId==="art-iron-avalanche"){m.closeQuartersArmour+=5;m.scrapPerWorldObjectDestroyed+=1;}
  if(equippedArtifactId==="art-ice-age"){m.healthPickupSlowPulse=true;m.statusBuildupMultiplier*=1.6;}
  if(equippedArtifactId==="art-feral-instinct"){m.lifestealPerKill+=.08;m.eliteMarkedEarlier=true;}
  return modifiers;
}
