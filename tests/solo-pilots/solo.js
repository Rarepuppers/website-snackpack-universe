'use strict'
const $ = (id) => document.getElementById(id)
let key, pack, save, storage, hint, confirming
function load() {
  const only = document.documentElement.dataset.only
  const id = only || location.hash.slice(1)
  key = Object.hasOwn(boards, id) ? id : 'peg-solitaire'
  pack = boards[key]
  storage = 'snackpack.solo.' + key + '.v1' + (window.BoardDay?.suffix(key)||'')
  let raw = null
  try {
    raw = localStorage.getItem(storage)
  } catch {
    offline()
  }
  save = Solo.restore(key, pack, raw)
  const daily=window.BoardDay?.index(key,pack.length)
  if(daily!=null&&save.level!==daily)save={level:daily,plays:[],cleared:[]}
  hint = confirming = false
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + key) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  for (const nav of document.querySelectorAll('nav')) {
    nav.hidden = !nav.querySelector('[aria-current]')
    if (!nav.hidden) $('rule').after(nav)
  }
  window.scrollTo(0, 0)
  render()
}
// Several sprites sit off-centre in their canvases. Shift the painted area to the middle.
function pieceArt(index) {
  const img = document.createElement('img')
  const [x, y] = globalThis.artShifts?.[key]?.[index] ?? [0, 0]
  img.src = key + (index ? '-' + index : '') + '.png'
  img.alt = ''
  img.style.transform = `translate(${x * 100}%, ${y * 100}%)`
  return img
}
function offline() {
  $('warning').textContent = 'Progress cannot be saved on this device.'
}
function apply(next) {
  save = next
  hint = confirming = false
  try {
    localStorage.setItem(storage, JSON.stringify(save))
  } catch {
    offline()
  }
  render()
}
function action(name, fn, disabled = false, primary = false) {
  const el = document.createElement('button')
  el.textContent = name
  el.disabled = disabled
  el.onclick = fn
  if (primary) el.className = 'primary'
  $('actions').append(el)
}
function render() {
  const s = Solo.view(key, pack, save, hint)
  const focus = document.activeElement?.dataset.cell
  const previous = document.activeElement?.textContent
  const actions = $('actions')
  const inActions = actions.contains(document.activeElement)
  const board = $('board')
  const old =
    board.dataset.board === key + save.level ? Array.from(board.children, (c) => c.dataset.value) : []
  board.dataset.board = key + save.level
  board.style.setProperty('--n', s.n)
  board.style.setProperty('--base', s.info.base)
  board.setAttribute('aria-label', s.info.name)
  if (!document.documentElement.dataset.only) document.title = s.info.name + ' · SnackPack'
  document.querySelector('h1').textContent = s.info.name
  $('rule').textContent = s.info.rule
  $('level').textContent = s.label + (save.cleared.includes(save.level) ? ' ✓' : '')
  $('clear').textContent = save.cleared.length + ' / ' + pack.length + ' cleared'
  $('prev').onclick = () => apply(s.next(-1))
  $('next').onclick = () => apply(s.next(1))
  $('metric').textContent = s.metric
  $('moves').textContent = 'Moves · ' + s.moves
  TableArt.progress(key, s.progress, s.total)
  $('status').textContent = confirming ? 'Restart this board?' : s.status
  board.replaceChildren()
  s.board.forEach((v, i) => {
    if (v < 0 && key === 'knights-tour') {
      board.append(document.createElement('span'))
      return
    }
    const a = s.cell(i),
      tile = document.createElement('span'),
      button = document.createElement('button')
    button.dataset.cell = i
    button.dataset.value = v
    button.setAttribute('aria-label', a.label)
    button.disabled = s.done || confirming || v < 0
    button.onclick = () => {
      const next = s.tap(i)
      if (next !== s.steps) {
        if (next.length > s.steps.length) window.brainPlay?.(key,'start')
        apply(s.change(next))
        const won=Solo.position(key,pack[save.level],next).done
        window.BoardDay?.mark(key,save.level,pack.length,won)
        if (won) window.brainPlay?.(key,'complete',{wins:1,moves:next.length})
      }
    }
    tile.className =
      'tile' +
      (a.active ? ' active' : '') +
      (a.ready ? ' ready' : '') +
      (a.ring ? ' ring' : '') +
      (s.highlights.includes(i) ? ' hint' : '') +
      (key === 'lantern-flip' ? (v ? ' glow' : ' off') : '')
    tile.style.setProperty('--bg', a.bg)
    const pipe = s.pipe(i)
    if (pipe) {
      tile.style.setProperty('--line', pipe.color)
      for (const d of pipe.arms) {
        const segment = document.createElement('span')
        segment.className = 'pipe arm-' + d
        tile.append(segment)
      }
    }
    if (key === 'gem-shift' && i > 0 && i % s.n === 0) {
      const marker = pieceArt(i / s.n - 1)
      tile.classList.add('row-marker')
      tile.style.color = a.ink
      tile.append(marker, a.text)
    } else if (a.piece) {
      const img = pieceArt(a.pieceIndex)
      img.draggable = false
      tile.append(img)
      if (key === 'number-trail' && a.active) tile.dataset.step = String(v)
      if (key === 'knight-watch' && a.text) tile.dataset.step = a.text
    } else if (a.text) {
      tile.textContent = a.text
      tile.style.color = a.ink
    }
    button.append(tile)
    board.append(button)
    if (old[i] != null && old[i] !== String(v)) TableArt.pop(tile)
  })
  actions.replaceChildren()
  if (confirming) {
    action('Cancel', () => {
      confirming = false
      render()
    })
    action('Restart', () => apply(s.change([])), false, true)
  } else if (s.done) {
    if (s.tray) {
      const banner = document.createElement('div')
      banner.className = 'cleared-tray'
      const gems = document.createElement('div')
      gems.style.setProperty('--chain', String(s.tray.pieces.length))
      for (const index of s.tray.pieces) {
        gems.append(pieceArt(index))
      }
      const title = document.createElement('strong')
      title.textContent = s.tray.title
      banner.append(gems, title, s.tray.detail)
      board.append(banner)
    }
    action('Replay', () => apply(s.change([])))
    action('Next puzzle', () => apply(s.nextPuzzle()), false, true)
  } else {
    action('Undo', () => apply(s.change(s.undo)), !s.steps.length)
    action(
      'Restart',
      () => {
        confirming = true
        render()
      },
      !s.steps.length,
    )
    action(
      hint ? 'Hide hint' : 'Hint',
      () => {
        hint = !hint
        render()
      },
      false,
      true,
    )
  }
  if (focus != null && !s.done) board.children[Number(focus)].focus({ preventScroll: true })
  else if (inActions || focus != null) {
    const buttons = [...actions.querySelectorAll('button:enabled')]
    const target = /^(Hint|Hide hint)$/.test(previous) ? (hint ? 'Hide hint' : 'Hint') : previous
    const sameAction = !confirming && buttons.find((button) => button.textContent === target)
    ;(sameAction || buttons[0])?.focus({ preventScroll: true })
  }
}
window.addEventListener('hashchange', load)
load()
