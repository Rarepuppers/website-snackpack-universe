/**
 * app.js -- input, loop, HUD, menus, modes, saving and the native bridge.
 *
 * Controls are two phases, never both at once:
 *   AIM  (ball in the launcher): drag anywhere to aim, let go to drop.
 *   SHOT (ball live):            left/right half = flipper, swipe up = nudge.
 * A gesture belongs to the phase it STARTED in, so a finger still holding a
 * flipper when the ball drains can never fire the next shot by accident.
 *
 * On the website everything is open. In the app,
 * window.PegPopHost exists: it carries the save, Full Game ownership, haptics,
 * the privacy link, the purchase sheet and clip sharing.
 */

import { collection, equipped, finishes, seal, shots } from './honours.js';
import { award, cards, reaction } from './cards.js';
import { accessFor, bosses as BOSSES } from './access.js';
import { createWorld, advance, drainEvents, tracePath, guidePasses, nudge, popLit, LAUNCH, BALLS, FLIPPERS } from './engine.js';
import { createRun, takeShot, applyEvents, beginRush, useNudge, HOSTS, COMBO_BONUS } from './rules.js';
import { routePlate, recordEncore } from './encore.js';
import { STAGES, WORLDS, encoreFor, stageById, worldStages, PRACTICE, dailyStage, dayKey, endlessOrder } from './stages.js';
import { createRenderer } from './render3d.js';
import { createAudio, haptic, setHaptics } from './audio.js';
import { preloadArt, manifest, assetURL } from './art.js';

const qs = new URLSearchParams(location.search);
const SPEED = Math.max(1, Math.min(8, Number(qs.get('speed')) || 1)); // QA only: run the sim faster
const $ = (id) => document.getElementById(id);
const host = window.PegPopHost || null;
const canvas = $('view');

// ---------------------------------------------------------------------------
// Save (v1). The app keeps it natively; the web keeps it in localStorage.
// ---------------------------------------------------------------------------

const SAVE_KEY = 'pp_save_v1';
function freshSave() {
  return {
    v: 1, stages: {}, daily: {}, streak: { last: null, count: 0 }, endlessBest: 0,
    kit: { host: null, ball: 'marble' },
    settings: { muted: false, music: true, haptics: true, assist: false, quality: 'high' },
    shots: 0, seen: {},
  };
}
function loadSave() {
  try {
    const raw = host ? host.save : localStorage.getItem(SAVE_KEY);
    const d = JSON.parse(raw);
    if (d?.v === 1) {
      const base = freshSave();
      return { ...base, ...d, kit: { ...base.kit, ...d.kit }, settings: { ...base.settings, ...d.settings }, streak: { ...base.streak, ...d.streak } };
    }
  } catch { /* fall through */ }
  const s = freshSave();
  // Phase 0 lab players keep their Bakery stars (stages 1-5 kept their ids).
  try {
    const old = JSON.parse(localStorage.getItem('pp_progress_v1') || 'null');
    if (old) for (const id of ['bh-01', 'bh-02', 'bh-03', 'bh-04', 'bh-05']) if (old[id]) s.stages[id] = old[id];
  } catch { /* ignore */ }
  return s;
}
const save = loadSave();
if (!equipped(save)) delete save.kit.finish;
let saveTimer = 0;
function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = 0;
  const json = JSON.stringify(save);
  if (host?.review) return;
  if (host) host.send('save', json);
  else try { localStorage.setItem(SAVE_KEY, json); } catch { /* private mode */ }
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 120);
}
addEventListener('pagehide', flushSave);

const quality = qs.get('q') || save.settings.quality;
const R = createRenderer(canvas, { quality });
const audio = createAudio(save.settings);
document.addEventListener('click', () => audio.unlock(), { once: true, capture: true });
setHaptics(save.settings.haptics);

// ---------------------------------------------------------------------------
// Access and unlocks
// ---------------------------------------------------------------------------

let fullGame = !host || host.fullGame === true;
// The native host starts an isolated review WebView after code verification.
const ALL = host ? host.review === true : qs.has('all');
const starsOf = (id) => save.stages[id]?.stars || 0;
const access = () => accessFor(save, fullGame, ALL);
const worldById = (id) => WORLDS.find((w) => w.id === id);
const stageOpen = st => access().board(st).open;
const hostOpen = id => access().host(id).open;
const ballOpen = id => access().ball(id).open;
const kitBall = () => (ballOpen(save.kit.ball) ? save.kit.ball : 'marble');
const kitHost = (stage) => (save.kit.host && hostOpen(save.kit.host) ? save.kit.host : stage.host);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const S = {
  screen: 'home',
  mode: 'campaign',    // campaign | encore | daily | endless | practice
  stage: STAGES[0],
  world: null,
  run: null,
  endless: null,       // { order, i, boards }
  aim: 0,
  guide: null,
  guideDirty: true,
  keys: { left: false, right: false },
  pointers: new Map(), // id -> { kind: 'aim'|'flip', side, x0, y0, t0, nudged }
  timeScale: 1,
  hitStop: 0,
  slowmo: null,
  frames: [],
  viewWorld: 'bakery',
};

function input() {
  const flip = { left: S.keys.left, right: S.keys.right };
  for (const p of S.pointers.values()) if (p.kind === 'flip' && !p.nudged) flip[p.side] = true;
  return flip;
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

const OVERLAYS = ['home', 'world', 'challenges', 'kit', 'settings', 'paused', 'result', 'locked'];
// Keep navigation state in this session only. Rebuilt lists get new DOM nodes.
const places = new Map();
const menus = ['home','kit','settings','world','challenges'];
function menuKey(id) {
  if (id === 'challenges') return 'book-' + bookWorld;
  if (id === 'world') return 'map-' + S.viewWorld;
  return id;
}
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  const menu = button?.closest('.overlay');
  if (!menu || button.classList.contains('back') || !menus.includes(menu.id)) return;
  const key = button.dataset.place || button.id;
  if (key) places.set(menuKey(menu.id), { key, top: menu.firstElementChild.scrollTop });
}, true);

function restorePlace(id) {
  const place = places.get(menuKey(id));
  const card = $(id).firstElementChild;
  card.scrollTop = place?.top ?? 0;
  if (!place) return;
  const buttons = [...card.querySelectorAll('button:enabled:not(.back)')].filter(b => b.getClientRects().length);
  const match = buttons.find(b => (b.dataset.place || b.id) === place.key);
  const target = match || buttons[0];
  target?.focus({preventScroll:true});
  if (!match) target?.scrollIntoView({block:'nearest'});
}

function show(id) {
  if (id !== 'result') $('result').classList.remove('celebrate');
  if ($('guide').open) $('guide').close();
  audio.pause(id === 'paused');
  if (id === 'home' || id === 'world') audio.playMusic('menu');
  for (const o of OVERLAYS) $(o).hidden = o !== id;
  if (menus.includes(id)) restorePlace(id);
  $('hud').hidden = !(id === null || id === 'paused');
  if (id !== null) $('touch-hint').hidden = true;
  host?.send('update-menu', id === 'home' ? 'home' : id === 'settings' ? 'settings' : 'away');
}

const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
let ui = {};
manifest.then((m) => {
  ui = m.ui || {};
  for (const el of document.querySelectorAll('[data-face]')) {
    const image = uiArt(el.dataset.face);
    if (image) el.style.backgroundImage = image;
    else el.hidden = true;
  }
  renderHome();
});
const uiArt = (key) => (ui[key] ? `url("${assetURL(ui[key])}")` : '');

