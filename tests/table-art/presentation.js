'use strict'
// Called from the game renderers. No timers, state observers or game input listeners.
globalThis.TableArt = (() => {
  const spec=globalThis.tableCatalog
  const root=new URL('.',document.currentScript.src)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let lastGame, lastTurn, lastProgress
  function motion(node,frames){
    if(node&&!reduced.matches&&node.animate)node.animate(frames,{duration:spec.duration,easing:'ease-out'})
  }
  function pop(node){
    // Use the individual scale property to preserve board positioning transforms.
    motion(node,[{scale:'.84'},{scale:'1.08',offset:.6},{scale:'1'}])
  }
  function table(game){
    if(lastGame===game)return
    lastGame=game
    lastTurn=lastProgress=undefined
    const [texture,accent]=spec.games[game]
    const body=document.body
    body.dataset.game=game
    body.style.setProperty('--accent',accent)
    const file='../../play/shared-assets/game-ui/pro-hand-painted/table-themes/png/painted-'+spec.textures[texture]+'.webp'
    body.style.setProperty('--surface','url("'+new URL(file,root).href+'")')
    const title=document.querySelector('h1')
    if(title)motion(title,[{opacity:.86,translate:'0 4px'},{opacity:1,translate:'0 0'}])
  }
  function portrait(i){
    const art=spec.portraits[i%spec.portraits.length]
    const frame=document.createElement('span')
    frame.className='portrait'
    frame.setAttribute('aria-hidden','true')
    frame.style.backgroundColor=art.paper
    const img=document.createElement('img')
    img.src=new URL(art.file+'.png',root).href
    img.alt=''
    img.draggable=false
    Object.assign(img.style,{width:100*art.zoom+'%',height:100*art.zoom+'%',left:50*(1-art.zoom)+'%',top:art.top*100+'%'})
    frame.append(img)
    return frame
  }
  function players(game,nodes,seat){
    table(game)
    nodes.forEach((el,i)=>{
      el.querySelector('.portrait')?.remove()
      const badge=portrait(i)
      el.prepend(badge)
      el.classList.add('player')
      el.classList.toggle('on-turn',seat===i)
      if(seat===i&&seat!==lastTurn)pop(badge)
    })
    lastTurn=seat
  }
  function face(node,label){
    const rank=label.slice(0,-1), suit=label.slice(-1)
    if(!node.hasAttribute('aria-label'))node.setAttribute('aria-label',label)
    node.classList.add('illustrated')
    const stamp=document.createElement('span')
    stamp.className='stamp'
    stamp.textContent=label
    const center=document.createElement('span')
    center.setAttribute('aria-hidden','true')
    center.className='symbols'
    if(Object.hasOwn(spec.courts,rank))center.append(portrait(spec.courts[rank]))
    else for(const [x,y] of spec.pips[rank]){
      const pip=document.createElement('span')
      pip.textContent=suit
      pip.className='pip'
      pip.style.left=x+'%'
      pip.style.top=y+'%'
      center.append(pip)
    }
    center.dataset.rank=rank
    node.replaceChildren(stamp,center)
  }
  function progress(game,value,total){
    table(game)
    const score=document.querySelector('#score')
    let rail=score.querySelector('.meter')
    if(!rail){
      rail=document.createElement('span')
      rail.className='meter'
      rail.setAttribute('aria-hidden','true')
      rail.append(document.createElement('span'))
      score.append(rail)
    }
    const fill=rail.firstChild
    const ratio=Math.min(1,value/total)
    fill.style.scale=ratio+' 1'
    if(lastProgress!=null&&lastProgress!==ratio)motion(fill,[{scale:lastProgress+' 1'},{scale:ratio+' 1'}])
    lastProgress=ratio
  }
  return {players,face,progress,pop}
})()
