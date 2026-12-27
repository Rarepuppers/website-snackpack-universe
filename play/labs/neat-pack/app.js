import { cameraControls } from './camera.js';
import { trayArt, trayPages } from './tray.js';
import { collections, collectionNames, collectionOf } from './collections.js';
import { cafeItems } from './cafe.js';
import { travelItems } from './travel.js';
import { itemName, loadCatalogue } from './catalogue.js';
import { levels as worldOne } from './levels.js';
import { contentLevels } from './content-levels.js';
import { fridgeExpansion, depotExpansion } from './expansion-levels.js';
import { dailyLevel, dailyRecipeStart, dateKey, recentDates, secretLevel } from './daily.js';
import { canLift, canUnpack, complete, dragProbe, drop, houseMet, lift, liftBlocker, movePlaced, orient, preview, tidyMet,
  previewMove, score, undo, unpack } from './engine.js';
import { hintAction } from './solver.js';
import { readSave, restoreBoard, saveBoard, writeSave } from './save.js';
import { alternateRequests, freePackBoards, replayBoards, sharedSideTable } from './replay.js';
import { lunchboxClub } from './lunchbox-club.js';
import { nativeSession } from './native.js';
import { PackingView } from './render3d.js';
import { createCozyShelf } from './shelf.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const tray = byId('tray');
const feedback = byId('feedback');
const selectLevel = byId('level');
const homeScrollArea = byId('home-scroll');
const settingsPanel = document.querySelector('.settings');
const ui = Object.fromEntries(['title','tip','goals','undo','turn','hint','peek','swivel','previous','next',
  'restart','remaining','cancel','sound','complete','rating','completion-title','completion-message','continue',
  'tip-item','incoming','dispatch','unload','parking','bays','series','host-portrait','hub','hub-panel',
  'world-map','daily','theme','keepsake',
  'full-game','settings-offer','more-games','restore-game','privacy','finale-offer','hub-play','hub-shelf',
  'piece-name','piece-pose','piece-grid','place','cell-controls','help','help-panel',
  'move-packed','return-to-tray','move-panel','packed-pieces','reset-panel','reset-confirm',
  'context-tip','defer','resume-deferred','daily-archive','replay-boards','free-pack','finish-free',
  'home-hero','home-art','home-world','home-board','home-progress','home-daily-label','home-trophies','home-settings','home-settings-panel','home-sound',
  'home-help','open-free-pack','free-pack-section','start-stacking','learn-stacking','lesson-tools',
  'intro-goals','intro-goal-text','practise-next',
  'favorite-board','favorites-section','favorites-list','shuffle-replay','zoom-board',
  'replay-result','delivery-note',
  'lesson-overhang','lesson-support','lesson-exit','lunchbox-club','club-list','club-progress'].map((id) => [id, byId(id)]));
const stackingLesson = {
  id:'stacking-lesson', world:2, host:'farmer_dot', title:'Practise stacking',
  line:'Stack the maki tray on the cookie box. Then use Peek to see the base.',
  container:{id:'fridge',size:[4,2,2]}, items:['cookiebox','sushi'], rules:['fit','support'],
};
const lessonBase = [['drop',0,0,0,0]];
const trayPrompt = 'Tap or drag a tray piece.';
const boardPrompt = 'Tap or drag a piece to move it.';
const placementPrompt = 'Tap the box to place.';
const repositionPrompt = 'Tap a new spot or use Place.';
const bananaTurnPrompt = 'Tap Turn to fit the banana along the long gap.';
const firstSessionTips = {
  'w1-01':'Tap a snack, then tap the box. Or drag it in.',
  'w1-02':'Pick the banana and tap Turn. A long gap runs down the middle.',
  'w1-03':'Try a spot. Undo takes back one move, and Move lets you rearrange a packed snack.',
  'w1-04':'Start with the wide maki tray. Use the edges for the long snacks.',
  'w1-05':'Start with the cookies. Leave a long, clear strip for the wrap.',
};
const glyphs = {
  onigiri:'🍙', cheese:'🧀', muffin:'🧁', yoghurt:'🥣', apple:'🍎', sandwich:'🥪', carrots:'🥕',
  granola:'🌾', grapes:'🍇', banana:'🍌', wrap:'🌯', cookiebox:'🍪', sushi:'🍣', croissant:'🥐',
  pretzel:'🥨', juice:'🧃', fried_egg:'🍳', doughnut:'🍩',
};

function message(text, kind = '') {
  if (feedback.textContent !== text) feedback.textContent = text;
  if (feedback.dataset.kind !== kind) feedback.dataset.kind = kind;
}

