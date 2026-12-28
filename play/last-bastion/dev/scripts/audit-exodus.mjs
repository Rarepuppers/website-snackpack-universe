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
const trial = process.env.LB_TRIAL;
let combat, report;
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
  combat = { ticks: 0, shield: 0, crowded: 0, upgrade: 0 };
  let lastWave = 0;
  let noKills = 0,
    lastKills = -1;
  const ticks = Array(11).fill(0);
  for (let i = 0; i < 4800; i++) {
    if (!s.pendingDecision && s.status === "combat") {
      ticks[s.waveNumber]++;
      if (trial) {
        combat.ticks++;
        if (s.playerShield > 0) combat.shield++;
        if (
          s.enemies.filter(
            (e) => Math.hypot(e.position.x - s.playerPosition.x, e.position.y - s.playerPosition.y) < 3,
          ).length >= 3
        )
          combat.crowded++;
        if (!combat.upgrade && s.level > 1) combat.upgrade = combat.ticks;
      }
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
    const priority =
      (process.env.LB_MIX || process.env.LB_FERRY) &&
      i > 600 &&
      s.enemies.find((unit) => unit.rank === "mini-boss" || unit.rank === "boss");
    const terminal =
      process.env.LB_FERRY &&
      s.denyObjective?.status === "active" &&
      s.enemies.filter((enemy) => enemy.type === "storm-node").sort((a, b) => dist(a) - dist(b))[0];
    const e = terminal || priority || [...s.enemies].sort((a, b) => dist(a) - dist(b))[0];
    const target = [...s.eliteRewards, ...s.pickups, ...s.powerups].sort((a, b) => dist(a) - dist(b))[0];
    const aim = e ? norm(e.position.x - x, e.position.y - y) : { x: 1, y: 0 };
    const phase = i * 0.04;
    let move = norm(Math.cos(phase), Math.sin(phase));
    if (priority && dist(priority) > 2.8) move = norm(aim.x + 0.3 * move.x, aim.y + 0.3 * move.y);
    else if (e && dist(e) > 5) move = norm(aim.x + 0.6 * move.x, aim.y + 0.6 * move.y);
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
    if (terminal && dist(terminal) > 2.5) move = aim;
    if (process.env.LB_FERRY && s.collectObjective?.status === "active") {
      const cargo = s.collectObjective.pickups.find((item) => !item.collected)?.position;
      if (cargo) move = norm(cargo.x - x, cargo.y - y);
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
        evasiveMovePressed: e && dist(e) < (trial === "proactive" ? 3.2 : 1.8) && s.evasiveReady,
        pausePressed: false,
        restartPressed: false,
      },
      0.05,
    );
    if (!s.pendingDecision && ["victory", "defeat"].includes(s.status)) break;
  }

  return s;
}
const { empty, start, combatContext, resolve, chooseEvent, routes, service, chart, signal, directive } =
  await server.ssrLoadModule("/src/game/exodus/Campaign.ts");
const { expeditionBuildFromCombatSnapshot: capture } = await server.ssrLoadModule(
  "/src/game/expedition/ExpeditionBuildSnapshot.ts",
);
try {
  for (const pilot of ["marine", "medic", "scout", "assault", "tactician"]) {
    if (process.env.LB_PILOT && pilot !== process.env.LB_PILOT) continue;
    const cleared = [];
    report = {
      pilot,
      trial,
      wins: 0,
      early: 0,
      damage: {},
      weapons: {},
      lost: {},
      ticks: 0,
      crowded: 0,
      shield: 0,
      kills: 0,
      bossSeconds: 0,
      bosses: 0,
      firstUpgrade: [],
      groups: {},
    };
    const offset = Number(process.env.LB_OFFSET ?? 0);
    for (let seed = 1 + offset; seed <= offset + Number(process.argv[2] ?? 4); seed++) {
      const fleet = empty();
      const ferry = process.env.LB_FERRY;
      let r = (fleet.run = start(
        seed,
        pilot,
        Number(process.env.LB_LEVEL ?? 0),
        ferry ? "Night Ferry" : "Campaign",
      ));
      const mixed = !!process.env.LB_MIX;
      if (mixed && seed % 4 >= 2) {
        r.flags.push("clinic", "engineer", "gunner", "signals", "biologist", "quartermaster");
        r.guard++;
        r.science++;
      }
      const group = !mixed
        ? "standardFresh"
        : (seed % 2 ? "alternate" : "standard") + (seed % 4 >= 2 ? "HQ" : "fresh");
      while (fleet.run && r.turn < 24) {
        if (process.env.LB_LEGACY) delete r.aftermath;
        if (r.aftermath) {
          if (r.turn === 6 && !r.order) chart(r, mixed && seed % 2 === 1);
          if (r.turn === 12 && !r.priority) directive(r, "Rescue");
          if (r.pending) signal(r)?.options[0][2]();
        }
        if (!ferry && !r.step) chooseEvent(r, r.sector % 2);
        signal(r)?.options.at(-1)[2]();
        r.fight = ["Horde", "Champion", "Boss"][r.step - 1];
        if (ferry) r.fight = routes(r).at(ferry === "rescue" ? 0 : -1);
        if (mixed && seed % 2) r.fight = routes(r).at(-1);
        if (mixed && r.build && ((seed + r.turn) % 6) % 3 === 2 && r.build.scrap >= 50) {
          r.build.scrap -= 50;
          service(r, "Shop");
        }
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
        if (trial) {
          const m = s.runMetrics;
          if (
            ferry &&
            s.status === "victory" &&
            [s.collectObjective, s.denyObjective, s.escortObjective].some((o) => o && o.status !== "complete")
          )
            throw Error("Unfinished objective counted as victory");
          if (ferry && s.status === "defeat") {
            report.causes ??= {};
            const cause = m.defeatCause ?? "unknown";
            report.causes[cause] = (report.causes[cause] ?? 0) + 1;
          }
          for (const k of ["ticks", "shield", "crowded"]) report[k] += combat[k];
          for (const [dst, src] of [
            ["weapons", m.damageByWeapon],
            ["damage", m.damageTakenBySource],
          ])
            for (const [key, v] of Object.entries(src)) report[dst][key] = (report[dst][key] ?? 0) + v;
          report.kills += m.kills;
          if (!r.turn && combat.upgrade) report.firstUpgrade.push(combat.upgrade * 0.05);
          if (r.fight === "Boss" && s.status === "victory") {
            report.bosses++;
            report.bossSeconds += m.elapsedSeconds;
          }
          if (s.status === "defeat") {
            const k = r.sector + "-" + r.fight;
            report.lost[k] = (report.lost[k] ?? 0) + 1;
            if (r.sector < 2 && r.fight === "Horde") report.early++;
          }
        }
        resolve(fleet, s.status === "victory", capture(s), s.playerMaxHealth);
      }
      cleared.push(r.turn);
      if (r.turn === (ferry ? 5 : 24)) {
        report.wins++;
        report.groups[group] = (report.groups[group] ?? 0) + 1;
      }
    }
    console.log(trial ? JSON.stringify(report) : [pilot, cleared]);
  }
} finally {
  await server.close();
}
