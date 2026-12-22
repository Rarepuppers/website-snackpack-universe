export function create({el,button,action,stats,table,status,play,draw,finish},r){
  let hint=false,current
  function commit(n){hint=false;play(n)}
  const arrows={ArrowUp:4,ArrowDown:-4,ArrowLeft:1,ArrowRight:-1}
  document.addEventListener('keydown',e=>{
    if(!Object.hasOwn(arrows,e.key)||e.altKey||e.ctrlKey||e.metaKey||!table.querySelector('.slide-board')||document.querySelector('dialog').open)return
    e.preventDefault()
    const next=r.move(current,current.board.indexOf(0)+arrows[e.key])
    if(next!==current)commit(next)
  })
  function render(s){
    current=s
    table.className='fifteen'
    const done=r.won(s.board),legal=r.legal(s.board)
    el(stats,'b','','Moves · '+s.history.length)
    el(stats,'span','',s.board.filter((n,i)=>n===i+1).length+' / 15 in place')
    const board=el(table,'div','slide-board')
    s.board.forEach((n,i)=>{
      if(!n){el(board,'span','slide-empty');return}
      const cls='slide-tile'+(n===i+1?' aligned':'')+(hint&&n===s.route.at(-1)?' picked':'')
      const b=button(board,n,!done&&legal.includes(i)?()=>commit(r.move(s,i)):null,cls)
      b.id='tile-'+n
      b.setAttribute('aria-label','Tile '+n+(n===i+1?', in place':''))
      if(s.history.at(-1)?.[0]===n&&!hint&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const delta=s.board.indexOf(0)-i
        b.animate([{transform:'translate('+(Math.abs(delta)===1?delta*105:0)+'%,'+(Math.abs(delta)===4?delta*26:0)+'%)'},{transform:'none'}],{duration:125,easing:'ease-out'})
      }
    })
    if(done)return finish('Solved in '+s.history.length+' moves!')
    status.textContent=hint?'Slide '+s.route.at(-1)+' to follow a known solution.':'Slide a tile into the gap. Teal tiles are in place.'
    action('Undo',s.history.length?()=>commit(r.undo(s)):null,'')
    action('Hint',()=>{hint=true;draw()})
    action('Restart',s.history.length?()=>commit({...s,board:s.initial,route:s.solution,history:[]}):null,'')
  }
  return {start(mode){hint=false;return r.start(mode)},draw:render}
}
