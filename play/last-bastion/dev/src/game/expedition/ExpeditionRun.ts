import {
  expeditionNodeById,
  generateExpeditionMap, generateConvoyMap,
  reachableNodes,
  type ExpeditionMapData,
} from "./ExpeditionMap";
import {
  cloneRunMetrics,
  EMPTY_RUN_METRICS,
  mergeRunMetrics,
  type RunMetrics,
} from "../run/RunSummary";
import {
  cloneTransformationAffinityState,
  type TransformationAffinityState,
} from "../transformations/TransformationAffinity";
import { isArtifactId, isRelicId, type ArtifactId, type RelicId } from "../content/relicCatalog";
import type { PowerupType } from "../combat/CombatSimulation";
import type { PlayerStatBlock } from "../stats/PlayerStatBlock";
import { normalizeThreatTier, type ThreatTier } from "./ThreatTier";

/**
 * Mid-run expedition state (Task 38): which chart the run is on, where the
 * dropship sits, and what has been cleared. Pure and Phaser-free so traversal
 * legality and save round-trips are unit-testable. Node → encounter wiring
 * (Task 39) consumes `moveTo`; until then the map screen advances directly.
 *
 * The build snapshot carries the hero between encounters once Task 39 lands;
 * the schema exists now so save version 2 never needs a second migration.
 */
export interface ExpeditionBuildSnapshot {
  health: number;
  shield: number;
  level: number;
  experience: number;
  scrap: number;
  /** Equipped weapon ids with their merge tiers, rack order preserved. */
  weapons: readonly { weaponId: string; tier: number }[];
  /** Optional only for pre-schema-17 saves; empty slots retain their positions. */
  storedKit?: boolean | "medkit" | "emp-charge";
  preferredDraft?: import("../content/weaponCatalog").WeaponId;
  fieldRecord?:import("../equipment/FieldArmoury").FieldRecord;
    weaponStash?: import("../equipment/CarriedWeaponStash").CarriedWeaponStash;
  /** Taken upgrade ids with levels. */
  upgrades: readonly { upgradeId: string; level: number }[];
  /** Optional only for migration compatibility; every newly completed node writes it. */
  transformation?: TransformationAffinityState;
  /**
   * Run-long reward items granted by Shrine/Event nodes (Task 94). Optional for
   * migration compatibility; resolved into combat effects via
   * `resolveRelicModifiers`. Relics accumulate; one artifact is equipped.
   */
  relicIds?: readonly RelicId[];
  equippedArtifactId?: ArtifactId | null;
  /** Accumulated max-health delta from shrines (e.g. Shrine of Steel's cost). */
  maxHealthBonus?: number;
  /** Weapon rack slots granted by events, applied on top of the hero base. */
  weaponSlotBonus?: number;
  /** Field-drop kits (Phase 2 enabler events) carried into the next combat node's rotation. */
  carriedConsumables?: readonly PowerupType[];
  /** Bonus lifesteal-per-kill (Phase 2 enabler events), additive on top of any relic/artifact source. */
  bonusLifestealPerKill?: number;
  /**
   * Raw non-item stat contributions (Brotato overhaul — see
   * `archive/last-bastion-shop-economy-plan.md`). A partial `PlayerStatBlock` folded into
   * the resolved player stats at combat construction. Item purchases live in
   * `ownedItemIds`; this hook is for stat grants that aren't catalogue items
   * (e.g. a shrine handing out a raw stat) and for tests.
   */
  itemStats?: Partial<PlayerStatBlock>;
  /**
   * Owned shop item ids (Brotato overhaul). The source of truth for the item
   * economy — folded into the resolved stats via `foldItemStats`, and the future
   * home of sell/inventory. Duplicates are allowed (you can own two of an item).
   */
  ownedItemIds?: readonly string[];
  /**
   * Shop stock banned by the ban verb. The contract is run-long, so it rides the
   * build across nodes rather than living on a single `CombatSimulation`.
   */
  bannedShopIds?: readonly string[];
}

export interface ExpeditionRunState {
  mapSeed: number;
  chartVersion?: 2;
  finale?: import("./ExpeditionMap").Finale;
  threatTier: ThreatTier;
  currentNodeId: number;
  clearedNodeIds: readonly number[];
  build: ExpeditionBuildSnapshot | null;
  metrics: RunMetrics;
}

export interface ExpeditionRun {
  map: ExpeditionMapData;
  state: ExpeditionRunState;
}

export function startExpeditionRun(mapSeed: number, threatTier: ThreatTier = 0, regional = false, chartVersion?: 2): ExpeditionRun {
  const finale = regional ? (["containment-underworld","alien-hive","machine-foundry"] as const)[Math.abs(mapSeed) % 3] : undefined;
  const map = chartVersion === 2 ? generateConvoyMap(mapSeed, finale) : generateExpeditionMap(mapSeed, finale);
  return {
    map,
    state: {
      mapSeed, finale, chartVersion,
      threatTier,
      currentNodeId: map.startNodeId,
      clearedNodeIds: [map.startNodeId],
      build: null,
      metrics: cloneRunMetrics(EMPTY_RUN_METRICS),
    },
  };
}

/**
 * Restores a run from persisted state. Returns null when the state no longer
 * matches a valid chart position (foreign seed data, edited storage), so a
 * corrupt save degrades to "no run in progress" rather than a broken screen.
 */
