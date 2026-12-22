import {EASY,HARD} from './puzzles.js'
export function create({el,button,table,stats,status,action,play,finish,draw},B){
  let tool='ship'
  const pack=s=>s.mode==='easy'?EASY:HARD
  function render(s){
    const bank=pack(s),p=bank[s.index],n=p.n
    const result=B.validateBattleships(p,s.marks)
    el(stats,'span','','Puzzle '+(s.index+1)+' / '+bank.length)
    el(stats,'span','','Ship squares · '+result.ships+'/'+result.needed)
    const fleet=el(table,'div','fleet')
    const found=result.fleetFound.slice()
    for(const length of p.fleet){
      const i=found.indexOf(length)
      const hull=el(fleet,'span',i>=0?'filled':'','■'.repeat(length))
      if(i>=0)found.splice(i,1)
      hull.setAttribute('aria-label','Length '+length)
    }
    const sea=el(table,'div','sea')
    sea.style.gridTemplateColumns='repeat('+(n+1)+',1fr)'
    function clue(target,actual){
      el(sea,'b',actual>target?'over':target===actual?'exact':'',target)
    }
    el(sea,'b','','⚓')
    p.cols.forEach((count,i)=>clue(count,result.colCounts[i]))
    for(let r=0;r<n;r++){
      clue(p.rows[r],result.rowCounts[r])
      for(let c=0;c<n;c++){
        const i=r*n+c,mark=s.marks[i]
        const b=button(sea,mark==='water'?'•':'',result.solved?null:()=>{
          const marks={...s.marks}
          if(tool==='erase'||mark===tool)delete marks[i]
          else marks[i]=tool
          if(marks[i]===mark)return
          play({...s,marks,history:[...s.history.slice(-99),s.marks]})
        },(mark||'blank')+(result.invalidShipCells.has(i)?' bad':''))
        b.id='cell-'+i
        b.setAttribute('aria-label','Row '+(r+1)+', column '+(c+1)+', '+(mark||'empty'))
        b.onkeydown=e=>{
          const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:n,ArrowUp:-n}[e.key]
          if(!d)return
          e.preventDefault()
          document.getElementById('cell-'+(i+d))?.focus()
        }
      }
    }
    if(result.solved)return finish('Fleet found! · Puzzle '+(s.index+1))
    status.textContent=result.invalidShipCells.size?'Keep ships straight and apart, even diagonally.':'Fleet lengths · '+p.fleet.join(' · ')
    for(const name of ['Ship','Water','Erase']){
      const on=tool===name.toLowerCase()
      action(name,()=>{tool=name.toLowerCase();draw()},on?'primary':'').setAttribute('aria-pressed',on)
    }
    action('Undo',s.history.length?()=>play({...s,marks:s.history.at(-1),history:s.history.slice(0,-1)},false):null,'')
  }
  return {start(mode,index){tool='ship';return {mode,index,history:[],marks:{}}},draw:render,next:s=>(s.index+1)%pack(s).length}
}
