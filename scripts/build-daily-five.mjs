import {withBreadcrumbs} from './lib/breadcrumbs.mjs'
import fs from 'node:fs'
import {additions} from './phase-five.mjs'
const games=[
  ['train-tracks','Train Tracks','Lay one railway from A to B. Match the numbers along both edges.','Tap or drag from A through neighbouring squares. Each number counts the track squares in that row or column, including both stations. Follow the fixed brass sections, with no crossings or branches. Tap an earlier square to rewind.','Start with a full row or column. A total of six means the train visits every square in that line.','https://innoludic.com/puzzle/2015-04-30-14-01-59/train-tracks.html','Classic logic format. Our edition uses a continuous route and verified unique boards.'],
  ['word-groups','Word Groups','Find four sets of four words that share a connection.','Choose four words and press Check group. A match reveals the link. Try as many combinations as you like. Some groups share a meaning and others share a word that goes before or after them.','Try saying each word with the same ending. If it works for three, look for a fourth.','https://www.freewordpuzzle.com/word-groups/','A common category puzzle. Original vocabulary pools, a reusable hint and unlimited guesses.'],
  ['domino-pairs','Domino Pairs','Fit all 15 dominoes into the garden. Each pair appears once.','Tap two neighbouring squares to join them horizontally or vertically. A ring stands for zero. Use every pair from 0–0 to 4–4 once in either direction. Tap a placed domino to lift it.','Look for a pair with just one possible home. Doubles are a good starting point.','https://www.brain-games.co.uk/game/Domino%20Garden%20-%20Sort%20Puzzle','Traditional Dominosa rules. Avoided a similar garden title for a different sorting game.'],
  ['honeycomb','Honeycomb Words','Make six words of four or more letters. Always use the centre letter.','Tap the honeycomb or type, then press Enter. Reuse letters as often as needed. Every word must include the centre letter. A word using all seven letters earns a golden bee. The puzzle uses a limited English word list, so some names, plurals and uncommon spellings may be missing.','Build on a short word by doubling a letter or adding a familiar ending.','https://apps.apple.com/us/app/honeycomb-word-puzzle/id6446267827','A descriptive honeycomb word game. Our six-word daily uses a hand-selected hint bank and no account.'],
  ['word-squares','Word Squares','Swap letters within each row. Make the same words across and down.','Choose two letters in one row to swap them. Row one must read exactly like column one, and so on. Matching pairs light up. The diagonal stays neutral because each of those letters matches itself.','Look for a letter shared by just two rows. Try it where those rows cross their matching columns.','https://www.clarity-media.co.uk/puzzle-instructions/viewanswer.php?id=how-play-word-square-puzzle','A traditional word square with fixed row racks and unique mirrored solutions.']
]
games.push(...additions)
const origin='https://www.snackpackuniverse.com'
for(const [id,name,goal,rules,tip,source,assessment,example] of games){
  const url=origin+'/play/'+id+'/'
  const img='/play/tiles/'+id+'.webp'
  const examples={
    'train-tracks':['What does a full line tell me?', 'Suppose a row needs six pieces and a column crossing it needs only one. The train has to use their intersection. Mark the other five spaces in that column with a cross. A cross is a note to yourself. You can still lay track over it if you change your mind.'],
    'domino-pairs':['How can I spot a forced domino?', 'Look for the two rings that make the double zero. If only two rings touch, join those before you try the other numbers. Now check the corners. A square with only one free neighbour has to pair with it. The list under the board shows which pieces you have already used.'],
    'word-groups':['What does one word away mean?', 'Three of your picks belong together. Keep a note of the link you suspect and trade one word for another. For example, a group of seasons might seem to include snow, but spring, summer and autumn need winter to finish the set. The puzzle checks against four intended links.'],
    'honeycomb':['Can I use a letter twice?', 'Yes. Imagine a hive with E in the middle and L, T and R among the outside letters. You can make TREE and LETTER even though the hive shows each letter only once. If you find a longer word using every letter, a bee appears next to it in your collection.'],
    'word-squares':['Why do two tiles change colour together?', 'The second letter of row one has to be the first letter of row two. Those tiles face each other across the diagonal. If both show A, you have a match. You may still need to break that match to finish the other rows. The four diagonal letters can move too.']
  }
  const faq=[
    examples[id]||['What is a good first move?',example],
    ['When does the daily puzzle change?', 'Everyone gets the same '+name+' puzzle for each UTC date. The next one opens at midnight UTC. If you still have yesterday’s puzzle open, finish it at your own pace and choose Daily to load today’s board. Only a win on today’s puzzle counts towards today’s streak.'],
    ['Does my progress save?', 'This browser remembers your daily board and your practice board separately. Switch between them whenever you like. Reloading clears the Undo history. Clearing site data or moving to another browser can also remove your saved boards and your best daily result.'],
    ['How do hints affect my result?', 'A hint helps with the next step. You can still finish the challenge and earn your daily tick. Reset takes you back to the starting position and keeps the hint count. Your best daily result is the fewest hints you have used to complete a daily board.'],
    ['Can I play with a keyboard?',id==='honeycomb'?'Type the letters of your word. Backspace removes the last letter and Enter submits the word. Use Tab to reach the other controls.':'Use Tab to reach the board and its controls. Space or Enter activates the selected button. Use Tab to reach Undo, Hint and Reset.'],
    ['What can I share?', 'After solving a board, choose Share result to copy your score or open the share menu on supported devices. Your friends can try the puzzle themselves without seeing the answer. You can also start another practice puzzle while you wait for the next daily challenge.']
  ]
  const schema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
  fs.writeFileSync('play/'+id+'/index.html',withBreadcrumbs(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Play ${name} Online Free | Daily Puzzle · SnackPack</title>
<meta name="description" content="${goal} Play ${name} free with daily and practice boards, hints and local saves. No ads or sign-in.">
<link rel="canonical" href="${url}">
<link rel="icon" href="${img}">
<meta property="og:title" content="${name} · SnackPack Arcade">
<meta property="og:description" content="${goal}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}social.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="../puzzle-kit/puzzles.css?v=5">
<link rel="stylesheet" href="../puzzle-kit/club.css">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'VideoGame',name,url,description:goal,image:url+'social.jpg',gamePlatform:'Web browser',genre:'Puzzle',isAccessibleForFree:true,playMode:'SinglePlayer'},null,2)}</script>
<script type="application/ld+json">${JSON.stringify(schema,null,2)}</script>
<script src="../audio.js" defer></script>
<script src="../game-ui-assets.js" defer></script>
<script src="../store.js" defer></script>
<script>
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{})
</script>
<script defer src="../funnel.js"></script>
<script defer src="../daily-state.js"></script>
<script defer src="../share-result.js"></script>
<script type="module" src="../puzzle-kit/play.js?v=5"></script>
</head>
<body data-no-keyboard-reason="Custom keyboard controls in puzzle-kit/play.js" data-own-save-reason="Separate practice and UTC editions with SnackPackStore best results" data-puzzle="${id}">
<header><a href="../?back=1#games">‹ All games</a><a href="../daily/">Daily challenges</a><button type="button" data-sp-audio-toggle>Sound</button></header>
<main>
<section class="game-stage" aria-label="${name}">
  <div class="cover"><img src="social.jpg" alt="" width="1200" height="630"><div><small id="date">Daily puzzle</small><h1>${name}</h1></div></div>
  <div class="intro">
    <div class="modes"><button id="daily">Daily</button><button id="practice">Practice</button></div>
    <p id="goal">${goal}</p>
    <div class="meter"><span id="bar"></span></div>
    <strong id="score"></strong><span id="clock"></span>
  </div>
  <div class="mat game-board-wrap"><div id="board"><noscript>Enable JavaScript to play.</noscript></div></div>
  <div class="controls">
    <div id="message" role="status"></div>
    <div id="tools"></div>
    <div class="actions"><button id="undo">Undo</button><button id="hint">Hint</button><button id="reset">Reset</button></div>
    <div id="result" hidden></div>
    <details id="rules"><summary>How to play</summary><p>${rules}</p><p>${tip}</p></details>
  </div>
