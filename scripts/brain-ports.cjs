// Web editions of existing library games. Keep native Arcade counts unchanged.
const ports=[
  ['ludo','Ludo',2,'Table','#b33c36','parcheesi dice race pass and play','Race four pawns home against the computer or a friend.',
    'Roll a six to leave the yard. Choose a marked pawn to advance clockwise. Landing on an opponent sends it back unless the square has a star. A six earns another roll, but three in a row end your turn. Finish each pawn with an exact roll. On one device, hand over when the active colour changes.'],
  ['speed','Speed',2,'Cards','#176b56','fast cards racing solitaire','Play one rank higher or lower before your rival does.',
    'Choose a card from your hand, then a centre pile. Suits do not matter. An ace can follow a king or a two. Your hand refills from your stock. If nobody can move, the centre cards turn automatically. Empty all 20 cards first. Practice has no rival. Time attack counts plays across deals in one minute.'],
  ['euchre','Euchre',1,'Cards','#145846','bower tricks partner trump','Call trump and win tricks with your partner North.',
    'Order the face-up suit or pass. If everyone passes, choose a different suit. The dealer must call in round two if nobody else does. Follow suit when possible. The jack of trump and the other jack of its colour are the two highest trumps. Win three tricks for one point or all five for two. A lone sweep earns four. Defenders earn two for stopping the makers. First team to ten wins.'],
  ['battleships','Battleships',3,'Logic','#216188','fleet solitaire navy ships logic sea','Locate a hidden fleet using row and column clues.',
    'Numbers give the ship squares in each line. Place the listed lengths in straight lines across or down. Ships cannot touch, even at corners. Choose a tool and tap cells to mark them. Tap again to erase. Water is optional. The fleet is checked automatically.'],
  ['bubble-shooter','Bubble Pop',3,'Arcade','#684899','bubble shooter bubbles colour match','Bank shots off the walls to clear matching bubbles.',
    'Aim above the launcher and release to shoot. Match at least three connected bubbles of one colour to score ten per bubble. Each detached bubble earns twenty. Bank off a wall to reach gaps. Clear the ceiling before the bubbles reach the dashed line. Use the arrow keys to aim and Space or Enter to fire.']
].map(([id,name,volume,category,tint,aliases,description,rules])=>({
  id,name,volume,category,tint,aliases,description,rules,port:true,url:id+'/',
  image:'../../apps/snackpack-brain-games'+(volume===1?'':'-vol-'+volume)+'/assets/game-icons/'+id+(id==='speed'?'.png':'.webp')
}))
const {about}=require('./classic-pages.cjs')
// Other ways to play the same game, on both the parent page and each mode.
// Shown under every game.
const freeLine=`<p class="free-line" style="text-align:center;font-size:14px;margin:12px 0">Free to play · No ads · No sign-up</p>\n`
function ways(id,web){
  const parent=web.find(g=>g.id===id)?.of||id
  const links=web.filter(g=>g.of===parent&&g.id!==id).map(g=>[g.id,g.name])
  if(parent!==id)links.unshift([parent,parentNames[parent]])
  return links.length?`<nav class="ways" aria-label="More ways to play"><b>More ways to play</b> ${links.map(([url,name])=>`<a href="../${url}/">${name}</a>`).join(' · ')}</nav>`:''
}
const parentNames={dominoes:'Dominoes','crazy-eights':'Crazy Eights',mancala:'Mancala','ultimate-tic-tac-toe':'Ultimate Tic-Tac-Toe','yukon-solitaire':'Yukon Solitaire',
  battleships:'Battleships puzzle','bulls-and-cows':'Bulls and Cows',scopa:'Scopa',speed:'Speed',cribbage:'Cribbage',canasta:'Canasta',
  whist:'Whist',euchre:'Euchre',slapjack:'Slapjack',war:'War','hong-kong-mahjong':'Hong Kong Mahjong'}
function page(g,link,web=[]){
  const full=(g.search||g.name)+(g.also?' ('+g.also+')':'')
  const url='https://www.snackpackuniverse.com/play/brain-games/'+g.url
  const extra=g.web?'<script>window.arcadeGames.push('+JSON.stringify({id:g.id,name:g.name,...(g.modes?{modes:g.modes,layout:g.layout||'kit',cards:g.cards}:{})})+(g.of?','+JSON.stringify({id:g.of,name:parentNames[g.of]}):'')+')</script>':''
  const back=g.web?'/play/?back=1#games':'../arcade/'
  const related=g.web?'<a href="/play/">Browse all games</a>':`<a href="../arcade/?vol=${g.volume}">More Vol ${g.volume} games</a>`
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Play ${full} online for free | SnackPack Arcade</title>
<meta name="description" content="${g.description} Play ${g.search?'the '+full:g.name} for free with no ads or sign-in.">
<link rel="canonical" href="${url}">
<link rel="stylesheet" href="../ports/style.css">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'VideoGame',name:g.name,...(g.also?{alternateName:g.also}:{}),url,description:g.description,isAccessibleForFree:true,gamePlatform:'Web browser'})}</script>
<script src="../arcade/catalog.js"></script>${extra}<script src="../arcade/library.js"></script>
${['word-ladder','cryptogram','fifteen-puzzle'].includes(g.id)?'<script src="../../daily-state.js"></script>\n<script src="../daily-board.js"></script>\n':''}<script src="../../game-events.js"></script>
${g.web?'<link rel="stylesheet" href="../ports/web-tables.css">':''}${g.modes?'<link rel="stylesheet" href="../ports/kit.css">':''}${g.about?'<link rel="stylesheet" href="../arcade/about.css">':''}${g.id==='mexican-train'?'<script src="../dominoes/rules.js"></script>':''}${require('./tabletop.cjs').assets(g.id)}</head><body data-game="${g.id}" style="--accent:${g.tint}">
<main>
<header><a class="arcade-return" href="${back}">‹ All games</a><span>${g.web?'SnackPack Arcade':'Brain Games · Vol '+g.volume}</span></header>
<script>${link}</script>${g.web?'<script>arcadeLibrary.remember('+(g.of?JSON.stringify(g.of):'document.body.dataset.game')+')</script>':'<script src="../arcade/return.js"></script>'}
<div class="heading"><img src="../${g.image}" alt="" width="48" height="48"><h1>${g.name}</h1><button id="new" disabled>New game</button></div>
<details><summary>How to play</summary><p>${g.rules}</p></details>
<section aria-label="${g.name} game">
<div id="stats"></div><div id="table"></div>
<div id="status" role="status">Loading game…</div><div id="moves"></div>
</section>
<dialog><form method="dialog"><h2>New ${g.name} game</h2><label>Mode <select id="mode"></select></label><p id="notice"></p><div><button value="cancel">Cancel</button> <button class="primary" value="start">Start game</button></div></form></dialog>
${freeLine}${ways(g.id,web)}${g.about?about({...g,title:g.name}):''}<footer>${related}<a href="/privacy/arcade/">Privacy</a></footer>
</main><script type="module" src="../ports/game.js"></script></body></html>
`
}
module.exports={ports,page,ways,freeLine}
