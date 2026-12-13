import { courseData } from './terrain.js';
import { collisionPulse } from './finish.js';
import { bakeryExit } from './kitchen.js';
import { ROUTE_PILOTS } from './route-pilots.js';
import { assetURL, loadAsset } from './assets.js';
import { botInput } from './ai.js';
import { CUP_POINTS, TROPHIES, cupStandings } from './data/cup.js';
import { BONUS_TRACK, CUPS, TRACK_NAMES, bonusUnlocked, canDrive, canEnter, cupStars, dailyDay, dailyTrack, edition } from './data/content.js';
import { RACERS, freeRacers, isFreeRacer, paidRacers } from './data/racers.js';
import { GARAGE, addStars, equipment, garageAvailable, starTotal } from './progress.js';
import { SURFACES } from './surfaces.js';
import { DT, raceRoster, makeRace, resetKart, standings, stepRace } from './engine.js';
import { GHOST_HZ, recordGhost, firstSplit } from './ghost.js';
import { ITEMS, itemPool } from './items.js';
import { createView } from './render3d.js';
import { loadSave, writeSave } from './save.js';
import { createSound } from './sound.js';
import { clamp, makeTrack } from './track.js';

const params = new URLSearchParams(location.search || globalThis.snackKartsQuery || '');
const routePreview = params.get('routePilot') === '1';
const $ = id => document.getElementById(id);
const game = $('game');
const canvas = $('race');
let save = loadSave();
const native = edition() === 'native';
let paid = native && globalThis.snackKartsFullGame === true;
let cupIndex = Number.isInteger(save.settings.cupIndex) ? clamp(save.settings.cupIndex,0,native ? CUPS.length - 1 : 0) : 0;
let raceClass = '100';
let trial = null;
let recordClass = '100';
let recordCup = 0;
const developers = new Map();
const benchmarkLoads = new Map();
function loadBenchmarks(id) {
  if (!benchmarkLoads.has(id)) {
    const pending = loadAsset('data/ghosts/' + id + '.json','json').then(entries => {
      for (const [classId,ghost] of Object.entries(entries)) {
        if (ghost.revision === 2 && ghost.poses?.length) developers.set(id + ':' + classId,ghost);
      }
    }).catch(error => { benchmarkLoads.delete(id); throw error; });
    benchmarkLoads.set(id,pending);
  }
  return benchmarkLoads.get(id);
}
const sound = createSound();
const savedSettings = () => ({
  racer: Number.isInteger(save.settings.racer) ? clamp(save.settings.racer, 0, RACERS.length - 1) : 0,
  control: save.settings.control === 'slide' ? 'slide' : 'buttons',
  controlSelected: save.settings.controlSelected ?? ['slide', 'buttons'].includes(save.settings.control),
  orientation: save.settings.orientation === 'landscape' ? 'landscape' : 'portrait',
  showBrake: save.settings.showBrake !== false,
  learningPace: save.settings.learningPace !== false,
  cameraDistance: save.settings.cameraDistance === 'close' ? 'close' : 'standard',
  textured: save.settings.textured === true,
  quality: params.get('quality') === 'low' || save.settings.quality === 'low' ? 'low' : 'high',
  assist: save.settings.assist === true,
  steeringAssist: save.settings.steeringAssist === true,
  sound: save.settings.sound !== false,
  music: save.settings.music !== false,
  motion: save.settings.motion ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
  bigText: save.settings.bigText === true,
  haptics: save.settings.haptics !== false,
});
const settings = savedSettings();
const labels = {
  textured: 'textured', assist: 'assist', 'steering-assist': 'steeringAssist', sound: 'sound', music: 'music', motion: 'motion',
  'big-text': 'bigText', haptics: 'haptics', 'show-brake': 'showBrake', 'learning-pace': 'learningPace',
};
const settingChoices = { controls: 'control', graphics: 'quality', 'camera-distance': 'cameraDistance',
  'screen-orientation': 'orientation' };
const settingsTabs = [...document.querySelectorAll('#setup [role="tab"]')];
let settingsBack = null;
let settingsFromPause = false;
const controls = { anchor: null, held: new Map(), steer: 0, tapTurn: 0, tapTicks: 0,
  keys: new Set(), fire: false, itemPointer: null };
const steerButtons = [...document.querySelectorAll('[data-steer]')];
const holdButtons = [...steerButtons, $('brake')];
const coarsePointer = matchMedia('(pointer: coarse)');
const wideView = matchMedia('(orientation: landscape)');
const lessonSteps = [
  'Steer left',
  'Now steer right',
  'Hold right through the bend',
  'Straighten or release to boost',
  'Drive through the glowing tin',
  'Use the Espresso Shot',
];
const CLASS_NAMES = { '100': '100cc', '150': '150cc', mirror: 'Mirror' };
const GHOST_NAMES = { personal: 'Your ghost', developer: 'Developer ghost' };
const KART_STYLES = { balanced: 'Steady speed and steering', drift: 'Quicker drift boosts', speed: 'Higher top speed, wider turns' };
const STAR_GOALS = ['Win a race', 'Release 5 purple boosts', 'Beat the developer time'];
const FINISH_COINS = [24, 22, 20, 18, 17, 16];
const ITEM_REVEAL_TICKS = 36;
let keyboardActive = false;
const keyboard = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'KeyF']);
const perf = params.has('perf') ? { duration: clamp(Number(params.get('perf')) || 20, 2, 30),
  frames: [], triangles: 0, calls: 0, start: null } : null;
const previous = [];
const tracks = new Map();
const layouts = new Map();
let panelRevision = 0;
const routePreviews = new Map();
let race;
let view;
let mode = 'loading';
let loadingRace = false;
let changingOrientation = false;
let raceKind = 'practice';
let previousFrame = null;
let accumulator = 0;
let action = [];
let introFlags = null;
let lesson = null;
let steeringCueUsed = false;
let itemReveal = null;
let announcement = '';
let announceUntil = 0;
let saveTimer;
window.snackKartsSaved = (stamp, ok) => {
  if (save.savedAt !== stamp) return;
  clearTimeout(saveTimer);
  $('save-warning').hidden = ok;
};
$('retry-save').onclick = () => persist();
let lockedContent = null;

function bridge(message) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

function setText(id, value) {
  const target = $(id);
  if (target.textContent !== value) target.textContent = value;
}

function persist() {
  save.settings = { ...settings, cupIndex };
  if (routePreview) return;
  const ok = writeSave(save);
  clearTimeout(saveTimer);
  if (ok && window.ReactNativeWebView) {
    const stamp = save.savedAt;
    saveTimer = setTimeout(() => window.snackKartsSaved(stamp, false), 5000);
  } else $('save-warning').hidden = ok;
}

function clearInput() {
  controls.anchor = null;
  controls.held.clear();
  controls.steer = 0;
  controls.tapTicks = 0;
  controls.keys.clear();
  controls.fire = false;
  controls.itemPointer = null;
  updateHeldButtons();
}

function readSettings() {
  for (const [id, field] of Object.entries(labels)) settings[field] = $(id).checked;
  sound.mute(!settings.sound, !settings.music);
  document.documentElement.classList.toggle('big-text', settings.bigText);
  for (const button of steerButtons) button.hidden = settings.control !== 'buttons';
  $('brake').hidden = !settings.showBrake;
}

function selectSettingsTab(tab) {
  for (const button of settingsTabs) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = !selected;
  }
}

function showSettings(tab = settingsTabs[0]) {
  panel('settings', 'Settings', '', [['Back', settingsBack]]);
  selectSettingsTab(tab);
  tab.focus({ preventScroll: true });
}

function openSettings() {
  settingsFromPause = mode === 'pause';
  const origin = settingsFromPause ? $('pause-settings') : $('home-settings');
  const position = $('overlay').scrollTop;
  settingsBack = () => {
    if (settingsFromPause) showPause();
    else menu();
    $('overlay').scrollTop = position;
    origin.focus({ preventScroll: true });
  };
  showSettings();
}

function showDriveGuide(back) {
  const paused = mode === 'pause' || (mode === 'settings' && settingsFromPause);
  const entries = paused ? [['Back', back]] : [['Try the lesson', startLesson], ['Back', back]];
  panel('guide', 'How to Drive', 'Your kart accelerates by itself.', entries);
  setText('drive-guide-controls', settings.control === 'buttons'
    ? 'Use the arrows at the bottom. Tap for a small correction or hold to keep turning. After the drift meter lights up, release to boost.'
    : 'Place your thumb low on the track view. Slide sideways from that spot to turn. Ease back toward your starting point or lift to straighten.');
  setText('drive-guide-brake', settings.showBrake ? 'Hold Brake to slow down. Release to accelerate again.' : '');
  $('drive-guide-brake').hidden = !settings.showBrake;
  $('drive-guide-keys').hidden = native || (coarsePointer.matches && !keyboardActive);
}

function takeSnapshot() {
  for (const kart of race.karts) {
    previous[kart.id] ??= {};
    const snapshot = previous[kart.id];
    snapshot.x = kart.x;
    snapshot.y = kart.y;
    snapshot.z = kart.z;
    snapshot.heading = kart.heading;
    snapshot.speed = kart.speed;
    snapshot.slip = kart.slip;
    snapshot.respawns = kart.respawns;
  }
}

function formatTime(tick) {
  const hundredths = Math.max(0, Math.floor(tick * 100 / 60));
  return `${Math.floor(hundredths / 6000)}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')}`;
}

function driverName(id) {
  return id === 0 ? 'You' : race.karts[id].name;
}

function cupStand(rows, roster) {
  const stand = $('cup-stand');
  stand.replaceChildren();
  stand.hidden = !roster;
  if (!roster) return;
  stand.classList.toggle('salute', !settings.motion && settings.quality !== 'low');
  for (const rank of [2,1,3]) {
    const {id} = rows[rank-1];
    const [model,name] = roster[id];
    const step = document.createElement('div');
    const kart = new Image();
    kart.alt = '';
    kart.src = assetURL('assets/icons/' + RACERS[model].model + '.png');
    const label = document.createElement('strong');
    label.textContent = rank + ' · ' + name;
    step.append(kart,label);
    if (!id) step.dataset.player = '';
    stand.append(step);
  }
}

