import {availableBranches, branchFromTier, BATTLE_IDS, ELEMENT_GROUPS, ENEMIES, HEROES, MODE_LABELS, TOWERS, towerTier, TWO_SPANS_GOAL} from './data/content.js';
import {HZ,firingAura} from './engine.js';
import {towerDisplay,towerMarkers} from './tower-display.js';
import {PRIORITIES} from './targeting.js';

export function button(action,label,classes='',extra='') {
  return `<button type="button" data-action="${action}" class="${classes}" ${extra}>${label}</button>`;
}

export function home(resumable) {
  return `<div class="hero"><h1 class="brand">Pantry<br>Ramparts</h1><p class="subtitle">Tower Defense</p>
    <nav class="home-grid" aria-label="Main menu">${button('play',resumable?'Resume battle':'Play','accent')}
    ${button('map','Kingdom Map')}${button('heroes','Heroes')}${button('bestiary','Bestiary')}${button('options','Options')}</nav></div>`;
}

export function battleScreen(game) {
  const plots=game.battle.plots.map((plot,i)=>button(`plot-${plot.id}`,'<span aria-hidden="true">+</span>', 'plot',
    `aria-label="Build plot ${i+1}, empty" aria-pressed="false"`)).join('');
  const gate=game.battle.routingGate;
  const hero=HEROES[game.kit.hero];
  return `<header class="topbar">${button('speed','1×','flat','aria-label="Change speed"')}
    <div class="readout"><span class="pill location">${game.battle.name}${game.battle.mode?` · ${MODE_LABELS[game.battle.mode]}`:''}</span>
    <span class="pill">♥ <strong id="hearts"></strong></span><span class="pill">Gold <strong id="gold"></strong></span>
    <span class="pill" id="wave-count"></span></div>${button('pause','Pause','flat')}</header>
    <section class="board" id="board" aria-label="Battlefield">
      <img id="fallback-art" hidden alt="" src="assets/art/${game.battle.id.replaceAll('-','_')}-board.webp">
      <canvas id="battle-canvas" aria-hidden="true"></canvas>
      ${game.kit.bark_towerBranches?'<canvas id="battle-overlay" aria-hidden="true"></canvas>':''}
      <div id="fallback-route" aria-hidden="true"></div><div id="actors" aria-hidden="true"></div><div id="plots">${plots}</div>
      <div id="plot-menu"></div><aside id="tower-inspection" role="tooltip" hidden></aside><p class="game-status" id="game-status" role="status"></p>
      <p class="bookmark" id="aim-note"></p><span class="perf-status" id="perf-status" hidden></span>
    </section>
    <footer class="battle-footer">
      <div class="actions-left">${button('charge',hero.skill,'secondary')}
        ${button(game.kit.trebuchet?'trebuchet':'move-hero',game.kit.trebuchet?'Trebuchet':'Move hero')}${game.kit.trebuchet?button('move-hero','Move hero','flat'):''}
        ${game.kit.vanguard?button('vanguard','Vanguard','flat'):''}</div>
      <div class="route-box"><div class="pill" id="preview"></div>${game.battle.mode==='two-spans'?'<div id="sapper-alert" class="sapper-alert" role="status"></div>':''}${gate?'<div class="route-note" id="route-note"></div>':''}${gate?`<div class="route-actions" role="group" aria-label="Ground route" aria-describedby="route-note">
        ${[gate.groundPathA,gate.groundPathB].map((route,index)=>
          button(`route-${route}`,`${index?'◆':'●'} ${gate.labels?.[route]??(index?'Bridge Lane':'Mill Lane')}`,'',
            `aria-pressed="${route===gate.initial}"`)).join('')}</div>`:''}</div>
      ${button('wave','Send wave','accent')}
    </footer>`;
}

export function inspectTower(game,tower) {
  const {spec,label,role}=towerDisplay(tower);
  const aura=firingAura(game.state.towers,tower,game.state.feast);
  const detail=tower.tower==='bark_tower'?(spec.stagger?'Ground only · bosses keep moving':
    tower.barkPriority==='strongest'?'Strongest · needs nearby allies':'Lead · needs nearby allies'):
    spec.aura?`+${Math.round(spec.aura*100)}% nearby firing speed`:
    aura?`+${Math.round(aura*100)}% firing speed`:
    tower.tower==='barracks'?`${tower.soldiers.filter(soldier=>soldier.hp>0).length} holding the line`:
    spec.beam?'Strongest target · keeps its lock':`Priority ${tower.priority}`;
  return {label,role,detail};
}

