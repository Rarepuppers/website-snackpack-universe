import {atlas,counter,routeMap} from './circuit-ui.js';
import {queueInfo,recipeStep} from './floor.js';
import {capacity,trayCount,freeSpace} from './engine.js';
import {startCircuit,workerStatus} from './shift-tools.js';
import {venues,menu as kitchenMenu,stock as kitchenStock,available,quote} from './kitchen.js';
import {kitchenPanel} from './kitchen-ui.js';
import {buildShortfall,clubPanel} from './club-ui.js';
import {outputSlots,redirect} from './engine.js';
import { finishes, menuFor, basePrice, saleValue, carried, featured, visitors, inviteGuest } from './finishes.js';
import { singlePrice, juniorCost, training, assistStats, canAssist } from './engine.js';
import { counterPanel, illustration, proofText } from './counter.js';
import { current, focusOptions, offers, ready, requests } from './service.js';
import { approach, breadSteps, firstShiftSteps, goods, mabelRequest, shopFor, shops, shopOrder, upgrades } from './data/shops.js';
import { inputLimit, outputLimit, inputsFor, equipmentPrices, items, blocked, boostLabel, activeStation, crewUnlock, upgradeCost } from './engine.js';
import { outfits } from './data/rewards.js';
import { asset } from './resources.js';

export const price=value=>'$'+Math.floor(value+1e-6).toLocaleString('en-US');

export {buildShortfall};

export function productionLines(state) {
  const shop=shopFor(state);
  return Object.entries(shop.prices).map(([item,base])=>{
    const outlets=shop.stations.filter(s=>s.sells===item || (item==='wrapped_pallet' && s.dispatch));
    const unlock=Math.min(...outlets.map(s=>s.pad ?? 0));
    const active=outlets.filter(s=>(s.pad ?? 0)<=state.paid);
    const stock=active.reduce((n,s)=>n+state.stations[s.id].stock,0);
    const capacity=active.reduce((n,s)=>n+state.stations[s.id].capacity,0);
    return {item,base,unlock,stock,capacity,route:shop.guide[item]};
  });
}

