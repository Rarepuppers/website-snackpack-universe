import {approach,goods,shopFor} from './data/shops.js';
import {activeStation,capacity,freeSpace,trayCount} from './engine.js';

export const mobileCount=s=>shopFor(s).helpers.filter(r=>r.pad<=s.paid||(s.junior&&r.id==='stocker')).length;
export function duty(s,h){
  if(s.junior&&h.id==='stocker')return 'One loaf per trip from an oven to the emptiest shelf. You mix, bake and toast.';
  if(h.role==='stock')return s.shopId==='depot'?'Moves inbound boxes to production.':'Supplies ingredients and moves batches between stations.';
  return s.shopId==='depot'?'Moves processed freight toward dispatch.':'Moves prepared food between machines and to displays.';
}
export function workerStatus(s,h,names){
  const j=h.job;
  if(j){
    const t=s.stations[j.picking?j.source:j.target];
    return (j.picking?'Collect ':'Deliver ')+goods[j.item]+' · '+(t?.label||names[t?.id]||t?.id);
  }
  if(s.junior&&h.id==='stocker'){
    const open=Object.values(s.stations).filter(t=>activeStation(s,t));
    if(!open.some(t=>t.sells==='bread'&&t.stock<t.capacity))return 'Both bread shelves are full';
    if(!open.some(t=>t.recipe==='oven'&&t.ready.includes('bread')))return 'Waiting for bread from an oven';
  }
  return 'Waiting for an unclaimed trip';
}
export function startCircuit(s,repeats){
  if(s.shopId!=='bakery'||s.paid<2||s.firstShift==='active'||trayCount(s.player)||![1,2].includes(repeats))return;
  const {mixer,oven,oven2}=s.stations;
  const n=Math.min(capacity(s),freeSpace(mixer,'flour'),freeSpace(oven,'dough')+freeSpace(oven2,'dough'));
  if(n<1)return;
  return {remaining:repeats,phase:'flour',units:n,expires:s.tick+1800};
}
// Each destination is revalidated before the next simulation tick. Transfers still
// happen by proximity at the normal rate. No planned route enters the save.
export function circuitStop(s,c){
  const p=s.player,{mixer,oven,oven2}=s.stations;
  if(s.tick>=c.expires)return {end:'Route timed out · Check your tray'};
  if(c.phase==='flour'&&p.count>=c.units)c.phase='mixer';
  if(c.phase==='mixer'){
    if(p.item==='flour'&&!freeSpace(mixer,'flour'))return {end:'Mixer full · Keep the flour'};
    if(p.item==='dough'&&p.count>=c.units){
      c.phase='oven';
      c.leave=Math.max(0,p.count-Math.min(freeSpace(oven,'dough'),Math.max(Math.ceil(p.count/2),p.count-freeSpace(oven2,'dough'))));
    }
  }
  if(c.phase==='oven'&&(p.count<=c.leave||!freeSpace(oven,'dough')))c.phase='oven2';
  if(c.phase==='oven2'){
    if(!p.count){
      if(c.remaining===1)return {end:'Route complete'};
      const next=startCircuit(s,1);
      if(!next)return {end:'Route paused · No input space'};
      Object.assign(c,next);
    }else if(!freeSpace(oven2,'dough')){
      if(!freeSpace(oven,'dough'))return {end:'Both ovens full · Keep the dough'};
      c.phase='oven';c.leave=0;
    }
  }
  const t=s.stations[c.phase];
  return {stationId:t.id,point:approach(t),planned:true};
}

export function canRest(s){
  return s.kitchen.nook&&!trayCount(s.player)&&!s.kitchen.cooldown&&!s.kitchen.challenge&&!s.service.active&&!s.club.contract&&
    s.firstShift!=='active'&&!s.boost&&s.rushUntil<=s.elapsed;
}
export function restTick(s,steering){
  const k=s.kitchen;
  if(k.cooldown)k.cooldown--;
  if(k.refreshed)k.refreshed--;
  if(!s.breakTicks)return;
  if(steering||!canRest(s)){s.breakTicks=0;return;}
  if(!--s.breakTicks){k.refreshed=1800;k.cooldown=9000;}
}
export function discardStack(s,item,n){
  const p=s.player,slot=[p,p.pouch].find(q=>q?.item===item);
  if(!slot||n<=0||slot.count!==n)return false;
  if(slot===p){p.item=p.pouch?.item??null;p.count=p.pouch?.count??0;}
  p.pouch=null;
  s.waitForSteering=true;
  return true;
}
export function storeStack(s,item,n){
  const p=s.player,slot=[p,p.pouch].find(q=>q?.item===item);
  if(!slot||n<=0||slot.count!==n)return false;
  const outlet=shopFor(s).stations.some(t=>t.sells===item);
  const source=Object.values(s.stations).find(t=>activeStation(s,t)&&t.supply===item);
  if(!source&&!outlet)return false;
  if(!source){
    const old=s.kitchen.returns[item]||0;
    if(old+n>20)return false;
    s.kitchen.returns[item]=old+n;
  }
  return discardStack(s,item,n);
}