function showRows(rows) {
  // A restored Cup can open on top of a different or solo race.
  const roster = mode === 'podium' ? raceRoster(save.cup.racer,
    native && paid && save.cup.fleet !== false) : null;
  cupStand(rows,roster);
  const list = $('results');
  list.replaceChildren();
  for (const [position, { id, value }] of rows.entries()) {
    const item = document.createElement('li');
    if (id === 0) item.dataset.player = '';
    for (const text of [String(position + 1), roster ? roster[id][1] : driverName(id), value]) {
      const field = document.createElement('span');
      field.textContent = text;
      item.append(field);
    }
    list.append(item);
  }
  list.hidden = rows.length === 0;
}

function showActions(entries) {
  action = entries.map(([, run]) => run);
  $('actions').hidden = entries.length === 0;
  for (const [i, id] of ['primary', 'secondary', 'tertiary'].entries()) {
    $(id).hidden = !entries[i];
    if (entries[i]) setText(id, entries[i][0]);
  }
}

function panel(state, heading, details, entries, rows = [], status = '') {
  mode = state;
  panelRevision++;
  previousFrame = null;
  game.toggleAttribute('data-racing', state === 'race');
  const home = state === 'menu';
  $('overlay').dataset.screen = state;
  $('home-masthead').hidden = !home;
  $('home-hero').hidden = !home;
  $('full-game-card').hidden = !home || !native;
  $('home-utilities').hidden = state !== 'settings' || !native || settingsFromPause;
  $('class-note').hidden = !home || !native;
  $('overlay').hidden = state === 'race';
  $('hud').hidden = state !== 'race';
  $('drive').hidden = state !== 'race' || !!perf;
  $('starting-grid').hidden = true;
  $('race-medal').hidden = true;
  $('setup').hidden = state !== 'settings';
  $('pause-options').hidden = state !== 'pause';
  $('records').hidden = state !== 'records';
  $('ghost-challenge-open').hidden = state !== 'trials';
  $('ghost-setup').hidden = state !== 'ghost-challenge';
  $('drive-guide').hidden = state !== 'guide';
  $('item-legend').hidden = state !== 'guide' && state !== 'items';
  $('item-legend-heading').hidden = state === 'items';
  $('home-races').hidden = !home || !!perf;
  $('change-kart').hidden = !home || !!perf;
  $('kart-picker').hidden = state !== 'karts';
  $('class-setting').hidden = !native;
  $('extra-actions').hidden = !home || !!perf;
  $('garage').hidden = state !== 'garage';
  $('build-version').hidden = state !== 'menu';
  $('host').hidden = state !== 'podium';
  $('loading').hidden = state !== 'loading';
  $('perf-report').hidden = !perf || state !== 'race';
  $('incoming').hidden = true;
  $('wrong').hidden = true;
  $('overlay').scrollTop = 0;
  clearInput();
  accumulator = 0;
  setText('race-message', '');
  setText('control-tip', '');
  setText('lesson-tip', '');
  setText('panel-title', heading);
  setText('intro', details);
  $('bonus-drive').hidden = state !== 'podium' || save.cup?.cupIndex !== 0 || save.cup?.raceClass !== '100';
  $('fitting').hidden = state !== 'garage';
  $('pit-tip').hidden = state !== 'garage';
  if (state !== 'garage') $('pit-tip').open = false;
  $('status').hidden = !status;
  setText('status', status);
  showRows(rows);
  showActions(entries);
  sound.play(state === 'race' && !perf && race.tick >= 0);
}

function goldFor(cup) {
  return save.trophies[`${cup}:100`] === 0;
}

function applicable(mode, { cup = cupIndex, track, classId = raceClass, racer = settings.racer, day } = {}) {
  return canEnter({ native, paid, mode, cup, track, day, raceClass: classId, racer, gold: goldFor(cup), save });
}

function syncSelectors() {
  $('race-class').replaceChildren(...[['100','100cc'],['150','150cc'],['mirror','Mirror']].map(([value,title]) =>
    new Option(title+(value !== '100' && (!paid || !goldFor(cupIndex)) ? ' · 🔒 Locked' : ''),value)));
  $('race-class').value = raceClass;
  const selected = $('practice-track').value;
  $('practice-track').replaceChildren(...CUPS[cupIndex].tracks.map(track => new Option(TRACK_NAMES[track],track)));
  if (CUPS[cupIndex].tracks.includes(selected)) $('practice-track').value = selected;
  $('restore').hidden = !native;
  $('privacy').hidden = !native;
}

function garageGoal() {
  const stars = cupStars(save, 0);
  if (save.kitchenComplete && save.equipped.wheels !== 'checks' && !save.owned.includes('checks'))
    return 'Kitchen checks earned · Try them in the Garage.';
  if (cupIndex === 0 && stars < 5 && (!save.cup || save.cup.results.length === 4))
    return stars < 2 ? `Pretzel Roadster · ${stars}/2 Kitchen stars` : `Jam Tart Drifter · ${stars}/5 Kitchen stars`;
  if (paid && cupIndex > 0 && cupStars(save,cupIndex) < 2) {
    const driver = RACERS.find(entry => entry.goal?.cup === cupIndex);
    if (driver) return `${driver.kart} · ${cupStars(save,cupIndex)}/2 stars here`;
  }
  if (save.breakfastRibbon && save.equipped.trail !== 'honey' && !save.owned.includes('honey'))
    return 'Honey trail earned · Try it in the Garage.';
  const next = GARAGE.find(item => item.price > 0 && !save.owned.includes(item.id)
    && garageAvailable(save, item, native, paid));
  if (!next) return 'Find your next star in Track Records.';
  const left = next.price - save.coins;
  return left > 0 ? `${next.name} is ${left} coins away.` : `${next.name} is ready in the Garage.`;
}

function chooseFreeCup() {
  cupIndex = 0;
  raceClass = '100';
  if (!canDrive(RACERS[settings.racer], paid, save)) settings.racer = 0;
  persist();
  menu();
}

function actionButton(text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.onclick = onClick;
  return button;
}

function choiceCopy(title, detail) {
  const copy = document.createElement('span');
  copy.className = 'choice-copy';
  const name = document.createElement('strong');
  name.textContent = title;
  const caption = document.createElement('small');
  caption.textContent = detail;
  copy.append(name, caption);
  return copy;
}

function showLockedContent(content) {
  lockedContent = content;
  const cup = content.cup === undefined ? null : CUPS[content.cup];
  const driver = content.racer;
  const available = driver && canDrive(driver, paid, save);
  const description = cup ? cup.tracks.map(id => TRACK_NAMES[id]).join(' · ')
    : available ? KART_STYLES[driver.archetype] : kartRequirement(driver);
  const entries = [['Back', cup ? menu : showKarts]];
  if (available) entries.unshift(['Select kart', () => selectKart(driver)]);
  else if (native && !paid && (cup || !isFreeRacer(driver))) entries.unshift(['Unlock Full Game', openOffer]);
  panel('locked-content', cup?.name ?? driver.kart, description, entries);
}

function selectKart(driver) {
  settings.racer = driver.id;
  persist();
  menu();
}

function kartRequirement(driver) {
  const { goal } = driver;
  const requirements = [];
  if (!isFreeRacer(driver) && !paid) requirements.push('Full Game');
  if (goal) {
    const progress = Math.min(cupStars(save, goal.cup), goal.stars);
    requirements.push(`${progress}/${goal.stars} stars in ${CUPS[goal.cup].name}`);
  }
  return requirements.join(' · ');
}

function showKarts() {
  panel('karts', 'Choose a kart', 'Earn stars by racing or beating target times.', [['Back', menu], ['Garage', showGarage]]);
  const picker = $('kart-picker');
  picker.replaceChildren();
  for (const [title, drivers] of [['Free karts', freeRacers], ['Full Game karts', native ? paidRacers : []]]) {
    if (!drivers.length) continue;
    const group = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    group.append(heading);
    for (const driver of drivers) {
      const current = driver.id === settings.racer;
      const unlocked = canDrive(driver, paid, save);
      const button = actionButton('', () => {
        if (!unlocked) { showLockedContent({ racer: driver }); return; }
        selectKart(driver);
      });
      button.className = 'home-row';
      button.setAttribute('aria-pressed', String(current));
      const photo = new Image(58, 58);
      photo.src = assetURL(`assets/icons/${driver.model}.png`);
      photo.alt = '';
      const caption = unlocked ? KART_STYLES[driver.archetype] : kartRequirement(driver);
      button.append(photo, choiceCopy(driver.kart, current ? `Selected · ${caption}` : caption));
      group.append(button);
    }
    picker.append(group);
  }
}

const cupIcons = ['kitchen','picnic','midnight'];
function cupCrest(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  icon.setAttribute('class', 'ui-icon cup-crest');
  icon.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#icon-${name}`);
  icon.append(use);
  return icon;
}

function terrainRace(id,pack=false) {
  const solo = id === 'ridge' && !pack;
  return startRace(makeTrack({...courseData(id),pack}), 'terrain', {
    solo, items:pack, catchUp:false, racer:settings.racer, cc:100, classId:'100', seed:187,
  });
}

