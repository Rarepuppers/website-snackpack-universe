import {glyph,names,pack,range} from './kit.js'
import {deck,make,settle,winText} from './trick-base.js'
export const theme='felt'
const red=c=>'DH'.includes(c.suit)
// The ace of hearts is always a trump. Black number cards rank low to high in reverse.
export const suitOf=(c,s)=>c.rank===1&&c.suit==='H'?s.trump:c.suit
const pips=c=>red(c)?c.rank:11-c.rank
export function rank(c,s){
  if(suitOf(c,s)===s.trump){
    if(c.rank===5)return 40
    if(c.rank===11)return 39
    if(c.rank===1&&c.suit==='H')return 38
    if(c.rank===1)return 37
    return c.rank>11?c.rank+20:pips(c)
  }
  return c.rank>10?c.rank+5:c.rank===1?red(c)?0:11:pips(c)
}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  cards:()=>deck(range(13,1)),suitOf,rank,
  deal(n){
    const c=pack()
    n.hands=range(4).map(()=>c.splice(0,5))
    n.trump=c[0].suit
    n.turn=(n.dealer+1)%4
    n.log=glyph(c[0])+' is turned up for trumps.'
  },
  playable(s,all){
    if(!s.trick.length)return all
    const h=s.hands[s.turn],led=suitOf(s.trick[0].c,s),own=all.filter(i=>suitOf(h[i],s)===led)
    if(led!==s.trump)return own.length?all.filter(i=>own.includes(i)||suitOf(h[i],s)===s.trump):all
    // The three best trumps may be held back when a lower trump is led.
    const forced=own.filter(i=>rank(h[i],s)<38||rank(h[i],s)<rank(s.trick[0].c,s))
    return forced.length?own:all
  },
  collect(n,cards,w){n.scores[w]+=5},
  done:s=>s.scores.some(v=>v>=45),
  end(n){n.log='Five points for each trick.';settle(n,n.mode==='hand'||Math.max(...n.scores)>=45,winText(n,names))},
  note:(s,p)=>s.scores[p]+' pts',info:s=>'You '+s.scores[0]+' pts',goal:()=>'First to 45 wins.',detail:(s,i)=>s.tricks[i]+' tricks',
})
