import { assetURL, loadAsset } from './assets.js';
import { botInput } from './ai.js';
import { CUP_POINTS, TROPHIES, cupStandings } from './data/cup.js';
import { CUPS, TRACK_NAMES, canEnter, dailyDay, dailyTrack, edition } from './data/content.js';
import { RACERS } from './data/racers.js';
import { GARAGE, addStars, equipment, garageAvailable, starTotal } from './progress.js';
import { SURFACES } from './surfaces.js';
import { DT, makeRace, standings, stepRace } from './engine.js';
import { GHOST_HZ, recordGhost } from './ghost.js';
import { ITEMS } from './items.js';
import { createView } from './render3d.js';
import { loadSave, writeSave } from './save.js';
import { createSound } from './sound.js';
import { clamp, makeTrack } from './track.js';

const params = new URLSearchParams(location.search || globalThis.snackKartsQuery || '');
const $ = id => document.getElementById(id);
const canvas = $('race');
let save = loadSave();
const native = edition() === 'native';
let paid = native && globalThis.snackKartsFullGame === true;
let cupIndex = Number.isInteger(save.settings.cupIndex) ? clamp(save.settings.cupIndex,0,native ? 2 : 0) : 0;
let raceClass = '100';
let trial = null;
let recordClass = '100';
let recordCup = 0;
const developers = new Map();
const sound = createSound();
const savedSettings = () => ({
  racer: Number.isInteger(save.settings.racer) ? clamp(save.settings.racer,0,native ? 7 : 1) : 0,
  control: save.settings.control === 'buttons' ? 'buttons' : 'slide',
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
  assist: 'assist', 'steering-assist': 'steeringAssist', sound: 'sound', music: 'music', motion: 'motion',
  'big-text': 'bigText', haptics: 'haptics',
};
const controls = { anchor: null, pedals: new Map(), keys: new Set(), fire: false };
const CLASS_NAMES = { '100': '100cc', '150': '150cc', mirror: 'Mirror' };
const STAR_GOALS = ['Win a race', 'Release 5 purple boosts', 'Beat the developer time'];
const FINISH_COINS = [24, 22, 20, 18, 17, 16];
let keyboardActive = false;
const keyboard = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'KeyF']);
const perf = params.has('perf') ? { duration: clamp(Number(params.get('perf')) || 20, 2, 30),
  frames: [], triangles: 0, calls: 0, start: null } : null;
const previous = [];
let tracks;
let race;
let view;
let mode = 'loading';
let loadingRace = false;
let raceKind = 'practice';
let previousFrame = null;
let accumulator = 0;
let action = [];
let introFlags = null;
let announcement = '';
let announceUntil = 0;
let saveFailed = false;

function bridge(message) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

function setText(id, value) {
  const target = $(id);
  if (target.textContent !== value) target.textContent = value;
}

function persist() {
  save.settings = { ...settings, cupIndex };
  saveFailed = !writeSave(save);
}

function clearInput() {
  controls.anchor = null;
  controls.pedals.clear();
  controls.keys.clear();
  controls.fire = false;
}

function readSettings() {
  settings.racer = Number($('racer').value) || 0;
  settings.control = $('controls').value;
  settings.quality = $('graphics').value;
  for (const [id, field] of Object.entries(labels)) settings[field] = $(id).checked;
  sound.mute(!settings.sound, !settings.music);
  document.documentElement.classList.toggle('big-text', settings.bigText);
  $('pedals').hidden = settings.control !== 'buttons' || !!perf;
}

