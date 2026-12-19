import {validRecord} from "../equipment/FieldArmoury";
import { normalizeCarriedWeaponStash, type CarriedWeaponStash } from "../equipment/CarriedWeaponStash";
import { dailyParticipation, type DailyParticipation, readDailyRecords, recordDailyAttempt, type DailyRecord } from "../run/DailyDrop";
import { isPerkId, unlockedPerkIds, type PerkId } from "../perks/perkCatalog";
import type { HeroDefinition } from "../hero/HeroDefinition";
import { heroDefinition, isHeroId } from "../hero/HeroCatalog";
import {
  DEFAULT_CONTROL_BINDINGS,
  normalizeControlBindings,
  type ControlBindings,
} from "../input/ControlBindings";
import {
  createRunSummary,
  cloneRunMetrics,
  EMPTY_RUN_METRICS,
  totalRunDamage,
  type RunMetrics,
  type RunSummary,
} from "../run/RunSummary";
import {
  createRunHistoryEntry,
  mergeRunHistories,
  normalizeCompletedAtMs,
  prependRunHistory,
  type RunHistoryEntry,
} from "../run/RunHistory";
import {
  cloneTransformationAffinityState,
  normalizeTransformationAffinityState,
  type TransformationAffinityState,
} from "../transformations/TransformationAffinity";
import { isArtifactId, isRelicId, type ArtifactId, type RelicId } from "../content/relicCatalog";
import { ITEM_STAT_KEYS, isItemId } from "../content/itemCatalog";
import type { PlayerStatBlock } from "../stats/PlayerStatBlock";
import { WEAPON_CATALOG, type WeaponId } from "../content/weaponCatalog";
import { UPGRADE_CATALOG, type UpgradeId } from "../content/upgradeCatalog";
import type { EffectQualityPreference } from "../performance/AdaptivePerformance";
import type { FrameCap, FullscreenMode } from "../rendering/DisplayCapabilities";
import type { RequestedPresentationMode } from "../rendering/DisplayPresentation";
import { normalizeThreatTier, type ThreatTier, type ThreatTierVictories } from "../expedition/ThreatTier";
import {
  canPurchaseArmoryNode, freeClearanceAvailable,
  canSelectArmoryNode,
  commandMarksForRun,
  isHeroDeploymentUnlocked,
  isArmoryNodeId,
  normalizePurchasedArmoryNodeIds,
  type ArmoryNodeId,
} from "../progression/ArmoryProgression";

/**
 * Versioned local persistence for settings and basic run progress.
 *
 * Browser storage can be cleared at any time, so nothing here may be treated
 * as a permanent cloud save. The schema carries a version number so future
 * releases can migrate rather than silently corrupt older data.
 */
export interface GameSettings {
  screenShakeEnabled: boolean;
  reducedFlashEnabled: boolean;
  soundEnabled: boolean;
  damageNumbersEnabled: boolean;
  cooldownTimersEnabled: boolean;
  affinityHudEnabled: boolean;
  autoFireEnabled: boolean;
  enemyHealthBars: "off" | "threats" | "all";
  reducedMotionEnabled: boolean;
  highContrastOutlinesEnabled: boolean;
  uiScale: 0.8 | 1 | 1.2;
  masterVolume: number;
  sfxVolume: number;
  uiVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  gamepadMoveDeadzone: number;
  gamepadAimDeadzone: number;
  gamepadAimSensitivity: number;
  gamepadVibrationStrength: number;
  aimAssistStrength: number;
  displaySizePercent: number;
  presentationMode: RequestedPresentationMode;
  fullscreenMode: FullscreenMode;
  selectedDisplayId: string | null;
  frameCap: FrameCap;
  brightness: number;
  gamma: number;
  screenShakeIntensity: number;
  radarSize: 0.75 | 1 | 1.25;
  offscreenThreatIndicators: "off" | "threats" | "all";
  colorVisionMode: "standard" | "deuteranopia" | "protanopia" | "tritanopia";
  combatResolution: "native" | "1080p" | "540p";
  suitArt: "classic" | "vanguard";
  enemyGlow: "off" | "low" | "medium" | "high";
  dangerHue: "red" | "orange" | "yellow" | "magenta" | "cyan";
  friendlyOpacity: "25%" | "50%" | "75%" | "100%";
  attackWarnings: "standard" | "enhanced";
  effectQuality: EffectQualityPreference;
  /**
   * §11.5. Drives a fixed-timestep accumulator (`FixedTimestepClock.ts`)
   * rather than scaling `deltaSeconds`, so the deterministic replay fixture
   * is unaffected — every simulation step is still exactly 1/60s regardless
   * of this value. 0.75x is the accessibility case; 1.25x is quality-of-life
   * for repeat runs. Difficulty-ladder and powerup uses are not implemented.
   */
  gameSpeedMultiplier: 0.75 | 1 | 1.25;
}

/**
 * One Monsterdex row. `seen` reveals the alien's name and silhouette; `kills`
 * reveals its stats once the threshold is met. Keyed by bestiary key
 * (elite kind, mini-boss kind, or enemy type) so a Carapace Scuttler is a
 * distinct dex entry from an ordinary Scuttler.
 */
export interface BestiaryEntry {
  seen: number;
  kills: number;
}

export type WeaponRecords = Partial<Record<WeaponId,{kills:number;victories:number;tier:number;bestDamage:number}>>;

/** Per-device high water marks, following the same policy as totalKills. */
export function weaponRecords(...sources:(WeaponRecords|undefined)[]):WeaponRecords {
  const out:WeaponRecords={};
  for(const id of Object.keys(WEAPON_CATALOG) as WeaponId[])for(const source of sources){
    const row=source?.[id];
    if(!row||typeof row!=="object")continue;
    const best=out[id];
    out[id]={
      kills:Math.max(best?.kills??0,readCount(row.kills)),
      victories:Math.max(best?.victories??0,readCount(row.victories)),
      tier:Math.min(5,Math.max(best?.tier??0,readCount(row.tier))),
      bestDamage:Math.max(best?.bestDamage??0,readCount(row.bestDamage))
    };
  }
  return out;
}

export interface GameProgress {
  weapons?:WeaponRecords;
  discoveries?:string[];
  runsFinished: number;
  victories: number;
  bestWaveReached: number;
  nodesCleared: number;
  bestNodesCleared: number;
  totalKills: number;
  totalDamage: number;
  totalScrapEarned: number;
  bestiary: Record<string, BestiaryEntry>;
  threatTierBestNodes: Record<ThreatTier, number>;
  threatTierVictories: Record<ThreatTier, number>;
  commandMarksLifetime: number;
  veteranSuits?: string[];
  wornSuits?: string[];
  freeClearance?: ArmoryNodeId;
  completedStages?: number;
  purchasedArmoryNodeIds: ArmoryNodeId[];
  /** Daily Drop best-of records keyed by local day. Additive: pre-Daily saves read as {}. */
  daily: Record<string, DailyRecord>;
  dailyParticipation?: DailyParticipation;
}