function showHomeRaces() {
  const list = $('cup-list');
  list.replaceChildren(...CUPS.slice(0, native ? CUPS.length : 1).map((cup, index) => {
    const card = document.createElement('div');
    card.className = 'cup-card';
    card.dataset.cup = cupIcons[index];
    const locked = index > 0 && !paid;
    const selected = index === cupIndex;
    const pick = actionButton('', () => {
      if (locked) { showLockedContent({ cup: index }); return; }
      cupIndex = index;
      raceClass = '100';
      persist();
      menu();
    });
    pick.className = 'cup-choice';
    pick.setAttribute('aria-pressed', String(selected));
    const availability = index === 0 ? 'Free' : locked ? '🔒 Full Game' : 'Full Game unlocked';
    pick.append(cupCrest(cupIcons[index]), choiceCopy(cup.name, `${availability} · ${cup.tracks.length} tracks`));
    card.append(pick);
    if (selected) {
      const actions = document.createElement('div');
      actions.className = 'cup-actions';
      actions.append(actionButton('Start Cup', startCup), actionButton('Practice', () => practice()));
      card.append(actions);
    }
    return card;
  }));
  const events = $('terrain-events');
  const routes = document.createElement('div');
  routes.className = 'cup-actions';
  routes.append(actionButton('Crumble Ridge', () => terrainRace('ridge')),
    actionButton('Pretzel Pass', () => terrainRace('eight')));
  const pack=actionButton('Ridge Rally · 6 karts + items',()=>terrainRace('ridge',true));
  pack.className='ridge-rally';
  events.replaceChildren(choiceCopy('Free practice · 100cc', save.ridgeStamp
    ? '★ Ridge stamp earned · Try drafting on the bridge'
    : 'Solo jump challenge or six-kart bridge race'), routes, pack);
  const bonus = $('bonus-track');
  const unlocked = bonusUnlocked(save);
  bonus.replaceChildren(choiceCopy(TRACK_NAMES[BONUS_TRACK], unlocked ? 'Free bonus course · 100cc'
    : '🔒 Complete Kitchen Counter Cup to unlock'));
  if (unlocked) {
    const buttons = document.createElement('div');
    buttons.className = 'cup-actions';
    buttons.append(actionButton('Practice', () => practice(BONUS_TRACK)),
      actionButton('Time Trial', () => timeTrial(false, {id:BONUS_TRACK,classId:'100'})));
    bonus.append(buttons);
  }
  const driver = RACERS[settings.racer];
  setText('selected-kart', driver.kart);
  setText('kart-style', KART_STYLES[driver.archetype]);
  $('selected-kart-image').src = assetURL(`assets/icons/${driver.model}.png`);
}

function menu() {
  if (!canDrive(RACERS[settings.racer], paid, save)) settings.racer = 0;
  if (!paid && cupIndex !== 0) { cupIndex = 0; raceClass = '100'; }
  if (raceClass !== '100' && (!paid || !goldFor(cupIndex))) raceClass = '100';
  syncSelectors();
  $('upgrade').hidden = paid;
  setText('full-game-icon', paid ? '✓' : '🔒');
  setText('full-game-title', paid ? 'Full Game unlocked' : 'Unlock Full Game');
  const paidTracks = CUPS.slice(1).reduce((count, cup) => count + cup.tracks.length, 0);
  setText('full-game-summary', `${paidTracks} more tracks · ${paidRacers.length} Full Game karts`);
  setText('class-note', '150cc and Mirror require Full Game and Gold at 100cc in the selected cup.');
  const cup = save.cup;
  const entries = [];
  if (cup && applicable('cup', {cup:cup.cupIndex, classId:cup.raceClass, racer:cup.racer})) {
    const name = CUPS[cup.cupIndex].name;
    if (cup.results.length < CUPS[cup.cupIndex].tracks.length) {
      entries.push([`Resume ${name} · Race ${cup.results.length + 1}`, playNext]);
    } else {
      entries.push(['Cup results', completedCup]);
    }
  }
  const stars = starTotal(save);
  const status = routePreview ? 'Track preview · progress stays in this session' : `${save.coins} coins · ${stars} ${stars === 1 ? 'star' : 'stars'} · ${garageGoal()}`;
  panel('menu', 'Choose a cup', '', entries, [], status);
  if (!perf) showHomeRaces();
}

function showTrials() {
  panel('trials', 'Time Trials', `Selected track · ${TRACK_NAMES[$('practice-track').value]}`,
    [['Time Trial', () => timeTrial()], ['Daily Trial', () => timeTrial(true)], ['Back', menu]]);
}

function showGhostChallenge({ id = $('practice-track').value, classId = raceClass, ghost } = {}) {
  if (!canDrive(RACERS[settings.racer], paid, save)) settings.racer = 0;
  const courses = [...CUPS.flatMap(cup => cup.tracks), BONUS_TRACK]
    .filter(track => applicable('trial', { cup:CUPS.findIndex(cup => cup.tracks.includes(track)),
      track, classId:'100', racer:settings.racer }));
  const course = $('ghost-course');
  course.replaceChildren(...courses.map(track => new Option(TRACK_NAMES[track], track)));
  if (courses.includes(id)) course.value = id;
  panel('ghost-challenge', 'Ghost Challenge', '', []);
  updateGhostChallenge(classId, ghost);
}

function updateGhostChallenge(preferredClass, preferredGhost) {
  const id = $('ghost-course').value;
  const cup = CUPS.findIndex(cup => cup.tracks.includes(id));
  const classes = Object.keys(CLASS_NAMES)
    .filter(classId => applicable('trial', { cup, track:id, classId, racer:settings.racer }));
  const classSelect = $('ghost-class');
  classSelect.replaceChildren(...classes.map(classId => new Option(CLASS_NAMES[classId], classId)));
  if (classes.includes(preferredClass)) classSelect.value = preferredClass;
  const classId = classSelect.value;
  const key = `${id}:${classId}`;
  const best = save.times[key];
  const personal = save.ghosts[key];
  const developer = developers.get(key);
  const targets = [];
  if (best && personal?.poses.length) targets.push({ ghost:'personal', replay:personal, tick:best });
  if (developer?.tick > 0) {
    targets.push({ ghost:'developer', replay:developer, tick:developer.tick });
  }
  const ghostSelect = $('ghost-target');
  ghostSelect.replaceChildren(...targets.map(target => new Option(GHOST_NAMES[target.ghost], target.ghost)));
  if (targets.some(target => target.ghost === preferredGhost)) ghostSelect.value = preferredGhost;
  $('ghost-choice').hidden = targets.length === 0;
  const challenge = targets.find(target => target.ghost === ghostSelect.value);
  const missingReplay = best && !personal?.poses.length ? 'Your best time has no saved ghost.' : '';
  setText('ghost-target-details', [
    challenge ? `Target time ${formatTime(challenge.tick)}` : 'Run a Time Trial to record a ghost for this track and class.',
    missingReplay,
  ].filter(Boolean).join(' '));
  showActions([
    [challenge ? 'Race ghost' : 'Start Time Trial', () => timeTrial(false, {
      id, classId, fromChallenge:true, ghost:challenge?.ghost, challenge,
    })],
    ['Back', showTrials],
  ]);
}

function showRecords() {
  const classes = $('record-class');
  classes.replaceChildren(...Object.entries(CLASS_NAMES).map(([value, label]) => new Option(label, value)));
  if (!native) recordClass = '100';
  classes.value = recordClass;
  $('record-filters').hidden = !native;
  const cups = $('record-cup');
  cups.replaceChildren(...CUPS.map((cup, index) => new Option(cup.name, index)));
  cups.value = recordCup;
  panel('records','Track Records','Full-course times, trophies and track stars.',[['Menu',menu]]);
  const index = recordCup;
  const cup = CUPS[index];
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  const medal = save.trophies[`${index}:${recordClass}`];
  heading.textContent = medal === undefined ? cup.name : `${cup.name} · ${TROPHIES[medal]}`;
  section.append(heading);
  const accessible = applicable('trial',{cup:index,classId:recordClass,racer:0});
  if (!accessible) {
    const requirement = document.createElement('p');
    requirement.textContent = !paid ? 'Full Game required.' : 'Earn Gold here at 100cc to open this class.';
    section.append(requirement);
    $('record-list').replaceChildren(section);
    return;
  }
  const recordTracks = index === 0 && recordClass === '100' && bonusUnlocked(save)
    ? [...cup.tracks, BONUS_TRACK] : cup.tracks;
  for (const track of recordTracks) {
    const card = document.createElement('article');
    const title = document.createElement('h3');
    title.textContent = TRACK_NAMES[track];
    const key = `${track}:${recordClass}`;
    const best = save.times[key];
    const developer = developers.get(key);
    const times = document.createElement('p');
    times.textContent = [best ? `Best ${formatTime(best)}` : 'Set your first time',
      developer && `Developer ${formatTime(developer.tick)}`].filter(Boolean).join(' · ');
    const list = document.createElement('ul');
    const stars = save.stars[track] ?? [];
    for (const [i, goal] of STAR_GOALS.entries()) {
      const item = document.createElement('li');
      item.textContent = `${stars[i] ? '★ Earned' : '☆ Open'} · ${goal}`;
      list.append(item);
    }
    if (track === 'breakfast-dash') {
      const ribbon = document.createElement('li');
      ribbon.textContent = save.breakfastRibbon ? 'Bakery ribbon earned' :
        'Bakery ribbon · Release a drift between the flour lines and finish in Practice or Cup.';
      list.append(ribbon);
    }
    const buttons = document.createElement('div');
    buttons.className = 'extra-actions';
    const options = [];
    if (best && save.ghosts[key]?.poses.length) options.push(['Race my ghost','personal']);
    if (developer) options.push(['Race developer ghost','developer']);
    if (!options.length) options.push(['Set a time','auto']);
    for (const [label, ghost] of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', `${label} on ${TRACK_NAMES[track]}`);
      button.onclick = () => timeTrial(false,{id:track,classId:recordClass,ghost,fromRecords:true});
      buttons.append(button);
    }
    card.append(title,times,list,buttons);
    section.append(card);
  }
  $('record-list').replaceChildren(section);
}

function openOffer() {
  if (!native) return;
  if (paid) {
    setText('intro','Win Gold at 100cc in this cup to unlock 150cc and Mirror.');
    return;
  }
  bridge({ type: 'billing', data: { worlds: CUPS.slice(1).map(cup => cup.name),
    count: CUPS.slice(1).flatMap(cup => cup.tracks).length, karts: paidRacers.length } });
}

