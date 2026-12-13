// Draw the fixed scenery in map coordinates. The game camera and target
// picking stay independent of this illustration. Never plot the crowd.
import { mulberry32 } from './rng.js';

export function paintAtlas(canvas,place,view,counts){
  const ratio=Math.min(3,Math.max(2,window.devicePixelRatio||1));
  canvas.width=Math.min(3000,Math.ceil(canvas.clientWidth*ratio/3)*3);
  canvas.height=canvas.width/3;
  const c=canvas.getContext('2d'),unit=canvas.width/1200;
  c.scale(unit,unit);
  c.lineJoin='round';c.lineCap='round';
  const rnd=mulberry32(place.seed+103), pick=a=>a[Math.floor(rnd()*a.length)];
  const sea=place.id==='honey-harbour',night=place.id==='chilli-ridge',street=place.id==='snackville';
  const ink='#623f32',paper='#fff1c5',red='#c74732',pine='#306849',sun='#ffd063',teal='#298884';
  function finish(fill,stroke,width=2){
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function oval(x,y,w,h,fill,stroke,l){
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);finish(fill,stroke,l);
  }
  function box(x,y,w,h,r,fill,stroke,l){
    c.beginPath();c.roundRect(x,y,w,h,r);finish(fill,stroke,l);
  }
  function shape(points,fill,stroke,l){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill)c.closePath();
    finish(fill,stroke,l);
  }
  const line=(points,col,w=2)=>shape(points,null,col,w);
  function gradient(top,bottom,y,h){
    const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
  }
  const ground=sea?['#f6d694','#e7b56e']:night?['#4f4c6b','#844c51']:street?['#c1c875','#8fb86a']:['#c2d977','#8cb750'];
  box(0,0,1200,400,0,gradient(...ground,0,400));
  // Small leaf clusters and flower beds leave the paths legible.
  for(let i=0;i<320;i++){
    const x=rnd()*1200,y=rnd()*400;
    oval(x,y,5+rnd()*24,3+rnd()*10,i%2?'#fff5a326':'#4e582518');
    for(let j=0;j<3;j++){
      const u=x+16*rnd()-8,v=y+9*rnd()-4;
      if(sea||night) oval(u,v,2.5,1.4,'#fff0b774');
      else if(i%4)line([u-2,v-2,u,v+1,u+2,v-3],'#54854499',1.6);
      else oval(u,v,2.6,2.4,pick([paper,'#f59158',sun]));
    }
  }
  for(const [x,z,w,d] of place.paths){
    c.save();c.translate(600+x*20,200+z*20);
    if(d>w)c.rotate(Math.PI/2);
    const a=Math.max(w,d)*10,b=Math.min(w,d)*8;
    box(-a,-b,a*2,b*2,5,sea?'#c58b54':night?'#a36355':street?'#df966d':'#f3d794',sea?'#976141':night?'#6a424b':'#c19856',2);
    line([-a+2,-b+2,a-2,-b+2],'#fff0ae94',2);
    for(let u=-a+3;u<a-7;u+=sea?11:14){
      if(sea)line([u,-b+1,u,b-1],'#78463ca8',1.5);
      else for(let j=-1;j<=1;j++)box(u+(j===0?5:0),j*b*.6-2,9,5,2,rnd()<.55?'#ffedb753':'#95482924');
    }
    c.restore();
  }
  for(const [x,z,w,d] of place.water??[]){
    const a=600+(x-w/2)*20,b=200+(z-d/2)*20;
    box(a,b,w*20,d*20,12,gradient('#4dbdc2','#278cae',b,d*20),paper,5);
    for(let i=0;i<w*d*.86;i++){
      const u=a+6+rnd()*(w*20-23),v=b+6+rnd()*(d*20-12);
      line([u,v,u+4,v-2,u+9,v,u+13,v-1],'#bcf4e6c9',1.7);
    }
  }
  function flag(x,y){
    line([x,y,x,y-15],ink,2);shape([x,y-15,x+13,y-11,x,y-7],red,ink,1);
  }
  function tree(x,y,r){
    oval(x+3,y+2,r,.38*r,'#31462245');
    box(x-3,y-12,6,15,2,ink);
    for(const [dx,dy] of [[-.4,-.72],[.4,-.72],[0,-1.2]]){
      oval(x+dx*r,y+dy*r,.67*r,.72*r,pine);
      oval(x+dx*r-1,y+dy*r-2,.59*r,.55*r,dy===-1.2?'#a7ce47':'#70aa40');
    }
    oval(x-4,y-r*1.42,r*.25,r*.13,'#e2ed85');
    if(r>10)for(const [dx,dy] of [[-6,-10],[4,-14],[7,-6]])oval(x+dx,y+dy,2.4,2.4,'#f25933',ink,.7);
  }
  function house(type){
    const roof=pick([red,'#b44a3b',teal,'#466c91','#c56d31']);
    box(-24,-19,48,31,3,gradient('#e5aa68',paper,-16,28),ink);
    box(-5,-4,10,16,3,'#75402b',ink,1);
    for(const x of [-15,15]){
      box(x-5,-5,10,10,1,night?sun:'#7fbdc7',ink,1.7);
      line([x,-4,x,4],paper,1.5);line([x-6,6,x+6,6],ink,2);
    }
    box(10,-35,8,16,1,'#a85b3a',ink);box(8,-37,12,5,1,paper,ink,1.5);
    shape([-29,-9,-20,-28,19,-28,29,-9],roof,ink);
    line([-19,-26,18,-26],'#fff1baaf',3);
    for(let x=-16;x<=16;x+=8)line([x,-23,x*1.26,-12],'#54271f55',1.6);
    shape([-10,-9,0,-20,10,-9],paper,ink,1.7);
    oval(0,-12,2.6,2.6,teal);
    if(type==='cornerShop'||type==='shellShop')awning(0,-3,.74);
  }
  function awning(x,y,s){
    const tone=pick([red,teal,'#3d75a5','#b34c69']);
    c.save();c.translate(x,y);c.scale(s,s);
    box(-22,-11,44,15,3,ink,ink,2);
    for(let i=0;i<7;i++){
      const u=-21+i*6,col=i%2?paper:tone;
      box(u,-11,6.2,13,1,col);
      oval(u+3,2,3,3,col);
    }
    line([-19,-9,19,-9],'#fff6c263');c.restore();
  }
  function pavilion(type){
    oval(0,3,30,13,'#ca8648',ink);oval(0,0,29,11,'#ffdd91',ink);
    for(const x of [-20,20])line([x,1,x,-17],ink,4);
    for(let i=0;i<6;i++)shape([0,-36,-30+i*10,-11,-20+i*10,-11],i%2?paper:type==='gazebo'?teal:red);
    line([-30,-11,0,-36,30,-11,-30,-11],ink);
    flag(0,-36);
  }
  for(const [type,x,z,deg,s] of place.props.slice().sort((a,b)=>a[2]-b[2])){
    const u=600+x*20,v=200+z*20;
    c.save();c.translate(u,v);c.scale(s,s);
    const large=/cottage|tent|gazebo|bandstand|Shop|adobe|townhouse|lighthouse/.test(type);
    oval(3,6,large?30:13,large?9:5,'#49311e38');
    if(/cottage|adobe|townhouse|Shop/.test(type))house(type);
    else if(/tent|gazebo|bandstand/.test(type))pavilion(type);
    else if(type==='tree'||type==='bush')tree(0,4,type==='tree'?14:9);
    else if(/stall|Stall|Cart|feteGame/.test(type)){
      box(-18,-7,36,18,2,'#b46a35',ink);
      for(let i=-2;i<=2;i++)oval(i*7,4,3.4,3.4,pick([sun,'#ef5734','#b4d44e']));
      awning(0,-9,1);
    }else if(type==='fishingBoat'){
      c.rotate(deg*Math.PI/180);
      shape([-27,-6,27,-6,18,8,-16,8],red,ink);
      line([-23,-3,23,-3],paper,3);line([0,-6,0,-32],ink);
      shape([-2,-31,-2,-9,-21,-9],paper,ink,1.5);
      shape([3,-27,3,-9,18,-9],sun,ink,1.5);
    }else if(type==='lighthouse'||type==='beacon'){
      const size=type==='beacon' ? .52 : Math.min(1,(v-6)/(70*s));
      c.scale(size,size);
      shape([-15,6,-8,-45,8,-45,15,6],paper,ink);
      for(const y of [-34,-12])box(-11,y,22,9,0,red);
      box(-11,-55,22,15,2,sun,ink);line([-16,-39,16,-39],ink,4);
      shape([-16,-55,0,-69,16,-55],red,ink);
    }else if(type==='fence'||type==='bench'||type==='table'){
      c.rotate(deg*Math.PI/180);
      const a=type==='fence'?20:13;
      box(-a,-5,a*2,10,1,type==='table'?paper:'#bc7c42',ink,1.4);
      for(const dx of [-a+3,a-3])box(dx-2,-8,4,15,1,type==='table'?red:paper,ink,1);
    }else if(type==='lanternArch'||type==='pennants'){
      for(const dx of [-21,21])line([dx,7,dx,-22],ink,3);
      line([-21,-21,0,-16,21,-21],ink,2);
      for(let i=-2;i<=2;i++)oval(i*8,-12-Math.abs(i)*2,3.8,5,i%2?sun:red,ink,1);
    }else if(type==='paradeFloat'||type==='paradeCake'){
      box(-17,-7,34,15,4,'#c85869',ink);box(-12,-17,24,12,3,paper,ink);oval(0,-20,5,5,red,ink);
    }else if(type==='bike'||type==='tractor'){
      for(const dx of [-9,9])oval(dx,1,6,6,paper,ink,3);
      line([-9,1,-4,-9,9,1,6,-12],red,3);
    }else if(type==='lamp'||type==='lanternStand'){
      line([0,4,0,-17],ink,3);oval(0,-16,6,8,sun,ink);oval(0,-16,3,5,paper);
    }else if(/Rock|crate|barrel|hay|beachchair/.test(type)){
      box(-8,-7,16,14,3,/Rock/.test(type)?'#a69485':'#ce8946',ink,1.5);
      line([-6,-3,6,-3],paper,2);
    }else{
      const col=/pumpkin|pepper|apples|mailbox/i.test(type)?'#ed6927':sun;
      oval(0,0,8,7,col,ink,1.6);oval(-2,-2,3,2,paper);oval(2,-7,4,2,pine);
    }
    c.restore();
  }
  // Broken corner frame marks the camera without boxing in the scenery.
  const a=view.toWorld(0,0),b=view.toWorld(view.view.w,view.view.h);
  const x0=Math.max(7,600+20*a.x),x1=Math.min(1193,600+20*b.x);
  const y0=Math.max(7,200+20*a.z),y1=Math.min(393,200+20*b.z);
  box(x0,y0,x1-x0,y1-y0,9,'#fff9bd10','#fffadba6',2.6);
  for(const [x,dx] of [[x0,1],[x1,-1]])for(const [y,dy] of [[y0,1],[y1,-1]]){
    const points=[x+dx*26,y,x,y,x,y+dy*26];
    line(points,'#433022',9);line(points,'#fffbe3',5);
  }
  counts.forEach((n,i)=>{
    if(n!==10)return;
    const x=365+i*400;
    oval(x,357,25,25,teal,paper,4);
    line([x-12,357,x-3,367,x+13,347],paper,5);
  });
}
