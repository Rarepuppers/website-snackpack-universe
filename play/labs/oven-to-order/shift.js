import {goods,shopFor} from './data/shops.js';
import {carrier,festivalItem} from './workshop.js';
import {focusOptions} from './service.js';

const add=(map,key,n=1)=>map[key]=(map[key]??0)+n;
const leader=map=>Object.entries(map).sort((a,b)=>b[1]-a[1])[0];
const minute=()=>({seconds:0,empty:{},blocked:{},units:{},cash:0,lost:0,queue:0,rush:false,travel:0});
export const partyMenu={bakery:['bread','bread','croissant'],diner:['popcorn','popcorn','fries'],depot:['wrapped_pallet','wrapped_pallet','wrapped_pallet']};
export function startParty(s) {
  const c=s.club;
  if (c.vip || c.spill || s.shoppers.length>7 || s.shoppers.some(p=>p.special==='critic') || c.contract || s.firstShift==='active' || c.party) return false;
  c.party={id:c.wave,until:s.elapsed+45,spawned:0,next:s.elapsed,paid:[],sales:0};
  return true;
}
export function partySale(s,p,item,amount) {
  const c=s.club,t=c.party;
  if (!t || t.until<=s.elapsed || t.complete || p.party!==t.id || t.paid.includes(p.id) || p.wants!==item) return;
  t.paid.push(p.id);
  t.sales+=amount;
  if (t.paid.length===3) {
    t.complete=true;
    c.parties++;
    bonus(s,Math.round(t.sales/4),'Group tip');
  }
}
function bonus(s,value,name,badge=false) {
  s.wallet+=value;
  s.revenue+=value;
  s.club.bonus+=value;
  s.events.push({kind:'reward',name,value,badge});
}
export function accept(s,id) {
  if(s.kitchen.challenge)return false;
  const c=s.club,o=c.offer;
  if (!o || o.id!==id || c.party || c.contract) return false;
  c.contract={...o,done:0,end:c.clock+2700};
  c.offer=c.card=null;
  if (id==='show') c.nextShow=c.clock+18000;
  return true;
}
export function invite(s,id) {
  if(s.kitchen.challenge)return false;
  const c=s.club;
  if (c.vip || c.offer || c.contract || c.party || s.paid<carrier(s) || (id==='show' && (s.stars<2 || c.clock<c.nextShow))) return false;
  const items=[...new Set(Object.values(s.stations).filter(t=>t.sells && (t.pad??0)<=s.paid).map(t=>t.sells))];
  const item=id==='market' && items.length ? items.sort((a,b)=>(c.report?.units[a]??0)-(c.report?.units[b]??0))[0] : festivalItem[s.shopId];
  c.offer={id,item,count:id==='show'?1:3,title:{office:'Office order',market:'Market day',show:'Festival showcase'}[id]};
  return true;
}
export function timedFocus(s,key) {
  if (key && !focusOptions(s).includes(key)) return false;
  s.service.focus=null;
  s.club.focus=key?{key,end:s.club.clock+1800}:null;
  return true;
}
export function leaveShift(s) {
  const c=s.club;
  c.offer=c.card=c.party=c.contract=null;c.pending=false;
  c.spill=0;
  if(c.delivery){c.delivery=0;c.nextDrop=c.clock+9000;}
  for(const p of s.shoppers) if(p.party!=null) {delete p.party;delete p.wants;}
}
export function advice(s) {
  const m=s.club.report;
  if(!m) return 'Play one minute to compare your displays and queues.';
  const blocked=leader(m.blocked),empty=leader(m.empty);
  if(blocked) return blocked[0]+' was full for '+blocked[1]+'s. Collect output before upgrading speed.';
  if(empty) return goods[empty[0]]+' sold out for '+empty[1]+'s. Restock or redirect a runner.';
  if(m.queue>5) return 'Longest queue wait '+m.queue+'s. Help at the counter.';
  return 'Displays kept up. Try an order or save for a new look.';
}
export function updateShift(s,active) {
  const c=s.club;
  c.clock++;
  if(c.promotion&&!s.boost&&s.rushUntil<=s.elapsed&&!--c.promotion)s.events.push({kind:'expired',text:'Flyer campaign finished'});
  if(c.vip&&!--c.visitLeft){
    c.vip=null;
    s.events.push({kind:'expired',text:'VIP left · Your dish still sells at its usual price'});
  }
  if(c.focus && c.clock>=c.focus.end)c.focus=null;
  const m=c.minute??=minute();
  m.missed??={};
  m.boosted ||= Boolean(s.boost||c.promotion);
  for(const e of s.events) {
    if(e.kind==='shopper_sad'){m.lost++;if(e.item)add(m.missed,e.item);}
    if(!['register_bell','critic_happy','drive_thru_chime','truck_dispatch'].includes(e.kind))continue;
    m.cash+=e.amount;
    const item=e.item??'wrapped_pallet',qty=e.units??e.load;
    add(m.units,item,qty);
    if(e.extra)add(m.units,e.extra.item);
    if(e.load && c.party) for(let i=0;i<qty;i++) partySale(s,{party:c.party.id,id:e.dispatch*4+i,wants:item},item,e.amount/qty);
    const o=c.contract;
    if(o && !e.exclusive && !c.party && c.clock<=o.end) {
      o.done+=(item===o.item?qty:0)+(e.extra?.item===o.item?1:0);
      if(o.done>=o.count) {
        const fresh=!c.medals.includes(o.id);
        if(fresh)c.medals.push(o.id);
        bonus(s,Math.round(shopFor(s).prices[o.item]*(o.id==='show'?1.5:.75)),o.title,fresh);
        c.contract=null;
      }
    }
  }
  if(c.contract && c.clock>=c.contract.end){
    s.events.push({kind:'expired',text:'Time’s up · '+c.contract.done+'/'+c.contract.count+' sold · No penalty'});
    c.contract=null;
  }
  if(c.party && s.elapsed>=c.party.until)c.party=null;
  if(c.spill) {
    c.spill--;
    if(c.spill===90 && s.helpers.some(h=>!h.job && !h.count && !h.parked))c.spill=0;
  }
  if(c.card && c.clock>=c.card.end)c.card=null;
  if(c.clock%30)return;
  m.seconds++;
  m.rush ||= s.rushUntil>s.elapsed;
  for(const t of active) {
    if(t.sells && !t.stock)add(m.empty,t.sells);
    if(t.recipe && t.ready.length>=8)add(m.blocked,t.label??t.id);
  }
  for(const p of s.shoppers)if(p.phase==='checkout')m.queue=Math.max(m.queue,Math.ceil(s.elapsed-p.since));
  m.travel+=s.helpers.filter(h=>h.moving).length;
  if(m.seconds>=60) {
    m.spending=c.spending??{};
    m.net=s.wallet-(c.opening??s.wallet);
    c.opening=s.wallet;c.spending={};
    c.previous=c.report;c.report=m;c.minute=null;
    c.best=Math.max(c.best,m.cash);
  }
  if(c.vip||(s.kitchen.challenge&&!s.kitchen.challenge.practice)||s.firstShift==='active'||s.paid<carrier(s)||s.auto||s.service.active||c.party||s.rushUntil>s.elapsed)return;
  if(s.shopId==='depot' && c.clock%18900===0){c.wave++;startParty(s);}
  if(s.shopId==='bakery'&&s.paid>=9&&c.mishaps&&c.clock>=c.nextSpill&&!c.contract&&!c.card&&!c.offer&&s.nextRush-s.elapsed>6) {
    c.spill=180;c.nextSpill=c.clock+9000;
  }
  if(!c.delivery && c.clock>=c.nextDrop && !c.spill && !c.contract && !c.offer) {
    c.delivery=c.clock;
    if(!c.card && c.clock-c.lastCard>=2700){
      c.card={delivery:true,text:'A free delivery is here. Pick ingredients or ready stock.',end:c.clock+360};
      c.lastCard=c.clock;
    }
  }
  if(c.clock>=c.nextOffer && !c.spill && invite(s,c.nextOffer%18000?'office':'market'))c.nextOffer=c.clock+9000;
  if(!c.card && !c.spill && !c.offer?.shown && c.clock-c.lastCard>=2700) {
    const tips=s.shopId==='bakery'?
      [['junior','Your runner restocks bread. Keep feeding the ovens.'],['chef','Turn one spare loaf into jam toast at the flavour bar.'],['cleaner','Tap Clean spill or let the flour clear on its own.']]:
      s.shopId==='diner'?[['cook','Burgers and fries make a meal. Save some for assembly.'],['critic','Serve the critic a meal for a 50% tip.']]:[];
    const next=tips.find(([role,line])=>!c.tips.includes(line) && (role!=='critic'||s.paid>=13) && (role!=='cleaner'||s.paid>=9));
    const tip=next?.[1]??(s.shopId==='bakery'?'Keep bread in reserve before toasting.':s.shopId==='diner'?'Stock meals before the critic arrives.':'Load two pallets together for a bonus.');
    if (!c.offer && c.tips.includes(tip)) return;
    if (!c.offer)c.tips.push(tip);
    if(c.offer)c.offer.shown=true;
    c.card={role:!c.offer?next?.[0]:null,text:c.offer?offerText(c.offer):tip,id:c.offer?.id,end:c.clock+(c.offer?360:180)};
    c.lastCard=c.clock;
  }
}
export const offerText=o=>o.title+' · Sell '+o.count+' '+goods[o.item]+' in 90s · '+(o.id==='show'?'2.5× base value + badge':'75% of one base price as a tip');
export function shiftLabel(s) {
  const c=s.club;
  if(c.vip)return '★ VIP · '+(c.vip==='crunch'?'Cocoa crunch':'Strawberry ribbon')+' · '+Math.ceil(c.visitLeft/30)+'s';
  if(c.spill)return 'Clean spill · '+Math.ceil(c.spill/30)+'s';
  if(c.party)return (c.party.complete?'Group served':'Group '+c.party.paid.length+'/3')+' · '+Math.ceil(c.party.until-s.elapsed)+'s';
  if(c.contract)return goods[c.contract.item]+' '+c.contract.done+'/'+c.contract.count+' · '+Math.ceil((c.contract.end-c.clock)/30)+'s';
  if(s.rushUntil>s.elapsed){
    const miss=leader(c.minute?.empty??{});
    return 'Rush · '+Math.ceil(s.rushUntil-s.elapsed)+'s'+(miss?' · Check '+goods[miss[0]]:'');
  }
  if(s.nextRush-s.elapsed<=15 && s.nextRush>s.elapsed)return 'Rush in '+Math.ceil(s.nextRush-s.elapsed)+'s';
  if(c.focus)return c.focus.key+' · '+Math.ceil((c.focus.end-c.clock)/30)+'s';
  return '';
}
