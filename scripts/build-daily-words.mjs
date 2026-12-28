// Rebuild on macOS (the optional bonus dictionary uses the local web2 word list).
import fs from 'node:fs'
const read=file=>fs.readFileSync(file,'utf8').trim()
const output=(name,data)=>fs.writeFileSync('play/puzzle-kit/'+name+'.js','export default '+JSON.stringify(data)+'\n')
const groups=read('scripts/daily-words.txt').split('\n').map(row=>{
  const [name,words]=row.split('|')
  return [name,words.toUpperCase().split(' ')]
})
output('word-groups',groups)
const vocabulary=[...new Set(read('scripts/square-vocabulary.txt').toUpperCase().split(/\s+/).filter(s=>s.length===4))]
const sort=w=>[...w].sort().join('')
const prefix=new Map()
for(const word of vocabulary){
  for(let i=0;i<4;i++){
    const key=word.slice(0,i)
    if(!prefix.has(key))prefix.set(key,[])
    prefix.get(key).push(word)
  }
}
const squares=[]
function extend(rows){
  const y=rows.length
  if(y===4){squares.push(rows);return}
  for(const word of prefix.get(rows.map(r=>r[y]).join(''))||[]){
    if(!rows.includes(word))extend([...rows,word])
  }
}
extend([])
// Only keep racks with exactly one symmetric arrangement, even allowing nonwords.
function unique(rows){
  let total=0
  const bags=rows.map(s=>[...s])
  function visit(i){
    if(total>1)return
    if(i===16){total++;return}
    const r=Math.floor(i/4),c=i%4
    if(r>c)return visit(i+1)
    for(const ch of new Set(bags[r])){
      if(!bags[c].includes(ch))continue
      bags[r].splice(bags[r].indexOf(ch),1)
      if(r!==c)bags[c].splice(bags[c].indexOf(ch),1)
      visit(i+1)
      bags[r].push(ch)
      if(r!==c)bags[c].push(ch)
    }
  }
  visit(0)
  return total===1
}
let seed=5462
for(let i=squares.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const j=seed%(i+1)
  ;[squares[i],squares[j]]=[squares[j],squares[i]]
}
const bank=[]
for(const rows of squares){
  if(unique(rows))bank.push(rows)
  if(bank.length===512)break
}
output('word-squares',bank)
const roots=`painted painter planet planes planets granite orange oranges orchard archive article central carpet carpets monster teacher thunder station picture islands fragile horizon captain another antlers legends lantern bridge bridges candles sparkle blanket heading bathing playing kitchen lighter flowers friends parking parties jumping pirates crystal gardens dancing spotted berries talking morning forests forest parents balance charger reading rainbow sailing letters climb pocket pockets stories shouted camping drawing diamond squares created journey grocery singing climate sharing harvest country history apricot unusual iceberg muffins musical sunlight explore antique bandage costume tractor theater airport glacier harbour library holiday octopus bicycle acrobat village pleased healthy jacket brightly postcard actions absence mountain greenest helpful orchids amazing shipyard baskets spinster animals teaching cupcake dreams dessert starting landscape springtime painters treetop shadow season sporting nature curious texture college forever umbrella strange thermal peaches basket biscuit noodles feathers quietly snacks travels science vinegar plastic rescued relaxed capital neutral problem closing shuttle sailboat making staple palace public century cooking raising marking shipped driving outside picking welcome balloon chimney carrots contest giant diamonds dolphin hamster chicken seagull lobster leopard giraffe penguin panther sparrow popcorn caramel brownie custard lettuce spinach cabbage parsley pumpkin turnips radishes apricots glasses sweater handbag sandals scarves cushion toaster doorway cabinet bathtub curtain magnets resting turning chasing skating bowling fishing farming wishing magical mystery dragonfly castles unicorn dragons volcano beaches feather sidewalk compass gadgets journal rockets starlit eclipse wonders visitor crayon pencils stapler markers folders flowing scratch closely fortune planted charged warning excited shelter careful factory printer growers produce rewrite charity pathway bakery watches display scoring privacy openers capsule posters docking busiest spoiled crowded imagine details`.toUpperCase().split(' ')
const core=new Set([...vocabulary,...groups.flatMap(g=>g[1]),...roots,...`HEART EARTH TRAIN STONE NOTES STAND STARE APPLE GREEN TREES PLACE PHONE GRAIN PAINT PRINT SHAPE SHEET TREAT LARGE RANGE REACH LIGHT SIGHT STORE LEAST SOUND GAMES SLEEP STEEP SAND STARS SALT BREAD CLEAN WATER CHAIR RAIN PLATE RAISE PLAIN PLANT STEEL PAPER GRASS THREE FIRST HOUSE TABLE SHEEP CLOCK COVER STORY STAGE FLOWER HORSE SHARE BEACH TEACH SHORT SMALL HAPPY STAIR THINK HONEY MONEY TRACK WHEEL POINT POWER PARTY MOUSE GREAT THING PANTS OCEAN AFTER RIVER SNAKE CHASE SEVEN PIECE MUSIC COLOR WATCH READY SPEND DANCE PASTE CHART CLEAR TRAIN STAMP FRUIT STREET OTHER SPARK NEVER TWICE SWEET DREAM START METAL PAIRS CROSS TRUST STICK COAST STRONG ROAST CLOUD SHINE FRIEND WRITE RIGHT CARRY LATER TRAVEL LITTLE TASTE LEARN CHEER DEEPER WORLD CREAM CRANE PLANE LEMON TREE PANDA LEAVES FRESH FAITH DRINK FLOOR CLEAN CLASS PENNY ANGEL ANGLE SOFT SOUTH STORE FINAL SILVER`.split(' ')])
const sets=new Map()
for(const w of roots){
  const alphabet=sort(new Set(w))
  if(alphabet.length===7)sets.set(alphabet,w)
}
const all=[...new Set([...read('/usr/share/dict/web2').split('\n').filter(w=>/^[a-z]{4,12}$/.test(w)).map(w=>w.toUpperCase()),...core])]
const hives=[]
for(const [alphabet,root] of sets){
  const matches=new RegExp('^['+alphabet+']{4,}$')
  const words=all.filter(w=>matches.test(w))
  for(const letter of alphabet){
    const hints=words.filter(w=>core.has(w)&&w.includes(letter)&&w!==root)
    if(hints.length>=8)hives.push([letter,root,hints])
  }
}
const allowed=new Set(hives.map(([,w])=>sort(new Set(w))))
const bonus=all.filter(w=>[...allowed].some(set=>[...w].every(c=>set.includes(c))))
output('honeycomb',{hives,words:bonus.join(' ')})
console.log({groups:groups.length,squares:bank.length,hives:hives.length,words:bonus.length})
