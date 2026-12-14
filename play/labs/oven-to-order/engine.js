import {aisles} from './aisles.js';
import {restTick} from './shift-tools.js';
import {newKitchen, kitchenStep, priority as priorityOf} from './kitchen.js';
import {clubState,spend} from './workshop.js';
import {startParty,partySale,partyMenu,updateShift} from './shift.js';
import { favoured, proofs, newService, rating, serviceEvents } from './service.js';
import { approach, bakery, breadSteps, mabelRequest, recipes, shopFor, upgrades } from './data/shops.js';

export const stepSeconds = 1/30;
export const start = { x:-4.7, z:-3.7 };
const cast = ['shopper_postie','shopper_gran','shopper_kid','shopper_jogger','shopper_painter','shopper_chef','shopper_explorer','shopper_mrs_claus'];


function random(state) {
  state.rng = (Math.imul(state.rng,1664525) + 1013904223) >>> 0;
  return state.rng/4294967296;
}

function actor(x, z) {
  return { x,z,heading:0,moving:false,item:null,count:0,nextTransfer:0 };
}

export function createGame(seed=12, stress=false, shopId='bakery') {
  const shop=shopFor({shopId});
  const state = {
    kitchen:newKitchen(),club:clubState(),shopId:shop.id, tick:0, elapsed:0, rng:seed >>> 0, stress,
    wallet:stress ? 220 : 0, tills:[0,0], sold:0, revenue:0, paid:0, padSpend:0,
    completed:[], firstPickup:null, firstSale:null, batches:0, dispatches:0, lastDispatch:0, events:[], player:actor(shop.start.x,shop.start.z), helpers:[],
    shoppers:[], nextShopper:.5, shopperSerial:0, rushUntil:0, nextRush:Infinity,
    lost:{},menuSold:[],finish:null,cards:[],assistEnabled:false,training:0,idle:0,auto:false,route:null,
    items:{snack:0,house:0}, boost:null, service:newService(), sales:[], stars:0, incomeTargetSince:null, order:null,
    ...(shop.id==='bakery' ? {toaster:{stock:0,left:0,queue:0},junior:false,breadLesson:[],firstShift:'active',mabelOrder:null} : {}),
    upgrades:Object.fromEntries(Object.keys(upgrades).map(id => [id,0])),
    stations:Object.fromEntries(shop.stations.map(data => [
      data.id,{...data, level:0, inputs:{}, ready:[], cycleAt:0, baking:null, stock:0},
    ])),
  };
  if (stress) {
    state.player.item = shop.stressItem ?? 'bread';
    state.player.count = 40;
    for (let index=0; index<30; index+=1) spawnShopper(state);
  }
  return state;
}

export const activeStation = (state, station) => !station.pad || state.paid >= station.pad;
export const capacity = state => state.stress ? 40 : shopFor(state).initialCapacity + 2*state.upgrades.capacity;
export const trayCount = actor => actor.count+(actor.pouch?.count ?? 0);
export const order = (stage, state) => shopFor(state).pads[stage];
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const optionsFor=station=>{
  const options=recipes[station.recipe] ?? [];
  return station.outputs ? options.filter(recipe=>station.outputs.includes(recipe.output)) : options;
};
// Station definitions are immutable during a shift. Keep derived lists out of saves.
const ingredientLists=new WeakMap();
export function inputsFor(station) {
  if (!ingredientLists.has(station)) {
    ingredientLists.set(station,station.dispatch ? ['wrapped_pallet'] : station.sells ? [station.sells] :
      [...new Set(optionsFor(station).flatMap(recipe=>recipe.needs))]);
  }
  return ingredientLists.get(station);
}
export const inputLimit=8, outputLimit=8;
export function equipmentPrices(state,station) {
  if (!station || !activeStation(state,station)) return null;
  if(state.shopId==='diner')return ['popper','grill'].includes(station.recipe)?[90,190]:station.sells==='meal'?[260,520]:null;
  if(state.shopId==='depot')return ['sort','wrap'].includes(station.recipe)?[180,380]:station.dispatch?[450,900]:null;
  if (station.recipe==='oven') return [40,85];
  return station.sells ? [30,65] : null;
}
export function setLevel(station,level) {
  if (station.sells || station.dispatch) station.capacity+=(station.dispatch?1:station.sells==='meal'?2:4)*(level-station.level);
  station.level=level;
}
export function improve(state,id,expected) {
  const station=state.stations[id];
  const prices=equipmentPrices(state,station);
  if (!prices || state.paid<shopFor(state).upgradePad || expected!==station.level ||
      expected>=prices.length || state.wallet<prices[expected]) return false;
  spend(state,prices[expected],'Equipment');
  setLevel(station,expected+1);
  return true;
}

