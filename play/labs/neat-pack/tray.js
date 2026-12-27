// A single transparent sheet replaces a second WebGL renderer and a GPU
// readback for each new piece. Keep the labelled fallback on an asset error.
export function trayArt(sheet,file,fallback) {
  const index = sheet?.files.indexOf(file) ?? -1;
  if (index<0) return;
  const frame = document.createElement('span');
  frame.className = 'tray-art';
  frame.setAttribute('aria-hidden','true');
  const image = new Image();
  image.alt = '';
  image.draggable = false;
  image.style.width = sheet.columns*100+'%';
  image.style.left = -(index%sheet.columns)*100+'%';
  image.style.top = -Math.floor(index/sheet.columns)*100+'%';
  image.onerror = () => frame.replaceWith(fallback);
  image.src = './assets/'+sheet.file;
  frame.append(image);
  fallback.replaceWith(frame);
}

// Paging leaves touch drags to the game, including on the smallest screens.
// Keep the footprint of each page stable when the last row is only partly full.
export function trayPages() {
  const bar = document.getElementById('tray-pages');
  const [back,number,next] = bar.children;
  const head = bar.parentElement;
  const game = document.querySelector('.game');
  const packing = document.querySelector('.packing');
  const board = document.querySelector('.board-wrap');
  const camera = document.getElementById('camera-bar');
  const pagesByList = new Map();
  let list, current, rows = 1, columns = 4, page = 0, anchor;
  const capacity = () => rows*columns;
  function render(target) {
    if (!list) return;
    const total = list.children.length;
    const pages = Math.ceil(total/capacity());
    page = Math.min(Math.max(0,pages-1),Math.max(0,target));
    const start = page*capacity();
    const end = start+capacity();
    for (let i=0;i<total;i++) {
      const hidden = i<start || i>=end;
      if (list.children[i].hidden!==hidden) list.children[i].hidden=hidden;
    }
    const count = Math.min(total,columns);
    if (count) list.style.setProperty('--tray-columns',count);
    // Reserve complete rows across page changes, including the last page.
    list.style.setProperty('--tray-rows',Math.min(rows,Math.ceil(total/columns)));
    bar.hidden = pages<=1;
    head.querySelector('h2').hidden = pages>1;
    if (pages>1) {
      number.textContent = (page+1)+' / '+pages;
      number.setAttribute('aria-label','Tray page '+(page+1)+' of '+pages);
      back.disabled = page===0;
      next.disabled = page===pages-1;
    }
    anchor = list.children[start]?.firstElementChild;
  }
  function reveal(button) {
    if (!button || !list?.contains(button) || !button.parentElement.hidden) return;
    render(Math.floor(Array.prototype.indexOf.call(list.children,button.parentElement)/capacity()));
  }
  function resize() {
    // An empty tray is display:none. Its zero width must never become the
    // capacity for the next box, or Restart moves the cards under a touch.
    if (!list?.childElementCount || !list.clientWidth) return;
    // A taller tray from the previous board may already have pushed the
    // footer below the viewport. Subtract that excess before fitting rows.
    const space = board.clientHeight+list.offsetHeight-Math.max(0,game.scrollHeight-game.clientHeight);
    const available = space-(camera.hidden ? 205 : 265);
    const nextRows = Math.max(1,Math.floor((available+4)/68));
    const width = list.clientWidth;
    const min = document.body.classList.contains('large-text') ? 74 : 60;
    const nextColumns = Math.max(3,Math.floor((width+4)/min));
    if (columns===nextColumns && rows===nextRows) return;
    columns = nextColumns;
    rows = nextRows;
    const focus = list.contains(document.activeElement) ? document.activeElement :
      list.querySelector('[aria-pressed=true]') ?? anchor;
    const index = Array.prototype.indexOf.call(list.children,focus?.closest('li'));
    render(index<0 ? page : Math.floor(index/capacity()));
  }
  const observer = new ResizeObserver(resize);
  for (const element of [game,packing,board]) observer.observe(element);
  back.onclick = () => render(page-1);
  next.onclick = () => render(page+1);
  return {
    update(level,visible) {
      const recalculate = current!==level || visible!==list || !anchor;
      if (current!==level) {
        current = level;
        pagesByList.clear();
      }
      if (visible!==list || !pagesByList.has(visible)) {
        if (list && pagesByList.has(list)) pagesByList.set(list,page);
        list = visible;
        page = pagesByList.get(list) ?? 0;
        pagesByList.set(list,page);
      }
      render(page);
      if (recalculate) resize();
    },
    reveal,
  };
}
