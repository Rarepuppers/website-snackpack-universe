import type { GameProgress, GameSettings } from "../save/LocalSaveStore";
import { dailyLabel, dailyStreak } from "../run/DailyDrop";
import type { HeroDefinition } from "../hero/HeroDefinition";
import { isHeroId } from "../hero/HeroCatalog";
import type { DisplayCapabilities } from "../rendering/DisplayCapabilities";
import { PERK_CATALOG, unlockedPerkIds, type PerkId } from "../perks/perkCatalog";
import {
  DEFAULT_CONTROL_BINDINGS,
  GAMEPAD_BINDABLE_ACTIONS,
  KEYBOARD_BINDABLE_ACTIONS,
  gamepadBindingLabel,
  keyboardBindingLabel,
  type ControlBindings,
  type GamepadBindableAction,
  type KeyboardBindableAction,
} from "../input/ControlBindings";
import {
  THREAT_TIERS,
  unlockedThreatTiers,
  type ThreatTier,
} from "../expedition/ThreatTier";
import {
  ARMORY_NODES,
  SCOUT_DEPLOYMENT_RELEASED,
  canPurchaseArmoryNode, freeClearanceAvailable,
  canSelectArmoryNode,
  commandMarksBalance,
  isHeroDeploymentUnlocked,
  type ArmoryNodeId,
} from "../progression/ArmoryProgression";

/**
 * Front-end shell screen flow (Task 37 behavior gate).
 *
 * A pure, unit-testable state machine: the Phaser shell scene feeds it
 * navigation intents and renders whatever state it reports. Side effects
 * (persisting a setting, starting the run, opening an external page) are
 * returned as effects so presentation and rules stay separate, matching the
 * simulation/presentation boundary used by combat.
 */
export type ShellScreen =
  | "title"
  | "menu"
  | "how-to-play"
  | "settings"
  | "controls"
  | "lab"
  | "records"
  | "armory"
  | "character-select"
  | "threat-select";

export type ShellIntent = "up" | "down" | "left" | "right" | "confirm" | "back";

/** What the character-select screen is choosing a hero for. */
export type ShellRunMode = "expedition" | "quick-drop" | "daily";

export function isShellRunMode(value: unknown): value is ShellRunMode {
  return value === "expedition" || value === "quick-drop" || value === "daily";
}

export type ShellEffect =
  | { type: "start-run"; mode: ShellRunMode; heroId: HeroDefinition["id"]; perkId: PerkId; threatTier: ThreatTier }
  | { type: "open-url"; url: string }
  | { type: "set-setting"; key: keyof GameSettings; value: GameSettings[keyof GameSettings] }
  | { type: "capture-binding"; device: "keyboard" | "gamepad"; action: KeyboardBindableAction | GamepadBindableAction }
  | { type: "purchase-armory-node"; nodeId: ArmoryNodeId }
  | { type: "select-armory-node"; nodeId: ArmoryNodeId }
  | { type: "transfer-save"; operation: "export" | "import" };

export interface MenuCard {
  id: "daily" | "quick-drop" | "expedition" | "armory" | "how-to-play" | "settings" | "codex" | "records"
    | "arcade" | "lab";
  label: string;
}

/**
 * The player's main menu, three cards to a row. The three ways to play lead.
 *
 * LAB is not here: it lists review scenarios for every boss and the art gallery,
 * which spoils the late game and reads as unfinished. It is appended only for a
 * `?lab=1` or `?flow=lab` session, or `?screen=title&debug=1` (a bare `?debug=1`
 * is a combat review parameter and routes to combat). See `menuCardsFor`.
 */
export const MENU_CARDS: readonly MenuCard[] = Object.freeze([
  { id: "daily", label: "DAILY DROP" },
  { id: "quick-drop", label: "QUICK DROP" },
  { id: "expedition", label: "EXPEDITION" },
  { id: "armory", label: "ARMORY" },
  { id: "records", label: "RECORDS" },
  { id: "codex", label: "CODEX" },
  { id: "how-to-play", label: "HOW TO PLAY" },
  { id: "settings", label: "SETTINGS" },
  { id: "arcade", label: "MORE GAMES" },
]);

export const MENU_COLUMNS = 3;

/**
 * One short line per card, written for players. These replaced developer notes
 * ("Quick Drop until the starchart lands", "Persisted immediately to local save")
 * that had been shipping on the main menu.
 */
export function menuCardSubtitle(
  card: MenuCard,
  progress: GameProgress,
  saveAvailable: boolean,
  today: string,
): string {
  switch (card.id) {
    case "daily": {
      const record = progress.daily[today];
      const streak = dailyStreak(progress.daily, today, progress.dailyParticipation);
      const streakText = streak > 1 ? `  •  ${streak}-day streak` : "";
      const result = !record ? "same waves for all" : record.cleared ? "cleared" : `best wave ${record.bestWave}`;
      return `${dailyLabel(today)}  •  ${result}${streakText}`;
    }
    case "quick-drop": return "10 waves  •  about 10 minutes";
    case "expedition": return "6 sectors + final gate  •  one life";
    case "armory": return `${progress.commandMarksLifetime} command marks earned`;
    case "records": return `Runs ${progress.runsFinished}  •  Wins ${progress.victories}  •  Kills ${progress.totalKills}`;
    case "codex": return "Weapons, enemies and status effects";
    case "how-to-play": return "Controls and modes";
    case "settings": return saveAvailable ? "Audio, controls, display" : "Changes last until you close the tab";
    case "arcade": return "Back to the SnackPack arcade";
    case "lab": return "Review routes (debug)";
  }
}

