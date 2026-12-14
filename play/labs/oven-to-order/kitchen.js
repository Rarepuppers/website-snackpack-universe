import {spend} from './workshop.js';
import {goods,shopFor} from './data/shops.js';

// All inventory here belongs to one venue. A job owns its inputs until handoff.
const menus={
  bakery:[
    ['glaze','Glazed croissant',6,{croissant:1},3,24,'Cocoa'],
    ['banana','Banana bread',9,{bread:1},3,9,'Banana'],
    ['layer','Berry layer slice',12,{cake:1},4,49,'Berry compote'],
    ['latte','House latte',16,{},4,10,'Beans & milk'],
    ['tea','Afternoon tea',16,{latte:1,croissant:1},2,29,'Café pair'],
  ],
  diner:[
    ['spice','Cinnamon popcorn',2,{popcorn:1},2,12,'Cinnamon'],
    ['berry','Berry shake',15,{shake:1},3,43,'Berry swirl'],
    ['duo','Drive-through duo',15,{meal:1,shake:1},2,100,'Pickup window'],
  ],
  depot:[
    ['market','Market delivery',8,{wrapped_pallet:1},2,106,'Market label'],
    ['express','Festival express',12,{wrapped_pallet:2},4,216,'Express seal'],
  ],
};
export const venues={
  bakery:['Café patio',16,1500,'Extra table and cup slot','Recipe display','Pin two recipes'],
  diner:['Courier bay',11,1800,'Two more trays per window','Order sequencing','Save a third crew priority'],
  depot:['Dispatch annex',12,3000,'One extra space per dock','Load preview','Compare dispatch values'],
};
export const menu=s=>menus[s.shopId].map(([id,name,pad,needs,seconds,base,finish])=>
  ({id,name,pad,needs,seconds,base,finish}));
export const label=item=>item==='latte'?'latte':goods[item]??item;
export const available=(s,r)=>s.firstShift!=='active' && s.paid>=r.pad &&
  (r.id!=='tea'||(s.kitchen.book.latte && s.menuSold.includes('croissant')));
export const cups=s=>2+Number(s.kitchen.bar>0)+Number(s.kitchen.expanded);
export function quote(s,r) {
  const shop=shopFor(s);
  const rate=shop.dispatch?(s.paid>=15?1.18:1)*(s.paid>=19?1.2:1)*(s.paid>=20?1.12:1):
    s.paid>=shop.displayPad?1.2:1;
  return Math.round(r.base*rate*(s.paid===shop.pads.length?1.25:1)+1e-8);
}
export const outlets=(s,item)=>Object.values(s.stations).filter(t=>(t.pad??0)<=s.paid &&
  (t.sells===item || (item==='wrapped_pallet'&&t.dispatch)));
const trays=s=>[s.player,s.player.pouch].filter(p=>p?.count);
export const stock=(s,item)=>item==='latte'?s.kitchen.cups:
  (s.kitchen.returns[item]||0)+trays(s).reduce((n,p)=>n+(p.item===item?p.count:0),0)+
  outlets(s,item).reduce((n,t)=>n+t.stock,0);
export const canMake=(s,r)=>available(s,r)&&Object.entries(r.needs).every(([item,n])=>stock(s,item)>=n);
export const usesLast=(s,r)=>Object.entries(r.needs).some(([item,n])=>item!=='latte'&&
  outlets(s,item).length && stock(s,item)<=n);

