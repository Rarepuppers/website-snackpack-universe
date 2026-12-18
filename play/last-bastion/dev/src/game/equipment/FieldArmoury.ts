import {ITEM_CATALOG, itemById} from "../content/itemCatalog";
import {POWERUP_CATALOG} from "../content/powerupCatalog";
import type {PowerupType} from "../combat/CombatSimulation";
export const kits:PowerupType[]=["medkit","emp-charge","aegis","overcharge","adrenaline","magnet-pulse","siege-loader","phase-jacket","hunter-optics","last-stand-stimulant","butchers-serum","uranium-core-rounds","breakout","lifeline","hunter-rush","scrap-run","holdfast","shock-trooper","last-orders","fire-mission"];
export const kitLabel=(k:string|undefined)=>k==="uranium"?"Uranium":POWERUP_CATALOG[k as PowerupType]?.displayName??"Empty";
import { WEAPON_CATALOG as guns, WEAPON_CHEST_POOL, type WeaponId } from "../content/weaponCatalog";
import {slotAcceptsWeapon, type WeaponInventoryState, type WeaponTile, type WeaponTier} from "./WeaponInventory";
import type { DecisionOption } from "../combat/CombatSimulation";

export const profiles = {
  marine: [5,2,2,3,"fire rate",3], scout:[4,3,1,3,"speed",3],
  assault:[7,1,3,4,"fire rate",3], medic:[3,3,1,2,"healing",5],
  tactician:[5,2,2,3,"recharge",4],
} as const;
export type Pilot = keyof typeof profiles;
export function family(id:WeaponId){
  const w=guns[id];
  if(w.attackPattern==="deployable"||w.attackPattern==="orbit")return "Mechanical";
  if(w.attackPattern==="melee-sweep"||w.attackPattern==="orbit-blade")return "Melee";
  if(w.explosionRadiusMetres>0)return "Explosive";
  return ({physical:"Ballistic",fire:"Thermal",cryo:"Cryo",shock:"Arc",toxic:"Bio"})[w.damageType];
}
export function legend(id:WeaponId){
  const g=guns[id];
  if(g.attackPattern==="orbit-blade")return "Wider orbit";
  if(g.beamDamagePerSecond||g.attackPattern==="melee-sweep")return "Wide sweep";
  if(g.explosionRadiusMetres)return "Seeking blasts";
  if(g.chainCount)return "Chain surge";
  if(g.attackPattern==="deployable"||g.attackPattern==="orbit")return "Rapid deployment";
  if(g.pierceCount)return "Piercing volley";
  return "Arc rounds";
}
export function links(ids:WeaponId[],capacity:number){
  const counts=new Map<string,number>();
  for(const id of ids){const key=family(id);counts.set(key,(counts.get(key)??0)+1)}
  return [...counts].map(([name,n])=>({name,n,grade:n>=Math.min(4,capacity)?2:n>=2?1:0}));
}
export function power(hero:Pilot,index:number,tier:number){
  const mount = index>=4 ? [.58,.47,.36][index-4]??.25 :
    hero==="medic" && index>0 ? 1.2 : hero==="scout" && index===3 ? 1.1 : 1;
  return mount * ([1,1.45,2.05,2.65,3.3][tier-1]??1);
}
const hybrids = [
  ["Gun drill", "damage", 3, "rate", 4],
  ["March fire", "damage", 3, "speed", 4],
  ["Tracer sight", "damage", 3, "healing", 10],
  ["Kinetic link", "damage", 3, "HP", 5],
  ["Line breaker", "damage", 3, "recharge", 6],
  ["Fast hands", "damage", 3, "magnet", 20],
  ["Burst window", "rate", 3, "speed", 4],
  ["Quickstep", "rate", 3, "healing", 10],
  ["Aerobics", "rate", 3, "HP", 5],
  ["Wind tunnel", "rate", 3, "recharge", 6],
  ["Runner", "rate", 3, "magnet", 20],
  ["Air brake", "speed", 3, "healing", 10],
  ["Second heart", "speed", 3, "HP", 5],
  ["Trauma plate", "speed", 3, "recharge", 6],
  ["Ambulance", "speed", 3, "magnet", 20],
  ["Triage", "healing", 6, "HP", 5],
  ["Field surgery", "healing", 6, "recharge", 6],
  ["Redoubt", "healing", 6, "magnet", 20],
  ["Deflection", "HP", 3, "recharge", 6],
  ["Toughness", "HP", 3, "magnet", 20],
  ["Evacuation", "recharge", 4, "magnet", 20],
  ["Blink relay", "damage", 7, "rate", -4],
  ["Charge pump", "rate", 7, "speed", -4],
  ["Cyclone", "speed", 7, "healing", -10],
  ["Vacuum seal", "healing", 18, "HP", -5],
  ["Sweep", "HP", 9, "recharge", -6],
  ["Wide search", "recharge", 10, "magnet", -20],
  ["Graviton", "magnet", 35, "damage", -4],
  ["Wide bore", "damage", 7, "speed", -4],
  ["Rangefinder", "rate", 7, "healing", -10],
  ["Shield drill", "speed", 7, "HP", -5],
  ["Hot start", "healing", 18, "recharge", -6],
  ["Overclock", "HP", 9, "magnet", -20],
  ["Pursuit", "recharge", 10, "damage", -4],
  ["Feedback", "magnet", 35, "rate", -4],
] as const;
function formatBonus(stat:string,n:number){return (n>0?"+":"")+n+"% "+stat}
export function hybridBonuses(ranks:readonly number[]){
  const totals={damage:0,rate:0,speed:0,healing:0,HP:0,recharge:0,magnet:0};
  hybrids.forEach(([,a,x,b,y],index)=>{
    const rank = ranks[55+index]??0;
    totals[a]+=rank*x/100;
    totals[b]+=rank*y/100;
  });
  return totals;
}
export const talents = [
  ["Ballistics","+4% damage"],["Overdrive","+4% fire rate"],["Plating","+5% max HP"],
  ["Trauma care","+10% healing"],["Recovery","+4% magnet · +2% speed"],["Capacitor","+6% ultimate rate"],
  ["Specialist","Class training"],["Warhead","+10% damage"],["Fortress","+12% max HP"],["Veteran","+1% damage"],
  ["Sharpshooter","+8% ranged"],["Blademaster","+12% melee"],["Conduction","+9% elemental"],
  ["Finisher","+15% below 30% enemy HP"],["Demolition","+12% blast radius"],["Long shot","+10% projectile range"],
  ["Hot lead","+8% fire rate, −3% speed"],["Assassin","+10% damage inside 4 m"],["Siegebreaker","+10% vs ranked foes"],
  ["Focused fire","+10% with up to 2 weapons"],["Glancing blow","−5% contact damage"],["Fortify","−6% projectile damage"],
  ["Hard shell","−8% when below half HP"],["Blood bank","+8% healing, +2% HP"],["Field medic","+15% medkit healing"],
  ["Slipstream","+5% speed below half HP"],["Exfil","+6% speed with up to 2 weapons"],["Reserves","+8% scrap"],
  ["Vacuum","+20% magnet radius"],["Sprinting","+4% speed"],["Combat rhythm","+4% rate, +3% recharge"],
  ["Reactor","+10% recharge, −2% damage"],["Shrapnel","+18% blast radius, −2% rate"],
  ["Heavy frame","+9% HP, −3% speed"],["Exploitation","+16% vs ranked foes"],["Second wind","+15% recharge below half HP"],
  ["Blood rush","+12% fire rate below half HP"],["Crossfire","+8% damage with 4+ guns"],
  ["Overload","+20% elemental, −5% rate"],["Shock tactics","+20% close damage, −4% HP"],
  ["Fire support","Barrage grants 1.5s Overcharge"],["Entrench","Barrage restores 1 HP"],["Squad tempo","−0.6s ultimate per 10 kills"],
  ["Slipstream","Ultimate grants 2s Adrenaline"],["Trail finder","+10% scrap"],["Ghost step","+5% speed with a free mount"],
  ["Suppressor","Ultimate grants 2s Siege Loader"],["Rolling thunder","+8% heavy damage"],["Chain feed","−1s ultimate per 15 kills"],
  ["Rapid response","Ultimate grants 2s Magnet Pulse"],["Tissue repair","Restore 0.5 HP per 15 kills"],["Dose control","+15% medkit healing"],
  ["Fire mission","Strike grants 2s Hunter Optics"],["Feedback loop","−0.5s ultimate per 10 kills"],["Mass driver","+15% shot range"],
  ...hybrids.map(([name,a,x,b,y])=>[name,formatBonus(a,x)+", "+formatBonus(b,y)] as const),
] as const;
export const schools=["marine","scout","assault","medic","tactician"] as const;
const special = {marine:"+10% ultimate rate",scout:"+6% speed",medic:"+20% healing",assault:"+6% fire rate",tactician:"+12% ultimate rate"};
type Offer = {gun?:WeaponId,tier:WeaponTier,item?:string,kind:"gun"|"kit"|"module"|"item",price:number,index:number};
type Pick = {id:number,choices:number[]};
export interface FieldRecord {
  primary?:PowerupType; secondary?:PowerupType;
  version:1; seed:number; points:number; earned:number; rolls:number; refresh:number; credits:number;
  picks:Pick[]; modules:number[]; locked?:Offer; choices:number[]; costs:number[];
}
export type Action = DecisionOption & {group:string; icon?:WeaponId; run:()=>void};
export interface Counter {
  owned?:readonly string[]; buyItem?:(id:string)=>void;
  inventory:WeaponInventoryState; cash:number; health:number; max:number; kit?:string;
  sale:number; banned:ReadonlySet<string>; shop:boolean; stage:number;
}
export function validRecord(value:unknown):value is FieldRecord {
  const v=value as FieldRecord;
  const num=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>=0&&Number(x)<=4294967295;
  const ids=(x:number[])=>Array.isArray(x)&&x.length<=4&&x.every(i=>num(i)&&i<talents.length);
  return v?.version===1 && [v.seed,v.earned,v.points,v.rolls,v.refresh,v.credits].every(num)
    && ids(v.choices)&&Array.isArray(v.picks)&&v.picks.length<=256&&v.picks.every(p=>p&&num(p.id)&&p.id<talents.length&&ids(p.choices))
    &&Array.isArray(v.modules)&&v.modules.length===3&&v.modules.every(i=>num(i)&&i<=3)
    &&Array.isArray(v.costs)&&v.costs.length<=40&&v.costs.every(num)
    &&(!v.primary||kits.includes(v.primary))&&(!v.secondary||kits.includes(v.secondary))
    &&(!v.locked||(["kit","module","gun","item"].includes(v.locked.kind)&&num(v.locked.price)&&num(v.locked.index)&&v.locked.index<(v.locked.kind==="kit"?kits.length:3)&& (v.locked.kind!=="item"||!!itemById(v.locked.item??""))&&[1,2,3,4,5].includes(v.locked.tier)
    &&(v.locked.kind!=="gun"||WEAPON_CHEST_POOL.includes(v.locked.gun!))));
}
export class FieldArmoury {
  state:FieldRecord;
  offers:(Offer|null)[]=[];
  paid=0; repaired=false; openingPrice=18;
  invested=new Map<number,number>();
  ranks=Array<number>(talents.length).fill(0);
  constructor(readonly hero:Pilot,seed:number,record?:FieldRecord){
    const [,rolls,refresh]=profiles[hero];
    this.state=validRecord(record)?structuredClone(record):{version:1,seed:seed>>>0,points:0,earned:0,rolls,refresh,credits:0,picks:[],modules:[0,0,0],choices:[],costs:[]};
    for(const p of this.state.picks)this.rank(p.id,1);
  }
  rank(id:number,n:number){this.ranks[id]=(this.ranks[id]??0)+n}
  private rand(n:number){this.state.seed=(Math.imul(this.state.seed,1664525)+1013904223)>>>0;return Math.floor(this.state.seed/4294967296*n)}
  private draw(){
    const s=this.state;
    const choose=(pool:number[])=>{
      const possible=pool.filter(i=>this.ranks[i]!<3&&!(this.hero==="medic"&&i===37));
      const fresh=possible.filter(i=>!s.choices.includes(i));
      const list=fresh.length?fresh:possible;
      return list[this.rand(list.length)]??9;
    };
    const start=40+3*schools.indexOf(this.hero);
    s.choices=[...new Set([choose([0,1,10,11,12,13,14,15,16,17,18,19]),choose([2,3,20,21,22,23,24,25]),choose([4,8].includes(s.picks.length+1)?[7,8,32,33,34,35,36,37,38,39]:[4,5,6,26,27,28,29,30,31,start,start+1,start+2])])];
    const milestone = s.picks.length + 1;
    const bonus = (milestone%5===0 ? [start,start+1,start+2,7,8,32,33,34,35,36,37,38,39] : [...Array.from({length:hybrids.length},(_,i)=>55+i),start,start+1,start+2,7,8,32,33,34,35,36,37,38,39])
      .filter(i=>!s.choices.includes(i)&&this.ranks[i]!<3&&!(this.hero==="medic"&&i===37));
    if(bonus.length)s.choices.push(choose(bonus));
  }
  level(){
    const s=this.state;
    if(++s.earned%profiles[this.hero][3]===0)s.credits=Math.min(2,s.credits+1);
    if(++s.points===1)this.draw();
  }
  prices(stage:number){return ([[18,28,20,12,10,6],[32,48,36,20,20,12],[50,75,55,30,35,20]] as const)[stage<4?0:stage<7?1:2]!}
  stock(c:Counter){
    const [basic,heavy,module,kit]=this.prices(c.stage);
    const {rack,stash}=c.inventory;
    const owned=[...rack.map(r=>r.tile),...stash].filter((w):w is WeaponTile=>!!w&&w.tier<5);
    const lock=this.state.locked;
    const pool=WEAPON_CHEST_POOL.filter(id=>!c.banned.has(id)&&!c.banned.has("shop-weapon:"+id)&&id!==lock?.gun&&rack.some(r=>r.weaponClass==="all"||r.weaponClass===guns[id].weaponClass));
    const gun=(first:boolean):Offer|null=>{
      const available=pool.filter(id=>rack.some(r=>!r.tile&&(r.weaponClass==="all"||r.weaponClass===guns[id].weaponClass)));
      const source=available.length?available:pool;
      const matches=owned.filter(t=>pool.includes(t.weaponId));
      const match=!first&&c.stage>=4&&this.rand(2)===0?matches[this.rand(matches.length)]:null;
      const id=match?.weaponId??source[this.rand(source.length)];
      if(!id)return null;
      pool.splice(pool.indexOf(id),1);
      const tier:WeaponTier=first?1:match?.tier??(c.stage>=7&&this.rand(3)===0?3:c.stage>=4?2:1);
      const price=Math.round((first||guns[id].weaponClass!=="heavy"?basic:heavy)*[1,1.7,2.6,3.4,4.2][tier-1]!);
      return {gun:id,kind:"gun",tier,price:first&&c.stage===1?this.openingPrice:price,index:0};
    };
    const mods=[0,1,2].filter(i=>this.state.modules[i]!<3);
    const excluded=new Set([lock?.item]);
    const passive=():Offer|null=>{
      const eligible=ITEM_CATALOG.filter(i=>!excluded.has(i.id)&&!c.banned.has("shop-item:"+i.id)
        &&(c.owned?.filter(id=>id===i.id).length??0)<2
        &&(c.stage>=5||i.rarity!=="legendary")&&(c.stage>=3||i.rarity!=="cursed")
        &&(!i.effects||!c.owned?.includes(i.id)));
      const pool=eligible.flatMap(i=>Array(({common:c.stage<4?9:3,uncommon:5,rare:c.stage<4?1:4,legendary:1,cursed:2})[i.rarity]).fill(i));
      const chosen=pool[this.rand(pool.length)];
      if(!chosen)return gun(false);
      excluded.add(chosen.id);
      return {item:chosen.id,kind:"item",tier:1,index:0,price:Math.round(chosen.basePrice*(1+.06*(c.stage-1)))};
    };
    const supply=this.rand(c.stage===1?4:kits.length);
    this.offers=[gun(true),lock??gun(false),mods.length&&lock?.kind!=="module"&&this.rand(3)===0?{kind:"module",index:mods[this.rand(mods.length)]!,tier:1,price:module}:passive(),passive(),
      lock?.kind==="kit"?gun(false):{kind:"kit",price:supply>=11?kit*2:kit,tier:1,index:supply}];
  }
  open(c:Counter){this.openingPrice=Math.min(18,Math.floor(c.cash));this.repaired=false;this.paid=0;this.offers=[];if(c.shop)this.stock(c)}
  actions(c:Counter){
    const out:Action[]=[];
    const add=(group:string,id:string,name:string,description:string,run:()=>void,cost=0,enabled=true,icon?:WeaponId)=>{
      out.push({group,id,name,description,run,cost,affordable:enabled&&c.cash>=cost,icon});
    };
    const s=this.state,{rack,stash}=c.inventory;
    const desc=(i:number)=>(i>=55?"HYBRID · ":i>=40?this.hero.toUpperCase()+" · ":i>=32||i===7||i===8?"ELITE · ":"")+(i===6?special[this.hero]:talents[i]![1]);
    for(const i of s.choices)add("Training","learn-"+i,talents[i]![0],desc(i),()=>{
      s.picks.push({id:i,choices:s.choices});this.rank(i,1);
      if(--s.points)this.draw();else s.choices=[];
    },0,i===9||this.ranks[i]!<3);
    if(s.points)add("Training","redraw","Redraw · "+s.rolls,"Replace these talents",()=>{s.rolls--;this.draw()},0,s.rolls>0);
    if(s.credits)s.picks.forEach((p,k)=>p.choices.forEach(i=>{
      if(i!==p.id&&(i===9||this.ranks[i]!<3))add("Retrain","refund-"+k+"-"+i,talents[p.id]![0]+" → "+talents[i]![0],desc(i),()=>{
        this.rank(p.id,-1);p.id=i;this.rank(i,1);s.credits--;
        if(s.choices.includes(i)&&this.ranks[i]!>=3)this.draw();
      });
    }));
    const [basic,heavy,,,repair,refresh]=this.prices(c.stage);
    this.offers.forEach((o,k)=>{
      if(!o)return;
      const tile:WeaponTile|null=o.gun?{weaponId:o.gun,instanceId:c.inventory.nextInstanceId,tier:o.tier,weaponClass:guns[o.gun].weaponClass}:null;
      const target=tile&&rack.find(r=>!r.tile&&slotAcceptsWeapon(r,tile));
      const space=stash.indexOf(null);
      const item=kits[o.index]!;
      const passive=o.item?itemById(o.item):undefined;
      const second=!!c.kit&&(this.hero==="medic"||s.earned>=4);
      const previous=second?s.secondary:c.kit;
      const count=passive?c.owned?.filter(id=>id===passive.id).length??0:0;
      const g=o.gun&&guns[o.gun];
      const name=passive?passive.name:g?g.displayName+" "+["I","II","III","IV","V"][o.tier-1]:o.kind==="kit"?kitLabel(item):["Targeting","Servo","Accelerator"][o.index]!;
      const currentFamily = g ? rack.filter(r=>r.tile&&family(r.tile.weaponId)===family(g.id)).length : 0;
      const match = g && target && (currentFamily===1||currentFamily===Math.min(4,rack.length)-1);
      const info=passive?passive.rarity.toUpperCase()+" · "+count+"/"+(passive.effects?1:2)+" · "+passive.description:g?(target?"Equip":"Reserve")+" · "+family(g.id)+(match?" SET":"")+" · "+g.weaponClass+" · "+g.rangeMetres+" m · "+(g.fireIntervalSeconds?g.fireIntervalSeconds+"s":"continuous"):
        o.kind==="kit"?((previous?"Replace "+kitLabel(previous):second?"Slot F":"Primary")+" · "+POWERUP_CATALOG[item].description):["+5% damage","+4% speed","+5% fire rate"][o.index]!;
      add("Market","buy-"+k,name,info,()=>{
        if(tile){
          c.inventory.nextInstanceId++;
          if(target)target.tile=tile;else stash[space]=tile;
          this.invested.set(tile.instanceId,o.price);
        }else if(passive)c.buyItem?.(passive.id);
        else if(o.kind==="kit"){
          if(second)s.secondary=item;
          else c.kit=item;
        }
        else s.modules[o.index]=s.modules[o.index]!+1;
        if(s.locked===o)delete s.locked;
        this.offers[k]=null;
      },o.price,passive?!!c.buyItem&&count<(passive.effects?1:2):!tile||!!target||space>=0,o.gun);
      add("Market","lock-"+k,s.locked===o?"Unlock":"Lock","Keep one offer",()=>{if(s.locked===o)delete s.locked;else s.locked=o});
    });
    if(c.shop){
      add("Services","repair","Repair","Restore 20% hull",()=>{this.repaired=true;c.health=Math.min(c.max,c.health+Math.ceil(.2*c.max))},repair,!this.repaired&&c.health<c.max);
      add("Services","refresh","Refresh · "+s.refresh+" free","Replace unlocked stock",()=>{if(s.refresh)s.refresh--;else this.paid++;this.stock(c)},s.refresh?0:refresh*(1+this.paid),this.paid<2);
    }
    const slots=[...rack,...stash.map((_,i)=>({get tile(){return stash[i]??null},set tile(v:WeaponTile|null){stash[i]=v}}))];
    const count=rack.filter(r=>r.tile).length;
    const cost=(t:WeaponTile)=>this.invested.get(t.instanceId)??0;
    slots.forEach((slot,i)=>{
      const t=slot.tile;if(!t)return;
      const group="Gear "+i;
      const active=i<rack.length;
      const canRemove=!active||count>1;
      const pair=slots.find((r,j)=>j>i&&r.tile?.weaponId===t.weaponId&&r.tile.tier===t.tier);
      if(t.tier<5&&pair)add(group,"merge-"+i,"Merge","Fuse matching pair",()=>{
        this.invested.set(t.instanceId,cost(t)+cost(pair.tile!));t.tier++;pair.tile=null;
      });
      if(t.tier<5&&c.shop){
        const price=Math.round((t.weaponClass==="heavy"?heavy:basic)*[1.1,1.55,2,2.55][t.tier-1]!);
        const unlock = [1,3,5,7][t.tier-1]!;
        const ready = Math.max(c.stage,Math.floor(s.earned/2)) >= unlock;
        add(group,"tune-"+i,"Tune",ready?"Tier "+t.tier+" → "+(t.tier+1)+(t.tier===4?" · "+legend(t.weaponId):""):"After wave "+unlock+" or "+(unlock*2)+" levels",()=>{t.tier++;this.invested.set(t.instanceId,cost(t)+price)},price,ready);
      }
      if(active&&i>0){
        const earlier=rack.find((r,j)=>j<i&&r.tile&&slotAcceptsWeapon(r,t)&&slotAcceptsWeapon(rack[i]!,r.tile));
        if(earlier)add(group,"promote-"+i,"Prioritise","Swap with "+guns[earlier.tile!.weaponId].displayName,()=>{slot.tile=earlier.tile;earlier.tile=t});
      }
      if(active&&canRemove&&stash.includes(null))add(group,"store-"+i,"Store","Move to reserve",()=>{stash[stash.indexOf(null)]=t;slot.tile=null});
      if(!active)rack.forEach((r,j)=>{
        if(slotAcceptsWeapon(r,t))add(group,"mount-"+i+"-"+j,"Mount "+(j+1),r.tile?"Swap "+guns[r.tile.weaponId].displayName:"Equip",()=>{slot.tile=r.tile;r.tile=t});
      });
      if(c.shop&&canRemove)add(group,"sell-"+i,"Sell +"+Math.floor(cost(t)*c.sale),"Remove weapon",()=>{c.cash+=Math.floor(cost(t)*c.sale);slot.tile=null});
    });
    return out;
  }
}
