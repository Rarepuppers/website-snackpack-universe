import { loadAsset } from './assets.js';
import { BARK_CALL, BAKERY_IDS, BATTLE_IDS, CAMPAIGN, ENEMIES, FULL_GAME, HEROES, HONEY_IDS, RIDGE_IDS, TWO_SPANS_HERO, heroUnlocked, modeUnlocked, towerTier } from './data/content.js';
import { createBattle,HZ,replay,sigilCorners } from './engine.js';
import { atlas,chapter,drawAtlas,nextBattle,status } from './map.js';
import { showBoard } from './render3d.js';
import { compatible,readSave,writeSave } from './save.js';
import { createSound } from './sound.js';
import { createHaptics } from './haptics.js';
import { towerDisplay } from './tower-display.js';
import { battleScreen,button,home,inspectTower,nextPriority,options,plotMenu,results,updateHUD } from './ui.js';

const app=document.querySelector('#app'), dialog=document.querySelector('#overlay');
const save=readSave();
const sound=createSound(save.settings);
const haptics=createHaptics(save.settings);
const perfSeconds=Number(new URLSearchParams(location.search).get('perf'));
let battleOverlay;
let game,board,frame,activeBuild=0,screen='home';
let selected=nextBattle(save), selectedRegion=0, selectedPlot=null, aim=null;
let selectedMode='campaign', heroChoice=save.hero, offeredAction=null;
let stopped=false,resolving=false,firstClear=false,showRestored=false;
let speed=1,clock=0,carry=0,hudTick=-1,lastWidth=0,lastHeight=0,perf;
let byBattle=[];
let inspectionPlot=null, inspectionTimer, inspectionCloseTimer;

function focusAction(action,preventScroll=true) {
  app.querySelector(`[data-action="${action}"]`)?.focus({preventScroll});
}

function setScreen(next,html) {
  screen=next;
  const classes={home:'home',map:'reserve',atlas:'world',results:'end',battle:'battle live-battle'};
  app.className=`screen ${classes[next]}`;
  app.classList.toggle('big',save.settings['Big text']);
  app.innerHTML=html;
  app.setAttribute('aria-busy','false');
}

function leaveBattle(keepCheckpoint=true) {
  hideInspection();
  activeBuild++;
  if (screen==='battle' && game?.state.status==='playing' && keepCheckpoint) remember();
  cancelAnimationFrame(frame);
  board?.dispose();
  board=null;
  battleOverlay=null;
  resolving=false;
  sound.setActive(false);
  dialog.close();
}

function navigate(next) {
  leaveBattle();
  const mapState={save,battles:byBattle,button,selected,selectedRegion,selectedMode,heroChoice};
  if (next==='map') {
    setScreen('map',chapter(mapState));
    if (showRestored) {
      app.querySelector('.chapter-board').classList.add('bridge-reveal');
      showRestored=false;
    }
  } else if (next==='atlas') {
    setScreen('atlas',atlas(mapState));
    drawAtlas();
  } else setScreen('home',home(!!save.battle));
}

function recordDiscovery() {
  save.seen=[...new Set([...save.seen,...game.state.spawns.map(spawn=>spawn.type)])];
}
function remember() {
  recordDiscovery();
  if (game.battle.mode==='endless') save.endless=Math.max(save.endless,game.state.survived);
  save.battle=game.checkpoint();
  if (!writeSave(save) && screen==='battle') announce('Progress could not be saved on this device.');
}