export function resumeExpeditionRun(state: ExpeditionRunState): ExpeditionRun | null {
  const map = state.chartVersion === 2 ? generateConvoyMap(state.mapSeed, state.finale) : generateExpeditionMap(state.mapSeed, state.finale);
  const current = expeditionNodeById(map, state.currentNodeId);
  if (!current) {
    return null;
  }
  const validIds = new Set(map.nodes.map((node) => node.id));
  if (!state.clearedNodeIds.every((id) => validIds.has(id))) {
    return null;
  }
  const clearedNodes = state.clearedNodeIds
    .map((id) => expeditionNodeById(map, id)!)
    .sort((left, right) => left.column - right.column);
  if (
    clearedNodes.length === 0
    || clearedNodes[0]!.id !== map.startNodeId
    || clearedNodes.some((node, index) => (
      index > 0 && !clearedNodes[index - 1]!.next.includes(node.id)
    ))
  ) {
    return null;
  }
  const cleared = new Set(state.clearedNodeIds);
  const currentIsCleared = cleared.has(state.currentNodeId);
  const currentIsPending = map.nodes.some((node) => (
    cleared.has(node.id) && node.next.includes(state.currentNodeId)
  ));
  if (!currentIsCleared && !currentIsPending) {
    return null;
  }
  return {
    map,
    state: {
      ...state,
      threatTier: normalizeThreatTier(state.threatTier),
      clearedNodeIds: [...state.clearedNodeIds],
      metrics: cloneRunMetrics(state.metrics ?? EMPTY_RUN_METRICS),
    },
  };
}

/** Nodes the dropship may travel to from its current position. */
export function selectableNodeIds(run: ExpeditionRun): readonly number[] {
  if (!run.state.clearedNodeIds.includes(run.state.currentNodeId)) {
    return [];
  }
  return reachableNodes(run.map, run.state.currentNodeId).map((node) => node.id);
}

/**
 * Travels to a reachable node, marking it cleared. Returns null for illegal
 * targets — the screen must never be able to teleport the dropship.
 */
export function moveToNode(run: ExpeditionRun, nodeId: number): ExpeditionRun | null {
  if (!selectableNodeIds(run).includes(nodeId)) {
    return null;
  }
  return {
    map: run.map,
    state: {
      ...run.state,
      currentNodeId: nodeId,
      clearedNodeIds: [...run.state.clearedNodeIds],
    },
  };
}

/** Commits a successful node and the build that leaves it. Idempotent. */
export function completeCurrentNode(
  run: ExpeditionRun,
  build: ExpeditionBuildSnapshot,
  encounterMetrics: RunMetrics = EMPTY_RUN_METRICS,
): ExpeditionRun {
  if (!hasPendingEncounter(run) && run.state.build !== null) return run;
  const clearedNodeIds = hasPendingEncounter(run) ? [...run.state.clearedNodeIds, run.state.currentNodeId] : [...run.state.clearedNodeIds];
  return {
    map: run.map,
    state: {
      ...run.state,
      clearedNodeIds,
      build: cloneBuild(build),
      metrics: mergeRunMetrics(run.state.metrics, encounterMetrics),
    },
  };
}

export function hasPendingEncounter(run: ExpeditionRun): boolean {
  return !run.state.clearedNodeIds.includes(run.state.currentNodeId);
}

/** The run completes when the boss node has been cleared. */
export function isExpeditionComplete(run: ExpeditionRun): boolean {
  return run.state.clearedNodeIds.includes(run.map.bossNodeId);
}

/**
 * Chart regions for presentation: current pulses, reachable glow, cleared
 * dims with a stamp, and everything not on a forward path greys out.
 */
export type NodePresentation = "current" | "reachable" | "cleared" | "open" | "unreachable";

export function nodePresentation(run: ExpeditionRun, nodeId: number): NodePresentation {
  if (nodeId === run.state.currentNodeId) {
    return "current";
  }
  if (selectableNodeIds(run).includes(nodeId)) {
    return "reachable";
  }
  if (run.state.clearedNodeIds.includes(nodeId)) {
    return "cleared";
  }
  return forwardNodeIds(run).has(nodeId) ? "open" : "unreachable";
}

/** Every node still reachable by travelling forward from the current node. */
function forwardNodeIds(run: ExpeditionRun): ReadonlySet<number> {
  const seen = new Set<number>();
  const queue = [...selectableNodeIds(run)];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    const node = expeditionNodeById(run.map, id);
    for (const next of node?.next ?? []) {
      queue.push(next);
    }
  }
  return seen;
}

function cloneBuild(build: ExpeditionBuildSnapshot): ExpeditionBuildSnapshot {
  return {
    ...build,
    weapons: build.weapons.map((weapon) => ({ ...weapon })),
    ...(build.weaponStash ? { weaponStash: build.weaponStash.map((tile) => tile ? { ...tile } : null) } : {}),
    upgrades: build.upgrades.map((upgrade) => ({ ...upgrade })),
    transformation: cloneTransformationAffinityState(build.transformation),
    ...(build.relicIds ? { relicIds: [...build.relicIds] } : {}),
  };
}

/**
 * Sanitizes the reward-item carrier on a build: drops unknown relic/artifact
 * ids and floors the numeric bonuses, so edited or foreign save data degrades
 * to a safe carrier rather than propagating junk into combat.
 */
export function sanitizeBuildRewards(build: ExpeditionBuildSnapshot): ExpeditionBuildSnapshot {
  const relicIds = (build.relicIds ?? []).filter(isRelicId);
  const equippedArtifactId = build.equippedArtifactId && isArtifactId(build.equippedArtifactId)
    ? build.equippedArtifactId
    : null;
  const maxHealthBonus = Number.isFinite(build.maxHealthBonus) ? build.maxHealthBonus! : 0;
  const weaponSlotBonus = Number.isFinite(build.weaponSlotBonus) && build.weaponSlotBonus! > 0
    ? Math.floor(build.weaponSlotBonus!)
    : 0;
  return { ...build, relicIds, equippedArtifactId, maxHealthBonus, weaponSlotBonus };
}
