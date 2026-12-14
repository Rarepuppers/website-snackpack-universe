import {campaign,campaignCost,deliveryOptions,deliver,styles,equip,carrier,buildStage,projectName,projectCost,festivalItem,sponsor,sponsorship} from './workshop.js';
import {accept,advice,invite,offerText,partyMenu,shiftLabel,timedFocus} from './shift.js';
import {focusOptions,current} from './service.js';
import {goods,shopFor} from './data/shops.js';

export function buildShortfall(state) {
  const pad=shopFor(state).pads[state.paid];
  return pad ? Math.max(0,Math.ceil(pad.cost-state.padSpend-state.wallet-1e-6)) : 0;
}

function breakdown(c,paragraph,price){
  const m=c.report,p=c.previous;
  if(!m)return;
  const signed=n=>(n<0?'−':'+')+price(Math.round(Math.abs(n)));
  if(p&&p.rush===m.rush&&!!p.boosted===!!m.boosted)paragraph('Sales change '+signed(m.cash-p.cash)+' from previous minute.');
  else if(p)paragraph('Rush or boost changed. Compare again under similar conditions.');
  if(Number.isFinite(m.net)){
    const costs=Object.entries(m.spending??{}).map(([k,n])=>k+' '+price(Math.round(n)));
    paragraph('Wallet change '+signed(m.net)+' · '+(costs.join(' · ')||'No spending'));
  }
  const missed=Object.entries(m.missed??{}).map(([k,n])=>(goods[k]||k)+' ×'+n);
  if(missed.length)paragraph('Missed demand · '+missed.join(', '));
}