export function startJob(s,id,expected,allowLast=false,delegate=false) {
  const k=s.kitchen,r=menu(s).find(r=>r.id===id);
  if(!r||k.job||s.finish||expected!==k.serial||!canMake(s,r)||
    (usesLast(s,r)&&(!allowLast||delegate)) || (delegate&&!trained(s)))return false;
  for(const [item,n] of Object.entries(r.needs)){
    if(item==='latte'){k.cups-=n;continue;}
    let left=n;
    const returned=Math.min(left,k.returns[item]||0);
    k.returns[item]=(k.returns[item]||0)-returned;
    left-=returned;
    for(const p of trays(s))if(p.item===item){
      const take=Math.min(left,p.count);
      p.count-=take;left-=take;
      if(!p.count)p.item=null;
    }
    if(!s.player.count && s.player.pouch?.count){
      Object.assign(s.player,{item:s.player.pouch.item,count:s.player.pouch.count});
      s.player.pouch=null;
    }
    for(const t of outlets(s,item)){
      const take=Math.min(t.stock,left);
      t.stock-=take;left-=take;
      if(t.dispatch&&!t.stock)t.cycleAt=0;
    }
  }
  k.job={id,serial:++k.serial,left:Math.ceil(30*r.seconds/(id==='latte'&&k.bar===2?1.1:1)),delegate,helped:false};
  return true;
}
export function restock(s){
  for(const [item,n] of Object.entries(s.kitchen.returns))if(n){
    for(const t of outlets(s,item)){
      const amount=Math.min(s.kitchen.returns[item],Math.max(0,t.capacity-t.stock));
      s.kitchen.returns[item]-=amount;t.stock+=amount;
    }
  }
}
export function resolveJob(s,serial,action){
  const k=s.kitchen,j=k.job;
  if(!j||j.serial!==serial)return false;
  const r=menu(s).find(r=>r.id===j.id);
  if(action==='help' && !j.helped && j.left>0){
    j.helped=true;j.left=Math.max(0,j.left-30);return true;
  }
  if(action==='cancel'){
    for(const [item,n] of Object.entries(r.needs)){
      if(item==='latte')k.cups+=n;
      else k.returns[item]=(k.returns[item]||0)+n;
    }
    k.job=null;restock(s);return true;
  }
  if(j.left)return false;
  if(action==='hold'&&j.id==='latte'&&k.cups<cups(s)){
    k.cups++;k.job=null;return true;
  }
  if(action!=='serve'||k.arrival)return false;
  k.job=null;
  sell(s,r);
  return true;
}
export function sellCup(s){
  if(!s.kitchen.cups||s.kitchen.arrival)return false;
  s.kitchen.cups--;
  sell(s,menu(s).find(r=>r.id==='latte'));
  return true;
}
function sell(s,r){
  const k=s.kitchen,amount=quote(s,r);
  k.book[r.id]=Math.min(999999,(k.book[r.id]||0)+1);
  k.last=r.id;k.scene=150;k.lastCash=amount;
  // One visiting party per handoff. Prep the next batch during their departure.
  k.arrival=30*({bakery:18,diner:24,depot:12})[s.shopId];
  s.club.opening??=s.wallet;
  s.wallet+=amount;s.revenue+=amount;s.sold+=r.needs.wrapped_pallet??1;
  s.sales.push({at:s.elapsed,price:amount});
  if(s.shopId==='depot'){s.dispatches++;s.lastDispatch=s.elapsed;}
  if(s.club.minute)s.club.minute.cash+=amount;
  else k.pendingCash=(k.pendingCash||0)+amount;
  advance(s,{[r.id]:1});
}
export function buyLocal(s,id,level){
  const k=s.kitchen,[,pad,cost]=venues[s.shopId];
  let price;
  if(id==='expanded'&&!k.expanded&&s.paid>=pad)price=cost;
  if(id==='research'&&!k.research&&s.stars>=3)price=shopFor(s).bonusTarget*5;
  if(id==='bar'&&level===k.bar&&s.shopId==='bakery'&&s.paid>=16)price=[650,1200][level];
  if(!price||s.wallet<price)return false;
  spend(s,price,id==='bar'?'Equipment':'Projects');
  if(id==='bar')k.bar++;
  else k[id]=true;
  if(id==='expanded')for(const t of Object.values(s.stations))t.capacity &&= t.capacity+extra(s,t);
  return true;
}
export const extra=(s,t)=>!s.kitchen.expanded?0:t.dispatch?1:t.sells==='meal'?2:0;
export const roster=['Pip','Basil','Jun','Bea','Olive','Kit','Coco','Ray'];
export const ranks=n=>n>=30?'Specialist':n>=10?'Trained':'Junior';
export const trained=s=>s.helpers.some(h=>s.kitchen.jobs[h.id]>=10);
export const manager=s=>s.stars>0&&trained(s);
export function priority(s){
  const k=s.kitchen;
  if(!k.mode||!manager(s))return null;
  const key=k.presets[k.mode];
  if(!key)return null;
  // Give normal tasks every other assignment and stop once the shelf is safe.
  return k.turn%2===0 && stock(s,key==='dispatch'?'wrapped_pallet':key)<4?key:null;
}
export function newKitchen(){
  return {schema:1,book:{},serial:0,cups:0,bar:0,returns:{},job:null,last:null,scene:0,arrival:0,expanded:false,
    research:false,jobs:{},traits:{},presets:{},mode:null,turn:0,pins:[],alerts:true,quiet:false,
    challenge:null,medals:{},week:0,best:{},photos:0,warning:null,clock:0,notice:''};
}

