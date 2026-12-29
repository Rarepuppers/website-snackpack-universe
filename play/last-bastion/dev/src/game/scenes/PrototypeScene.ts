import {combatContext,read as readFleet,key as sortieKey,resolve as resolveSortie} from "../exodus/Campaign";
import {arms,cast} from "../content/Reforged";
import {sectorFor,laySector} from "../rendering/ReforgedTerrain";
import {contacts,evolutions} from "../content/Ascendancy";
import {installFrontierTiles} from "../ui/WeaponTileFrames";
import {FieldPanel} from "../ui/FieldPanel";
import { DROP_ZONES, dropArena } from "../combat/QuickDrop";
import { TouchDeck } from "../input/TouchDeck";
import { reportArcade, recordBattle } from "../save/ArcadeSave";
import Phaser from "phaser";
import { registerMarineHelmet } from "../rendering/MarineHelmetRegistration";
import { playerFunnel } from "../telemetry/PlayerFunnelRuntime";
import { dailySeed, isDailyKey } from "../run/DailyDrop";
import { localDayKey } from "../run/LocalDayKey";
import { isHeroId } from "../hero/HeroCatalog";
import { KeyboardMouseInput } from "../input/KeyboardMouseInput";
import type { GamepadTuning } from "../input/GamepadIntentMapper";
import { applyAimAssist } from "../input/AimAssist";
import { focusLossRequestsPause } from "../input/FocusPause";
import { gamepadBindingLabel, keyboardBindingLabel } from "../input/ControlBindings";
import type { PlayerIntent } from "../input/PlayerIntent";
import {
  CombatSimulation,
  ABOMINATION_SLAM_RADIUS_METRES,
  MEDKIT_HEAL_AMOUNT,
  type CombatSnapshot,
  type EnemySnapshot,
  type ExperiencePickupSnapshot,
  type EnemyProjectileSnapshot,
  type GroundHazardSnapshot,
  type EliteRewardSnapshot,
  type CombatScenario,
  type ProjectileSnapshot,
  type CombatEvent,
  type CombatTelegraphSnapshot,
  type DeployableSnapshot,
  type EventHorizonFieldSnapshot,
  type PowerupPickupSnapshot,
  type SupplyChestSnapshot,
  type PowerupType,
} from "../combat/CombatSimulation";
import { offscreenWarningPosition, telegraphShapeCue } from "../combat/TelegraphRules";
import type { EquippedWeapon } from "../equipment/WeaponLoadout";
import { isPerkId, type PerkId } from "../perks/perkCatalog";
import type { HeroDefinition } from "../hero/HeroDefinition";
import { clampWeaponCount } from "../equipment/WeaponLoadout";
import { calculateWeaponRingLayout } from "../equipment/WeaponRingLayout";
import {
  angleToward,
  brainBlobFrame,
  cardinalFacingColumn,
  eggClusterFrame,
  offsetGaitRow,
} from "../rendering/EnemyVisualState";
import { buildBudgetDensityWave } from "../combat/DensityDirector";
import { combatAssetsForSession } from "../assets/CombatAssetManifest";
import { queueGameAssets } from "../assets/PhaserAssetQueue";
import { attachAssetLoadFeedback, type AssetLoadFeedbackHandle } from "../assets/SceneAssetLoadFeedback";
import { GAME_ASSETS, type GameAssetId } from "../assets/GameAssetManifest";
import { renderArena } from "../rendering/ArenaRenderer";
import { obstacleFrameIndex, worldObjectArtAssetId } from "../rendering/TerrainVisualState";
import { miniBossSpriteScale } from "../rendering/MiniBossPresentation";
import { bastionFloorPilot, arenaThemeById, arenaThemeVariant, containmentUnderworldTheme, pickArenaTheme, starshipTransitTheme, surfaceFrontierTheme } from "../rendering/arenaThemes";
import { reapplyDisplayScale, BASE_HEIGHT, BASE_WIDTH, uiSafeArea, uiTextResolution } from "../rendering/DisplayScaling";
import { CombatWorldPresenter } from "../rendering/CombatWorldPresenter";
import { screenShakeIntensity } from "../rendering/ScreenShake";
import { LocalSaveStore, type GameSettings } from "../save/LocalSaveStore";
import { createLocalSaveStore } from "../save/SaveStorage";
import { SaveHandoffRecovery } from "../save/SaveHandoffRecovery";
import { requestCloudSaveSync } from "../platform/CloudSaveRuntime";
import { queueAchievementProgress } from "../platform/AchievementRuntime";
import { cueForCombatEvent, EVASIVE_MOVE_CUE, HERO_DEATH_CUE, MEDKIT_HEAL_CUE, UI_CONFIRM_CUE } from "../audio/AudioCueMap";
import { WebAudioSynth } from "../audio/WebAudioSynth";
import { worldDepth } from "../rendering/WorldDepth";
import { VisualEffectPool } from "../effects/VisualEffectPool";
import { FloatingDamageNumbers } from "../rendering/FloatingDamageNumbers";
import { EnemyHealthBars } from "../rendering/EnemyHealthBars";
import { FIXED_STEP_SECONDS, planFixedSteps } from "../combat/FixedTimestepClock";
import { RAZOR_SCUTTLER_DASH_SECONDS, RAZOR_SCUTTLER_DASH_SPEED } from "../combat/RazorScuttlerBehavior";
import { CombatHud } from "../ui/CombatHud";
import { CombatPauseOverlay } from "../ui/CombatPauseOverlay";
import { CombatEventFeed } from "../ui/CombatEventFeed";
import { combatPalette } from "../ui/CombatPalette";
import { CombatHaptics } from "../ui/CombatHaptics";
import { CombatDecisionOverlay } from "../ui/CombatDecisionOverlay";
import { CombatEventPresenter } from "../rendering/CombatEventPresenter";
import { projectilePresentation, projectileTrailLength } from "../rendering/ProjectilePresentation";
import { createBuildViewModel } from "../build/BuildViewModel";
import { buildOverlayModel } from "../ui/BuildOverlay";
import { FRIENDLY_PROJECTILE_SOFT_BUDGET } from "../combat/FriendlyProjectileBudget";
import { dedicatedPowerupFrame, powerupPickupPresentation } from "../ui/PowerupTileFrames";
import { InspectCard } from "../ui/InspectCard";
import { powerupInspectCard } from "../ui/InspectCardModel";
import { weaponReviewPage } from "../ui/WeaponReviewRoutes";
import {
  VERTICAL_SLICE_WEAPON_IDS,
  WEAPON_CATALOG,
  type WeaponId,
} from "../content/weaponCatalog";
import { DAMAGE_TYPE_COLOURS } from "../combat/damageTypes";
import { powerupDisplayName } from "../content/powerupCatalog";
import { expeditionNodeById } from "../expedition/ExpeditionMap";
import {
  completeCurrentNode,
  resumeExpeditionRun,
  type ExpeditionRun,
} from "../expedition/ExpeditionRun";
import { expeditionBuildFromCombatSnapshot } from "../expedition/ExpeditionBuildSnapshot";
import {
  ambushEncounterForNode,
  expeditionEncounterForNode,
  type ExpeditionEncounterDescriptor,
} from "../expedition/ExpeditionEncounter";
import { normalizeThreatTier, threatTierDefinition } from "../expedition/ThreatTier";
import { selectedArmoryWeapon } from "../progression/ArmoryProgression";
import { mountQaSessionPanel } from "../performance/QaSessionPanel";
import { createCurrentRunProvenance, createRunSummary, mergeRunMetrics, type RunMetrics } from "../run/RunSummary";
import {
  advanceFirstDropOnboarding,
  completedFirstDropGoalCount,
  createFirstDropOnboarding,
  firstIncompleteDropGoal,
  shouldShowFirstDropOnboarding,
  type FirstDropGoal,
  type FirstDropOnboardingState,
} from "../onboarding/FirstDropOnboarding";
import {
  applyTransformationChoice,
  cloneTransformationAffinityState,
  createTransformationAffinityState,
  type TransformationAffinityState,
} from "../transformations/TransformationAffinity";
import {
  AdaptivePerformanceGovernor,
  combatEffectsBudget,
} from "../performance/AdaptivePerformance";

const PIXELS_PER_METRE = 32;

/**
 * How far off-screen threat arrows stay clear of the screen edge, in metres.
 * The HUD owns a strip at the top (status, wave, radar) and the bottom (hint
 * line, weapon rack); an arrow clamped to the true edge lands inside them.
 */
const HUD_RESERVED_BAND_METRES = 1.6;

type EnemyView =
  | Phaser.GameObjects.Arc
  | Phaser.GameObjects.Ellipse
  | Phaser.GameObjects.Rectangle
  | Phaser.GameObjects.Triangle
  | Phaser.GameObjects.Sprite;