function guide() {
  setText('guide', $('controls').value === 'buttons'
    ? 'Hold to turn and drift. Release to boost. Drive through the glowing tins, then tap to use the item.'
    : 'Slide to steer. Hold a turn to drift, then lift to boost. Drive through glowing tins and tap to use the item.');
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

function showRows(rows) {
  const list = $('results');
  list.replaceChildren();
  for (const [position, { id, value }] of rows.entries()) {
    const item = document.createElement('li');
    if (id === 0) item.dataset.player = '';
    for (const text of [String(position + 1), driverName(id), value]) {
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
  const home = state === 'menu';
  $('overlay').dataset.screen = state;
  $('home-hero').hidden = !home;
  $('full-game-card').hidden = !home || !native;
  $('home-utilities').hidden = !home || !native;
  $('class-note').hidden = !home || !native;
  $('overlay').hidden = state === 'race';
  $('hud').hidden = state !== 'race';
  $('drive').hidden = state !== 'race' || !!perf;
  $('setup').hidden = state !== 'menu' && state !== 'pause';
  if (state !== 'menu') $('setup').open = state === 'pause';
  setText('setup-title', state === 'pause' ? 'Controls and settings' : 'Race setup and settings');
  $('records').hidden = state !== 'records';
  $('practice-setting').hidden = state !== 'menu';
  $('cup-setting').hidden = state !== 'menu' || !native;
  $('class-setting').hidden = state !== 'menu' || !native;
  $('extra-actions').hidden = state !== 'menu' || !!perf;
  $('garage').hidden = state !== 'garage';
  $('build-version').hidden = state !== 'menu';
  $('racer').disabled = state === 'pause';
  $('host').hidden = state !== 'podium';
  $('loading').hidden = state !== 'loading';
  $('perf-report').hidden = !perf || state !== 'race';
  $('wrong').hidden = true;
  $('overlay').scrollTop = 0;
  clearInput();
  accumulator = 0;
  setText('race-message', '');
  setText('panel-title', heading);
  setText('intro', details);
  $('status').hidden = !(status || saveFailed);
  setText('status', status || (saveFailed ? 'Progress could not be saved on this device.' : ''));
  showRows(rows);
  showActions(entries);
  sound.play(state === 'race' && !perf && race.tick >= 0);
}

function goldFor(cup) {
  return save.trophies[`${cup}:100`] === 0;
}

function applicable(mode, { cup = cupIndex, track, classId = raceClass, racer = settings.racer, day } = {}) {
  return canEnter({ native, paid, mode, cup, track, day, raceClass: classId, racer, gold: goldFor(cup) });
}

function syncSelectors() {
  const currentRacer = settings.racer;
  const picker = $('racer');
  picker.replaceChildren(...RACERS.slice(0,native ? 8 : 2).map(driver =>
    new Option(`${driver.name}${driver.id > 1 && !paid ? ' · 🔒 Full Game' : ''}`, driver.id)));
  picker.value = currentRacer;
  const cupSelect = $('cup');
  cupSelect.replaceChildren(...CUPS.slice(0,native ? 3 : 1)
    .map((cup,index) => new Option(cup.name+(index && !paid ? ' · 🔒 Full Game' : ''),index)));
  cupSelect.value = cupIndex;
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
  const next = GARAGE.find(item => item.price > 0 && !save.owned.includes(item.id)
    && garageAvailable(save, item, native, paid));
  if (!next) return 'Find your next star in Track Records.';
  const left = next.price - save.coins;
  return left > 0 ? `${next.name} is ${left} coins away.` : `${next.name} is ready in the Garage.`;
}

function chooseFreeCup() {
  cupIndex = 0;
  raceClass = '100';
  if (!paid && settings.racer > 1) settings.racer = 0;
  persist();
  menu();
}

function menu() {
  syncSelectors();
  $('upgrade').hidden = paid;
  setText('full-game-icon', paid ? '✓' : '🔒');
  setText('full-game-title', paid ? 'Full Game unlocked' : 'Unlock Full Game');
  const paidTracks = CUPS.slice(1).reduce((count, cup) => count + cup.tracks.length, 0);
  setText('full-game-summary', paid ? 'Picnic Cup and Midnight Cup available'
    : `${paidTracks} more tracks · ${RACERS.length - 2} more racers`);
  setText('class-note', goldFor(cupIndex) && paid ? '150cc and Mirror are available in this cup.'
    : paid ? '🔒 150cc and Mirror need Gold at 100cc in this cup.'
      : '🔒 150cc and Mirror need Full Game and Gold at 100cc.');
  const cup = save.cup;
  const active = cup?.results.length < 4 && applicable('cup', {
    cup: cup.cupIndex, classId: cup.raceClass, racer: cup.racer,
  });
  const finished = cup?.results.length === 4;
  const locked = !applicable('cup');
  const details = locked ? (paid ? 'Earn Gold at 100cc to unlock this class.' : '🔒 Full Game required for this selection.')
    : active ? `${CUPS[cup.cupIndex].name} · Race ${cup.results.length + 1} of 4 next.`
    : 'Four races, six karts, one podium.';
  const medal = save.trophies[`${cupIndex}:${raceClass}`];
  const status = `${save.coins} coins · ${starTotal(save)} stars${medal === undefined ? '' : ` · ${TROPHIES[medal]}`}. ${garageGoal()}`;
  const entries = locked
    ? [[paid ? 'Switch to 100cc' : 'Choose free cup', paid ? () => { raceClass = '100'; menu(); } : chooseFreeCup]]
    : [['Start Cup', startCup], ['Practice', practice]];
  if (active) entries.unshift(['Resume Cup', playNext]);
  else if (finished) entries.push(['Results', completedCup]);
  panel('menu', CUPS[cupIndex].name, details, entries, [], status);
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
  for (const track of cup.tracks) {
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
    count: CUPS.slice(1).flatMap(cup => cup.tracks).length } });
}

function showGarage(message = '') {
  panel('garage','Garage','Spend earned coins or equip a cosmetic.',[['Menu',menu]],[],
    message || `${save.coins} coins · ${starTotal(save)} stars`);
  const rows = GARAGE.filter(item => native || !item.native && !item.paid).map(item => {
    const button = document.createElement('button');
    const equipped = save.equipped[item.slot] === item.id;
    const owned = item.free || (item.paid && paid) || save.owned.includes(item.id);
    const available = garageAvailable(save,item,native,paid);
    button.disabled = equipped || (!available && !item.paid) || (!owned && !item.paid && save.coins < item.price);
    const name = document.createElement('span'); name.textContent = item.name;
    const state = document.createElement('small'); state.textContent = equipped ? 'Equipped' : item.paid && !paid ? 'Full Game' :
      !available ? `${item.stars} stars` : owned ? 'Equip' : `${item.price} coins`;
    button.append(name,state);
    button.onclick = () => {
      if (!available && item.paid) { openOffer(); return; }
      if (!owned) { save.coins -= item.price; save.owned.push(item.id); }
      save.equipped[item.slot] = item.id;
      persist();
      showGarage(`${item.name} equipped`);
    };
    return button;
  });
  $('garage').replaceChildren(...rows);
}

function announce(text, ticks = 155) {
  announcement = text;
  announceUntil = race.tick + ticks;
}

function hud() {
  const player = race.player;
  const place = standings(race).indexOf(player) + 1;
  setText('place', `${place} / ${race.karts.length}`);
  setText('lap', `${Math.min(race.track.laps, player.lap + 1)} / ${race.track.laps}`);
  setText('time', formatTime(race.tick));
  $('wrong').hidden = player.wrongWay < 1.5 || mode !== 'race';
  const tier = player.tier || (player.boost > 0 ? player.boostTier : 0);
  $('drift-meter').dataset.tier = tier;
  setText('drift-label', player.boost > 0 ? 'Boost' : (['Drift', 'Blue drift', 'Orange drift', 'Purple drift'][tier]));
  const item = ITEMS[player.item];
  const icon = $('item-icon');
  if (icon.dataset.item !== (player.item ?? '')) {
    icon.dataset.item = player.item ?? '';
    if (item && !settings.motion) $('fire').animate([{ outlineColor: '#ffda8a' },
      { outlineColor: 'transparent' }], { duration: 330 });
    if (item) icon.src = assetURL(`assets/icons/item_${player.item}.png`);
  }
  icon.hidden = !item;
  $('fire').disabled = !item;
  setText('item-name', item?.name ?? 'No item');
  $('item-cue').hidden = !item;
  setText('item-cue', keyboardActive ? 'F to use' : 'Tap to use');
  $('ghost-label').hidden = !race.ghostLabel || race.tick > 180;
  if (race.ghostLabel) setText('ghost-label', race.ghostLabel);
  $('fire').setAttribute('aria-label', item ? `Use ${item.name}` : 'No item');
  const hint = settings.control === 'buttons' ? 'Hold to turn and drift' : 'Slide to steer · Lift to boost';
  const surface = race.player.surface;
  setText('control-tip', race.tick < announceUntil ? announcement : surface !== 'road'
    ? `${SURFACES[surface].label} · ${surface === 'oil' || surface === 'ice' ? 'Low grip' : 'Reduced traction'}` : hint);
  if (perf) return;
  setText('race-message', race.tick < 0 ? String(Math.ceil(-race.tick / 60)) : race.tick < 34 ? 'Go!' : '');
}

function currentInput() {
  const { keys, pedals, anchor } = controls;
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  let steer = Number(left) - Number(right);
  for (const pedal of pedals.values()) steer += pedal;
  if (anchor && settings.control === 'slide') steer -= anchor.dx / clamp(canvas.clientWidth * 0.115, 38, 80);
  const fire = controls.fire;
  controls.fire = false;
  return { steer: clamp(steer, -1, 1), autoDrift: settings.assist, steeringAssist: settings.steeringAssist,
    drift: keys.has('Space') && Math.abs(steer) > 0.1, fire };
}

function raceEvents(events) {
  for (const event of events) {
    sound.cue(event);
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
      const first = introFlags && !introFlags.item;
      if (introFlags) introFlags.item = true;
      announce(first ? 'Item ready' : `${ITEMS[event.item].name} ready`, 112);
    }
    if ((event.type === 'bump' || event.type === 'wall') && settings.haptics) {
      bridge({ type: 'haptic', tier: event.strength >= 0.75 ? 2 : 1 });
    }
    if (event.type === 'hit') announce('Spun out · Steer back onto your line', 95);
  }
}

