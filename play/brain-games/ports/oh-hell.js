import {best,glyph,high,names,pack,plural,random,range,total,who} from './kit.js'
import {auto,beats,follow,hand,led,pace,sorted,table,trumpText,winning} from './tricks.js'
export {auto,pace}
export const theme='felt'
const plans={short:[5,4,3,2,1],full:[7,6,5,4,3,2,1,2,3,4,5,6,7]}
function deal(s){
  const cards=pack(),n=plans[s.mode][s.round]
  const hands=range(4).map(()=>sorted(cards.splice(0,n)))
  return {...s,hands,up:cards[0],trump:cards[0].suit,bids:[null,null,null,null],won:[0,0,0,0],trick:[],took:null,phase:'bid',turn:(s.dealer+1)%4,log:(s.dealer?names[s.dealer]+' deals ':'You deal ')+plural(n,'card')+' each.'}
}
export const start=mode=>deal({mode,round:0,dealer:random(4),scores:[0,0,0,0],result:''})
export const size=s=>plans[s.mode][s.round]
export function legal(s){
  if(s.result)return []
  if(s.phase==='between')return ['next']
  if(s.phase==='took')return ['collect']
  if(s.phase==='play')return follow(s.hands[s.turn],led(s))
  const n=size(s),sum=total(s.bids,x=>x||0)
  // The dealer bids last and cannot make the bids match the tricks.
  return range(n+1).filter(b=>s.turn!==s.dealer||sum+b!==n).map(b=>'bid-'+b)
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return deal({...s,round:s.round+1,dealer:(s.dealer+1)%4})
  if(m==='collect')return collect(s)
  const p=s.turn,n={...s,turn:(p+1)%4}
  if(s.phase==='bid'){
    const bid=+m.slice(4)
    n.bids=s.bids.with(p,bid)
    n.log=who(p,'bid')+' '+bid+'.'
    if(p===s.dealer)n.phase='play'
    return n
  }
  n.hands=s.hands.with(p,s.hands[p].filter((_,i)=>i!==m))
  n.trick=[...s.trick,{p,c:s.hands[p][m]}]
  n.log=who(p,'play')+' '+glyph(s.hands[p][m])+'.'
  if(n.trick.length===4){
    n.phase='took'
    n.took=winning(n.trick,s.trump).p
    n.log=who(n.took,'take')+' the trick.'
  }
  return n
}
function collect(s){
  const won=s.won.with(s.took,s.won[s.took]+1),n={...s,won,trick:[],turn:s.took,phase:'play'}
  if(s.hands.some(h=>h.length))return n
  n.scores=s.scores.map((v,p)=>v+(won[p]===s.bids[p]?10+won[p]:0))
  if(s.round<plans[s.mode].length-1){
    n.phase='between'
    n.log=won[0]===s.bids[0]?'You made your bid exactly!':'You bid '+s.bids[0]+' and took '+won[0]+'.'
    return n
  }
  const top=Math.max(...n.scores),first=n.scores.flatMap((v,p)=>v===top?[p]:[])
  n.result=first.includes(0)?first.length>1?'You share first place with '+top+' points.':'You win with '+top+' points!':first.map(p=>names[p]).join(' and ')+(first.length>1?' win':' wins')+' with '+top+' points. You have '+n.scores[0]+'.'
  return n
}
function hope(s,p){
  const own=s.hands[p],n=size(s)
  let sum=0
  for(const c of own){
    const h=high(c),length=own.filter(x=>x.suit===c.suit).length
    if(c.suit===s.trump)sum+=h>=13?.95:h>=11?.7:h>=8?.45:.28
    else sum+=h===14?(length<5?.78:.6):h===13?(length>1?.5:.3):h===12?.22:.04
  }
  return sum*(n<=2?1.1:1)
}
export function choose(s){
  const options=legal(s),p=s.turn
  if(s.phase==='bid'){
    const want=hope(s,p)
    return best(options,m=>-Math.abs(+m.slice(4)-want))
  }
  if(s.phase!=='play')return options[0]
  const own=s.hands[p],need=s.bids[p]-s.won[p]>0
  const power=i=>high(own[i])+(own[i].suit===s.trump?20:0)
  if(!s.trick.length)return best(options,i=>need?(own[i].suit===s.trump||high(own[i])===14?power(i):high(own[i])*.8):-power(i))
  const top=winning(s.trick,s.trump).c,wins=options.filter(i=>beats(own[i],top,s.trump)),lose=options.filter(i=>!wins.includes(i))
  if(need&&wins.length)return best(wins,i=>s.trick.length===3?-power(i):own[i].suit===s.trump&&led(s)!==s.trump?-power(i):power(i))
  if(need)return best(lose,i=>-power(i))
  // Tricks are no longer wanted, so shed the most dangerous card that loses.
  return lose.length?best(lose,power):best(wins,i=>s.trick.length===3?power(i):-power(i))
}
export function draw(s,k){
  const sums=s.phase==='between'||s.result
  for(let p=1;p<4;p++)k.seat(p,names[p]+' · '+(s.bids[p]===null?'–':s.won[p]+'/'+s.bids[p]),{on:s.turn===p&&!sums&&s.phase!=='took'})
  k.stat((s.round+1)+'/'+plans[s.mode].length).setAttribute('aria-label','Hand '+(s.round+1)+' of '+plans[s.mode].length)
  if(sums){
    k.standings(s.result?'Final scores':'Hand '+(s.round+1)+' over',[0,1,2,3].sort((a,b)=>s.scores[b]-s.scores[a]).map(p=>[p,names[p],'Bid '+s.bids[p]+' · took '+s.won[p],s.scores[p]+' pts']))
    if(!s.result){k.log(s.log);k.say('An exact bid scores ten plus your tricks.');k.act('Next hand','next','next')}
    return
  }
  if(s.phase==='bid'){
    const row=k.box('k-centre')
    k.face(row,s.up)
    k.text(k.box('k-note','',row),trumpText(s.trump))
  }else table(s,k,trumpText(s.trump))
  k.log(s.log)
  const mine=s.turn===0
  hand(s,k,mine&&s.phase==='play'?legal(s):[])
  k.box('sc-info','You · '+(s.bids[0]===null?'no bid yet':'won '+s.won[0]+' of '+s.bids[0])+' · '+s.scores[0]+' pts')
  if(!mine||s.phase==='took')return s.phase==='took'&&k.say(s.log)
  if(s.phase==='bid'){
    const options=legal(s)
    k.say('How many tricks will you win?')
    for(const b of range(size(s)+1))k.act(String(b),options.includes('bid-'+b)?'bid-'+b:null,'bid-'+b,'k-num')
    return
  }
  const need=s.bids[0]-s.won[0]
  k.say(need>0?'You need '+plural(need,'more trick')+'.':need?'Over your bid. Spoil someone else’s.':'Bid made. Now lose the rest.')
}
