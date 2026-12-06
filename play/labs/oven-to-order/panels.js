import { bakery, goods, upgrades } from './data/shops.js';
import { upgradeCost } from './engine.js';
import { asset } from './resources.js';

export const price=value=>'$'+Math.floor(value+1e-6).toLocaleString('en-US');

export function showPanel(name,context) {
  const {state,settings,open,close,change,claim,upgrade,away,review,reset}=context;
  const panel=document.querySelector('#panel');
  const title=document.querySelector('#sheet-title');
  panel.replaceChildren();
  function heading(text) { title.textContent=text; }
  function paragraph(text,css='') {
    const p=document.createElement('p'); p.textContent=text; p.className=css; panel.append(p); return p;
  }
  function button(label,action,secondary=false,target=panel) {
    const node=document.createElement('button'); node.type='button'; node.textContent=label;
    if (secondary) node.className='secondary'; node.onclick=action; target.append(node); return node;
  }
  function row(label,detail,icon) {
    const node=document.createElement('div'); node.className='panel-row';
    if (icon) {
      const image=new Image(); image.alt=''; image.src=asset('webp/ui/'+icon+'.webp'); node.append(image);
    }
    const text=document.createElement('span'); text.className='row-copy';
    const strong=document.createElement('strong'); strong.textContent=label; text.append(strong);
    if (detail) { const small=document.createElement('small'); small.textContent=detail; text.append(small); }
    node.append(text); panel.append(node); return node;
  }
  if (name==='pause') {
    heading('Bakery paused');
    button('Resume baking',close);
    button('Bakery map',()=>open('map'),true);
    button('Wardrobe',()=>open('wardrobe'),true);
    button('Settings',()=>open('settings'),true);
    if (!globalThis.OVEN_NATIVE) button('Run the 20-second performance check',()=>{
      const url=new URL(location.href); url.search='?perf=20'; location.href=url;
    },true);
    if (review) button('Open a new review shift',()=>open('reset'),true);
  } else if (name==='map') {
    heading('Bakery Hills');
    const now=new Image(); now.className='map-art'; now.alt='The road winds through the farms of Bakery Hills';
    now.src=asset('webp/art/map.webp'); panel.append(now);
    row('Mabel’s Bakery',state.paid+' of '+bakery.pads.length+' improvements','shop_bakery');
    button(state.paid ? 'Return to the Bakery' : 'Open Mabel’s Bakery',close);
    button('Daily order',()=>open('daily'),true);
    button('Wardrobe',()=>open('wardrobe'),true);
    button('Settings',()=>open('settings'),true);
  } else if (name==='upgrade') {
    heading('Upgrade desk');
    paragraph(price(state.wallet)+' available','lead');
    for (const [id,entry] of Object.entries(upgrades)) {
      const level=state.upgrades[id];
      const cell=row(entry.title,'Level '+level+' / '+entry.max,({speed:'speed',capacity:'stack',machine:'machine_speed',magnet:'magnet',helperSpeed:'helper',helperCapacity:'helper'})[id]);
      const cost=upgradeCost(state,id);
      button(level===entry.max ? 'Max' : price(cost),()=>upgrade(id),false,cell).disabled=
        level===entry.max || state.wallet<cost || (id.startsWith('helper') && state.paid<7);
    }
  } else if (name==='offline') {
    heading('While you were away');
    paragraph(price(away)+' earned','lead');
    paragraph('Your crew kept working with the supplies and stations you left them.');
    button('Back to the Bakery',close);
  } else if (name==='daily') {
    const order=state.order;
    heading('Daily order');
    paragraph(order.count+' '+goods[order.item]+' for Bakery Hills','lead');
    row('Orders filled',Math.min(order.progress,order.count)+' / '+order.count,'daily');
    row('Reward',price(order.reward),'cash');
    button(order.claimed ? 'Reward collected' : 'Collect reward',claim).disabled=order.claimed || order.progress<order.count;
  } else if (name==='complete') {
    heading('Mabel’s Bakery complete');
    paragraph('★'.repeat(state.stars)+'☆'.repeat(3-state.stars),'stars').setAttribute('aria-label',state.stars+' out of 3 stars');
    row('Shop bonus','Sales earn 25% more in the completed Bakery','star_on');
    row('Bakery rating','Earn $310 per minute and sustain it for 60 seconds for the third star.','shop_bakery');
    button('Keep baking',close);
    button('Back to the map',()=>open('map'),true);
    if (review) button('Preview the Full Game sheet',()=>open('unlock'),true);
  } else if (name==='wardrobe') {
    heading('Wardrobe');
    row('Sunny apron','Equipped','wardrobe');
    row('Wooden tray','Equipped','stack');
    button('Back to the map',()=>open('map'),true);
  } else if (name==='settings') {
    heading('Settings');
    for (const [key,label,icon] of [
      ['music','Music','music_on'],['sounds','Sound effects','sound_on'],['haptics','Haptics','vibe_on'],
      ['handed','Handedness','hand_right'],['tapToMove','Tap station to move','hand_left'],
      ['reduced','Reduce motion','pause'],['bigText','Large text','settings'],
    ]) {
      const value=settings[key];
      const cell=row(label,'',icon);
      const toggle=button(typeof value==='boolean' ? value ? 'On' : 'Off' : value==='right' ? 'Right' : 'Left',
        ()=>change(key,typeof value==='boolean' ? !value : value==='right' ? 'left' : 'right'),true,cell);
      toggle.setAttribute('aria-label',label+' '+toggle.textContent.toLowerCase());
      if (typeof value==='boolean') toggle.setAttribute('aria-pressed',String(value));
    }
    if (globalThis.OVEN_NATIVE || review) {
      const restore=button('Restore purchase',()=>{},true);
      restore.disabled=true;
    }
    const link=document.createElement('a');
    link.className='action-link'; link.textContent='Privacy';
    link.href='https://www.snackpackuniverse.com/privacy/oven-to-order/';
    if (globalThis.OVEN_NATIVE) link.onclick=event=>{
      event.preventDefault();
      globalThis.ReactNativeWebView?.postMessage(JSON.stringify({type:'privacy'}));
    };
    panel.append(link);
  } else if (name==='unlock' && review) {
    heading('Full Game');
    paragraph('One purchase. No ads. No subscription.');
    row('Two more shops','Pete’s Popcorn Diner and the Snack Haul Depot','full_game');
    button('Preview grown-up check',()=>open('parent'));
    paragraph('Store checkout will be connected for the native release.');
  } else if (name==='parent' && review) {
    heading('A quick grown-up check');
    const first=21+Math.floor(Math.random()*31),second=12+Math.floor(Math.random()*24);
    const label=document.createElement('label'); label.className='adult-code'; label.textContent='What is '+first+' + '+second+'?';
    const input=document.createElement('input'); input.type='text'; input.inputMode='numeric'; input.autocomplete='off'; label.append(input); panel.append(label);
    const result=paragraph('This is a screen preview.');
    button('Continue',()=>{
      if (input.value.trim()===String(first+second)) result.textContent='Check passed. Checkout is unavailable in this review build.';
      else {
        open('parent');
        const message=panel.querySelector('p');
        message.textContent='Try the new question.';
        panel.querySelector('input').focus();
      }
    });
  } else if (name==='reset' && review) {
    heading('Start a new shift?');
    paragraph('This replaces the Bakery progress saved by this review file.');
    button('Start a new shift',reset);
    button('Keep this shift',()=>open('pause'),true);
  }
}
