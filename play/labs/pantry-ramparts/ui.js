import {BATTLE_IDS, ENEMIES, TOWERS, towerTier} from './data/content.js';
import {HZ} from './engine.js';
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
  return `<header class="topbar">${button('speed','1×','flat','aria-label="Change speed"')}
    <div class="readout"><span class="pill location">${game.battle.name}</span>
    <span class="pill">♥ <strong id="hearts"></strong></span><span class="pill">Gold <strong id="gold"></strong></span>
    <span class="pill" id="wave-count"></span></div>${button('pause','Pause','flat')}</header>
    <section class="board" id="board" aria-label="Battlefield">
      <img id="fallback-art" hidden alt="" src="assets/art/${game.battle.id.replaceAll('-','_')}-board.webp">
      <canvas id="battle-canvas" aria-hidden="true"></canvas>
      <div id="actors" aria-hidden="true"></div><div id="plots">${plots}</div>
      <div id="plot-menu"></div><p class="game-status" id="game-status" role="status"></p>
      <p class="bookmark" id="aim-note"></p><span class="perf-status" id="perf-status" hidden></span>
    </section>
    <footer class="battle-footer">
      <div class="actions-left">${button('charge','Corgi · Shield','secondary')}
        ${button(game.kit.trebuchet?'trebuchet':'move-hero',game.kit.trebuchet?'Trebuchet':'Move Corgi')}${game.kit.trebuchet?button('move-hero','Move Corgi','flat'):''}</div>
      <div class="route-box"><div class="pill" id="preview"></div>${gate?`<div class="route-actions" aria-label="Next wave route">
        ${button('route-mill','● Mill Lane','', 'aria-pressed="true"')}${button('route-bridge','┄ Bridge Lane','','aria-pressed="false"')}</div>`:''}</div>
      ${button('wave','Send wave','accent')}
    </footer>`;
}

export function plotMenu(game,id) {
  const placed=game.state.towers.find(tower=>tower.plotId===id);
  if (!placed) return `<section class="panel radial" aria-label="Build tower">
    <p>Choose a tower</p>${game.kit.towers.map(key=>button(`build-${key}`,
      `${TOWERS[key].name} · ${TOWERS[key].cost}`,'',game.state.gold<TOWERS[key].cost?'disabled':'')).join('')}
    ${button('close-plot','Close')}</section>`;
  const spec=towerTier(placed.tower,placed.tier);
  const tier2=placed.tier===1 && game.kit.maxTier>=2 && TOWERS[placed.tower].tier2;
  return `<section class="panel radial" aria-label="Tower actions">
    <p>${spec.name} · Tier ${placed.tier}${placed.tower!=='barracks'?` · Priority ${placed.priority}`:''}</p>
    ${tier2?button('upgrade',`Tier 2 · ${tier2.cost}`,'',game.state.gold<tier2.cost?'disabled':''):''}
    ${button(placed.tower!=='barracks'?'priority':'rally',placed.tower!=='barracks'?'Change priority':'Set rally point')}
    ${button('sell','Sell tower')}${button('close-plot','Close')}</section>`;
}

export function nextPriority(game,id) {
  const current=game.state.towers.find(tower=>tower.plotId===id)?.priority;
  return PRIORITIES[(PRIORITIES.indexOf(current)+1)%PRIORITIES.length];
}

export function results(game, firstClear) {
  const {state,battle}=game;
  const won=state.status==='won';
  return `<section class="panel">
    ${won?`<div class="stars" aria-label="${state.stars} stars">${'★'.repeat(state.stars)}${'☆'.repeat(3-state.stars)}</div>`:''}
    <h2>${won?(firstClear?`${battle.name} restored`:`${battle.name} defended`):'The Keep fell'}</h2>
    <p>${won?`${state.hearts} Keep hearts remaining`:'Try a plot with more road coverage or rally Corgi earlier.'}</p>
    ${won&&battle.id==='bakery-bridge'?'<p>The gate is open. Cider Turn is now available.</p>':''}
    ${won&&battle.id==='cider-turn'?'<p>Orchard restored · Mage Tower and Tier 2 unlocked.</p>':''}
    <div class="actions">${button('map','Kingdom Map')}${button('retry','Retry')}${won&&battle.index+1<BATTLE_IDS.length?button('next','Next battle','accent'):''}</div></section>`;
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
  label('#wave-count',`Wave ${state.active?state.wave:Math.min(state.wave+1,game.battle.waves.length)}/${game.battle.waves.length}`);
  const notes=game.preview().map(group=>`${group.count} ${ENEMIES[group.enemy].name}${group.count===1?'':'s'}`).join(' · ');
  const route=state.active?state.waveRoute:state.route;
  const routeTitle=route==='mill'?'Mill Lane · Archer coverage':route==='bridge'?'Bridge Lane · Barracks choke':'Ground lane';
  label('#preview',state.active?`${routeTitle} · Wave active`:`${routeTitle} · ${notes}`);
  for (const id of ['mill','bridge']) {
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
    ['charge',state.hero.charge,'Corgi · Shield'],
    ['trebuchet',state.powerReady,'Trebuchet'],
  ]) {
    const item=control(id);
    if (!item) continue;
    const remaining=Math.ceil((ready-state.tick)/HZ);
    item.disabled=remaining>0 || (id==='charge'&&state.hero.hp<=0);
    label(`[data-action="${id}"]`,remaining>0?`${title} · ${remaining}s`:title);
  }
}
