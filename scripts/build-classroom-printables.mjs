// Run with node scripts/build-classroom-printables.mjs after installing Playwright Chromium.
import { execFileSync } from 'node:child_process';
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const logo = readFileSync("assets/studios-horizontal.webp").toString("base64");
const style = `
*{box-sizing:border-box}
body{margin:0;font:12pt/1.4 Arial,sans-serif;color:#203432}
article{height:var(--height);padding:14mm;display:flex;flex-direction:column;break-after:page}
article:last-child{break-after:auto}
header,footer{display:flex;align-items:center;justify-content:space-between}
header{border-bottom:2pt solid #116359;padding-bottom:7pt;font-size:10pt;font-weight:bold;letter-spacing:1.3pt;color:#135e55}
img{width:94pt}
h1,h2,p{margin:0}
h1{font: bold 28pt Georgia,serif;margin:12pt 0 5pt;color:#173f39}
h2{font-size:14pt;color:#135e55;margin:14pt 0 3pt}
strong{color:#893718}
footer{margin-top:auto;border-top:1pt solid #afc6bd;padding-top:7pt;font-size:9pt}
a{color:#135e55}
table{width:100%;border-collapse:collapse;margin:8pt 0}
td,th{padding:5pt;text-align:left;border-bottom:1pt solid #bbcfc8}
th{font-size:10pt;color:#135e55}
.words{display:grid;grid-template-columns:repeat(3,1fr);gap:7pt;margin:10pt 0}
.words span{border:1pt dashed #64817b;border-radius:7pt;text-align:center;font-size:25pt;padding:9pt 0}
.prompt{border-left:3pt solid #c97737;padding-left:10pt;margin:10pt 0}
.line{height:32pt;border-bottom:1pt solid #96aaa6}
.log td{height:34pt}
.rank{font-weight:bold;font-size:16pt;word-spacing:4pt}
`;
const words = row => '<div class="words">'+row.split(' ').map(w=>'<span>'+w+'</span>').join('')+'</div>';
const pages = [
  ['Teacher notes', 'First sounds together', `
<p>Use these pages alongside the free readers at <a href="https://www.snackpackuniverse.com/read/">snackpackuniverse.com/read/</a>. Choose the stage that matches the sounds your reader knows.</p>
<h2>Plan a five-minute session</h2>
<p><strong>1 minute</strong> &nbsp; Point to the letters on the practice page in a different order. Say the sounds together. Use a short, clean sound for each consonant.</p>
<p><strong>2 minutes</strong> &nbsp; Sweep a finger under each word from left to right. Say the sounds slowly, then blend them together. Try the row again without stopping.</p>
<p><strong>2 minutes</strong> &nbsp; Read the sentence. Ask the question aloud. Return to the story and look for a word from the page.</p>
<h2>Pick a story</h2>
<table><tr><th>Stage</th><th>New sounds</th><th>Read together</th></tr>
<tr><td>1</td><td>s a t p i n</td><td>Tap, Pip!</td></tr>
<tr><td>2</td><td>c e h r m d</td><td>Ten Red Hens</td></tr>
<tr><td>3</td><td>g o u l f b</td><td>Bug in a Cup</td></tr></table>
<h2>Support a reader who pauses</h2>
<p>Cover the last two letters. Say the first sound, uncover the next letter and blend. Add the last sound. Then read the whole word once more.</p>
<h2>Answers for the adult</h2>
<p>Page 2 · Pip sat. Change <b>sat</b> to <b>sit</b> by replacing a with i.<br>Page 3 · The hen is red. Change <b>hen</b> to <b>ten</b> by replacing h with t.<br>Page 4 · The bug is in a cup. Change <b>bug</b> to <b>bag</b> by replacing u with a.</p>
`],
...[
 ['Tap, Pip!', 's a t p i n', 'sat sit sip tip tin pin pat pit tap', 'Pip sat.', 'Who sat?', 'sat', 'sit', 'a', 'i'],
 ['Ten Red Hens', 'c e h r m d', 'hen ten pen cat hat mat red hit dip', 'A red hen ran.', 'What colour was the hen?', 'hen', 'ten', 'h', 't'],
 ['Bug in a Cup', 'g o u l f b', 'bug bag big cup cut fun log fog dog', 'A bug hid in a cup.', 'Where did the bug hide?', 'bug', 'bag', 'u', 'a']
].map(([title,sounds,grid,line,q,first,last,a,b],i)=>['Stage '+(i+1),title,
 '<p><strong>Adult reads the instructions.</strong> Point to each letter and say its sound.</p>'+
 '<p class="rank">'+sounds+'</p><h2>Blend and read</h2><p>Read across each row. Cut out the cards afterwards for another turn.</p>'+words(grid)+
 '<h2>Read the sentence</h2><p class="rank">'+line+'</p><p>'+q+' Say your answer or draw it on the back.</p>'+
 '<h2>Change one letter</h2><p>Start with <b>'+first+'</b>. Swap <b>'+a+'</b> for <b>'+b+'</b>. Write the new word and read it aloud.</p><div class="line"></div>'+
 '<h2>Read it again</h2><p>Choose a word from the cards. Write it here and read it to a partner.</p><div class="line"></div>']),
 ['Reading record','Books we read together',`
<p>Keep this page with your books. After each session, add one word the reader blended and a sound to revisit next time.</p>
<table class="log"><tr><th>Date</th><th>Story</th><th>Word I read</th><th>Next sound</th></tr>
`+'<tr><td></td><td></td><td></td><td></td></tr>'.repeat(9)+`</table>
<h2>Talk about the story</h2>
<p>Who was there? What happened first? What changed at the end? Find a word or picture that helped you decide.</p>
<h2>A line I would like to read again</h2><div class="line"></div><div class="line"></div>`]
];
const cards = [['Standard rules','Thirteen at the table',`
<p>Deal 13 cards to each of four players. The player holding the three of spades opens with it, alone or in a combination. Play passes to the left.</p>
<h2>Low to high</h2>
<p class="rank">3 4 5 6 7 8 9 10 J Q K A 2</p>
<p>Spades &lt; clubs &lt; diamonds &lt; hearts. For equal ranks, compare the highest card in the play.</p>
<h2>Match the type and length</h2>
<table><tr><th>Play</th><th>Example</th><th>What works</th></tr>
<tr><td>Single</td><td>9</td><td>One higher card</td></tr>
<tr><td>Pair or triple</td><td>7 7 or 7 7 7</td><td>Same number of matching ranks</td></tr>
<tr><td>Run</td><td>6 7 8</td><td>At least three consecutive ranks</td></tr>
<tr><td>Double run</td><td>6 6 7 7 8 8</td><td>At least three consecutive pairs</td></tr>
<tr><td>Four of a kind</td><td>5 5 5 5</td><td>All four suits of one rank</td></tr></table>
<p>Runs can mix suits. Neither kind of run includes a 2 in Standard.</p>
<h2>Special replies to twos</h2>
<p>A single 2 can be beaten by a higher-suit 2, four of a kind or three or more consecutive pairs. A pair of 2s can be chopped with at least four consecutive pairs.</p>
<h2>Pass or take the lead</h2>
<p>Passing sits you out for this trick. Once everyone else passes, clear the table. The last player to play leads again. Empty your hand first to win.</p>
<p class="prompt"><strong>Try it.</strong> The table shows two sevens. You hold 8, 8, 9, 10 and K. Only the pair of eights can beat the pair. Passing keeps your 8–9–10 run intact.</p>
`]];
const browser=await chromium.launch();
try {
 const tab=await browser.newPage();
 await tab.emulateMedia({media:"print"});
 for(const [path,topic,items] of [['free-printable-decodable-readers','phonics-pack',pages],['thirteen-tien-len-rules','thirteen-rules',cards]]){
  for(const format of ['A4','Letter']){
   const height=format==='A4'?'296mm':'278mm';
   const url='www.snackpackuniverse.com/guides/'+path+'/';
   const html=items.map(([tag,title,body],i)=>'<article><header><img alt="SnackPack Studios" src="data:image/webp;base64,'+logo+'">'+tag.toUpperCase()+'</header><main><h1>'+title+'</h1>'+body+'</main><footer><a href="https://'+url+'">'+url+'</a><b>'+(i+1)+' / '+items.length+'</b></footer></article>').join('');
   await tab.setContent('<html lang="en"><title>'+items[0][1]+'</title><style>'+style+'@page{size:'+format+';margin:0}body{--height:'+height+';width:'+(format==='A4'?'210mm':'215.9mm')+'}</style><body>'+html+'</body></html>');
   const gaps=await tab.locator('article').evaluateAll(nodes=>nodes.map(n=>n.querySelector('footer').getBoundingClientRect().top-n.querySelector('main').getBoundingClientRect().bottom));
   if(gaps.some(v=>v<5))throw Error(topic+' '+format+' check spacing '+gaps);
   const output = 'guides/'+path+'/'+topic+'-'+format.toLowerCase()+'.pdf';
   await tab.pdf({path:output,preferCSSPageSize:true,printBackground:true,tagged:true});
   execFileSync(process.env.PYTHON || 'python3', ['scripts/print_footers.py', output], {stdio:'inherit'});
  }
 }
} finally { await browser.close(); }
