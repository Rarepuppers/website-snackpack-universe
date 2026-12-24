import {best,glyph,names,pack,range,total,who} from './kit.js'
import {deck,make,settle,winText} from './trick-base.js'
import {points,ranks} from './skat-cards.js'
export const theme='felt'
const order=[7,8,9,13,10,1]
const suitOf=c=>c.rank===12||c.rank===11||c.suit==='D'?'T':c.suit
const rank=c=>c.rank===12?30+'DHSC'.indexOf(c.suit):c.rank===11?20+'DHSC'.indexOf(c.suit):order.indexOf(c.rank)+1
const power=h=>total(h,c=>c.rank===12?1.7:c.rank===11?1.2:suitOf(c)==='T'?.8:c.rank===1?.5:0)
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  players:3,cards:()=>deck(ranks),suitOf,rank,value:points,
  deal(n){
    const c=pack(1,ranks)
    n.hands=range(3).map(()=>c.splice(0,10))
    Object.assign(n,{blind:c,picker:null,trump:'T',phase:'pick',turn:(n.dealer+1)%3,log:'Two cards lie face down. Will anyone pick them up?'})
  },
  moves:s=>s.phase==='put'?s.hands[s.turn].flatMap((_,i,h)=>range(h.length-i-1,i+1).map(j=>['put',i,j])):s.turn===s.dealer?['pick']:['pass','pick'],
  move(n,m,p){
    if(m==='pass'){n.turn=(p+1)%3;n.log=who(p,'pass')+'.';return}
    if(m==='pick'){
      n.picker=p
      n.hands[p].push(...n.blind)
      n.phase='put'
      n.log=p?names[p]+' picks up the blind.':'You pick up '+n.blind.map(glyph).join(' and ')+'.'
      return
    }
    n.blind=m.slice(1).map(i=>n.hands[p][i])
    n.hands[p]=n.hands[p].filter((_,i)=>!m.slice(1).includes(i))
    n.phase='play'
    n.turn=(n.dealer+1)%3
    n.log=(p?names[p]+' plays':'You play')+' alone and needs 61 points.'.replace('needs',p?'needs':'need')
  },
  think(s,o){
    const h=s.hands[s.turn]
    if(s.phase==='pick')return o.length===1||power(h)>=7?'pick':'pass'
    const cost=i=>{const c=h[i];return suitOf(c)==='T'?60+rank(c):h.filter(x=>suitOf(x)===c.suit).length*7-points(c)}
    return best(o,m=>-cost(m[1])-cost(m[2]))
  },
  friends:(s,p,q)=>p!==s.picker&&q!==s.picker,
  end(n){
    const p=n.picker,got=n.won[p]+total(n.blind,points),won=got>60,swept=won?n.tricks[p]===10:!n.tricks[p],big=won?got>90:got<31
    const each=swept?3:big?2:1
    n.scores=n.scores.map((v,q)=>v+(q===p?2:-1)*each*(won?1:-1))
    n.log=who(p,won?'win':'lose')+' with '+got+' of 120 card points.'
    settle(n,n.mode==='hand'||n.round>=5,winText(n,names.slice(0,3)))
  },
  picks:s=>s.phase==='put'?2:0,pickLabel:'Bury two',wide:true,middle:()=>'Trump: queens, jacks, ♦',
  label:m=>m==='pass'?'Pass':'Pick up',ask:s=>s.phase==='put'?'Bury two cards. Their points count for you.':s.turn===s.dealer?'Everyone passed, so the dealer must pick up.':'Pick up the blind and play alone, or pass?',
  centre:(s,k,row)=>{k.back(row,'?');k.back(row,'?')},
  note:(s,p)=>s.picker===p?'alone · '+s.scores[p]:String(s.scores[p]),stat:s=>s.mode==='match'?'Deal '+(s.round+1)+'/6':'You · '+s.scores[0],
  info:s=>s.picker===null?'':s.picker?names[s.picker]+' plays alone. Stop them with 60.':'Your card points · '+(s.won[0]+total(s.blind,points)),
})
