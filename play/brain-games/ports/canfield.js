import { deck } from './deck.js'
import { isRed } from './classic.js'

export function start(mode) {
  const stock=deck(), first=stock.pop(), homes=[[],[],[],[]]
  homes['CDSH'.indexOf(first.suit)].push(first)
  return {mode,stock,homes,base:first.rank,reserve:stock.splice(0,13),waste:[],
    cols:Array.from({length:4},()=>[stock.pop()]),moves:0,history:[]}
}
function step(s) {
  const {history,...prior}=s
  return {...structuredClone(prior),moves:s.moves+1,history:[...history.slice(-99),prior]}
}
export function drawCards(s) {
  const n=step(s)
  if(!n.stock.length) n.stock=n.waste.splice(0).reverse()
  else for(let i=0;i<(s.mode==='one'?1:3)&&n.stock.length;i++) n.waste.push(n.stock.pop())
  return n
}
export function move(s,source,dest) {
  const [pile,index]=source
  const cards=(s.cols[pile]||s[pile]).slice(index)
  const c=cards[0]
  if(!c||pile===dest)return
  if(dest>=4) {
    const home=s.homes[dest-4]
    if(cards.length!==1||c.suit!=='CDSH'[dest-4]||home.length===13||
      c.rank!==(s.base-1+home.length)%13+1)return
  } else {
    const top=s.cols[dest].at(-1)
    if(top && (isRed(top.suit)===isRed(c.suit)||c.rank!==(top.rank+11)%13+1))return
    if(!top && s.reserve.length)return
  }
  const n=step(s)
  const from=n.cols[pile]||n[pile]
  ;(dest>=4?n.homes[dest-4]:n.cols[dest]).push(...from.splice(index))
  if(!from.length&&n.cols[pile]&&n.reserve.length)from.push(n.reserve.pop())
  return n
}
export function hint(s) {
  const sources=['reserve','waste',0,1,2,3].flatMap(p=>{
    const a=s.cols[p]||s[p]
    return a.map((_,i)=>[p,i]).filter(([,i])=>s.cols[p]||i===a.length-1)
  })
  for(const d of [4,5,6,7,0,1,2,3])for(const src of sources){
    if(d<4&&!s.cols[d].length&&s.cols[src[0]]&&src[1]===0)continue
    if(move(s,src,d))return [src,d]
  }
}
