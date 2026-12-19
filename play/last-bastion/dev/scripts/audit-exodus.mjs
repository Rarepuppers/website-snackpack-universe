import { createServer } from "vite";
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
const { CombatSimulation } = await server.ssrLoadModule("/src/game/combat/CombatSimulation.ts");
const { choosePolicyOption } = await server.ssrLoadModule("/src/game/telemetry/BalanceAudit.ts");
const norm = (x, y) => ({ x: x / (Math.hypot(x, y) || 1), y: y / (Math.hypot(x, y) || 1) });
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
  let lastWave = 0;
  let noKills = 0,
    lastKills = -1;
  const ticks = Array(11).fill(0);
  for (let i = 0; i < 4800; i++) {
    if (!s.pendingDecision && s.status === "combat") {
      ticks[s.waveNumber]++;
      if (process.env.LB_WAVE_ENTRIES === "1" && s.waveNumber !== lastWave) {
        lastWave = s.waveNumber;
        const rack = s.weaponInventory.rack;
        console.log(
          "entry",
          heroId,
          seed,
          lastWave,
          s.level,
          s.equippedWeapons.length,
          rack.length,
          Math.max(...rack.map((r) => r.tile?.tier ?? 0)),
          s.equippedWeapons.map((w) => w.weaponId).join(","),
          rack.filter((r) => r.tile?.tier === 5).length,
        );
      }
    }
    if (s.pendingDecision)
      choosePolicyOption(sim, process.env.LB_POLICY ?? "cautious", s.pendingDecision.options);
    const { x, y } = s.playerPosition;
    const dist = (e) => Math.hypot(e.position.x - x, e.position.y - y);
    const e = [...s.enemies].sort((a, b) => dist(a) - dist(b))[0];
    const target = [...s.eliteRewards, ...s.pickups, ...s.powerups].sort((a, b) => dist(a) - dist(b))[0];
    const aim = e ? norm(e.position.x - x, e.position.y - y) : { x: 1, y: 0 };
    const phase = i * 0.04;
    let move = norm(Math.cos(phase), Math.sin(phase));
    if (e && dist(e) > 5) move = norm(aim.x + 0.6 * move.x, aim.y + 0.6 * move.y);
    else if (target && (!e || dist(e) > 2.6)) move = norm(target.position.x - x, target.position.y - y);
    else if (e) move = norm(-aim.y - 0.6 * aim.x, aim.x - 0.6 * aim.y);
    // Escape a corner if orbiting the final enemy keeps both sides in cover.
    if (s.runMetrics.kills !== lastKills || s.pendingDecision) {
      noKills = 0;
      lastKills = s.runMetrics.kills;
    }
    if (s.enemies.length && s.waveNumber < 10 && ++noKills > 300) {
      move = norm(sim.widthMetres / 2 - x, sim.heightMetres / 2 - y);
      if (noKills >= 350) noKills = 0;
    }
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
const { empty, start, combatContext, resolve, chooseEvent } = await server.ssrLoadModule(
  "/src/game/exodus/Campaign.ts",
);
const { expeditionBuildFromCombatSnapshot: capture } = await server.ssrLoadModule(
  "/src/game/expedition/ExpeditionBuildSnapshot.ts",
);
try {
  for (const pilot of ["marine", "medic", "scout", "assault", "tactician"]) {
    const cleared = [];
    for (let seed = 1; seed <= Number(process.argv[2] ?? 4); seed++) {
      const fleet = empty();
      let r = (fleet.run = start(seed, pilot));
      while (fleet.run && r.turn < 24) {
        if (!r.step) chooseEvent(r, r.sector % 2);
        r.fight = ["Horde", "Champion", "Boss"][r.step - 1];
        const { encounter } = combatContext(r);
        const s = fight(pilot, encounter.seed, {
          fieldRules: true,
          expeditionEncounter: encounter,
          startingBuild: r.build,
        });
        if (s.status !== "victory" && s.status !== "defeat") {
          console.warn(
            "Timed out",
            pilot,
            seed,
            r.turn,
            s.enemies.map((e) => [e.type, e.health]).slice(0, 3),
            s.equippedWeapons.map((w) => w.weaponId),
          );
          break;
        }
        resolve(fleet, s.status === "victory", capture(s), s.playerMaxHealth);
      }
      cleared.push(r.turn);
    }
    console.log(pilot, cleared);
  }
} finally {
  await server.close();
}