function showLock() {
  if (native) openOffer();
  else panel('result','Full Game','Additional cups are available in the app.',[['Menu',menu]]);
}

function trackFor(id,classId) {
  return tracks.get(`${id}:${classId === 'mirror' ? 'mirror' : 'normal'}`);
}

async function startRace(track, kind, options = {}) {
  if (loadingRace) return;
  loadingRace = true;
  const priorMode = mode;
  readSettings();
  if (kind !== 'benchmark') {
    sound.setTrack(track.theme);
    sound.prepare();
  }
  try {
    await view.prepareTrack(track);
  } catch (error) {
    panel('result', 'Track unavailable', error.message, [['Menu', menu]]);
    return;
  } finally {
    loadingRace = false;
  }
  if (mode !== priorMode) return;
  const route = CUPS.findIndex(cup => cup.tracks.includes(track.id));
  const selectedClass = kind === 'cup' ? save.cup?.raceClass
    : kind === 'trial' || kind === 'daily' ? trial.classId : raceClass;
  if (kind !== 'benchmark' && !applicable(kind, { cup:route, track:track.id, classId:selectedClass,
    racer:options.racer, day:trial?.day })) {
    showLock();
    return;
  }
  view.setQuality(settings.quality === 'low');
  const gear = equipment(save,native,paid);
  race = makeRace(track, { fleet: native && paid, livery:gear.paint, ...gear, ...options });
  if (kind === 'trial' || kind === 'daily') {
    const developer = developers.get(trial.key);
    const personal = kind === 'trial' && trial.ghost !== 'developer' ? save.ghosts[trial.key] : null;
    race.ghost = personal?.poses.length ? personal : developer;
    race.ghostLabel = race.ghost ? (race.ghost === personal ? 'Your ghost' : 'Developer ghost') : '';
    race.recorded = [];
  }
  raceKind = kind;
  introFlags = options.tutorial ? { turn: false, drift: false, boost: false, item: false } : null;
  announcement = '';
  announceUntil = 0;
  view.reset(race, 'chase');
  takeSnapshot();
  panel('race', '', '', []);
  hud();
}

