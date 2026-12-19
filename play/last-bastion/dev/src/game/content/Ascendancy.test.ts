import { describe, expect, it } from "vitest";
import { CombatSimulation } from "../combat/CombatSimulation";
import { contacts, evolutions } from "./Ascendancy";
import { WEAPON_CATALOG, WEAPON_CHEST_POOL, type WeaponId } from "./weaponCatalog";
import { GAME_ASSETS } from "../assets/GameAssetManifest";
import { expeditionBuildFromCombatSnapshot } from "../expedition/ExpeditionBuildSnapshot";

function load(ids: WeaponId[]) {
  return new CombatSimulation({fieldRules:true,heroId:"assault",autoStartWaves:false,seed:310,
    startingBuild:{health:10,shield:0,level:1,experience:0,scrap:0,
      weapons:ids.map(weaponId=>({weaponId,tier:5})),upgrades:[],relicIds:[]}});
}
const intent={move:{x:0,y:0},aim:{x:1,y:0},fireHeld:true,evasiveMovePressed:false,ultimatePressed:false,
  kitPressed:false,interactPressed:false,interactHeld:false,pausePressed:false,restartPressed:false};

describe("Ascendancy",()=>{
  it("covers each weapon, each contact and every animation frame once",()=>{
    const entries=Object.values(evolutions);
    expect(Object.keys(evolutions).sort()).toEqual(Object.keys(WEAPON_CATALOG).sort());
    expect(new Set(entries.map(e=>e.name)).size).toBe(72);
    expect(WEAPON_CHEST_POOL).not.toContain("event-horizon");
    expect(WEAPON_CHEST_POOL).not.toContain("auxiliary-drone");
    expect(entries.flatMap(e=>[e.frame,e.frame+1])).toEqual(Array.from({length:144},(_,i)=>i));
    expect(new Set(contacts.map(c=>c.id)).size).toBe(54);
    for(const sheet of new Set(contacts.map(c=>c.sheet))){
      const asset=GAME_ASSETS[sheet];
      if(asset.kind!=="spritesheet")throw Error(sheet);
      const frames=contacts.filter(c=>c.sheet===sheet).flatMap(c=>c.clips.flatMap(clip=>Array.from({length:clip.length},(_,i)=>i+clip.offset)));
      expect(frames).toEqual(Array.from({length:asset.frameCount},(_,i)=>i));
    }
  });

  for(const id of Object.keys(evolutions) as WeaponId[]){
    if(id==="auxiliary-drone")continue;
    it("restores and fires "+id,()=>{
      const sim=load([id]);
      const weapon=sim.snapshot().equippedWeapons[0]!;
      expect(weapon.stats.displayName).toBe(evolutions[id].name);
      const p=sim.snapshot().playerPosition;
      for(let j=0;j<8;j++)sim.spawnEnemy("abomination",{x:p.x+1.4+j*.25,y:p.y+(j%2)*.35});
      for(let tick=0;tick<70;tick++)sim.step(intent,.05);
      expect(sim.snapshot().runMetrics.damageByWeapon[id]??0).toBeGreaterThan(0);
      const restored=new CombatSimulation({fieldRules:true,startingBuild:expeditionBuildFromCombatSnapshot(sim.snapshot())});
      expect(restored.legendary.has(id)).toBe(true);
    });
  }
  it("resolves delayed damage once and credits the source",()=>{
    const sim=load(["pulse-driver"]);
    const p=sim.snapshot().playerPosition;
    sim.spawnEnemy("abomination",{x:p.x+2,y:p.y});
    const target=sim["enemies"][0]!;
    sim["damageEnemy"](target,2,"physical","pulse-driver");
    expect(sim["pendingSignatures"]).toHaveLength(1);
    const before=sim.snapshot().runMetrics.damageByWeapon["pulse-driver"]!;
    sim["runElapsedSeconds"]+=.5;
    sim["resolveSignatures"]();
    expect(sim["pendingSignatures"]).toHaveLength(0);
    expect(sim.snapshot().runMetrics.damageByWeapon["pulse-driver"]!).toBeGreaterThan(before);
  });
  it("cannot execute bosses or stack duplicate healing",()=>{
    const sim=load(["combat-knife","injector-carbine","injector-carbine"]);
    sim.spawnEnemy("abomination");
    const boss=sim["enemies"][0]!;
    boss.rank="boss";boss.maxHealth=100;boss.health=12;
    sim["damageEnemy"](boss,1,"physical","combat-knife");
    expect(boss.dead).toBe(false);
    sim["playerHealth"]=3;
    for(let j=0;j<3;j++){
      sim.spawnEnemy("scuttler");
      sim["damageEnemy"](sim["enemies"].at(-1)!,100,"physical","injector-carbine");
    }
    expect(sim.snapshot().playerHealth).toBe(4);
  });
  for(const count of [150,250,400])it("bounds secondary attacks with seven legends and "+count+" enemies",()=>{
    const sim=load(["shock-baton","plasma-saber","grenade-tube","tesla-coil","bastion-service-rifle","arc-carbine","cold-snap"]);
    expect(sim.legendary.size).toBe(7);
    const p=sim.snapshot().playerPosition;
    for(let j=0;j<count;j++)sim.spawnEnemy("scuttler",{x:p.x+1+(j%20)*.16,y:p.y-2+Math.floor(j/20)*.2});
    expect(sim.snapshot().enemies).toHaveLength(count);
    for(let j=0;j<40;j++){
      sim.step(intent,.05);
      expect(sim["pendingSignatures"].length).toBeLessThanOrEqual(48);
    }
    expect(sim.snapshot().runMetrics.kills).toBeGreaterThan(0);
  });
});