export function plotMenu(game,id,elementGroup=null) {
  const placed=game.state.towers.find(tower=>tower.plotId===id);
  if (!placed) return `<section class="panel radial" aria-label="Build tower">
    <p>Choose a tower</p>${game.kit.towers.map(key=>button(`build-${key}`,
      `${TOWERS[key].name} · ${TOWERS[key].cost}`,'',game.state.gold<TOWERS[key].cost?'disabled':'')).join('')}
    ${button('close-plot','Close')}</section>`;
  const {label,role,detail}=inspectTower(game,placed);
  const nextTier=placed.tier+1;
  const upgrade=nextTier<=game.kit.maxTier && TOWERS[placed.tower][`tier${nextTier}`];
  const branchChoice=placed.tier===branchFromTier(placed.tower)?availableBranches(game.kit,placed.tower):null;
  const disciplines=branchChoice && placed.tower==='mage' && game.kit.elementalMage;
  const physical=branchChoice && placed.tower==='archer' && game.kit.physicalArcher;
  const archerGroups={
    'archer-classic':{name:'Classic Archer',keys:['repeater','longbow']},
    'archer-mastery':{name:'Archer Mastery',keys:['longbow_watch','metal_tip']},
  };
  const groups=disciplines?ELEMENT_GROUPS:physical?archerGroups:null;
  const group=groups && Object.hasOwn(groups,elementGroup)?groups[elementGroup]:null;
  const choices=group?group.keys.map(key=>[key,branchChoice[key]]):Object.entries(branchChoice??{});
  const comparison=([key,item])=>button(`specialise-${key}`,
    `${item.name} · ${item.cost}<small>${towerMarkers[key].role}${groups?` · Reach ${item.range.toFixed(2)}`:''}</small>`,'branch-choice',
    game.state.gold<item.cost?'disabled':'');
  if (group) return `<section class="panel radial" aria-label="${group.name} paths">
    <p><strong>${group.name} · Tier 4</strong><br>Choose one path for this tower.</p>
    ${choices.map(comparison).join('')}${button('mage-paths','Back')}${button('close-plot','Close')}</section>`;
  return `<section class="panel radial" aria-label="Tower actions">
    <p><strong>${label}</strong><br>${role}${detail?` · ${detail}`:''}</p>
    ${groups?'<small class="tower-path-hint">Choose a Tier 4 path</small>':''}
    ${upgrade?button('upgrade',`${upgrade.name??`Tier ${nextTier}`} · ${upgrade.cost}`,'',game.state.gold<upgrade.cost?'disabled':''):''}
    ${groups?Object.entries(groups).map(([key,item])=>button(`mage-path-${key}`,item.name)).join(''):
      choices.map(comparison).join('')}
    ${placed.branch==='longbow_watch'?button('watch-aim','Aim watch arc'):''}
    ${placed.branch==='sigil_lens'?button('sigil-aim','Aim sigil strip'):''}
    ${placed.tower==='bark_tower'?
      button('bark-aim','Aim bark')+(placed.tier>=2 && placed.branch!=='bulldog'
        ?button('bark-priority',placed.barkPriority==='strongest'?'Target · Strongest':'Target · Lead','',
          `aria-label="Change bark target, currently ${placed.barkPriority==='strongest'?'Strongest':'Lead'}"`):''):
      placed.tower==='banquet'||towerTier(placed.tower,placed.tier,placed.branch).beam?'':button(placed.tower!=='barracks'?'priority':'rally',placed.tower!=='barracks'?'Change priority':'Set rally point')}
    ${button('sell','Sell tower')}${button('close-plot','Close')}</section>`;
}

export function nextPriority(game,id) {
  const current=game.state.towers.find(tower=>tower.plotId===id)?.priority;
  return PRIORITIES[(PRIORITIES.indexOf(current)+1)%PRIORITIES.length];
}