/** Leaves the game for the site's arcade hub. Same-site, not a funnel into an app store. */
export const ARCADE_URL = "/play/";

export function menuCardsFor(labEnabled: boolean): readonly MenuCard[] {
  return labEnabled ? [...MENU_CARDS, { id: "lab", label: "LAB" }] : MENU_CARDS;
}

export const HOW_TO_PLAY_PAGES: readonly { title: string; body: string }[] = Object.freeze([
  {
    title: "MOVE AND SURVIVE",
    body: "WASD or left stick moves. Mouse or right stick aims.\nSPACE rolls with a short invulnerability window.\nEach hero has a passive; read it on the character screen.",
  },
  {
    title: "YOUR ARSENAL",
    body: "Weapons follow your Auto-fire / Manual setting; T or pad-R3 toggles it in combat.\nR fires the ultimate. Q uses your carried kit.\nAutonomous support weapons keep their own cadence in either mode.",
  },
  {
    title: "DAMAGE AND STATUS",
    body: "Fire builds Blaze. Shock builds Overload. Cryo builds Freeze.\nToxic builds Corrode. Buildup at the threshold applies the status.\nDamage numbers share the same colour language.",
  },
  {
    title: "THREE WAYS TO PLAY",
    body: "Quick Drop: ten waves, one life, about ten minutes.\nDaily Drop: a shared daily seed; builds and assistance may differ.\nExpedition: six sectors, then the final gate. Autosaves between stops.",
  },
]);

export function howToPlayPages(bindings: ControlBindings): readonly { title: string; body: string }[] {
  const move = [bindings.keyboard.moveUp, bindings.keyboard.moveLeft, bindings.keyboard.moveDown, bindings.keyboard.moveRight]
    .map(keyboardBindingLabel).join("");
  return [
    { title: "MOVE AND SURVIVE", body: `${move} or left stick moves. Mouse or right stick aims.\n${keyboardBindingLabel(bindings.keyboard.evade)} / ${gamepadBindingLabel(bindings.gamepad.evade)} rolls with a short invulnerability window.\nEach hero has a passive; read it on the character screen.` },
    { title: "YOUR ARSENAL", body: `Weapons follow Auto-fire / Manual; ${keyboardBindingLabel(bindings.keyboard.toggleFireMode)} / ${gamepadBindingLabel(bindings.gamepad.toggleFireMode)} toggles it.\n${keyboardBindingLabel(bindings.keyboard.ultimate)} / ${gamepadBindingLabel(bindings.gamepad.ultimate)} fires the ultimate. ${keyboardBindingLabel(bindings.keyboard.kit)} / ${gamepadBindingLabel(bindings.gamepad.kit)} uses your carried kit.\nAutonomous support weapons keep their own cadence in either mode.` },
    ...HOW_TO_PLAY_PAGES.slice(2),
  ];
}

export type SettingsRow =
  | { kind: "toggle"; key: keyof GameSettings; label: string }
  | { kind: "choice"; key: keyof GameSettings; label: string; options: readonly string[] }
  | { kind: "range"; key: keyof GameSettings; label: string; min: number; max: number; step: number }
  | { kind: "action"; key: "controls" | "export-save" | "import-save" | "privacy"; label: string };

export const SETTINGS_GROUPS = ["Accessibility", "Audio", "Controls", "Display", "Save & privacy"] as const;
export function settingsGroup(key: string): typeof SETTINGS_GROUPS[number] {
  if (["soundEnabled", "masterVolume", "sfxVolume"].includes(key)) return "Audio";
  if (["autoFireEnabled", "gamepadMoveDeadzone", "gamepadAimDeadzone", "gamepadVibrationStrength", "aimAssistStrength", "controls"].includes(key)) return "Controls";
  if (["combatResolution","suitArt","enemyGlow","dangerHue","friendlyOpacity","attackWarnings","displaySizePercent", "presentationMode", "brightness", "gamma", "effectQuality", "fullscreenMode", "selectedDisplayId", "frameCap"].includes(key)) return "Display";
  if (["export-save", "import-save", "privacy"].includes(key)) return "Save & privacy";
  return "Accessibility";
}