export const items={
  snack:{name:'Crew snack',ticks:1800,detail:'Carriers walk 25% faster for 60s.'},
  house:{name:'Open house',ticks:1350,detail:'25% more arrivals for 45s. Pauses during rushes.'},
};
export function blocked(state,id) {
  if (!Object.hasOwn(items,id) || !state.items[id]) return 'Earn from a daily order';
  if (state.boost) return 'One boost at a time';
  if (id==='snack') return state.paid<crewUnlock(shopFor(state)) ? 'Hire a carrier first' : '';
  if (shopFor(state).dispatch) return 'No shoppers here';
  if (state.elapsed<state.rushUntil) return 'Wait until the rush ends';
  return Object.values(state.stations).some(s=>s.sells && activeStation(state,s) && s.stock>0) ? '' : 'Stock a counter first';
}
export function useItem(state,id) {
  if (blocked(state,id)) return false;
  state.items[id]--;
  state.boost={id,left:items[id].ticks};
  return true;
}
export function boostLabel(state) {
  const boost=state.boost;
  if (!boost) return '';
  const paused=boost.id==='house' && state.elapsed<state.rushUntil;
  return items[boost.id].name+' · '+Math.ceil(boost.left/30)+'s'+(paused ? ' paused' : '');
}
export function freeSpace(station,item) {
  return station.dispatch ? (item==='wrapped_pallet' ? Math.max(0,station.capacity-station.stock) : 0) :
    station.sells ? (item===station.sells ? station.capacity-station.stock : 0) : inputsFor(station).includes(item) ? inputLimit-(station.inputs[item] ?? 0) : 0;
}
export const upgradeCost = (state,id) => Math.round(upgrades[id].base * 1.18**state.upgrades[id]);
export function crewUnlock(shop) {
  return Math.min(...shop.helpers.map(helper=>helper.pad));
}
export function buyUpgrade(state,id) {
  if (id==='magnet' && state.paid>=shopFor(state).cashierPad) return false;
  if (id.startsWith('helper') && state.paid<crewUnlock(shopFor(state))) return false;
  const entry = upgrades[id];
  if (!entry || state.paid < shopFor(state).upgradePad || state.upgrades[id] >= entry.max || state.wallet < upgradeCost(state,id)) return false;
  spend(state,upgradeCost(state,id),'Equipment',entry.title+' L'+(state.upgrades[id]+1));
  state.upgrades[id] += 1;
  return true;
}

export function acceptMabelOrder(state) {
  if (state.shopId!=='bakery' || state.paid<bakery.cashierPad || state.firstShift==='active' || state.service.active || state.mabelOrder) return false;
  state.mabelOrder={sold:0,claimed:false};
  return true;
}

export function claimMabelOrder(state) {
  const request=state.mabelOrder;
  if (state.shopId!=='bakery' || !request || request.claimed || request.sold<mabelRequest.count) return false;
  request.claimed=true;
  return true;
}

function event(state,kind,details={}) {
  state.events.push({kind,...details});
}

function move(person,direction,speed) {
  const length = Math.hypot(direction.x,direction.z);
  person.moving = length > .01;
  if (!person.moving) return;
  const scale = stepSeconds*speed/Math.max(length,1);
  person.x = Math.max(-6.55,Math.min(6.55,person.x+direction.x*scale));
  person.z = Math.max(-8.5,Math.min(9.1,person.z+direction.z*scale));
  person.heading = Math.atan2(direction.x,direction.z);
}

function toward(person,destination,speed) {
  const x=destination.x-person.x,z=destination.z-person.z;
  const length=Math.hypot(x,z);
  if (length <= stepSeconds*speed) {
    person.x=destination.x;
    person.z=destination.z;
    person.moving=false;
    return true;
  }
  move(person,{x:x/length,z:z/length},speed);
  return false;
}

function transfer(state,person,station,collect=null,deliver=true,limit=capacity(state)) {
  if (state.elapsed < person.nextTransfer) return;
  const player=person===state.player;
  const doubleTray=player && state.shopId==='diner' && state.paid>=3;
  const canDeliver=slot=>slot?.count && inputsFor(station).includes(slot.item) && freeSpace(station,slot.item)>0;
  let slot=person;
  let item=person.item;
  let kind;
  if (deliver && (canDeliver(person) || canDeliver(person.pouch))) {
    if (!canDeliver(person)) slot=person.pouch;
    item=slot.item;
    if (station.sells || station.dispatch) station.stock+=1;
    else station.inputs[item]=(station.inputs[item] ?? 0)+1;
    slot.count-=1;
    if (!slot.count) {
      slot.item=null;
      if (slot===person && person.pouch?.count) {
        person.item=person.pouch.item;
        person.count=person.pouch.count;
        person.pouch=null;
      } else if (slot!==person) person.pouch=null;
    }
    kind='drop';
  } else {
    const remembered=person.item && station.ready.includes(person.item) ? person.item : null;
    item=station.supply ?? (collect ? station.ready.find(value=>value===collect) :
      remembered ?? (person.item && !doubleTray ? null : station.ready[0]));
    // Hold products on their original rack until a matching counter is open.
    if(player && state.shopId==='diner' && item && !station.supply &&
       shopFor(state).stations.some(t=>t.sells===item&&t.pad>state.paid)&&
       !shopFor(state).stations.some(t=>t.sells===item&&activeStation(state,t)))return;
    if (!item || (collect && item!==collect) || trayCount(person)>=limit) return;
    if (person.count && item!==person.item) {
      if (!doubleTray || (person.pouch?.count && person.pouch.item!==item)) return;
      slot=person.pouch ??= {item,count:0};
    }
    if (!station.supply) station.ready.splice(station.ready.indexOf(item),1);
    slot.item=item;
    slot.count+=1;
    kind='pickup';
  }
  person.nextTransfer=state.elapsed+shopFor(state).carryInterval;
  if (player) {
    if (kind==='pickup') state.firstPickup ??= state.elapsed;
    if (state.breadLesson && state.breadLesson.length<breadSteps.length) {
      const lessonStep=breadSteps.find(step=>step.action===kind && step.item===item &&
        (!step.station || step.station===station.id) &&
        (!step.recipe || step.recipe===station.recipe) &&
        (!step.sells || step.sells===station.sells));
      if (lessonStep && !state.breadLesson.includes(lessonStep.id)) state.breadLesson.push(lessonStep.id);
    }
    event(state,kind,{station:station.id,item,count:trayCount(person)});
  }
}