const harbourRewards={
  'honey-quay':'Quay secured · Tier 4 Archer branches',
  'lamp-shore':'Lamp Shore restored · Bark-B-Q unlocked',
  'ferry-steps':'Ferry steps secured · Call the Vanguard unlocked',
  'barrel-yard':'Barrel yard reopened · Bombard unlocked',
  'market-pier':'Market reopened · Banquet Hall unlocked',
  'gullbeak-road':'Lighthouse lit · Ferry Steps challenges available',
  'pepper-terraces':'Terraces saved · Mabel Crumb unlocked',
  'drawbridge-pass':'Crossing reopened · Ridge and Ravine spans secured',
  'ember-market':'Ember Market restored · Burnt Toast Knight discovered',
  'spire-quarry':'Quarry restored · Frost Obelisk and Sunbeam Spire unlocked',
  'baron-outpost':'Outpost reclaimed · Iron challenge preview',
  'baron-hold':'Chilli Ridge restored · Drawbridge Pass challenges available',
};

export function results(game, firstClear, bestWave, previewAccess, twoSpansBest) {
  const {state,battle}=game;
  const won=state.status==='won';
  const campaign=!battle.mode;
  const endless=battle.mode==='endless';
  const winHeading=battle.id==='baron-hold'?'Stale Baron defeated':battle.id==='gullbeak-road'?'Captain Gullbeak defeated':battle.id==='rat-king'?'Rat King defeated':firstClear?`${battle.name} restored`:`${battle.name} defended`;
  if (endless) return `<section class="panel">
    <h2>Endless results</h2><p>Waves cleared · ${state.survived} · Best ${bestWave}</p>
    <div class="actions">${button('map','Kingdom Map')}${button('retry','Retry','accent')}</div></section>`;
  return `<section class="panel">
    ${won?`<div class="stars" aria-label="${state.stars} stars">${'★'.repeat(state.stars)}${'☆'.repeat(3-state.stars)}</div>`:''}
    <h2>${won?(campaign?winHeading:`${MODE_LABELS[battle.mode]} cleared`):'The Keep fell'}</h2>
    ${battle.mode==='two-spans' && twoSpansBest?`<p>Best · ${twoSpansBest} hearts${twoSpansBest>=TWO_SPANS_GOAL?' · Two Spans medal earned':''}</p>`:''}
    <p>${won?`${state.hearts} Keep hearts remaining`:'Try a plot with more road coverage or move your hero earlier.'}</p>
    ${won&&campaign&&battle.id==='bakery-bridge'?'<p>The gate is open. Cider Turn is now available.</p>':''}
    ${won&&campaign&&battle.id==='cider-turn'?'<p>Orchard restored · Mage Tower and Tier 2 unlocked.</p>':''}
    ${won&&battle.id==='granary'?'<p>Granary supplied · Belgian Waffle and Tier 3 unlocked.</p>':''}
    ${won&&battle.id==='rat-king'?'<p>Bakery Hills restored · Bakery Bridge challenges and Endless available.</p>':''}
    ${won&&campaign&&harbourRewards[battle.id]?`<p>${harbourRewards[battle.id]}</p>`:''}
    <div class="actions">${button('map','Kingdom Map')}${button('retry','Retry')}
      ${won&&campaign&&battle.index+1<BATTLE_IDS.length&&(battle.id!=='rat-king'||previewAccess)?button('next','Next battle','accent'):''}
      ${won&&battle.id==='rat-king'?button('offer','See Full Game','accent'):''}</div></section>`;
}

export function options(settings) {
  return `<div class="settings">${Object.entries(settings).map(([key,value])=>
    `<label><input data-setting="${key}" type="checkbox" ${value?'checked':''}>${key}</label>`).join('')}</div>`;
}

