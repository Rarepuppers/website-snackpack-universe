export function create({el,button,table,stats,status,action,play,later,finish,portrait},L){
  let previous
  function step(s,key,human){
    const old=s.currentIdx
    const roll=key?s.dice:L.rollDie()
    const next=key?L.applyMove(s,key).state:L.resolveRoll(s,roll)
    next.last=roll
    next.pass=old!==next.currentIdx && s.players[old].isHuman && next.players[next.currentIdx].isHuman
    play(next,human)
  }
  function draw(s){
    const prior=previous
    previous=s
    const p=s.players[s.currentIdx],name=L.colorLabel(p.color)
    const done=s.phase==='gameover',rolling=s.phase==='rolling'
    const grid=el(table,'div','ludo')
    function place(node,{row,col}){
      node.style.gridArea=(row+1)+' / '+(col+1)
      return node
    }
    for(const [i,color] of L.COLORS.entries()){
      const yard=el(grid,'div','yard '+color)
      yard.style.gridArea=['1/1/7/7','1/10/7/16','10/10/16/16','10/1/16/7'][i]
      for(const pos of L.HOME_STRETCH[color])place(el(grid,'div','square '+color),pos)
      if(s.players.some(t=>t.color===color)){
        const home=s.tokens.filter(t=>t.color===color&&t.steps===L.FINISH_STEPS).length
        const seat=el(stats,'span',color+(p.color===color?' active':''),L.colorLabel(color)+' '+home+'/4')
        portrait(seat,i)
        seat.prepend(seat.lastChild)
        if(prior&&home>prior.tokens.filter(t=>t.color===color&&t.steps===L.FINISH_STEPS).length)window.tabletop?.pop(seat)
      }
    }
    L.RING.forEach((pos,i)=>{
      const color=L.COLORS.find(c=>L.ENTRY_INDEX[c]===i)
      place(el(grid,'div','square '+(color||''),L.SAFE_RING_INDICES.has(i)?'★':''),pos)
    })
    place(el(grid,'div','centre',s.last?'⚀⚁⚂⚃⚄⚅'[s.last-1]:'◆'),{row:7,col:7})
    const counts=new Map()
    for(const t of s.tokens){
      if(t.steps===L.FINISH_STEPS)continue
      const pos=L.cellForToken(t.color,t.id,t.steps)
      const k=L.tokenKey(t.color,t.id)
      const valid=!done&&p.isHuman&&s.movable.includes(k)
      const posId=pos.row*15+pos.col, n=counts.get(posId)||0
      counts.set(posId,n+1)
      const label=L.colorLabel(t.color)+' pawn '+(t.id+1)
      const pick=()=>step(s,k,true)
      const piece=place(valid?button(grid,t.id+1,pick,'pawn '+t.color):el(grid,'span','pawn '+t.color,t.id+1),pos)
      piece.setAttribute('aria-label',label)
      const old=prior?.tokens.find(v=>v.id===t.id&&v.color===t.color)
      if(s.last&&old&&old.steps!==t.steps&&window.tabletop){
        const delta=t.steps-old.steps, count=delta>0&&delta<=6?delta:1
        const unit=grid.clientWidth/15,frames=[]
        for(let i=0;i<=count;i++){
          const at=L.cellForToken(t.color,t.id,i===count?t.steps:old.steps+i)
          const x=(at.col-pos.col)*unit,y=(at.row-pos.row)*unit
          if(i)frames.push({transform:'translate('+((x+frames.at(-1).x)/2)+'px,'+((y+frames.at(-1).y)/2-unit*.35)+'px) scale(1.1)'})
          frames.push({x,y,transform:'translate('+x+'px,'+y+'px)'})
        }
        piece.style.zIndex=4
        window.tabletop.animate(piece,frames.map(({transform})=>({transform})),Math.max(210,count*78))
      }
      if(n)piece.style.translate=(n%2?24:-20)+'% '+(n>1?20:-22)+'%'
      if(valid)action('Pawn '+(t.id+1)+(t.steps<0?' · enter':' · '+(t.steps+s.dice)+'/62'),pick)
    }
    if(done)return finish(s.message)
    status.textContent=s.message||name+(rolling?' to roll':' rolled '+s.dice+' · Choose a pawn')
    if(s.pass)return action('Pass to '+name+' · Ready',()=>play({...s,pass:false},false))
    if(!p.isHuman){
      later(()=>{
        const choice=rolling?null:L.pickCpuMove(s,L.legalMoves(s,s.dice),s.dice,p.difficulty)
        step(s,choice&&L.tokenKey(choice.color,choice.id),false)
      },520)
    }else if(rolling)action('Roll die · '+name,()=>step(s,null,true))
  }
  return {start:L.initialState,draw}
}