function isEquipped(item) {
  const id = save.equipped[item.slot] ?? {paint:'stock', wheels:'classic', trail:'spark', body:'signature'}[item.slot];
  return id === item.id && garageAvailable(save,item,native,paid);
}
let previewRequest = 0;
function previewPart(item) {
  const request = ++previewRequest;
  const equipped = isEquipped(item);
  const available = garageAvailable(save,item,native,paid);
  const owned = item.free || (item.paid && paid) || save.owned.includes(item.id);
  const offer = item.paid && !paid;
  const enough = owned || save.coins >= item.price;
  const driver = RACERS[settings.racer];
  const gear = equipment(save,native,paid);
  gear[item.slot] = item.slot === 'body' ? item.id : item.color;
  const target = $('kart-view');
  target.hidden = true;
  requestAnimationFrame(async () => {
    if (request !== previewRequest || mode !== 'garage') return;
    try {
      await view.prepareRacer(driver.id, false, gear.body);
      if (request !== previewRequest || mode !== 'garage') return;
      view.preview(target, { ...gear, previewSlot:item.slot, model:driver.id, livery:gear.paint, color:driver.color });
      target.hidden = false;
    } catch {
      if (request === previewRequest && mode === 'garage') setText('part-note', 'Preview unavailable. Select the part to retry.');
    }
  });
  setText('part-name', item.name);
  setText('part-note', item.ribbon && !available ? 'Earn the Bakery ribbon on Breakfast Dash' :
    item.kitchen && !available ? 'Finish Kitchen Counter Cup at 100cc' :
    !available && !offer ? `Earn ${item.stars} stars` :
    `${driver.short} · ${KART_STYLES[driver.archetype]} · Cosmetic only`);
  const advice = {
    drift:'Start a drift before the apex. Straighten when the sparks turn blue.',
    speed:'Leave room on the outside. Start your turn a little earlier.',
    balanced:'Hold a smooth line through the bend, then straighten for a boost.',
  };
  setText('pit-note', item.ribbon && !available
    ? 'On Breakfast Dash, release a blue or stronger drift between the flour lines. Finish the race to keep the ribbon.'
    : item.slot === 'body' ? 'Changing the body keeps your driver’s handling. ' + advice[driver.archetype]
    : advice[driver.archetype]);
  const fit = $('fit-part');
  fit.disabled = equipped || (!offer && (!available || !enough));
  fit.textContent = equipped ? 'Equipped' : offer ? 'Full Game' : !available ? 'Locked' : owned ? 'Equip' :
    enough ? `Buy · ${item.price} coins` : `${item.price - save.coins} more coins`;
  fit.onclick = () => {
    if (offer) { openOffer(); return; }
    if (fit.disabled || request !== previewRequest) return;
    if (!owned) { save.coins -= item.price; save.owned.push(item.id); }
    if ((item.kitchen || item.ribbon) && !save.owned.includes(item.id)) save.owned.push(item.id);
    save.equipped[item.slot] = item.id;
    persist();
    const top = $('garage').scrollTop;
    showGarage(item.name + ' equipped', item.id);
    $('garage').scrollTop = top;
  };
}
function showGarage(message = '', selected = save.kitchenComplete ? 'checks' : save.equipped.paint) {
  panel('garage','Garage','Select a part to preview it on your kart.',[['Menu',menu]],[],
    message || `${save.coins} coins · ${starTotal(save)} stars`);
  const rows = GARAGE.filter(item => native || !item.native && !item.paid).map(item => {
    const button = document.createElement('button');
    const equipped = isEquipped(item);
    const owned = item.free || (item.paid && paid) || save.owned.includes(item.id);
    const available = garageAvailable(save,item,native,paid);
    button.dataset.part = item.id;
    const name = document.createElement('span'); name.textContent = item.name;
    const state = document.createElement('small'); state.textContent = equipped ? 'Equipped' : item.paid && !paid ? 'Full Game' :
      !available ? item.ribbon ? 'Bakery ribbon' : item.kitchen ? 'Finish Cup' : `${item.stars} stars` : owned ? 'Owned' : `${item.price} coins`;
    button.append(name,state);
    button.onclick = () => {
      for (const row of rows) row.setAttribute('aria-pressed', String(row === button));
      previewPart(item);
    };
    return button;
  });
  $('garage').replaceChildren(...rows);
  (rows.find(row => row.dataset.part === selected) ?? rows[0]).click();
}

function announce(text, ticks = 155) {
  announcement = text;
  announceUntil = race.tick + ticks;
}

function showStartingGrid() {
  const grid = $('starting-grid');
  const entries = race.karts.length > 1 && !perf ? [...race.karts].sort((a,b) => a.slot - b.slot) : [];
  grid.replaceChildren(...entries.map(kart => {
    const entry = document.createElement('li');
    entry.textContent = kart.id === 0 ? `You · ${RACERS[kart.model].short}` : kart.name;
    if (kart.id === 0) entry.dataset.player = '';
    return entry;
  }));
}

function itemReady(item) {
  const first = introFlags && !introFlags.item;
  if (introFlags) introFlags.item = true;
  announce(first ? 'Item ready' : `${ITEMS[item].name} ready`, 112);
  setText('item-announcement', `${ITEMS[item].name} ready`);
  sound.cue({ type: 'item-ready' });
}

function showHeldItem() {
  const id = race.player.item;
  const item = ITEMS[id];
  const elapsed = itemReveal ? race.tick - itemReveal.start : 0;
  const iconId = itemReveal
    ? itemReveal.icons[Math.floor(elapsed / 9) % itemReveal.icons.length]
    : id;
  const icon = $('item-icon');
  if (icon.dataset.item !== (iconId ?? '')) {
    icon.dataset.item = iconId ?? '';
    if (iconId) icon.src = assetURL(`assets/icons/item_${iconId}.png`);
  }
  icon.hidden = !iconId;
  const button = $('fire');
  button.disabled = !item || !!itemReveal;
  button.toggleAttribute('data-revealing', !!itemReveal);
  button.toggleAttribute('data-sugar', id === 'sugar' && !itemReveal);
  setText('item-name', itemReveal ? 'Choosing…' : item?.name ?? 'No item');
  $('item-cue').hidden = button.disabled;
  const verb = { rocket:'chase', peel:'drop', shield:'guard', espresso:'boost', sugar:'rush' }[id] ?? 'use';
  setText('item-cue', (keyboardActive ? 'F to ' : 'Tap to ') + verb);
  button.setAttribute('aria-label', itemReveal ? 'Choosing item' : item ? `Use ${item.name}` : 'No item');
}

function showSteeringCue() {
  const practiceCue = raceKind === 'terrain' || raceKind === 'practice' || !!lesson;
  const hint = $('steering-hint');
  const show = !keyboardActive && (practiceCue
    ? race.tick < 180 && !steeringCueUsed && (!lesson || lesson.step === 0)
    : race.tick < (race.learningPace ? 180 : 65));
  hint.hidden = !show;
  const showArrows = show && practiceCue && settings.control === 'buttons';
  $('pedals').toggleAttribute('data-teaching', showArrows);
  if (!show) return;
  const throttle = $('practice-throttle');
  throttle.hidden = raceKind !== 'practice';
  setText('practice-throttle', settings.showBrake
    ? 'Auto-accelerates · Hold Brake to slow' : 'Your kart accelerates automatically');
  const showGesture = practiceCue && settings.control === 'slide';
  $('steering-gesture').hidden = !showGesture;
  hint.toggleAttribute('data-gesture', showGesture);
  setText('steering-instruction', showGesture ? 'Touch here and drag to turn'
    : showArrows ? 'Hold an arrow to turn'
      : settings.control === 'buttons' ? 'Steer with the arrows at the bottom'
        : 'Touch low on the track and slide left or right');
}

function hud() {
  const player = race.player;
  $('incoming').hidden = !race.objects.some(token => token.type === 'rocket' && token.target === player.id &&
    player.progress - token.progress < 15);
  const place = standings(race).indexOf(player) + 1;
  const goals = race.track.id==='ridge' && player.solo;
  const marks = race.line?.marks ?? 0;
  setText('place-label', goals ? 'GOALS' : 'PLACE');
  setText('place', goals ? ((marks&1)+((marks>>1)&1)+(marks>>2))+' / 3' : place+' / '+race.karts.length);
  setText('lap', `${Math.min(race.track.laps, player.lap + 1)} / ${race.track.laps}`);
  setText('time', formatTime(race.tick));
  $('wrong').hidden = player.wrongWay < 1.5 || mode !== 'race';
  $('starting-grid').hidden = race.tick >= 0 || race.karts.length < 2 || !!perf;
  const tier = player.tier || (player.boost > 0 ? player.boostTier : 0);
  if ($('drift-meter').dataset.tier !== String(tier)) $('drift-meter').dataset.tier = tier;
  setText('drift-label', player.boost > 0 ? 'Boost' : (['Drift', 'Blue drift', 'Orange drift', 'Purple drift'][tier]));
  showHeldItem();
  $('ghost-label').hidden = !race.ghostLabel || race.tick > 180;
  if (race.ghostLabel) setText('ghost-label', race.ghostLabel);
  const surface = race.player.surface;
  setText('control-tip', race.tick < announceUntil ? announcement : surface !== 'road'
    ? `${SURFACES[surface].label} · ${surface === 'oil' || surface === 'ice' ? 'Low grip' : 'Reduced traction'}` : '');
  const lessonHint = lesson?.step === 2 && settings.control === 'slide'
    ? 'Slide right to start a drift, then ease toward the center'
    : lessonSteps[lesson?.step] ?? '';
  let tip = '';
  if (raceKind === 'terrain' && race.tick>35) {
    if (race.track.id==='ridge') {
      const s=player.s/race.track.length;
      tip=player.flight ? 'Airborne' : s<.13 ? 'Centre jump · Flat sides' : !player.solo ? '' :
        s>.17 && s<.42 && !(race.line?.marks & 2) ? 'Drift left uphill' :
        s>.71 && s<.91 && !(race.line?.marks & 4) ? 'Exit through the centre' : '';
    } else tip=player.draft===48 ? 'Pull out for a boost' : player.draft>0 ? 'Drafting…' :
      race.tick<210 ? 'Follow closely to draft' : '';
  }
  setText('lesson-tip', raceKind === 'lesson' ? lessonHint : tip);
  if (perf) return;
  showSteeringCue();
  setText('race-message', race.tick < 0 ? String(Math.ceil(-race.tick / 60)) : race.tick < 34 ? 'Go!' : '');
}