export const SETTINGS_ROWS: readonly SettingsRow[] = Object.freeze([
  { kind: "toggle", key: "screenShakeEnabled", label: "Screen shake" },
  { kind: "range", key: "screenShakeIntensity", label: "Shake intensity", min: 0, max: 1, step: 0.25 },
  { kind: "toggle", key: "reducedFlashEnabled", label: "Reduced flash" },
  { kind: "toggle", key: "soundEnabled", label: "Sound" },
  { kind: "toggle", key: "damageNumbersEnabled", label: "Damage numbers" },
  { kind: "toggle", key: "cooldownTimersEnabled", label: "Cooldown timers" },
  { kind: "toggle", key: "affinityHudEnabled", label: "Affinity indicator" },
  { kind: "toggle", key: "autoFireEnabled", label: "Auto-fire" },
  { kind: "choice", key: "enemyHealthBars", label: "Enemy health bars", options: ["off", "threats", "all"] },
  { kind: "toggle", key: "reducedMotionEnabled", label: "Reduced motion" },
  { kind: "toggle", key: "highContrastOutlinesEnabled", label: "High-contrast outlines" },
  { kind: "choice", key: "uiScale", label: "HUD scale", options: ["0.8", "1", "1.2"] },
  { kind: "range", key: "masterVolume", label: "Master volume", min: 0, max: 1, step: 0.1 },
  { kind: "range", key: "sfxVolume", label: "SFX volume", min: 0, max: 1, step: 0.1 },
  // uiVolume / musicVolume / ambienceVolume are deliberately not listed. They
  // persist in GameSettings, but nothing consumes them yet: there is no music,
  // and AudioMixer's ui/music/ambience buses are not routed. Re-list them in
  // the same breath as wiring the mixer — an inert slider is a lie.
  { kind: "range", key: "gamepadMoveDeadzone", label: "Move deadzone", min: 0, max: 0.95, step: 0.01 },
  { kind: "range", key: "gamepadAimDeadzone", label: "Aim deadzone", min: 0, max: 0.95, step: 0.01 },
  // gamepadAimSensitivity is likewise unlisted. Aiming here is absolute — the
  // right stick's direction *is* the aim vector — so there is no rate for a
  // sensitivity multiplier to scale. The field is retained so saves written by
  // earlier builds still load.
  { kind: "range", key: "gamepadVibrationStrength", label: "Controller vibration", min: 0, max: 1, step: 0.25 },
  { kind: "range", key: "aimAssistStrength", label: "Aim assist", min: 0, max: 1, step: 0.1 },
  { kind: "range", key: "displaySizePercent", label: "Display size", min: 50, max: 200, step: 5 },
  { kind: "choice", key: "presentationMode", label: "Presentation", options: ["auto", "crisp", "fill"] },
  { kind: "range", key: "brightness", label: "Brightness", min: 0.5, max: 1.5, step: 0.1 },
  { kind: "range", key: "gamma", label: "Gamma", min: 0.5, max: 2, step: 0.1 },
  { kind: "choice", key: "radarSize", label: "Radar size", options: ["0.75", "1", "1.25"] },
  { kind: "choice", key: "offscreenThreatIndicators", label: "Threat indicators", options: ["off", "threats", "all"] },
  { kind: "choice", key: "colorVisionMode", label: "Colour-vision palette", options: ["standard", "deuteranopia", "protanopia", "tritanopia"] },
  { kind: "choice", key: "combatResolution", label: "Combat resolution", options: ["native","1080p","540p"] },
  { kind: "choice", key: "suitArt", label: "Combat suit", options: ["vanguard","classic"] },
  { kind: "choice", key: "enemyGlow", label: "Enemy glow", options: ["off", "low", "medium", "high"] },
  { kind: "choice", key: "dangerHue", label: "Threat colour", options: ["red", "orange", "yellow", "magenta", "cyan"] },
  { kind: "choice", key: "friendlyOpacity", label: "Friendly shots", options: ["25%", "50%", "75%", "100%"] },
  { kind: "choice", key: "attackWarnings", label: "Attack warnings", options: ["standard", "enhanced"] },
  { kind: "choice", key: "effectQuality", label: "Combat effects", options: ["auto", "high", "medium", "low"] },
  { kind: "choice", key: "gameSpeedMultiplier", label: "Game speed", options: ["0.75", "1", "1.25"] },
  { kind: "action", key: "controls", label: "Control bindings" },
  { kind: "action", key: "export-save", label: "Export save backup" },
  { kind: "action", key: "import-save", label: "Import save backup" },
  { kind: "action", key: "privacy", label: "Privacy policy" },
]);

export function settingsRowsForDisplayCapabilities(
  capabilities: DisplayCapabilities,
): readonly SettingsRow[] {
  const insertionIndex = SETTINGS_ROWS.findIndex((row) => row.key === "presentationMode") + 1;
  const hostRows: SettingsRow[] = [];
  if (capabilities.fullscreenModes.length > 1) {
    hostRows.push({ kind: "choice", key: "fullscreenMode", label: "Fullscreen", options: capabilities.fullscreenModes });
  }
  if (capabilities.canSelectDisplay && capabilities.displays.length > 1) {
    hostRows.push({
      kind: "choice", key: "selectedDisplayId", label: "Display",
      options: capabilities.displays.map(({ id }) => id),
    });
  }
  if (capabilities.frameCaps.length > 1) {
    hostRows.push({
      kind: "choice", key: "frameCap", label: "Frame cap",
      options: capabilities.frameCaps.map(String),
    });
  }
  if (hostRows.length === 0) return SETTINGS_ROWS;
  return Object.freeze([
    ...SETTINGS_ROWS.slice(0, insertionIndex),
    ...hostRows,
    ...SETTINGS_ROWS.slice(insertionIndex),
  ]);
}

