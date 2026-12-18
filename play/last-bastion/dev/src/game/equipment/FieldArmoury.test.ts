import {describe,it,expect} from "vitest";
import {FieldArmoury,profiles,power,validRecord,type Counter,type Pilot} from "./FieldArmoury";
import {createWeaponInventory,type WeaponTile} from "./WeaponInventory";
import {CombatSimulation} from "../combat/CombatSimulation";
import {expeditionBuildFromCombatSnapshot} from "../expedition/ExpeditionBuildSnapshot";

const rifle:WeaponTile={instanceId:1,weaponId:"bastion-service-rifle",tier:1,weaponClass:"medium"};
function setup(){
 const f=new FieldArmoury("marine",314);
 const c:Counter={inventory:createWeaponInventory(["medium","all","all"],[{...rifle}]),stage:1,shop:true,cash:100,health:5,max:10,banned:new Set(),sale:.5};
 f.open(c);
 const act=(id:string)=>{
   const a=f.actions(c).find(x=>x.id===id);
   if(!a?.affordable)return false;
   c.cash-=a.cost??0;
   a.run();return true;
 };
 return {f,c,act};
}
describe("Field armoury",()=>{
 for(const heroId of Object.keys(profiles) as Pilot[])it(heroId+" has a ready starter and the advertised rack",()=>{
   const sim=new CombatSimulation({heroId,quickDrop:true,seed:1});
   const s=sim.snapshot();
   expect(s.weaponInventory.rack.length).toBe(profiles[heroId][0]);
   expect(s.equippedWeapons.length).toBe(heroId==="tactician"?2:1);
   expect(s.fieldRecord?.points).toBe(0);
 });
 it("guards the last gun and never charges for a full reserve",()=>{
   const {f,c,act}=setup();
   expect(act("sell-0")).toBe(false);
   expect(act("store-0")).toBe(false);
   c.inventory.rack.length=1;c.inventory.stash.fill({...rifle});
   expect(act("buy-0")).toBe(false);
   expect(c.cash).toBe(100);
   expect(f.offers[0]?.price).toBe(18);
 });
 it("preserves locks and does not discount another purchase after spending",()=>{
   const {c,f,act}=setup();
   c.cash=18;f.open(c);
   act("lock-1");const locked=f.offers[1];
   expect(act("buy-0")).toBe(true);
   expect(act("refresh")).toBe(true);
   expect(f.offers[1]).toEqual(locked);
   expect(act("buy-0")).toBe(false);
   expect(c.cash).toBe(0);
 });
 it("limits paid refreshes and repairs per visit",()=>{
   const {act,c}=setup();
   for(let i=0;i<4;i++)expect(act("refresh")).toBe(true);
   expect(act("refresh")).toBe(false);
   expect(c.cash).toBe(82);
   expect(act("repair")).toBe(true);
   expect(act("repair")).toBe(false);
   expect(c.health).toBe(7);
 });
 it("tracks paid basis through a merge and sale",()=>{
   const {c,f,act}=setup();
   c.inventory.rack[1]!.tile={...rifle,instanceId:2};
   c.inventory.stash[0]={...rifle,instanceId:3};
   f.invested.set(1,18);f.invested.set(2,19);
   expect(act("merge-0")).toBe(true);
   expect(c.inventory.rack[0]!.tile?.tier).toBe(2);
   expect(act("mount-3-1")).toBe(true);
   expect(act("sell-0")).toBe(true);
   expect(c.cash).toBe(118);
 });
 it("banks points and restores accepted choices without rerolling",()=>{
   const {f,c,act}=setup();
   for(let i=0;i<9;i++)f.level();
   expect(f.state.credits).toBe(2);
   act("learn-"+f.state.choices[0]);
   const restored=new FieldArmoury("marine",4,JSON.parse(JSON.stringify(f.state)));
   expect(restored.state).toEqual(f.state);
   expect(act(f.actions(c).find(a=>a.group==="Retrain")!.id)).toBe(true);
   expect(f.state.credits).toBe(1);
   expect(f.state.points).toBe(8);
   expect(validRecord({...f.state,choices:[-1]})).toBe(false);
 });
 it("retains training and investment across a campaign build snapshot",()=>{
   const sim=new CombatSimulation({fieldRules:true,seed:13,heroId:"marine",startingScrap:80});
   sim.field!.level();
   sim["openField"](true);
   sim.chooseOption("learn-"+sim.field!.state.choices[0]);
   sim.chooseOption("buy-0");
   sim.chooseOption("shop-leave");
   const build=expeditionBuildFromCombatSnapshot(sim.snapshot());
   const next=new CombatSimulation({fieldRules:true,heroId:"marine",startingBuild:build});
   expect(next.field!.state).toEqual(build.fieldRecord);
   expect(next.snapshot().securedScrap).toBe(62);
   expect(next.snapshot().equippedWeapons.length).toBe(2);
 });
 it("does not change unversioned combat and scales auxiliary mounts",()=>{
   expect(new CombatSimulation({}).snapshot().fieldRecord).toBeUndefined();
   expect(power("assault",6,3)).toBeCloseTo(.738);
   expect(power("marine",0,5)).toBe(3.3);
   expect(power("medic",1,1)).toBe(1.2);
 });
});