type WeaponView = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Triangle | Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
type ProjectileView = Phaser.GameObjects.Arc | Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite;
type EnemyProjectileView = Phaser.GameObjects.Arc | Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite;
type HazardView = Phaser.GameObjects.Ellipse | Phaser.GameObjects.Sprite;
type TelegraphView = Phaser.GameObjects.Arc | Phaser.GameObjects.Sprite;
type PickupView = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite;
type EliteRewardView = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite;
interface EscortObjectiveView {
  container: Phaser.GameObjects.Container;
  healthFill: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

export class PrototypeScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Container;
  private suitRow = -1;
  private marineSprite: Phaser.GameObjects.Sprite | null = null;
  private marineHelmetSprite: Phaser.GameObjects.Sprite | null = null;
  private marineRimSprite: Phaser.GameObjects.Sprite | null = null;
  private touchDeck?: TouchDeck;
  private controls!: KeyboardMouseInput;
  private moveRightBinding = "KeyD";
  private assetLoadFailed = false;
  private hud!: CombatHud;
  private pauseOverlay!: CombatPauseOverlay;
  private eventFeed!: CombatEventFeed;
  private eventPresenter!: CombatEventPresenter;
  private firstDropOnboarding: FirstDropOnboardingState | null = null;
  private firstDropPanel: Phaser.GameObjects.Container | null = null;
  private firstDropInstruction: Phaser.GameObjects.Text | null = null;
  private firstDropProgress: Phaser.GameObjects.Text | null = null;
  private worldPresenter: CombatWorldPresenter | null = null;
  private effectPool!: VisualEffectPool;
  private damageNumbers!: FloatingDamageNumbers;
  private enemyHealthBars!: EnemyHealthBars;
  /** Carried across frames by `planFixedSteps` (§11.5); see FixedTimestepClock.ts. */
  private simulationAccumulatorSeconds = 0;
  private readonly stressProfile = readStressProfile();
  private readonly scenario = readScenario();
  private veteranFinish = false;
  private readonly startingWeaponIds = this.stressProfile === null ? readStartingWeaponIds() : null;
  private readonly startingWeaponCount = this.stressProfile ?? this.startingWeaponIds?.length ?? readStartingWeaponCount();
  private readonly useMarineArt = readMarineArtPreview();
  private readonly readabilityRims = readReadabilityRims();
  private readonly showDebug = readDebugMode();
  private readonly uraniumLab = readUraniumLab();
  private readonly transformationPreview = readTransformationPreview();
  private readonly heroPreview = readHeroPreview();
  private readonly saveStore = createSaveStore();
  private readonly saveRecovery = new SaveHandoffRecovery(this.saveStore);
  private settings = applySettingOverrides(this.saveStore);
  private readonly performanceGovernor = new AdaptivePerformanceGovernor(this.settings.effectQuality);
  private readonly expeditionContext = readExpeditionContext(this.saveStore);
  /** Today's Daily, or null. An old Daily link replays its seed but never scores. */
  private readonly practice = !this.expeditionContext && new URLSearchParams(location.search).get("practice") === "1";
  private readonly dailyKey = readScoredDailyKey(this.expeditionContext);
  private readonly runSeed = readRunSeed(this.expeditionContext);
  private initialRunSettings = { ...this.settings };
  private gameSpeedModified = false;
  private readonly perkId = readPerkPreview() ?? this.saveStore.load().selectedPerkId;
  private simulation = createSimulation(
    this.startingWeaponCount, this.stressProfile, this.startingWeaponIds, this.scenario, this.uraniumLab,
    this.expeditionContext, this.perkId, this.heroPreview ?? this.saveStore.load().selectedHeroId,
    this.settings.autoFireEnabled, this.practice ? null : selectedArmoryWeapon(
      this.saveStore.load().selectedArmoryNodeId,
      this.saveStore.load().progress.purchasedArmoryNodeIds,
    ), this.transformationPreview, this.runSeed,
  );
  private readonly useMarineHelmet = this.useMarineArt && readMarineHelmetPreview(this.simulation.snapshot().heroId);
  private readonly enemyViews = new Map<number, EnemyView>();
  private readonly enemyRimViews = new Map<number, Phaser.GameObjects.Sprite>();
  private mutationLayer?:Phaser.GameObjects.Graphics;
  private readonly eliteMarkerViews = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly enemyStatusViews = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly offscreenThreatViews = new Map<number, Phaser.GameObjects.Triangle>();
  private readonly projectileViews = new Map<number, ProjectileView>();
  private readonly projectileHaloViews = new Map<number, Phaser.GameObjects.Arc>();
  private projectileTrailLayer: Phaser.GameObjects.Graphics | null = null;
  private get threatTint(){
    return {red:0xff253e,orange:0xff7900,yellow:0xffed36,magenta:0xff27ea,cyan:0x39faff}[this.settings.dangerHue];
  }
  private readonly dangerSprites: Phaser.GameObjects.Image[] = [];
  private readonly enemyProjectileViews = new Map<number, EnemyProjectileView>();
  private readonly hazardViews = new Map<number, HazardView>();
  private readonly hazardArtViews = new Map<number, Phaser.GameObjects.Sprite>();
  private readonly spitterTelegraphs = new Map<number, TelegraphView>();
  private readonly eliteArmorViews = new Map<number, Phaser.GameObjects.Triangle>();
  private readonly eliteRewardViews = new Map<number, EliteRewardView>();
  private escortObjectiveView: EscortObjectiveView | null = null;
  private readonly denyObjectiveViews = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly collectObjectiveViews = new Map<number, Phaser.GameObjects.Container>();
  private readonly miniBossTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly bossMechanicViews = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly choirAuxiliaryVoiceViews = new Map<number, Phaser.GameObjects.Container>();
  private readonly combatTelegraphViews = new Map<string, Phaser.GameObjects.Graphics>();
  private readonly combatTelegraphArtViews = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly ripperTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly razorScuttlerTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly quillbackTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly spinewheelTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly tetherBloomTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly corruptedMarineTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly abominationTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly nestTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly stormTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly scrapSkittererTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly arcWardenTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly reclaimerLinks = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly foundryTurretTelegraphs = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly aurumExitMarkers = new Map<number, Phaser.GameObjects.Graphics>();
  private readonly spinewheelTrailTimes = new Map<number, number>();
  private readonly razorScuttlerTrailTimes = new Map<number, number>();
  private readonly aurumTrailTimes = new Map<number, number>();
  private readonly tetherBloomAccentTimes = new Map<number, number>();
  private readonly warpTelegraphs = new Map<number, TelegraphView>();
  private readonly pickupViews = new Map<number, PickupView>();
  private readonly powerupViews = new Map<number, PickupView>();
  private inspectCard!: InspectCard;
  private hoveredPowerup: Readonly<{ id: number; type: PowerupType }> | null = null;
  private hoveredHudPowerupType: PowerupType | null = null;
  private readonly supplyChestViews = new Map<number, Phaser.GameObjects.Container>();
  private readonly weaponViews = new Map<number, WeaponView>();
  private readonly deployableViews = new Map<number, Phaser.GameObjects.Container>();
  private readonly pullFieldViews = new Map<number, Phaser.GameObjects.Arc>();
  private fieldPanel?:FieldPanel;
  private decisionOverlay!: CombatDecisionOverlay;
  private menuKeys: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    confirm: Phaser.Input.Keyboard.Key;
    one: Phaser.Input.Keyboard.Key;
    two: Phaser.Input.Keyboard.Key;
    three: Phaser.Input.Keyboard.Key;
    four: Phaser.Input.Keyboard.Key;
    five: Phaser.Input.Keyboard.Key;
    six: Phaser.Input.Keyboard.Key;
    seven: Phaser.Input.Keyboard.Key;
    eight: Phaser.Input.Keyboard.Key;
    nine: Phaser.Input.Keyboard.Key;
    abandon: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  } | null = null;
  private isPaused = false;
  private lastAimAngle = 0;
  private marineFacingColumn = 0;
  private lastRollTrailMilliseconds = -1000;
  private lastSnapshot = this.simulation.snapshot();
  private fenceLine: Phaser.GameObjects.Graphics | null = null;
  private fenceSwitch: Phaser.GameObjects.Rectangle | null = null;
  private fencePrompt: Phaser.GameObjects.Text | null = null;
  private interactPrompt: Phaser.GameObjects.Text | null = null;
  private interactProgress: Phaser.GameObjects.Rectangle | null = null;
  private pickupBanner: Phaser.GameObjects.Container | null = null;
  private pauseButton: Phaser.GameObjects.Rectangle | null = null;
  private pauseLabel: Phaser.GameObjects.Text | null = null;
  private damageDirectionIndicator: Phaser.GameObjects.Triangle | null = null;
  private lowHealthFrame: Phaser.GameObjects.Graphics | null = null;
  private readonly arenaTheme = this.simulation.dropSeed !== null ? arenaThemeById(DROP_ZONES[0][1])! : resolveArenaTheme(this.runSeed, this.expeditionContext?.run.state.chartVersion === 2);
  private qaSession: ReturnType<typeof mountQaSessionPanel> | null = null;
  private assetLoadFeedback: AssetLoadFeedbackHandle | null = null;
  private assetRetryListener: ((event: KeyboardEvent) => void) | null = null;
  private synth!: WebAudioSynth;
  private score!: WebAudioSynth;
  private scoreBeat=0;
  private nextBeat=0;
  private activeBoss=-1;
  private nextWarning=0;
  private nextResonance=0;

  private scoreEncounter(snapshot:CombatSnapshot){
    const boss=snapshot.enemies.find(e=>e.rank==="boss"||e.rank==="mini-boss");
    if(!boss){this.activeBoss=-1;return}
    const index=contactByType.get(boss.type)!.index;
    if(this.activeBoss!==boss.id){
      this.activeBoss=boss.id;
      this.scoreBeat=0;
      this.nextBeat=0;
      this.eventFeed.add(boss.type.replaceAll("-"," ").toUpperCase(),"#ffb777");
      this.synth.play({id:"siege-start",frequencyHz:92,endFrequencyHz:292,durationSeconds:.78,volume:.08,oscillator:"triangle"});
    }
    if(this.time.now<this.nextBeat)return;
    const phase=boss.health/boss.maxHealth<.35?2:boss.health/boss.maxHealth<.68?1:0;
    const interval=380-phase*58;
    this.nextBeat=this.time.now+interval;
    const beat=this.scoreBeat++%16;
    const root=55*2**((index%7)/12);
    const motif=[0,7,12,3,0,7,15,14,0,5,12,3,10,7,3,2];
    const pitch=root*2**(motif[(beat+index*2)%16]!/12);
    this.score.beginFrame();
    if(beat%2===0)this.score.play({id:"score-pedal",frequencyHz:root*(beat%8===6?1.5:1),durationSeconds:interval*.0019,volume:.061,oscillator:"sine"});
    if(beat%2||phase>0)this.score.play({id:"score-lead",frequencyHz:pitch*(phase===2?4:2),durationSeconds:interval*.0011,volume:.034,oscillator:"triangle"});
    if(beat%4===0||phase===2&&beat%2===0)this.score.play({id:"score-drum",frequencyHz:162,endFrequencyHz:37,durationSeconds:.15,volume:.072,oscillator:"sine"});
  }
  private haptics!: CombatHaptics;
  private runOutcomeRecorded = false;
  private rigUntil=0;
  private previousHeroState = "idle";
  private previousRunStatus = this.lastSnapshot.status;
  /** Dex counts accumulated this wave, flushed on wave change and run end. */
  private readonly pendingBestiary = new Map<string, { seen: number; kills: number }>();
  private lastFlushedWaveNumber = 1;
  private readonly onWindowBlur = (): void => {
    if (focusLossRequestsPause("blur", document.hidden)) this.openPauseMenu();
  };
  private readonly onVisibilityChange = (): void => {
    if (focusLossRequestsPause("visibilitychange", document.hidden)) this.openPauseMenu();
  };

  constructor() {
    super("prototype");
  }

  preload(): void {
    this.assetLoadFailed = false;
    delete (window as unknown as { __combatAssetFailure?: object }).__combatAssetFailure;
    const worldObjectAssetIds = [...new Set(
      (this.simulation.dropSeed !== null ? DROP_ZONES.flatMap((_,i)=>dropArena(0,i).obstacles) : this.simulation.arena.obstacles)
        .map((obstacle) => worldObjectArtAssetId(obstacle))
        .filter((assetId): assetId is NonNullable<typeof assetId> => assetId !== null),
    )];
    // The first snapshot cannot see enemies still in the director queue.
    const encounter = this.expeditionContext?.encounter;
    const plans = encounter?.waves.flatMap(w => w.kind === "ordinary"
      ? buildBudgetDensityWave(w.threatBudget, w.directorWaveIndex, w.timerEndsWave,
          encounter.kind === "combat", w.spawnCadenceMultiplier,
          encounter.chartVersion === 2 ? encounter.themeId : undefined).plans
      : []) ?? [];
    const initial = this.simulation.snapshot().enemies;
    const baseAssets = combatAssetsForSession({
      arenaTheme: this.arenaTheme,
      additionalThemes: this.simulation.dropSeed !== null ? DROP_ZONES.slice(1).map(zone=>arenaThemeById(zone[1])!) : [],
      heroId: this.simulation.snapshot().heroId,
      productionArt: this.useMarineArt,
      helmet: this.useMarineHelmet,
      worldObjectAssetIds,
      ...(this.scenario !== null || this.expeditionContext !== null || this.stressProfile !== null
        ? {
          enemyTypes: [...new Set([
            ...initial.map(enemy=>enemy.type), ...plans.map(p=>p.type),
            ...(encounter?.miniBossKind ? [encounter.miniBossKind] : []),
            ...(encounter?.bossKind ? [encounter.bossKind] : []),
          ])],
          eliteKinds: [...initial,...plans,...(encounter?.waves ?? [])].flatMap(e=>e.eliteKind ? [e.eliteKind] : []),
          miniBossKinds: [...initial,...(encounter?.waves ?? [])].flatMap(e=>e.miniBossKind ? [e.miniBossKind] : []),
        }
        : {}),
    });
    const assets = [...baseAssets];
    if(encounter?.exodus&&encounter.exodus.row>=0)assets.push(GAME_ASSETS["exodus-guardians"]);
    const hd = this.useMarineArt && this.settings.effectQuality !== "low" &&
      window.innerWidth * window.devicePixelRatio >= 1500;
    if (this.useMarineArt && this.settings.suitArt==="vanguard" && this.simulation.field &&
      new URLSearchParams(location.search).get("helmet")!=="0") {
      this.suitRow=["marine","scout","assault","medic","tactician"].indexOf(this.simulation.snapshot().heroId);
      assets.push(GAME_ASSETS["reforged-suits"]);
    }
    if(hd)assets.push(GAME_ASSETS["vanguard-bays"]);

    if(this.simulation.field||this.useMarineArt){
      for(const key of arms.slice(0,this.settings.effectQuality==="low"?1:4))assets.push(GAME_ASSETS[key]);
    }
    if(this.useMarineArt){
      if(this.settings.effectQuality==="low")assets.push(GAME_ASSETS["ascendancy-contacts"]);
      else{
        const roster=new Set<string>([...initial,...plans].map(e=>e.type));
        if(encounter?.bossKind)roster.add(encounter.bossKind);
        if(encounter?.miniBossKind)roster.add(encounter.miniBossKind);
        const required=contacts.filter(c=>encounter?roster.has(c.id):c.index<38||this.scenario==="density-capacity"||this.simulation.dropSeed!==null);
        for(const key of new Set(required.map(c=>cast(c))))assets.push(GAME_ASSETS[key as keyof typeof GAME_ASSETS]);
      }
    }
    if (this.useMarineArt && this.simulation.dropSeed!==null) assets.push(GAME_ASSETS["vanguard-contacts"],GAME_ASSETS["vanguard-brood"]);
    if (hd && (this.simulation.dropSeed!==null || this.arenaTheme.floorTexture==="convoy-deck")) {
      assets.push(GAME_ASSETS["vanguard-deck"]);
    }
    this.assetLoadFeedback = attachAssetLoadFeedback(this, "LOADING COMBAT ART");
    (window as unknown as { __combatAssetAudit?: object }).__combatAssetAudit = {
      count: assets.length,
      runSeed: this.runSeed,
      ids: assets.map((asset) => asset.id),
      themeId: this.arenaTheme.id,
      worldObjectAssetIds,
    };
    queueGameAssets(this, assets);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.assetLoadFeedback?.markComplete());
  }

  create(): void {
    installFrontierTiles(this.textures);
    this.synth = new WebAudioSynth(this.settings.soundEnabled, this.simulation.snapshot().heroId);
    const score=this.score=new WebAudioSynth(this.settings.soundEnabled);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>score.dispose());
    const synth = this.synth;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => synth.dispose());
    if (this.assetLoadFeedback?.failedKeys.length) {
      this.renderAssetLoadFailure();
      return;
    }
    this.assetLoadFeedback?.destroy();
    this.assetLoadFeedback = null;
    // Gated on isRecordableRun for the same reason progress is: Lab and stress
    // routes are review tools, and counting a developer's scenario check as a
    // player starting a run would corrupt the one number being measured.
    if (this.isRecordableRun(this.simulation.snapshot())) {
      if (!this.expeditionContext && !new URLSearchParams(location.search).has("expedition")) reportArcade("start");
      playerFunnel().runStarted(this.funnelMode());
    }
    if (new URLSearchParams(window.location.search).get("expedition") === "1" && !this.expeditionContext) {
      window.location.href = "?screen=map";
      return;
    }
    if(this.expeditionContext?.encounter.exodus){
      const r=readFleet(this.saveStore).run!;
      const label=document.createElement("div");
      label.textContent=r.mode+" · "+(r.turn+1)+" / "+this.expeditionContext.encounter.exodus.title;
      if(r.mode==="Night Ferry"){
        const tips: Record<string,string> = {
          Escort:"Circle the ferry and clear nearby enemies",
          Defence:"Destroy all three channel terminals",
          Salvage:"Collect the marked cargo",
          Champion:"Hunt the marked champion",
          Boss:"Save a dash for the guardian’s attack",
          Horde:"Stay mobile until time runs out",
        };
        label.textContent="Night Ferry · "+(r.turn+1)+"/5 · "+(tips[r.fight!] ?? "Clear the patrol for repairs");
      }
      label.style.cssText="position:fixed;top:12%;left:50%;transform:translateX(-50%);padding:6px 14px;background:#051220d9;color:#ffe49d;font:bold 14px system-ui;pointer-events:none";
      document.body.append(label);
      this.time.delayedCall(4400,()=>label.remove());
    }
    if (this.practice) {
      const exit = document.createElement("button");
      exit.className = "leave-training";
      exit.textContent = "Practice  /  Exit to hangar";
      exit.onclick = () => { location.href = "?flow=menu&hangar=1"; };
      document.body.append(exit);
      this.events.once("shutdown", () => exit.remove());
    }
    const { width, height } = this.scale;
    const safe = uiSafeArea(width, height);
    const controls = this.saveStore.load().controls;
    this.moveRightBinding = controls.keyboard.moveRight;
    this.drawZone(0);
    this.effectPool = new VisualEffectPool(this, 192);
    this.damageNumbers = new FloatingDamageNumbers(this);
    this.applyPerformanceBudget();
    this.enemyHealthBars = new EnemyHealthBars(this);

    const shadow = this.useMarineArt
      ? this.add.sprite(0, 10, "combat-effects-v1", 0).setScale(0.62)
      : this.add.ellipse(0, 10, 34, 16, 0x05080c, 0.55);
    const beacon = this.add.ellipse(0, 11, 46, 18, 0x051823, 0.44).setStrokeStyle(2, 0x72ebff, 0.92);
    const playerLayers: Phaser.GameObjects.GameObject[] = [shadow, beacon];
    if (this.useMarineArt) {
      const heroId = this.simulation.snapshot().heroId;
      this.veteranFinish = Boolean(this.saveStore.load().progress.wornSuits?.includes(heroId));
      const heroBodyAsset = heroId === "medic"
        ? "medic-base-v1"
        : heroId === "assault"
          ? "assault-base-v1"
          : heroId === "tactician"
            ? "tactician-base-v1"
            : heroId === "scout" ? "scout-base-v1" : "marine-base-v1";
      const heroHelmetAsset = heroId === "medic"
        ? "medic-helmet-v1"
        : heroId === "assault" ? "assault-breach-overlay-v1" : "marine-helmet-v1";
      if (this.readabilityRims) {
        const rim = this.add.sprite(0, 0, heroBodyAsset, 0).setTint(0x18202b).setScale(1.07);
        this.marineRimSprite = rim;
        applyManifestOrigin(rim, heroBodyAsset);
        playerLayers.push(rim);
      }
      this.marineSprite = this.add.sprite(0, 0, heroBodyAsset, 0);
      applyManifestOrigin(this.marineSprite, heroBodyAsset);
      playerLayers.push(this.marineSprite);
      if (this.suitRow>=0) {
        for(const layer of [this.marineSprite,this.marineRimSprite]) {
          layer?.setTexture("reforged-suits",this.suitRow*12).setOrigin(.5).setDisplaySize(layer===this.marineSprite?90:96,layer===this.marineSprite?90:96);
        }
      } else if (this.useMarineHelmet) {
        this.marineHelmetSprite = this.add.sprite(0, 0, heroHelmetAsset, 0);
        applyManifestOrigin(this.marineHelmetSprite, heroHelmetAsset);
        if (heroHelmetAsset === "marine-helmet-v1") registerMarineHelmet(this.marineHelmetSprite, 0);
        playerLayers.push(this.marineHelmetSprite);
      }
    } else {
      const body = this.add.circle(0, 0, 16, 0x253d5f).setStrokeStyle(3, 0xe9e3cf);
      const visor = this.add.rectangle(3, -7, 15, 5, 0xffa31a);
      playerLayers.push(body, visor);
    }
    this.player = this.add.container(width / 2, height / 2, playerLayers);
    this.player.setDepth(worldDepth(this.simulation.snapshot().playerPosition.y));
    this.cameras.main
      .setBounds(
        0,
        0,
        this.simulation.arena.widthMetres * PIXELS_PER_METRE,
        this.simulation.arena.heightMetres * PIXELS_PER_METRE,
      )
      .startFollow(this.player, true, 0.12, 0.12)
      .setDeadzone(210, 130);

    const movement = [controls.keyboard.moveUp, controls.keyboard.moveLeft, controls.keyboard.moveDown, controls.keyboard.moveRight]
      .map(keyboardBindingLabel).join("");
    this.add.text(safe.left, safe.bottom, `${movement} MOVE  •  MOUSE AIM/FIRE  •  ${keyboardBindingLabel(controls.keyboard.toggleFireMode)} FIRE MODE  •  ${keyboardBindingLabel(controls.keyboard.pause)} PAUSE`, {
      color: "#9fb3c8",
      fontFamily: "monospace",
      fontSize: "10px",
    }).setOrigin(0, 1).setDepth(2000).setScrollFactor(0).setResolution(uiTextResolution());

    this.hud = new CombatHud(
      this,
      this.showDebug,
      this.useMarineArt,
      this.settings.cooldownTimersEnabled,
      controls,
      this.settings.radarSize,
      this.settings.uiScale,
      this.settings.colorVisionMode,
      (type) => { this.hoveredHudPowerupType = type; },
      this.settings.affinityHudEnabled,
      () => { this.openPauseMenu(); this.pauseOverlay.showBuild(true); },
    );
    this.inspectCard = new InspectCard(this);
    this.synth.setVolume(this.settings.masterVolume * this.settings.sfxVolume);
    this.score.enabled=this.settings.soundEnabled;
    this.score.setVolume(this.settings.masterVolume*this.settings.musicVolume);
    this.haptics = new CombatHaptics(
      () => this.input.gamepad?.getAll().find((pad) => pad.vibration)?.vibration ?? null,
      this.settings.gamepadVibrationStrength,
    );
    this.eventFeed = new CombatEventFeed(this);
    const presentationScene = this;
    this.eventPresenter = new CombatEventPresenter({
      haptics: this.haptics,
      synth: this.synth,
      damageNumbers: this.damageNumbers,
      effectPool: this.effectPool,
      eventFeed: this.eventFeed,
      get settings() { return presentationScene.settings; },
      get lastSnapshot() { return presentationScene.lastSnapshot; },
      get time() { return presentationScene.time; },
      pulseWeapon: (instanceId) => this.pulseWeapon(instanceId),
      animateProductionWeapon: (instanceId, weaponId) => this.animateProductionWeapon(instanceId, weaponId),
      animatePatrolBlade: (instanceId) => this.animatePatrolBlade(instanceId),
      drawPatrolBladeSweep: (position, direction, weaponId) => this.drawPatrolBladeSweep(position, direction, weaponId),
      drawChainArc: (from, to) => this.drawChainArc(from, to),
      emitAuthoredEffect: (...args) => this.emitAuthoredEffect(...args),
      emitNestEffect: (...args) => this.emitNestEffect(...args),
      emitSkittererEffect: (...args) => this.emitSkittererEffect(...args),
      emitStormEffect: (...args) => this.emitStormEffect(...args),
      emitArcWardenEffect: (...args) => this.emitArcWardenEffect(...args),
      emitReclaimerEffect: (...args) => this.emitReclaimerEffect(...args),
      emitFoundryEffect: (...args) => this.emitFoundryEffect(...args),
      emitSynapseHeraldEffect: (...args) => this.emitSynapseHeraldEffect(...args),
      emitAssemblyPrimeEffect: (...args) => this.emitAssemblyPrimeEffect(...args),
      emitStormRegentEffect: (...args) => this.emitStormRegentEffect(...args),
      emitAbominationPrimeEffect: (...args) => this.emitAbominationPrimeEffect(...args),
      flashCircle: (...args) => this.flashCircle(...args),
      shakeCamera: (duration, intensity) => this.shakeCamera(duration, intensity),
      flashCamera: (duration, red, green, blue) => this.flashCamera(duration, red, green, blue),
      showDamageDirection: () => this.showDamageDirection(),
      showPickupBanner: (type) => this.showPickupBanner(type),
      usesBladeBody,
      powerupDisplayName,
    });
    if (this.expeditionContext) {
      const ex=this.expeditionContext.encounter.exodus;
      if(ex)this.eventFeed.add(ex.title.toUpperCase(),"#ffc26c");
      const threat = threatTierDefinition(this.expeditionContext.run.state.threatTier);
      this.eventFeed.add(ex?`THREAT ${ex.threat}`:`THREAT ${threat.tier}: ${threat.name}`, threat.tier > 0 ? "#ff9a52" : "#68e4e8");
    }
    const params = new URLSearchParams(window.location.search);
    const showFirstDrop = shouldShowFirstDropOnboarding(
      this.saveStore.load().progress.runsFinished,
      params.get("onboarding") === "1",
      this.scenario !== null || this.stressProfile !== null,
    );
    if (showFirstDrop&&!this.expeditionContext?.encounter.exodus) this.createFirstDropGuidance(controls, safe);
    this.damageDirectionIndicator = this.add.triangle(480, 270, 0, -12, -9, 9, 9, 9, 0xff7a5c, 0.96)
      .setStrokeStyle(2, 0x250b0b, 0.95).setDepth(2600).setScrollFactor(0).setVisible(false);
    this.lowHealthFrame = this.add.graphics().setDepth(2500).setScrollFactor(0);
    this.pauseOverlay = new CombatPauseOverlay(this, {
      getSettings: () => this.settings,
      getBuild: () => buildOverlayModel(createBuildViewModel(this.lastSnapshot)),
      onResume: () => this.resumeFromPause(),
      onRestart: () => {
        if(this.expeditionContext?.encounter.exodus?.iron){this.abandonFromPause();return}
        this.pauseOverlay.close();
        this.isPaused = false;
        this.restartRun();
      },
      onAbandon: () => this.abandonFromPause(),
      onSettingsChanged: (partial) => this.applyInGameSettings(partial),
    });
    const pauseButton = this.add.rectangle(safe.right - 92, safe.top + 12, 54, 22, 0x101923, 0.92)
      .setStrokeStyle(1, 0x52677b).setDepth(2050)
      .setInteractive({ useHandCursor: true });
    const pauseLabel = this.add.text(safe.right - 92, safe.top + 12, "II  MENU", {
      color: "#c7d6e4",
      fontFamily: "monospace",
      fontSize: "9px",
    }).setOrigin(0.5).setDepth(2051).setResolution(uiTextResolution());
    this.pauseButton = pauseButton;
    this.pauseLabel = pauseLabel;
    pauseButton.on("pointerdown", () => this.openPauseMenu());
    pauseButton.on("pointerover", () => {
      pauseButton.setStrokeStyle(2, 0x68e4e8);
      pauseLabel.setColor("#68e4e8");
    });
    pauseButton.on("pointerout", () => {
      pauseButton.setStrokeStyle(1, 0x52677b);
      pauseLabel.setColor("#c7d6e4");
    });
    const pausePreview = new URLSearchParams(window.location.search).get("pausepreview");
    if (pausePreview === "1" || pausePreview === "settings" || pausePreview === "build") {
      this.openPauseMenu();
      if (pausePreview === "settings") this.pauseOverlay.showSettings();
      if (pausePreview === "build") this.pauseOverlay.showBuild();
    }


    if (new URLSearchParams(location.search).get("touch") === "1") this.touchDeck = new TouchDeck();
    this.controls = new KeyboardMouseInput(this, controls, this.gamepadTuning());
    // Separate Key instances from the combat adapter so menu navigation gets
    // its own JustDown edges without stealing the gameplay bindings.
    this.menuKeys = this.input.keyboard!.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      confirm: Phaser.Input.Keyboard.KeyCodes.ENTER,
      one: Phaser.Input.Keyboard.KeyCodes.ONE,
      two: Phaser.Input.Keyboard.KeyCodes.TWO,
      three: Phaser.Input.Keyboard.KeyCodes.THREE,
      four: Phaser.Input.Keyboard.KeyCodes.FOUR,
      five: Phaser.Input.Keyboard.KeyCodes.FIVE,
      six: Phaser.Input.Keyboard.KeyCodes.SIX,
      seven: Phaser.Input.Keyboard.KeyCodes.SEVEN,
      eight: Phaser.Input.Keyboard.KeyCodes.EIGHT,
      nine: Phaser.Input.Keyboard.KeyCodes.NINE,
      abandon: Phaser.Input.Keyboard.KeyCodes.X,
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
    }) as unknown as NonNullable<typeof this.menuKeys>;
    if(this.simulation.field)this.fieldPanel=new FieldPanel(this.simulation,this.textures,id=>this.synth.play(id?
      {id:"forge-"+id,frequencyHz:300+evolutions[id].frame,endFrequencyHz:1160,durationSeconds:.48,oscillator:"triangle",volume:.085}:UI_CONFIRM_CUE),
      ()=>!this.isPaused&&!this.lastSnapshot.pendingDecision&&this.lastSnapshot.status==="combat",this.practice?undefined:this.saveStore,()=>this.settings.reducedMotionEnabled||this.settings.reducedFlashEnabled);
    this.decisionOverlay = new CombatDecisionOverlay(this, {
      keys: this.menuKeys,
      useMarineArt: this.useMarineArt,
      chooseOption: (choiceId) => this.simulation.chooseOption(choiceId),
      onConfirmed: () => this.synth.play(UI_CONFIRM_CUE),
      onDecisionChanged: () => {
        this.spinewheelTrailTimes.clear();
        this.tetherBloomAccentTimes.clear();
      },
    });
    this.lastSnapshot = this.simulation.snapshot();
    this.renderSnapshot(this.lastSnapshot, false);
    if (new URLSearchParams(window.location.search).get("rendertexture") !== "0") {
      this.worldPresenter = new CombatWorldPresenter(this, this.stressProfile);
    }
    if (new URLSearchParams(window.location.search).get("qasession") === "1") {
      this.qaSession = mountQaSessionPanel(this.game.canvas, () => ({
        provenance: this.currentRunProvenance(),
        hero: this.lastSnapshot.heroId,
        weapons: this.lastSnapshot.equippedWeapons.map((weapon) => weapon.weaponId),
        settings: {
          presentationMode: this.settings.presentationMode, effectQuality: this.settings.effectQuality,
          frameCap: this.settings.frameCap, uiScale: this.settings.uiScale,
          reducedFlashEnabled: this.settings.reducedFlashEnabled,
        },
        paused: this.isPaused || this.lastSnapshot.pendingDecision !== null,
      }));
    }
    window.addEventListener("blur", this.onWindowBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.removeFocusPauseListeners, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.removeFocusPauseListeners, this);
  }

  private removeFocusPauseListeners(): void {
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.touchDeck?.destroy();
    this.pauseOverlay?.destroy();
    this.saveRecovery.destroy();
    this.eventFeed?.destroy();
    this.fieldPanel?.destroy();
    this.decisionOverlay?.destroy();
    this.qaSession?.destroy();
    this.qaSession = null;
    this.worldPresenter?.destroy();
    this.worldPresenter = null;
  }

  private renderAssetLoadFailure(): void {
    this.assetLoadFailed = true;
    const failed = [...(this.assetLoadFeedback?.failedKeys ?? [])];
    (window as unknown as { __combatAssetFailure?: object }).__combatAssetFailure = {
      failed,
      retryable: true,
    };
    this.assetLoadFeedback?.destroy();
    this.assetLoadFeedback = null;
    const width = this.scale.width || 960;
    const height = this.scale.height || 540;
    this.add.rectangle(width / 2, height / 2, width, height, 0x0b121c, 0.98).setDepth(10000);
    this.add.rectangle(width / 2, height / 2, 530, 210, 0x1d2938)
      .setStrokeStyle(2, 0xff9a52).setDepth(10001);
    this.add.text(width / 2, height / 2 - 70, "COMBAT ART UNAVAILABLE", {
      color: "#ff9a52", fontFamily: "monospace", fontSize: "20px",
    }).setOrigin(0.5).setDepth(10002);
    this.add.text(width / 2, height / 2 - 30, `${failed.length} file${failed.length === 1 ? "" : "s"} failed to load.`, {
      color: "#e8e2d4", fontFamily: "monospace", fontSize: "12px",
    }).setOrigin(0.5).setDepth(10002);
    this.add.text(width / 2, height / 2 + 6, failed.slice(0, 3).join("\n"), {
      color: "#8fa1b3", fontFamily: "monospace", fontSize: "9px", align: "center",
    }).setOrigin(0.5).setDepth(10002);
    this.add.text(width / 2, height / 2 + 63, "PRESS R OR ENTER TO RETRY", {
      color: "#68e4e8", fontFamily: "monospace", fontSize: "13px",
    }).setOrigin(0.5).setDepth(10002);
    this.assetRetryListener = (event: KeyboardEvent): void => {
      if (event.code !== "KeyR" && event.code !== "Enter") return;
      event.preventDefault();
      const listener = this.assetRetryListener;
      this.assetLoadFeedback?.destroy();
      this.assetLoadFeedback = null;
      this.assetRetryListener = null;
      if (listener) window.removeEventListener("keydown", listener);
      this.scene.restart();
    };
    window.addEventListener("keydown", this.assetRetryListener);
    this.events.once("shutdown", () => {
      if (this.assetRetryListener) window.removeEventListener("keydown", this.assetRetryListener);
      this.assetRetryListener = null;
    });
  }

  private openPauseMenu(): void {
    if (this.lastSnapshot.pendingDecision || this.isPaused) return;
    this.isPaused = true;
    this.pauseOverlay?.open();
  }

  private resumeFromPause(): void {
    this.pauseOverlay.close();
    this.isPaused = false;
  }

  private abandonFromPause(): void {
    this.pauseOverlay.close();
    this.isPaused = false;
    const snapshot = this.simulation.abandonRun();
    this.lastSnapshot = snapshot;
    this.recordRunOutcome(snapshot);
    this.renderSnapshot(snapshot, false);
  }

  /**
   * Bends the aim toward a nearby enemy by `aimAssistStrength`. Reads the last
   * snapshot's enemies rather than simulation internals, which keeps the assist
   * one frame behind — imperceptible, and it avoids a second live enemy query.
   */
  private withAimAssist(intent: PlayerIntent): PlayerIntent {
    const strength = this.settings.aimAssistStrength;
    if (strength <= 0) return intent;
    if (intent.aim.x === 0 && intent.aim.y === 0) return intent;
    return {
      ...intent,
      aim: applyAimAssist(intent.aim, this.player, this.lastSnapshot.enemies, strength),
    };
  }

  private gamepadTuning(): GamepadTuning {
    return {
      moveDeadzone: this.settings.gamepadMoveDeadzone,
      aimDeadzone: this.settings.gamepadAimDeadzone,
    };
  }

  private applyInGameSettings(partial: Partial<GameSettings>): void {
    if (partial.gameSpeedMultiplier !== undefined && partial.gameSpeedMultiplier !== this.settings.gameSpeedMultiplier) {
      this.gameSpeedModified = true;
    }
    const rebuildHud = partial.combatResolution !== undefined || partial.uiScale !== undefined
      || partial.radarSize !== undefined
      || partial.colorVisionMode !== undefined
      || partial.cooldownTimersEnabled !== undefined
      || partial.affinityHudEnabled !== undefined;
    this.settings = this.saveStore.updateSettings(partial).settings;
    if(partial.combatResolution !== undefined) reapplyDisplayScale();
    this.synth.enabled = this.settings.soundEnabled;
    this.synth.setVolume(this.settings.masterVolume * this.settings.sfxVolume);
    this.score.enabled=this.settings.soundEnabled;
    this.score.setVolume(this.settings.masterVolume*this.settings.musicVolume);
    this.haptics.setStrength(this.settings.gamepadVibrationStrength);
    this.controls?.setGamepadTuning(this.gamepadTuning());
    this.effectPool.setReducedFlash(this.settings.reducedFlashEnabled);
    if (partial.effectQuality !== undefined) {
      this.performanceGovernor.setPreference(this.settings.effectQuality);
      this.applyPerformanceBudget();
    }
    if (partial.autoFireEnabled !== undefined) {
      this.simulation.setAutoFireEnabled(this.settings.autoFireEnabled);
    }
    if (rebuildHud) {
      this.hud.destroy();
      const controls = this.saveStore.load().controls;
      this.hud = new CombatHud(
        this,
        this.showDebug,
        this.useMarineArt,
        this.settings.cooldownTimersEnabled,
        controls,
        this.settings.radarSize,
        this.settings.uiScale,
        this.settings.colorVisionMode,
        (type) => { this.hoveredHudPowerupType = type; },
        this.settings.affinityHudEnabled,
        () => { this.openPauseMenu(); this.pauseOverlay.showBuild(true); },
      );
    }
    this.pauseOverlay.refresh();
  }

  private applyPerformanceBudget(): void {
    const budget = combatEffectsBudget(this.performanceGovernor.snapshot().tier, this.stressProfile);
    this.effectPool.setBudget(budget.maximumActiveEffects, budget.burstScale);
    this.effectPool.setReducedFlash(this.settings.reducedFlashEnabled);
    this.damageNumbers.setMaximumActive(budget.maximumDamageNumbers);
  }

  private handlePauseNavigation(): void {
    const action = this.controls.consumeMenuAction();
    if (this.controls.keyboardPausePressed || action === "back") { this.pauseOverlay.back(); return; }
    if (action === "confirm") { this.pauseOverlay.activate(); return; }
    if (action === "up" || action === "down") { this.pauseOverlay.move(action === "up" ? -1 : 1); return; }
    if (action === "left" || action === "right") { this.pauseOverlay.adjust(action === "left" ? -1 : 1); return; }
    if (!this.menuKeys) return;
    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.up)
      || Phaser.Input.Keyboard.JustDown(this.menuKeys.w)
    ) {
      this.pauseOverlay.move(-1);
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.down)
      || Phaser.Input.Keyboard.JustDown(this.menuKeys.s)
    ) {
      this.pauseOverlay.move(1);
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.left)
      || Phaser.Input.Keyboard.JustDown(this.menuKeys.a)
    ) {
      this.pauseOverlay.adjust(-1);
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.right)
      || Phaser.Input.Keyboard.JustDown(this.menuKeys.d)
    ) {
      this.pauseOverlay.adjust(1);
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.confirm)
    ) {
      this.pauseOverlay.activate();
    }

  }

  update(_time: number, deltaMilliseconds: number): void {
    if (this.assetLoadFailed) return;
    if (this.saveRecovery.active) {
      this.controls.read(this.player);
      if (this.controls.consumeMenuAction() === "confirm") this.saveRecovery.retry();
      return;
    }
    const deltaSeconds = Math.min(deltaMilliseconds / 1000, 0.05);
    const baseIntent = this.withAimAssist(this.controls.read(this.player));
    const intent = this.touchDeck?.read(baseIntent, this.isPaused || !!this.lastSnapshot.pendingDecision) ?? baseIntent;
    if(this.fieldPanel?.tick()){
      const action=this.controls.consumeMenuAction();
      if(action)this.fieldPanel.navigate(action);
      return;
    }
    const inputDevice = this.controls.activeInputDevice;
    this.hud.setInputDevice(inputDevice);
    this.pauseOverlay.setInputDevice(inputDevice);
    this.eventFeed.update();
    if (this.performanceGovernor.sample(deltaMilliseconds, this.isPaused || document.hidden)) {
      this.applyPerformanceBudget();
    }
    this.worldPresenter?.sampleFrame(deltaMilliseconds, this.isPaused || document.hidden);
    this.qaSession?.tick(performance.now(), this.isPaused || document.hidden || this.lastSnapshot.pendingDecision !== null);

    if (this.lastSnapshot.pendingDecision) {
      this.decisionOverlay.handleNavigation(intent);
    }

    if (intent.toggleFireModePressed && this.lastSnapshot.pendingDecision === null) {
      this.settings = this.saveStore.updateSettings({
        autoFireEnabled: !this.settings.autoFireEnabled,
      }).settings;
      this.simulation.setAutoFireEnabled(this.settings.autoFireEnabled);
    }

    if (
      intent.restartPressed
      // Confirm also maps to Restart. Let reward selection reach outcome persistence first.
      && this.lastSnapshot.pendingDecision === null
      && (this.lastSnapshot.status === "victory" || this.lastSnapshot.status === "defeat")
    ) {
      if (this.expeditionContext) {
        const bossNode = this.expeditionContext.encounter.nodeId === this.expeditionContext.run.map.bossNodeId;
        const href = this.lastSnapshot.status === "victory" && !bossNode ? "?screen=map" : "?screen=summary";
        this.saveRecovery.continueWhenSaved(() => { window.location.href = href; });
        return;
      }
      this.saveRecovery.continueWhenSaved(() => { window.location.href = "?screen=summary"; });
      return;
    }

    if (this.isPaused) {
      if (this.menuKeys && Phaser.Input.Keyboard.JustDown(this.menuKeys.abandon)) {
        this.pauseOverlay.showAbandonConfirmation();
      } else this.handlePauseNavigation();
      this.renderSnapshot(this.lastSnapshot, false);
      return;
    }
    if (intent.pausePressed && this.lastSnapshot.pendingDecision === null) {
      this.openPauseMenu();
      return;
    }


    // Fixed-timestep accumulator (§11.5): the simulation always advances in
    // constant FIXED_STEP_SECONDS ticks regardless of frame rate or game
    // speed, so the deterministic replay fixture is unaffected. The speed
    // multiplier only changes how many ticks run this rendered frame — input
    // is polled once per frame and reused across however many that is, which
    // is the standard fixed-timestep pattern; the "pressed" edge fields on
    // intent are all internally gated by a cooldown or a collected/consumed
    // flag, so replaying the same intent across a few ticks cannot double-fire
    // an action within one frame.
    const plan = planFixedSteps(this.simulationAccumulatorSeconds, deltaSeconds, this.settings.gameSpeedMultiplier);
    this.simulationAccumulatorSeconds = plan.nextAccumulatorSeconds;
    const snapshot = plan.steps > 0
      ? this.simulation.stepFrame(intent, FIXED_STEP_SECONDS, plan.steps)
      : this.lastSnapshot;
    this.lastSnapshot = snapshot;
    // Below 1x speed, or on a very fast frame, a render tick can land with
    // zero simulation ticks behind it — the accumulator has not reached a
    // full FIXED_STEP_SECONDS yet. `snapshot` is then the same object already
    // processed last frame, `events` included, so anything that consumes
    // events or transitions exactly once per genuinely new snapshot must be
    // skipped rather than re-run against stale data. `renderSnapshot` itself
    // is a pure redraw and stays outside this guard.
    if (plan.steps > 0) {
      this.collectBestiary(snapshot);
      this.recordRunOutcome(snapshot);
    }
    this.updateMarineFrame(snapshot.heroState, intent.move);

    if (intent.aim.x !== 0 || intent.aim.y !== 0) {
      this.lastAimAngle = Math.atan2(intent.aim.y, intent.aim.x);
    }

    this.renderSnapshot(snapshot, intent.fireHeld);
    this.updatePowerupInspection(snapshot, Boolean(intent.interactHeld));
    this.updateFirstDropGuidance(intent, snapshot);
    this.synth.beginFrame();
    if (snapshot.status === "defeat" && this.previousRunStatus !== "defeat") {
      this.synth.play(HERO_DEATH_CUE);
    }
    this.previousRunStatus = snapshot.status;
    if (plan.steps > 0) {
      this.scoreEncounter(snapshot);
      this.eventPresenter.play(snapshot.events);
      let impacts=0;
      let collapses=0, resonance=false;
      for(const e of snapshot.events){
        if(e.type==="kit-activated")this.rigUntil=this.time.now+192;
        if((e.type==="enemy-hit"||e.type==="explosion")&&impacts++<2){
          const element=e.type==="enemy-hit"?e.damageType:e.weaponId?WEAPON_CATALOG[e.weaponId].damageType:"fire";
          this.burst(e.position.x*PIXELS_PER_METRE,e.position.y*PIXELS_PER_METRE,DAMAGE_TYPE_COLOURS[element],undefined,e.type==="explosion"?2:0.6);
        }
        if((e.type==="explosion"||e.type==="weapon-fired")&&e.weaponId&&this.simulation.legendary.has(e.weaponId)&&!resonance&&this.time.now>this.nextResonance){
          this.nextResonance=this.time.now+145;
          resonance=true;
          this.synth.play({id:"ascend-"+e.weaponId,frequencyHz:320+evolutions[e.weaponId].frame*4,
            endFrequencyHz:72,durationSeconds:.22,oscillator:"triangle",volume:.04});
        }
        if(e.type!=="enemy-defeated"||this.settings.reducedMotionEnabled||++collapses>4)continue;
        const clip=e.role===undefined?contactByType.get(e.enemyType)!:contacts[38+e.role]!;
        if(!this.textures.exists(cast(clip)))continue;
        this.burst(e.position.x*PIXELS_PER_METRE,e.position.y*PIXELS_PER_METRE,({physical:0xeda987,shock:0xb5b3ff,cryo:0x77dcff,fire:0xff6934,toxic:0x9cfd71})[e.element??"physical"]);
        const death=clip.clips[6]!;
        const size=(e.size??.4)*PIXELS_PER_METRE*3;
        const body=this.add.image(e.position.x*PIXELS_PER_METRE,e.position.y*PIXELS_PER_METRE,cast(clip),death.offset)
          .setDisplaySize(size,size).setDepth(worldDepth(e.position.y)-1);
        if(e.element&&!this.settings.reducedFlashEnabled)body.setTint(({physical:0xeda987,shock:0xb5b3ff,cryo:0x77dcff,fire:0xff6934,toxic:0x9cfd71})[e.element]);
        this.tweens.add({targets:body,alpha:0,duration:death.length*50,
          onUpdate:()=>body.setFrame(death.offset+Math.min(death.length-1,Math.floor((1-body.alpha)*death.length))),
          onComplete:()=>body.destroy()});
      }
      if (this.textures.exists("vanguard-contacts")) {
        for (const event of snapshot.events) {
          if (event.type!=="enemy-defeated") continue;
          const row = event.enemyType==="bastion-eater"?3:event.enemyType==="the-choir"?1:event.enemyType==="foundry-sovereign"?2:0;
          if (!row) continue;
          this.synth.play({id:"rupture-"+row, frequencyHz:row*140, endFrequencyHz:45,
            durationSeconds:.85, oscillator:row===2?"sawtooth":"triangle", volume:.067});
          if(this.settings.reducedMotionEnabled || this.settings.reducedFlashEnabled) continue;
          const x=event.position.x*PIXELS_PER_METRE, y=event.position.y*PIXELS_PER_METRE;
          for(let i=0;i<12;i++){
            const a=i*Math.PI/6, r=54+14*(i%3);
            const shard=this.add.triangle(x,y,0,0,14,3,3,8,row===1?0xb2ff74:row===2?0xffaa56:0xda72fb)
              .setRotation(a).setDepth(709);
            this.tweens.add({targets:shard,x:x+r*Math.cos(a),y:y+r*Math.sin(a),rotation:a+3,alpha:0,
              duration:540+i*22,ease:"Cubic.Out",onComplete:()=>shard.destroy()});
          }
        }
      }
    }
    if (snapshot.heroState === "evading" && this.previousHeroState !== "evading") {
      this.synth.play(EVASIVE_MOVE_CUE);
    }
    this.previousHeroState = snapshot.heroState;
    if (snapshot.heroState === "evading" && this.time.now - this.lastRollTrailMilliseconds >= 70) {
      this.lastRollTrailMilliseconds = this.time.now;
      if (this.useMarineArt) {
        this.emitAuthoredEffect(1, snapshot.playerPosition, 180, 0.7, 1.25, this.lastAimAngle);
        return;
      }
      this.effectPool.emit({
        x: snapshot.playerPosition.x * PIXELS_PER_METRE,
        y: snapshot.playerPosition.y * PIXELS_PER_METRE,
        radius: 12,
        color: 0x68e4e8,
        duration: 180,
        targetScale: 1.8,
        alpha: 0.35,
        outlineOnly: true,
      });
    }
  }

  private createFirstDropGuidance(
    controls: ReturnType<LocalSaveStore["load"]>["controls"],
    safe: ReturnType<typeof uiSafeArea>,
  ): void {
    this.firstDropOnboarding = createFirstDropOnboarding();
    const x = safe.left + 12;
    const y = safe.top + 72;
    // Sized to its two lines: at 390x70 it was mostly empty box over the arena's
    // top-left, where the first enemies arrive.
    const background = this.add.rectangle(0, 0, 300, 48, 0x101923, 0.94)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x68e4e8);
    const title = this.add.text(12, 7, "FIRST DROP", {
      color: "#68e4e8", fontFamily: "monospace", fontSize: "11px",
    });
    this.firstDropInstruction = this.add.text(12, 26, "", {
      color: "#e8e2d4", fontFamily: "monospace", fontSize: "10px",
    });
    this.firstDropProgress = this.add.text(288, 8, "0 / 4", {
      color: "#8fa1b3", fontFamily: "monospace", fontSize: "9px",
    }).setOrigin(1, 0);
    this.firstDropPanel = this.add.container(x, y, [
      background, title, this.firstDropInstruction, this.firstDropProgress,
    ]).setDepth(2700).setScrollFactor(0);
    const movement = [
      controls.keyboard.moveUp, controls.keyboard.moveLeft,
      controls.keyboard.moveDown, controls.keyboard.moveRight,
    ].map(keyboardBindingLabel).join("");
    this.firstDropInstruction.setData("copy", {
      move: `${movement} / LEFT STICK  MOVE`,
      evade: `${keyboardBindingLabel(controls.keyboard.evade)} / ${gamepadBindingLabel(controls.gamepad.evade)}  ROLL THROUGH DANGER`,
      damage: this.settings.autoFireEnabled
        ? "AIM AT A TARGET - WEAPONS AUTO-FIRE"
        : "AIM AT A TARGET - HOLD FIRE",
      wave: "SURVIVE THE WAVE - THEN CHOOSE AN UPGRADE",
    } satisfies Record<FirstDropGoal, string>);
    this.renderFirstDropGuidance();
  }

  private updateFirstDropGuidance(intent: PlayerIntent, snapshot: CombatSnapshot): void {
    if (!this.firstDropOnboarding) return;
    const previousCount = completedFirstDropGoalCount(this.firstDropOnboarding);
    this.firstDropOnboarding = advanceFirstDropOnboarding(this.firstDropOnboarding, {
      moved: Math.hypot(intent.move.x, intent.move.y) > 0.1,
      evaded: intent.evasiveMovePressed || snapshot.heroState === "evading",
      dealtDamage: Object.values(snapshot.runMetrics.damageByWeapon).some((damage) => damage > 0),
      clearedWave: snapshot.status === "intermission" || snapshot.waveNumber > 1,
    });
    const nextCount = completedFirstDropGoalCount(this.firstDropOnboarding);
    if (nextCount === previousCount) return;
    if (firstIncompleteDropGoal(this.firstDropOnboarding) === null) {
      this.eventFeed.add("FIRST DROP TRAINING COMPLETE", "#68e4e8");
      this.firstDropPanel?.destroy(true);
      this.firstDropPanel = null;
      this.firstDropInstruction = null;
      this.firstDropProgress = null;
      this.firstDropOnboarding = null;
      return;
    }
    this.renderFirstDropGuidance();
  }

  private renderFirstDropGuidance(): void {
    if (!this.firstDropOnboarding || !this.firstDropInstruction || !this.firstDropProgress) return;
    const goal = firstIncompleteDropGoal(this.firstDropOnboarding);
    const copy = this.firstDropInstruction.getData("copy") as Record<FirstDropGoal, string> | undefined;
    if (goal && copy) this.firstDropInstruction.setText(copy[goal]);
    this.firstDropProgress.setText(`${completedFirstDropGoalCount(this.firstDropOnboarding)} / 4`);
  }

  private zoneObjects: Phaser.GameObjects.GameObject[] = [];
  private drawnZone = -1;
  private drawZone(zone: number): void {
    this.drawnZone = zone;
    this.zoneObjects.forEach(obj=>obj.destroy());
    this.children.list.slice().forEach(obj=>{
      if(obj.name?.startsWith("arena-obstacle-health:")) obj.destroy();
    });
    const previous = new Set(this.children.list);
    const arena = this.simulation.arena;
    const theme = this.simulation.dropSeed === null ? this.arenaTheme : arenaThemeById(DROP_ZONES[zone]![1])!;
    const deck = this.textures.exists("vanguard-deck") && (theme.floorTexture==="convoy-deck" ||
      (this.simulation.dropSeed!==null && zone<2));
    const surface = deck ? {...theme, floorTexture:"vanguard-deck" as const, floorTileSpan:8, floorFrameCount:8,
      floorTint: zone===1 ? 0xb2ddff : 0xe6ecff} : theme;
    renderArena(this, arena, PIXELS_PER_METRE, this.showDebug, this.useMarineArt, surface, this.simulation.dropSeed !== null,this.useMarineArt);
    if(this.useMarineArt)laySector(this,sectorFor(theme.id,this.simulation.dropSeed===null?-1:zone),
      arena.widthMetres*PIXELS_PER_METRE,arena.heightMetres*PIXELS_PER_METRE,!this.settings.reducedMotionEnabled);
    this.createFenceViews();
    this.zoneObjects = this.children.list.filter(obj=>!previous.has(obj));
    this.cameras.main.setBounds(0,0,arena.widthMetres*PIXELS_PER_METRE,arena.heightMetres*PIXELS_PER_METRE);
    if(this.simulation.dropSeed !== null){
      const tag = this.add.text(480,94,arena.id.toUpperCase(),{
        fontFamily:"monospace",fontSize:"15px",color:"#b8fff3",stroke:"#031923",strokeThickness:4
      }).setScrollFactor(0).setOrigin(.5).setDepth(2010);
      this.tweens.add({targets:tag,delay:1700,duration:400,alpha:0,onComplete:()=>tag.destroy()});
    }
  }

  private renderSnapshot(snapshot: CombatSnapshot, firing: boolean): void {
    this.firstDropPanel?.setVisible(!snapshot.pendingDecision);
    const zone = Math.floor((snapshot.waveNumber-1)/3);
    if(this.simulation.dropSeed !== null && zone !== this.drawnZone) this.drawZone(zone);
    this.player.setPosition(
      snapshot.playerPosition.x * PIXELS_PER_METRE,
      snapshot.playerPosition.y * PIXELS_PER_METRE,
    );
    this.player.setAlpha(snapshot.playerInvulnerable ? 0.55 : 1);
    this.player.setDepth(worldDepth(snapshot.playerPosition.y));

    this.syncWeapons(snapshot.equippedWeapons, snapshot.playerPosition, firing);
    this.syncDeployables(snapshot.deployables);
    this.syncPullFields(snapshot.eventHorizonFields);
    this.syncEnemies(snapshot.enemies, snapshot.playerPosition);
    this.enemyHealthBars.sync(snapshot.enemies, this.settings.enemyHealthBars, this.settings.reducedMotionEnabled, PIXELS_PER_METRE);
    this.syncEnemyStatusOverlays(snapshot.enemies);
    this.syncOffscreenThreats(snapshot.enemies);
    this.syncProjectiles(snapshot.projectiles);
    this.syncEnemyProjectiles(snapshot.enemyProjectiles);
    this.syncGroundHazards(snapshot.groundHazards);
    // Keep basic swarms out of the repeated specialist scans. Links and boss
    // target lookups still need the full roster.
    const specialists = snapshot.enemies.filter(e => e.type !== "scuttler" && e.type !== "swarm-scuttler");
    this.syncSpitterTelegraphs(specialists);
    this.syncEliteArmor(snapshot.enemies);
    this.syncEliteRewards(snapshot.eliteRewards);
    this.syncEscortObjective(snapshot.escortObjective);
    this.syncDenyObjective(snapshot.denyObjective);
    this.syncCollectObjective(snapshot.collectObjective);
    this.syncMiniBossTelegraphs(snapshot.enemies);
    this.syncBossMechanicViews(snapshot.enemies);
    this.syncCombatTelegraphs(snapshot.combatTelegraphs);
    this.syncCombatTelegraphArt(snapshot.combatTelegraphs);
    this.syncRipperTelegraphs(specialists);
    this.syncRazorScuttlerTelegraphs(specialists);
    this.syncQuillbackTelegraphs(specialists);
    this.syncSpinewheelTelegraphs(specialists);
    this.syncTetherBloomTelegraphs(specialists, snapshot.playerPosition);
    this.syncCorruptedMarineTelegraphs(specialists);
    this.syncAbominationTelegraphs(specialists);
    this.syncNestTelegraphs(specialists);
    this.syncStormTelegraphs(specialists);
    this.syncScrapSkittererTelegraphs(specialists);
    this.syncArcWardenTelegraphs(specialists);
    this.syncReclaimerLinks(snapshot.enemies);
    this.syncFoundryTurretTelegraphs(specialists);
    this.syncAurumExitMarkers(specialists);
    this.syncWarpTelegraphs(specialists);
    this.syncObstacleDamage(snapshot.terrain, snapshot.damagedObstacleIds, snapshot.destroyedObstacleIds);
    this.syncPickups(snapshot.pickups);
    this.syncPowerups(snapshot.powerups);
    this.syncSupplyChests(snapshot.supplyChests);
    this.syncFence(snapshot);
    this.syncInteractPrompt(snapshot);
    const nextZone = this.simulation.dropSeed !== null && snapshot.status === "intermission" && snapshot.waveNumber%3===0
      ? DROP_ZONES[snapshot.waveNumber/3] : undefined;
    const decision = this.simulation.fieldCounter?null:snapshot.pendingDecision;
    this.decisionOverlay.sync(nextZone && decision && ["weapon-chest","supply-depot","scrap-shop"].includes(decision.kind)
      ? {...decision,title:decision.title+"  /  NEXT · "+nextZone[0].toUpperCase()} : decision);
    this.positionPauseControls();
    const performance = this.performanceGovernor.snapshot();
    this.hud.update(
      snapshot,
      false,
      this.effectPool.activeCount,
      `${performance.tier} ${performance.averageFrameMilliseconds.toFixed(1)}ms drop=${this.effectPool.suppressedCount}`,
    );
    this.updateLowHealthFrame(snapshot);
    const marineTint = snapshot.playerSlowed ? 0xb9ef62 : 0xffffff;
    if (this.veteranFinish && !snapshot.playerSlowed) {
      const accent = snapshot.heroId === "scout" ? 0x5effec : snapshot.heroId === "tactician" ? 0xd094ff
        : snapshot.heroId === "medic" ? 0xa6ffd7 : snapshot.heroId === "assault" ? 0xff7863 : 0xffcf74;
      this.marineSprite?.setTint(accent,0xfff3cf,0x89d4ff,accent);
      this.marineHelmetSprite?.setTint(accent);
    } else {
      this.marineSprite?.setTint(marineTint);
      this.marineHelmetSprite?.setTint(marineTint);
    }
    this.worldPresenter?.update();
    (window as unknown as { __combatAccessibilityAudit?: object }).__combatAccessibilityAudit = {
      playerPosition: { ...snapshot.playerPosition },
      uiScale: this.settings.uiScale,
      reducedMotion: this.settings.reducedMotionEnabled,
      moveRightBinding: this.moveRightBinding,
      paused: this.isPaused,
      initialGameSpeed: this.initialRunSettings.gameSpeedMultiplier,
      gameSpeedModified: this.gameSpeedModified,
    };
  }

  private positionPauseControls(): void {
    const safe = uiSafeArea();
    const camera = this.cameras.main;
    this.pauseButton?.setPosition(camera.scrollX + safe.right - 92, camera.scrollY + safe.top + 12);
    this.pauseLabel?.setPosition(camera.scrollX + safe.right - 92, camera.scrollY + safe.top + 12);
    this.pauseOverlay?.position();
  }

  private syncOffscreenThreats(enemies: readonly EnemySnapshot[]): void {
    if (this.settings.offscreenThreatIndicators === "off") {
      this.destroyMissing(this.offscreenThreatViews, new Set<number>());
      return;
    }
    const camera = this.cameras.main.worldView;
    // The indicator band is inset from the camera edge by the HUD's reserved
    // strips, not clamped to the raw viewport. Clamping to the edge parked a
    // threat arrow on top of the bottom hint line — at 960x540 the pause hint
    // read "ESC PAU<arrow>E" — and on the status block at the top. The arrow
    // still points correctly; it simply cannot stand where text lives.
    const viewport = {
      x: camera.x / PIXELS_PER_METRE + HUD_RESERVED_BAND_METRES,
      y: camera.y / PIXELS_PER_METRE + HUD_RESERVED_BAND_METRES,
      width: camera.width / PIXELS_PER_METRE - HUD_RESERVED_BAND_METRES * 2,
      height: camera.height / PIXELS_PER_METRE - HUD_RESERVED_BAND_METRES * 2,
    };
    const eligible = this.settings.offscreenThreatIndicators === "threats"
      ? enemies.filter((enemy) => enemy.rank !== "standard")
      : enemies;
    const ranked = eligible
      .map((enemy) => ({ enemy, edge: offscreenWarningPosition(enemy.position, viewport, 0.72) }))
      .filter((entry): entry is { enemy: EnemySnapshot; edge: { x: number; y: number } } => entry.edge !== null)
      .sort((left, right) => threatIndicatorWeight(right.enemy) - threatIndicatorWeight(left.enemy)
        || distanceSquared(left.enemy.position, this.lastSnapshot.playerPosition)
          - distanceSquared(right.enemy.position, this.lastSnapshot.playerPosition))
      .slice(0, 8);
    const liveIds = new Set(ranked.map(({ enemy }) => enemy.id));
    this.destroyMissing(this.offscreenThreatViews, liveIds);
    for (const { enemy, edge } of ranked) {
      let view = this.offscreenThreatViews.get(enemy.id);
      if (!view) {
        view = this.add.triangle(0, 0, 0, -9, -7, 7, 7, 7, 0xe55a67, 0.9)
          .setStrokeStyle(1, 0x0b121c, 0.95)
          .setDepth(1985);
        this.offscreenThreatViews.set(enemy.id, view);
      }
      const angle = Math.atan2(enemy.position.y - edge.y, enemy.position.x - edge.x);
      const colour = enemy.rank === "boss" || enemy.rank === "mini-boss"
        ? combatPalette(this.settings.colorVisionMode).bossThreat
        : enemy.rank === "elite"
          ? combatPalette(this.settings.colorVisionMode).eliteThreat
          : combatPalette(this.settings.colorVisionMode).standardThreat;
      view.setPosition(edge.x * PIXELS_PER_METRE, edge.y * PIXELS_PER_METRE)
        .setRotation(angle + Math.PI / 2)
        .setFillStyle(colour, 0.82 + Math.sin(this.time.now / 150 + enemy.id) * 0.12)
        .setScale(enemy.rank === "boss" || enemy.rank === "mini-boss" ? 1.35 : enemy.rank === "elite" ? 1.15 : 0.85);
    }
  }

  private updateLowHealthFrame(snapshot: CombatSnapshot): void {
    if (!this.lowHealthFrame) return;
    this.lowHealthFrame.clear();
    const healthRatio = snapshot.playerHealth / Math.max(1, snapshot.playerMaxHealth);
    if (healthRatio > 0.3 || snapshot.status !== "combat") return;
    const pulse = this.settings.reducedMotionEnabled ? 0.52 : 0.42 + Math.sin(this.time.now / 180) * 0.14;
    const inset = 7;
    const palette = combatPalette(this.settings.colorVisionMode);
    this.lowHealthFrame.lineStyle(8, palette.danger, pulse);
    this.lowHealthFrame.strokeRect(inset, inset, BASE_WIDTH - inset * 2, BASE_HEIGHT - inset * 2);
    this.lowHealthFrame.lineStyle(2, palette.dangerBright, Math.min(0.9, pulse + 0.22));
    this.lowHealthFrame.strokeRect(inset + 5, inset + 5, BASE_WIDTH - (inset + 5) * 2, BASE_HEIGHT - (inset + 5) * 2);
  }

  private showDamageDirection(): void {
    if (!this.damageDirectionIndicator || this.lastSnapshot.enemies.length === 0) return;
    const player = this.lastSnapshot.playerPosition;
    const source = [...this.lastSnapshot.enemies].sort(
      (left, right) => distanceSquared(left.position, player) - distanceSquared(right.position, player),
    )[0];
    if (!source) return;
    const angle = Math.atan2(source.position.y - player.y, source.position.x - player.x);
    const radius = 82;
    this.damageDirectionIndicator
      .setPosition(480 + Math.cos(angle) * radius, 270 + Math.sin(angle) * radius)
      .setRotation(angle + Math.PI / 2)
      .setFillStyle(combatPalette(this.settings.colorVisionMode).dangerBright, 0.96)
      .setAlpha(1)
      .setVisible(true);
    this.tweens.killTweensOf(this.damageDirectionIndicator);
    this.tweens.add({
      targets: this.damageDirectionIndicator,
      alpha: 0,
      duration: this.settings.reducedMotionEnabled ? 650 : 420,
      ease: "Quad.easeOut",
      onComplete: () => this.damageDirectionIndicator?.setVisible(false),
    });
  }

  private updateMarineFrame(heroState: string, move: { x: number; y: number }): void {
    if (!this.marineSprite) {
      return;
    }
    if (this.marineSprite.texture.key === "__MISSING") {
      if (!this.marineSprite.getData("missingTextureReported")) {
        this.marineSprite.setData("missingTextureReported", true);
        console.warn("[Last Bastion] Hero sprite texture unavailable during frame update");
      }
      return;
    }

    if (move.x !== 0 || move.y !== 0) {
      if (Math.abs(move.x) > Math.abs(move.y)) {
        this.marineFacingColumn = move.x > 0 ? 2 : 3;
      } else {
        this.marineFacingColumn = move.y > 0 ? 0 : 1;
      }
    }

    const row = heroState === "evading" || this.time.now<this.rigUntil ? 2 : heroState === "moving" ? 1 : 0;
    if (this.suitRow>=0) {
      const stride = row===0 || this.settings.reducedMotionEnabled ? 0 : row===2?8+Math.floor(this.time.now/48)%4:Math.floor(this.time.now/86)%8;
      const heading = Math.round(this.lastAimAngle/(Math.PI/4))*Math.PI/4 - Math.PI/2;
      for (const layer of [this.marineSprite,this.marineRimSprite]) layer?.setFrame(this.suitRow*12+stride).setRotation(heading);
      return;
    }
    const frame = row * 4 + this.marineFacingColumn;
    setSpriteFrameIfAvailable(this.marineSprite, frame);
    setSpriteFrameIfAvailable(this.marineHelmetSprite, frame);
    if (this.marineHelmetSprite?.texture.key === "marine-helmet-v1") {
      registerMarineHelmet(this.marineHelmetSprite, frame);
    }
    setSpriteFrameIfAvailable(this.marineRimSprite, frame);
  }

  private restartRun(): void {
    this.synth.stop();
    this.qaSession?.stop("attempt restarted");
    this.initialRunSettings = { ...this.settings };
    this.gameSpeedModified = false;
    this.simulationAccumulatorSeconds = 0;
    this.simulation = createSimulation(
      this.startingWeaponCount, this.stressProfile, this.startingWeaponIds, this.scenario, this.uraniumLab,
      this.expeditionContext, this.perkId, this.heroPreview ?? this.saveStore.load().selectedHeroId,
      this.settings.autoFireEnabled, this.practice ? null : selectedArmoryWeapon(
        this.saveStore.load().selectedArmoryNodeId,
        this.saveStore.load().progress.purchasedArmoryNodeIds,
      ), this.transformationPreview, this.runSeed,
    );
    this.fieldPanel?.destroy();
    this.fieldPanel=this.simulation.field?new FieldPanel(this.simulation,this.textures,id=>this.synth.play(id?
      {id:"forge-"+id,frequencyHz:300+evolutions[id].frame,endFrequencyHz:1160,durationSeconds:.48,oscillator:"triangle",volume:.085}:UI_CONFIRM_CUE),
      ()=>!this.isPaused&&!this.lastSnapshot.pendingDecision&&this.lastSnapshot.status==="combat",this.practice?undefined:this.saveStore,()=>this.settings.reducedMotionEnabled||this.settings.reducedFlashEnabled):undefined;
    this.flushBestiary();
    this.lastSnapshot = this.simulation.snapshot();
    this.isPaused = false;
    this.runOutcomeRecorded = false;
    this.previousHeroState = "idle";
    this.previousRunStatus = this.lastSnapshot.status;
    this.lastFlushedWaveNumber = 1;
    this.decisionOverlay.reset();

    for (const views of [
      this.enemyViews,
      this.enemyRimViews,
      this.eliteMarkerViews,
      this.enemyStatusViews,
      this.offscreenThreatViews,
      this.projectileViews,
      this.projectileHaloViews,
      this.enemyProjectileViews,
      this.hazardViews,
      this.hazardArtViews,
      this.spitterTelegraphs,
      this.eliteArmorViews,
      this.eliteRewardViews,
      this.miniBossTelegraphs,
      this.bossMechanicViews,
      this.choirAuxiliaryVoiceViews,
      this.ripperTelegraphs,
      this.razorScuttlerTelegraphs,
      this.quillbackTelegraphs,
      this.spinewheelTelegraphs,
      this.tetherBloomTelegraphs,
      this.corruptedMarineTelegraphs,
      this.abominationTelegraphs,
      this.nestTelegraphs,
      this.stormTelegraphs,
      this.scrapSkittererTelegraphs,
      this.arcWardenTelegraphs,
      this.reclaimerLinks,
      this.foundryTurretTelegraphs,
      this.aurumExitMarkers,
      this.warpTelegraphs,
      this.pickupViews,
      this.powerupViews,
    ]) {
      for (const view of views.values()) {
        view.destroy();
      }
      views.clear();
    }
    this.razorScuttlerTrailTimes.clear();
    this.spinewheelTrailTimes.clear();
    this.aurumTrailTimes.clear();
    this.tetherBloomAccentTimes.clear();

    this.renderSnapshot(this.lastSnapshot, false);
  }

  private recordRunOutcome(snapshot: CombatSnapshot): void {
    if (this.runOutcomeRecorded) {
      return;
    }
    // Victory rewards must be chosen before the expedition build is persisted;
    // otherwise objective relics and boss artifacts vanish on the map hand-off.
    if (snapshot.pendingDecision) return;
    if (snapshot.status === "victory" || snapshot.status === "defeat") {
      this.runOutcomeRecorded = true;
      if(this.expeditionContext?.encounter.exodus){
        const fleet=readFleet(this.saveStore);
        if(fleet.run&&sortieKey(fleet.run)===new URLSearchParams(location.search).get("sortie")){
          for(const [id,value] of Object.entries(snapshot.runMetrics.damageByWeapon))fleet.run.stats[id]=(fleet.run.stats[id]??0)+(value??0);
          if(fleet.run.aftermath){
            const hits=fleet.run.hits??={};
            for(const [source,d] of Object.entries(snapshot.runMetrics.damageTakenBySource))hits[source]=(hits[source]??0)+d;
            if(snapshot.status==="defeat")fleet.run.loss="Fell in "+fleet.run.fight+" · "+(snapshot.runMetrics.defeatCause??"overrun");
          }
          resolveSortie(fleet,snapshot.status==="victory",expeditionBuildFromCombatSnapshot(snapshot),snapshot.playerMaxHealth,snapshot.runMetrics.damageByWeapon);
          if(!this.saveStore.saveExodus(JSON.stringify(fleet))){
            window.alert("Could not save. Your previous checkpoint is intact.");
          }
        }
        location.replace("?exodus=1");
        return;
      }
      if (this.practice) { location.href = "?flow=menu&hangar=1"; return; }
      if(this.simulation.field&&(this.expeditionContext||this.isRecordableRun(snapshot))){
        const sim=this.simulation;
        this.saveStore.recordBestiary(Object.fromEntries(sim.encounters.map((seen,i)=>["brood-"+i,{seen,kills:sim.defeats[i]!}])));
        const armed=new Set(snapshot.equippedWeapons.map(w=>w.weaponId));
        if(sim.legendary.has("auxiliary-drone")){
          armed.add("auxiliary-drone");
          sim.highestTier["auxiliary-drone"]=5;
        }
        this.saveStore.recordWeapons(Object.fromEntries((Object.keys(sim.highestTier) as WeaponId[]).map(id=>[id,{
          kills:sim.killsByWeapon[id]??0, victories:Number(armed.has(id)&&snapshot.status==="victory"&&!this.expeditionContext),
          bestDamage:Math.round(snapshot.runMetrics.damageByWeapon[id]??0),tier:sim.highestTier[id]??0
        }])));
      }
      if (this.expeditionContext) {
        this.resolveExpeditionOutcome(snapshot);
        this.flushBestiary();
        return;
      }
      if (this.isRecordableRun(snapshot)) {
        if (snapshot.runMetrics.defeatCause !== "Run abandoned") recordBattle(snapshot.status === "victory",snapshot.waveNumber);
        if (snapshot.status === "victory") reportArcade("win");
        playerFunnel().runEnded(snapshot.runMetrics.defeatCause === "Run abandoned" ? "abandoned" : snapshot.status, snapshot.waveNumber, this.funnelMode());
        const summary = this.summaryFromSnapshot(snapshot, "quick-drop", 0, snapshot.runMetrics);
        const before = this.saveStore.load();
        const after = this.saveStore.recordRunEnd({
          victory: snapshot.status === "victory",
          waveReached: snapshot.waveNumber,
          summary,
        });
        this.navigateAfterPlatformSync("?screen=summary", queueAchievementProgress(before, after));
      }
      this.flushBestiary();
    }
  }

  private funnelMode(): "expedition" | "quick-drop" | "daily" {
    if (this.expeditionContext) return "expedition";
    return this.dailyKey ? "daily" : "quick-drop";
  }

  /** Lab and stress routes are review tools; they never touch player progress. */
  private isRecordableRun(snapshot: CombatSnapshot): boolean {
    if (this.practice) return false;
    return this.expeditionContext !== null
      || (snapshot.stressProfile === null && snapshot.scenario === null);
  }

  private resolveExpeditionOutcome(snapshot: CombatSnapshot): void {
    if (!this.expeditionContext) return;
    const combinedMetrics = mergeRunMetrics(this.expeditionContext.run.state.metrics, snapshot.runMetrics);
    const completedBeforeEncounter = Math.max(0, this.expeditionContext.run.state.clearedNodeIds.length - 1);
    if (snapshot.status === "defeat") {
      if (snapshot.runMetrics.defeatCause !== "Run abandoned") recordBattle(false,this.expeditionContext.encounter.column+1);
      playerFunnel().runEnded(snapshot.runMetrics.defeatCause === "Run abandoned" ? "abandoned" : "defeat", this.expeditionContext.encounter.column + 1, "expedition");
      const summary = this.summaryFromSnapshot(
        snapshot,
        "expedition",
        completedBeforeEncounter,
        combinedMetrics,
      );
      const before = this.saveStore.load();
      const after = this.saveStore.recordRunEnd({
        victory: false,
        waveReached: this.expeditionContext.encounter.column + 1,
        summary,
        threatTier: this.expeditionContext.run.state.threatTier,
      });
      this.navigateAfterPlatformSync("?screen=summary", queueAchievementProgress(before, after));
      return;
    }
    const completed = completeCurrentNode(
      this.expeditionContext.run,
      expeditionBuildFromCombatSnapshot(snapshot),
      snapshot.runMetrics,
    );
    this.saveStore.recordNodeCleared();
    if (completed.state.currentNodeId !== completed.map.bossNodeId) this.saveStore.saveExpedition({
      mapSeed: completed.state.mapSeed,
      chartVersion: completed.state.chartVersion,
      finale: completed.state.finale,
      threatTier: completed.state.threatTier,
      currentNodeId: completed.state.currentNodeId,
      clearedNodeIds: [...completed.state.clearedNodeIds],
      build: completed.state.build ? {
        ...completed.state.build,
        weapons: completed.state.build.weapons.map((weapon) => ({ ...weapon })),
        upgrades: completed.state.build.upgrades.map((upgrade) => ({ ...upgrade })),
        transformation: cloneTransformationAffinityState(completed.state.build.transformation),
      } : null,
      metrics: completed.state.metrics,
    });
    if (completed.state.currentNodeId === completed.map.bossNodeId) {
      reportArcade("win");
      recordBattle(true,completed.map.columns);
      playerFunnel().runEnded("victory", completed.map.columns, "expedition");
      const summary = this.summaryFromSnapshot(
        snapshot,
        "expedition",
        Math.max(0, completed.state.clearedNodeIds.length - 1),
        completed.state.metrics,
      );
      const before = this.saveStore.load();
      const after = this.saveStore.recordRunEnd({
        victory: true,
        waveReached: completed.map.columns,
        summary,
        threatTier: completed.state.threatTier,
      });
      this.navigateAfterPlatformSync("?screen=summary", queueAchievementProgress(before, after));
      return;
    }
    window.setTimeout(() => {
      this.saveRecovery.continueWhenSaved(() => { window.location.href = "?screen=map"; });
    }, 900);
  }

  /** Gives the run-end Steam Cloud write a bounded chance to finish before page navigation. */
  private navigateAfterPlatformSync(href: string, achievementSync: Promise<unknown>): void {
    let navigated = false;
    let minimumDelayElapsed = false;
    let syncSettled = false;
    const navigate = () => {
      if (navigated) return;
      navigated = true;
      this.saveRecovery.continueWhenSaved(() => { window.location.href = href; });
    };
    window.setTimeout(() => {
      minimumDelayElapsed = true;
      if (syncSettled) navigate();
    }, 900);
    const fallback = window.setTimeout(navigate, 2_500);
    void Promise.allSettled([requestCloudSaveSync(), achievementSync]).finally(() => {
      syncSettled = true;
      if (minimumDelayElapsed) {
        window.clearTimeout(fallback);
        navigate();
      }
    });
  }

  private currentRunProvenance() {
    return createCurrentRunProvenance({
      combatSeed: this.runSeed,
      mapSeed: this.expeditionContext?.run.state.mapSeed ?? null,
      gameSpeedMultiplier: this.initialRunSettings.gameSpeedMultiplier,
      autoFireEnabled: this.initialRunSettings.autoFireEnabled,
      aimAssistStrength: this.initialRunSettings.aimAssistStrength,
      gameSpeedModified: this.gameSpeedModified,
    });
  }

  private summaryFromSnapshot(
    snapshot: CombatSnapshot,
    mode: "quick-drop" | "expedition",
    nodesCleared: number,
    metrics: RunMetrics,
  ) {
    return createRunSummary({
      mode,
      outcome: snapshot.status === "victory" ? "victory" : "defeat",
      heroId: snapshot.heroId,
      perkId: snapshot.activePerkId,
      threatTier: mode === "expedition"
        ? this.expeditionContext?.run.state.threatTier ?? null
        : null,
      waveReached: mode === "expedition"
        ? (this.expeditionContext?.encounter.column ?? 0) + 1
        : snapshot.waveNumber,
      nodesCleared,
      kills: metrics.kills,
      scrapEarned: metrics.scrapEarned,
      scrapBanked: snapshot.securedScrap,
      level: snapshot.level,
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
      weapons: snapshot.weaponInventory.rack.flatMap((slot) => slot.tile
        ? [{ weaponId: slot.tile.weaponId, tier: slot.tile.tier }]
        : []),
      upgrades: snapshot.upgradeLevels.map((upgrade) => ({
        upgradeId: upgrade.id,
        level: upgrade.level,
      })),
      transformation: snapshot.transformation,
      dailyKey: mode === "quick-drop" && this.isRecordableRun(snapshot) ? this.dailyKey : null,
      provenance: this.currentRunProvenance(),
    });
  }

  private collectBestiary(snapshot: CombatSnapshot): void {
    if (!this.isRecordableRun(snapshot)) {
      return;
    }
    for (const event of snapshot.events) {
      if (event.type !== "enemy-spawned" && event.type !== "enemy-defeated") {
        continue;
      }
      const entry = this.pendingBestiary.get(event.bestiaryKey) ?? { seen: 0, kills: 0 };
      if (event.type === "enemy-spawned") entry.seen += 1;
      else entry.kills += 1;
      this.pendingBestiary.set(event.bestiaryKey, entry);
    }
    // Flush once per wave rather than per kill: a busy wave produces hundreds
    // of events and localStorage writes are synchronous.
    if (snapshot.waveNumber !== this.lastFlushedWaveNumber) {
      // Reuses the once-per-wave edge. The wave the player has just *finished*
      // is the one before the number that has now appeared.
      if (this.isRecordableRun(snapshot)) playerFunnel().waveCleared(snapshot.waveNumber - 1);
      this.lastFlushedWaveNumber = snapshot.waveNumber;
      this.flushBestiary();
    }
  }

  private flushBestiary(): void {
    if (this.pendingBestiary.size === 0) {
      return;
    }
    this.saveStore.recordBestiary(Object.fromEntries(this.pendingBestiary));
    this.pendingBestiary.clear();
  }

  private shakeCamera(durationMilliseconds: number, intensity: number): void {
    const scaledIntensity = screenShakeIntensity(intensity, {
      enabled: this.settings.screenShakeEnabled,
      reducedMotion: this.settings.reducedMotionEnabled,
      intensityMultiplier: this.settings.screenShakeIntensity,
    });
    if (scaledIntensity > 0) {
      if (this.worldPresenter) this.worldPresenter.shake(durationMilliseconds, scaledIntensity);
      else this.cameras.main.shake(durationMilliseconds, scaledIntensity);
    }
  }


  private flashCamera(durationMilliseconds: number, red: number, green: number, blue: number): void {
    if (this.worldPresenter) this.worldPresenter.flash(durationMilliseconds, red, green, blue);
    else this.cameras.main.flash(durationMilliseconds, red, green, blue);
  }

  private showPickupBanner(type: PowerupType): void {
    this.pickupBanner?.destroy(true);
    const buff = this.lastSnapshot.activeBuffs.find((candidate) => candidate.type === type);
    const suffix = type === "medkit"
      ? `+${MEDKIT_HEAL_AMOUNT.toFixed(1)} HP`
      : buff ? `${Math.ceil(buff.durationSeconds)} SEC` : "ACTIVATED";
    const label = this.add.text(0, 0, `${powerupDisplayName(type)}  •  ${suffix}`, {
      color: "#e8e2d4",
      fontFamily: "Consolas, monospace",
      fontSize: "12px",
      backgroundColor: "#0b121cee",
      padding: { x: 14, y: 7 },
      stroke: "#081018",
      strokeThickness: 1,
    }).setOrigin(0.5);
    const accent = this.add.rectangle(-label.width / 2 - 3, 0, 4, label.height, powerupColor(type));
    this.pickupBanner = this.add.container(480, 55, [label, accent]).setDepth(2250).setScrollFactor(0);
    this.tweens.add({
      targets: this.pickupBanner,
      y: 68,
      alpha: { from: 0, to: 1 },
      duration: 140,
      hold: 1050,
      yoyo: true,
      onComplete: () => {
        this.pickupBanner?.destroy(true);
        this.pickupBanner = null;
      },
    });
  }



  private drawPatrolBladeSweep(
    position: { x: number; y: number },
    direction: { x: number; y: number },
    weaponId: WeaponId = "patrol-blade",
  ): void {
    const angle = Math.atan2(direction.y, direction.x);
    if (this.useMarineArt) {
      this.emitAuthoredEffect(1, position, 190, 0.82, 1.18, angle, "patrol-blade-effects-v1");
      return;
    }
    // The sweep is drawn at the weapon's real arc and reach rather than the
    // Patrol Blade's fixed 0.36 rad, so a Machete's clearing swing and a Combat
    // Knife's thrust are distinguishable even while they share a body sprite.
    const stats = WEAPON_CATALOG[weaponId];
    const halfArc = (stats.meleeArcRadians > 0 ? stats.meleeArcRadians : Math.PI * 0.72) / 2;
    const reach = stats.rangeMetres * PIXELS_PER_METRE;
    const x = position.x * PIXELS_PER_METRE;
    const y = position.y * PIXELS_PER_METRE;
    const sweep = this.add.graphics().setDepth(905);
    sweep.lineStyle(8, weaponColor(weaponId), 0.92).beginPath()
      .arc(x, y, reach, angle - halfArc, angle + halfArc)
      .strokePath();
    sweep.lineStyle(2, 0x68e4e8, 0.9).beginPath()
      .arc(x, y, reach * 0.87, angle - halfArc * 0.94, angle + halfArc * 0.94)
      .strokePath();
    this.tweens.add({
      targets: sweep,
      alpha: 0,
      duration: 180,
      ease: "Quad.easeOut",
      onComplete: () => sweep.destroy(),
    });
  }

  private drawChainArc(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const line = this.add.line(
      0,
      0,
      from.x * PIXELS_PER_METRE,
      from.y * PIXELS_PER_METRE,
      to.x * PIXELS_PER_METRE,
      to.y * PIXELS_PER_METRE,
      0x68e4e8,
      0.95,
    ).setOrigin(0).setLineWidth(3).setDepth(905);
    this.tweens.add({ targets: line, alpha: 0, duration: 130, onComplete: () => line.destroy() });
    this.emitAuthoredEffect(8, to, 150, 0.42, 0.8, 0, "batch-b-effects-v1");
  }

  private emitAuthoredEffect(
    frame: number,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
    rotation = 0,
    texture: "combat-effects-v1" | "batch-b-effects-v1" | "batch-c-effects-v1" | "batch-c-rewards-v1" | "powerup-identity-atlas-v1" | "brood-warden-effects-v1" | "rift-stalker-effects-v1" | "synapse-herald-effects-v1" | "assembly-prime-effects-v1" | "storm-regent-effects-v1" | "abomination-prime-biomass-v1" | "abomination-prime-effects-v1" | "ripper-effects-v1" | "razor-scuttler-effects-v1" | "elite-dash-puddle-effects-v1" | "quillback-effects-v1" | "spinewheel-effects-v1" | "tether-bloom-effects-v1" | "bastion-eater-effects-v1" | "bastion-eater-environment-v1" | "the-choir-effects-v1" | "foundry-sovereign-effects-v1" | "patrol-blade-effects-v1" | "bolt-carbine-effects-v1" | "injector-carbine-effects-v1" | "bulwark-rotary-effects-v1" | "grenade-tube-effects-v1" | "event-horizon-effects-v1" | "marauder-ar-effects-v1" | "aurum-hoarder-effects-v1" | "corrupted-marine-effects-v1" | "nest-effects-v1" | "storm-effects-v1" | "machine-scrap-skitterer-effects-v1" | "machine-arc-warden-effects-v1" | "machine-cyborg-reclaimer-effects-v1" | "machine-foundry-effects-v1" | "telegraph-small-v1" | "destructible-terrain-effects-v1" = "combat-effects-v1",
  ): void {
    if (!this.useMarineArt) {
      this.flashCircle(position, 8, 0x68e4e8, duration, targetScale);
      return;
    }
    this.effectPool.emitSprite({
      x: position.x * PIXELS_PER_METRE,
      y: position.y * PIXELS_PER_METRE,
      frame, duration, scale, targetScale, rotation, texture,
    });
  }

  private emitNestEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "nest-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.7), scale * 0.92, targetScale * 1.08, 0, "nest-effects-v1");
    });
  }

  private emitSkittererEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
    rotation = 0,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, rotation, "machine-scrap-skitterer-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, rotation, "machine-scrap-skitterer-effects-v1");
    });
  }

  private emitStormEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "storm-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "storm-effects-v1");
    });
  }

  private emitArcWardenEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "machine-arc-warden-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "machine-arc-warden-effects-v1");
    });
  }

  private emitReclaimerEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "machine-cyborg-reclaimer-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "machine-cyborg-reclaimer-effects-v1");
    });
  }

  private emitFoundryEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
    rotation = 0,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, rotation, "machine-foundry-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, rotation, "machine-foundry-effects-v1");
    });
  }

  private emitSynapseHeraldEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "synapse-herald-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "synapse-herald-effects-v1");
    });
  }

  private emitAssemblyPrimeEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "assembly-prime-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "assembly-prime-effects-v1");
    });
  }

  private emitStormRegentEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "storm-regent-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "storm-regent-effects-v1");
    });
  }

  private emitAbominationPrimeEffect(
    column: 0 | 1 | 2 | 3,
    position: { x: number; y: number },
    duration: number,
    scale: number,
    targetScale: number,
  ): void {
    this.emitAuthoredEffect(column, position, duration, scale, targetScale, 0, "abomination-prime-effects-v1");
    this.time.delayedCall(Math.round(duration * 0.48), () => {
      this.emitAuthoredEffect(column + 4, position, Math.round(duration * 0.68), scale * 0.9, targetScale * 1.04, 0, "abomination-prime-effects-v1");
    });
  }

  private flashCircle(
    position: { x: number; y: number },
    radiusPixels: number,
    color: number,
    duration: number,
    targetScale: number,
    outlineOnly = false,
  ): void {
    this.effectPool.emit({
      x: position.x * PIXELS_PER_METRE,
      y: position.y * PIXELS_PER_METRE,
      radius: radiusPixels,
      color,
      duration,
      targetScale,
      outlineOnly,
    });
  }

  private syncWeapons(
    weapons: readonly Readonly<EquippedWeapon>[],
    playerPosition: { x: number; y: number },
    firing: boolean,
  ): void {
    const liveIds = new Set(weapons.map((weapon) => weapon.instanceId));
    this.destroyMissing(this.weaponViews, liveIds);
    const slots = calculateWeaponRingLayout(weapons.length, this.lastAimAngle);

    weapons.forEach((weapon, index) => {
      let view = this.weaponViews.get(weapon.instanceId);
      if (!view) {
        const assetId = weaponAssetId(weapon.weaponId);
        const eventHorizonTextureReady = this.textures.exists("event-horizon-v1");
        const bodyTextureReady = this.textures.exists(assetId);
        view = this.textures.exists(arms[0])
          ? this.add.sprite(0,0,arms[0],evolutions[weapon.weaponId].frame).setDisplaySize(55,55)
          : this.textures.exists("ascendancy-foundry")
          ? this.add.sprite(0,0,"ascendancy-foundry",evolutions[weapon.weaponId].frame).setDisplaySize(50,50)
          : weapon.weaponId === "event-horizon" && this.useMarineArt && eventHorizonTextureReady
          ? this.add.sprite(0, 0, "event-horizon-v1", 1).setDisplaySize(72, 72)
            .setOrigin(GAME_ASSETS["event-horizon-v1"].pivot.x, GAME_ASSETS["event-horizon-v1"].pivot.y)
          : usesBladeBody(weapon.weaponId) && this.useMarineArt && bodyTextureReady
          ? this.add.sprite(0, 0, "patrol-blade-v1", 1).setDisplaySize(58, 58)
          : usesBladeBody(weapon.weaponId)
            ? this.add.triangle(0, 0, -18, -5, 18, 0, -18, 5, weaponColor(weapon.weaponId))
              .setOrigin(0.2, 0.5).setStrokeStyle(2, 0x4f2f20)
          : this.useMarineArt && isProductionWeaponSheet(weapon.weaponId) && bodyTextureReady
          ? this.add.sprite(0, 0, assetId, 1).setDisplaySize(66, 66)
            .setOrigin(GAME_ASSETS[assetId].pivot.x, GAME_ASSETS[assetId].pivot.y)
          : this.useMarineArt && bodyTextureReady
          ? this.add.image(0, 0, assetId)
            .setDisplaySize(GAME_ASSETS[assetId].logicalWidth, GAME_ASSETS[assetId].logicalHeight)
            .setOrigin(GAME_ASSETS[assetId].pivot.x, GAME_ASSETS[assetId].pivot.y)
          : this.add.rectangle(0, 0, 34, 8, 0xe9e3cf)
            .setOrigin(0.2, 0.5)
            .setStrokeStyle(2, 0x101720);
        view.setData("weaponBaseScaleX", view.scaleX);
        view.setData("weaponBaseScaleY", view.scaleY);
        this.weaponViews.set(weapon.instanceId, view);
      }

      const slot = slots[index]!;
      view.setPosition(
        (playerPosition.x + slot.x) * PIXELS_PER_METRE,
        (playerPosition.y + slot.y) * PIXELS_PER_METRE,
      );
      if(view instanceof Phaser.GameObjects.Sprite&&(view.texture.key==="ascendancy-foundry"||view.texture.key.startsWith("reforged-arms-"))){
        const spec=evolutions[weapon.weaponId];
        const frame=spec.frame+Number(weapon.stats.displayName===spec.name);
        if(view.frame.name!==String(frame))view.setFrame(frame);
        const t=this.settings.reducedMotionEnabled?0:Math.max(0,1-(this.time.now-(view.getData("firedAt")??-500))/170);
        if(this.textures.exists(arms[0])){
          const pose=t>.68?1:t>.37?2:t>0?3:0;
          const key=this.textures.exists(arms[pose])?arms[pose]:arms[0];
          if(view.texture.key!==key)view.setTexture(key,frame).setDisplaySize(55,55);
        }
        view.setData("flare",weaponColor(weapon.weaponId));
        const sweep=weapon.stats.attackPattern==="melee-sweep"?Math.sin(t*Math.PI)*.95:0;
        view.setRotation(this.lastAimAngle+.49+sweep);
        view.x-=Math.cos(this.lastAimAngle)*t*4;
        view.y-=Math.sin(this.lastAimAngle)*t*4;
      }else view.setRotation(this.lastAimAngle);
      view.setDepth(worldDepth(playerPosition.y) + slot.depthOffset * 2);
      if (view instanceof Phaser.GameObjects.Rectangle) {
        view.setFillStyle(firing ? 0xffffff : weaponColor(weapon.weaponId));
      } else if (view instanceof Phaser.GameObjects.Triangle) {
        view.setFillStyle(firing ? 0xffffff : weaponColor(weapon.weaponId));
      } else {
        const tier=this.lastSnapshot.weaponInventory.rack.find(r=>r.tile?.weaponId===weapon.weaponId)?.tile?.tier??1;
        if(tier>1&&tier<5)view.setTint(0xffffff,0xffffff,[0,0,0x88ffb5,0x85ccff,0xda92ff][tier]!,0xffffff);
        else view.clearTint();
      }
    });
  }

  private sparks: Phaser.GameObjects.Graphics[]=[];
  private burst(x:number,y:number,color:number,angle?:number,spread=1){
    if(this.settings.reducedMotionEnabled||this.settings.reducedFlashEnabled||this.performanceGovernor.snapshot().tier==="low")return;
    let g=this.sparks.find(v=>!v.visible);
    if(!g){
      if(this.sparks.length>=12)return;
      g=this.add.graphics();
      this.sparks.push(g);
      g.once("destroy",()=>{this.sparks=this.sparks.filter(v=>v!==g)});
    }
    g.clear().setVisible(true).setPosition(x,y).setAlpha(.86).setScale(.45).setDepth(85).setRotation(angle??0);
    if(angle!==undefined){
      g.fillStyle(color).fillTriangle(15,-5,39,0,15,5).fillStyle(0xfff5da).fillTriangle(12,-2,31,0,12,2);
      g.fillStyle(0xe4b26a).fillRect(-4,12,5,2);
    }else{
      for(let i=0;i<9;i++){
        const a=i*2.4,r=11+i*1.6,u=Math.cos(a),v=Math.sin(a);
        g.lineStyle(i%3+1,color).lineBetween(u*r,v*r,u*(r+6),v*(r+6));
      }
    }
    this.tweens.add({targets:g,scale:angle===undefined?1.5*spread:1,alpha:0,duration:angle===undefined?240:104,onComplete:()=>g.setVisible(false)});
  }

  private pulseWeapon(instanceId: number): void {
    const weapon = this.weaponViews.get(instanceId);
    if (!weapon) {
      return;
    }

    if(weapon instanceof Phaser.GameObjects.Sprite&&weapon.texture.key.startsWith("reforged-arms-"))
      this.burst(weapon.x,weapon.y,Number(weapon.getData("flare")),this.lastAimAngle);
    weapon.setData("firedAt",this.time.now);
    if(this.settings.reducedMotionEnabled||weapon instanceof Phaser.GameObjects.Sprite&&weapon.texture.key.startsWith("reforged-arms-"))return;
    const baseScaleX = Number(weapon.getData("weaponBaseScaleX")) || 1;
    const baseScaleY = Number(weapon.getData("weaponBaseScaleY")) || 1;
    weapon.setScale(baseScaleX * 1.08, baseScaleY * 1.18);
    this.tweens.add({
      targets: weapon,
      scaleX: baseScaleX,
      scaleY: baseScaleY,
      duration: 70,
      ease: "Quad.easeOut",
    });
  }

  private animatePatrolBlade(instanceId: number): void {
    const weapon = this.weaponViews.get(instanceId);
    if (!(weapon instanceof Phaser.GameObjects.Sprite) || weapon.texture.key !== "patrol-blade-v1") return;
    weapon.setFrame(2);
    this.time.delayedCall(90, () => {
      if (weapon.active) weapon.setFrame(3);
    });
    this.time.delayedCall(190, () => {
      if (weapon.active) weapon.setFrame(1);
    });
  }

  private animateProductionWeapon(instanceId: number, weaponId: WeaponId): void {
    if (!isProductionWeaponSheet(weaponId)) return;
    const weapon = this.weaponViews.get(instanceId);
    if (!(weapon instanceof Phaser.GameObjects.Sprite)) return;
    const expectedTexture = weaponId === "event-horizon" ? "event-horizon-v1" : weaponAssetId(weaponId);
    if (weapon.texture.key !== expectedTexture || !weapon.texture.has("1") || !weapon.texture.has("2") || !weapon.texture.has("3")) return;
    weapon.setFrame(2);
    const recoverDelay = weaponId === "grenade-tube" ? 150 : weaponId === "event-horizon" ? 170 : weaponId === "bolt-carbine" ? 110 : 55;
    const readyDelay = weaponId === "grenade-tube" ? 520 : weaponId === "event-horizon" ? 420 : weaponId === "bolt-carbine" ? 300 : 120;
    this.time.delayedCall(recoverDelay, () => {
      if (weapon.active) weapon.setFrame(3);
    });
    this.time.delayedCall(readyDelay, () => {
      if (weapon.active) weapon.setFrame(1);
    });
  }

  private syncEnemies(
    enemies: readonly EnemySnapshot[],
    playerPosition: { x: number; y: number },
  ): void {
    const liveIds = new Set(enemies.map((enemy) => enemy.id));
    this.mutationLayer?.clear();
    this.destroyMissing(this.enemyViews, liveIds);
    this.destroyMissing(this.enemyRimViews, liveIds);
    this.destroyMissing(this.eliteMarkerViews, liveIds);
    for (const id of this.spinewheelTrailTimes.keys()) {
      if (!liveIds.has(id)) this.spinewheelTrailTimes.delete(id);
    }
    for (const id of this.razorScuttlerTrailTimes.keys()) {
      if (!liveIds.has(id)) this.razorScuttlerTrailTimes.delete(id);
    }
    for (const id of this.aurumTrailTimes.keys()) {
      if (!liveIds.has(id)) this.aurumTrailTimes.delete(id);
    }
    for (const id of this.tetherBloomAccentTimes.keys()) {
      if (!liveIds.has(id)) this.tetherBloomAccentTimes.delete(id);
    }

    for (const enemy of enemies) {
      let view = this.enemyViews.get(enemy.id);
      if (!view) {
        view = this.createEnemyView(enemy);
        this.enemyViews.set(enemy.id, view);
      }

      view.setPosition(
        enemy.position.x * PIXELS_PER_METRE,
        enemy.position.y * PIXELS_PER_METRE,
      );
      view.setDepth(worldDepth(enemy.position.y));
      this.styleEnemyView(view, enemy);
      this.syncEliteMarker(enemy);
      if(enemy.broodIndex!==undefined && enemy.lockedAim && (enemy.mutationTimer??1)<=.8) {
        const layer=this.mutationLayer??=this.add.graphics().setDepth(1800);
        const role=enemy.broodIndex, dir=enemy.lockedAim;
        const enhanced=this.settings.attackWarnings==="enhanced";
        const radius=role===15 ? 2.3*PIXELS_PER_METRE : enemy.radiusMetres*PIXELS_PER_METRE+6;
        layer.lineStyle(enhanced?2.5:1.5,role===12?0x84dfff:0xffae54,.9).strokeCircle(view.x,view.y,radius);
        if(role===10){
          const range=(enemy.lockedRange??0)*PIXELS_PER_METRE;
          layer.strokeCircle(view.x+dir.x*range,view.y+dir.y*range,1.4*PIXELS_PER_METRE);
        }else if([0,1,2,3,4,6,11,13,14].includes(role)){
          const length=role===14?480:role===3?195:110;
          const count=role===2?3:role===11?2:1;
          for(let i=0;i<count;i++){
            const a=Math.atan2(dir.y,dir.x)+(i-(count-1)/2)*.26;
            layer.lineStyle(enhanced?2:1,this.threatTint,.82).lineBetween(view.x,view.y,view.x+Math.cos(a)*length,view.y+Math.sin(a)*length);
          }
        }
      }
      if(enemy.mutation){
        const layer=this.mutationLayer??=this.add.graphics().setDepth(1800);
        const warn=(enemy.mutationTimer??2)<.75;
        const tint=enemy.mutation==="shield"?0x6be6ff:enemy.mutation==="mender"||enemy.mutation==="leech"?0x71ff86:enemy.mutation==="venom"?0xd4fa53:0xff9860;
        const radius=enemy.radiusMetres*PIXELS_PER_METRE+4;
        layer.lineStyle(warn?3:1,warn?0xffffff:tint,warn?.85:.6).strokeCircle(view.x,view.y,radius);
        if(warn && this.settings.attackWarnings==="enhanced" && ["sniper","venom","barrage"].includes(enemy.mutation)){
          const aim=Math.atan2(playerPosition.y-enemy.position.y,playerPosition.x-enemy.position.x);
          const fan=enemy.mutation==="barrage"?(enemy.health<enemy.maxHealth*.45?3:2):0;
          for(let i=-fan;i<=fan;i++){
            const angle=aim+i*.23;
            layer.lineStyle(1.5,tint,.54).lineBetween(view.x,view.y,view.x+Math.cos(angle)*160,view.y+Math.sin(angle)*160);
          }
        }
        if(warn)layer.lineStyle(2,tint,.8).strokeCircle(view.x,view.y,radius+12*(enemy.mutationTimer??0));
      }
      if (view instanceof Phaser.GameObjects.Sprite) {
        const role=enemy.broodIndex;
        const clip=role===undefined?contactByType.get(enemy.type)!:contacts[38+role]!;
        const full=this.textures.exists(cast(clip));
        if(!enemy.eliteKind&&(full||this.textures.exists("ascendancy-contacts"))){
          const windup=enemy.majorAttackWindup||(enemy.mutationTimer??2)<.8;
          const now=this.time.now;
          if(windup&&!view.getData("charging")&&now>=this.nextWarning){
            this.nextWarning=now+125;
            this.synth.play({id:"windup-"+clip.id,frequencyHz:role===14?860:125+clip.index*5,
              endFrequencyHz:role===3?48:role===14?1720:550+clip.index*8,
              durationSeconds:role===14?.68:.34,volume:.069,oscillator:role===3?"sawtooth":"triangle"});
          }
          view.setData("charging",windup);
          if(windup)view.setData("release",now);
          const since=now-(view.getData("release")??-1000);
          const dx=view.x-(view.getData("previousX")??view.x);
          const dy=view.y-(view.getData("previousY")??view.y);
          view.setData("previousX",view.x).setData("previousY",view.y);
          const moving=dx*dx+dy*dy>.001;
          const mode=windup?2:since<245?3:since<460?4:enemy.recentDamageRemainingSeconds>2.12?5:moving?1:0;
          if(enemy.rank==="boss"||enemy.rank==="mini-boss"){
            const phase=enemy.health<enemy.maxHealth*.35?2:enemy.health<enemy.maxHealth*.68?1:0;
            const color=[0x65efcd,0xffb549,0xff6559][phase]!;
            if(phase&&view.getData("siegePhase")!==phase)this.burst(view.x,view.y,color,undefined,2);
            view.setData("siegePhase",phase);
            const layer=this.mutationLayer??=this.add.graphics().setDepth(1800);
            const count=3+clip.index%5,r=enemy.radiusMetres*PIXELS_PER_METRE*1.24;
            for(let j=0;j<count;j++){
              const a=Math.PI*2*j/count+(this.settings.reducedMotionEnabled?0:now*(phase+1)*.00032);
              const x=view.x+Math.cos(a)*r,y=view.y+Math.sin(a)*r;
              layer.lineStyle(2+phase,color,.8).lineBetween(x,y,x+Math.cos(a)*5,y+Math.sin(a)*5);
            }
          }
          const pose=clip.clips[mode]!;
          const tick=this.settings.reducedMotionEnabled?0:Math.floor((mode===3?since:mode===4?since-245:now+enemy.id*71)/
            (mode===3||mode===4?220/pose.length:enemy.health<enemy.maxHealth*.4?60:86));
          const frame=full?pose.offset+tick%pose.length:clip.index*8+(windup?4+tick%2:tick%4);
          const dir=enemy.lockedAim??(moving&&mode===1?{x:dx,y:dy}:{x:playerPosition.x-enemy.position.x,y:playerPosition.y-enemy.position.y});
          const size=enemy.radiusMetres*PIXELS_PER_METRE*3;
          view.setTexture(full?cast(clip):"ascendancy-contacts",frame).setOrigin(.5).setDisplaySize(size,size)
            .setAlpha((role===1||role===13)&&windup?.32:enemy.riftStalkerPhase==="warp"?.12:enemy.riftStalkerPhase==="cloak"?.38:1)
            .setRotation(Math.atan2(dir.y,dir.x)-Math.PI/2);
        }else if(enemy.broodIndex!==undefined && this.textures.exists("vanguard-brood")){
          const role=enemy.broodIndex;
          const frame=role*4+Math.floor(this.time.now/(this.settings.reducedMotionEnabled?240:96)+enemy.id)%4;
          const size=role===3||role===5||role===8||role===10?53:42;
          const dir=enemy.lockedAim??{x:playerPosition.x-enemy.position.x,y:playerPosition.y-enemy.position.y};
          view.setTexture("vanguard-brood",frame).setOrigin(.5).setDisplaySize(size,size)
            .setAlpha((role===1||role===13)&&(enemy.mutationTimer??1)<.8?.32:1)
            .setRotation(Math.atan2(dir.y,dir.x)-Math.PI/2);
        }else if ((enemy.rank==="boss" || enemy.rank==="mini-boss" || enemy.rank==="standard" && enemy.mutation==="spines") &&
          enemy.mutation && this.textures.exists("vanguard-contacts")) {
          const row = enemy.mutation==="venom"?1:enemy.mutation==="barrage"?2:3;
          const frame = Math.floor(this.time.now/(this.settings.reducedMotionEnabled ? 250 : 92))%8;
          const size = enemy.radiusMetres * PIXELS_PER_METRE * 3;
          view.setTexture("vanguard-contacts", row*8+frame).setOrigin(.5).setDisplaySize(size,size)
            .setRotation(Math.atan2(playerPosition.y-enemy.position.y,playerPosition.x-enemy.position.x)-Math.PI/2);
        } else this.updateEnemySprite(view, enemy, playerPosition);
        const row=this.expeditionContext?.encounter.exodus?.row??-1;
        if(row>=0&&(row===5?enemy.type==="nest-weaver"&&enemy.rank==="mini-boss":enemy.rank==="elite")){
          const size=enemy.radiusMetres*PIXELS_PER_METRE*3.45;
          const frame=this.settings.reducedMotionEnabled?0:Math.floor(this.time.now/90)%8;
          view.setTexture("exodus-guardians",row*8+frame).setOrigin(.5).setDisplaySize(size,size)
            .setRotation(Math.atan2(playerPosition.y-enemy.position.y,playerPosition.x-enemy.position.x)-Math.PI/2);
        }
        this.syncEnemyRim(enemy.id, view);
      }
    }
  }

  /** Segmented brackets keep elite rank readable without depending on hue. */
  private syncEliteMarker(enemy: EnemySnapshot): void {
    if (enemy.rank !== "elite") return;
    let marker = this.eliteMarkerViews.get(enemy.id);
    if (!marker) {
      marker = this.add.graphics();
      this.eliteMarkerViews.set(enemy.id, marker);
    }
    const radius = enemy.radiusMetres * PIXELS_PER_METRE + 11;
    marker.clear().setPosition(
      enemy.position.x * PIXELS_PER_METRE,
      enemy.position.y * PIXELS_PER_METRE,
    ).setDepth(worldDepth(enemy.position.y) - 0.2);
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      marker.lineStyle(7, 0x081018, 0.88).beginPath()
        .arc(0, 0, radius, angle - 0.34, angle + 0.34)
        .strokePath();
      marker.lineStyle(3, 0xffe47a, 0.95).beginPath()
        .arc(0, 0, radius, angle - 0.34, angle + 0.34)
        .strokePath();
    }
  }

  private syncEnemyRim(enemyId: number, view: Phaser.GameObjects.Sprite): void {
    if (!this.readabilityRims) return;
    let rim = this.enemyRimViews.get(enemyId);
    if (!rim) {
      rim = this.add.sprite(0, 0, view.texture.key, view.frame.name).setTint(0x151a22);
      this.enemyRimViews.set(enemyId, rim);
    }
    if (rim.texture !== view.texture || rim.frame !== view.frame) {
      rim.setTexture(view.texture.key, view.frame.name);
    }
    rim.setPosition(view.x, view.y)
      .setOrigin(view.originX, view.originY)
      .setRotation(view.rotation)
      .setScale(view.scaleX * 1.065, view.scaleY * 1.065)
      .setAlpha(Math.min(0.9, view.alpha))
      .setDepth(view.depth - 0.1)
      .setVisible(view.visible);
  }

  private createEnemyView(enemy: EnemySnapshot): EnemyView {
    if (this.useMarineArt && enemy.type === "swarm-scuttler") {
      return createManifestSprite(this, "swarm-scuttler-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "razorlord") {
      return createManifestSprite(this, "razorlord-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "blightspitter") {
      return createManifestSprite(this, "blightspitter-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "quillback-matriarch") {
      return createManifestSprite(this, "quillback-matriarch-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "carapace-scuttler") {
      return createManifestSprite(this, "carapace-scuttler-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "ironhide-abomination") {
      return createManifestSprite(this, "ironhide-abomination-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "splitcaller-weaver") {
      return createManifestSprite(this, "splitcaller-weaver-v1");
    }
    if (this.useMarineArt && enemy.eliteKind === "voltaic-warden") {
      return createManifestSprite(this, "voltaic-warden-v1");
    }
    switch (enemy.type) {
      case "infected-survivor":
        if (this.useMarineArt) {
          return createManifestSprite(this, "corrupted-survivor-v1");
        }
        return this.add.ellipse(0, 0, 24, 34, 0x7b2937).setStrokeStyle(3, 0x6de2df);
      case "corrupted-marine":
        if (this.useMarineArt) {
          return createManifestSprite(this, "corrupted-marine-v1");
        }
        return this.add.rectangle(0, 0, 28, 38, 0x552b37).setStrokeStyle(3, 0xff9a72);
      case "abomination":
        if (this.useMarineArt) {
          return createManifestSprite(this, "abomination-v1");
        }
        return this.add.ellipse(0, 0, 46, 54, 0x62353b).setStrokeStyle(4, 0xff9a72);
      case "nest-weaver":
        if (this.useMarineArt) {
          return createManifestSprite(this, "nest-weaver-v1");
        }
        return this.add.triangle(0, 0, -25, -21, 30, 0, -25, 21, 0x5f3c78)
          .setStrokeStyle(4, 0x7fe7d9);
      case "nest-pod":
        if (this.useMarineArt) {
          return createManifestSprite(this, "nest-pod-v1");
        }
        return this.add.ellipse(0, 0, 38, 46, 0x4c785f).setStrokeStyle(4, 0x9ff0b8);
      case "nest-hatchling":
        if (this.useMarineArt) {
          return createManifestSprite(this, "swarm-scuttler-v1");
        }
        return this.add.triangle(0, 0, 18, 0, -12, -9, -12, 9, 0x6e54a3)
          .setStrokeStyle(2, 0x7fe7d9);
      case "storm-savant":
        if (this.useMarineArt) {
          return createManifestSprite(this, "storm-savant-v1");
        }
        return this.add.triangle(0, 0, -23, -20, 28, 0, -23, 20, 0x34536f)
          .setStrokeStyle(4, 0x8de7ff);
      case "storm-node":
        if (this.useMarineArt) {
          return createManifestSprite(this, "storm-node-v1");
        }
        return this.add.circle(0, 0, 14, 0x263b51).setStrokeStyle(4, 0xffe47a);
      case "scrap-skitterer":
        if (this.useMarineArt) {
          return createManifestSprite(this, "machine-scrap-skitterer-v1");
        }
        return this.add.triangle(0, 0, 20, 0, -14, -11, -14, 11, 0x59636b)
          .setStrokeStyle(3, 0xffd36b);
      case "arc-warden":
        if (this.useMarineArt) {
          return createManifestSprite(this, "machine-arc-warden-v1");
        }
        return this.add.rectangle(0, 0, 30, 42, 0x344754)
          .setStrokeStyle(4, 0x8de7ff);
      case "cyborg-reclaimer":
        if (this.useMarineArt) {
          return createManifestSprite(this, "machine-cyborg-reclaimer-v1");
        }
        return this.add.ellipse(0, 0, 40, 48, 0x42505a)
          .setStrokeStyle(5, 0x8ff0ae);
      case "foundry-fabricator":
        if (this.useMarineArt) return createManifestSprite(this, "machine-foundry-fabricator-v1");
        return this.add.rectangle(0, 0, 46, 50, 0x3f4650)
          .setStrokeStyle(5, 0xffb85c);
      case "foundry-pad":
        if (this.useMarineArt) return createManifestSprite(this, "machine-foundry-pad-v1");
        return this.add.ellipse(0, 0, 44, 28, 0x4a3828)
          .setStrokeStyle(5, 0xffd36b);
      case "foundry-drone":
        if (this.useMarineArt) return createManifestSprite(this, "machine-foundry-drone-v1");
        return this.add.triangle(0, 0, 18, 0, -13, -10, -13, 10, 0x68727c)
          .setStrokeStyle(3, 0xffb85c);
      case "foundry-turret":
        if (this.useMarineArt) return createManifestSprite(this, "machine-foundry-turret-v1");
        return this.add.rectangle(0, 0, 30, 30, 0x4b5661)
          .setStrokeStyle(4, 0x8de7ff);
      case "blast-mite":
        if (this.useMarineArt) {
          return createManifestSprite(this, "blast-mite-v1");
        }
        return this.add.circle(0, 0, 11, 0xff8a3d).setStrokeStyle(3, 0x7a2f12);
      case "warp-flanker":
        if (this.useMarineArt) {
          return createManifestSprite(this, "warp-flanker-v1");
        }
        return this.add.triangle(0, 0, 0, -15, 13, 12, -13, 12, 0xd65cff)
          .setStrokeStyle(3, 0x4d1a66);
      case "ripper":
        if (this.useMarineArt) {
          return createManifestSprite(this, "ripper-v1");
        }
        return this.add.triangle(0, 0, -28, -18, 30, 0, -28, 18, 0xc9475f)
          .setStrokeStyle(4, 0xffc27a);
      case "razor-scuttler":
        if (this.useMarineArt) {
          return createManifestSprite(this, "razor-scuttler-v1");
        }
        return this.add.triangle(0, 0, 24, 0, -16, -11, -16, 11, 0xd93652)
          .setStrokeStyle(3, 0xffd5aa);
      case "quillback":
        if (this.useMarineArt) {
          return createManifestSprite(this, "quillback-v1");
        }
        return this.add.triangle(0, 0, -24, -20, 30, 0, -24, 20, 0x6d3645)
          .setStrokeStyle(5, 0xffc45e);
      case "spinewheel":
        if (this.useMarineArt) {
          return createManifestSprite(this, "spinewheel-v1");
        }
        return this.add.triangle(0, 0, 0, -23, 21, 17, -21, 17, 0x8f4a4e)
          .setStrokeStyle(5, 0xffa14f);
      case "tether-bloom":
        if (this.useMarineArt) {
          return createManifestSprite(this, "tether-bloom-v1");
        }
        return this.add.ellipse(0, 0, 46, 56, 0x536c38)
          .setStrokeStyle(5, 0xc4e66a);
      case "aurum-hoarder":
        if (this.useMarineArt) {
          return createManifestSprite(this, "aurum-hoarder-v1");
        }
        return this.add.ellipse(0, 0, 58, 44, 0xb7862f)
          .setStrokeStyle(5, 0x68e4e8);
      case "bastion-eater":
        if (this.useMarineArt) {
          return createManifestSprite(this, "bastion-eater-v1");
        }
        return this.add.ellipse(0, 0, 132, 104, 0x273153).setStrokeStyle(7, 0xc99248);
      case "the-choir":
        if (this.useMarineArt) return createManifestSprite(this, "the-choir-v1");
        return this.add.ellipse(0, 0, 48, 48, 0x422856).setStrokeStyle(6, 0xe788ff);
      case "foundry-sovereign":
        if (this.useMarineArt) return createManifestSprite(this, "foundry-sovereign-v1");
        return this.add.rectangle(0, 0, 108, 92, 0x263b48).setStrokeStyle(7, 0xffb84d);
      case "egg-cluster":
        if (this.useMarineArt) {
          return createManifestSprite(this, "egg-cluster-v1");
        }
        return this.add.ellipse(0, 0, 42, 52, 0xb7d84a).setStrokeStyle(3, 0x4b6327);
      case "brain-blob":
        if (this.useMarineArt) {
          return createManifestSprite(this, "brain-blob-v1");
        }
        return this.add.circle(0, 0, 18, 0xc06cdb).setStrokeStyle(3, 0x55236b);
      case "slime-spitter":
        if (this.useMarineArt) {
          return createManifestSprite(this, "slime-spitter-v1");
        }
        return this.add.ellipse(0, 0, 44, 34, 0x7cab38).setStrokeStyle(3, 0xd9f36a);
      case "siege-crusher":
        if (this.useMarineArt) {
          return createManifestSprite(this, "siege-crusher-v1");
        }
        return this.add.rectangle(0, 0, 82, 62, 0x8b4937).setStrokeStyle(5, 0xffb15c);
      case "brood-warden":
        if (this.useMarineArt) {
          return createManifestSprite(this, "brood-warden-v1");
        }
        return this.add.ellipse(0, 0, 76, 58, 0x68408b).setStrokeStyle(5, 0xb9f35b);
      case "rift-stalker":
        if (this.useMarineArt) {
          return createManifestSprite(this, "rift-stalker-v1");
        }
        return this.add.ellipse(0, 0, 66, 50, 0x2c2f3d).setStrokeStyle(5, 0x9a6cff);
      case "synapse-herald":
        if (this.useMarineArt) {
          return createManifestSprite(this, "synapse-herald-v1");
        }
        return this.add.ellipse(0, 0, 74, 58, 0x49345f).setStrokeStyle(6, 0xe5a4ff);
      case "assembly-prime":
        if (this.useMarineArt) return createManifestSprite(this, "assembly-prime-v1");
        return this.add.rectangle(0, 0, 82, 68, 0x35485f).setStrokeStyle(6, 0xffb84d);
      case "storm-regent":
        if (this.useMarineArt) return createManifestSprite(this, "storm-regent-v1");
        return this.add.ellipse(0, 0, 80, 66, 0x263b54).setStrokeStyle(6, 0x8de7ff);
      case "abomination-prime":
        if (this.useMarineArt) return createManifestSprite(this, "abomination-prime-v1");
        return this.add.ellipse(0, 0, 92, 76, 0x4d2731).setStrokeStyle(7, 0xff8a62);
      default:
        if (this.useMarineArt) {
          return createManifestSprite(this, "scuttler-v1");
        }
        return this.add.triangle(0, 0, 0, -17, 15, 13, -15, 13, 0xff6654)
          .setStrokeStyle(3, 0x6f1d24);
    }
  }

  private syncEnemyStatusOverlays(enemies: readonly EnemySnapshot[]): void {
    const activeKeys = new Set<string>();
    if (!this.useMarineArt) {
      this.destroyMissing(this.enemyStatusViews, activeKeys);
      return;
    }

    for (const enemy of enemies) {
      if (!enemy.statuses.length) continue;
      enemy.statuses.forEach((status, layer) => {
        const key = `${enemy.id}:${status}`;
        activeKeys.add(key);
        let overlay = this.enemyStatusViews.get(key);
        if (!overlay) {
          overlay = createManifestSprite(this, "status-overlays-v1").setAlpha(0.94);
          this.enemyStatusViews.set(key, overlay);
        }
        overlay
          .setFrame(statusOverlayFrame(status, this.time.now))
          .setPosition(enemy.position.x * PIXELS_PER_METRE, enemy.position.y * PIXELS_PER_METRE)
          .setDepth(worldDepth(enemy.position.y) + 0.4 + layer * 0.02)
          .setScale(Math.min(3.4, Math.max(0.88, enemy.radiusMetres * 1.8)));
      });
    }
    this.destroyMissing(this.enemyStatusViews, activeKeys);
  }

  private styleEnemyView(view: EnemyView, enemy: EnemySnapshot): void {
    if (view instanceof Phaser.GameObjects.Sprite) {
      const batchJScale = view.texture.key === "abomination-prime-v1" ? 0.72
        : view.texture.key === "synapse-herald-v1" || view.texture.key === "assembly-prime-v1" || view.texture.key === "storm-regent-v1" ? 0.62
        : view.texture.key === "quillback-matriarch-v1" ? 0.9
        : view.texture.key === "blightspitter-v1" ? 1.05
          : view.texture.key === "razorlord-v1" ? 1 : null;
      const eliteScale = enemy.eliteKind === "quillback-matriarch" ? 1.35 : enemy.eliteKind ? 1.18 : 1;
      const authoredMiniBossScale = enemy.miniBossKind
        ? miniBossSpriteScale(enemy.miniBossKind)
        : null;
      // Sprite scale is authored independently of the collision radius, so a
      // simulation-side size multiplier has to be applied here too or a
      // wave-scaled mini-boss would hit from outside its own silhouette.
      const baseScale = batchJScale ?? authoredMiniBossScale ?? (enemy.type === "infected-survivor" ? 0.86 : enemy.type === "corrupted-marine" ? 0.88 : enemy.type === "abomination" ? 0.82 : enemy.type === "nest-weaver" ? 0.48 : enemy.type === "nest-pod" ? view.texture.key === "nest-pod-v1" ? 0.52 : 0.72 : enemy.type === "nest-hatchling" ? 0.62 : enemy.type === "aurum-hoarder" ? 0.9 : enemy.type === "swarm-scuttler" ? 0.72 : eliteScale);
      view.setScale(manifestSourceScale(view.texture.key) * baseScale * (enemy.radiusScale ?? 1));
      view.setAlpha(enemy.type === "rift-stalker"
        ? enemy.riftStalkerPhase === "warp" ? 0.12 : enemy.riftStalkerPhase === "cloak" ? 0.38 : 1
        : enemy.type === "warp-flanker" && enemy.warpPhase === "warp-windup" ? 0.72 : 1);
      const status = enemy.statuses[0];
      if (enemy.type === "blast-mite" && enemy.mitePhase === "armed" && Math.floor(this.time.now / 80) % 2 === 0) {
        view.setTint(0xffffff);
      } else if (status) view.setTint(statusColor(status));
      else if (enemy.eliteKind === "razorlord" && view.texture.key !== "razorlord-v1") view.setTint(0xd696ff);
      else if (enemy.eliteKind === "blightspitter" && view.texture.key !== "blightspitter-v1") view.setTint(0xb9f35b);
      else if (enemy.eliteKind === "quillback-matriarch" && view.texture.key !== "quillback-matriarch-v1") view.setTint(0xff9a72);
      else if (enemy.eliteKind === "ironhide-abomination" && view.texture.key !== "ironhide-abomination-v1") view.setTint(0xd98252);
      else if (enemy.eliteKind === "splitcaller-weaver" && view.texture.key !== "splitcaller-weaver-v1") view.setTint(0xb97aff);
      else if (enemy.eliteKind === "voltaic-warden" && view.texture.key !== "voltaic-warden-v1") view.setTint(0x66e7ff);
      else if (enemy.type === "nest-pod" && view.texture.key !== "nest-pod-v1") view.setTint(0x83d9aa);
      else if (enemy.type === "nest-hatchling") view.setTint(0xa889dc);
      else if (enemy.type === "swarm-scuttler" && view.texture.key !== "swarm-scuttler-v1") view.setTint(0xffd36b);
      else view.clearTint();
      return;
    }

    if (enemy.type === "blast-mite" && view instanceof Phaser.GameObjects.Arc) {
      const armed = enemy.mitePhase === "armed";
      view.setFillStyle(armed && Math.floor(this.time.now / 80) % 2 === 0 ? 0xffffff : 0xff8a3d);
      view.setScale(armed ? 1.25 : 1);
      view.setAlpha(1);
      return;
    }

    if (enemy.type === "warp-flanker") {
      view.setAlpha(enemy.warpPhase === "warp-windup" ? 0.3
        : enemy.warpPhase === "materialize" ? 0.65 : 1);
      view.setScale(1);
      return;
    }
    if (enemy.type === "storm-savant" && view instanceof Phaser.GameObjects.Triangle) {
      const phase = enemy.stormPhase ?? "idle";
      const colors = {
        idle: 0x34536f,
        tell: 0x477ca1,
        discharge: 0xeafcff,
        "overload-recovery": 0x50545f,
      } as const;
      view.setFillStyle(colors[phase])
        .setStrokeStyle(4, phase === "tell" ? 0xffe47a : phase === "discharge" ? 0xffffff : 0x8de7ff)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(phase === "tell" ? 1.12 : phase === "overload-recovery" ? 0.88 : 1)
        .setAlpha(phase === "overload-recovery" ? 0.75 : 1);
      return;
    }
    if (enemy.type === "storm-node" && view instanceof Phaser.GameObjects.Arc) {
      const pulse = 1 + Math.sin(this.time.now / 90) * 0.09;
      view.setScale(pulse).setAlpha(0.9);
      return;
    }
    if (enemy.type === "scrap-skitterer" && view instanceof Phaser.GameObjects.Triangle) {
      const phase = enemy.scrapSkittererPhase ?? "approach";
      const colors = {
        approach: 0x59636b,
        "rush-windup": 0xc4973e,
        rush: 0xe9d36a,
        brake: 0x434950,
      } as const;
      const direction = phase === "approach"
        ? enemy.facingDirection
        : enemy.scrapSkittererDirection ?? enemy.facingDirection;
      view.setFillStyle(colors[phase])
        .setStrokeStyle(3, phase === "rush-windup" ? 0xffffff : 0xffd36b)
        .setRotation(Math.atan2(direction.y, direction.x))
        .setScale(phase === "rush-windup" ? 1.16 : phase === "brake" ? 0.86 : 1)
        .setAlpha(phase === "brake" ? 0.72 : 1);
      return;
    }
    if (enemy.type === "arc-warden" && view instanceof Phaser.GameObjects.Rectangle) {
      const phase = enemy.arcWardenPhase ?? "reposition";
      const colors = {
        reposition: 0x344754,
        charge: 0x3e7180,
        discharge: 0xeafcff,
        recovery: 0x4a5058,
      } as const;
      view.setFillStyle(colors[phase])
        .setStrokeStyle(4, phase === "charge" ? 0xffe47a : phase === "discharge" ? 0xffffff : 0x8de7ff)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x) + Math.PI / 2)
        .setScale(phase === "charge" ? 1.1 : phase === "recovery" ? 0.9 : 1)
        .setAlpha(phase === "recovery" ? 0.72 : 1);
      return;
    }
    if (enemy.type === "cyborg-reclaimer" && view instanceof Phaser.GameObjects.Ellipse) {
      const phase = enemy.reclaimerPhase ?? "seeking";
      const colors = { seeking: 0x42505a, channel: 0x3f775c, recovery: 0x55505b } as const;
      view.setFillStyle(colors[phase])
        .setStrokeStyle(5, phase === "channel" ? 0xffe47a : phase === "recovery" ? 0xc18fb4 : 0x8ff0ae)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x) + Math.PI / 2)
        .setScale(phase === "channel" ? 1.08 : phase === "recovery" ? 0.9 : 1)
        .setAlpha(phase === "recovery" ? 0.75 : 1);
      return;
    }
    if (enemy.type === "foundry-fabricator" && view instanceof Phaser.GameObjects.Rectangle) {
      const phase = enemy.foundryPhase ?? "positioning";
      view.setFillStyle(phase === "channel" ? 0x6e512e : phase === "recovery" ? 0x4b4650 : 0x3f4650)
        .setStrokeStyle(5, phase === "channel" ? 0xffe47a : phase === "recovery" ? 0xa98da7 : 0xffb85c)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x) + Math.PI / 2)
        .setScale(phase === "channel" ? 1.08 : phase === "recovery" ? 0.92 : 1)
        .setAlpha(phase === "recovery" ? 0.76 : 1);
      return;
    }
    if (enemy.type === "foundry-pad" && view instanceof Phaser.GameObjects.Ellipse) {
      const pulse = 1 + Math.sin(this.time.now / 90) * 0.08;
      view.setFillStyle(0x5b4328)
        .setStrokeStyle(4, Math.floor(this.time.now / 160) % 2 === 0 ? 0xffe47a : 0xff9f43)
        .setScale(pulse)
        .setAlpha(0.94);
      return;
    }
    if (enemy.type === "foundry-drone" && view instanceof Phaser.GameObjects.Triangle) {
      view.setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setAlpha(0.9 + Math.sin(this.time.now / 75) * 0.1);
      return;
    }
    if (enemy.type === "foundry-turret" && view instanceof Phaser.GameObjects.Rectangle) {
      const phase = enemy.foundryTurretPhase ?? "tracking";
      view.setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x) + Math.PI / 4)
        .setFillStyle(phase === "warning" ? 0x665d42 : phase === "recovery" ? 0x444a51 : 0x4b5661)
        .setStrokeStyle(4, phase === "warning" ? 0xffe47a : phase === "recovery" ? 0x8a93a0 : 0x8de7ff)
        .setScale(phase === "warning" ? 1.08 : phase === "recovery" ? 0.92 : 1 + Math.sin(this.time.now / 120) * 0.04);
      return;
    }
    if (enemy.type === "ripper" && view instanceof Phaser.GameObjects.Triangle) {
      const phaseColors = {
        pursuit: 0xc9475f,
        windup: 0xffc45e,
        sweep: 0xff5a42,
        recovery: 0x6f5260,
      } as const;
      view.setFillStyle(phaseColors[enemy.ripperPhase ?? "pursuit"])
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(enemy.ripperPhase === "windup" ? 1.12 : enemy.ripperPhase === "recovery" ? 0.9 : 1);
      return;
    }
    if (enemy.type === "razor-scuttler" && view instanceof Phaser.GameObjects.Triangle) {
      const phase = enemy.razorScuttlerPhase ?? "pursuit";
      const colors = { pursuit: 0xd93652, windup: 0xffd36b, dash: 0xff4b31, recovery: 0x59606d } as const;
      const direction = phase === "pursuit"
        ? enemy.facingDirection
        : enemy.razorScuttlerDirection ?? enemy.facingDirection;
      view.setFillStyle(colors[phase])
        .setRotation(Math.atan2(direction.y, direction.x))
        .setScale((phase === "windup" ? 1.18 : phase === "recovery" ? 0.82 : 1) * (enemy.eliteKind ? 1.18 : 1))
        .setAlpha(phase === "recovery" ? 0.78 : 1);
      return;
    }
    if (enemy.type === "quillback" && view instanceof Phaser.GameObjects.Triangle) {
      const phaseColors = { positioning: 0x6d3645, windup: 0xff9a52, launch: 0xff6b3d, recover: 0x514552 } as const;
      const direction = enemy.quillbackDirection ?? enemy.facingDirection;
      view.setFillStyle(phaseColors[enemy.quillbackPhase ?? "positioning"])
        .setRotation(Math.atan2(direction.y, direction.x))
        .setScale((enemy.quillbackPhase === "windup" ? 1.18 : enemy.quillbackPhase === "recover" ? 0.92 : 1)
          * (enemy.eliteKind === "quillback-matriarch" ? 1.35 : 1));
      return;
    }
    if (enemy.type === "spinewheel" && view instanceof Phaser.GameObjects.Triangle) {
      const phase = enemy.spinewheelPhase ?? "positioning";
      const phaseColors = {
        positioning: 0x8f4a4e,
        windup: 0xffc45e,
        rolling: 0xff6b3d,
        recovery: 0x526876,
      } as const;
      const direction = enemy.spinewheelDirection ?? enemy.facingDirection;
      const rollingRotation = this.time.now / 75;
      view.setFillStyle(phaseColors[phase])
        .setStrokeStyle(5, phase === "recovery" ? 0x68e4e8 : 0xffa14f)
        .setRotation(phase === "rolling" ? rollingRotation : Math.atan2(direction.y, direction.x) + Math.PI / 2)
        .setScale(phase === "windup" ? 1.16 : phase === "recovery" ? 0.86 : 1)
        .setAlpha(phase === "recovery" ? 0.82 : 1);
      return;
    }
    if (enemy.type === "tether-bloom" && view instanceof Phaser.GameObjects.Ellipse) {
      const phase = enemy.tetherBloomPhase ?? "idle";
      const phaseColors = {
        idle: 0x536c38,
        windup: 0xa6c94a,
        tethering: 0x7f4ca5,
        recovery: 0x465052,
      } as const;
      view.setFillStyle(phaseColors[phase])
        .setStrokeStyle(5, phase === "tethering" ? 0xd696ff : phase === "windup" ? 0xe7f58a : 0x91ad55)
        .setScale(phase === "windup" ? 1.12 : phase === "recovery" ? 0.86 : 1)
        .setAlpha(phase === "recovery" ? 0.72 : 1);
      return;
    }
    if (enemy.type === "aurum-hoarder" && view instanceof Phaser.GameObjects.Ellipse) {
      const fleeing = enemy.aurumPhase === "flee";
      const pulse = 1 + Math.sin(this.time.now / (fleeing ? 70 : 130)) * (fleeing ? 0.1 : 0.04);
      view.setFillStyle(fleeing ? 0xe1a63a : 0xb7862f)
        .setStrokeStyle(5, fleeing ? 0xffef9c : 0x68e4e8)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(pulse);
      return;
    }

    const healthScale = 0.82 + 0.18 * Math.max(enemy.health / enemy.maxHealth, 0);
    view.setScale(healthScale);

    if (enemy.type === "egg-cluster" || enemy.type === "nest-pod") {
      const pulse = 1 + Math.sin(enemy.hatchProgress * Math.PI * 8) * 0.06 * enemy.hatchProgress;
      view.setScale(healthScale * pulse);
    }

    if (enemy.type === "brain-blob") {
      const colors: Record<string, number> = {
        drift: 0xc06cdb,
        windup: 0xffd55c,
        lunge: 0xff5fa2,
        recover: 0x76518f,
      };
      view.setFillStyle(colors[enemy.brainPhase ?? "drift"] ?? 0xc06cdb);
    }
    if (enemy.type === "slime-spitter" && view instanceof Phaser.GameObjects.Ellipse) {
      const colors = { positioning: 0x7cab38, windup: 0xe7f36a, recover: 0x55752d } as const;
      view.setFillStyle(colors[enemy.spitterPhase ?? "positioning"]);
      view.setScale((enemy.spitterPhase === "windup" ? healthScale * 1.12 : healthScale)
        * (enemy.eliteKind === "blightspitter" ? 1.18 : 1));
    }
    if (enemy.type === "siege-crusher" && view instanceof Phaser.GameObjects.Rectangle) {
      const phaseColors: Record<string, number> = {
        entrance: 0x5c3d38,
        stalk: 0x8b4937,
        "charge-windup": 0xffc45e,
        charge: 0xff6b3d,
        "sweep-windup": 0xff9a72,
        sweep: 0xff4d47,
        recovery: 0x5a6672,
      };
      view.setFillStyle(phaseColors[enemy.siegeCrusherPhase ?? "stalk"] ?? 0x8b4937)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(enemy.siegeCrusherPhase === "charge-windup" ? healthScale * 1.08 : healthScale);
    }
    if (enemy.type === "brood-warden" && view instanceof Phaser.GameObjects.Ellipse) {
      const phase = enemy.broodWardenPhase ?? "stalk";
      const warning = phase.endsWith("windup") || phase === "swarm-rush";
      view.setFillStyle(warning ? 0xd95c78 : phase === "recovery" ? 0x554767 : 0x68408b)
        .setStrokeStyle(5, warning ? 0xffd36b : 0xb9f35b)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(warning ? healthScale * 1.08 : healthScale);
    }
    if (enemy.type === "rift-stalker" && view instanceof Phaser.GameObjects.Ellipse) {
      const phase = enemy.riftStalkerPhase ?? "cloak";
      const cloaked = phase === "cloak" || phase === "warp";
      const warning = phase === "mark" || phase === "slash-windup";
      view.setFillStyle(warning ? 0x6d3a8f : phase === "recovery" ? 0x3a3f52 : 0x2c2f3d)
        .setStrokeStyle(5, warning ? 0xd696ff : 0x9a6cff)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(phase === "pounce" || phase === "slash" ? healthScale * 1.12 : healthScale)
        .setAlpha(phase === "warp" ? 0.12 : cloaked ? 0.38 : 1);
    }
    if (enemy.type === "synapse-herald" && view instanceof Phaser.GameObjects.Ellipse) {
      const phase = enemy.synapseHeraldPhase ?? "entrance";
      const move = enemy.synapseHeraldMove;
      const fill = phase === "windup" ? 0x6d4780
        : phase === "action" ? 0x8a4e8f
          : phase === "recovery" ? 0x4a4658 : 0x49345f;
      view.setFillStyle(fill)
        .setStrokeStyle(6, move === "synapse-link" ? 0x8de7ff : phase === "windup" ? 0xffe47a : 0xe5a4ff)
        .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x))
        .setScale(phase === "windup" ? healthScale * 1.1 : phase === "recovery" ? healthScale * 0.9 : healthScale)
        .setAlpha(phase === "recovery" ? 0.78 : 1);
    }
  }

  private updateEnemySprite(
    view: Phaser.GameObjects.Sprite,
    enemy: EnemySnapshot,
    playerPosition: { x: number; y: number },
  ): void {
    if (view.texture.key === "__MISSING") {
      if (!view.getData("missingTextureReported")) {
        view.setData("missingTextureReported", true);
        console.warn(`[Last Bastion] Enemy sprite texture unavailable: ${enemy.type}`);
      }
      return;
    }
    switch (enemy.type) {
      case "egg-cluster":
        view.setFrame(eggClusterFrame(enemy.hatchProgress));
        view.setRotation(0);
        return;
      case "nest-pod": {
        const progress = Math.max(0, Math.min(1, enemy.hatchProgress));
        view.setTexture("nest-pod-v1").setFrame(progress >= 0.72 ? 2 : progress >= 0.28 ? 1 : 0).setRotation(0);
        return;
      }
      case "nest-weaver": {
        const target = { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y };
        const canonicalColumn = cardinalFacingColumn(enemy.position, target);
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.nestWeaverPhase ?? "positioning";
        const row = phase === "placement-windup"
          ? 3 + ((Math.floor(this.time.now / 180) + enemy.id) % 2)
          : phase === "recovery" ? 5 : 1 + ((Math.floor(this.time.now / 150) + enemy.id) % 2);
        view.setTexture(enemy.eliteKind === "splitcaller-weaver" ? "splitcaller-weaver-v1" : "nest-weaver-v1")
          .setFrame(row * 4 + facingColumn).setRotation(0)
          .setScale(enemy.eliteKind === "splitcaller-weaver" ? 0.54 : 0.48);
        return;
      }
      case "storm-savant": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.stormPhase ?? "idle";
        const row = phase === "tell" ? 4 : phase === "discharge" ? 5 : phase === "overload-recovery" ? 6 : 1 + ((Math.floor(this.time.now / 180) + enemy.id) % 2);
        view.setTexture("storm-savant-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.58);
        return;
      }
      case "storm-node": {
        const owner = this.lastSnapshot.enemies.find((candidate) => candidate.id === enemy.stormNodeOwnerId);
        if (owner?.type === "storm-regent") {
          const phase = owner.stormRegentPhase ?? "entrance";
          const committed = phase === "windup" || phase === "action";
          const isRelay = (owner.stormRegentSegments ?? []).some((segment) => (
            Math.hypot(segment.to.x - enemy.position.x, segment.to.y - enemy.position.y) < 0.08
            || Math.hypot(segment.from.x - enemy.position.x, segment.from.y - enemy.position.y) < 0.08
          ));
          const frame = enemy.health <= 0 ? 5
            : enemy.health <= 2 ? 4
              : committed && owner.stormRegentMove === "node-overcharge" && owner.stormRegentNodeId === enemy.id ? 3
                : committed && owner.stormRegentMove === "chain-strike" && isRelay ? 2
                  : phase === "entrance" || phase === "setup" ? 0 : 1;
          view.setTexture("storm-conductive-node-v1").setFrame(frame).setRotation(0).setScale(0.5);
        } else {
          const frame = enemy.health <= 0 ? 5 : enemy.health <= 2 ? 3 : 1 + (Math.floor(this.time.now / 180) % 2);
          view.setTexture("storm-node-v1").setFrame(frame).setRotation(0).setScale(0.5);
        }
        return;
      }
      case "scrap-skitterer": {
        const direction = enemy.scrapSkittererPhase === "approach"
          ? enemy.facingDirection
          : enemy.scrapSkittererDirection ?? enemy.facingDirection;
        const canonicalColumn = cardinalFacingColumn(enemy.position, {
          x: enemy.position.x + direction.x,
          y: enemy.position.y + direction.y,
        });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.scrapSkittererPhase ?? "approach";
        const row = phase === "rush-windup" ? 3 : phase === "rush" ? 4 : phase === "brake" ? 5 : 1 + ((Math.floor(this.time.now / 140) + enemy.id) % 2);
        view.setTexture("machine-scrap-skitterer-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.62);
        return;
      }
      case "arc-warden": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.arcWardenPhase ?? "reposition";
        const row = phase === "charge" ? 3 : phase === "discharge" ? 4 : phase === "recovery" ? 5 : 1 + ((Math.floor(this.time.now / 170) + enemy.id) % 2);
        view.setTexture(enemy.eliteKind === "voltaic-warden" ? "voltaic-warden-v1" : "machine-arc-warden-v1")
          .setFrame(row * 4 + facingColumn).setRotation(0)
          .setScale(enemy.eliteKind === "voltaic-warden" ? 0.66 : 0.58);
        return;
      }
      case "cyborg-reclaimer": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.reclaimerPhase ?? "seeking";
        const row = phase === "channel"
          ? 4
          : phase === "recovery" ? 6 : 1 + ((Math.floor(this.time.now / 190) + enemy.id) % 2);
        view.setTexture("machine-cyborg-reclaimer-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.48);
        return;
      }
      case "foundry-fabricator": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.foundryPhase ?? "positioning";
        const row = phase === "channel" ? 4 : phase === "recovery" ? 6 : 1 + ((Math.floor(this.time.now / 190) + enemy.id) % 2);
        view.setTexture("machine-foundry-fabricator-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.48);
        return;
      }
      case "foundry-pad": {
        const owner = this.lastSnapshot.enemies.find((candidate) => candidate.id === enemy.foundryOwnerId);
        if (owner?.type === "assembly-prime") {
          const progress = owner.assemblyPrimeProgress ?? 0;
          const frame = progress >= 0.72 ? 3 : progress >= 0.34 ? 2 : progress > 0 ? 1 : 0;
          view.setTexture("assembly-prime-pad-v1").setFrame(frame).setRotation(0).setScale(0.5);
        } else {
          view.setTexture("machine-foundry-pad-v1").setFrame(1).setRotation(0).setScale(0.5);
        }
        return;
      }
      case "foundry-drone": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const row = (enemy.foundryRemainingSeconds ?? 1) <= 0.5 ? 5 : 1 + ((Math.floor(this.time.now / 130) + enemy.id) % 2);
        view.setTexture("machine-foundry-drone-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.48);
        return;
      }
      case "foundry-turret": {
        const canonicalColumn = cardinalFacingColumn(enemy.position, { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y });
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.foundryTurretPhase ?? "tracking";
        const row = (enemy.foundryRemainingSeconds ?? 1) <= 0.5 ? 6 : phase === "warning" ? 2 : phase === "recovery" ? 4 : 1;
        view.setTexture("machine-foundry-turret-v1").setFrame(row * 4 + facingColumn).setRotation(0).setScale(0.5);
        return;
      }
      case "blast-mite": {
        const facingColumn = cardinalFacingColumn(enemy.position, playerPosition);
        const row = enemy.mitePhase === "armed" ? 1 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "warp-flanker": {
        const facingColumn = cardinalFacingColumn(enemy.position, playerPosition);
        const row = enemy.warpPhase === "warp-windup" ? 1 : enemy.warpPhase === "materialize" ? 2 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "ripper": {
        const direction = enemy.ripperPhase === "pursuit"
          ? enemy.facingDirection
          : enemy.ripperDirection ?? enemy.facingDirection;
        const target = {
          x: enemy.position.x + direction.x,
          y: enemy.position.y + direction.y,
        };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const phase = enemy.ripperPhase ?? "pursuit";
        const row = phase === "windup" ? 1 : phase === "sweep" ? 2 : phase === "recovery" ? 3 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "razor-scuttler": {
        const phase = enemy.razorScuttlerPhase ?? "pursuit";
        const direction = phase === "pursuit"
          ? enemy.facingDirection
          : enemy.razorScuttlerDirection ?? enemy.facingDirection;
        const target = { x: enemy.position.x + direction.x, y: enemy.position.y + direction.y };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const row = phase === "windup" ? 1 : phase === "dash" ? 2 : phase === "recovery" ? 3 : 0;
        if (enemy.eliteKind === "razorlord") {
          const beat = (Math.floor(this.time.now / 115) + enemy.id) % 4;
          view.setTexture("razorlord-v1")
            .setFrame(row * 4 + beat)
            .setRotation(Math.atan2(direction.y, direction.x));
        } else {
          view.setTexture("razor-scuttler-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        }
        if (phase === "dash") {
          const previousTrail = this.razorScuttlerTrailTimes.get(enemy.id) ?? -1000;
          if (this.time.now - previousTrail >= 85) {
            this.razorScuttlerTrailTimes.set(enemy.id, this.time.now);
            this.emitAuthoredEffect(
              2, enemy.position, 130, 0.5, 0.82,
              Math.atan2(direction.y, direction.x), "razor-scuttler-effects-v1",
            );
          }
        }
        return;
      }
      case "aurum-hoarder": {
        const direction = enemy.facingDirection;
        const target = { x: enemy.position.x + direction.x, y: enemy.position.y + direction.y };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const row = enemy.aurumPhase === "flee" ? 2 : (enemy.aurumArmourBreaksPaid ?? 0) > 0 ? 1 : 0;
        view.setTexture("aurum-hoarder-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        if (enemy.aurumPhase === "flee") {
          const previousTrail = this.aurumTrailTimes.get(enemy.id) ?? -1000;
          if (this.time.now - previousTrail >= 115) {
            this.aurumTrailTimes.set(enemy.id, this.time.now);
            this.emitAuthoredEffect(
              4, enemy.position, 150, 0.55, 0.9,
              Math.atan2(direction.y, direction.x), "aurum-hoarder-effects-v1",
            );
          }
        }
        return;
      }
      case "quillback": {
        const direction = enemy.quillbackPhase === "positioning"
          ? enemy.facingDirection
          : enemy.quillbackDirection ?? enemy.facingDirection;
        const target = {
          x: enemy.position.x + direction.x,
          y: enemy.position.y + direction.y,
        };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const phase = enemy.quillbackPhase ?? "positioning";
        if (enemy.eliteKind === "quillback-matriarch") {
          const row = phase === "windup" ? 1 : phase === "launch" ? 2 : phase === "recover" ? 3 : 0;
          const beat = (Math.floor(this.time.now / 130) + enemy.id) % 4;
          view.setTexture("quillback-matriarch-v1")
            .setFrame(row * 4 + beat)
            .setRotation(Math.atan2(direction.y, direction.x));
        } else {
          const row = phase === "windup" || phase === "launch" ? 1 : phase === "recover" ? 2 : 0;
          view.setFrame(row * 4 + facingColumn).setRotation(0);
        }
        return;
      }
      case "spinewheel": {
        const phase = enemy.spinewheelPhase ?? "positioning";
        if (phase === "rolling") {
          view.setTexture("spinewheel-shell-v1")
            .setFrame(Math.floor(this.time.now / 80) % 4)
            .setRotation(0);
          const previousTrail = this.spinewheelTrailTimes.get(enemy.id) ?? -1000;
          if (this.time.now - previousTrail >= 110) {
            this.spinewheelTrailTimes.set(enemy.id, this.time.now);
            this.emitAuthoredEffect(
              1,
              enemy.position,
              150,
              0.48,
              0.85,
              Math.atan2(enemy.spinewheelDirection?.y ?? 0, enemy.spinewheelDirection?.x ?? 1),
              "spinewheel-effects-v1",
            );
          }
          return;
        }
        view.setTexture("spinewheel-v1");
        const direction = phase === "positioning"
          ? enemy.facingDirection
          : enemy.spinewheelDirection ?? enemy.facingDirection;
        const target = { x: enemy.position.x + direction.x, y: enemy.position.y + direction.y };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const row = phase === "windup" ? 1 : phase === "recovery" ? 2 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "tether-bloom": {
        const phase = enemy.tetherBloomPhase ?? "idle";
        const row = phase === "windup" ? 1 : phase === "tethering" ? 2 : phase === "recovery" ? 3 : 0;
        const animationPhase = (Math.floor(this.time.now / 145) + enemy.id) % 4;
        view.setTexture("tether-bloom-v1").setFrame(row * 4 + animationPhase).setRotation(0);
        if (phase === "tethering") {
          const previousAccent = this.tetherBloomAccentTimes.get(enemy.id) ?? -1000;
          if (this.time.now - previousAccent >= 180) {
            this.tetherBloomAccentTimes.set(enemy.id, this.time.now);
            const midpoint = {
              x: (enemy.position.x + playerPosition.x) / 2,
              y: (enemy.position.y + playerPosition.y) / 2,
            };
            this.emitAuthoredEffect(
              3,
              midpoint,
              150,
              0.42,
              0.72,
              angleToward(enemy.position, playerPosition),
              "tether-bloom-effects-v1",
            );
          }
        }
        return;
      }
      case "the-choir": {
        const row = enemy.choirPhase === "merged" ? 2 : enemy.choirAttackPhase === "warning" ? 1 : 0;
        const column = (Math.floor(this.time.now / 155) + enemy.id) % 4;
        view.setTexture("the-choir-v1").setFrame(row * 4 + column).setScale(row === 2 ? 0.58 : 0.48).setRotation(0);
        const lead = enemy.choirVoicePositions?.[0];
        if (lead) view.setPosition(lead.x * PIXELS_PER_METRE, lead.y * PIXELS_PER_METRE);
        return;
      }
      case "foundry-sovereign": {
        const row = enemy.sovereignPhase === "warning" ? 1 : enemy.sovereignPhase === "fabricating" ? 2 : 0;
        const column = (Math.floor(this.time.now / 170) + enemy.id) % 4;
        view.setTexture("foundry-sovereign-v1").setFrame(row * 4 + column).setScale(0.72).setRotation(0);
        return;
      }
      case "bastion-eater": {
        const phase = enemy.bastionEaterPhase ?? "breach";
        const column = (Math.floor(this.time.now / 170) + enemy.id) % 4;
        if (enemy.bastionEaterNodeExposed) {
          view.setTexture("bastion-eater-nodes-v1").setFrame(4 + column);
        } else {
          const row = phase === "brood" ? 1 : phase === "last-stand" ? 2 : 0;
          view.setTexture("bastion-eater-v1").setFrame(row * 4 + column);
        }
        const lunging = enemy.bastionEaterAction === "charge";
        view.setScale(enemy.bastionEaterAction === "charge-windup" ? .85 : .78).setRotation(lunging ? .08*enemy.facingDirection.x : 0);
        return;
      }
      case "brain-blob":
        view.setFrame(brainBlobFrame(enemy.brainPhase ?? "drift"));
        view.setRotation(angleToward(enemy.position, playerPosition));
        return;
      case "slime-spitter": {
        if (enemy.eliteKind === "blightspitter") {
          const row = enemy.spitterPhase === "windup" ? 1 : enemy.spitterPhase === "recover" ? 2 : 0;
          const beat = (Math.floor(this.time.now / 125) + enemy.id) % 4;
          view.setTexture("blightspitter-v1")
            .setFrame(row * 4 + beat)
            .setRotation(Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x));
          return;
        }
        const facingColumn = cardinalFacingColumn(enemy.position, playerPosition);
        const row = enemy.spitterPhase === "windup" ? 1 : enemy.spitterPhase === "recover" ? 2 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "siege-crusher": {
        const target = {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const phase = enemy.siegeCrusherPhase ?? "stalk";
        const row = phase === "charge" || phase === "charge-windup"
          ? 1
          : phase === "sweep" || phase === "sweep-windup" || phase === "slam" || phase === "slam-windup" ? 2 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "brood-warden": {
        const target = {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const phase = enemy.broodWardenPhase ?? "stalk";
        const attacking = phase.endsWith("windup")
          || phase === "cleave" || phase === "acid-volley"
          || phase === "egg-lay" || phase === "swarm-rush";
        const row = enemy.health / enemy.maxHealth <= 0.2 ? 2 : attacking ? 1 : 0;
        view.setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "rift-stalker": {
        const direction = enemy.riftStalkerDirection ?? enemy.facingDirection;
        const target = { x: enemy.position.x + direction.x, y: enemy.position.y + direction.y };
        const facingColumn = cardinalFacingColumn(enemy.position, target);
        const phase = enemy.riftStalkerPhase ?? "cloak";
        const row = phase === "mark" || phase === "slash-windup" ? 1
          : phase === "warp" || phase === "pounce" || phase === "slash" ? 2
            : phase === "recovery" || enemy.health / enemy.maxHealth <= 0.2 ? 3 : 0;
        view.setTexture("rift-stalker-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "synapse-herald": {
        const target = {
          x: enemy.position.x + enemy.facingDirection.x,
          y: enemy.position.y + enemy.facingDirection.y,
        };
        const canonicalColumn = cardinalFacingColumn(enemy.position, target);
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.synapseHeraldPhase ?? "entrance";
        const move = enemy.synapseHeraldMove;
        const row = phase === "entrance" ? 0
          : phase === "windup" ? move === "lunge-chain" ? 3 : move === "marked-zones" ? 5 : 6
            : phase === "action" ? move === "lunge-chain" ? 4 : move === "marked-zones" ? 5 : 6
              : phase === "recovery" ? 7
                : 1 + ((Math.floor(this.time.now / 180) + enemy.id) % 2);
        view.setTexture("synapse-herald-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "assembly-prime": {
        const target = { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y };
        const canonicalColumn = cardinalFacingColumn(enemy.position, target);
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.assemblyPrimePhase ?? "entrance";
        const move = enemy.assemblyPrimeMove;
        const row = phase === "entrance" ? 0
          : phase === "setup" ? 1 + ((Math.floor(this.time.now / 190) + enemy.id) % 2)
            : phase === "windup" ? move === "rotating-lanes" ? 3
              : move === "fabrication" ? (enemy.assemblyPrimeProgress ?? 0) < 0.2 ? 5 : 6 : 7
              : phase === "action" ? move === "rotating-lanes" ? 4 : move === "fabrication" ? 6 : 7
                : 8;
        view.setTexture("assembly-prime-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "storm-regent": {
        const target = { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y };
        const canonicalColumn = cardinalFacingColumn(enemy.position, target);
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.stormRegentPhase ?? "entrance";
        const move = enemy.stormRegentMove;
        const row = phase === "entrance" ? 0
          : phase === "setup" ? 1 + ((Math.floor(this.time.now / 220) + enemy.id) % 2)
            : phase === "windup" ? move === "chain-strike" ? 3 : move === "node-overcharge" ? 5 : 6
              : phase === "action" ? move === "chain-strike" ? 4 : move === "node-overcharge" ? 5 : 7
                : 8;
        view.setTexture("storm-regent-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      case "abomination-prime": {
        const target = { x: enemy.position.x + enemy.facingDirection.x, y: enemy.position.y + enemy.facingDirection.y };
        const canonicalColumn = cardinalFacingColumn(enemy.position, target);
        const facingColumn = [0, 3, 2, 1][canonicalColumn] ?? 0;
        const phase = enemy.abominationPrimePhase ?? "entrance";
        const move = enemy.abominationPrimeMove;
        const row = phase === "entrance" ? 0
          : phase === "setup" ? 1 + ((Math.floor(this.time.now / 240) + enemy.id) % 2)
            : phase === "windup" ? move === "ground-slam" ? 3 : move === "biomass-grab" ? 5 : 8
              : phase === "action" ? move === "ground-slam" ? 4 : move === "biomass-grab" ? 6 : 9
                : move === "biomass-grab" ? 7 : 10;
        view.setTexture("abomination-prime-v1").setFrame(row * 4 + facingColumn).setRotation(0);
        return;
      }
      default: {
        if (enemy.type === "corrupted-marine") {
          const target = {
            x: enemy.position.x + enemy.facingDirection.x,
            y: enemy.position.y + enemy.facingDirection.y,
          };
          const facingColumn = cardinalFacingColumn(enemy.position, target);
          const row = enemy.corruptedMarinePhase === "windup" || enemy.corruptedMarinePhase === "throw"
            ? 1
            : enemy.corruptedMarinePhase === "recovery" ? 2 : 0;
          view.setTexture("corrupted-marine-v1").setFrame(row * 4 + facingColumn).setRotation(0);
          return;
        }
        if (enemy.type === "abomination") {
          const target = {
            x: enemy.position.x + enemy.facingDirection.x,
            y: enemy.position.y + enemy.facingDirection.y,
          };
          const facingColumn = cardinalFacingColumn(enemy.position, target);
          const row = enemy.abominationPhase === "slam-windup" || enemy.abominationPhase === "slam-impact"
            ? 1
            : enemy.abominationPhase === "recovery" ? 2 : 0;
          view.setTexture(enemy.eliteKind === "ironhide-abomination" ? "ironhide-abomination-v1" : "abomination-v1")
            .setFrame(row * 4 + facingColumn).setRotation(0)
            .setScale(enemy.eliteKind === "ironhide-abomination" ? 0.9 : 0.82);
          return;
        }
        if (enemy.type === "infected-survivor") {
          const target = {
            x: enemy.position.x + enemy.facingDirection.x,
            y: enemy.position.y + enemy.facingDirection.y,
          };
          const facingColumn = cardinalFacingColumn(enemy.position, target);
          const survivorSpeed = Math.hypot(
            enemy.survivorVelocity?.x ?? 0,
            enemy.survivorVelocity?.y ?? 0,
          );
          const row = enemy.survivorPhase === "sprint" && survivorSpeed > 0.5
            ? offsetGaitRow(this.time.now, enemy.id)
            : 1;
          view.setTexture("corrupted-survivor-v1").setFrame(row * 4 + facingColumn).setRotation(0);
          return;
        }
        if (enemy.type === "swarm-scuttler") {
          const direction = enemy.facingDirection;
          const target = { x: enemy.position.x + direction.x, y: enemy.position.y + direction.y };
          const facingColumn = cardinalFacingColumn(enemy.position, target);
          const row = offsetGaitRow(this.time.now, enemy.id);
          view.setTexture("swarm-scuttler-v1").setFrame(row * 4 + facingColumn).setRotation(0);
          return;
        }
        const facingTarget = enemy.eliteKind === "carapace-scuttler"
          ? {
            x: enemy.position.x + enemy.facingDirection.x,
            y: enemy.position.y + enemy.facingDirection.y,
          }
          : playerPosition;
        const facingColumn = cardinalFacingColumn(enemy.position, facingTarget);
        const row = enemy.eliteKind === "carapace-scuttler"
          ? enemy.carapacePhase === "windup" ? 1
            : enemy.carapacePhase === "charge" ? 2
              : enemy.carapacePhase === "recovery" ? 3 : 0
          : offsetGaitRow(this.time.now, enemy.id);
        view.setFrame(row * 4 + facingColumn);
        view.setRotation(0);
      }
    }
  }

  private syncDeployables(deployables: readonly DeployableSnapshot[]): void {
    const liveIds = new Set(deployables.map((unit) => unit.id));
    this.destroyMissing(this.deployableViews, liveIds);
    for (const unit of deployables) {
      let view = this.deployableViews.get(unit.id);
      if (!view) {
        view = this.add.container(0, 0).setDepth(610);
        if(this.textures.exists(arms[0])||this.textures.exists("ascendancy-foundry")){
          const frame=evolutions[unit.weaponId].frame+Number(this.simulation.legendary.has(unit.weaponId));
          view.add(this.add.image(0,0,this.textures.exists(arms[0])?arms[0]:"ascendancy-foundry",frame).setDisplaySize(39,39));
        }else if (unit.kind === "auxiliary-drone") {
          view.add([
            this.add.circle(0, 0, 8, 0x183c46).setStrokeStyle(2, 0x68e4e8),
            this.add.rectangle(0, 0, 7, 7, 0xffd36b).setAngle(45),
            this.add.circle(-9, 0, 2, 0x68e4e8),
            this.add.circle(9, 0, 2, 0x68e4e8),
          ]);
        } else {
          view.add([
            this.add.rectangle(0, 1, 12, 15, 0x24384f).setStrokeStyle(2, 0x8fb8ff),
            this.add.triangle(0, -9, 0, 7, 5, -3, -5, -3, 0xffd36b),
          ]);
        }
        this.deployableViews.set(unit.id, view);
      }
      view.setPosition(unit.position.x * PIXELS_PER_METRE, unit.position.y * PIXELS_PER_METRE);
      view.setDepth(worldDepth(unit.position.y) + 2);
      if (!this.settings.reducedMotionEnabled&&(unit.kind === "auxiliary-drone"||this.simulation.legendary.has(unit.weaponId))) view.setRotation(this.time.now / 850);
    }
  }

  private syncPullFields(fields: readonly EventHorizonFieldSnapshot[]): void {
    const liveIds = new Set(fields.map((field) => field.id));
    this.destroyMissing(this.pullFieldViews, liveIds);
    for (const field of fields) {
      let view = this.pullFieldViews.get(field.id);
      if (!view) {
        const gravityPulse = field.kind === "gravity-pulse";
        view = this.add.circle(0, 0, field.pullRadiusMetres * PIXELS_PER_METRE,
          gravityPulse ? 0x68e4e8 : 0xa684ff, gravityPulse ? 0.08 : 0.12)
          .setStrokeStyle(2, gravityPulse ? 0x68e4e8 : 0xa684ff, 0.75)
          .setDepth(430);
        this.pullFieldViews.set(field.id, view);
      }
      const progress = field.durationSeconds > 0 ? field.remainingSeconds / field.durationSeconds : 0;
      view.setPosition(field.position.x * PIXELS_PER_METRE, field.position.y * PIXELS_PER_METRE)
        .setRadius(field.pullRadiusMetres * PIXELS_PER_METRE)
        .setAlpha(0.45 + Math.max(0, progress) * 0.45);
    }
  }

  private syncProjectiles(projectiles: readonly ProjectileSnapshot[]): void {
    const visibleProjectiles = projectiles.length <= FRIENDLY_PROJECTILE_SOFT_BUDGET
      ? projectiles
      : [...projectiles].sort((left, right) => {
        const uniqueWeight = (weaponId: string) => weaponId === "event-horizon" || weaponId === "seeker-swarm" ? 1 : 0;
        const leftDistance = Math.hypot(left.position.x - this.lastSnapshot.playerPosition.x, left.position.y - this.lastSnapshot.playerPosition.y);
        const rightDistance = Math.hypot(right.position.x - this.lastSnapshot.playerPosition.x, right.position.y - this.lastSnapshot.playerPosition.y);
        return uniqueWeight(right.weaponId) - uniqueWeight(left.weaponId) || leftDistance - rightDistance || left.id - right.id;
      }).slice(0, FRIENDLY_PROJECTILE_SOFT_BUDGET);
    const liveIds = new Set(visibleProjectiles.map((projectile) => projectile.id));
    this.destroyMissing(this.projectileViews, liveIds);
    this.destroyMissing(this.projectileHaloViews, liveIds);
    if (!this.projectileTrailLayer) this.projectileTrailLayer = this.add.graphics().setDepth(698);
    const opacity = parseInt(this.settings.friendlyOpacity, 10) / 100;
    this.projectileTrailLayer.clear().setAlpha(opacity);

    for (const projectile of visibleProjectiles) {
      const presentation = projectilePresentation(projectile.weaponId);
      let view = this.projectileViews.get(projectile.id);
      if (!view) {
        view = this.useMarineArt
          ? this.add.sprite(0, 0, presentation.texture, presentation.frame)
          : this.add.circle(0, 0, 4, 0xffd36b).setStrokeStyle(1, 0xffffff);
        view.setDepth(700);
        this.projectileViews.set(projectile.id, view);
      }
      view.setPosition(
        projectile.position.x * PIXELS_PER_METRE,
        projectile.position.y * PIXELS_PER_METRE,
      );
      view.setRotation(projectile.rotationRadians);
      if (view instanceof Phaser.GameObjects.Sprite) {
        const visibilityScale = this.settings.highContrastOutlinesEnabled ? 1.25 : 1;
        view.setScale(presentation.scale * visibilityScale);
        if (presentation.tintWithWeaponColor) view.setTint(weaponColor(projectile.weaponId));
        else view.clearTint();
      } else {
        view.setFillStyle(weaponColor(projectile.weaponId));
      }
      view.setAlpha(opacity);
      let halo = this.projectileHaloViews.get(projectile.id);
      if (!halo) {
        halo = this.add.circle(0, 0, presentation.haloRadius, weaponColor(projectile.weaponId), 0.24).setDepth(699);
        this.projectileHaloViews.set(projectile.id, halo);
      }
      const highContrast = this.settings.highContrastOutlinesEnabled;
      halo.setAlpha(opacity).setPosition(view.x, view.y)
        .setRadius(presentation.haloRadius * (highContrast ? 1.35 : 1))
        .setFillStyle(highContrast ? projectileHaloColor(projectile.weaponId) : weaponColor(projectile.weaponId), highContrast ? 0.62 : 0.24)
        .setVisible(view.visible);

      const ascended=this.simulation.legendary.has(projectile.weaponId);
      const trailLength = Math.max(projectileTrailLength(projectile.weaponId, this.settings.reducedMotionEnabled),
        ascended&&!this.settings.reducedMotionEnabled ? 14+evolutions[projectile.weaponId].frame%11 : 0);
      if(ascended&&this.settings.effectQuality!=="low"){
        const layer=this.projectileTrailLayer;
        const size=projectile.weaponId==="storm-chaser"?8:5;
        layer.lineStyle(1.3,0xffda87,.8).strokeCircle(view.x,view.y,size);
        if(projectile.weaponId==="storm-chaser")layer.fillStyle(0x8feaff,.7).fillCircle(view.x,view.y,5);
      }
      if (trailLength > 0) {
        const trailEndX = view.x - Math.cos(projectile.rotationRadians) * trailLength;
        const trailEndY = view.y - Math.sin(projectile.rotationRadians) * trailLength;
        if(!this.settings.reducedFlashEnabled&&this.settings.effectQuality!=="low"){
          const element=WEAPON_CATALOG[projectile.weaponId].damageType;
          const layer=this.projectileTrailLayer,x=trailEndX,y=trailEndY;
          const color=DAMAGE_TYPE_COLOURS[element];
          if(element==="shock")layer.lineStyle(1,color,.86).lineBetween(x,y,view.x+4,view.y-4).lineBetween(view.x+4,view.y-4,view.x,view.y);
          if(element==="cryo")layer.fillStyle(color,.72).fillTriangle(x-3,y,x,y-4,x+3,y+2);
          if(element==="fire")layer.fillStyle(color,.4).fillCircle(x,y,4).fillStyle(0xffefae,.86).fillCircle(x,y,2);
          if(element==="toxic")layer.lineStyle(1,color,.72).strokeCircle(x,y,3).strokeCircle(x+4,y+4,1);
        }
        this.projectileTrailLayer.lineStyle(4, projectileHaloColor(projectile.weaponId), 0.58)
          .lineBetween(trailEndX, trailEndY, view.x, view.y)
          .lineStyle(2, weaponColor(projectile.weaponId), 0.78)
          .lineBetween(trailEndX, trailEndY, view.x, view.y);
      }
    }
  }

  private syncEnemyProjectiles(projectiles: readonly EnemyProjectileSnapshot[]): void {
    const liveIds = new Set(projectiles.map((projectile) => projectile.id));
    this.destroyMissing(this.enemyProjectileViews, liveIds);
    const aftermath=this.expeditionContext?.encounter.exodus?.aftermath;
    const intensity = (aftermath?{off:0,low:.55,medium:.87,high:1}:{off:0, low:0.42, medium:0.74, high:1})[this.settings.enemyGlow];
    const colour = this.threatTint;
    const key = aftermath?"hostile-signal-ring":"hostile-signal";
    if (intensity && projectiles.length && !this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, 96, 96)!;
      const ctx = texture.context;
      const glow = ctx.createRadialGradient(48,48,0,48,48,48);
      glow.addColorStop(0,"#fff0"); glow.addColorStop(.36,"#fffd");
      glow.addColorStop(.46,"#fff"); glow.addColorStop(.5,"#fff9"); glow.addColorStop(1,"#fff0");
      ctx.fillStyle = glow; ctx.fillRect(0,0,96,96);
      ctx.fillStyle = "#fff9"; ctx.beginPath(); ctx.moveTo(2,48); ctx.lineTo(29,43); ctx.lineTo(29,53); ctx.fill();
      if(aftermath){
        ctx.beginPath();ctx.arc(48,48,22,0,Math.PI*2);
        ctx.lineWidth=9;ctx.strokeStyle="#080d19";ctx.stroke();
        ctx.lineWidth=4;ctx.strokeStyle="#fff";ctx.stroke();
      }
      texture.refresh();
    }
    let used = 0;
    for (const projectile of projectiles) {
      let view = this.enemyProjectileViews.get(projectile.id);
      if (!view) {
        view = projectile.type === "prime-biomass" && this.useMarineArt
          ? this.add.sprite(0, 0, "abomination-prime-biomass-v1", 1).setDisplaySize(54, 38).setDepth(710)
          : projectile.type === "prime-biomass"
          ? this.add.rectangle(0, 0, 24, 14, 0x762f3b).setStrokeStyle(3, 0xff9a62).setDepth(710)
          : projectile.type === "corrupted-knife" && this.useMarineArt
          ? this.add.sprite(0, 0, "corrupted-marine-effects-v1", 0).setScale(0.58).setDepth(710)
          : projectile.type === "corrupted-knife"
            ? this.add.rectangle(0, 0, 20, 5, 0xd9edf2).setStrokeStyle(2, 0x6b2533).setDepth(710)
          : projectile.type === "quill-spike" && this.useMarineArt
          ? this.add.sprite(0, 0, "quillback-effects-v1", 0).setScale(0.48).setDepth(710)
          : projectile.type === "quill-spike"
            ? this.add.rectangle(0, 0, 18, 5, 0xffd08a).setStrokeStyle(2, 0xff6b52).setDepth(710)
          : this.useMarineArt
          ? this.add.sprite(
            0,
            0,
            projectile.type === "brood-acid" ? "brood-warden-effects-v1" : "batch-b-effects-v1",
            projectile.type === "brood-acid" ? 0 : 10,
          ).setScale(0.42).setDepth(710)
          : this.add.circle(0, 0, 9, 0xa9e34b).setStrokeStyle(3, 0xefff9a).setDepth(710);
        this.enemyProjectileViews.set(projectile.id, view);
      }
      if (intensity) {
        const signal = this.dangerSprites[used++] ?? this.add.image(0,0,key).setDepth(709);
        if (used > this.dangerSprites.length) this.dangerSprites.push(signal);
        const size = projectile.type === "prime-biomass" ? 88 : projectile.role===10?76:54;
        signal.setVisible(true).setPosition(projectile.position.x * PIXELS_PER_METRE, projectile.position.y * PIXELS_PER_METRE)
          .setRotation(projectile.rotationRadians).setTint(colour).setDisplaySize(size,size).setAlpha(intensity);
      }
      view.setPosition(projectile.position.x * PIXELS_PER_METRE, projectile.position.y * PIXELS_PER_METRE)
        .setRotation(projectile.rotationRadians);
      if(projectile.role!==undefined){
        const sniper=projectile.role===14;
        const mortar=projectile.role===10;
        view.setDisplaySize(sniper?44:mortar?28:21,sniper?7:mortar?28:projectile.role===11?8:18);
        if(view instanceof Phaser.GameObjects.Sprite)view.setTint(sniper?0xffac72:mortar?0xbaff48:projectile.role===11?0x9ffaff:0xe1ff8a);
        continue;
      }
      if (view instanceof Phaser.GameObjects.Sprite) {
        view.clearTint();
        if (projectile.type === "prime-biomass") {
          view.setFrame(1 + ((Math.floor(this.time.now / 120) + projectile.id) % 2)).setDisplaySize(54, 38);
        }
      } else if (view instanceof Phaser.GameObjects.Rectangle) {
        view.setFillStyle(projectile.type === "prime-biomass" ? 0x762f3b : projectile.type === "corrupted-knife" ? 0xd9edf2 : 0xffd08a)
          .setStrokeStyle(projectile.type === "prime-biomass" ? 3 : 2, projectile.type === "prime-biomass" ? 0xff9a62 : projectile.type === "corrupted-knife" ? 0x6b2533 : 0xff6b52);
      } else {
        view.setFillStyle(projectile.type === "prime-biomass" ? 0x762f3b : projectile.type === "brood-acid" ? 0xd696ff : 0xa9e34b);
      }
    }
    for (; used < this.dangerSprites.length; used++) this.dangerSprites[used]!.setVisible(false);
  }

  private syncGroundHazards(hazards: readonly GroundHazardSnapshot[]): void {
    const liveIds = new Set(hazards.map((hazard) => hazard.id));
    this.destroyMissing(this.hazardViews, liveIds);
    this.destroyMissing(this.hazardArtViews, liveIds);
    for (const hazard of hazards) {
      let view = this.hazardViews.get(hazard.id);
      if (!view) {
        view = hazard.type === "machine-wreck"
          ? this.useMarineArt
            ? this.add.sprite(0, 0, "machine-scrap-skitterer-v1", 28).setDepth(45)
            : this.add.ellipse(0, 0, 1, 1, 0x30383f, 0.88)
              .setStrokeStyle(3, 0xffd36b, 0.9).setDepth(45)
          : hazard.type === "prime-biomass"
            ? this.add.ellipse(0, 0, 1, 1, 0x5c2632, 0.62)
              .setStrokeStyle(4, 0xff8a62, 0.94).setDepth(45)
          : this.useMarineArt
            ? hazard.eliteKind === "blightspitter"
              ? this.add.sprite(0, 0, "elite-dash-puddle-effects-v1", 5).setDepth(45)
              : this.add.sprite(0, 0, "batch-b-effects-v1", 13).setDepth(45)
            : this.add.ellipse(0, 0, 1, 1, 0x86bd35, 0.55)
              .setStrokeStyle(3, 0xc9f164, 0.9).setDepth(45);
        this.hazardViews.set(hazard.id, view);
      }
      const diameter = hazard.radiusMetres * PIXELS_PER_METRE * 2;
      const lifetime = Math.max(0, hazard.remainingSeconds / hazard.durationSeconds);
      view.setPosition(hazard.position.x * PIXELS_PER_METRE, hazard.position.y * PIXELS_PER_METRE)
        .setDisplaySize(
          diameter * (hazard.type === "machine-wreck" ? 1 : 0.72 + lifetime * 0.28),
          diameter * (hazard.type === "machine-wreck" ? 0.55 : 0.62 * (0.72 + lifetime * 0.28)),
        )
        .setAlpha(hazard.type === "machine-wreck" ? lifetime * 0.9 : 0.22 + lifetime * 0.55);
      if (view instanceof Phaser.GameObjects.Sprite) {
        view.setFrame(
          hazard.type === "machine-wreck" ? 28
            : hazard.eliteKind === "blightspitter" ? lifetime < 0.2 ? 7 : lifetime > 0.84 ? 5 : 6
              : lifetime < 0.3 ? 14 : 13,
        );
      }
      if (hazard.type === "prime-biomass" && view instanceof Phaser.GameObjects.Ellipse) {
        view.setStrokeStyle(4, Math.floor(this.time.now / 120) % 2 === 0 ? 0xff8a62 : 0xffd36b, 0.94);
      }
      if (hazard.type === "prime-biomass" && this.useMarineArt) {
        let art = this.hazardArtViews.get(hazard.id);
        if (!art) {
          art = this.add.sprite(0, 0, "abomination-prime-biomass-v1", 4).setDepth(46).setOrigin(0.5, 0.72);
          this.hazardArtViews.set(hazard.id, art);
        }
        const frame = lifetime < 0.2 ? 6 : lifetime > 0.84 ? 4
          : 4 + ((Math.floor(this.time.now / 180) + hazard.id) % 2);
        art.setPosition(hazard.position.x * PIXELS_PER_METRE, hazard.position.y * PIXELS_PER_METRE)
          .setFrame(frame)
          .setDisplaySize(diameter * 0.72, diameter * 0.5)
          .setAlpha(0.7 + lifetime * 0.25);
      }
      if (hazard.type === "machine-wreck" && view instanceof Phaser.GameObjects.Ellipse) {
        view.setRotation(-0.25 + Math.sin(hazard.id) * 0.35)
          .setStrokeStyle(3, Math.floor(this.time.now / 90) % 2 === 0 ? 0xffd36b : 0x7fe7ff, 0.9);
      }
    }
  }

  private syncSpitterTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => enemy.type === "slime-spitter" && enemy.spitterTarget);
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.spitterTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.spitterTelegraphs.get(enemy.id);
      if (!view) {
        view = this.useMarineArt
          ? this.add.sprite(0, 0, "batch-b-effects-v1", 12).setScale(0.72).setDepth(60)
          : this.add.circle(0, 0, 18, 0x000000, 0).setStrokeStyle(3, 0xd9f36a, 0.9).setDepth(60);
        this.spitterTelegraphs.set(enemy.id, view);
      }
      view.setPosition(enemy.spitterTarget!.x * PIXELS_PER_METRE, enemy.spitterTarget!.y * PIXELS_PER_METRE)
        .setScale(0.85 + Math.sin(this.time.now / 70) * 0.12);
    }
  }

  private syncEliteArmor(enemies: readonly EnemySnapshot[]): void {
    const elites = this.useMarineArt ? [] : enemies.filter((enemy) => enemy.eliteKind === "carapace-scuttler");
    const liveIds = new Set(elites.map((enemy) => enemy.id));
    this.destroyMissing(this.eliteArmorViews, liveIds);
    for (const enemy of elites) {
      let view = this.eliteArmorViews.get(enemy.id);
      if (!view) {
        view = this.add.triangle(0, 0, 0, -14, 13, 11, -13, 11, 0xffd36b, 0.88)
          .setStrokeStyle(3, 0xfff1a8).setDepth(650);
        this.eliteArmorViews.set(enemy.id, view);
      }
      const angle = Math.atan2(enemy.facingDirection.y, enemy.facingDirection.x);
      view.setPosition(
        (enemy.position.x + enemy.facingDirection.x * 0.72) * PIXELS_PER_METRE,
        (enemy.position.y + enemy.facingDirection.y * 0.72) * PIXELS_PER_METRE,
      ).setRotation(angle + Math.PI / 2)
        .setAlpha(enemy.carapacePhase === "recovery" ? 0.22 : 0.9)
        .setScale(enemy.carapacePhase === "windup" ? 1.25 : 1);
    }
  }

  private syncEliteRewards(rewards: readonly EliteRewardSnapshot[]): void {
    const liveIds = new Set(rewards.map((reward) => reward.id));
    this.destroyMissing(this.eliteRewardViews, liveIds);
    for (const reward of rewards) {
      let view = this.eliteRewardViews.get(reward.id);
      if (!view) {
        view = this.useMarineArt
          ? reward.type === "aurum-supply-cache"
            ? this.add.sprite(0, 0, "aurum-hoarder-effects-v1", 7).setScale(0.82)
            : this.add.sprite(0, 0, "pickups-v1", 3).setScale(0.72)
          : this.add.rectangle(0, 0, 18, 18, 0xd696ff).setRotation(Math.PI / 4)
            .setStrokeStyle(3, 0xffd36b);
        this.eliteRewardViews.set(reward.id, view);
      }
      view.setPosition(reward.position.x * PIXELS_PER_METRE, reward.position.y * PIXELS_PER_METRE)
        .setDepth(worldDepth(reward.position.y) - 2)
        .setScale((reward.type === "mini-boss-arsenal-cache" ? 0.86 : reward.type === "aurum-supply-cache" ? 0.92 : 0.68) + Math.sin(this.time.now / 120) * 0.08);
      if (view instanceof Phaser.GameObjects.Sprite) {
        if (reward.type === "aurum-supply-cache") view.clearTint();
        else view.setTint(reward.type === "mini-boss-arsenal-cache" ? 0xffd36b : 0xd696ff);
      }
    }
  }

  private syncEscortObjective(objective: CombatSnapshot["escortObjective"]): void {
    if (!objective) {
      this.escortObjectiveView?.container.destroy(true);
      this.escortObjectiveView = null;
      return;
    }
    if (!this.escortObjectiveView) {
      const body = this.add.rectangle(0, 0, 38, 24, 0x5fc9d8, 1).setStrokeStyle(2, 0xe5fbff);
      const core = this.add.rectangle(0, 0, 12, 12, 0x132637, 1).setStrokeStyle(1, 0xffffff);
      const leftSkid = this.add.rectangle(-15, 11, 13, 4, 0x263b4e, 1);
      const rightSkid = this.add.rectangle(15, 11, 13, 4, 0x263b4e, 1);
      const healthBack = this.add.rectangle(-18, -20, 36, 5, 0x091018, 0.9).setOrigin(0, 0.5);
      const healthFill = this.add.rectangle(-18, -20, 36, 5, 0x65f0a5, 1).setOrigin(0, 0.5);
      const label = this.add.text(0, -34, "ESCORT", {
        color: "#dffcff", fontFamily: "Consolas, Courier New, monospace", fontSize: "10px", fontStyle: "bold",
        stroke: "#081018", strokeThickness: 3,
      }).setOrigin(0.5).setResolution(uiTextResolution());
      const container = this.add.container(0, 0, [body, core, leftSkid, rightSkid, healthBack, healthFill, label]);
      this.escortObjectiveView = { container, healthFill, label };
    }
    const view = this.escortObjectiveView;
    const healthFraction = objective.maxHealth > 0 ? objective.health / objective.maxHealth : 0;
    view.container
      .setPosition(objective.position.x * PIXELS_PER_METRE, objective.position.y * PIXELS_PER_METRE)
      .setDepth(worldDepth(objective.position.y) + 1)
      .setAlpha(objective.status === "failed" ? 0.42 : 1);
    view.healthFill.setDisplaySize(Math.max(0, 36 * healthFraction), 5)
      .setFillStyle(objective.underAttack ? 0xff776d : 0x65f0a5);
    view.label.setText(objective.status === "active"
      ? `${objective.underAttack ? "CLEAR HOSTILES" : "ESCORT"} ${Math.round(objective.progress * 100)}%`
      : objective.status.toUpperCase());
  }

  private syncDenyObjective(objective: CombatSnapshot["denyObjective"]): void {
    const liveIds = new Set(objective?.terminals.map(({ id }) => id) ?? []);
    this.destroyMissing(this.denyObjectiveViews, liveIds);
    if (!objective) return;
    for (const terminal of objective.terminals) {
      let view = this.denyObjectiveViews.get(terminal.id);
      if (!view) {
        view = this.add.graphics();
        this.denyObjectiveViews.set(terminal.id, view);
      }
      const pulse = 23 + Math.sin(this.time.now / 130 + terminal.id) * 3;
      const colour = terminal.active ? 0xff5b7f : 0x52677b;
      view.clear()
        .lineStyle(3, colour, terminal.active ? 0.95 : 0.45)
        .strokeCircle(0, 0, pulse)
        .lineStyle(2, 0xffd36b, terminal.active ? 0.85 : 0.25)
        .strokeCircle(0, 0, 10)
        .setPosition(terminal.position.x * PIXELS_PER_METRE, terminal.position.y * PIXELS_PER_METRE)
        .setDepth(worldDepth(terminal.position.y) - 1);
    }
  }

  private syncCollectObjective(objective: CombatSnapshot["collectObjective"]): void {
    const visible = objective?.pickups.filter((pickup) => !pickup.collected) ?? [];
    const liveIds = new Set(visible.map(({ id }) => id));
    this.destroyMissing(this.collectObjectiveViews, liveIds);
    for (const pickup of visible) {
      let view = this.collectObjectiveViews.get(pickup.id);
      if (!view) {
        const halo = this.add.circle(0, 0, 15, 0x65f0a5, 0.2).setStrokeStyle(2, 0x65f0a5, 0.9);
        const core = this.add.rectangle(0, 0, 12, 12, 0xe5fbff, 1)
          .setRotation(Math.PI / 4).setStrokeStyle(2, 0x68e4e8);
        view = this.add.container(0, 0, [halo, core]);
        this.collectObjectiveViews.set(pickup.id, view);
      }
      view.setPosition(pickup.position.x * PIXELS_PER_METRE, pickup.position.y * PIXELS_PER_METRE)
        .setDepth(worldDepth(pickup.position.y) - 1)
        .setScale(1 + Math.sin(this.time.now / 110 + pickup.id) * 0.1);
    }
  }

  private syncAurumExitMarkers(enemies: readonly EnemySnapshot[]): void {
    const fleeing = enemies.filter((enemy) => enemy.type === "aurum-hoarder" && enemy.aurumPhase === "flee");
    const liveIds = new Set(fleeing.map((enemy) => enemy.id));
    this.destroyMissing(this.aurumExitMarkers, liveIds);
    for (const enemy of fleeing) {
      if (!enemy.aurumExitTarget) continue;
      let marker = this.aurumExitMarkers.get(enemy.id);
      if (!marker) {
        marker = this.add.graphics();
        this.aurumExitMarkers.set(enemy.id, marker);
      }
      const pulse = 18 + Math.sin(this.time.now / 90) * 4;
      marker.clear()
        .lineStyle(4, 0x68e4e8, 0.9)
        .strokeCircle(0, 0, pulse)
        .lineStyle(2, 0xffd36b, 0.95)
        .strokeCircle(0, 0, pulse - 7)
        .setPosition(enemy.aurumExitTarget.x * PIXELS_PER_METRE, enemy.aurumExitTarget.y * PIXELS_PER_METRE)
        .setDepth(690);
    }
  }

  private syncCorruptedMarineTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const windups = enemies.filter((enemy) => (
      enemy.type === "corrupted-marine"
      && enemy.corruptedMarinePhase === "windup"
      && enemy.corruptedMarineTarget
    ));
    const liveIds = new Set(windups.map((enemy) => enemy.id));
    this.destroyMissing(this.corruptedMarineTelegraphs, liveIds);
    for (const enemy of windups) {
      const target = enemy.corruptedMarineTarget!;
      let view = this.corruptedMarineTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(64);
        this.corruptedMarineTelegraphs.set(enemy.id, view);
      }
      const pulse = 0.58 + Math.sin(this.time.now / 70) * 0.16;
      view.clear()
        .lineStyle(3, 0xffc45e, pulse)
        .lineBetween(
          enemy.position.x * PIXELS_PER_METRE,
          enemy.position.y * PIXELS_PER_METRE,
          target.x * PIXELS_PER_METRE,
          target.y * PIXELS_PER_METRE,
        )
        .lineStyle(2, 0xff6b6b, 0.92)
        .strokeCircle(target.x * PIXELS_PER_METRE, target.y * PIXELS_PER_METRE, 13);
      const camera = this.cameras.main.worldView;
      const edge = offscreenWarningPosition(enemy.position, {
        x: camera.x / PIXELS_PER_METRE,
        y: camera.y / PIXELS_PER_METRE,
        width: camera.width / PIXELS_PER_METRE,
        height: camera.height / PIXELS_PER_METRE,
      });
      if (edge) {
        const direction = normalizeDirection(enemy.position.x - edge.x, enemy.position.y - edge.y);
        const perpendicular = { x: -direction.y, y: direction.x };
        const edgeX = edge.x * PIXELS_PER_METRE;
        const edgeY = edge.y * PIXELS_PER_METRE;
        view.fillStyle(0xffc45e, 0.95).fillTriangle(
          edgeX + direction.x * 13,
          edgeY + direction.y * 13,
          edgeX - direction.x * 8 + perpendicular.x * 9,
          edgeY - direction.y * 8 + perpendicular.y * 9,
          edgeX - direction.x * 8 - perpendicular.x * 9,
          edgeY - direction.y * 8 - perpendicular.y * 9,
        ).lineStyle(2, 0xff6b6b, 0.95).strokeCircle(edgeX, edgeY, 17);
      }
    }
  }

  private syncAbominationTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const windups = enemies.filter((enemy) => (
      enemy.type === "abomination"
      && enemy.abominationPhase === "slam-windup"
      && enemy.abominationTarget
    ));
    const liveIds = new Set(windups.map((enemy) => enemy.id));
    this.destroyMissing(this.abominationTelegraphs, liveIds);
    for (const enemy of windups) {
      const target = enemy.abominationTarget!;
      let view = this.abominationTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(64);
        this.abominationTelegraphs.set(enemy.id, view);
      }
      const x = target.x * PIXELS_PER_METRE;
      const y = target.y * PIXELS_PER_METRE;
      const radius = ABOMINATION_SLAM_RADIUS_METRES * PIXELS_PER_METRE;
      const pulse = 0.72 + Math.sin(this.time.now / 75) * 0.18;
      view.clear()
        .fillStyle(0xff4f3d, 0.12)
        .fillCircle(x, y, radius)
        .lineStyle(4, 0xffc45e, pulse)
        .strokeCircle(x, y, radius)
        .lineStyle(3, 0xff4f3d, 0.95)
        .strokeCircle(x, y, radius * 0.62)
        .lineBetween(x - radius - 9, y, x - radius + 10, y)
        .lineBetween(x + radius - 10, y, x + radius + 9, y)
        .lineBetween(x, y - radius - 9, x, y - radius + 10)
        .lineBetween(x, y + radius - 10, x, y + radius + 9);
    }
  }

  private syncNestTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const tracked = enemies.filter((enemy) => (
      (enemy.type === "nest-weaver" && enemy.nestWeaverPhase === "placement-windup")
      || enemy.type === "nest-pod"
    ));
    const liveIds = new Set(tracked.map((enemy) => enemy.id));
    this.destroyMissing(this.nestTelegraphs, liveIds);
    for (const enemy of tracked) {
      let view = this.nestTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(64);
        this.nestTelegraphs.set(enemy.id, view);
      }
      view.clear();
      if (enemy.type === "nest-weaver" && enemy.nestWeaverTarget) {
        const fromX = enemy.position.x * PIXELS_PER_METRE;
        const fromY = enemy.position.y * PIXELS_PER_METRE;
        const targetX = enemy.nestWeaverTarget.x * PIXELS_PER_METRE;
        const targetY = enemy.nestWeaverTarget.y * PIXELS_PER_METRE;
        view.lineStyle(3, 0x7fe7d9, 0.82)
          .lineBetween(fromX, fromY, targetX, targetY)
          .fillStyle(0x8055aa, 0.2)
          .fillCircle(targetX, targetY, 22)
          .lineStyle(4, 0xb99be0, 0.95)
          .strokeCircle(targetX, targetY, 22);
        continue;
      }
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const remaining = Math.max(0, enemy.nestPodRemainingSeconds ?? 0);
      const pips = Math.max(1, Math.ceil(remaining));
      const pulse = 0.7 + Math.sin(this.time.now / 85) * 0.2;
      view.lineStyle(4, remaining <= 2 ? 0xffc45e : 0x7fe7d9, pulse)
        .strokeCircle(x, y, 30);
      for (let index = 0; index < pips; index += 1) {
        const angle = -Math.PI / 2 + index * Math.PI * 2 / 6;
        view.fillStyle(remaining <= 2 ? 0xff7a58 : 0xb99be0, 0.95)
          .fillCircle(x + Math.cos(angle) * 38, y + Math.sin(angle) * 38, 3.5);
      }
    }
  }

  private syncStormTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const savants = enemies.filter((enemy) => (
      enemy.type === "storm-savant"
      && enemy.stormPhase !== "idle"
      && enemy.stormPhase !== "overload-recovery"
      && (enemy.stormSegments?.length ?? 0) > 0
    ));
    const liveIds = new Set(savants.map((enemy) => enemy.id));
    this.destroyMissing(this.stormTelegraphs, liveIds);
    for (const enemy of savants) {
      let view = this.stormTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(63);
        this.stormTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const discharge = enemy.stormPhase === "discharge";
      for (const segment of enemy.stormSegments ?? []) {
        const fromX = segment.from.x * PIXELS_PER_METRE;
        const fromY = segment.from.y * PIXELS_PER_METRE;
        const toX = segment.to.x * PIXELS_PER_METRE;
        const toY = segment.to.y * PIXELS_PER_METRE;
        const dx = toX - fromX;
        const dy = toY - fromY;
        const length = Math.max(1, Math.hypot(dx, dy));
        const normalX = -dy / length * 5;
        const normalY = dx / length * 5;
        view.lineStyle(discharge ? 10 : 8, 0x081018, 0.9)
          .lineBetween(fromX, fromY, toX, toY)
          .lineStyle(discharge ? 6 : 4, discharge ? 0xf4ffff : 0x8de7ff, discharge ? 1 : 0.9)
          .lineBetween(fromX + normalX, fromY + normalY, toX + normalX, toY + normalY)
          .lineBetween(fromX - normalX, fromY - normalY, toX - normalX, toY - normalY);
        for (const fraction of [0.25, 0.5, 0.75]) {
          const rungX = fromX + dx * fraction;
          const rungY = fromY + dy * fraction;
          view.lineBetween(
            rungX - normalX,
            rungY - normalY,
            rungX + normalX,
            rungY + normalY,
          );
        }
        if (segment.blockedByObstacleId) {
          view.lineStyle(4, 0xffe47a, 0.95).strokeRect(toX - 9, toY - 9, 18, 18);
        } else {
          view.lineStyle(3, 0xffe47a, 0.9).strokeCircle(toX, toY, 18);
        }
      }
    }
  }

  private syncScrapSkittererTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const warning = enemies.filter((enemy) => (
      enemy.type === "scrap-skitterer"
      && enemy.scrapSkittererPhase === "rush-windup"
      && enemy.scrapSkittererDirection
    ));
    const liveIds = new Set(warning.map((enemy) => enemy.id));
    this.destroyMissing(this.scrapSkittererTelegraphs, liveIds);
    for (const enemy of warning) {
      let view = this.scrapSkittererTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(62);
        this.scrapSkittererTelegraphs.set(enemy.id, view);
      }
      const direction = enemy.scrapSkittererDirection!;
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const endX = x + direction.x * 3.2 * PIXELS_PER_METRE;
      const endY = y + direction.y * 3.2 * PIXELS_PER_METRE;
      const normal = { x: -direction.y * 7, y: direction.x * 7 };
      view.clear()
        .lineStyle(8, 0x081018, 0.85)
        .lineBetween(x, y, endX, endY)
        .lineStyle(4, 0xffd36b, 0.95)
        .lineBetween(x + normal.x, y + normal.y, endX + normal.x, endY + normal.y)
        .lineBetween(x - normal.x, y - normal.y, endX - normal.x, endY - normal.y)
        .fillStyle(0xffd36b, 0.95)
        .fillTriangle(
          endX + direction.x * 12,
          endY + direction.y * 12,
          endX - direction.x * 8 + normal.x,
          endY - direction.y * 8 + normal.y,
          endX - direction.x * 8 - normal.x,
          endY - direction.y * 8 - normal.y,
        );
    }
  }

  private syncArcWardenTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const wardens = enemies.filter((enemy) => (
      enemy.type === "arc-warden"
      && (enemy.arcWardenPhase === "charge" || enemy.arcWardenPhase === "discharge")
      && enemy.arcWardenLane
    ));
    const liveIds = new Set(wardens.map((enemy) => enemy.id));
    this.destroyMissing(this.arcWardenTelegraphs, liveIds);
    for (const enemy of wardens) {
      let view = this.arcWardenTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(63);
        this.arcWardenTelegraphs.set(enemy.id, view);
      }
      const discharge = enemy.arcWardenPhase === "discharge";
      view.clear();
      const lanes = [enemy.arcWardenLane, enemy.arcWardenSecondaryLane].filter(
        (lane): lane is NonNullable<EnemySnapshot["arcWardenLane"]> => Boolean(lane),
      );
      for (const lane of lanes) {
        const fromX = lane.from.x * PIXELS_PER_METRE;
        const fromY = lane.from.y * PIXELS_PER_METRE;
        const toX = lane.to.x * PIXELS_PER_METRE;
        const toY = lane.to.y * PIXELS_PER_METRE;
        const dx = toX - fromX;
        const dy = toY - fromY;
        const length = Math.max(1, Math.hypot(dx, dy));
        const normal = { x: -dy / length * 4.5, y: dx / length * 4.5 };
        view.lineStyle(discharge ? 11 : 9, 0x081018, 0.9)
        .lineBetween(fromX, fromY, toX, toY)
        .lineStyle(discharge ? 6 : 3, discharge ? 0xf4ffff : 0x8de7ff, discharge ? 1 : 0.92)
        .lineBetween(fromX + normal.x, fromY + normal.y, toX + normal.x, toY + normal.y)
        .lineBetween(fromX - normal.x, fromY - normal.y, toX - normal.x, toY - normal.y);
      if (!discharge) {
        for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
          const x = fromX + dx * fraction;
          const y = fromY + dy * fraction;
          view.lineBetween(x - normal.x, y - normal.y, x + normal.x, y + normal.y);
        }
      }
      if (lane.blockedByObstacleId) {
        view.lineStyle(4, 0xffe47a, 0.98).strokeRect(toX - 9, toY - 9, 18, 18);
      } else {
        view.lineStyle(4, 0xffe47a, 0.98)
          .strokePoints([
            new Phaser.Math.Vector2(toX, toY - 12),
            new Phaser.Math.Vector2(toX + 12, toY),
            new Phaser.Math.Vector2(toX, toY + 12),
            new Phaser.Math.Vector2(toX - 12, toY),
          ], true);
      }
      }
    }
  }

  private syncReclaimerLinks(enemies: readonly EnemySnapshot[]): void {
    const reclaimers = enemies.filter((enemy) => (
      enemy.type === "cyborg-reclaimer"
      && enemy.reclaimerPhase === "channel"
      && enemy.reclaimerTargetId !== undefined
      && enemies.some((target) => target.id === enemy.reclaimerTargetId)
    ));
    const liveIds = new Set(reclaimers.map((enemy) => enemy.id));
    this.destroyMissing(this.reclaimerLinks, liveIds);
    for (const enemy of reclaimers) {
      const target = enemies.find((candidate) => candidate.id === enemy.reclaimerTargetId)!;
      let view = this.reclaimerLinks.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(64);
        this.reclaimerLinks.set(enemy.id, view);
      }
      const fromX = enemy.position.x * PIXELS_PER_METRE;
      const fromY = enemy.position.y * PIXELS_PER_METRE;
      const toX = target.position.x * PIXELS_PER_METRE;
      const toY = target.position.y * PIXELS_PER_METRE;
      const dx = toX - fromX;
      const dy = toY - fromY;
      const pulse = 0.78 + Math.sin(this.time.now / 85) * 0.17;
      view.clear()
        .lineStyle(9, 0x081018, 0.9)
        .lineBetween(fromX, fromY, toX, toY)
        .lineStyle(4, 0x8ff0ae, pulse)
        .lineBetween(fromX, fromY, toX, toY);
      for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
        view.fillStyle(0xffe47a, 0.95)
          .fillCircle(fromX + dx * fraction, fromY + dy * fraction, 3.5);
      }
      view.lineStyle(3, 0x8ff0ae, 0.95)
        .strokeCircle(toX, toY, (target.radiusMetres * PIXELS_PER_METRE) + 8)
        .lineBetween(toX - 8, toY, toX + 8, toY)
        .lineBetween(toX, toY - 8, toX, toY + 8);
    }
  }

  private syncFoundryTurretTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const warningTurrets = enemies.filter((enemy) => (
      enemy.type === "foundry-turret"
      && enemy.foundryTurretPhase === "warning"
      && enemy.foundryTurretTarget
    ));
    const liveIds = new Set(warningTurrets.map((enemy) => enemy.id));
    this.destroyMissing(this.foundryTurretTelegraphs, liveIds);
    for (const enemy of warningTurrets) {
      let view = this.foundryTurretTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(63);
        this.foundryTurretTelegraphs.set(enemy.id, view);
      }
      const target = enemy.foundryTurretTarget!;
      const fromX = enemy.position.x * PIXELS_PER_METRE;
      const fromY = enemy.position.y * PIXELS_PER_METRE;
      const toX = target.x * PIXELS_PER_METRE;
      const toY = target.y * PIXELS_PER_METRE;
      const dx = toX - fromX;
      const dy = toY - fromY;
      const length = Math.max(1, Math.hypot(dx, dy));
      const normal = { x: -dy / length * 3.5, y: dx / length * 3.5 };
      view.clear()
        .lineStyle(10, 0x081018, 0.9)
        .lineBetween(fromX, fromY, toX, toY)
        .lineStyle(3, 0xffb85c, 0.96)
        .lineBetween(fromX + normal.x, fromY + normal.y, toX + normal.x, toY + normal.y)
        .lineBetween(fromX - normal.x, fromY - normal.y, toX - normal.x, toY - normal.y)
        .lineStyle(3, 0xffe47a, 0.98)
        .strokeCircle(toX, toY, 12);
      for (const fraction of [0.25, 0.5, 0.75]) {
        const x = fromX + dx * fraction;
        const y = fromY + dy * fraction;
        view.lineBetween(x - normal.x, y - normal.y, x + normal.x, y + normal.y);
      }
    }
  }

  private syncMiniBossTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const bosses = enemies.filter((enemy) => Boolean(enemy.miniBossKind) || enemy.type === "bastion-eater");
    const liveIds = new Set(bosses.map((enemy) => enemy.id));
    this.destroyMissing(this.miniBossTelegraphs, liveIds);
    for (const boss of bosses) {
      let view = this.miniBossTelegraphs.get(boss.id);
      if (!view) {
        view = this.add.graphics().setDepth(62);
        this.miniBossTelegraphs.set(boss.id, view);
      }
      view.clear();
      const x = boss.position.x * PIXELS_PER_METRE;
      const y = boss.position.y * PIXELS_PER_METRE;
      if (boss.type === "bastion-eater") {
        if(boss.bastionEaterAction === "charge-windup" && boss.bastionEaterDirection){
          const length = (boss.bastionEaterPhase==="last-stand"?9.2:7.8)*.85*PIXELS_PER_METRE;
          const endX = x+boss.bastionEaterDirection.x*length, endY = y+boss.bastionEaterDirection.y*length;
          view.lineStyle(2*boss.radiusMetres*PIXELS_PER_METRE,0xff603c,.26).lineBetween(x,y,endX,endY)
            .lineStyle(3,0xffdd94,.95).lineBetween(x,y,endX,endY).strokeCircle(endX,endY,10);
        }
      } else if (boss.miniBossKind === "brood-warden") {
        const phase = boss.broodWardenPhase;
        if (phase === "acid-windup") {
          const direction = boss.broodWardenDirection ?? boss.facingDirection;
          view.lineStyle(4, 0xa9e34b, 0.72);
          for (const offset of [-0.3, 0, 0.3]) {
            const angle = Math.atan2(direction.y, direction.x) + offset;
            view.lineBetween(x, y, x + Math.cos(angle) * 8 * PIXELS_PER_METRE, y + Math.sin(angle) * 8 * PIXELS_PER_METRE);
          }
        } else if (phase === "egg-windup") {
          view.lineStyle(4, 0xd696ff, 0.75).strokeCircle(x, y, 2.2 * PIXELS_PER_METRE);
        } else if (phase === "rush-windup" && boss.broodWardenDirection) {
          view.lineStyle(6, 0xff668f, 0.78);
          view.lineBetween(x, y, x + boss.broodWardenDirection.x * 7 * PIXELS_PER_METRE, y + boss.broodWardenDirection.y * 7 * PIXELS_PER_METRE);
        }
      } else if (boss.miniBossKind === "synapse-herald") {
        const move = boss.synapseHeraldMove;
        const targets = boss.synapseHeraldTargets ?? [];
        if (move === "lunge-chain" && (boss.synapseHeraldPhase === "windup" || boss.synapseHeraldPhase === "action")) {
          let fromX = x;
          let fromY = y;
          for (const [index, target] of targets.entries()) {
            const toX = target.x * PIXELS_PER_METRE;
            const toY = target.y * PIXELS_PER_METRE;
            view.lineStyle(9, 0x081018, 0.88).lineBetween(fromX, fromY, toX, toY)
              .lineStyle(3, index % 2 === 0 ? 0xe5a4ff : 0xffe47a, 0.9)
              .lineBetween(fromX, fromY, toX, toY)
              .strokeCircle(toX, toY, 11 + index * 2);
            fromX = toX;
            fromY = toY;
          }
        } else if (move === "marked-zones" && (boss.synapseHeraldPhase === "windup" || boss.synapseHeraldPhase === "action")) {
          for (const target of targets) {
            const toX = target.x * PIXELS_PER_METRE;
            const toY = target.y * PIXELS_PER_METRE;
            view.lineStyle(8, 0x081018, 0.88).strokeCircle(toX, toY, 1.35 * PIXELS_PER_METRE)
              .lineStyle(4, 0xff8fcf, 0.9).strokeCircle(toX, toY, 1.35 * PIXELS_PER_METRE)
              .lineBetween(toX - 12, toY, toX + 12, toY)
              .lineBetween(toX, toY - 12, toX, toY + 12);
          }
        } else if (move === "synapse-link" && boss.synapseHeraldLinkTargetId !== undefined) {
          const target = enemies.find((candidate) => candidate.id === boss.synapseHeraldLinkTargetId);
          if (target) {
            const toX = target.position.x * PIXELS_PER_METRE;
            const toY = target.position.y * PIXELS_PER_METRE;
            view.lineStyle(10, 0x081018, 0.9).lineBetween(x, y, toX, toY)
              .lineStyle(4, 0x8de7ff, 0.95).lineBetween(x, y, toX, toY)
              .lineStyle(3, 0xe5a4ff, 0.95).strokeCircle(toX, toY, target.radiusMetres * PIXELS_PER_METRE + 8);
          }
        }
      } else if (boss.miniBossKind === "storm-regent") {
        if (boss.stormRegentMove === "chain-strike") {
          for (const segment of boss.stormRegentSegments ?? []) {
            const fromX = segment.from.x * PIXELS_PER_METRE;
            const fromY = segment.from.y * PIXELS_PER_METRE;
            const toX = segment.to.x * PIXELS_PER_METRE;
            const toY = segment.to.y * PIXELS_PER_METRE;
            view.lineStyle(11, 0x081018, 0.92).lineBetween(fromX, fromY, toX, toY)
              .lineStyle(4, 0x8de7ff, 0.95).lineBetween(fromX, fromY, toX, toY);
            for (let rung = 1; rung <= 3; rung += 1) {
              const rx = fromX + (toX - fromX) * rung / 4;
              const ry = fromY + (toY - fromY) * rung / 4;
              view.fillStyle(0xffffff, 0.95).fillRect(rx - 4, ry - 4, 8, 8);
            }
            if (segment.blockedByObstacleId) {
              view.lineStyle(4, 0xffd36b, 1).strokeRect(toX - 11, toY - 11, 22, 22);
            } else {
              view.lineStyle(4, 0x8de7ff, 1).strokeCircle(toX, toY, 12);
            }
          }
        } else if (boss.stormRegentCentre && boss.stormRegentRadiusMetres) {
          const tx = boss.stormRegentCentre.x * PIXELS_PER_METRE;
          const ty = boss.stormRegentCentre.y * PIXELS_PER_METRE;
          const radius = boss.stormRegentRadiusMetres * PIXELS_PER_METRE;
          view.lineStyle(10, 0x081018, 0.92).strokeCircle(tx, ty, radius)
            .lineStyle(4, boss.stormRegentMove === "coil-burst" ? 0xffd36b : 0x8de7ff, 0.96)
            .strokeCircle(tx, ty, radius);
          for (let index = 0; index < 8; index += 1) {
            const angle = index * Math.PI / 4;
            view.lineBetween(
              tx + Math.cos(angle) * (radius - 14), ty + Math.sin(angle) * (radius - 14),
              tx + Math.cos(angle) * radius, ty + Math.sin(angle) * radius,
            );
          }
        }
      } else if (boss.miniBossKind === "abomination-prime") {
        const target = boss.abominationPrimeTarget;
        if (target && boss.abominationPrimeMove) {
          const tx = target.x * PIXELS_PER_METRE;
          const ty = target.y * PIXELS_PER_METRE;
          if (boss.abominationPrimeMove === "biomass-grab") {
            view.lineStyle(12, 0x081018, 0.92).lineBetween(x, y, tx, ty)
              .lineStyle(4, 0xff8a62, 0.96).lineBetween(x, y, tx, ty)
              .strokeCircle(tx, ty, 15);
          } else {
            const radius = (boss.abominationPrimeMove === "ground-slam" ? 1.8 : 2.1) * PIXELS_PER_METRE;
            view.lineStyle(11, 0x081018, 0.92).strokeCircle(tx, ty, radius)
              .lineStyle(4, boss.abominationPrimeMove === "ground-slam" ? 0xffd36b : 0xff8a62, 0.96)
              .strokeCircle(tx, ty, radius);
            for (let index = 0; index < 8; index += 1) {
              const angle = index * Math.PI / 4;
              if (boss.abominationPrimeMove === "ground-slam") {
                view.lineBetween(
                  tx + Math.cos(angle) * (radius - 14), ty + Math.sin(angle) * (radius - 14),
                  tx + Math.cos(angle) * radius, ty + Math.sin(angle) * radius,
                );
              } else {
                const bx = tx + Math.cos(angle) * (radius - 8);
                const by = ty + Math.sin(angle) * (radius - 8);
                view.fillStyle(0xffffff, 0.96).fillRect(bx - 5, by - 5, 10, 10);
              }
            }
          }
        }
      } else if (boss.miniBossKind === "assembly-prime") {
        if (boss.assemblyPrimeMove === "rotating-lanes") {
          for (const [index, lane] of (boss.assemblyPrimeLanes ?? []).entries()) {
            const toX = (lane.origin.x + lane.direction.x * 11) * PIXELS_PER_METRE;
            const toY = (lane.origin.y + lane.direction.y * 11) * PIXELS_PER_METRE;
            view.lineStyle(10, 0x081018, 0.9).lineBetween(x, y, toX, toY)
              .lineStyle(3, index % 2 === 0 ? 0xffb84d : 0x8de7ff, 0.95).lineBetween(x, y, toX, toY);
            for (let rung = 1; rung <= 3; rung += 1) {
              view.fillStyle(0xffffff, 0.9).fillCircle(x + (toX - x) * rung / 4, y + (toY - y) * rung / 4, 4 + index);
            }
          }
        } else if (boss.assemblyPrimeMove === "fabrication" && boss.assemblyPrimeTarget) {
          const tx = boss.assemblyPrimeTarget.x * PIXELS_PER_METRE;
          const ty = boss.assemblyPrimeTarget.y * PIXELS_PER_METRE;
          view.lineStyle(9, 0x081018, 0.9).strokeCircle(tx, ty, 24)
            .lineStyle(4, 0xffb84d, 0.95).strokeCircle(tx, ty, 24).lineBetween(x, y, tx, ty);
        } else if (boss.assemblyPrimeMove === "drone-recall" && boss.assemblyPrimeRecallTargetId !== undefined) {
          const target = enemies.find((candidate) => candidate.id === boss.assemblyPrimeRecallTargetId);
          if (target) {
            const tx = target.position.x * PIXELS_PER_METRE;
            const ty = target.position.y * PIXELS_PER_METRE;
            view.lineStyle(10, 0x081018, 0.9).lineBetween(x, y, tx, ty)
              .lineStyle(4, 0x8de7ff, 0.95).lineBetween(x, y, tx, ty).strokeCircle(tx, ty, 18);
          }
        }
      } else if (boss.siegeCrusherPhase === "charge-windup" && boss.siegeCrusherDirection) {
        view.lineStyle(5, 0xffc45e, 0.75);
        view.lineBetween(
          x,
          y,
          x + boss.siegeCrusherDirection.x * PIXELS_PER_METRE * 8,
          y + boss.siegeCrusherDirection.y * PIXELS_PER_METRE * 8,
        );
      } else if (boss.siegeCrusherPhase === "sweep-windup") {
        view.lineStyle(5, 0xff8a4c, 0.78);
        view.strokeCircle(x, y, 2.7 * PIXELS_PER_METRE);
      }
    }
  }

  private syncBossMechanicViews(enemies: readonly EnemySnapshot[]): void {
    const bosses = enemies.filter((enemy) => enemy.type === "the-choir" || enemy.type === "foundry-sovereign");
    const liveIds = new Set(bosses.map((enemy) => enemy.id));
    this.destroyMissing(this.bossMechanicViews, liveIds);
    this.destroyMissing(
      this.choirAuxiliaryVoiceViews,
      new Set(bosses.filter((enemy) => enemy.type === "the-choir").map((enemy) => enemy.id)),
    );
    for (const boss of bosses) {
      let view = this.bossMechanicViews.get(boss.id);
      if (!view) {
        view = this.add.graphics().setDepth(63);
        this.bossMechanicViews.set(boss.id, view);
      }
      view.clear();
      const x = boss.position.x * PIXELS_PER_METRE;
      const y = boss.position.y * PIXELS_PER_METRE;
      if (boss.type === "the-choir") {
        const voices = (boss.choirVoicePositions ?? [boss.position]).slice(0, boss.choirVoicesActive ?? 1);
        const points = voices.map((voice) => ({ x: voice.x * PIXELS_PER_METRE, y: voice.y * PIXELS_PER_METRE }));
        if (this.useMarineArt) {
          let auxiliary = this.choirAuxiliaryVoiceViews.get(boss.id);
          if (!auxiliary) {
            auxiliary = this.add.container(0, 0, [
              createManifestSprite(this, "the-choir-v1"),
              createManifestSprite(this, "the-choir-v1"),
            ]).setDepth(61);
            this.choirAuxiliaryVoiceViews.set(boss.id, auxiliary);
          }
          const row = boss.choirPhase === "merged" ? 2 : boss.choirAttackPhase === "warning" ? 1 : 0;
          const column = (Math.floor(this.time.now / 155) + boss.id) % 4;
          auxiliary.list.forEach((child, index) => {
            const sprite = child as Phaser.GameObjects.Sprite;
            const point = points[index + 1];
            sprite.setVisible(Boolean(point));
            if (point) sprite.setPosition(point.x, point.y).setFrame(row * 4 + column).setScale(0.48);
          });
        }
        if (points.length > 1) {
          view.lineStyle(10, 0x120d1d, 0.9);
          for (let index = 0; index < points.length; index += 1) {
            const next = points[(index + 1) % points.length]!;
            view.lineBetween(points[index]!.x, points[index]!.y, next.x, next.y);
          }
          view.lineStyle(4, 0xe788ff, 0.92);
          for (let index = 0; index < points.length; index += 1) {
            const next = points[(index + 1) % points.length]!;
            view.lineBetween(points[index]!.x, points[index]!.y, next.x, next.y);
          }
        }
        for (const [index, point] of points.entries()) {
          if (!this.useMarineArt) {
            view.fillStyle(index === 0 ? 0x5a3372 : 0x352448, 0.96).fillCircle(point.x, point.y, 22)
              .lineStyle(5, index === 0 ? 0xff8fd2 : 0x8de7ff, 0.96).strokeCircle(point.x, point.y, 22);
          }
          if (boss.choirAttackPhase === "warning") {
            view.lineStyle(4, 0xff8fd2, 0.72).strokeCircle(
              point.x, point.y, (boss.choirPhase === "merged" ? 6.25 : 4.25) * PIXELS_PER_METRE,
            );
          }
        }
        if (boss.choirSafeRadiusMetres) {
          const radius = boss.choirSafeRadiusMetres * PIXELS_PER_METRE;
          view.lineStyle(12, 0x081018, 0.88).strokeCircle(x, y, radius)
            .lineStyle(5, 0x8de7ff, 0.96).strokeCircle(x, y, radius);
          for (let index = 0; index < 12; index += 1) {
            const angle = index * Math.PI / 6;
            view.lineBetween(
              x + Math.cos(angle) * radius, y + Math.sin(angle) * radius,
              x + Math.cos(angle) * (radius + 18), y + Math.sin(angle) * (radius + 18),
            );
          }
        }
      } else {
        const phaseColour = boss.sovereignPhase === "warning" ? 0xffb84d : 0x8de7ff;
        view.lineStyle(10, 0x081018, 0.9).strokeCircle(x, y, 58)
          .lineStyle(4, phaseColour, 0.96).strokeCircle(x, y, 58).strokeCircle(x, y, 42);
        for (let index = 0; index < 8; index += 1) {
          const angle = index * Math.PI / 4;
          view.lineBetween(x + Math.cos(angle) * 42, y + Math.sin(angle) * 42, x + Math.cos(angle) * 66, y + Math.sin(angle) * 66);
        }
        const pips = Math.min(5, Math.max(1, Math.ceil(((boss.sovereignSummonBuffMultiplier ?? 1) - 0.9) * 10)));
        for (let index = 0; index < pips; index += 1) {
          view.fillStyle(0xffcf72, 0.95).fillRect(x - 22 + index * 11, y + 70, 7, 7);
        }
      }
    }
  }

  private syncCombatTelegraphs(telegraphs: readonly CombatTelegraphSnapshot[]): void {
    const liveIds = new Set(telegraphs.map((telegraph) => telegraph.id));
    this.destroyMissing(this.combatTelegraphViews, liveIds);
    for (const telegraph of telegraphs) {
      let view = this.combatTelegraphViews.get(telegraph.id);
      if (!view) {
        view = this.add.graphics().setDepth(63);
        this.combatTelegraphViews.set(telegraph.id, view);
      }
      view.clear();
      const progress = 1 - telegraph.remainingSeconds / telegraph.durationSeconds;
      const x = telegraph.origin.x * PIXELS_PER_METRE;
      const y = telegraph.origin.y * PIXELS_PER_METRE;
      const radius = (telegraph.radiusMetres ?? 1) * PIXELS_PER_METRE;
      const colour = telegraph.kind === "rain-of-spines" ? 0xff6b52
        : telegraph.kind === "radial-pulse" ? 0xff9a72
          : telegraph.kind === "sweeping-arc" ? 0xffc45e : 0xffd36b;
      const shapeCue = telegraphShapeCue(telegraph.kind);
      const enhanced = this.settings.attackWarnings === "enhanced";
      view.lineStyle(shapeCue.edgeWeight + progress * 2 + (enhanced ? 2 : 0), colour, (enhanced ? .65 : .55) + progress * .35);
      if (telegraph.kind === "sweeping-arc" && telegraph.direction) {
        const angle = Math.atan2(telegraph.direction.y, telegraph.direction.x);
        const halfArc = telegraph.halfArcRadians ?? Math.PI / 3;
        view.beginPath();
        view.arc(x, y, radius, angle - halfArc, angle + halfArc, false);
        view.strokePath();
        view.lineBetween(x, y, x + Math.cos(angle - halfArc) * radius, y + Math.sin(angle - halfArc) * radius);
        view.lineBetween(x, y, x + Math.cos(angle + halfArc) * radius, y + Math.sin(angle + halfArc) * radius);
      } else if (telegraph.kind === "beam" && telegraph.direction) {
        const length = (telegraph.lengthMetres ?? 1) * PIXELS_PER_METRE;
        view.lineBetween(x, y, x + telegraph.direction.x * length, y + telegraph.direction.y * length);
      } else {
        const liveRadius = radius * (0.8 + progress * 0.2);
        view.strokeCircle(x, y, liveRadius);
        for (let marker = 0; marker < shapeCue.markerCount; marker += 1) {
          const angle = marker / shapeCue.markerCount * Math.PI * 2;
          const inner = liveRadius * 0.72;
          view.lineBetween(
            x + Math.cos(angle) * inner,
            y + Math.sin(angle) * inner,
            x + Math.cos(angle) * liveRadius,
            y + Math.sin(angle) * liveRadius,
          );
        }
      }

      const camera = this.cameras.main.worldView;
      const edge = offscreenWarningPosition(
        telegraph.origin,
        {
          x: camera.x / PIXELS_PER_METRE,
          y: camera.y / PIXELS_PER_METRE,
          width: camera.width / PIXELS_PER_METRE,
          height: camera.height / PIXELS_PER_METRE,
        },
      );
      if (edge) {
        const edgeX = edge.x * PIXELS_PER_METRE;
        const edgeY = edge.y * PIXELS_PER_METRE;
        view.fillStyle(colour, 0.92).fillTriangle(edgeX, edgeY - 9, edgeX + 8, edgeY + 8, edgeX - 8, edgeY + 8);
      }
    }
  }

  private syncCombatTelegraphArt(telegraphs: readonly CombatTelegraphSnapshot[]): void {
    if (!this.useMarineArt) {
      this.destroyMissing(this.combatTelegraphArtViews, new Set<string>());
      return;
    }
    const liveIds = new Set(telegraphs.map((telegraph) => telegraph.id));
    this.destroyMissing(this.combatTelegraphArtViews, liveIds);
    for (const telegraph of telegraphs) {
      let view = this.combatTelegraphArtViews.get(telegraph.id);
      if (!view) {
        view = this.add.sprite(0, 0, "telegraph-small-v1", 0).setDepth(62.5);
        this.combatTelegraphArtViews.set(telegraph.id, view);
      }
      const camera = this.cameras.main.worldView;
      const edge = offscreenWarningPosition(
        telegraph.origin,
        {
          x: camera.x / PIXELS_PER_METRE,
          y: camera.y / PIXELS_PER_METRE,
          width: camera.width / PIXELS_PER_METRE,
          height: camera.height / PIXELS_PER_METRE,
        },
      );
      if (edge) {
        const direction = Math.atan2(telegraph.origin.y - edge.y, telegraph.origin.x - edge.x);
        view.setTexture("telegraph-small-v1").setFrame(7)
          .setPosition(edge.x * PIXELS_PER_METRE, edge.y * PIXELS_PER_METRE)
          .setDisplaySize(48, 48).setRotation(direction - Math.PI).setAlpha(0.9).setVisible(true);
        continue;
      }

      const progress = Math.min(0.999, Math.max(0, 1 - telegraph.remainingSeconds / telegraph.durationSeconds));
      const x = telegraph.origin.x * PIXELS_PER_METRE;
      const y = telegraph.origin.y * PIXELS_PER_METRE;
      const diameter = (telegraph.radiusMetres ?? 1) * PIXELS_PER_METRE * 2;
      view.setPosition(x, y).setRotation(0).setAlpha(0.58).setVisible(true);
      if (telegraph.kind === "ground-slam") {
        view.setTexture("telegraph-large-v1").setFrame(Math.floor(progress * 4)).setDisplaySize(diameter, diameter);
      } else if (telegraph.kind === "sweeping-arc" && telegraph.direction) {
        view.setTexture("telegraph-large-v1").setFrame(4 + Math.floor(progress * 4)).setDisplaySize(diameter, diameter)
          .setRotation(Math.atan2(telegraph.direction.y, telegraph.direction.x));
      } else if (telegraph.kind === "rain-of-spines") {
        view.setTexture("telegraph-small-v1").setFrame(Math.floor(progress * 4)).setDisplaySize(diameter, diameter);
      } else if (telegraph.kind === "radial-pulse") {
        view.setTexture("telegraph-small-v1").setFrame(4 + Math.min(2, Math.floor(progress * 3))).setDisplaySize(diameter, diameter);
      } else if (telegraph.kind === "beam" && telegraph.direction) {
        const length = (telegraph.lengthMetres ?? 1) * PIXELS_PER_METRE;
        view.setTexture("telegraph-small-v1").setFrame(8 + Math.min(2, Math.floor(progress * 3)))
          .setDisplaySize(length, 64).setRotation(Math.atan2(telegraph.direction.y, telegraph.direction.x));
      } else {
        view.setVisible(false);
      }
    }
  }

  private syncRipperTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => enemy.type === "ripper" && enemy.ripperPhase === "windup");
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.ripperTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.ripperTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(61);
        this.ripperTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const direction = enemy.ripperDirection ?? enemy.facingDirection;
      const angle = Math.atan2(direction.y, direction.x);
      const halfAngle = Math.PI * 0.32;
      const radius = 2.55 * PIXELS_PER_METRE;
      view.lineStyle(5, 0xffc45e, 0.82);
      view.beginPath();
      view.arc(x, y, radius, angle - halfAngle, angle + halfAngle, false);
      view.strokePath();
      view.lineBetween(x, y, x + Math.cos(angle - halfAngle) * radius, y + Math.sin(angle - halfAngle) * radius);
      view.lineBetween(x, y, x + Math.cos(angle + halfAngle) * radius, y + Math.sin(angle + halfAngle) * radius);
    }
  }

  private syncRazorScuttlerTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => (
      enemy.type === "razor-scuttler" && enemy.razorScuttlerPhase === "windup"
    ));
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.razorScuttlerTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.razorScuttlerTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(61);
        this.razorScuttlerTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const direction = enemy.razorScuttlerDirection ?? enemy.facingDirection;
      const length = RAZOR_SCUTTLER_DASH_SPEED * RAZOR_SCUTTLER_DASH_SECONDS * PIXELS_PER_METRE;
      view.lineStyle(7, 0xff5d72, 0.35);
      view.lineBetween(x, y, x + direction.x * length, y + direction.y * length);
      view.lineStyle(2, 0xffffff, 0.78);
      view.lineBetween(x, y, x + direction.x * length, y + direction.y * length);
    }
  }

  private syncQuillbackTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => enemy.type === "quillback" && enemy.quillbackPhase === "windup");
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.quillbackTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.quillbackTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(61);
        this.quillbackTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const direction = enemy.quillbackDirection ?? enemy.facingDirection;
      const centreAngle = Math.atan2(direction.y, direction.x);
      const count = enemy.quillbackShotCount ?? 1;
      const totalArc = Math.PI * 64 / 180;
      view.lineStyle(3, count === 5 ? 0xff6b52 : 0xffc45e, 0.72);
      for (let index = 0; index < count; index += 1) {
        const offset = count === 1 ? 0 : -totalArc / 2 + totalArc * index / (count - 1);
        const angle = centreAngle + offset;
        view.lineBetween(
          x,
          y,
          x + Math.cos(angle) * 10.5 * PIXELS_PER_METRE,
          y + Math.sin(angle) * 10.5 * PIXELS_PER_METRE,
        );
      }
    }
  }

  private syncSpinewheelTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => enemy.type === "spinewheel" && enemy.spinewheelPhase === "windup");
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.spinewheelTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.spinewheelTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(61);
        this.spinewheelTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const x = enemy.position.x * PIXELS_PER_METRE;
      const y = enemy.position.y * PIXELS_PER_METRE;
      const direction = enemy.spinewheelDirection ?? enemy.facingDirection;
      const endX = x + direction.x * 11 * PIXELS_PER_METRE;
      const endY = y + direction.y * 11 * PIXELS_PER_METRE;
      view.lineStyle(6, 0xffc45e, 0.34);
      view.lineBetween(x, y, endX, endY);
      view.lineStyle(2, 0xffffff, 0.78);
      view.lineBetween(x, y, endX, endY);
      view.fillStyle(0xffc45e, 0.88);
      view.fillCircle(endX, endY, 5);
    }
  }

  private syncTetherBloomTelegraphs(
    enemies: readonly EnemySnapshot[],
    playerPosition: { x: number; y: number },
  ): void {
    const active = enemies.filter((enemy) => (
      enemy.type === "tether-bloom"
      && (enemy.tetherBloomPhase === "windup" || enemy.tetherBloomPhase === "tethering")
    ));
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.tetherBloomTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.tetherBloomTelegraphs.get(enemy.id);
      if (!view) {
        view = this.add.graphics().setDepth(62);
        this.tetherBloomTelegraphs.set(enemy.id, view);
      }
      view.clear();
      const fromX = enemy.position.x * PIXELS_PER_METRE;
      const fromY = enemy.position.y * PIXELS_PER_METRE;
      const target = enemy.tetherBloomPhase === "tethering"
        ? playerPosition
        : enemy.tetherBloomTarget ?? playerPosition;
      const toX = target.x * PIXELS_PER_METRE;
      const toY = target.y * PIXELS_PER_METRE;
      const latched = enemy.tetherBloomPhase === "tethering";
      view.lineStyle(latched ? 7 : 5, latched ? 0xd696ff : 0xd8f06a, latched ? 0.72 : 0.42);
      view.lineBetween(fromX, fromY, toX, toY);
      view.lineStyle(2, 0xffffff, latched ? 0.8 : 0.58);
      view.lineBetween(fromX, fromY, toX, toY);
      view.fillStyle(latched ? 0xd696ff : 0xd8f06a, 0.82);
      view.fillCircle(toX, toY, latched ? 7 : 5);
      if (!latched) {
        view.lineStyle(2, 0xd8f06a, 0.32);
        view.strokeCircle(fromX, fromY, 3.5 * PIXELS_PER_METRE);
      }
    }
  }

  private syncWarpTelegraphs(enemies: readonly EnemySnapshot[]): void {
    const active = enemies.filter((enemy) => enemy.warpPhase === "warp-windup" && enemy.warpTarget);
    const liveIds = new Set(active.map((enemy) => enemy.id));
    this.destroyMissing(this.warpTelegraphs, liveIds);
    for (const enemy of active) {
      let view = this.warpTelegraphs.get(enemy.id);
      if (!view) {
        view = this.useMarineArt
          ? this.add.sprite(0, 0, "batch-c-effects-v1", 17).setScale(0.75).setDepth(61)
          : this.add.circle(0, 0, 17, 0x000000, 0)
            .setStrokeStyle(3, 0xd65cff, 0.9).setDepth(61);
        this.warpTelegraphs.set(enemy.id, view);
      }
      view.setPosition(enemy.warpTarget!.x * PIXELS_PER_METRE, enemy.warpTarget!.y * PIXELS_PER_METRE)
        .setScale(0.8 + Math.sin(this.time.now / 60) * 0.15);
    }
  }

  private syncPowerups(powerups: readonly PowerupPickupSnapshot[]): void {
    const liveIds = new Set(powerups.map((powerup) => powerup.id));
    this.destroyMissing(this.powerupViews, liveIds);
    for (const powerup of powerups) {
      let view = this.powerupViews.get(powerup.id);
      if (!view) {
        const presentation = powerupPickupPresentation(powerup.type);
        view = this.useMarineArt
          ? this.add.sprite(0, 0, presentation.texture, presentation.frame ?? 0)
          : this.add.rectangle(0, 0, 16, 16, powerupColor(powerup.type))
            .setRotation(Math.PI / 4).setStrokeStyle(2, 0xffffff);
        view.setInteractive({ useHandCursor: true })
          .on("pointerover", () => { this.hoveredPowerup = { id: powerup.id, type: powerup.type }; })
          .on("pointerout", () => {
            if (this.hoveredPowerup?.id === powerup.id) this.hoveredPowerup = null;
          });
        this.powerupViews.set(powerup.id, view);
      }
      const baseScale = powerup.type === "medkit" || dedicatedPowerupFrame(powerup.type) !== undefined ? 0.5 : 1;
      view.setPosition(powerup.position.x * PIXELS_PER_METRE, powerup.position.y * PIXELS_PER_METRE)
        .setDepth(worldDepth(powerup.position.y) - 2)
        .setScale(baseScale * (1 + Math.sin(this.time.now / 140) * 0.12))
        .setAlpha(powerup.remainingSeconds < 3 && Math.floor(this.time.now / 160) % 2 === 0 ? 0.4 : 1);
    }
  }

  private updatePowerupInspection(snapshot: CombatSnapshot, inspectHeld: boolean): void {
    if (this.hoveredHudPowerupType) {
      const buff = snapshot.activeBuffs.find((candidate) => candidate.type === this.hoveredHudPowerupType);
      if (buff) {
        this.inspectCard.show(powerupInspectCard(buff.type, buff.remainingSeconds), 18, 112);
        return;
      }
    }
    const hoveredPickup = this.hoveredPowerup
      ? snapshot.powerups.find((powerup) => powerup.id === this.hoveredPowerup!.id)
      : undefined;
    const nearbyPickup = [...snapshot.powerups]
      .filter((powerup) => distanceSquared(powerup.position, snapshot.playerPosition) <= 2.5 ** 2)
      .sort((left, right) => distanceSquared(left.position, snapshot.playerPosition) - distanceSquared(right.position, snapshot.playerPosition))[0];
    const pickup = hoveredPickup ?? nearbyPickup;
    if (pickup) {
      const camera = this.cameras.main;
      this.inspectCard.show(
        powerupInspectCard(pickup.type),
        pickup.position.x * PIXELS_PER_METRE - camera.scrollX + 14,
        pickup.position.y * PIXELS_PER_METRE - camera.scrollY - 28,
        !inspectHeld,
      );
      return;
    }
    const activeType = inspectHeld && snapshot.activeBuffs.length > 0
        ? snapshot.activeBuffs[Math.floor(this.time.now / 1500) % snapshot.activeBuffs.length]?.type ?? null
        : null;
    if (activeType) {
      const buff = snapshot.activeBuffs.find((candidate) => candidate.type === activeType);
      if (buff) {
        this.inspectCard.show(powerupInspectCard(activeType, buff.remainingSeconds), 18, 112);
        return;
      }
    }
    this.inspectCard.hide();
  }

  /** Placeholder crates until a future art batch: bronze armored, teal-trim sealed. */
  private syncSupplyChests(chests: readonly SupplyChestSnapshot[]): void {
    const liveIds = new Set(chests.map((chest) => chest.id));
    this.destroyMissing(this.supplyChestViews, liveIds);
    for (const chest of chests) {
      let view = this.supplyChestViews.get(chest.id);
      if (!view) {
        const armored = chest.variant === "armored";
        const body = this.add.rectangle(0, 0, 28, 20, armored ? 0x6b4a26 : 0x3d4a5c)
          .setStrokeStyle(2, armored ? 0x8a6a3a : 0x68e4e8);
        const lid = this.add.rectangle(0, -7, 28, 5, armored ? 0x8a6a3a : 0x4f6e8d);
        const prompt = this.add.text(0, -24, armored ? "" : "E", {
          fontFamily: "Consolas, monospace", fontSize: "12px", color: "#68e4e8",
        }).setOrigin(0.5).setName("prompt").setVisible(false);
        const healthBar = this.add.rectangle(-14, -16, 28, 3, 0xff6b3d)
          .setOrigin(0, 0.5).setName("chest-health").setVisible(false);
        view = this.add.container(0, 0, [body, lid, prompt, healthBar]);
        this.supplyChestViews.set(chest.id, view);
      }
      view.setPosition(chest.position.x * PIXELS_PER_METRE, chest.position.y * PIXELS_PER_METRE)
        .setDepth(worldDepth(chest.position.y) - 1);
      const prompt = view.getByName("prompt") as Phaser.GameObjects.Text | null;
      prompt?.setVisible(chest.playerInRange)
        .setAlpha(0.6 + Math.sin(this.time.now / 220) * 0.4);
      const healthBar = view.getByName("chest-health") as Phaser.GameObjects.Rectangle | null;
      if (healthBar && chest.maxHealth > 0) {
        healthBar.setVisible(chest.health < chest.maxHealth)
          .setScale(Math.max(chest.health / chest.maxHealth, 0.02), 1);
      }
    }
  }

  private syncObstacleDamage(
    terrain: readonly { id: string; health: number; maxHealth: number; hitRemainingSeconds: number }[],
    damagedIds: readonly string[],
    destroyedIds: readonly string[],
  ): void {
    const damaged = new Set(damagedIds);
    const destroyed = new Set(destroyedIds);
    for (const obstacle of this.simulation.arena.obstacles) {
      const view = this.children.getByName(`arena-obstacle:${obstacle.id}`);
      if (!(view instanceof Phaser.GameObjects.Sprite) && !(view instanceof Phaser.GameObjects.Rectangle)) continue;
      view.setVisible(true);
      if (view instanceof Phaser.GameObjects.Sprite) {
        const state = terrain.find((candidate) => candidate.id === obstacle.id);
        if (state) view.setFrame(obstacleFrameIndex(obstacle, state.health, state.maxHealth)).setAlpha(state.health <= 0 ? 0.78 : 1);
      } else if (view instanceof Phaser.GameObjects.Rectangle) {
        view.setVisible(!destroyed.has(obstacle.id)).setAlpha(damaged.has(obstacle.id) ? 0.48 : 1);
      }
      const state = terrain.find((candidate) => candidate.id === obstacle.id);
      if (!state) continue;
      let bar = this.children.getByName(`arena-obstacle-health:${obstacle.id}`) as Phaser.GameObjects.Rectangle | null;
      if (!bar) {
        bar = this.add.rectangle(0, 0, 30, 3, 0xe5493a).setOrigin(0, 0.5)
          .setDepth(worldDepth(obstacle.y) + 2)
          .setName(`arena-obstacle-health:${obstacle.id}`);
      }
      const ratio = state.maxHealth > 0 ? Math.max(0, state.health / state.maxHealth) : 0;
      bar.setPosition(obstacle.x * PIXELS_PER_METRE, (obstacle.y - 0.16) * PIXELS_PER_METRE)
        .setScale(Math.max(ratio, 0.001), 1)
        .setVisible(state.health < state.maxHealth && state.hitRemainingSeconds > 0 && state.health > 0)
        .setFillStyle(ratio <= 0.25 ? 0xff8a3d : 0xe5493a);
    }
  }

  private syncPickups(pickups: readonly ExperiencePickupSnapshot[]): void {
    const liveIds = new Set(pickups.map((pickup) => pickup.id));
    this.destroyMissing(this.pickupViews, liveIds);

    for (const pickup of pickups) {
      let view = this.pickupViews.get(pickup.id);
      if (!view) {
        // Static and small by creator direction: no shimmer flashing.
        view = this.useMarineArt
          ? this.add.sprite(0, 0, "pickups-v1", 0).setScale(0.42)
          : this.add.rectangle(0, 0, 8, 8, 0x58e6ef).setRotation(Math.PI / 4).setStrokeStyle(1, 0xffffff);
        view.setDepth(worldDepth(pickup.position.y) - 3);
        this.pickupViews.set(pickup.id, view);
      }
      view.setPosition(
        pickup.position.x * PIXELS_PER_METRE,
        pickup.position.y * PIXELS_PER_METRE,
      );
      view.setDepth(worldDepth(pickup.position.y) - 3);
    }
  }

  private createFenceViews(): void {
    const fence = this.simulation.arena.fence;
    if (!fence) {
      return;
    }
    for (const pylon of [fence.from, fence.to]) {
      const x = pylon.x * PIXELS_PER_METRE, y = pylon.y * PIXELS_PER_METRE;
      const tower = this.add.graphics().setDepth(worldDepth(pylon.y));
      tower.fillStyle(0x030f1a,.9).fillEllipse(x,y+8,26,12)
        .fillStyle(0x263a49).fillRoundedRect(x-9,y-9,18,22,4)
        .lineStyle(2,0x92acbf).strokeRoundedRect(x-9,y-9,18,22,4)
        .fillStyle(0x082431).fillCircle(x,y,7)
        .lineStyle(2,0x32cef7).strokeCircle(x,y,6)
        .fillStyle(0xcaffff).fillCircle(x,y,3);
    }
    const sx = fence.switchPosition.x * PIXELS_PER_METRE, sy = fence.switchPosition.y * PIXELS_PER_METRE;
    this.fenceSwitch = this.add.rectangle(sx,sy,21,21,0x167c70)
      .setAngle(45).setStrokeStyle(2,0xb4e8ef).setDepth(641);
    this.add.graphics().setDepth(642).fillStyle(0xffffff)
      .fillPoints([{x:sx+1,y:sy-9},{x:sx-6,y:sy+1},{x:sx,y:sy+1},
        {x:sx-1,y:sy+9},{x:sx+6,y:sy-2},{x:sx+1,y:sy-2}].map(p=>new Phaser.Math.Vector2(p.x,p.y)),true);
    this.fenceLine = this.add.graphics().setDepth(640);
    this.fencePrompt = this.add.text(
      fence.switchPosition.x * PIXELS_PER_METRE,
      fence.switchPosition.y * PIXELS_PER_METRE - 24,
      "E — ELECTRIC FENCE",
      { color: "#b8ffd9", fontFamily: "monospace", fontSize: "11px" },
    ).setOrigin(0.5).setDepth(1900).setVisible(false);
  }

  /**
   * The world-object interact prompt. Follows the object rather than sitting in
   * the HUD, because the thing being acted on is in the world and a corner
   * label would not say *which* crate. The bar underneath is the hold progress
   * the simulation already computes, so the two cannot disagree.
   */
  private syncInteractPrompt(snapshot: CombatSnapshot): void {
    const prompt = snapshot.worldInteractionPrompt;
    if (!this.interactPrompt) {
      this.interactPrompt = this.add.text(0, 0, "", {
        color: "#ffe9b8", fontFamily: "monospace", fontSize: "11px",
      }).setOrigin(0.5).setDepth(1900).setVisible(false);
      this.interactProgress = this.add.rectangle(0, 0, 1, 3, 0xffd36b)
        .setOrigin(0, 0.5).setDepth(1901).setVisible(false);
    }
    if (!prompt) {
      this.interactPrompt.setVisible(false);
      this.interactProgress?.setVisible(false);
      return;
    }

    const x = prompt.position.x * PIXELS_PER_METRE;
    const y = prompt.position.y * PIXELS_PER_METRE - 26;
    this.interactPrompt
      .setPosition(x, y)
      .setText(`${this.interactKeyLabel()} — ${prompt.verb}`)
      .setVisible(true);

    const width = 44;
    this.interactProgress
      ?.setPosition(x - width / 2, y + 11)
      .setSize(Math.max(1, width * Math.min(1, Math.max(0, prompt.progress))), 3)
      .setVisible(prompt.holding);
  }

  private interactKeyLabel(): string {
    return this.controls?.activeInputDevice === "gamepad" ? "X" : "E";
  }

  private syncFence(snapshot: CombatSnapshot): void {
    const fence = snapshot.fence;
    if (!fence || !this.fenceSwitch || !this.fenceLine || !this.fencePrompt) {
      return;
    }
    this.fenceSwitch.setFillStyle(fence.active ? 0xd17a18 : fence.ready ? 0x167c70 : 0x344256)
      .setAlpha(fence.ready || fence.active ? 1 : .55);
    const beat = fence.active && !this.settings.reducedMotionEnabled ? Math.floor(this.time.now/65) : -1;
    this.fencePrompt.setVisible(fence.ready && fence.playerNearSwitch && !fence.active);
    const key = beat*4 + Number(fence.ready)*2 + Number(fence.active);
    if(this.fenceLine.getData("frame")===key) return;
    const beam = this.fenceLine.setData("frame",key).clear();
    const {from,to} = this.simulation.arena.fence!;
    const x = from.x*PIXELS_PER_METRE, y = from.y*PIXELS_PER_METRE;
    const dx = (to.x-from.x)*PIXELS_PER_METRE, dy = (to.y-from.y)*PIXELS_PER_METRE;
    if (fence.active) {
      beam.lineStyle(9,0x28caff,.32).lineBetween(x,y,x+dx,y+dy);

      for(let strand=0;strand<2;strand++){
        beam.lineStyle(2,strand?0xccffff:0x47cfff,.95).beginPath().moveTo(x,y);
        for(let i=1;i<=28;i++){
          const offset = i===28 ? 0 : Math.sin(i*17+beat*5+strand*2)*5;
          beam.lineTo(x+dx*i/28+(dy?offset:0),y+dy*i/28+(dx?offset:0));
        }
        beam.strokePath();
      }
    } else {
      beam.lineStyle(1,fence.ready?0x7eeeff:0x7b8796,.5);
      for(let i=0;i<32;i+=2) beam.lineBetween(x+dx*i/32,y+dy*i/32,x+dx*(i+1)/32,y+dy*(i+1)/32);
    }
  }

  /**
   * Arrow keys / WASD / left stick move the highlight, Enter / Space / pad A
   * confirms, and digits 1–3 pick directly. Runs before the simulation step
   * so a confirm applies on the same frame.
   */
  private destroyMissing<K, T extends Phaser.GameObjects.GameObject>(
    views: Map<K, T>,
    liveIds: ReadonlySet<K>,
  ): void {
    for (const [id, view] of views) {
      if (!liveIds.has(id)) {
        view.destroy();
        views.delete(id);
      }
    }
  }
}

