import {range} from './kit.js'
import {make} from './boards.js'
export const theme='walnut'
// Capital letters are red and move first. Rows run from black's side down to red's.
const rows=['rheagaehr','.........','.c.....c.','s.s.s.s.s','.........','.........','S.S.S.S.S','.C.....C.','.........','RHEAGAEHR']
const worth={r:900,c:450,h:420,e:200,a:200,s:100,g:20000}
const glyphs={R:'俥',H:'傌',E:'相',A:'仕',G:'帥',C:'炮',S:'兵',r:'車',h:'馬',e:'象',a:'士',g:'將',c:'砲',s:'卒'}
const title={r:'chariot',h:'horse',e:'elephant',a:'advisor',g:'general',c:'cannon',s:'soldier'}
const side=v=>v==='.'?-1:v<'a'?0:1
const at=(r,c)=>r<0||c<0||r>9||c>8?-1:r*9+c
const straight=[[0,1],[1,0],[0,-1],[-1,0]],diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]]
function reach(b,i){
  const v=b[i],t=v.toLowerCase(),me=side(v),r=Math.floor(i/9),c=i%9,out=[],add=j=>{if(j>=0&&side(b[j])!==me)out.push(j)}
  const palace=(y,x)=>x>2&&x<6&&(me?y<3:y>6)
  if(t==='r'||t==='c')for(const [a,z] of straight){
    let y=r+a,x=c+z,j,jumped=false
    while((j=at(y,x))>=0){
      if(b[j]==='.'){if(!jumped)out.push(j)}
      else if(t==='r'){add(j);break}
      else if(jumped){add(j);break}
      else jumped=true
      y+=a
      x+=z
    }
  }
  if(t==='h')for(const [a,z] of straight)if(b[at(r+a,c+z)]==='.')for(const s of [1,-1])add(at(r+2*a+(a?0:s),c+2*z+(z?0:s)))
  if(t==='e')for(const [a,z] of diagonal){const y=r+2*a,j=at(y,c+2*z);if(j>=0&&b[at(r+a,c+z)]==='.'&&(me?y<5:y>4))add(j)}
  if(t==='a')for(const [a,z] of diagonal)if(palace(r+a,c+z))add(at(r+a,c+z))
  if(t==='g'){
    for(const [a,z] of straight)if(palace(r+a,c+z))add(at(r+a,c+z))
    // Generals may never face each other on an open file.
    const d=me?1:-1
    for(let y=r+d;y>=0&&y<10;y+=d)if(b[y*9+c]!=='.'){if(b[y*9+c].toLowerCase()==='g')add(y*9+c);break}
  }
  if(t==='s'){
    const d=me?1:-1
    add(at(r+d,c))
    if(me?r>4:r<5){add(at(r,c+1));add(at(r,c-1))}
  }
  return out
}
const play=(b,[x,y])=>{const n=[...b];n[y]=n[x];n[x]='.';return n}
export function check(b,p){
  const g=b.indexOf(p?'g':'G')
  return g<0||b.some((v,i)=>side(v)===1-p&&reach(b,i).includes(g))
}
const loose=(b,p)=>b.flatMap((v,i)=>side(v)===p?reach(b,i).map(j=>[i,j]):[])
const moves=(b,p)=>loose(b,p).filter(m=>!check(play(b,m),p))
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  sides:['Red','Black'],depth:2,limit:120,start:()=>rows.join('').split(''),moves,play,
  over:(b,p)=>moves(b,p).length?undefined:1-p,
  rate(b,p){
    let v=0
    b.forEach((x,i)=>{
      if(x==='.')return
      const t=x.toLowerCase(),me=side(x),r=Math.floor(i/9),far=me?r:9-r,mid=4-Math.abs(i%9-4)
      v+=(me===p?1:-1)*(worth[t]+(t==='s'?far>4?60+mid*12-(far===9?50:0):0:t==='h'?mid*6+Math.min(far,7)*5:t==='r'?(far?18:0)+mid*3:t==='c'?mid*5:0))
    })
    return v
  },
  order:(b,m)=>b[m[1]]==='.'?0:worth[b[m[1]].toLowerCase()]*10-worth[b[m[0]].toLowerCase()],
  quiet:(a,b)=>a.filter(x=>x==='.').length===b.filter(x=>x==='.').length,
  tell:(b,m,n)=>'moved the '+title[b[m[0]].toLowerCase()]+(b[m[1]]==='.'?'':' and took a '+title[b[m[1]].toLowerCase()])+'.'+(check(n,1-side(b[m[0]]))?' Check!':''),
  why:()=>'The general has no escape.',points:b=>b,place:i=>[5.6+i%9*11.1,5+Math.floor(i/9)*10],name:i=>'File '+(i%9+1)+', rank '+(10-Math.floor(i/9)),
  piece:v=>v==='.'?null:{cls:'disc '+(side(v)?'black':'red'),text:glyphs[v],small:title[v.toLowerCase()][0].toUpperCase(),name:(side(v)?'black ':'red ')+title[v.toLowerCase()]},
  ask:(b,p)=>check(b,p)?'You are in check. Protect your general.':'Choose a piece to move.',cls:'lined pale xq',
  back:()=>`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${range(10).map(r=>`M5.6 ${5+r*10}H94.4`).join('')}${range(9).map(c=>c%8?`M${5.6+c*11.1} 5V45M${5.6+c*11.1} 55V95`:`M${5.6+c*11.1} 5V95`).join('')}M38.9 5 61.1 25M61.1 5 38.9 25M38.9 95 61.1 75M61.1 95 38.9 75" fill="none" stroke="currentColor" stroke-width=".45"/></svg>`,
})
