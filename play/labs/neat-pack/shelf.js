const nookNames = ['Left nook','Centre nook','Right nook'];
const displays = ['found','milestones'];
const artPath = (id) => `./assets/webp/shelf/${id}.webp`;

function setArtwork(image, path) {
  image.hidden = false;
  image.onerror = () => { image.hidden = true; };
  image.src = path;
}

function artwork(id, size) {
  const image = new Image(size,size);
  image.alt = '';
  image.decoding = 'async';
  setArtwork(image,artPath(id));
  return image;
}

function button(label) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = label;
  return control;
}

function itemSlots(items, saved) {
  const occupied = new Set();
  const numbered = items.map((item) => {
    const slot = saved[item.id];
    if (!Number.isInteger(slot) || slot < 0 || slot >= nookNames.length || occupied.has(slot)) return item;
    occupied.add(slot);
    return { ...item,slot };
  });
  return numbered.map((item) => {
    if (item.slot!==undefined) return item;
    const slot = nookNames.findIndex((_, i) => !occupied.has(i));
    occupied.add(slot);
    return { ...item,slot };
  });
}

export function createCozyShelf({ manifest, save, collection, persist, launch }) {
  const byId = (id) => document.getElementById(id);
  const shelf = byId('shelf-section');
  const detail = byId('shelf-detail');
  const area = shelf.querySelector('.shelf-scroll');
  const modes = [...shelf.querySelectorAll('[data-shelf-page]')];
  const objects = byId('shelf-objects');
  const list = byId('shelf-items');
  const placement = byId('shelf-destinations');
  const nooks = byId('shelf-nooks');
  const swapNotice = byId('shelf-swap');
  const swapButton = byId('shelf-confirm-swap');
  const move = byId('shelf-move');
  const replay = byId('shelf-replay');
  const next = byId('shelf-next');
  const nextButton = byId('shelf-play-next');
  const status = byId('shelf-status');
  const message = byId('shelf-message');
  const undo = byId('shelf-undo');
  const scene = manifest.shelf.display;
  let mode = 'found';
  let items = [];
  let selected;
  let opener;
  let pendingSwap;
  let previousMove;
  let latestCollection;
  let viewKey;
  let assetsReady = false;
  let mountedItems = new Map();

  const currentKeepsakes = () => items.filter(({ group }) => group === 'keepsakes');
  const target = (id, inCabinet) =>
    (inCabinet ? objects : list).querySelector(`[data-shelf-item="${id}"]`);

  function announce(text, canUndo = false) {
    status.hidden = !text;
    message.textContent = text;
    undo.hidden = !canUndo;
  }

  function inspectButton(item, inCabinet) {
    const control = button('');
    const isNew = item.id===save.shelfNew;
    control.dataset.shelfItem = item.id;
    control.className = inCabinet ? 'shelf-object' : 'shelf-item';
    if (inCabinet) {
      const [x,y] = scene.slots[item.group][item.slot];
      control.style.setProperty('--slot-x',`${x}%`);
      control.style.setProperty('--slot-y',`${y}%`);
      control.dataset.keep = item.group==='keepsakes';
      control.classList.toggle('shelf-object-new',isNew);
      const where = item.group==='keepsakes' ? `, ${nookNames[item.slot]}` : '';
      control.setAttribute('aria-label',`${item.name}${where}${isNew ? ', new' : ''}`);
      control.append(artwork(item.id,84));
    } else {
      const label = document.createElement('span');
      const name = document.createElement('strong');
      const category = document.createElement('small');
      name.textContent = item.name;
      category.textContent = item.group === 'keepsakes' ? nookNames[item.slot] :
        item.group === 'drivers' ? 'Driver figurine' : 'Packing award';
      label.append(name,category);
      const end = document.createElement('span');
      end.textContent = isNew ? 'New' : '›';
      if (!isNew) end.setAttribute('aria-hidden','true');
      control.append(artwork(item.id,42),label,end);
    }
    return control;
  }

  function refresh() {
    if (!shelf.open) return;
    latestCollection = collection();
    const { trophies,drivers,found,milestones,nextMilestone,stars,maxStars,maxTrophies,maxDrivers,secretBox } = latestCollection;
    items = [
      ...itemSlots(mode==='found' ? found : milestones,save.shelf).map((item) => ({ ...item,group:'keepsakes' })),
      ...trophies.map((item,slot) => ({ ...item,slot,group:'trophies' })),
      ...drivers.map((item) => ({ ...item,group:'drivers' })),
    ];
    for (const control of modes) control.setAttribute('aria-pressed',control.dataset.shelfPage===mode);
    const key = JSON.stringify([mode,save.shelfNew,items.map(({id,slot}) => [id,slot])]);
    if (key!==viewKey) {
      viewKey = key;
      const nextItems = new Map(items.map((item) => {
        const signature = `${item.slot}:${item.id===save.shelfNew}`;
        const previous = mountedItems.get(item.id);
        if (previous?.signature===signature) return [item.id,previous];
        const row=document.createElement('li');
        row.append(inspectButton(item,false));
        return [item.id,{ signature,row,object:inspectButton(item,true) }];
      }));
      objects.replaceChildren(...[...nextItems.values()].map(({object}) => object));
      list.replaceChildren(...[...nextItems.values()].map(({row}) => row));
      mountedItems = nextItems;
    }
    const empty = byId('shelf-empty');
    empty.hidden = items.length>0;
    empty.textContent = mode==='found' ? 'Find keepsakes while you pack. Your first award comes after five story boxes.' :
      'Complete a box collection to earn its keepsake.';
    byId('shelf-progress').textContent = `${stars}/${maxStars} stars · ${trophies.length}/${maxTrophies} trophies · ${drivers.length}/${maxDrivers} drivers`;
    next.hidden = !nextMilestone;
    if (nextMilestone) {
      if (byId('shelf-next-art').getAttribute('src')!==artPath(nextMilestone.id)) {
        setArtwork(byId('shelf-next-art'),artPath(nextMilestone.id));
      }
      byId('shelf-next-title').textContent = nextMilestone.name;
      byId('shelf-next-progress').textContent = `${nextMilestone.packed} of ${nextMilestone.total} boxes packed`;
    }
    byId('secret-progress').textContent = secretBox ? 'All three keepsakes found.' : `${found.length} of 3 keepsakes found`;
    byId('shelf-secret-play').hidden = !secretBox;
  }

  function show(focusId) {
    if (shelf.open) return;
    if (!assetsReady) {
      const background=shelf.querySelector('.shelf-backdrop');
      background.srcset = `${scene.small} 600w, ${scene.large} 1200w`;
      background.sizes = '(max-width: 550px) calc(100vw - 32px), 518px';
      setArtwork(background,scene.small);
      assetsReady = true;
    }
    shelf.showModal();
    refresh();
    const focus = focusId==='next' && !next.hidden ? nextButton :
      focusId ? target(focusId,true) : null;
    if (focus) focus.focus();
    else {
      area.scrollTop = 0;
      byId('shelf-back').focus({preventScroll:true});
    }
  }

  function back() {
    if (detail.open) {
      if (!placement.hidden) concealNooks();
      else detail.close();
    } else if (shelf.open) shelf.close();
    else return false;
    return true;
  }

  function concealNooks() {
    placement.hidden = true;
    swapNotice.hidden = true;
    swapButton.hidden = true;
    pendingSwap = undefined;
    if (detail.open && !move.hidden) move.focus();
  }

  function inspect(id, inCabinet) {
    selected = items.find((item) => item.id===id);
    if (!selected) return;
    opener = {id,inCabinet};
    concealNooks();
    byId('shelf-detail-title').textContent = selected.name;
    byId('shelf-detail-note').textContent = selected.note;
    setArtwork(byId('shelf-detail-art'),artPath(id));
    replay.hidden = !selected.level;
    move.hidden = selected.group!=='keepsakes';
    detail.showModal();
    if (save.shelfNew===id) {
      save.shelfNew = null;
      persist({ shelfNotice:true });
      refresh();
    }
  }

  function place(slot) {
    const item = currentKeepsakes().find(({id}) => id===selected?.id);
    if (!item || item.slot===slot) return;
    const occupant = currentKeepsakes().find((other) => other.slot===slot);
    const snapshot = Object.fromEntries(currentKeepsakes().map(({id}) => [id,save.shelf[id]]));
    previousMove = snapshot;
    save.shelf[item.id] = slot;
    if (occupant) save.shelf[occupant.id] = item.slot;
    persist({ shelf:Object.keys(snapshot) });
    refresh();
    announce(occupant ? `${item.name} swapped with ${occupant.name}.` : `${item.name} moved to the ${nookNames[slot].toLowerCase()}.`,true);
    detail.close();
  }

  function selectNook(slot) {
    const item = currentKeepsakes().find(({id}) => id===selected?.id);
    if (!item || item.slot===slot) return;
    const occupant = currentKeepsakes().find((other) => other.slot===slot);
    if (!occupant) { place(slot); return; }
    pendingSwap = slot;
    swapNotice.textContent = `Swap ${item.name} and ${occupant.name}?`;
    swapNotice.hidden = false;
    swapButton.hidden = false;
    swapButton.focus();
  }

  move.addEventListener('click', () => {
    const occupied = new Map(currentKeepsakes().map((item) => [item.slot,item]));
    nooks.replaceChildren(...nookNames.map((name,slot) => {
      const control = button(name);
      const occupant = occupied.get(slot);
      const summary = document.createElement('small');
      summary.textContent = occupant?.name ?? 'Empty';
      control.append(summary);
      control.disabled = occupant?.id===selected.id;
      control.addEventListener('click',() => selectNook(slot));
      return control;
    }));
    placement.hidden = false;
    nooks.querySelector('button:not(:disabled)').focus();
  });

  swapButton.addEventListener('click',() => { if (pendingSwap!==undefined) place(pendingSwap); });
  undo.addEventListener('click', () => {
    if (!previousMove) return;
    const changed = Object.keys(previousMove);
    for (const [id,slot] of Object.entries(previousMove)) {
      if (slot===undefined) delete save.shelf[id];
      else save.shelf[id] = slot;
    }
    previousMove = undefined;
    persist({ shelf:changed });
    refresh();
    announce('Move undone.');
    modes.find((control) => control.dataset.shelfPage===mode).focus({preventScroll:true});
  });
  for (const control of modes) control.addEventListener('click', () => {
    if (!displays.includes(control.dataset.shelfPage)) return;
    mode = control.dataset.shelfPage;
    refresh();
  });
  for (const group of [objects,list]) group.addEventListener('click', (event) => {
    const control = event.target.closest('[data-shelf-item]');
    if (control) inspect(control.dataset.shelfItem,group===objects);
  });
  byId('shelf-back').addEventListener('click',() => shelf.close());
  byId('shelf-detail-close').addEventListener('click',() => detail.close());
  detail.addEventListener('cancel',(event) => {
    if (!placement.hidden) { event.preventDefault(); concealNooks(); }
  });
  detail.addEventListener('close', () => {
    concealNooks();
    if (shelf.open && opener) target(opener.id,opener.inCabinet)?.focus({preventScroll:true});
  });
  shelf.addEventListener('close', () => {
    if (byId('hub-panel').open) byId('hub-shelf').focus({preventScroll:true});
  });
  function playLevel(level, focusId) {
    if (!level) return;
    detail.close();
    shelf.close();
    launch(level,focusId);
  }
  replay.addEventListener('click',() => playLevel(selected?.level,selected?.id));
  nextButton.addEventListener('click',() => playLevel(latestCollection.nextMilestone?.level,'next'));
  byId('shelf-secret-play').addEventListener('click',() => playLevel(latestCollection.secretBox));

  return { show, refresh, back };
}