function readStartingWeaponCount(): number {
  const rawCount = new URLSearchParams(window.location.search).get("weapons");
  if (rawCount === null || rawCount.trim() === "") {
    return 1;
  }

  return clampWeaponCount(Number(rawCount));
}

function readStartingWeaponIds(): readonly WeaponId[] | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get("scenario") === "weapon-review") {
    const reviewPage = weaponReviewPage(params);
    if (reviewPage) return reviewPage;
  }
  const raw = params.get("loadout")?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "vertical") return VERTICAL_SLICE_WEAPON_IDS;
  if (raw === "patrol") return ["patrol-blade"];
  if (raw === "bolt") return ["bolt-carbine"];
  if (raw === "bulwark") return ["bulwark-rotary-cannon"];
  if (raw === "grenade") return ["grenade-tube"];
  const ids = raw.split(",").map((value) => value.trim())
    .filter((value): value is WeaponId => value in WEAPON_CATALOG);
  return ids.length > 0 ? ids.slice(0, 12) : null;
}

/**
 * `?worldobjects=<arena-theme-id>` furnishes the Quick Drop yard from that
 * theme's world-object family — the review route for placement, hazards and the
 * Fuel Cell without walking an expedition to the right node.
 */
function readRunSeed(expeditionContext: ExpeditionCombatContext | null): number {
  if (expeditionContext) return expeditionContext.encounter.seed;
  // `?daily=YYYY-MM-DD` is the shared seed for that local day, whoever plays it.
  const daily = new URLSearchParams(window.location.search).get("daily");
  if (isDailyKey(daily)) return dailySeed(daily);
  const parameter = new URLSearchParams(window.location.search).get("seed");
  const requested = parameter === null ? Number.NaN : Number(parameter);
  if (Number.isSafeInteger(requested)) return requested;
  const values = new Uint32Array(1);
  globalThis.crypto?.getRandomValues?.(values);
  return values[0] || (Date.now() >>> 0);
}

