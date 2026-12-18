import { describe, it, expect } from "vitest";
import { CombatSimulation } from "./CombatSimulation";
import { dropArena, dropWave } from "./QuickDrop";
import type { PlayerIntent } from "../input/PlayerIntent";

function intent(overrides: Partial<PlayerIntent> = {}): PlayerIntent {
  return {
    move: { x: 0, y: 0 },
    aim: { x: 1, y: 0 },
    fireHeld: false,
    evasiveMovePressed: false,
    interactPressed: false,
    ultimatePressed: false,
    kitPressed: false,
    pausePressed: false,
    restartPressed: false,
    ...overrides,
  };
}

describe("Quick Drop",()=>{
  it("preserves early frame events when several ticks share a render", () => {
    const options = {quickDrop:true,seed:23};
    const reference = new CombatSimulation(options);
    const batched = new CombatSimulation(options);
    const frames = Array.from({length:5},()=>reference.step(intent(),.05));
    const combined = batched.stepFrame(intent(),.05,5);
    const events = frames.flatMap(frame=>frame.events);
    expect(events.length).toBeGreaterThan(0);
    expect(combined).toEqual({...frames.at(-1),events});
  });
  it("increases arrivals through wave nine and spaces ranked encounters",()=>{
    const waves=Array.from({length:10},(_,i)=>dropWave(i));
    expect(waves.map(w=>w.plans.length)).toEqual([36,44,72,91,84,132,160,192,244,1]);
    let rate=0;
    for(const wave of waves.slice(0,9)){
      const next=wave.plans.length/(wave.durationSeconds??30);
      expect(next).toBeGreaterThan(rate);
      rate=next;
      const ranks=wave.plans.filter(p=>p.rank);
      if(ranks.length>1) expect(ranks[1]!.atSeconds-ranks[0]!.atSeconds).toBeGreaterThanOrEqual(8);
      expect(wave.plans.at(-1)!.atSeconds).toBeLessThan(wave.durationSeconds??30);
    }
    expect(waves[1]!.plans.filter(p=>p.type==="slime-spitter")).toHaveLength(2);
    expect(waves[4]!.plans[0]!.rank).toBe("mini-boss");
  });
  it("keeps the seeded switch accessible and arena bounds valid",()=>{
    for(let seed=0;seed<4;seed++){
      for(let zone=0;zone<4;zone++){
        const arena=dropArena(seed,zone);
        const p=arena.fence!.switchPosition;
        expect(arena).toEqual(dropArena(seed,zone));
        for(const o of arena.obstacles){
          expect(o.x+o.width).toBeLessThan(arena.widthMetres);
          expect(o.y+o.height).toBeLessThan(arena.heightMetres);
          expect(p.x<o.x-1 || p.x>o.x+o.width+1 || p.y<o.y-1 || p.y>o.y+o.height+1).toBe(true);
        }
      }
    }
  });
  it("offers Veteran once before combat and keeps the older mode separate",()=>{
    const sim=new CombatSimulation({quickDrop:true,perkId:"perk-veteran",heroId:"marine"});
    const s=sim.snapshot();
    expect(s.level).toBe(2);
    expect(s.playerHealth).toBe(11);
    expect(s.pendingDecision?.title).toContain("VETERAN");
    expect(new CombatSimulation({perkId:"perk-veteran"}).snapshot().pendingDecision).toBeFalsy();
    const vanguard=new CombatSimulation({quickDrop:true,perkId:"perk-vanguard"}).snapshot();
    expect(vanguard.playerHealth).toBe(vanguard.playerMaxHealth);
  });
  it("gives Tactician a light sidearm only in Quick Drop",()=>{
    const loadout=(quickDrop:boolean)=>new CombatSimulation({heroId:"tactician",quickDrop})
      .snapshot().equippedWeapons.map(w=>w.stats.id);
    expect(loadout(true)).toEqual(["event-horizon","arc-carbine"]);
    expect(loadout(false)).toEqual(["event-horizon"]);
  });
  it("applies the selected stash and XP perks in a real run",()=>{
    const start=(perkId:"perk-logistician"|"perk-quartermaster"|"perk-fast-learner")=>
      new CombatSimulation({quickDrop:true,perkId});
    expect(start("perk-logistician").snapshot().weaponInventory.stash.length).toBe(7);
    expect(start("perk-quartermaster").snapshot().weaponInventory.stash.length).toBe(6);
    const fast=start("perk-fast-learner");
    fast.addExperience(8);
    expect(fast.snapshot().experience).toBe(9);
  });
  it.each(["siege-crusher","bastion-eater"] as const)("moves %s through a clear charge lane",type=>{
    const sim=new CombatSimulation({autoStartWaves:false,quickDrop:true,autoFireEnabled:false});
    if(type==="siege-crusher") sim.spawnMiniBoss(type,{x:29,y:9});
    else sim.spawnEnemy(type,{x:29,y:9});
    let moving=0;
    for(let i=0;i<480;i++){
      const e=sim.step(intent(),1/60).enemies[0]!;
      if(e.bastionEaterAction==="charge" || e.siegeCrusherPhase==="charge") moving++;
    }
    expect(moving).toBeGreaterThan(20);
  });
});