function renderHome() {
  const finish = equipped(save);
  const cabinet = $('home').firstElementChild;
  cabinet.dataset.finish = finish;
  const brand = cabinet.querySelector('.marquee .kicker');
  brand.innerHTML = finish ? seal(finish) + finishes[finish] : 'SnackPack Studios';
  const gates = access();
  const total = gates.total;
  const next = gates.next();
  $('continue-text').textContent = (starsOf(next.id) ? 'Replay' : total ? 'Continue' : 'Play') + ' · ' + next.name;
  const milestone = [[12,'Gumball'],[24,'Farmer Dot'],[36,'Acorn'],[54,'Night Owl Nora'],[66,'Jawbreaker'],[84,'Yolanda Frost'],[126,'Golden Marble']].find(([n]) => n > total);
  $('reward').textContent = milestone ? milestone[1] + ' · ' + (milestone[0] - total) + ' ★ to go' + (milestone[0] > 36 && gates.endless.purchase ? ' · Full Game' : '') : 'All stars earned';
  $('home-stars').textContent = `${total} of ${STAGES.length * 3} stars`;
  $('go-cards').hidden = !starsOf('bh-01') && !ALL;
  $('stamp-count').textContent = cards.filter(c => save.stamps?.[c.id]).length + '/' + cards.length + ' stamps';
  const box = $('worlds');
  box.innerHTML = '';
  for (const w of WORLDS) {
    const st = worldStages(w.id);
    const got = st.reduce((n, s) => n + starsOf(s.id), 0);
    const gate = gates.world(w);
    const open = gate.open;
    const b = document.createElement('button');
    b.dataset.place = w.id;
    b.className = `world-card w-${w.id}${open ? '' : ' locked'}`;
    const art = uiArt(`world_${w.id}`);
    if (art) b.style.backgroundImage = art;
    b.classList.toggle('paid', gate.purchase);
    const lockNote = open ? got + '/' + st.length * 3 + ' ★' : gate.label;
    b.innerHTML = '<b>' + w.name + '</b><small>' + w.place + '</small><span class="prog">' + lockNote + '</span>';
    if (open && st.some(s => s.boss && starsOf(s.id))) b.classList.add('won');
    b.addEventListener('click', () => {
      audio.unlock();
      const current = access().world(w);
      if (!current.open) return requirements(w.name, current, w.bonus);
      openWorld(w.id);
    });
    box.append(b);
  }
  const key = dayKey();
  const best = save.daily[key];
  $('daily-sub').textContent = best != null ? `Today’s best ${best.toLocaleString()} · ${save.streak.count}-day streak` : 'A new board every day';
  const endlessOpen = gates.endless.open;
  $('go-endless').classList.toggle('locked', !endlessOpen);
  $('go-endless').classList.toggle('paid', !endlessOpen);
  $('endless-sub').textContent = endlessOpen ? (save.endlessBest ? `Best ${save.endlessBest.toLocaleString()}` : 'Clear boards for a high score') : 'Full Game';
  $('go-full').hidden = !host || fullGame || ALL;
  if ($('web-foot')) $('web-foot').hidden = !!host; // the app build removes it
}

function requirements(name, gate, cellar = false) {
  $('require-title').textContent = name;
  $('require-label').textContent = gate.purchase ? 'Full Game' : 'Play to unlock';
  $('require-list').replaceChildren();
  const rows = cellar ? BOSSES.map(id => (starsOf(id) ? '✓ ' : '○ ') + stageById(id).name) : [];
  if (!cellar && gate.goal) rows.push(gate.goal);
  if (gate.purchase) rows.unshift('Unlock Full Game once');
  for (const text of rows) {
    const li = document.createElement('li');
    li.textContent = text;
    $('require-list').append(li);
  }
  $('offer-copy').hidden = !gate.purchase;
  $('locked-open').hidden = !gate.purchase;
  const target = gate.target;
  $('locked-play').hidden = !target || !access().world(worldById(target.world)).open;
  $('locked-play').textContent = target ? 'Go to ' + worldById(target.world).name : '';
  $('locked-play').onclick = () => {
    if (target && access().world(worldById(target.world)).open) {
      if (S.screen === 'challenges' && cardsParent === 'result') clearStageFeedback();
      openWorld(target.world, S.screen === 'challenges');
    }
  };
  show('locked');
}
function closeRequirements() {
  show(S.screen);
}
$('continue').onclick = () => startStage(access().next(), 'campaign');

let cardsParent = 'home';
let bookWorld = 'bakery';
function openCards(parent) {
  cardsParent = parent;
  if (parent === 'result') bookWorld = S.stage.world;
  S.screen = 'challenges';
  renderBook();
  show('challenges');
}

function renderPrizes() {
  const box = $('prizes');
  box.replaceChildren();
  for (const prize of collection(save)) {
    const { id, missing, total, earned } = prize;
    if (id !== bookWorld && id !== 'grand') continue;
    const chosen = equipped(save) === id;
    const b = document.createElement('button');
    b.dataset.finish = id;
    b.dataset.place = 'finish-' + id;
    b.setAttribute('aria-pressed', String(chosen));
    const task = id === 'grand' ? (total - missing.length) + '/12 stamps · Find next'
      : 'Stamp ' + missing.map(c => c.title).join(' · ');
    b.innerHTML = seal(id) + '<span><strong>' + finishes[id] + '</strong><small>' +
      (earned ? (chosen ? 'On cabinet · Reset' : 'Equip on Home') : task) + '</small></span>';
    b.onclick = () => {
      if (!earned) {
        bookWorld = stageById(missing[0].id).world;
        renderBook();
        const target = $('card-list').querySelector('[data-place="' + missing[0].id + '"]');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center' });
        return;
      }
      if (chosen) delete save.kit.finish;
      else save.kit.finish = id;
      persist();
      renderPrizes();
      box.querySelector('[data-finish="' + id + '"]').focus({ preventScroll: true });
    };
    box.append(b);
  }
}

function renderBook() {
  renderPrizes();
  const gates = access();
  const pages = $('card-worlds');
  const list = $('card-list');
  pages.replaceChildren();
  list.replaceChildren();
  for (const world of WORLDS) {
    const group = cards.filter(card => stageById(card.id).world === world.id);
    const earned = group.filter(card => save.stamps?.[card.id]).length;
    const button = document.createElement('button');
    button.classList.toggle('paid', gates.world(world).purchase);
    button.setAttribute('aria-pressed', String(bookWorld === world.id));
    button.dataset.world = world.id;
    button.innerHTML = '<span>' + world.name + '</span><b>' + earned + '/' + group.length + '</b>';
    button.onclick = () => {
      bookWorld = world.id;
      renderBook();
      pages.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    };
    pages.append(button);
  }
  for (const card of cards) {
    const stage = stageById(card.id);
    if (stage.world !== bookWorld) continue;
    const gate = gates.board(stage);
    const button = document.createElement('button');
    button.dataset.place = stage.id;
    const done = save.stamps?.[card.id];
    const action = !gate.open ? gate.label : !starsOf(card.id) ? 'Clear ' + stage.name + ' first'
      : done ? 'Replay' : 'Play challenge';
    button.classList.toggle('stamped', !!done);
    button.classList.toggle('paid', gate.purchase);
    button.classList.toggle('waiting', !gate.open || !starsOf(card.id));
    button.innerHTML = '<strong>' + card.title + '</strong><span>' + card.text + '</span><b>' +
      (done ? '★ Stamped · ' : '') + action + '</b>';
    button.onclick = () => {
      const status = access().board(stage);
      if (!status.open) return requirements(stage.name, status, stage.world === 'cellar' && access().missing.length > 0);
      startStage(stage, 'campaign', { fromBook: true });
    };
    list.append(button);
  }
}
$('go-cards').onclick = () => openCards('home');
$('result-cards').onclick = () => openCards('result');
$('cards-back').onclick = () => {
  if (cardsParent === 'result') { S.screen = 'result'; show('result'); }
  else goHome();
};

function playEncore(world) {
  const board = encoreFor(world);
  if (!stageOpen(board)) return;
  audio.unlock();
  places.set('map-' + world, { key: board.id, top: 0 });
  startStage(board, 'encore');
}

