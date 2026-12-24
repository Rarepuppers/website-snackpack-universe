import {glyph,names,pack,range} from './kit.js'
import {deck,make,settle,sides,winText} from './trick-base.js'
export const theme='felt'
const order=[2,3,4,5,6,12,11,13,7,1],ranks=[1,2,3,4,5,6,7,11,12,13]
export const points=c=>({1:11,7:10,13:4,11:3,12:2})[c.rank]||0
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  team:p=>p%2,cards:()=>deck(ranks),rank:c=>order.indexOf(c.rank)+1,value:points,
  deal(n){
    const c=pack(1,ranks)
    n.trump=c[39].suit
    n.hands=range(4).map(p=>c.slice(p*10,p*10+10))
    // The dealer owns the last card, which sets trumps.
    n.hands=range(4).map(p=>n.hands[(p+3-n.dealer+4)%4])
    n.turn=(n.dealer+1)%4
    n.log=(n.dealer?names[n.dealer]+' shows ':'You show ')+glyph(c[39])+' for trumps.'
  },
  end(n){
    const us=n.won[0]+n.won[2],them=120-us,up=us>them?0:1,big=Math.max(us,them)
    n.last=[us,them]
    if(us!==them)n.scores[up]+=big===120?4:big>90?2:1
    n.log='Card points '+us+' – '+them+'.'
    if(n.mode==='hand')n.result=us===them?'A draw, 60 points each.':sides[up]+' win'+(up?'. ':'! ')+big+' – '+(120-big)+'.'
    else settle(n,Math.max(...n.scores)>=4,winText(n,sides))
  },
  note:(s,p)=>p===2?'partner':'',info:s=>'Card points · Us '+(s.won[0]+s.won[2])+' · Them '+(s.won[1]+s.won[3])+(s.mode==='match'?'  |  Games '+s.scores.join(' – '):''),
  goal:()=>'First to four games wins.',detail:(s,i)=>s.last[i]+' card points',
})