/**
 * The Daily scores only on its own day. A shared link to last Tuesday replays
 * Tuesday's waves but must not backfill a streak, so it plays as a Quick Drop.
 * The key is read once when the scene is built, so a run that crosses midnight
 * still belongs to the day it started.
 */
function readScoredDailyKey(expeditionContext: ExpeditionCombatContext | null): string | null {
  if (expeditionContext) return null;
  const params = new URLSearchParams(window.location.search);
  const daily = params.get("daily");
  if (!isDailyKey(daily) || daily !== localDayKey(Date.now())) return null;
  // Review routes that happen to carry ?daily= are still review routes.
  if (params.has("scenario") || params.has("stress")) return null;
  return daily;
}

function readWorldObjectTheme(): string | undefined {
  return new URLSearchParams(window.location.search).get("worldobjects")?.trim() || undefined;
}

function readMarineArtPreview(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get("hero") === "scout") return params.get("art") !== "placeholder";
  if (params.get("hero") === "tactician") return params.get("art") === "c3";
  return params.get("hero") === "assault"
    ? params.get("art") === "c3"
    : params.get("art") !== "placeholder";
}

function readHeroPreview(): HeroDefinition["id"] | null {
  const hero = new URLSearchParams(window.location.search).get("hero");
  // Previously listed four heroes by hand and left out the Medic, so a Medic
  // "retry this seed" link silently started whichever hero the save held.
  return isHeroId(hero) ? hero : null;
}