function startCup() {
  if (loadingRace) return;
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

function practice() {
  if (loadingRace) return;
  readSettings();
  if (!applicable('practice')) { showLock(); return; }
  persist();
  const id = $('practice-track').value;
  startRace(trackFor(id,raceClass), 'practice', { seed:187, racer:settings.racer, cc:raceClass === '150' ? 150 : 100 });
}

function timeTrial(daily = false, selection = {}) {
  if (loadingRace) return;
  readSettings();
  const day = selection.day ?? dailyDay();
  const id = daily ? dailyTrack(day,native) : selection.id ?? $('practice-track').value;
  const cup = CUPS.findIndex(entry => entry.tracks.includes(id));
  const racer = !paid ? Math.min(settings.racer,1) : settings.racer;
  const classId = daily ? '100' : selection.classId ?? raceClass;
  const mode = daily ? 'daily' : 'trial';
  if (!applicable(mode,{cup,track:id,classId,day,racer})) { showLock(); return; }
  trial = { day,id,cup,classId,racer,key:`${id}:${classId}`,
    ghost:selection.ghost ?? 'auto',fromRecords:!!selection.fromRecords };
  startRace(trackFor(id,classId),mode,{solo:true,racer,cc:classId === '150' ? 150 : 100,seed:187});
}

function completedCup() {
  const cup = save.cup;
  const table = cupStandings(cup.results);
  const finish = table.findIndex(entry => entry.id === 0);
  const actions = [['Race Cup again',() => {
    cupIndex = cup.cupIndex;
    raceClass = cup.raceClass;
    syncSelectors();
    startCup();
  }], ['Menu',menu]];
  actions.push(['Garage', () => showGarage()]);
  panel('podium', finish < 3 ? `${TROPHIES[finish]} trophy` : 'Cup complete',
    `${CUPS[cup.cupIndex].name} · Final standings`, actions,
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

function trialResult() {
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
  const entries = [['Retry',() => timeTrial(daily,retry)], [trial.fromRecords ? 'Records' : 'Menu',trial.fromRecords ? showRecords : menu]];
  if (daily && trial.cup > 0 && !paid) entries.push(['Full Game',openOffer]);
  const best = daily ? (save.daily?.day === trial.day ? save.daily.tick : undefined) : save.times[trial.key];
  let comparison = '';
  if (tick !== null) {
    if (previous === undefined) comparison = daily ? 'First time today' : 'First personal best';
    else if (tick === previous) comparison = 'Matched your best';
    else comparison = `${tick < previous ? 'New best · Faster by' : 'Behind your best by'} ${formatTime(Math.abs(tick - previous))}`;
  }
  const detail = tick === null ? 'Did not finish · Time expired' : `Finish ${formatTime(tick)} · ${comparison}`;
  const times = [best && `Best ${formatTime(best)}`, developed && `Developer ${formatTime(developed.tick)}`].filter(Boolean).join(' · ');
  panel('result',daily ? `Daily · ${race.track.name}` : race.track.name,detail,entries,[],rewardSummary(0,stars,times));
}

function raceFinished() {
  if (raceKind === 'benchmark') { menu(); return; }
  if (raceKind === 'trial' || raceKind === 'daily') { trialResult(); return; }
  const order = standings(race);
  const position = order.indexOf(race.player);
  const finish = race.player.finish;
  const coins = finish === null ? 0 : FINISH_COINS[position];
  let stars = [];
  if (finish !== null) {
    save.coins += coins;
    stars = earnedStars(race.track.id,[position === 0,race.player.purples >= 5,false]);
  }
  const placing = finish === null ? 'Did not finish · Time expired'
    : `Place ${position + 1} of ${order.length} · ${formatTime(finish)}`;
  if (raceKind === 'practice') {
    persist();
    panel('result', race.track.name, placing,
      [['Race again', practice], ['Menu', menu], ['Garage', () => showGarage()]],
      order.map(kart => ({ id: kart.id, value: kart.finish === null ? '—' : formatTime(kart.finish) })),
      rewardSummary(coins,stars,garageGoal()));
    return;
  }
  const cup = save.cup;
  cup.results.push(order.map(kart => kart.id));
  if (introFlags) save.tutorial = true;
  const last = cup.results.length === 4;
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
  const next = last ? 'All four results saved.' : `Next · ${TRACK_NAMES[CUPS[cup.cupIndex].tracks[cup.results.length]]}`;
  panel('result', race.track.name, `Race ${cup.results.length} of 4 · ${placing}`,
    [[last ? 'Podium' : 'Next race', last ? completedCup : playNext], ['Menu', menu]],
    order.map((kart, index) => ({ id: kart.id, value: `+${CUP_POINTS[index]} pts` })),
    rewardSummary(coins,stars,`Cup standing ${rank + 1} of 6 · ${points} pts · ${next}`));
  sound.cue({ type: 'podium' });
}

function pause() {
  if (mode !== 'race' || perf) return;
  panel('pause', 'Paused', race.track.name, [['Resume', resume], ['Menu', () => { readSettings(); persist(); menu(); }]]);
}

function resume() {
  readSettings();
  const cup = CUPS.findIndex(entry => entry.tracks.includes(race.track.id));
  const selected = raceKind === 'cup' ? save.cup?.raceClass : raceKind === 'trial' || raceKind === 'daily'
    ? trial.classId : raceClass;
  if (!applicable(raceKind, {cup,track:race.track.id,classId:selected,racer:race.player.model,day:trial?.day})) {
    menu(); showLock(); return;
  }
  persist();
  sound.prepare();
  view.setQuality(settings.quality === 'low');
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
      stepRace(race, perf ? botInput(race.track, race.player, race.tick) : currentInput());
      raceEvents(race.events);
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
  view.render(race, previous, blend, mode === 'pause' ? 0 : delta, 'chase', settings.motion, mode === 'menu');
  if (mode === 'race') samplePerformance(timestamp, ms);
}

function pointerEnd(event, released) {
  const pointer = controls.anchor;
  if (pointer?.id === event.pointerId) {
    if (released && pointer.movement < 10 && performance.now() - pointer.started < 260) controls.fire = true;
    controls.anchor = null;
  }
  controls.pedals.delete(event.pointerId);
}

canvas.addEventListener('pointerdown', event => {
  if (mode !== 'race' || settings.control !== 'slide' || controls.anchor || perf) return;
  keyboardActive = false;
  canvas.setPointerCapture(event.pointerId);
  controls.anchor = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, movement: 0, started: performance.now() };
});
canvas.addEventListener('pointermove', event => {
  const pointer = controls.anchor;
  if (pointer?.id !== event.pointerId) return;
  pointer.dx = event.clientX - pointer.x;
  pointer.movement = Math.max(pointer.movement, Math.hypot(pointer.dx, event.clientY - pointer.y));
});
canvas.addEventListener('pointerup', event => pointerEnd(event, true));
for (const name of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(name, event => pointerEnd(event, false));
for (const button of document.querySelectorAll('[data-steer]')) {
  button.addEventListener('pointerdown', event => {
    keyboardActive = false;
    button.setPointerCapture(event.pointerId);
    controls.pedals.set(event.pointerId, Number(button.dataset.steer));
  });
  for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) {
    button.addEventListener(name, event => pointerEnd(event, false));
  }
}
window.addEventListener('keydown', event => {
  if (event.code === 'Escape') pause();
  if (mode !== 'race' || !keyboard.has(event.code)) return;
  event.preventDefault();
  keyboardActive = true;
  controls.keys.add(event.code);
  if (event.code === 'KeyF' && !event.repeat) controls.fire = true;
});
window.addEventListener('keyup', event => controls.keys.delete(event.code));
window.addEventListener('blur', clearInput);
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.snackKartsVisibility = visible => { if (!visible) pause(); };
for (const control of document.querySelectorAll('#setup input, #setup select')) {
  if (['practice-track','cup','race-class'].includes(control.id)) continue;
  control.addEventListener('change', () => {
    readSettings();
    guide();
    persist();
  });
}
$('pause').addEventListener('click', pause);
$('fire').addEventListener('pointerdown', () => { keyboardActive = false; });
$('fire').addEventListener('click', () => { controls.fire = true; });
for (const [index, id] of ['primary', 'secondary', 'tertiary'].entries()) {
  $(id).addEventListener('click', () => action[index]?.());
}

$('cup').addEventListener('change',() => {
  cupIndex = Number($('cup').value);
  raceClass = '100';
  persist();
  menu();
});
$('race-class').addEventListener('change',() => { raceClass = $('race-class').value; menu(); });
$('trial').addEventListener('click',() => timeTrial());
$('daily').addEventListener('click',() => timeTrial(true));
$('garage-open').addEventListener('click',() => showGarage());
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
  if (!paid && mode === 'race' && (race.player.model > 1 || (raceKind !== 'daily' &&
      !CUPS[0].tracks.includes(race.track.id)) || race.cc > 100 || race.track.mirror)) menu();
  else if (mode === 'menu') menu();
  else if (mode === 'garage') showGarage();
  else if (mode === 'records') showRecords();
};

let nativeHydrated;
window.snackKartsInitialize = ({ save: nativeSave, fullGame, buildInfo }) => {
  globalThis.snackKartsNativeSave = nativeSave;
  const { version, build } = buildInfo ?? {};
  if (version && build) setText('build-version', `v${version} (${build})`);
  paid = native && fullGame === true;
  nativeHydrated?.();
};

async function boot() {
  $('home-art').src = assetURL('assets/art/home-hero.webp');
  if (native) setText('build-version', '');
  if (native && window.ReactNativeWebView) {
    await new Promise(resolve => {
      const fallback = setTimeout(resolve,3000);
      nativeHydrated = () => { clearTimeout(fallback); nativeHydrated = null; resolve(); };
      bridge({type:'hydrate'});
    });
    save = loadSave();
    Object.assign(settings,savedSettings());
    cupIndex = Number.isInteger(save.settings.cupIndex) ? clamp(save.settings.cupIndex,0,2) : 0;
  }
  for (const [id, field] of Object.entries(labels)) $(id).checked = settings[field];
  syncSelectors();
  $('controls').value = settings.control;
  $('graphics').value = settings.quality;
  $('host').src = assetURL('assets/icons/mabel-crumb.webp');
  guide();
  readSettings();
  try {
    const ids = (native ? CUPS : CUPS.slice(0,1)).flatMap(cup => cup.tracks);
    const data = await Promise.all(ids.map(id => loadAsset(`data/tracks/${id}.json`, 'json')));
    tracks = new Map(data.flatMap(track => [[`${track.id}:normal`,makeTrack(track)], [`${track.id}:mirror`,makeTrack(track,true)]]));
    await Promise.all(ids.map(async id => {
      try {
        const benchmarks = await loadAsset(`data/ghosts/${id}.json`,'json');
        for (const [classId,ghost] of Object.entries(benchmarks)) {
          if (ghost.revision === 2) developers.set(`${id}:${classId}`,ghost);
        }
      } catch {}
    }));
    const setupTrack = trackFor(params.get('track'),'100') ?? trackFor(ids[0],'100');
    view = await createView(canvas, setupTrack, settings.quality === 'low');
    race = makeRace(setupTrack, { racer: paid ? settings.racer : Math.min(settings.racer,1) });
    view.reset(race, 'chase');
    takeSnapshot();
    requestAnimationFrame(frame);
    menu();
    if (perf) startRace(setupTrack, 'benchmark');
    bridge({ type: 'ready' });
  } catch (error) {
    setText('loading', `The cup could not open. ${error.message}`);
    bridge({ type: 'error', message: error.message });
    throw error;
  }
}

void boot();
