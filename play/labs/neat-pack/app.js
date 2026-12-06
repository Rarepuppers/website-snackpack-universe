import { itemName, loadCatalogue } from './catalogue.js';
import { levels as worldOne } from './levels.js';
import { contentLevels } from './content-levels.js';
import { dailyLevel, dateKey, secretLevel } from './daily.js';
import { canLift, canUnpack, complete, drop, lift, liftBlocker, movePlaced, orient, preview,
  previewMove, score, undo, unpack } from './engine.js';
import { hint } from './solver.js';
import { readSave, restoreBoard, saveBoard, writeSave } from './save.js';
import { nativeSession } from './native.js';
import { PackingView } from './render3d.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const tray = byId('tray');
const feedback = byId('feedback');
const selectLevel = byId('level');
const ui = Object.fromEntries(['title','tip','goals','undo','turn','hint','peek','swivel','previous','next',
  'restart','remaining','cancel','sound','complete','rating','completion-title','completion-message','continue',
  'tip-item','incoming','dispatch','unload','parking','bays','series','host-portrait','hub','hub-panel',
  'world-map','daily','theme','keepsake','secret-progress','bonus','shelf-view','shelf-progress',
  'full-game','restore-game','privacy','finale-offer','native-home-actions','hub-play','hub-shelf',
  'shelf-section','piece-name','piece-pose','piece-grid'].map((id) => [id, byId(id)]));
const trayPrompt = 'Tap or drag a tray piece.';
const boardPrompt = 'Tap to lift. Drag to move.';
const placementPrompt = 'Tap the box to place.';
const repositionPrompt = 'Drag to a new spot.';
const glyphs = {
  onigiri:'🍙', cheese:'🧀', muffin:'🧁', yoghurt:'🥣', apple:'🍎', sandwich:'🥪', carrots:'🥕',
  granola:'🌾', grapes:'🍇', banana:'🍌', wrap:'🌯', cookiebox:'🍪', sushi:'🍣', croissant:'🥐',
  pretzel:'🥨', juice:'🧃',
};

function message(text, kind = '') {
  if (feedback.textContent !== text) feedback.textContent = text;
  if (feedback.dataset.kind !== kind) feedback.dataset.kind = kind;
}