</section>
<p id="save">Free to play. No ads or sign-up. Progress saves in this browser. The daily puzzle changes at midnight UTC.</p>
<!-- related-games:generated -->
<h2>More daily puzzles</h2>
<nav>${games.slice(games.findIndex(g=>g[0]===id)+1).concat(games).slice(0,4).map(([slug,label])=>`<a href="../${slug}/"><img src="../tiles/${slug}.webp" width="52" height="52" alt="">${label}</a>`).join('')}</nav>
<!-- /related-games:generated -->
<section class="questions">
<h2>${name} tips and questions</h2>
${faq.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('\n')}
<p class="funnel-card">For more puzzles on your phone, explore the <a href="/apps/snackpack-brain-games/">SnackPack Brain Games app</a>. ${name} is a browser exclusive.</p>
</section>
</main>
<footer class="foot"><a href="../">SnackPack Arcade</a><a href="/privacy/arcade/">Privacy</a></footer>
<script defer src="/cloudflareinsights.js"
        data-cf-beacon='{"token": "0e57cfb3eb86422ca40e5fac02b1cf94"}'></script>
</body>
</html>
`,'play/'+id+'/index.html'))
  fs.writeFileSync('play/'+id+'/SCORECARD.md',`# ${name}

- Format reference · [Related puzzle](${source}). ${assessment} Descriptive name with SnackPack branding. Original art and puzzle data.
- Browser edition in play/puzzle-kit. Daily and practice use the same deterministic engine. Verify board data and browser controls with the daily puzzle tests.
- Keyboard and touch buttons, visible focus, live feedback, reduced motion and local-only saves. Test narrow layouts and zoom.
- New 144 × 144 arcade tile and 1200 × 630 social image and indexed PNG in play/social. Originals in shared-assets/art-source/${example?'arcade-phase-five':'arcade-dailies-2026-12-28'}. Reuses tabletop textures and share controls.
- Low maintenance for static puzzle banks. Review daily participation and completion after four weeks. Free, ad-free, no sign-in.
`)
}