export const outputSlots=(s,t)=>t.id==='oven' && s.club.oven==='buffer'?12:outputLimit;
const footing=(s,p)=>s.club.spill && Math.hypot(p.x+2,p.z-1)<1.35 ? .85 : 1;
function updateMachines(state,active) {
  for (const station of active) {
    const options=optionsFor(station);
    if (!options.length) continue;
    if (station.cycleAt && state.elapsed>=station.cycleAt) {
      station.cycleAt=0;
      station.ready.push(station.baking);
      station.baking=null;
      state.batches+=1;
      event(state,'batch',{station:station.id});
      if (station.recipe==='oven') event(state,'oven_ding',{station:station.id});
    }
    if (station.cycleAt || station.ready.length>=outputSlots(state,station)) continue;
    const next=options.find(recipe=>recipe.needs.every(item=>station.inputs[item]>=(recipe.batch ?? 1)));
    if (!next) continue;
    for (const item of next.needs) station.inputs[item]-=next.batch ?? 1;
    if (station.recipe==='pallet') event(state,'pallet_start',{source:next.needs[0]});
    station.baking=next.output;
    station.cycleAt=state.elapsed+next.seconds/((station.speed ?? 1)*(1+.11*state.upgrades.machine+.05*station.level+(station.id==='oven' && state.club.oven==='fast' ? .15 : 0)));
    station.duration=station.cycleAt-state.elapsed;
  }
}

export const toastStand={id:'toast',sells:'toast',x:5.1,z:-2.1,reach:[-1.36,0]};
export function toastBread(s) {
  const t=s.toaster;
  if (s.shopId!=='bakery' || s.paid<2 || !t || s.player.item!=='bread' || !s.player.count ||
      t.queue>=2 || t.stock+t.queue>=4) return false;
  if (!--s.player.count) s.player.item=null;
  if (!t.queue++) t.left=60;
  return true;
}
export const juniorCost=20;
export function hireJunior(s) {
  if (s.shopId!=='bakery' || s.paid<3 || s.paid>=7 || s.junior || s.wallet<juniorCost ||
    (s.paid===6 && bakery.pads[6].cost-s.padSpend<=juniorCost)) return false;
  spend(s,juniorCost,'Training','Bread runner');
  s.junior=true;
  if (s.paid===6) s.padSpend+=juniorCost;
  return true;
}

function juniorTask(active) {
  const source=active.find(t=>t.recipe==='oven' && t.ready.includes('bread'));
  const target=active.filter(t=>t.sells==='bread' && t.stock<t.capacity).sort((a,b)=>a.stock-b.stock)[0];
  if (source && target) return {source,target,item:'bread',count:1};
}

function spawnShopper(state,party=null,away=false) {
  const shop=shopFor(state);
  const lineup=shop.cast ?? cast;
  const id=state.shopperSerial++;
  const quantity=id===0 ? 1 : 1+Math.floor(random(state)*3);
  const person=actor(shop.door.x+(random(state)-.5)*.9,shop.door.z);
  const critic=!party && !state.club.party && id%7===0 && ((shop.criticPad && state.paid>=shop.criticPad) ||
    (!away && id%14===0 && state.shopId==='bakery' && state.menuSold.includes('cake')));
  const drive=!party && shop.specials && state.paid>=shop.lanePad && id%3===0 && !critic;
  Object.assign(person,{id,model:critic && shop.specials ? 'shopper_critic' : lineup[id%lineup.length],phase:'enter',
    quantity,since:state.elapsed,special:critic ? 'critic' : drive ? 'driveThru' : null});
  if(!party&&!critic&&!drive&&!away&&state.paid>=6&&id%5===2&&(state.kitchen.expanded||Object.keys(state.kitchen.book).length)){
    person.guest=['commuter','family','foodie'][Math.floor(id/5)%3];
    if(person.guest==='family')person.quantity=Math.max(2,quantity);
    // Keep the original basket size so commuter demand stays balanced.
  }
  if(party) Object.assign(person,{party:party.id,wants:partyMenu[state.shopId][party.spawned++],quantity:1});
  if (state.stress) {
    person.x=(id%6-2.5)*1.65;
    person.z=(Math.floor(id/6)-1)*2.8;
  }
  state.shoppers.push(person);
}

function earn(state,price,count,item,lane=0) {
  const shop=shopFor(state);
  state.firstSale ??= state.elapsed;
  state.sold+=count;
  state.revenue+=price;
  state.sales.push({at:state.elapsed,price});
  if (state.order && !state.order.claimed && state.order.item===item) state.order.progress+=count;
  const automatic=state.paid>=shop.cashierPad;
  if (automatic) state.wallet+=price;
  else state.tills[lane]+=price;
  return automatic;
}

function displayRate(state) {
  const shop=shopFor(state);
  return (state.paid>=shop.displayPad ? 1.2 : 1)*(state.paid>=shop.pads.length ? 1.25 : 1);
}

function menuPrice(state,item) {
  return item==='toast' ? 8 : shopFor(state).prices[item];
}

export function singlePrice(state,item) {
  return Math.round(menuPrice(state,item)*displayRate(state));
}

