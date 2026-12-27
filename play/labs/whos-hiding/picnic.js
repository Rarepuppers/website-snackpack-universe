// x, y and z refer to fixed orchard scenery. Foxy is already a normal target.
export const requests=[
  ['biscuit','Find my striped bone biscuit.','On a crate below the orchard.',-8.9,.51,3.5],
  ['bunny','Where’s my pink stuffed bunny?','Look on the hay bales near the bottom.',-.2,.53,4.7],
  ['foxy','Find Foxy-Lox with the paintbrush.','Check the lower right, near the crates.',4.018,0,3.674],
  ['bea','My human wears a sunflower hat.','Bea is by the bench on the left.',-10.2,0,-2.1],
  ['camera','Help me find my green camera.','Look on the bench near the centre.',-1.2,.43,-3.5],
  ['tripod','Spot the three striped tripod legs.','Try the barrel on the far left.',-13,.62,-2.6],
  ['friend','Who’s holding the sunflower?','Look close to the right-hand bench.',3.2,0,-.9],
].map(([id,text,hint,x,y,z])=>({id,text,hint,x,y,z}));

export function picnic(save,store,say,portrait){
  const progress=save.picnicV1??={found:[]};
  const paw=document.createElement('button');
  paw.className='paw';
  document.querySelector('.hud-tools').append(paw);
  const card=document.createElement('dialog');
  card.className='journal picnic';
  document.body.append(card);
  let orchard=false,view,foxyFound=false;
  const step=()=>requests.find(r=>!progress.found.includes(r.id));
  function creditFoxy(){
    if(foxyFound && progress.active && step()?.id==='foxy')progress.found.push('foxy');
  }
  function draw(){
    const r=step();
    paw.hidden=!orchard||!progress.invited;
    if(!orchard)return;
    paw.textContent=r?'🐾 '+progress.found.length+'/7':'🐾 ✓';
    paw.setAttribute('aria-label','Picnic requests · '+progress.found.length+' of 7');
    view.picnic(progress.active?r:null);
  }
  function open(showPostcard=false){
    const r=showPostcard?null:step(),first=r&&progress.found.length<4;
    const name=first?'Corgi’s picnic':'Bea’s picnic picture';
    const intro=first?'Will you help me pack our picnic?':'Corgi found me! Can you help me take a group photo?';
    function still(look){
      const kind=['foxy','corgi'].includes(look)?'cast':'picnic';
      return '<img src="'+portrait({kind,look},'picnic-'+look)+'" alt="">';
    }
    const picture=r?still(progress.active?r.id:first?'corgi':'bea'):
      '<div class="group-photo">'+['foxy','corgi','bea','friend'].map(still).join('')+'</div>';
    card.innerHTML=`<header><strong>${name}</strong><button data-close aria-label="Close">✕</button></header>
      <section>${picture}
      <h2>${!r?'Everyone made it!':progress.active?r.text:intro}</h2>
      <p>${!r?'Picnic postcard earned · 7/7':progress.active?r.hint:'An optional story in The orchard'}</p>
      ${r?`<button class="go" data-help>${progress.active?'Keep looking':'Help'}</button> <button data-close>Later</button>
        ${progress.postcard?'<button data-photo>View postcard</button>':''}`:showPostcard?
        '<button data-requests>Back to requests</button>':
        '<button data-replay>Replay requests</button>'}</section>`;
    if(!card.open)card.showModal();
  }
  paw.onclick=()=>open();
  card.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-photo')&&progress.postcard)return open(true);
    if(b.hasAttribute('data-requests'))return open();
    if(b.hasAttribute('data-replay'))progress.found=[];
    if(b.hasAttribute('data-help')||b.hasAttribute('data-replay')){
      progress.active=true;creditFoxy();draw();store();say(step().text,4700);
    }
    card.close();
  };
  function accept(key){
    const r=step();
    if(!orchard||!r||!progress.active||key!==r.id)return false;
    progress.found.push(r.id);
    creditFoxy();
    if(key==='bea'||!step())progress.active=false;
    if(!step())progress.postcard=true;
    draw();store();
    say(!step()?'Picture perfect! Tap the paw for your postcard.':key==='bea'?'You found Bea! Tap the paw for her request.':'✓ '+step().text,5000);
    return true;
  }
  return {card,accept,foundFoxy(){
    if(!orchard)return;
    foxyFound=true;
    accept('foxy');
  },start(enabled,current,found,hasFoxy){
    orchard=enabled;view=current;
    foxyFound=enabled&&hasFoxy;
    if(enabled&&found)progress.invited=true;
    creditFoxy();
    draw();
  },invite(){
    if(orchard&&!progress.invited){
      progress.invited=true;draw();store();say('Corgi needs a hand! Tap the paw for a picnic request.',4600);
    }
  }};
}
