import {best,glyph,high,names,pack,random,range,who} from './kit.js'
import {auto,beats,follow,hand,led,pace,sorted,table,trumpText,winning} from './tricks.js'
export {auto,pace}
export const theme='felt'
function deal(s){
  const cards=pack(),hands=range(4).map(()=>[])
  for(let i=0;i<52;i++)hands[(s.dealer+1+i)%4].push(cards[i])
  // The last card dealt goes to the dealer and sets trumps.
  return {...s,hands:hands.map(sorted),up:cards[51],trump:cards[51].suit,won:[0,0],trick:[],took:null,seen:[],phase:'play',turn:(s.dealer+1)%4,log:(s.dealer?names[s.dealer]+' turns up ':'You turn up ')+glyph(cards[51])+' for trumps.'}
}
export const start=mode=>deal({mode,dealer:random(4),scores:[0,0],result:''})
export const legal=s=>s.result?[]:s.phase==='between'?['next']:s.phase==='took'?['collect']:follow(s.hands[s.turn],led(s))
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return deal({...s,dealer:(s.dealer+1)%4})
  if(m==='collect')return collect(s)
  const p=s.turn,c=s.hands[p][m]
  const n={...s,turn:(p+1)%4,hands:s.hands.with(p,s.hands[p].filter((_,i)=>i!==m)),trick:[...s.trick,{p,c}],seen:[...s.seen,c.id],log:who(p,'play')+' '+glyph(c)+'.'}
  if(n.trick.length===4){
    n.phase='took'
    n.took=winning(n.trick,s.trump).p
    n.log=who(n.took,'take')+' the trick.'
  }
  return n
}
function collect(s){
  const side=s.took%2,won=s.won.with(side,s.won[side]+1),n={...s,won,trick:[],turn:s.took,phase:'play'}
  if(s.hands.some(h=>h.length))return n
  const up=won[0]>6?0:1,odd=won[up]-6
  n.scores=s.scores.with(up,s.scores[up]+odd)
  n.log=(up?'They':'You')+' won '+won[up]+' tricks and score '+odd+'.'
  if(s.mode==='match'&&Math.max(...n.scores)<5)n.phase='between'
  else n.result=(up?'Panda and Honey win ':'You and Beakon win ')+(s.mode==='match'?n.scores[up]+' – '+n.scores[1-up]:won[up]+' tricks to '+won[1-up])+(up?'.':'!')
  return n
}
export function choose(s){
  const options=legal(s),p=s.turn
  if(s.phase!=='play')return options[0]
  const own=s.hands[p],plain=i=>own[i].suit!==s.trump
  const value=i=>high(own[i])+(plain(i)?0:14)
  // Is anything higher than this card still out there?
  const boss=c=>range(14-high(c),high(c)+1).every(h=>s.seen.includes(c.suit+(h===14?1:h)+'.0')||own.some(x=>x.suit===c.suit&&high(x)===h))
  if(!s.trick.length){
    const length=i=>own.filter(c=>c.suit===own[i].suit).length
    return best(options,i=>boss(own[i])&&plain(i)?60+length(i):length(i)*3-(high(own[i])>10&&!boss(own[i])?high(own[i])*.5:0)-(plain(i)?0:8)-high(own[i])*.1)
  }
  const top=winning(s.trick,s.trump),wins=options.filter(i=>beats(own[i],top.c,s.trump)),low=()=>best(options,i=>-value(i))
  if(!wins.length)return low()
  const ours=top.p%2===p%2,last=s.trick.length===3
  if(ours&&(last||boss(top.c)||high(top.c)>=12&&wins.every(i=>high(own[i])<=high(top.c)+1)))return low()
  if(last)return best(wins,i=>-value(i))
  // Second player keeps a small card unless it holds a sure winner. Third plays high.
  if(s.trick.length===1&&!wins.some(i=>boss(own[i])&&plain(i)))return options.some(i=>own[i].suit===led(s))?low():best(wins,i=>-value(i))
  const suited=wins.filter(i=>own[i].suit===led(s))
  return suited.length?best(suited,value):best(wins,i=>-value(i))
}
export function draw(s,k){
  const over=s.phase==='between'||s.result
  for(let p=1;p<4;p++)k.seat(p,p===2?'Beakon · partner':names[p],{on:s.turn===p&&s.phase==='play'&&!over})
  if(over){
    k.standings(s.result?'Final score':'Hand over',[[0,'You and Beakon',s.won[0]+' tricks',s.scores[0]+' pts'],[1,'Panda and Honey',s.won[1]+' tricks',s.scores[1]+' pts']])
    if(!s.result){k.log(s.log);k.say('First to five points wins.');k.act('Next hand','next','next')}
    return
  }
  table(s,k,trumpText(s.trump))
  k.log(s.log)
  hand(s,k,s.turn===0&&s.phase==='play'?legal(s):[])
  k.box('sc-info','Tricks · Us '+s.won[0]+' · Them '+s.won[1]+(s.mode==='match'?'  |  Points '+s.scores[0]+' – '+s.scores[1]:''))
  if(s.phase==='took')k.say(s.log)
  else if(!s.turn)k.say(s.trick.length?s.hands[0].some(c=>c.suit===led(s))?'Follow suit.':'No card in that suit. Play any card.':'Your lead.')
}
