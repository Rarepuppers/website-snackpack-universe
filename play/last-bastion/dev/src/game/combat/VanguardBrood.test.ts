import { describe, expect, it } from "vitest";
import { CombatSimulation } from "./CombatSimulation";
import { brood, broodIndex } from "./VanguardBrood";

describe("Vanguard specialists",()=>{
  it("rotates through all 16 sprite rows without consuming the director random stream",()=>{
    expect(new Set(brood.map((_,seed)=>broodIndex(seed,11,2))).size).toBe(16);
  });
  for (const [role,[name]] of brood.entries()) {
    it(name+" warns before committing and keeps its original aim",()=>{
      const sim=new CombatSimulation({quickDrop:true,seed:44});
      const p=sim.snapshot().playerPosition;
      const id=sim.spawnEnemy("scuttler",{x:p.x+5,y:p.y});
      const e=sim["enemies"].find(v=>v.id===id)!;
      e.broodIndex=role;
      e.mutationTimer=.76;
      expect(sim["tickBrood"](e,.05)).toBe(true);
      expect(e.lockedAim?.x).toBeCloseTo(-1);
      expect(sim.snapshot().enemyProjectiles).toHaveLength(0);
      sim["playerPosition"]={x:p.x,y:p.y+2};
      sim["tickBrood"](e,.72);
      const shots=sim.snapshot().enemyProjectiles;
      expect(shots).toHaveLength(role===2?3:role===11?2:role===10||role===14?1:0);
      if(role===14||role===10)expect(Math.cos(shots[0]!.rotationRadians)).toBeCloseTo(-1);
      if([0,1,3,4,6,13].includes(role))expect(e.lockedAim?.x).toBeCloseTo(-1);
      if(role===5)expect(sim.snapshot().enemies.filter(v=>v.type==="swarm-scuttler")).toHaveLength(2);
    });
  }
});