/**
 * Mid-run expedition autosave (schema v2, metrics in v4, inert transformation
 * state in v8, Shrine/Event reward carrier in v9, shop item carrier in v10).
 * Written when the dropship returns to the map, cleared when the run ends.
 * Shapes mirror `expedition/ExpeditionRun.ts`; kept structural here so the save
 * layer never imports game logic.
 */
export interface ExpeditionSave {
  mapSeed: number;
  chartVersion?: 2;
  pendingAmbush?: number;
  finale?: import("../expedition/ExpeditionMap").Finale;
  /** Optional only for schema 1-13 migration compatibility. */
  threatTier?: ThreatTier;
  currentNodeId: number;
  clearedNodeIds: number[];
  build: {
    health: number;
    shield: number;
    level: number;
    experience: number;
    scrap: number;
    weapons: { weaponId: string; tier: number }[];
    storedKit?: boolean | "medkit" | "emp-charge";
    preferredDraft?: WeaponId;
    carriedConsumables?: readonly import("../combat/CombatSimulation").PowerupType[];
    bonusLifestealPerKill?: number;
    fieldRecord?:import("../equipment/FieldArmoury").FieldRecord;
    weaponStash?: CarriedWeaponStash;
    upgrades: { upgradeId: string; level: number }[];
    transformation?: TransformationAffinityState;
    relicIds?: readonly RelicId[];
    equippedArtifactId?: ArtifactId | null;
    maxHealthBonus?: number;
    weaponSlotBonus?: number;
    /** Purchased catalogue items, duplicates allowed — they stack. */
    ownedItemIds?: readonly string[];
    /** Raw stat grants that are not catalogue items (level-up cards, event rewards). */
    itemStats?: Partial<PlayerStatBlock>;
    /** Shop stock banned for the rest of the run; the ban verb is run-long, not per-visit. */
    bannedShopIds?: readonly string[];
  } | null;
  metrics: RunMetrics;
}

/**
 * Current schema version. Single source of truth — the cloud-save policy and the
 * platform adapter gate on it, so bumping it here is the only edit a migration needs.
 */
export const SAVE_SCHEMA_VERSION = 17;

export interface SaveData {
  exodus?: string;
  version: typeof SAVE_SCHEMA_VERSION;
  settings: GameSettings;
  controls: ControlBindings;
  progress: GameProgress;
  expedition: ExpeditionSave | null;
  selectedPerkId: PerkId | null;
  selectedHeroId: HeroDefinition["id"];
  selectedThreatTier: ThreatTier;
  selectedArmoryNodeId: ArmoryNodeId | null;
  lastRunSummary: RunSummary | null;
  runHistory: RunHistoryEntry[];
}

export const SAVE_STORAGE_KEY = "last-bastion-save";

/** Kills required before a dex entry reveals its stats. Mirrored in the codex page. */
export const BESTIARY_KILLS_TO_REVEAL = 10;

export const DEFAULT_SAVE: Readonly<SaveData> = Object.freeze({
  version: SAVE_SCHEMA_VERSION,
  settings: Object.freeze({
    screenShakeEnabled: true,
    reducedFlashEnabled: false,
    soundEnabled: true,
    damageNumbersEnabled: true,
    cooldownTimersEnabled: true,
    affinityHudEnabled: true,
    autoFireEnabled: true,
    enemyHealthBars: "threats",
    reducedMotionEnabled: false,
    highContrastOutlinesEnabled: false,
    uiScale: 1,
    masterVolume: 1,
    sfxVolume: 1,
    uiVolume: 1,
    musicVolume: 1,
    ambienceVolume: 1,
    gamepadMoveDeadzone: 0.18,
    gamepadAimDeadzone: 0.25,
    gamepadAimSensitivity: 1,
    gamepadVibrationStrength: 0.75,
    aimAssistStrength: 0,
    displaySizePercent: 100,
    presentationMode: "auto",
    fullscreenMode: "windowed",
    selectedDisplayId: null,
    frameCap: "display",
    brightness: 1,
    gamma: 1,
    screenShakeIntensity: 1,
    radarSize: 1,
    offscreenThreatIndicators: "all",
    colorVisionMode: "standard",
    combatResolution:"native",
    suitArt: "vanguard",
    enemyGlow: "medium",
    dangerHue: "red",
    friendlyOpacity: "75%",
    attackWarnings: "enhanced",
    effectQuality: "auto",
    gameSpeedMultiplier: 1,
  }),
  controls: DEFAULT_CONTROL_BINDINGS,
  progress: Object.freeze({
    runsFinished: 0,
    victories: 0,
    bestWaveReached: 0,
    nodesCleared: 0,
    bestNodesCleared: 0,
    totalKills: 0,
    totalDamage: 0,
    totalScrapEarned: 0,
    bestiary: Object.freeze({}) as Record<string, BestiaryEntry>,
    threatTierBestNodes: Object.freeze({ 0: 0, 1: 0, 2: 0 }),
    threatTierVictories: Object.freeze({ 0: 0, 1: 0, 2: 0 }),
    commandMarksLifetime: 0, completedStages: 0, veteranSuits: [], wornSuits: [],
    purchasedArmoryNodeIds: Object.freeze([]) as unknown as ArmoryNodeId[],
    dailyParticipation: Object.freeze([]),
    daily: Object.freeze({}) as Record<string, DailyRecord>,
  }),
  expedition: null,
  selectedPerkId: "perk-veteran",
  selectedHeroId: "marine",
  selectedThreatTier: 0,
  selectedArmoryNodeId: null,
  lastRunSummary: null,
  runHistory: Object.freeze([]) as unknown as RunHistoryEntry[],
});

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export type SavePersistenceStatus = Readonly<{
  kind: "saved" | "memory-only" | "failed";
  operation: "none" | "read" | "write";
}>;

export type SaveImportPreview = Readonly<{
  save: SaveData;
  sourceVersion: number;
  summary: string;
}>;

export type SaveImportResult =
  | { ok: true; preview: SaveImportPreview }
  | { ok: false; error: string };

const SUPPORTED_SAVE_VERSIONS = Object.freeze([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
]);

/**
 * Save-facing content IDs are an API. Add an old -> current entry here in the
 * same change that renames catalogue content. Unknown upgrades are dropped;
 * if every saved weapon is unknown, the selected hero's starter is restored
 * so a retired loadout cannot leave an otherwise valid expedition unarmed.
 */
const WEAPON_SAVE_ID_ALIASES: Readonly<Record<string, WeaponId>> = Object.freeze({});
const UPGRADE_SAVE_ID_ALIASES: Readonly<Record<string, UpgradeId>> = Object.freeze({});

/** Parses and migrates a player-selected backup without accepting arbitrary JSON. */
export function previewSaveImport(serialized: string): SaveImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: "That file is not a Last Bastion save." };
  }
  const sourceVersion = (parsed as { version?: unknown }).version;
  if (typeof sourceVersion !== "number" || !SUPPORTED_SAVE_VERSIONS.includes(sourceVersion)) {
    return { ok: false, error: "That save version is not supported by this build." };
  }
  const save = normalizeSave(parsed);
  const activeRun = save.expedition ? "Active expedition included" : "No active expedition";
  return {
    ok: true,
    preview: {
      save,
      sourceVersion,
      summary: `Schema ${sourceVersion} -> ${SAVE_SCHEMA_VERSION}\n${save.progress.runsFinished} runs, ${save.progress.victories} victories\n${activeRun}`,
    },
  };
}

