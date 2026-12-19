import { describe, expect, it } from "vitest";
import { DEFAULT_SAVE, type SAVE_SCHEMA_VERSION, type SaveData } from "../save/LocalSaveStore";
import { resolveCloudSaveConflict, type CloudSaveEnvelope } from "./CloudSavePolicy";
import { createRunSummary } from "../run/RunSummary";
import { createRunHistoryEntry } from "../run/RunHistory";

function save(overrides: Partial<SaveData> = {}): SaveData {
  return JSON.parse(JSON.stringify({ ...DEFAULT_SAVE, ...overrides })) as SaveData;
}

describe("cloud-save conflict policy", () => {
  it("takes preferences from the newer revision while merging monotonic progress by maxima", () => {
    const local: CloudSaveEnvelope = {
      deviceId: "desktop-a", revision: 4, updatedAtMs: 100,
      save: save({ progress: { ...DEFAULT_SAVE.progress, totalKills: 500, victories: 1 }, selectedHeroId: "marine" }),
    };
    const remote: CloudSaveEnvelope = {
      deviceId: "desktop-b", revision: 5, updatedAtMs: 90,
      save: save({ progress: { ...DEFAULT_SAVE.progress, totalKills: 300, victories: 3 }, selectedHeroId: "medic" }),
    };
    const result = resolveCloudSaveConflict(local, remote);
    expect(result.preference).toBe("remote");
    expect(result.save.selectedHeroId).toBe("medic");
    expect(result.save.progress.totalKills).toBe(500);
    expect(result.save.progress.victories).toBe(3);
  });

  it("merges Ascendancy discoveries and personal records without counting shared kills twice",()=>{
    const a=save(), b=save();
    a.progress.weapons={scattergun:{tier:5,kills:45,victories:1,bestDamage:390}};
    b.progress.weapons={scattergun:{tier:3,kills:53,victories:2,bestDamage:260}};
    a.progress.discoveries=["legend-scattergun"];
    b.progress.discoveries=["legend-arc-carbine"];
    const result=resolveCloudSaveConflict(
      {deviceId:"a",revision:1,updatedAtMs:10,save:a},
      {deviceId:"b",revision:2,updatedAtMs:20,save:b}
    );
    expect(result.save.progress.weapons?.scattergun).toEqual({tier:5,kills:53,victories:2,bestDamage:390});
    expect(result.save.progress.discoveries?.sort()).toEqual(["legend-arc-carbine","legend-scattergun"]);
  });

  it("is deterministic on ties and flags divergent active runs", () => {
    const expedition = { mapSeed: 1, currentNodeId: 2, clearedNodeIds: [], build: null, metrics: { kills: 0, scrapEarned: 0, damageByWeapon: {} } };
    const local: CloudSaveEnvelope = { deviceId: "a", revision: 1, updatedAtMs: 10, save: save({ expedition }) };
    const remote: CloudSaveEnvelope = { deviceId: "b", revision: 1, updatedAtMs: 10, save: save({ expedition: { ...expedition, mapSeed: 2 } }) };
    const result = resolveCloudSaveConflict(local, remote);
    expect(result.preference).toBe("remote");
    expect(result.divergentActiveRuns).toBe(true);
    expect(result.save.expedition?.mapSeed).toBe(2);
  });

  it("keeps device-specific display preferences local during cloud reconciliation", () => {
    const localSettings = {
      ...DEFAULT_SAVE.settings,
      displaySizePercent: 80,
      presentationMode: "fill" as const,
      fullscreenMode: "windowed" as const,
      selectedDisplayId: "deck-panel",
      frameCap: 60 as const,
      brightness: 0.8,
      gamma: 1.2,
      screenShakeIntensity: 0.25,
    };
    const remoteSettings = {
      ...DEFAULT_SAVE.settings,
      displaySizePercent: 150,
      presentationMode: "crisp" as const,
      fullscreenMode: "borderless" as const,
      selectedDisplayId: "ultrawide",
      frameCap: 144 as const,
      brightness: 1.3,
      gamma: 1.7,
      screenShakeIntensity: 0.75,
    };
    const local: CloudSaveEnvelope = {
      deviceId: "deck", revision: 1, updatedAtMs: 10,
      save: save({ settings: localSettings }),
    };
    const remote: CloudSaveEnvelope = {
      deviceId: "desktop", revision: 2, updatedAtMs: 20,
      save: save({ settings: remoteSettings }),
    };
    const settings = resolveCloudSaveConflict(local, remote).save.settings;
    expect(settings).toMatchObject({
      displaySizePercent: 80,
      presentationMode: "fill",
      fullscreenMode: "windowed",
      selectedDisplayId: "deck-panel",
      frameCap: 60,
      brightness: 0.8,
      gamma: 1.2,
      screenShakeIntensity: 0.75,
    });
  });

  it("unions permanent Armory purchases and max-merges lifetime marks", () => {
    const local: CloudSaveEnvelope = {
      deviceId: "a", revision: 1, updatedAtMs: 10,
      save: save({
        progress: { ...DEFAULT_SAVE.progress, commandMarksLifetime: 15, purchasedArmoryNodeIds: ["armory-scattergun"] },
        selectedArmoryNodeId: "armory-scattergun",
      }),
    };
    const remote: CloudSaveEnvelope = {
      deviceId: "b", revision: 2, updatedAtMs: 20,
      save: save({
        progress: { ...DEFAULT_SAVE.progress, commandMarksLifetime: 13, purchasedArmoryNodeIds: ["armory-scattergun", "armory-arc-carbine"] },
        selectedArmoryNodeId: "armory-arc-carbine",
      }),
    };
    const merged = resolveCloudSaveConflict(local, remote).save;
    expect(merged.progress.commandMarksLifetime).toBe(15);
    expect(merged.progress.purchasedArmoryNodeIds).toEqual(["armory-scattergun", "armory-arc-carbine"]);
    expect(merged.selectedArmoryNodeId).toBe("armory-arc-carbine");
  });

  it("unions divergent run histories and makes the newest merged run current", () => {
    const summary = (waveReached: number) => createRunSummary({
      mode: "quick-drop", outcome: "defeat", heroId: "marine", perkId: null,
      waveReached, nodesCleared: 0, kills: waveReached, scrapEarned: 0, scrapBanked: 0,
      level: 1, damageByWeapon: {}, weapons: [], upgrades: [],
    });
    const localEntry = createRunHistoryEntry(summary(4), 100, 1);
    const remoteEntry = createRunHistoryEntry(summary(7), 200, 2);
    const sharedEntry = createRunHistoryEntry(summary(2), 50, 0);
    const local: CloudSaveEnvelope = {
      deviceId: "a", revision: 3, updatedAtMs: 300,
      save: save({ runHistory: [localEntry, sharedEntry], lastRunSummary: localEntry.summary }),
    };
    const remote: CloudSaveEnvelope = {
      deviceId: "b", revision: 2, updatedAtMs: 200,
      save: save({ runHistory: [remoteEntry, sharedEntry], lastRunSummary: remoteEntry.summary }),
    };
    const merged = resolveCloudSaveConflict(local, remote).save;
    expect(merged.runHistory.map((entry) => entry.summary.waveReached)).toEqual([7, 4, 2]);
    expect(merged.lastRunSummary).toEqual(remoteEntry.summary);
  });

  it("rejects unknown schemas rather than corrupting them", () => {
    const envelope: CloudSaveEnvelope = { deviceId: "a", revision: 1, updatedAtMs: 1, save: save() };
    expect(() => resolveCloudSaveConflict(envelope, { ...envelope, save: { ...save(), version: 99 as typeof SAVE_SCHEMA_VERSION } }))
      .toThrow("unsupported");
  });
});
