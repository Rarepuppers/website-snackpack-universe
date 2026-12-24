// Go rules, scoring and a tree search. No page code here, so it can run in a worker.
// Points use a border: index (y+1)*(N+2)+(x+1). 0 empty, 1 black, 2 white, 3 edge.
export const KOMI=6.5
const W=n=>n+2
export const at=(n,i)=>(Math.floor(i/n)+1)*W(n)+i%n+1
export const point=(n,p)=>(Math.floor(p/W(n))-1)*n+p%W(n)-1
export function unpack(n,text){
  const b=new Int8Array(W(n)**2).fill(3)
  for(let i=0;i<n*n;i++)b[at(n,i)]=+text[i]
  return b
}
export function repack(n,b){
  let out=''
  for(let i=0;i<n*n;i++)out+=b[at(n,i)]
  return out
}
const mark=new Int32Array(4096),stack=new Int32Array(1024)
let stamp=0
/** Collect a group. Returns its liberties, stopping once `enough` are found. */
function scan(b,w,p,enough,group){
  const colour=b[p],seen=++stamp
  let top=0,free=0,last=0,size=0
  stack[top++]=p
  mark[p]=seen
  while(top){
    const q=stack[--top]
    if(group)group[size]=q
    size++
    for(let d=0;d<4;d++){
      const r=q+(d===0?1:d===1?-1:d===2?w:-w)
      if(mark[r]===seen)continue
      if(b[r]===0){mark[r]=seen;last=r;if(++free>=enough)return {free,last,size}}
      else if(b[r]===colour){mark[r]=seen;stack[top++]=r}
    }
  }
  return {free,last,size}
}
const buffer=new Int32Array(1024)
/** Plays a stone. Returns stones taken, or -1 if it would be suicide. `ko.p` gets the banned point. */
export function place(b,w,p,colour,ko){
  const foe=3-colour
  let taken=0,one=0,open=false
  b[p]=colour
  for(let d=0;d<4;d++){
    const r=p+(d===0?1:d===1?-1:d===2?w:-w)
    if(b[r]===0)open=true
    if(b[r]!==foe)continue
    if(scan(b,w,r,1).free)continue
    const {size}=scan(b,w,r,1,buffer)
    for(let i=0;i<size;i++)b[buffer[i]]=0
    taken+=size
    one=r
  }
  ko.p=0
  if(!taken&&!open&&!scan(b,w,p,1).free){b[p]=0;return -1}
  if(taken===1){
    const g=scan(b,w,p,2)
    if(g.size===1&&g.free===1)ko.p=one
  }
  return taken
}
function eye(b,w,p,colour){
  if(b[p+1]!==colour&&b[p+1]!==3||b[p-1]!==colour&&b[p-1]!==3||b[p+w]!==colour&&b[p+w]!==3||b[p-w]!==colour&&b[p-w]!==3)return false
  let edge=0,bad=0
  for(const r of [p+w+1,p+w-1,p-w+1,p-w-1]){if(b[r]===3)edge=1;else if(b[r]===3-colour)bad++}
  return bad+edge<2
}
/** Plays quick, mostly random moves to the end and fills `own` with +1 black, -1 white. */
function playout(b,n,colour,ko,last,own,seen){
  const w=W(n),free=[]
  for(let i=0;i<n*n;i++)if(b[at(n,i)]===0)free.push(at(n,i))
  let passes=0,moves=0
  const limit=n*n*2.5
  while(passes<2&&moves++<limit){
    let move=0
    if(last&&Math.random()<.9){
      // Take a stone just played into danger, or save our own from capture.
      const g=scan(b,w,last,2)
      if(g.free===1&&g.last!==ko.p)move=g.last
      else for(let d=0;d<4&&!move;d++){
        const r=last+(d===0?1:d===1?-1:d===2?w:-w)
        if(b[r]!==colour)continue
        const own=scan(b,w,r,2)
        if(own.free===1&&own.last!==ko.p){
          let room=0
          for(const q of [own.last+1,own.last-1,own.last+w,own.last-w])if(b[q]===0)room++
          if(room>1)move=own.last
        }
      }
      if(move&&place(b,w,move,colour,ko)<0)move=0
    }
    if(!move){
      for(let len=free.length;len;){
        const i=Math.floor(Math.random()*len),p=free[i]
        if(b[p]===0&&p!==ko.p&&!eye(b,w,p,colour)&&place(b,w,p,colour,ko)>=0){move=p;break}
        free[i]=free[--len]
        free[len]=p
      }
    }
    if(move){
      if(seen&&!seen[move])seen[move]=colour
      passes=0
      // Captures reopen points, so rebuild the list now and then.
      if(moves%24===0){free.length=0;for(let i=0;i<n*n;i++)if(b[at(n,i)]===0)free.push(at(n,i))}
    }else{passes++;ko.p=0;if(moves%24){free.length=0;for(let i=0;i<n*n;i++)if(b[at(n,i)]===0)free.push(at(n,i))}}
    last=move
    colour=3-colour
  }
  let black=0
  for(let i=0;i<n*n;i++){
    const p=at(n,i)
    let c=b[p]
    if(!c){
      const near=[b[p+1],b[p-1],b[p+w],b[p-w]]
      c=near.includes(1)?near.includes(2)?0:1:near.includes(2)?2:0
    }
    const v=c===1?1:c===2?-1:0
    black+=v
    if(own)own[i]+=v
  }
  return black
}
/** How likely each point is to end up black (+1) or white (-1). */
export function ownership(n,text,colour,rounds=200){
  const base=unpack(n,text),own=new Float64Array(n*n)
  for(let i=0;i<rounds;i++)playout(base.slice(),n,i%2?colour:3-colour,{p:0},0,own)
  return Array.from(own,v=>v/rounds)
}
/** Area score: stones on the board plus empty points that touch only one colour. */
export function area(n,text,dead=[]){
  const gone=new Set(dead),b=unpack(n,[...text].map((c,i)=>gone.has(i)?'0':c).join('')),w=W(n)
  const owner=Array(n*n).fill(0),done=new Set()
  for(let i=0;i<n*n;i++){
    const p=at(n,i)
    if(b[p]){owner[i]=b[p];continue}
    if(done.has(p))continue
    const region=[p],near=new Set()
    done.add(p)
    for(let j=0;j<region.length;j++)for(const r of [region[j]+1,region[j]-1,region[j]+w,region[j]-w]){
      if(b[r]===0){if(!done.has(r)){done.add(r);region.push(r)}}
      else if(b[r]!==3)near.add(b[r])
    }
    if(near.size===1)for(const r of region)owner[point(n,r)]=[...near][0]
  }
  const black=owner.filter(x=>x===1).length,white=owner.filter(x=>x===2).length
  return {owner,black,white:white+KOMI}
}
export function group(n,text,i){
  const b=unpack(n,text),list=new Int32Array(1024),{size}=scan(b,W(n),at(n,i),999,list)
  return Array.from(list.slice(0,size),p=>point(n,p))
}
/** Returns the new board text, or null if the move is suicide. */
export function play(n,text,i,colour){
  if(text[i]!=='0')return null
  const b=unpack(n,text),ko={p:0},taken=place(b,W(n),at(n,i),colour,ko)
  return taken<0?null:{board:repack(n,b),taken}
}
/**
 * Monte Carlo tree search. Every try walks down the tree, adds one move and plays
 * it out. `banned` holds points the ko rule forbids. Returns a point or -1 to pass.
 */