function readPerkPreview(): PerkId | null {
  const perk = new URLSearchParams(window.location.search).get("perk");
  return isPerkId(perk) ? perk : null;
}

function readMarineHelmetPreview(hero: HeroDefinition["id"]): boolean {
  const params = new URLSearchParams(window.location.search);
  return hero !== "tactician" && hero !== "scout" && params.get("helmet") !== "0";
}

function normalizeDirection(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : { x: 1, y: 0 };
}

function readReadabilityRims(): boolean {
  return new URLSearchParams(window.location.search).get("rims") === "1";
}

function readStressProfile(): 4 | 12 | null {
  const stress = Number(new URLSearchParams(window.location.search).get("stress"));
  return stress === 4 || stress === 12 ? stress : null;
}

function readScenario(): CombatScenario | null {
  const scenario = new URLSearchParams(window.location.search).get("scenario");
  return scenario === "slime-spitter" || scenario === "carapace-elite" || scenario === "ironhide-abomination" || scenario === "splitcaller-weaver" || scenario === "voltaic-warden" || scenario === "siege-crusher" || scenario === "brood-warden" || scenario === "rift-stalker" || scenario === "synapse-herald" || scenario === "assembly-prime" || scenario === "storm-regent" || scenario === "abomination-prime" || scenario === "the-choir" || scenario === "foundry-sovereign" || scenario === "infected-survivor" || scenario === "corrupted-marine" || scenario === "abomination" || scenario === "corrupted-human" || scenario === "nest-weaver" || scenario === "storm-savant" || scenario === "scrap-skitterer" || scenario === "arc-warden" || scenario === "cyborg-reclaimer" || scenario === "foundry-fabricator" || scenario === "ripper" || scenario === "razor-scuttler" || scenario === "quillback" || scenario === "spinewheel" || scenario === "tether-bloom" || scenario === "escort-objective" || scenario === "deny-objective" || scenario === "collect-objective" || scenario === "bastion-eater" || scenario === "density-capacity" || scenario === "aurum-hoarder" || scenario === "scrap-shop" || scenario === "weapon-gate" || scenario === "weapon-review" || scenario === "powerup-identity" || scenario === "level-up-review" || scenario === "stat-card-review" || scenario === "batch-j"
    ? scenario
    : null;
}

