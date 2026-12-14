import {discardStack} from '../shift-tools.js';
import { approach, shopFor, recipes } from '../data/shops.js';
import { activeStation, assignTask, buyUpgrade, capacity, distance, freeSpace, inputsFor, order, stepSeconds, upgradeCost } from '../engine.js';

export function createBot(mode='focused') {
  let destination=null;
  let stationaryUntil=0;
  let nextDecision=0;

  function choose(state) {
    const {stations,player,wallet,padSpend,tills,paid}=state;
    const shop=shopFor(state);
    const pad=order(paid,state);
    const active=Object.values(stations).filter(station=>activeStation(state,station));
    if (pad && wallet+padSpend>=pad.cost-.001) return {point:pad,duration:1.64};
    if (tills[0] && (tills[0]+wallet+padSpend>=(pad?.cost ?? 15)-.001 || !player.count)) {
      return {point:shop.cash,duration:.10};
    }
    if (paid>=shop.upgradePad && wallet>upgradeCost(state,'capacity')+24 && state.upgrades.capacity<1 && !player.count) {
      buyUpgrade(state,'capacity');
    }
    if (player.count) {
      const candidates=active.filter(station=>inputsFor(station).includes(player.item) && freeSpace(station,player.item)>0);
      const target=candidates.sort((a,b)=>{
        const priority=station=>station.sells ? 30 : station.recipe==='pastry' && paid>=6 && player.item==='dough' ? 10 : 0;
        return priority(b)-priority(a) || distance(approach(a),player)-distance(approach(b),player);
      })[0];
      if (!target) return {point:shop.bin,duration:.16};
      return {point:approach(target),duration:Math.min(player.count,freeSpace(target,player.item))*.14+.06};
    }
    const bread=active.find(s=>s.recipe==='oven' && s.ready.length>=2 && s.ready[0]==='bread');
    if (state.shopId==='bakery' && paid<5 && bread && [stations.shelf,stations.shelf2].some(s=>activeStation(state,s)&&freeSpace(s,'bread')>0)) {
      return {point:approach(bread),duration:Math.min(bread.ready.length,capacity(state))*.14+.16};
    }
    const fallback=active.find(station=>station.ready.length>0 && station.ready.some(item=>active.some(target=>target!==station &&
      inputsFor(target).includes(item) && freeSpace(target,item)>0 &&
      (target.sells || target.dispatch || (recipes[target.recipe] ?? []).some(recipe=>recipe.needs.includes(item))))));
    const task=assignTask(state);
    const source=task?.source ?? fallback;
    if (!source) return null;
    return {point:approach(source),duration:Math.min(task?.count ?? source.ready.length,capacity(state))*.14+.12};
  }

  return state=>{
    // Only confirm a planned bin trip. Walking past it keeps the tray.
    if(destination?.point===shopFor(state).bin && state.atBin && state.player.count){
      discardStack(state,state.player.item,state.player.count);
    }
    if (!destination && state.elapsed>=nextDecision) {
      destination=choose(state);
      nextDecision=state.elapsed+(mode==='casual' ? .75 : .11);
      stationaryUntil=0;
    }
    if (!destination) return;
    const gap=distance(destination.point,state.player);
    if (gap<.22) {
      stationaryUntil ||= state.elapsed+destination.duration;
      if (state.elapsed>=stationaryUntil) destination=null;
      return;
    }
    const speed=mode==='casual' ? .77 : 1;
    const moveBy=Math.max(gap,stepSeconds*shopFor(state).speed);
    return {x:speed*(destination.point.x-state.player.x)/moveBy,z:speed*(destination.point.z-state.player.z)/moveBy};
  };
}