export function clubPanel(name,ctx,ui) {
  const {state:s,open,progress,shopAccess,commit,preview}=ctx;
  const {heading,row,button,paragraph,price}=ui;
  const shop=shopFor(s),c=s.club,pad=shop.pads[s.paid];
  const act=(label,fn,to=name,disabled=false)=>button(label,()=>{
    fn();commit();open(to);
  },true).disabled=disabled;
  const plans=styles(s);
  if(name==='snapshot'){
    heading('Shop snapshot');
    paragraph(shop.title+' · '+s.paid+'/'+shop.pads.length+' built · '+s.stars+'/3 stars','lead');
    const m=c.report??c.minute;
    const lost=m?.lost??0;
    const sales=(m?.cash??0)+(c.report?0:s.kitchen.pendingCash??0);
    row(c.report?'Last full minute':'Opening minute · '+(m?.seconds??0)+'s',
      price(sales)+' in sales · '+lost+' missed'+(m?.rush?' · Rush':''),'art/'+(shop.dispatch?'dispatcher':'cashier'));
    row('Cash · '+price(s.wallet),s.helpers.length+' mobile helpers · '+price(c.best)+' best minute','art/runner');
    breakdown(c,paragraph,price);
    if(pad){
      const cost=Math.ceil(pad.cost-s.padSpend-1e-6),left=buildShortfall(s);
      row('Next · '+pad.title,price(cost)+' remaining · '+(left>0?price(left)+' short':'Ready to build'),'upgrade');
    }else row('Fully built','Try a commission or improve the equipment.','upgrade');
    if(s.paid>=carrier(s)){
      const pin=plans.find(v=>v.id===c.pin);
      if(pin)row('Saving for '+pin.name,price(Math.max(0,pin.cost-s.wallet))+' left to save','cash');
      if(m?.queue>5)paragraph('Review cashier training before attracting more customers.');
      else if(lost)paragraph('Restock missed items before spending on local flyers.');
      else if(!pad)button('Choose a renovation',()=>open('decorate'),true);
    }
    const issue=s.kitchen.warning;
    const role=shop.dispatch?'dispatcher':issue?.name.includes('queue')?'cashier':'runner';
    if(issue)row(role[0].toUpperCase()+role.slice(1)+' · '+issue.name,issue.tip,'art/'+role+'Talk');
    else {
      const tip=c.report?advice(s):s.paid<shop.cashierPad?
        (shop.dispatch?'Load the dock and collect the payment at dispatch.':'Collect the notes at the register until you hire a cashier.'):
        'Check the floor for bottlenecks. A full report arrives after one minute.';
      const owner=row(shop.owner||'Mabel Crumb',tip);
      owner.prepend(document.querySelector('#owner img').cloneNode());
    }
    if(s.firstShift!=='active'){
      button('Floor check',()=>open('flow'));
      button('Roster & training',()=>open('roster'),true);
      button('Recent events',()=>open('recent'),true);
      button('Shift report',()=>open('report'),true);
    }
    button('Back to shift',ctx.close,true);
  } else if(name==='deliveries') {
    heading('Supply van');
    paragraph('Pickup is always free. Ingredient crates go straight into a machine. Ready stock earns cash only when sold.');
    const ticket=c.delivery;
    if(ticket) {
      paragraph('Choose one free drop. Extra stock stays on the van.');
      for(const v of deliveryOptions(s)){
        const target=s.stations[v.id].label??ctx.stationNames[v.id];
        row(goods[v.item]+' · '+v.count+' of '+v.max+' fit',target+' · '+v.used+'/'+v.limit+(v.value?' · '+price(v.value)+' base sales value':''));
        act('Deliver '+v.count+' '+goods[v.item],()=>deliver(s,v.id,ticket),name,!v.count);
      }
    } else paragraph('Next van in about '+Math.ceil(Math.max(0,c.nextDrop-c.clock)/30)+'s of active play. Orders and rushes take priority.');
    if(c.lastDrop)paragraph('Last drop · '+c.lastDrop.count+' '+goods[c.lastDrop.item]);
  } else if(name==='decorate') {
    heading('Decorate');
    paragraph(price(s.wallet)+' available · Free swaps after purchase');
    if(s.paid>=12){
      const fee=campaignCost(s);
      row('Local flyers · '+price(fee),c.promotion?'Running · '+Math.ceil(c.promotion/30)+'s of active trade left':
        (shop.dispatch?'25% faster dispatch':'25% faster arrivals')+' for 90s. Pauses during boosts and rushes. Sales depend on stock.','cash');
      if(!c.promotion)act(s.boost||s.rushUntil>s.elapsed?'Wait for quiet trade':'Print flyers · '+price(fee)+' · '+price(Math.max(0,s.wallet-fee))+' left',()=>campaign(s),name,!!s.boost||s.rushUntil>s.elapsed||s.wallet<fee);
    }
    button('Photo view',()=>preview(null),true);
    const goal=plans.find(v=>v.id===c.pin);
    if(goal)paragraph('Saving for '+goal.name+' · '+price(Math.max(0,goal.cost-s.wallet))+' to go');
    if(s.stars===3) {
      const n=c.stage;
      row(projectName[s.shopId]+' · '+n+'/3',n<3?'Build a stand, canopy and bunting.':'Your venue is ready for the festival.','star_on');
      if(n<3) {
        const cost=projectCost(s);
        act('Build stage '+(n+1)+' · '+price(cost),()=>buildStage(s,n),name,s.wallet<cost);
      } else {
        const item=festivalItem[s.shopId],fee=sponsorship(s),count=c.plaques;
        const available=Object.values(s.stations).filter(t=>t.sells===item||t.dispatch).reduce((n,t)=>n+t.stock,0);
        paragraph('Donate 3 '+goods[item]+' from displays ('+available+' ready) and '+price(fee)+' for a festival plaque. Plaques · '+count);
        act('Sponsor · 3 '+goods[item]+' + '+price(fee),()=>sponsor(s,count),name,s.wallet<fee||available<3);
        const tour=['bakery','diner','depot'];
        if(tour.every(id=>shopAccess(id)&&progress(id)?.stars===3)){
          const finished=tour.filter(id=>progress(id)?.club?.plaques).length;
          paragraph(finished===3?'Festival tour complete · All three crews celebrated!':'Festival tour · Sponsor one order in each venue · '+finished+'/3');
        }
      }
    }
    for(const slot of new Set(plans.map(v=>v.slot))) {
      paragraph(slot.toUpperCase(),'counter-label');
      if(c.look[slot])act('Restore basic '+slot,()=>equip(s,null,slot));
      for(const v of plans.filter(v=>v.slot===slot)){
        const owned=c.owned.includes(v.id);
        const node=row(v.name,v.lock|| (c.look[slot]===v.id?'On display':owned?'Owned':price(v.cost)));
        if(!v.lock)button('View',()=>preview(v),true,node);
      }
    }
  } else if(name==='photo') {
    const v=ctx.choice;
    heading(v?.name??shop.title);
    if(v) {
      const cost=c.owned.includes(v.id)?0:v.cost;
      const left=Math.floor(s.wallet-cost);
      paragraph(price(s.wallet)+' · '+(left<0?price(-left)+' short':price(left)+' left')+
        (pad?' · Next build needs '+price(Math.max(0,Math.ceil(pad.cost-s.padSpend-left)))+' more':''));
      if(cost)act(c.pin===v.id?'Unpin goal':'Pin savings goal',()=>c.pin=c.pin===v.id?null:v.id,'decorate');
      act(cost?'Buy and equip · '+price(cost):'Equip free',()=>equip(s,v.id),'decorate',left<0);
    }
    button('Before / after',ctx.compare,true);
    button('Back to décor',()=>open('decorate'),true);
  } else if(name==='report') {
    heading('Shift report');
    const m=c.report;
    paragraph(advice(s));
    if(m) {
      const best=Object.entries(m.units).sort((a,b)=>b[1]-a[1])[0];
      for(const [title,r] of [['Last minute',m],['Previous minute',c.previous]]) if(r)
        row(title+(r.rush?' · Rush':''),price(r.cash)+' in sales · '+r.lost+' missed · '+r.travel+' crew walking seconds');
      breakdown(c,paragraph,price);
      paragraph('Best minute '+price(c.best)+(best?' · Leader '+goods[best[0]]+' ×'+best[1]:''));
    }
    if(c.fastest)paragraph('Fastest crew handoff · '+(c.fastest/30).toFixed(1)+'s');
    if(current(s))paragraph('Visitor · '+current(s).title);
    if(c.focus) act('Return to Auto · '+shiftLabel(s),()=>timedFocus(s,null));
    for(const key of focusOptions(s))act('Prioritize '+(goods[key]??key)+' · 60s',()=>timedFocus(s,key));
    button('Floor check',()=>open('flow'),true);
    button('Check stock',()=>open('equipment'),true);
    if(s.paid>=carrier(s))button('Decorate',()=>open('decorate'),true);
    for(const tip of c.tips)paragraph(tip);
  } else if(name==='events') {
    heading('Shift events');
    paragraph(shiftLabel(s)||'Keep serving while you wait for the next visit.');
    if(s.shopId!=='depot')row('Critic pick',s.shopId==='diner'?'Meals earn 50% extra from the critic.':'After the first cake sale, a critic pays 50% extra for one cake.','art/critic');
    if(c.party)paragraph('Shared ticket · '+partyMenu[s.shopId].map(i=>goods[i]).join(' + ')+' · 25% tip for all three');
    if(c.offer){
      const o=c.offer;
      paragraph(offerText(o));
      button('Accept order',()=>{
        if(!accept(s,o.id)){paragraph('Another task is active. Finish it first.');return;}
        commit();ctx.close();ctx.feedback('✓ Accepted · '+shiftLabel(s),true);
      });
      button('Decline order',()=>{
        if(c.offer!==o)return;
        c.offer=c.card=null;commit();ctx.close();ctx.feedback('Order declined · No penalty',false);
      },true);
    } else if(!c.contract && !c.party) {
      const wait=Math.max(0,Math.ceil((c.nextShow-c.clock)/30));
      if(s.stars>=2)act('Invite showcase'+(wait?' · '+wait+'s':''),()=>invite(s,'show'),name,!!wait);
      else paragraph('Reach two stars for a showcase invitation.');
    }
    if(c.contract)paragraph(offerText(c.contract)+' · Ordinary checkout sales only. Critic bonuses, group and counter orders are excluded.');
    paragraph('Groups served · '+c.parties+' · Order and group tips '+price(c.bonus));
    if(c.medals.length)paragraph('Badges · '+c.medals.join(' · '));
    if(s.shopId==='bakery')act('Flour spills · '+(c.mishaps?'On':'Off'),()=>{c.mishaps=!c.mishaps;c.spill=0;});
  } else return false;
  if(name!=='photo'&&name!=='snapshot')button('Back to pause',()=>open('pause'),true);
  return true;
}
