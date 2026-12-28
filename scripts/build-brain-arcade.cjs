// Static release files are committed because the website serves tracked files directly.
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..')
const { withBreadcrumbs } = require('./lib/breadcrumbs.mjs')
const check = process.argv.includes('--check')
// Git can check text out as CRLF on Windows. Compare the same text as CI
// while keeping byte-for-byte verification for images.
const readText = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const {ports,page}=require('./brain-ports.cjs')
const web=require('./web-tables.cjs')
const classic=require('./classic-pages.cjs')
// Preserve the two published Game Night button styles on regeneration.
const {ids:roomIds}=require('../play/together/catalog.js')
const buttonPages=new Set(['liars-dice','pig','go','hex','whist','speed','ultimate-tic-tac-toe',
  'five-in-a-row','cheat','bunco','oh-hell','xiangqi','nine-mens-morris','pinochle'])
const beforeWays=new Set(['cribbage','battleships','dominoes','euchre','mancala','canasta','crazy-eights'])
const styledPages=new Set([...beforeWays,'shut-the-box','farkle','go-fish','ludo','president','sevens','old-maid',
  'chinese-checkers','dots-and-boxes','gin-rummy','mexican-train','bingo','six-card-golf','durak'])
function withRoom(html,slug){
  if(!buttonPages.has(slug)&&!styledPages.has(slug))return html
  const id=({'five-in-a-row':'gomoku','nine-mens-morris':'morris'})[slug]||slug
  if(!roomIds.includes(id))throw Error('Unknown Game Night room '+id)
  const href='href="/play/together/?game='+id+'"'
  const attrs=buttonPages.has(slug)?'class="btn" '+href:
    href+' style="display:inline-block;padding:10px 15px;margin:8px 0;background:#412750;color:#fff3da;font-weight:750;border-radius:16px;text-decoration:none"'
  const anchor=beforeWays.has(slug)?'<nav class="ways"':'</main>'
  if(!html.includes(anchor))throw Error('Missing Game Night anchor '+slug)
  return html.replace(anchor,'<div style="text-align:center"><a '+attrs+'>Game Night · Play with friends →</a></div>\n'+anchor)
}
const source={}
require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'tests/arcade/catalog.js'),'utf8'),source)
const expansions=source.arcadeGames.filter(g=>g.expansion)
for(const game of [...ports,...expansions,...web]){
  const file=path.join(root,'play/brain-games',game.id,'index.html')
  const html=withRoom(withBreadcrumbs(page(game,readText(path.join(root,'tests/arcade/return-link.js')),web),
    'play/brain-games/'+game.id+'/index.html'),game.id)
  if(check){
    if(readText(file)!==html)throw Error('Stale '+game.id)
  }else{
    fs.mkdirSync(path.dirname(file),{recursive:true})
    fs.writeFileSync(file,html)
  }
}
const folders = {
  arcade:'arcade', 'table-art':'table-art', 'solo-pilots':'puzzles',
  'strategy-pilots':'strategy', 'logic-pilots':'logic', 'next-pilots':'classics',
  'table-pilots':'table', 'dominoes-pilot':'dominoes',
}
function release(text, folder, file) {
  for (const [from, to] of Object.entries(folders)) text = text.replaceAll(from+'/',to+'/')
  text = text.replaceAll('../../play/', '../../').replaceAll('../apps/snackpack-brain-games','../../apps/snackpack-brain-games')
    .replaceAll(' · Private preview','').replaceAll('SnackPack · Private','SnackPack')
    .replaceAll('SnackPack preview','SnackPack').replaceAll('PRIVATE PREVIEW','BRAIN GAMES')
  if(folder==='arcade' && file==='catalog.js'){
    // Games with their own page are linked there instead of the shared one.
    text+='\nfor(const [id,url] of Object.entries('+JSON.stringify(Object.fromEntries(classic.pages.map(p=>[p.id,p.slug+'/'])))+'))globalThis.arcadeGames.find(g=>g.id===id).url=url\n'
    text+='\nglobalThis.arcadeGames.push(...'+JSON.stringify(ports.map(({rules,...g})=>g),null,2)+')\n'
  }
  if(file === 'index.html') {
    const home = folder === 'arcade'
    if (home) text = text.replace(/<meta name="robots"[^>]*>/,'<meta name="description" content="Play 63 free card, board, arcade and logic games. Search by name or category and save favourites in this browser.">')
      .replace('<main>', '<main>\n  <a href="../../" style="display:inline-flex;align-items:center;min-height:44px;color:inherit;font-weight:700">‹ Search all online games</a>')
      .replace('</main>', '  <p style="margin-top:20px"><a href="../../../privacy/arcade/">Arcade privacy</a></p>\n</main>')
      .replace('  <script defer src="library.js"></script>\n','')
      .replace(/^ *<script defer src="catalog.js"><\/script>$/m,'')
    // Set the destination in the same parse as the link. Even an immediate
    // tap while the external game scripts load must return to the right grid.
    if (!home) text = text.replace('<script src="../arcade/return-link.js"></script>',
      () => '<script>\n'+readText(path.join(root,'tests/arcade/return-link.js'))+'</script>')
    const scripts = '<script src="'+(home?'':'../arcade/')+'catalog.js"></script>\n<script src="'+(home?'':'../arcade/')+'library.js"></script>\n<script src="../../game-events.js"></script>\n'
    const daily=['logic-pilots','solo-pilots','next-pilots'].includes(folder)
    const includes=daily?scripts.replace('<script src="../../game-events.js">','<script src="../../daily-state.js"></script>\n<script src="../daily-board.js"></script>\n<script src="../../game-events.js">'):scripts
    text = text.replace('<title>',includes+'<title>')
    if(folder==='logic-pilots')text=text.replace('<script src="logic.js">','<script src="stars.js"></script>\n<script src="logic.js">')
    if (home) {
      text = withBreadcrumbs(text.replace('Brain Games Arcade · SnackPack', 'Brain Games Arcade | SnackPack'),
        'play/brain-games/arcade/index.html')
    }
  }
  return text
}
for (const [dir,out] of Object.entries(folders)) {
  const src = path.join(root,'tests',dir)
  const dest = path.join(root,'play/brain-games',out)
  if(!check) fs.mkdirSync(dest,{recursive:true})
  for (const name of fs.readdirSync(src)) {
    if (!/\.(js|css|png|webp|html)$/.test(name)) continue
    const file = path.join(dest,name)
    const raw = fs.readFileSync(path.join(src,name))
    const text = /\.(png|webp)$/.test(name) ? null : release(raw.toString().replaceAll('\r\n','\n'),dir,name)
    if (text !== null && name === 'index.html') {
      // Dominoes has its folder to itself, so its page replaces the shared one below.
      for (const p of classic.pages.filter(p => p.folder === out && p.slug !== out)) {
        const own = path.join(root,'play/brain-games',p.slug,'index.html')
        const ownSource = out==='classics' ? text.replace('<script src="../../daily-state.js"></script>\n<script src="../daily-board.js"></script>\n','') : text
        const html = withRoom(classic.page(p,ownSource,withBreadcrumbs),p.slug)
        if (check) {
          if (readText(own) !== html) throw Error('Stale '+p.slug)
        } else {
          fs.mkdirSync(path.dirname(own),{recursive:true})
          fs.writeFileSync(own,html)
        }
      }
    }
    const bytes = text === null ? raw : Buffer.from(name === 'index.html' ? withRoom(classic.build(text,out,withBreadcrumbs),out) : text)
    if (check) {
      if(text === null ? !fs.readFileSync(file).equals(bytes) : readText(file) !== bytes.toString()) throw Error('Stale release file '+file)
    } else fs.writeFileSync(file,bytes)
  }
}

