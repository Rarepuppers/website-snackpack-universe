import {best,glyph,names,pack,range,total,who} from './kit.js'
import {deck,make,settle,winText} from './trick-base.js'
import {plain,points,ranks} from './skat-cards.js'
export const theme='felt'
const values=[18,20,22,23,24,27,30,33,35,36,40,44,45,46,48,50,54,55,59,60],base={D:9,H:10,S:11,C:12,G:24}
const title={D:'Diamonds ♦',H:'Hearts ♥',S:'Spades ♠',C:'Clubs ♣',G:'Grand',N:'Null'}
const trumpSuit=g=>g==='N'?null:g==='G'?'T':g
const suitOf=(c,s)=>c.rank===11&&s.game!=='N'?s.trump||'T':c.suit
const rank=(c,s)=>s.game==='N'?c.rank===1?14:c.rank:c.rank===11?20+'DHSC'.indexOf(c.suit):plain.indexOf(c.rank)
/** Unbroken run of top trumps held, or missing, from the jack of clubs down. */
export function matadors(cards,game){
  const list=['C','S','H','D'].map(x=>x+11).concat(game==='G'?[]:[1,10,13,12,9,8,7].map(r=>game+r)),has=x=>cards.some(c=>c.suit+c.rank===x)
  const first=has(list[0])
  let n=0
  while(n<list.length&&has(list[n])===first)n++
  return n
}
const strength=(h,g)=>{
  const jacks=h.filter(c=>c.rank===11).length,trumps=g==='G'?jacks:h.filter(c=>c.rank===11||c.suit===g).length
  return jacks*(g==='G'?2.4:1.1)+trumps*(g==='G'?0:.9)+total(h,c=>c.rank===1?1.4:c.rank===10&&h.some(x=>x.rank===1&&x.suit===c.suit)?.9:0)
}
const fav=h=>best(['D','H','S','C','G'],g=>strength(h,g)*(g==='G'?.93:1)+base[g]*.03)
const limit=h=>{const g=fav(h);return strength(h,g)<7.2?0:base[g]*(matadors(h,g)+1)}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  players:3,cards:()=>deck(ranks),suitOf,rank,value:(c,s)=>s.game==='N'?0:points(c),
  deal(n){
    const c=pack(1,ranks)
    n.hands=range(3).map(()=>c.splice(0,10))
    Object.assign(n,{skat:c,game:null,trump:null,phase:'bid',bid:0,bidder:null,out:[],turn:(n.dealer+1)%3,log:'Bid for the right to play alone.'})
  },
  moves:s=>s.phase==='game'?Object.keys(title).map(g=>'game-'+g):s.phase==='put'?s.hands[s.turn].flatMap((_,i,h)=>range(h.length-i-1,i+1).map(j=>['put',i,j])):['pass',...values.filter(v=>v>s.bid).slice(0,1).map(v=>'bid-'+v)],
  move(n,m,p){
    if(n.phase==='bid'){
      if(m==='pass')n.out.push(p)
      else{n.bid=+m.slice(4);n.bidder=p}
      n.log=who(p,m==='pass'?'pass':'bid')+(m==='pass'?'.':' '+n.bid+'.')
      if(n.out.length===3){n.last='Everyone passed.';n.log=n.last;return settle(n,n.mode!=='hand'&&n.round>=5,winText(n,names))}
      if(n.out.length===2&&n.bidder!==null||n.bid===60){
        n.phase='put'
        n.turn=n.bidder
        n.hands[n.bidder].push(...n.skat)
        n.log=n.bidder?names[n.bidder]+' takes the two spare cards.':'You take '+n.skat.map(glyph).join(' and ')+'.'
        return
      }
      do n.turn=(n.turn+1)%3
      while(n.out.includes(n.turn))
      return
    }
    if(m[0]==='put'){
      n.all=[...n.hands[p]]
      n.skat=m.slice(1).map(i=>n.hands[p][i])
      n.hands[p]=n.hands[p].filter((_,i)=>!m.slice(1).includes(i))
      n.phase='game'
      return
    }
    n.game=m.slice(5)
    n.trump=trumpSuit(n.game)
    n.phase='play'
    n.turn=(n.dealer+1)%3
    n.log=who(p,'play')+' '+title[n.game]+' alone.'
  },
  think(s,o){
    const h=s.hands[s.turn]
    if(s.phase==='bid')return o[1]&&+o[1].slice(4)<=limit(h)?o[1]:'pass'
    if(s.phase==='game'){const g=fav(h);return 'game-'+(base[g]*(matadors(s.all,g)+1)>=s.bid?g:best(['D','H','S','C','G'],x=>base[x]*(matadors(s.all,x)+1)>=s.bid?strength(h,x)+50:strength(h,x)))}
    const g=fav(h),cost=i=>{const c=h[i];return c.rank===11||c.suit===g?90:c.rank===1?60:h.filter(x=>x.suit===c.suit&&x.rank!==11).length*6-points(c)*.8}
    return best(o,m=>-cost(m[1])-cost(m[2]))
  },
  want:(s,p)=>s.game!=='N'?1:p===s.bidder?-1:1,
  friends:(s,p,q)=>p!==s.bidder&&q!==s.bidder,
  done:s=>s.game==='N'&&s.tricks[s.bidder]>0,
  end(n){
    const p=n.bidder,got=n.won[p]+total(n.skat,points)
    let value=23,won=!n.tricks[p]
    if(n.game!=='N'){
      won=got>60
      const extra=(got>=90||got<=30?1:0)+(n.tricks[p]===10||!n.tricks[p]?1:0)
      value=base[n.game]*(matadors(n.all,n.game)+1+extra)
      if(value<n.bid){won=false;value=Math.ceil(n.bid/base[n.game])*base[n.game]}
    }else if(n.bid>23){won=false;value=n.bid}
    n.scores[p]+=won?value:-2*value
    n.log=who(p,won?'make':'lose')+' '+title[n.game]+(n.game==='N'?'':' with '+got+' card points')+': '+(won?'+'+value:-2*value)+'.'
    settle(n,n.mode==='hand'||n.round>=5,winText(n,names.slice(0,3)))
  },
  picks:s=>s.phase==='put'?2:0,pickLabel:'Put two away',wide:true,
  middle:s=>title[s.game],label:m=>m==='pass'?'Pass':m.startsWith('game')?title[m.slice(5)]:'Bid '+m.slice(4),
  ask:s=>s.phase==='put'?'Choose two cards to put away. Their points count for you.':s.phase==='game'?'Choose your game. You must reach a value of '+s.bid+'.':'Bid the next value or pass.',
  centre:(s,k,row)=>k.text(row,s.phase==='bid'?s.bid?'Top bid '+s.bid+' · '+names[s.bidder]:'No bids yet':names[s.bidder]+' at '+s.bid,'pr-title'),
  note:(s,p)=>s.phase==='bid'&&s.out.includes(p)?'pass':s.bidder===p&&s.phase!=='bid'?'alone · '+s.scores[p]:String(s.scores[p]),
  stat:s=>s.mode==='match'?'Deal '+(s.round+1)+'/6':'You · '+s.scores[0],info:s=>s.phase==='play'||s.phase==='took'?'Tricks · You '+s.tricks[0]+(s.bidder?' · '+names[s.bidder]+' plays alone':' · you need 61 points'):'',
})