export interface RosterEntry {
  id: string;
  name: string;
  status: "playable" | "in-development" | "silhouette";
}

export const ROSTER: readonly RosterEntry[] = Object.freeze([
  { id: "marine", name: "MARINE", status: "playable" },
  { id: "medic", name: "MEDIC", status: "playable" },
  { id: "assault", name: "ASSAULT", status: "playable" },
  { id: "tactician", name: "TACTICIAN", status: "playable" },
  { id: "scout", name: "SCOUT", status: SCOUT_DEPLOYMENT_RELEASED ? "playable" : "in-development" },
]);

export interface PerkGridLayout {
  positions: readonly Readonly<{ x: number; y: number }>[];
  bounds: Readonly<{ left: number; top: number; right: number; bottom: number }>;
  panelCenterY: number;
  panelHeight: number;
  headingY: number;
  descriptionY: number;
}

export function perkGridLayout(count: number): Readonly<PerkGridLayout> {
  const columns = 5;
  const tileHalfExtent = 22;
  const columnGap = 83;
  const rowGap = 44;
  const lastRowY = 416;
  const panelTop = 85;
  const panelBottomPadding = 6;
  const normalizedCount = Math.max(1, Math.floor(count));
  const rows = Math.ceil(normalizedCount / columns);
  const firstRowY = lastRowY - (rows - 1) * rowGap;
  const positions = Object.freeze(Array.from({ length: normalizedCount }, (_unused, index) => Object.freeze({
    x: 495 + (index % columns) * columnGap,
    y: firstRowY + Math.floor(index / columns) * rowGap,
  })));
  const bounds = Object.freeze({
    left: positions[0]!.x - tileHalfExtent,
    top: firstRowY - tileHalfExtent,
    right: Math.max(...positions.map(({ x }) => x)) + tileHalfExtent,
    bottom: lastRowY + tileHalfExtent,
  });
  const panelBottom = bounds.bottom + panelBottomPadding;
  const descriptionY = bounds.top - 24;

  return Object.freeze({
    positions,
    bounds,
    panelCenterY: (panelTop + panelBottom) / 2,
    panelHeight: panelBottom - panelTop,
    headingY: descriptionY - 22,
    descriptionY,
  });
}

export function perkTilePosition(index: number): Readonly<{ x: number; y: number }> {
  const positions = perkGridLayout(PERK_CATALOG.length).positions;
  const normalized = Math.min(positions.length - 1, Math.max(0, Math.floor(index)));
  return positions[normalized]!;
}

export interface LabRoute {
  label: string;
  url: string;
}

/** Surfaced review routes; the full list stays in dev/README.md. */
export const LAB_ROUTES: readonly LabRoute[] = Object.freeze([
  { label: "Normal ten-wave run", url: "?screen=game" },
  { label: "Expedition map (scout mode)", url: "?screen=map" },
  { label: "Readability stress (4 weapons)", url: "?stress=4" },
  { label: "Capacity stress (12 weapons)", url: "?stress=12" },
  { label: "Marine projectile visibility", url: "?screen=game&loadout=bastion-service-rifle&autofire=1&seed=117&helmet=0" },
  { label: "Siege Crusher lab", url: "?scenario=siege-crusher&loadout=vertical" },
  { label: "Brood Warden lab", url: "?scenario=brood-warden&loadout=vertical" },
  { label: "Rift Stalker lab", url: "?scenario=rift-stalker&loadout=vertical" },
  { label: "Synapse Herald lab", url: "?scenario=synapse-herald&loadout=scattergun&autofire=0" },
  { label: "Assembly Prime lab", url: "?scenario=assembly-prime&loadout=scattergun&autofire=0" },
  { label: "Storm Regent lab", url: "?scenario=storm-regent&loadout=scattergun&autofire=0" },
  { label: "Abomination Prime lab", url: "?scenario=abomination-prime&loadout=scattergun&autofire=0" },
  { label: "Infected Survivor lab", url: "?scenario=infected-survivor&loadout=vertical" },
  { label: "Corrupted Marine lab", url: "?scenario=corrupted-marine&loadout=vertical" },
  { label: "Abomination lab", url: "?scenario=abomination&loadout=vertical" },
  { label: "Corrupted Human mixed lab", url: "?scenario=corrupted-human&loadout=vertical" },
  { label: "Nest Weaver lab", url: "?scenario=nest-weaver&loadout=vertical" },
  { label: "Storm Savant lab", url: "?scenario=storm-savant&loadout=vertical" },
  { label: "Scrap Skitterer lab", url: "?scenario=scrap-skitterer&loadout=vertical" },
  { label: "Arc Warden lab", url: "?scenario=arc-warden&loadout=vertical" },
  { label: "Ironhide Abomination elite", url: "?scenario=ironhide-abomination&loadout=vertical" },
  { label: "Splitcaller Weaver elite", url: "?scenario=splitcaller-weaver&loadout=vertical" },
  { label: "Voltaic Warden elite", url: "?scenario=voltaic-warden&loadout=vertical" },
  { label: "Cyborg Reclaimer lab", url: "?scenario=cyborg-reclaimer&loadout=vertical" },
  { label: "Foundry Fabricator lab", url: "?scenario=foundry-fabricator&loadout=vertical" },
  { label: "Bastion Eater lab", url: "?scenario=bastion-eater&loadout=vertical" },
  { label: "The Choir boss lab", url: "?scenario=the-choir&loadout=vertical" },
  { label: "Foundry Sovereign boss lab", url: "?scenario=foundry-sovereign&loadout=vertical" },
  { label: "Escort objective lab", url: "?scenario=escort-objective&loadout=vertical" },
  { label: "Deny objective lab", url: "?scenario=deny-objective&loadout=vertical" },
  { label: "Collect objective lab", url: "?scenario=collect-objective&loadout=vertical" },
  { label: "Scrap Shop lab", url: "?scenario=scrap-shop&loadout=vertical" },
  { label: "Weapon placement lab", url: "?scenario=weapon-gate" },
  { label: "Weapon identity HUD lab", url: "?scenario=weapon-review&weaponreview=68a-1" },
  { label: "Power-up identity lab", url: "?scenario=powerup-identity" },
  { label: "Level-up layout lab", url: "?scenario=level-up-review" },
  { label: "Stat-card layout lab", url: "?scenario=stat-card-review" },
  { label: "Production art gallery", url: "?mode=gallery" },
]);

