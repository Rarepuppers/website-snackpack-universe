import { describe, expect, it } from "vitest";
import {
  DEFAULT_SAVE,
  LocalSaveStore,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  previewSaveImport,
} from "./LocalSaveStore";
import { createRunSummary, EMPTY_RUN_METRICS } from "../run/RunSummary";
import { rebindGamepad, rebindKeyboard } from "../input/ControlBindings";
import { applyTransformationChoice, createTransformationAffinityState } from "../transformations/TransformationAffinity";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    dump: () => data,
  };
}

function committedCyberState() {
  let state = createTransformationAffinityState();
  for (const choice of ["targeting-suite", "targeting-suite", "shield-lattice"] as const) {
    const result = applyTransformationChoice(state, "cybernetic-ascension", choice);
    if (!result.ok) throw new Error(result.reason);
    state = result.state;
  }
  return state;
}

describe("LocalSaveStore", () => {
  it("returns defaults when storage is empty or unavailable", () => {
    const available = new LocalSaveStore(fakeStorage());
    const unavailable = new LocalSaveStore(null);
    expect(available.load()).toEqual(DEFAULT_SAVE);
    expect(available.persistence()).toEqual({ kind: "saved", operation: "none" });
    expect(unavailable.load()).toEqual(DEFAULT_SAVE);
    expect(unavailable.persistence()).toEqual({ kind: "memory-only", operation: "none" });
  });

  it("reports read and write failures instead of silently claiming persistence", () => {
    const readFailure = new LocalSaveStore({
      getItem: () => { throw new Error("blocked"); },
      setItem: () => undefined,
    });
    expect(readFailure.persistence()).toEqual({ kind: "failed", operation: "read" });

    const writeFailure = new LocalSaveStore({
      getItem: () => null,
      setItem: () => { throw new Error("quota"); },
    });
    writeFailure.updateSettings({ soundEnabled: false });
    expect(writeFailure.load().settings.soundEnabled).toBe(false);
    expect(writeFailure.persistence()).toEqual({ kind: "failed", operation: "write" });
  });

  it("protects an unreadable save until an explicit retry succeeds", () => {
    const persisted = JSON.stringify({
      ...DEFAULT_SAVE,
      settings: { ...DEFAULT_SAVE.settings, soundEnabled: false },
    });
    let readsBlocked = true;
    let written: string | null = null;
    const store = new LocalSaveStore({
      getItem: () => {
        if (readsBlocked) throw new Error("temporarily blocked");
        return persisted;
      },
      setItem: (_key, value) => { written = value; },
    });
    store.updateSettings({ brightness: 1.2 });
    expect(written).toBeNull();
    expect(store.persistence()).toEqual({ kind: "failed", operation: "read" });

    readsBlocked = false;
    expect(store.retryPersistence()).toEqual({ kind: "saved", operation: "none" });
    expect(store.load().settings.soundEnabled).toBe(false);
    expect(store.load().settings.brightness).toBe(1);
  });

  it("retries the current in-memory save after a write failure", () => {
    let writesBlocked = true;
    let written: string | null = null;
    const store = new LocalSaveStore({
      getItem: () => null,
      setItem: (_key, value) => {
        if (writesBlocked) throw new Error("quota");
        written = value;
      },
    });
    store.updateSettings({ soundEnabled: false });
    writesBlocked = false;
    expect(store.retryPersistence()).toEqual({ kind: "saved", operation: "none" });
    expect(JSON.parse(written!).settings.soundEnabled).toBe(false);
  });

  it("returns defaults for corrupt or foreign-version payloads", () => {
    const corrupt = new LocalSaveStore(fakeStorage({ [SAVE_STORAGE_KEY]: "{not json" }));
    expect(corrupt.load()).toEqual(DEFAULT_SAVE);

    const foreign = new LocalSaveStore(fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({ version: 99, settings: { soundEnabled: false } }),
    }));
    expect(foreign.load()).toEqual(DEFAULT_SAVE);
  });

  it("exports a readable backup and imports supported saves after validation", () => {
    const source = new LocalSaveStore(fakeStorage());
    source.recordNodeCleared(7);
    const serialized = source.exportSerialized();
    const preview = previewSaveImport(serialized);
    expect(preview).toMatchObject({
      ok: true,
      preview: { sourceVersion: SAVE_SCHEMA_VERSION },
    });
    if (!preview.ok) throw new Error(preview.error);
    expect(preview.preview.summary).toContain("0 runs, 0 victories");
    expect(preview.preview.save.progress.nodesCleared).toBe(7);

    const storage = fakeStorage();
    const target = new LocalSaveStore(storage);
    expect(target.importSerialized(serialized).ok).toBe(true);
    expect(new LocalSaveStore(storage).load().progress.nodesCleared).toBe(7);
  });

  it("rejects malformed and future backup files without replacing the current save", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.recordNodeCleared(3);
    const before = storage.dump().get(SAVE_STORAGE_KEY);

    expect(store.importSerialized("{broken")).toEqual({ ok: false, error: "That file is not valid JSON." });
    expect(store.importSerialized(JSON.stringify({ version: 999 }))).toEqual({
      ok: false,
      error: "That save version is not supported by this build.",
    });
    expect(storage.dump().get(SAVE_STORAGE_KEY)).toBe(before);
    expect(store.load().progress.nodesCleared).toBe(3);
  });

  it("persists settings updates across store instances", () => {
    const storage = fakeStorage();
    new LocalSaveStore(storage).updateSettings({
      screenShakeEnabled: false,
      reducedFlashEnabled: true,
    });

    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.settings.screenShakeEnabled).toBe(false);
    expect(reloaded.settings.reducedFlashEnabled).toBe(true);
    expect(reloaded.settings.soundEnabled).toBe(true);
    // Untouched settings keep their defaults.
    expect(reloaded.settings.damageNumbersEnabled).toBe(true);
    expect(reloaded.settings.autoFireEnabled).toBe(true);
  });

  it("normalizes and persists a complete cloud-reconciled replacement", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    const replaced = store.replaceWith({
      ...DEFAULT_SAVE,
      progress: { ...DEFAULT_SAVE.progress, victories: 4, totalKills: 250 },
      selectedHeroId: "medic",
    });
    expect(replaced.progress.victories).toBe(4);
    expect(replaced.selectedHeroId).toBe("medic");
    expect(new LocalSaveStore(storage).load()).toEqual(replaced);
  });

  it("migrates old saves to default controls and persists remapped controls", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({ ...DEFAULT_SAVE, version: 6, controls: undefined }),
    });
    const migrated = new LocalSaveStore(storage);
    expect(migrated.load().version).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.load().controls.keyboard.evade).toBe("Space");
    const keyboard = rebindKeyboard(migrated.load().controls, "evade", "KeyF");
    const remapped = rebindGamepad(keyboard, "kit", "north");
    migrated.updateControlBindings(remapped);
    const loaded = new LocalSaveStore(storage).load();
    expect(loaded.controls.keyboard.evade).toBe("KeyF");
    expect(loaded.controls.gamepad.kit).toBe("north");
  });

  it("defaults Auto-fire on and persists Manual mode", () => {
    const storage = fakeStorage();
    expect(new LocalSaveStore(storage).load().settings.autoFireEnabled).toBe(true);
    new LocalSaveStore(storage).updateSettings({ autoFireEnabled: false });
    expect(new LocalSaveStore(storage).load().settings.autoFireEnabled).toBe(false);
  });

  it("defaults reduced flash off and persists the accessibility preference", () => {
    const storage = fakeStorage();
    expect(DEFAULT_SAVE.settings.reducedFlashEnabled).toBe(false);
    new LocalSaveStore(storage).updateSettings({ reducedFlashEnabled: true });
    expect(new LocalSaveStore(storage).load().settings.reducedFlashEnabled).toBe(true);
  });

  it("persists configurable off-screen threat indicator density", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    expect(store.load().settings.offscreenThreatIndicators).toBe("all");
    store.updateSettings({ offscreenThreatIndicators: "threats" });
    expect(new LocalSaveStore(storage).load().settings.offscreenThreatIndicators).toBe("threats");
  });

  it("persists and normalizes the colour-vision palette", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    expect(store.load().settings.colorVisionMode).toBe("standard");
    store.updateSettings({ colorVisionMode: "deuteranopia" });
    expect(new LocalSaveStore(storage).load().settings.colorVisionMode).toBe("deuteranopia");

    const invalid = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        settings: { ...DEFAULT_SAVE.settings, colorVisionMode: "infrared" },
      }),
    });
    expect(new LocalSaveStore(invalid).load().settings.colorVisionMode).toBe("standard");
  });

  it("persists controller vibration strength and clamps malformed saves", () => {
    const storage = fakeStorage();
    new LocalSaveStore(storage).updateSettings({ gamepadVibrationStrength: 0.5 });
    expect(new LocalSaveStore(storage).load().settings.gamepadVibrationStrength).toBe(0.5);

    const invalid = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        settings: { ...DEFAULT_SAVE.settings, gamepadVibrationStrength: 7 },
      }),
    });
    expect(new LocalSaveStore(invalid).load().settings.gamepadVibrationStrength).toBe(1);
  });

  it("persists combat-effect quality and defaults malformed values to Auto", () => {
    const storage = fakeStorage();
    new LocalSaveStore(storage).updateSettings({ effectQuality: "low" });
    expect(new LocalSaveStore(storage).load().settings.effectQuality).toBe("low");

    const invalid = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        settings: { ...DEFAULT_SAVE.settings, effectQuality: "ultra" },
      }),
    });
    expect(new LocalSaveStore(invalid).load().settings.effectQuality).toBe("auto");
  });

  it("persists the selected hero and perk for the next deployment", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.selectHero("medic");
    store.selectPerk("perk-scrapper");
    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.selectedHeroId).toBe("medic");
    expect(reloaded.selectedPerkId).toBe("perk-scrapper");
  });

  it("persists Assault only after its Armory clearance is owned", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.selectHero("assault");
    expect(store.load().selectedHeroId).toBe("marine");

    store.replaceWith({
      ...DEFAULT_SAVE,
      progress: {
        ...DEFAULT_SAVE.progress,
        commandMarksLifetime: 35,
        purchasedArmoryNodeIds: ["armory-scattergun", "armory-patrol-blade", "armory-assault-clearance"],
      },
      selectedHeroId: "assault",
    });
    expect(new LocalSaveStore(storage).load().selectedHeroId).toBe("assault");
  });

  it("persists Tactician only after its Armory clearance is owned", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.selectHero("tactician");
    expect(store.load().selectedHeroId).toBe("marine");

    store.replaceWith({
      ...DEFAULT_SAVE,
      progress: {
        ...DEFAULT_SAVE.progress,
        commandMarksLifetime: 35,
        purchasedArmoryNodeIds: ["armory-scattergun", "armory-arc-carbine", "armory-tactician-clearance"],
      },
      selectedHeroId: "tactician",
    });
    expect(new LocalSaveStore(storage).load().selectedHeroId).toBe("tactician");
  });

  it("persists Scout only after its complete Armory clearance path is owned", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.selectHero("scout");
    expect(store.load().selectedHeroId).toBe("marine");

    store.replaceWith({
      ...DEFAULT_SAVE,
      progress: {
        ...DEFAULT_SAVE.progress,
        commandMarksLifetime: 45,
        purchasedArmoryNodeIds: [
          "armory-scattergun", "armory-arc-carbine", "armory-patrol-blade", "armory-scout-clearance",
        ],
      },
      selectedHeroId: "scout",
    });
    expect(new LocalSaveStore(storage).load().selectedHeroId).toBe("scout");
  });

  it("defaults damage numbers on and lets them be turned off", () => {
    expect(DEFAULT_SAVE.settings.damageNumbersEnabled).toBe(true);
    const storage = fakeStorage();
    new LocalSaveStore(storage).updateSettings({ damageNumbersEnabled: false });
    expect(new LocalSaveStore(storage).load().settings.damageNumbersEnabled).toBe(false);
  });

  it("records run outcomes and keeps the best wave reached", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);

    store.recordRunEnd({ victory: false, waveReached: 3 });
    store.recordRunEnd({ victory: true, waveReached: 5 });
    const after = store.recordRunEnd({ victory: false, waveReached: 2 });

    expect(after.progress.runsFinished).toBe(3);
    expect(after.progress.victories).toBe(1);
    expect(after.progress.bestWaveReached).toBe(5);

    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.progress.bestWaveReached).toBe(5);
  });

  it("keeps run provenance and the Daily day across a page load", () => {
    // Every debrief is a fresh page load, so a summary that survives only in
    // memory is a summary the player never sees. Provenance used to be dropped
    // here, which showed SEED UNKNOWN and hid "retry this seed" on every run.
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    const summary = createRunSummary({
      mode: "quick-drop",
      outcome: "defeat",
      heroId: "marine",
      perkId: "perk-veteran",
      waveReached: 6,
      nodesCleared: 0,
      kills: 140,
      scrapEarned: 30,
      scrapBanked: 0,
      level: 7,
      damageByWeapon: { "bastion-service-rifle": 900 },
      weapons: [{ weaponId: "bastion-service-rifle", tier: 1 }],
      upgrades: [],
      dailyKey: "2026-10-11",
      provenance: {
        combatSeed: 424242,
        mapSeed: null,
        buildVersion: "web-test",
        simulationVersion: 3,
        settings: { gameSpeedMultiplier: 1, autoFireEnabled: true, aimAssistStrength: 0.5 },
        gameSpeedModified: false,
      },
    });
    store.recordRunEnd({ victory: false, waveReached: 6, summary });
    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.lastRunSummary?.provenance.combatSeed).toBe(424242);
    expect(reloaded.lastRunSummary?.provenance.buildVersion).toBe("web-test");
    expect(reloaded.lastRunSummary?.dailyKey).toBe("2026-10-11");
    expect(reloaded.runHistory[0]?.summary.provenance.combatSeed).toBe(424242);
    expect(reloaded.progress.daily).toEqual({
      "2026-10-11": { bestWave: 6, bestKills: 140, cleared: false, attempts: 1 },
    });
  });

  it("never records a Daily day for an expedition summary", () => {
    const summary = createRunSummary({
      mode: "expedition", outcome: "defeat", heroId: "marine", perkId: null, waveReached: 3,
      nodesCleared: 2, kills: 10, scrapEarned: 0, scrapBanked: 0, level: 2, damageByWeapon: {},
      weapons: [], upgrades: [], dailyKey: "2026-10-11",
    });
    expect(summary.dailyKey).toBeNull();
    const saved = new LocalSaveStore(fakeStorage()).recordRunEnd({ victory: false, waveReached: 3, summary });
    expect(saved.progress.daily).toEqual({});
  });

  it("persists the final summary, lifetime records, and newly unlocked perks", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.recordNodeCleared(7);
    const summary = createRunSummary({
      mode: "expedition",
      outcome: "victory",
      heroId: "marine",
      perkId: "perk-veteran",
      waveReached: 8,
      nodesCleared: 7,
      kills: 123,
      scrapEarned: 88.5,
      scrapBanked: 20,
      level: 14,
      damageByWeapon: { "bastion-service-rifle": 700, scattergun: 300.5 },
      weapons: [{ weaponId: "bastion-service-rifle", tier: 2 }],
      upgrades: [{ upgradeId: "rapid-cycling", level: 2 }],
    });
    const saved = store.recordRunEnd({ victory: true, waveReached: 8, summary });
    expect(saved.progress.totalKills).toBe(123);
    expect(saved.progress.totalDamage).toBeCloseTo(1000.5);
    expect(saved.progress.totalScrapEarned).toBeCloseTo(88.5);
    expect(saved.progress.bestNodesCleared).toBe(7);
    expect(saved.lastRunSummary?.newBestWave).toBe(true);
    expect(saved.lastRunSummary?.newBestNodes).toBe(true);
    expect(saved.lastRunSummary?.newlyUnlockedPerkIds).toEqual([
      "perk-scrapper", "perk-quartermaster", "perk-fast-learner", "perk-gunsmith",
    ]);
    expect(new LocalSaveStore(storage).load().lastRunSummary).toEqual(saved.lastRunSummary);
  });

  it("retains the newest 20 completed run summaries in chronological order", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    for (let run = 1; run <= 21; run += 1) {
      const summary = createRunSummary({
        mode: "quick-drop", outcome: run % 2 === 0 ? "victory" : "defeat",
        heroId: "marine", perkId: null, waveReached: run, nodesCleared: 0,
        kills: run * 2, scrapEarned: run, scrapBanked: 0, level: 2,
        damageByWeapon: { "bastion-service-rifle": run }, weapons: [], upgrades: [],
      });
      store.recordRunEnd({
        victory: summary.outcome === "victory",
        waveReached: run,
        summary,
        completedAtMs: 1_000 + run,
      });
    }

    const saved = new LocalSaveStore(storage).load();
    expect(saved.runHistory).toHaveLength(20);
    expect(saved.runHistory.map((entry) => entry.summary.waveReached)).toEqual(
      Array.from({ length: 20 }, (_, index) => 21 - index),
    );
    expect(saved.runHistory[0]?.completedAtMs).toBe(1_021);
    expect(saved.lastRunSummary).toEqual(saved.runHistory[0]?.summary);
  });

  it("migrates a schema 15 last-run summary into the first history entry", () => {
    const summary = createRunSummary({
      mode: "expedition", outcome: "victory", heroId: "medic", perkId: null,
      waveReached: 7, nodesCleared: 12, kills: 30, scrapEarned: 20, scrapBanked: 4,
      level: 6, damageByWeapon: {}, weapons: [], upgrades: [],
    });
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({ ...DEFAULT_SAVE, version: 15, lastRunSummary: summary, runHistory: undefined }),
    });
    const migrated = new LocalSaveStore(storage).load();
    expect(migrated.version).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.runHistory).toHaveLength(1);
    expect(migrated.runHistory[0]?.summary).toEqual(migrated.lastRunSummary);
    expect(migrated.runHistory[0]?.completedAtMs).toBe(0);
  });

  it("banks command marks and persists valid permanent Armory purchases", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    const summary = createRunSummary({
      mode: "expedition", outcome: "victory", heroId: "marine", perkId: null,
      waveReached: 8, nodesCleared: 7, kills: 10, scrapEarned: 20, scrapBanked: 0,
      level: 5, damageByWeapon: {}, weapons: [], upgrades: [],
    });
    const earned = store.recordRunEnd({ victory: true, waveReached: 8, summary });
    expect(earned.progress.commandMarksLifetime).toBe(8);
    expect(earned.lastRunSummary?.commandMarksEarned).toBe(8);

    const purchased = store.purchaseArmoryNode("armory-scattergun");
    expect(purchased.progress.purchasedArmoryNodeIds).toEqual(["armory-scattergun"]);
    expect(purchased.selectedArmoryNodeId).toBe("armory-scattergun");
    expect(store.purchaseArmoryNode("armory-arc-carbine").progress.purchasedArmoryNodeIds)
      .toEqual(["armory-scattergun"]);
    expect(new LocalSaveStore(storage).load()).toEqual(store.load());
  });

  it("keeps a resolved ambush and region across reload, then clears them with the result", () => {
    const storage = fakeStorage();
    new LocalSaveStore(storage).saveExpedition({mapSeed:4, finale:"alien-hive",pendingAmbush:55,currentNodeId:1,
      clearedNodeIds:[1],build:null,threatTier:0,metrics:EMPTY_RUN_METRICS});
    const loaded = new LocalSaveStore(storage);
    expect(loaded.load().expedition).toMatchObject({pendingAmbush:55,finale:"alien-hive"});
    loaded.recordRunEnd({victory:false,waveReached:2,summary:createRunSummary({
      mode:"expedition", outcome:"defeat",heroId:"marine",perkId:null,waveReached:2,nodesCleared:0,kills:0,
      level:1,scrapEarned:0,scrapBanked:0,damageByWeapon:{},weapons:[],upgrades:[]
    })});
    expect(new LocalSaveStore(storage).load().expedition).toBeNull();
  });

  it("grants just one free clearance and keeps its cost out of later purchases", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.recordRunEnd({ victory: true, waveReached: 10, summary: createRunSummary({
      mode: "quick-drop", outcome: "victory", heroId: "marine", perkId: null,
      waveReached: 10, nodesCleared: 0, kills: 20, scrapEarned: 50, scrapBanked: 10,
      level: 6, damageByWeapon: {}, weapons: [], upgrades: []
    }) });
    expect(store.purchaseArmoryNode("armory-tactician-clearance").progress.freeClearance).toBe("armory-tactician-clearance");
    const loaded = new LocalSaveStore(storage);
    expect(loaded.purchaseArmoryNode("armory-assault-clearance").progress.purchasedArmoryNodeIds).toHaveLength(1);
    expect(loaded.purchaseArmoryNode("armory-scattergun").progress.purchasedArmoryNodeIds).toHaveLength(2);
  });

  it("migrates schema 14 with no invented Armory progress", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({ ...DEFAULT_SAVE, version: 14, progress: {
        ...DEFAULT_SAVE.progress, commandMarksLifetime: undefined, purchasedArmoryNodeIds: undefined,
      } }),
    });
    const migrated = new LocalSaveStore(storage).load();
    expect(migrated.version).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.progress.commandMarksLifetime).toBe(0);
    expect(migrated.progress.purchasedArmoryNodeIds).toEqual([]);
    expect(migrated.selectedArmoryNodeId).toBeNull();
  });

  it("accumulates dex sightings and kills across batches and instances", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);

    store.recordBestiary({ scuttler: { seen: 8, kills: 6 }, "brain-blob": { seen: 2 } });
    store.recordBestiary({ scuttler: { seen: 4, kills: 5 } });

    const progress = store.load().progress;
    expect(progress.bestiary.scuttler).toEqual({ seen: 12, kills: 11 });
    expect(progress.bestiary["brain-blob"]).toEqual({ seen: 2, kills: 0 });

    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.progress.bestiary.scuttler).toEqual({ seen: 12, kills: 11 });
  });

  it("records best nodes and victories independently for each threat tier", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    const summary = createRunSummary({
      mode: "expedition", outcome: "victory", heroId: "marine", perkId: "perk-veteran",
      waveReached: 8, nodesCleared: 11, kills: 20, scrapEarned: 10, scrapBanked: 0,
      level: 3, damageByWeapon: {}, weapons: [], upgrades: [],
    });
    store.recordRunEnd({ victory: true, waveReached: 8, summary, threatTier: 0 });
    const afterDefeat = store.recordRunEnd({
      victory: false,
      waveReached: 5,
      summary: { ...summary, outcome: "defeat", nodesCleared: 6 },
      threatTier: 1,
    });
    expect(afterDefeat.progress.threatTierVictories).toEqual({ 0: 1, 1: 0, 2: 0 });
    expect(afterDefeat.progress.threatTierBestNodes).toEqual({ 0: 11, 1: 6, 2: 0 });
    expect(new LocalSaveStore(storage).load().progress.threatTierBestNodes[1]).toBe(6);
  });

  it("announces each advanced perk after the victory that earns it", () => {
    const store = new LocalSaveStore(fakeStorage());
    const summary = createRunSummary({
      mode: "expedition", outcome: "victory", heroId: "marine", perkId: "perk-veteran",
      waveReached: 8, nodesCleared: 8, kills: 20, scrapEarned: 10, scrapBanked: 0,
      level: 3, damageByWeapon: {}, weapons: [], upgrades: [],
    });

    const tierZero = store.recordRunEnd({ victory: true, waveReached: 8, summary, threatTier: 0 });
    expect(tierZero.lastRunSummary?.newlyUnlockedPerkIds).toContain("perk-vanguard");

    const tierOne = store.recordRunEnd({ victory: true, waveReached: 8, summary, threatTier: 1 });
    expect(tierOne.lastRunSummary?.newlyUnlockedPerkIds).toContain("perk-logistician");

    const tierTwo = store.recordRunEnd({ victory: true, waveReached: 8, summary, threatTier: 2 });
    expect(tierTwo.lastRunSummary?.newlyUnlockedPerkIds).toContain("perk-recon-specialist");
  });

  it("ignores empty dex batches without touching storage", () => {
    const storage = fakeStorage();
    const store = new LocalSaveStore(storage);
    store.recordBestiary({});
    store.recordBestiary({ scuttler: { seen: 0, kills: 0 } });
    expect(store.load().progress.bestiary).toEqual({});
    expect(storage.dump().size).toBe(0);
  });

  it("keeps the dex when recording a run outcome", () => {
    const store = new LocalSaveStore(fakeStorage());
    store.recordBestiary({ ripper: { seen: 1, kills: 1 } });
    const after = store.recordRunEnd({ victory: true, waveReached: 5 });
    expect(after.progress.bestiary.ripper).toEqual({ seen: 1, kills: 1 });
    expect(after.progress.victories).toBe(1);
  });

  it("reads a pre-dex save without discarding it", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 1,
        settings: { screenShakeEnabled: false, soundEnabled: true },
        progress: { runsFinished: 3, victories: 1, bestWaveReached: 4 },
      }),
    });
    const loaded = new LocalSaveStore(storage).load();
    expect(loaded.progress.runsFinished).toBe(3);
    expect(loaded.settings.screenShakeEnabled).toBe(false);
    expect(loaded.progress.bestiary).toEqual({});
  });

  it("drops malformed dex rows rather than the whole save", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 1,
        settings: {},
        progress: {
          runsFinished: 2,
          bestiary: {
            scuttler: { seen: 5, kills: 3 },
            broken: "not an object",
            negative: { seen: -4, kills: Number.NaN },
          },
        },
      }),
    });
    const loaded = new LocalSaveStore(storage).load();
    expect(loaded.progress.runsFinished).toBe(2);
    expect(loaded.progress.bestiary).toEqual({ scuttler: { seen: 5, kills: 3 } });
  });

  it("returns an isolated dex copy that callers cannot mutate", () => {
    const store = new LocalSaveStore(fakeStorage());
    store.recordBestiary({ scuttler: { seen: 1, kills: 1 } });
    const first = store.load();
    first.progress.bestiary.scuttler!.kills = 999;
    expect(store.load().progress.bestiary.scuttler).toEqual({ seen: 1, kills: 1 });
  });

  it("sanitizes malformed numeric progress fields", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 1,
        settings: { screenShakeEnabled: "yes" },
        progress: { runsFinished: -4, victories: Number.NaN, bestWaveReached: 3.9 },
      }),
    });
    const loaded = new LocalSaveStore(storage).load();
    expect(loaded.settings.screenShakeEnabled).toBe(true);
    expect(loaded.progress.runsFinished).toBe(0);
    expect(loaded.progress.victories).toBe(0);
    expect(loaded.progress.bestWaveReached).toBe(3);
  });

  it("migrates v12 settings to the v13 display defaults and normalizes invalid values", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 12,
        settings: {
          enemyHealthBars: "unknown",
          uiScale: 9,
          masterVolume: Number.NaN,
          gamepadAimSensitivity: 99,
          displaySizePercent: -10,
        },
      }),
    });
    const settings = new LocalSaveStore(storage).load().settings;
    expect(settings.enemyHealthBars).toBe("threats");
    expect(settings.uiScale).toBe(1);
    expect(settings.masterVolume).toBe(1);
    expect(settings.gamepadAimSensitivity).toBe(3);
    expect(settings.displaySizePercent).toBe(50);
    expect(settings.gamepadMoveDeadzone).toBe(0.18);
    expect(settings.aimAssistStrength).toBe(0);
    expect(settings.radarSize).toBe(1);
    expect(settings.presentationMode).toBe("auto");
    expect(settings.fullscreenMode).toBe("windowed");
    expect(settings.selectedDisplayId).toBeNull();
    expect(settings.frameCap).toBe("display");
    expect(settings.brightness).toBe(1);
    expect(settings.gamma).toBe(1);
    expect(settings.screenShakeIntensity).toBe(1);
  });

  it("persists and normalizes schema-v13 display and shake preferences", () => {
    const storage = fakeStorage();
    new LocalSaveStore(storage).updateSettings({
      presentationMode: "crisp",
      fullscreenMode: "borderless",
      selectedDisplayId: "monitor-2",
      frameCap: 120,
      brightness: 1.25,
      gamma: 1.5,
      screenShakeIntensity: 0.5,
    });
    const settings = new LocalSaveStore(storage).load().settings;
    expect(settings).toMatchObject({
      presentationMode: "crisp",
      fullscreenMode: "borderless",
      selectedDisplayId: "monitor-2",
      frameCap: 120,
      brightness: 1.25,
      gamma: 1.5,
      screenShakeIntensity: 0.5,
    });

    const malformed = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        settings: {
          ...DEFAULT_SAVE.settings,
          presentationMode: "stretch",
          fullscreenMode: "exclusive",
          selectedDisplayId: "",
          frameCap: 999,
          brightness: -4,
          gamma: 8,
          screenShakeIntensity: 4,
        },
      }),
    });
    expect(new LocalSaveStore(malformed).load().settings).toMatchObject({
      presentationMode: "auto",
      fullscreenMode: "windowed",
      selectedDisplayId: null,
      frameCap: "display",
      brightness: 0.5,
      gamma: 2,
      screenShakeIntensity: 1,
    });
  });
});