let mapFromBook = false;
function openWorld(id, fromBook = false) {
  mapFromBook = fromBook;
  S.viewWorld = id;
  const w = worldById(id);
  $('world-kicker').textContent = w.bonus ? 'Bonus world' : `World ${WORLDS.indexOf(w) + 1}`;
  $('world-title').textContent = w.name;
  const h = HOSTS[w.host];
  const next = worldStages(id).find(st => !starsOf(st.id) && stageOpen(st));
  $('world-sub').textContent = w.place + ' · ' + h.powerName + (next ? ' · Next up, ' + next.name : '');
  const board = encoreFor(id);
  const ticket = $('encore');
  ticket.hidden = !stageOpen(board);
  if (!ticket.hidden) {
    const record = save.encores?.[board.id];
    const status = record?.cleared ? ' · Cleared ✓' : '';
    const best = record ? 'Best ' + record.best.toLocaleString() : 'Play for a personal best';
    const tip = save.settings.tips === false ? '' : '<em>Bix · ' + board.hint + '</em>';
    ticket.dataset.place = board.id;
    ticket.dataset.finish = id;
    ticket.innerHTML = routePlate(id) + '<span><small>ENCORE' + status + '</small><strong>' +
      board.name + '</strong><small>' + best + '</small>' + tip + '</span>';
    ticket.onclick = () => playEncore(id);
  }
  const ol = $('stages');
  ol.innerHTML = '';
  for (const st of worldStages(id)) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.dataset.place = st.id;
    b.className = st.boss ? 'boss' : '';
    if (next === st) b.classList.add('next-up');
    const gate = access().board(st);
    b.disabled = !gate.open;
    if (b.disabled) b.setAttribute('aria-label', `${st.name}. Clear stage ${st.n - 1} first.`);
    b.innerHTML = `<b>${st.n}</b><small>${st.name}</small><span class="st">${b.disabled ? `Clear ${st.n - 1}` : starText(starsOf(st.id))}</span>`;
    b.addEventListener('click', () => {
      audio.unlock();
      if (stageOpen(st)) startStage(st, 'campaign');
    });
    li.append(b);
    ol.append(li);
  }
  S.screen = 'world';
  show('world');
  // Menu backdrop shows this world's tray.
  const preview = worldStages(id)[0];
  S.world = createWorld(preview, 1);
  R.buildStage(S.world, preview);
}

function goHome() {
  S.screen = 'home';
  S.endless = null;
  renderHome();
  show('home');
}

function renderKit() {
  const hb = $('hosts');
  hb.innerHTML = '';
  const auto = document.createElement('button');
  auto.className = `pick${!save.kit.host ? ' on' : ''}`;
  auto.innerHTML = '<i class="face auto-face">✦</i><b>World host</b><small>Each world’s own host and power</small>';
  auto.addEventListener('click', () => { save.kit.host = null; persist(); renderKit(); });
  hb.append(auto);
  for (const h of Object.values(HOSTS)) {
    const open = hostOpen(h.id);
    const b = document.createElement('button');
    b.dataset.place = 'host-' + h.id;
    b.className = `pick host-${h.id}${save.kit.host === h.id ? ' on' : ''}${open ? '' : ' locked'}`;
    const art = uiArt(`host_${h.id}`);
    const gate = access().host(h.id);
    const need = gate.label;
    b.classList.toggle('paid', gate.purchase);
    b.innerHTML = `<i class="face"${art ? ` style='background-image:${art}'` : ''}></i><b>${h.name}</b><small>${open ? `${h.powerName}: ${h.blurb}` : need}</small>`;
    b.addEventListener('click', () => {
      const status = access().host(h.id);
      if (!status.open) return requirements(h.name, status);
      save.kit.host = h.id; persist(); renderKit(); });
    hb.append(b);
  }
  const bb = $('ballpicks');
  bb.innerHTML = '';
  for (const ball of Object.values(BALLS)) {
    const open = ballOpen(ball.id);
    const b = document.createElement('button');
    b.dataset.place = 'ball-' + ball.id;
    b.className = `pick ball-${ball.id}${kitBall() === ball.id ? ' on' : ''}${open ? '' : ' locked'}`;
    const gate = access().ball(ball.id);
    const need = gate.label;
    b.classList.toggle('paid', gate.purchase);
    b.innerHTML = `<i class="orb"></i><b>${ball.name}</b><small>${open ? ball.traits.join(' · ') : `Unlocks at ${need}`}</small>`;
    b.addEventListener('click', () => {
      const status = access().ball(ball.id);
      if (!status.open) return requirements(ball.name, status);
      save.kit.ball = ball.id; persist(); renderKit(); });
    bb.append(b);
  }
}

function renderSettings() {
  const t = (id, on, label) => {
    $(id).textContent = label + (on ? ' · On' : ' · Off');
    $(id).classList.toggle('on', on);
    $(id).setAttribute('aria-pressed', String(on));
  };
  t('set-sound', !save.settings.muted, 'Sound');
  t('set-music', save.settings.music, 'Music');
  t('set-haptics', save.settings.haptics, 'Haptics');
  t('set-tips', save.settings.tips !== false, 'Character tips');
  t('set-assist', save.settings.assist, 'Assist');
  $('set-quality').textContent = `Graphics: ${save.settings.quality === 'low' ? 'Battery saver' : 'Best'}`;
  $('set-full').hidden = !host;
  $('set-full').textContent = (fullGame ? 'Owned' : 'Full Game') + ' · Restore Purchases';
  $('set-privacy').hidden = !host;
  $('set-update').hidden = !host?.updates;
  $('version').textContent = document.documentElement.dataset.build || '';
}

$('go-kit').addEventListener('click', () => { renderKit(); S.screen = 'kit'; show('kit'); });
$('go-settings').addEventListener('click', () => { renderSettings(); S.screen = 'settings'; show('settings'); });
$('go-full').addEventListener('click', () => host?.send('full-game'));
$('world-back').onclick = () => mapFromBook ? openCards('home') : goHome();
for (const id of ['kit-back', 'settings-back']) $(id).addEventListener('click', goHome);
$('set-sound').addEventListener('click', () => { save.settings.muted = !save.settings.muted; audio.setMuted(save.settings.muted); persist(); renderSettings(); });
$('set-music').addEventListener('click', () => { save.settings.music = !save.settings.music; audio.setMusic(save.settings.music); persist(); renderSettings(); });
$('set-haptics').addEventListener('click', () => { save.settings.haptics = !save.settings.haptics; setHaptics(save.settings.haptics); persist(); renderSettings(); haptic('flip'); });
$('set-tips').onclick = () => {
  save.settings.tips = save.settings.tips === false;
  persist(); renderSettings();
};
$('set-assist').addEventListener('click', () => { save.settings.assist = !save.settings.assist; persist(); renderSettings(); });
$('set-quality').addEventListener('click', () => {
  save.settings.quality = save.settings.quality === 'low' ? 'high' : 'low';
  persist();
  renderSettings();
  hint('Graphics change applies the next time the game opens.', 2600);
});
$('set-full').addEventListener('click', () => host?.send('full-game'));
$('set-privacy').addEventListener('click', () => host?.send('privacy'));
$('set-update').addEventListener('click', () => host?.send('check-update'));
$('locked-open').addEventListener('click', () => { closeRequirements(); host?.send('full-game'); });
$('locked-back').addEventListener('click', closeRequirements);

$('go-daily').addEventListener('click', () => { audio.unlock(); startStage(dailyStage(dayKey()), 'daily'); });
$('go-practice').addEventListener('click', () => { audio.unlock(); startStage(PRACTICE, 'practice'); });
$('go-endless').addEventListener('click', () => {
  audio.unlock();
  if (!access().endless.open) return requirements('Endless Rush', access().endless);
  const seed = (Date.now() & 0xffffff) + 1;
  S.endless = { order: endlessOrder(seed), i: 0, boards: 0 };
  startStage(S.endless.order[0], 'endless', { balls: 10, score: 0 });
});

