import {range} from './kit.js'
import {make,short} from './mahjong-table.js'
import {edge,sevenPairs,shanten,splits,suit,tally,thirteen,waits} from './mahjong-hands.js'
export const theme='felt'
const extra={pairs:true,orphans:true}
/** The tile after the indicator is the bonus tile. */
export const bonus=t=>t<27?t-t%9+(t%9+1)%9:t<31?27+(t-26)%4:31+(t===31?2:t===32?0:1)
/** Best score for a finished hand, or null when it has no yaku. */
export function hand({tiles,melds,last,own,seat,ready,quick,final,spare,doras=[]}){
  const c=tally(tiles),all=[...tiles,...melds.flatMap(m=>m.tiles)],closed=!melds.some(m=>m.type!=='hidden'),suits=new Set(all.map(suit))
  if(closed&&!melds.length&&thirteen(c))return {han:13,fu:30,names:['Thirteen orphans']}
  const shared=[]
  if(ready)shared.push(['Riichi',1])
  if(quick)shared.push(['Ippatsu',1])
  if(own&&closed)shared.push(['Closed self-draw',1])
  if(final)shared.push(['Last tile',1])
  else if(spare&&own)shared.push(['After a kong',1])
  if(all.every(t=>!edge(t)))shared.push(['All simples',1])
  if(suits.size===1&&!suits.has(3))shared.push(['Full flush',closed?6:5])
  if(suits.size===2&&suits.has(3))shared.push(['Half flush',closed?3:2])
  const extraHan=doras.reduce((a,d)=>a+all.filter(t=>t===d).length,0),results=[]
  const close=(yaku,fu)=>{const list=[...shared,...yaku];if(list.length){const han=list.reduce((a,x)=>a+x[1],0)+extraHan;results.push({han,fu,names:[...list.map(x=>x[0]),...(extraHan?['Dora '+extraHan]:[])]})}}
  if(!melds.length&&sevenPairs(c))close([['Seven pairs',2]],25)
  for(const {pair,sets} of splits(c)){
    // The last tile may finish any set that holds it, or the pair. Try each.
    const places=[...(pair===last?[-1]:[]),...sets.flatMap(([t,run],i)=>(run?last>=t&&last<=t+2:t===last)?[i]:[])]
    for(const at of places){
      const list=[...sets.map(([t,run],i)=>({t,run,hidden:own||at!==i,kong:false})),...melds.map(m=>({t:m.tiles[0],run:m.type==='chow',hidden:m.type==='hidden',kong:m.tiles.length===4}))]
      const pungs=list.filter(x=>!x.run),runs=list.filter(x=>x.run),yaku=[],add=(n,h)=>yaku.push([n,h])
      const worth=t=>t>30?1:(t===27?1:0)+(t===27+seat?1:0),open=at>=0&&sets[at][1]&&(last===sets[at][0]&&sets[at][0]%9<6||last===sets[at][0]+2&&sets[at][0]%9>0)
      const flat=closed&&runs.length===4&&!worth(pair)&&open
      if(flat)add('Pinfu',1)
      for(const x of pungs){const v=worth(x.t);if(v)add(x.t>30?['Red','Green','White'][x.t-31]+' dragons':v>1?'Double east':x.t===27+seat?'Seat wind':'Round wind',v)}
      if(closed){
        const twins=Object.values(Object.groupBy(runs,x=>x.t)).reduce((a,x)=>a+Math.floor(x.length/2),0)
        if(twins===2)add('Two double runs',3)
        else if(twins)add('Double run',1)
      }
      const has=t=>runs.some(x=>x.t===t)
      if(range(7).some(i=>has(i)&&has(i+9)&&has(i+18)))add('Three suit run',closed?2:1)
      if([0,9,18].some(t=>has(t)&&has(t+3)&&has(t+6)))add('Full straight',closed?2:1)
      if(range(9).some(i=>[0,9,18].every(d=>pungs.some(x=>x.t===i+d))))add('Three suit pungs',2)
      if(pungs.length===4)add('All pungs',2)
      const quiet=pungs.filter(x=>x.hidden).length
      if(quiet===4){results.push({han:13,fu:30,names:['Four hidden pungs']});continue}
      if(quiet===3)add('Three hidden pungs',2)
      const dragons=pungs.filter(x=>x.t>30).length
      if(dragons===3){results.push({han:13,fu:30,names:['Great dragons']});continue}
      if(dragons===2&&pair>30)add('Small dragons',2)
      if(edge(pair)&&list.every(x=>x.run?x.t%9===0||x.t%9===6:edge(x.t))){
        if(!runs.length)add('Terminals and honours',2)
        else if(suits.has(3))add('Outside hand',closed?2:1)
        else add('Pure outside hand',closed?3:2)
      }
      let fu=20+(closed&&!own?10:0)+(own&&!flat?2:0)+2*worth(pair)+(at<0||at>=0&&sets[at][1]&&!open?2:0)
      for(const x of pungs)fu+=2*(x.hidden?2:1)*(edge(x.t)?2:1)*(x.kong?4:1)
      fu=Math.ceil(fu/10)*10
      close(yaku,!closed&&fu===20?30:fu)
    }
  }
  return results.length?results.reduce((a,b)=>base(b)>base(a)||base(b)===base(a)&&b.han>a.han?b:a):null
}
export function base({han,fu}){
  if(han>=13)return 8000
  if(han>=11)return 6000
  if(han>=8)return 4000
  if(han>=6)return 3000
  return han>=5?2000:Math.min(2000,fu*2**(2+han))
}
const up=v=>Math.ceil(v/100)*100
const signs=s=>s.dead.slice(0,1+s.kongs)
const ready=(s,p)=>waits(tally(s.hands[p]),s.melds[p].length,extra)
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  kinds:34,chow:true,riichi:true,dead:true,bank:25000,extra,hands:m=>m==='east'?4:1,
  setup:()=>({ready:[0,0,0,0],fresh:[false,false,false,false],pot:0}),
  score(s,h){
    const doras=[...signs(s),...(s.ready[h.p]?s.dead.slice(5,6+s.kongs):[])].map(bonus)
    const r=hand({...h,ready:s.ready[h.p]>0,quick:s.fresh[h.p],final:!s.wall.length,spare:s.spare,doras})
    return r&&{...r,text:r.han>=13?'Yakuman':r.han+' han'+(r.han<5?', '+r.fu+' fu':'')}
  },
  // Nobody may win on a discard while one of their waits is among their own discards.
  furiten(s,p){const w=ready(s,p);return s.missed[p]>0||w.some(t=>s.thrown[p].includes(t))},
  pay(s,p,r,from){
    const b=base(r),out=[0,0,0,0],deal=s.dealer
    for(let q=0;q<4;q++)if(q!==p&&(from===null||q===from)){
      const v=from===null?up(b*(p===deal||q===deal?2:1)):up(b*(p===deal?6:4))
      out[q]-=v
      out[p]+=v
    }
    out[p]+=s.pot
    s.pot=0
    return out
  },
  // Ready players share 3,000 points from the others when the wall runs out.
  empty(s){
    const yes=range(4).filter(p=>shanten(tally(s.hands[p]),s.melds[p].length,extra)===0)
    if(yes.length&&yes.length<4)for(const p of range(4)){const v=yes.includes(p)?3000/yes.length:-3000/(4-yes.length);s.scores[p]+=v;s.gains[p]+=v}
    return yes.length?'Ready: '+yes.map(p=>['You','Panda','Beakon','Honey'][p]).join(', ')+'.':'Nobody was ready.'
  },
  // An open hand still needs a yaku, so rivals only call tiles that bring one.
  shy(s,p,t){const seat=(p-s.dealer+4)%4,good=x=>x>30||x===27||x===27+seat;return !(good(t)||s.melds[p].some(m=>good(m.tiles[0])))},
  stats:(s,k)=>k.stat('Dora · '+signs(s).map(bonus).map(short).join(' ')),
})
