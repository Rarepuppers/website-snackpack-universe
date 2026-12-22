'use strict'
// Accept a fixed destination, never a caller-provided return URL.
{
  const filters = new URLSearchParams(new URLSearchParams(location.search).get('browse') || '')
  const link = document.querySelector('.arcade-return')
  const url = new URL(link.href)
  for (const key of ['back','vol','type','show']) {
    if (filters.has(key)) url.searchParams.set(key, filters.get(key))
  }
  const fromHub = filters.get('hub') === '1'
  link.href = fromHub ? '/play/?back=1#games' : url.href
  if (fromHub) link.textContent = '‹ All online games'

  // Game families share a document and change title on hash navigation.
  const note = document.createElement('p')
  note.style.cssText = 'text-align:center;margin:24px auto;padding:0 12px 24px'
  function selectedGame() {
    const game = window.arcadeGames?.find(g => g.id === document.body.dataset.game)
    if (!game || !window.arcadeLibrary) return
    window.arcadeLibrary.remember(game.id)
    if (new URLSearchParams(location.search).has('classroom')) return
    const app = document.createElement('a')
    app.href = '/apps/snackpack-brain-games'+(game.volume===1?'':'-vol-'+game.volume)+'/'
    app.textContent = 'Play offline · Brain Games Vol '+game.volume+' →'
    app.style.cssText='display:inline-block;padding:12px;color:inherit;font-weight:bold'
    app.onclick = () => window.brainEvent?.(game.id,'app-info')
    note.replaceChildren(app)
    function store(name,href,event) {
      const link = document.createElement('a')
      link.href = href
      link.textContent = name
      link.style.cssText = app.style.cssText
      link.onclick = () => window.brainEvent?.(game.id,event)
      note.append(link)
    }
    store('Google Play','https://play.google.com/store/apps/details?id=com.snackpackuniverse.braingames'+(game.volume===1?'':game.volume),'store-play')
    if (game.volume===1) store('App Store','https://apps.apple.com/us/app/snackpack-brain-games/id6837927540','store-apple')
    document.body.append(note)
  }
  // Register after the engines so hash changes use the new game before paint.
  window.addEventListener('DOMContentLoaded',()=>{
    selectedGame()
    window.addEventListener('hashchange',selectedGame)
  })
  // Related games sit after play. Bring the new game back into view on a tab switch.
  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0)
    const title = document.querySelector('h1')
    if (title) {
      title.tabIndex = -1
      title.focus({preventScroll: true})
    }
  })
}
