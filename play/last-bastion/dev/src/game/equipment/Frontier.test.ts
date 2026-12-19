import { evolutions } from "../content/Ascendancy";
import { describe, it, expect } from "vitest";
import { CombatSimulation, BOSS_KINDS, MINI_BOSS_KINDS } from "../combat/CombatSimulation";
import { ELITE_KINDS } from "../combat/EliteCadence";
import { dropWave } from "../combat/QuickDrop";
import { ITEM_CATALOG } from "../content/itemCatalog";
import { FRONTIER_IDS, WEAPON_CHEST_POOL, WEAPON_CATALOG } from "../content/weaponCatalog";
import { links, kits, validRecord, talents, FieldArmoury } from "./FieldArmoury";
import { weaponTilePresentation } from "../ui/WeaponTileFrames";
import { expeditionBuildFromCombatSnapshot } from "../expedition/ExpeditionBuildSnapshot";
import { LocalSaveStore } from "../save/LocalSaveStore";

describe("Frontier",()=>{
  it("restores legendary transformations, hybrid training and their upgrade caps",()=>{
    const sim=new CombatSimulation({quickDrop:true,seed:32,startingScrap:1000});
    const f=sim.field!;
    for(let i=0;i<14;i++)f.level();
    expect(f.state.choices).toHaveLength(4);
    sim["openField"](true);
    const mount=sim.snapshot().weaponInventory.rack.findIndex(slot=>!!slot.tile);
    for(let n=1;n<5;n++)expect(sim.chooseOption("tune-"+mount)).toBe(true);
    expect(sim.fieldActions.some(a=>a.id==="tune-"+mount)).toBe(false);
    const restored=new CombatSimulation({fieldRules:true,startingBuild:expeditionBuildFromCombatSnapshot(sim.snapshot())});
    expect(restored.snapshot().weaponInventory.rack.find(r=>r.tile)?.tile?.tier).toBe(5);
    const weapon=restored.snapshot().equippedWeapons[0]!;
    expect(restored.legendary.has(weapon.weaponId)).toBe(true);
    expect(weapon.stats.displayName).toBe(evolutions[weapon.weaponId].name);
    expect(restored.field!.state.choices).toEqual(f.state.choices);
  });
  it("applies both halves of a combo kit once",()=>{
    const sim=new CombatSimulation({quickDrop:true,seed:35});
    sim.field!.state.primary="scrap-run";
    sim.useReserveKit("primary");
    expect(sim.field!.state.primary).toBeUndefined();
    expect(sim.snapshot().activeBuffs).toHaveLength(2);
    sim.useReserveKit("primary");
    expect(sim.snapshot().activeBuffs).toHaveLength(2);
  });
  it("remembers threat colours, shot opacity and the player's suit preference",()=>{
    const data=new Map<string,string>();
    const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
    const store=new LocalSaveStore(storage);
    expect(store.load().settings).toMatchObject({enemyGlow:"medium",dangerHue:"red"});
    const options = {enemyGlow:"off",dangerHue:"cyan",friendlyOpacity:"50%",suitArt:"classic",attackWarnings:"standard"} as const;
    store.updateSettings(options);
    expect(new LocalSaveStore(storage).load().settings).toMatchObject(options);
  });
  it("keeps the starting weapon upgrade exactly once after purchases and locks",()=>{
    const sim=new CombatSimulation({quickDrop:true,seed:31415,perkId:"perk-veteran",startingScrap:100});
    const option=sim.snapshot().pendingDecision!.options.find(a=>a.id.includes("rapid-cycling"))!;
    expect(sim.chooseOption(option.id)).toBe(true);
    const initial=sim.snapshot().equippedWeapons[0]!;
    const interval=initial.stats.fireIntervalSeconds;
    expect(interval).toBeLessThan(WEAPON_CATALOG[initial.weaponId].fireIntervalSeconds);
    sim["openField"](true);
    for(const action of ["lock-1","buy-0","lock-1"]){
      expect(sim.chooseOption(action)).toBe(true);
      expect(sim.snapshot().equippedWeapons.find(w=>w.instanceId===initial.instanceId)!.stats.fireIntervalSeconds).toBe(interval);
    }
    const build=expeditionBuildFromCombatSnapshot(sim.snapshot());
    const restored=new CombatSimulation({fieldRules:true,startingBuild:build});
    expect(restored.snapshot().equippedWeapons.find(w=>w.weaponId===initial.weaponId)!.stats.fireIntervalSeconds).toBe(interval);
  });
  it("keeps filler between 45 and 55 percent across seeds",()=>{
    const elites=new Set();
    for(let seed=0;seed<42;seed++){
      const all=Array.from({length:10},(_,i)=>dropWave(i,seed).plans).flat();
      const ratio=all.filter(p=>p.type==="scuttler"||p.type==="swarm-scuttler").length/all.length;
      expect(ratio).toBeGreaterThanOrEqual(.45);
      expect(ratio).toBeLessThanOrEqual(.55);
      all.filter(p=>p.rank==="elite").forEach(p=>elites.add(p.eliteKind));
    }
    expect(elites.size).toBe(ELITE_KINDS.length);
  });
  it("rotates bosses and their attack variants over 42 runs",()=>{
    const mid=new Set(),end=new Set();
    for(let seed=0;seed<42;seed++){
      for(const wave of [4,9]){
        const sim=new CombatSimulation({quickDrop:true,seed});
        sim["beginWave"](wave);
        sim["updateWaveSpawns"](1);
        const enemy=sim.snapshot().enemies.find(e=>e.rank===(wave===4?"mini-boss":"boss"))!;
        (wave===4?mid:end).add(enemy.type+(enemy.mutation?"-alt":""));
      }
    }
    expect(mid.size).toBe(MINI_BOSS_KINDS.length*2);
    expect(end.size).toBe(BOSS_KINDS.length*2);
  });
  it("assigns a dedicated tile and a usable firing profile to each new weapon",()=>{
    const tiles=new Set();
    for(const id of FRONTIER_IDS){
      expect(WEAPON_CHEST_POOL).toContain(id);
      expect(WEAPON_CATALOG[id].projectileDamage).toBeGreaterThan(0);
      expect(weaponTilePresentation(id).texture).toBe("frontier-tiles");
      tiles.add(weaponTilePresentation(id).frame);
    }
    expect(tiles.size).toBe(38);
    expect(links(["ice-pick","cold-snap","cryo-lance"],3)[0]?.grade).toBe(2);
  });
  it("draws all kits and equipment through actual field stock",()=>{
    const items=new Set(),available=new Set();
    const sim=new CombatSimulation({quickDrop:true,seed:13,startingScrap:500});
    sim["openField"](true);
    const c=sim.fieldCounter!,f=sim.field!;
    for(let i=0;i<1800;i++){
      c.stage=1+i%9;f.open(c);
      expect(f.offers).toHaveLength(5);
      for(const offer of f.offers){
        if(offer?.item)items.add(offer.item);
        if(offer?.kind==="kit")available.add(kits[offer.index]);
      }
    }
    expect(items.size).toBe(ITEM_CATALOG.length);
    expect(available.size).toBe(kits.length);
  });
  it("saves alternate kits and consumes each once",()=>{
    const sim=new CombatSimulation({quickDrop:true,heroId:"medic",seed:13,startingScrap:500});
    sim["openField"](true);
    const f=sim.field!;
    f.offers=[{kind:"kit",index:2,tier:1,price:12},{kind:"kit",index:3,tier:1,price:12}];
    sim["fieldMenu"]();
    expect(sim.chooseOption("buy-0")).toBe(true);
    expect(sim.chooseOption("buy-1")).toBe(true);
    const build=expeditionBuildFromCombatSnapshot(sim.snapshot());
    const next=new CombatSimulation({heroId:"medic",fieldRules:true,startingBuild:build});
    expect(next.field!.state.secondary).toBe("overcharge");
    next.useReserveKit("secondary");
    expect(next.field!.state.secondary).toBeUndefined();
    expect(next.snapshot().activeBuffs.length).toBeGreaterThan(0);
    expect(next.field!.state.primary).toBe("aegis");
  });
  it("saves discoveries once and survives reloading",()=>{
    const data=new Map<string,string>();
    const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
    const store=new LocalSaveStore(storage);
    store.recordDiscoveries(["cinder-fan","cinder-fan","rel-stone-drill"]);
    expect(new LocalSaveStore(storage).load().progress.discoveries).toEqual(["cinder-fan","rel-stone-drill"]);
  });
  it("validates expanded ranks and rejects forged stock",()=>{
    const f=new FieldArmoury("marine",5);
    expect(talents).toHaveLength(90);
    expect(validRecord({...f.state,locked:{kind:"item",item:"absent",tier:1,index:0,price:12}})).toBe(false);
    expect(validRecord({...f.state,secondary:"unavailable"})).toBe(false);
  });
});