export function showPanel(name,context) {
  const {state,settings,open,close,change,claim,upgrade,away,review,reset,reviewShops,native,fullGame,canEquip,shopAccess,store,promo,selectShop,progress,equip,previewShop,endPreview,previewing,practiceBread,requestAction}=context;
  const shop=shopFor(state);
  const panel=document.querySelector('#panel');
  const title=document.querySelector('#sheet-title');
  panel.replaceChildren();
  panel.dataset.page=name;
  function heading(text) { title.textContent=text; }
  function paragraph(text,css='') {
    const p=document.createElement('p'); p.textContent=text; p.className=css; panel.append(p); return p;
  }
  function button(label,action,secondary=false,target=panel) {
    const node=document.createElement('button'); node.type='button'; node.textContent=label;
    if (secondary) node.className='secondary'; node.onclick=action; target.append(node); return node;
  }
  function row(label,detail,icon) {
    const node=document.createElement('div'); node.className='panel-row';
    if (icon) {
      const image=new Image();
      image.alt='';
      image.onerror=()=>image.remove();
      image.src=icon.startsWith('art/') ? illustration(icon.slice(4)) : asset(icon.startsWith('webp/') ? icon : 'webp/ui/'+icon+'.webp');
      node.append(image);
    }
    const text=document.createElement('span'); text.className='row-copy';
    const strong=document.createElement('strong'); strong.textContent=label; text.append(strong);
    if (detail) { const small=document.createElement('small'); small.textContent=detail; text.append(small); }
    node.append(text); panel.append(node); return node;
  }
  if(native&&(name==='practice'||name.startsWith('tour-')))return counter(name,context,{heading,paragraph,row,button,panel});
  if(name==='book'){
    heading('Recipe Book');
    const c=state.club;
    if(state.finish||state.kitchen.job)button('Resume current order',()=>open(state.finish?'flavours':'tickets'));
    if(shop.id==='bakery')button('Bread lesson & first shift',()=>open('recipes'),true);
    paragraph('Floor recipes · Deliver to a display or dock for ordinary sales. Track one line from supplies to sale.','lead');
    for(const {item,base,unlock,stock,capacity,route} of productionLines(state)){
      const next=recipeStep(state,item,context.stationNames);
      const pinned=c.tracked===item;
      row((pinned?'★ ':'')+goods[item]+' · '+price(base)+' base',state.paid<unlock?'Sell from build '+unlock+' · '+route:
        stock+'/'+capacity+' stocked · '+route+(next?' Next · '+next[0]+' at '+next[1].split(' · ')[0]:''),'art/'+item);
      if(state.paid>=unlock)button(pinned?'Stop tracking':'Track '+goods[item],()=>context.track(pinned?null:item),true);
    }
    paragraph('Counter orders · Direct sales, separate from ordinary checkout tasks.','lead');
    const stamps=state.cards.length+state.club.stamps.length+state.service.claimed.length;
    row('Signature wall · '+stamps+' stamps',state.cards.length+' flavours · '+state.club.stamps.length+' VIPs · '+state.service.claimed.length+' visitors','star_on');
    const cards=[];
    const held=i=>[state.player,state.player.pouch].reduce((n,p)=>n+(p?.item===i?p.count:0),0);
    for(const r of finishes.filter(r=>r.shop===shop.id)){
      const have=held(r.base);
      cards.push([r.name+(state.cards.includes(r.id)?' ✓':''),r.pad,'Tray · '+goods[r.base]+' '+have+'/1 · '+r.seconds+'s · '+price(saleValue(state,r)),r.id,have?0:1,'flavours']);
    }
    for(const r of offers(state)){
      const needs=Object.entries(r.needs),bin=state.service.bins[r.id]||{};
      cards.push([r.title,r.pad,'Deposited · '+needs.map(([i,n])=>goods[i]+' '+(bin[i]||0)+'/'+n).join(', ')+' · '+price(r.value),r.id,
        needs.reduce((v,[i,n])=>v+Math.max(0,n-(bin[i]||0)-held(i)),0),'specials']);
    }
    for(const r of kitchenMenu(state)){
      const needs=Object.entries(r.needs);
      cards.push([r.name,r.pad,'Kitchen · '+(needs.map(([i,n])=>(goods[i]||i)+' '+kitchenStock(state,i)+'/'+n).join(', ')||r.finish)+' · '+r.seconds+'s · '+price(quote(state,r)),r.id,
        available(state,r)?needs.reduce((v,[i,n])=>v+Math.max(0,n-kitchenStock(state,i)),0):Infinity,'tickets']);
    }
    let filter='All';
    const tabs=document.createElement('div');tabs.className='dialog-actions';panel.append(tabs);
    const list=document.createElement('section');panel.append(list);
    function show(){
      list.replaceChildren();
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===filter));
      for(const [title,pad,info,icon,gap,page] of cards){
        const lock=state.firstShift==='active'?'Finish your first shift':state.paid<pad?'Build '+pad:gap===Infinity?'Sell a latte and a croissant':'';
        if(filter!=='All'&&(lock||gap!==(filter==='Ready now'?0:1)))continue;
        list.append(row(title,lock||info,'art/'+icon));
        if(!lock)button(page==='flavours'?'Flavour bar':page==='specials'?'Specials counter':'Kitchen tickets',()=>open(page),true,list);
      }
      if(!list.children.length)list.textContent='No matching recipes yet. Check All for ingredients.';
    }
    for(const f of ['All','Ready now','Missing one'])button(f,()=>{filter=f;show();},true,tabs);
    show();button('Back to pause',()=>open('pause'),true);
    return;
  }
  if(name==='bin'){
    heading('Clear tray');
    paragraph('Keep food for delivery or remove a stack permanently.');
    for(const slot of [state.player,state.player.pouch]){
      if(!slot?.count)continue;
      const {item,count}=slot;
      const label=count+' '+goods[item];
      const b=button('Discard '+label+'?',()=>{
        b.disabled=true;
        button('Confirm discard · '+label,()=>context.discard(item,count));
      },true);
    }
    button('Check destinations',()=>open('tray'),true);
    button('Keep tray',close);
    return;
  }
  if(name==='tray'){
    heading('Your tray');
    paragraph(trayCount(state.player)+' / '+capacity(state)+' carried · '+(capacity(state)-trayCount(state.player))+' free','lead');
    paragraph(state.shopId==='diner'&&state.paid>=3?'Two types share this space.':'One type at a time. Unload before switching.');
    for(const slot of [state.player,state.player.pouch]){
      if(!slot?.count)continue;
      const {item,count}=slot;
      row(goods[item]+' ×'+count,'Choose a destination','stack');
      const stations=Object.values(state.stations).filter(t=>activeStation(state,t));
      for(const t of stations.filter(t=>freeSpace(t,item)>0)){
        button((settings.tapToMove?'Walk to ':'Locate ')+(t.label||context.stationNames[t.id]||t.id)+' · room for '+freeSpace(t,item),()=>context.walk(t),true);
      }
      const raw=stations.some(t=>t.supply===item);
      if(raw||shop.stations.some(t=>t.sells===item)){
        const action=raw?'Return to supply':'Set aside for display';
        const b=button(action,()=>{
          b.disabled=true;
          paragraph((raw?'Return ':'Save ')+count+' '+goods[item]+'? '+(raw?'You can collect more for free.':'Available stock goes back on display.'));
          button('Confirm · '+count+' '+goods[item],()=>context.storeStack(item,count));
          button('Cancel',()=>open('tray'),true);
        },true);
      }else paragraph('Keep your batch. Follow the task to unload it.');
    }
    if(state.shopId==='bakery'&&state.paid>=2&&state.firstShift!=='active'){
      const plan=startCircuit(state,1);
      row('Two ovens','Flour → Mixer → Oven 1 → Oven 2','machine_speed');
      if(!settings.tapToMove)paragraph('Enable Tap station to move to use routes.');
      else if(!plan)paragraph(trayCount(state.player)?'Empty your tray to start.':'Wait for mixer and oven space.');
      else {
        paragraph('Up to '+plan.units+' per trip. Steering cancels. No purchases.');
        for(const n of [1,2])button(n===1?'Run once':'Repeat ×2',()=>context.circuit(n),n===2);
      }
    }
    button('Back to shift',close,true);
    return;
  }
  if(name==='recent'){
    heading('Recent events');
    for(const entry of context.recent)row(entry.text,Math.max(0,Math.floor((state.tick-entry.tick)/30))+'s ago');
    if(!context.recent.length)paragraph('Your next hire, purchase or delivery will appear here.');
    button('Back to snapshot',()=>open('snapshot'),true);
    return;
  }
  if(name==='area'){
    heading('Extension preview');
    button('Back to projects',()=>open('projects'));
    return;
  }
  if(kitchenPanel(name,context,{heading,row,paragraph,button,price}))return;
  if(clubPanel(name,context,{heading,row,paragraph,button,price}))return;
  if (name==='visitors' || name==='specials') {
    counterPanel(name,context,{heading,paragraph,button,row,price});
    if(name==='visitors' && state.club.offer)button('Pending order · '+state.club.offer.title,()=>open('events'),true);
  } else if (name==='pause') {
    heading(shop.title+' paused');
    button('Resume shift',close);
    if(state.paid>=2&&state.firstShift!=='active')button('Shift desk · Menu & projects',()=>open('desk'));
    button('Recipe Book',()=>open(shop.id==='bakery'&&state.paid<2?'recipes':'book'),true);
    button('Find me',context.findMe,true);
    if (state.toaster && state.paid>=2) button('Toaster',()=>open('toaster'),true);
    if (state.paid>=shop.cashierPad) button(state.toaster && !state.junior && state.paid<7 ? 'Crew · Hire junior' : 'Crew',()=>open('crew'),true);
    if (menuFor(state).length) button('Flavour bar',()=>open('flavours'),true);
    if (requests(state).length || offers(state).length) {
      button(ready(state) ? 'Visitors · Claim stamp' : 'Visitors',()=>open('visitors'),true);
      if (offers(state).length) button('Specials counter',()=>open('specials'),true);
    }
    if (shop.id==='bakery') {

      if (!current(state) && state.paid>=shop.cashierPad && state.firstShift!=='active') button('Mabel’s request',()=>open('request'),true);
    }
    if(state.paid>=crewUnlock(shop)){
      button(state.club.delivery?'Supply van · Free delivery':'Supply van',()=>open('deliveries'),true);
      button('Decorate',()=>open('decorate'),true);
      button('Shift events',()=>open('events'),true);
    }
    button('Shift report',()=>open('report'),true);
    button('Shift guide',()=>open('guide'),true);
    button('Shop map',()=>open('map'),true);
    button('Wardrobe',()=>open('wardrobe'),true);
    button('Settings',()=>open('settings'),true);
    if (!native && !globalThis.OVEN_PUBLIC) button('Run the 20-second performance check',()=>{
      const url=new URL(location.href); url.search='?perf=20&shop='+shop.id; location.href=url;
    },true);
    if (previewing) button('Return to saved shift',endPreview,true);
    else if (review || reviewShops) button('Open a new review shift',()=>open('reset'),true);
  } else if (name==='toaster') {
    heading('Toast basket');
    const {stock,queue,left}=state.toaster;
    row('Golden toast · '+price(singlePrice(state,'toast')),'One loaf · 2 seconds · Shoppers buy directly from the basket.','art/toast');
    row('Basket · '+stock+' / 4',queue ? 'Toasting · '+Math.ceil(left/30)+'s'+(queue===2 ? ' · 1 waiting' : '') : 'Toaster ready','art/bread');
    const loaves=state.player.item==='bread' ? state.player.count : 0;
    const reason=stock+queue>=4 ? 'Basket full' : queue>=2 ? 'Both slots busy' : !loaves ? 'Bring a loaf from an oven' : '';
    paragraph('Tray · '+loaves+' '+(loaves===1 ? 'loaf' : 'loaves'));
    button(reason || 'Toast one loaf · '+price(singlePrice(state,'bread'))+' → '+price(singlePrice(state,'toast')),context.bakeToast).disabled=!!reason;
    button('Back to shift',close,true);
  } else if (name==='crew') {
    heading('Your crew');
    if(state.helpers.length)button('Roster & training',()=>open('roster'));
    if(state.paid>=shop.cashierPad)row(shop.dispatch ? 'Dispatch clerk' : 'Cashier','Banks every payment automatically.','cash');
    if (state.toaster && state.paid>=3 && state.paid<7 && !state.junior) {
      row('Junior · Bread runner','Carries one loaf from an oven to the emptiest bread shelf while you play.','art/junior');
      const remaining=shop.pads[6].cost-(state.paid===6 ? state.padSpend : 0);
      if (remaining<=juniorCost) paragraph('Finish hiring the stocker on the floor for '+price(Math.ceil(remaining))+'.');
      else {
        paragraph('The $20 hire goes toward the stocker at build 7. Your junior keeps the job.');
        paragraph(price(state.wallet)+' available · '+(state.wallet>=juniorCost ? price(state.wallet-juniorCost)+' after hire' : price(Math.ceil(juniorCost-state.wallet))+' more needed'));
        button('Hire junior · $20',context.hire).disabled=state.wallet<juniorCost;
      }
    }
    if(state.paid>=crewUnlock(shop)){
      paragraph('Team training · Choose one. Free to switch.');
      for(const [id,label] of [['runner','Runner · 10% faster walking'],['baker','Baker · 10% faster oven transfers'],[null,'Standard crew']]){
        if(id==='baker' && shop.id!=='bakery')continue;
        button((state.club.staff===id?'✓ ':'')+label,()=>{state.club.staff=id;context.commit();open('crew');},true);
      }
    }
    for (const worker of state.helpers) {
      const rule=shop.helpers.find(r=>r.id===worker.id);
      if (!rule) continue;
      const job=worker.job;
      const work=workerStatus(state,worker,context.stationNames);
      row(state.junior ? 'Bread runner · One loaf per trip · $20 toward stocker' : shop.pads[rule.pad-1].title.replace(/^Hire /,''),work+' · Carrying '+worker.count,'helper');
      if(job?.picking && !worker.count && !worker.parked && !state.junior) {
        button(worker.original?'Undo route':'Try another destination',()=>{
          if(!redirect(state,worker,!!worker.original)){paragraph('No other open destination for '+goods[job.item]+'.');return;}
          context.commit();open('crew');
        },true);
      }
    }
    button('Back to shift',close,true);
  } else if (name==='guide') {
    heading('Shift guide');
    button('Shift report',()=>open('report'),true);
    if(state.paid>=crewUnlock(shop))button('Shift events',()=>open('events'),true);
    button('Equipment',()=>open('equipment'),true);
    button(boostLabel(state) || 'Daily order & boosts',()=>open('daily'),true);
    const pad=shop.pads[state.paid];
    if(state.club.tips.length)paragraph(state.club.tips.at(-1));
    paragraph(shop.title+' · '+state.paid+' / '+shop.pads.length+' built');
    if (pad) {
      const shortfall=buildShortfall(state);
      row('Next · '+pad.title,price(pad.cost)+' total · '+(shortfall>0 ? price(shortfall)+' to go' : 'Ready to build on the floor'),'upgrade');
      if(shortfall>0 && shop.id==='bakery')paragraph('About '+Math.ceil(shortfall/singlePrice(state,'bread'))+' more bread sales.');
      const hire=[shop.cashierPad,...shop.helpers.map(helper=>helper.pad)].find(n=>n>state.paid);
      if (hire) row(hire===state.paid+1 ? 'What changes' : 'Build '+hire+' · '+shop.pads[hire-1].title,
        hire===shop.cashierPad ? 'New payments go straight into Cash.' :
        hire===crewUnlock(shop) ? 'Your first mobile helper unlocks crew training.' : 'Another helper joins the floor.','helper');
    } else {
      const income=state.sales.reduce((sum,sale)=>sum+sale.price,0);
      const seconds=state.incomeTargetSince===null ? 0 : Math.floor(state.elapsed-state.incomeTargetSince);
      row(state.stars===3 ? 'Three stars earned' : 'Service star',proofText(state),'star_on');
      row('Income star · '+price(income)+' in the last minute',state.service.income || state.stars===3 ?
        'Income goal reached. '+(state.stars<2 ? 'Finish the service challenge for three stars.' : '') :
        'Hold '+price(shop.bonusTarget)+' per minute for 60 seconds. '+seconds+' / 60 s.','cash');
    }
    if(shop.id==='bakery' && state.paid>=3 && state.paid<6)row('Coming up · Pastry bench','Take butter and dough to the bench at build 5. Sell croissants at build 6.','art/croissant');
    if(shop.id==='diner' && state.paid>=3 && state.paid<5)row('Coming up · Burgers','Grill a patty and bring it with a bun to assembly. The burger counter opens at build 5.','art/burger');
    if (state.toaster && state.paid>=2) row('Toast · '+state.toaster.stock+' / 4','Bring bread to the toaster. Each slice sells for '+price(singlePrice(state,'toast'))+'.','art/toast');
    const missed=Object.entries(state.lost).sort((a,b)=>b[1]-a[1]);
    if (missed.length) row('Unserved shoppers · '+missed.reduce((n,[,count])=>n+count,0),'Most missed · '+goods[missed[0][0]]+' ×'+missed[0][1],'art/'+missed[0][0]);
    for (const {item,base,unlock,stock,capacity,route} of productionLines(state)) {
      const label=goods[item][0].toUpperCase()+goods[item].slice(1);
      const status=state.paid<unlock ? 'Sell at build '+unlock :
        stock+' / '+capacity+(shop.dispatch ? ' at docks' : ' stocked');
      row(label+' · '+status,'Base '+price(base)+' each. '+route,
        'art/'+item);
    }
    if (shop.dispatch) paragraph('Available freight · '+shop.stations.filter(s=>s.supply && (s.pad ?? 0)<=state.paid).map(s=>goods[s.supply]).join(', '));
    button('Back to pause',()=>open('pause'),true);
  } else if (name==='recipes' && shop.id==='bakery') {
    heading('Recipe Book');
    button('All recipes & flavours',()=>open('book'),true);
    const lesson=state.breadLesson;
    row('Bread',lesson ? lesson.length+' / '+breadSteps.length+' steps complete' : 'Recipe reference','bread');
    const list=document.createElement('ol');
    list.className='recipe-steps';
    for (const step of breadSteps) {
      const item=document.createElement('li');
      const label=document.createElement('strong');
      label.textContent=step.label;
      item.append(label);
      if (lesson) {
        const complete=lesson.includes(step.id);
        const status=document.createElement('span');
        status.className='recipe-status';
        status.textContent=complete ? '✓ Done' : '□ To do';
        item.append(status);
      }
      const detail=document.createElement('small');
      detail.textContent=step.id==='sale' && state.paid<shop.cashierPad
        ? step.detail+' Then collect the cash by the register.'
        : step.detail;
      item.append(detail);
      list.append(item);
    }
    panel.append(list);
    row('First shift',state.firstShift==='complete' ? 'Complete' : state.firstShift==='skipped' ? 'Tips' : 'In progress');
    const firstShift=document.createElement('ol');
    firstShift.className='first-shift-steps';
    for (const step of firstShiftSteps) {
      const item=document.createElement('li');
      const complete=step.id==='cash' ? state.firstShift==='complete' : lesson?.includes(step.id);
      const label=document.createElement('strong');
      label.textContent=step.label;
      const status=document.createElement('span');
      status.className='recipe-status';
      status.textContent=complete ? '✓ Done' : '□ To do';
      const detail=document.createElement('small');
      detail.textContent=step.detail;
      item.append(label,status,detail);
      firstShift.append(item);
    }
    panel.append(firstShift);
    row('Belgian-Waffle','“I count the scoops. Mabel checks the oven!”','webp/owners/belgian-waffle.webp');
    if (state.mabelOrder?.claimed) row('Mabel’s note','A fresh shelf brings the neighbours back. Keep the bread moving from the oven to the counter.','bread');
    if (!lesson) button('Practice Bread',practiceBread);
    button('Back to pause',()=>open('pause'),true);
  } else if (name==='request' && shop.id==='bakery') {
    heading('Mabel’s request');
    paragraph('Sell '+mabelRequest.count+' loaves during your shift.');
    const request=state.mabelOrder;
    if (request) row('Bread sold',request.sold+' / '+mabelRequest.count,'bread');
    row('Reward','A note from Mabel in the Recipe Book.','daily');
    if (!request) button('Accept request',requestAction);
    else if (!request.claimed) button('Claim recipe note',requestAction).disabled=request.sold<mabelRequest.count;
    else button('Open Recipe Book',()=>open('recipes'));
    button('Back to shift',close,true);
  } else if (name==='map') {
    heading(reviewShops || native ? 'Shop map' : 'Bakery Hills');
    if (previewing) {
      paragraph('Built-shop preview. Your saved shift is paused.');
      button('Return to saved shift',endPreview);
    }
    const fullMap=reviewShops || native;
    const map=new Image();
    map.className=fullMap ? 'map-art full-map-art' : 'map-art';
    map.alt=fullMap ? 'A delivery road connects the Bakery, Diner and Depot' : 'The road winds through the farms of Bakery Hills';
    map.src=asset(fullMap ? 'webp/art/shop_landmarks.webp' : 'webp/art/map.webp');
    panel.append(map);
    if(native){
      paragraph(fullGame?'Counter tour · Pick a stop':'Free Bakery · Try 🍕 for 5 min without saving');
      routeMap(context,panel);
    }
    if(native)paragraph(shopOrder.filter(id=>shopAccess(id)).length+' / '+shopOrder.length+' floor shops available · '+shopOrder.filter(id=>shopAccess(id)).reduce((n,id)=>n+(progress(id)?.stars||0),0)+' / 9 stars');
    if (fullMap && shopOrder.every(id=>shopAccess(id) && progress(id)?.paid>=shops[id].pads.length)) {
      const stars=shopOrder.reduce((n,id)=>n+progress(id).stars,0);
      const photo=row(stars===shopOrder.length*3 ? 'All-star crew' : 'All floors complete',stars+' / '+shopOrder.length*3+' stars · From Bakery Hills to Snack Haul Junction');
      photo.classList.add('stamp','crew-photo');
      if (stars===shopOrder.length*3) photo.classList.add('gold');
      const faces=document.createElement('div');
      for (const id of shopOrder) {
        const face=new Image();
        face.alt=shops[id].owner;
        face.src=asset('webp/owners/'+shops[id].portrait+'.webp');
        faces.append(face);
      }
      photo.prepend(faces);
    }
    for (const id of fullMap ? shopOrder : ['bakery']) {
      const venue=shops[id], saved=progress(id);
      const locked=native && !shopAccess(id);
      const access=native ? locked ? ' · Locked, Full Game required' : id==='bakery' ? ' · Free' : ' · Unlocked' : '';
      const built=(saved?.paid ?? 0)+' / '+venue.pads.length+' built'+(saved?.stars ? ' · '+'★'.repeat(saved.stars) : '');
      const shopRow=row(venue.title,venue.region+access+(locked ? '' : ' · '+built),'landmark_'+id);
      shopRow.classList.add('shop-row');
      if(!locked && saved?.paid>=venues[id][1]){
        const text=document.createElement('small');
        text.textContent=venues[id][0]+(saved.kitchen?.expanded?' • open':' • preview at the desk');
        shopRow.querySelector('.row-copy').append(text);
      }
      if (native) {
        const pin=new Image();
        pin.className='access-pin';
        pin.alt='';
        pin.src=asset(locked ? 'webp/ui/pin_locked.webp' : 'webp/ui/pin_open.webp');
        shopRow.append(pin);
      }
      const shiftLabel=id===shop.id && state.paid ? 'Return to '+venue.title : 'Open '+venue.title;
      if (reviewShops) {
        const actions=document.createElement('div');
        actions.className='shop-actions';
        panel.append(actions);
        if (!previewing) {
          const shift=button(id===shop.id && state.paid ? 'Return to shop' : 'Open shop',()=>selectShop(id),id!==shop.id,actions);
          shift.setAttribute('aria-label',shiftLabel);
        }
        const preview=button('Preview built shop',()=>previewShop(id),true,actions);
        preview.setAttribute('aria-label','Preview built '+venue.title);
      } else {
        button(locked ? 'Preview '+venue.title+' · Full Game' : native ? shiftLabel : state.paid ? 'Return to the Bakery' : shiftLabel,
          ()=>selectShop(id),id!==shop.id);
      }
    }
    if(native)atlas(context,{button,paragraph,row});
    button('Daily order',()=>open('daily'),true);
    button('Wardrobe',()=>open('wardrobe'),true);
    button('Settings',()=>open('settings'),true);
  } else if (name==='assist') {
    heading('Idle assistance');
    const stats=level=>{
      const {delay,speed,time}=assistStats(level);
      return delay+'s idle · '+speed+'% walking speed · '+time+'% transfer time';
    };
    paragraph('Your character helps with deliveries while the shop is open. Touch to take over. No building, spending or visitor credit.');
    paragraph('One trip every 16s after delivery · Up to '+(2+Math.floor(state.training/2))+' items per pickup.');
    row('Level '+state.training,stats(state.training),'hand_left');
    button(state.assistEnabled ? 'Turn assistance off' : 'Turn assistance on',()=>context.assist(false));
    const cost=training[state.training+1];
    const pad=shop.pads[state.paid];
    if (cost) {
      row('Next level',stats(state.training+1),'upgrade');
      paragraph(price(state.wallet)+' available'+(pad ? ' · '+pad.title+' needs '+price(Math.ceil(pad.cost-state.padSpend)) : ''));
      const level=state.training;
      button('Train · '+price(cost),()=>context.assist(true,level)).disabled=state.wallet<cost;
    } else paragraph('Fully trained');
    button('Back to upgrades',()=>open('upgrade'),true);
  } else if (name==='flavours') {
    heading('Flavour bar');
    if (state.kitchen.job) {
      paragraph('Finish or cancel your signature order before starting a flavour.');
      button('View order',()=>open('tickets'));
      return;
    }
    const job=state.finish;
    const guest=visitors[shop.id],special=featured(state);
    if(guest&&(special||state.club.vip)){
      row('★ '+guest.name+' · '+guest.role,guest.line+' · '+(state.club.vip?Math.ceil(state.club.visitLeft/30)+'s remaining':'90s · '+price(Math.round(1.5*saleValue(state,special)))+' total'),'art/'+guest.id);
      if(special)button('Invite VIP',()=>{if(inviteGuest(state))context.commit();open('flavours');});
    }
    if(state.club.stamps.length)paragraph('Guest stamp · '+guest?.name);
    else if(guest&&!special&&!state.club.vip)paragraph('VIP · '+guest.name+' visits after your first flavour sale when the requested dish is open and the floor is quiet.');

    const menu=menuFor(state);
    paragraph(job ? 'Mixing continues on the shop floor. Return here to serve.' : 'Use one item from your tray for one direct sale. Regular stock stays plain.');
    if(!job&&menu.some(r=>carried(state.player,r.base)&&!Object.values(state.stations).some(t=>t.sells===r.base&&t.stock)))paragraph('Empty display? Restock first if shoppers are waiting.');
    if(state.club.vip)menu.sort((a,b)=>Number(b.id===state.club.vip)-Number(a.id===state.club.vip));
    for (const r of menu) {
      if (job && r.id!==job.id) continue;
      const amount=saleValue(state,r);
      const detail=goods[r.base]+' + '+r.flavour+' · '+r.seconds+'s · '+price(Math.round(basePrice(state,r)))+' → '+price(amount);
      row((state.cards.includes(r.id)?'✓ ':'')+r.name,detail+' · +'+price(amount-Math.round(basePrice(state,r)))+' extra','art/'+r.id).classList.add('ticket');
      if (!job) {
        const has=carried(state.player,r.base);
        if(!has){
          const next=recipeStep(state,r.base,context.stationNames);
          if(next)button('Locate · '+next[0],()=>context.mark(approach(next[2]),next[0]),true);
        }
        button(has ? 'Add '+r.flavour.toLowerCase() : 'Bring '+goods[r.base],()=>context.finish('start',r.id)).disabled=!has;
      } else if (!job.left) {
        button('Serve · +'+price(amount),()=>context.finish('sell',r.id));
      } else {
        if (job.returning) paragraph('Make room on your tray. Your ingredient is safe here.');
        else paragraph('Mixing · '+Math.ceil(job.left/30)+'s left');
        button(job.returning ? 'Collect ingredient' : 'Cancel and return item',()=>context.finish('cancel',r.id),true);
      }
    }
    button('Back to shift',close,true);
    paragraph('Recipe cards · '+state.cards.length+' / '+finishes.filter(r=>r.shop===shop.id).length,'counter-label');
    for (const r of finishes.filter(r=>r.shop===shop.id)) {
      if (state.cards.includes(r.id)) row('✓ '+r.name,r.flavour,'art/'+r.id);
      else if (r.pad>state.paid) paragraph(r.name+' at build '+r.pad);
    }
    if (shop.id==='bakery') paragraph(state.cards.length>=3 ? 'Berry apron unlocked · Wear it in Wardrobe' : 'Collect three Bakery cards for a berry apron.');
  } else if (name==='upgrade') {
    heading('Upgrade desk');
    button(state.toaster && !state.junior && state.paid<7 ? 'Crew · Hire junior' : 'Crew',()=>open('crew'),true);
    if (canAssist(state)) button('Idle assistance · '+(state.assistEnabled ? 'On' : 'Off'),()=>open('assist'),true);
    else paragraph('Idle assistance opens with your first carrier at build '+crewUnlock(shop)+'.');
    if (shop.id==='bakery') button('Improve equipment',()=>open('equipment'),true);
    paragraph(price(state.wallet)+' available','lead');
    const options=focusOptions(state);
    if (options.length) {
      const focus=state.service.focus;
      const title=key=>({inbound:'Inbound',dispatch:'Dispatch'}[key] ?? goods[key]);
      paragraph(focus ? 'Priority · '+title(focus.key)+' · '+focus.left+' jobs left' : 'Crew priority','counter-label');
      paragraph('Favour a line for the next three matching jobs. Other work continues.');
      const group=document.createElement('div');
      group.className='priorities';
      panel.append(group);
      for (const key of [...options,null]) {
        const pick=button(key ? title(key) : 'Auto',()=>context.act('focus',key),true,group);
        pick.setAttribute('aria-pressed',String((focus?.key ?? null)===key));
      }
    }
    for (const [id,entry] of Object.entries(upgrades)) {
      if (id==='magnet' && state.paid>=shop.cashierPad) continue;
      const level=state.upgrades[id];
      const next=Math.min(level+1,entry.max);
      const detail=id==='helperSpeed' ? (100+16*level)+'% walking speed'+(next>level ? ' → '+(100+16*next)+'%' : '') :
        id==='helperCapacity' ? (4+level)+' items per trip'+(next>level ? ' → '+(4+next) : '') :
        id==='capacity'?'Tray · '+capacity(state)+' → '+(capacity(state)+2*(next-level)):
        id==='speed'?'Walk · '+(100+7.5*level)+'% → '+(100+7.5*next)+'%':
        id==='machine'?'Base rate · '+(100+11*level)+'% → '+(100+11*next)+'%':
        'Level '+level+' / '+entry.max;
      const label=id==='helperSpeed' ? 'Crew training · Speed' : id==='helperCapacity' ? 'Crew training · Capacity' : entry.title;
      const locked=id.startsWith('helper') && state.paid<crewUnlock(shop);
      const cell=row(label,locked ? 'Hire at build '+crewUnlock(shop)+' to train your crew.' : detail,({speed:'speed',capacity:'stack',machine:'machine_speed',magnet:'magnet',helperSpeed:'helper',helperCapacity:'helper'})[id]);
      const cost=upgradeCost(state,id);
      cell.classList.add("upgrade-item");
      const gap=Math.ceil(cost-state.wallet);
      const capped=level===entry.max;
      if(!locked&&!capped){
        const note=document.createElement('small');
        note.textContent=gap>0?'Need '+price(gap)+' more · Stock a display':'After upgrade · '+price(state.wallet-cost);
        cell.querySelector('.row-copy').append(note);
        if(gap>0){
          cell.classList.add('short');
          button('Why?',()=>{note.textContent=price(state.wallet)+' of '+price(cost)+' · Need '+price(gap)+' more. '+(shop.dispatch?'Load a truck.':'Stock a shelf.');},true,cell.querySelector('.row-copy'));
        }
      }
      button(capped?'Max':locked?'Locked':'Upgrade · '+price(cost),()=>upgrade(id,level),false,cell).disabled=capped||gap>0||locked;
    }
  } else if (name==='offline') {
    heading('While you were away');
    paragraph(price(away)+' earned','lead');
    const receipt=context.receipt;
    if (receipt) {
      const duration=receipt.seconds<60 ? receipt.seconds+' s' : Math.floor(receipt.seconds/60)+' min';
      row(shop.title+' · '+duration,shop.dispatch ? receipt.units+' pallets sent on '+receipt.trucks+' trucks' : receipt.units+' items sold','cash');
      paragraph((shop.dispatch ? 'Your dispatch clerk' : 'Your cashier')+' banked payments automatically. Away time counts up to four hours.');
      const empty=productionLines(state).find(line=>line.capacity && !line.stock);
      const waiting=Object.values(state.stations).find(s=>s.ready.length);
      paragraph(waiting ? 'Ready to collect · '+goods[waiting.ready[0]]+'.' : empty ? 'Restock · '+empty.route : 'Your outlets still have stock.');
    } else paragraph('Your crew kept working with the supplies and stations you left them.');
    button('Back to '+shop.title,close);
  } else if (name==='equipment') {
    heading('Equipment');
    const tabs=document.createElement('div');
    tabs.className='dialog-actions';panel.append(tabs);
    for(const filter of ['All','Empty','Blocked'])button((context.filter===filter?'✓ ':'')+filter,()=>context.filterStock(filter),true,tabs);
    const pad=shop.pads[state.paid];
    paragraph(price(state.wallet)+' cash'+(pad ? ' · '+pad.title+' needs '+price(pad.cost-state.padSpend) : ''),'lead');
    if (shop.id==='bakery' && state.paid<shop.upgradePad) paragraph('Improve ovens and shelves after build '+shop.upgradePad+'.');
    for (const station of Object.values(state.stations)) {
      if (!activeStation(state,station) || !(station.sells || station.dispatch || station.recipe)) continue;
      const slots=outputSlots(state,station);
      if(context.filter==='Empty' && (station.recipe?station.baking||station.ready.length:station.stock))continue;
      if(context.filter==='Blocked' && (station.recipe?station.ready.length<slots:station.stock<station.capacity))continue;
      const level=station.level, costs=equipmentPrices(state,station);
      const title=station.label ?? context.stationNames[station.id];
      const seconds=station.cycleAt ? ' · '+Math.ceil(station.cycleAt-state.elapsed)+'s left' : '';
      const details=station.recipe ?
        inputsFor(station).map(item=>goods[item]+' '+(station.inputs[item] ?? 0)+'/'+inputLimit).join(' · ')+
        ' · Working '+Number(!!station.baking)+'/1'+seconds+' · Ready '+station.ready.length+'/'+slots :
        'Stock '+station.stock+'/'+station.capacity+seconds;
      row(title+(costs ? (level===costs.length ? ' · Max' : ' · Lv '+level) : ''),details);
      if(station.baking)paragraph(queueInfo(state,station).detail);
      if(station.recipe && station.ready.length>=slots)paragraph('Collect ready items first. A speed upgrade cannot clear a blocked output.');
      if(station.recipe)for(const item of inputsFor(station)){
        const source=Object.values(state.stations).find(t=>activeStation(state,t)&&(t.supply===item||t.ready.includes(item)));
        if(source && !station.inputs[item])button('Pin '+goods[item],()=>context.locate(source.id),true);
      }
      button('Show me · '+title,()=>context.locate(station.id),true);
      if(station.id==='oven' && level===2) {
        paragraph('Free tuning · Next batch only. Current output stays put.');
        for(const [mode,label] of [['fast','Fast · +15% base speed'],['buffer','Buffer · 12 ready slots'],[null,'Standard · 8 slots']])
          button((state.club.oven===mode?'✓ ':'')+label,()=>{state.club.oven=mode;context.commit();open('equipment');},true);
      }
      if (!costs || state.paid<shop.upgradePad || level===costs.length) continue;
      const cost=costs[level];
      const change=station.sells||station.dispatch ? 'Storage '+station.capacity+' → '+(station.capacity+(station.dispatch?1:station.sells==='meal'?2:4)) :
        'Speed +'+level*5+'% → +'+(level+1)*5+'%';
      const balance=state.wallet>=cost ? price(state.wallet-cost)+' left' : price(cost-state.wallet)+' short';
      button(change+' · '+price(cost)+' · '+balance,()=>context.improve(station.id,level)).disabled=state.wallet<cost;
    }
    button('Back to Shift guide',()=>open('guide'),true);
  } else if (name==='daily') {
    const order=state.order;
    heading('Daily order');
    paragraph(order.count+' '+goods[order.item]+' for '+shop.region,'lead');
    row('Orders filled',Math.min(order.progress,order.count)+' / '+order.count,'daily');
    row('Reward',price(order.reward),'cash');
    const choices=Object.keys(items).filter(id=>id!=='house' || !shop.dispatch);
    const available=choices.filter(id=>state.items[id]<2);
    if (!order.claimed && available.length) {
      paragraph('Choose one bonus with your cash.');
      for (const id of available) {
        button('Collect '+price(order.reward)+' + '+items[id].name,()=>claim(id)).disabled=order.progress<order.count;
      }
    } else {
      if (!order.claimed) paragraph('Your boosts are full. You can still collect the cash.');
      button(order.claimed ? 'Reward collected' : 'Collect reward',()=>claim()).disabled=order.claimed || order.progress<order.count;
    }
    paragraph(boostLabel(state) || 'Shop boosts','lead');
    for (const id of choices) {
      const reason=blocked(state,id);
      row(items[id].name+' · '+state.items[id]+'/2',items[id].detail+(reason ? ' '+reason+'.' : ''),id==='snack' ? 'bread' : 'daily');
      if (!reason) button('Use '+items[id].name,()=>context.use(id));
    }
  } else if (name==='complete') {
    heading(shop.title+' complete');
    paragraph('★'.repeat(state.stars)+'☆'.repeat(3-state.stars),'stars').setAttribute('aria-label',state.stars+' out of 3 stars');
    row('Shop bonus',shop.dispatch ? 'Completed shop bonus applies to dispatch earnings' : 'Sales earn 25% more in the completed shop','star_on');
    row('Service star',proofText(state),'shop_'+shop.id);
    row('Income star','Sustain '+price(shop.bonusTarget)+' per minute for 60 seconds. Complete both challenges for three stars.','cash');
    button('Keep playing',close);
    const next=shopOrder[shopOrder.indexOf(shop.id)+1];
    if ((native || reviewShops) && next) {
      button(shopAccess(next) ? 'Next shop · '+shops[next].title : 'See Full Game',()=>selectShop(next));
    }
    button('Back to the map',()=>open('map'),true);
    if (review) button('Preview the Full Game sheet',()=>open('unlock'),true);
  } else if (name==='wardrobe') {
    heading('Wardrobe');
    for (const [id,item] of Object.entries(outfits)) {
      if (!reviewShops && !fullGame && (item.shop!=='bakery' || item.stars)) continue;
      const enabled=canEquip(id);
      const equipped=state.outfit?.[item.slot]===id;
      const detail=enabled ? (equipped ? 'Equipped' : 'Earned') : item.dishes?'Discover '+item.dishes+' signature dishes':item.cards ? 'Serve three different Bakery flavours' : item.stars ?
        'Earn two Depot stars in this review' : shops[item.shop].title+' · improvement '+item.pad;
      const cell=row(item.title,detail,item.slot==='hat' ? 'wardrobe' : 'stack');
      button(equipped ? 'Remove' : 'Equip',()=>equip(id),true,cell).disabled=!enabled;
    }
    button('Back to the map',()=>open('map'),true);
  } else if (name==='arcade' && (reviewShops || fullGame)) {
    heading('More Games');
    for (const [name,description,icon,slug] of [
      ['Snack Haul','Deliver cargo behind the wheel of the Snack Haul trucks.','shop_depot','snack-haul'],
      ['Tabletop Hole','Fit objects and food through matching holes.','cake','tabletop-hole'],
      ['Neat Pack','Make everything fit in a puzzle about packing.','stack','neat-pack'],
    ]) {
      const cell=row(name,description,icon);
      const link=document.createElement('a');
      link.className='action-link';
      link.textContent='Play';
      link.href='https://www.snackpackuniverse.com/play/labs/'+slug+'/';
      if (native) link.onclick=event=>{ event.preventDefault(); promo(slug); };
      else link.target='_blank';
      link.rel='noopener noreferrer';
      cell.append(link);
    }
  } else if (name==='settings') {
    heading('Settings');
    for (const [key,label,icon] of [
      ['music','Music','music_on'],['sounds','Sound effects','sound_on'],['haptics','Haptics','vibe_on'],
      ['handed','Handedness','hand_right'],['tapToMove','Tap station to move','hand_left'],
      ['chatter','Baker chatter','sound_on'],['reduced','Reduce motion','pause'],['bigText','Large text','settings'],
    ]) {
      const value=settings[key];
      const cell=row(label,'',icon);
      const toggle=button(typeof value==='boolean' ? value ? 'On' : 'Off' : value==='right' ? 'Right' : 'Left',
        ()=>change(key,typeof value==='boolean' ? !value : value==='right' ? 'left' : 'right'),true,cell);
      toggle.setAttribute('aria-label',label+' '+toggle.textContent.toLowerCase());
      if (typeof value==='boolean') toggle.setAttribute('aria-pressed',String(value));
    }
    const labels=['Full','Nearby','Essential'];
    button('Floor labels · '+settings.labels,()=>change('labels',labels[(labels.indexOf(settings.labels)+1)%3]),true);
    const modes=['Always','On arrival','Off'];
    button('Player ring · '+settings.marker,()=>change('marker',modes[(modes.indexOf(settings.marker)+1)%3]),true);
    const graphics=row('Graphics','','settings');
    button(settings.graphics==='low' ? 'Lower' : 'Auto',
      ()=>change('graphics',settings.graphics==='low' ? 'auto' : 'low'),true,graphics).setAttribute('aria-label','Graphics '+settings.graphics);
    if (native) {
      if (!fullGame) button('Full Game',()=>open('unlock'),true);
      button('Restore Purchases',()=>store('restore'),true);
    } else if (review) {
      const restore=button('Restore purchase',()=>{},true);
      restore.disabled=true;
    }
    const link=document.createElement('a');
    link.className='action-link'; link.textContent='Privacy';
    link.href='https://www.snackpackuniverse.com/privacy/oven-to-order/';
    if (native) link.onclick=event=>{
      event.preventDefault();
      globalThis.ReactNativeWebView?.postMessage(JSON.stringify({type:'privacy'}));
    };
    panel.append(link);
    paragraph(native ? (globalThis.OVEN_VERSION ?? 'Version unavailable') : 'Web version','version-info');
  } else if (name==='unlock' && native) {
    heading('Full Game');
    const preview=new Image();
    preview.className='shop-preview';
    preview.alt='A view of Pete’s Popcorn Diner with the burger counter and drive-thru';
    if(context.previewVenue==='depot'){
      preview.alt='The delivery route from the Bakery to Snack Haul Depot';
      preview.src=asset('webp/art/shop_landmarks.webp');
    }else preview.src=asset('previews/diner.png');
    panel.append(preview);
    const venues=[['Pete’s Popcorn Diner','Build burgers and run a drive-thru.','shop_diner'],['Snack Haul Depot','Sort freight and send out the trucks.','shop_depot']];
    if(context.previewVenue==='depot')venues.reverse();
    for(const venue of venues)row(...venue);
    row('Counter tour','Pizzeria, Ice Cream Parlour, Café, Sushi and Grand Hotel · Tap through recipes and compete for medals.');
    paragraph('One purchase unlocks both floors, five counter kitchens and the Golden Tray.');
    button('See store price',()=>store('buy'));
    button('Restore Purchases',()=>store('restore'),true);
  } else if (name==='unlock' && review) {
    heading('Full Game');
    paragraph('One purchase. No ads. No subscription.');
    row('Two more shops','Pete’s Popcorn Diner and the Snack Haul Depot','full_game');
    button('Preview grown-up check',()=>open('parent'));
    paragraph('Store checkout will be connected for the native release.');
  } else if (name==='parent' && review) {
    heading('A quick grown-up check');
    const first=21+Math.floor(Math.random()*31),second=12+Math.floor(Math.random()*24);
    const label=document.createElement('label'); label.className='adult-code'; label.textContent='What is '+first+' + '+second+'?';
    const input=document.createElement('input'); input.type='text'; input.inputMode='numeric'; input.autocomplete='off'; label.append(input); panel.append(label);
    const result=paragraph('This is a screen preview.');
    button('Continue',()=>{
      if (input.value.trim()===String(first+second)) result.textContent='Check passed. Checkout is unavailable in this review build.';
      else {
        open('parent');
        const message=panel.querySelector('p');
        message.textContent='Try the new question.';
        panel.querySelector('input').focus();
      }
    });
  } else if (name==='reset' && (review || reviewShops)) {
    heading('Start a new shift?');
    paragraph('This replaces this shop’s progress saved by this review file.');
    button('Start a new shift',reset);
    button('Keep this shift',()=>open('pause'),true);
  }
}
