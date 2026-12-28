// Presentation only. Rules, move legality and saves belong to the individual games.
;(() => {
  const id=document.currentScript.dataset.edition
  const $=s=>document.querySelector(s)
  const body=document.body
  body.dataset.edition=id
  const stage=$('.game-stage'), table=$('#table'), mill=$('#mill')
  const classic=mill||$('#board')
  const surface=['ludo','snakes-and-ladders','chinese-checkers','tock'].includes(id)?'picnic':
    ['battleships','sea-battle'].includes(id)?'sea':
    ['senet','royal-game-of-ur'].includes(id)?'sand':
    ['go','xiangqi','nine-mens-morris'].includes(id)?'ash':
    ['hnefatafl','chess'].includes(id)?'slate':
    ['mancala','oware','hus'].includes(id)?'tiles':
    ['shut-the-box','fox-and-geese'].includes(id)?'terrazzo':
    ['farkle','pig','bunco','liars-dice','ship-captain-crew','five-dice','dominoes','mexican-train'].includes(id)?'felt':'walnut'
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const prefs=document.createElement('div')
  prefs.className='table-prefs'
  prefs.innerHTML=`
    <button type="button" popovertarget="table-options">Table settings</button>
    <div popover id="table-options">
      <h2>Table settings</h2>
      <div class="swatches" role="group" aria-label="Table surface"></div>
      <label>Motion<select><option value="normal">Normal</option><option value="fast">Fast</option><option value="off">Off</option></select></label>
      <button type="button" popovertarget="table-options" popovertargetaction="hide">Done</button>
    </div>`
  const names={auto:'Game default',walnut:'Walnut',ash:'Ash boards',slate:'Slate',marble:'Rose marble',tiles:'Ceramic',terrazzo:'Terrazzo',picnic:'Picnic cloth',felt:'Emerald felt',sand:'Sandstone',sea:'Ocean',...{"club-carrara": "Carrara", "club-onyx": "Black marble", "club-parquet": "Oak parquet", "club-herringbone": "Herringbone", "club-butcher": "Butcher block", "club-felt": "Billiard felt", "club-velvet": "Blue velvet", "club-graph": "Graph paper", "club-countryside": "Countryside", "club-lavender": "Lavender", "club-ceramic": "Painted tile", "club-granite": "Granite"}}
  function read(key,fallback){
    try{return localStorage.getItem('sp.table.'+key)||fallback}catch{return fallback}
  }
  function remember(key,value){
    try{localStorage.setItem('sp.table.'+key,value)}catch{}
  }
  const swatches=prefs.querySelector('.swatches')
  function choose(value){
    body.dataset.surface=value==='auto'?surface:value
    for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.value===value))
  }
  for(const [key,name] of Object.entries(names)){
    const b=document.createElement('button')
    b.type='button'
    b.value=key
    const sample=document.createElement('span')
    sample.dataset.surface=key==='auto'?surface:key
    b.append(sample,name)
    b.onclick=()=>{choose(key);remember('surface',key)}
    swatches.append(b)
  }
  const saved=read('surface','auto')
  choose(Object.hasOwn(names,saved)?saved:'auto')
  const select=prefs.querySelector('select')
  select.value=read('motion','normal')
  if(!select.value)select.selectedIndex=0
  body.dataset.motion=select.value
  select.onchange=()=>{body.dataset.motion=select.value;remember('motion',select.value)}
  if(stage){
    stage.after(prefs)
  }else{
    body.dataset.parlor=''
    const head=$('main > header')
    if(id==='dominoes')head.after(prefs)
    else head.lastElementChild.replaceWith(prefs)
    if(table){
      table.parentElement.classList.add('play-desk')
    }else if(classic){
      const desk=document.createElement('section')
      desk.className='play-desk'
      $('#score').before(desk)
      desk.append($('#score'),classic,$('#status'),$('#actions'))
    }
  }
  function animate(node,frames,ms=300,delay=0){
    if(!node||motion.matches||body.dataset.motion==='off'||!node.animate)return
    const speed=body.dataset.motion==='fast' ? .48 : 1
    return node.animate(frames,{duration:ms*speed,delay:delay*speed,easing:'ease-out',fill:'backwards'})
  }
  const hop=(node,dx,dy,ms=310)=>animate(node,[
    {transform:'translate('+dx+'px,'+dy+'px)'},
    {transform:'translate('+dx/2+'px,'+(dy/2-13)+'px) scale(1.09)'},
    {transform:'none'}],ms)
  const pop=node=>animate(node,[{scale:'.55',opacity:.3},{scale:'1.12'},{scale:'1'}],240)
  const roll=(node,i)=>animate(node,[{transform:'translateY(-9px) rotate(-105deg) rotateX(165deg)'},{transform:'translateY(3px) rotate(8deg)'},{transform:'translateY(-3px) rotate(-4deg)'},{transform:'none'}],360,i*19)
  // Track positions relative to each surface, so layout and page scrolling never move a piece.
  function follow(root,selector,kind){
    if(!root)return
    let before
    function update(){
      const rect=root.getBoundingClientRect()
      const now=[...root.querySelectorAll(selector)].map(n=>{
        const b=n.getBoundingClientRect()
        return {n,key:kind(n),x:Math.round(b.left-rect.left),y:Math.round(b.top-rect.top)}
      })
      if(before&&now.length&&before.length){
        const same=(a,b)=>a.key===b.key&&a.x===b.x&&a.y===b.y
        const gone=before.filter(a=>!now.some(b=>same(a,b)))
        const added=now.filter(b=>!before.some(a=>same(a,b)))
        if(added.length<=3&&gone.length<=6)for(const b of added){
          const a=gone.find(a=>a.key===b.key)
          if(a)hop(b.n,a.x-b.x,a.y-b.y)
          else pop(b.n)
        }
      }
      before=now
    }
    new MutationObserver(update).observe(root,{childList:true,subtree:true})
    update()
  }

  if(id==='senet')follow(table,'.sn-man',n=>n.className)
  if(id==='royal-game-of-ur')follow(table,'.ur-square .ur-token',n=>n.className)
  if(id==='fox-and-geese')follow(table,'.fg-point .avatar,.fg-point .fg-goose',n=>n.className)
  if(id==='tock')follow(table,'.tc-man',n=>n.id)
  if(id==='hex')follow(table,'.stone:not(.side0)',n=>n.textContent)
  if(mill)follow(mill,'button.black,button.ivory',n=>n.classList.contains('black'))
  if(id==='dominoes'){
    const chain=$('#chain')
    new MutationObserver(()=>pop(chain.querySelector('.played'))).observe(chain,{childList:true})
  }
  if(id==='mexican-train'){
    let ends=[]
    new MutationObserver(()=>{
      const lines=[...table.querySelectorAll('.track')]
      const next=lines.map(n=>n.querySelector('.cars').textContent+[...n.querySelectorAll('.bone')].map(b=>b.getAttribute('aria-label')).join('/'))
      lines.forEach((n,i)=>{
        if(ends[i]&&next[i]!==ends[i])animate(n.querySelector('.bone:last-child'),[{translate:'-20px 0',opacity:.3},{translate:'0 0'}])
      })
      ends=next
    }).observe(table,{childList:true})
  }
  const dice='.dc-die,.pig-die,.part.die,.ur-die,.sn-sticks > span:not(.sn-roll),.ludo .centre'
  let previous,faces='',rolling=false
  const root=table
  if(root){
    root.parentElement.addEventListener('click',e=>{
      if(/roll|throw/i.test(e.target.closest('button')?.textContent||''))rolling=true
    },true)
    const update=()=>{
      const nodes=[...root.querySelectorAll(dice)]
      for(const node of nodes){
        if(node.matches('.part.die,.ludo .centre')&&!node.dataset.pips){
          const value='⚀⚁⚂⚃⚄⚅'.indexOf(node.textContent)+1
          if(!value)continue
          node.dataset.pips=value
          const label=document.createElement('span')
          label.hidden=true
          label.append(node.firstChild)
          node.append(label)
          for(const pos of ['','5','19','159','1379','13579','134679'][value]){
            const pip=document.createElement('i')
            pip.style.gridArea=Math.ceil(pos/3)+' / '+((pos-1)%3+1)
            node.append(pip)
          }
        }
      }
      const next=nodes.map(n=>n.getAttribute('aria-label')||n.textContent||n.className).join('|')
      if(nodes.length&&(rolling||next!==faces))nodes.forEach(roll)
      rolling=false
      faces=next
      const marks=[...root.querySelectorAll('.sea button,.sb-grid > *,.part.wood,.part.closed,.ow-pit,.go-pt')]
      const state=marks.map(n=>n.className+' '+n.textContent+' '+(n.firstElementChild?.className||''))
      if(previous)marks.forEach((n,i)=>{
        if(previous[i]===state[i])return
        if(n.matches('.part.closed'))animate(n,[{transform:'perspective(220px) rotateX(-105deg)'},{transform:'none'}],340)
        if(n.matches('.sea .water,.sb-grid .miss.latest'))animate(n,[{boxShadow:'inset 0 0 0 12px #a5eeff'},{boxShadow:'inset 0 0 0 0 #fff0'}])
        if(n.matches('.sea .ship,.sb-grid .hit.latest,.go-pt:has(.go-stone)'))pop(n)
        if(n.matches('.ow-pit.sown'))animate(n,[{filter:'brightness(1.8)'},{filter:'none'}],300)
      })
      previous=state
    }
    new MutationObserver(update).observe(root,{childList:true,subtree:true})
    update()
  }
  // Follow the engine's shortest chain. A preceding hop is two axial steps
  // away, with an occupied midpoint and one fewer hop from the source.
  function marble(engine,before,to){
    const cells=[...table.querySelectorAll('.part')]
    const from=before.findIndex((v,i)=>v&&!cells[i].matches('.coral,.blue'))
    if(from<0)return
    const distances=engine.targets(before,from),holes=engine.holes
    const path=[to]
    let end=to
    while(distances.get(end)>1){
      const {x,y}=holes[end]
      const prev=holes.findIndex((p,i)=>{
        if(distances.get(i)!==distances.get(end)-1)return false
        const dx=p.x-x,dy=p.y-y
        return Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dx+dy))===2&&
          holes.some((m,j)=>m.x===x+dx/2&&m.y===y+dy/2&&j!==from&&before[j])
      })
      if(prev<0)break
      path.unshift(prev)
      end=prev
    }
    path.unshift(from)
    const target=cells[to].getBoundingClientRect(),frames=[]
    let last
    for(const i of path){
      const box=cells[i].getBoundingClientRect(),x=box.x-target.x,y=box.y-target.y
      if(last)frames.push({translate:(last.x+x)/2+'px '+((last.y+y)/2-box.height*.38)+'px',scale:1.12})
      frames.push({translate:x+'px '+y+'px',scale:1})
      last={x,y}
    }
    cells[to].style.zIndex=3
    animate(cells[to],frames,Math.min(620,path.length*130))
  }
  window.tabletop={animate,hop,pop,marble}
})()
