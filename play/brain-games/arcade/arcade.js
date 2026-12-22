'use strict'
const byId = id => document.getElementById(id)
const games = globalThis.arcadeGames
const modes = ['All','Starred','Recent']
const types = [...new Set(games.map(g=>g.category))].sort()
const search = byId('search'), volume = byId('volume')
const clean = s => s.toLowerCase().replace(/[^a-z0-9]/g,'')
function matches(text, query) {
  const value = clean(text)
  return value.includes(clean(query)) || query.split(/\s+/).every(word => value.includes(clean(word)))
}
const params = new URLSearchParams(location.search)
let mode = modes.find(m=>m===params.get('show')) || 'All'
let type = types.find(t=>t===params.get('type')) || ''
// Keep free-text searches out of URLs, referrers and analytics.
try { if(params.has('back')) search.value = sessionStorage.getItem('brain.arcade.query') || '' } catch {}
volume.value = ['1','2','3'].includes(params.get('vol')) ? params.get('vol') : ''
function unavailable() { byId('warning').textContent = 'Storage unavailable. Stars and recent games may not persist.' }
function read(key) {
  try { const value=JSON.parse(localStorage.getItem('brain.arcade.'+key)); if(Array.isArray(value)) return value.filter(id=>games.some(g=>g.id===id)) }
  catch { unavailable() }
  return []
}
function save(key,ids) {
  try { localStorage.setItem('brain.arcade.'+key,JSON.stringify(ids)) } catch { unavailable() }
}
let stars=read('stars'),recent=read('recent')
function el(tag,text) {
  const node=document.createElement(tag)
  if(text!=null) node.textContent=text
  return node
}
function gameCard(g) {
  const item=el('li'),link=el('a'),star=el('button'),art=el('img'),body=el('div')
  art.src='../'+g.image
  art.alt=''
  art.style.backgroundColor=g.tint
  const target=new URL('../'+g.url,location.href)
  const filters=new URLSearchParams({vol:volume.value,show:mode==='All'?'':mode,type})
  for (const key of ['vol','show','type']) if(!filters.get(key)) filters.delete(key)
  filters.set('back','1')
  target.searchParams.set('browse',filters.toString())
  link.href=target.href
  link.onclick=()=>{
    window.brainEvent?.(g.id,'discover')
    try { sessionStorage.setItem('brain.arcade.query',search.value) } catch {}
    recent=[g.id,...recent.filter(id=>id!==g.id)]
    save('recent',recent)
  }
  body.append(el('em',g.category+' · Vol '+g.volume),el('b',g.name),el('span',g.description))
  if(g.solo) {
    try {
      const state=JSON.parse(localStorage.getItem('snackpack.solo.'+g.id+'.v1'))
      if(Array.isArray(state?.cleared)&&Number.isInteger(state.level)&&state.level>=0&&state.level<24)
        body.append(el('em','Board '+(state.level+1)+' · '+state.cleared.length+'/24 cleared'))
    } catch {}
  }
  link.append(art,body)
  const on=stars.includes(g.id)
  star.textContent=on?'★':'☆'
  star.setAttribute('aria-label','Star '+g.name)
  star.setAttribute('aria-pressed',String(on))
  star.onclick=()=>{
    stars=on?stars.filter(id=>id!==g.id):[...stars,g.id]
    save('stars',stars)
    const position=[...byId('list').children].indexOf(item)
    render()
    const buttons=byId('list').querySelectorAll('button')
    ;(buttons[position] || buttons[buttons.length-1] || byId('clear')).focus({preventScroll:true})
  }
  item.append(link,star)
  return item
}
function render() {
  const results=games.filter(g=>
    (!volume.value || String(g.volume)===volume.value) && (!type || g.category===type) &&
    (mode==='All' || (mode==='Recent'?recent:stars).includes(g.id)) &&
    matches([g.name, g.id, g.category, g.description, g.aliases].join(' '), search.value))
  if(mode==='Recent') results.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id))
  for(const b of byId('modes').children) b.setAttribute('aria-pressed',String(mode===b.textContent))
  for(const b of byId('types').children) b.setAttribute('aria-pressed',String(type===b.textContent))
  byId('count').textContent=results.length+(results.length===1?' game':' games')
  byId('list').replaceChildren(...results.map(gameCard))
  byId('empty').textContent=results.length?'':mode==='Starred'&&!stars.length?'Tap a star beside a game to keep it here.':
    mode==='Recent'&&!recent.length?'Games opened from this arcade will appear here.':'No matches. Try a different name or reset filters.'
  const next=new URL(location.href)
  next.search=''
  if(search.value) next.searchParams.set('back','1')
  try { sessionStorage.setItem('brain.arcade.query',search.value) } catch {}
  for(const [k,v] of Object.entries({vol:volume.value,show:mode==='All'?'':mode,type})) if(v) next.searchParams.set(k,v)
  try { history.replaceState(null,'',next) } catch {}
}
for(const label of [...modes,...types]) {
  const button=el('button',label)
  const collection=modes.includes(label)
  button.onclick=()=>{if(collection)mode=label;else type=type===label?'':label;render()}
  byId(collection?'modes':'types').append(button)
}
byId('summary').textContent=games.length+' games across 3 volumes'
byId('clear').onclick=()=>{search.value=volume.value=type='';mode='All';render();search.focus()}
search.oninput=volume.onchange=render
window.addEventListener('pageshow',event=>{if(event.persisted)render()})
render()
