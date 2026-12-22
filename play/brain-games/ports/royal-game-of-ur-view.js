import {sum} from './scene.js'
export function create({el,button,table,stats,status,play,finish,later,portrait},r){
  function draw(s){
    table.className='ur'
    const cpu=s.mode!=='local'&&s.turn===1
    const names=['Gold',s.mode==='local'?'Blue':'Panda']
    const options=r.legal(s)
    const count=(p,pos)=>s.tracks[p].filter(x=>x===pos).length
    for(let p=0;p<2;p++){
      const group=el(stats,'span','ur-score')
      el(group,'i','ur-token p'+p)
      el(group,'b','',names[p]+' · '+count(p,15)+'/7 home')
      if(p===1&&s.mode!=='local')portrait(group,1)
    }
    const area=el(table,'div','ur-area')
    function side(p){
      const strip=el(area,'div','ur-side')
      el(strip,'strong','',names[p])
      el(strip,'i','ur-token p'+p)
      el(strip,'span','',count(p,0)+' left')

    }
    side(0)
    const board=el(area,'div','ur-board')
    side(1)
    function target(parent,to,owner){
      const valid=options.includes(to)&&(owner===null||owner===s.turn)
      const b=button(parent,'',valid&&!cpu?()=>play(r.advance(s,to)):null,'ur-square'+(valid?' target':''))
      if(valid)b.id='to-'+to
      const rose=r.rosettes.includes(to)
      if(rose)el(b,'span','ur-rose','✽')
      const who=s.tracks.findIndex((t,i)=>(owner===null||i===owner)&&t.includes(to))
      if(who!==-1)el(b,'i','ur-token p'+who)
      el(b,'span','ur-number',''+to)
      b.setAttribute('aria-label',(valid?'Move to ':'Space ')+to+(rose?' rosette':'')+(who!==-1?' '+names[who]:''))
    }
    for(let row=0;row<8;row++){
      const pos=row<4?4-row:row>=6?20-row:null
      for(const p of [0,null,1]){
        if(p===null)target(board,row+5,null)
        else if(pos)target(board,pos,p)
        else el(board,'span','ur-gap',row===4?'↑ Start':'↑ Exit')
      }
    }
    const dice=el(table,'div','ur-dice')
    for(const face of s.dice||[null,null,null,null])el(dice,'span','ur-die',face===null?'·':face?'●':'○')
    el(dice,'b','',s.dice?'= '+sum(s.dice):'')
    el(table,'div','ur-log',s.log)
    if(s.result)return finish(s.result)
    if(cpu){
      status.textContent='Panda is playing…'
      later(()=>play(r.advance(s,r.choose(s)),false),480)
      return
    }
    const msg=options.includes('roll')?'Roll four dice.':options.includes('pass')?'No legal move.':options.includes(15)?'Bring a piece home or choose a lit space.':'Choose a glowing destination.'
    status.textContent=names[s.turn]+' · '+msg
    for(const [move,label] of [['roll','Roll dice'],['pass','Pass'],[15,'Bring home']]){
      if(options.includes(move))button(dice,label,()=>play(r.advance(s,move)),'primary').id='to-'+move
    }
  }
  return {start:r.start,draw}
}
