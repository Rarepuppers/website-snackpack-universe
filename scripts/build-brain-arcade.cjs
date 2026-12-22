// Static release files are committed because the website serves tracked files directly.
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..')
const { withBreadcrumbs } = require('./lib/breadcrumbs.mjs')
const check = process.argv.includes('--check')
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
  if(file === 'index.html') {
    const home = folder === 'arcade'
    if (home) text = text.replace(/<meta name="robots"[^>]*>/,'<meta name="description" content="Play 52 free card, board and logic games. Search by name or category and save favourites in this browser.">')
      .replace('<main>', '<main>\n  <a href="../../" style="display:inline-flex;align-items:center;min-height:44px;color:inherit;font-weight:700">‹ All online games</a>')
      .replace('</main>', '  <p style="margin-top:20px"><a href="../../../privacy/arcade/">Arcade privacy</a></p>\n</main>')
      .replace(/^ *<script defer src="catalog.js"><\/script>$/m,'')
    const scripts = '<script src="'+(home?'':'../arcade/')+'catalog.js"></script>\n<script src="../../game-events.js"></script>\n'
    text = text.replace('<title>',scripts+'<title>')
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
    const bytes = /\.(png|webp)$/.test(name) ? raw : Buffer.from(release(raw.toString(),dir,name))
    if (check) {
      if(!fs.readFileSync(file).equals(bytes)) throw Error('Stale release file '+file)
    } else fs.writeFileSync(file,bytes)
  }
}
