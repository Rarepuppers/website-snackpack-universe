import {asset} from './resources.js';
import {stamp,stampCount,stops,loadTill,stars,cost,upgrade,build,ticket,action,podium,pace,technique} from './circuit.js';

let timer;
export function stopCounter(){clearInterval(timer);}
// The first row has three pizza dishes and a medal. The rest follow menu order.
function food(slot){
  const icon=document.createElement('i');
  icon.className='tour-food';
  icon.setAttribute('aria-hidden','true');
  icon.style.backgroundImage='url("'+asset('webp/tour/dishes.webp')+'")';
  icon.style.backgroundPosition=(slot%4*100/3)+'% '+Math.floor(slot/4)*100/3+'%';
  return icon;
}
function scene(index){
  const img=new Image();
  img.alt='';
  img.className='tour-scene';
  img.src=asset('webp/tour/scene-'+index+'.webp');
  img.onerror=()=>img.remove();
  return img;
}
const slots=[0,4,7,10,13];
const requests=['Stretch a base and bake five pizzas.','Stack five cones before the snow sets in.','Pour five coffees for the ferry crew.','Roll five orders for the night market.','Send five trays up to the rooms.'];
const tally=data=>stops.reduce((n,s)=>n+stars(loadTill(data?.[s.id])),0);

