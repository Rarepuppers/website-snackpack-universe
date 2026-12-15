import {restoreKitchen,extra,menu} from './kitchen.js';
import {restoreClub} from './workshop.js';
import {leaveShift} from './shift.js';
import { restoreFinish } from './finishes.js';
import { restoreService } from './service.js';
import { breadSteps, mabelRequest, shopFor } from './data/shops.js';
import { createGame, step, equipmentPrices, setLevel, items, inputLimit, outputLimit } from './engine.js';

export const saveKey='oventoorder_save_v1';
export const defaults={
  chatter:true,labels:'Full',marker:'Always',music:true,sounds:true,haptics:true,handed:'right',tapToMove:true,reduced:false,bigText:false,graphics:'auto',
};
const maxAway=4*60*60*1000;
const persisted=['kitchen','club','junior','toaster','lost','menuSold','finish','cards','assistEnabled','training','items','boost','tick','rng','wallet','tills','sold','revenue','paid','padSpend','completed','firstPickup',
  'shopId','firstSale','batches','dispatches','lastDispatch','outfit','nextShopper','shopperSerial','rushUntil','nextRush','sales','stars','incomeTargetSince','order','upgrades','player','shoppers','helpers','breadLesson','firstShift','mabelOrder','service'];
const stationFields=['level','inputs','ready','cycleAt','duration','baking','stock'];

export function dayKey(now) {
  const date=new Date(now);
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map((n,i)=>String(n).padStart(i?2:4,'0')).join('-');
}

export function daily(state,now) {
  const key=dayKey(now);
  if (state.order?.key>=key) return state.order;
  const shop=shopFor(state);
  const menu=shop.dispatch ? ['wrapped_pallet'] : [...new Set(shop.stations
    .filter(station=>station.sells && (station.pad ?? 0)<=state.paid)
    .map(station=>station.sells))];
  const seed=Number(key.replaceAll('-',''));
  state.order={key,item:menu[seed%menu.length],count:10+2*(seed%5),progress:0,reward:45+5*(seed%5),claimed:false};
  return state.order;
}

export function claimDaily(state,now,choice=null) {
  const item=daily(state,now);
  if (item.claimed || item.progress<item.count) return false;
  if (choice!==null) {
    if (!Object.hasOwn(items,choice) || state.items[choice]>=2 || (choice==='house' && shopFor(state).dispatch)) return false;
    state.items[choice]++;
  }
  item.claimed=true;
  state.wallet+=item.reward;
  return true;
}

export function snapshot(game,settings,previous,now=Date.now()) {
  return {
    version:1,revision:(previous?.revision ?? 0)+1,savedAt:Math.max(now,previous?.savedAt ?? now),
    settings:{...settings},
    pinnedRecipe:game.kitchen.pins.length ? menu(game).find(r=>r.id===game.kitchen.pins[0])?.name : undefined,
    ...(previous?.counters ? {counters:previous.counters} : {}),
    otherShops:previous?.otherShops ?? {},
    game:structuredClone({
      ...Object.fromEntries(persisted.map(key=>[key,game[key]===Infinity ? null : game[key]])),
      stations:Object.fromEntries(Object.entries(game.stations).map(([id,station])=>[
        id,Object.fromEntries(stationFields.map(key=>[key,station[key]])),
      ])),
    }),
  };
}

export function migrate(value) {
  if (value?.version===0 && value.state && Number.isFinite(value.savedAt)) {
    return {version:1,revision:value.revision ?? 0,savedAt:value.savedAt,settings:value.settings,game:value.state};
  }
  return value?.version===1 && Number.isFinite(value.savedAt) && Number.isInteger(value.revision) &&
    Number.isFinite(value.game?.wallet) && Number.isInteger(value.game?.paid) ? value : null;
}

export function decode(value) {
  if (!value) return null;
  try { return migrate(typeof value==='string' ? JSON.parse(value) : value); }
  catch { return null; }
}

export function read(key=saveKey) {
  try { return decode(localStorage.getItem(key)); } catch { return null; }
}

export function write(value,key=saveKey) {
  try { localStorage.setItem(key,JSON.stringify(value)); return true; }
  catch { return false; }
}

// Share one deterministic replay between tests, instant restores and long returns.
// No partial snapshot is published to the native shell.
export function hydrate(value,now=Date.now()) {
  return replay(value,now,false).next().value;
}

export async function hydrateInBatches(value,onProgress,now=Date.now()) {
  const work=replay(value,now,true);
  for (let result=work.next(); ; result=work.next()) {
    if (result.done) return result.value;
    await onProgress(result.value);
  }
}