export class LocalSaveStore {
  private cached: SaveData;
  private persistenceStatus: SavePersistenceStatus;

  constructor(
    private readonly storage: StorageLike | null,
    private readonly key: string = SAVE_STORAGE_KEY,
  ) {
    this.persistenceStatus = storage
      ? { kind: "saved", operation: "none" }
      : { kind: "memory-only", operation: "none" };
    this.cached = this.readFromStorage();
  }

  load(): SaveData {
    return cloneSave(this.cached);
  }

  persistence(): SavePersistenceStatus {
    return { ...this.persistenceStatus };
  }

  exportSerialized(): string {
    return JSON.stringify(this.cached, null, 2);
  }

  importSerialized(serialized: string): SaveImportResult {
    const result = previewSaveImport(serialized);
    if (!result.ok) return result;
    this.cached = result.preview.save;
    this.writeToStorage();
    return result;
  }

  /**
   * Retries the operation that most recently failed. A failed read is retried
   * before any write, so inaccessible or corrupt persisted data is never
   * replaced by the in-memory defaults merely because the player changed a
   * setting while storage was unavailable.
   */
  retryPersistence(): SavePersistenceStatus {
    if (!this.storage) {
      this.persistenceStatus = { kind: "memory-only", operation: "none" };
      return this.persistence();
    }
    if (this.persistenceStatus.operation === "read") {
      this.cached = this.readFromStorage();
    } else {
      this.writeToStorage();
    }
    return this.persistence();
  }

  /** Replaces the complete save after a validated cloud reconciliation. */
  replaceWith(value: unknown): SaveData {
    this.cached = normalizeSave(value);
    this.writeToStorage();
    return this.load();
  }

  updateSettings(partial: Partial<GameSettings>): SaveData {
    const nextSettings = normalizeSettings({ ...this.cached.settings, ...partial });
    this.cached = {
      ...this.cached,
      settings: nextSettings,
    };
    this.writeToStorage();
    return this.load();
  }

  updateControlBindings(controls: ControlBindings): SaveData {
    this.cached = { ...this.cached, controls: normalizeControlBindings(controls) };
    this.writeToStorage();
    return this.load();
  }

  selectPerk(perkId: PerkId | null): SaveData {
    this.cached = { ...this.cached, selectedPerkId: perkId };
    this.writeToStorage();
    return this.load();
  }

  toggleVeteranSuit(id: string): void {
    const progress = this.cached.progress;
    if (!progress.veteranSuits?.includes(id)) return;
    const worn = new Set(progress.wornSuits);
    if (worn.has(id)) worn.delete(id); else worn.add(id);
    this.cached = { ...this.cached, progress: { ...progress, wornSuits: [...worn] } };
    this.writeToStorage();
  }

  selectHero(heroId: HeroDefinition["id"]): SaveData {
    if (!isHeroDeploymentUnlocked(heroId, this.cached.progress.purchasedArmoryNodeIds)) {
      return this.load();
    }
    this.cached = { ...this.cached, selectedHeroId: heroId };
    this.writeToStorage();
    return this.load();
  }

  selectThreatTier(threatTier: ThreatTier): SaveData {
    this.cached = { ...this.cached, selectedThreatTier: normalizeThreatTier(threatTier) };
    this.writeToStorage();
    return this.load();
  }

  purchaseArmoryNode(nodeId: ArmoryNodeId): SaveData {
    const progress = this.cached.progress;
    if (!canPurchaseArmoryNode(nodeId, progress.commandMarksLifetime, progress.purchasedArmoryNodeIds, progress)) {
      return this.load();
    }
    this.cached = {
      ...this.cached,
      progress: {
        ...progress,
        freeClearance: freeClearanceAvailable(progress, nodeId) ? nodeId : progress.freeClearance,
        purchasedArmoryNodeIds: [...progress.purchasedArmoryNodeIds, nodeId],
      },
      selectedArmoryNodeId: canSelectArmoryNode(nodeId) ? nodeId : this.cached.selectedArmoryNodeId,
    };
    this.writeToStorage();
    return this.load();
  }

  selectArmoryNode(nodeId: ArmoryNodeId | null): SaveData {
    const selectedArmoryNodeId = nodeId !== null
      && canSelectArmoryNode(nodeId)
      && this.cached.progress.purchasedArmoryNodeIds.includes(nodeId)
      ? nodeId
      : null;
    this.cached = { ...this.cached, selectedArmoryNodeId };
    this.writeToStorage();
    return this.load();
  }

  recordNodeCleared(count = 1): SaveData {
    this.cached = {
      ...this.cached,
      progress: {
        ...this.cached.progress,
        nodesCleared: this.cached.progress.nodesCleared + Math.max(0, Math.floor(count)),
      },
    };
    this.writeToStorage();
    return this.load();
  }

  /**
   * Merges a batch of dex sightings and kills. Called with accumulated counts
   * rather than per kill, so a busy wave does not write to storage 200 times.
   */
  recordWeapons(batch:WeaponRecords){
    const weapons=weaponRecords(this.cached.progress.weapons,batch);
    for(const id of Object.keys(batch) as WeaponId[]){
      const old=this.cached.progress.weapons?.[id];
      const row=weapons[id];
      if(row){
        row.kills=(old?.kills??0)+readCount(batch[id]?.kills);
        row.victories=(old?.victories??0)+readCount(batch[id]?.victories);
      }
    }
    this.cached={...this.cached,progress:{...this.cached.progress,weapons}};
    this.writeToStorage();
  }

  recordDiscoveries(keys:string[]){
    const existing=this.cached.progress.discoveries??[];
    const discoveries=[...new Set([...existing,...keys])].slice(0,1024);
    if(discoveries.length===existing.length)return;
    this.cached={...this.cached,progress:{...this.cached.progress,discoveries}};
    this.writeToStorage();
  }

  recordBestiary(batch: Readonly<Record<string, Partial<BestiaryEntry>>>): SaveData {
    const bestiary: Record<string, BestiaryEntry> = { ...this.cached.progress.bestiary };
    let changed = false;
    for (const [key, delta] of Object.entries(batch)) {
      const seen = Math.max(0, Math.floor(delta.seen ?? 0));
      const kills = Math.max(0, Math.floor(delta.kills ?? 0));
      if (seen === 0 && kills === 0) {
        continue;
      }
      const current = bestiary[key] ?? { seen: 0, kills: 0 };
      bestiary[key] = { seen: current.seen + seen, kills: current.kills + kills };
      changed = true;
    }
    if (!changed) {
      return this.load();
    }
    this.cached = {
      ...this.cached,
      progress: { ...this.cached.progress, bestiary },
    };
    this.writeToStorage();
    return this.load();
  }

  /** Keep the last durable fleet checkpoint if the write fails. */
  saveExodus(value:string):boolean {
    const old=this.cached;
    if(value.length>=120000)return false;
    this.cached={...old,exodus:value};
    this.writeToStorage();
    if(this.persistenceStatus.kind==="saved")return true;
    this.cached=old;
    return false;
  }