export function challenges(s,now=Date.now()){
  const week=Math.max(0,Math.floor((now-345600000)/604800000));
  const staple={bakery:'bread',diner:'popcorn',depot:'wrapped_pallet'}[s.shopId];
  const signature=menu(s).at(-1);
  const list=[];
  const add=(id,title,seconds,needs,bonus=0)=>list.push({id,title,seconds,needs,bonus,week});
  if(s.shopId==='bakery'){
    if(s.paid>=12)add('birthday','Birthday party',120,{cake:2,bread:2});
    if(available(s,signature))add('morning','Morning commuters',90,{tea:2});
  }
  if(s.shopId==='diner'&&s.paid>=11)add('cinema','Cinema pickup',150,{meal:3},.1);
  if(s.shopId==='depot'&&s.paid>=12)add('convoy','Festival convoy',180,{express:2});
  if(s.stars){
    add('small','Neighbourhood catering',120,{[staple]:3},.1);
    const recent=s.club.report?.units?.[staple]??0;
    if(recent>=6||s.kitchen.challenge?.id==='large'||s.kitchen.medals.large)
      add('large','Town hall catering',120,{[staple]:6},.15);
  }
  for(const r of menu(s))if(s.kitchen.book[r.id]>=30)add(r.id,'Signature • '+r.name,120,{[r.id]:3});
  if(s.club.plaques){
    const r=week%2?signature:menu(s)[0];
    if(available(s,r))add('weekly','Weekly showcase • '+r.name,180,{[r.id]:2});
  }
  return list;
}
export function take(s,id,practice,now=Date.now()){
  const k=s.kitchen,c=s.club;
  if(c.vip||k.challenge||c.party||c.contract||c.offer||c.spill||s.rushUntil>s.elapsed||s.firstShift==='active')return false;
  const ticket=challenges(s,now).find(t=>t.id===id);
  if(!ticket||(!practice&&id==='weekly'&&ticket.week<=k.week))return false;
  k.challenge={...ticket,done:{},practice,spent:0};
  return true;
}
function advance(s,units){
  const k=s.kitchen,t=k.challenge;
  if(!t)return;
  let base=0;
  for(const [item,n] of Object.entries(t.needs)){
    t.done[item]=Math.min(n,(t.done[item]||0)+(units[item]||0));
    base+=n*(shopFor(s).prices[item]||0);
  }
  if(!Object.entries(t.needs).every(([key,n])=>t.done[key]>=n))return;
  k.challenge=null;
  if(t.practice){k.notice='Practice complete';return;}
  const amount=Math.round(base*t.bonus);
  s.wallet+=amount;s.revenue+=amount;
  if(amount)s.sales.push({at:s.elapsed,price:amount});
  k.medals[t.id]=true;
  k.best[t.id]=Math.min(k.best[t.id]||Infinity,Math.max(1,t.spent));
  if(t.id==='weekly')k.week=Math.max(k.week,t.week);
  k.notice=t.title+' • badge earned'+(amount?' +$'+amount:'');
}

export function problem(s){
  const shelves=Object.values(s.stations).filter(t=>(t.pad??0)<=s.paid);
  const full=shelves.find(t=>t.recipe&&t.ready.length>=(t.id==='oven'&&s.club.oven==='buffer'?12:8));
  if(full)return {id:full.id,name:'▣ Rack full',tip:'Carry ready goods to the next station.'};
  const queue=s.shoppers.find(p=>p.phase==='checkout'&&s.elapsed-p.since>4);
  if(queue)return {id:null,name:'↗ Long queue',tip:'Prioritise quick sales or build another register when available.'};
  const empty=shelves.find(t=>t.sells&&!t.stock&&s.shoppers.some(p=>p.browse===t.id));
  if(empty)return {id:empty.id,name:'○ Out of '+label(empty.sells),tip:'Bring '+label(empty.sells)+' or redirect a runner.'};
  const idle=shelves.find(t=>t.recipe&&!t.baking&&!t.ready.length&&!Object.values(t.inputs).some(Boolean));
  return idle?{id:idle.id,name:'○ No inputs',tip:'Use Equipment to find an ingredient source.'}:null;
}
export function kitchenStep(s){
  const k=s.kitchen,j=k.job;
  k.clock++;
  if(k.pendingCash&&s.club.minute){s.club.minute.cash+=k.pendingCash;k.pendingCash=0;}
  if(k.scene)k.scene--;
  if(k.arrival&&!--k.arrival&&j&&!j.delegate&&!j.left)s.events.push({kind:'ticket_ready',item:j.id});
  if(j&&j.left>0&&!--j.left&&!k.arrival&&!j.delegate)s.events.push({kind:'ticket_ready',item:j.id});
  if(j?.delegate&&!j.left&&!k.arrival){
    resolveJob(s,j.serial,'serve');
    s.events.push({kind:'ticket_paid',item:j.id});
  }
  for(const e of s.events){
    if(e.kind==='helper_hired')continue;
    if(e.exclusive||!['register_bell','drive_thru_chime','truck_dispatch'].includes(e.kind))continue;
    const sale={[e.item??'wrapped_pallet']:e.units??e.load};
    if(e.extra)sale[e.extra.item]=(sale[e.extra.item]||0)+1;
    advance(s,sale);
  }
  const t=k.challenge;
  if(t&&++t.spent>=t.seconds*30&&!t.practice){
    k.notice='Time’s up • keep your sales and try practice';
    k.challenge=null;
  }
  if(k.clock%30===0){
    restock(s);
    if(s.paid>=4){
      const warning=problem(s);
      k.warning=warning?.name===k.previous?warning:null;
      k.previous=warning?.name;
    }
  }
}