function currentInput() {
  const { keys, held, anchor } = controls;
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  let leftHeld = false;
  let rightHeld = false;
  let brakeHeld = false;
  for (const button of held.values()) {
    if (button === steerButtons[0]) leftHeld = true;
    if (button === steerButtons[1]) rightHeld = true;
    if (button === $('brake')) brakeHeld = true;
  }
  const heldTurn = Number(leftHeld) - Number(rightHeld);
  const direction = leftHeld || rightHeld ? heldTurn : controls.tapTicks > 0 ? controls.tapTurn : 0;
  if (race.tick < 0 || leftHeld && rightHeld) controls.tapTicks = 0;
  else if (controls.tapTicks > 0) controls.tapTicks--;
  controls.steer = direction === 0 ? 0 : direction * Math.min(1,
    Math.max(0.72, controls.steer * direction + DT * 7));
  let steer = Number(left) - Number(right);
  if (settings.control === 'buttons') {
    const turn = race.player.drift > 0 ? clamp(controls.steer, -0.52, 0.52) : controls.steer;
    steer += turn;
  }
  if (anchor && settings.control === 'slide') {
    const travel = clamp((Math.abs(anchor.dx) - 3) / (clamp(canvas.clientWidth * 0.12, 38, 60) - 3), 0, 1);
    steer -= Math.sign(anchor.dx) * travel;
  }
  const fire = controls.fire && !itemReveal;
  controls.fire = false;
  return { steer: clamp(steer, -1, 1), autoDrift: settings.assist, steeringAssist: settings.steeringAssist,
    drift: keys.has('Space') && Math.abs(steer) > 0.1, fire, brake: settings.showBrake && brakeHeld };
}

function raceEvents(events) {
  const pulse = settings.haptics && collisionPulse(events,race.tick,race.lastCollisionPulse);
  if (pulse) {
    race.lastCollisionPulse = race.tick;
    bridge({ type:'haptic', tier:pulse });
  }
  for (const event of events) {
    if (event.type !== 'item' || (!settings.motion && !lesson)) sound.cue(event);
    if (event.type==='landing') {
      announce('Clean landing',48);
      if (settings.haptics) bridge({type:'haptic',tier:1});
    }
    if (event.type==='leftDrift') announce('Left drift ✓',48);
    if (event.type==='exitLine') announce('Centre exit ✓',48);
    if (event.type==='draft') announce('Slipstream!',36);
    if (event.type === 'tier') {
      if (settings.haptics) bridge({ type: 'haptic', tier: event.tier });
      if (introFlags && !introFlags.drift) {
        introFlags.drift = true;
        announce('Lift or straighten to boost');
      }
    }
    if (event.type === 'boost' && introFlags && !introFlags.boost) {
      introFlags.boost = true;
      announce('Nice boost! Hold a longer drift for a stronger one.');
    }
    if (event.type === 'item') {
      if (settings.motion || lesson) itemReady(event.item);
      else {
        const pool = itemPool(event.position, race.catchUp);
        const preview = pool.filter(id => id !== event.item);
        itemReveal = { start: race.tick, icons: preview };
      }
    }
    if (event.type === 'fire') setText('item-announcement', '');
    if (event.type === 'shield') announce('Shield saved you!', 70);
    if (event.type === 'hit') {
      const cause = { rocket:'Soda rocket', peel:'Cheese peel', sugar:'Sugar Rush', bubbles:'Bubbles',
        burner:race.track.theme === 'checkout' ? 'Scanner' : 'Burner' }[event.source];
      announce((cause || 'Spun out') + ' · Steer back on line', 95);
    }
    if (event.type === 'boost' && race.track.id === 'breakfast-dash' && ['cup','practice'].includes(raceKind)) {
      const fraction = race.player.s / race.track.length;
      if (fraction >= bakeryExit[0] && fraction <= bakeryExit[1] && !race.ribbon && !save.breakfastRibbon) {
        race.ribbon = true;
        announce('Bakery ribbon · Finish to keep it!', 95);
      }
    }
  }
}

function positionLessonKart(distance, speed) {
  const { track, player } = race;
  player.checkpoint = 0;
  resetKart(race);
  const pose = track.at(distance);
  Object.assign(player, pose, { s: distance, progress: distance, heading: pose.angle, speed });
  takeSnapshot();
}

function updateLesson(input) {
  if (race.tick <= 0 || race.done) return;
  const { player, events, tick } = race;
  switch (lesson.step) {
    case 0:
    case 1: {
      const direction = lesson.step === 0 ? 1 : -1;
      lesson.turnTicks = input.steer * direction >= 0.45 && player.speed >= 2
        ? lesson.turnTicks + 1 : 0;
      if (lesson.turnTicks >= 6) {
        lesson.step++;
        lesson.turnTicks = 0;
      }
      break;
    }
    case 2:
      if (Math.abs(input.steer) < 0.2) lesson.readyToDrift = true;
      if (lesson.readyToDrift && input.steer < -0.45) {
        positionLessonKart(44, 9);
        lesson.readyToDrift = false;
      } else if (player.tier > 0) lesson.step++;
      break;
    case 3:
      if (events.some(event => event.type === 'boost' && event.tier > 0)) {
        lesson.step++;
        lesson.itemReadyAt = tick + 42;
        announce('That’s a boost!', 42);
      }
      break;
    case 4:
      if (tick === lesson.itemReadyAt) {
        positionLessonKart(0, 4);
        race.boxes[0].readyAt = tick;
        announce('Follow the straight to the tin', 105);
      }
      if (player.item === 'espresso') lesson.step++;
      break;
    case 5:
      if (events.some(event => event.type === 'fire' && event.item === 'espresso')) {
        race.done = true;
        lesson.step++;
      }
      break;
  }
}

function showLock() {
  if (native) openOffer();
  else panel('result','Full Game','Additional cups are available in the app.',[['Menu',menu]]);
}

function trackFor(id,classId) {
  if (!layouts.has(id)) return;
  const mirror = classId === 'mirror';
  const key = id + (mirror ? ':mirror' : ':normal');
  if (!tracks.has(key)) tracks.set(key, makeTrack(layouts.get(id), mirror));
  const track = tracks.get(key);
  track.scenic = params.get('scenery') === track.theme;
  return track;
}

async function startRace(track, kind, options = {}) {
  if (loadingRace || changingOrientation) return;
  loadingRace = true;
  const origin = panelRevision;
  const useLow = settings.quality === 'low';
  const timed = kind === 'trial' || kind === 'daily';
  const fleet = native && paid;
  const body = equipment(save,native,paid).body;
  if (routePreview && ['practice','cup','benchmark'].includes(kind)) {
    track = routePreviews.get(`${track.id}:${track.mirror ? 'mirror' : 'normal'}`) ?? track;
  }
  readSettings();
  if (kind !== 'benchmark') {
    sound.setTrack(track.theme);
    sound.prepare();
  }
  try {
    const jobs = [view.prepareTrack(track),
      view.prepareRacer(options.racer ?? 0, useLow, body, fleet)];
    if (timed) {
      const target = developers.get(trial.key);
      const personal = kind === 'trial' && trial.ghost !== 'developer' && save.ghosts[trial.key]?.poses.length;
      if (target && !target.poses && !personal) {
        jobs.push(loadBenchmarks(track.id).then(() => {
          if (!developers.get(trial.key)?.poses) throw Error('Developer replay unavailable.');
        }));
      }
      if (target || personal) jobs.push(view.prepareGhost());
    }
    await Promise.all(jobs);
  } catch (error) {
    if (origin === panelRevision) panel('result', 'Track unavailable', error.message,
      [['Retry', () => startRace(track,kind,options)], ['Menu', menu]]);
    return;
  } finally {
    loadingRace = false;
  }
  if (origin !== panelRevision) return;
  const route = CUPS.findIndex(cup => cup.tracks.includes(track.id));
  const selectedClass = kind === 'lesson' ? '100' : kind === 'cup' ? save.cup?.raceClass
    : kind === 'trial' || kind === 'daily' ? trial.classId : options.classId ?? raceClass;
  if (kind !== 'benchmark' && !applicable(kind, { cup:route, track:track.id, classId:selectedClass,
    racer:options.racer, day:trial?.day })) {
    showLock();
    return;
  }
  view.setQuality(useLow);
  const learningPace = settings.learningPace && selectedClass === '100' && route === 0
    && (kind === 'practice' || kind === 'cup' && save.cup.results.length === 0);
  const gear = equipment(save,native,paid);
  race = makeRace(track, { fleet: fleet && paid, livery:gear.paint, ...gear, ...options, learningPace });
  race.fleet = fleet && paid;
  race.kind = kind;
  race.lastCollisionPulse = -Infinity;
  race.classId = selectedClass;
  race.cameraDistance = settings.cameraDistance;
  if (kind === 'trial' || kind === 'daily') {
    const developer = developers.get(trial.key);
    const personal = kind === 'trial' && trial.ghost !== 'developer' ? save.ghosts[trial.key] : null;
    const challenge = trial.challenge;
    race.ghost = challenge?.replay?.poses ? challenge.replay : personal?.poses.length ? personal : developer;
    race.ghostLabel = challenge ? GHOST_NAMES[challenge.ghost]
      : race.ghost ? GHOST_NAMES[race.ghost === personal ? 'personal' : 'developer'] : '';
    race.splitTarget=firstSplit(track,race.ghost);
    race.recorded = [];
  }
  raceKind = kind;
  $('drive').toggleAttribute('data-terrain',kind==='terrain');
  $('fire').hidden=kind==='terrain' && !race.items;
  $('drive').toggleAttribute('data-solo',kind==='terrain' && !race.items);
  canvas.setAttribute('aria-label',track.name+' race');
  steeringCueUsed = false;
  itemReveal = null;
  setText('item-announcement', '');
  showStartingGrid();
  lesson = kind === 'lesson' ? { step: 0, turnTicks: 0 } : null;
  if (lesson) race.boxes = [{ s: 12, offset: 0, readyAt: Infinity, item: 'espresso' }];
  introFlags = options.tutorial ? { turn: false, drift: false, boost: false, item: false } : null;
  announcement = '';
  announceUntil = 0;
  race.textured=settings.textured;
  view.reset(race, 'chase');
  takeSnapshot();
  panel('race', '', '', []);
  hud();
}

