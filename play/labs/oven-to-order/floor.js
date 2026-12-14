import {goods,recipes,shopFor} from './data/shops.js';
import {activeStation,distance,freeSpace,inputsFor,outputSlots} from './engine.js';
import {approach} from './data/shops.js';

const plans=t=>(recipes[t.recipe]??[]).filter(r=>!t.outputs||t.outputs.includes(r.output));
export function lockedCounter(s,item){
  if(s.shopId!=='diner'&&s.shopId!=='bakery')return;
  return shopFor(s).stations.find(t=>t.sells===item&&t.pad>s.paid&&
    !Object.values(s.stations).some(v=>activeStation(s,v)&&inputsFor(v).includes(item)));
}
export function delivery(s,active,held){
  let best,score=Infinity;
  for(const t of active){
    const item=held.find(x=>freeSpace(t,x)>0);
    if(!item)continue;
    const pair=plans(t).some(r=>r.needs.includes(item)&&r.needs.some(x=>x!==item&&t.inputs[x]));
    const cost=distance(s.player,approach(t))+(pair?-50:0)+(t.sells?0:20);
    if(cost<score){best=t;score=cost;}
  }
  return best;
}
export function missing(t){
  const plan=plans(t).sort((a,b)=>b.needs.reduce((n,i)=>n+(t.inputs[i]||0),0)-a.needs.reduce((n,i)=>n+(t.inputs[i]||0),0))[0];
  if(!plan||t.baking||t.ready.length)return;
  return plan.needs.find(item=>(t.inputs[item]||0)<(plan.batch||1));
}
// Trace an unmet input back to an open source, preferring completed batches.
export function ingredientHint(active,station,names={}){
  const item=missing(station);
  if(!item)return;
  const seen=new Set();
  function source(key){
    if(!key||seen.has(key))return;
    seen.add(key);
    const ready=active.find(t=>t.ready.includes(key)||t.supply===key);
    if(ready)return ready;
    const machine=active.find(t=>t.baking===key)||active.find(t=>plans(t).some(r=>r.output===key));
    return machine&&(source(missing(machine))||machine);
  }
  const t=source(item);
  if(!t)return;
  const need=station.outputs?.includes('burger')?'One cooked patty + one bun.':
    station.outputs?.includes('meal')?'One burger + fries.':(station.label||names[station.id])+' needs '+goods[item]+'.';
  const where=t.id==='bun'?'Buns are next to Patties on the back wall.':
    t.id==='patty'?'Take raw patties to the grill.':'Go to '+(t.label||names[t.id]||goods[item])+'.';
  return ['Get '+goods[item],need+' '+where,t];
}
export function stationRequest(s,active,names){
  if(s.player.count||s.firstShift==='active')return;
  const near=active.find(t=>t.recipe&&distance(s.player,approach(t))<.84);
  if(near){
    const hint=ingredientHint(active,near,names);
    if(hint)return hint;
    if(near.baking&&!near.ready.length)return ['Making '+goods[near.baking],'Collect the batch when the bar fills.',near];
  }
  for(const t of active){
    if(t.recipe&&inputsFor(t).length>1&&Object.values(t.inputs).some(Boolean)){
      const hint=ingredientHint(active,t,names);
      if(hint)return hint;
    }
  }
}
export function meter(t,elapsed){
  if(!t.cycleAt||!t.duration||!Number.isFinite(t.duration))return null;
  return Math.min(1,Math.max(0,1-(t.cycleAt-elapsed)/t.duration));
}
export function alerts(s,active){
  const warnings=new Map();
  if(!s.kitchen.alerts||s.firstShift==='active')return warnings;
  const needed=new Map();
  for(const p of s.shoppers){
    if(p.item||!p.deadline||p.deadline<=s.elapsed||p.phase==='exit')continue;
    const shelf=s.stations[p.browse];
    if(shelf?.sells&&!shelf.stock)needed.set(shelf.sells,Math.min(needed.get(shelf.sells)??Infinity,p.deadline));
  }
  for(const t of active){
    if(!t.recipe)continue;
    const full=t.ready.length>=outputSlots(s,t);
    const item=missing(t);
    const seconds=Math.ceil(Math.min(...plans(t).map(r=>needed.get(r.output)??Infinity))-s.elapsed);
    const urgent=seconds<=6;
    const pending=s.helpers.find(h=>h.job?.target===t.id);
    const idle=item&&(Number.isFinite(seconds)||Object.values(t.inputs).some(Boolean));
    if(!idle)t.idleSince=null;
    else t.idleSince??=s.club.clock;
    const age=(s.club.clock-(t.idleSince??s.club.clock))/30;
    if(full)warnings.set(t.id,'▣ Collect '+t.ready.length);
    else if(idle&&(urgent||age>=6)){
      warnings.set(t.id,pending?'↝ On the way':(urgent?seconds+'s · ':age>=12?'No runner · ':'+ ')+goods[item]);
    }
    if(warnings.size===2)break;
  }
  return warnings;
}


const comments={
  bakery:[
    'Fresh from the bakery!', 'A little flour goes far.', 'Room for dessert?', 'Apron on, tray ready.',
    'That smells lovely!', 'Warm and golden.', 'A batch to be proud of.', 'Made with care.',
    'Thank you for stopping by!', 'A happy Bakery day.', 'Another happy customer!', 'Fresh treats for the road.'
  ],
  diner:[
    'Let’s get cooking!', 'Tray at the ready.', 'One step closer!', 'Time for a snack run.',
    'Hot off the line!', 'That smells good!', 'Anyone hungry?', 'Great batch, Pete!',
    'Thanks for stopping by!', 'Dinner rush, here we come!', 'Another happy customer!', 'Snack break, anyone?'
  ],
  depot:[
    'Freight on the move!', 'Mind the corners!', 'Load it up.', 'Every box counts.',
    'Ready for the next stop.', 'Looking shipshape!', 'Another batch ready.', 'Keeping things moving.',
    'Safe travels!', 'Off to the shops!', 'See you next trip!', 'Another truck on its way!'
  ]
};
export function chatter(id,kind,history,random=Math.random){
  const index=['pickup','batch',id==='depot'?'truck_dispatch':'register_bell'].indexOf(kind);
  if(index<0||random()>.2)return;
  const group=comments[id].slice(index*4,index*4+4);
  const lines=group.filter(x=>!history.includes(x));
  if(!lines.length)lines.push(group.find(x=>x!==history.at(-1)));
  const text=lines[Math.floor(random()*lines.length)];
  history.push(text);
  if(history.length>6)history.shift();
  return text;
}