  saveExpedition(expedition: ExpeditionSave): SaveData {
    this.cached = { ...this.cached, expedition: cloneExpedition(expedition) };
    this.writeToStorage();
    return this.load();
  }

  /** Ends the mid-run autosave; the "Continue expedition" card disappears. */
  clearExpedition(): SaveData {
    this.cached = { ...this.cached, expedition: null };
    this.writeToStorage();
    return this.load();
  }

  recordRunEnd(outcome: {
    victory: boolean;
    waveReached: number;
    summary?: RunSummary;
    threatTier?: ThreatTier;
    completedAtMs?: number;
  }): SaveData {
    const summary = outcome.summary;
    const newBestWave = Math.max(0, Math.floor(outcome.waveReached)) > this.cached.progress.bestWaveReached;
    const newBestNodes = (summary?.nodesCleared ?? 0) > this.cached.progress.bestNodesCleared;
    // Expedition nodes are committed as they are cleared. Rewind this run's
    // contribution when comparing unlocks so the debrief still announces a
    // Quartermaster/Pathfinder milestone crossed earlier on the route.
    const runStartProgress: GameProgress = {
      ...this.cached.progress,
      nodesCleared: Math.max(0, this.cached.progress.nodesCleared - (summary?.nodesCleared ?? 0)),
    };
    const beforeUnlocks = new Set(unlockedPerkIds(runStartProgress));
    // Prefer the explicit carrier used while resolving an expedition, but let
    // the durable summary identify its own tier so future callers cannot omit
    // per-tier progress accidentally.
    const tier = outcome.threatTier ?? summary?.threatTier ?? undefined;
    const threatTierBestNodes = { ...this.cached.progress.threatTierBestNodes };
    const threatTierVictories = { ...this.cached.progress.threatTierVictories };
    if (tier !== undefined) {
      threatTierBestNodes[tier] = Math.max(threatTierBestNodes[tier], summary?.nodesCleared ?? 0);
      if (outcome.victory) threatTierVictories[tier] += 1;
    }
    const effectiveSummary = summary
      ? createRunSummary({ ...summary, threatTier: tier ?? summary.threatTier })
      : null;
    const commandMarksEarned = effectiveSummary ? commandMarksForRun(effectiveSummary) : 0;
    const nextProgress: GameProgress = {
      ...this.cached.progress,
      runsFinished: this.cached.progress.runsFinished + 1,
      victories: this.cached.progress.victories + (outcome.victory ? 1 : 0),
      bestWaveReached: Math.max(
        this.cached.progress.bestWaveReached,
        Math.max(0, Math.floor(outcome.waveReached)),
      ),
      bestNodesCleared: Math.max(
        this.cached.progress.bestNodesCleared,
        summary?.nodesCleared ?? 0,
      ),
      totalKills: this.cached.progress.totalKills + (summary?.kills ?? 0),
      totalDamage: this.cached.progress.totalDamage + (summary ? totalRunDamage(summary) : 0),
      totalScrapEarned: this.cached.progress.totalScrapEarned + (summary?.scrapEarned ?? 0),
      threatTierBestNodes,
      threatTierVictories,
      veteranSuits: [...new Set([...(this.cached.progress.veteranSuits ?? []),
        ...(outcome.victory && summary && isHeroId(summary.heroId) ? [summary.heroId] : [])])],
      completedStages: (this.cached.progress.completedStages ?? 0) +
        (!summary || summary.defeatCause === "Run abandoned" ? 0 : summary.mode === "expedition"
          ? Math.min(7, summary.nodesCleared) : Math.min(10, Math.max(0, summary.waveReached - (outcome.victory ? 0 : 1)))),
      commandMarksLifetime: this.cached.progress.commandMarksLifetime + commandMarksEarned,
      dailyParticipation: dailyParticipation([
        ...(this.cached.progress.dailyParticipation ?? []),
        ...(summary?.dailyKey ? [{ start: summary.dailyKey, end: summary.dailyKey }] : []),
      ], this.cached.progress.daily),
      daily: summary?.dailyKey
        ? recordDailyAttempt(this.cached.progress.daily, summary.dailyKey, {
          waveReached: summary.waveReached,
          kills: summary.kills,
          victory: outcome.victory,
        })
        : this.cached.progress.daily,
    };
    const newlyUnlockedPerkIds = unlockedPerkIds(nextProgress).filter((id) => !beforeUnlocks.has(id));
    const completedSummary = summary
      ? createRunSummary({
        ...summary,
        threatTier: tier ?? summary.threatTier,
        newlyUnlockedPerkIds,
        newBestWave,
        newBestNodes,
        commandMarksEarned,
      })
      : null;
    const completedAtMs = typeof outcome.completedAtMs === "number" && Number.isFinite(outcome.completedAtMs)
      ? normalizeCompletedAtMs(outcome.completedAtMs)
      : Date.now();
    this.cached = {
      ...this.cached,
      expedition: completedSummary?.mode === "expedition" ? null : this.cached.expedition,
      progress: nextProgress,
      lastRunSummary: completedSummary ?? this.cached.lastRunSummary,
      runHistory: completedSummary
        ? prependRunHistory(
          this.cached.runHistory,
          createRunHistoryEntry(completedSummary, completedAtMs, nextProgress.runsFinished),
        )
        : this.cached.runHistory,
    };
    this.writeToStorage();
    return this.load();
  }

  private readFromStorage(): SaveData {
    if (!this.storage) {
      this.persistenceStatus = { kind: "memory-only", operation: "none" };
      return cloneSave(DEFAULT_SAVE);
    }
    try {
      const raw = this.storage.getItem(this.key);
      this.persistenceStatus = { kind: "saved", operation: "none" };
      if (!raw) {
        return cloneSave(DEFAULT_SAVE);
      }
      const parsed: unknown = JSON.parse(raw);
      return normalizeSave(parsed);
    } catch {
      this.persistenceStatus = { kind: "failed", operation: "read" };
      return cloneSave(DEFAULT_SAVE);
    }
  }

  private writeToStorage(): void {
    if (!this.storage) {
      this.persistenceStatus = { kind: "memory-only", operation: "none" };
      return;
    }
    if (this.persistenceStatus.kind === "failed" && this.persistenceStatus.operation === "read") {
      return;
    }
    try {
      this.storage.setItem(this.key, JSON.stringify(this.cached));
      this.persistenceStatus = { kind: "saved", operation: "none" };
    } catch {
      this.persistenceStatus = { kind: "failed", operation: "write" };
    }
  }
}