// Publish real links so search engines, assistive technology and the count
// generator all see the same games even before the hub script runs.
const scope = {}
require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'play/brain-games/arcade/catalog.js'),'utf8'), scope)
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const base = 'https://www.snackpackuniverse.com/play/brain-games/'
const cards = [...scope.arcadeGames,...web.filter(g=>!g.of)].map(g => {
  const url = new URL(g.url,base)
  url.searchParams.set('browse','hub=1')
  // The painted area sits off-centre in some supplied pictures.
  const style = g.shift?.some(Boolean)
    ? ` style="object-position:${g.shift.map(v => (v*72).toFixed(1)+'px').join(' ')}"` : ''
  return `        <a class="game-tile" href="${escape(url.pathname+url.search+url.hash)}" data-catalog-id="${escape(g.id)}">
          <img class="game-icon" src="${escape(new URL(g.image,base).pathname)}" width="72" height="72" alt="" loading="lazy"${style}>
          <h3>${escape(g.name)}</h3>
          <p>${escape(g.description)}</p>
          <span class="game-play">${g.web?'Web':'Vol '+g.volume} · Play now →</span>
        </a>`
})
const hub = path.join(root,'play/index.html')
const html = readText(hub)
const block = /<!-- brain-tiles -->[\s\S]*?<!-- end-brain-tiles -->/
if (!block.test(html)) throw Error('Missing Brain Games tile markers')
const updated = html.replace(block,()=>['<!-- brain-tiles -->',...cards,'        <!-- end-brain-tiles -->'].join('\n'))
if(check && updated!==html) throw Error('Stale Brain Games tiles')
if(!check) fs.writeFileSync(hub,updated)
