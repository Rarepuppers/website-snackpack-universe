import {describe,readTallies,tally} from './record.js'
// The app and browser render the same legal actions and positions.
const id=document.body.dataset.game
const recordKey='sp.port.'+id+'.record.v1'
const keeps=['yukon-solitaire','russian-solitaire','cribbage'].includes(id)
const rule=id==='russian-solitaire'?'yukon-solitaire':id
function records(){
  try{return readTallies(localStorage.getItem(recordKey))}catch{return {}}
}
export function create({el,table,moves,stats,status,play,later,finish,button,card,portrait},engine){
  // A finished game counts once, as its last move is played. Reloading the result does not.
  let previousMarbles
  function advance(next,human){
    const end=keeps&&engine.view(next,()=>{}).end
    if(end){
      const all=records()
      all[next.mode]=tally(rule,next.mode,all[next.mode],next,end)
      try{localStorage.setItem(recordKey,JSON.stringify(all))}catch{}
    }
    play(next,human)
  }
  function draw(state){
    const scene=engine.view(state,advance)
    const {layout,rows}=scene
    table.className='expansion '+(layout||'dice')
    if(scene.seat!=null)portrait(stats,scene.seat)
    for(const text of scene.stats)el(stats,'span','',text)
    status.textContent=scene.message
    function cell(parent,k,id,action=false){
      let node
      const cls='part '+(k.style||'')
      if(k.face)node=card(parent,k.face.rank,k.face.suit,k.tap,cls)
      else if(action||k.tap)node=button(parent,k.text,k.tap,action?'primary':cls)
      else node=el(parent,'span',cls,k.text)
      if(k.label)node.setAttribute('aria-label',k.label)
      node.id='part-'+id
      if(k.tap&&k.style?.includes('selected'))node.setAttribute('aria-pressed','true')
    }
    if(layout==='pegs'){
      for(const [i,stat] of scene.stats.entries()){
        const rail=el(table,'div','peg-track')
        const peg=el(rail,'span','peg peg-'+i)
        peg.style.left=Math.min(100,parseInt(stat.split(' · ')[1])*100/121)+'%'
      }
    }
    const area=el(table,'div','surface')
    rows.forEach((row,i)=>{
      const strip=el(area,'div','strip')
      row.forEach((k,j)=>cell(strip,k,i+'-'+j))
    })
    if(layout==='star'&&window.tabletop){
      if(previousMarbles&&state.steps===previousMarbles.steps+1)window.tabletop.marble(engine,previousMarbles.board,state.last)
      previousMarbles=state
    }
    if(scene.end){
      finish(scene.end)
      const results=keeps&&describe(rule,records()[state.mode])
      if(results)el(status,'small','results',results)
      return
    }
    scene.actions.forEach((k,i)=>cell(moves,k,'a-'+i,true))
    if(scene.cpu)later(scene.cpu,700)
  }
  return {start:engine.start,draw}
}
