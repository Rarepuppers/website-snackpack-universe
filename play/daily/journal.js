// All dates and rollover boundaries use the same UTC clock as the games.
const D=window.SnackPackDaily
const host=document.querySelector('#journal')
const cards=[...document.querySelectorAll('.dl-card')]
const archive=cards.filter(c=>c.hasAttribute('data-replayable'))
const iso=d=>new Date(d).toISOString().slice(0,10)
const ms=86400000
function item(parent,type,text,cls=''){
 const n=document.createElement(type)
 n.className=cls
 n.textContent=text
 parent.append(n)
 return n
}
function showJournal(){
 const today=D.today(),now=Date.parse(today),book=D.log(),done=D.state().games
 const index=Math.floor(now/ms)
 const stamp=day=>day===today?Object.keys(done):book.days[day]||[]
 host.replaceChildren()
 const lists=item(host,'div','','journal-lists')
 function link(parent,card,url){
  const a=item(parent,'a','','pick')
  a.href=url||card.href
  const img=card.querySelector('img').cloneNode()
  img.width=img.height=42
  a.append(img)
  item(a,'span',card.querySelector('h3').textContent)
  return a
 }
 const resume=cards.filter(c=>book.resume[c.dataset.game]?.date===today&&!done[c.dataset.game])
 if(resume.length){
  item(lists,'h2','Continue playing')
  const panel=item(lists,'div','','picks')
  for(const c of resume){
    const entry=book.resume[c.dataset.game]
    const url=new URL(entry.url,location.origin)
    if(url.origin===location.origin&&url.pathname.startsWith('/play/'))link(panel,c,url.href)
  }
 }
 item(lists,'h2','Today’s five')
 const picks=item(lists,'div','','picks')
 for(let i=0;i<5;i++){
  const card=cards[(index*7+i*13)%cards.length]
  const a=link(picks,card)
  if(done[card.dataset.game])item(a,'b','✓','stamp')
 }
 const monday=now-((new Date(now).getUTCDay()+6)%7)*ms
 const weekly=new Set()
 for(let day=monday;day<=now;day+=ms)stamp(iso(day)).forEach(id=>weekly.add(id))
 const goals=[5,7,9],target=goals[Math.floor(monday/ms/7)%3]
 const quest=item(lists,'div','','quest')
 item(quest,'strong',weekly.size>=target?'✓ Weekly challenge complete':'Weekly challenge')
 item(quest,'p','Finish '+target+' different games by Sunday. '+weekly.size+' completed so far.')
 const meter=item(quest,'progress','')
 meter.max=target;meter.value=weekly.size;meter.setAttribute('aria-label','Weekly progress')
 const calendar=item(host,'div','','calendar')
 let month=new Date(today.slice(0,7)+'-01')
 function draw(){
  calendar.replaceChildren()
  const nav=item(calendar,'div','','month')
  const prev=item(nav,'button','‹')
  prev.setAttribute('aria-label','Previous month')
  item(nav,'strong',month.toLocaleDateString('en',{month:'long',year:'numeric',timeZone:'UTC'}))
  const next=item(nav,'button','›')
  next.setAttribute('aria-label','Next month')
  next.disabled=iso(month).slice(0,7)===today.slice(0,7)
  for(const [b,d] of [[prev,-1],[next,1]])b.onclick=()=>{month.setUTCMonth(month.getUTCMonth()+d);draw()}
  const grid=item(calendar,'div','','dates')
  for(const name of 'MTWTFSS')item(grid,'b',name)
  for(let i=0;i<(month.getUTCDay()+6)%7;i++)item(grid,'span','')
  for(let d=+month;new Date(d).getUTCMonth()===month.getUTCMonth();d+=ms){
    const date=iso(d),count=stamp(date).length
    const b=item(grid,'button',new Date(d).getUTCDate(),count?'stamped':'')
    b.setAttribute('aria-label',date+' · '+count+' completed')
    if(date===today)b.setAttribute('aria-current','date')
    b.disabled=d>now
    b.onclick=()=>{
      if(date===today){document.querySelector('#dl-grid').scrollIntoView();return}
      const modal=item(host,'dialog','','archive')
      const close=item(modal,'button','Close')
      close.onclick=()=>modal.close()
      modal.onclose=()=>modal.remove()
      item(modal,'h2',date)
      item(modal,'p','Replay these editions for practice. Your streak stays unchanged.')
      const panel=item(modal,'div','','picks')
      for(const card of archive){
        const url=new URL(card.href)
        url.searchParams.set('daily',date)
        const a=link(panel,card,url.href)
        if(stamp(date).includes(card.dataset.game))item(a,'b','✓')
      }
      modal.showModal()
    }
  }
  item(calendar,'p','Choose a past day to replay '+archive.length+' games. Green stamps show days played on this browser.')
 }
 draw()
 for(const c of cards){
   c.querySelector('.personal')?.remove()
   const stat=book.stats[c.dataset.game]
   if(!stat)continue
   const streak=Date.parse(stat.last)>=now-ms?stat.run:0
   item(c.querySelector('div'),'small','Streak '+streak+' · Best '+stat.best+(stat.time?' · Fastest '+(stat.time/1000).toFixed(1)+'s':''),'personal')
 }
}
showJournal()
window.addEventListener('pageshow',e=>{if(e.persisted)showJournal()})
window.addEventListener('storage',showJournal)