function recordSale(state,person,automated) {
  const shop=shopFor(state);
  if(!automated&&state.paid>=shop.cashierPad)state.kitchen.jobs.cashier=Math.min(999999,(state.kitchen.jobs.cashier||0)+1);
  const lines=[person,...(person.extra ? [person.extra] : [])];
  const correctCriticOrder=person.special==='critic' && person.item===(shop.specials?.critic??'cake');
  const rate=displayRate(state);
  const unit=item=>menuPrice(state,item);
  let price=Math.round((person.count+(correctCriticOrder ? .5*(shop.specials ? person.count : 1) : 0))*unit(person.item)*rate);
  if (person.extra) price+=Math.round(unit(person.extra.item)*rate);
  if (person.party==null && !correctCriticOrder && shop.cafePad && state.paid>=shop.cafePad && person.id%3===0) price+=7;
  if(!automated && person.party!=null) partySale(state,person,person.item,price);
  const automatic=earn(state,price,person.count,person.item,person.lane);
  for (const line of lines) if (!state.menuSold.includes(line.item)) state.menuSold.push(line.item);
  if (person.extra) {
    state.sold++;
    if (state.order && !state.order.claimed && state.order.item===person.extra.item) state.order.progress++;
  }
  const bread=lines.find(line=>line.item==='bread');
  if (!automated && bread && state.breadLesson?.includes('stock') && !state.breadLesson.includes('sale')) {
    state.breadLesson.push('sale');
  }
  if (!automated && bread && state.shopId==='bakery') {
    if (automatic && state.firstShift==='active' && state.breadLesson?.includes('sale')) state.firstShift='complete';
    if (state.mabelOrder && !state.mabelOrder.claimed) {
      state.mabelOrder.sold=Math.min(mabelRequest.count,state.mabelOrder.sold+bread.count);
    }
  }
  event(state,correctCriticOrder ? 'critic_happy' : person.special==='driveThru' ? 'drive_thru_chime' : 'register_bell',
    {exclusive:person.party!=null||correctCriticOrder,tip:correctCriticOrder?price-Math.round(person.count*unit(person.item)*rate):0,amount:price,automatic,item:person.item,units:person.count,reserve:person.reserve,extra:person.extra});
}

function updateDispatch(state,active,automated) {
  const shop=shopFor(state);
  for (const station of active) {
    if (!station.dispatch || !station.stock) continue;
    if (!station.cycleAt) {
      station.duration=state.paid>=22?2.5:4.5;
      station.cycleAt=state.elapsed+station.duration;
    }
    if (!automated && state.club.promotion&&!state.boost&&state.rushUntil<=state.elapsed)station.cycleAt-=stepSeconds*.25;
    if (state.elapsed<station.cycleAt) continue;
    const load=station.stock;
    const multiplier=(state.paid>=24 ? 1.25 : 1)*(state.paid>=15 ? 1.18 : 1)*(state.paid>=19 ? 1.20 : 1)*(state.paid>=20 ? 1.12 : 1);
    const price=Math.round(load*shop.prices.wrapped_pallet*multiplier)+(load>=2 ? 28 : 0);
    station.stock=0;
    station.cycleAt=0;
    state.dispatches+=1;
    state.lastDispatch=state.elapsed;
    const automatic=earn(state,price,load,'wrapped_pallet');
    event(state,'truck_dispatch',{amount:price,automatic,load,station:station.id,dispatch:state.dispatches});
  }
}

