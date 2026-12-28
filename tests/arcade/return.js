'use strict'
{
  // Game families share a document and change title on hash navigation.
  const note = document.createElement('p')
  note.style.cssText = 'text-align:center;margin:24px auto;padding:0 12px 24px'
  function selectedGame() {
    const game = window.arcadeGames?.find(g => g.id === document.body.dataset.game)
    note.remove()
    if (!game || !window.arcadeLibrary) return
    window.arcadeLibrary.remember(game.id)
    if (![1,2,3].includes(game.volume) || new URLSearchParams(location.search).has('classroom')) return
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
    const apple = {1:'snackpack-brain-games/id6837927540', 2:'thirteen-ludo-brain-games/id6850524240', 3:'brain-games-3-chess-sudoku/id6851230003'}[game.volume]
    if (apple) store('App Store','https://apps.apple.com/us/app/'+apple,'store-apple')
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