describe("Save schema v2 — expedition autosave", () => {
  it("rejects unsafe expedition identities and sanitizes build catalogue entries", () => {
    const unsafe = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        expedition: {
          mapSeed: 1,
          currentNodeId: 1.5,
          clearedNodeIds: [1],
          build: null,
          metrics: {},
        },
      }),
    });
    expect(new LocalSaveStore(unsafe).load().expedition).toBeNull();

    const malformedBuild = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        expedition: {
          mapSeed: 1,
          currentNodeId: 2,
          clearedNodeIds: [1, 1, 2],
          build: {
            health: 12,
            shield: "infinite",
            level: 3,
            experience: 0,
            scrap: 0,
            weapons: [
              { weaponId: "bastion-service-rifle", tier: 99 },
              { weaponId: "retired-cannon", tier: 2 },
            ],
            upgrades: [
              { upgradeId: "rapid-cycling", level: 99 },
              { upgradeId: "rapid-cycling", level: 1 },
              { upgradeId: "retired-upgrade", level: 2 },
            ],
          },
          metrics: {},
        },
      }),
    });
    const expedition = new LocalSaveStore(malformedBuild).load().expedition;
    expect(expedition?.clearedNodeIds).toEqual([1, 2]);
    expect(expedition?.build?.shield).toBe(0);
    expect(expedition?.build?.weapons).toEqual([{ weaponId: "bastion-service-rifle", tier: 3 }]);
    expect(expedition?.build?.upgrades).toEqual([{ upgradeId: "rapid-cycling", level: 3 }]);
  });

  it("applies the retired-content policy without leaving a restored run unarmed", () => {
    const retiredLoadout = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        selectedHeroId: "medic",
        expedition: {
          mapSeed: 1,
          currentNodeId: 0,
          clearedNodeIds: [0],
          build: {
            health: 8,
            shield: 1,
            level: 2,
            experience: 4,
            scrap: 9,
            weapons: [{ weaponId: "retired-cannon", tier: 3 }],
            upgrades: [{ upgradeId: "retired-upgrade", level: 2 }],
          },
          metrics: {},
        },
      }),
    });
    const build = new LocalSaveStore(retiredLoadout).load().expedition?.build;
    expect(build?.weapons).toEqual([{ weaponId: "injector-carbine", tier: 1 }]);
    expect(build?.upgrades).toEqual([]);
    expect(build).toMatchObject({ health: 8, shield: 1, level: 2, experience: 4, scrap: 9 });

    const intentionallyUnarmed = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        expedition: {
          mapSeed: 1,
          currentNodeId: 0,
          clearedNodeIds: [0],
          build: { health: 8, shield: 0, level: 2, experience: 0, scrap: 0, weapons: [], upgrades: [] },
          metrics: {},
        },
      }),
    });
    expect(new LocalSaveStore(intentionallyUnarmed).load().expedition?.build?.weapons).toEqual([]);
  });
  it("migrates a version-1 payload, preserving settings and progress with no run in progress", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 1,
        settings: { screenShakeEnabled: false, soundEnabled: true, damageNumbersEnabled: true, cooldownTimersEnabled: false },
        progress: { runsFinished: 4, victories: 2, bestWaveReached: 7, bestiary: { scuttler: { seen: 3, kills: 12 } } },
      }),
    });
    const save = new LocalSaveStore(storage).load();
    expect(save.version).toBe(SAVE_SCHEMA_VERSION);
    expect(save.settings.screenShakeEnabled).toBe(false);
    expect(save.settings.cooldownTimersEnabled).toBe(false);
    expect(save.settings.autoFireEnabled).toBe(true);
    expect(save.settings.reducedFlashEnabled).toBe(false);
    expect(save.progress.runsFinished).toBe(4);
    expect(save.progress.bestiary.scuttler).toEqual({ seen: 3, kills: 12 });
    expect(save.expedition).toBeNull();
  });

  it("round-trips a mid-run expedition autosave through storage", () => {
    const storage = fakeStorage({});
    const store = new LocalSaveStore(storage);
    store.saveExpedition({
      mapSeed: 2026,
      threatTier: 2,
      currentNodeId: 5,
      clearedNodeIds: [1, 3, 5],
      build: {
        health: 7.4, shield: 1, level: 4, experience: 12, scrap: 55,
        weapons: [{ weaponId: "bastion-service-rifle", tier: 2 }],
        upgrades: [{ upgradeId: "rapid-cycling", level: 3 }],
        transformation: committedCyberState(),
      },
      metrics: {
        kills: 12,
        scrapEarned: 44,
        damageByWeapon: { "bastion-service-rifle": 88 },
        damageBySecond: [40, 48],
        elapsedSeconds: 2,
        damageTaken: 9,
        eliteKills: 1,
        bossDamage: 12,
        highestHit: 8,
        criticalHits: 2,
        damageTakenBySource: { projectile: 9 },
        defeatCause: null,
      },
    });
    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.expedition?.mapSeed).toBe(2026);
    expect(reloaded.expedition?.threatTier).toBe(2);
    expect(reloaded.expedition?.clearedNodeIds).toEqual([1, 3, 5]);
    expect(reloaded.expedition?.build?.health).toBeCloseTo(7.4, 5);
    expect(reloaded.expedition?.build?.weapons).toEqual([{ weaponId: "bastion-service-rifle", tier: 2 }]);
    expect(reloaded.expedition?.build?.transformation?.committedPathId).toBe("cybernetic-ascension");
    expect(reloaded.expedition?.metrics).toMatchObject({
      damageBySecond: [40, 48],
      elapsedSeconds: 2,
      damageTaken: 9,
      eliteKills: 1,
      bossDamage: 12,
      highestHit: 8,
      criticalHits: 2,
      damageTakenBySource: { projectile: 9 },
    });
    const cleared = new LocalSaveStore(storage).clearExpedition();
    expect(cleared.expedition).toBeNull();
    expect(new LocalSaveStore(storage).load().expedition).toBeNull();
  });

  it("round-trips the schema-v9 Shrine/Event reward carrier and sanitizes junk", () => {
    const storage = fakeStorage({});
    new LocalSaveStore(storage).saveExpedition({
      mapSeed: 7, currentNodeId: 5, clearedNodeIds: [1, 5],
      build: {
        health: 30, shield: 0, level: 5, experience: 0, scrap: 40,
        weapons: [{ weaponId: "bastion-service-rifle", tier: 1 }],
        upgrades: [],
        relicIds: ["rel-blast-baffle", "rel-field-lattice"],
        equippedArtifactId: "art-event-horizon-core",
        maxHealthBonus: -20,
        weaponSlotBonus: 1,
      },
      metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
    });
    const reloaded = new LocalSaveStore(storage).load();
    expect(reloaded.version).toBe(SAVE_SCHEMA_VERSION);
    expect(reloaded.expedition?.build?.relicIds).toEqual(["rel-blast-baffle", "rel-field-lattice"]);
    expect(reloaded.expedition?.build?.equippedArtifactId).toBe("art-event-horizon-core");
    expect(reloaded.expedition?.build?.maxHealthBonus).toBe(-20);
    expect(reloaded.expedition?.build?.weaponSlotBonus).toBe(1);

    const junk = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        expedition: {
          mapSeed: 7, currentNodeId: 1, clearedNodeIds: [1],
          build: {
            health: 10, shield: 0, level: 2, experience: 0, scrap: 0, weapons: [], upgrades: [],
            relicIds: ["rel-blast-baffle", "not-a-relic", "art-event-horizon-core"],
            equippedArtifactId: "not-an-artifact",
            maxHealthBonus: "oops", weaponSlotBonus: -3,
          },
          metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
        },
      }),
    });
    const cleaned = new LocalSaveStore(junk).load().expedition?.build;
    expect(cleaned?.relicIds).toEqual(["rel-blast-baffle"]);
    expect(cleaned?.equippedArtifactId).toBeNull();
    expect(cleaned?.maxHealthBonus).toBe(0);
    expect(cleaned?.weaponSlotBonus).toBe(0);
  });

  it("round-trips the schema-v10 shop carrier so purchases survive a node transition", () => {
    // Every node change is a full page load, so an item that does not survive
    // this round trip does not exist as far as the run is concerned.
    const storage = fakeStorage({});
    new LocalSaveStore(storage).saveExpedition({
      mapSeed: 11, currentNodeId: 3, clearedNodeIds: [1, 3],
      build: {
        health: 22, shield: 0, level: 4, experience: 0, scrap: 60,
        weapons: [{ weaponId: "bastion-service-rifle", tier: 1 }],
        upgrades: [],
        ownedItemIds: ["scrap-magnet", "scrap-magnet", "not-an-item"],
        itemStats: { critChancePercent: 6, harvestingPercent: 10, notAStat: 99 } as never,
        bannedShopIds: ["shop-item:glass-cannon"],
      },
      metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
    });
    const build = new LocalSaveStore(storage).load().expedition?.build;
    expect(build?.ownedItemIds).toEqual(["scrap-magnet", "scrap-magnet"]);
    expect(build?.itemStats).toEqual({ critChancePercent: 6, harvestingPercent: 10 });
    expect(build?.bannedShopIds).toEqual(["shop-item:glass-cannon"]);
  });

  it("leaves a pre-v9 build without a reward carrier as empty defaults", () => {
    const legacy = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE, version: 8,
        expedition: {
          mapSeed: 9, currentNodeId: 1, clearedNodeIds: [1],
          build: { health: 10, shield: 0, level: 2, experience: 0, scrap: 0, weapons: [], upgrades: [] },
          metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
        },
      }),
    });
    const build = new LocalSaveStore(legacy).load().expedition?.build;
    expect(build?.relicIds).toEqual([]);
    expect(build?.equippedArtifactId).toBeNull();
    expect(build?.maxHealthBonus).toBe(0);
  });

  it("migrates pre-transformation builds to an empty safe state and sanitizes malformed v8 data", () => {
    const legacyStorage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        version: 7,
        expedition: {
          mapSeed: 9, currentNodeId: 1, clearedNodeIds: [1],
          build: { health: 10, shield: 0, level: 2, experience: 0, scrap: 0, weapons: [], upgrades: [] },
          metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
        },
      }),
    });
    expect(new LocalSaveStore(legacyStorage).load().expedition?.build?.transformation)
      .toEqual(createTransformationAffinityState());

    const malformed = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_SAVE,
        expedition: {
          mapSeed: 9, currentNodeId: 1, clearedNodeIds: [1],
          build: {
            health: 10, shield: 0, level: 2, experience: 0, scrap: 0, weapons: [], upgrades: [],
            transformation: { committedPathId: "church", paths: [{ pathId: "church", choiceIds: ["zealot"] }] },
          },
          metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} },
        },
      }),
    });
    expect(new LocalSaveStore(malformed).load().expedition?.build?.transformation)
      .toEqual(createTransformationAffinityState());
  });

  it("degrades a malformed expedition to no-run without touching settings", () => {
    const storage = fakeStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 2,
        settings: { screenShakeEnabled: false, soundEnabled: true, damageNumbersEnabled: true, cooldownTimersEnabled: true },
        progress: { runsFinished: 1, victories: 0, bestWaveReached: 3, bestiary: {} },
        expedition: { mapSeed: "corrupt", clearedNodeIds: "nope" },
      }),
    });
    const save = new LocalSaveStore(storage).load();
    expect(save.expedition).toBeNull();
    expect(save.settings.screenShakeEnabled).toBe(false);
    expect(save.progress.bestWaveReached).toBe(3);
  });
});

it("retains the optional affinity HUD preference across store reloads", () => {
  const storage = fakeStorage();
  const first = new LocalSaveStore(storage);
  expect(first.load().settings.affinityHudEnabled).toBe(true);
  first.updateSettings({ affinityHudEnabled: false });
  expect(new LocalSaveStore(storage).load().settings.affinityHudEnabled).toBe(false);
});
