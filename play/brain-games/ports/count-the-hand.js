import {glyph,pack,plural,range,total} from './kit.js'
import {handScore} from './cribbage.js'
import {subsets} from './scene.js'
export const theme='walnut'
const rounds={ten:10,five:5}
function deal(s){
  const cards=pack()
  return {...s,hand:cards.slice(0,4).sort((a,b)=>a.rank-b.rank),cut:cards[4],crib:s.mode==='ten'&&s.round%3===2,phase:'ask',said:null}
}
export const start=mode=>deal({mode,round:0,right:0,turn:0,result:''})
const pip=c=>Math.min(c.rank,10)
/** Every scoring group, in the order players count them aloud. */
export function explain(hand,cut,crib=false){
  const cards=[...hand,cut],groups=subsets(cards),out=[]
  for(const g of groups)if(total(g,pip)===15)out.push(['Fifteen',g,2])
  for(const g of groups)if(g.length===2&&g[0].rank===g[1].rank)out.push(['Pair',g,2])
  const runs=groups.filter(g=>g.length>=3&&new Set(g.map(c=>c.rank)).size===g.length&&Math.max(...g.map(c=>c.rank))-Math.min(...g.map(c=>c.rank))===g.length-1)
  const long=Math.max(0,...runs.map(g=>g.length))
  for(const g of runs)if(g.length===long)out.push(['Run of '+long,[...g].sort((a,b)=>a.rank-b.rank),long])
  if(hand.every(c=>c.suit===hand[0].suit)){
    if(cut.suit===hand[0].suit)out.push(['Flush',cards,5])
    else if(!crib)out.push(['Flush',hand,4])
  }
  const nob=hand.find(c=>c.rank===11&&c.suit===cut.suit)
  if(nob)out.push(['His nob',[nob],1])
  return out
}
export const answer=s=>handScore(s.hand,s.cut,s.crib)
export const legal=s=>s.result?[]:s.phase==='ask'?range(30):['next']
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m!=='next')return {...s,phase:'show',said:m,right:s.right+Number(m===answer(s))}
  if(s.round+1<rounds[s.mode])return deal({...s,round:s.round+1})
  return {...s,result:s.right+' of '+rounds[s.mode]+' correct'+(s.right===rounds[s.mode]?'. Perfect counting!':'.')}
}
export const choose=s=>s.phase==='ask'?answer(s):'next'
export function draw(s,k){
  k.stat('Hand '+(s.round+1)+' of '+rounds[s.mode])
  k.stat('Correct · '+s.right)
  k.box('sc-info',s.crib?'Crib and starter':'Hand and starter')
  const row=k.box('k-centre')
  s.hand.forEach(c=>k.face(row,c))
  k.face(row,s.cut,{cls:'cut'})
  if(s.phase==='ask'){
    const pad=k.box('ct-pad')
    for(const n of range(30))k.cell(pad,n,{move:n,id:'count-'+n})
    return k.say(s.crib?'What is this crib worth? A crib flush needs all five cards.':'What is this hand worth?')
  }
  const list=k.box('ct-list')
  let sum=0
  for(const [name,g,points] of explain(s.hand,s.cut,s.crib)){
    const line=k.box('ct-line','',list)
    sum+=points
    k.text(line,name)
    k.text(line,g.map(glyph).join(' '))
    k.text(line,sum)
  }
  if(!sum)k.box('sc-info','Nothing scores. Players call this a nineteen hand.',list)
  if(s.result)return
  const n=answer(s)
  k.say(s.said===n?'Correct! '+plural(n,'point')+'.':'It is '+plural(n,'point')+'. You said '+s.said+'.')
  k.act(s.round+1<rounds[s.mode]?'Next hand':'See result','next','next')
}