export interface ShellState {
  screen: ShellScreen;
  menuIndex: number;
  menuCards: readonly MenuCard[];
  labEnabled: boolean;
  /** Which mode the character-select screen will start. */
  runMode: ShellRunMode;
  howToPlayPage: number;
  settingsIndex: number;
  settingsRows: readonly SettingsRow[];
  labIndex: number;
  rosterIndex: number;
  perkIndex: number;
  unlockedPerkIds: readonly PerkId[];
  threatTierIndex: number;
  unlockedThreatTiers: readonly ThreatTier[];
  settings: GameSettings;
  controls: ControlBindings;
  controlIndex: number;
  controlDevice: "keyboard" | "gamepad";
  armoryIndex: number;
  commandMarksLifetime: number;
  freeClearance?: ArmoryNodeId;
  completedStages?: number;
  victories?: number;
  commandMarksBalance: number;
  purchasedArmoryNodeIds: readonly ArmoryNodeId[];
  selectedArmoryNodeId: ArmoryNodeId | null;
  recordsOffset: number;
  runHistoryCount: number;
}

export function createShellState(
  settings: GameSettings,
  screen: ShellScreen = "title",
  progress: GameProgress = {
    runsFinished: 0, victories: 0, bestWaveReached: 0, nodesCleared: 0,
    bestNodesCleared: 0, totalKills: 0, totalDamage: 0, totalScrapEarned: 0,
    bestiary: {},
    threatTierBestNodes: { 0: 0, 1: 0, 2: 0 },
    threatTierVictories: { 0: 0, 1: 0, 2: 0 },
    commandMarksLifetime: 0, purchasedArmoryNodeIds: [], daily: {},
  },
  selectedPerkId: PerkId | null = "perk-veteran",
  selectedHeroId: HeroDefinition["id"] = "marine",
  controls: ControlBindings = DEFAULT_CONTROL_BINDINGS,
  settingsRows: readonly SettingsRow[] = SETTINGS_ROWS,
  selectedThreatTier: ThreatTier = 0,
  selectedArmoryNodeId: ArmoryNodeId | null = null,
  runHistoryCount = 0,
  options: { labEnabled?: boolean; runMode?: ShellRunMode } = {},
): ShellState {
  const unlocked = unlockedPerkIds(progress);
  const selectedIndex = Math.max(0, PERK_CATALOG.findIndex((perk) => perk.id === selectedPerkId));
  const labEnabled = options.labEnabled === true || screen === "lab";
  const menuCards = menuCardsFor(labEnabled);
  // A first visit lands on the short mode; a returning player on today's Daily.
  const firstFocus = progress.runsFinished === 0 ? "quick-drop" : "daily";
  return {
    screen,
    menuIndex: Math.max(0, menuCards.findIndex((card) => card.id === firstFocus)),
    menuCards,
    labEnabled,
    runMode: options.runMode ?? "expedition",
    howToPlayPage: 0,
    settingsIndex: 0,
    settingsRows,
    labIndex: 0,
    rosterIndex: Math.max(0, ROSTER.findIndex((hero) => hero.id === selectedHeroId)),
    perkIndex: selectedIndex,
    unlockedPerkIds: unlocked,
    threatTierIndex: selectedThreatTier,
    unlockedThreatTiers: unlockedThreatTiers(progress.threatTierVictories),
    settings: { ...settings },
    controls: { keyboard: { ...controls.keyboard }, gamepad: { ...controls.gamepad } },
    controlIndex: 0,
    controlDevice: "keyboard",
    armoryIndex: 0,
    commandMarksLifetime: progress.commandMarksLifetime,
    victories: progress.victories, completedStages: progress.completedStages, freeClearance: progress.freeClearance,
    commandMarksBalance: commandMarksBalance(progress.commandMarksLifetime, progress.purchasedArmoryNodeIds, progress.freeClearance),
    purchasedArmoryNodeIds: [...progress.purchasedArmoryNodeIds],
    selectedArmoryNodeId: selectedArmoryNodeId !== null && progress.purchasedArmoryNodeIds.includes(selectedArmoryNodeId)
      ? selectedArmoryNodeId
      : null,
    recordsOffset: 0,
    runHistoryCount: Math.max(0, Math.floor(runHistoryCount)),
  };
}