function startCup() {
  if (loadingRace || changingOrientation) return;
  readSettings();
  if (!applicable('cup')) { showLock(); return; }
  const cup = save.cup;
  if (cup?.results.length < 4) {
    panel('result','Start a new cup?','The saved cup will be replaced. Trophies and coins stay in your garage.',
      [['Start new cup', createCup], ['Keep saved cup', menu]]);
    return;
  }
  createCup();
}

function createCup() {
  const previousSeed = save.cup?.seed ?? 0;
  save.cup = { seed: (Math.max(Date.now() % 2147483647, previousSeed + 1)) | 0,
    cupIndex, raceClass, racer: settings.racer, results: [] };
  persist();
  playNext();
}

function playNext() {
  if (loadingRace) return;
  const cup = save.cup;
  const round = cup.results.length;
  if (round >= 4) { completedCup(); return; }
  const track = CUPS[cup.cupIndex].tracks[round];
  if (!applicable('cup',{ cup:cup.cupIndex, classId:cup.raceClass, racer:cup.racer, track })) { showLock(); return; }
  startRace(trackFor(track,cup.raceClass), 'cup', { seed: cup.seed + round * 173, racer: cup.racer,
    cc:cup.raceClass === '150' ? 150 : 100, gridSlot: round % 3,
    tutorial: cup.cupIndex === 0 && cup.raceClass === '100' && round === 0 && !save.tutorial });
}

function chooseControls(track) {
  panel('controls', 'Choose steering', 'Your kart accelerates automatically. Hold Brake to slow down.', [
    ['Buttons · Hold to turn', () => selectPracticeControl('buttons', track)],
    ['Thumb slide · Swipe to steer', () => selectPracticeControl('slide', track)],
    ['How to Drive', () => showDriveGuide(() => chooseControls(track))],
  ]);
}

function selectPracticeControl(control, track) {
  settings.control = control;
  document.querySelector(`input[name="controls"][value="${control}"]`).checked = true;
  settings.controlSelected = true;
  startPractice(track);
}

function practice(track) {
  if (coarsePointer.matches && !settings.controlSelected) {
    chooseControls(track);
    return;
  }
  startPractice(track);
}

function startPractice(id = $('practice-track').value) {
  if (loadingRace) return;
  readSettings();
  const classId = id === BONUS_TRACK ? '100' : raceClass;
  if (!applicable('practice', { track:id, classId })) { showLock(); return; }
  persist();
  startRace(trackFor(id,classId), 'practice', { seed:187, racer:settings.racer, cc:classId === '150' ? 150 : 100, classId });
}

function startLesson() {
  return startRace(trackFor('breakfast-dash', '100'), 'lesson', { solo: true, items: true, racer: settings.racer });
}

function timeTrial(daily = false, selection = {}) {
  if (loadingRace) return;
  readSettings();
  const day = selection.day ?? dailyDay();
  const id = daily ? dailyTrack(day,native) : selection.id ?? $('practice-track').value;
  const cup = CUPS.findIndex(entry => entry.tracks.includes(id));
  const racer = settings.racer;
  const classId = daily ? '100' : selection.classId ?? raceClass;
  const mode = daily ? 'daily' : 'trial';
  if (!applicable(mode,{cup,track:id,classId,day,racer})) { showLock(); return; }
  trial = { day,id,cup,classId,racer,key:`${id}:${classId}`,
    ghost:selection.ghost ?? 'auto', fromRecords:!!selection.fromRecords,
    fromChallenge:!!selection.fromChallenge, challenge:selection.challenge };
  startRace(trackFor(id,classId),mode,{solo:true,racer,cc:classId === '150' ? 150 : 100,seed:187});
}

function completedCup() {
  const cup = save.cup;
  const table = cupStandings(cup.results);
  const finish = table.findIndex(entry => entry.id === 0);
  $('bonus-drive').onclick = () => practice(BONUS_TRACK);
  const actions = [['Race Cup again',() => {
    cupIndex = cup.cupIndex;
    raceClass = cup.raceClass;
    syncSelectors();
    startCup();
  }], ['Menu',menu]];
  actions.push(['Garage', () => showGarage()]);
  if (!native) actions.push(['Ad-free iOS game', () => location.assign('/apps/snack-karts/')]);
  const tie = table[0].points === table[1].points;
  const margin = table[0].points - table[finish].points;
  const result = !finish ? 'Champion' : margin ? margin + ' behind first' : 'Tied on points';
  const tiebreak = !tie ? '' : table[0].wins !== table[1].wins ? ' · More wins break the tie' : ' · Final race breaks the tie';
  panel('podium', finish < 3 ? `${TROPHIES[finish]} trophy` : 'Cup complete',
    `${CUPS[cup.cupIndex].name} · ${table[finish].points} pts · ${result}${tiebreak}`, actions,
    table.map(entry => ({ id:entry.id,value:`${entry.points} pts` })),
    paid && cup.raceClass === '100' && goldFor(cup.cupIndex)
      ? '150cc and Mirror are open for this cup.' : garageGoal());
}

function earnedStars(id, goals) {
  const previous = save.stars[id] ?? [];
  addStars(save,id,goals);
  return STAR_GOALS.filter((_, i) => goals[i] && !previous[i]);
}

function rewardSummary(coins, stars, next) {
  return [coins && `+${coins} coins`, ...stars.map(goal => `★ ${goal}`), next].filter(Boolean).join(' · ');
}

function unlockedContent() {
  const available = RACERS.filter(driver => canDrive(driver, paid, save)).map(driver => driver.kart);
  if (bonusUnlocked(save)) available.push(TRACK_NAMES[BONUS_TRACK], 'Kitchen checks');
  if (save.breakfastRibbon) available.push('Bakery ribbon', 'Honey trail');
  return available;
}

function unlockSummary(previous) {
  return unlockedContent().filter(name => !previous.includes(name)).map(name => `Unlocked ${name}`).join(' · ');
}

function trialResult() {
  const priorUnlocks = unlockedContent();
  const tick = race.player.finish;
  const developed = developers.get(trial.key);
  const daily = raceKind === 'daily';
  const previous = daily
    ? (save.daily?.day === trial.day ? save.daily.tick : undefined)
    : save.times[trial.key];
  let stars = [];
  if (tick !== null) {
    if (daily) {
      if (trial.day >= (save.daily?.day ?? -Infinity) && tick < (previous ?? Infinity)) {
        save.daily = { day:trial.day,id:trial.id,tick };
      }
    } else {
      if (tick < (previous ?? Infinity)) {
        save.times[trial.key] = tick;
        save.ghosts[trial.key] = recordGhost(race.recorded);
      }
      stars = earnedStars(trial.id,[false,race.player.purples >= 5,!!developed && tick < developed.tick]);
    }
    persist();
  }
  const retry = { ...trial };
  const back = retry.fromChallenge ? ['Ghost Challenge', () => showGhostChallenge(retry)]
    : retry.fromRecords ? ['Records', showRecords] : ['Menu', menu];
  const entries = [[retry.challenge ? 'Retry same ghost' : 'Retry', () => timeTrial(daily,retry)], back];
  if (daily && trial.cup > 0 && !paid) entries.push(['Full Game',openOffer]);
  const best = daily ? (save.daily?.day === trial.day ? save.daily.tick : undefined) : save.times[trial.key];
  let comparison = '';
  if (tick !== null) {
    if (previous === undefined) comparison = daily ? 'First time today' : 'First personal best';
    else if (tick === previous) comparison = 'Matched your best';
    else comparison = `${tick < previous ? 'New best · Faster by' : 'Behind your best by'} ${formatTime(Math.abs(tick - previous))}`;
  }
  const detail = tick === null ? 'Did not finish · Time expired' : `Finish ${formatTime(tick)} · ${comparison}`;
  const target = retry.challenge
    ? `${GHOST_NAMES[retry.challenge.ghost]} ${formatTime(retry.challenge.tick)}`
    : developed && `Developer ${formatTime(developed.tick)}`;
  const times = [best && `Best ${formatTime(best)}`, target].filter(Boolean).join(' · ');
  panel('result',daily ? `Daily · ${race.track.name}` : race.track.name,detail,entries,[],
    rewardSummary(0,stars,[unlockSummary(priorUnlocks), times].filter(Boolean).join(' · ')));
}