export function restoreKitchen(s,raw){
  const k=s.kitchen=newKitchen();
  if(raw?.schema!==1)return;
  k.signature=raw.signature===true;
  k.pendingCash=Number.isSafeInteger(raw.pendingCash)&&raw.pendingCash>0?raw.pendingCash:0;
  k.last=menu(s).find(r=>r.id===raw.last)?.id??null;
  const count=(value,cap=999999)=>Number.isSafeInteger(value)?Math.min(cap,Math.max(0,value)):0;
  const menuItems=menu(s);
  k.expanded=raw.expanded===true&&s.paid>=venues[s.shopId][1];
  k.research=raw.research===true;
  k.bar=s.shopId==='bakery'&&s.paid>=16?count(raw.bar,2):0;
  k.cups=count(raw.cups,cups(s));k.serial=count(raw.serial,Number.MAX_SAFE_INTEGER);
  k.quiet=raw.quiet===true;k.alerts=raw.alerts!==false;k.photos=count(raw.photos);
  k.arrival=count(raw.arrival,720);k.week=count(raw.week);k.turn=count(raw.turn);
  for(const r of menuItems){
    if(count(raw.book?.[r.id]))k.book[r.id]=count(raw.book[r.id]);
    if(Array.isArray(raw.pins)&&raw.pins.includes(r.id)&&k.pins.length<(k.research&&s.shopId==='bakery'?2:1))k.pins.push(r.id);
  }
  for(const item of Object.keys(shopFor(s).prices))if(raw.returns?.[item])k.returns[item]=count(raw.returns[item],20);
  const r=menuItems.find(r=>r.id===raw.job?.id);
  if(r&&!s.finish&&s.paid>=r.pad&&raw.job.serial===k.serial&&k.serial>0){
    k.job={id:r.id,serial:k.serial,left:count(raw.job.left,30*r.seconds),
      helped:raw.job.helped===true,delegate:raw.job.delegate===true};
    if(r.id==='tea')k.cups=Math.min(k.cups,cups(s)-1);
  }
  k.jobs.cashier=count(raw.jobs?.cashier);
  if(k.jobs.cashier>=10&&raw.traits?.cashier==='till')k.traits.cashier='till';
  for(const h of shopFor(s).helpers){
    k.jobs[h.id]=count(raw.jobs?.[h.id]);
    if(['walk','transfer'].includes(raw.traits?.[h.id]))k.traits[h.id]=raw.traits[h.id];
  }
  for(const id of ['daily','special','lane']){
    if((Object.hasOwn(goods,raw.presets?.[id])||['inbound','dispatch'].includes(raw.presets?.[id])))k.presets[id]=raw.presets[id];
    if(raw.mode===id)k.mode=id;
  }
  k.nook=raw.nook===true&&trained(s);
  k.cooldown=count(raw.cooldown,9000);
  k.refreshed=Math.min(k.cooldown,count(raw.refreshed,1800));
  if(s.helpers.some(h=>h.id===raw.cover&&k.jobs[h.id]>=30))k.cover=raw.cover;
  k.statue=raw.statue===true&&s.stars>=3;
  const valid=['morning','birthday','cinema','convoy','small','large','weekly',...menuItems.map(r=>r.id)];
  for(const id of valid)if(raw.medals?.[id]){
    k.medals[id]=true;k.best[id]=count(raw.best?.[id]);
  }
  const t=raw.challenge;
  if(t&&valid.includes(t.id)){
    // Rebuild requirements and payouts from the catalogue, including a parked week's rule.
    k.challenge={id:t.id};
    const def=challenges(s,count(t.week)*604800000+345600000).find(c=>c.id===t.id);
    k.challenge=null;
    if(def){
      const done={};
      for(const [key,n] of Object.entries(def.needs))done[key]=count(t.done?.[key],n);
      k.challenge={...def,done,spent:count(t.spent),practice:t.practice===true};
    }
  }
}