export interface ShellStepResult {
  state: ShellState;
  effects: readonly ShellEffect[];
}

export function stepShell(state: ShellState, intent: ShellIntent): ShellStepResult {
  switch (state.screen) {
    case "title":
      if (intent === "confirm") {
        return { state: { ...state, screen: "menu" }, effects: [] };
      }
      return { state, effects: [] };
    case "menu":
      return stepMenu(state, intent);
    case "how-to-play":
      return stepHowToPlay(state, intent);
    case "settings":
      return stepSettings(state, intent);
    case "controls":
      return stepControls(state, intent);
    case "lab":
      if (!state.labEnabled) return { state: { ...state, screen: "menu" }, effects: [] };
      return stepLab(state, intent);
    case "records":
      if (intent === "up") {
        return { state: { ...state, recordsOffset: Math.max(0, state.recordsOffset - 1) }, effects: [] };
      }
      if (intent === "down") {
        return {
          state: {
            ...state,
            recordsOffset: Math.min(Math.max(0, state.runHistoryCount - 6), state.recordsOffset + 1),
          },
          effects: [],
        };
      }
      return intent === "back" || intent === "confirm"
        ? { state: { ...state, screen: "menu" }, effects: [] }
        : { state, effects: [] };
    case "armory":
      return stepArmory(state, intent);
    case "character-select":
      return stepCharacterSelect(state, intent);
    case "threat-select":
      return stepThreatSelect(state, intent);
  }
}

function stepMenu(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "title" }, effects: [] };
  }
  const count = state.menuCards.length;
  if (intent === "left") {
    return { state: { ...state, menuIndex: wrap(state.menuIndex - 1, count) }, effects: [] };
  }
  if (intent === "right") {
    return { state: { ...state, menuIndex: wrap(state.menuIndex + 1, count) }, effects: [] };
  }
  if (intent === "up" || intent === "down") {
    return { state: { ...state, menuIndex: stepMenuRow(state.menuIndex, intent === "up" ? -1 : 1, count) }, effects: [] };
  }
  if (intent === "confirm") {
    const card = state.menuCards[state.menuIndex]!;
    switch (card.id) {
      case "daily":
      case "quick-drop":
      case "expedition":
        return { state: { ...state, screen: "character-select", runMode: card.id }, effects: [] };
      case "arcade":
        return { state, effects: [{ type: "open-url", url: ARCADE_URL }] };
      case "armory":
        return { state: { ...state, screen: "armory", armoryIndex: 0 }, effects: [] };
      case "how-to-play":
        return { state: { ...state, screen: "how-to-play", howToPlayPage: 0 }, effects: [] };
      case "settings":
        return { state: { ...state, screen: "settings", settingsIndex: 0 }, effects: [] };
      case "codex":
        return { state, effects: [{ type: "open-url", url: "last-bastion-codex.html" }] };
      case "lab":
        return { state: { ...state, screen: "lab", labIndex: 0 }, effects: [] };
      case "records":
        return { state: { ...state, screen: "records", recordsOffset: 0 }, effects: [] };
    }
  }
  return { state, effects: [] };
}

function stepHowToPlay(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "menu" }, effects: [] };
  }
  if (intent === "left") {
    return { state: { ...state, howToPlayPage: Math.max(0, state.howToPlayPage - 1) }, effects: [] };
  }
  if (intent === "right" || intent === "confirm") {
    if (state.howToPlayPage >= HOW_TO_PLAY_PAGES.length - 1) {
      return intent === "confirm"
        ? { state: { ...state, screen: "menu" }, effects: [] }
        : { state, effects: [] };
    }
    return { state: { ...state, howToPlayPage: state.howToPlayPage + 1 }, effects: [] };
  }
  return { state, effects: [] };
}

function nextSettingsIndex(state: ShellState, direction: -1 | 1): number {
  const order = state.settingsRows.map((row, index) => ({ row, index }))
    .sort((a, b) => SETTINGS_GROUPS.indexOf(settingsGroup(a.row.key)) - SETTINGS_GROUPS.indexOf(settingsGroup(b.row.key)))
    .map(entry => entry.index);
  return order[wrap(order.indexOf(state.settingsIndex) + direction, order.length)]!;
}

