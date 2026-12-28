const $=s=>document.querySelector(s)
const defaults={'word-grid':'parquet','math-cages':'graph','target-numbers':'butcher','memory-lights':'onyx','dice-lanes':'granite','tile-rummy':'velvet','word-tiles':'herringbone',walls:'parquet',carrom:'felt','fives-and-threes':'felt','train-tracks':'countryside',honeycomb:'lavender','word-squares':'ceramic','domino-pairs':'carrara','word-groups':'herringbone'}
const labels={"carrara": "Carrara", "onyx": "Black marble", "parquet": "Oak parquet", "herringbone": "Herringbone", "butcher": "Butcher block", "felt": "Billiard felt", "velvet": "Blue velvet", "graph": "Graph paper", "countryside": "Countryside", "lavender": "Lavender", "ceramic": "Painted tile", "granite": "Granite"}
const materials='carrara onyx parquet herringbone butcher felt velvet graph countryside lavender ceramic granite ash walnut slate terrazzo tiles meadow'.split(' ')
export const modes={'train-tracks':['Standard · 6×6','Easy · 5×5','Hard · 7×7','Expert · 8×8'],'word-groups':['Relaxed','Four mistakes'],'word-squares':['Mirror words','Clue grid'],'domino-pairs':['Pairs','Patchwork'],'word-grid':['Relaxed','3 minute sprint']}
export function musicNote(f,duration=1,quiet=false){
  if(window.SnackPackAudio?.isMuted())return
  if(!window.AudioContext)return
  const ac=musicNote.ac??=new AudioContext()
  if(ac.state==='suspended')ac.resume().catch(()=>{})
  const tone=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime
  tone.frequency.value=f
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(quiet?.03:.085,t+duration*.12)
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
  tone.connect(gain).connect(ac.destination)
  tone.start()
  tone.stop(t+duration)
}
export function setup(id,mode,reload,share){
  const variants=modes[id]
  if(variants){
    const select=document.createElement('select')
    select.id='variant'
    select.setAttribute('aria-label','Game mode')
    variants.forEach((v,i)=>select.add(new Option(v,i)))
    select.value=mode
    select.onchange=()=>reload(+select.value)
    $('.modes').after(select)
  }
  $('.controls').insertAdjacentHTML('beforeend','<div class="club-links"><button id="invite">Challenge a friend</button><button id="options">Settings</button></div>')
  document.body.insertAdjacentHTML('beforeend','<dialog id="drawer"><form method="dialog"><button aria-label="Close">×</button><h2>Table settings</h2></form><label>Difficulty <select id="level"><option value="0">Gentle</option><option value="1" selected>Standard</option><option value="2">Expert</option></select></label><button id="focus">Focus view</button><button id="full">Fullscreen</button><button id="music">Ambient music</button><h3>Table surface</h3><div id="samples"></div><button id="automatic">Use recommended surface</button></dialog>')
  const drawer=$('#drawer')
  $('#options').onclick=()=>drawer.showModal()
  $('#invite').onclick=async()=>{
    const url=share()
    try{await navigator.clipboard.writeText(url);$('#message').textContent='Link copied. Your friend will start on the same board.'}
    catch{window.prompt('Copy your challenge link',url)}
  }
  $('#focus').onclick=()=>{
    const on=document.body.classList.toggle('focused')
    $('#focus').textContent=on?'Exit focus view':'Focus view'
    drawer.close()
  }
  $('#full').hidden=!document.fullscreenEnabled
  $('#full').onclick=async()=>{
    drawer.close()
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#message').textContent='Fullscreen unavailable. Try Focus view.'}
  }
  document.addEventListener('fullscreenchange',()=>$('#full').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen')
  let music,beat=0
  $('#music').onclick=()=>{
    if(music){clearInterval(music);music=null}
    else{
      const play=()=>{if(!document.hidden)musicNote([196,294,392,370,247,330,440,294,220,330,392,494,247,294,370,330][beat++%16],3,true)}
      play();music=setInterval(play,880)
    }
    $('#music').textContent=music?'Stop ambient music':'Ambient music'
  }
  function surface(value){
    const active=materials.includes(value)?value:defaults[id]
    $('.mat').style.setProperty('--surface','url(/play/'+(materials.indexOf(active)<12?'puzzle-kit/art/':'tabletop/')+active+'.webp)')
    for(const b of $('#samples').children)b.setAttribute('aria-pressed',String(b.value===active))
    try{localStorage.setItem('sp.club.surface',value)}catch{}
  }
  materials.forEach((v,i)=>{
    const b=document.createElement('button')
    b.value=v;b.textContent=labels[v]||v[0].toUpperCase()+v.slice(1)
    b.style.backgroundImage='linear-gradient(#0001,#000b),url(/play/'+(i<12?'puzzle-kit/art/':'tabletop/')+v+'.webp)'
    b.onclick=()=>surface(v)
    $('#samples').append(b)
  })
  $('#automatic').onclick=()=>surface('')
  surface(window.SnackPackStore.get('sp.club.surface')||'')
  const demos={
    'word-tiles':['C A T','C A T','  M  |C A T|  P  '],
    'tile-rummy':['◆3 ◆4 ◆5','◆3 ◆4 ◆5 ◆6','◆7 ●7 ★7'],
    'word-grid':['T · ·','T E ·','T E A'],
    'memory-lights':['◆1','◆1 ▲2','◆1 ▲2 ●3'],
    'math-cages':['7+','3 + ?','3 + 4'],
    'target-numbers':['8 × 5','40 + 3','43 ✓'],
    'train-tracks':['A · · B','A ═ · B','A ═ ═ B'],
    'word-squares':mode?['5 letters','Starts C','CHAIR']:['A B|A B','A B|↔ ↔','A B|B A'],
    'word-groups':['Oak Pine','Birch Elm','Trees ✓'],
    'domino-pairs':mode?['Total 5','⚁ + ⚂','5 ✓']:['⚂ ⚄','⚂│⚄','3–5 ✓'],
    walls:['♟ · ·','♟ ━ ·','· ━ ♟'],
    carrom:['● · ○ · ◉','· ● ○ · ◉','· ● · · ◉'],
    honeycomb:['E','T R E','T R E E'],
    'dice-lanes':['⚄ ⚀','5 + 1','6 ✓'],
    'fives-and-threes':['⚂│⚁','3 + 2','1 point']
  }
  const example=document.createElement('div')
  example.className='demo'
  example.setAttribute('aria-hidden','true')
  const frames=demos[id]
  frames.forEach(frame=>{
    const b=document.createElement('b')
    b.textContent=frame.replaceAll('|','\n')
    example.append(b)
  })
  $('#rules summary').after(example)
  const extra={
    'word-groups':'Bands run from gold through green and blue to violet as links get trickier. Four mistakes mode ends the round on your fourth miss.',
    honeycomb:'Earn one point for four letters, one per letter for longer words and seven bonus points for a pangram. Keep collecting after six words to reach Queen at twenty.',
    'train-tracks':'Select a larger route for an extra challenge. Each total includes stations. On larger boards, a full line equals the width of the board.',
    'word-grid':'Sprint starts on your first letter. The timer keeps running when you leave. Use Settings for a larger expert board.'
  }
  if(extra[id]){
    const p=document.createElement('p');p.textContent=extra[id];$('#rules').append(p)
  }
}
export function celebrate(board,id){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const icon={'word-grid':'✦','tile-rummy':'♦','memory-lights':'✹','dice-lanes':'⚄','target-numbers':'◎','math-cages':'+','word-tiles':'★',walls:'⚑',carrom:'●','fives-and-threes':'⚂',honeycomb:'✿','word-groups':'✽','domino-pairs':'⚃','word-squares':'◆'}[id]
  if(!icon){
    const train=document.createElement('span')
    train.className='express'
    train.textContent='🚂'
    board.append(train)
    const route=JSON.parse(board.dataset.route).map(i=>board.querySelector('[data-cell="'+i+'"]'))
    const frames=route.map(n=>({transform:'translate('+n.offsetLeft+'px,'+n.offsetTop+'px)'}))
    train.style.width=route[0].offsetWidth+'px'
    train.animate(frames,route.length*115).onfinish=()=>train.remove()
    return
  }
  for(let i=0;i<18;i++){
    const spark=document.createElement('span')
    spark.className='spark';spark.textContent=icon
    board.append(spark)
    spark.animate([{transform:'scale(.15)'},{transform:'rotate('+i*137+'deg) translateY(42cqw) scale(1.4)',opacity:0}],{duration:900+i*25,easing:'ease-out'}).onfinish=()=>spark.remove()
  }
}