function readDebugMode(): boolean {
  return new URLSearchParams(window.location.search).get("debug") === "1";
}

function readUraniumLab(): { kit: boolean; active: boolean } {
  const params = new URLSearchParams(window.location.search);
  return {
    kit: params.get("kit") === "uranium",
    active: params.get("buff") === "uranium",
  };
}

/**
 * `?theme=<id>` pins a specific arena theme for review; otherwise each page
 * load draws one from the pool, previewing the expedition map's per-node
 * background variety.
 */
function resolveArenaTheme(runSeed: number, convoy: boolean) {
  const params = new URLSearchParams(window.location.search);
  const requested = arenaThemeById(params.get("theme"));
  if (requested) {
    const worldSeed = Number(params.get("worldseed"));
    const seed = Number.isFinite(worldSeed) ? worldSeed : 0;
    if (convoy && (requested.id === "bastion-standard" || requested.id === "bastion-logistics")) {
      return { ...requested, floorTexture:"convoy-deck", floorTileSpan:8, floorFrameCount:8 };
    }
    const surfaceSelected = surfaceFrontierTheme(requested, seed, params.get("biome"));
    const starshipSelected = starshipTransitTheme(surfaceSelected, seed, params.get("room"));
    const selected = bastionFloorPilot(containmentUnderworldTheme(starshipSelected, seed, params.get("room")), params.get("floorpilot"));
    return Number.isFinite(worldSeed) ? arenaThemeVariant(selected, worldSeed) : selected;
  }
  // Derived from the run seed, never from Math.random(): an arena the player
  // cannot name is an arena they cannot report a bug in or ask a friend to try,
  // and it was the only unseeded draw left in the game.
  return pickArenaTheme(runSeed);
}

