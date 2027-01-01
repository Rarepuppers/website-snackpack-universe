// Rebuild the readable game introductions and hand-picked guides from the website root.
import fs from 'node:fs'
import { ids, names, descriptions, limits, newGame, bots, art } from '../play/together/catalog.js'
import { library } from '../play/library-data.js'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const origin='https://www.snackpackuniverse.com'
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>'
const game=id=>link(library[id][1],library[id][0])
const tips=[
'Draw the outline first. For a bicycle, two circles joined by a triangle are quicker to recognise than carefully shaded handlebars. Skip letters.',
'Draw the clue you received, then hand it on without explaining it. If the clue says flying fish, give the fish unmistakable wings. Compare the final guess with the original.',
'Hold the screen towards the others. Start with a broad question like “Am I alive?” before asking for a specific name.',
'Ask a yes or no question that separates the remaining faces into two roughly equal groups. Save a direct guess until only a few faces fit.',
'Give one clue that fits the shared word without saying it. For a lighthouse, try “coast” instead of “tall tower”. Listen for a clue that fits almost anything.',
'Describe a sound or smell you would notice at the location. If you hear both waves and ticket machines, ask what someone would wear there.',
'Keep track of who each player suspected before the vote. When you have an inspection, use it on a player whose answer could resolve two competing stories.',
'Write a convincing definition alongside the real one. Match the style of a short dictionary entry. Vote for the meaning you think is genuine.',
'Connect two words of your colour with a clue, then check whether it also suggests the skull. A safe clue for one word can be better than a risky pair.',
'Estimate before guessing. For seconds in a day, start with 24 hours and multiply by 60 twice. Compare the estimates after the reveal.',
'Place a clue between the two extremes. Between ordinary and magical, a birthday candle might sit near the middle. See how closely your group agrees.',
'Think of the most common answer first. For things that fly, a bird is a better opening guess than a paper lantern.',
'Describe a name without saying it. Agree on a memorable gesture for each answer so your group can recognise it later.',
'Name something in the category beginning with the given letter. For things that fly and O, try owl. Keep a second idea ready.',
'Give clues aloud until someone guesses, then pass the potato straight away. Keep descriptions short because the timer keeps running.',
'Find four colours within nine tries. A solid dot means the right colour in the right position. A hollow dot means it belongs elsewhere. Colours can repeat.',
'Find the missing link between two words. For blue and pie, berry gives blueberry and berry pie. Test both sides before committing.',
'Use the temperature of your guesses to narrow the meaning. If rock is warmer than water, try stone and mountain to separate material from place.',
'Use the continent clue to cut down the possibilities. In South America, start by separating coastal countries from landlocked ones.',
'Choose a starting cell and direction. Cover the star on the opening move, then use a letter already on the board to cross another word.',
'Protect your flag and probe uncertain pieces one square at a time. Higher ranks usually win, but a two can defeat a seven.',
'Place a marble and consider how the rotation changes both diagonals. Check for a line of five after the turn, including your opponent’s lines.',
'Draft a die for your window. Neither its colour nor its number can match a neighbour beside it. Leave at least one legal choice for the tight corners.',
'Complete rows and match the printed dots for bonus points. Check a tile against both its neighbours and the unfinished row before drafting.',
'Join matching landscapes. A single piece that connects two existing patches can do more for your score than starting a new patch.',
'Test one suspect, room and object together. Change only one part on your next attempt so you can tell which part helped.',
'Tap where you want to aim. Longer shots add power. Near a wall, try a short setup shot that leaves a straight line to the cup.'
]
tips[62]='Choose a subject, then lock in an answer. Across the six questions, save time by ruling out one unlikely choice before comparing the rest.'
const later=[
'Spin to earn points and uncover the phrase. Guess a common consonant first, then use the shortest words to work out where vowels belong.',
'Describe the target without saying any of the three forbidden clues. For a familiar object, explain how someone uses it instead of what it looks like.',
'Answer the prompt without revealing identifying details. Match each reply to a player by the choice they made rather than their handwriting or name.',
'Write one short caption about the scene. Give a background detail a surprising role, then vote when the answers appear.',
'Enter a famous name your group will recognise. Use a broad clue about their field before naming a specific achievement.',
'Read the question carefully and give an answer that fits both ideas. For something quiet and terrifying, try a shadow on the stairs.',
'Read each room’s question together before choosing. For a kitchen clue about a seed that pops, picture the snack it becomes.',
'Nominate a scout and compare each mission outcome with the people who took part. A single failed mission rarely identifies the whole team.',
'Choose between the two options privately. Compare the choices after everyone has answered, then ask what would change someone’s mind.',
'Read the prompt and choose the person who fits best. Keep it playful. For a band leader, think about who always starts the singalong.',
'Offer two true statements and one invented one. Keep all three equally specific so the longest answer does not give you away.',
'Act out the prompt without speaking. For riding a bicycle, mime the handlebars first and then the pedals. Move on when someone guesses.',
'Sketch the most recognisable feature before adding detail. For a pizza, start with a slice and a few circles. Compare both drawings when time runs out.',
'Listen to the attack and the tail of the sound. Decide whether it is a single impact or a repeating rhythm before locking in your choice.',
'Partners sit opposite each other. Raise the contract or pass. A contract of two asks for eight tricks, six plus the bid. Count sure winners before bidding.',
'Bid for tricks with your opposite partner. Before choosing trumps, count the strongest cards in that suit and consider what your partner might contribute.',
'Meet the current contract before extending other melds. The first asks for two triples. In later hands, keep consecutive suited cards for runs of four.',
'Build down in alternating colours and race to the shared foundations. Move a red six onto a black seven if doing so exposes a hidden card.',
'Pass one card left while collecting four of a kind. When the first spoon goes, take one quickly even if you have yet to complete your own set.',
'Work with your partner to empty your hands. Keep a run of five together when you can. Save a bomb for a turn that really needs to change hands.',
'Split thirteen cards into three hands. Put the weakest three cards in front, then check that the back hand is at least as strong as the middle.',
'Fill positions from ace to ten. A four belongs in the fourth slot. A king is wild, so use it to uncover a new card.',
'Discard a rank and draw a replacement. You can call Yaniv at seven points or below, but a rival may already have a lighter hand.',
'Capture table cards that add to a card in your hand. A seven can collect a three and a four. Trail a card if you cannot make a useful capture.',
'Bid your own trick target while scoring with your partner. Hearts are trump, so count them before promising a long run of tricks.',
'Roll up to three dice and move chips as shown. A player with no chips can receive one again. The last player holding chips wins.',
'Reach camp in six stages. Compare the fuel and snacks needed for each route before voting. Leave a reserve for the last stretch.',
'Prepare ingredients in the displayed order to finish five plates. Call out the next ingredient while a teammate finishes the current step.',
'Plan a route to collect four treats and reach the exit within the step budget. Count the return path before taking a detour.',
'Find the four islanders and get to the boat before running out of steps. Find the most distant rescue first and work back towards the shore.',
'Tap to fire. A shot can bank off a rail, so try aiming beside an obstacle. Three hits disable a tank.',
'Race to space 36. A ramp adds three spaces, but check the landing spot for bumps before steering towards it.',
'Draft five scoops and roll for points. Repeating a flavour adds two, so compare that guaranteed bonus with the value of a new flavour.',
'Solve the clues together. For three drawers with three keys each, multiply before answering. Agree on the answer before spending an attempt.'
]
later.forEach((t,i)=>tips[63+i]=t)
tips[127]='Draw two and build books of seven equal ranks with your partner. Twos and jokers are wild. Keep more natural cards than wild cards in a meld.'
tips[128]='Sow anticlockwise from your bottom row. A last seed that brings an opposing pit from one seed to two can capture both. Keep collecting backwards through pairs and triples, but never empty the opposing row. Aim for 25 seeds.'
tips[129]='Put each space exploration milestone in chronological order. The first Moon landing came before the launch of Hubble. Agree on those anchors before placing less familiar events.'
const picks=[
['free-card-games','Free online card games without ads','Start with Rummy 500 against the computer, deal a private hand of Thirteen with friends, or play a patient solo game.','rummy-500 thirteen hearts solitaire shanghai-rummy hand-and-foot','For the shortest explanation, try Thirteen. Match the previous combination with a higher one or pass. For a running score across hands, try Rummy 500. Shanghai changes the meld you need each round. Hand and Foot needs four people.'],
['board-games-with-friends','Online board games to play with friends','Plan a quiet head-to-head match or draft tiles together. These Game Night tables work on a shared device or in a private room.','oware rotating-marbles stained-glass mosaic-workshop four-seasons hidden-armies','For two players with no hidden information, choose Oware. For three or four, choose a tile draft. If you pick Hidden Armies, keep the screen private during setup.'],
['two-player-browser-games','Two-player browser games','Share a screen for a quick duel or open a private room for a longer match. Choose by the kind of decisions you both enjoy.','oware mystery-faces double-solitaire rotating-marbles secret-mansion tabletop-mini-golf','Start with Mystery Faces if you prefer questions to calculations. Double Solitaire rewards quick moves. Oware gives both players time to think. For a tiebreaker, try a hole of mini golf.'],
['family-game-night','Family game night online','Move from a simple guessing game to a shared challenge. Pick a game that fits the number of people at the table.','snack-charades sound-detective snackpack-road-trip island-rescue tabletop-mini-golf great-oak-timeline','Start with a mime so everyone learns the controls. Groups of up to six can plan a route in Road Trip. If the room is noisy, swap Sound Detective for a visual game. Share private room links only with people you know.'],
['online-party-games','Online party games without downloads','Find a party game for loud groups, quiet players, or friends joining from different places. No one needs an account.','snack-charades doodle-dash forbidden-words would-you-rather bluff-dictionary snack-impostor','For a voice call use Forbidden Words. If talking is tricky, try Doodle Dash. Save Bluff Dictionary for a group comfortable writing short definitions. Skip prompts that would reveal anything personal.'],
['free-solitaire-games','Free solitaire games online','Find the right solo card puzzle for your break. Choose an open deal for planning or a short clearing game for a quick round.','solitaire freecell spider-solitaire tripeaks pyramid golf-solitaire','In FreeCell you can see every card. Look for the buried aces before moving. In Spider, aim for a complete sequence. In Pyramid, look for pairs that total thirteen. In TriPeaks, consider which move will expose the next card.'],
['traditional-games','Traditional games from around the world','Try a West African sowing game, a Vietnamese shedding game and a partnership card game from China. Learn one move at a time.','oware thirteen guandan go backgammon mahjong','Start with Oware for counting and captures. Thirteen is about emptying a hand, while Guandan adds a partner. Compare Go and backgammon for two very different ways of controlling space. Our browser rules may differ from local versions.'],
['one-device-games','Games to play on one device','Take turns on one phone or tablet. These games work best when the next player can take the screen without seeing a private clue.','snack-charades scribble-relay oware mystery-faces tabletop-mini-golf secret-mansion','Choose One device and set the number of players. When a pass screen appears, hand over the phone before pressing Ready. For a device that stays on the table, try Oware or golf instead of a game with secret roles.']
]
const reads=[
['rummy-500-scoring','Rummy 500 rules and scoring','Learn the draw, meld and discard sequence, then check a worked score using the Arcade rules.','rummy-500 shanghai-rummy gin-rummy',[
['Play a turn','Draw from the stock or discard pile. A set contains at least three cards of one rank. A run has at least three consecutive cards of one suit. Lay down melds or extend a meld already on the table, then discard. When taking a buried discard, use the chosen card immediately and take the cards above it too.'],
['Score a hand','Score the cards you laid down, including cards you added to another player’s meld. Subtract cards left in hand. Count aces as 15, tens and face cards as 10 and other cards at face value. On this table an ace runs low, so A–2–3 works and Q–K–A does not.'],
['Try the arithmetic','You played three eights and added a nine to a run. That gives you 33. An ace and a four still in hand cost 19. You score 14 for the round. The usual match target is 500.']],'Check another hand','/play/rummy-500/#score-calculator'],
['rummy-500-vs-gin-rummy','Rummy 500 vs Gin Rummy','Both use sets and runs. The difference is when you reveal cards, how the discard pile works and what ends a hand.','rummy-500 gin-rummy shanghai-rummy',[
['Choose an open table','In Rummy 500, you can put down melds as you go and extend another player’s run. An exposed five, six and seven of hearts gives you somewhere to play the eight. You score the value of your own contributions.'],
['Choose a hidden hand','In classic two-player Gin Rummy, you keep melds private until the hand ends. Unmatched cards are deadwood. A low enough deadwood value lets you knock. Finish with no deadwood for gin. Aces normally count one here.'],
['Try the same decision','A king you cannot use costs ten points in either game. In Rummy 500 check the table for a place to lay it off. In Gin consider whether discarding it would help your opponent before you knock.']]],
['how-to-play-oware','How to play Oware','Learn the sowing direction, practise a capture and avoid leaving the other player without a move.','oware rotating-marbles four-seasons',[
['Read the board','Each player controls six pits. Start with four seeds per pit. Choose a nonempty pit on your side, take all its seeds and drop one into each following pit anticlockwise. Skip the original pit if you circle the board.'],
['Count backwards','Suppose your last seed lands in an opposing pit with one seed. It now holds two. Capture them, then look one pit back. If that opposing pit has three, take those too. Stop at the first pit that is not an opposing pair or triple.'],
['Keep both sides playing','A capture that would empty the other row is withheld. If the other row is empty, feed it when you can. Count the landing pit before choosing the biggest pile. Aim for 25 of the 48 seeds.']]],
['card-games-with-friends','Free card games to play with friends','Choose a table by headcount, then decide whether you want a partner, a race or a game of collecting sets.','thirteen double-solitaire shanghai-rummy contract-bridge hand-and-foot',[
['Two players','Try Double Solitaire for speed or a private Thirteen table for alternating turns. If you are teaching Thirteen, play the first hand with singles before discussing longer runs.'],
['Three or four players','Choose Shanghai Rummy for a shared target that changes between rounds. For exactly four people, try Bridge for bidding or Hand and Foot for building books together.'],
['Invite the table','In Thirteen use the online table menu and share the invitation privately. In Game Night create a room, invite your group and check everyone has a seat before starting. Keep the room code out of public posts.']]],
['host-online-game-night','How to host an online family game night','Set up a private table, settle on a first game and keep everyone involved across phones and computers.','snack-charades would-you-rather island-rescue oware',[
['Before you invite','Count the players and check the game’s seat range. Pick a shared device for one room or a private live room for several homes. For games that need speech or gestures, arrange a separate voice or video call.'],
['Run a practice round','Have one person host. Send the invitation privately and check everyone can see the table. Start with a simple choice game and explain whose turn it is before starting a timed game.'],
['Change the pace','Follow a noisy guessing game with a cooperative rescue. If only two players remain, switch to Oware. Close the room when everyone has finished.']],'Choose a Game Night table','/play/together/'],
['browser-games-no-sign-up','Free browser games without ads or registration','Play straight from a link. Choose a solo puzzle, a computer opponent or a private table with friends.','2048 minesweeper rummy-500 thirteen oware word-search',[
['For a few spare minutes','In 2048, keep your largest tile in one corner and aim to combine the tiles next to it. In Minesweeper, look for a revealed number with exactly that many covered neighbours before guessing.'],
['For a longer game','Try Rummy 500 against the computer to practise scoring. For a friend on another device, choose Thirteen and send a private invitation. Oware works well when you want to share one screen.'],
['What do I need?','Use a modern browser and a connection to load the game. Live rooms need an active connection. A profile is optional. Local records can disappear if you clear your browser data.']]]
]
import {withBreadcrumbs} from './lib/breadcrumbs.mjs'
const read=p=>fs.readFileSync(p,'utf8')
const write=(path,html)=>fs.writeFileSync(path,withBreadcrumbs(html,path))
function block(html,htmlBlock,before){
 const b='<!-- game-guide -->'+htmlBlock+'<!-- /game-guide -->'
 const marker=/<!-- game-guide -->[\s\S]*?<!-- \/game-guide -->/
 if(marker.test(html))return html.replace(marker,()=>b)
 if(!html.includes(before))throw Error('Missing '+before)
 return html.replace(before,()=>b+before)
}
const pages=[...picks,...reads]
const guide=i=>link('/guides/'+pages[i][0]+'/',pages[i][1])
const night=ids.map((_,i)=>i).filter(newGame)
function seats(i){
 const [a,b]=limits(i)
 return (a===b?a:a+'–'+b)+' players'
}
const groups=[[0,1,2,12,14,64,74,75],[3,4,5,6,7,8,25,65,66,67,68,70,71,72,73],[9,10,11,13,15,16,17,18,19,62,63,69,76,129],[20,21,22,23,24,128],[26,88,93,94,95],[77,78,79,80,81,82,83,84,85,86,87,127],[89,90,91,92,96]]
for(const i of night){
 const id=ids[i],path='play/together/'+id+'/index.html',label=esc(names[i])
 const title='Play '+label+' Online Free'+(i===128?' – Oware Mancala':'')+' | '+seats(i)
 const group=groups.find(g=>g.includes(i)), pos=group.indexOf(i)
 if(!tips[i])throw Error(id)
 const others=[1,2,3].map(k=>game(ids[group[(pos+k)%group.length]])).join(' · ')
 const minutes=group===groups[5]?'20–40':group===groups[3]?'10–20':'5–10'
 const quick='<details class="night-guide"><summary>How to play '+label+' · '+seats(i)+'</summary><p>'+esc(descriptions[i])+'</p><h2>Try this first</h2><p>'+esc(tips[i])+'</p><h2>How many people can play?</h2><p>'+seats(i)+'. '+(bots.includes(i)?'You can add a computer opponent. ':'')+'Choose One device to share a screen or invite friends to a private room. Allow '+minutes+' minutes for a first session. Longer matches can take more time.</p><h2>Do we need accounts?</h2><p>No. Play free in your browsers, with no ads. Share your room link only with people you know.</p><p>'+guide(i===128?10:group===groups[5]?11:12)+'</p><h2>Try next</h2><p>'+others+'</p></details>'
 let html=read(path).replace(/<title>.*?<\/title>/,'<title>'+title+'</title>').replace(/"playMode":\s*\[.*?\]/,'"playMode": '+JSON.stringify(limits(i)[0]===1||bots.includes(i)?['MultiPlayer','SinglePlayer']:['MultiPlayer']))
 write(path,block(html,quick,'<footer>'))
}
const hub='play/together/index.html'
write(hub,block(read(hub),'<details class="night-guide"><summary>Find a table by player count</summary><p>'+guide(12)+'</p>'+groups.map((group,k)=>'<h2>'+['Drawing and acting','Hidden roles and talking','Words and quizzes','Strategy boards','Tabletop games','Card tables','Cooperative adventures'][k]+'</h2><p>'+group.map(i=>game(ids[i])+' ('+seats(i)+')').join(' · ')+'</p>').join('')+'</details>','<footer>'))
const template=read('guides/play-thirteen-with-friends/index.html')
const mast=template.slice(template.indexOf('<header class="topbar"'),template.indexOf('<main class="field-guide">'))
const foot=template.slice(template.lastIndexOf('<footer'))
for(const [i,[slug,title,desc,choices,copy,cta,target]] of pages.entries()){
 const path='guides/'+slug+'/',url=origin+'/'+path, list=choices.split(' ')
 const intro=Array.isArray(copy)?copy:[['How to choose',copy]]
 const items=list.map(id=>{
  const g=ids.indexOf(id),nightGame=g>=0&&newGame(g)
  const [name,href]=library[id]
  const details=nightGame?seats(g)+' · '+descriptions[g]:read('.'+href+'index.html').match(/<meta name="description" content="([^"]+)"/)?.[1]?.split('. ')[0]?.replace(/&amp;/g,'&')||'Open the game in your browser.'
  return '<li><strong>'+game(id)+'</strong><br>'+esc(details)+'</li>'
 }).join('')
 const artId=list.map(x=>ids.indexOf(x)).find(x=>x>=0&&newGame(x))
 const image=artId==null?'/assets/snackpack-mark-180.png':art[artId]
 const schema={'@context':'https://schema.org','@type':i<8?'CollectionPage':'Article',name:title,headline:title,description:desc,url,image:origin+image,author:{'@type':'Organization',name:'SnackPack Studios'},mainEntity:{'@type':'ItemList',itemListElement:list.map((id,k)=>({'@type':'ListItem',position:k+1,url:origin+library[id][1],name:library[id][0]}))}}
 fs.mkdirSync(path,{recursive:true})
 const headline=esc(title)
 const info=esc(desc)
 const head=template.slice(0,template.indexOf('<!-- /theme:generated -->')+'<!-- /theme:generated -->'.length).replace(/<title>.*?<\/title>/,'<title>'+headline+' | SnackPack</title>').replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+"/g,'$1'+info+'"').replace(/property="og:title" content="[^"]+"/,'property="og:title" content="'+headline+'"').replaceAll(origin+'/guides/play-thirteen-with-friends/',url)
 write(path+'index.html',head+'<link rel="stylesheet" href="/guides/field.css">\n<script type="application/ld+json">'+JSON.stringify(schema)+'</script>\n</head><body>\n'+mast+
 '<main class="field-guide"><header><a href="/play/">SnackPack Arcade</a> · <a href="/guides/">All guides</a><img src="'+image+'" alt=""><h1>'+headline+'</h1><p class="lead">'+info+'</p><p><a class="btn btn-primary" href="'+library[list[0]][1]+'">Play '+esc(library[list[0]][0])+'</a></p></header>'+
 intro.map(([h,p])=>'<section><h2>'+esc(h)+'</h2><p>'+esc(p)+'</p></section>').join('')+
 (target?'<p>'+link(target,cta)+'</p>':'')+'<section><h2>Choose a game</h2><ul>'+items+'</ul></section><section><h2>Keep exploring</h2><p>'+[...new Set([i===8?9:i===9?8:i===10?6:i===12?3:12,(i+1)%8])].map(guide).join(' · ')+'</p></section></main>\n'+foot)
}
const directory='<nav class="shell game-directory" aria-label="Game collections"><h2>Find a game for your table</h2><div>'+picks.map((_,i)=>guide(i)).join('')+'</div><h3>Rules and ideas</h3><div>'+reads.map((_,i)=>guide(i+8)).join('')+'</div></nav>'
for(const path of ['play/index.html','guides/index.html']){
 const css='<link rel="stylesheet" href="/play/directory.css">\n'
 const html=read(path).replace(css,'').replace('<!-- breadcrumbs:generated -->',css+'<!-- breadcrumbs:generated -->')
 fs.writeFileSync(path,block(html,directory,'</main>'))
}
for(const id of ['rummy-500','thirteen']){
 const page='play/'+id+'/index.html'
 fs.writeFileSync(page,block(read(page),'<p class="shell">'+(id==='rummy-500'?guide(8)+' · '+guide(9):guide(11))+'</p>','</main>'))
}