let pendingResult = null;
function resume() {
  S.screen = 'play';
  show(null);
  const deliver = pendingResult;
  pendingResult = null;
  deliver?.();
}
function pause() {
  if (S.screen !== 'play') return;
  S.screen = 'paused';
  S.pointers.clear();
  S.aimKey = 0;
  S.keys.left = S.keys.right = false;
  $('stamp-pause').hidden = !S.task;
  $('stamp-pause').textContent = S.task ? S.task.text + ' · ' + S.task.progress(S.run) : '';
  $('mirror').hidden = S.mode !== 'practice';
  $('mirror').textContent = S.stage.mirrored ? 'Original Practice' : 'Mirror Practice';
  show('paused');
}
const guide = $('guide');
for (const id of ['learn-home', 'learn-pause', 'set-guide']) {
  $(id).addEventListener('click', () => {
    $('guide-practice').hidden = S.screen !== 'home';
    guide.showModal();
    guide.scrollTop = 0;
  });
}
$('guide-back').addEventListener('click', () => guide.close());
$('guide-practice').addEventListener('click', () => {
  guide.close();
  $('go-practice').click();
});
$('mirror').onclick = () => {
  if (S.mode !== 'practice' || S.screen !== 'paused') return;
  const mirror = { ...PRACTICE, mirrored: true, name: 'Mirror Practice',
    pegs: PRACTICE.pegs.map(p => ({ ...p, x: 500 - p.x })) };
  startStage(S.stage.mirrored ? PRACTICE : mirror, 'practice');
};
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('restart').addEventListener('click', () => restart());
$('quit').addEventListener('click', () => leaveStage());
$('retry').addEventListener('click', () => restart());
$('to-menu').addEventListener('click', () => leaveStage());
$('next').addEventListener('click', () => {
  if (S.mode === 'endless' && S.endless) {
    const e = S.endless;
    e.i = (e.i + 1) % e.order.length;
    e.boards += 1;
    startStage(e.order[e.i], 'endless', { balls: S.run.balls + 3, score: S.run.score });
    return;
  }
  if (S.mode === 'campaign' && S.stage.boss) return playEncore(S.stage.world);
  const list = worldStages(S.stage.world);
  const nxt = list[S.stage.n];
  if (nxt && stageOpen(nxt)) startStage(nxt, 'campaign');
  else leaveStage();
});
$('share-clip').addEventListener('click', shareClip);

function restart() {
  if (S.mode === 'endless') { $('go-endless').click(); return; }
  startStage(S.mode === 'daily' ? dailyStage(dayKey()) : S.stage, S.mode, { fromBook: S.fromBook });
}
let trickTimer;
function clearTrick() {
  clearTimeout(trickTimer);
  $('trick').hidden = true;
  $('stage-name').hidden = false;
}
function clearStageFeedback() {
  clearTrick();
  audio.cancelAccent();
  pendingResult = null;
  clearTimeout(bannerTimer);
  $('banner').classList.remove('show');
  $('banner').replaceChildren();
  $('floaters').replaceChildren();
  S.hitStop = 0;
  discardClip();
}
function leaveStage() {
  clearStageFeedback();
  if (S.mode === 'campaign' || S.mode === 'encore') openWorld(S.stage.world);
  else goHome();
}

// ---------------------------------------------------------------------------
// Stage flow
// ---------------------------------------------------------------------------

let hintTimer = 0;
function hint(text, ms = 3200) {
  const el = $('hint');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('show'), ms);
}