function openDialog(title,body) {
  hideInspection();
  dialog.innerHTML=`<section class="panel"><header><h2 id="dialog-title">${title}</h2></header>${body}</section>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('button,input')?.focus();
}

function pause() {
  if (screen!=='battle' || resolving) return;
  stopped=true;
  carry=0;
  clock=0;
  if (perf?.frames.length) perf=startPerf();
  sound.setActive(false);
  remember();
  openDialog('Paused',`<div class="actions">${button('resume','Resume','accent')}
    ${button('options','Options')}${button('map','Kingdom Map')}${button('restart-dialog','Restart')}</div>`);
}

function resume() {
  dialog.close();
  stopped=false;
  carry=0;
  clock=0;
  sound.setActive(true);
}

function announce(message) {
  const status=app.querySelector('#game-status');
  if (status) status.textContent=message;
}

function startPerf() {
  if (perfSeconds>0 && perfSeconds<=60) return {seconds:perfSeconds,frames:[],ms:0,result:null};
}

function reportPerf(dt) {
  if (!perf || perf.result || !game.state.active || speed!==2 || stopped || document.hidden || !dt) return;
  const field=app.querySelector('#perf-status');
  field.hidden=false;
  perf.ms+=dt;
  if (perf.ms<2000) {
    field.textContent='Warming up · 2×';
    return;
  }
  perf.frames.push(dt);
  if (perf.ms<2000+1000*perf.seconds) {
    field.textContent=`Recording · ${Math.floor((perf.ms-2000)/1000)}s/${perf.seconds}s`;
    return;
  }
  const times=[...perf.frames].sort((a,b)=>a-b);
  const at=quantile=>Math.round(times[Math.min(times.length-1,Math.floor(times.length*quantile))]*100)/100;
  perf.result={median:at(.50),p95:at(.95),frames:times.length,graphics:save.settings['High graphics']?'High':'Low',
    renderer:board.metrics?'WebGL':'fallback',metrics:board.metrics?.()};
  field.textContent=`Median ${perf.result.median} ms · p95 ${perf.result.p95} ms`;
  console.info('Pantry Ramparts frame sample',perf.result);
}

function drawFallback(state,project) {
  const trail=app.querySelector('#fallback-route');
  const gate=game.battle.routingGate;
  const route=state.active?state.waveRoute:state.route;
  const path=gate && save.settings['Patterned routes']?game.paths[route]:null;
  const key=path && !path.flying?`${path.id}:${lastWidth}:${lastHeight}`:'hidden';
  if (trail.dataset.route!==key) {
    trail.dataset.route=key;
    trail.innerHTML='';
    if (key!=='hidden') {
      const secondary=route===gate.groundPathB;
      for (let distance=1;distance<path.length;distance+=.29) {
        const point=path.at(distance);
        const {left,top}=project(point.x,point.z,point.y+.025);
        const mark=document.createElement('span');
        mark.className=secondary?'trail-diamond':'trail-dot';
        mark.style.left=`${left}%`;
        mark.style.top=`${top}%`;
        trail.append(mark);
      }
    }
  }
  const actors=app.querySelector('#actors');
  actors.innerHTML=[...state.enemies,...(state.hero.hp>0?[{...state.hero,type:'hero'}]:[])].map(unit=>{
    const {left,top}=project(unit.x,unit.z,unit.y+.15);
    const rally=state.tick-(unit.rallyTick??-Infinity)<HZ*2;
    const moth=unit.mothPhase;
    const mark=moth==='descending'?'▼':moth==='grounded'?'■':moth?'◇':unit.sapperMark?'!':unit.type==='lantern_sapper'?'◆':unit.type==='hero'?'♟':rally?'!':'•';
    return `<span class="fallback-unit ${unit.type}${rally?' rallying':''}" data-moth="${moth??''}" style="left:${left}%;top:${top}%">${mark}</span>`;
  }).join('');
}

function plotControls() {
  for (const [index,plot] of game.battle.plots.entries()) {
    const control=app.querySelector(`[data-action="plot-${plot.id}"]`);
    const pos=board.project(plot.x,plot.z);
    const tower=game.state.towers.find(item=>item.plotId===plot.id);
    control.style.left=`${pos.left}%`;
    control.style.top=`${pos.top}%`;
    control.classList.toggle('built',!!tower);
    control.classList.toggle('has-plaque',!!tower && save.settings['High graphics'] && !!board.plaquePlots?.has(plot.id));
    control.setAttribute('aria-pressed',String(plot.id===selectedPlot));
    const display=tower?towerDisplay(tower):null;
    control.setAttribute('aria-label',`Build plot ${index+1}, ${display?.label??'empty'}`);
    control.firstElementChild.textContent=display?`${display.glyph} ${tower.tier}`:'+';
  }
}

function hideInspection() {
  clearTimeout(inspectionTimer);
  clearTimeout(inspectionCloseTimer);
  if (!inspectionPlot) return;
  inspectionPlot.removeAttribute('aria-describedby');
  inspectionPlot=null;
  const card=app.querySelector('#tower-inspection');
  if (card) card.hidden=true;
}

function showInspection(control) {
  if (screen!=='battle' || !board || aim || stopped || selectedPlot || !control.isConnected) return;
  const tower=game.state.towers.find(item=>item.plotId===control.dataset.action.slice(5));
  if (!tower) return;
  hideInspection();
  const card=app.querySelector('#tower-inspection');
  const {label,role,detail}=inspectTower(game,tower);
  card.innerHTML=`<strong>${label}</strong><span>${role}</span>${detail?`<small>${detail}</small>`:''}`;
  card.hidden=false;
  inspectionPlot=control;
  control.setAttribute('aria-describedby',card.id);
  const parent=card.offsetParent;
  const bounds=parent.getBoundingClientRect();
  const anchor=control.getBoundingClientRect();
  const x=anchor.left-bounds.left+(anchor.width-card.offsetWidth)/2;
  const above=anchor.top-bounds.top-card.offsetHeight;
  card.style.left=`${Math.max(6,Math.min(x,parent.clientWidth-card.offsetWidth-6))}px`;
  card.style.top=`${Math.max(6,Math.min(above>6?above:anchor.bottom-bounds.top,parent.clientHeight-card.offsetHeight-6))}px`;
}

function scheduleInspectionClose(relatedTarget) {
  clearTimeout(inspectionTimer);
  if (inspectionPlot?.contains(relatedTarget) || relatedTarget?.closest?.('#tower-inspection')) return;
  inspectionCloseTimer=setTimeout(()=>{
    if (!inspectionPlot?.matches(':focus-visible')) hideInspection();
  },100);
}

app.addEventListener('pointerover',event=>{
  if (event.pointerType==='touch') return;
  const control=event.target.closest('button.plot.built');
  if ((control && control===inspectionPlot) || event.target.closest('#tower-inspection')) {
    clearTimeout(inspectionCloseTimer);
  } else if (control && !control.contains(event.relatedTarget)) {
    clearTimeout(inspectionTimer);
    inspectionTimer=setTimeout(()=>showInspection(control),250);
  }
});
app.addEventListener('pointerout',event=>{
  const origin=event.target.closest('button.plot.built, #tower-inspection');
  if (event.pointerType!=='touch' && origin && !origin.contains(event.relatedTarget)) {
    scheduleInspectionClose(event.relatedTarget);
  }
});
app.addEventListener('focusin',event=>{
  const control=event.target.closest('button.plot.built');
  if (control?.matches(':focus-visible')) showInspection(control);
});
app.addEventListener('focusout',event=>{
  if (event.target===inspectionPlot) hideInspection();
});

function closePlot(focus=false) {
  const plot=selectedPlot;
  selectedPlot=null;
  app.querySelector('#plot-menu').innerHTML='';
  plotControls();
  if (focus && plot) focusAction(`plot-${plot}`);
}

function aimAt(action) {
  if (action) hideInspection();
  aim=action;
  const field=app.querySelector('#board');
  field.dataset.aim=action??'';
  if (!action) {
    field.removeAttribute('tabindex');
    delete field.dataset.aim;
  } else {
    field.tabIndex=0;
    field.focus({preventScroll:true});
  }
  app.querySelector('#aim-note').textContent=action
    ? `${action==='rally'?'Select a rally point in range':action==='bark-aim'?'Choose a direction for the bark':action==='watch-aim'?'Choose a direction for the watch arc':action==='sigil-aim'?'Choose a direction for the sigil strip':'Select a point on the board'} · Esc to cancel` : '';
}

function command(input) {
  if (stopped || !board || resolving) return false;
  if (!game.order(input)) {
    const reason={'bark-aim':'Choose a point away from the kennel.','watch-aim':'Choose a point away from the post.','sigil-aim':'Choose a point away from the lens.',rally:'That point is outside the Barracks range.',
      route:'The gate is locked until the wave clears.',wave:'Wait for the current wave to clear.'};
    announce(reason[input.type]??'That action is unavailable.');
    return false;
  }
  announce('');
  deliverFeedback();
  if (['charge','trebuchet','vanguard'].includes(input.type)) haptics.play('hero');
  updateHUD(app,game);
  remember();
  return true;
}

function deliverFeedback() {
  const events=game.drainEvents();
  haptics.events(events);
  sound.events(events);
  board?.effects?.(events);
}

function finish() {
  if (resolving) return;
  resolving=true;
  stopped=true;
  const {battle,state}=game;
  recordDiscovery();
  firstClear=!battle.mode && state.status==='won' && !save.stars[battle.id];
  if (battle.mode==='endless') save.endless=Math.max(save.endless,state.survived);
  if (state.status==='won') {
    if (battle.mode==='two-spans') {
      save.twoSpansBest=Math.max(save.twoSpansBest,state.hearts);
    } else if (battle.mode==='heroic') {
      if (battle.kingdom==='ridge') save.ridgeHeroic=true;
      else if (battle.kingdom==='honey') save.honeyHeroic=true;
      else save.heroic=true;
    } else if (battle.mode==='iron') {
      if (battle.kingdom==='ridge') save.ridgeIron=true;
      else if (battle.kingdom==='honey') save.honeyIron=true;
      else save.iron=true;
    }
    else if (!battle.mode) {
      save.stars[battle.id]=Math.max(state.stars,save.stars[battle.id]??0);
      if (['bakery-bridge','rat-king','gullbeak-road','baron-hold'].includes(battle.id) && firstClear) showRestored=true;
      if (['granary','lamp-shore','pepper-terraces'].includes(battle.id) && firstClear) save.hero=game.kit.hero;
    }
  }
  save.battle=null;
  writeSave(save);
  leaveBattle(false);
  setScreen('results',results(game,firstClear,save.endless,save.previewFullGame,save.twoSpansBest));
  focusAction('map');
}

function drawBattleOverlay(canvas,state) {
  const ctx=canvas.getContext('2d');
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if (!ctx || !w || !h) return;
  if (canvas.width!==w || canvas.height!==h) {
    canvas.width=w;
    canvas.height=h;
  }
  ctx.clearRect(0,0,w,h);
  function point(x,z,y) {
    const {left,top}=board.project(x,z,y);
    return [left*w/100,top*h/100];
  }
  function line(points,color,width,dashed=false,outline=true) {
    if (points.length<2) return;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const location of points.slice(1)) ctx.lineTo(...location);
    ctx.setLineDash(dashed?[4,4]:[]);
    ctx.lineCap='round';
    if (outline) {
      ctx.strokeStyle='#352941';
      ctx.lineWidth=width+2;
      ctx.stroke();
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function cone(origin,facing,range,half,color,fill) {
    ctx.beginPath();
    ctx.moveTo(...point(origin.x,origin.z,.07));
    for (let i=0;i<=8;i++) {
      const angle=facing+half*(i/4-1);
      ctx.lineTo(...point(origin.x+Math.cos(angle)*range,origin.z+Math.sin(angle)*range,.07));
    }
    ctx.closePath();
    ctx.strokeStyle='#523822';
    ctx.lineWidth=3;
    ctx.stroke();
    ctx.strokeStyle=color;
    ctx.lineWidth=1.5;
    ctx.stroke();
    if (fill) {
      ctx.fillStyle=color+'48';
      ctx.fill();
    }
  }
  for (const strip of state.frostStrips) {
    const points=game.paths[strip.route].between(strip.start,strip.end);
    points.unshift(game.paths[strip.route].at(strip.start));
    line(points.map(pose=>point(pose.x,pose.z,pose.y+.04)),'#9eeafa',6,true);
  }
  function rune(origin,color,radius,sides) {
    const ring=Array.from({length:sides+1},(_,i)=>{
      const angle=i*2*Math.PI/sides;
      return point(origin.x+Math.cos(angle)*radius,origin.z+Math.sin(angle)*radius,origin.y+.07);
    });
    line(ring,color,1.5);
  }
  function lightning(points) {
    const trace=[points[0]];
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i], [previousX,previousY]=points[i-1];
      const dx=x-previousX, dy=y-previousY;
      trace.push([previousX+dx*.36+dy*.12,previousY+dy*.36-dx*.12],
        [previousX+dx*.65-dy*.11,previousY+dy*.65+dx*.11],points[i]);
    }
    line(trace,'#b493ff',4);
    line(trace,'#fff1ff',1.5,false,false);
  }
  for (const cue of state.elementCues) {
    if (cue.kind==='fire') {
      cone(cue.origin,cue.facing,cue.range,cue.halfAngle,'#ff983d',true);
      cone(cue.origin,cue.facing,cue.range*.73,cue.halfAngle*.75,'#ffdb78',false);
    } else if (cue.kind==='spark') lightning(cue.points.map(pose=>point(pose.x,pose.z,pose.y+.24)));
    else if (cue.kind==='frost') rune(cue.origin,'#80f4ff',.32,6);
    else if (cue.kind==='ember') rune(cue.origin,'#ffae4d',.28,8);
    else if (cue.kind==='bell') rune(cue.origin,'#ddd1ff',.34,12);
    else if (cue.kind==='mark') rune(cue.origin,'#ffaeef',.29,4);
    else tag(cue.origin,'✧','#fff5d0',.32);
  }
  for (const tower of state.towers) {
    if (tower.branch==='sigil_lens') {
      const corners=sigilCorners(tower,towerTier(tower.tower,tower.tier,tower.branch));
      const points=[...corners,corners[0]].map(pose=>point(pose.x,pose.z,.075));
      const jammed=state.tick<(tower.jamUntil??0);
      if (!jammed && tower.plotId===selectedPlot) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const corner of points.slice(1)) ctx.lineTo(...corner);
        ctx.fillStyle='#98f0e552';
        ctx.fill();
      }
      line(points,jammed?'#cecade':'#81eee5',1.5,jammed);
    }
    if (tower.branch==='sunbeam_focus') {
      const target=state.enemies.find(enemy=>enemy.id===tower.focusId && enemy.hp>0);
      if (target) {
        const points=[point(tower.x,tower.z,.95),point(target.x,target.z,target.y+.33)];
        const width=2+Math.min(3,(state.tick-tower.focusSince)/HZ);
        line(points,'#efaa42',width);
        line(points,'#fff2ac',1.25,false,false);
      }
    }
    const charge=tower.stormCharge && state.enemies.find(enemy=>enemy.id===tower.stormCharge.target);
    if (charge) {
      line([point(tower.x,tower.z,.94),point(charge.x,charge.z,charge.y+.45)],'#e1cbff',1,true);
      tag(charge,'ϟ','#e1cbff');
    }
    if (tower.branch==='longbow_watch' && tower.plotId===selectedPlot) {
      const spec=towerTier(tower.tower,tower.tier,tower.branch);
      cone(tower,tower.facing,spec.range,spec.watchAngle,'#b9eeaa',true);
    }
    if (tower.tower!=='bark_tower') continue;
    const pulse=state.tick<(tower.barkPulse?.until??0)?tower.barkPulse:null;
    if (!pulse && tower.plotId!==selectedPlot) continue;
    const spec=towerTier(tower.tower,tower.tier,tower.branch);
    const half=spec.halfAngle??BARK_CALL.halfAngle;
    const color=pulse?.kind==='stagger'?'#f1a68e':pulse?.kind==='rally'?'#9fd9ff':'#fcdd88';
    cone(tower,tower.facing,spec.range,half,color,!!pulse);
    const mark=state.enemies.find(enemy=>enemy.id===tower.barkCall?.targetId);
    if (mark && pulse) tag(mark,pulse.kind==='rally'?'⚑':'◎',color);
  }
  for (const enemy of state.enemies) {
    if (state.tick<(enemy.barkStaggerUntil??0)) tag(enemy,'≋','#f1a68e');
    if (enemy.burn) tag(enemy,'♨','#ffbd72',.70);
    if (enemy.hex?.until>state.tick) tag(enemy,enemy.hex.kind==='sigil'?'◈':'◇',
      enemy.hex.kind==='sigil'?'#91f4ea':'#ffb9f6',.53);
    if (enemy.beatAt!==undefined) tag(enemy,'♫','#ffdd8e',.72);
    else if (state.tick<(enemy.silencedUntil??0)) tag(enemy,'⊘','#e6d6ff',.72);
    else if (state.tick<(enemy.hasteUntil??0)) rune(enemy,'#f6bd67',.24,8);
    if (state.tick<(enemy.freezeUntil??0)) {
      const [x,y]=point(enemy.x,enemy.z,enemy.y+.25);
      ctx.fillStyle='#a2eaff75';
      ctx.strokeStyle='#baf4ff';
      ctx.lineWidth=2;
      ctx.fillRect(x-9,y-10,18,19);
      ctx.strokeRect(x-9,y-10,18,19);
    }
  }
  function tag(enemy,glyph,color,height=.47) {
    const [x,y]=point(enemy.x,enemy.z,enemy.y+height);
    ctx.font='bold 16px system-ui';
    ctx.textAlign='center';
    ctx.strokeStyle='#432c23';
    ctx.lineWidth=3;
    ctx.strokeText(glyph,x,y);
    ctx.fillStyle=color;
    ctx.fillText(glyph,x,y);
  }
}

function renderFrame(now) {
  if (screen!=='battle' || !board) return;
  const dt=clock?now-clock:0;
  clock=now;
  const state=game.state;
  const learning=game.battle.index===0 && state.tick===0 && !state.towers.length && !state.active;
  const previousWave=state.wave, previousActive=state.active;
  if (!stopped && !learning && !document.hidden) {
    carry+=Math.min(dt,120)*speed;
    const step=1000/HZ;
    while (carry>=step && state.status==='playing') {
      game.step();
      carry-=step;
    }
  }
  const canvas=app.querySelector('#battle-canvas');
  if (lastWidth!==canvas.clientWidth || lastHeight!==canvas.clientHeight) {
    lastWidth=canvas.clientWidth;
    lastHeight=canvas.clientHeight;
    plotControls();
  }
  deliverFeedback();
  board.draw(state,selectedPlot,stopped?1:Math.min(1,carry/(1000/HZ)));
  if (battleOverlay) drawBattleOverlay(battleOverlay,state);
  if (hudTick!==state.tick && (state.tick%4===0 || previousActive!==state.active)) {
    updateHUD(app,game);
    hudTick=state.tick;
  }
  if (state.status!=='playing') {
    finish();
    return;
  }
  if (previousWave!==state.wave || previousActive!==state.active) remember();
  reportPerf(dt);
  frame=requestAnimationFrame(renderFrame);
}

async function openBattle(index,checkpoint=null,{mode='campaign',hero=save.hero,restart=false}={}) {
  const battle=byBattle[index];
  const savedMode=checkpoint?.mode??'campaign';
  const requestedMode=checkpoint && compatible(checkpoint) && modeUnlocked(save,battle?.id,savedMode)?savedMode:mode;
  if (!battle || !['Under siege','Restored'].includes(status(save,index)) || !modeUnlocked(save,battle.id,requestedMode)) return;
  const choice=checkpoint?.hero??hero;
  const requestedHero=requestedMode==='two-spans'?TWO_SPANS_HERO:heroUnlocked(save,choice,battle.id)?choice:'corgi';
  selectedMode=requestedMode;
  heroChoice=requestedHero;
  leaveBattle(!restart);
  selected=index;
  selectedRegion=CAMPAIGN.findIndex(region=>region.battles.includes(battle.id));
  selectedPlot=null;
  aim=null;
  stopped=false;
  speed=1;
  clock=0;
  carry=0;
  lastWidth=0;
  lastHeight=0;
  hudTick=-1;
  perf=startPerf();
  let recovered=false;
  game=null;
  if (checkpoint?.id===battle.id && savedMode===requestedMode && (checkpoint.hero??'corgi')===requestedHero && compatible(checkpoint)) {
    try {game=replay(battle,checkpoint)} catch {recovered=true}
  } else recovered=!!checkpoint;
  if (!game || game.state.status!=='playing') {
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    game=createBattle(battle,seed,{mode:requestedMode,hero:requestedHero});
  }
  sound.reset();
  haptics.reset();
  sound.selectKingdom(battle.kingdom);
  sound.setActive(true);
  setScreen('battle',battleScreen(game));
  battleOverlay=app.querySelector('#battle-overlay');
  const token=activeBuild;
  const canvas=app.querySelector('#battle-canvas');
  updateHUD(app,game);
  announce('Setting up the diorama…');
  if (restart) remember();
  const graphics=await showBoard(canvas,game,{
    high:save.settings['High graphics'],
    patterns:save.settings['Patterned routes'],
    fallback:drawFallback,
    onFallback(){
      if (token!==activeBuild) return;
      canvas.classList.add('unavailable-canvas');
      app.querySelector('#fallback-art').hidden=false;
    },
  });
  if (token!==activeBuild) {
    graphics.dispose();
    return;
  }
  board=graphics;
  const startNote=recovered?'The previous checkpoint could not resume. Town progress is saved.':
    game.battle.index===0 && game.state.tick===0?'Choose a plot to build your first Archer Post.':
      game.battle.id==='cider-turn' && game.state.tick===0?'Mage Tower is available. Magic bypasses physical armour.':'';
  announce(startNote);
  plotControls();
  remember();
  frame=requestAnimationFrame(renderFrame);
}

function showOptions() {
  openDialog('Options',options(save.settings)+`<div class="actions">
    ${save.previewFullGame&&screen!=='battle'?button('preview-signout','Clear preview access'):''}
    ${button('close-options','Back','accent')}</div>`);
}

function changeRegion(index,action) {
  if (index<0 || index>2) return;
  selectedRegion=index;
  navigate('atlas');
  if (action==='list') app.querySelector('#region-list').focus();
  else focusAction(action??`region-${index}`);
}

function retry() {
  dialog.close();
  const index=game.battle.index;
  void openBattle(index,null,{mode:game.battle.mode,hero:game.kit.hero,restart:true});
}

function submitAim(position,focus=false) {
  if (command({type:aim,point:position,plotId:selectedPlot??undefined})) {
    aimAt(null);
    closePlot(focus);
  }
}

function showOffer() {
  if (!save.stars['rat-king']) return;
  openDialog('Full Game preview',`<p>${FULL_GAME.regions.join(' and ')} · ${FULL_GAME.regions.length*FULL_GAME.battlesPerRegion} planned battles</p>
    <p>One-time unlock · ${FULL_GAME.usdPrice} in this preview. The preview includes both paid chapters.</p>
    <div class="actions">${button('offer-continue','Preview purchase','accent')}
    ${button('offer-restore','Preview restore')}${button('close-dialog','Close')}</div>`);
}

function enterAdultCheck(action) {
  if (!save.stars['rat-king']) return;
  offeredAction=action;
  openDialog('For grown-ups',`<form id="offer-answer"><label for="answer">What is 27 + 18?</label>
    <input id="answer" type="number" inputmode="numeric" required>
    <button class="accent" type="submit">Continue</button>
    ${button('offer-back','Back')}<p id="offer-message" role="status"></p></form>`);
}

dialog.addEventListener('submit',event=>{
  if (event.target.id!=='offer-answer') return;
  event.preventDefault();
  if (dialog.querySelector('#answer').value!=='45') {
    dialog.querySelector('#offer-message').textContent='Try again.';
    return;
  }
  if (offeredAction==='restore' && !save.previewReceipt) {
    openDialog('Restore preview',`<p>No saved preview unlock was found on this device.</p>${button('offer-back','Back','accent')}`);
    return;
  }
  save.previewReceipt=true;
  save.previewFullGame=true;
  writeSave(save);
  openDialog('Honey Harbour preview unlocked',
    `<p>This development unlock is saved on this browser. No store transaction occurred.</p>
    <div class="actions">${button('chapter-honey','Open harbour','accent')}${button('close-dialog','Close')}</div>`);
});

function suggestedHero(id) {
  if (id==='granary'&&!save.stars.granary) return 'waffle';
  if (id==='lamp-shore'&&!save.stars['lamp-shore']) return 'bark';
  if (id==='pepper-terraces'&&!save.stars['pepper-terraces']) return 'mabel';
  return heroUnlocked(save,save.hero,id)?save.hero:'corgi';
}

function chooseChapter(ids) {
  const index=nextBattle(save,ids);
  if (index<0) return;
  selected=index;
  selectedMode='campaign';
  heroChoice=suggestedHero(BATTLE_IDS[index]);
  navigate('map');
}

const actions={
  home:()=>navigate('home'), atlas:()=>navigate('atlas'),map:()=>navigate('map'),
  'chapter-bakery':()=>chooseChapter(BAKERY_IDS),
  'chapter-honey':()=>chooseChapter(HONEY_IDS),
  'chapter-ridge':()=>chooseChapter(RIDGE_IDS),
  'preview-signout':()=>{
    save.previewFullGame=false;
    save.hero=heroUnlocked(save,save.hero)?save.hero:'corgi';
    if ([...HONEY_IDS,...RIDGE_IDS].includes(save.battle?.id)) save.battle=null;
    writeSave(save);
    chooseChapter(BAKERY_IDS);
  },
  'previous-region':()=>changeRegion(selectedRegion-1,'previous-region'),
  'next-region':()=>changeRegion(selectedRegion+1,'next-region'),
  play:()=>{
    const savedIndex=BATTLE_IDS.indexOf(save.battle?.id);
    const resume=savedIndex>=0 && ['Under siege','Restored'].includes(status(save,savedIndex));
    const index=resume?savedIndex:nextBattle(save);
    void openBattle(index,resume?save.battle:null,{hero:suggestedHero(BATTLE_IDS[index])});
  },
  start:()=>void openBattle(selected,null,{mode:selectedMode,hero:heroChoice}),
  next:()=>{const index=game.battle.index+1;void openBattle(index,null,{hero:suggestedHero(BATTLE_IDS[index])})},
  retry,pause,resume,
  'restart-dialog':()=>openDialog('Restart battle?',`<p>This resets the current battle and keeps your town progress.</p>
    <div class="actions">${button('retry','Restart','accent')}${button('pause','Back')}</div>`),
  speed:()=>{
    speed=speed===1?2:1;
    app.querySelector('[data-action="speed"]').textContent=`${speed}×`;
    if (!perf?.result) perf=startPerf();
  },
  'close-plot':()=>{aimAt(null);closePlot(true)},
  priority:()=>{
    if (command({type:'priority',plotId:selectedPlot,priority:nextPriority(game,selectedPlot)})) {
      app.querySelector('#plot-menu').innerHTML=plotMenu(game,selectedPlot);
      focusAction('priority');
    }
  },
  'bark-priority':()=>{
    const tower=game.state.towers.find(item=>item.plotId===selectedPlot);
    const priority=tower?.barkPriority==='strongest'?'first':'strongest';
    if (command({type:'bark-priority',plotId:selectedPlot,priority})) {
      app.querySelector('#plot-menu').innerHTML=plotMenu(game,selectedPlot);
      focusAction('bark-priority');
    }
  },
  'mage-paths':()=>{
    app.querySelector('#plot-menu').innerHTML=plotMenu(game,selectedPlot);
    app.querySelector('.radial [data-action^="mage-path-"]')?.focus();
  },
  upgrade:()=>{if (command({type:'upgrade',plotId:selectedPlot})) closePlot(true)},
  sell:()=>{if (command({type:'sell',plotId:selectedPlot})) closePlot(true)},
  wave:()=>{if(command({type:'wave'}) && selectedPlot) closePlot()},
  options:showOptions,
  'close-options':()=>screen==='battle'?pause():dialog.close(),
  'close-dialog':()=>dialog.close(),
  heroes:()=>openDialog('Heroes',Object.entries(HEROES).map(([key,hero])=>
    `<p><strong>${hero.name}</strong> · ${heroUnlocked(save,key)?hero.skill:key==='mabel'?'Available at Pepper Terraces':key==='bark'?'Available at Lamp Shore':'Available at Granary'}</p>`).join('')+
    button('close-dialog','Close','accent')),
  bestiary:()=>openDialog('Bestiary',`<p>${save.seen.length} of ${Object.keys(ENEMIES).length} foes discovered</p>
    ${save.seen.map(key=>{const enemy=ENEMIES[key];return `<p><strong>${enemy.name}</strong> · ${enemy.sapper?'Marks a ranged tower before jamming it · block with Barracks or defeat it during the warning':enemy.lands?'Air threat · briefly lands on Ridge Span, where Barracks and Bombards can engage':enemy.flying?'Air threat · use Archers or Waffle':enemy.boss?'Rallies escorts at half health':enemy.haste?'Speeds nearby ground allies':enemy.magicResist>.40?'Magic resistant · try physical shots':enemy.armour?'Armoured · try magic':'Ground threat'}</p>`}).join('')}
    ${button('close-dialog','Close','accent')}`),
  offer:showOffer,
  'offer-continue':()=>enterAdultCheck('purchase'),
  'offer-restore':()=>enterAdultCheck('restore'),
  'offer-back':showOffer,
};

document.addEventListener('click',({target,clientX,clientY})=>{
  hideInspection();
  const control=target.closest('[data-action]');
  if (!control) {
    if (screen==='battle' && board && !stopped && target.closest('#board') && !target.closest('.radial')) {
      if (aim) submitAim(board.worldAt(clientX,clientY));
      else if (selectedPlot) closePlot();
    }
    return;
  }
  if (control.disabled) return;
  const action=control.dataset.action;
  if (action.startsWith('town-')) {
    selected=Number(action.slice(5));
    selectedMode='campaign';
    heroChoice=suggestedHero(BATTLE_IDS[selected]);
    navigate('map');
    focusAction(action);
  } else if (action.startsWith('mode-')) {
    const mode=action.slice(5);
    if (!modeUnlocked(save,BATTLE_IDS[selected],mode)) return;
    selectedMode=mode;
    navigate('map');
    focusAction(action,false);
  } else if (action.startsWith('hero-')) {
    const hero=action.slice(5);
    if (!heroUnlocked(save,hero,BATTLE_IDS[selected])) return;
    heroChoice=hero;
    if (heroUnlocked(save,hero)) {
      save.hero=hero;
      writeSave(save);
    }
    navigate('map');
    focusAction(action,false);
  } else if (action.startsWith('region-')) changeRegion(Number(action.slice(7)));
  else if (action.startsWith('plot-') && board && !stopped) {
    const plot=action.slice(5);
    if (plot===selectedPlot) {
      closePlot();
      return;
    }
    selectedPlot=plot;
    aimAt(null);
    app.querySelector('#plot-menu').innerHTML=plotMenu(game,selectedPlot);
    plotControls();
    app.querySelector('.radial button:not([disabled])')?.focus();
  } else if (action.startsWith('build-')) {
    if (command({type:'build',tower:action.slice(6),plotId:selectedPlot})) closePlot(true);
  } else if (action.startsWith('mage-path-')) {
    const group=action.slice(10);
    app.querySelector('#plot-menu').innerHTML=plotMenu(game,selectedPlot,group);
    app.querySelector('.radial button:not([disabled])')?.focus();
  } else if (action.startsWith('specialise-')) {
    if (command({type:'specialise',plotId:selectedPlot,branch:action.slice(11)})) closePlot(true);
  } else if (action.startsWith('route-')) command({type:'route',route:action.slice(6)});
  else if (['rally','bark-aim','watch-aim','sigil-aim','move-hero','charge','trebuchet','vanguard'].includes(action) && board && !stopped) {
    app.querySelector('#plot-menu').innerHTML='';
    aimAt(action);
  } else actions[action]?.();
});

document.addEventListener('change',({target})=>{
  if (target.id==='region-list') changeRegion(Number(target.value),'list');
  if (!target.dataset.setting) return;
  save.settings[target.dataset.setting]=target.checked;
  if (['Music','Effects'].includes(target.dataset.setting)) sound.setActive();
  app.classList.toggle('big',save.settings['Big text']);
  board?.settings?.(save.settings['High graphics'],save.settings['Patterned routes']);
  if (board) plotControls();
  writeSave(save);
});

dialog.addEventListener('cancel',event=>{
  if (screen==='battle' && stopped) {
    event.preventDefault();
    resume();
  }
});
document.addEventListener('visibilitychange',()=>{
  if (screen==='battle' && document.hidden && game?.state.status==='playing') pause();
});
window.addEventListener('pagehide',()=>{
  if (screen==='battle' && game?.state.status==='playing') remember();
});
document.addEventListener('keydown',event=>{
  if (screen!=='battle' || !board || stopped) return;
  if (event.key==='Escape') {
    if (inspectionPlot) {
      hideInspection();
      return;
    }
    if (aim || selectedPlot) {
      aimAt(null);
      closePlot(true);
      hideInspection();
    }
    return;
  }
  if (!aim || event.target.id!=='board') return;
  const directional=['bark-aim','watch-aim','sigil-aim'].includes(aim);
  if (directional && event.key.startsWith('Arrow')) {
    const tower=game.state.towers.find(tower=>tower.plotId===selectedPlot);
    const dx=Number(event.key==='ArrowRight')-Number(event.key==='ArrowLeft');
    const dz=Number(event.key==='ArrowDown')-Number(event.key==='ArrowUp');
    if (tower && (dx || dz)) {
      event.preventDefault();
      submitAim({x:tower.x+dx,z:tower.z+dz},true);
    }
    return;
  }
  if (event.key==='Enter') {
    const selected=game.state.towers.find(tower=>tower.plotId===selectedPlot);
    const point=aim==='rally'&&selected ? selected.rally :
      game.state.enemies[0]??game.paths[game.state.route].at(game.paths[game.state.route].length*.55);
    submitAim(point,directional);
  }
});

async function loadChapter(ids) {
  return Promise.all(ids.map(async id=>{
    const path=`data/battles/${id}.json`;
    try {
      return await loadAsset(path,'json');
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      return loadAsset(path,'json');
    }
  }));
}

try {
  for (const region of CAMPAIGN) byBattle.push(...await loadChapter(region.battles));
  const priorDiscoveries=byBattle.filter(battle=>save.stars[battle.id])
    .flatMap(battle=>battle.waves.flatMap(wave=>wave.groups.map(group=>group.enemy)));
  const seen=[...new Set([...save.seen,...priorDiscoveries])];
  if (seen.length!==save.seen.length) {
    save.seen=seen;
    writeSave(save);
  }
  navigate(location.hash==='#map'?'map':location.hash==='#atlas'?'atlas':'home');
} catch (error) {
  app.innerHTML='<section class="panel"><h2>Unable to load the preview</h2><p>Reload to try again.</p></section>';
  app.removeAttribute('aria-busy');
  console.error(error);
}
