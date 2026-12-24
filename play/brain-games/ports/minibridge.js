import {best,high,names,pack,range,suits,symbol,total} from './kit.js'
import {deck,make,settle,sides,winText} from './trick-base.js'
export const theme='felt'
export const strong=h=>total(h,c=>Math.max(0,high(c)-10))
const strains=['C','D','H','S','N'],need={C:11,D:11,H:10,S:10,N:9},each={C:20,D:20,H:30,S:30,N:30}
const title=x=>x==='N'?'No trump':symbol(x)
const team=s=>s.declarer%2,fit=(s,x)=>[s.declarer,(s.declarer+2)%4].reduce((a,p)=>a+s.hands[p].filter(c=>c.suit===x).length,0)
export function worth(x,game,tricks){
  const goal=game?need[x]:7
  if(tricks<goal)return -50*(goal-tricks)
  return (tricks-6)*each[x]+(x==='N'?10:0)+(game?300:50)
}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  team:p=>p%2,cards:()=>deck(range(13,1)),
  human:(s,p)=>p===0||p===2&&s.declarer===0,active:s=>s.turn,show:s=>s.declarer===null||s.phase==='contract'&&s.declarer?null:(s.declarer+2)%4===0?null:(s.declarer+2)%4,
  deal(n){
    let c,points
    do{
      c=pack()
      n.hands=range(4).map(p=>c.slice(p*13,p*13+13))
      points=n.hands.map(strong)
    }while(points[0]+points[2]===20)
    const t=points[0]+points[2]>20?0:1
    // You always play for your side, so your partner's hand is the open one.
    n.declarer=t?points[1]>=points[3]?1:3:0
    Object.assign(n,{points,trump:null,strain:null,game:false,phase:'contract',turn:n.declarer,log:'High-card points: you '+points[0]+', Panda '+points[1]+', Beakon '+points[2]+', Honey '+points[3]+'.'})
  },
  moves:()=>strains.flatMap(x=>['part-'+x,'game-'+x]),
  move(n,m,p){
    n.strain=m.slice(5)
    n.game=m.startsWith('game')
    n.trump=n.strain==='N'?null:n.strain
    n.phase='play'
    n.turn=(p+1)%4
    n.log=(p?names[p]+' plays ':'You play ')+title(n.strain)+' and '+(p?'needs ':'need ')+(n.game?need[n.strain]:7)+' tricks.'
  },
  think(s){
    const x=best([...suits],y=>fit(s,y)+('HS'.includes(y)?.5:0)),n=s.points[s.declarer]+s.points[(s.declarer+2)%4]
    if(fit(s,x)>=8&&('HS'.includes(x)||n<25))return ('HS'.includes(x)&&n>=25?'game-':'part-')+x
    return n>=25?'game-N':'part-N'
  },
  end(n){
    const t=team(n),got=n.tricks[t]+n.tricks[t+2],v=worth(n.strain,n.game,got)
    n.last=[n.tricks[0]+n.tricks[2],n.tricks[1]+n.tricks[3]]
    n.scores[v>0?t:1-t]+=Math.abs(v)
    n.log=sides[t]+' won '+got+' tricks in '+title(n.strain)+(v>0?' and score '+v+'.':', '+(-v/50)+' short.')
    settle(n,n.mode==='hand'||n.round>=3,winText(n,sides))
  },
  wide:true,middle:s=>title(s.strain)+(s.game?' game':''),label:m=>title(m.slice(5))+(m.startsWith('game')?' game · '+need[m.slice(5)]:' · 7'),
  ask:()=>'Choose the suit and how many tricks to aim for. Game scores 300 extra.',centre:(s,k,row)=>k.text(row,s.log,'k-note'),
  note:(s,p)=>s.points[p]+' HCP'+(p===2?' · partner':''),stat:s=>s.mode==='match'?'Deal '+(s.round+1)+'/4':'',info:s=>'Tricks · Us '+(s.tricks[0]+s.tricks[2])+' · Them '+(s.tricks[1]+s.tricks[3])+'  |  Points '+s.scores.join(' – '),detail:(s,i)=>s.last[i]+' tricks',
})