async function start() {
  const [base,manifest] = await Promise.all([
    loadCatalogue(),
    fetch('./assets/manifest.json').then(response=>response.ok ? response.json() : {}).catch(()=>({})),
  ]);
  const catalogue = {...base,...travelItems,...cafeItems};
  const sideBoards = collections(catalogue);
  const packs = Object.entries(collectionNames).map(([key,name])=>({
    key,name,list:byId(key+'-list'),boards:sideBoards.filter(level=>level.collection===key),
  }));
  const packFor = level => packs.find(pack=>pack.key===collectionOf(level));
  const paidCount = key => sideBoards.filter(b=>b.collection===key && b.fullGame).length;
  const bigCount = paidCount('big');
  const cafeCount = paidCount('cafe');

  const view = new PackingView(canvas, manifest, ui.bays);
  const pages = trayPages();
  const camera = cameraControls(canvas,view,()=>at(null,true));
  const phases = {
    1:{ name:'Morning Bento', icon:'world_bakery', art:manifest.art?.home_bento },
    2:{ name:'Fridge and Pantry', icon:'world_farm', art:manifest.art?.home_farmhouse },
    3:{ name:'Depot Dispatch', icon:'world_depot', art:manifest.art?.home_depot },
  };
  const story = [...worldOne,...contentLevels,...fridgeExpansion,...depotExpansion]
    .sort((a,b) => a.world-b.world || a.n-b.n);
  const storyById = new Map(story.map((level) => [level.id,level]));
  const dates = recentDates();
  const params = new URL(location.href).searchParams;
  const labs = params.get('lab')==='1';
  const levels = [...story,dailyLevel(dates[0],catalogue),secretLevel,
    ...dates.slice(1).map((date) => dailyLevel(date,catalogue))];
  const bonusIndex = levels.indexOf(secretLevel);
  const extras = [...lunchboxClub,...replayBoards,...freePackBoards,...sideBoards,...alternateRequests,...(labs ? [sharedSideTable] : [])];
  levels.push(...extras,stackingLesson);
  const lessonIndex = levels.indexOf(stackingLesson);
  async function loadTheme(path) {
    try {
      const response = await fetch(new URL(`./assets/${path}`,location.href));
      return response.ok ? await response.json() : null;
    } catch { return null; }
  }
  const secrets = ['secret_pick','secret_feather','secret_button'];
  const milestones = [
    { id:'milestone_picnic',name:'Picnic egg',file:'glb/fried_egg.glb',
      note:'Mabel saved a sunny-side keepsake for your next picnic.',boards:lunchboxClub.slice(-6) },
    { id:'milestone_pantry',name:'Marmalade jar',file:'glb/jam.glb',
      note:'Farmer Dot tucked away one last jar from the morning delivery.',boards:fridgeExpansion },
    { id:'milestone_dispatch',name:'Dispatch lantern',file:'glb/c_lantern.glb',
      note:'Captain Comb left the lantern lit for your return to the depot.',boards:depotExpansion },
  ];
  const secretAt = ['w1-07','w2-09','w3-11'];
  const figureAt = ['w1-20','w1-10','w2-20','w3-20'];
  let activeTheme = null;
  let index = 0;
  let state;
  let lessonReturn = null;
  let selected = null;
  let moving = null;
  let suspendedSelection = null;
  let rotation = 0;
  let tipped = false;
  let showingInbound = false;
  let cell = null;
  let cursor = null;
  let proposalKey = '';
  const corner = byId('drag-turn');
  let pointer = null;
  let multi = null;
  let peekLatched = false;
  let peekPress = null;
  let skipPeekClick = false;
  let muteClickUntil = 0;
  let badDrops = 0;
  let homeScroll = null;
  let listReturn = null;
  let shelfReturn = null;
  let shelfNoticeDirty = false;
  let storage;
  try { storage = window.localStorage; } catch { /* Storage may be disabled. */ }
  let appActive = true;
  let nativeReady = false;
  const native = await nativeSession(storage, (event,value) => {
    if (event==='active') appActive = value===true;
    if (!nativeReady) return;
    if (event==='access') {
      if (native.fullGame) trialPending = false;
      updateAccess();
      if (!allowed(state.level)) loadLevel(0,false,false);
      else {
        ui.previous.disabled = nextIndex(-1)===null;
        ui.next.disabled = nextIndex(1)===null;
        if (finished && !ui.complete.hidden) resultActions();
      }
      if (ui['hub-panel'].open) refreshHub();
    } else if (event==='active') {
      if (!appActive) {
        cancelGesture();
        endPeekPress();
        music?.pause();
        for (const player of players.values()) player.pause();
      } else {
        if (ui['hub-panel'].open) refreshDaily();
        updateMusic();
      }
    } else if (event==='back') {
      if (byId('goals-panel').open) byId('goals-panel').close();
      else if (ui['reset-panel'].open) ui['reset-panel'].close();
      else if (ui['move-panel'].open) ui['move-panel'].close();
      else if (ui['help-panel'].open) ui['help-panel'].close();
      else if (ui['home-settings-panel'].open) ui['home-settings-panel'].close();
      else if (shelf.back()) return;
      else if (ui['hub-panel'].open) ui['hub-panel'].close();
      else if (settingsPanel.open) {
        settingsPanel.open = false;
        settingsPanel.querySelector('summary').focus();
      }
      else if (camera.exit()) return;
      else if (lessonReturn) exitLesson();
      else if (selected!==null) cancelSelection();
      else if (save.previewOrigin) returnFromTrial();
      else ui.hub.click();
    }
  });
  if (native) storage = native.progress;
  const save = readSave(storage, levels);
  const themeFiles = Object.entries(manifest.themes ?? {});
  const selectedFile = themeFiles.find(([id])=>id===save.theme);
  const currentTheme = selectedFile && await loadTheme(selectedFile[1]);
  const themes = currentTheme ? [currentTheme] : [];
  let trialPending = false;
  save.dailyRecipeStart ??= dailyRecipeStart(save,dates[0]);
  for (const [i,level] of levels.entries()) {
    if (level.date) levels[i] = dailyLevel(level.date,catalogue,save.dailyRecipeStart);
  }
  const settings = save.settings;
  let music;
  let musicFile;
  let hinted = null;
  let hintStep = null;
  let search = null;
  let finished = false;
  const touches = new Map();
  const players = new Map();
  const cueTurns = new Map();
  const gains = { pickup:.36, slide:.16, drop:.48, box_full:.46, lid_close:.38, secret_found:.5, unlock:.45 };
  const dropGain = { soft:.46, paper:.48, wood:.45, glass:.39 };
  let lastSlide = -Infinity;
  let sliding;
  let chimeTimer;
  let earnedNote;
  const trayCards = new Map();

  function play(name, cue = name) {
    if (!settings.sound || !appActive) return;
    const entry = manifest.audio?.[name];
    const turn = cueTurns.get(name) ?? 0;
    const file = Array.isArray(entry) ? entry[turn % entry.length] : entry;
    if (!file) return;
    cueTurns.set(name,turn+1);
    if (!players.has(file)) {
      const audio = new Audio(new URL(`./assets/${file}`, location.href));
      audio.volume = cue==='drop' ? dropGain[name.split('_',1)[0]] ?? gains.drop : gains[cue];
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
    const reduced = reduceMotion();
    const reveal = () => {
      if (state !== closingState || !finished) return;
      play('box_full');
      showResult();
      if (trialPending && !native.fullGame) {
        save.previewSeen = true;
        saveProgress(false);
      }
      if (!ui['hub-panel'].open && !document.querySelector('.settings').open) {
        ui.continue.focus({ preventScroll:true });
      }
    };
    if (reduced) {
      view.closeLid(0, () => {
        if (state===closingState && finished && closingState.source) view.loadTruck(0);
      });
      play('lid_close');
      reveal();
      return;
    }
    view.closeLid(380, () => {
      if (state !== closingState || !finished) return;
      play('lid_close');
      if (closingState.source) view.loadTruck(420,reveal);
      else chimeTimer = setTimeout(reveal,150);
    });
  }

  function reduceMotion() {
    return settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function updatePiecePreview() {
    const grid = ui['piece-grid'];
    for (const motion of grid.getAnimations?.() ?? []) motion.cancel();
    const entry = state.items[selected];
    if (!entry) {
      ui['piece-name'].textContent = showingInbound ? 'Lift exposed cargo' : 'Choose a piece';
      ui['piece-pose'].textContent = '';
      grid.replaceChildren();
      return;
    }
    const facing = (rotation - view.turn + 4) % 4;
    const { size:[width,depth,height], cells } = orient(entry.item,facing,tipped);
    // Tap and drag both use the box's (0,0) corner of the piece. The
    // miniature turns with the camera, so its marker must follow that corner.
    const [anchorX,anchorZ] = [[0,0],[width-1,0],[width-1,depth-1],[0,depth-1]][view.turn];
    const upright = entry.item.tags.includes('upright') && state.level.world > 1;
    const tilt = upright ? 'Upright only · ' : tipped ? 'Tipped · ' : '';
    const heightLabel = `${tilt}${height} ${height === 1 ? 'layer' : 'layers'} high`;
    ui['piece-name'].textContent = itemName(entry.prop);
    const facingLabel = document.createElement('span');
    facingLabel.className = 'sr-only';
    facingLabel.textContent = `, rotated ${facing * 90} degrees relative to the view`;
    ui['piece-pose'].replaceChildren(heightLabel,facingLabel);
    grid.style.gridTemplateColumns = `repeat(${width},9px)`;
    const squares = [];
    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++) {
        const square = document.createElement('span');
        const column = cells.filter(([a,b]) => a === x && b === z);
        square.classList.toggle('occupied',column.length > 0);
        square.classList.toggle('raised',column.some(([, ,y]) => y > 0));
        square.classList.toggle('anchor',x === anchorX && z === anchorZ);
        squares.push(square);
      }
    }
    grid.replaceChildren(...squares);
  }

  function tools() {
    ui.undo.disabled = !state.history.length;
    ui.turn.disabled = selected === null;
    corner.disabled=!canTurnHere();
    ui.place.disabled = selected === null || finished;
    ui['move-packed'].hidden = finished || showingInbound || moving !== null ||
      !state.placements.size || state.level === stackingLesson;
    ui['return-to-tray'].hidden = finished || moving === null;
    ui['return-to-tray'].textContent = state.source ? 'Park item' : 'Return to tray';
    ui.cancel.setAttribute('aria-label',moving === null ? 'Cancel selection' : 'Cancel move');
    ui['cell-controls'].hidden = ui.place.disabled;
    if (ui.place.disabled) ui['cell-controls'].open = false;
    ui.defer.hidden = finished || !story.includes(state.level);
    ui.cancel.hidden = selected === null;
    ui.hint.disabled = finished || !!search;
    const learning = state.level===stackingLesson;
    const teachesStacking = state.level.id==='w1-16' ||
      (lunchboxClub.includes(state.level) && state.size[2]>1);
    ui['learn-stacking'].hidden = !teachesStacking || finished;
    ui['lesson-tools'].hidden = !learning;
    ui['lesson-overhang'].hidden = finished;
    ui['lesson-support'].hidden = finished;
    ui['lesson-exit'].textContent = finished ?
      (lessonReturn?.next != null ? 'Start the stacking puzzle' : 'Finish practice') : 'Back to puzzle';
    ui.hint.hidden = Boolean(state.level.freePack || learning);
    selectLevel.hidden = learning;
    ui.previous.hidden = learning;
    ui.next.hidden = learning;
    ui['finish-free'].hidden = !state.level.freePack;
    ui.restart.textContent = state.level.freePack ? 'Reset' : 'Restart';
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
      const pressed = String(id === selected);
      if (id===selected) pages.reveal(button);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed',pressed);
      button.toggleAttribute('data-hint', id === hinted);
    }
  }

  function labelPiece(button,id,prop) {
    const label = document.createElement('span');
    label.textContent = itemName(prop);
    const glyph = document.createElement('span');
    glyph.className = 'food-glyph';
    glyph.setAttribute('aria-hidden','true');
    glyph.textContent = glyphs[prop] ?? '◼';
    button.append(glyph,label);
    trayArt(manifest.tray,view.itemFile(id),glyph);
  }

  function trayContents() {
    const entries = [];
    for (const { id, prop } of state.items) {
      if (state.placements.has(id) || (state.source && !state.parked.has(id))) continue;
      const existing = trayCards.get(id);
      if (existing) {
        entries.push(existing);
        continue;
      }
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.item = String(id);
      labelPiece(button,id,prop);
      li.append(button);
      trayCards.set(id,li);
      entries.push(li);
    }
    // Keep one selectable copy per prop on dense tables. After a drop the
    // next copy inherits its place. Hints may select either identical copy.
    if (state.level.collection==='big') {
      const groups=new Map();
      for (const li of entries) {
        const id=Number(li.firstChild.dataset.item);
        const prop=state.items[id].prop;
        if (!groups.has(prop)) groups.set(prop,[]);
        groups.get(prop).push(li);
      }
      entries.length=0;
      for (const [prop,copies] of groups) {
        const card=copies.find(li=>Number(li.firstChild.dataset.item)===selected) ?? copies[0];
        card.firstChild.setAttribute('aria-label',itemName(prop)+' · '+copies.length+' left');
        card.firstChild.dataset.copies=String(copies.length);
        entries.push(card);
      }
    }
    const visible = new Set(entries);
    for (const card of Array.from(tray.children)) {
      if (!visible.has(card)) card.remove();
    }
    for (const [i,card] of entries.entries()) {
      if (tray.children[i]!==card) tray.insertBefore(card,tray.children[i] ?? null);
    }
    tray.hidden = showingInbound;
    ui.unload.hidden = !showingInbound;
    if (showingInbound) {
      ui.unload.replaceChildren(...[...state.source.placements.keys()].map((id) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.unpack = id;
        labelPiece(button,id,state.items[id].prop);
        button.disabled = !canLift(state.source,id);
        button.setAttribute('aria-label',`Lift ${itemName(state.items[id].prop)}`);
        li.append(button);
        return li;
      }));
    }
    updateGoals();
    tools();
    placeGoals();
    pages.update(state.level,showingInbound ? ui.unload : tray);
    if (selected!==null) pages.reveal(tray.querySelector('[data-item="'+selected+'"]'));
  }

  function resetSelection() {
    selected = null;
    moving = null;
    suspendedSelection = null;
    view.setMoving(null);
    rotation = 0;
    tipped = false;
    cell = null;
    cursor = null;
    proposalKey = '';
    clearHint();
    view.showGhost(null);
    tools();
  }

  function clearHint() {
    cancelSearch();
    hinted = null;
    hintStep = null;
    ui.hint.lastChild.textContent = 'Hint';
    view.showObstruction(null);
  }

  function saveProgress(board = true, setting, theme = false, favorite) {
    if (state.level===stackingLesson) {
      if (setting) {
        writeSave(storage,save,levels,{setting});
        native?.send('save',JSON.stringify(save));
      }
      return;
    }
    saveBoard(save,state);
    const deferred = finished && save.deferred===state.level.id;
    if (deferred) save.deferred = null;
    writeSave(storage,save,levels,{ board,setting,theme,deferred,favorite,shelfNotice:shelfNoticeDirty });
    shelfNoticeDirty = false;
    native?.send('save',JSON.stringify(save));
    optionAt(index).textContent = levelLabel(levels[index]);
  }

  function levelLabel(level, inList = false) {
    const best = (level.date ? save.daily[level.date] : save.stars[level.id]) ?? 0;
    const detail = level.date ?? (lunchboxClub.includes(level) && level.container.size[2]>1 ? '2 layers' : '');
    const current = level===levels[index];
    const title = level.n && !level.date ? level.n+'. '+level.title : level.title;
    const status = best ? '✓ '+best+'★' : save.boards[level.id]?.length ? 'In progress' :
      current || level.freePack || level.date || !allowed(level) ? '' : 'New';
    // The native picker marks its selection. Leave room for the actual title
    // in the narrow footer and retain the explicit marker in collection lists.
    if (current && !inList) return [title,detail,best && status].filter(Boolean).join(' · ');
    return [title,current && '◆ Current',detail,status,!allowed(level) && '🔒 Full Game'].filter(Boolean).join(' · ');
  }

  function applySettings() {
    document.body.classList.toggle('left-handed',settings.leftHanded);
    document.body.classList.toggle('reduce-motion',settings.reducedMotion);
    document.body.classList.toggle('large-text',settings.largeText);
    ui.sound.setAttribute('aria-pressed',String(settings.sound));
    ui['home-sound'].setAttribute('aria-pressed',String(settings.sound));
    ui.sound.firstElementChild.src = `./assets/webp/ui/sound_${settings.sound ? 'on' : 'off'}.webp`;
  }

  function updateMusic() {
    const cue = ui['hub-panel'].open ? 'music_menu' :
      state.level.collection==='away' ? 'music_away' : `music_world${state.level.world}`;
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

  const premium = (level) => level.fullGame===true || level===secretLevel || (story.includes(level) && level.world>1 && level.id!=='w2-01');
  const allowed = (level) => !native || native.fullGame || !premium(level);
  function offer(place, restore = false) {
    if (!native || (!restore && native.fullGame)) return;
    cancelGesture();
    if (!restore && !save.previewSeen) {
      save.previewSeen = true;
      trialPending = false;
      byId('fridge-trial').hidden = true;
      writeSave(storage,save,levels);
      native.send('save',JSON.stringify(save));
    }
    const worlds = Object.values(phases).slice(1).map(({name}) => name);
    const count = story.filter(premium).length;
    native.send(restore ? 'restore' : 'billing',{ worlds,count,bigCount,cafeCount,place });
  }

  const optionAt = (number) => selectLevel.querySelector(`option[value="${number}"]`);

  const scored = [...story,...lunchboxClub,...replayBoards,secretLevel,...sideBoards];
  const paid = scored.filter(premium).length;
  let lastAccess;
  function updateAccess() {
    // saveProgress updates the active option. Only an entitlement change
    // can change every lock label at once.
    if (lastAccess!==native?.fullGame) {
      lastAccess = native?.fullGame;
      for (const [i,level] of levels.entries()) {
        const option = optionAt(i);
        if (option) option.textContent = levelLabel(level);
      }
    }
    ui['full-game'].hidden = !native || native.fullGame;
    ui['settings-offer'].hidden = !native || native.fullGame;
    ui['more-games'].hidden = !native;
    ui['restore-game'].hidden = !native;
    ui.privacy.hidden = !native;
    byId('fridge-trial').hidden = !trialPending || !native || native.fullGame || ui.complete.hidden;
    byId('trial-back').hidden = !save.previewOrigin;
    byId('leave-trial').hidden = !save.previewOrigin || finished;
    byId('game-counts').textContent = native ?
      scored.length+' puzzles · '+(scored.length-paid)+' free · '+paid+' with Full Game' :
      scored.length+' puzzles · All open for preview';
    ui['finale-offer'].hidden = !native || native.fullGame || state?.level?.id!=='w2-01';
  }

  function nextIndex(delta) {
    if (listReturn) {
      const { ids } = listReturn;
      for (let pos=ids.indexOf(state.level.id)+delta; pos>=0 && pos<ids.length; pos+=delta) {
        const target = levels.findIndex(level=>level.id===ids[pos]);
        if (target>=0 && allowed(levels[target])) return target;
      }
      return null;
    }
    const next = levels[index+delta];
    if (collectionOf(state.level)) {
      // New free tables follow the original premium tables. Skip locked entries in either direction.
      for (let i=index+delta;levels[i]?.collection===state.level.collection;i+=delta)
        if (allowed(levels[i])) return i;
      return null;
    }
    if (alternateRequests.includes(state.level)) return alternateRequests.includes(next) ? index+delta : null;
    if (replayBoards.includes(state.level)) return replayBoards.includes(next) ? index+delta : null;
    if (next && allowed(next) && !next.date && next.n && state.level.n && !state.level.date &&
        next.world===state.level.world && next.collection===state.level.collection &&
        (story.includes(next) || lunchboxClub.includes(next))) return index+delta;
    return null;
  }

  function syncBoard(mode = showingInbound, rebuild = false) {
    const changed = showingInbound!==mode;
    showingInbound = mode;
    const board = mode ? state.source : state;
    if (changed || rebuild) {
      view.lining = settings.lining;
      camera.reset(board.level.collection==='big' || board.level.id==='learn-12');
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
      if (finished) {
        clearTimeout(chimeTimer);
        view.closeLid(0);
        showResult();
      }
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
    const fallback = document.createElement('span');
    fallback.textContent = '✧';
    ui.keepsake.append(fallback);
    trayArt(manifest.tray,entry.file,fallback);
  }

  function canFavorite(level) {
    return Boolean(collectionOf(level)) || story.includes(level) || lunchboxClub.includes(level) || alternateRequests.includes(level) || replayBoards.includes(level) ||
      freePackBoards.includes(level);
  }

  function updateFavoriteButton() {
    const saved = save.favorites.includes(state.level.id);
    ui['favorite-board'].hidden = !canFavorite(state.level);
    ui['favorite-board'].textContent = saved ? 'Remove from favourites' : 'Save to favourites';
  }

  function replayChoices() {
    return [...sideBoards,...replayBoards,...lunchboxClub,...story]
      .filter((level) => level!==state.level && allowed(level) && save.stars[level.id]);
  }
  function dailyIndex(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return -1;
    const found = levels.findIndex((level) => level.date===date);
    if (found>=0) return found;
    const level = dailyLevel(date,catalogue,save.dailyRecipeStart);
    const number = levels.push(level)-1;
    selectLevel.querySelector('#extras').append(new Option(levelLabel(level),String(number)));
    return number;
  }

  function refreshDaily() {
    const [today,...past] = recentDates();
    dailyIndex(today);
    ui['home-daily-label'].textContent = save.daily[today] ? `Daily Puzzle · ✓ ${save.daily[today]}★` : 'Daily Puzzle';
    ui['daily-archive'].replaceChildren(...past.map((date) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.dailyDate = date;
      button.textContent = save.daily[date] ? `${date} · ${save.daily[date]}★` : date;
      item.append(button);
      return item;
    }));
  }

  // Draw the empty tray only. Its silhouette is a useful way to recognise
  // a favourite without giving away any of the packing solution.
  const silhouettes = new Map();
  function trayOutline(level) {
    if (silhouettes.has(level)) return silhouettes.get(level).cloneNode(true);
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path = document.createElementNS(svg.namespaceURI,'path');
    const {size:[w,d],blocked} = level.container;
    const gaps = new Set(blocked.map(([x,z])=>z*w+x));
    let cells = '';
    for (let i=0;i<w*d;i++) if (!gaps.has(i)) cells += 'M'+(i%w)+' '+Math.floor(i/w)+'h.89v.89h-.89z';
    path.setAttribute('d',cells);
    svg.setAttribute('viewBox','0 0 '+w+' '+d);
    svg.setAttribute('aria-hidden','true');
    svg.append(path);
    silhouettes.set(level,svg);
    return svg.cloneNode(true);
  }

  function renderPackList(list, boards) {
    // The two free additions to Big Table have later numbers than some
    // paid boards. Present the playable route together, keeping stable IDs.
    const order = list===byId('big-list') && native && !native.fullGame ?
      [...boards.filter(allowed),...boards.filter(level=>!allowed(level))] : boards;
    list.replaceChildren(...order.map((level) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.levelIndex = levels.indexOf(level);
      if (level===levels[index]) button.setAttribute('aria-current','true');
      const flags = save.requests[level.id] ?? 0;
      const requests = replayBoards.includes(level) && save.stars[level.id] ?
        ` · ${Number(Boolean(flags & 1)) + Number(Boolean(flags & 2))}/2 requests` : '';
      if (level.collection==='big' || level.collection==='cafe') {
        const big = level.collection==='big';
        const locked = !allowed(level);
        const title = document.createElement('strong');
        const detail = document.createElement('small');
        const status = document.createElement('span');
        const best = save.stars[level.id];
        button.className = 'puzzle-choice';
        if (big) button.append(trayOutline(level));
        const label = document.createElement('span');
        title.textContent = level.n+'. '+level.title;
        detail.textContent = (big ? level.container.size.slice(0,2).join('×') :
          level.special ? 'Café special' : level.inbound ? 'Delivery' : level.container.size[2]>1 ? 'Stacking' : 'Counter') +
          ' · '+level.items.length+' pieces';
        label.append(title,detail);
        status.className = 'puzzle-status';
        status.textContent = locked ? 'Full Game' : best ? '✓ '+best+'★' :
          save.boards[level.id]?.length ? 'In progress' : native && !native.fullGame ? 'Free' :
            level===levels[index] ? 'Current' : 'New';
        if (locked) {
          const lock = new Image(15,15);
          lock.src = './assets/webp/ui/lock.webp';
          lock.alt = 'Locked';
          status.prepend(lock);
          button.classList.add('locked');
        }
        button.append(label,status);
      } else {
        button.textContent = levelLabel(level,true) + requests;
      }
      item.append(button);
      return item;
    }));
  }

  function storyExit() {
    const {level} = state;
    if (listReturn || !story.includes(level) || story[index+1]?.world===level.world) return null;
    const nextWorld = level.world+1;
    const jobs = story.filter(b=>b.world===nextWorld && allowed(b) && !save.stars[b.id]);
    const target = jobs.find(b=>save.boards[b.id]?.length) ?? jobs[0];
    if (!target) return {label:nextWorld===4 ? 'Story record & shelf' : 'Back to worlds'};
    return {target,label:native && !native.fullGame ? 'Next · Free fridge puzzle' :
      'Next · '+phases[nextWorld].name};
  }

  function homeTarget() {
    if (!finished) return index;
    const next = nextIndex(1);
    if (next!==null) return next;
    if (listReturn) return index;
    if (!story.includes(state.level)) return index;
    const exit = storyExit();
    if (exit?.target) return levels.indexOf(exit.target);
    const unplayed = story.findIndex((level) => allowed(level) && !save.stars[level.id]);
    return unplayed >= 0 ? unplayed : index;
  }

  function updateHomeHero() {
    const number = homeTarget();
    const target = levels[number];
    const art = phases[target.world].art ?? manifest.art?.home_bento ?? 'webp/launch/home_bento_b.webp';
    const src = `./assets/${art}`;
    if (ui['home-art'].getAttribute('src')!==src) ui['home-art'].src = src;
    ui['home-hero'].dataset.world = target.world;
    const returning = Boolean(Object.keys(save.boards).length || Object.keys(save.stars).length);
    const club = lunchboxClub.includes(target);
    const side = packFor(target);
    ui['home-world'].textContent = side ? side.name : club ? 'Lunchbox Club' : target.date ? 'Daily Puzzle' :
      target.freePack ? 'Free Pack' : target.original ? 'Alternate requests' : replayBoards.includes(target) ? 'Bonus boards' : phases[target.world].name;
    ui['home-board'].textContent = target.title;
    ui['home-progress'].textContent = target.date ?? (target.n ?
      `Puzzle ${target.n} of ${side ? side.boards.length : club ? lunchboxClub.length : story.filter((level) => level.world===target.world).length}` : '');
    const extra = side || target.date || target.freePack || replayBoards.includes(target) || club;
    ui['hub-play'].firstElementChild.textContent = returning || extra ?
      (finished && number===index ? 'Replay' : 'Continue') : 'Start packing';
  }

  function shelfCollection() {
    const awards = Object.entries(manifest.shelf.trophies);
    const packedStory = Object.keys(save.stars).map((id) => storyById.get(id)).filter(Boolean);
    const trophies = awards.slice(0,Math.floor(packedStory.length / 5)).map(([id,item],slot) => {
      const goal = (slot + 1) * 5;
      const awardBoard = packedStory[goal-1];
      return { ...item,id,note:`From the packing table, for completing ${goal} story boxes.`,
        level: awardBoard && allowed(awardBoard) ? awardBoard : null };
    });
    const driverNames = ['Corgi on the Cob','Belgian Waffle','Bark B. Q.','Booklava'];
    const drivers = Object.keys(manifest.figurines).flatMap((id,slot) => {
      const level = storyById.get(figureAt[slot]);
      return !level || !save.stars[level.id] ? [] : [{
        id,slot,name:driverNames[slot],note:`A familiar face from ${phases[level.world].name}. Earned in ${level.title}.`,
        level:allowed(level) ? level : null,
      }];
    });
    const found = secrets.flatMap((id,slot) => {
      if (!save.secret.includes(id)) return [];
      const level = storyById.get(secretAt[slot]);
      return [{ id,...manifest.secrets.items[id],note:`Found tucked away in ${level.title}.`,
        level:allowed(level) ? level : null }];
    });
    const earned = milestones.filter(({boards}) => boards.every(({id}) => save.stars[id])).map((milestone) => ({
      ...milestone,level:milestone.boards.find(allowed),
    }));
    const [nextMilestone] = milestones.flatMap((milestone) => {
      const { boards } = milestone;
      const level = boards.find((board) => allowed(board) && !save.stars[board.id]);
      return level ? [{ ...milestone,level,packed:boards.filter(({id}) => save.stars[id]).length,total:boards.length }] : [];
    });
    return { trophies,drivers,found,milestones:earned,nextMilestone,stars:totalStars(),maxStars:story.length*3,
      maxTrophies:awards.length,maxDrivers:figureAt.length,
      secretBox:found.length===secrets.length && allowed(secretLevel) ? secretLevel : null };
  }

  function earnedShelfItems() {
    const { milestones:earned,drivers,trophies } = shelfCollection();
    return [...earned,...drivers,...trophies];
  }

  function markNewShelfItem(id) {
    save.shelfNew = id;
    shelfNoticeDirty = true;
  }

  function refreshHub() {
    updateHomeHero();
    refreshDaily();
    const improve = levels.filter(b=>allowed(b) && save.stars[b.id] && save.stars[b.id]<3 && canFavorite(b));
    byId('improve').hidden = !improve.length;
    byId('improve-count').textContent = String(improve.length);
    renderPackList(byId('improve-list'),improve);
    renderPackList(ui['replay-boards'],labs ? [...replayBoards,sharedSideTable] : replayBoards);
    renderPackList(byId('alternate-list'),alternateRequests);
    renderPackList(ui['free-pack'],freePackBoards);
    renderPackList(ui['club-list'],lunchboxClub);
    for (const {key,boards,list} of packs) {
      renderPackList(list,boards);
      const count = boards.filter(b=>save.stars[b.id]).length;
      byId(key+'-progress').textContent = count+' / '+boards.length;
      if (paidCount(key)) byId(key+'-note').textContent = native && !native.fullGame ?
        (boards.length-paidCount(key))+' free puzzles · '+paidCount(key)+' more with Full Game' :
        key==='big' ? 'Pick a shape to pack. Use Zoom for a closer look.' :
        'Pack the first eight orders for Mabel’s postcard. Two café specials follow.';
    }
    refreshRewards();
    const favorites = levels.filter((level) => save.favorites.includes(level.id) && allowed(level) && canFavorite(level));
    renderPackList(ui['favorites-list'],favorites);
    ui['favorites-section'].hidden = !favorites.length;
    ui['shuffle-replay'].hidden = !replayChoices().length;
    ui['club-progress'].textContent = `${lunchboxClub.filter(({id}) => save.stars[id]).length} of ${lunchboxClub.length} packed`;
    const stars = totalStars();
    const { trophies,drivers,found,milestones:earned } = shelfCollection();
    const collected = [...trophies,...drivers,...found,...earned];
    const fresh = collected.find(({id}) => id===save.shelfNew);
    ui['home-trophies'].textContent = fresh ? `New · ${fresh.name}` :
      collected.length ? `${collected.length} collected` : 'Trophies and keepsakes';
    shelf.refresh();
    renderThemes(stars);
    const deferred = story.find((level) => level.id===save.deferred && allowed(level));
    ui['resume-deferred'].hidden = !deferred;
    ui['resume-deferred'].textContent = deferred ? `Return to ${deferred.title}` : '';
    renderWorlds();
  }

  function renderThemes(stars) {
    ui.theme.replaceChildren(new Option('Bakery Hills',''));
    for (const {id,name,unlockStars} of themes) {
      const option = new Option(stars>=unlockStars ? name : `${name} · ${unlockStars} stars`,id);
      option.disabled = stars<unlockStars;
      ui.theme.add(option);
    }
    ui.theme.value = save.theme;
  }

  function renderWorlds() {
    ui['world-map'].replaceChildren(...Object.entries(phases).map(([world,{name,icon,art}]) => {
      const matching = story.map((level,i)=>({level,i})).filter(({level}) => level.world===Number(world));
      const first = matching.find(({level}) => allowed(level) && !save.stars[level.id]) ?? matching[0];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.levelIndex = first.i;
      const image = new Image(29,29);
      image.alt = '';
      const sceneArt = world==='1' ? null : art;
      image.src = sceneArt ? `./assets/${sceneArt}` : `./assets/webp/ui/${icon}.webp`;
      if (sceneArt) image.loading = 'lazy';
      const detail = document.createElement('small');
      detail.textContent = native && !native.fullGame && Number(world)>1 ?
        (Number(world)===2 ? (save.stars['w2-01'] ? 'Free sample packed · Full Game' : 'First puzzle free') : 'Full Game') :
         `${matching.filter(({level}) => save.stars[level.id]).length} of ${matching.length} packed`;
      const frame = document.createElement('span');
      frame.className = 'world-icon';
      frame.append(image);
      if (sceneArt) frame.classList.add('world-scene');
      const label = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = name;
      label.append(title,detail);
      const end = document.createElement('span');
      end.className = 'world-end';
      const locked = !allowed(first.level);
      const solved = matching.every(({level}) => save.stars[level.id]);
      if (matching.some(({i}) => i===index)) button.setAttribute('aria-current','true');
      if (solved) button.classList.add('packed-world');
      if (locked) {
        const lock = new Image();
        lock.src = './assets/webp/ui/lock.webp';
        lock.alt = 'Locked';
        end.append(lock);
      } else {
        end.textContent = solved ? '✓' : button.hasAttribute('aria-current') ? '◆' : '›';
        end.setAttribute('aria-hidden','true');
      }
      button.append(frame,label,end);
      return button;
    }));
  }

  const groupText = (group) => group[0] === group[1] ? `matching ${itemName(group[0]).toLowerCase()} pieces` :
    `${itemName(group[0]).toLowerCase()} and ${itemName(group[1]).toLowerCase()}`;

  const shortScreen = matchMedia('(max-height: 680px)');
  const tinyScreen = matchMedia('(max-height: 600px)');
  const host = document.querySelector('.host');
  const quickTools = document.querySelector('.settings-actions');
  const goalsButton = byId('show-goals');
  function placeGoals() {
    const keepTip = firstSessionTips[state.level.id] || state.level.id==='w2-01' || state.level.collection==='learn';
    const tight = shortScreen.matches && !goalsButton.hidden &&
      (!byId('camera-bar').hidden || !ui['learn-stacking'].hidden || !ui.dispatch.hidden ||
       (!keepTip && (tinyScreen.matches || (!ui.peek.hidden && state.level.world>1))));
    if (tight && goalsButton.parentElement===host) quickTools.before(goalsButton);
    else if (!tight && goalsButton.parentElement!==host) host.append(goalsButton);
    host.hidden = tight;
  }
  shortScreen.addEventListener('change',placeGoals);
  tinyScreen.addEventListener('change',placeGoals);
  let lastGoals;
  function updateGoals() {
    const {level} = state;
    const button = goalsButton;
    button.hidden = !level.house || !!level.freePack;
    if (button.hidden) return;
    const checks = [houseMet(state),tidyMet(state)];
    if (lastGoals?.level===level && checks.every((done,i)=>done===lastGoals.checks[i])) return;
    lastGoals = {level,checks};
    const messages = [level.house.text,'Let '+groupText(level.group)+' touch.'];
    button.setAttribute('aria-label','Packing tip and goals, '+checks.filter(Boolean).length+' of 2 met');
    const goal = (done,i) => {
      const line = document.createElement('span');
      const star = new Image(15,15);
      star.src = './assets/webp/ui/star_'+(done ? 'on' : 'off')+'.webp';
      star.alt = done ? 'Met. ' : 'To do. ';
      line.className = done ? 'goal met' : 'goal';
      line.append(star, messages[i]);
      return line;
    };
    ui.goals.replaceChildren(...checks.map(goal));
    if (!ui['intro-goals'].hidden) ui['intro-goal-text'].replaceChildren(...checks.map(goal));
    byId('goal-list').replaceChildren(...checks.map(goal));
    byId('goals-tip').textContent = ui.tip.textContent;
    button.replaceChildren('Goals');
    const stars = document.createElement('span');
    stars.setAttribute('aria-hidden','true');
    for (const line of ui.goals.children) stars.append(line.firstChild.cloneNode());
    button.append(stars);
  }
  goalsButton.onclick = () => {
    cancelGesture();
    byId('goals-panel').showModal();
  };

  function refreshRewards() {
    const trips = packFor({collection:'away'}).boards;
    const cleared = trips.filter(b=>save.stars[b.id]).length;
    const perfect = trips.every(b=>save.stars[b.id]===3);
    const lessons = packFor({collection:'learn'}).boards;
    const badges = ['First bites','Funny corners','Picnic day'].filter((name,i)=>{
      const done = lessons.slice(i*4,i*4+4).every(b=>save.stars[b.id]);
      byId('picnic-'+i).hidden = !done;
      return done;
    });
    const postcard = cafePostcardEarned();
    byId('cafe-postcard').hidden = !postcard;
    byId('trip-souvenirs').hidden = !cleared && !badges.length && !postcard;
    byId('picnic-print').hidden = !badges.length;
    byId('picnic-caption').textContent = badges.join(' · ');
    byId('travel-tag').hidden = !cleared;
    byId('travel-tag').textContent = cleared===6 ? 'Seaside express · Arrived' : 'Mabel’s luggage tag · '+cleared+' / 6';
    byId('travel-tag').classList.toggle('stitched',perfect);
    byId('lining-choice').hidden = cleared<3;
    byId('lining').checked = settings.lining;
  }

  function cafePostcardEarned() {
    return packFor({collection:'cafe'}).boards.every(b=>b.special || save.stars[b.id]);
  }

  byId('lining').addEventListener('change',()=>{
    settings.lining = byId('lining').checked;
    saveProgress(false,'lining');
    if (state.level.collection==='away') {
      syncBoard(false,true);
      if (finished) view.closeLid(0);
    }
  });

  function recordResult() {
    const rating = score(state);
    finished = true;
    const record = state.level.date ? save.daily : save.stars;
    const key = state.level.date ?? state.level.id;
    const firstClear = !state.level.date && !record[key];
    const previousAwards = firstClear ? new Set(earnedShelfItems().map(({id}) => id)) : null;
    if (firstClear) {
      earnedNote = milestones.find(({boards}) => boards.includes(state.level) &&
        boards.every(({id}) => id===key || save.stars[id]));
    }
    record[key] = Math.max(record[key] ?? 0,rating.stars);
    if (previousAwards) {
      const award = earnedShelfItems().find(({id}) => !previousAwards.has(id));
      if (award) markNewShelfItem(award.id);
    }
    if (replayBoards.includes(state.level)) {
      const flags = Number(rating.house) | (Number(rating.tidy) << 1);
      if (flags) save.requests[key] = (save.requests[key] ?? 0) | flags;
    }
    return rating;
  }

  function showResult() {
    const rating = recordResult();
    ui.rating.replaceChildren(...['packed','house','tidy'].map((key) => {
      const star = new Image(29,29);
      star.src = `./assets/webp/ui/star_${rating[key] ? 'on' : 'off'}.webp`;
      star.alt = '';
      return star;
    }));
    ui.rating.setAttribute('aria-label',`${rating.stars} of 3 stars`);
    ui['completion-title'].textContent = state.source ? 'Loaded for dispatch' : 'All packed!';
    const requests = save.requests[state.level.id] ?? 0;
    const intro = Object.hasOwn(firstSessionTips,state.level.id);
    const missed = [!rating.house && state.level.house?.text,
      !rating.tidy && state.level.group && `Let ${groupText(state.level.group)} touch.`].filter(Boolean);
    ui['completion-message'].textContent = intro ?
      (missed.length ? `Ready for the next box. Extra stars on replay · ${missed.join(' ')}` :
        'Box packed and both extra goals met.') : replayBoards.includes(state.level) ?
      `${requests & 1 ? 'Done' : 'Try next'} · ${state.level.house.text} ${requests & 2 ? 'Done' : 'Try next'} · Let ${groupText(state.level.group)} touch.` :
      (missed.length ? `Box packed. Extra stars on replay · ${missed.join(' ')}` :
        state.level.house && state.level.group ? 'Box packed and both extra goals met.' : 'Box packed.');
    const side = packFor(state.level);
    if (side) {
      refreshRewards();
      const count = side.boards.filter(b=>save.stars[b.id]).length;
      const subtitle = side.key==='cafe' && cafePostcardEarned() ? 'Mabel’s café postcard is on your shelf.' :
        side.key==='away' ? (count===6 ? 'The seaside stamp is on your shelf.' :
        count>=3 ? 'Choose a suitcase lining on your shelf.' : 'Your luggage tag is on the shelf.') :
        side.key==='learn' && !byId('picnic-print').hidden ? 'See your picnic on the shelf.' : '';
      ui['completion-title'].textContent = count+' of '+side.boards.length+' packed';
      if (subtitle) ui['completion-message'].textContent += ' '+subtitle;
    }
    ui['delivery-note'].hidden = !earnedNote;
    if (earnedNote) {
      ui['delivery-note'].querySelector('img').src = `./assets/${manifest.hosts[state.level.host]}`;
      ui['delivery-note'].querySelector('p').textContent =
        `${earnedNote.name} added to My Cozy Shelf. ${earnedNote.note}`;
    }
    const group = story.includes(state.level) ? story.filter(b=>b.world===state.level.world) :
      lunchboxClub.includes(state.level) ? lunchboxClub : state.level.original ? alternateRequests : replayBoards.includes(state.level) ? replayBoards : null;
    if (group) ui['completion-title'].textContent = native && !native.fullGame && state.level.id==='w2-01' ?
      'Free sample packed' : group.filter(b=>save.stars[b.id]).length+' of '+group.length+' packed';
    if (native && !native.fullGame && state.level.id==='w2-01')
      ui['completion-message'].textContent = (missed.length ? missed[0]+' ' : '')+
        'Full Game adds café orders, fragile stacks and cargo deliveries.';
    resultActions();
    camera.overview();
    ui.complete.hidden = false;
    ui.complete.scrollTop = 0;
    message('Box packed.');
    updateAccess();
    tools();
  }

  function resultActions() {
    const next = nextIndex(1);
    const exit = storyExit();
    const side = packFor(state.level);
    const stackingNext = !listReturn && next!==null && levels[next].id==='w1-16';
    const daily = Boolean(state.level.date);
    ui['practise-next'].hidden = !stackingNext;
    ui['replay-result'].hidden = (next===null && !listReturn && !daily && !side && !state.level.original && !exit && state.level.id!=='w2-01') || stackingNext;
    ui.continue.textContent = shelfReturn?.id===state.level.id ? 'Back to my shelf' : exit ? exit.label :
      listReturn ? (next===null ? 'Back to '+listReturn.name : 'Next · '+levels[next].title) :
      native && !native.fullGame && state.level.id==='w2-01' ? 'More free puzzles' : daily ? 'Daily archive' : next===null && state.level.original ? 'Back to bonus boards' : next===null && side ? 'Back to '+side.name : next===null ? 'Replay this box' :
      `Next · ${levels[next].title}`;

  }

  function loadLevel(number, restart = false, prompt = true, keepList = false) {
    const target = Math.max(0,Math.min(levels.length-1,number));
    if (!allowed(levels[target])) {
      if (prompt) offer('locked-box');
      if (state) {
        selectLevel.value = String(index);
        return;
      }
      number = 0;
    }
    const previous = index;
    index = Math.max(0, Math.min(levels.length - 1, number));
    if (levels[index]===secretLevel && save.secret.length<secrets.length) index = 0;
    const previousOption = previous!==index && optionAt(previous);
    if (previousOption) previousOption.textContent = levelLabel(levels[previous]);
    const level = levels[index];
    trialPending = false;
    if (level.id!=='w2-01') save.previewOrigin = null;
    if (shelfReturn?.id!==level.id) shelfReturn = null;
    if (!keepList && state?.level!==level) listReturn = null;
    ui['move-panel'].close();
    ui['reset-panel'].close();
    badDrops = 0;
    earnedNote = undefined;
    endSlide();
    clearTimeout(chimeTimer);
    if (state) resetSelection();
    const learning = level===stackingLesson;
    state = restoreBoard(level,catalogue,learning ? lessonBase : restart ? undefined : save.boards[level.id]);
    const [width,depth,layers] = state.size;
    trayCards.clear();
    document.body.dataset.world = level.world;
    ui['zoom-board'].hidden = Boolean(collectionOf(level)) || width < 6 || depth < 5 || layers !== 1;
    ui['zoom-board'].setAttribute('aria-pressed','false');
    if (learning) state.history.length = 0;
    cancelAim();
    hideCorner();
    pointer = null;
    multi = null;
    touches.clear();
    finished = false;
    ui.complete.hidden = true;
    selectLevel.value = String(index);
    ui.previous.disabled = nextIndex(-1)===null;
    ui.next.disabled = nextIndex(1)===null;
    ui.title.textContent = level.title;
    ui.series.textContent = `Neat Pack · ${level.original ? 'Alternate requests' : learning ? 'How to play' : collectionOf(level) ? collectionNames[level.collection] : lunchboxClub.includes(level) ? 'Lunchbox Club' : level.date ? 'Daily Puzzle' : phases[level.world].name}`;
    ui['host-portrait'].src = `./assets/${manifest.hosts[level.host]}`;
    const intro = level.collection==='learn' ? level.line : firstSessionTips[level.id];
    ui.tip.textContent = intro ?? (level.id==='w1-16' ?
      'Aim over a packed snack to stack on it. Peek shows the lower layer.' : level.line);
    ui.goals.hidden = !!intro || !level.house;
    ui['intro-goals'].hidden = !intro || !level.house;
    ui['intro-goals'].open = false;
    ui.bays.replaceChildren(...(level.container.zones ?? []).map(({category}) => {
      const item = document.createElement('li');
      item.dataset.category = category;
      item.textContent = category[0].toUpperCase() + category.slice(1);
      return item;
    }));
    const inbound = Boolean(state.source?.placements.size && !state.placements.size && !state.parked.size);
    syncBoard(inbound,true);
    updateFavoriteButton();
    updateKeepsake();
    if (learning) {
      message('Tap Aim above the cookies, or drag the maki tray onto them.');
      updateAccess();
      return;
    }
    if (!state.level.freePack && complete(state)) {
      view.closeLid(0);
      showResult();
    }
    else message(inbound ? 'Lift cargo out of the incoming crate.' :
      state.placements.size ? boardPrompt : level.id==='w1-01' ? 'Start with the sandwich.' : trayPrompt);
    if (level.id==='learn-01' && !state.history.length) selectPiece(0);
    saveProgress(restart);
    const url = new URL(location.href);
    url.searchParams.delete('daily');
    url.searchParams.delete('secret');
    url.searchParams.delete('world');
    url.searchParams.delete('level');
    url.searchParams.delete('pack');
    if (level.date) url.searchParams.set('daily',level.date);
    else if (level===secretLevel) url.searchParams.set('secret','1');
    else if (extras.includes(level)) url.searchParams.set('pack',level.id);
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
    if (moving !== null) endMove();
    if (selected === id) return;
    selectPiece(id);
  }

  function selectPiece(id, pose) {
    selected = id;
    // The tray uses one small sheet. Warm only the model being handled.
    view.getAsset(view.itemFile(id));
    rotation = pose?.rotation ?? 0;
    tipped = pose?.tipped ?? false;
    cell = null;
    cursor = null;
    proposalKey = '';
    clearHint();
    view.showGhost(null);
    tools();
    message(selectionPrompt());
    play(`${state.items[id].item.material}_pickup`, 'pickup');
  }

  function selectionPrompt() {
    if (moving !== null) return repositionPrompt;
    return bananaNeedsTurn() ? bananaTurnPrompt : placementPrompt;
  }

  function bananaNeedsTurn() {
    return moving===null && ['w1-02','learn-03'].includes(state.level.id) &&
      state.items[selected]?.prop==='banana' && rotation%2===0;
  }

  function at(target, force = false) {
    cell = target;
    if (target) cursor = target;
    const key = `${selected}/${target}/${rotation}/${tipped}`;
    if (key === proposalKey && !force) return null;
    proposalKey = key;
    const probe = moving === null ? preview : previewMove;
    const result = showingInbound || selected === null || !target ? null :
      !force && pointer?.probe ? pointer.probe(...target,rotation,tipped) :
      probe(state,selected,...target,rotation,tipped);
    view.showGhost(result);
    if (result) {
      const fit = result.y ? `Fits on layer ${result.y + 1}` : 'Fits';
      message(result.kind==='fit' ? fit : bananaNeedsTurn() ? bananaTurnPrompt : result.reason,result.kind);
    } else if (selected !== null) {
      message(selectionPrompt());
    }
    return result;
  }

  function turn(direction) {
    if (selected === null || finished || showingInbound) return;
    rotation = (rotation + direction + 4) % 4;
    updatePiecePreview();
    if (!reduceMotion() && !view.lowMemory && ui['piece-grid'].animate) {
      ui['piece-grid'].animate([{transform:`rotate(${direction*90}deg)`},{transform:'none'}],{duration:120,easing:'ease-out'});
    }
    at(cell, true);
    // A square piece can still face a different way, even if the footprint
    // never changes. Give a response when motion is off or no ghost is shown.
    if (!cell && corner.disabled) message('Turned. The shape stays the same.');
  }

  function cancelSearch() {
    if (!search) return;
    clearTimeout(search.timeout);
    search.worker.terminate();
    search = null;
    ui.hint.removeAttribute('aria-busy');
    ui.hint.disabled = finished;
    ui.hint.lastChild.textContent = 'Hint';
    if (feedback.textContent==='Looking for a fit…') message(selected===null ? trayPrompt : selectionPrompt());
  }

  function showHint() {
    if (finished || search) return;
    if (camera.moving) camera.exit();
    const step = hintStep;
    if (step) camera.overview();
    cancelGesture();
    // Replaying a known layout is cheap. Search only unfamiliar arrangements
    // off the UI thread, even when a large stack needs the entire time budget.
    const advice = step ?? hintAction(state,0);
    if (advice.action!=='busy') return presentHint(advice,!!step);
    const board = state;
    const revision = board.history.at(-1);
    const fallback = () => presentHint(hintAction(state,16),false);
    try {
      const worker = new Worker(new URL('./hint-worker.js',import.meta.url),{type:'module'});
      const finish = (result) => {
        if (search?.worker!==worker) return;
        cancelSearch();
        if (board!==state || revision!==state.history.at(-1) || finished || !appActive) return;
        if (result) presentHint(result,false);
        else fallback();
      };
      search = {worker,timeout:setTimeout(()=>finish({action:'busy'}),2500)};
      worker.onmessage = event => finish(event.data);
      worker.onerror = event => { event.preventDefault(); finish(); };
      worker.onmessageerror = () => finish();
      ui.hint.disabled = true;
      ui.hint.setAttribute('aria-busy','true');
      ui.hint.lastChild.textContent = 'Looking…';
      message('Looking for a fit…');
      worker.postMessage({...board,history:[]});
    } catch {
      cancelSearch();
      fallback();
    }
  }

  function presentHint(advice,step) {
    if (advice.action === 'busy') {
      message('Still looking. Try again or use Undo.', 'rule');
      return;
    }
    if (advice.action === 'no-move') {
      message('No single move found. Try Undo.', 'rule');
      return;
    }
    const { action,id } = advice;
    const name = itemName(state.items[id].prop);
    if (!step) {
      hintStep = advice;
      ui.hint.lastChild.textContent = 'Show move';
      const zone = state.level.container.zones?.find(({x,width}) => advice.x>=x && advice.x<x+width);
      const clue = state.level.collection==='away' && state.items[id].prop==='pillow' ?
        'Keep the notch free.' : advice.tipped ? 'Tip it first.' : advice.y ? 'Find a steady base.' :
        zone ? `Use the ${zone.category} bay.` : advice.rotation ? 'Try turning it.' : 'Look for a gap.';
      const text = action==='unpack' ? 'Try lifting exposed cargo.' :
        action==='lift' ? `Try moving the ${name.toLowerCase()}.` : `${name} next. ${clue}`;
      message(text);
      return;
    }
    if (action==='place') {
      choose(id);
      hinted = id;
      if (state.level.collection==='big') trayContents();
      rotation = advice.rotation;
      tipped = !!advice.tipped;
      at([advice.x,advice.z],true);
      tools();
      message(`Try ${name} ${advice.y ? 'on layer '+(advice.y+1) : 'on the dotted cells'}.`,'fit');
      canvas.focus({ preventScroll:true });
    } else {
      inspectCrate(action==='unpack');
      resetSelection();
      if (action==='unpack') pages.reveal(ui.unload.querySelector('[data-unpack="'+id+'"]'));
      view.showObstruction(id);
      message(action==='unpack' ? `Lift the outlined ${name.toLowerCase()}.` :
        advice.alternative ? `Another route starts by lifting the ${name.toLowerCase()}.` :
          `Lift the outlined ${name.toLowerCase()} to make room.`,'rule');
    }
    hintStep = advice;
    ui.hint.lastChild.textContent = 'Show move';
  }

  function updatePeek() {
    const on = peekLatched || peekPress !== null;
    ui.peek.setAttribute('aria-pressed',String(on));
    view.peek(on);
    if (state?.level===stackingLesson && finished) {
      message(on ? 'You’re looking at the base. Tap Peek again to see the stack.' :
        'Stack complete. You can move on when you’re ready.','fit');
    }
  }

  function endPeekPress(event) {
    if (!peekPress || (event && event.pointerId !== peekPress.id)) return;
    // A quick press is handled by click. A hold ends on release.
    skipPeekClick = !event || event.type !== 'pointerup' || event.timeStamp - peekPress.started >= 350;
    peekPress = null;
    updatePeek();
  }

  function commit(target) {
    if (camera.moving) return false;
    const proposal = at(target, true);
    const repositioning = moving !== null;
    const place = repositioning ? movePlaced : drop;
    const learning = state.level===stackingLesson;
    if (learning && proposal?.kind==='fit' && proposal.y===0) {
      message('Aim above the cookie box for this lesson.','rule');
      return false;
    }
    if (proposal?.kind !== 'fit') {
      if (proposal && ++badDrops===2 && state.level.collection==='learn' && !repositioning && !hintStep) {
        const advice=hintAction(state,0);
        if (advice.action==='place' && advice.id===selected) {
          hintStep=advice;
          ui.hint.lastChild.textContent='Show move';
          message('A clue is ready. Tap Show move to see the fit.',proposal.kind);
          return false;
        }
      }
      if (proposal && badDrops >= 2 && !ui.hint.hidden && !ui.hint.disabled &&
          !bananaNeedsTurn()) {
        message(`${proposal.reason} Tap Hint for a clue.`,proposal.kind);
      }
      return false;
    }
    if (!place(state, selected, ...target, rotation,tipped)) {
      if (repositioning) message('Piece stayed in its original spot.');
      return false;
    }
    const placedId = selected;
    const { prop, item } = state.items[selected];
    badDrops = 0;
    endSlide();
    play(`${item.material}_drop`, 'drop');
    if (repositioning) endMove();
    else resetSelection();
    view.sync(state,reduceMotion() ? null : placedId);
    trayContents();
    const nextTip = state.level.id==='w1-03' ? 'Try Undo or pack another snack.' :
      state.level.id==='w1-01' ? 'Now pick another snack.' : boardPrompt;
    message(repositioning ? `${itemName(prop)} moved.${selected !== null ? ' Tap the box to place your piece.' : ''}` :
      state.history.length === 1 ? `${itemName(prop)} packed. ${nextTip}` : `${itemName(prop)} packed.`);
    if (settings.haptics) {
      if (native) native.send('haptic');
      else navigator.vibrate?.(12);
    }
    if (learning && complete(state)) {
      finished = true;
      message('You stacked it! Tap Peek to see the base piece.','fit');
      tools();
      ui.peek.focus({ preventScroll:true });
    } else if (!state.level.freePack && complete(state)) {
      const first = !save.stars[state.level.id];
      recordResult();
      trialPending = Boolean(native && !native.fullGame && !save.previewSeen && !save.stars['w2-01'] &&
        first && story.includes(state.level) && state.level.world===1 && !shelfReturn && !listReturn &&
        !['w1-15','w1-20'].includes(state.level.id) &&
        story.filter(b=>allowed(b) && save.stars[b.id]).length>=5);
      tools();
      message('Closing the box…');
      settleBox();
    }
    saveProgress();
    return true;
  }

  function checkLift(id) {
    if (state.level===stackingLesson && id===0) {
      message('The cookie box stays in place as your base for this lesson.');
      return false;
    }
    const blocker = liftBlocker(state,id);
    if (blocker === undefined) return true;
    view.showObstruction(blocker);
    message(blocker < 0 ? 'A divider blocks this piece.' :
      `Move ${itemName(state.items[blocker].prop)} first.`,'rule');
    return false;
  }

  function beginMove(id) {
    if (finished || showingInbound || moving !== null || !state.placements.has(id) || !checkLift(id)) return false;
    if (selected !== null) suspendedSelection = { selected, rotation, tipped, cursor };
    moving = id;
    view.setMoving(id);
    selectPiece(id,state.placements.get(id));
    return true;
  }

  function endMove() {
    const previous = suspendedSelection;
    resetSelection();
    if (previous) {
      ({ selected, rotation, tipped, cursor } = previous);
      tools();
    }
  }

  function stageMove(id) {
    if (!beginMove(id)) return;
    const { x,z } = state.placements.get(id);
    at([x,z],true);
    message(repositionPrompt);
  }

  function returnToTray() {
    const id = moving;
    if (id === null || !checkLift(id)) return;
    const pose = state.placements.get(id);
    const resumeSelection = suspendedSelection !== null;
    if (!lift(state, id)) {
      message('The side table is full. Pack a parked item first.', 'rule');
      return;
    }
    endMove();
    view.sync(state);
    trayContents();
    if (!resumeSelection) selectPiece(id,pose);
    message(`${itemName(state.items[id].prop)} returned to ${state.source ? 'the side table' : 'the tray'}.`);
    canvas.focus({ preventScroll:true });
    saveProgress();
  }

  function undoAction() {
    cancelGesture();
    const action = undo(state);
    if (!action) return;
    clearHint();
    endSlide();
    clearTimeout(chimeTimer);
    finished = false;
    ui.complete.hidden = true;
    trialPending = false;
    if (action.type !== 'move') resetSelection();
    updateAccess();
    syncBoard(action.type==='unpack');
    message(action.type === 'move' ? 'Move undone.' : 'Placement undone.');
    saveProgress();
  }

  function cancelSelection() {
    const repositioning = moving !== null;
    cancelGesture();
    if (!repositioning) resetSelection();
    message(selected !== null ? placementPrompt : state.placements.size ? boardPrompt : trayPrompt);
  }

  function cancelAim() {
    view.aim = null;
  }

  function cancelGesture() {
    cancelSearch();
    cancelAim();
    hideCorner();
    pointer = null;
    multi = null;
    touches.clear();
    endSlide();
    if (moving !== null) endMove();
    else if (selected !== null) at(null,true);
  }

  function swivel(direction = 1) {
    view.swivel(direction);
    updatePiecePreview();
    at(cell, true);
    if (!cell && !finished && !showingInbound && !bananaNeedsTurn()) {
      message(`View ${view.turn+1} of 4. Pieces stay in place.`);
    }
  }

  function centroid() {
    const positions = [...touches.values()].slice(0, 2);
    return positions.length === 2
      ? positions[0].map((value, axis) => (value + positions[1][axis]) / 2) : null;
  }

  function canTurnHere() {
    if (selected===null || showingInbound || finished) return false;
    const item=state.items[selected].item;
    const signature=r=>orient(item,r,tipped).cells.map(String).sort().join('|');
    return signature(rotation)!==signature((rotation+3)%4);
  }

  function hideCorner() {
    corner.hidden = corner.parentElement.id!=='camera-bar';
    corner.classList.remove('engaged');
  }

  function startDrag(drag) {
    if (drag.drag==='ignored' || selected===null || showingInbound) return;
    drag.probe = dragProbe(state,selected,moving!==null);
    const item = state.items[selected].item;
    const pose = orient(item,rotation,tipped);
    // Keep the cell actually picked up under the pointer, even for pieces
    // without a Turn target. Read the hit before the selected mesh is hidden.
    const origin = moving!==null && state.placements.get(selected);
    const hit = origin && drag.hit;
    drag.grab = hit ? pose.cells.findIndex(([x,z])=>x+origin.x===hit[0] && z+origin.z===hit[1]) :
      pose.cells.findIndex(([x,z])=>!x && !z);
    if (hit && drag.grab>=0) drag.offset = pose.cells[drag.grab];
    if (corner.disabled) return;
    corner.hidden = false;
    const rect = corner.getBoundingClientRect();
    if (rect.width<48 || rect.height<48 || (corner.parentElement.id!=='camera-bar' &&
        rect.right>document.querySelector('.settings-actions').getBoundingClientRect().left)) {
      hideCorner();
      return;
    }
    drag.corner = rect;
  }

  function crossCorner(drag,x,y) {
    const r = drag.corner;
    if (!r) return;
    const gap = Math.max(r.left-x,x-r.right,r.top-y,y-r.bottom);
    if (gap>12) {
      if (drag.inside) corner.classList.remove('engaged');
      drag.inside = false;
    } else if (gap<=0 && !drag.inside) {
      drag.inside = true;
      corner.classList.add('engaged');
      // Positive yaw turns left in the board's X/Z plane.
      rotation = (rotation+3)%4;
      const pose = orient(state.items[selected].item,rotation,tipped);
      drag.offset = pose.cells[Math.max(0,drag.grab)];
      updatePiecePreview();
      at(null,true);
      message('Turned clockwise. Drag back to the box.');
    }
  }

  function dragCell(drag,x,y,touch) {
    const hit = view.cellAt(x,y,drag.drag==='move' && touch);
    if (!hit || !drag.offset) return hit;
    return [hit[0]-drag.offset[0],hit[1]-drag.offset[1]];
  }

  function pointerDown(event) {
    // Suppress only the click generated by the previous drag. A deliberate
    // tap on the next card can arrive well inside the synthetic-click delay.
    muteClickUntil = 0;
    if (camera.moving) return;
    if (finished || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const source = event.target.closest('[data-item]');
    const board = event.target === canvas;
    if (!source && !board && !(event.pointerType === 'touch' && touches.size)) return;
    cancelSearch();
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, [event.clientX,event.clientY]);
      if (touches.size >= 2) {
        if (!multi) multi = { start: centroid(), turned: false };
        hideCorner();
        pointer = null;
        endSlide();
        if (moving !== null) endMove();
        else at(null, true);
        return;
      }
    }
    if (!pointer) {
      const hit = board && (showingInbound || state.placements.size) ? view.pieceHit(event.clientX,event.clientY) : null;
      pointer = { id:event.pointerId, x:event.clientX, y:event.clientY,
        item:source ? Number(source.dataset.item) : null, drag:null, board,
        placed:hit?.id ?? null, hit:hit?.cell };
    }
  }

  function pointerMove(event) {
    if (camera.moving) return;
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
        for (const motion of ui['piece-grid'].getAnimations?.() ?? []) motion.cancel();
        if (pointer.item !== null) {
          choose(pointer.item);
          pointer.drag = 'tray';
        } else {
          pointer.drag = pointer.placed !== null && beginMove(pointer.placed) ? 'move' : 'ignored';
        }
        startDrag(pointer);
      }
      if (pointer.drag === 'tray' || pointer.drag === 'move') {
        const drag = pointer;
        crossCorner(drag,x,y);
        view.aim = ()=>{
          if (pointer===drag && !multi && !camera.moving)
            slide(dragCell(drag,x,y,event.pointerType==='touch'));
        };
        view.scheduleFrame();
      }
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
    cancelAim();
    const prior = pointer;
    if (!canceled) crossCorner(prior,event.clientX,event.clientY);
    hideCorner();
    pointer = null;
    if (canceled) {
      if (moving !== null) cancelSelection();
      else at(null, true);
      return;
    }
    const [x,y] = [event.clientX,event.clientY];
    if (prior.drag) {
      muteClickUntil = performance.now() + 350;
      if (prior.drag === 'ignored') return;
      if (!commit(dragCell(prior,x,y,event.pointerType==='touch')) && prior.drag === 'move') {
        const kind = feedback.dataset.kind;
        const reason = feedback.textContent;
        endMove();
        if (kind === 'blocked' || kind === 'rule') message(reason,kind);
        else message('Piece stayed in its original spot.');
      }
    } else if (prior.board) {
      if (selected !== null) commit(view.cellAt(x,y));
      else if (prior.placed !== null) {
        if (showingInbound) liftIncoming(prior.placed);
        else stageMove(prior.placed);
      }
    }
  }

  tray.addEventListener('click', (event) => {
    const button = event.target.closest('[data-item]');
    if (!button || (event.detail && performance.now() < muteClickUntil)) return;
    const id = Number(button.dataset.item);
    choose(id);
  });
  // With reduced motion, a result can replace the board before a touch
  // generates its click. Require a fresh press on the result controls.
  let boardTouch = false;
  document.addEventListener('pointerdown', event => {
    boardTouch = event.pointerType==='touch' && (event.target===canvas || !!event.target.closest('[data-item]'));
    pointerDown(event);
  });
  ui.complete.addEventListener('click', event => {
    if (boardTouch && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  document.addEventListener('pointermove', pointerMove);
  document.addEventListener('pointerup', pointerEnd);
  document.addEventListener('pointercancel', (event) => pointerEnd(event, true));
  canvas.addEventListener('lostpointercapture', (event) => pointerEnd(event,true));
  window.addEventListener('resize', () => { if (pointer) cancelGesture(); });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) cancelGesture(); });
  window.addEventListener('blur', () => {
    cancelGesture();
    endPeekPress();
  });
  canvas.addEventListener('pointerleave', event => {
    // Touch sends pointerleave immediately after lift. Keep the reason a drop failed.
    if (event.pointerType==='touch' && ['blocked','rule'].includes(feedback.dataset.kind)) return;
    if (!pointer && selected !== null) at(null);
  });
  function aimOrigin() {
    // Start at the top left of this view, accounting for the whole piece.
    // Otherwise a fresh Place after a half turn can start over the far rim.
    const [width,depth] = orient(state.items[selected].item,rotation,tipped).size;
    const x = Math.max(0,state.size[0]-width);
    const z = Math.max(0,state.size[1]-depth);
    return [[0,0],[0,z],[x,z],[x,0]][view.turn];
  }

  function aim(dx,dz) {
    if (selected===null || finished) return;
    if (view.camera.zoom!==1) camera.overview();
    // Arrow keys and the on-screen arrows follow the view after Swivel.
    // Placements and saved coordinates remain in the box's coordinate system.
    for (let turn=0;turn<view.turn;turn++) [dx,dz] = [dz,-dx];
    const [x,z] = cursor ?? aimOrigin();
    const target = [Math.max(0,Math.min(state.size[0]-1,x+dx)),
      Math.max(0,Math.min(state.size[1]-1,z+dz))];
    at(target,true);
    byId('aim-position').textContent = `Column ${target[0]+1}, row ${target[1]+1}.`;
  }

  const placeAtCursor = () => {
    if (selected!==null && !finished) commit(cursor ?? aimOrigin());
  };
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { cancelSelection(); return; }
    if (selected === null || finished) return;
    const arrow = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] }[event.key];
    if (arrow) {
      event.preventDefault();
      aim(...arrow);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      placeAtCursor();
    }
  });
  ui.place.addEventListener('click',placeAtCursor);
  ui['move-packed'].addEventListener('click', () => {
    ui['packed-pieces'].replaceChildren(...[...state.placements].map(([id,{ x,z,y }]) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.packed = id;
      const name = itemName(state.items[id].prop);
      button.textContent = `${name} · row ${z+1}, column ${x+1}, layer ${y+1}`;
      button.disabled = !canLift(state,id);
      li.append(button);
      return li;
    }));
    ui['move-panel'].showModal();
  });
  ui['packed-pieces'].addEventListener('click', (event) => {
    const button = event.target.closest('[data-packed]');
    if (!button) return;
    ui['move-panel'].close();
    stageMove(Number(button.dataset.packed));
    ui.place.focus({ preventScroll:true });
  });
  ui['return-to-tray'].addEventListener('click',returnToTray);
  ui['cell-controls'].addEventListener('click',(event) => {
    const direction = event.target.closest('[data-step]');
    if (direction) aim(...direction.dataset.step.split(',').map(Number));
  });
  ui.undo.addEventListener('click', undoAction);
  corner.addEventListener('click',event=>{
    if (camera.moving || pointer || (event.detail && performance.now()<muteClickUntil) || !canTurnHere()) return;
    turn(-1);
  });
  ui.turn.addEventListener('click', () => turn(1));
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
      if (next!==null) openNext(next);
    });
  }
  ui['finish-free'].addEventListener('click',() => ui.hub.click());
  ui.restart.addEventListener('click', () => {
    if (!finished && state.history.length) {
      cancelGesture();
      ui['reset-panel'].showModal();
    } else loadLevel(index,true);
  });
  ui['reset-confirm'].addEventListener('click', () => {
    ui['reset-panel'].close();
    loadLevel(index,true);
  });
  function returnFromTrial() {
    const origin = storyById.get(save.previewOrigin);
    if (origin) loadLevel(story.indexOf(origin));
  }
  byId('fridge-trial').addEventListener('click',()=>{
    if (!trialPending || !native || native.fullGame) return;
    save.previewOrigin = state.level.id;
    loadLevel(story.indexOf(storyById.get('w2-01')));
  });
  byId('leave-trial').addEventListener('click',returnFromTrial);
  byId('trial-back').addEventListener('click',returnFromTrial);
  function openNext(target) {
    const level = levels[target];
    const retry = listReturn && !level.freePack && complete(restoreBoard(level,catalogue,save.boards[level.id]));
    loadLevel(target,retry,true,true);
  }
  ui.continue.addEventListener('click', () => {
    if (lessonReturn) exitLesson();
    else if (shelfReturn?.id===state.level.id) ui.hub.click();
    else if (listReturn) {
      const next = nextIndex(1);
      if (next===null) openHome();
      else openNext(next);
    }
    else if (state.level.date) {
      openHome();
      const archive = ui['daily-archive'].closest('details');
      archive.open = true;
      archive.scrollIntoView({block:'start'});
      archive.querySelector('summary').focus({preventScroll:true});
    }
    else if (storyExit()) {
      const {target} = storyExit();
      if (target) loadLevel(story.indexOf(target));
      else {
        openHome(false);
        if (state.level.world===3) shelf.show();
      }
    }
    else if (native && !native.fullGame && state.level.id==='w2-01') openHome(false);
    else if ((collectionOf(state.level) || state.level.original) && nextIndex(1)===null) openHome();
    else loadLevel(nextIndex(1) ?? index,nextIndex(1)===null);
  });
  ui['replay-result'].addEventListener('click',() => loadLevel(index,true));
  ui['favorite-board'].addEventListener('click', () => {
    const {id} = state.level;
    if (!canFavorite(state.level)) return;
    save.favorites = save.favorites.includes(id) ? save.favorites.filter((saved) => saved!==id) :
      [...save.favorites,id];
    saveProgress(false,undefined,false,id);
    updateFavoriteButton();
    if (ui['hub-panel'].open) refreshHub();
  });
  ui['zoom-board'].addEventListener('click', () => {
    settingsPanel.open = false;
    const zoomed = ui['zoom-board'].getAttribute('aria-pressed')!=='true';
    ui['zoom-board'].setAttribute('aria-pressed',String(zoomed));
    view.zoomBoard(zoomed);
  });
  ui.sound.addEventListener('click', () => {
    settings.sound = !settings.sound;
    if (!settings.sound) {
      endSlide();
      for (const player of players.values()) player.pause();
    }
    applySettings();
    saveProgress(false,'sound');
  });
  ui['home-sound'].addEventListener('click',() => ui.sound.click());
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
  function openHome(restoreCollection = true) {
    if (lessonReturn) { exitLesson(); return; }
    cancelGesture();
    ui['hub-panel'].showModal();
    refreshHub();
    homeScrollArea.scrollTop = restoreCollection ? homeScroll ?? 0 : 0;
    if (restoreCollection) {
      const list = listReturn ? listReturn.list : collectionOf(state.level) ? packFor(state.level).list : lunchboxClub.includes(state.level) ? ui['club-list'] :
        alternateRequests.includes(state.level) ? byId('alternate-list') :
        replayBoards.includes(state.level) ? ui['replay-boards'] :
          state.level.freePack ? ui['free-pack'] : state.level.date ? ui['daily-archive'] : null;
      const button = state.level.date ? list?.querySelector(`[data-daily-date="${state.level.date}"]`) :
        list?.querySelector(`[data-level-index="${index}"]`) ?? (listReturn && list.querySelector('button'));
      if (button) {
        list.closest('details').open = true;
        button.scrollIntoView({ block:'nearest' });
        button.focus({ preventScroll:true });
      } else if (listReturn) {
        ui['hub-play'].focus();
      }
    }
    updateMusic();
  }
  const shelf = createCozyShelf({
    manifest,save,collection:shelfCollection,
    persist(options) {
      writeSave(storage,save,levels,options);
      native?.send('save',JSON.stringify(save));
      if (ui['hub-panel'].open) refreshHub();
    },
    launch(level,focusId) {
      if (!allowed(level)) return;
      listReturn = null;
      homeScroll = homeScrollArea.scrollTop;
      ui['hub-panel'].close();
      shelfReturn = { id:level.id,focusId };
      const moves = save.boards[level.id];
      loadLevel(levels.indexOf(level),Boolean(moves && complete(restoreBoard(level,catalogue,moves))));
    },
  });
  ui.hub.addEventListener('click', () => {
    openHome(!shelfReturn);
    if (shelfReturn && ui['hub-panel'].open) shelf.show(shelfReturn.focusId);
  });
  ui['hub-play'].addEventListener('click', () => {
    const target = homeTarget();
    shelfReturn = null;
    ui['hub-panel'].close();
    if (target!==index) openNext(target);
    else if (finished) loadLevel(target,true);
  });
  ui['open-free-pack'].addEventListener('click', () => {
    const section = ui['free-pack-section'];
    section.open = true;
    section.querySelector('summary').focus({ preventScroll:true });
    section.scrollIntoView({ block:'start' });
  });
  ui['hub-shelf'].addEventListener('click', () => shelf.show());
  ui['hub-panel'].addEventListener('close',updateMusic);
  for (const list of [byId('improve-list'),byId('alternate-list'),ui['world-map'],ui['replay-boards'],ui['free-pack'],ui['club-list'],ui['favorites-list'],...packs.map(pack=>pack.list)]) {
    list.addEventListener('click', (event) => {
      const button = event.target.closest('[data-level-index]');
      if (!button) return;
      const target = levels[Number(button.dataset.levelIndex)];
      if (!allowed(target)) { offer('locked-box'); return; }
      homeScroll = homeScrollArea.scrollTop;
      ui['hub-panel'].close();
      const name = list===ui['favorites-list'] ? 'Favourites' : list===byId('improve-list') ? 'Improve stars' : null;
      listReturn = name ? {list,name,ids:[...list.querySelectorAll('[data-level-index]')]
        .map(item=>levels[Number(item.dataset.levelIndex)].id)} : null;
      shelfReturn = null;
      openNext(Number(button.dataset.levelIndex));
    });
  }
  ui['shuffle-replay'].addEventListener('click', () => {
    const choices = replayChoices();
    if (!choices.length) return;
    const choice = choices[Math.floor(Math.random()*choices.length)];
    const moves = save.boards[choice.id];
    const restart = !moves || complete(restoreBoard(choice,catalogue,moves));
    ui['hub-panel'].close();
    loadLevel(levels.indexOf(choice),restart);
  });
  function openDaily(date) {
    homeScroll = homeScrollArea.scrollTop;
    ui['hub-panel'].close();
    loadLevel(dailyIndex(date));
  }
  ui.daily.addEventListener('click', () => openDaily(dateKey()));
  ui['daily-archive'].addEventListener('click',(event) => {
    const date = event.target.closest('[data-daily-date]')?.dataset.dailyDate;
    if (date) openDaily(date);
  });
  const settingsControls = settingsPanel.querySelector('.settings-panel');
  ui['home-settings'].addEventListener('click', () => {
    ui['home-settings-panel'].append(settingsControls);
    ui['home-settings-panel'].showModal();
  });
  ui['home-settings-panel'].addEventListener('close',() => settingsPanel.append(settingsControls));
  function showHelp() {
    settingsPanel.open = false;
    ui['context-tip'].textContent = state.source ? 'Unload exposed cargo to the side table before packing it.' :
      state.size[2]>1 ? 'Place stackable pieces first. Peek helps you see the lower ones.' :
        'Use the item’s outline to check how it will fit before you pack it.';
    ui['help-panel'].showModal();
  }
  ui.help.addEventListener('click',showHelp);
  ui['home-help'].addEventListener('click',showHelp);

  function enterLesson(next = null) {
    if (lessonReturn) return;
    lessonReturn = { index,next,home:ui['hub-panel'].open };
    ui['help-panel'].close();
    ui['home-settings-panel'].close();
    ui['hub-panel'].close();
    loadLevel(lessonIndex,true);
  }
  function exitLesson(advance = false) {
    if (!lessonReturn) return;
    const { index:previous,next,home } = lessonReturn;
    lessonReturn = null;
    loadLevel((advance && next!==null) ? next : previous);
    if (home) ui.hub.click();
    else canvas.focus({ preventScroll:true });
  }
  ui['start-stacking'].addEventListener('click',() => enterLesson());
  ui['learn-stacking'].addEventListener('click',() => enterLesson());
  ui['practise-next'].addEventListener('click',() => enterLesson(nextIndex(1)));
  ui['lesson-exit'].addEventListener('click',() => exitLesson(finished));
  for (const [name,x] of [['lesson-overhang',1],['lesson-support',0]]) {
    ui[name].addEventListener('click', () => {
      if (finished || state.level!==stackingLesson) return;
      choose(1);
      rotation = 0;
      at([x,0],true);
      if (x===0) message('Fits on layer 2. Tap Place to stack it.','fit');
      tools();
    });
  }
  ui.defer.addEventListener('click', () => {
    const next = nextIndex(1);
    if (finished || !story.includes(state.level)) return;
    save.deferred = state.level.id;
    writeSave(storage,save,levels,{deferred:true});
    settingsPanel.open = false;
    if (next===null) {
      saveProgress(false);
      ui.hub.click();
    } else openNext(next);
  });
  ui['resume-deferred'].addEventListener('click', () => {
    const deferred = story.findIndex(({id}) => id===save.deferred);
    if (deferred<0 || !allowed(story[deferred])) return;
    save.deferred = null;
    writeSave(storage,save,levels,{deferred:true});
    ui['hub-panel'].close();
    loadLevel(deferred);
  });
  ui.theme.addEventListener('change', () => setTheme(ui.theme.value,true));
  ui['full-game'].addEventListener('click',() => offer('menu'));
  ui['finale-offer'].addEventListener('click',() => offer('finale'));
  ui['settings-offer'].addEventListener('click',() => offer('settings'));
  ui['restore-game'].addEventListener('click',() => offer('settings',true));
  ui['more-games'].addEventListener('click',event => {
    const game = event.target.closest('[data-game]');
    if (game) native?.send('more-game',game.dataset.game);
  });
  ui.privacy.addEventListener('click',() => native?.send('privacy'));
  ui.keepsake.addEventListener('click', () => {
    const secret = ui.keepsake.dataset.secret;
    if (!secrets.includes(secret) || save.secret.includes(secret)) return;
    save.secret.push(secret);
    markNewShelfItem(secret);
    updateKeepsake();
    saveProgress(false);
    optionAt(bonusIndex).hidden = save.secret.length!==secrets.length;
    play(save.secret.length===secrets.length ? 'unlock' : 'secret_found');
    message(save.secret.length===secrets.length ? 'All three keepsakes found. The Secret Box is on the Cozy Shelf.' :
      `You found ${manifest.secrets.items[secret].name}.`,'fit');
  });
  for (const [label, choices] of [
    ...Object.entries(phases).map(([world,{name}]) => [name,story.filter((level) => level.world===Number(world))]),
    ['Lunchbox Club',lunchboxClub],
    ...packs.map(({name,boards})=>[name,boards]),
    ['Extras',levels.slice(story.length).filter((level) => level!==stackingLesson && !collectionOf(level) && !lunchboxClub.includes(level))],
  ]) {
    const group = document.createElement('optgroup');
    group.label = label;
    if (label==='Extras') group.id = 'extras';
    for (const level of choices) {
      const option = new Option(levelLabel(level),String(levels.indexOf(level)));
      if (level===secretLevel && save.secret.length!==secrets.length) option.hidden = true;
      group.append(option);
    }
    selectLevel.append(group);
  }
  selectLevel.addEventListener('change', () => loadLevel(Number(selectLevel.value)));
  const requested = params.has('level') ? story.findIndex((level) =>
    level.world===Number(params.get('world') ?? 1) && level.n===Number(params.get('level'))) : -1;
  if (save.active.startsWith('daily-')) dailyIndex(save.active.slice(6));
  const resume = Math.max(0,levels.findIndex(({id}) => id===save.active));
  const dailyParam = params.get('daily');
  const dailyTarget = dailyParam ? dailyIndex(dailyParam==='1' ? dateKey() : dailyParam) : -1;
  const pack = extras.find((level) => level.id===params.get('pack'));
  loadLevel(dailyTarget>=0 ? dailyTarget : params.has('secret') ? bonusIndex :
    pack ? levels.indexOf(pack) : requested>=0 ? requested : resume,false,false);
  nativeReady = true;
  if (native && requested<0 && !dailyParam && !params.has('secret') && !pack) openHome(false);
  document.documentElement.dataset.ready = 'true';
  // Never delay the first board or the native bridge for unrelated palettes.
  requestAnimationFrame(async ()=>{
    const loaded = await Promise.all(themeFiles.map(entry=>entry===selectedFile && currentTheme ?
      currentTheme : loadTheme(entry[1])));
    themes.splice(0,themes.length,...loaded.filter(Boolean));
    renderThemes(totalStars());
    if (native && !view.lowMemory && ui['hub-panel'].open && window.requestIdleCallback) {
      // Wait for menu transitions and asset uploads to finish. Skip this
      // entirely if the player starts packing or the app goes to sleep.
      const prepare = () => window.requestIdleCallback(() => {
        if (appActive && !document.hidden && ui['hub-panel'].open) view.preparePlacement();
      });
      setTimeout(prepare,300);
    }
  });
}

start().catch((error) => {
  message(`The packing table couldn’t load. ${error.message}`, 'blocked');
  document.documentElement.dataset.ready = 'error';
  console.error(error);
});
