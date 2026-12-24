import {best} from './kit.js'
import {make} from './mahjong-table.js'
import {sevenPairs,splits,suit,tally} from './mahjong-hands.js'
export const theme='felt'
const suits=['dots','bamboo','characters']
const fewest=h=>best([0,1,2],x=>-h.filter(t=>suit(t)===x).length-h.filter(t=>suit(t)===x&&h.filter(y=>y===t).length>1).length*.4)
export function value({tiles,melds,own}){
  const c=tally(tiles),all=tally([...tiles,...melds.flatMap(m=>m.tiles)]),out=[],roots=all.filter(x=>x===4).length
  let n=0
  const add=(name,x)=>{out.push(name);n+=x}
  if(!melds.length&&sevenPairs(c)||!melds.length&&c.every(x=>x%2===0))add('Seven pairs',2)
  else if(splits(c).some(x=>[...x.sets,...melds.map(()=>[0,false])].every(y=>!y[1])))add('All pungs',1)
  if(new Set([...tiles,...melds.flatMap(m=>m.tiles)].map(suit)).size===1)add('One suit',2)
  if(roots)add(roots>1?roots+' fours':'Four of a kind',roots)
  if(own)add('Self-drawn',1)
  return {n:Math.min(5,n),names:out.length?out:['Plain hand']}
}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  kinds:27,many:true,hands:m=>m==='round'?4:1,extra:{pairs:true},
  setup:()=>({void:[null,null,null,null]}),before(s){s.phase='void';s.turn=s.dealer;s.log='Choose a suit to give up.';return true},
  phases:{void:{moves:()=>['void-0','void-1','void-2'],choose:s=>'void-'+fewest(s.hands[0]),
    apply(n,m){n.void=n.hands.map((h,p)=>p?fewest(h):+m.slice(5));n.log='You gave up '+suits[n.void[0]]+'.'},
    draw(s,k){k.say('Which suit will you give up? You must drop it all before you can win.');suits.forEach((x,i)=>k.act(x[0].toUpperCase()+x.slice(1)+' · '+s.hands[0].filter(t=>suit(t)===i).length,'void-'+i,'void-'+i))}}},
  // Tiles from the missing suit go first, and cannot be called or kept.
  must(s,p,h=s.hands[p]){const v=s.void[p];return h.some(t=>suit(t)===v)?t=>suit(t)===v:null},
  banned:(s,p,c)=>s.void[p]!==null&&c.some((x,t)=>x&&suit(t)===s.void[p]),blocked:(s,p,t)=>suit(t)===s.void[p],
  ask:s=>s.hands[0].some(t=>suit(t)===s.void[0])?'Drop your '+suits[s.void[0]]+' first. Tap a tile twice.':'',
  stats:(s,k)=>s.void[0]!==null&&k.stat('No '+suits[s.void[0]]),
  score(s,h){const v=value(h);return {...v,text:2**v.n+(v.n?' points':' point')}},
  pay(s,p,r,from){const v=2**r.n,out=[0,0,0,0];for(let q=0;q<4;q++)if(q!==p&&(from===null?!s.out.includes(q):q===from)){out[q]-=v;out[p]+=v}return out},
})
