import {best,high,names,pack,range,suits,symbol,total,who} from './kit.js'
import {deck,make,settle,sides,winText} from './trick-base.js'
export const theme='felt'
const power=(h,t)=>total(h,c=>c.suit===t?(high(c)>=11?1:.62):high(c)===14?.9:high(c)===13?.55:high(c)===12?.2:0)
const fav=h=>best([...suits],x=>power(h,x))
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  team:p=>p%2,cards:()=>deck(range(13,1)),
  deal(n){
    const c=pack()
    n.hands=range(4).map(()=>c.splice(0,13))
    Object.assign(n,{trump:null,phase:'bid',bid:0,bidder:null,out:[],turn:(n.dealer+1)%4,log:'Bid how many tricks your side will win, from seven.'})
  },
  moves:s=>s.phase==='trump'?[...suits].map(x=>'trump-'+x):s.bidder===null&&s.out.length===3?['bid-7']:['pass',...range(3,Math.max(7,s.bid+1)).filter(b=>b<14).map(b=>'bid-'+b)],
  move(n,m,p){
    if(n.phase==='trump'){n.trump=m.slice(6);n.phase='play';n.log=who(p,'call')+' '+symbol(n.trump)+' for '+n.bid+' tricks.';return}
    if(m==='pass')n.out.push(p)
    else{n.bid=+m.slice(4);n.bidder=p}
    n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+n.bid+'.')
    if(n.bidder!==null&&(n.out.length===3||n.bid===13)){n.phase='trump';n.turn=n.bidder;return}
    do n.turn=(n.turn+1)%4
    while(n.out.includes(n.turn))
  },
  think(s,o){
    const h=s.hands[s.turn]
    if(s.phase==='trump')return 'trump-'+fav(h)
    const friend=s.bidder!==null&&s.bidder%2===s.turn%2,next=o.find(m=>m!=='pass')
    return o.length===1||next&&!friend&&power(h,fav(h))+3>=+next.slice(4)?next:'pass'
  },
  end(n){
    const got=[n.tricks[0]+n.tricks[2],n.tricks[1]+n.tricks[3]],t=n.bidder%2,made=got[t]>=n.bid
    n.last=got
    if(made)n.scores[t]+=got[t]
    else{n.scores[t]-=n.bid;n.scores[1-t]+=got[1-t]}
    n.log=sides[t]+(made?' made ':' missed ')+n.bid+' with '+got[t]+' tricks.'
    settle(n,n.mode==='hand'||Math.max(...n.scores)>=31,winText(n,sides))
  },
  label:m=>m==='pass'?'Pass':m.startsWith('trump')?symbol(m.slice(6)):m.slice(4),
  ask:s=>s.phase==='trump'?'Choose trumps.':'Your bid?',centre:(s,k,row)=>k.text(row,s.bidder===null?'No bids yet':'Top bid '+s.bid+' · '+names[s.bidder],'pr-title'),
  note:(s,p)=>s.phase==='bid'&&s.out.includes(p)?'pass':p===2?'partner':'',info:s=>(s.bid?'Bid '+s.bid+' · '+names[s.bidder]+'  |  ':'')+'Tricks · Us '+(s.tricks[0]+s.tricks[2])+' · Them '+(s.tricks[1]+s.tricks[3]),
  detail:(s,i)=>s.last[i]+' tricks',goal:()=>'First to 31 wins.',
})