function* replay(value,now,sliced) {
  const saved=migrate(value);
  const state=createGame(12,false,saved?.game.shopId);
  const settings={...defaults,...saved?.settings};
  if (!saved) {
    daily(state,now);
    return { state,settings,away:0,saved };
  }
  for (const field of persisted) {
    if (saved.game[field]!==undefined) state[field]=structuredClone(saved.game[field]);
  }
  state.paid=Math.max(0,Math.min(shopFor(state).pads.length,state.paid));
  if (state.shopId==='bakery') {
    const lesson=saved.game.breadLesson;
    if (Array.isArray(lesson)) state.breadLesson=breadSteps.filter(step=>lesson.includes(step.id)).map(step=>step.id);
    else if (lesson===null || state.firstPickup!=null || state.firstSale!=null || state.paid>0) state.breadLesson=null;
    const firstShift=saved.game.firstShift;
    if (firstShift==='complete' || firstShift==='skipped') state.firstShift=firstShift;
    else if (firstShift!=='active' && (state.firstPickup!=null || state.firstSale!=null || state.paid>0)) state.firstShift='skipped';
    const request=saved.game.mabelOrder;
    state.mabelOrder=Number.isInteger(request?.sold) ? {
      sold:Math.min(mabelRequest.count,Math.max(0,request.sold)),
      claimed:request.claimed===true && request.sold>=mabelRequest.count,
    } : null;
  }
  restoreClub(state,saved.game.club);
  restoreService(state,saved.game.service);
  state.tick=Math.max(0,Math.floor(state.tick));
  state.elapsed=state.tick/30;
  state.nextRush ??= Infinity;
  const clamp=(value,max)=>Number.isInteger(value) ? Math.max(0,Math.min(value,max)) : 0;
  const menu=Object.keys(shopFor(state).prices);
  if (state.shopId==='bakery') {
    menu.push('toast');
    state.junior=state.paid>=3 && state.paid<7 && state.junior===true;
    const stock=clamp(state.toaster?.stock,4);
    const queue=clamp(state.toaster?.queue,Math.min(2,4-stock));
    state.toaster={stock,queue,left:queue ? Math.max(1,clamp(state.toaster?.left,60)) : 0};
  }
  state.menuSold=menu.filter(item=>state.menuSold?.includes?.(item));
  state.lost=Object.fromEntries(menu.filter(item=>state.lost?.[item]).map(item=>[item,clamp(state.lost[item],999999)]));
  state.training=clamp(state.training,4);
  state.assistEnabled=state.assistEnabled===true;
  restoreFinish(state,saved.game);
  restoreKitchen(state,saved.game.kitchen);
  state.items=Object.fromEntries(Object.keys(items).map(id=>[id,clamp(state.items?.[id],2)]));
  const boost=state.boost;
  const left=clamp(boost?.left,Object.hasOwn(items,boost?.id) ? items[boost.id].ticks : 0);
  state.boost=left ? {id:boost.id,left} : null;
  for (const [id,station] of Object.entries(state.stations)) {
    if(station.capacity)station.capacity+=extra(state,station);
    const prices=equipmentPrices(state,station);
    if (prices) setLevel(station,clamp(saved.game.stations?.[id]?.level,prices.length));
    for (const key of stationFields) {
      if (key==='level') continue;
      if (saved.game.stations?.[id]?.[key]!==undefined) station[key]=structuredClone(saved.game.stations[id][key]);
    }
    if (station.capacity) station.stock=clamp(station.stock,station.capacity);
    station.ready=station.ready.slice(0,id==='oven'?12:outputLimit);
    for (const key of Object.keys(station.inputs)) station.inputs[key]=clamp(station.inputs[key],inputLimit);
  }
  const seconds=Math.floor(Math.max(0,Math.min(maxAway,now-saved.savedAt))/1000);
  const before=state.wallet;
  const sold=state.sold, trucks=state.dispatches;
  let receipt=null;
  if (seconds>=10 && state.paid>=shopFor(state).cashierPad) {
    leaveShift(state);
    const order=state.order;
    state.order=null;
    const endTick=state.tick+seconds*30;
    const start=state.tick;
    let deadline=sliced ? performance.now()+8 : Infinity;
    while (state.tick<endTick) {
      step(state,undefined,true);
      if (sliced && state.tick%60===0 && state.tick<endTick && performance.now()>=deadline) {
        yield (state.tick-start)/(endTick-start);
        deadline=performance.now()+8;
      }
    }
    state.order=order;
    if(state.club.opening!=null)state.club.opening+=state.wallet-before;
    state.events.length=0;
    receipt={seconds,units:state.sold-sold,trucks:state.dispatches-trucks};
  }
  state.player.moving=false;
  state.player.vx=state.player.vz=0;
  daily(state,now);
  return {state,settings,away:Math.round(Math.max(0,state.wallet-before)),receipt,saved};
}
