import {best,high,names,pack,range,suits,total,who} from './kit.js'
import {deck,make,settle,winText} from './trick-base.js'
export const theme='felt'
const game=c=>({10:10,1:4,13:3,12:2,11:1})[c.rank]||0
const hope=(h,t)=>{const own=h.filter(c=>c.suit===t),r=own.map(high);return (r.includes(14)?1:r.includes(13)?.6:0)+(r.some(x=>x<=3)?.8:0)+(r.includes(11)&&own.length>2?.7:0)+own.length*.25}
const fav=h=>best([...suits],x=>hope(h,x))
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  cards:()=>deck(range(13,1)),value:c=>game(c)/4,
  deal(n){
    const c=pack()
    n.hands=range(4).map(()=>c.splice(0,6))
    Object.assign(n,{trump:null,phase:'bid',bid:0,bidder:null,bids:[null,null,null,null],trumps:[],pile:[0,0,0,0],jack:null,turn:(n.dealer+1)%4,log:'Bid two, three or four points.'})
  },
  moves:s=>s.turn===s.dealer&&s.bidder===null?['bid-2']:['pass',...[2,3,4].filter(b=>b>s.bid).map(b=>'bid-'+b)],
  move(n,m,p){
    n.bids[p]=m==='pass'?'pass':m.slice(4)
    if(m!=='pass'){n.bid=+m.slice(4);n.bidder=p}
    n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+n.bid+'.')
    n.turn=(p+1)%4
    if(p===n.dealer){n.phase='play';n.turn=n.bidder;n.log=(n.bidder?names[n.bidder]+' leads':'You lead')+'. The first card sets trumps.'}
  },
  think:(s,o)=>{const h=s.hands[s.turn],x=hope(h,fav(h));return [...o].reverse().find(m=>m!=='pass'&&+m.slice(4)<=x+.4)||(o.includes('pass')?'pass':o[0])},
  // You may trump at any time, even when you could follow suit.
  playable(s,all){
    const h=s.hands[s.turn]
    if(!s.trick.length)return !s.trump&&s.turn?all.filter(i=>h[i].suit===fav(h)):all
    const led=s.trick[0].c.suit
    return h.some(c=>c.suit===led)?all.filter(i=>h[i].suit===led||h[i].suit===s.trump):all
  },
  lead(n,c,p){if(!n.trump)n.trump=c.suit;if(c.suit===n.trump)n.trumps.push([high(c),p])},
  collect(n,cards,w){n.pile[w]+=total(cards,game);if(cards.some(c=>c.rank===11&&c.suit===n.trump))n.jack=w},
  end(n){
    const got=[0,0,0,0],hi=n.trumps.reduce((a,b)=>b[0]>a[0]?b:a),lo=n.trumps.reduce((a,b)=>b[0]<a[0]?b:a)
    got[hi[1]]++;got[lo[1]]++
    if(n.jack!==null)got[n.jack]++
    const top=Math.max(...n.pile),first=n.pile.flatMap((v,p)=>v===top?[p]:[])
    if(first.length===1)got[first[0]]++
    const made=got[n.bidder]>=n.bid
    n.last=got
    got.forEach((v,p)=>{n.scores[p]+=p===n.bidder&&!made?-n.bid:v})
    n.log=who(n.bidder,made?'make':'miss')+' the bid of '+n.bid+'. High '+names[hi[1]]+', low '+names[lo[1]]+(n.jack!==null?', jack '+names[n.jack]:'')+(first.length===1?', game '+names[first[0]]:'')+'.'
    settle(n,n.mode==='hand'||Math.max(...n.scores)>=11,winText(n,names))
  },
  middle:s=>s.trump?'Trump '+'♣♦♠♥'['CDSH'.indexOf(s.trump)]:'No trump yet',
  label:m=>m==='pass'?'Pass':m.slice(4),ask:()=>'How many of the four points will you win?',centre:(s,k,row)=>k.text(row,s.bidder===null?'No bids yet':'Top bid '+s.bid+' · '+names[s.bidder],'pr-title'),
  note:(s,p)=>s.phase==='bid'&&s.bids[p]?s.bids[p]:s.scores[p]+' pts',info:s=>(s.bid?'Bid '+s.bid+' · '+names[s.bidder]+'  |  ':'')+'You '+s.scores[0]+' pts',
  detail:(s,i)=>s.last[i]+' this hand',goal:()=>'First to 11 wins.',
})