function raceFinished() {
  if (raceKind === 'terrain') {
    const {player,track,line}=race;
    const finished=player.finish!==null;
    if (finished && line?.clean && !save.ridgeStamp) { save.ridgeStamp=true; persist(); }
    const result=finished ? formatTime(player.finish) : 'Time expired';
    const message=track.pack
      ? 'Place '+(standings(race).indexOf(player)+1)+' of 6 · '+(player.landings??0)+' landings'
      : track.id==='ridge'
      ? line?.clean && finished ? '★ Ridge stamp earned' :
        'Goals '+(line?.best ?? 0)+'/3 · Land, drift left and exit through the centre on one lap without hitting walls.'
      : 'Place '+(standings(race).indexOf(player)+1)+' of 6 · Follow a rival, then pull out for a short boost.';
    const best=line?.bestTime ? ' · Best lap '+formatTime(line.bestTime) : '';
    panel('result',track.name,result+best+' · '+message,
      [['Race again',()=>terrainRace(track.id,track.pack)],['Menu',menu],
       [track.id==='ridge'?'Pretzel Pass':'Crumble Ridge',()=>terrainRace(track.id==='ridge'?'eight':'ridge')]]);
    return;
  }
  if (raceKind === 'benchmark') { menu(); return; }
  if (raceKind === 'lesson') {
    const complete = lesson.step === lessonSteps.length;
    panel('result', complete ? 'Lesson complete' : 'Time to try again',
      complete ? 'Take those turns and boosts into Practice.' : 'Give the driving lesson another go when you’re ready.',
      [['Practice', startPractice], ['Retry lesson', startLesson], ['Menu', menu]]);
    return;
  }
  if (raceKind === 'trial' || raceKind === 'daily') { trialResult(); return; }
  const order = standings(race);
  const priorUnlocks = unlockedContent();
  const position = order.indexOf(race.player);
  const finish = race.player.finish;
  const coins = finish === null ? 0 : FINISH_COINS[position];
  let stars = [];
  if (finish !== null) {
    save.coins += coins;
    if (race.ribbon) save.breakfastRibbon = true;
    stars = earnedStars(race.track.id,[position === 0,race.player.purples >= 5,false]);
  }
  const placing = finish === null ? 'Did not finish · Time expired'
    : `Place ${position + 1} of ${order.length} · ${formatTime(finish)}`;
  const tip = !save.breakfastRibbon && race.track.id === 'breakfast-dash' && finish !== null
    ? 'Release a drift between the flour lines for a ribbon.' : '';
  if (raceKind === 'practice') {
    persist();
    panel('result', race.track.name, placing,
      [['Race again', () => practice(race.track.id)], ['Menu', menu], ['Garage', () => showGarage()]],
      order.map(kart => ({ id: kart.id, value: kart.finish === null ? '—' : formatTime(kart.finish) })),
      rewardSummary(coins,stars,unlockSummary(priorUnlocks) || tip || garageGoal()));
    showRaceMedal(position, finish);
    return;
  }
  const cup = save.cup;
  cup.fleet = race.fleet;
  cup.results.push(order.map(kart => kart.id));
  if (introFlags) save.tutorial = true;
  const last = cup.results.length === CUPS[cup.cupIndex].tracks.length;
  if (last && cup.cupIndex === 0 && cup.raceClass === '100') save.kitchenComplete = true;
  const table = cupStandings(cup.results);
  const rank = table.findIndex(entry => entry.id === 0);
  const points = table[rank].points;
  if (last) {
    const key = `${cup.cupIndex}:${cup.raceClass}`;
    if (rank < 3 && (save.trophies[key] === undefined || rank < save.trophies[key])) save.trophies[key] = rank;
  } else {
    const next = CUPS[cup.cupIndex].tracks[cup.results.length];
    void view.prepareTrack(trackFor(next, cup.raceClass)).catch(() => {});
  }
  persist();
  const next = last ? unlockSummary(priorUnlocks) || 'All four results saved.'
    : [unlockSummary(priorUnlocks) || tip, `Next · ${TRACK_NAMES[CUPS[cup.cupIndex].tracks[cup.results.length]]}`].filter(Boolean).join(' · ');
  panel('result', race.track.name, `Race ${cup.results.length} of 4 · ${placing}`,
    [[last ? 'Podium' : 'Next race', last ? completedCup : playNext], ['Menu', menu]],
    order.map((kart, index) => ({ id: kart.id, value: `+${CUP_POINTS[index]} pts` })),
    rewardSummary(coins,stars,`Cup standing ${rank + 1} of 6 · ${points} pts · ${next}`));
  showRaceMedal(position, finish);
  sound.cue({ type: 'podium' });
}

function showRaceMedal(position, finish) {
  const label = TROPHIES[position];
  if (finish === null || !label) return;
  const medal = $('race-medal');
  medal.dataset.medal = label.toLowerCase();
  setText('race-medal', `${label} race medal`);
  medal.hidden = false;
}

function pause() {
  if (mode !== 'race' || perf) return;
  showPause();
}

function showPause() {
  const fromChallenge = raceKind === 'trial' && trial.fromChallenge;
  const leave = () => {
    readSettings();
    persist();
    if (fromChallenge) showGhostChallenge(trial);
    else menu();
  };
  const entries = raceKind === 'lesson'
    ? [['Resume', resume], ['Retry lesson', startLesson], ['Skip lesson', leave]]
    : [['Resume', resume], [fromChallenge ? 'Ghost Challenge' : 'Menu', leave]];
  if (raceKind === 'terrain') entries.push(['Restart practice', () => terrainRace(race.track.id,race.track.pack)]);
  if (raceKind === 'practice') entries.push(['Restart practice', () => startPractice(race.track.id)]);
  if (raceKind === 'trial' || raceKind === 'daily') entries.push(['Restart trial', () => timeTrial(raceKind === 'daily', trial)]);
  panel('pause', 'Paused', race.track.name, entries);
}

function canContinueRace() {
  const track = race.track.id;
  const cup = CUPS.findIndex(entry => entry.tracks.includes(track));
  return applicable(raceKind, {cup, track, classId:race.classId, racer:race.player.model, day:trial?.day});
}

async function resume() {
  if (changingOrientation || loadingRace) return;
  readSettings();
  if (!canContinueRace()) {
    menu(); showLock(); return;
  }
  persist();
  sound.prepare();
  race.cameraDistance = settings.cameraDistance;
  const origin = panelRevision;
  const useLow = settings.quality === 'low';
  loadingRace = true;
  try {
    await view.prepareRacer(race.player.model, useLow, race.player.body,
      race.karts.some(kart => kart.id && kart.model > 1));
  } catch {
    if (origin === panelRevision) setText('intro', 'Could not load graphics. Retry or change quality.');
    return;
  } finally {
    loadingRace = false;
  }
  if (origin !== panelRevision || document.hidden || !canContinueRace()) return;
  view.setQuality(useLow);
  race.textured=settings.textured;
  view.reset(race, 'chase');
  takeSnapshot();
  panel('race', '', '', []);
}

function samplePerformance(timestamp, ms) {
  if (!perf || perf.complete || race.tick < 180) return;
  if (perf.start === null) perf.start = timestamp;
  const elapsed = (timestamp - perf.start) / 1000;
  if (elapsed >= perf.duration) {
    perf.complete = true;
    const values = perf.frames.sort((a, b) => a - b);
    const report = {
      medianMs: values[Math.floor(values.length * 0.5)], p95Ms: values[Math.floor(values.length * 0.95)],
      p99Ms: values[Math.floor(values.length * .99)], longestMs: values.at(-1),
      stalls: values.filter(value => value > 50).length, frames: values.length,
      maxTriangles: perf.triangles, maxDrawCalls: perf.calls, track: race.track.id, quality: settings.quality,
    };
    window.snackKartsPerf = report;
    setText('perf-report', `Median ${report.medianMs.toFixed(1)} ms · p95 ${report.p95Ms.toFixed(1)} ms`);
    bridge({ type: 'perf', report });
    return;
  }
  if (ms > 0) perf.frames.push(ms);
  const { triangles, calls } = view.counts();
  perf.triangles = Math.max(perf.triangles, triangles);
  perf.calls = Math.max(perf.calls, calls);
  setText('perf-report', `Performance · ${Math.floor(elapsed)} / ${perf.duration} s`);
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (document.hidden || !view || !race) { previousFrame = null; return; }
  const ms = previousFrame === null ? 0 : timestamp - previousFrame;
  previousFrame = timestamp;
  const delta = Math.min(0.12, ms / 1000);
  if (mode === 'race') {
    accumulator += delta;
    while (accumulator >= DT && !race.done) {
      takeSnapshot();
      const input = perf ? botInput(race.track, race.player, race.tick) : currentInput();
      if (race.tick >= 0 && Math.abs(input.steer) >= 0.24) steeringCueUsed = true;
      stepRace(race, input);
      raceEvents(race.events);
      if(race.splitTarget!=null && race.player.checkpoint===1){
        const delta=race.tick-race.splitTarget;
        if(!race.player.respawns && !race.player.lap){
          announce('Split 1 · '+(delta===0?'Even':(Math.abs(delta)/60).toFixed(2)+' s '+(delta<0?'ahead':'behind')),110);
        }
        race.splitTarget=null;
      }
      if (itemReveal && (settings.motion || race.tick - itemReveal.start >= ITEM_REVEAL_TICKS)) {
        itemReveal = null;
        if (race.player.item) itemReady(race.player.item);
      }
      if (raceKind === 'lesson') updateLesson(input);
      if (race.recorded && race.tick >= 0 && race.tick % (1 / (DT * GHOST_HZ)) === 0) {
        const { x,y,z,heading } = race.player;
        race.recorded.push([x,y,z,heading].map(value=>Math.round(value*1000)/1000));
      }
      if (introFlags && !introFlags.turn && race.tick === 135 && !introFlags.drift && !introFlags.item) {
        announce('Hold your turn to start a drift');
        introFlags.turn = true;
      }
      if (race.player.lap === race.track.laps - 1 && race.player.lap !== race.lastLapAnnounced) {
        race.lastLapAnnounced = race.player.lap;
        announce('Final lap');
      }
      if (race.tick === 1 && !perf) sound.play(true);
      accumulator -= DT;
    }
    sound.tick(race.player);
    hud();
    if (race.done) raceFinished();
  }
  const blend = mode === 'race' && !race.done ? clamp(accumulator / DT, 0, 1) : 1;
  const paused = mode === 'pause' || (mode === 'settings' && settingsFromPause);
  view.render(race, previous, blend, paused ? 0 : delta, 'chase', settings.motion, mode === 'menu',
    raceKind === 'lesson' ? 'standard' : race.cameraDistance, mode !== 'race' && mode !== 'menu');
  if (mode === 'race') samplePerformance(timestamp, ms);
}

function updateHeldButtons() {
  const pressed = new Set(controls.held.values());
  for (const button of holdButtons) button.toggleAttribute('data-held', pressed.has(button));
}

function pointerEnd(event) {
  if (controls.anchor?.id === event.pointerId) controls.anchor = null;
  if (!controls.held.delete(event.pointerId)) return;
  if (event.type !== 'pointerup') controls.tapTicks = 0;
  updateHeldButtons();
}