let bannerTimer = 0;
function banner(html, ms = 1200) {
  const el = $('banner');
  el.innerHTML = html;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function startStage(stage, mode, options = {}) {
  window.dispatchEvent(new Event("peg-reset"));
  clearStageFeedback();
  S.mode = mode;
  if (mode === 'campaign') { save.lastBoard = stage.id; persist(); }
  S.stage = stage;
  const hostId = kitHost(stage);
  S.world = createWorld(stage, (Date.now() & 0xffff) + 1, { ball: kitBall(), assist: save.settings.assist });
  S.run = createRun(stage, { host: hostId, balls: options.balls, score: options.score });
  S.aim = 0;
  S.guideDirty = true;
  S.timeScale = 1;
  S.slowmo = null;
  S.pointers.clear();
  S.aimKey = 0;
  S.keys.left = S.keys.right = false;
  R.setBall(kitBall());
  R.buildStage(S.world, stage, { host: hostId });
  R.setZoom(0);
  S.screen = 'play';
  show(null);
  const label = mode === 'encore' ? stage.name : mode === 'daily' ? `Daily · ${stage.name}` : mode === 'endless' ? `Endless · board ${(S.endless?.boards || 0) + 1}` : mode === 'practice' ? 'Practice' : `${stage.n} · ${stage.name}`;
  $('stage-name').textContent = label;
  $('balls').classList.remove('earned');
  S.fromBook = mode === 'campaign' && !!options.fromBook;
  S.repeat = S.fromBook && !!save.stamps?.[stage.id];
  S.task = mode === 'campaign' && starsOf(stage.id) && (S.fromBook || !save.stamps?.[stage.id])
    && cards.find(c => c.id === stage.id);
  const practice = ['Try a shot through three pegs.', 'Try a clear without nudging.', 'Aim for the ×5 basket at the end.'];
  const tip = mode === 'practice' ? practice[Number(dayKey().replaceAll('-', '')) % practice.length]
    : mode === 'daily' && save.daily[stage.daily] ? 'Beat today’s best of ' + save.daily[stage.daily].toLocaleString()
    : mode === 'endless' ? stage.name + ' · ' + stage.hint : stage.hint;
  if (mode !== 'encore' || save.settings.tips !== false) hint(S.task ? S.task.text : tip, 4200);
  else $('hint').classList.remove('show');
  audio.playMusic(stage.world || 'bakery');
  updateHud(true);
}

function shoot() {
  if (!S.run || S.screen !== 'play') return;
  if (takeShot(S.run, S.world, S.aim)) {
    clearTrick();
    clearTimeout(hintTimer);
    $('hint').classList.remove('show');
    audio.fire();
    haptic('flip');
    save.shots += 1;
    window.dispatchEvent(new Event("peg-shot"));
  }
}

function doNudge(dx) {
  const w = S.world;
  if (!S.run || !w || S.screen !== 'play' || w.phase !== 'shot') return;
  if (!useNudge(S.run)) { hint('No nudges left for this ball', 1400); return; }
  if (S.task?.noNudge && S.run.log.nudges === 1) hint(S.repeat ? 'Nudge used. Your stamp is safe.' : 'Nudge used. Retry for the stamp or keep playing for stars.', 3000);
  nudge(w, dx * 0.7, -1);
  R.nudgeCam(dx, -1);
  audio.nudge();
  haptic('nudge');
}

function recordResult(run) {
  window.dispatchEvent(new Event("peg-end"));
  const won = run.outcome === 'won';
  if (S.mode === 'encore') return recordEncore(save, S.stage.id, run);
  if (S.mode === 'campaign' && won) {
    const prev = save.stages[S.stage.id] || { stars: 0, best: 0 };
    save.stages[S.stage.id] = { stars: Math.max(prev.stars, run.stars), best: Math.max(prev.best, run.score) };
    return prev;
  }
  if (S.mode === 'daily') {
    const key = S.stage.daily;
    const prev = save.daily[key] || 0;
    save.daily[key] = Math.max(prev, run.score);
    if (save.streak.last !== key) {
      // A session can span midnight. Count from the board's local calendar day.
      const y = new Date(key + 'T12:00:00'); y.setDate(y.getDate() - 1);
      save.streak.count = save.streak.last === dayKey(y) ? save.streak.count + 1 : 1;
      save.streak.last = key;
    }
    // Keep two weeks of daily scores.
    for (const k of Object.keys(save.daily).sort().slice(0, -14)) delete save.daily[k];
    return { best: prev };
  }
  if (S.mode === 'endless' && !won) {
    const prev = save.endlessBest;
    save.endlessBest = Math.max(prev, run.score);
    return { best: prev };
  }
  return { best: 0 };
}

function finishStage() {
  const run = S.run;
  const won = run.outcome === 'won';
  if(!host)window.SPAccount?.finish?.({score:run.score,wins:+won,losses:+!won});
  const rewards = () => S.mode !== 'campaign' || !won ? [] : [
    ...collection(save).filter(p => p.earned).map(p => ({ name: finishes[p.id] + ' (equip in Challenges)' })),
    ...Object.values(HOSTS).filter((h) => hostOpen(h.id)),
    ...Object.values(BALLS).filter((b) => ballOpen(b.id)),
  ].map((item) => item.name);
  const before = new Set(rewards());
  const stamp = award(save, S.mode, run);
  const prev = recordResult(run);
  const boss = won && S.mode === 'campaign' && S.stage.boss && !prev.stars;
  const special = boss || (won && run.rushValue === 5);
  const honour = boss ? 'First boss clear' : 'Perfect basket · ×5';
  if (special) R.celebrate();
  if (won) audio.finale(S.stage.world, special);
  const local = reaction(save, S.mode, run, prev, S.task);
  const earned = rewards().filter((name) => !before.has(name));
  persist();
  setTimeout(function deliverResult() {
    if (S.run !== run) return;
    if (S.screen === 'paused') { pendingResult = deliverResult; return; }
    if (S.screen !== 'play') return;
    S.screen = 'result';
    const w = worldById(S.stage.world);
    const speaker = HOSTS[run.host];
    const rosette = $('rosette');
    rosette.hidden = !special;
    rosette.dataset.finish = S.stage.world;
    rosette.innerHTML = special ? seal(S.stage.world) + honour : '';
    $('result').classList.toggle('celebrate', special);
    const reaction = $('result-host');
    const panel = $('result').firstElementChild;
    if (local?.retry) panel.querySelector('.btns').before(reaction);
    else panel.prepend(reaction);
    panel.scrollTop = 0;
    reaction.hidden = !speaker;
    if (speaker) {
      const art = uiArt('host_' + speaker.id);
      reaction.firstElementChild.hidden = !art;
      reaction.firstElementChild.style.backgroundImage = art;
      const lines = {
        mabel: ['Fresh from the oven!', 'One more batch?'],
        comb: ['Right on course!', 'Try a new heading.'],
        pete: ['That had some kick!', 'Give it another spin.'],
        dot: ['A fine harvest!', 'Let’s grow that streak.'],
        nora: ['Bright work!', 'I’ll keep the light on.'],
        yolanda: ['Perfectly chilled!', 'Take a breath. Try again.'],
      };
      reaction.lastElementChild.textContent = speaker.name + ' · ' + lines[speaker.id][won ? 0 : 1];
    }
    if (special && speaker) reaction.lastElementChild.textContent = speaker.name +
      (boss ? ' · That boss is toast!' : ' · Right in the middle!');
    if (local && (!special || local.retry)) {
      reaction.hidden = false;
      const art = uiArt(local.art);
      reaction.firstElementChild.hidden = !art;
      reaction.firstElementChild.style.backgroundImage = art;
      reaction.lastElementChild.textContent = local.name + ' · ' + local.text;
    }
    if (save.settings.tips === false) reaction.hidden = true;
    $('result-cards').hidden = S.mode !== 'campaign' || !starsOf(S.stage.id) || !cards.some(c => c.id === S.stage.id);
    const rules = $('star-rules');
    $('next').hidden = true;
    $('retry').hidden = false;
    $('to-menu').textContent = S.mode === 'campaign' || S.mode === 'encore' ? 'Stages' : 'Home';
    $('result-stars').innerHTML = '';
    rules.innerHTML = '';
    if (S.mode === 'endless') {
      $('result-kicker').textContent = `Endless Rush · board ${S.endless.boards + 1}`;
      $('result-title').textContent = won ? 'Board cleared!' : 'Out of balls';
      $('result-score').textContent = won ? `${run.score.toLocaleString()} points · +3 balls` : `${run.score.toLocaleString()} points${run.score > prev.best && prev.best ? ' · new best' : ''}`;
      $('next').hidden = !won;
      $('next').textContent = 'Next board';
      $('retry').hidden = won;
    } else if (S.mode === 'encore') {
      const record = save.encores[S.stage.id];
      $('result-kicker').textContent = 'Encore · ' + S.stage.name;
      $('result-title').textContent = won ? (prev.cleared ? 'Encore cleared!' : 'First clear!') : 'Out of balls';
      $('result-score').textContent = run.score.toLocaleString() + ' points';
      rules.innerHTML = '<li class="ok">' + (run.score > prev.best ? 'New best' : 'Best') +
        ' · ' + record.best.toLocaleString() + '</li><li>Gold pegs · ' + run.goldDone + '/' + run.goldTotal + '</li>';
    } else if (S.mode === 'daily') {
      $('result-kicker').textContent = `Daily Board · ${S.stage.daily}`;
      $('result-title').textContent = won ? 'Daily board cleared!' : 'Out of balls';
      $('result-score').textContent = `${run.score.toLocaleString()} points${run.score > prev.best ? ' · today’s best' : ''}`;
      rules.innerHTML = `<li class="ok">${save.streak.count}-day streak</li>`;
    } else if (S.mode === 'practice') {
      $('result-kicker').textContent = 'Practice';
      $('result-title').textContent = 'Board cleared!';
      $('result-score').textContent = `${run.score.toLocaleString()} points`;
    } else {
      $('result-kicker').textContent = `${w.name} · ${S.stage.n}`;
      $('result-title').textContent = won ? (S.stage.boss ? 'Boss beaten!' : 'Board cleared!') : 'Out of balls';
      $('result-stars').innerHTML = [0, 1, 2].map((i) => (i < run.stars ? '<b>★</b>' : '☆')).join('');
      $('result-score').textContent = `${run.score.toLocaleString()} points${won && run.score > prev.best && prev.best ? ' · new best' : ''}`;
      rules.innerHTML = [
        [`Gold pegs · ${run.goldDone}/${run.goldTotal}`, won],
        [`Score · ${run.score.toLocaleString()} / ${S.stage.target.toLocaleString()}`, won && run.score >= S.stage.target],
        [`Keep 2 balls · ${run.balls} left`, won && run.balls >= 2],
      ].map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${t}</li>`).join('');
      if (stamp) rules.innerHTML += '<li class="ok">Stamp earned · ' + stamp.title + '</li>';
      else if (S.repeat && S.task && won && S.task.pass(run)) {
        rules.innerHTML += '<li class="ok">Challenge repeated · ' + S.task.title + '</li>';
      } else if (S.task) {
        const label = S.repeat ? 'Stamp kept' : 'No stamp';
        const why = won ? S.task.miss(run) : 'Clear the board to finish the challenge.';
        rules.innerHTML += '<li class="stamp-miss">' + label + ' · ' + why + '</li>';
      } else if (won && !$('result-cards').hidden && !save.stamps?.[S.stage.id]) rules.innerHTML += '<li>Replay for a challenge stamp</li>';
      if (earned.length) rules.innerHTML += `<li class="ok">Unlocked · ${earned.join(', ')}</li>`;
      const nxt = worldStages(S.stage.world)[S.stage.n];
      const bonus = S.stage.boss && encoreFor(S.stage.world);
      $('next').hidden = !won || !(nxt || bonus);
      $('next').textContent = bonus ? 'Play Encore' : 'Next stage';
      if (boss) rules.innerHTML += '<li class="ok">Encore unlocked · ' + bonus.name + '</li>';
      if (won && S.stage.boss && S.stage.world !== 'cellar' && !ALL && access().world(worldById('cellar')).open && !save.seen.cellar) {
        save.seen.cellar = true;
        persist();
        rules.innerHTML += '<li class="ok">The Crumb Cellar is open!</li>';
      }
    }
    if (run.bestTrick && !local?.retry && !stamp && !S.task) {
      const [name, why] = shots[run.bestTrick];
      rules.innerHTML += '<li class="best-trick">' + name + ' · ' + why + '</li>';
    }
    $('share-clip').hidden = !clip.blob;
    show('result');
  }, won ? 900 : 700);
}

// ---------------------------------------------------------------------------
// Finale clip: the slow-motion last peg and the Snack Rush, for sharing.
// ---------------------------------------------------------------------------

const clip = { rec: null, blob: null, timer: 0 };
function discardClip() {
  stopClip();
  clip.rec = null;
  clip.blob = null;
}
function startClip() {
  if (!canvas.captureStream || !window.MediaRecorder || clip.rec) return;
  let stream;
  try {
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
    stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 5e6 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      if (clip.rec !== rec) return;
      clearTimeout(clip.timer);
      clip.blob = chunks.length ? new Blob(chunks, { type: rec.mimeType || 'video/webm' }) : null;
      clip.rec = null;
      if (S.screen === 'result') $('share-clip').hidden = !clip.blob;
    };
    rec.start(250);
    clip.rec = rec;
    clip.timer = setTimeout(stopClip, 9000);
  } catch { stream?.getTracks().forEach(track => track.stop()); clip.rec = null; }
}
function stopClip() {
  clearTimeout(clip.timer);
  if (clip.rec?.state === 'recording') clip.rec.stop();
}
async function shareClip() {
  if (!clip.blob) return;
  const ext = clip.blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `peg-pop-pinball-${S.stage.id}.${ext}`;
  if (host) {
    const data = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(clip.blob); });
    if (data.length < 24e6) host.send('clip', { name, data });
    else hint('That clip is too long to save.', 2200);
    return;
  }
  const file = new File([clip.blob], name, { type: clip.blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Peg Pop Pinball' }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(clip.blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------------------------------------------------------------------------
// Effects from rules
// ---------------------------------------------------------------------------

function floater(x, y, text, cls = '') {
  const p = R.boardToScreen(x, y, 0.3);
  const el = document.createElement('span');
  el.textContent = text;
  el.className = cls;
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  const layer = $('floaters');
  if (layer.childElementCount >= 6) layer.firstElementChild.remove();
  layer.append(el);
  setTimeout(() => el.remove(), 950);
}

const POWER_LINES = {
  split: 'Mabel splits the ball', magnet: 'Captain Comb pulls toward gold', iron: 'Pepper Pete’s ball rolls through',
  bale: 'Farmer Dot’s bale over the drain', guide: 'Nora lights the next 2 aims', frost: 'Yolanda lights the pegs around it',
};

function handleFx(fx) {
  const w = S.world;
  for (const f of fx) {
    switch (f.type) {
      case 'peg':
        R.flash(f.id, f.x, f.y);
        if (f.chain === COMBO_BONUS.hits) R.pulse('combo', f.x, f.y);
        audio.peg(f.chain, f.kind);
        haptic(f.kind === 'gold' ? 'gold' : 'peg');
        floater(f.x, f.y, `+${f.pts}`, f.kind === 'gold' ? 'gold' : '');
        break;
      case 'crack': audio.crack(); R.burst(f.x, f.y, 0xb86a3c, 8); floater(f.x, f.y, 'crack!'); break;
      case 'bumper':
        audio.bumper(); haptic('bumper'); R.kickBumper(f.id);
        if (S.run.shotHits >= 5) S.hitStop = 0.025;
        break;
      case 'bell': audio.bell(); haptic('bumper'); R.pulse('bell', f.x, f.y); floater(f.x, f.y, '+25'); break;
      case 'cart': audio.cart(); haptic('bumper'); R.pulse('cart', f.x, f.y); break;
      case 'tip': audio.tip(); R.pulse('tip', f.x, f.y); break;
      case 'warp': audio.warp(); haptic('peg'); R.pulse('warp', f.bx, f.by, f); break;
      case 'vent': audio.vent(); haptic('bumper'); R.pulse('vent', f.x, f.y); break;
      case 'honey': audio.honey(); R.pulse('honey', f.x, f.y); break;
      case 'bale': audio.bale(); haptic('bumper'); R.pulse('bale', f.x, f.y); floater(f.x, 840, 'saved!'); break;
      case 'power-on':
        if (f.power === 'frost') R.pulse('frost', f.x, f.y, f);
        else if (f.power === 'magnet' || f.power === 'iron') {
          const b = w.balls.find((q) => q.alive);
          if (b) R.pulse(f.power, b.x, b.y);
        }
        break;
      case 'flip': {
        audio.flip(); haptic('flip');
        const paddle = FLIPPERS[f.id];
        if (paddle) R.pulse('save', paddle.pivot.x, paddle.pivot.y);
        break;
      }
      case 'saves-out': if (!w.rush) hint('No saves left. Both flippers return next ball.', 2400); break;
      case 'pop':
        f.ids.forEach((id, i) => {
          const p = w.pegs[id];
          if (i >= 12 && i % 4) return;
          const delay = Math.min(i, 12) * 30 + Math.max(0, i - 12) * 7.5;
          setTimeout(() => {
            if (S.world !== w || S.screen === 'paused') return;
            R.burst(p.x, p.y, p.kind === 'gold' ? 0xf2b630 : p.kind === 'green' ? 0x7fcf8a : 0x5f9fd8, p.kind === 'gold' ? 12 : 6);
          }, delay);
          audio.pop(i, delay / 1000);
        });
        break;
      case 'mult':
        audio.mult(f.mult);
        $('mult').classList.add('bump');
        setTimeout(() => $('mult').classList.remove('bump'), 220);
        banner(`×${f.mult}<small>Score multiplier</small>`, 900);
        break;
      case 'one-left':
        if (!S.run.rushArmed) audio.pickup();
        break;
      case 'trick':
        $('stage-name').hidden = true;
        $('trick').hidden = false;
        $('trick').textContent = '✦ ' + shots[f.rank][0];
        trickTimer = setTimeout(clearTrick, 1550);
        if (f.rank === 2) audio.rescue();
        break;
      case 'combo': banner(`Crumb Combo!<small>+${f.pts}</small>`, 900); break;
      case 'power':
        audio.powerOf(f.power); haptic('power');
        R.burst(f.x, f.y, 0x7fcf8a, 16, 1.4);
        banner(`${f.name}!<small>${POWER_LINES[f.power] || ''}</small>`, 1000);
        if (f.power === 'guide') S.guideDirty = true;
        break;
      case 'free-ball': {
        if (fx.find((event) => event.type === 'free-ball') === f) audio.freeBall();
        const reserve = $('balls');
        const count = fx.filter((event) => event.type === 'free-ball').length;
        reserve.dataset.reward = count === 1 ? '+1 ball' : `+${count} balls`;
        reserve.classList.add('earned');
        reserve.onanimationend = () => reserve.classList.remove('earned');
        break;
      }
      case 'miss': hint('Missed every peg. Aim for the gold!'); break;
      case 'drain': audio.drain(); break;
      case 'last-gold':
        R.pulse('finish', f.x, f.y);
        audio.lastGold(); haptic('rush');
        S.slowmo = { t: 0, x: f.x, y: f.y };
        banner('Last gold peg!', 1300);
        startClip();
        break;
      case 'basket':
        audio.basket(f.value); haptic('basket'); R.burst(f.x, 860, 0xffd35a, 40, 1.8); R.shake(0.7);
        banner(`×${f.value}<small>Snack Rush basket</small>`, 1400);
        break;
      case 'finish':
        audio.restoreMusic();
        if (f.outcome === 'won') popLit(w, 'finale'); else audio.lose();
        clearTimeout(clip.timer);
        clip.timer = setTimeout(stopClip, f.outcome === 'won' ? 1400 : 0);
        finishStage();
        break;
      default: break;
    }
  }
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

const hudCache = {};
function updateHud(force) {
  const run = S.run;
  if (!run) return;
  const set = (k, v, fn) => { if (force || hudCache[k] !== v) { hudCache[k] = v; fn(v); } };
  set('stamp', S.task ? S.task.progress(run) : '', value => {
    $('stamp-live').hidden = !value;
    $('stamp-live').textContent = value ? (S.repeat ? 'Replay · ' : 'Stamp · ') + value : '';
  });
  set('power', `${run.host}/${run.guideShots}`, () => {
    const h = HOSTS[run.host];
    const left = run.guideShots ? ` · ${run.guideShots} shot${run.guideShots === 1 ? '' : 's'} left` : '';
    $('power-chip').textContent = `${h.name} · ${h.powerName}${left}`;
  });
  set('score', run.score, (v) => { $('score').textContent = v.toLocaleString(); });
  set('mult', run.mult, (v) => { $('mult').textContent = `×${v}`; });
  if (run.practice) set('balls', 'inf', () => { $('balls').innerHTML = '<span class="inf">∞ balls</span>'; });
  else {
    const total = Math.max(run.balls, (S.stage.balls || 0) + run.freeBallsEarned);
    set('balls', `${run.balls}/${total}`, () => {
      $('balls').innerHTML = Array.from({ length: total > 7 ? 1 : total }, (_, i) => `<i class="${i < run.balls ? '' : 'spent'}"></i>`).join('')
        + (total > 7 ? `<span class="inf">×${run.balls}</span>` : '');
    });
  }
  set('gold', `${run.goldDone}/${run.goldTotal}`, () => {
    $('gold').textContent = `${run.goldTotal - run.goldDone}`;
    $('gold-bar').style.width = `${(100 * run.goldDone) / run.goldTotal}%`;
  });
  set('flips', `${run.savesLeft}/${run.nudgesLeft}/${S.world.flippersDown}/${S.world.phase}`, () => {
    const live = S.world.phase === 'shot';
    const left = live ? (S.world.flippersDown ? 0 : run.savesLeft) : run.saves;
    $('flips').setAttribute('aria-label', left + ' shared saves, ' + run.nudgesLeft + ' nudges');
    $('flips').innerHTML = Array.from({ length: run.saves }, (_, i) => `<i class="${i >= left ? 'spent' : ''}"></i>`).join('')
      + `<span class="nudge">Nudge ${run.nudgesLeft}</span>`;
  });
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

function aimAt(cx, cy) {
  const p = R.screenToBoard(cx, cy);
  if (!p) return;
  const a = Math.atan2(p.x - LAUNCH.x, Math.max(1, p.y - LAUNCH.y));
  const clamped = Math.max(LAUNCH.minAngle, Math.min(LAUNCH.maxAngle, a));
  if (Math.abs(clamped - S.aim) > 0.002) { S.aim = clamped; S.guideDirty = true; }
}

canvas.addEventListener('pointerdown', (e) => {
  if (S.screen !== 'play') return;
  audio.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  const w = S.world;
  if (w.phase === 'aim' && !S.slowmo) {
    S.pointers.set(e.pointerId, { kind: 'aim', x0: e.clientX, y0: e.clientY, t0: performance.now() });
    aimAt(e.clientX, e.clientY);
  } else {
    const side = e.clientX < innerWidth / 2 ? 'left' : 'right';
    S.pointers.set(e.pointerId, { kind: 'flip', side, x0: e.clientX, y0: e.clientY, t0: performance.now(), nudged: false });
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = S.pointers.get(e.pointerId);
  if (!p) return;
  if (p.kind === 'aim') aimAt(e.clientX, e.clientY);
  else if (!p.nudged && p.y0 - e.clientY > 46 && performance.now() - p.t0 < 350) {
    p.nudged = true;
    doNudge(Math.max(-1, Math.min(1, (e.clientX - p.x0) / 60)));
  }
});

function endPointer(e) {
  const p = S.pointers.get(e.pointerId);
  if (!p) return;
  S.pointers.delete(e.pointerId);
  if (p.kind === 'aim' && e.type === 'pointerup' && S.world.phase === 'aim') shoot();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// Route every menu shortcut through the visible Back button. A guide can
// cover Pause or Settings, and the challenge book can belong to a result.
function menuBack() {
  if (guide.open) return $('guide-back');
  if (!$('locked').hidden) return $('locked-back');
  if (S.screen === 'challenges') return $('cards-back');
  if (['kit', 'settings', 'world'].includes(S.screen)) return $(S.screen + '-back');
  return null;
}

// Observe one deliberate inward drag. Leave vertical scrolling and board
// input alone. Only suppress the synthetic tap when Back actually fires.
let edge = null;
addEventListener('touchstart', e => {
  edge = null;
  const back = menuBack();
  if (!back || e.touches.length !== 1) return;
  const {clientX:x, clientY:y} = e.touches[0];
  if (x <= 36) edge = {x, y, back};
}, {passive:true});
addEventListener('touchmove', e => {
  if (!edge) return;
  const {clientX:x, clientY:y} = e.touches[0];
  if (x < edge.x - 10 || Math.abs(y - edge.y) > Math.max(12, (x - edge.x) * 0.6)) edge = null;
}, {passive:true});
addEventListener('touchcancel', () => { edge = null; });
addEventListener('touchend', e => {
  const start = edge;
  edge = null;
  if (!start || e.touches.length || menuBack() !== start.back) return;
  const dx = e.changedTouches[0].clientX - start.x;
  const dy = e.changedTouches[0].clientY - start.y;
  if (dx < 64 || dx < 2 * Math.abs(dy)) return;
  if (e.cancelable) e.preventDefault();
  start.back.click();
}, {passive:false});

const LEFT_KEYS = ['ArrowLeft', 'KeyZ', 'ShiftLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyM', 'ShiftRight', 'KeyL', 'Slash'];
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && menuBack()) {
    e.preventDefault();
    return menuBack().click();
  }
  if (guide.open || !$('locked').hidden) return;
  if (S.screen !== 'play') {
    if (e.code === 'Escape' && S.screen === 'paused') $('resume').click();
    return;
  }
  audio.unlock();
  const aimPhase = S.world.phase === 'aim';
  if (LEFT_KEYS.includes(e.code)) { if (aimPhase) S.aimKey = -1; else S.keys.left = true; e.preventDefault(); }
  if (RIGHT_KEYS.includes(e.code)) { if (aimPhase) S.aimKey = 1; else S.keys.right = true; e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'Enter') && aimPhase) { shoot(); e.preventDefault(); }
  if ((e.code === 'ArrowUp' || e.code === 'Space') && !aimPhase) { doNudge(0); e.preventDefault(); }
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', (e) => {
  if (LEFT_KEYS.includes(e.code)) { S.keys.left = false; if (S.aimKey === -1) S.aimKey = 0; }
  if (RIGHT_KEYS.includes(e.code)) { S.keys.right = false; if (S.aimKey === 1) S.aimKey = 0; }
});

// The game pauses itself when hidden (app backgrounded, tab switched).
let nativeActive = true;
function lifecycle(active) {
  nativeActive = active;
  const background = !nativeActive || document.hidden;
  if (background) { flushSave(); pause(); }
  audio.background(background);
}
document.addEventListener('visibilitychange', () => lifecycle(nativeActive));

// ---------------------------------------------------------------------------
// Native bridge (the app's bundle defines window.PegPopHost before this runs)
// ---------------------------------------------------------------------------

if (host) {
  host.lifecycle = lifecycle;
  host.setPrice = price => { $('offer-price').textContent = price || 'One-time purchase'; };
  host.showUpdates = () => { if (S.screen === 'settings') renderSettings(); };
  host.updateAccess = (owned) => {
    const was = fullGame;
    fullGame = owned === true;
    if (was === fullGame) return;
    if (fullGame) banner('Full Game unlocked!<small>Thank you</small>', 1800);
    if (!$('locked').hidden) closeRequirements();
    if (S.screen === 'home') renderHome();
    else if (S.screen === 'settings') renderSettings();
    else if (S.screen === 'kit') renderKit();
    else if (S.screen === 'challenges') {
      if (cardsParent === 'result' && !stageOpen(S.stage)) {
        clearStageFeedback();
        goHome();
      } else renderBook();
    }
    else if (S.screen === 'world') {
      if (access().world(worldById(S.viewWorld)).open) openWorld(S.viewWorld, mapFromBook);
      else goHome();
    }
    // A refund or revoked purchase: leave a paid stage politely.
    if (!fullGame && !ALL && ['play','paused','result'].includes(S.screen) &&
        (S.mode === 'endless' || ((S.mode === 'campaign' || S.mode === 'encore') && !stageOpen(S.stage)))) {
      clearStageFeedback();
      goHome();
    }
  };
  // Android back: close a sheet, pause play, or go up one screen.
  host.back = () => {
    const back = menuBack();
    if (back) return back.click();
    if (S.screen === 'play') pause();
    else if (S.screen === 'paused') resume();
    else if (S.screen === 'result') leaveStage();
    else host.send('exit');
  };
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------

function fitView() { R.fit(innerWidth, innerHeight); }
addEventListener('resize', fitView);
fitView();

let last = performance.now();
let fpsAcc = 0;
let fpsN = 0;
const showFps = qs.has('fps');
$('fps').hidden = !showFps;

function guideOptions() {
  const ball = BALLS[kitBall()];
  const lantern = S.run?.guideShots > 0;
  return {
    afterHits: 1 + (ball?.guideBonus || 0) + (save.settings.assist ? 1 : 0) + (lantern ? 4 : 0),
    maxTime: lantern ? 3.2 : save.settings.assist ? 2.2 : 1.6,
  };
}

function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, elapsed);
  last = now;
  S.frames.push(elapsed);
  if (S.frames.length > 600) S.frames.shift();
  if (showFps) {
    fpsAcc += elapsed; fpsN += 1;
    if (fpsAcc > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; }
  }

  const w = S.world;
  R.trackFrame(elapsed, S.screen === 'play' && !document.hidden && !clip.rec && !S.slowmo);
  if (w && S.screen === 'play') {
    if (S.aimKey && w.phase === 'aim') {
      S.aim = Math.max(LAUNCH.minAngle, Math.min(LAUNCH.maxAngle, S.aim + S.aimKey * dt * 0.9));
      S.guideDirty = true;
    }

    // The last gold peg: slow motion and a push-in, then the Snack Rush.
    if (S.slowmo) {
      S.slowmo.t += dt;
      const k = S.slowmo.t;
      S.timeScale = 0.16;
      R.zoomTo(S.slowmo.x, S.slowmo.y, Math.min(1, k * 2.2) * (k < 1.15 ? 1 : Math.max(0, 1 - (k - 1.15) * 3)));
      if (k > 1.15 && !S.run.rushStarted) {
        beginRush(S.run, w);
        audio.rush(); haptic('rush');
        const goal = S.task?.noNudge && !S.run.log.nudges ? 'Finish without nudging'
          : S.run.nudgesLeft ? 'Nudge into the ×5 basket' : 'Watch the baskets';
        banner('Snack Rush!<small>' + goal + '</small>', 1600);
      }
      if (k > 1.5) { S.slowmo = null; S.timeScale = 1; R.setZoom(0); }
    }

    const controls = input();
    if (S.hitStop > 0) S.hitStop -= dt;
    else advance(w, controls, dt * SPEED, S.timeScale);

    const fx = applyEvents(S.run, w, drainEvents(w));
    if (fx.length) handleFx(fx);
    updateHud();

    // Moving pegs shift the guide, so it re-traces every frame on those boards.
    if (w.phase === 'aim' && (S.guideDirty || S.stage.pegs.some((p) => p.move) || w.movers.length)) {
      S.guide = tracePath(w, S.aim, guideOptions());
      S.guideDirty = false;
    }
    if (w.phase !== 'aim') S.guideDirty = true;
    w.aim = S.aim;
    // Visual cues only. The canvas still owns each entire half, including nudges.
    const pads = S.screen === 'play' && w.phase === 'shot' && !w.flippersDown && !w.rush && !S.slowmo;
    const hideNudge = S.task?.noNudge || save.shots > 12 || !S.run.nudgesLeft;
    if ($('nudge-tip').hidden !== hideNudge) $('nudge-tip').hidden = hideNudge;
    if ($('touch-hint').hidden === pads) $('touch-hint').hidden = !pads;
    if (pads) {
      $('pad-left').classList.toggle('pressed', controls.left);
      $('pad-right').classList.toggle('pressed', controls.right);
    }
    R.render(w, dt, { aim: S.aim, guide: w.phase === 'aim' && !S.run.outcome ? S.guide : null });
  } else if (w) {
    // Menus and pause: the tray idles behind the card (moving parts keep moving).
    if (S.screen !== 'paused' && S.screen !== 'result') advance(w, { left: false, right: false }, dt, 1);
    R.render(w, S.screen === 'paused' ? 0 : dt, { aim: S.aim });
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Boot: art first (with a time limit), then the home screen.
// ---------------------------------------------------------------------------

(async () => {
  try { R.useArt(await preloadArt(5000)); } catch { /* placeholders */ }
  S.world = createWorld(STAGES[0], 1);
  R.buildStage(S.world, STAGES[0]);
  renderHome();
  // A late boot completion used to dismiss an already open book or game.
  $('home').removeAttribute('aria-busy');
  $('loading-table').hidden = true;
  if (qs.get('stage')) {
    const st = qs.get('stage') === 'practice' ? PRACTICE : qs.get('stage') === 'daily' ? dailyStage(dayKey()) : stageById(qs.get('stage'));
    if (st) startStage(st, st.practice ? 'practice' : st.daily ? 'daily' : 'campaign');
  } else show('home');
  requestAnimationFrame(frame);
  host?.send('ready');
})();

// Test and QA hooks (shots.mjs, Pixel fps reads).
window.__pp = {
  S, R, STAGES, startStage, shoot, save,
  aim(a) { S.aim = a; S.guideDirty = true; },
  hold(side, on) { S.keys[side] = on; },
  nudge: doNudge,
  frames: () => S.frames.slice(),
  // QA bot aim: the guide path that passes the most idle gold pegs.
  bestAim() {
    const w = S.world;
    let best = 0;
    let bestS = -1;
    for (let i = 0; i <= 30; i += 1) {
      const a = LAUNCH.minAngle + ((LAUNCH.maxAngle - LAUNCH.minAngle) * i) / 30;
      const { pts } = tracePath(w, a, { afterHits: 3, maxTime: 1.8 });
      let sc = Math.random() * 0.5;
      for (const p of w.pegs) if (p.state === 'idle' && guidePasses(w, p, pts)) sc += p.kind === 'gold' ? 10 : 1;
      if (sc > bestS) { bestS = sc; best = a; }
    }
    return best;
  },
  state: () => ({ screen: S.screen, mode: S.mode, stage: S.stage?.id, phase: S.world?.phase, rush: S.world?.rush, outcome: S.run?.outcome, score: S.run?.score, balls: S.run?.balls, gold: S.run ? S.run.goldTotal - S.run.goldDone : null }),
};
