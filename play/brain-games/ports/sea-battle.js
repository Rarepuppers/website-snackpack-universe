import {best,random,range,shuffle} from './kit.js'
export const theme='ocean'
const fleets={quick:[4,3,3,2],classic:[5,4,3,3,2]}
const kind=mode=>mode==='quick'?'quick':'classic'
export const shipNames={5:'five',4:'four',3:'three',2:'two'}
export function cells(size,at,length,down){
  const row=Math.floor(at/size),col=at%size
  if((down?row:col)+length>size)return null
  return range(length).map(i=>at+i*(down?size:1))
}
export function scatter(size,fleet){
  for(;;){
    const ships=[],used=new Set()
    for(const length of fleet){
      const spots=range(size*size).flatMap(at=>[0,1].map(d=>cells(size,at,length,d))).filter(c=>c&&!c.some(x=>used.has(x)))
      if(!spots.length)break
      const spot=spots[random(spots.length)]
      spot.forEach(x=>used.add(x))
      ships.push(spot)
    }
    if(ships.length===fleet.length)return ships
  }
}
export function start(mode){
  const size=mode==='quick'?8:10,fleet=fleets[kind(mode)]
  return {mode,size,turn:0,phase:'place',ships:[scatter(size,fleet),scatter(size,fleet)],shots:[[],[]],log:'Your ships are set. Move them if you like.',result:''}
}
const sunk=(s,p)=>s.ships[p].filter(ship=>ship.every(c=>s.shots[1-p].includes(c)))
/** What a player has learned from their own shots, and nothing more. */
export function known(s,p){
  const target=s.ships[1-p],down=sunk(s,1-p)
  return {size:s.size,shots:s.shots[p],hits:s.shots[p].filter(c=>target.flat().includes(c)&&!down.flat().includes(c)),
    left:target.filter(x=>!down.includes(x)).map(x=>x.length)}
}
export function legal(s){
  if(s.result)return []
  if(s.phase==='place')return ['ready','shuffle']
  return range(s.size**2).filter(c=>!s.shots[s.turn].includes(c))
}
export const canPlace=(s,i,spot)=>!!spot&&!s.ships[0].some((ship,j)=>j!==i&&ship.some(c=>spot.includes(c)))
export function advance(s,m){
  if(s.phase==='place'&&!s.result){
    if(m==='ready')return {...s,phase:'fire',log:'Pick a square, then fire.'}
    if(m==='shuffle')return {...s,ships:[scatter(s.size,fleets[kind(s.mode)]),s.ships[1]]}
    const [i,spot]=m
    if(!s.ships[0][i]||!canPlace(s,i,spot))return s
    return {...s,ships:[s.ships[0].with(i,spot),s.ships[1]]}
  }
  if(!legal(s).includes(m))return s
  const p=s.turn,n={...s,shots:s.shots.with(p,[...s.shots[p],m]),turn:1-p}
  const ship=s.ships[1-p].find(x=>x.includes(m))
  const down=ship?.every(c=>n.shots[p].includes(c))
  n.log=(p?'Panda':'You')+(down?' sank '+(p?'your':'a')+' ship of '+shipNames[ship.length]+'!':ship?' scored a hit!':' hit the water.')
  if(down&&sunk(n,1-p).length===s.ships[1-p].length)n.result=p?'Panda sank your fleet.':'You sank the fleet in '+n.shots[0].length+' shots!'
  return n
}
export function choose(s){
  if(s.phase==='place')return 'ready'
  return aim(known(s,s.turn),s.mode)
}
export function aim({size,shots,hits,left},mode){
  const open=shuffle(range(size*size).filter(c=>!shots.includes(c)))
  if(mode==='easy')return open[0]
  if(mode==='hard'||hits.length){
    // Count the ways each remaining ship could still lie over every square.
    const heat=new Map(open.map(c=>[c,0])),misses=new Set(shots.filter(c=>!hits.includes(c)))
    for(const length of left)for(let at=0;at<size*size;at++)for(const d of [0,1]){
      const spot=cells(size,at,length,d)
      if(!spot||spot.some(c=>misses.has(c)))continue
      const over=spot.filter(c=>hits.includes(c)).length
      if(hits.length&&!over)continue
      for(const c of spot)if(heat.has(c))heat.set(c,heat.get(c)+(over?20**over:1))
    }
    return best(open,c=>heat.get(c))
  }
  const step=Math.min(...left)
  return open.find(c=>(Math.floor(c/size)+c%size)%(step>1?2:1)===0)??open[0]
}
export function draw(s,k){
  k.seat(0,'Your ships · '+(s.ships[0].length-sunk(s,0).length),{on:!s.turn&&!s.result})
  k.seat(1,'Panda’s ships · '+(s.ships[1].length-sunk(s,1).length),{on:!!s.turn&&!s.result})
  const {size}=s
  const where=c=>'ABCDEFGHIJ'[c%size]+(Math.floor(c/size)+1)
  function grid(p,cls,cell){
    const g=k.box('sb-grid '+cls)
    g.style.gridTemplateColumns='repeat('+size+',1fr)'
    const gone=sunk(s,p).flat()
    for(const c of range(size*size)){
      const shot=s.shots[1-p].includes(c),ship=s.ships[p].find(x=>x.includes(c))
      const show=ship&&(p===0||shot||s.result)
      // Join the squares of one ship, so ships side by side stay easy to tell apart.
      const joins=show&&(p===0||gone.includes(c)||s.result)?[[-1,'l'],[1,'r'],[-size,'u'],[size,'d']].map(([d,n])=>ship.includes(c+d)?' '+n:'').join(''):''
      cell(g,c,{cls:(show?'ship':'')+joins+(shot?ship?' hit':' miss':'')+(gone.includes(c)?' sunk':'')+(s.shots[1-p].at(-1)===c?' latest':''),
        text:shot?ship?'✕':'•':'',label:where(c)+(shot?ship?' hit':' miss':show?' ship':'')})
    }
  }
  if(s.phase==='place'){
    const [i]=k.picked,ship=s.ships[0][i],down=ship&&ship[1]-ship[0]>1
    k.box('sc-info','Your sea')
    grid(0,'',(g,c,o)=>{
      const at=s.ships[0].findIndex(x=>x.includes(c))
      const spot=ship&&at<0?cells(size,c,ship.length,down):null
      const fits=canPlace(s,i,spot)
      k.cell(g,o.text,{button:true,id:'place-'+c,label:o.label,cls:o.cls+(at>=0&&at===i?' chosen':''),
        tap:at>=0?()=>k.toggle(at,1):fits?()=>{k.go([i,spot],false);k.pick([i])}:undefined})
    })
    k.say(ship?'Tap an empty square to move this ship there.':'Tap a ship to move it, or start the battle.')
    const spun=ship&&[ship[0],...ship].map(c=>cells(size,c,ship.length,!down)).find(x=>canPlace(s,i,x))
    if(ship)k.act('Turn ship',spun?()=>{k.go([i,spun],false);k.pick([i])}:null,'turn','')
    k.act('Shuffle','shuffle','shuffle','')
    k.act('Start battle','ready','ready')
    return
  }
  const target=k.picked[0]
  k.box('sc-info','Panda’s sea')
  grid(1,'',(g,c,o)=>k.cell(g,target===c?'◎':o.text,{button:true,id:'sea-'+c,label:o.label,cls:o.cls+(target===c?' aim':''),
    tap:!s.turn&&!s.result&&!s.shots[0].includes(c)?()=>k.pick([c]):undefined}))
  k.log(s.log)
  k.box('sc-info','Your sea')
  grid(0,'small',(g,c,o)=>k.text(g,o.text,o.cls))
  if(s.turn||s.result)return
  k.say(target===undefined?'Choose a square in Panda’s sea.':'Fire at '+where(target)+'?')
  k.act('Fire',target,'fire')
}
export const clicks=(s,m)=>typeof m==='number'?['sea-'+m,'fire']:[m]
