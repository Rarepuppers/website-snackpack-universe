import {stops,loadTill,stars,cost,upgrade,build,ticket,action,podium,pace,technique} from './circuit.js';

let timer;
export function stopCounter(){clearInterval(timer);}
const signs=['🍅','🍒','🫖','🥢','🛎️'];
const faces=['👩🏾‍🍳','👩🏻‍🍳','👩🏽‍✈️','👩🏿‍🍳','👩🏼‍🍳'];
const requests=['Stretch a base and bake five pizzas.','Stack five cones before the snow sets in.','Pour five coffees for the ferry crew.','Roll five orders for the night market.','Send five trays up to the rooms.'];
const guests=['🧑🏻','👩🏾','👨🏼‍🦱','👩🏻‍🦰','👨🏿','👵🏼','🎩'];
const tally=data=>stops.reduce((n,s)=>n+stars(loadTill(data?.[s.id])),0);

export function atlas(ctx,ui){
  const {button,paragraph,row}=ui;
  const total=tally(ctx.counters);
  paragraph('Counter tour','lead');
  paragraph('Tap through recipes at five stops. Each till and crew works while its counter is open.');
  if(ctx.fullGame){
    const ribbons=stops.reduce((n,s)=>n+loadTill(ctx.counters?.[s.id]).ribbons,0);
    row('Franchise HQ · '+total+'/15 ★','Crew speed +'+10*Math.floor(total/5)+'% across the tour · Every 5 stars adds 10% · '+ribbons+'/15 cup medals');
  }else{
    button('Try the Pizzeria · 5 min practice',()=>ctx.open('practice'));
    paragraph('Replay for free. Leaving ends practice. No progress carries over.');
  }
  stops.forEach((s,i)=>{
    const t=loadTill(ctx.counters?.[s.id]);
    const card=row(s.icon+' '+s.name,s.place+' · '+s.host+' · '+(ctx.fullGame?t.level+'/20 upgrades · '+stars(t)+'/3 ★':'Full Game'));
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
  const line=document.createElement('div');
  line.className='tour-line';
  stage.append(location,line);
  const stats=paragraph('');
  const receipt=row('','Next');
  const meter=document.createElement('progress');
  meter.max=1;meter.style.width='100%';meter.setAttribute('aria-label','Crew progress');
  panel.append(meter);
  const grid=document.createElement('div');grid.className='tour-grid';panel.append(grid);
  const note=paragraph(till.sold?'Follow the highlighted step or let your crew work.':requests[index]);
  note.setAttribute('role','status');
  const improve=button('',()=>{
    if(!active()||cup)return;
    const label=upgrade(till),amount=cost(till);
    if(!build(till)){note.textContent='Save $'+(amount-till.cash)+' more for '+label+'.';return;}
    note.textContent='−$'+amount+' · '+label+' unlocked';
    persist();ctx.chime('build');refresh();
  },true);
  const goal=paragraph('');
  paragraph(technique(run)[0]+' for +$6.');
  const pause=button('Pause shift',()=>{
    paused=!paused;
    pause.textContent=paused?'Resume shift':'Pause shift';
    refresh();
  },true);
  const race=button('Start 60s cup',()=>{
    if(!active()||cup||practice||till.level<4)return;
    cup=true;remaining=60;start=till.sold;refresh();panel.parentElement.scrollTop=0;
  });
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
    line.textContent=faces[index]+'  '+stop.icon+'  '+guests[till.sold%7]+' '+guests[(till.sold+1)%7]+' '+guests[(till.sold+2)%7];
    receipt.querySelector('strong').textContent=(o.vip?'VIP ×2 · ':'')+o.dish+' · $'+o.value;
    const next=ticket(stop,till,1);
    receipt.querySelector('small').textContent=paused?'Paused':'Next up · '+next.dish+' · '+(till.level>=3?'Full crew':till.level?'You serve':'Manual');
    grid.replaceChildren();
    const steps=[...o.steps,'Serve'];
    // Keep station locations stable throughout a ticket, with a different route per district.
    const route=steps.map((_,i)=>(index+i*(steps.length-1))%steps.length);
    for(const i of route){
      const btn=button((i<run.step?'✓ ':i===run.step?'➜ ':'')+steps[i],()=>work(i),i!==run.step,grid);
      btn.disabled=paused||i<run.step;
    }
    improve.textContent=till.level===20?'Fully upgraded':upgrade(till)+' · $'+cost(till);
    improve.disabled=paused||cup||till.level===20;
    goal.textContent='Lv '+till.level+'/20 · '+(till.sold<5?'★ Serve 5':till.level<8?'★★ Reach Lv 8':till.level<20?'★★★ Reach Lv 20':'All stars earned');
    if(!practice)goal.textContent+=till.level<4?' · Cup at Lv 4':' · Cup medals at 5, 10, 15 sales · Best '+till.best;
    race.hidden=practice||cup||till.level<4;race.disabled=paused;
    meter.hidden=!till.level;meter.value=0;
  }
  function work(i,auto=false){
    if(!active())return;
    const previous=till.sold,value=run.order.value;
    const bonus=!auto&&technique(run)[1];
    if(!action(run,i)){run.miss=true;note.textContent='First · '+(run.order.steps[run.step]??'Serve');return;}
    elapsed=run.age=0;
    if(!auto)run.manual++;
    run.bonus ||= bonus;
    if(till.sold!==previous){
      if(run.bonus)till.cash+=6;
      note.textContent=signs[index]+' +$'+value+(run.bonus?' +$6 skill tip':' · '+(auto?'Crew sale':'Served!'));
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
    paragraph(score+' orders served','lead');
    if(practice){
      paragraph('Practice has ended. Your Bakery and purchases are unchanged.');
      button('View Full Game',()=>ctx.open('unlock'));
      button('Practise again',()=>ctx.open('practice'),true);
    }else{
      paragraph('Best '+till.best+' · '+till.ribbons+'/3 medals');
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
    if(!till.level||(till.level<3&&run.step===run.order.steps.length))return;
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
    pin.append(stop.icon,badge);strip.append(pin);
  });
  panel.append(strip);
}