function createSaveStore(): LocalSaveStore {
  return createLocalSaveStore(typeof window !== "undefined" ? window : null);
}

interface ExpeditionCombatContext {
  run: ExpeditionRun;
  encounter: ExpeditionEncounterDescriptor;
}

function readExpeditionContext(store: LocalSaveStore): ExpeditionCombatContext | null {
  const params = new URLSearchParams(window.location.search);
  if(params.has("sortie")){
    const r=readFleet(store).run;
    if(r?.fight&&sortieKey(r)===params.get("sortie")){
      if(r.mode==="Ironman"){
        const valid=sessionStorage.getItem("exodus-iron")===sortieKey(r);
        sessionStorage.removeItem("exodus-iron");
        if(!valid){location.replace("?exodus=1");return null}
      }
      return combatContext(r);
    }
    location.replace("?exodus=1");
    return null;
  }
  if (params.get("expedition") !== "1") return null;
  const nodeId = Number(params.get("node"));
  const saved = store.load().expedition;
  if (!saved || !Number.isInteger(nodeId) || saved.currentNodeId !== nodeId) return null;
  const run = resumeExpeditionRun({
    mapSeed: saved.mapSeed,
    chartVersion: saved.chartVersion,
    finale: saved.finale,
    threatTier: normalizeThreatTier(saved.threatTier),
    currentNodeId: saved.currentNodeId,
    clearedNodeIds: saved.clearedNodeIds,
    build: saved.build,
    metrics: saved.metrics,
  });
  if (!run || run.state.clearedNodeIds.includes(nodeId)) return null;
  const node = expeditionNodeById(run.map, nodeId);
  if (!node) return null;
  // An Event node's ambush outcome routes here as a synthesized one-wave combat.
  const ambush = saved.pendingAmbush ?? Number(params.get("ambush"));
  if ((node.type === "event" || node.type === "shrine") && Number.isFinite(ambush) && ambush > 0) {
    return { run, encounter: ambushEncounterForNode(run.state.mapSeed, node, ambush, run.state.threatTier) };
  }
  return { run, encounter: expeditionEncounterForNode(run.state.mapSeed, node, run.state.threatTier) };
}

