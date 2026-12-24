import {best,glyph,names,pack,plural,random,range,suits,symbol,total,who} from './kit.js'
import {auto as trickAuto,led,pace,table,trumpText} from './tricks.js'
export {pace}
export const theme='felt'
// Tens rank just below aces. There are two of every card.
const order=[9,11,12,13,10,1]
export const rank=c=>order.indexOf(c.rank)
const bySuit=(a,b)=>'SHCD'.indexOf(a.suit)-'SHCD'.indexOf(b.suit)||rank(b)-rank(a)
export const counter=c=>[1,10,13].includes(c.rank)?1:0
export const auto=s=>s.phase==='show'?false:trickAuto(s)
function deal(s){
  const cards=pack(2,[1,9,10,11,12,13])
  return {...s,hands:range(4).map(()=>cards.splice(0,12).sort(bySuit)),phase:'bid',bid:0,bidder:null,bids:[null,null,null,null],turn:(s.dealer+1)%4,trump:null,trick:[],took:null,melds:null,won:[0,0],tricks:[0,0],log:(s.dealer?names[s.dealer]+' deals.':'You deal.')+' Bidding starts at 20.'}
}
export const start=mode=>deal({mode,dealer:random(4),scores:[0,0],result:''})
const beats=(a,b,trump)=>a.suit===b.suit?rank(a)>rank(b):a.suit===trump
export const winning=(trick,trump)=>trick.reduce((w,x)=>beats(x.c,w.c,trump)?x:w)
/** Follow suit and beat the best card if you can. With none, trump if you can. */
export function follow(hand,trick,trump){
  const all=hand.map((_,i)=>i)
  if(!trick.length)return all
  const lead=trick[0].c.suit,top=winning(trick,trump).c
  const own=all.filter(i=>hand[i].suit===lead)
  if(own.length){
    const over=own.filter(i=>beats(hand[i],top,trump))
    return over.length&&(lead===trump||top.suit!==trump)?over:own
  }
  const cut=all.filter(i=>hand[i].suit===trump)
  if(!cut.length)return all
  const over=cut.filter(i=>beats(hand[i],top,trump))
  return over.length?over:cut
}
/** Scoring groups in one hand. */
export function meld(hand,trump){
  const n=(r,s)=>hand.filter(c=>c.rank===r&&c.suit===s).length,out=[]
  const runs=Math.min(...[1,10,13,12,11].map(r=>n(r,trump)))
  if(runs)out.push([runs>1?'Double run':'Run',runs>1?150:15])
  for(const suit of suits){
    const pairs=Math.min(n(13,suit),n(12,suit))-(suit===trump?runs:0)
    if(pairs>0)out.push([(suit===trump?'Royal marriage':'Marriage')+' '+symbol(suit),pairs*(suit===trump?4:2)])
  }
  const nines=n(9,trump)
  if(nines)out.push(['Nine of trumps',nines])
  for(const [r,name,value] of [[1,'Aces',10],[13,'Kings',8],[12,'Queens',6],[11,'Jacks',4]]){
    const round=Math.min(...[...suits].map(x=>n(r,x)))
    if(round)out.push([name+' in every suit',round>1?value*10:value])
  }
  const pin=Math.min(n(12,'S'),n(11,'D'))
  if(pin)out.push([pin>1?'Double pinochle':'Pinochle',pin>1?30:4])
  return out
}
const value=list=>total(list,x=>x[1])
export function legal(s){
  if(s.result)return []
  if(s.phase==='between')return ['next']
  if(s.phase==='took')return ['collect']
  if(s.phase==='show')return ['play']
  if(s.phase==='trump')return [...suits].map(x=>'trump-'+x)
  if(s.phase==='play')return follow(s.hands[s.turn],s.trick,s.trump)
  // Each player bids once. A dealer left with no bids must take it for 20.
  if(s.turn===s.dealer&&s.bidder===null)return ['bid-20']
  const from=Math.max(20,s.bid+1)
  return ['pass',...[0,1,2,3,5,8].map(x=>from+x).filter(x=>x<=60).map(x=>'bid-'+x)]
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return deal({...s,dealer:(s.dealer+1)%4})
  if(m==='collect')return collect(s)
  if(m==='play')return {...s,phase:'play',turn:s.bidder,log:(s.bidder?names[s.bidder]+' leads':'You lead')+' the first trick.'}
  const p=s.turn,n={...s}
  if(s.phase==='bid'){
    n.bids=s.bids.with(p,m==='pass'?'pass':+m.slice(4))
    n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+n.bids[p]+'.')
    if(m!=='pass'){n.bid=n.bids[p];n.bidder=p}
    n.turn=(p+1)%4
    if(p===s.dealer){n.phase='trump';n.turn=n.bidder;n.log=(n.bidder?names[n.bidder]+' wins':'You win')+' the bid at '+n.bid+'.'}
    return n
  }
  if(s.phase==='trump'){
    n.trump=m.slice(6)
    n.melds=s.hands.map(h=>meld(h,n.trump))
    n.phase='show'
    n.log=who(p,'call')+' '+symbol(n.trump)+' as trumps.'
    return n
  }
  const c=s.hands[p][m]
  n.hands=s.hands.with(p,s.hands[p].filter((_,i)=>i!==m))
  n.trick=[...s.trick,{p,c}]
  n.turn=(p+1)%4
  n.log=who(p,'play')+' '+glyph(c)+'.'
  if(n.trick.length===4){
    n.phase='took'
    n.took=winning(n.trick,s.trump).p
    n.log=who(n.took,'take')+' the trick.'
  }
  return n
}
export const melded=(s,side)=>value(s.melds[side])+value(s.melds[side+2])
function collect(s){
  const side=s.took%2,last=!s.hands.some(h=>h.length)
  const n={...s,won:s.won.with(side,s.won[side]+total(s.trick,x=>counter(x.c))+Number(last)),tricks:s.tricks.with(side,s.tricks[side]+1),trick:[],turn:s.took,phase:'play'}
  if(!last)return n
  const bidders=s.bidder%2
  // Meld only counts for a team that wins a scoring card.
  const made=[0,1].map(t=>(n.won[t]?melded(s,t):0)+n.won[t]),set=made[bidders]<s.bid
  n.gain=made.map((v,t)=>t===bidders&&set?-s.bid:v)
  n.scores=s.scores.map((v,t)=>v+n.gain[t])
  n.log=(bidders?'Panda and Honey ':'You and Beakon ')+(set?'missed the bid of ':'made the bid of ')+s.bid+' with '+made[bidders]+'.'
  if(s.mode==='match'&&Math.max(...n.scores)<150&&Math.min(...n.scores)>-150)n.phase='between'
  else{
    const [a,b]=n.scores,top=a===b?bidders:a>b?0:1
    n.result=(top?'Panda and Honey win. ':'You and Beakon win! ')+n.scores[top]+' – '+n.scores[1-top]+'.'
  }
  return n
}
function strength(hand,trump){
  const own=hand.filter(c=>c.suit===trump).length
  return value(meld(hand,trump))+own*1.1+total(hand,c=>c.rank===1?1.3:c.rank===10?.4:0)
}
const favourite=hand=>best([...suits],x=>strength(hand,x)+hand.filter(c=>c.suit===x).length*.5)
export function choose(s){
  const options=legal(s),p=s.turn,own=s.hands[p]
  if(s.phase==='trump')return 'trump-'+favourite(own)
  if(s.phase==='bid'){
    if(options.length===1)return options[0]
    // A partner usually adds a few points of meld and tricks.
    const limit=Math.floor(strength(own,favourite(own))+7),partner=s.bidder!==null&&s.bidder%2===p%2
    const bids=options.slice(1).map(x=>+x.slice(4)).filter(x=>x<=limit-(partner?6:0))
    return bids.length?'bid-'+(partner||s.turn===s.dealer?bids[0]:bids[Math.min(1,bids.length-1)]):'pass'
  }
  if(s.phase!=='play')return options[0]
  if(options.length===1)return options[0]
  const power=i=>rank(own[i])+(own[i].suit===s.trump?8:0)
  if(!s.trick.length)return best(options,i=>own[i].rank===1?20-(own[i].suit===s.trump?3:0):-power(i)-counter(own[i])*3)
  const top=winning(s.trick,s.trump),ours=top.p%2===p%2,last=s.trick.length===3
  const wins=options.filter(i=>beats(own[i],top.c,s.trump))
  if(wins.length)return best(wins,i=>last?counter(own[i])*4-power(i)*.3:own[i].rank===1?20:-power(i))
  // Give points to a partner who is winning. Otherwise throw a card worth nothing.
  const safe=ours&&(last||top.c.rank===1||top.c.suit===s.trump&&led(s)!==s.trump)
  return best(options,i=>(safe?counter(own[i])*9:-counter(own[i])*9)-power(i))
}
export function draw(s,k){
  const over=s.phase==='between'||s.result
  for(let p=1;p<4;p++)k.seat(p,names[p]+(p===2?' · partner':'')+(s.phase==='bid'&&s.bids[p]!==null?' · '+s.bids[p]:''),{on:s.turn===p&&!over&&s.phase!=='took'&&s.phase!=='show',idle:s.phase==='bid'&&s.bids[p]==='pass'})
  if(over){
    k.standings(s.result?'Final score':'Hand over',[0,1].map(t=>[t,t?'Panda and Honey':'You and Beakon','Meld '+melded(s,t)+' · tricks '+s.won[t],s.scores[t]+' pts']))
    k.log(s.log)
    if(!s.result){k.say('First to 150 wins. This hand: '+s.gain[0]+' and '+s.gain[1]+'.');k.act('Next hand','next','next')}
    return
  }
  const mine=s.turn===0
  if(s.phase==='show'){
    const list=k.box('pn-melds')
    for(const p of [0,2,1,3]){
      const row=k.box('ct-line','',list)
      k.text(row,names[p])
      k.text(row,s.melds[p].map(([name,v])=>name+' '+v).join(', ')||'No meld')
      k.text(row,value(s.melds[p]))
    }
    k.box('sc-info','You and Beakon '+melded(s,0)+' · Panda and Honey '+melded(s,1))
  }else if(s.phase==='play'||s.phase==='took')table(s,k,trumpText(s.trump))
  else{
    const centre=k.box('pn-bid')
    k.text(centre,s.bidder===null?'No bids yet':'Top bid '+s.bid+' · '+names[s.bidder],'pr-title')
  }
  k.log(s.log)
  const options=mine?legal(s):[],row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,move:options.includes(i)?i:undefined}))
  if(s.melds)k.box('sc-info','Bid '+s.bid+' · '+names[s.bidder]+'  |  Us '+(melded(s,0)+s.won[0])+' · Them '+(melded(s,1)+s.won[1]))
  if(s.phase==='show'){k.say('These groups score now. Then play for the tricks.');return k.act('Play the hand','play','play')}
  if(s.phase==='took')return k.say(s.log)
  if(!mine)return
  if(s.phase==='bid'){
    const suit=favourite(s.hands[0])
    k.say('Your best meld is '+plural(value(meld(s.hands[0],suit)),'point')+' with '+symbol(suit)+' trumps. Tricks add up to 25.')
    for(const m of options)k.act(m==='pass'?'Pass':m.slice(4),m,m,m==='pass'?'':'k-num')
  }else if(s.phase==='trump'){
    k.say('Choose trumps.')
    for(const x of suits)k.act(symbol(x)+' '+value(meld(s.hands[0],x)),'trump-'+x,'trump-'+x,'k-pick'+('DH'.includes(x)?' warm':''))
  }else k.say(!s.trick.length?'Your lead.':s.hands[0].some(c=>c.suit===led(s))?'Follow suit, and beat the top card if you can.':s.hands[0].some(c=>c.suit===s.trump)?'You have none of that suit. Play a trump.':'Play any card.')
}