function updateShoppers(state,active,automated) {
  const shop=shopFor(state);
  if (state.stress) {
    for (const person of state.shoppers) {
      const angle=state.elapsed*(.5+(person.id%3)*.12)+person.id;
      toward(person,{x:Math.cos(angle)*(2+person.id%5*.85),z:Math.sin(angle)*(2+person.id%7*.7)},3);
    }
    return;
  }
  if (shop.dispatch) return;
  if ((automated||!state.kitchen.challenge||state.kitchen.challenge.practice) && state.paid>=shop.rushPad && state.elapsed>=state.nextRush) {
    if(!automated && ++state.club.wave%3===0 && !startParty(state)) state.club.pending=true;
    state.rushUntil=state.elapsed+45;
    state.nextRush=state.elapsed+210;
    event(state,'rush');
  }
  const c=state.club;
  if(c.pending && state.elapsed>=state.rushUntil)c.pending=false;
  if(!automated && c.pending && startParty(state)) c.pending=false;
  const party=c.party;
  if(party && party.spawned<3 && state.elapsed>=party.next && state.shoppers.length<10) {
    spawnShopper(state,party);
    party.next=state.elapsed+1;
    state.nextShopper=state.elapsed+shop.orderInterval;
  }
  if (state.elapsed>=state.nextShopper && state.shoppers.length<(c.pending?7:10) && (!party || party.spawned>=3)) {
    spawnShopper(state,null,automated);
    const multiplier=(state.elapsed<state.rushUntil ? .59 : !automated && (state.boost?.id==='house'||(!state.boost&&c.promotion)) ? .8 : 1)*(state.paid>=shop.lanePad ? .79 : 1);
    state.nextShopper=state.elapsed+shop.orderInterval*(.82+random(state)*.36)*multiplier;
  }
  const queues=[0,1].map(lane=>state.shoppers.filter(person=>person.phase==='checkout' && person.lane===lane)
    .sort((a,b)=>a.since-b.since || a.id-b.id));
  const shelves=active.filter(station=>station.sells);
  const routes=automated?null:aisles(state,active,shop.id==='bakery'&&state.paid>=2?toastStand:null);
  const walk=(p,t,v)=>routes?routes.walk(p,t,v,toward):toward(p,t,v);
  const basket=state.toaster;
  if (basket?.stock) shelves.push({...toastStand,stock:basket.stock});
  const products=[...new Set(shelves.map(shelf=>shelf.sells))];
  state.shoppers=state.shoppers.filter(person=>{
    if (person.phase==='exit') return !walk(person,shop.door,3.2);
    if (person.phase==='cafe') {
      if (walk(person,{x:6.0,z:7.8},3.0) && state.elapsed>=person.since+3) person.phase='exit';
      return true;
    }
    if (person.phase==='checkout') {
      const slot=queues[person.lane].indexOf(person);
      const till=person.lane ? shop.cash2 : shop.cash;
      if (walk(person,{x:till.x+(person.lane&&!automated?-1:1)*slot*.55,z:till.z+.8+slot*.2},3.1) && slot===0) {
        const due=person.since+.9/(state.kitchen.traits.cashier?1.1:1);
        if(state.elapsed<due)return true;
        recordSale(state,person,automated);
        person.phase=shop.cafePad && state.paid>=shop.cafePad && person.id%3===0 ? 'cafe' : 'exit';
        person.since=state.elapsed;
      }
      return true;
    }
    const checkout=()=>{
      person.phase='checkout';
      person.lane=shop.specials ? Number(person.special==='driveThru') : state.paid>=shop.lanePad ? person.id%2 : 0;
      if(person.guest==='commuter'&&!shop.specials&&state.paid>=shop.lanePad)
        person.lane=Number(queues[0].length>queues[1].length);
      person.since=state.elapsed;
      event(state,'shopper_happy',{shopper:person.id,item:person.item});
    };
    const now=state.elapsed;
    if (person.phase==='extra') {
      const other=shelves.find(t=>t.id===person.browse);
      if (!other?.stock || now>=person.deadline) checkout();
      else if (walk(person,approach(other),3.2)) {
        other.stock--;
        if (other.id==='toast') basket.stock--;
        person.extra={item:other.sells,count:1,reserve:other.stock>0};
        checkout();
      }
      return true;
    }
    const preference=person.guest==='commuter'?(shop.id==='bakery'?'croissant':'popcorn'):null;
    const preferred=preference ?? person.wants ?? shop.specials?.[person.special] ?? (person.special==='critic'?'cake':null) ?? products[person.id%products.length];
    const specialWait=person.wants || (person.special && now-person.since<8);
    let shelf=shelves.find(t=>t.id===person.browse);
    if (!shelf) {
      shelf=shelves.find(t=>t.sells===preferred && t.stock) ||
        (specialWait && shelves.find(t=>t.sells===preferred)) || shelves.find(t=>t.stock) ||
        shelves[person.id%shelves.length];
      person.browse=shelf.id;
    }
    if (now>=Math.min(person.deadline ?? Infinity,person.since+30)) {
      person.phase='exit';
      state.lost[shelf.sells]=(state.lost[shelf.sells] ?? 0)+1;
      event(state,'shopper_sad',{shopper:person.id,item:shelf.sells});
      return true;
    }
    const point=approach(shelf);
    if(automated&&person.id&&!person.special)point.z+=(person.id%3-1)*.38;
    else if (person.id && !person.special) {
      const waiting=state.shoppers.filter(p=>p.browse===shelf.id&&p.id<person.id&&!p.item&&p.phase!=='exit').length;
      if(!automated&&waiting>=2&&!specialWait&&!shelf.stock){
        const alternative=shelves.find(t=>t.stock);
        if(alternative){person.browse=alternative.id;return true;}
      }
      if(Math.abs(shelf.reach[0])>Math.abs(shelf.reach[1]))point.z+=(waiting%2?1:-1)*.25;
      else point.x+=(waiting%2?1:-1)*.25;
    }
    if (!walk(person,point,shop.id==='diner' ? 3.6 : 3.2)) return true;
    person.deadline ??= Math.min(person.since+30,now+(person.guest==='commuter'?12:person.quantity===3 ? 25 : 18));
    if(person.guest==='foodie'&&!person.photo&&shelf.stock&&!automated){
      person.photo=now+.65;
      state.kitchen.photos=Math.min(999999,state.kitchen.photos+1);
      event(state,'shopper_photo',{shopper:person.id});
    }
    if(person.photo>now)return true;
    if (shelf.stock) {
      const other=!person.special && person.id%5===4 && person.quantity>1 && state.menuSold.length>=2 &&
        shelves.find(t=>t.sells!==shelf.sells && t.stock>=2);
      person.count=Math.min(shelf.stock,person.quantity-(other ? 1 : 0));
      person.item=shelf.sells;
      shelf.stock-=person.count;
      if (shelf.id==='toast') basket.stock-=person.count;
      person.reserve=shelf.stock>0;
      if (other) {
        person.phase='extra';
        person.browse=other.id;
        event(state,'shopper_try',{shopper:person.id,item:other.sells});
      } else checkout();
      return true;
    }
    if (!person.inspectUntil) {
      person.inspectUntil=now+1.2;
      if (!automated) event(state,'shopper_wait',{shopper:person.id,item:shelf.sells});
    }
    if (person.deadline-now<=5 && !person.warned) {
      person.warned=true;
      if (!automated) event(state,'shopper_last',{shopper:person.id,item:shelf.sells});
    }
    if (now>=person.inspectUntil && !specialWait) {
      const next=shelves.find(t=>t.stock) ??
        (!person.visited && shelves.find(t=>t.id!==shelf.id && t.sells!==shelf.sells)) ??
        (!person.visited && shelves.find(t=>t.id!==shelf.id));
      if (next) {
        person.visited=shelf.id;
        person.browse=next.id;
        person.inspectUntil=0;
        if (!automated && next.stock) event(state,'shopper_try',{shopper:person.id,item:next.sells});
      }
    }
    return true;
  });
}