export function atlas(ctx,ui){
  const {button,paragraph,row}=ui;
  const total=tally(ctx.counters);
  paragraph('Counter tour','lead');
  paragraph('Tap through recipes at five stops. Each till and crew works while its counter is open.');
  if(ctx.fullGame){
    const ribbons=stops.reduce((n,s)=>n+loadTill(ctx.counters?.[s.id]).ribbons,0);
    const stamps=stops.reduce((n,s)=>n+stampCount(loadTill(ctx.counters?.[s.id])),0);
    row('Franchise HQ · '+total+'/15 ★','Crew speed +'+10*Math.floor(total/5)+'% across the tour · Every 5 stars adds 10% · '+ribbons+'/15 cup medals · '+stamps+'/15 recipe stamps').prepend(food(3));
  }else{
    button('Try the Pizzeria · 5 min practice',()=>ctx.open('practice'));
    paragraph('Replay for free. Leaving ends practice. No progress carries over.');
  }
  stops.forEach((s,i)=>{
    const t=loadTill(ctx.counters?.[s.id]);
    const card=row(s.name,s.place+' · '+s.host+' · '+(ctx.fullGame?t.level+'/20 upgrades · '+stars(t)+'/3 ★':'Full Game'));
    card.prepend(food(slots[i]));
    card.style.borderLeft='6px solid '+s.color;
    button((ctx.fullGame?'Visit ':'View price · ')+s.name,()=>ctx.open(ctx.fullGame?'tour-'+s.id:'unlock'),true);
  });
}
export function counter(name,ctx,ui){
  const {heading,paragraph,row,button,panel}=ui;
  const practice=name==='practice';
  const stop=practice?stops[0]:stops.find(s=>'tour-'+s.id===name);
  if(!stop||(!practice&&!ctx.fullGame))return ctx.open('map');
  const index=stops.indexOf(stop);
  const till=loadTill(practice?{level:2}:ctx.counters?.[stop.id]);
  const run={stop,till,step:0,age:0,duration:0,manual:0,miss:false,bonus:false,order:ticket(stop,till)};
  const total=practice?0:tally(ctx.counters)-stars(till);
  const persist=()=>{if(!practice)ctx.saveCounter(stop.id,{...till});};
  let elapsed=0,remaining=practice?300:Infinity,cup=false,start=0,paused=false,done=false;
  heading(stop.name);
  const stage=document.createElement('div');
  stage.className='tour-stage';
  stage.style.setProperty('--ink',stop.color);
  panel.append(stage);
  const location=document.createElement('strong');
  location.textContent=stop.place+'  ·  '+stop.host;
  stage.append(scene(index),location);
  const stats=paragraph('');
  const receipt=row('','Next');
  let currentDish=-1,manualOnly=false;
  const dishIndex=()=>stop.menu.findIndex(d=>d[0]===run.order.dish);
  const meter=document.createElement('progress');
  meter.max=1;meter.style.width='100%';meter.setAttribute('aria-label','Crew progress');
  panel.append(meter);
  const grid=document.createElement('div');grid.className='tour-grid';panel.append(grid);
  const note=paragraph(till.sold?'Follow the highlighted step or let your crew work.':requests[index]);
  note.setAttribute('role','status');
  const improve=button('',()=>{
    if(!active()||cup||(practice&&till.level>=3))return;
    const label=upgrade(till),amount=cost(till);
    if(!build(till)){note.textContent='Save $'+(amount-till.cash)+' more for '+label+'.';return;}
    note.textContent='−$'+amount+' · '+label+' unlocked';
    persist();ctx.chime('build');refresh();
  },true);
  const goal=paragraph('');
  paragraph(technique(run)[0]+' for +$6.');
  const crew=button('',()=>{
    manualOnly=!manualOnly;
    elapsed=0;refresh();
  },true);
  const pause=button('Pause shift',()=>{
    paused=!paused;
    pause.textContent=paused?'Resume shift':'Pause shift';
    refresh();
  },true);
  const race=button('Start 60s cup',()=>{
    if(!active()||cup||practice||till.level<4)return;
    cup=true;remaining=60;start=till.sold;refresh();panel.parentElement.scrollTop=0;
  });
  const book=document.createElement('details');
  book.className='tour-book';
  panel.append(book);
  const summary=document.createElement('summary');
  book.append(summary);
  const recipes=stop.menu.map(([dish],i)=>{
    const entry=document.createElement('div');
    const status=document.createElement('small');
    entry.append(food(slots[index]+i),dish,status);
    book.append(entry);
    return status;
  });
  book.append(practice?'Make both recipes by hand. Practice stamps reset when you leave.':'Complete every step by hand for a stamp. Earn $10 each and $50 for the last one.');
  const back=button(practice?'End practice · Map':'Back to map',()=>ctx.open('map'),true);
  function active(){return !done&&!paused&&ctx.active()&&grid.isConnected;}
  function clock(){
    const left=Math.ceil(remaining);
    stats.textContent=(practice?'Practice · ':cup?'Cup · '+(till.sold-start)+' served · ':'')+
      (Number.isFinite(left)?(left<=15?'⏳ ':left<=60?'◷ ':'')+left+'s · ':'')+'$'+till.cash+' · '+till.sold+(till.sold===1?' sale · ':' sales · ')+stars(till)+'/3 ★';
  }
  function refresh(){
    clock();
    const o=run.order;
    if(currentDish!==dishIndex()){
      currentDish=dishIndex();
      receipt.querySelector('i')?.remove();
      receipt.prepend(food(slots[index]+currentDish));
    }
    summary.textContent=(practice?'Practice':'Recipe')+' stamps · '+stampCount(till)+(practice?'/2':'/3');
    recipes.forEach((label,i)=>{
      const level=[0,2,4][i];
      label.textContent=practice&&i===2?'Full Game':till.stamps&(1<<i)?'★ Earned':till.level<level?'Lv '+level:'Ready';
    });
    crew.hidden=!till.level;
    crew.textContent=manualOnly?'Resume crew':'Take over · Pause crew';
    crew.disabled=paused;
    receipt.querySelector('strong').textContent=(o.vip?'VIP ×2 · ':'')+o.dish+' · $'+o.value;
    const next=ticket(stop,till,1);
    receipt.querySelector('small').textContent=paused?'Paused':'Next up · '+next.dish+' · '+(manualOnly?'Manual':till.level>=3?'Full crew':till.level?'You serve':'Manual');
    grid.replaceChildren();
    const steps=[...o.steps,'Serve'];
    // Keep station locations stable throughout a ticket, with a different route per district.
    const route=steps.map((_,i)=>(index+i*(steps.length-1))%steps.length);
    for(const i of route){
      const btn=button((i<run.step?'✓ ':i===run.step?'➜ ':'')+steps[i],()=>work(i),i!==run.step,grid);
      btn.disabled=paused||i<run.step;
    }
    const perks=['Hire prep help',stop.menu[1][0],'Auto-serve',stop.menu[2][0],'Sous chef · 50% faster'];
    improve.textContent=till.level===20?'Fully upgraded':(perks[till.level]??upgrade(till))+' · $'+cost(till);
    improve.disabled=paused||cup||till.level===20;
    goal.textContent='Lv '+till.level+'/20 · '+(till.sold<5?'★ Serve 5':till.level<8?'★★ Reach Lv 8':till.level<20?'★★★ Reach Lv 20':'All stars earned');
    if(practice){
      goal.textContent='Practice · Two recipes · Progress resets on exit';
      if(till.level>=3){
        improve.disabled=true;
        improve.textContent='Volcano pizza · Full Game';
      }
    }else goal.textContent+=till.level<4?' · Cup at Lv 4':' · Cup medals at 5, 10, 15 sales · Best '+till.best;
    race.hidden=practice||cup||till.level<4;race.disabled=paused;
    meter.hidden=!till.level||manualOnly;meter.value=elapsed/pace(till,total+stars(till));
  }
  function work(i,auto=false){
    if(!active())return;
    const previous=till.sold,value=run.order.value;
    const handmade=!auto&&run.step===run.order.steps.length&&run.manual===run.step;
    const bonus=!auto&&technique(run)[1];
    if(!action(run,i)){run.miss=true;note.textContent='First · '+(run.order.steps[run.step]??'Serve');return;}
    elapsed=run.age=0;
    if(!auto)run.manual++;
    run.bonus ||= bonus;
    if(till.sold!==previous){
      if(run.bonus)till.cash+=6;
      const reward=handmade?stamp(till,currentDish):0;
      note.textContent='+$'+value+(run.bonus?' +$6 skill tip':' · '+(auto?'Crew sale':'Served!'));
      if(reward)note.textContent+=' · ★ Stamp +$'+reward;
      Object.assign(run,{bonus:false,miss:false,duration:0,manual:0});
      persist();if(!auto)ctx.chime('sell');
    }else note.textContent='Next · '+(run.order.steps[run.step]??'Serve');
    refresh();
  }
  function finish(){
    stopCounter();done=true;
    const score=till.sold-start;
    if(cup){podium(till,score);persist();}
    panel.replaceChildren();
    heading(practice?'Practice complete':'Cup results');
    panel.append(scene(5));
    paragraph(score+(score===1?' order served':' orders served'),'lead');
    if(practice){
      paragraph('Practice complete · '+stampCount(till)+'/2 stamps. Your Bakery is unchanged.');
      row('Full Game · Buy once','Build a permanent Pizzeria, unlock Volcano pizza and compete in cups. Includes all five counters, Diner and Depot.').prepend(food(2));
      button('View Full Game',()=>ctx.open('unlock'));
      button('Practise again',()=>ctx.open('practice'),true);
    }else{
      paragraph('Best '+till.best+' · '+till.ribbons+'/3 medals');
      paragraph(till.ribbons===3?'Gold earned · All medals won!':'Next medal · Serve '+[5,10,15][till.ribbons]+' in 60s.');
      button('Return to '+stop.name,()=>ctx.open(name));
    }
    panel.append(back);
    panel.parentElement.scrollTop=0;
  }
  refresh();
  let last=performance.now();
  timer=setInterval(()=>{
    const now=performance.now(),dt=Math.min(.25,(now-last)/1000);last=now;
    if(!active())return;
    const before=Math.ceil(remaining);
    remaining-=dt;run.age+=dt;if(run.step)run.duration+=dt;
    if(remaining<=0)return finish();
    if(Math.ceil(remaining)!==before)clock();
    if(manualOnly||!till.level||(till.level<3&&run.step===run.order.steps.length))return;
    elapsed+=dt;
    meter.value=elapsed/pace(till,total+stars(till));
    if(meter.value>=1)work(run.step,true);
  },100);
}

export function routeMap(ctx,panel){
  const strip=document.createElement('div');
  strip.className='tour-route';
  strip.setAttribute('aria-label','Counter tour stops');
  stops.forEach((stop,i)=>{
    const pin=document.createElement('button');
    pin.setAttribute('aria-label',ctx.fullGame?'Go to '+stop.name:i===0?'Practise at Ridge Pizzeria':'Full Game · '+stop.name);
    pin.onclick=()=>ctx.open(ctx.fullGame?'tour-'+stop.id:i===0?'practice':'unlock');
    pin.style.setProperty('--ink',stop.color);
    const badge=document.createElement('span');
    badge.textContent=ctx.fullGame?stars(loadTill(ctx.counters?.[stop.id]))+'★':i?'🔒':'Try';
    pin.append(food(slots[i]),badge);strip.append(pin);
  });
  panel.append(strip);
}