function normalizeSave(parsed: unknown): SaveData {
  if (typeof parsed !== "object" || parsed === null) {
    return cloneSave(DEFAULT_SAVE);
  }
  const candidate = parsed as Omit<Partial<SaveData>, "version"> & { version?: number };
  const version = candidate.version ?? -1;
  // Versions 1–15 migrate into the current schema. Missing fields inherit the
  // accessible defaults; unknown future versions degrade safely to defaults.
  if (!SUPPORTED_SAVE_VERSIONS.includes(version)) {
    return cloneSave(DEFAULT_SAVE);
  }
  const lastRunSummary = version >= 4 ? readRunSummary(candidate.lastRunSummary) : null;
  const runHistory = version >= 16
    ? readRunHistory(candidate.runHistory)
    : lastRunSummary
      ? [createRunHistoryEntry(lastRunSummary, 0, readCount(candidate.progress?.runsFinished))]
      : [];
  const suits = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === "string" && isHeroId(id)))] : [];
  const veteranSuits = suits(candidate.progress?.veteranSuits);
  const purchasedArmoryNodeIds = normalizePurchasedArmoryNodeIds(candidate.progress?.purchasedArmoryNodeIds);
  const selectedHeroId = version >= 3
    && isHeroId(candidate.selectedHeroId)
    && isHeroDeploymentUnlocked(candidate.selectedHeroId, purchasedArmoryNodeIds)
    ? candidate.selectedHeroId
    : "marine";
  const heroStartingWeaponId = migrateWeaponId(heroDefinition(selectedHeroId).startingWeaponId)
    ?? "bastion-service-rifle";
  return {
    version: SAVE_SCHEMA_VERSION,
    ...(typeof candidate.exodus==="string" && candidate.exodus.length<120000 ? {exodus:candidate.exodus}:{}),
    settings: normalizeSettings(candidate.settings),
    controls: version >= 7
      ? normalizeControlBindings(candidate.controls)
      : normalizeControlBindings(DEFAULT_CONTROL_BINDINGS),
    progress: {
      runsFinished: readCount(candidate.progress?.runsFinished),
      victories: readCount(candidate.progress?.victories),
      bestWaveReached: readCount(candidate.progress?.bestWaveReached),
      nodesCleared: readCount(candidate.progress?.nodesCleared),
      bestNodesCleared: readCount(candidate.progress?.bestNodesCleared),
      totalKills: readCount(candidate.progress?.totalKills),
      totalDamage: readFiniteNonNegative(candidate.progress?.totalDamage),
      totalScrapEarned: readFiniteNonNegative(candidate.progress?.totalScrapEarned),
      ...(candidate.progress?.weapons?{weapons:weaponRecords(candidate.progress.weapons)}:{}),
      ...(Array.isArray(candidate.progress?.discoveries)?{discoveries:[...new Set(candidate.progress.discoveries.filter(k=>typeof k==="string"&&/^[a-z0-9-]{1,72}$/.test(k)))].slice(0,1024)}:{}),
      bestiary: readBestiary(candidate.progress?.bestiary),
      threatTierBestNodes: readThreatTierCounts(candidate.progress?.threatTierBestNodes),
      threatTierVictories: readThreatTierCounts(candidate.progress?.threatTierVictories),
      veteranSuits, wornSuits: suits(candidate.progress?.wornSuits).filter(id => veteranSuits.includes(id)),
      completedStages: readCount(candidate.progress?.completedStages),
      freeClearance: (candidate.progress?.freeClearance === "armory-assault-clearance" || candidate.progress?.freeClearance === "armory-tactician-clearance")
        && purchasedArmoryNodeIds.includes(candidate.progress.freeClearance) ? candidate.progress.freeClearance : undefined,
      commandMarksLifetime: readCount(candidate.progress?.commandMarksLifetime),
      purchasedArmoryNodeIds,
      daily: readDailyRecords(candidate.progress?.daily),
      dailyParticipation: dailyParticipation(candidate.progress?.dailyParticipation, readDailyRecords(candidate.progress?.daily)),
    },
    expedition: version >= 2 ? readExpedition(candidate.expedition, heroStartingWeaponId) : null,
    selectedPerkId: version >= 3 && isPerkId(candidate.selectedPerkId)
      ? candidate.selectedPerkId
      : "perk-veteran",
    selectedHeroId,
    selectedThreatTier: version >= 14 ? normalizeThreatTier(candidate.selectedThreatTier) : 0,
    selectedArmoryNodeId: version >= 15 && isArmoryNodeId(candidate.selectedArmoryNodeId)
      && canSelectArmoryNode(candidate.selectedArmoryNodeId)
      && purchasedArmoryNodeIds.includes(candidate.selectedArmoryNodeId)
      ? candidate.selectedArmoryNodeId
      : null,
    lastRunSummary: runHistory[0]?.summary ?? lastRunSummary,
    runHistory,
  };
}

function readBoundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function normalizeSettings(value: unknown): GameSettings {
  const candidate = typeof value === "object" && value !== null
    ? value as Partial<GameSettings>
    : {};
  const uiScale = candidate.uiScale === 0.8 || candidate.uiScale === 1.2 ? candidate.uiScale : 1;
  const radarSize = candidate.radarSize === 0.75 || candidate.radarSize === 1.25 ? candidate.radarSize : 1;
  const offscreenThreatIndicators = candidate.offscreenThreatIndicators === "off"
    || candidate.offscreenThreatIndicators === "threats"
    ? candidate.offscreenThreatIndicators
    : "all";
  const enemyHealthBars = candidate.enemyHealthBars === "off" || candidate.enemyHealthBars === "all"
    ? candidate.enemyHealthBars
    : "threats";
  const colorVisionMode = candidate.colorVisionMode === "deuteranopia"
    || candidate.colorVisionMode === "protanopia"
    || candidate.colorVisionMode === "tritanopia"
    ? candidate.colorVisionMode
    : "standard";
  const effectQuality = candidate.effectQuality === "high"
    || candidate.effectQuality === "medium"
    || candidate.effectQuality === "low"
    ? candidate.effectQuality
    : "auto";
  const gameSpeedMultiplier = candidate.gameSpeedMultiplier === 0.75 || candidate.gameSpeedMultiplier === 1.25
    ? candidate.gameSpeedMultiplier
    : 1;
  const presentationMode = candidate.presentationMode === "crisp"
    || candidate.presentationMode === "fill"
    || candidate.presentationMode === "expanded-frame"
    ? candidate.presentationMode
    : "auto";
  const fullscreenMode = candidate.fullscreenMode === "borderless" ? "borderless" : "windowed";
  const frameCap = candidate.frameCap === 60 || candidate.frameCap === 120 || candidate.frameCap === 144
    ? candidate.frameCap
    : "display";
  const selectedDisplayId = typeof candidate.selectedDisplayId === "string"
    && candidate.selectedDisplayId.length > 0
    && candidate.selectedDisplayId.length <= 256
    ? candidate.selectedDisplayId
    : null;
  return {
    screenShakeEnabled: readBoolean(candidate.screenShakeEnabled, DEFAULT_SAVE.settings.screenShakeEnabled),
    reducedFlashEnabled: readBoolean(candidate.reducedFlashEnabled, DEFAULT_SAVE.settings.reducedFlashEnabled),
    soundEnabled: readBoolean(candidate.soundEnabled, DEFAULT_SAVE.settings.soundEnabled),
    damageNumbersEnabled: readBoolean(candidate.damageNumbersEnabled, DEFAULT_SAVE.settings.damageNumbersEnabled),
    cooldownTimersEnabled: readBoolean(candidate.cooldownTimersEnabled, DEFAULT_SAVE.settings.cooldownTimersEnabled),
    affinityHudEnabled: readBoolean(candidate.affinityHudEnabled, DEFAULT_SAVE.settings.affinityHudEnabled),
    autoFireEnabled: readBoolean(candidate.autoFireEnabled, DEFAULT_SAVE.settings.autoFireEnabled),
    enemyHealthBars,
    reducedMotionEnabled: readBoolean(candidate.reducedMotionEnabled, DEFAULT_SAVE.settings.reducedMotionEnabled),
    highContrastOutlinesEnabled: readBoolean(candidate.highContrastOutlinesEnabled, DEFAULT_SAVE.settings.highContrastOutlinesEnabled),
    uiScale,
    masterVolume: readBoundedNumber(candidate.masterVolume, 1, 0, 1),
    sfxVolume: readBoundedNumber(candidate.sfxVolume, 1, 0, 1),
    uiVolume: readBoundedNumber(candidate.uiVolume, 1, 0, 1),
    musicVolume: readBoundedNumber(candidate.musicVolume, 1, 0, 1),
    ambienceVolume: readBoundedNumber(candidate.ambienceVolume, 1, 0, 1),
    gamepadMoveDeadzone: readBoundedNumber(candidate.gamepadMoveDeadzone, 0.18, 0, 0.95),
    gamepadAimDeadzone: readBoundedNumber(candidate.gamepadAimDeadzone, 0.25, 0, 0.95),
    gamepadAimSensitivity: readBoundedNumber(candidate.gamepadAimSensitivity, 1, 0.25, 3),
    gamepadVibrationStrength: readBoundedNumber(candidate.gamepadVibrationStrength, 0.75, 0, 1),
    aimAssistStrength: readBoundedNumber(candidate.aimAssistStrength, 0, 0, 1),
    displaySizePercent: readBoundedNumber(candidate.displaySizePercent, 100, 50, 200),
    presentationMode,
    fullscreenMode,
    selectedDisplayId,
    frameCap,
    brightness: readBoundedNumber(candidate.brightness, 1, 0.5, 1.5),
    gamma: readBoundedNumber(candidate.gamma, 1, 0.5, 2),
    screenShakeIntensity: readBoundedNumber(candidate.screenShakeIntensity, 1, 0, 1),
    radarSize,
    offscreenThreatIndicators,
    colorVisionMode,
    combatResolution:candidate.combatResolution==="540p"||candidate.combatResolution==="1080p"?candidate.combatResolution:"native",
    suitArt: candidate.suitArt === "classic" ? "classic" : "vanguard",
    enemyGlow: ["off", "low", "medium", "high"].includes(candidate.enemyGlow as string) ? candidate.enemyGlow as GameSettings["enemyGlow"] : "medium",
    dangerHue: ["red", "orange", "yellow", "magenta", "cyan"].includes(candidate.dangerHue as string) ? candidate.dangerHue as GameSettings["dangerHue"] : "red",
    friendlyOpacity: ["25%", "50%", "75%", "100%"].includes(candidate.friendlyOpacity as string) ? candidate.friendlyOpacity as GameSettings["friendlyOpacity"] : "75%",
    attackWarnings: ["standard", "enhanced"].includes(candidate.attackWarnings as string) ? candidate.attackWarnings as GameSettings["attackWarnings"] : "enhanced",
    effectQuality,
    gameSpeedMultiplier,
  };
}

/** A malformed mid-run save degrades to "no run in progress", never a crash. */
function readExpedition(value: unknown, heroStartingWeaponId: WeaponId): ExpeditionSave | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const candidate = value as Partial<ExpeditionSave>;
  const mapSeed = candidate.mapSeed;
  const currentNodeId = candidate.currentNodeId;
  if (
    typeof mapSeed !== "number" || !Number.isSafeInteger(mapSeed)
    || typeof currentNodeId !== "number" || !Number.isSafeInteger(currentNodeId) || currentNodeId < 0
    || !Array.isArray(candidate.clearedNodeIds)
    || candidate.clearedNodeIds.length > 20
    || !candidate.clearedNodeIds.every((id) => Number.isSafeInteger(id) && id >= 0)
  ) {
    return null;
  }
  const clearedNodeIds = [...new Set(candidate.clearedNodeIds)];
  return cloneExpedition({
    mapSeed,
    pendingAmbush: typeof candidate.pendingAmbush === "number" && Number.isSafeInteger(candidate.pendingAmbush) && candidate.pendingAmbush > 0 && candidate.pendingAmbush <= 1000 ? candidate.pendingAmbush : undefined,
    chartVersion: candidate.chartVersion === 2 ? 2 : undefined,
    finale: candidate.finale === "alien-hive" || candidate.finale === "machine-foundry" || candidate.finale === "containment-underworld" ? candidate.finale : undefined,
    threatTier: normalizeThreatTier(candidate.threatTier),
    currentNodeId,
    clearedNodeIds,
    build: readBuild(candidate.build, heroStartingWeaponId),
    metrics: readRunMetrics(candidate.metrics),
  });
}

function readBuild(value: unknown, heroStartingWeaponId: WeaponId): ExpeditionSave["build"] {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const candidate = value as NonNullable<ExpeditionSave["build"]>;
  if (
    typeof candidate.health !== "number" || !Number.isFinite(candidate.health) || candidate.health < 0
    || !Array.isArray(candidate.weapons) || candidate.weapons.length > 12
    || !Array.isArray(candidate.upgrades)
    || candidate.upgrades.length > 12
  ) {
    return null;
  }
  const weapons = candidate.weapons.flatMap((weapon) => {
    const weaponId = migrateWeaponId(weapon?.weaponId);
    return weaponId
      ? [{ weaponId, tier: readBoundedCount(weapon.tier, 1, 5) }]
      : [];
  });
  if (candidate.weapons.length > 0 && weapons.length === 0) {
    weapons.push({ weaponId: heroStartingWeaponId, tier: 1 });
  }
  const upgradeLevels = new Map<UpgradeId, number>();
  for (const upgrade of candidate.upgrades) {
    const upgradeId = migrateUpgradeId(upgrade?.upgradeId);
    if (!upgradeId) continue;
    const level = readBoundedCount(upgrade.level, 1, UPGRADE_CATALOG[upgradeId].maxLevel);
    upgradeLevels.set(upgradeId, Math.max(upgradeLevels.get(upgradeId) ?? 0, level));
  }
  return {
    health: candidate.health,
    shield: readFiniteNonNegative(candidate.shield),
    level: readBoundedCount(candidate.level, 1, 10_000),
    experience: readBoundedCount(candidate.experience, 0, 1_000_000_000),
    scrap: readBoundedCount(candidate.scrap, 0, 1_000_000_000),
    weapons,
    ...(candidate.storedKit === true || candidate.storedKit === "medkit" || candidate.storedKit === "emp-charge" ? { storedKit: candidate.storedKit } : {}),
    ...(candidate.preferredDraft === "scattergun" || candidate.preferredDraft === "arc-carbine" || candidate.preferredDraft === "patrol-blade"
      ? { preferredDraft: candidate.preferredDraft } : {}),
    ...(Array.isArray(candidate.carriedConsumables) ? { carriedConsumables: candidate.carriedConsumables.filter(
      id => ["phase-jacket","siege-loader","hunter-optics","last-stand-stimulant"].includes(id)).slice(0, 7) } : {}),
    ...(typeof candidate.bonusLifestealPerKill === "number" && Number.isFinite(candidate.bonusLifestealPerKill) && candidate.bonusLifestealPerKill > 0
      ? { bonusLifestealPerKill: Math.min(10, candidate.bonusLifestealPerKill) } : {}),
    ...(validRecord(candidate.fieldRecord)?{fieldRecord:structuredClone(candidate.fieldRecord)}:{}),
    ...(candidate.weaponStash !== undefined ? { weaponStash: normalizeCarriedWeaponStash(candidate.weaponStash) } : {}),
    upgrades: [...upgradeLevels].map(([upgradeId, level]) => ({ upgradeId, level })),
    transformation: normalizeTransformationAffinityState(candidate.transformation),
    ...readBuildRewards(candidate),
    ...readBuildItems(candidate),
  };
}

