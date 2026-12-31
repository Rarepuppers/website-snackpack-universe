// Paint once on entry. The coordinates here match the authored X/Z map, never
// the hunt random stream. The one ground plane has no selectable geometry.
import { mulberry32, pick } from './rng.js';
import { PROP_DIMS } from './data/bakery-hills.js';
import { PAID_PROP_DIMS } from './data/paid-places.js';

export function townGround(place) {
  const {x0,x1,z0,z1}=place.bounds;
  const width=x1-x0+.8, depth=z1-z0+.8;
  const north=place.theme==='boardwalk'?5:0;
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(width*64);
  canvas.height=Math.ceil((depth+north)*64);
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/width,canvas.height/(depth+north));
  c.translate(.4-x0,.4-z0+north);
  const random=mulberry32(place.seed+492);
  // A separate stream keeps the paving, planting and prop shadows stable.
  const trim=mulberry32(place.seed+2041);
  const harbour=place.theme==='boardwalk', night=place.colour?.night, street=place.theme==='street-party';
  const lawn=place.colour?.main??'#94af63';
  function ellipse(x,z,w,d,color,angle=0){
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,z,w,d,angle,0,Math.PI*2); c.fill();
  }
  function glow(x,z,w,d,color){
    c.save();
    c.translate(x,z); c.scale(w,d);
    const g=c.createRadialGradient(0,0,.12,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,'transparent');
    c.fillStyle=g; c.fillRect(-1,-1,2,2);
    c.restore();
  }
  function stone(x,z,w,d,r,color){
    c.fillStyle=color; c.beginPath(); c.roundRect(x,z,w,d,r); c.fill();
  }
  c.fillStyle=lawn; c.fillRect(x0-1,z0-1,width+2,depth+2);
  for(let i=0;i<240;i++){
    const x=x0+random()*width,z=z0+random()*depth;
    glow(x,z,.6+random()*2,.4+random(),i%2?'#ffe69438':'#19382535');
  }
  // Small clusters leave quiet space between details.
  for(let i=0;i<900;i++){
    const x=x0+random()*width,z=z0+random()*depth;
    const grass=!harbour && !night;
    for(let j=-1;j<=1;j++){
      ellipse(x+j*.055,z+.035*Math.abs(j),.018,grass?.07:.027,j?'#49442130':'#fff6ae68',j*-.58);
    }
    if(grass && i%7===0) {
      for(let k=0;k<4;k++) ellipse(x+.034*Math.sin(k*1.571),z+.034*Math.cos(k*1.571),.029,.031,'#fff5d3');
      ellipse(x,z,.026,.026,'#e79e32');
    }
  }
  const paving=harbour?['#ca9667','#c99362','#c68f5d','#d29c68']:
    night?['#955f57','#966354','#ac7360','#9d6756']:
    street?['#cb8d72','#c78269','#d5997c','#bd806c']:
    ['#ebc990','#efcf9c','#eac38b','#e3bf8f','#e3bb83'];
  for(const [x,z,w,d] of place.paths) {
    c.save(); c.translate(x,z);
    if(w<d) c.rotate(Math.PI/2);
    const l=Math.max(w,d), b=Math.min(w,d);
    stone(-l/2,-b/2-.08,l,b+.16,.05,'#50361e48');
    stone(-l/2,-b/2,l,b,.04,harbour?'#936448':night?'#70454b':'#be966b');
    c.beginPath(); c.rect(-l/2,-b/2,l,b); c.clip();
    const rows=harbour?1:Math.round(b/.36), h=b/rows;
    for(let row=0;row<rows;row++){
      const top=-b/2+row*h;
      for(let u=-l/2-(row%2)*.31;u<l/2;){
        const size=harbour?.29:.46+random()*.24;
        stone(u+.008,top+.012,size-.016,h-.026,harbour?.012:.06,pick(random,paving));
        stone(u+.04,top+.02,size-.08,.021,.01,'#fff1bd59');
        if(harbour){
          for(const side of [-1,1]) ellipse(u+.14,side*(b/2-.12),.022,.022,'#70432f');
          ellipse(u+.07,random()*.5-.25,.009,.22,'#70351938');
          const knot=top+h*(.2+.6*trim());
          for(const radius of [.059,.033]) {
            ellipse(u+.16,knot,radius,radius*2.3,'#663d284d');
            ellipse(u+.16,knot,radius-.012,radius*2.3-.021,'#edb971ae');
          }
          stone(u+.24,top+.12,.012,h-.24,.006,'#ffdb9a59');
        } else {
          stone(u+.05,top+h-.052,size-.1,.024,.01,'#69313d36');
          if(trim()<.24)ellipse(u+size*.74,top+h*.4,.042,.017,'#5f392423',-.22);
          if(street && trim()<.33) {
            // Paper streamers lying in the joints between paving stones.
            c.save(); c.translate(u+size*.47,top+.125); c.rotate(trim()*3);
            stone(-.062,-.025,.124,.05,.008,pick(trim,['#fff1a8','#9dcabd','#e67566']));
            c.restore();
          }
        }
        u+=size;
      }
    }
    c.restore();
  }
  for(const [x,z,w,d] of place.water??[]){
    stone(x-w/2-.06,z-d/2-.06,w+.12,d+.12,.26,'#fff2c5');
    stone(x-w/2,z-d/2,w,d,.23,'#408fa0');
    glow(x,z,w*.48,d*.48,'#216283d4');
    for(let i=0;i<w*d*4;i++){
      ellipse(x+(random()-.5)*(w-.38),z+(random()-.5)*(d-.32),random()*.15+.04,.018,i%3?'#8ed8cf82':'#dfffffc4');
    }
  }
  // Continue the harbour beyond the playable edge for the high lighthouse.
  if(harbour){
    const waves=mulberry32(173);
    const sea=c.createLinearGradient(0,z0-north,0,z0);
    sea.addColorStop(0,'#548e92');
    sea.addColorStop(.7,'#39889f');
    sea.addColorStop(1,'#65bdb1');
    c.fillStyle=sea;
    c.fillRect(x0-.5,z0-north-.5,width+1,north+.42);
    for(let i=0;i<330;i++){
      const x=x0+waves()*width,z=z0-waves()*north;
      ellipse(x,z,.08+waves()*.2,.019,i%4?'#9ce8dc80':'#f1fff3cf');
      if(i%6===0) ellipse(x+.08,z+.085,.085,.017,'#c1f5df94');
    }
    for(let x=x0-.5;x<x1+.55;x+=.29){
      const z=z0-.11+.082*Math.sin(x*2.5);
      ellipse(x,z,.32,.14,'#fff2c5');
      ellipse(x,z-.07,.32,.145,'#6bc1b4');
    }
  }
  // Handle the occlusion under every static prop in the same texture.
  for(const [type,x,z,deg,s] of [...place.props,...place.gags.map(g=>g.prop)]){
    const [w,d,h]=PROP_DIMS[type]??PAID_PROP_DIMS[type]??[1,1,1];
    if(night && type.startsWith('lantern')) {
      glow(x,z,2.15,1.86,'#ff9234c9');
      glow(x,z+.32,1.32,.91,'#ffdf88b3');
    }
    c.save(); c.translate(x,z); c.rotate(-deg*Math.PI/180); c.scale(s,s);
    glow(.16*h,-.09*h,.72*w+.15,.72*d+.16,'#32202c70');
    glow(0,0,.62*w+.12,.64*d+.1,'#361a187a');
    if(type==='bandstand'){
      for(let k=0;k<60;k++){
        const a=k*Math.PI/30;
        stone(1.9*Math.cos(a),1.56*Math.sin(a),.12,.105,.035,k%2?'#f5cb76':'#ffedac');
      }
    }
    if(type==='tree'||type==='flowerbox'||type==='pumpkin'){
      for(let k=0;k<14;k++){
        const a=random()*Math.PI*2,r=w*(.26+.4*random());
        ellipse(Math.cos(a)*r,Math.sin(a)*r,.04,.09,pick(random,['#e1a63b','#ba662f','#eec35d','#698334']),a);
        if(!night && !harbour && !street && k%3===0) {
          const px=Math.cos(a)*r,pz=Math.sin(a)*r;
          ellipse(px,pz,.008,.102,'#87452697',a);
          for(const side of [-1,1]) ellipse(px+side*.043*Math.cos(a),pz+side*.043*Math.sin(a),.028,.047,'#d47928',a+side*.7);
        }
      }
    }
    c.restore();
  }
  return {canvas,width,depth:depth+north,north};
}
