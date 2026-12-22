export function create({el,table,stats,status,play,later,finish,action},B){
  const rows=13,d=40,originY=4+rows*B.rowHeight(d)+d*.6
  const geom={d,top:4,originX:164,originY,fieldW:320}
  const modes={zen:[3,4,11],classic:[4,5,11],expert:[5,7,11],survival:[5,8,10]}
  const symbols=['✦','●','◆','▲','♥']
  const choose=list=>list[Math.floor(Math.random()*list.length)]
  let angle=-Math.PI/2,aim,shoot
  function start(mode){
    const [colors,height]=modes[mode],grid=B.makeGrid(rows)
    for(let r=0;r<height;r++)for(let c=0;c<8;c++)if(B.cellExists(r,c,rows))grid[B.idx(r,c)]=Math.floor(Math.random()*colors)
    angle=-Math.PI/2
    return {mode,grid,score:0,current:choose(B.activeColors(grid)),next:choose(B.activeColors(grid)),shots:0}
  }
  function draw(s){
    const danger=modes[s.mode][2]
    el(stats,'span','','Score · '+s.score)
    el(stats,'span','','Shots · '+s.shots)
    el(stats,'span','ink'+s.next,'Next '+symbols[s.next])
    const field=el(table,'div','bubbles')
    field.id='launcher'
    field.tabIndex=0
    field.setAttribute('role','group')
    field.setAttribute('aria-label','Bubble launcher. Arrows aim, Space fires.')
    const pos=({x,y})=>({left:x/328*100+'%',top:y/520*100+'%'})
    function ball(point,color){
      const node=el(field,'span','orb ink'+color,symbols[color])
      Object.assign(node.style,pos(point))
      return node
    }
    const line=el(field,'div','limit')
    line.style.top=(4+danger*B.rowHeight(d))/5.2+'%'
    for(const [i,v] of s.grid.entries())if(v!==B.EMPTY)ball(B.cellCenter(Math.floor(i/8),i%8,geom),v)
    if(s.end)return finish(s.end+' · '+s.score+' points')
    const launcher=ball({x:164,y:originY},s.current)
    const guide=el(field,'div','guide')
    let path,busy=false
    aim=a=>{
      if(busy)return
      angle=Math.max(.18-Math.PI,Math.min(-.18,a))
      path=B.computeShotPath(s.grid,angle,geom,rows)
      guide.replaceChildren()
      path.points.slice(1).forEach((to,i)=>{
        const from=path.points[i],dist=Math.hypot(to.x-from.x,to.y-from.y)
        for(let j=23;j<dist;j+=15){
          const dot=el(guide,'i')
          Object.assign(dot.style,pos({x:from.x+(to.x-from.x)*j/dist,y:from.y+(to.y-from.y)*j/dist}))
        }
      })
    }
    aim(angle)
    shoot=()=>{
      if(busy||!path.landing)return
      busy=true
      const {r,c}=path.landing
      const result=B.applyLanding(s.grid,r,c,s.current,rows)
      const score=s.score+10*result.popped+20*result.dropped
      const colors=B.activeColors(result.grid)
      const end=!colors.length?'Board cleared!':B.lowestRow(result.grid,rows)>=danger?'Bubbles reached the line':''
      const next={...s,score,grid:result.grid,end,shots:s.shots+1,current:s.next,next:choose(colors)??0}
      const ms=matchMedia('(prefers-reduced-motion: reduce)').matches?0:210
      if(ms){
        const distances=[0]
        for(let i=1;i<path.points.length;i++){
          const a=path.points[i-1],b=path.points[i]
          distances.push(distances[i-1]+Math.hypot(a.x-b.x,a.y-b.y))
        }
        launcher.animate(path.points.map((pt,i)=>({...pos(pt),offset:distances[i]/distances.at(-1)})),{duration:ms,fill:'forwards'})
      }
      later(()=>play(next),ms)
    }
    function point(event){
      const rect=field.getBoundingClientRect()
      const x=(event.clientX-rect.left)*328/rect.width,y=(event.clientY-rect.top)*520/rect.height
      if(y>originY-d||x<0||x>328||y<0)return false
      aim(Math.atan2(y-originY,x-164))
      return true
    }
    field.onpointermove=point
    field.onpointerdown=e=>{field.setPointerCapture(e.pointerId);point(e)}
    field.onpointerup=e=>{if(point(e))shoot()}
    status.textContent='Match 3 · Drag to aim, release to fire'
    action('↶ Left',()=>aim(angle-.08),'')
    action('Shoot',shoot)
    action('Right ↷',()=>aim(angle+.08),'')
    field.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight',' ','Enter'].includes(e.key)){
        e.preventDefault()
        if(e.key.startsWith('Arrow'))aim(angle+(e.key==='ArrowLeft'?-.05:.05))
        else shoot()
      }
    }
  }
  return {draw,start}
}
