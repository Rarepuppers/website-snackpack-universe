import {best,plural,range,shuffle,total} from './kit.js'
export const theme='walnut'
// Each side has a loop of sixteen pits. 0 to 7 is the inner row and 8 to 15 the outer row.
const facing=i=>7-i
export const begin=()=>[0,1].map(()=>range(16).map(i=>i<4?0:2))
export function sow(sides,p,from){
  const next=sides.map(x=>[...x]),me=next[p],foe=next[1-p],path=new Set()
  let hand=me[from],at=from,won=0
  me[from]=0
  for(let laps=1;;laps++){
    while(hand){at=(at+1)%16;me[at]++;hand--;path.add(at)}
    // A relay can cycle forever. Stop with an empty hand, before picking
    // up another pit or capturing seeds that won't get sown.
    if(me[at]===1||laps===400)break
    const i=facing(at)
    // Finishing in an inner pit with seeds takes everything in the two pits opposite.
    if(at<8&&foe[i]){hand=foe[i]+foe[15-i];foe[i]=0;foe[15-i]=0;won+=hand}
    else{hand=me[at];me[at]=0}
  }
  return {sides:next,won,path:[...path]}
}
export const start=mode=>({mode,turn:0,sides:begin(),last:null,path:[],count:0,log:'Choose a pit with at least two seeds.',result:''})
const open=(sides,p)=>range(16).filter(i=>sides[p][i]>1)
export const legal=s=>s.result?[]:open(s.sides,s.turn)
const me=(s,p)=>s.mode==='local'?'Player '+(p+1):p?'Panda':'You'
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const p=s.turn,x=sow(s.sides,p,m),n={...s,sides:x.sides,path:x.path,last:m,turn:1-p,count:s.count+1}
  n.log=me(s,p)+(x.won?' captured '+plural(x.won,'seed')+'.':' sowed round to a stop.')
  const [a,b]=n.sides.map(y=>total(y)),stuck=!open(n.sides,n.turn).length
  if(stuck||n.count>=160){
    const w=stuck?p:a===b?-1:a>b?0:1
    n.result=w<0?'A draw.':(w&&s.mode!=='local'?'Panda wins. ':me(s,w)+(s.mode==='local'?' wins! ':' win! '))+(stuck?'No pit left with two seeds.':a+' seeds to '+b+'.')
  }
  return n
}
function search(sides,p,d,a,b){
  const list=open(sides,p)
  if(!list.length)return -900
  if(!d)return total(sides[p])-total(sides[1-p])+list.length
  for(const m of list){
    const v=-search(sow(sides,p,m).sides,1-p,d-1,-b,-a)
    if(v>a)a=v
    if(a>=b)break
  }
  return a
}
export function choose(s){
  const list=shuffle(legal(s))
  if(s.mode==='easy'&&Math.random()<.3)return list[0]
  return best(list,m=>-search(sow(s.sides,s.turn,m).sides,1-s.turn,s.mode==='easy'?0:s.mode==='sharp'?4:2,-1e4,1e4))
}
export function draw(s,k){
  for(const p of [0,1])k.seat(p,me(s,p)+' · '+total(s.sides[p]),{on:s.turn===p&&!s.result})
  const board=k.box('ow-board hus'),options=!s.turn||s.mode==='local'?legal(s):[]
  // Seeds run anticlockwise for both players.
  for(const [p,list] of [[1,range(8,8)],[1,range(8).reverse()],[0,range(8)],[0,range(8,8).reverse()]])for(const i of list){
    const on=s.turn===p&&options.includes(i),b=k.cell(board,'',{button:true,id:'pit-'+p+'-'+i,move:on?i:undefined,cls:'ow-pit'+(1-s.turn===p&&s.last===i?' from':'')+(1-s.turn===p&&s.path.includes(i)?' sown':'')+(on?' playable':''),label:me(s,p)+', '+(i<8?'inner':'outer')+' pit '+(i%8+1)+', '+plural(s.sides[p][i],'seed')})
    k.text(b,s.sides[p][i]||'','ow-count')
  }
  k.log(s.log)
  if(options.length)k.say((s.mode==='local'?me(s,s.turn)+': c':'C')+'hoose a pit with two or more seeds.')
}