function productionTasks(state,active) {
  const sells=new Set(active.filter(s=>s.sells).map(s=>s.sells));
  const needsCake=sells.has('cake');
  const needsPastry=sells.has('croissant');
  const links=shopFor(state).links ?? [
    ['bread','oven','bread',1],
    ['dough','mixer','oven',1],
    ['flour','flour','mixer',1],
  ];
  if (needsPastry) links.unshift(
    ['croissant','oven','croissant',6],['pastry','pastry','oven',5],
    ['butter','butter','pastry',4],['dough','mixer','pastry',4],
  );
  if (needsCake) links.unshift(
    ['cake','decorate','cake',10],['cake_plain','oven','decorate',8],
    ['batter','cakeMix','oven',7],['eggs','eggs','cakeMix',6],
  );
  const matches=(s,id)=>s.id===id || s.recipe===id || s.sells===id;
  return links.filter(link=>state.paid>=(link[4] ?? 0)).flatMap(([item,from,to,priority])=>active.filter(s=>matches(s,from)).flatMap(source=>{
    const available=source.supply===item ? 8 : source.ready.filter(value=>value===item).length;
    if (!available) return [];
    return active.filter(s=>s!==source && matches(s,to) && freeSpace(s,item)>0).map(target=>({
      source,target,item,count:Math.min(available,freeSpace(target,item)),
      score:priority*3+Math.min(available,freeSpace(target,item)),
    }));
  }));
}

export function assignTask(state,role='all',away=false) {
  const active=Object.values(state.stations).filter(station=>activeStation(state,station));
  // After construction, finish one missing menu line at a time. Explicit crew orders win.
  const missing=!away && role!=='assist' && state.shopId==='bakery' && state.paid===bakery.pads.length && state.stars<2
    ? proofs.bakery.keys.find(item=>!state.service.proof.includes(item)) : null;
  const priority=role==='all' ? null : (away?null:state.club.focus?.key) ?? state.service.focus?.key ?? missing ?? (!away?priorityOf(state):null);
  const claimed=new Set(state.helpers.filter(person=>person.job && !person.count).map(person=>person.job.source+':'+person.job.item));
  if (state.route?.source) claimed.add(state.route.source+':'+state.route.item);
  // A lone stocker can clear a backed-up oven before the baker is hired.
  const relief=role==='stock' && !state.helpers.some(h=>h.role==='bake');
  return productionTasks(state,active).filter(task=>
    (role==='all' || role==='assist' || (role==='stock' ? Boolean(task.source.supply) || !task.target.sells || (relief && task.source.ready.length>=6) : !task.source.supply)) &&
    (!claimed.has(task.source.id+':'+task.item) || role==='all')
  ).sort((a,b)=>{
    if (priority) {
      const preferred=Number(favoured(state,b,priority))-Number(favoured(state,a,priority));
      if (preferred) return preferred;
    }
    if (role==='assist' || relief) {
      const urgent=t=>t.target.sells ? 3 : t.source.ready.length>=outputLimit ? 2 :
        t.target.recipe && !t.target.baking && !t.target.inputs[t.item] ? 1 : 0;
      const gap=urgent(b)-urgent(a);
      if (gap) return gap;
    }
    return b.score-a.score;
  })[0];
}

// Redirect only a reservation, never goods already in transit.
export function redirect(s,worker,undo=false) {
  const job=worker.job;
  if(!job?.picking || worker.count || worker.parked || !s.helpers.includes(worker))return false;
  if(undo) {
    if(!worker.original)return false;
    worker.job=worker.original;
    delete worker.original;
    return true;
  }
  if(worker.original)return false;
  const source=s.stations[job.source];
  const alternative=productionTasks(s,Object.values(s.stations).filter(t=>activeStation(s,t)))
    .find(t=>t.source===source && t.item===job.item && t.target.id!==job.target);
  if(!alternative)return false;
  worker.original=job;
  worker.job={...job,target:alternative.target.id,limit:Math.min(job.limit,alternative.count)};
  return true;
}