function migrateWeaponId(value: unknown): WeaponId | null {
  if (typeof value !== "string") return null;
  if (Object.prototype.hasOwnProperty.call(WEAPON_CATALOG, value)) return value as WeaponId;
  return WEAPON_SAVE_ID_ALIASES[value] ?? null;
}

function migrateUpgradeId(value: unknown): UpgradeId | null {
  if (typeof value !== "string") return null;
  if (Object.prototype.hasOwnProperty.call(UPGRADE_CATALOG, value)) return value as UpgradeId;
  return UPGRADE_SAVE_ID_ALIASES[value] ?? null;
}

/**
 * Sanitizes the schema-v10 shop carrier. Without this the whole item economy is
 * inert: every node transition is a full page load, so items bought at one shop
 * were silently dropped before reaching the next node. Unknown item ids and
 * stat keys outside the block are discarded rather than trusted.
 */
function readBuildItems(candidate: {
  ownedItemIds?: unknown;
  itemStats?: unknown;
  bannedShopIds?: unknown;
}): Pick<NonNullable<ExpeditionSave["build"]>, "ownedItemIds" | "itemStats" | "bannedShopIds"> {
  const ownedItemIds = Array.isArray(candidate.ownedItemIds)
    ? candidate.ownedItemIds.filter(isItemId)
    : [];
  const bannedShopIds = Array.isArray(candidate.bannedShopIds)
    ? candidate.bannedShopIds.filter((id): id is string => typeof id === "string")
    : [];
  const itemStats: Partial<PlayerStatBlock> = {};
  if (typeof candidate.itemStats === "object" && candidate.itemStats !== null) {
    const source = candidate.itemStats as Partial<Record<keyof PlayerStatBlock, unknown>>;
    for (const key of ITEM_STAT_KEYS) {
      const value = source[key];
      if (typeof value === "number" && Number.isFinite(value)) itemStats[key] = value;
    }
  }
  return { ownedItemIds, itemStats, bannedShopIds };
}

/**
 * Sanitizes the schema-v9 Shrine/Event reward carrier: unknown relic/artifact
 * ids are dropped, bonuses coerce to finite numbers, and absent fields are
 * simply omitted so pre-v9 saves round-trip unchanged.
 */
function readBuildRewards(candidate: {
  relicIds?: unknown;
  equippedArtifactId?: unknown;
  maxHealthBonus?: unknown;
  weaponSlotBonus?: unknown;
}): Pick<NonNullable<ExpeditionSave["build"]>, "relicIds" | "equippedArtifactId" | "maxHealthBonus" | "weaponSlotBonus"> {
  const relicIds = Array.isArray(candidate.relicIds)
    ? candidate.relicIds.filter(isRelicId)
    : [];
  const equippedArtifactId = isArtifactId(candidate.equippedArtifactId)
    ? candidate.equippedArtifactId
    : null;
  const maxHealthBonus = typeof candidate.maxHealthBonus === "number" && Number.isFinite(candidate.maxHealthBonus)
    ? candidate.maxHealthBonus
    : 0;
  const weaponSlotBonus = typeof candidate.weaponSlotBonus === "number" && Number.isFinite(candidate.weaponSlotBonus) && candidate.weaponSlotBonus > 0
    ? Math.floor(candidate.weaponSlotBonus)
    : 0;
  return { relicIds, equippedArtifactId, maxHealthBonus, weaponSlotBonus };
}

function cloneExpedition(expedition: ExpeditionSave): ExpeditionSave {
  return {
    mapSeed: expedition.mapSeed,
    chartVersion: expedition.chartVersion,
    finale: expedition.finale,
    pendingAmbush: expedition.pendingAmbush,
    threatTier: normalizeThreatTier(expedition.threatTier),
    currentNodeId: expedition.currentNodeId,
    clearedNodeIds: [...expedition.clearedNodeIds],
    build: expedition.build === null ? null : {
      ...expedition.build,
      weapons: expedition.build.weapons.map((weapon) => ({ ...weapon })),
      ...(expedition.build.carriedConsumables ? {carriedConsumables: [...expedition.build.carriedConsumables]} : {}),
      ...(expedition.build.weaponStash ? { weaponStash: normalizeCarriedWeaponStash(expedition.build.weaponStash) } : {}),
      upgrades: expedition.build.upgrades.map((upgrade) => ({ ...upgrade })),
      transformation: cloneTransformationAffinityState(expedition.build.transformation),
      ...(expedition.build.relicIds ? { relicIds: [...expedition.build.relicIds] } : {}),
      ...(expedition.build.ownedItemIds ? { ownedItemIds: [...expedition.build.ownedItemIds] } : {}),
      ...(expedition.build.itemStats ? { itemStats: { ...expedition.build.itemStats } } : {}),
      ...(expedition.build.bannedShopIds ? { bannedShopIds: [...expedition.build.bannedShopIds] } : {}),
    },
    metrics: cloneRunMetrics(expedition.metrics),
  };
}

/**
 * Saves written before the dex existed simply have no bestiary, so a missing
 * or malformed map degrades to an empty dex rather than discarding the save.
 */
function readBestiary(value: unknown): Record<string, BestiaryEntry> {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const bestiary: Record<string, BestiaryEntry> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }
    const candidate = entry as Partial<BestiaryEntry>;
    const seen = readCount(candidate.seen);
    const kills = readCount(candidate.kills);
    if (seen > 0 || kills > 0) {
      bestiary[key] = { seen, kills };
    }
  }
  return bestiary;
}