for (const name of ['contextmenu', 'selectstart', 'dragstart']) {
  game.addEventListener(name, event => { if (mode === 'race') event.preventDefault(); });
}
canvas.addEventListener('pointerdown', event => {
  if (mode !== 'race' || settings.control !== 'slide' || controls.anchor || perf || event.button !== 0) return;
  event.preventDefault();
  keyboardActive = false;
  canvas.setPointerCapture(event.pointerId);
  controls.anchor = { id: event.pointerId, x: event.clientX, dx: 0 };
});
canvas.addEventListener('pointermove', event => {
  const pointer = controls.anchor;
  if (pointer?.id !== event.pointerId) return;
  pointer.dx = event.clientX - pointer.x;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, pointerEnd);
for (const button of holdButtons) {
  button.addEventListener('pointerdown', event => {
    if (mode !== 'race' || button.hidden || event.button !== 0) return;
    event.preventDefault();
    keyboardActive = false;
    button.setPointerCapture(event.pointerId);
    controls.held.set(event.pointerId, button);
    if (button.dataset.steer) {
      controls.tapTurn = Number(button.dataset.steer);
      controls.tapTicks = 4;
    }
    updateHeldButtons();
  });
  for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) {
    button.addEventListener(name, pointerEnd);
  }
}
window.addEventListener('keydown', event => {
  if (event.code === 'Escape') pause();
  if (mode !== 'race' || !keyboard.has(event.code)) return;
  event.preventDefault();
  keyboardActive = true;
  controls.keys.add(event.code);
  if (event.code === 'KeyF' && !event.repeat && !$('fire').disabled) controls.fire = true;
});
window.addEventListener('keyup', event => controls.keys.delete(event.code));
window.addEventListener('blur', clearInput);
wideView.addEventListener('change', () => {
  clearInput();
  pause();
});
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.snackKartsVisibility = visible => { if (!visible) pause(); };
$('setup').addEventListener('change', event => {
  const input = event.target;
  if (input.name === 'screen-orientation') {
    if (changingOrientation || !native) return;
    changingOrientation = true;
    $('orientation-setting').disabled = true;
    bridge({ type:'orientation', data:input.value });
    return;
  }
  const field = settingChoices[input.name];
  if (field) settings[field] = input.value;
  if (field === 'control') settings.controlSelected = true;
  readSettings();
  persist();
});
for (const [index, tab] of settingsTabs.entries()) {
  tab.addEventListener('click', () => selectSettingsTab(tab));
  tab.addEventListener('keydown', event => {
    const last = settingsTabs.length - 1;
    const target = { ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectSettingsTab(settingsTabs[target]);
    settingsTabs[target].focus();
  });
}
$('pause').addEventListener('click', pause);
$('home-settings').addEventListener('click', openSettings);
$('pause-settings').addEventListener('click', openSettings);
$('how-to-drive').addEventListener('click', () => showDriveGuide(showSettings));
$('pause-guide').addEventListener('click', () => showDriveGuide(showPause));
$('power-ups').addEventListener('click', () => {
  panel('items', 'Power-ups', '', [['Back', menu]]);
});
window.snackKartsOrientation = (value, accepted) => {
  changingOrientation = false;
  $('orientation-setting').disabled = false;
  if (accepted && ['portrait','landscape'].includes(value)) {
    settings.orientation = value;
    persist();
  } else {
    $('status').hidden = false;
    setText('status', 'This orientation couldn’t be applied.');
  }
  document.querySelector(`input[name="screen-orientation"][value="${settings.orientation}"]`).checked = true;
};
const itemButton = $('fire');
itemButton.addEventListener('pointerdown', event => {
  if (mode !== 'race' || itemButton.disabled || controls.itemPointer !== null || event.button !== 0) return;
  keyboardActive = false;
  controls.itemPointer = event.pointerId;
  itemButton.setPointerCapture(event.pointerId);
});
itemButton.addEventListener('pointerup', event => {
  if (controls.itemPointer !== event.pointerId) return;
  controls.itemPointer = null;
  const { left, right, top, bottom } = itemButton.getBoundingClientRect();
  if (!itemButton.disabled && event.clientX >= left && event.clientX <= right
    && event.clientY >= top && event.clientY <= bottom) controls.fire = true;
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  itemButton.addEventListener(name, event => {
    if (controls.itemPointer === event.pointerId) controls.itemPointer = null;
  });
}
itemButton.addEventListener('click', event => {
  if (event.detail === 0 && !itemButton.disabled) controls.fire = true;
});
for (const [index, id] of ['primary', 'secondary', 'tertiary'].entries()) {
  $(id).addEventListener('click', () => action[index]?.());
}

$('change-kart').addEventListener('click', showKarts);
$('race-class').addEventListener('change',() => { raceClass = $('race-class').value; menu(); });
$('trials-open').addEventListener('click', showTrials);
$('ghost-challenge-open').addEventListener('click', () => showGhostChallenge());
for (const id of ['ghost-course','ghost-class','ghost-target']) {
  $(id).addEventListener('change', () => updateGhostChallenge($('ghost-class').value,
    id === 'ghost-target' ? $('ghost-target').value : undefined));
}
$('records-open').addEventListener('click',showRecords);
$('record-cup').addEventListener('change',() => {
  recordCup = Number($('record-cup').value);
  showRecords();
});
$('record-class').addEventListener('change',() => {
  recordClass = $('record-class').value;
  showRecords();
});
$('upgrade').addEventListener('click', openOffer);
$('restore').addEventListener('click',() => bridge({type:'restore'}));
$('privacy').addEventListener('click',() => bridge({type:'privacy'}));
window.snackKartsEntitlement = value => {
  paid = native && value === true;
  if (mode === 'race' && !canContinueRace()) menu();
  else if (mode === 'menu') menu();
  else if (mode === 'karts') showKarts();
  else if (mode === 'locked-content' && lockedContent) {
    if (paid && lockedContent.cup !== undefined) { cupIndex = lockedContent.cup; raceClass = '100'; persist(); menu(); }
    else showLockedContent(lockedContent);
  }
  else if (mode === 'garage') showGarage();
  else if (mode === 'records') showRecords();
  else if (mode === 'ghost-challenge') showGhostChallenge({
    id:$('ghost-course').value, classId:$('ghost-class').value, ghost:$('ghost-target').value,
  });
};

let nativeHydrated;
window.snackKartsInitialize = ({ save: nativeSave, fullGame, buildInfo, orientation }) => {
  globalThis.snackKartsNativeSave = nativeSave;
  const { version, build } = buildInfo ?? {};
  if (version && build) setText('build-version', `v${version} (${build})`);
  paid = native && fullGame === true;
  nativeHydrated?.(orientation);
};

async function boot() {
  if (native) document.documentElement.dataset.native = '';
  $('home-art').src = assetURL('assets/art/home-hero.webp');
  if (native) setText('build-version', '');
  if (native && window.ReactNativeWebView) {
    const orientation = await new Promise(resolve => {
      const fallback = setTimeout(() => {
        setText('loading', 'Waiting for saved progress. Tap to retry.');
        $('loading').onclick = () => location.reload();
      }, 8000);
      nativeHydrated = value => { clearTimeout(fallback); $('loading').onclick = null; nativeHydrated = null; resolve(value); };
      bridge({type:'hydrate'});
    });
    save = loadSave();
    Object.assign(settings,savedSettings());
    if (['portrait','landscape'].includes(orientation)) {
      settings.orientation = orientation;
      $('orientation-setting').hidden = false;
    }
    cupIndex = Number.isInteger(save.settings.cupIndex) ? clamp(save.settings.cupIndex,0,CUPS.length - 1) : 0;
  }
  for (const [id, field] of Object.entries(labels)) $(id).checked = settings[field];
  syncSelectors();
  for (const [name, field] of Object.entries(settingChoices)) {
    document.querySelector(`input[name="${name}"][value="${settings[field]}"]`).checked = true;
  }
  $('host').src = assetURL('assets/icons/mabel-crumb.webp');
  $('drive-guide-items').replaceChildren(...Object.entries(ITEMS).map(([id, item]) => {
    const row = document.createElement('li');
    const icon = new Image(32, 32);
    icon.src = assetURL(`assets/icons/item_${id}.png`);
    icon.alt = '';
    const copy = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = item.name;
    copy.append(title, document.createTextNode(` ${item.description}`));
    row.append(icon, copy);
    return row;
  }));
  readSettings();
  try {
    const ids = [...(native ? CUPS : CUPS.slice(0,1)).flatMap(cup => cup.tracks), BONUS_TRACK];
    const data = await Promise.all(ids.map(id => loadAsset(`data/tracks/${id}.json`, 'json')));
    for (const track of data) layouts.set(track.id,track);
    if (routePreview) {
      for (const track of data) {
        const pilot = ROUTE_PILOTS[track.id];
        if (!pilot) continue;
        routePreviews.set(`${track.id}:normal`, makeTrack(track, false, pilot));
        routePreviews.set(`${track.id}:mirror`, makeTrack(track, true, pilot));
      }
    }
    if (globalThis.snackKartsTargets) {
      for (const [key,tick] of Object.entries(globalThis.snackKartsTargets)) developers.set(key,{ tick });
    } else {
      await Promise.allSettled(ids.map(loadBenchmarks));
    }
    const route=params.get('track');
    const setupTrack = perf && ['ridge','eight'].includes(route)
      ? makeTrack({...courseData(route),pack:route==='ridge'})
      : trackFor(route,'100') ?? trackFor(ids[0],'100');
    view = await createView(canvas, setupTrack, settings.quality === 'low');
    if (!canDrive(RACERS[settings.racer], paid, save)) settings.racer = 0;
    await view.prepareRacer(settings.racer);
    race = makeRace(setupTrack, { racer: settings.racer });
    race.textured=settings.textured;
    view.reset(race, 'chase');
    takeSnapshot();
    requestAnimationFrame(frame);
    menu();
    if (perf) startRace(setupTrack, 'benchmark', setupTrack.terrain ? {items:!!setupTrack.pack,catchUp:false} : {});
    bridge({ type: 'ready' });
  } catch (error) {
    setText('loading', `The cup could not open. ${error.message}`);
    bridge({ type: 'error', message: error.message });
    throw error;
  }
}

void boot();