function stepSettings(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "menu" }, effects: [] };
  }
  if (intent === "up") {
    return { state: { ...state, settingsIndex: nextSettingsIndex(state, -1) }, effects: [] };
  }
  if (intent === "down") {
    return { state: { ...state, settingsIndex: nextSettingsIndex(state, 1) }, effects: [] };
  }
  if (intent === "left" || intent === "right" || intent === "confirm") {
    const row = state.settingsRows[state.settingsIndex]!;
    if (row.kind === "action") {
      if (row.key === "controls") {
        return { state: { ...state, screen: "controls", controlIndex: 0 }, effects: [] };
      }
      if (row.key === "privacy") {
        return { state, effects: [{ type: "open-url", url: "/privacy/last-bastion/" }] };
      }
      return {
        state,
        effects: [{ type: "transfer-save", operation: row.key === "export-save" ? "export" : "import" }],
      };
    }
    let value: GameSettings[keyof GameSettings];
    if (row.kind === "toggle") {
      value = !state.settings[row.key];
    } else if (row.kind === "choice") {
      const options = row.options;
      const current = String(state.settings[row.key]);
      const currentIndex = Math.max(0, options.indexOf(current));
      const direction = intent === "left" ? -1 : 1;
      value = options[(currentIndex + direction + options.length) % options.length] as GameSettings[keyof GameSettings];
      if (row.key === "uiScale") value = Number(value) as 0.8 | 1 | 1.2;
      if (row.key === "radarSize") value = Number(value) as 0.75 | 1 | 1.25;
      if (row.key === "frameCap" && value !== "display") value = Number(value) as 60 | 120 | 144;
    } else {
      const current = Number(state.settings[row.key]);
      const direction = intent === "left" ? -1 : 1;
      value = Math.min(row.max, Math.max(row.min, Math.round((current + direction * row.step) / row.step) * row.step));
    }
    return setShellSetting(state, value);
  }
  return { state, effects: [] };
}

/** Native controls and directional input share validation and the same persistence effect. */
export function setShellSetting(state: ShellState, requested: unknown): ShellStepResult {
  if (state.screen !== "settings") return { state, effects: [] };
  const row = state.settingsRows[state.settingsIndex];
  if (!row || row.kind === "action") return { state, effects: [] };
  let value: GameSettings[keyof GameSettings];
  if (row.kind === "toggle") {
    if (typeof requested !== "boolean") return { state, effects: [] };
    value = requested;
  } else if (row.kind === "choice") {
    if (!row.options.includes(String(requested))) return { state, effects: [] };
    value = String(requested) as GameSettings[keyof GameSettings];
    if (row.key === "uiScale" || row.key === "radarSize" || (row.key === "frameCap" && value !== "display")) {
      value = Number(value) as GameSettings[keyof GameSettings];
    }
  } else {
    const numeric = Number(requested);
    if (!Number.isFinite(numeric)) return { state, effects: [] };
    value = Math.min(row.max, Math.max(row.min, Math.round(numeric / row.step) * row.step));
  }
  if (Object.is(state.settings[row.key], value)) return { state, effects: [] };
  return { state: { ...state, settings: { ...state.settings, [row.key]: value } },
    effects: [{ type: "set-setting", key: row.key, value }] };
}

function stepControls(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") return { state: { ...state, screen: "settings" }, effects: [] };
  if (intent === "up") return { state: { ...state, controlIndex: wrap(state.controlIndex - 1, KEYBOARD_BINDABLE_ACTIONS.length) }, effects: [] };
  if (intent === "down") return { state: { ...state, controlIndex: wrap(state.controlIndex + 1, KEYBOARD_BINDABLE_ACTIONS.length) }, effects: [] };
  if (intent === "left" || intent === "right") {
    return { state: { ...state, controlDevice: state.controlDevice === "keyboard" ? "gamepad" : "keyboard" }, effects: [] };
  }
  if (intent === "confirm") {
    const action = KEYBOARD_BINDABLE_ACTIONS[state.controlIndex]!;
    if (state.controlDevice === "gamepad" && !GAMEPAD_BINDABLE_ACTIONS.includes(action as GamepadBindableAction)) {
      return { state, effects: [] };
    }
    return { state, effects: [{ type: "capture-binding", device: state.controlDevice, action }] };
  }
  return { state, effects: [] };
}

function stepLab(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "menu" }, effects: [] };
  }
  if (intent === "up") {
    return { state: { ...state, labIndex: wrap(state.labIndex - 1, LAB_ROUTES.length) }, effects: [] };
  }
  if (intent === "down") {
    return { state: { ...state, labIndex: wrap(state.labIndex + 1, LAB_ROUTES.length) }, effects: [] };
  }
  if (intent === "confirm") {
    return { state, effects: [{ type: "open-url", url: LAB_ROUTES[state.labIndex]!.url }] };
  }
  return { state, effects: [] };
}