function readThreatTierCounts(value: unknown): Record<ThreatTier, number> {
  const candidate = typeof value === "object" && value !== null
    ? value as Partial<ThreatTierVictories>
    : {};
  return { 0: readCount(candidate[0]), 1: readCount(candidate[1]), 2: readCount(candidate[2]) };
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function readBoundedCount(value: unknown, fallback: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.min(max, Math.floor(value))
    : fallback;
}

function readFiniteNonNegative(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function readRunMetrics(value: unknown): RunMetrics {
  if (typeof value !== "object" || value === null) {
    return { ...EMPTY_RUN_METRICS, damageByWeapon: {}, damageBySecond: [] };
  }
  const candidate = value as Partial<RunMetrics>;
  const damageByWeapon: Record<string, number> = {};
  if (typeof candidate.damageByWeapon === "object" && candidate.damageByWeapon !== null) {
    for (const [weaponId, damage] of Object.entries(candidate.damageByWeapon)) {
      const safe = readFiniteNonNegative(damage);
      if (safe > 0) damageByWeapon[weaponId] = safe;
    }
  }
  const damageTakenBySource: Record<string, number> = {};
  if (typeof candidate.damageTakenBySource === "object" && candidate.damageTakenBySource !== null) {
    for (const [source, damage] of Object.entries(candidate.damageTakenBySource)) {
      const safe = readFiniteNonNegative(damage);
      if (safe > 0) damageTakenBySource[source] = safe;
    }
  }
  const damageBySecond = Array.isArray(candidate.damageBySecond)
    ? candidate.damageBySecond.slice(0, 6 * 60 * 60).map(readFiniteNonNegative)
    : [];
  return {
    kills: readCount(candidate.kills),
    scrapEarned: readFiniteNonNegative(candidate.scrapEarned),
    damageByWeapon,
    damageBySecond,
    elapsedSeconds: readFiniteNonNegative(candidate.elapsedSeconds),
    damageTaken: readFiniteNonNegative(candidate.damageTaken),
    eliteKills: readCount(candidate.eliteKills),
    bossDamage: readFiniteNonNegative(candidate.bossDamage),
    highestHit: readFiniteNonNegative(candidate.highestHit),
    criticalHits: readCount(candidate.criticalHits),
    damageTakenBySource,
    defeatCause: typeof candidate.defeatCause === "string" ? candidate.defeatCause : null,
  };
}

function readRunSummary(value: unknown): RunSummary | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Partial<RunSummary>;
  if (
    (candidate.mode !== "quick-drop" && candidate.mode !== "expedition")
    || (candidate.outcome !== "victory" && candidate.outcome !== "defeat")
    || typeof candidate.heroId !== "string"
    || !Array.isArray(candidate.weapons)
    || !Array.isArray(candidate.upgrades)
  ) return null;
  const metrics = readRunMetrics(candidate);
  return createRunSummary({
    mode: candidate.mode,
    outcome: candidate.outcome,
    heroId: candidate.heroId,
    perkId: isPerkId(candidate.perkId) ? candidate.perkId : null,
    threatTier: candidate.threatTier === 0 || candidate.threatTier === 1 || candidate.threatTier === 2
      ? candidate.threatTier
      : null,
    waveReached: readCount(candidate.waveReached),
    nodesCleared: readCount(candidate.nodesCleared),
    kills: metrics.kills,
    scrapEarned: metrics.scrapEarned,
    scrapBanked: readFiniteNonNegative(candidate.scrapBanked),
    level: readCount(candidate.level) || 1,
    damageByWeapon: metrics.damageByWeapon,
    damageBySecond: metrics.damageBySecond,
    elapsedSeconds: metrics.elapsedSeconds,
    damageTaken: metrics.damageTaken,
    eliteKills: metrics.eliteKills,
    bossDamage: metrics.bossDamage,
    highestHit: metrics.highestHit,
    criticalHits: metrics.criticalHits,
    damageTakenBySource: metrics.damageTakenBySource,
    defeatCause: metrics.defeatCause,
    newBestWave: candidate.newBestWave === true,
    newBestNodes: candidate.newBestNodes === true,
    weapons: candidate.weapons
      .filter((weapon) => typeof weapon?.weaponId === "string")
      .map((weapon) => ({ weaponId: weapon.weaponId, tier: readCount(weapon.tier) || 1 })),
    upgrades: candidate.upgrades
      .filter((upgrade) => typeof upgrade?.upgradeId === "string")
      .map((upgrade) => ({ upgradeId: upgrade.upgradeId, level: readCount(upgrade.level) || 1 })),
    transformation: normalizeTransformationAffinityState(candidate.transformation),
    newlyUnlockedPerkIds: Array.isArray(candidate.newlyUnlockedPerkIds)
      ? candidate.newlyUnlockedPerkIds.filter(isPerkId)
      : [],
    commandMarksEarned: readCount(candidate.commandMarksEarned),
    // Provenance was once dropped here, so every debrief rendered after a page
    // load showed SEED UNKNOWN and could never offer "retry this seed".
    provenance: candidate.provenance ?? null,
    dailyKey: candidate.dailyKey ?? null,
  });
}

function readRunHistory(value: unknown): RunHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: RunHistoryEntry[] = [];
  for (const raw of value.slice(0, 100)) {
    if (typeof raw !== "object" || raw === null) continue;
    const candidate = raw as Partial<RunHistoryEntry>;
    const summary = readRunSummary(candidate.summary);
    if (!summary) continue;
    const completedAtMs = normalizeCompletedAtMs(readFiniteNonNegative(candidate.completedAtMs));
    const generated = createRunHistoryEntry(summary, completedAtMs, entries.length);
    entries.push({
      id: typeof candidate.id === "string" && candidate.id.length > 0 && candidate.id.length <= 256
        ? candidate.id
        : generated.id,
      completedAtMs,
      summary,
    });
  }
  return mergeRunHistories(entries, []);
}

function cloneSave(save: SaveData): SaveData {
  const bestiary: Record<string, BestiaryEntry> = {};
  for (const [key, entry] of Object.entries(save.progress.bestiary ?? {})) {
    bestiary[key] = { ...entry };
  }
  return {
    version: save.version,
    ...(save.exodus?{exodus:save.exodus}:{}),
    settings: { ...save.settings },
    controls: normalizeControlBindings(save.controls),
    progress: {
      ...save.progress,
      ...(save.progress.weapons?{weapons:weaponRecords(save.progress.weapons)}:{}),
      ...(save.progress.discoveries?{discoveries:[...save.progress.discoveries]}:{}),
      veteranSuits: [...save.progress.veteranSuits ?? []], wornSuits: [...save.progress.wornSuits ?? []],
      bestiary,
      threatTierBestNodes: { ...save.progress.threatTierBestNodes },
      threatTierVictories: { ...save.progress.threatTierVictories },
      purchasedArmoryNodeIds: [...save.progress.purchasedArmoryNodeIds],
      daily: readDailyRecords(save.progress.daily),
      dailyParticipation: dailyParticipation(save.progress.dailyParticipation, save.progress.daily),
    },
    expedition: save.expedition === null ? null : cloneExpedition(save.expedition),
    selectedPerkId: save.selectedPerkId,
    selectedHeroId: save.selectedHeroId,
    selectedThreatTier: save.selectedThreatTier,
    selectedArmoryNodeId: save.selectedArmoryNodeId,
    lastRunSummary: save.lastRunSummary ? createRunSummary(save.lastRunSummary) : null,
    runHistory: save.runHistory.map((entry) => ({
      id: entry.id,
      completedAtMs: entry.completedAtMs,
      summary: createRunSummary(entry.summary),
    })),
  };
}
