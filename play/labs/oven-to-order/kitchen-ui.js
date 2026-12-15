import {mobileCount,duty,workerStatus,canRest} from './shift-tools.js';
import {shopFor} from './data/shops.js';
import {focusOptions,setFocus} from './service.js';
import {menu,venues,quote,available,stock,usesLast,canMake,startJob,resolveJob,sellCup,cups,
  buyLocal,roster,trained,manager,problem,challenges,take,label} from './kitchen.js';

const pages=['desk','tickets','roster','commissions','projects','flow'];
const role=(s,h)=>s.shopId==='depot'?'dispatcher':h.role==='stock'?'runner':s.shopId==='bakery'?'chef':'cook';
const medalNames={birthday:'Birthday party',morning:'Morning commuters',cinema:'Cinema pickup',
  convoy:'Festival convoy',small:'Neighbourhood catering',large:'Town hall catering',weekly:'Weekly showcase'};
export function kitchenPanel(name,ctx,{heading,row,button,paragraph,price}){
  if(!pages.includes(name))return false;
  const {state:s,open,close,commit,progress,shopAccess}=ctx;
  const k=s.kitchen,shop=shopFor(s),cards=menu(s),j=k.job;
  const [area,pad,cost,benefit,project,perk]=venues[s.shopId];
  const title=id=>cards.find(r=>r.id===id)?.name??label(id);
  const go=(text,key)=>button(text,()=>open(key),true);
  function action(text,fn,end=false,disabled=false){
    const b=button(text,()=>{
      if(b.isConnected===false||b.disabled)return;
      const ok=fn();
      if(ok!==false)commit();
      if(end&&ok!==false){ctx.chime(end);close();}
      else open(name);
    },!end);
    b.disabled=disabled;
    return b;
  }
  const purchase=(text,id,value,level)=>action(text+' · '+price(value)+(s.wallet>=value?
    ' · '+price(s.wallet-value)+' left':' · '+price(value-s.wallet)+' short'),()=>buyLocal(s,id,level),'build',s.wallet<value);
  const requirements=t=>Object.entries(t.needs).map(([key,n])=>title(key)+' '+(t.done?.[key]||0)+'/'+n).join(' · ');
  const status=t=>t.practice?'Practice':Math.ceil(t.seconds-t.spent/30)+'s left';
  if(name==='desk'){
    heading('Shift desk');
    paragraph(shop.title+'  •  '+price(s.wallet),'lead');
    if(k.notice)row(k.notice,'See your local badges in Commissions.','art/critic');
    go('Daily order','daily');
    if(k.challenge)row(k.challenge.title,requirements(k.challenge)+' · '+status(k.challenge));
    if(k.warning&&k.alerts)row(k.warning.name,k.warning.tip);
    button(j?title(j.id)+(j.left?' · '+Math.ceil(j.left/30)+'s':' · Serve now'):'Menu & signature orders',()=>open('tickets'));
    for(const id of k.pins)row(title(id),stockLine(cards.find(r=>r.id===id)),'art/'+id);
    const repeat=cards.find(r=>r.id===k.last&&available(s,r));
    if(repeat&&!j&&!s.finish){
      const serial=k.serial,ok=canMake(s,repeat),last=ok&&usesLast(s,repeat);
      paragraph(stockLine(repeat)+(last?' · Review the last unit before using it.':ok?'':' · Restock to repeat.'));
      if(last)go('Review '+repeat.name,'tickets');
      else action('Prepare again · '+repeat.name,()=>startJob(s,repeat.id,serial),'work',!ok);
    }
    go('Commissions & badges','commissions');
    go('Floor check','flow');
    go('Roster & training','roster');
    go('Projects & journal','projects');
    go('Shift report','report');
  }
  function stockLine(r){
    return Object.entries(r.needs).map(([key,n])=>label(key)+' '+stock(s,key)+'/'+n).join(' · ')||'Beans and milk included';
  }
  if(name==='tickets'){
    heading(shop.dispatch?'Dispatch tickets':'Signature orders');
    if(k.arrival)paragraph('Next '+(shop.dispatch?'truck':'guest')+' in '+Math.ceil(k.arrival/30)+'s • prepare ahead while they travel.');
    if(j){
      const r=cards.find(r=>r.id===j.id),serial=j.serial;
      row(r.name+' · '+price(quote(s,r)),j.left?'Ready in '+Math.ceil(j.left/30)+'s of play':k.arrival?'Prepared • waiting for pickup':'Ready for handoff','art/'+j.id);
      if(j.left||k.arrival)button('Resume work',close);
      if(j.left){
        if(!j.helped)action('Help finish · save 1s',()=>resolveJob(s,serial,'help'),'work');
      }else{
        action((shop.dispatch?'Dispatch':'Serve')+' · '+price(quote(s,r)),()=>resolveJob(s,serial,'serve'),'sell',!!k.arrival);
        if(j.id==='latte')action('Hold for tea · '+k.cups+'/'+cups(s),()=>resolveJob(s,serial,'hold'),false,k.cups>=cups(s));
      }
      action('Cancel and return goods',()=>resolveJob(s,serial,'cancel'));
    }else if(s.finish){
      paragraph('Finish the current flavour order first.');
      go('Flavour bar','flavours');
    }else{
      paragraph('Use tray or display stock. Resume your shift to finish prep.','lead');
      if(k.cups)action('Sell a held latte · '+k.cups+'/'+cups(s),()=>sellCup(s),'sell',!!k.arrival);
      for(const [item,n] of Object.entries(k.returns))if(n)paragraph('Held for collection · '+label(item)+' ×'+n+'. Used first or restocked when space opens.');
      const serial=k.serial;
      for(const r of cards){
        const n=k.book[r.id]||0,rank=n>=30?'Signature':n>=10?'Garnished':n?'Discovered':'New';
        if(!available(s,r)){
          row(r.name,s.paid<r.pad?'Build '+r.pad:'First sell a latte and a croissant separately.');
          continue;
        }
        const ok=canMake(s,r),last=ok&&usesLast(s,r);
        row(r.name+' · '+price(quote(s,r)),r.finish+' · '+r.seconds+'s • '+rank+' · '+n+' sold','art/'+r.id).classList.add('recipe-ticket');
        paragraph(stockLine(r)+(r.id==='tea'&&!k.cups?' • brew and hold a latte first':''));
        if(r.id==='latte')paragraph('Sell one cup, then brew and hold another for tea.');
        const start=allow=>action(allow?'Use last stock · Confirm':'Prepare '+r.name,
          ()=>startJob(s,r.id,serial,allow),'work',!ok);
        if(last){
          const confirm=start(true);
          confirm.hidden=true;
          const warn=button('Review last unit',()=>{warn.hidden=true;confirm.hidden=false;},true);
        }else start(false);
        if(trained(s)&&ok&&!last)action('Assign crew · auto-serve',()=>startJob(s,r.id,serial,false,true),'work');
        action(k.pins.includes(r.id)?'Unpin':'Pin to desk',()=>{
          k.pins=k.pins.includes(r.id)?k.pins.filter(x=>x!==r.id):[r.id,...k.pins].slice(0,k.research&&shop.id==='bakery'?2:1);
        });
      }
    }
  }
  if(name==='flow'){
    heading('Floor check');
    const issue=problem(s);
    if(s.player.count){
      const held=[s.player.item,s.player.pouch?.item].filter(Boolean);
      const alternate=Object.values(s.stations).filter(t=>(t.pad??0)<=s.paid&&t.sells&&held.includes(t.sells)&&t.stock<t.capacity);
      button('Keep tray · return to shift',close,true);
      for(const t of alternate)button('Locate '+(t.label||ctx.stationNames[t.id]||t.id)+' · '+t.stock+'/'+t.capacity,()=>ctx.locate(t.id),true);
    }
    row(issue?.name||'Flow looks good',issue?.tip||'Check the minute report before you spend.');
    if(issue?.id)button('Show me',()=>ctx.locate(issue.id));
    const keys=focusOptions(s);
    for(const key of keys)action('Assign 3 trips · '+label(key),()=>setFocus(s,key),'work');
    go('Inspect & upgrade','equipment');
    go('Compare minutes','report');
    action('Floor hints · '+(k.alerts?'On':'Off'),()=>{k.alerts=!k.alerts;});
    action('Customer chat · '+(k.quiet?'Off':'On'),()=>{k.quiet=!k.quiet;});
  }
  if(name==='roster'){
    heading('Roster & training');
    paragraph('Mobile crew · '+mobileCount(s)+' / '+shop.helpers.length+' hired','lead');
    if(s.paid>=shop.upgradePad)go('Crew upgrades','upgrade');
    const next=shop.helpers.find(h=>h.pad>s.paid);
    if(next){
      const ready=next.pad===s.paid+1;
      row(shop.pads[next.pad-1].title,'Build '+next.pad+' · '+price(shop.pads[next.pad-1].cost-(ready?s.padSpend:0)),'art/'+role(s,next));
      if(ready&&s.helpers.length)for(const trait of ['walk','transfer']){
        action((k.traits[next.id]===trait?'✓ ':'')+(trait==='walk'?'Swift runner':'Quick hands'),()=>{k.traits[next.id]=k.traits[next.id]===trait?null:trait;});
      }
      paragraph(s.junior?'Promotion · Supply ingredients and move batches between machines.':duty(s,next));
      if(ready){
        const due=shop.pads[next.pad-1].cost-s.padSpend;
        paragraph('Stand on the pad to spend shop cash.'+(due>s.wallet?' Need '+price(Math.ceil(due-s.wallet-1e-6))+' more.':''));
        button('Locate hire pad',()=>ctx.mark(shop.pads[next.pad-1],'Hire here'));
      }
    }
    if(s.paid>=shop.cashierPad){
      row(shop.dispatch?'Dispatch clerk':'Cashier','Payments banked on sale','art/cashier');
      button('Locate '+(shop.dispatch?'clerk':'cashier'),()=>ctx.mark(shop.register,'Payments here'),true);
      if(!shop.dispatch){
        const xp=k.jobs.cashier||0;
        action((k.traits.cashier?'✓ ':'')+'Express checkout +10% · '+xp+' sales',()=>{k.traits.cashier=k.traits.cashier?null:'till';},false,xp<10);
      }
      go('Hire & crew priorities','crew');
    }
    if(s.shopId==='bakery'&&s.paid>=16)row('Mo · Barista','Brew cups from Signature orders.','art/barista');
    for(const [i,h] of s.helpers.entries()){
      const jobs=k.jobs[h.id]||0,trait=k.traits[h.id],task=h.job;
      const target=task&&s.stations[task.picking?task.source:task.target];
      const junior=s.junior&&h.id==='stocker';
      const title=junior?'Bread runner':shop.pads[shop.helpers.find(r=>r.id===h.id).pad-1].title.replace(/^Hire /,'');
      row(roster[i]+' · '+title,jobs+' jobs • '+(target?
        (task.picking?'Collect ':'Deliver ')+label(task.item)+' · '+(target.label||ctx.stationNames[target.id]||target.id):
        workerStatus(s,h,ctx.stationNames))+(trait?' • '+(trait==='walk'?'Swift runner':'Quick hands'):''),'art/'+role(s,h));
      paragraph(duty(s,h)+(junior?' $20 credited toward stocker at build 7.':' · Up to '+(4+s.upgrades.helperCapacity)+' per trip'));
      button('Locate '+roster[i],()=>ctx.mark(h,roster[i]+' · '+title),true);
      if(jobs>=30&&!junior){
        paragraph('★ Specialist · Cover one unclaimed delivery after six idle seconds. Only one specialist covers at a time.');
        action(k.cover===h.id?'Stop covering':'Cover other roles',()=>{k.cover=k.cover===h.id?null:h.id;delete s.pendingCover;});
      }
      if(jobs>=10)for(const [id,text] of [['walk','Walking +10%'],['transfer','Transfers +10%']])
        action((trait===id?'✓ ':'')+text,()=>{k.traits[h.id]=trait===id?null:id;});
      else paragraph('Train by completing '+(10-jobs)+' more deliveries.');
    }
    if(trained(s))action(k.nook?'Pack away staff nook':'Celebrate 10 jobs · place staff nook',()=>{k.nook=!k.nook;});
    if(k.nook){
      paragraph(k.refreshed?'Refreshed · '+Math.ceil(k.refreshed/30)+'s':k.cooldown?'Next break in '+Math.ceil(k.cooldown/30)+'s':'Empty your tray outside rushes and orders. Rest for 3 seconds for +10% walking speed for one minute. Move to cancel.');
      button('Rest at staff nook',ctx.rest,true).disabled=!canRest(s);
    }
    if(manager(s)){
      paragraph('Manager • save a priority for alternate trips. Direct assignments come first.','lead');
      const keys=focusOptions(s);
      for(const [key,text] of [['daily','Staples'],['special','Contracts'],...(k.research&&shop.id==='diner'?[['lane','Pickup']]:[])]){
        const value=k.presets[key];
        action(text+' · '+(value?label(value):'Choose product')+' ↻',()=>{
          k.presets[key]=keys[(keys.indexOf(value)+1)%keys.length];
        },false,!keys.length);
        if(value)action(k.mode===key?'✓ Active · return to Auto':'Use '+text,()=>{k.mode=k.mode===key?null:key;});
      }
    }else paragraph('Earn one shop star and train a helper to unlock manager priorities.');
  }

  if(name==='commissions'){
    heading('Commissions');
    if(k.notice)paragraph(k.notice,'lead');
    if(k.challenge){
      const t=k.challenge;
      row(t.title+' · '+status(t),requirements(t));
      paragraph('Finish sales on the floor. Your timer pauses in menus and while away.');
      button('Resume shift',close);
      action('End challenge · keep sales',()=>{k.challenge=null;});
    }else{
      const list=challenges(s);
      if(s.club.plaques)paragraph('This week’s showcase can be practised after claiming its badge.');
      if(!list.length)paragraph('First invitation at build '+({bakery:12,diner:11,depot:12}[shop.id])+'.');
      const busy=s.club.party||s.club.contract||s.club.offer||s.club.spill||s.rushUntil>s.elapsed;
      if(busy)paragraph('Finish your current shift event or review the pending offer first.');
      for(const t of list){
        const earned=t.id==='weekly'&&t.week<=k.week;
        row(t.title,requirements(t)+' • '+t.seconds+'s · '+(t.bonus?'+'+Math.round(100*t.bonus)+'% base tip':'Collect a badge'));
        paragraph(Object.entries(t.needs).map(([item,n])=>{
          const recipe=cards.find(r=>r.id===item);
          return recipe?stockLine(recipe):label(item)+' · '+stock(s,item)+' ready, '+Math.max(0,n-stock(s,item))+' short';
        }).join(' • '));
        action(earned?'Collected this week':'Accept '+t.title,()=>take(s,t.id,false),'work',!!busy||earned);
        action('Untimed practice',()=>take(s,t.id,true),'work',!!busy);
      }
    }
    for(const id of Object.keys(k.medals))row('★ '+(medalNames[id]||title(id)),'Best • '+(k.best[id]/30).toFixed(1)+'s');
    if(['bakery','diner','depot'].every(id=>shopAccess(id)&&progress(id)?.kitchen?.medals?.small))
      row('Greetings from the tour','Three neighbourhood orders • postcard earned','art/postcard');
    go('Signature orders','tickets');
    if(shop.helpers.some(h=>h.pad<=s.paid))go('Shift events','events');
  }
  if(name==='projects'){
    heading('Projects & journal');
    row(area,benefit+' • '+(k.expanded?'Open':s.paid>=pad?'Available':'Build '+pad));
    if(!k.expanded&&s.paid>=pad){
      button('Preview '+area,ctx.previewArea,true);
      purchase('Open '+area,'expanded',cost);
    }
    if(shop.id==='bakery'&&s.paid>=16){
      row('Espresso bar · '+k.cups+'/'+cups(s),'Tier '+k.bar+' of 2','art/latte');
      if(k.bar<2)purchase(k.bar?'Brew 10% faster':'Add cup slot','bar',[650,1200][k.bar],k.bar);
    }
    if(s.stars>=3)action(k.statue?'Store golden trophy':'Celebrate three stars · display golden trophy',()=>{k.statue=!k.statue;});
    row(project,perk+' • '+(k.research?'Complete':'Three stars'));
    if(!k.research&&s.stars>=3)purchase('Research','research',shop.bonusTarget*5);
    if(k.research&&shop.dispatch)for(const r of cards)row(r.name,price(quote(s,r))+' • '+price(quote(s,r)/r.needs.wrapped_pallet)+' per pallet');
    if(shop.helpers.some(h=>h.pad<=s.paid))go('Shop decorations','decorate');
    paragraph('Discover with one sale. Earn a garnish at 10 and signature work at 30.','lead');
    for(const r of cards){
      const n=k.book[r.id]||0;
      row(r.name,n>=30?'★ Signature':n>=10?n+'/30 • Garnished':n+'/10 • '+(n?'Discovered':'Build '+r.pad),n?'art/'+r.id:null);
    }
    const count=['bakery','diner'].filter(id=>shopAccess(id)).reduce((n,id)=>n+Object.keys(progress(id)?.kitchen?.book||{}).length,0);
    row(count>=3?'Menu maker':'Discover three dishes',count+' discoveries • '+k.photos+' guest photos','art/chef');
    if(shopAccess('diner')&&count>=6)action(k.signature?'Take down signature sign':'Hang signature sign',()=>{k.signature=!k.signature;});
    if(shopAccess('diner'))paragraph(count>=8?'Chef whites earned':count>=6?'Signature sign earned • 8 for chef whites':'Six discoveries unlock a signature sign.');
    if(shop.id==='bakery'&&Object.keys(k.book).length>=5)paragraph('Café apron earned.');
    go('Wardrobe','wardrobe');
  }
  go(name==='desk'?'Back to pause':'Back to desk',name==='desk'?'pause':'desk');
  return true;
}