/**
 * URL overrides for shake, sound, damage, timers, and autofire persist into local settings
 * until a proper settings screen exists; absent parameters leave stored values
 * untouched.
 */
function applySettingOverrides(store: LocalSaveStore) {
  const params = new URLSearchParams(window.location.search);
  const overrides: Partial<GameSettings> = {};
  const shake = params.get("shake");
  if (shake === "0" || shake === "1") overrides.screenShakeEnabled = shake === "1";
  const flash = params.get("flash");
  if (flash === "0" || flash === "1") overrides.reducedFlashEnabled = flash === "0";
  const sound = params.get("sound");
  if (sound === "0" || sound === "1") overrides.soundEnabled = sound === "1";
  const damage = params.get("damage");
  if (damage === "0" || damage === "1") overrides.damageNumbersEnabled = damage === "1";
  const timers = params.get("timers");
  if (timers === "0" || timers === "1") overrides.cooldownTimersEnabled = timers === "1";
  const autoFire = params.get("autofire");
  if (autoFire === "0" || autoFire === "1") overrides.autoFireEnabled = autoFire === "1";
  const speed = Number(params.get("gamespeed"));
  if (speed === 0.75 || speed === 1 || speed === 1.25) overrides.gameSpeedMultiplier = speed;
  const aimAssistParameter = params.get("aimassist");
  const aimAssist = Number(aimAssistParameter);
  if (aimAssistParameter !== null && Number.isFinite(aimAssist) && aimAssist >= 0 && aimAssist <= 1) {
    overrides.aimAssistStrength = aimAssist;
  }
  const uiScale = Number(params.get("uiscale"));
  if (uiScale === 0.8 || uiScale === 1 || uiScale === 1.2) overrides.uiScale = uiScale;
  const radarSize = Number(params.get("radarsize"));
  if (radarSize === 0.75 || radarSize === 1 || radarSize === 1.25) overrides.radarSize = radarSize;
  const threats = params.get("threats");
  if (threats === "off" || threats === "threats" || threats === "all") {
    overrides.offscreenThreatIndicators = threats;
  }
  const vibrationParameter = params.get("vibration");
  const vibration = Number(vibrationParameter);
  if (vibrationParameter !== null && Number.isFinite(vibration) && vibration >= 0 && vibration <= 1) {
    overrides.gamepadVibrationStrength = vibration;
  }
  const palette = params.get("palette");
  if (
    palette === "standard"
    || palette === "deuteranopia"
    || palette === "protanopia"
    || palette === "tritanopia"
  ) {
    overrides.colorVisionMode = palette;
  }
  const effects = params.get("effects");
  if (effects === "auto" || effects === "high" || effects === "medium" || effects === "low") {
    overrides.effectQuality = effects;
  }
  return Object.keys(overrides).length > 0
    ? store.updateSettings(overrides).settings
    : store.load().settings;
}

function createSimulation(
  startingWeaponCount: number,
  stressProfile: 4 | 12 | null,
  startingWeaponIds: readonly WeaponId[] | null,
  scenario: CombatScenario | null,
  uraniumLab: { kit: boolean; active: boolean },
  expeditionContext: ExpeditionCombatContext | null,
  perkId: PerkId | null,
  heroId: HeroDefinition["id"],
  autoFireEnabled: boolean,
  armoryStartingWeaponId: WeaponId | null,
  transformationPreview: TransformationAffinityState | null,
  runSeed: number,
): CombatSimulation {
  const armoryLoadout = startingWeaponIds === null
    && stressProfile === null
    && scenario === null
    && expeditionContext?.run.state.build == null
    && armoryStartingWeaponId !== null
    ? [armoryStartingWeaponId]
    : undefined;
  const params = new URLSearchParams(window.location.search);
  // Dedicated pause and terrain previews must open directly on the requested panel.
  return new CombatSimulation({
    fieldRules:expeditionContext?
      (expeditionContext.run.state.chartVersion===2&&(!expeditionContext.run.state.build||!!expeditionContext.run.state.build.fieldRecord)):
      isDailyKey(params.get("daily"))?params.get("daily")!>="2026-12-19":params.get("armoury")==="legacy"?false:undefined,
    quickDrop: !isDailyKey(params.get("daily")) && !params.has("pausepreview")
      && !readWorldObjectTheme() && !params.has("theme"),
    worldObjectTheme: readWorldObjectTheme(),
    startingWeaponCount,
    startingWeaponIds: expeditionContext?.encounter.exodus?.kit?[expeditionContext.encounter.exodus.kit]:startingWeaponIds ?? undefined,
    armoryChoice: armoryLoadout?.[0],
    reviewWeaponIds: weaponReviewPage(window.location.search) ?? undefined,
    stressProfile: stressProfile ?? undefined,
    scenario: scenario ?? undefined,
    startingUraniumKit: uraniumLab.kit,
    startWithUraniumBuff: uraniumLab.active,
    seed: runSeed,
    expeditionEncounter: expeditionContext?.encounter,
    startingBuild: expeditionContext?.run.state.build,
    perkId: expeditionContext?.encounter.exodus?.weekly?"perk-veteran":perkId,
    heroId,
    autoFireEnabled,
    startingTransformation: expeditionContext === null ? transformationPreview ?? undefined : undefined,
  });
}

function readTransformationPreview(): TransformationAffinityState | null {
  const requested = new URLSearchParams(window.location.search).get("transformation");
  const selection = requested === "drone-controller"
    ? { pathId: "cybernetic-ascension" as const, choiceId: "auxiliary-drone" as const }
    : requested === "gravity-adept"
      ? { pathId: "void-initiation" as const, choiceId: "gravity-adept" as const }
      : null;
  if (!selection) return null;
  let state = createTransformationAffinityState();
  for (let rank = 0; rank < 3; rank += 1) {
    const result = applyTransformationChoice(state, selection.pathId, selection.choiceId);
    if (!result.ok) return null;
    state = result.state;
  }
  return state;
}

function statusColor(status: string): number {
  switch (status) {
    case "blaze": return 0xff9a52;
    case "overload": return 0x9be8ff;
    case "freeze": return 0x9ad9ff;
    case "corrode": return 0xb9ef62;
    default: return 0xffffff;
  }
}

function statusOverlayFrame(status: string, nowMilliseconds: number): number {
  switch (status) {
    case "blaze": return Math.floor(nowMilliseconds / 90) % 4;
    case "overload": return 4 + Math.floor(nowMilliseconds / 72) % 4;
    case "corrode": return 8 + Math.floor(nowMilliseconds / 260) % 4;
    case "freeze": return 12 + Math.floor(nowMilliseconds / 420) % 3;
    default: return 15;
  }
}

function powerupColor(type: PowerupType): number {
  switch (type) {
    case "overcharge": return 0xffa31a;
    case "aegis": return 0x68e4e8;
    case "adrenaline": return 0xff5f5f;
    case "magnet-pulse": return 0x8fb8ff;
    case "uranium-core-rounds": return 0xb9ef62;
    case "medkit": return 0xff6b7d;
    case "siege-loader": return 0xc9862f;
    case "phase-jacket": return 0x5adfe0;
    case "hunter-optics": return 0xe8b24a;
    case "breakout": return 0x6ce9df;
    case "lifeline": return 0x6ce9df;
    case "hunter-rush": return 0x6ce9df;
    case "scrap-run": return 0x6ce9df;
    case "holdfast": return 0x6ce9df;
    case "shock-trooper": return 0x6ce9df;
    case "last-orders": return 0x6ce9df;
    case "fire-mission": return 0x6ce9df;
    case "last-stand-stimulant": return 0xff4d5e;
    case "emp-charge": return 0x8fd8ff;
    case "butchers-serum": return 0xff5f5f;
  }
}

function statusEffectFrame(status: string): number {
  switch (status) {
    case "blaze": return 0;
    case "overload": return 1;
    case "freeze": return 2;
    case "corrode": return 3;
    default: return 4;
  }
}

function weaponColor(weaponId: WeaponId): number {
  switch (weaponId) {
    case "scattergun": return 0xff9a72;
    case "arc-carbine": return 0x68e4e8;
    case "patrol-blade": return 0xffd08a;
    case "bolt-carbine": return 0x94efff;
    case "injector-carbine": return 0x78f0b0;
    case "bulwark-rotary-cannon": return 0xff9b42;
    case "grenade-tube": return 0xffb23f;
    // Weapons released 26 July 2026 have no authored colour yet. Falling back
    // to ivory made thirteen of twenty-one weapons render identically; their
    // damage type at least separates fire/shock/cryo/toxic on sight.
    default: return DAMAGE_TYPE_COLOURS[WEAPON_CATALOG[weaponId].damageType];
  }
}

function projectileHaloColor(weaponId: WeaponId): number {
  const damageType = WEAPON_CATALOG[weaponId].damageType;
  if (damageType === "fire") return 0x5b2415;
  if (damageType === "cryo") return 0x173b52;
  if (damageType === "shock") return 0x251d4b;
  if (damageType === "toxic") return 0x263d1c;
  return 0x171b22;
}

type WeaponBodyAssetId = "service-rifle-v1" | "marauder-ar-v1" | "scattergun-v1" | "arc-carbine-v1" | "patrol-blade-v1" | "bolt-carbine-v1" | "injector-carbine-v1" | "bulwark-rotary-cannon-v1" | "grenade-tube-v1";

/**
 * Body sprite for a weapon in the ring. Exhaustive on purpose: this was an
 * if-chain with a silent `return "service-rifle-v1"` fallback, which meant every
 * weapon added since Batch I quietly rendered as a rifle and nothing said so.
 * Adding weapon 22 without a decision here is now a type error.
 *
 * The thirteen released on 26 July 2026 still borrow a body — but the borrow is
 * *chosen* (blade tools take the Patrol Blade, shells take the Grenade Tube),
 * and each `PLACEHOLDER` line is a standing note of what art is outstanding.
 */
const WEAPON_BODY_ASSETS: Readonly<Record<WeaponId, WeaponBodyAssetId>> = Object.freeze({
  "bastion-service-rifle": "service-rifle-v1",
  "marauder-ar": "marauder-ar-v1",
  scattergun: "scattergun-v1",
  "needle-storm": "scattergun-v1",
  "cinder-fan": "scattergun-v1",
  "arc-carbine": "arc-carbine-v1",
  "cold-snap": "arc-carbine-v1",
  "ion-net": "arc-carbine-v1",
  "patrol-blade": "patrol-blade-v1",
  "bolt-carbine": "bolt-carbine-v1",
  "sunray": "bolt-carbine-v1",
  "pulse-driver": "bolt-carbine-v1",
  "ice-pick": "bolt-carbine-v1",
  "injector-carbine": "injector-carbine-v1",
  "bulwark-rotary-cannon": "bulwark-rotary-cannon-v1",
  "grenade-tube": "grenade-tube-v1",
  "thunderhead": "grenade-tube-v1",
  "caustic-shell": "grenade-tube-v1",
  "bunker-buster": "grenade-tube-v1",
  "cryo-mortar": "grenade-tube-v1",
  // PLACEHOLDER — art pending. Long guns read as the rifle.
  railspike: "service-rifle-v1",
  "flechette-rail": "service-rifle-v1",
  "fission-lance": "service-rifle-v1",
  "seeker-swarm": "service-rifle-v1",
  "storm-chaser": "service-rifle-v1",
  "torchline": "service-rifle-v1",
  "frostbite-array": "service-rifle-v1",
  "shock-web": "service-rifle-v1",
  "basilisk": "service-rifle-v1",
  "meteor-rack": "service-rifle-v1",
  "concussion-drum": "service-rifle-v1",
  "glacier-drill": "service-rifle-v1",
  "breach-pistol": "service-rifle-v1",
  "hive-cloud": "service-rifle-v1",
  "solstice": "service-rifle-v1",
  "voltage-driver": "service-rifle-v1",
  "needle-choir": "service-rifle-v1",
  "spore-mine": "service-rifle-v1",
  "frost-wasp": "service-rifle-v1",
  "arc-saw": "service-rifle-v1",
  "sun-wheel": "service-rifle-v1",
  "winter-axe": "service-rifle-v1",
  "venom-shiv": "service-rifle-v1",
  "thunder-pike": "service-rifle-v1",
  "reactor-vent": "service-rifle-v1",
  "polar-beam": "service-rifle-v1",
  "shard-battery": "service-rifle-v1",
  "wisp-battery": "service-rifle-v1",
  "brood-dart": "service-rifle-v1",
  "cryo-lance": "service-rifle-v1",
  flamethrower: "service-rifle-v1",
  // PLACEHOLDER — art pending. Shells and orbs read as the launcher.
  "event-horizon": "grenade-tube-v1",
  // PLACEHOLDER — art pending. Everything held at arm's length reads as a blade.
  "tesla-coil": "arc-carbine-v1",
  sawblade: "patrol-blade-v1",
  "combat-knife": "patrol-blade-v1",
  machete: "patrol-blade-v1",
  "fire-axe": "patrol-blade-v1",
  "shock-baton": "patrol-blade-v1",
  "breaching-maul": "patrol-blade-v1",
  "plasma-saber": "patrol-blade-v1",
  // PLACEHOLDER — art pending (elemental balance pass, 31 July 2026). Borrows
  // follow the same rule as above: shells to the launcher, long guns to the
  // rifle, held edges to the blade.
  "corrosive-lobber": "grenade-tube-v1",
  "tether-harpoon": "grenade-tube-v1",
  "scourge-repeater": "service-rifle-v1",
  "bile-lance": "service-rifle-v1",
  "hoarfrost-scatter": "scattergun-v1",
  "glacier-ward": "arc-carbine-v1",
  "rime-cleaver": "patrol-blade-v1",
  emberlance: "grenade-tube-v1",
  "storm-coil-beam": "service-rifle-v1",
  "blight-scythe": "patrol-blade-v1",
  // PLACEHOLDER — art pending. A stake in hand reads closest to the launcher.
  "sentry-stake": "grenade-tube-v1",
  // Internal transformation entity; never rendered in the held-weapon ring.
  "auxiliary-drone": "arc-carbine-v1",
});

function weaponAssetId(weaponId: WeaponId): WeaponBodyAssetId {
  return WEAPON_BODY_ASSETS[weaponId];
}

/**
 * Weapons drawn with the Patrol Blade body — and therefore its swing animation
 * and arc sweep. Every close-quarters tool plus the Sawblade until each has art.
 */
function usesBladeBody(weaponId: WeaponId): boolean {
  return WEAPON_BODY_ASSETS[weaponId] === "patrol-blade-v1";
}

function isProductionWeaponSheet(weaponId: WeaponId): weaponId is "bolt-carbine" | "injector-carbine" | "bulwark-rotary-cannon" | "grenade-tube" | "event-horizon" {
  return weaponId === "bolt-carbine" || weaponId === "injector-carbine" || weaponId === "bulwark-rotary-cannon" || weaponId === "grenade-tube" || weaponId === "event-horizon";
}

function applyManifestOrigin(
  view: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  assetId: GameAssetId,
): void {
  const asset = GAME_ASSETS[assetId];
  view.setOrigin(asset.pivot.x, asset.pivot.y);
}

function setSpriteFrameIfAvailable(
  sprite: Phaser.GameObjects.Sprite | null,
  frame: number,
): void {
  if (sprite && sprite.texture.key !== "__MISSING" && sprite.texture.has(String(frame))) {
    sprite.setFrame(frame);
  }
}

function createManifestSprite(
  scene: Phaser.Scene,
  assetId: GameAssetId,
): Phaser.GameObjects.Sprite {
  const sprite = scene.add.sprite(0, 0, assetId, 0);
  applyManifestOrigin(sprite, assetId);
  return sprite;
}

function threatIndicatorWeight(enemy: EnemySnapshot): number {
  if (enemy.rank === "boss") return 5;
  if (enemy.rank === "mini-boss") return 4;
  if (enemy.rank === "elite") return 3;
  return enemy.threatClass === "specialist" ? 2 : 1;
}

function distanceSquared(left: { x: number; y: number }, right: { x: number; y: number }): number {
  return (left.x - right.x) ** 2 + (left.y - right.y) ** 2;
}

/**
 * High-resolution source sheets may retain a smaller gameplay footprint.
 * Phaser slices at `frameWidth`; this scale restores the manifest's logical
 * size without making display resolution alter collision or encounter space.
 */
function manifestSourceScale(assetId: string): number {
  if (!(assetId in GAME_ASSETS)) return 1;
  const asset = GAME_ASSETS[assetId as GameAssetId];
  if (asset.kind !== "spritesheet") return 1;
  return asset.logicalWidth / asset.frameWidth;
}

const contactByType=new Map(contacts.map(c=>[c.id,c]));
