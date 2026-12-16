import { createServer } from "vite";
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
const { CombatSimulation } = await server.ssrLoadModule("/src/game/combat/CombatSimulation.ts");
const { choosePolicyOption } = await server.ssrLoadModule("/src/game/telemetry/BalanceAudit.ts");
const norm = (x, y) => ({ x: x / (Math.hypot(x, y) || 1), y: y / (Math.hypot(x, y) || 1) });
const exp = await server.ssrLoadModule("/src/game/expedition/ExpeditionRun.ts");
const { expeditionEncounterForNode } = await server.ssrLoadModule(
  "/src/game/expedition/ExpeditionEncounter.ts",
);
const { expeditionBuildFromCombatSnapshot } = await server.ssrLoadModule(
  "/src/game/expedition/ExpeditionBuildSnapshot.ts",
);
const { dailySeed } = await server.ssrLoadModule("/src/game/run/DailyDrop.ts");

function fight(heroId, seed, extra = {}) {
  const sim = new CombatSimulation({
    heroId,
    perkId: "perk-veteran",
    seed,
    autoStartWaves: true,
    autoFireEnabled: true,
    ...extra,
  });
  let s = sim.snapshot();
  for (let i = 0; i < 24000; i++) {
    if (s.pendingDecision) choosePolicyOption(sim, "cautious", s.pendingDecision.options);
    const { x, y } = s.playerPosition;
    const dist = (e) => Math.hypot(e.position.x - x, e.position.y - y);
    const e = [...s.enemies].sort((a, b) => dist(a) - dist(b))[0];
    const target = [...s.eliteRewards, ...s.pickups, ...s.powerups].sort((a, b) => dist(a) - dist(b))[0];
    const aim = e ? norm(e.position.x - x, e.position.y - y) : { x: 1, y: 0 };
    const phase = i * 0.04;
    let move = norm(Math.cos(phase), Math.sin(phase));
    if (heroId === "tactician" && e && dist(e) < 5) move = norm(-aim.y - aim.x, aim.x - aim.y);
    else if (e && dist(e) > 5) move = norm(aim.x + 0.6 * move.x, aim.y + 0.6 * move.y);
    else if (target && (!e || dist(e) > 2.6)) move = norm(target.position.x - x, target.position.y - y);
    else if (e) move = norm(-aim.y - 0.6 * aim.x, aim.x - 0.6 * aim.y);
    s = sim.step(
      {
        aim,
        move,
        fireHeld: true,
        interactPressed: i % 10 === 0,
        interactHeld: true,
        ultimatePressed: !!e && s.ultimateReady,
        kitPressed: i % 200 === 0,
        evasiveMovePressed: e && dist(e) < 1.8 && s.evasiveReady,
        pausePressed: false,
        restartPressed: false,
      },
      0.05,
    );
    if (!s.pendingDecision && ["victory", "defeat"].includes(s.status)) break;
  }
  return s;
}
function route(run) {
  if (exp.isExpeditionComplete(run)) return [];
  for (const id of exp.selectableNodeIds(run)) {
    const node = run.map.nodes.find((n) => n.id === id);
    if (["shrine", "event"].includes(node.type)) continue;
    const next = exp.moveToNode(run, id);
    const rest = route({
      ...next,
      state: { ...next.state, clearedNodeIds: [...next.state.clearedNodeIds, id] },
    });
    if (rest) return [node, ...rest];
  }
}
let completed = 0;
try {
  const finales = new Set();
  for (let i = 1; i <= 60; i++) {
    let run = exp.startExpeditionRun(i,0,true,2);
    if (finales.has(run.state.finale)) continue;
    const nodes = route(run);
    if (!nodes) continue;
    for (const node of nodes) {
      run = exp.moveToNode(run, node.id);
      const enc = expeditionEncounterForNode(i, node);
      const s = fight("medic", enc.seed, { expeditionEncounter: enc, startingBuild: run.state.build });
      console.log(i, node.id, node.type, s.status, s.level);
      if (s.status !== "victory") break;
      run = exp.completeCurrentNode(run, expeditionBuildFromCombatSnapshot(s), s.runMetrics);
      run = exp.resumeExpeditionRun(JSON.parse(JSON.stringify(run.state)));
    }
    if (exp.isExpeditionComplete(run)) {
      console.log("Full expedition", i, run.state.finale, run.state.clearedNodeIds);
      finales.add(run.state.finale);
      completed++;
      if (finales.size === 3) break;
    }
  }
  for (const hero of ["marine", "medic", "assault", "tactician", "scout"]) {
    for (let i = 1; i <= (hero === "tactician" ? 25 : 6); i++) {
      const s = fight(hero, i, {});
      console.log(hero, i, s.status, s.waveNumber);
      if (s.status === "victory") {
        completed++;
        break;
      }
    }
  }
  const daily = fight("medic", dailySeed("2026-12-16"));
  console.log("Daily", daily.status, daily.waveNumber);
  if (completed !== 8 || daily.status !== "victory")
    throw Error("Expected all five hero victories, all three regional Expeditions and the fixed Daily");
} finally {
  await server.close();
}
