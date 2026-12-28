import {range} from './kit.js'
import {make} from './boards.js'
export const theme='walnut'
// Each track is a loop of 24 points. The corner arcs sit between groups of six.
const track=n=>{const m=5-n;return [...range(6).map(c=>n*6+c),...range(6).map(r=>r*6+m),...range(6).map(c=>m*6+5-c),...range(6).map(r=>(5-r)*6+n)]}
const tracks=[track(1),track(2)]
function strikes(c,from,paths){
  const out=new Set(),me=c[from]
  for(const t of tracks)t.forEach((p,at)=>{
    if(p!==from)return
    for(const d of [1,-1]){
      let arcs=0,route=paths ? "M"+spot(from) : ""
      for(let k=1,i=at;k<=24;k++){
        const j=(i+d+24)%24
        const corner=Math.floor(i/6)!==Math.floor(j/6)
        if(corner)arcs++
        if(paths){
          const radius=t[0]/6*10.4
          route+=(corner?'A'+radius+' '+radius+' 0 1 '+(d<0?1:0)+' ':'L')+spot(t[j])
        }
        i=j
        const v=t[i]===from?0:c[t[i]]
        if(v===me)break
        if(v){
          if(arcs){
            out.add(t[i])
            if(paths&&!paths.has(t[i]))paths.set(t[i],route)
          }
          break
        }
      }
    }
  })
  return out
}
function moves(c,turn){
  return c.flatMap((v,i)=>{
    if(v!==turn+1)return []
    const r=Math.floor(i/6),x=i%6,out=[...strikes(c,i)].map(j=>[i,j])
    for(const a of [-1,0,1])for(const b of [-1,0,1]){
      const y=r+a,z=x+b
      if((a||b)&&y>=0&&z>=0&&y<6&&z<6&&!c[y*6+z])out.push([i,y*6+z])
    }
    return out
  })
}
const count=(c,p)=>c.filter(v=>v===p+1).length
const spot=i=>[24+i%6*10.4,24+Math.floor(i/6)*10.4]
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  paths(c,from){
    const paths=new Map()
    strikes(c,from,paths)
    return paths
  },
  sides:['Red','Black'],depth:3,limit:50,flip:false,
  start:()=>range(36).map(i=>i<12?2:i>23?1:0),moves,play:(c,[a,b])=>{const n=[...c];n[b]=n[a];n[a]=0;return n},
  over:(c,turn)=>!count(c,turn)?1-turn:!moves(c,turn).length?1-turn:undefined,
  tie:c=>Math.sign(count(c,1)-count(c,0))===0?-1:count(c,0)>count(c,1)?0:1,
  rate:(c,t)=>{
    let hits=0
    c.forEach((v,i)=>{if(v)hits+=(v-1===t?1:-.6)*strikes(c,i).size})
    return (count(c,t)-count(c,1-t))*40+hits*4
  },
  order:(c,m)=>c[m[1]]?1:0,quiet:(a,b)=>a.filter(Boolean).length===b.filter(Boolean).length,score:count,
  tell:(c,m)=>c[m[1]]?'looped round and captured.':'moved.',why:(c,e)=>count(c,e)+' pieces left to '+count(c,1-e)+'.',
  points:c=>c,place:spot,name:i=>'Row '+(Math.floor(i/6)+1)+', column '+(i%6+1),piece:v=>v?{cls:v===1?'coral':'dark',name:v===1?'red piece':'black piece'}:null,
  ask:()=>'Step to a point beside you, or capture by running round a corner loop.',cls:'lined pale',
  back:()=>`<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width=".6">${range(6).map(i=>`<path d="M24 ${24+i*10.4}H76M${24+i*10.4} 24V76"/>`).join('')}</g>${[[1,'#c2552d'],[2,'#1f6f8b']].map(([n,c])=>{const r=n*10.4;return `<g fill="none" stroke="${c}" stroke-width="1.3"><path d="M24 ${24+r}H76M24 ${76-r}H76M${24+r} 24V76M${76-r} 24V76M24 ${24+r}A${r} ${r} 0 1 1 ${24+r} 24M${76-r} 24A${r} ${r} 0 1 1 76 ${24+r}M76 ${76-r}A${r} ${r} 0 1 1 ${76-r} 76M${24+r} 76A${r} ${r} 0 1 1 24 ${76-r}"/></g>`}).join('')}</svg>`,
})
