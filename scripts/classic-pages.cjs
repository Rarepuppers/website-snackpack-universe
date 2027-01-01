// Eight classics share a page with other games. Each also gets a page of its own
// so it can be found by search. The engines and saved games stay the same.
const pages=[
  {id:'gin-rummy',slug:'gin-rummy',folder:'table',key:'gin',title:'Gin Rummy',
    description:'Play Gin Rummy online for free against the computer. Three difficulty levels, automatic scoring and no ads or sign-in.',
    about:['Gin Rummy is a two-player card game about turning ten cards into sets and runs before your rival does. Play a quick game to 50 points or a longer one to 100 or 250.',
      'Early on, let go of high cards that are not close to a set or run. They cost the most if the other player knocks first.',
      'Cards in the middle, such as sevens, fit more runs than aces and kings.',
      'Watch what your rival takes from the discard pile, then hold back cards of that rank and nearby cards of that suit.',
      'Knocking early with a low count is often safer than waiting for gin.']},
  {id:'mancala',slug:'mancala',folder:'table',key:'mancala',title:'Mancala',
    description:'Play Mancala online for free against the computer or a friend on one device. Sow stones, capture and fill your store. No ads or sign-in.',
    about:['This is the store and capture version of Mancala, also called Kalah. Play three computer levels or share one device with a friend.',
      'Look first for a pit that ends exactly in your store. The extra turn can be followed by another one.',
      'An empty pit on your side is useful. Land your last stone there to capture the stones opposite.',
      'Check which of your pits face a capture before you move.',
      'Stones left on your side when the game ends go to your store, so a full side is worth keeping late in the game.']},
  {id:'dots-and-boxes',slug:'dots-and-boxes',folder:'table',key:'boxes',title:'Dots & Boxes',
    description:'Play Dots and Boxes online for free against the computer or a friend. Two board sizes, clear last move and no ads or sign-in.',
    about:['Dots and Boxes is the pencil and paper classic. Choose a board of nine or sixteen boxes and play the computer or a friend on the same device.',
      'Avoid drawing the third side of a box. It hands the next box to your rival.',
      'Count the safe lines left. The player who runs out first has to give boxes away.',
      'When you must give something up, open the shortest chain of boxes.',
      'Near the end, leaving the last two boxes of a long chain can force your rival to open the next one.']},
  {id:'crazy-eights',slug:'crazy-eights',folder:'classics',key:'eights',title:'Crazy Eights',
    description:'Play Crazy Eights online for free with one, two or three computer players. Match suits, call a new suit and no ads or sign-in.',
    about:['Crazy Eights is a quick matching game for the whole family. Choose two, three or four players at the table. The computer plays the other hands.',
      'Save an eight until you are stuck. It can be played on anything.',
      'When you call a suit, choose the one you hold most of.',
      'Change suit when a rival is down to one or two cards.',
      'If two cards fit, play from your longest suit so you keep more ways to match next turn.']},
  {id:'gomoku',slug:'five-in-a-row',folder:'classics',key:'five',title:'Five in a Row',also:'Gomoku',
    description:'Play Five in a Row, also called Gomoku, online for free against the computer or a friend on one device. No ads or sign-in.',
    about:['Five in a Row is also known as Gomoku. Play the computer or pass the device to a friend. Each move is confirmed, so a slip of the thumb does not cost the game.',
      'Start near the middle, where a stone can grow in every direction.',
      'Block a row of three with both ends open straight away. Once it becomes an open four there is no single block.',
      'Look for one stone that builds two threats at once.',
      'Check diagonals before every move. They are the easiest lines to miss.']},
  {id:'morris',slug:'nine-mens-morris',folder:'strategy',key:'morris',title:'Nine Men’s Morris',
    description:'Play Nine Men’s Morris online for free against the computer or a friend. Form mills, slide, fly and capture. No ads or sign-in.',
    about:['Nine Men’s Morris is an old strategy board game also known as Mill or Merels. Play a casual or standard computer, or pass one device between two players.',
      'Spread your pieces while placing them. Points where three lines meet give you more moves later.',
      'Set up two mills that share a piece. Sliding it back and forth can form a mill on every turn.',
      'Do not rush to close the first mill if it leaves your pieces stuck.',
      'A player with three pieces can fly to any open spot, so think ahead before taking the seventh piece.']},
  {id:'dominoes',slug:'dominoes',folder:'dominoes',key:'dominoes',title:'Dominoes',
    description:'Play Dominoes online for free against the computer. Draw or Block rules, one hand or a race to 50, and no ads or sign-in.',
    about:['Play classic two-hand Dominoes against the computer. Pick Draw or Block rules, then play one hand or race to 50 points.',
      'Play heavy tiles early. The dots left in your hand score for the other player.',
      'Doubles fit only one number, so place them when you can.',
      'Keep a mix of numbers in your hand to leave yourself more choices.',
      'When your rival draws or passes, remember the open numbers. They probably do not have them.']},
  {id:'peg-solitaire',slug:'peg-solitaire',folder:'puzzles',key:'peg-solitaire',title:'Peg Solitaire',
    description:'Play Peg Solitaire online for free. 24 marble jumping boards with hints and undo, and no ads or sign-in.',
    about:['Peg Solitaire is a one-player jumping puzzle. Work through 24 boards that grow from five holes across to seven. Your cleared boards are saved on this device.',
      'Work from the edges toward the middle. A marble left alone at the edge is hard to reach.',
      'Think in pairs of jumps. The first often sets up the second.',
      'Try to clear one part of the board at a time.',
      'Use Hint for the next jump, or Undo to go back and try another route.']},
]
const base='https://www.snackpackuniverse.com/play/brain-games/'
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;')
// Old links and bookmarks to a shared page move to the game's own address.
function shared(html,folder){
  const own=pages.filter(p=>p.folder===folder)
  if(!own.length)return html
  for(const p of own)html=html.replaceAll(`href="#${p.key}"`,`href="../${p.slug}/"`)
  const map=Object.fromEntries(own.map(p=>['#'+p.key,p.slug]))
  // Without a hash, each shared page opens its first game.
  map['']=own[0].slug
  return html.replace(/<meta name="robots"[^>]*>/,m=>m+`
<script>{const to=${JSON.stringify(map)}[location.hash];if(to)location.replace('../'+to+'/'+location.search)}</script>`)
}
function page(p,html,withBreadcrumbs){
  const url=base+p.slug+'/',name=escape(p.title)
  const title=`Play ${name}${p.also?` (${p.also})`:''} online for free | SnackPack Arcade`
  const schema={'@context':'https://schema.org','@type':'VideoGame',name:p.title,url,description:p.description,isAccessibleForFree:true,gamePlatform:'Web browser'}
  if(p.also)schema.alternateName=p.also
  html=html.replace('<html lang="en">',`<html lang="en" data-only="${p.key}">\n<head>`)
    .replace(/<meta charset="utf-8" ?\/?>/,m=>m+`\n<base href="../${p.folder}/">`)
    .replace(/<meta name="robots"[^>]*>/,()=>`<title>${title}</title>
<meta name="description" content="${escape(p.description)}">
<link rel="canonical" href="${url}">
<script type="application/ld+json">${JSON.stringify(schema)}</script>`)
    .replace(/<title>[^<]*<\/title>\n(?!<meta name="description")/,'')
    .replace(/\s*<nav[\s\S]*<\/nav>/,'')
    .replace(/<h1>[^<]*<\/h1>/,`<h1>${name}</h1>`)
    .replace(/<main>/,'</head><body>\n<main>')
    .replace(/<\/html>\s*$/,'</body></html>\n')
  html=html.replace(/<\/main>/,()=>about(p)+'</main>')
    .replace('</head>','<link rel="stylesheet" href="../arcade/about.css">\n</head>')
  html=html.replace("</head>",require("./tabletop.cjs").assets(p.slug)+"</head>")
  return withBreadcrumbs(html,`play/brain-games/${p.slug}/index.html`)
}
// Shared by every page with tips under the game.
function about(p){
  const name=escape(p.title),heading=p.also?`${name} <small>(${p.also})</small>`:name
  const [intro,...tips]=p.about
  const more=pages.filter(g=>g.id!==p.id)
  // Rummy 500 has its own page outside Brain Games, so point its relatives there.
  const rummy=/^(?:rummy|gin-rummy|canasta|hand-and-foot)$/.test(p.slug||p.id)?'<a href="/play/rummy-500/">Rummy 500</a> · ':''
  const {ways,freeLine}=require('./brain-ports.cjs')
  return `${p.web?'':freeLine+ways(p.slug,require('./web-tables.cjs'))}<section class="about-game" aria-labelledby="about-game">
<h2 id="about-game">About ${heading}</h2>
<p>${escape(intro)}</p>
<h3>Tips</h3>
<ul>${tips.map(t=>`<li>${escape(t)}</li>`).join('')}</ul>
<h3>More classic games</h3>
<p>${rummy}${more.map(g=>`<a href="../${g.slug}/">${escape(g.title)}</a>`).join(' · ')} · <a href="/play/">All games</a></p>
${p.web?'':'<p><a href="/privacy/arcade/">Privacy</a></p>\n'}</section>
`
}
// The file served from a shared folder.
function build(html,folder,withBreadcrumbs){
  const alone=pages.find(p=>p.slug===folder)
  return alone?page(alone,html,withBreadcrumbs):shared(html,folder)
}
module.exports={pages,build,page,about}
