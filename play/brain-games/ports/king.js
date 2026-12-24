import {best,high,names,pack,range,suits,symbol,total,who} from './kit.js'
import {deck,make,settle,winText} from './trick-base.js'
export const theme='felt'
const deals=[
  ['No tricks',()=>0,'Each trick costs 50.'],['No hearts',c=>c.suit==='H'?30:0,'Each heart costs 30.'],['No queens',c=>c.rank===12?100:0,'Each queen costs 100.'],
  ['No kings or jacks',c=>c.rank===13||c.rank===11?60:0,'Each king or jack costs 60.'],['No king of hearts',c=>c.rank===13&&c.suit==='H'?320:0,'The king of hearts costs 320.'],['Not the last two',()=>0,'Each of the last two tricks costs 180.'],
  ...range(4).map(()=>['Trumps',()=>0,'Each trick earns 50.'])]
const plan=s=>s.mode==='short'?[0,2,4,6][s.round]:s.round
const contract=s=>deals[plan(s)],positive=s=>plan(s)>5
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  cards:()=>deck(range(13,1)),value:(c,s)=>contract(s)[1](c)/30,
  deal(n){
    const c=pack()
    n.hands=range(4).map(()=>c.splice(0,13))
    Object.assign(n,{trump:null,before:[...n.scores],turn:n.dealer,phase:positive(n)?'trump':'play',log:contract(n)[0]+'. '+contract(n)[2]})
  },
  moves:()=>[...suits].map(x=>'trump-'+x),
  move(n,m,p){n.trump=m.slice(6);n.phase='play';n.log=who(p,'call')+' '+symbol(n.trump)+' as trumps.'},
  think:s=>'trump-'+best([...suits],x=>total(s.hands[s.turn],c=>c.suit===x?1+high(c)/20:0)),
  want:(s)=>positive(s)?1:plan(s)===5&&s.hands[s.turn].length>3?1:-1,
  collect(n,cards,w){
    const i=plan(n),left=n.hands[0].length
    n.scores[w]+=i>5?50:i===0?-50:i===5?left<2?-180:0:-total(cards,contract(n)[1])
  },
  // Stop early once every costly card has gone.
  done:s=>[1,2,3,4].includes(plan(s))&&!s.hands.flat().some(c=>contract(s)[1](c)),
  end(n){n.log=contract(n)[0]+' is over.';settle(n,n.round>=(n.mode==='short'?3:9),winText(n,names))},
  middle:s=>contract(s)[0]+(s.trump?' '+symbol(s.trump):''),label:m=>symbol(m.slice(6)),ask:()=>'You choose trumps for this deal.',centre:(s,k,row)=>k.text(row,'Trumps','pr-title'),
  note:(s,p)=>String(s.scores[p]),stat:s=>(s.round+1)+'/'+(s.mode==='short'?4:10),info:s=>contract(s)[2]+' You '+s.scores[0],detail:(s,i)=>(s.scores[i]-s.before[i])+' this deal',goal:s=>'Next: '+deals[plan({...s,round:s.round+1})][0].toLowerCase()+'.',
})
