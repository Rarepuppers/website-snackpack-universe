import { CombatSimulation } from "../combat/CombatSimulation";
import { expect, it } from "vitest";
import { generateConvoyMap, nextDepotDistance, traversableNodeIds, type ExpeditionNode } from "./ExpeditionMap";
import { moveToNode, resumeExpeditionRun, startExpeditionRun } from "./ExpeditionRun";
import { expeditionEncounterForNode } from "./ExpeditionEncounter";
import { buildBudgetDensityWave, ENEMY_THREAT_COST, pressureRoleOf } from "../combat/DensityDirector";

it("checks every path in 10,000 convoy charts", () => {
  const counts = new Set<number>();
  let routes = 0;
  for (let seed = 1; seed <= 10000; seed++) {
    const map = generateConvoyMap(seed,(["alien-hive","machine-foundry","containment-underworld"] as const)[seed%3]);
    const nodes = new Map(map.nodes.map(n => [n.id,n]));
    if (traversableNodeIds(map).size !== nodes.size) throw Error("Unreachable node "+seed);
    let safe = false, specialist = false, premium = false;
    function visit(n: ExpeditionNode, forks:number, forced:boolean, danger:boolean, shop:boolean) {
      if (n.type === "boss") {
        if (forks < 3 || n.column !== 7 || n.next.length) throw Error("Gate "+seed);
        safe ||= !danger;
        specialist ||= shop;
        premium ||= danger;
        routes++;
        return;
      }
      counts.add(n.next.length);
      if (!n.next.length || n.next.length > 3 || (n.column < 6 && forced && n.next.length === 1)) throw Error("Branch "+seed);
      const hard = n.type === "elite" || n.type === "mini-boss";
      for (const id of n.next) {
        const target = nodes.get(id)!;
        if (target.column !== n.column+1 || target.themeId === n.themeId ||
          (hard && ["elite","mini-boss"].includes(target.type))) throw Error("Adjacent "+seed);
        visit(target, forks + Number(n.next.length > 1),n.next.length === 1,danger||hard,shop||!!n.shopProfileId);
      }
    }
    visit(map.nodes[0]!,0,false,false,false);
    if (!safe || !specialist || !premium || nextDepotDistance(map,map.nodes[0]!) !== 2) throw Error("Missing option "+seed);
  }
  expect([...counts].sort()).toEqual([1,2,3]);
  expect(routes).toBeGreaterThanOrEqual(80000);
}, 20000);

it("rebuilds the same pending node for both map versions and all finales", () => {
  for (const version of [undefined,2] as const) for(const seed of [117,118,119]) {
    const run = startExpeditionRun(seed,1,true,version);
    const pending = moveToNode(run,run.map.nodes[0]!.next[1]!)!;
    expect(resumeExpeditionRun(JSON.parse(JSON.stringify(pending.state)))?.map).toEqual(run.map);
    expect(run.map.lanes).toBe(version ? 5 : 3);
  }
});

it("keeps a standard opening, two objective choices and a progressive ordinary budget", () => {
  const map = generateConvoyMap(382);
  const first=map.nodes.filter(n=>n.column===1);
  expect(first.map(n=>expeditionEncounterForNode(map.seed,n).objectiveMode)).toEqual(["escort",null,"collect"]);
  const budgets=[1,2,3,4,5,6].map(column=>expeditionEncounterForNode(map.seed,{...first[0]!,column})
    .waves.reduce((sum,w)=>sum+w.threatBudget,0));
  expect(budgets).toEqual([140,200,270,340,415,510]);
});

it("changes regional enemies without increasing pressure costs or concurrency", () => {
  const baseline=buildBudgetDensityWave(140,5,true);
  for (const region of ["toxic-bloom","machine-foundry","science-wing"]) {
    const wave=buildBudgetDensityWave(140,5,true,true,1,region);
    expect(wave.liveCap).toBe(baseline.liveCap);
    expect(wave.plans).not.toEqual(baseline.plans);
    wave.plans.forEach((p,i)=>{
      const original=baseline.plans[i]!;
      expect(p.atSeconds).toBe(original.atSeconds);
      expect(pressureRoleOf(p.type)).toBe(pressureRoleOf(original.type));
      if (!p.rank) expect(ENEMY_THREAT_COST[p.type]).toBe(original.threatCost);
    });
  }
});

it("pays depot credit once and preserves original campaign pricing", () => {
  const idle = {move:{x:0,y:0},aim:{x:1,y:0},fireHeld:false,evasiveMovePressed:false,
    interactPressed:false,ultimatePressed:false,kitPressed:false,pausePressed:false,restartPressed:false};
  for (const chartVersion of [2,undefined] as const) {
    const expeditionEncounter = expeditionEncounterForNode(2,{
      id:8,column:2,lane:4,chartVersion,next:[],type:"supply-depot",themeId:"bastion-standard",
    });
    const sim = new CombatSimulation({ expeditionEncounter, seed:2, startingBuild:{
      health:1,shield:0,level:10,experience:0,scrap:100,weapons:[{weaponId:"bastion-service-rifle",tier:1}],upgrades:[],
    }});
    expect(sim.chooseOption("aegis-lattice")).toBe(true);
    for(let i=0;i<5;i++) sim.step(idle,.05);
    const state=sim.snapshot();
    expect(state.experience).toBe(chartVersion ? 32 : 0);
    expect(state.pendingDecision?.options.find(o=>o.id==="shop-repair")?.cost).toBe(chartVersion ? 18 : 40);
  }
});
