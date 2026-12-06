import { itemName, loadCatalogue } from './catalogue.js';
import { levels } from './levels.js';
import { complete, drop, lift, preview, score, undo } from './engine.js';
import { hint } from './solver.js';
import { readSave, restoreBoard, saveBoard, writeSave } from './save.js';
import { PackingView } from './render3d.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const tray = byId('tray');
const feedback = byId('feedback');
const selectLevel = byId('level');
const ui = Object.fromEntries(['title','tip','goals','undo','turn','hint','peek','swivel','previous','next',
  'restart','remaining','cancel','sound','complete','rating','completion-message','continue'].map((id) => [id, byId(id)]));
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
  const view = new PackingView(canvas, manifest);
  let index = 0;
  let state;
  let selected = null;
  let rotation = 0;
  let cell = null;
  let proposalKey = '';
  let pointer = null;
  let multi = null;
  let muteClickUntil = 0;
  let storage;
  try { storage = window.localStorage; } catch { /* Storage may be disabled. */ }
  const save = readSave(storage, levels);
  const settings = save.settings;
  let music;
  let hinted = null;
  let finished = false;
  const touches = new Map();
  const players = new Map();
  const cueTurns = new Map();
  const gains = { pickup:.42, slide:.22, drop:.56, box_full:.48, lid_close:.48 };
  let lastSlide = -Infinity;
  let sliding;
  let chimeTimer;

  function play(name, cue = name) {
    if (!settings.sound) return;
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
      clearTimeout(chimeTimer);
      chimeTimer = setTimeout(() => {
        if (state === closingState && finished) play('box_full');
      }, 140);
    });
  }

  function tools() {
    ui.undo.disabled = !state.history.length;
    ui.turn.disabled = selected === null;
    ui.cancel.hidden = selected === null;
    ui.hint.disabled = finished;
    ui.peek.hidden = state.size[2] < 2;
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
      if (state.placements.has(id)) continue;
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
    tools();
  }

  function resetSelection() {
    selected = null;
    rotation = 0;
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

  function saveProgress(board = true, setting) {
    saveBoard(save,state);
    writeSave(storage,save,levels,{ board,setting });
    selectLevel.options[index].textContent = levelLabel(levels[index]);
  }

  function levelLabel(level) {
    const best = save.stars[level.id] ?? 0;
    return `${level.n}. ${level.title}${best ? ` · ${best}★` : ''}`;
  }

  function applySettings() {
    document.body.classList.toggle('left-handed',settings.leftHanded);
    document.body.classList.toggle('reduce-motion',settings.reducedMotion);
    document.body.classList.toggle('large-text',settings.largeText);
    ui.sound.setAttribute('aria-pressed',String(settings.sound));
    ui.sound.firstElementChild.src = `./assets/webp/ui/sound_${settings.sound ? 'on' : 'off'}.webp`;
  }

  function updateMusic() {
    if (!settings.music) { music?.pause(); return; }
    if (!music && manifest.audio?.music_world1) {
      music = new Audio(new URL(`./assets/${manifest.audio.music_world1}`,location.href));
      music.loop = true;
      music.volume = .22;
    }
    if (music?.paused) music.play().catch(() => {});
  }

  const groupText = (group) => group[0] === group[1] ? `matching ${itemName(group[0]).toLowerCase()} pieces` :
    `${itemName(group[0]).toLowerCase()} and ${itemName(group[1]).toLowerCase()}`;

  function showResult(focus = false) {
    const rating = score(state);
    finished = true;
    save.stars[state.level.id] = Math.max(save.stars[state.level.id] ?? 0,rating.stars);
    ui.rating.replaceChildren(...['packed','house','tidy'].map((key) => {
      const star = new Image(29,29);
      star.src = `./assets/webp/ui/star_${rating[key] ? 'on' : 'off'}.webp`;
      star.alt = '';
      return star;
    }));
    ui.rating.setAttribute('aria-label',`${rating.stars} of 3 stars`);
    ui['completion-message'].textContent = [
      'Box packed', rating.house ? 'house rule met' : 'house rule missed',
      rating.tidy ? 'tidy group met' : 'tidy group missed',
    ].join(' · ');
    ui.continue.textContent = index < levels.length-1 ? 'Next level' : 'Replay this box';
    ui.complete.hidden = false;
    if (focus) ui.continue.focus();
    tools();
  }

  function loadLevel(number, restart = false) {
    index = Math.max(0, Math.min(levels.length - 1, number));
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
    ui.previous.disabled = index === 0;
    ui.next.disabled = index === levels.length - 1;
    ui.title.textContent = state.level.title;
    ui.tip.textContent = state.level.line;
    ui.goals.textContent = `${state.level.house.text} Let ${groupText(state.level.group)} touch.`;
    view.setLevel(state);
    setPeek(false);
    view.sync(state);
    resetSelection();
    trayContents();
    if (complete(state)) {
      view.closeLid(0);
      showResult();
    }
    else message(state.placements.size ? 'Your box is right where you left it.' : 'Choose or drag a snack.');
    saveProgress(restart);
    const url = new URL(location.href);
    url.searchParams.set('level', String(index + 1));
    history.replaceState(null, '', url);
  }

  function choose(id) {
    if (!state.items[id] || state.placements.has(id) || finished) return;
    if (selected === id) return;
    selected = id;
    rotation = 0;
    cell = null;
    proposalKey = '';
    clearHint();
    view.showGhost(null);
    tools();
    message(`${itemName(state.items[id].prop)} selected. Choose a spot in the box.`);
    play(`${state.items[id].item.material}_pickup`, 'pickup');
  }

  function at(target, force = false) {
    cell = target;
    const key = `${selected}/${target}/${rotation}`;
    if (key === proposalKey && !force) return null;
    proposalKey = key;
    const result = selected === null || !target ? null : preview(state, selected, ...target, rotation);
    view.showGhost(result);
    if (result) {
      message(result.kind === 'fit' ? (result.y ? `Fits on layer ${result.y + 1}` : 'Fits') : result.reason, result.kind);
    } else if (selected !== null) {
      message(`${itemName(state.items[selected].prop)} selected. Choose a spot in the box.`);
    }
    return result;
  }

  function turn() {
    if (selected === null) return;
    rotation = (rotation + 1) % 4;
    at(cell, true);
  }

  function showHint() {
    if (finished) return;
    const result = hint(state);
    if (result.move) {
      const move = result.move;
      choose(move.id);
      hinted = move.id;
      rotation = move.rotation;
      at([move.x,move.z],true);
      tools();
      const snack = itemName(state.items[move.id].prop);
      message(`Try ${snack} on the dotted cells${move.y ? ' on the top layer' : ''}.`, 'fit');
      canvas.focus({ preventScroll: true });
    } else if (result.lift !== undefined) {
      resetSelection();
      view.showObstruction(result.lift);
      const snack = itemName(state.items[result.lift].prop);
      message(`Try lifting the outlined ${snack} to make room.`, 'rule');
    } else {
      message('That layout needs more searching. Try lifting a snack or undoing the last move.');
    }
  }

  function setPeek(on) {
    ui.peek.setAttribute('aria-pressed',String(on));
    view.peek(on);
  }

  function commit(target) {
    const proposal = at(target, true);
    if (proposal?.kind !== 'fit' || !drop(state, selected, ...target, rotation)) return;
    const { prop, item } = state.items[selected];
    endSlide();
    play(`${item.material}_drop`, 'drop');
    resetSelection();
    view.sync(state);
    trayContents();
    message(`${itemName(prop)} packed.`);
    if (settings.haptics) navigator.vibrate?.(12);
    if (complete(state)) {
      showResult(true);
      settleBox();
    }
    saveProgress();
  }

  function liftAt(x, y) {
    const id = view.itemAt(x, y);
    if (id === null) return;
    if (!lift(state, id)) {
      message('Lift the snacks above this one first.', 'rule');
      return;
    }
    resetSelection();
    trayContents();
    view.sync(state);
    play(`${state.items[id].item.material}_pickup`, 'pickup');
    message(`${itemName(state.items[id].prop)} returned to the tray.`);
    saveProgress();
  }

  function undoAction() {
    if (!undo(state)) return;
    endSlide();
    clearTimeout(chimeTimer);
    finished = false;
    ui.complete.hidden = true;
    resetSelection();
    view.sync(state);
    trayContents();
    message('Placement undone.');
    saveProgress();
  }

  function cancelSelection() {
    resetSelection();
    message('Choose or drag a snack.');
  }

  function swivel(direction = 1) {
    view.swivel(direction);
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
        at(null, true);
        return;
      }
    }
    if (!pointer) pointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
      item: source ? Number(source.dataset.item) : null, drag: false, board };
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
      at(null, true);
      return;
    }
    const [x,y] = [event.clientX,event.clientY];
    if (prior.drag) {
      muteClickUntil = performance.now() + 350;
      if (selected !== null) commit(view.cellAt(x,y));
    } else if (prior.board) {
      if (selected !== null) commit(view.cellAt(x,y));
      else liftAt(x,y);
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
  window.addEventListener('blur', () => {
    pointer = null;
    multi = null;
    touches.clear();
    setPeek(false);
    if (selected !== null) at(null,true);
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
  ui.peek.addEventListener('pointerdown', (event) => {
    ui.peek.setPointerCapture(event.pointerId);
    setPeek(true);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture','keyup','blur']) {
    ui.peek.addEventListener(event, () => setPeek(false));
  }
  ui.peek.addEventListener('keydown',(event) => {
    if (event.key===' ' || event.key==='Enter') setPeek(true);
  });
  ui.swivel.addEventListener('click', () => swivel());
  ui.cancel.addEventListener('click', cancelSelection);
  ui.previous.addEventListener('click', () => loadLevel(index-1));
  ui.next.addEventListener('click', () => loadLevel(index+1));
  ui.restart.addEventListener('click', () => loadLevel(index,true));
  ui.continue.addEventListener('click', () => index+1 < levels.length ? loadLevel(index+1) : loadLevel(index,true));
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
  document.addEventListener('click', updateMusic, { passive: true });
  levels.forEach((level, i) => selectLevel.add(new Option(levelLabel(level), String(i))));
  selectLevel.addEventListener('change', () => loadLevel(Number(selectLevel.value)));
  const requested = Number(new URL(location.href).searchParams.get('level'));
  const resume = levels.findIndex(({id}) => id===save.active);
  loadLevel(Number.isInteger(requested) && requested>0 && requested<=levels.length ? requested-1 : resume);
  document.documentElement.dataset.ready = 'true';
}

start().catch((error) => {
  message(`The packing table couldn’t load. ${error.message}`, 'blocked');
  document.documentElement.dataset.ready = 'error';
  console.error(error);
});
