import { createServer } from "vite";
const server = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom",
});
try {
  const load = name => server.ssrLoadModule("/src/game/expedition/" + name + ".ts");
  const { startExpeditionRun } = await load("ExpeditionRun");
  const { projectCampaignRoutes } = await load("CampaignTuning");
  const { expeditionEncounterForNode } = await load("ExpeditionEncounter");
  for (const tier of [0, 1, 2]) {
    const levels = [], bosses = {};
    let largeGaps = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const { map } = startExpeditionRun(seed, tier, true, 2);
      const boss = expeditionEncounterForNode(seed, map.nodes.at(-1), tier).bossKind;
      bosses[boss] = (bosses[boss] ?? 0) + 1;
      const rows = projectCampaignRoutes(map, tier);
      if (!rows.length || rows.some(row => row.nodeIds.length !== 7 || row.nodeIds.includes(map.startNodeId)
          || row.nodeIds.at(-1) !== map.bossNodeId || row.shopVisits < 3)) throw Error("Invalid route " + seed);
      const entry = rows.map(row => row.projectedBossEntryLevel);
      levels.push(...entry);
      if (Math.max(...entry) - Math.min(...entry) > 4) largeGaps++;
    }
    levels.sort((a,b) => a-b);
    console.log({ tier, routes: levels.length, bosses, largeGaps, levels: [0,.1,.5,.9,1].map(q => levels[Math.floor(q*(levels.length-1))]) });
  }
} finally {
  await server.close();
}