function helpers(state,active,automated) {
  for (const rule of shopFor(state).helpers) {
    const junior=state.junior && rule.id==='stocker' && state.paid<7;
    if (state.paid<rule.pad && !junior) continue;
    if (!state.helpers.some(person=>person.id===rule.id)) {
      state.helpers.push({...actor(rule.x,rule.z),id:rule.id,role:rule.role,model:rule.model,nextJob:0,job:null});
      event(state,'helper_hired',{worker:rule.id});
    }
  }
  for (const person of state.helpers) {
    if(person.original && (!person.job?.picking || person.count))delete person.original;
    const junior=state.junior && person.id==='stocker';
    if (junior && automated) continue;
    if (!person.job && person.parked) {
      Object.assign(person,person.parked);
      delete person.parked;
    }
    if (!person.job && state.elapsed>=person.nextJob) {
      let task=junior ? juniorTask(active) : assignTask(state,person.role,automated);
      if(!automated&&!junior&&state.kitchen.cover===person.id&&state.kitchen.jobs[person.id]>=30){
        const alternative=!task&&assignTask(state,person.role==='stock'?'bake':'stock');
        const key=alternative&&alternative.source.id+':'+alternative.target.id+':'+alternative.item;
        if(!alternative)delete state.pendingCover;
        else if(state.pendingCover?.key!==key)state.pendingCover={key,since:state.kitchen.clock};
        else if(state.kitchen.clock-state.pendingCover.since>=180){
          task={...alternative,count:1};
          delete state.pendingCover;
        }
      }
      person.nextJob=state.elapsed+.48;
      if (task) {
        if(!automated)state.kitchen.turn++;
        person.job={started:state.tick,source:task.source.id,target:task.target.id,item:task.item,limit:Math.min(task.count,4+state.upgrades.helperCapacity),picking:true};
        if (state.service.focus && favoured(state,task) && --state.service.focus.left===0) state.service.focus=null;
      }
    }
    if (!person.job) { person.moving=false; continue; }
    const job=person.job;
    let station=state.stations[job.picking ? job.source : job.target];
    const trait=state.kitchen.traits[person.id];
    const speed=3.25*(trait==='walk'&&!(state.club.staff==='runner'&&person.role==='stock')?1.1:1)*footing(state,person)*(state.club.staff==='runner' && person.role==='stock'?1.1:1)*(junior ? .65 : 1)*(1+.16*state.upgrades.helperSpeed)*(!automated && state.boost?.id==='snack' ? 1.25 : 1);
    if (job.picking && (person.count>=job.limit || (!station.supply && !station.ready.includes(job.item)))) {
      if (person.count) job.picking=false;
      else person.job=null;
      continue;
    }
    if (!job.picking && freeSpace(station,job.item)<=0) {
      station=active.find(candidate=>inputsFor(candidate).includes(job.item) && freeSpace(candidate,job.item)>0);
      if (!station) {
        person.moving=false;
        // An old save or a simultaneous drop can leave every worker holding
        // inputs for full machines. Park one stack and clear an output rack.
        if (!junior && !person.parked && person.count && state.tick%30===0) {
          const delivery=active.find(rack=>rack.ready.length && rack.ready.some(item=>
            active.some(out=>out.sells===item && freeSpace(out,item)>0)));
          const out=delivery && active.find(t=>t.sells && delivery.ready.includes(t.sells) && freeSpace(t,t.sells)>0);
          if (out) {
            person.parked={item:person.item,count:person.count,job};
            person.item=null;
            person.count=0;
            person.job={source:delivery.id,target:out.id,item:out.sells,limit:Math.min(4,freeSpace(out,out.sells)),picking:true};
          }
        }
        continue;
      }
      job.target=station.id;
    }
    if (toward(person,approach(station),speed)) {
      const carried=person.count;
      transfer(state,person,station,job.picking ? job.item : '__deliver__',!job.picking,job.limit);
      if((trait==='transfer'||(state.club.staff==='baker' && station.recipe==='oven')) && person.count!==carried)
        person.nextTransfer=state.elapsed+(person.nextTransfer-state.elapsed)/1.1;
      if(!automated && person.count<carried && job.started!=null){
        const travel=state.tick-job.started;
        state.club.fastest=Math.min(state.club.fastest||Infinity,travel);
      }
      if (!automated && person.count<carried && !person.announcedDelivery) {
        person.announcedDelivery=true;
        event(state,'crew_delivery',{worker:person.id,station:station.id,item:job.item});
      }
      if (!job.picking && !person.count) {
        if(!automated&&carried) state.kitchen.jobs[person.id]=Math.min(999999,(state.kitchen.jobs[person.id]||0)+1);
        person.job=null;
      }
    }
  }
}

export const training=[0,60,120,240,480];
export const assistStats=level=>({delay:60-level*10,speed:55+level*5,time:180-level*15});
export const canAssist=s=>s.paid>=crewUnlock(shopFor(s)) && s.firstShift!=='active';
export function interrupt(s) {
  if (s.auto) s.waitForSteering=true;
  s.idle=0;
  s.rest=0;
  s.auto=false;
  s.route=null;
}
export function train(s,expected) {
  const cost=training[expected+1];
  if (!canAssist(s) || expected!==s.training || !cost || s.wallet<cost) return false;
  spend(s,cost,'Training');
  s.training++;
  interrupt(s);
  return true;
}

function assist(s,active) {
  const p=s.player;
  const stats=assistStats(s.training);
  if (++s.idle<stats.delay*30) return false;
  s.auto=true;
  p.vx=p.vz=0;
  p.moving=false;
  const speed=shopFor(s).speed*(1+.075*s.upgrades.speed)*stats.speed/100;
  if (!s.route) {
    if (p.count) {
      for (const item of [p.item,p.pouch?.item].filter(Boolean)) {
        const target=active.find(st=>inputsFor(st).includes(item) && freeSpace(st,item)>0);
        if (target) { s.route={target:target.id,item}; break; }
      }
    } else if (s.tick%10===0 && s.tick>=(s.rest ?? 0)) {
      const task=assignTask(s,'assist');
      if (task) s.route={source:task.source.id,target:task.target.id,item:task.item,
        limit:Math.min(capacity(s),task.count,2+Math.floor(s.training/2))};
    }
  }
  const route=s.route;
  if (!route) return true;
  const target=s.stations[route.target];
  if (!freeSpace(target,route.item)) { s.route=null; return true; }
  const source=s.stations[route.source];
  if (source && !source.supply && !source.ready.includes(route.item)) {
    s.route=null;
    return true;
  }
  const station=source ?? target;
  if (toward(p,approach(station),speed) && s.elapsed>=p.nextTransfer) {
    transfer(s,p,station,source ? route.item : '__deliver__',!source,route.limit);
    p.nextTransfer=s.elapsed+shopFor(s).carryInterval*stats.time/100;
    if (!source) {
      if (!p.count || p.item!==route.item) {
        s.route=null;
        s.rest=s.tick+30*16;
      }
    } else if (p.count>=route.limit) delete route.source;
  }
  return true;
}

