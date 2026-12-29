// Both catalogs use the same local history. Keep legacy keys for older offline pages.
(function () {
  if(/^(?:\/play\/brain-games\/[^/]+\/(?:index\.html)?)$/.test(location.pathname)&&!window.SPAccount&&!document.querySelector('script[src="/play/account.js"]')){
    const script=document.createElement('script');script.src='/play/account.js';document.head.appendChild(script)
  }
  // Keep optional profile summaries independent of anonymous analytics.
  window.brainPlay = (id,action,metrics) => {
    window.brainEvent?.(id,action)
    if (action==='start') window.SPAccount?.begin?.(id)
    if (action==='complete' && metrics!==false) window.SPAccount?.finish?.(metrics,id)
  }
  const games = window.arcadeGames || []
  const ids = new Set(games.map(g => g.id))
  function storage(key) {
    return key.startsWith('arc-') && sessionStorage.getItem('sp_tab_only') ? sessionStorage : localStorage
  }
  function read(key) {
    try {
      const data = JSON.parse(storage(key).getItem(key))
      if (Array.isArray(data)) return data
    } catch {}
    return []
  }
  function write(key, data) {
    try { storage(key).setItem(key, JSON.stringify(data)); return true } catch { return false }
  }
  function cloud(){
    try{
     const key=(JSON.parse(sessionStorage.getItem('sp_arcade_profile')||localStorage.getItem('sp_arcade_profile')))?.profile?.libraryKey
     if(key&&storage('arc-sync-').getItem('arc-sync-'+key)==='true')return key
    }catch{}
  }
  function stars() {
    const key=cloud();if(key)return read('arc-stars-'+key)
    return [...new Set([...read('sp_favs'), ...read('brain.arcade.stars').filter(id => ids.has(id))])]
  }
  function saveStars(list) {
    const key=cloud()
    if(key){
      const old=stars(),pending=read('arc-queue-'+key)
      for(const item of new Set([...old,...list]))if(old.includes(item)!==list.includes(item))pending.push([item,list.includes(item)])
      write('arc-queue-'+key,pending)
      write('arc-stars-'+key,list)
      import('/play/sync.js').then(m=>m.refresh()).catch(()=>{})
      return true
    }
    const saved = write('sp_favs', list)
    return write('brain.arcade.stars', list.filter(id => ids.has(id))) && saved
  }
  function recent() {
    const entries = read('sp_recent').filter(item => typeof item?.slug === 'string')
    const legacy = read('brain.arcade.recent').filter(id => ids.has(id) && !entries.some(r => r.slug === id))
    return entries.concat(legacy.map(slug => ({slug})))
  }
  function remember(id) {
    const game = games.find(g => g.id === id)
    if (!game) return
    const entry = {slug:id, title:game.name, at:Date.now()}
    const list = [entry, ...recent().filter(item => item.slug !== id)]
    write('sp_recent',list.slice(0,12))
    write('brain.arcade.recent',list.map(r => r.slug).filter(slug => ids.has(slug)).slice(0,12))
  }
  function matches(text, query) {
    const clean = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]/g,'')
    const value = clean(text)
    return !query.trim() || (!!clean(query) && (value.includes(clean(query)) ||
      query.split(/\s+/).every(word => value.includes(clean(word)))))
  }
  window.arcadeLibrary = {stars, saveStars, recent, remember, matches}
})()
