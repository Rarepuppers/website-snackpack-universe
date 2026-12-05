import { itemName, loadCatalogue } from './catalogue.js';
import { levels } from './levels.js';
import { complete, createGame, drop, lift, orient, preview, undo } from './engine.js';
import { PackingView } from './render3d.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const tray = byId('tray');
const feedback = byId('feedback');
const selectLevel = byId('level');
const ui = Object.fromEntries(['title','tip','undo','turn','tip-item','swivel','previous','next',
  'restart','remaining','cancel','sound','complete','completion-message','continue'].map((id) => [id, byId(id)]));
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
  let tipped = false;
  let cell = null;
  let proposalKey = '';
  let pointer = null;
  let multi = null;
  let muteClickUntil = 0;
  let sound = false;
  let finished = false;
  const touches = new Map();
  const players = new Map();

  function play(name, id) {
    if (!sound) return;
    const entry = manifest.audio?.[name];
    const file = Array.isArray(entry) ? entry[(id ?? 0) % entry.length] : entry;
    if (!file) return;
    if (!players.has(file)) {
      const audio = new Audio(new URL(`./assets/${file}`, location.href));
      audio.volume = .55;
      players.set(file, audio);
    }
    const player = players.get(file);
    player.currentTime = 0;
    player.play().catch(() => {});
  }

  function tools() {
    ui.undo.disabled = !state.history.length;
    ui.turn.disabled = selected === null;
    ui.cancel.hidden = selected === null;
    ui['tip-item'].disabled = selected === null || state.items[selected].item.tags.includes('upright');
    ui['tip-item'].setAttribute('aria-pressed', String(tipped));
    ui.remaining.textContent = `${state.placements.size} / ${state.items.length} packed`;
    for (const button of tray.querySelectorAll('[data-item]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.item) === selected));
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
      view.thumbnail(prop).then((src) => {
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
    tipped = false;
    cell = null;
    proposalKey = '';
    view.showGhost(null);
    tools();
  }

  function loadLevel(number) {
    index = Math.max(0, Math.min(levels.length - 1, number));
    state = createGame(levels[index], catalogue);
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
    view.setLevel(state);
    resetSelection();
    trayContents();
    message('Choose or drag a snack.');
    const url = new URL(location.href);
    url.searchParams.set('level', String(index + 1));
    history.replaceState(null, '', url);
  }

  function choose(id) {
    if (!state.items[id] || state.placements.has(id) || finished) return;
    if (selected === id) return;
    selected = id;
    rotation = 0;
    tipped = false;
    cell = null;
    proposalKey = '';
    view.showGhost(null);
    tools();
    message(`${itemName(state.items[id].prop)} selected. Choose a spot in the box.`);
    play(`${state.items[id].item.material}_pickup`, id);
  }

  function at(target, force = false) {
    cell = target;
    const key = `${selected}/${target}/${rotation}/${tipped}`;
    if (key === proposalKey && !force) return null;
    proposalKey = key;
    const result = selected === null || !target ? null : preview(state, selected, ...target, rotation, tipped);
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

  function tip() {
    if (selected === null || !orient(state.items[selected].item, rotation, !tipped)) return;
    tipped = !tipped;
    at(cell, true);
    tools();
  }

  function commit(target) {
    const proposal = at(target, true);
    if (proposal?.kind !== 'fit' || !drop(state, selected, ...target, rotation, tipped)) return;
    const { id, prop, item } = state.items[selected];
    play(`${item.material}_drop`, id);
    resetSelection();
    view.sync(state);
    trayContents();
    message(`${itemName(prop)} packed.`);
    if (complete(state)) {
      finished = true;
      ui['completion-message'].textContent = index < levels.length - 1
        ? `Level ${index + 1} of ${levels.length} complete.` : 'You packed the last box.';
      ui.continue.textContent = index < levels.length - 1 ? 'Next level' : 'Play again';
      ui.complete.hidden = false;
      ui.continue.focus();
      play('box_full');
    }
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
    message(`${itemName(state.items[id].prop)} returned to the tray.`);
  }

  function undoAction() {
    if (!undo(state)) return;
    finished = false;
    ui.complete.hidden = true;
    resetSelection();
    view.sync(state);
    trayContents();
    message('Placement undone.');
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
      if (pointer.drag && (pointer.item !== null || pointer.board)) at(view.cellAt(x,y));
    } else if (!pointer && event.pointerType === 'mouse' && selected !== null && event.target === canvas) {
      at(view.cellAt(x,y));
    }
  }

  function pointerEnd(event, canceled = false) {
    touches.delete(event.pointerId);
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
  ui['tip-item'].addEventListener('click', tip);
  ui.swivel.addEventListener('click', () => swivel());
  ui.cancel.addEventListener('click', cancelSelection);
  ui.previous.addEventListener('click', () => loadLevel(index-1));
  ui.next.addEventListener('click', () => loadLevel(index+1));
  ui.restart.addEventListener('click', () => loadLevel(index));
  ui.continue.addEventListener('click', () => loadLevel((index+1)%levels.length));
  ui.sound.addEventListener('click', () => {
    sound = !sound;
    ui.sound.setAttribute('aria-pressed', String(sound));
    ui.sound.firstElementChild.src = `./assets/webp/ui/sound_${sound ? 'on' : 'off'}.webp`;
  });
  levels.forEach((level, i) => selectLevel.add(new Option(`${i+1}. ${level.title}`, String(i))));
  selectLevel.addEventListener('change', () => loadLevel(Number(selectLevel.value)));
  const requested = Number(new URL(location.href).searchParams.get('level'));
  loadLevel(Number.isInteger(requested) && requested > 0 ? requested-1 : 0);
  document.documentElement.dataset.ready = 'true';
}

start().catch((error) => {
  message(`The packing table couldn’t load. ${error.message}`, 'blocked');
  document.documentElement.dataset.ready = 'error';
  console.error(error);
});
