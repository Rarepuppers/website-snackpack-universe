import {best,names,pack,range,suits,symbol,total,who} from './kit.js'
import {deck,make,settle,sides,winText} from './trick-base.js'
export const theme='felt'
const ranks=[1,9,10,11,12,13],twin={C:'S',S:'C',D:'H',H:'D'}
const suitOf=(c,s)=>c.rank===11&&s.trump&&c.suit===twin[s.trump]?s.trump:c.suit
const rank=(c,s)=>c.rank===11&&c.suit===s.trump?16:c.rank===11&&suitOf(c,s)===s.trump&&s.trump?15:c.rank===1?14:c.rank
const power=(h,trump)=>total(h,c=>{const s={trump},r=rank(c,s);return suitOf(c,s)===trump?(r>=15?1:.75):r===14?(trump?.7:.9):r===13&&!trump?.45:.05})
const calls=[...suits,'N'],fav=h=>best(calls,x=>power(h,x==='N'?null:x))
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  team:p=>p%2,cards:()=>deck(ranks),suitOf,rank,
  deal(n){
    const c=pack(1,ranks)
    n.hands=range(4).map(()=>c.splice(0,6))
    Object.assign(n,{trump:null,phase:'bid',bid:0,bidder:null,bids:[null,null,null,null],turn:(n.dealer+1)%4,log:'Each player bids once, from three tricks.'})
  },
  moves:s=>s.phase==='trump'?calls.map(x=>'trump-'+x):s.turn===s.dealer&&s.bidder===null?['bid-3']:['pass',...range(4,3).filter(b=>b>s.bid).map(b=>'bid-'+b)],
  move(n,m,p){
    if(n.phase==='trump'){const t=m.slice(6);n.trump=t==='N'?null:t;n.called=t;n.phase='play';n.log=who(p,'call')+' '+(t==='N'?'no trump':symbol(t))+'.';return}
    n.bids[p]=m==='pass'?'pass':m.slice(4)
    if(m!=='pass'){n.bid=+m.slice(4);n.bidder=p}
    n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+n.bid+'.')
    n.turn=(p+1)%4
    if(p===n.dealer){n.phase='trump';n.turn=n.bidder}
  },
  think(s,o){
    const h=s.hands[s.turn]
    if(s.phase==='trump')return 'trump-'+fav(h)
    const x=power(h,fav(h)==='N'?null:fav(h))+1.2
    return [...o].reverse().find(m=>m!=='pass'&&+m.slice(4)<=x&&+m.slice(4)<=s.bid+2)||(o.includes('pass')?'pass':o[0])
  },
  end(n){
    const got=[n.tricks[0]+n.tricks[2],n.tricks[1]+n.tricks[3]],t=n.bidder%2,made=got[t]>=n.bid
    n.last=got
    n.scores[t]+=made?got[t]:-n.bid
    n.scores[1-t]+=got[1-t]
    n.log=sides[t]+(made?' made ':' missed ')+n.bid+' with '+got[t]+'.'
    settle(n,n.mode==='hand'||Math.max(...n.scores)>=24,winText(n,sides))
  },
  label:m=>m==='pass'?'Pass':m==='trump-N'?'No trump':m.startsWith('trump')?symbol(m.slice(6)):m.slice(4),
  ask:s=>s.phase==='trump'?'Choose trumps.':'How many of the six tricks will your side win?',centre:(s,k,row)=>k.text(row,s.bidder===null?'No bids yet':'Top bid '+s.bid+' · '+names[s.bidder],'pr-title'),
  note:(s,p)=>s.phase==='bid'?s.bids[p]||(p===2?'partner':''):p===2?'partner':'',info:s=>(s.bid?'Bid '+s.bid+' · '+names[s.bidder]+'  |  ':'')+'Tricks · Us '+(s.tricks[0]+s.tricks[2])+' · Them '+(s.tricks[1]+s.tricks[3]),
  detail:(s,i)=>s.last[i]+' tricks',goal:()=>'First to 24 wins.',
})