function updatePlayer(state,direction,active,target) {
  const player=state.player;
  const shop=shopFor(state);
  const {acceleration,braking,deadZone}=shop.movement ?? bakery.movement;
  const magnitude=Math.hypot(direction.x,direction.z);
  const steering=magnitude>=deadZone;
  // A cancelled trip may be standing over a build pad, bin or supply.
  if (steering || target) state.waitForSteering=false;
  if (state.waitForSteering) return;
  const gain=steering ? acceleration : braking;
  const normalize=Math.max(1,magnitude);
  const x=steering ? direction.x/normalize : 0;
  const z=steering ? direction.z/normalize : 0;
  player.vx=(player.vx ?? 0)+(x-(player.vx ?? 0))*gain;
  player.vz=(player.vz ?? 0)+(z-(player.vz ?? 0))*gain;
  move(player,{x:player.vx,z:player.vz},shop.speed*(state.kitchen.refreshed&&!state.auto&&!state.boost?1.1:1)*footing(state,player)*(1+.075*state.upgrades.speed));
  // A tap selects one interaction. Manual movement still works by proximity.
  let range=.84;
  let closest;
  for (const station of active) {
    if (station.desk || (target && station.id!==target.stationId)) continue;
    const gap=distance(player,approach(station));
    if (gap<range) { closest=station; range=gap; }
  }
  if (closest) transfer(state,player,closest);
  if ((!target || target.point===shop.bin) && player.count && distance(player,shop.bin)<.69) {
    if(!state.atBin)event(state,'bin_prompt');
    state.atBin=true;
  }
  for (const [lane,point] of [shop.cash,shop.cash2].entries()) {
    if ((!target || target.point===point) && state.tills[lane] && distance(player,point)<.88+state.upgrades.magnet*.15) {
      state.wallet+=state.tills[lane];
      event(state,'cash_sweep',{amount:state.tills[lane],lane});
      state.tills[lane]=0;
      if (state.firstShift==='active' && state.breadLesson?.includes('sale')) state.firstShift='complete';
    }
  }
  if(distance(player,shop.bin)>=.69)state.atBin=false;
  const pad=order(state.paid,state);
  if (pad && (!target || target.point===pad) && distance(player,pad)<.78 && state.wallet>0) {
    const payment=Math.min(state.wallet,pad.cost-state.padSpend,pad.cost*stepSeconds/1.5);
    if (payment<=0) return;
    if (state.padSpend===0 || Math.floor(state.padSpend/(pad.cost/6))!==Math.floor((state.padSpend+payment)/(pad.cost/6))) event(state,'pad_tick');
    spend(state,payment,'Construction');
    state.padSpend+=payment;
    if (pad.cost-state.padSpend<1e-6) {
      state.padSpend=0;
      state.paid+=1;
      if (state.junior && state.paid===6) state.padSpend=juniorCost;
      if (state.junior && state.paid===7) state.junior=false;
      state.completed.push(state.elapsed);
      if (state.paid===shop.rushPad) state.nextRush=state.elapsed+5;
      event(state,'pad_build',{pad:state.paid});
    }
  }
}

export function step(state,direction={x:0,z:0},automated=false,target=null) {
  state.events.length=0;
  if(!automated)state.club.opening??=state.wallet;
  state.tick+=1;
  state.elapsed=state.tick*stepSeconds;
  const active=Object.values(state.stations).filter(station=>activeStation(state,station));
  if (!automated && !state.stress) {
    if (state.finish?.left && !state.finish.returning && !--state.finish.left) event(state,'finish_ready');
    restTick(state,!!(direction.x||direction.z||target));
    const idle=!target?.planned&&state.assistEnabled && canAssist(state) && !direction.x && !direction.z && (!target || target.arrived);
    if (!idle) interrupt(state);
    if (!state.breakTicks&&(!idle || !assist(state,active))) updatePlayer(state,direction,active,target);
  }
  const toaster=state.toaster;
  if (toaster?.queue && !--toaster.left) {
    toaster.stock++;
    if (--toaster.queue) toaster.left=60;
    if (!automated) event(state,'toast_ready');
  }
  updateMachines(state,active);
  if (shopFor(state).dispatch) updateDispatch(state,active,automated);
  if (!shopFor(state).dispatch || state.stress) updateShoppers(state,active,automated);
  helpers(state,active,automated);
  if (!automated && state.boost && (state.boost.id!=='house' || state.elapsed>=state.rushUntil)) {
    if (--state.boost.left<=0) state.boost=null;
  }
  if (!automated && !state.auto && state.events.length && !state.stress) serviceEvents(state);
  if(!automated && !state.stress){
    updateShift(state,active);
    kitchenStep(state);
  }
  while (state.sales[0]?.at<state.elapsed-60) state.sales.shift();
  const shop=shopFor(state);
  if (state.paid>=shop.pads.length && !state.auto) {
    const income=state.sales.reduce((sum,sale)=>sum+sale.price,0);
    if (income>=shop.bonusTarget) state.incomeTargetSince ??= state.elapsed;
    else state.incomeTargetSince=null;
    state.stars=rating(state);
  }
  return state.events;
}