function stepCharacterSelect(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "menu" }, effects: [] };
  }
  if (intent === "left") {
    return { state: { ...state, rosterIndex: wrap(state.rosterIndex - 1, ROSTER.length) }, effects: [] };
  }
  if (intent === "right") {
    return { state: { ...state, rosterIndex: wrap(state.rosterIndex + 1, ROSTER.length) }, effects: [] };
  }
  if (intent === "up") {
    return { state: { ...state, perkIndex: wrap(state.perkIndex - 1, PERK_CATALOG.length) }, effects: [] };
  }
  if (intent === "down") {
    return { state: { ...state, perkIndex: wrap(state.perkIndex + 1, PERK_CATALOG.length) }, effects: [] };
  }
  if (intent === "confirm") {
    const hero = ROSTER[state.rosterIndex]!;
    const perk = PERK_CATALOG[state.perkIndex]!;
    if (hero.status !== "playable"
      || !isHeroId(hero.id)
      || !isHeroDeploymentUnlocked(hero.id, state.purchasedArmoryNodeIds)
      || !state.unlockedPerkIds.includes(perk.id)) {
      return { state, effects: [] };
    }
    // Quick and Daily Drops have no threat ladder, and while only Tier 0 is
    // unlocked the threat screen is a one-option detour on the first-run path.
    if (state.runMode !== "expedition" || state.unlockedThreatTiers.length <= 1) {
      const threatTier: ThreatTier = state.runMode === "expedition"
        ? state.unlockedThreatTiers[0] ?? 0
        : 0;
      return { state, effects: [{ type: "start-run", mode: state.runMode, heroId: hero.id, perkId: perk.id, threatTier }] };
    }
    return { state: { ...state, screen: "threat-select" }, effects: [] };
  }
  return { state, effects: [] };
}

function stepArmory(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") return { state: { ...state, screen: "menu" }, effects: [] };
  if (intent === "up" || intent === "left") {
    return { state: { ...state, armoryIndex: wrap(state.armoryIndex - 1, ARMORY_NODES.length) }, effects: [] };
  }
  if (intent === "down" || intent === "right") {
    return { state: { ...state, armoryIndex: wrap(state.armoryIndex + 1, ARMORY_NODES.length) }, effects: [] };
  }
  if (intent !== "confirm") return { state, effects: [] };
  const node = ARMORY_NODES[state.armoryIndex]!;
  if (state.purchasedArmoryNodeIds.includes(node.id)) {
    if (!canSelectArmoryNode(node.id)) return { state, effects: [] };
    return {
      state: { ...state, selectedArmoryNodeId: node.id },
      effects: [{ type: "select-armory-node", nodeId: node.id }],
    };
  }
  if (!canPurchaseArmoryNode(node.id, state.commandMarksLifetime, state.purchasedArmoryNodeIds, state)) {
    return { state, effects: [] };
  }
  const freeClearance = freeClearanceAvailable(state, node.id) ? node.id : state.freeClearance;
  const purchasedArmoryNodeIds = [...state.purchasedArmoryNodeIds, node.id];
  const selectedArmoryNodeId = canSelectArmoryNode(node.id) ? node.id : state.selectedArmoryNodeId;
  return {
    state: {
      ...state,
      purchasedArmoryNodeIds,
      selectedArmoryNodeId,
      freeClearance,
      commandMarksBalance: commandMarksBalance(state.commandMarksLifetime, purchasedArmoryNodeIds, freeClearance),
    },
    effects: [{ type: "purchase-armory-node", nodeId: node.id }],
  };
}

function stepThreatSelect(state: ShellState, intent: ShellIntent): ShellStepResult {
  if (intent === "back") {
    return { state: { ...state, screen: "character-select" }, effects: [] };
  }
  if (intent === "up" || intent === "left") {
    return { state: { ...state, threatTierIndex: wrap(state.threatTierIndex - 1, THREAT_TIERS.length) }, effects: [] };
  }
  if (intent === "down" || intent === "right") {
    return { state: { ...state, threatTierIndex: wrap(state.threatTierIndex + 1, THREAT_TIERS.length) }, effects: [] };
  }
  if (intent === "confirm") {
    const tier = THREAT_TIERS[state.threatTierIndex]!.tier;
    const hero = ROSTER[state.rosterIndex]!;
    const perk = PERK_CATALOG[state.perkIndex]!;
    if (hero.status !== "playable"
      || !isHeroId(hero.id)
      || !isHeroDeploymentUnlocked(hero.id, state.purchasedArmoryNodeIds)
      || !state.unlockedThreatTiers.includes(tier)) {
      return { state, effects: [] };
    }
    return { state, effects: [{ type: "start-run", mode: "expedition", heroId: hero.id, perkId: perk.id, threatTier: tier }] };
  }
  return { state, effects: [] };
}

/**
 * Up/down move a whole row in the three-column grid. Past the top or bottom it
 * wraps to the same column on the far row, or to the last card when the final
 * row is short.
 */
function stepMenuRow(index: number, direction: -1 | 1, count: number): number {
  const rows = Math.ceil(count / MENU_COLUMNS);
  const column = index % MENU_COLUMNS;
  const row = (Math.floor(index / MENU_COLUMNS) + direction + rows) % rows;
  return Math.min(count - 1, row * MENU_COLUMNS + column);
}

function wrap(index: number, length: number): number {
  return (index + length) % length;
}