export function updateHUD(app,game) {
  const {state}=game;
  const label=(name,text)=>{const e=app.querySelector(name); if(e&&e.textContent!==text)e.textContent=text};
  const control=(action)=>app.querySelector(`[data-action="${action}"]`);
  label('#hearts',String(state.hearts));
  label('#gold',String(state.gold));
  const endless=game.battle.mode==='endless';
  const waveNumber=state.active?state.wave:state.wave+1;
  label('#wave-count',endless?`Wave ${waveNumber} · Endless`:`Wave ${Math.min(waveNumber,game.battle.waves.length)}/${game.battle.waves.length}`);
  const boss=state.enemies.find(enemy=>ENEMIES[enemy.type].boss);
  const bossRally=boss?.rallyTick!=null && state.tick-boss.rallyTick<HZ*2;
  const bossNote=boss?` · ${ENEMIES[boss.type].name} ${bossRally?'rallies escorts':Math.ceil(100*boss.hp/boss.maxHP)+'%'}`:'';
  const preview=game.preview();
  const notes=preview.map(group=>`${group.count} ${ENEMIES[group.enemy].name}${group.count===1?'':'s'}`).join(' · ');
  const route=state.active?state.waveRoute:state.route;
  const routeTitle=game.battle.routingGate?.labels?.[route]??(route==='mill'?'Mill Lane · Archer coverage':route==='bridge'?'Bridge Lane · Barracks choke':'Ground lane');
  const gate=game.battle.routingGate;
  const laneState=gate?(state.active?'Active: ':'Next: '):'';
  const moths=state.enemies.filter(enemy=>enemy.mothPhase);
  const mothNote=moths.some(enemy=>enemy.mothPhase==='grounded')?' · Crumb Moth grounded':
    moths.some(enemy=>enemy.mothPhase==='descending')?' · Crumb Moth descending':'';
  const arcaneNote=state.enemies.some(enemy=>state.tick<(enemy.silencedUntil??0))?' · Support cast interrupted':
    state.enemies.some(enemy=>enemy.beatAt!==undefined)?' · Crow Drummer winding up':'';
  label('#preview',state.active?`${laneState}${routeTitle}${bossNote}${mothNote}${arcaneNote}`:`${laneState}${routeTitle} · ${notes}`);
  if (game.battle.mode==='two-spans') {
    const mark=state.enemies.find(enemy=>enemy.sapperMark)?.sapperMark;
    let alert='';
    for (const [index,plot] of game.battle.plots.entries()) {
      const tower=state.towers.find(item=>item.plotId===plot.id);
      const status=mark?.plotId===plot.id?'Marked':(tower?.jamUntil??0)>state.tick?'Jammed':'';
      const item=control(`plot-${plot.id}`);
      if (item.getAttribute('data-sapper-status')!==(status||null)) {
        if (status) item.setAttribute('data-sapper-status',status);
        else item.removeAttribute('data-sapper-status');
      }
      if (status) {
        const name=towerDisplay(tower).label;
        alert=status==='Marked'?`Sapper marks ${name} · plot ${index+1} · block or defeat it`:
          `${name} jammed · plot ${index+1}`;
      }
    }
    label('#sapper-alert',alert);
  }
  if (gate) {
    const hasMoth=moths.length || (!state.active && preview.some(group=>group.enemy==='crumb_moth'));
    const air=hasMoth?' · Crumb Moths land on Ridge Span':
      game.battle.paths.some(path=>path.flying)?' · Air route stays fixed':'';
    const sapper=!state.active && preview.some(group=>group.enemy==='lantern_sapper')?' · Barracks can stop tower jams':'';
    label('#route-note',state.active?`Gate locked until the wave clears${air}`:`Choose the next ground lane${sapper||air}`);
  }
  for (const id of gate?[gate.groundPathA,gate.groundPathB]:[]) {
    const item=control(`route-${id}`);
    if (!item) continue;
    item.disabled=!game.canSwitch();
    item.setAttribute('aria-pressed',String(route===id));
  }
  const wave=control('wave');
  wave.disabled=state.active;
  const seconds=Math.max(0,Math.ceil((state.nextAt-state.tick)/HZ));
  label('[data-action="wave"]',state.active?'Wave active':`Send wave · ${seconds}s`);
  for (const [id,ready,title] of [
    ['charge',state.hero.charge,HEROES[game.kit.hero].skill],
    ['trebuchet',state.powerReady,'Trebuchet'],
    ['vanguard',state.vanguardReady,'Vanguard'],
  ]) {
    const item=control(id);
    if (!item) continue;
    const remaining=Math.ceil((ready-state.tick)/HZ);
    item.disabled=remaining>0 || (id==='charge'&&state.hero.hp<=0);
    label(`[data-action="${id}"]`,remaining>0?`${title} · ${remaining}s`:title);
  }
}