async function start() {
  const catalogue = await loadCatalogue();
  const manifest = await fetch('./assets/manifest.json')
    .then((response) => response.ok ? response.json() : {}).catch(() => ({}));
  const view = new PackingView(canvas, manifest, ui.bays);
  const phases = {
    1:{ name:'Morning Bento', icon:'world_bakery' },
    2:{ name:'Fridge and Pantry', icon:'world_farm' },
    3:{ name:'Depot Dispatch', icon:'world_depot' },
  };
  const story = [...worldOne,...contentLevels];
  let daily = dailyLevel(dateKey(),catalogue);
  const levels = [...story,daily,secretLevel];
  const themes = (await Promise.all(Object.values(manifest.themes ?? {}).map(async (path) => {
    try {
      const response = await fetch(new URL(`./assets/${path}`,location.href));
      return response.ok ? await response.json() : null;
    } catch { return null; }
  }))).filter(Boolean);
  const secrets = ['secret_pick','secret_feather','secret_button'];
  const secretAt = ['w1-07','w2-09','w3-11'];
  const figureAt = ['w1-20','w1-10','w2-20','w3-20'];
  let activeTheme = null;
  let index = 0;
  let state;
  let selected = null;
  let moving = null;
  let rotation = 0;
  let tipped = false;
  let showingInbound = false;
  let cell = null;
  let proposalKey = '';
  let pointer = null;
  let multi = null;
  let peekLatched = false;
  let peekPress = null;
  let skipPeekClick = false;
  let muteClickUntil = 0;
  let storage;
  try { storage = window.localStorage; } catch { /* Storage may be disabled. */ }
  let appActive = true;
  let nativeReady = false;
  const native = await nativeSession(storage, (event,value) => {
    if (event==='active') appActive = value===true;
    if (!nativeReady) return;
    if (event==='access') {
      updateAccess();
      if (!allowed(state.level)) loadLevel(0,false,false);
      if (ui['hub-panel'].open) refreshHub();
    } else if (event==='active') {
      if (!appActive) {
        cancelGesture();
        endPeekPress();
        music?.pause();
        for (const player of players.values()) player.pause();
      } else updateMusic();
    } else if (event==='back') {
      if (ui['hub-panel'].open) ui['hub-panel'].close();
      else if (selected!==null) cancelSelection();
      else ui.hub.click();
    }
  });
  const save = readSave(storage, levels);
  const settings = save.settings;
  let music;
  let musicFile;
  let hinted = null;
  let finished = false;
  const touches = new Map();
  const players = new Map();
  const cueTurns = new Map();
  const gains = { pickup:.42, slide:.22, drop:.56, box_full:.48, lid_close:.48, secret_found:.5, unlock:.45 };
  let lastSlide = -Infinity;
  let sliding;
  let chimeTimer;

  function play(name, cue = name) {
    if (!settings.sound || !appActive) return;
    const entry = manifest.audio?.[name];
    const turn = cueTurns.get(name) ?? 0;
    const file = Array.isArray(entry) ? entry[turn % entry.length] : entry;
    if (!file) return;
    cueTurns.set(name,turn+1);
    if (!players.has(file)) {
      const audio = new Audio(new URL(`./assets/${file}`, location.href));
      audio.volume = gains[cue];
      players.set(file,audio);
    }
    const player = players.get(file);
    player.currentTime = 0;
    player.play().catch(() => {});
    return player;
  }

  function endSlide() {
    sliding?.pause();
    sliding = undefined;
    lastSlide = -Infinity;
  }

  function slide(target) {
    if (showingInbound) return;
    const moved = cell && target && (cell[0]!==target[0] || cell[1]!==target[1]);
    const result = at(target);
    const now = performance.now();
    if (!moved || result?.kind!=='fit' || now-lastSlide<220) return;
    sliding?.pause();
    sliding = play(`${state.items[selected].item.material}_slide`, 'slide');
    lastSlide = now;
  }

  function settleBox() {
    const closingState = state;
    const reduced = settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.closeLid(reduced ? 0 : 280, () => {
      if (state !== closingState || !finished) return;
      play('lid_close');
      if (state.level.world===3) view.loadTruck(reduced ? 0 : 420);
      clearTimeout(chimeTimer);
      chimeTimer = setTimeout(() => {
        if (state === closingState && finished) play('box_full');
      }, 140);
    });
  }

  function updatePiecePreview() {
    const grid = ui['piece-grid'];
    const entry = state.items[selected];
    if (!entry) {
      ui['piece-name'].textContent = showingInbound ? 'Lift exposed cargo' : 'Choose a piece';
      ui['piece-pose'].textContent = '';
      grid.replaceChildren();
      return;
    }
    const facing = (rotation - view.turn + 4) % 4;
    const { size:[width,depth,height], cells } = orient(entry.item,facing,tipped);
    const upright = entry.item.tags.includes('upright') && state.level.world > 1;
    const tilt = upright ? 'Upright only · ' : tipped ? 'Tipped · ' : '';
    ui['piece-name'].textContent = itemName(entry.prop);
    ui['piece-pose'].textContent = `${tilt}${facing * 90}° · ${height} high`;
    grid.style.gridTemplateColumns = `repeat(${width},9px)`;
    const squares = [];
    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++) {
        const square = document.createElement('span');
        const column = cells.filter(([a,b]) => a === x && b === z);
        square.classList.toggle('occupied',column.length > 0);
        square.classList.toggle('raised',column.some(([, ,y]) => y > 0));
        square.classList.toggle('anchor',x === 0 && z === 0);
        squares.push(square);
      }
    }
    grid.replaceChildren(...squares);
  }

  function tools() {
    ui.undo.disabled = !state.history.length;
    ui.turn.disabled = selected === null;
    ui.cancel.hidden = selected === null;
    ui.hint.disabled = finished;
    ui['tip-item'].hidden = state.level.world===1 || showingInbound;
    ui['tip-item'].disabled = selected === null || state.items[selected].item.tags.includes('upright');
    ui['tip-item'].setAttribute('aria-pressed',String(tipped));
    ui.peek.hidden = (showingInbound ? state.source : state).size[2] < 2;
    ui.dispatch.hidden = !state.source || finished;
    ui.incoming.setAttribute('aria-pressed',String(showingInbound));
    ui.incoming.textContent = showingInbound ? 'View destination' : `Incoming crate (${state.source?.placements.size ?? 0})`;
    if (state.source) {
      const occupied = new Set([...state.parked.values()].flatMap(({cells}) => cells.map(String))).size;
      ui.parking.textContent = `Side table ${occupied}/${state.level.sideTable[0]*state.level.sideTable[1]} cells`;
    }
    ui.bays.hidden = showingInbound || !state.level.container.zones;
    updatePiecePreview();
    ui.remaining.textContent = `${state.placements.size} / ${state.items.length} packed`;
    for (const button of tray.querySelectorAll('[data-item]')) {
      const id = Number(button.dataset.item);
      button.setAttribute('aria-pressed', String(id === selected));
      button.toggleAttribute('data-hint', id === hinted);
    }
  }

  function trayContents() {
    const entries = [];
    for (const { id, prop } of state.items) {
      if (state.placements.has(id) || (state.source && !state.parked.has(id))) continue;
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.item = String(id);
      const label = document.createElement('span');
      label.textContent = itemName(prop);
      const glyph = document.createElement('span');
      glyph.className = 'food-glyph';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = glyphs[prop] ?? '◼';
      button.append(glyph, label);
      li.append(button);
      entries.push(li);
      view.thumbnail(id).then((src) => {
        if (!src || !glyph.isConnected) return;
        const image = new Image();
        image.alt = '';
        image.draggable = false;
        image.src = src;
        glyph.replaceWith(image);
      });
    }
    tray.replaceChildren(...entries);
    tray.hidden = showingInbound;
    ui.unload.hidden = !showingInbound;
    if (showingInbound) {
      ui.unload.replaceChildren(...[...state.source.placements.keys()].map((id) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.unpack = id;
        button.textContent = itemName(state.items[id].prop);
        button.disabled = !canLift(state.source,id);
        button.setAttribute('aria-label',`Lift ${itemName(state.items[id].prop)}`);
        li.append(button);
        return li;
      }));
    }
    tools();
  }

  function resetSelection() {
    selected = null;
    moving = null;
    view.setMoving(null);
    rotation = 0;
    tipped = false;
    cell = null;
    proposalKey = '';
    clearHint();
    view.showGhost(null);
    tools();
  }

  function clearHint() {
    hinted = null;
    view.showObstruction(null);
  }

  function saveProgress(board = true, setting, theme = false) {
    saveBoard(save,state);
    writeSave(storage,save,levels,{ board,setting,theme });
    native?.send('save',JSON.stringify(save));
    selectLevel.options[index].textContent = levelLabel(levels[index]);
  }

  function levelLabel(level) {
    const best = (level.date ? save.daily[level.date] : save.stars[level.id]) ?? 0;
    return `${level.n ? `${level.n}. ` : ''}${level.title}${best ? ` · ${best}★` : ''}`;
  }

  function applySettings() {
    document.body.classList.toggle('left-handed',settings.leftHanded);
    document.body.classList.toggle('reduce-motion',settings.reducedMotion);
    document.body.classList.toggle('large-text',settings.largeText);
    ui.sound.setAttribute('aria-pressed',String(settings.sound));
    ui.sound.firstElementChild.src = `./assets/webp/ui/sound_${settings.sound ? 'on' : 'off'}.webp`;
  }

  function updateMusic() {
    const cue = ui['hub-panel'].open ? 'music_menu' : `music_world${state.level.world}`;
    const file = manifest.audio?.[cue];
    if (file !== musicFile) {
      music?.pause();
      music = null;
      musicFile = file;
    }
    if (!settings.music || !file || !appActive) { music?.pause(); return; }
    if (!music) {
      music = new Audio(new URL(`./assets/${file}`,location.href));
      music.loop = true;
      music.volume = .22;
    }
    if (music.paused) music.play().catch(() => {});
  }

  const premium = (level) => level===secretLevel || (level.world>1 && level.id!=='w2-01');
  const allowed = (level) => !native || native.fullGame || !premium(level);
  function offer(restore = false) {
    if (!native) return;
    cancelGesture();
    const worlds = Object.values(phases).slice(1).map(({name}) => name);
    const count = story.filter(premium).length;
    native.send(restore ? 'restore' : 'billing',{ worlds,count });
  }

  function updateAccess() {
    for (const [i,level] of levels.entries()) {
      const option = selectLevel.options[i];
      if (option) option.textContent = `${levelLabel(level)}${allowed(level) ? '' : ' · Full Game'}`;
    }
    ui['full-game'].hidden = !native || native.fullGame;
    ui['restore-game'].hidden = !native;
    ui.privacy.hidden = !native;
    ui['finale-offer'].hidden = !native || native.fullGame || !['w1-20','w2-01'].includes(state?.level?.id);
  }

  function nextIndex(delta) {
    const next = levels[index+delta];
    if (next && allowed(next) && !next.date && next.n && state.level.n && !state.level.date &&
        next.world===state.level.world) return index+delta;
    return null;
  }

  function syncBoard(mode = showingInbound, rebuild = false) {
    const changed = showingInbound!==mode;
    showingInbound = mode;
    const board = mode ? state.source : state;
    if (changed || rebuild) {
      view.setLevel(board,activeTheme);
      peekLatched = false;
      endPeekPress();
      updatePeek();
    }
    view.sync(board);
    trayContents();
  }

  function inspectCrate(mode) {
    if (!state.source || finished) return;
    cancelGesture();
    resetSelection();
    syncBoard(mode);
    message(mode ? 'Tap exposed cargo to lift it.' : 'Match cargo to its bay.');
  }

  function liftIncoming(id) {
    if (!canLift(state.source,id)) {
      message('Lift the cargo above this item first.','rule');
      return;
    }
    if (!unpack(state,id)) {
      message('The side table is full. Pack a parked item first.','rule');
      return;
    }
    resetSelection();
    syncBoard();
    play(`${state.items[id].item.material}_pickup`,'pickup');
    message(`${itemName(state.items[id].prop)} is on the side table.`);
    saveProgress();
  }

  const totalStars = () => story.reduce((sum,level) => sum+(save.stars[level.id] ?? 0),0);

  function setTheme(choice, shouldSave = false) {
    const next = themes.find(({id,unlockStars}) => id===choice && totalStars()>=unlockStars) ?? null;
    for (const token of Object.keys(activeTheme?.ui ?? {})) document.documentElement.style.removeProperty(token);
    activeTheme = next;
    for (const [token,value] of Object.entries(next?.ui ?? {})) {
      if (token.startsWith('--np-')) document.documentElement.style.setProperty(token,value);
    }
    save.theme = next?.id ?? '';
    if (shouldSave) {
      resetSelection();
      syncBoard(showingInbound,true);
      if (finished) view.closeLid(0);
      saveProgress(false,undefined,true);
    }
  }

  function updateKeepsake() {
    const secret = secrets[secretAt.indexOf(state.level.id)];
    const entry = manifest.secrets?.items?.[secret];
    ui.keepsake.hidden = !entry || save.secret.includes(secret);
    ui.keepsake.replaceChildren();
    ui.keepsake.dataset.secret = secret ?? '';
    if (!entry || ui.keepsake.hidden) return;
    ui.keepsake.textContent = '✧';
    view.assetThumbnail(entry.file).then((src) => {
      if (!src || ui.keepsake.dataset.secret!==secret) return;
      const image = new Image();
      image.src = src;
      image.alt = '';
      ui.keepsake.replaceChildren(image);
    });
  }

  let shelfRequest = 0;
  function refreshDaily() {
    const today = dateKey();
    if (daily.date===today) return;
    daily = dailyLevel(today,catalogue);
    levels[story.length] = daily;
    selectLevel.options[story.length].textContent = levelLabel(daily);
  }

  function refreshHub() {
    refreshDaily();
    const stars = totalStars();
    const trophies = Math.floor(story.filter(({id}) => save.stars[id]).length/5);
    const figures = Object.keys(manifest.figurines ?? {}).flatMap((key,index) =>
      save.stars[figureAt[index]] ? [{ key,index }] : []);
    ui['shelf-progress'].textContent = `${stars} / 180 stars · ${trophies} / 12 trophies · ${figures.length} / 4 drivers`;
    const request = ++shelfRequest;
    view.shelfImage({trophies,figures}).then((src) => {
      if (!src || request!==shelfRequest || !ui['hub-panel'].open) return;
      ui['shelf-view'].src = src;
      ui['shelf-view'].alt = `Cozy Shelf with ${trophies} trophies and ${figures.length} driver figurines`;
      ui['shelf-view'].hidden = false;
    }).catch(() => {});
    ui.theme.replaceChildren(new Option('Bakery Hills',''));
    for (const {id,name,unlockStars} of themes) {
      const option = new Option(stars>=unlockStars ? name : `${name} · ${unlockStars} stars`,id);
      option.disabled = stars<unlockStars;
      ui.theme.add(option);
    }
    ui.theme.value = save.theme;
    ui.daily.textContent = save.daily[daily.date] ? `Daily Puzzle · ${save.daily[daily.date]}★` : 'Daily Puzzle';
    ui['secret-progress'].textContent = `${save.secret.length} / 3 keepsakes found`;
    ui.bonus.hidden = save.secret.length!==secrets.length;
    if (!ui.bonus.hidden && !ui.bonus.querySelector('img')) {
      view.assetThumbnail(manifest.secrets?.box?.file).then((src) => {
        if (!src || ui.bonus.querySelector('img')) return;
        const image = new Image(38,28);
        image.alt = '';
        image.src = src;
        ui.bonus.prepend(image);
      });
    }
    ui['world-map'].replaceChildren(...Object.entries(phases).map(([world,{name,icon}]) => {
      const matching = story.map((level,i)=>({level,i})).filter(({level}) => level.world===Number(world));
      const first = matching.find(({level}) => allowed(level) && !save.stars[level.id]) ?? matching[0];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.levelIndex = first.i;
      const image = new Image(29,29);
      image.alt = '';
      image.src = `./assets/webp/ui/${icon}.webp`;
      const detail = document.createElement('small');
      detail.textContent = native && !native.fullGame && Number(world)>1 ?
        (Number(world)===2 ? 'Level 1 preview' : 'Full Game') :
        `${matching.filter(({level}) => save.stars[level.id]).length}/${matching.length} packed`;
      button.append(image,name,detail);
      return button;
    }));
  }

  const groupText = (group) => group[0] === group[1] ? `matching ${itemName(group[0]).toLowerCase()} pieces` :
    `${itemName(group[0]).toLowerCase()} and ${itemName(group[1]).toLowerCase()}`;

  function showResult(focus = false) {
    const rating = score(state);
    finished = true;
    const record = state.level.date ? save.daily : save.stars;
    const key = state.level.date ?? state.level.id;
    record[key] = Math.max(record[key] ?? 0,rating.stars);
    ui.rating.replaceChildren(...['packed','house','tidy'].map((key) => {
      const star = new Image(29,29);
      star.src = `./assets/webp/ui/star_${rating[key] ? 'on' : 'off'}.webp`;
      star.alt = '';
      return star;
    }));
    ui.rating.setAttribute('aria-label',`${rating.stars} of 3 stars`);
    ui['completion-title'].textContent = state.level.world===3 ? 'Loaded for dispatch' : 'All packed!';
    ui.complete.toggleAttribute('data-dispatch',focus && state.level.world===3);
    ui['completion-message'].textContent = [
      'Box packed', rating.house ? 'house rule met' : 'house rule missed',
      rating.tidy ? 'tidy group met' : 'tidy group missed',
    ].join(' · ');
    ui.continue.textContent = nextIndex(1)!==null ? 'Next level' : 'Replay this box';
    ui.complete.hidden = false;
    updateAccess();
    if (focus) ui.continue.focus();
    tools();
  }

  function loadLevel(number, restart = false, prompt = true) {
    const target = Math.max(0,Math.min(levels.length-1,number));
    if (!allowed(levels[target])) {
      if (prompt) offer();
      if (state) {
        selectLevel.value = String(index);
        return;
      }
      number = 0;
    }
    index = Math.max(0, Math.min(levels.length - 1, number));
    if (levels[index]===secretLevel && save.secret.length<secrets.length) index = 0;
    const level = levels[index];
    endSlide();
    clearTimeout(chimeTimer);
    state = restoreBoard(level,catalogue,restart ? undefined : save.boards[level.id]);
    pointer = null;
    multi = null;
    touches.clear();
    finished = false;
    ui.complete.hidden = true;
    selectLevel.value = String(index);
    ui.previous.disabled = nextIndex(-1)===null;
    ui.next.disabled = nextIndex(1)===null;
    ui.title.textContent = level.title;
    ui.series.textContent = `Neat Pack · ${level.date ? 'Daily Puzzle' : phases[level.world].name}`;
    ui['host-portrait'].src = `./assets/${manifest.hosts[level.host]}`;
    ui.tip.textContent = level.line;
    ui.goals.textContent = `${state.level.house.text} Let ${groupText(state.level.group)} touch.`;
    ui.bays.replaceChildren(...(level.container.zones ?? []).map(({category}) => {
      const item = document.createElement('li');
      item.dataset.category = category;
      item.textContent = category[0].toUpperCase() + category.slice(1);
      return item;
    }));
    const inbound = Boolean(state.source?.placements.size && !state.placements.size && !state.parked.size);
    syncBoard(inbound,true);
    resetSelection();
    updateKeepsake();
    if (complete(state)) {
      view.closeLid(0);
      showResult();
    }
    else message(inbound ? 'Lift cargo out of the incoming crate.' :
      state.placements.size ? boardPrompt : trayPrompt);
    saveProgress(restart);
    const url = new URL(location.href);
    url.searchParams.delete('daily');
    url.searchParams.delete('secret');
    url.searchParams.delete('world');
    url.searchParams.delete('level');
    if (level.date) url.searchParams.set('daily','1');
    else if (level===secretLevel) url.searchParams.set('secret','1');
    else {
      if (level.world!==1) url.searchParams.set('world',String(level.world));
      url.searchParams.set('level',String(level.n));
    }
    history.replaceState(null, '', url);
    if (music) updateMusic();
    updateAccess();
  }

  function choose(id) {
    if (!state.items[id] || state.placements.has(id) || state.source?.placements.has(id) || finished) return;
    if (showingInbound) inspectCrate(false);
    if (selected === id) return;
    selectPiece(id);
  }

  function selectPiece(id, pose) {
    selected = id;
    rotation = pose?.rotation ?? 0;
    tipped = pose?.tipped ?? false;
    cell = null;
    proposalKey = '';
    clearHint();
    view.showGhost(null);
    tools();
    message(moving === null ? placementPrompt : repositionPrompt);
    play(`${state.items[id].item.material}_pickup`, 'pickup');
  }

  function at(target, force = false) {
    cell = target;
    const key = `${selected}/${target}/${rotation}/${tipped}`;
    if (key === proposalKey && !force) return null;
    proposalKey = key;
    const probe = moving === null ? preview : previewMove;
    const result = showingInbound || selected === null || !target ? null :
      probe(state,selected,...target,rotation,tipped);
    view.showGhost(result);
    if (result) {
      message(result.kind === 'fit' ? (result.y ? `Fits on layer ${result.y + 1}` : 'Fits') : result.reason, result.kind);
    } else if (selected !== null) {
      message(moving === null ? placementPrompt : repositionPrompt);
    }
    return result;
  }

  function turn() {
    if (selected === null) return;
    rotation = (rotation + 1) % 4;
    updatePiecePreview();
    at(cell, true);
  }

  function showHint() {
    if (finished) return;
    cancelGesture();
    const result = hint(state);
    let preferred = result.move?.id;
    if (state.source?.placements.has(preferred)) {
      const {prop} = state.items[preferred];
      preferred = [...state.parked.keys()].find((id) => state.items[id].prop===prop) ?? preferred;
    }
    if (state.source?.placements.size && !state.parked.size) {
      if (!showingInbound) inspectCrate(true);
      const id = canUnpack(state,preferred) ? preferred :
        [...state.source.placements.keys()].find((item) => canUnpack(state,item));
      if (id !== undefined) {
        view.showObstruction(id);
        message(`Lift the outlined ${itemName(state.items[id].prop)} onto the side table.`, 'rule');
      }
      return;
    }
    if (result.move && !state.source?.placements.has(preferred)) {
      const move = { ...result.move,id:preferred };
      choose(move.id);
      hinted = move.id;
      rotation = move.rotation;
      tipped = !!move.tipped;
      at([move.x,move.z],true);
      tools();
      const snack = itemName(state.items[move.id].prop);
      message(`Try ${snack} on the dotted cells${move.y ? ' on the top layer' : ''}.`, 'fit');
      canvas.focus({ preventScroll: true });
    } else if (result.lift !== undefined) {
      if (showingInbound) inspectCrate(false);
      resetSelection();
      view.showObstruction(result.lift);
      const snack = itemName(state.items[result.lift].prop);
      message(`Try lifting the outlined ${snack} to make room.`, 'rule');
    } else if (state.source?.placements.size) {
      const id = canUnpack(state,preferred) ? preferred :
        [...state.source.placements.keys()].find((item) => canUnpack(state,item));
      if (id !== undefined) {
        if (!showingInbound) inspectCrate(true);
        view.showObstruction(id);
        message(`Try lifting the outlined ${itemName(state.items[id].prop)} next.`, 'rule');
        return;
      }
      message('Make space on the side table by packing an item or undoing a lift.');
    } else {
      message('That layout needs more searching. Try lifting a snack or undoing the last move.');
    }
  }

  function updatePeek() {
    const on = peekLatched || peekPress !== null;
    ui.peek.setAttribute('aria-pressed',String(on));
    view.peek(on);
  }

  function endPeekPress(event) {
    if (!peekPress || (event && event.pointerId !== peekPress.id)) return;
    // A quick press is handled by click. A hold ends on release.
    skipPeekClick = !event || event.type !== 'pointerup' || event.timeStamp - peekPress.started >= 350;
    peekPress = null;
    updatePeek();
  }

  function commit(target) {
    const proposal = at(target, true);
    const repositioning = moving !== null;
    const place = repositioning ? movePlaced : drop;
    if (proposal?.kind !== 'fit' || !place(state, selected, ...target, rotation,tipped)) return false;
    const { prop, item } = state.items[selected];
    endSlide();
    play(`${item.material}_drop`, 'drop');
    resetSelection();
    view.sync(state);
    trayContents();
    message(repositioning ? `${itemName(prop)} moved.` :
      state.history.length === 1 ? `${itemName(prop)} packed. ${boardPrompt}` : `${itemName(prop)} packed.`);
    if (settings.haptics) {
      if (native) native.send('haptic');
      else navigator.vibrate?.(12);
    }
    if (complete(state)) {
      showResult(true);
      settleBox();
    }
    saveProgress();
    return true;
  }

  function checkLift(id) {
    const blocker = liftBlocker(state,id);
    if (blocker === undefined) return true;
    view.showObstruction(blocker);
    message('Lift the piece above it first.','rule');
    return false;
  }

  function liftAt(id) {
    if (id === null) return;
    if (showingInbound) { liftIncoming(id); return; }
    if (!checkLift(id)) return;
    const pose = state.placements.get(id);
    if (!lift(state, id)) {
      message('The side table is full. Pack a parked item first.', 'rule');
      return;
    }
    view.sync(state);
    trayContents();
    selectPiece(id,pose);
    saveProgress();
  }

  function undoAction() {
    cancelGesture();
    const action = undo(state);
    if (!action) return;
    endSlide();
    clearTimeout(chimeTimer);
    finished = false;
    ui.complete.hidden = true;
    resetSelection();
    syncBoard(action.type==='unpack');
    message(action.type === 'move' ? 'Move undone.' : 'Placement undone.');
    saveProgress();
  }

  function cancelSelection() {
    cancelGesture();
    resetSelection();
    message(state.placements.size ? boardPrompt : trayPrompt);
  }

  function cancelGesture() {
    pointer = null;
    multi = null;
    touches.clear();
    endSlide();
    if (moving !== null) resetSelection();
    else if (selected !== null) at(null,true);
  }

  function swivel(direction = 1) {
    view.swivel(direction);
    updatePiecePreview();
    at(null, true);
  }

  function centroid() {
    const positions = [...touches.values()].slice(0, 2);
    return positions.length === 2
      ? positions[0].map((value, axis) => (value + positions[1][axis]) / 2) : null;
  }

  function pointerDown(event) {
    if (finished || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const source = event.target.closest('[data-item]');
    const board = event.target === canvas;
    if (!source && !board && !(event.pointerType === 'touch' && touches.size)) return;
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, [event.clientX,event.clientY]);
      if (touches.size >= 2) {
        if (!multi) multi = { start: centroid(), turned: false };
        pointer = null;
        endSlide();
        if (moving !== null) resetSelection();
        else at(null, true);
        return;
      }
    }
    if (!pointer) pointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
      item: source ? Number(source.dataset.item) : null, drag: false, board,
      placed: board && selected === null ? view.itemAt(event.clientX,event.clientY) : null };
  }

  function pointerMove(event) {
    const [x,y] = [event.clientX,event.clientY];
    if (touches.has(event.pointerId)) touches.set(event.pointerId, [x,y]);
    if (multi) {
      const center = centroid();
      if (center && !multi.turned && Math.hypot(center[0]-multi.start[0], center[1]-multi.start[1]) > 27) {
        multi.turned = true;
        const dx = center[0] - multi.start[0];
        const dy = center[1] - multi.start[1];
        swivel(Math.sign(Math.abs(dx) >= Math.abs(dy) ? dx : dy));
      }
      return;
    }
    if (pointer?.id === event.pointerId) {
      if (!pointer.drag && Math.hypot(x-pointer.x,y-pointer.y) >= 7) {
        pointer.drag = true;
        if (pointer.item !== null) choose(pointer.item);
        else if (pointer.placed !== null && !showingInbound && checkLift(pointer.placed)) {
          moving = pointer.placed;
          selectPiece(moving,state.placements.get(moving));
          view.setMoving(moving);
        }
      }
      if (pointer.drag && (pointer.item !== null || pointer.board)) slide(view.cellAt(x,y));
    } else if (!pointer && event.pointerType === 'mouse' && selected !== null && event.target === canvas) {
      at(view.cellAt(x,y));
    }
  }

  function pointerEnd(event, canceled = false) {
    touches.delete(event.pointerId);
    endSlide();
    if (multi) {
      muteClickUntil = performance.now() + 350;
      if (!touches.size) multi = null;
      return;
    }
    if (pointer?.id !== event.pointerId) return;
    const prior = pointer;
    pointer = null;
    if (canceled) {
      if (moving !== null) cancelSelection();
      else at(null, true);
      return;
    }
    const [x,y] = [event.clientX,event.clientY];
    if (prior.drag) {
      muteClickUntil = performance.now() + 350;
      if (selected !== null && !commit(view.cellAt(x,y)) && moving !== null) {
        const kind = feedback.dataset.kind;
        const reason = feedback.textContent;
        resetSelection();
        if (kind === 'blocked' || kind === 'rule') message(reason,kind);
        else message('Piece stayed in its original spot.');
      }
    } else if (prior.board) {
      if (selected !== null) commit(view.cellAt(x,y));
      else liftAt(prior.placed);
    }
  }

  tray.addEventListener('click', (event) => {
    const button = event.target.closest('[data-item]');
    if (!button || (event.detail && performance.now() < muteClickUntil)) return;
    const id = Number(button.dataset.item);
    if (selected === id) turn();
    else choose(id);
  });
  document.addEventListener('pointerdown', pointerDown);
  document.addEventListener('pointermove', pointerMove);
  document.addEventListener('pointerup', pointerEnd);
  document.addEventListener('pointercancel', (event) => pointerEnd(event, true));
  canvas.addEventListener('lostpointercapture', (event) => pointerEnd(event,true));
  window.addEventListener('blur', () => {
    cancelGesture();
    endPeekPress();
  });
  canvas.addEventListener('pointerleave', () => { if (!pointer && selected !== null) at(null); });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { cancelSelection(); return; }
    if (selected === null || finished) return;
    const arrow = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] }[event.key];
    if (arrow) {
      event.preventDefault();
      const [x,z] = cell ?? [0,0];
      at([Math.max(0,Math.min(state.size[0]-1,x+arrow[0])),
        Math.max(0,Math.min(state.size[1]-1,z+arrow[1]))]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      commit(cell ?? [0,0]);
    }
  });
  ui.undo.addEventListener('click', undoAction);
  ui.turn.addEventListener('click', turn);
  ui.hint.addEventListener('click', showHint);
  ui['tip-item'].addEventListener('click', () => {
    if (selected===null || ui['tip-item'].disabled) return;
    tipped = !tipped;
    at(cell,true);
    tools();
  });
  ui.incoming.addEventListener('click', () => inspectCrate(!showingInbound));
  ui.unload.addEventListener('click', (event) => {
    const button = event.target.closest('[data-unpack]');
    if (button && showingInbound) liftIncoming(Number(button.dataset.unpack));
  });
  ui.peek.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    peekPress = { id:event.pointerId, started:event.timeStamp };
    skipPeekClick = false;
    ui.peek.setPointerCapture(event.pointerId);
    updatePeek();
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    ui.peek.addEventListener(event,endPeekPress);
  }
  ui.peek.addEventListener('contextmenu', (event) => event.preventDefault());
  ui.peek.addEventListener('click', (event) => {
    if (event.detail && skipPeekClick) return;
    peekLatched = !peekLatched;
    updatePeek();
  });
  ui.swivel.addEventListener('click', () => swivel());
  ui.cancel.addEventListener('click', cancelSelection);
  for (const [button,step] of [[ui.previous,-1],[ui.next,1]]) {
    button.addEventListener('click', () => {
      const next = nextIndex(step);
      if (next!==null) loadLevel(next);
    });
  }
  ui.restart.addEventListener('click', () => loadLevel(index,true));
  ui.continue.addEventListener('click', () => nextIndex(1)===null ? loadLevel(index,true) : loadLevel(nextIndex(1)));
  ui.sound.addEventListener('click', () => {
    settings.sound = !settings.sound;
    if (!settings.sound) {
      endSlide();
      for (const player of players.values()) player.pause();
    }
    applySettings();
    saveProgress(false,'sound');
  });
  for (const checkbox of document.querySelectorAll('[data-setting]')) {
    const name = checkbox.dataset.setting;
    checkbox.checked = settings[name];
    checkbox.addEventListener('change', () => {
      settings[name] = checkbox.checked;
      applySettings();
      if (name==='music') updateMusic();
      saveProgress(false,name);
    });
  }
  applySettings();
  setTheme(save.theme);
  document.addEventListener('click', updateMusic, { passive:true });
  document.querySelector('.settings').addEventListener('toggle', (event) => {
    if (event.target.open) cancelGesture();
  });
  ui.hub.addEventListener('click', () => {
    cancelGesture();
    ui['hub-panel'].showModal();
    ui['hub-panel'].scrollTop = 0;
    refreshHub();
    updateMusic();
  });
  ui['hub-play'].addEventListener('click', () => ui['hub-panel'].close());
  ui['hub-shelf'].addEventListener('click', () => {
    ui['shelf-section'].focus({ preventScroll:true });
    ui['shelf-section'].scrollIntoView({ block:'start' });
  });
  ui['hub-panel'].addEventListener('close',updateMusic);
  ui['world-map'].addEventListener('click', (event) => {
    const button = event.target.closest('[data-level-index]');
    if (!button) return;
    ui['hub-panel'].close();
    loadLevel(Number(button.dataset.levelIndex));
  });
  ui.daily.addEventListener('click', () => {
    refreshDaily();
    ui['hub-panel'].close();
    loadLevel(story.length);
  });
  ui.bonus.addEventListener('click', () => {
    ui['hub-panel'].close();
    loadLevel(levels.length-1);
  });
  ui.theme.addEventListener('change', () => setTheme(ui.theme.value,true));
  ui['full-game'].addEventListener('click',() => offer());
  ui['finale-offer'].addEventListener('click',() => offer());
  ui['restore-game'].addEventListener('click',() => offer(true));
  ui.privacy.addEventListener('click',() => native?.send('privacy'));
  ui.keepsake.addEventListener('click', () => {
    const secret = ui.keepsake.dataset.secret;
    if (!secrets.includes(secret) || save.secret.includes(secret)) return;
    save.secret.push(secret);
    updateKeepsake();
    saveProgress(false);
    selectLevel.options[levels.length-1].hidden = save.secret.length!==secrets.length;
    play(save.secret.length===secrets.length ? 'unlock' : 'secret_found');
    message(save.secret.length===secrets.length ? 'All three keepsakes found. The Secret Box is on the Cozy Shelf.' :
      `You found ${manifest.secrets.items[secret].name}.`,'fit');
  });
  for (const [label, choices] of [
    ...Object.entries(phases).map(([world,{name}]) => [name,story.filter((level) => level.world===Number(world))]),
    ['Extras',[daily,secretLevel]],
  ]) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const level of choices) {
      const option = new Option(levelLabel(level),String(levels.indexOf(level)));
      if (level===secretLevel && save.secret.length!==secrets.length) option.hidden = true;
      group.append(option);
    }
    selectLevel.append(group);
  }
  selectLevel.addEventListener('change', () => loadLevel(Number(selectLevel.value)));
  const params = new URL(location.href).searchParams;
  const requested = params.has('level') ? story.findIndex((level) =>
    level.world===Number(params.get('world') ?? 1) && level.n===Number(params.get('level'))) : -1;
  const resume = Math.max(0,levels.findIndex(({id}) => id===save.active));
  loadLevel(params.has('daily') ? story.length : params.has('secret') ? levels.length-1 :
    requested>=0 ? requested : resume,false,false);
  nativeReady = true;
  if (native) {
    ui['native-home-actions'].hidden = false;
    if (requested<0 && !params.has('daily') && !params.has('secret')) ui.hub.click();
  }
  document.documentElement.dataset.ready = 'true';
}

start().catch((error) => {
  message(`The packing table couldn’t load. ${error.message}`, 'blocked');
  document.documentElement.dataset.ready = 'error';
  console.error(error);
});