export function search({n,board,colour,banned=[],tries=800,time=2500}){
  const base=unpack(n,board),w=W(n),until=performance.now()+time,no=new Set(banned.map(i=>at(n,i)))
  const node=(move,prior=0)=>({move,n:0,w:0,rn:prior?8:0,rw:prior*8,kids:null})
  const grow=(b,c,ko,root,last)=>{
    const kids=[]
    for(let i=0;i<n*n;i++){
      const p=at(n,i)
      if(b[p]||p===ko||root&&no.has(p)||eye(b,w,p,c))continue
      // A little shape sense: stay near stones and off the empty edge.
      const x=i%n,y=Math.floor(i/n),edge=Math.min(x,y,n-1-x,n-1-y)
      let near=0
      for(const r of [p+1,p-1,p+w,p-w,p+w+1,p+w-1,p-w+1,p-w-1])if(b[r]===1||b[r]===2)near++
      let prior=.5+(near?.03:0)-(edge===0?near?.06:.3:edge===1&&!near?.1:edge<=3?-.04:0)
      if(last&&[1,w,w+1,w-1].includes(Math.abs(p-last)))prior+=.05
      kids.push(node(p,prior))
    }
    kids.push(node(0,.2))
    return kids
  }
  const root=node(0)
  let done=0
  for(;done<tries&&(done%16||performance.now()<until);done++){
    const b=base.slice(),ko={p:0},path=[root],seen=new Int8Array(w*w)
    let c=colour,x=root,last=0,passes=0
    for(;;){
      if(!x.kids){
        if(x!==root&&x.n<2)break
        x.kids=grow(b,c,ko.p,x===root,last)
      }
      let top=null,score=-1e9
      const log=Math.log(x.n+1)
      for(const k of x.kids){
        const beta=k.rn/(k.rn+k.n+k.n*k.rn/600+1e-9)
        const v=(1-beta)*(k.n?k.w/k.n:.5)+beta*(k.rn?k.rw/k.rn:.5)+.22*Math.sqrt(log/(k.n+1))
        if(v>score){score=v;top=k}
      }
      if(!top)break
      if(top.move){
        if(place(b,w,top.move,c,ko)<0){x.kids=x.kids.filter(k=>k!==top);continue}
        if(!seen[top.move])seen[top.move]=c
        passes=0
      }else{ko.p=0;passes++}
      last=top.move
      c=3-c
      x=top
      path.push(x)
      if(passes===2)break
    }
    const black=passes===2?score2(b,n):playout(b,n,c,ko,last,null,seen)
    const win=black>KOMI?1:0
    // `who` is the player to move at each node on the path.
    for(let i=0,who=colour;i<path.length;i++,who=3-who){
      const y=path[i],good=who===1?win:1-win
      y.n++
      // A node's value belongs to the player who moved into it.
      y.w+=1-good
      if(y.kids)for(const k of y.kids)if(k.move&&seen[k.move]===who){k.rn++;k.rw+=good}
    }
  }
  const top=root.kids.reduce((a,k)=>k.n>a.n?k:a)
  return {move:top.move?point(n,top.move):-1,win:top.n?top.w/top.n:.5,tries:done}
}
function score2(b,n){
  const {black,white}=area(n,repack(n,b))
  return black-(white-KOMI)
}
