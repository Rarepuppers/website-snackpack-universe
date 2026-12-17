// One dynamic mesh per journey, no new collision bodies or gameplay RNG.
// Coordinates are local to the active area. The simulation clock freezes on pause.
import * as T from "./vendor/three.module.min.js";

const {sin,cos,PI,hypot}=Math, tau=2*PI;
const cream=0xfff5ce, gold=0xffb52e, coral=0xf56448, teal=0x147075, ice=0x9cf6fd;
const wrap=(x,m)=>x-Math.floor(x/m)*m;
const palette=new Map();
function tint(hex) {
  if(!palette.has(hex)) palette.set(hex,new T.Color(hex));
  return palette.get(hex);
}

export function activity(game) {
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(4096*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(4096*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",positions);
  geometry.setAttribute("color",colors);
  const surface=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc});
  surface.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,surface);
  mesh.frustumCulled=false;
  mesh.renderOrder=1;
  const movers=game.props.filter(p=>p.traffic || p.type==="oven");
  let cursor=0;
  function vertex(x,y,z,c,a) {
    positions.setXYZ(cursor,x,y,z);
    colors.setXYZW(cursor++,c.r,c.g,c.b,a);
  }
  function patch(x,y,z,u,v,w,h,hex,alpha=1,tip=1) {
    const c=tint(hex);
    vertex(x-w,y,z-h,c,alpha);
    vertex(x+w,y,z+h,c,alpha);
    vertex(x+u-w*tip,y,z+v-h*tip,c,alpha);
    if(!tip)return;
    vertex(x+u-w*tip,y,z+v-h*tip,c,alpha);
    vertex(x+w,y,z+h,c,alpha);
    vertex(x+u+w*tip,y,z+v+h*tip,c,alpha);
  }
  function star(x,y,z,r,c,a) {
    for(let s=-1;s<=1;s+=2) {
      patch(x,y,z,r*s,0,0,r*.21,c,a,0);
      patch(x,y,z,0,r*s*.81,r*.22,0,c,a,0);
    }
  }
  function arc(x,y,z,r,a,len,width,col,opacity,steps=16) {
    let u=cos(a),v=sin(a);
    const da=len/steps,cs=cos(da),sn=sin(da);
    for(let j=0;j<steps;j++){
      const nu=u*cs-v*sn,nv=v*cs+u*sn;
      patch(x+r*u,y,z+r*v,r*(nu-u),r*(nv-v),width*(nu+u)*.5,width*(nv+v)*.5,
        col,opacity*(j+1)/steps);
      u=nu;v=nv;
    }
  }
  function wings(t,x,z,w,hex,a) {
    for(let s=-1;s<=1;s+=2){
      const lift=w*(.34+.28*sin(t));
      patch(x,.076,z,lift,s*w*.61,.081*w,0,hex,a);
      patch(x+lift,.076,z+s*w*.61,-.14*w,s*w*.49,.084*w,0,hex,a,0);
    }
  }
  function sails(t,x,z) {
    const y=1.97;
    for(let n=0;n<4;n++) {
      const a=t*.92+n*PI/2,dy=cos(a),dz=sin(a);
      function point(d,l,c) {vertex(x+.682,y+dy*d-dz*l,z+dz*d+dy*l,tint(c),1);}
      for(let i=0;i<5;i++){
        const r=.14+i*.227,u=r+.212;
        const c=i===4?coral:cream;
        point(r,-.067,c);point(r,.174,c);point(u,.174,c);
        point(r,-.067,c);point(u,.174,c);point(u,-.067,c);
      }
    }
  }
  function kitchen(t,k) {
    // Bunting only above the counters, with a scallop between fastenings.
    for(let s=-1;s<=1;s+=2) {
      const limit=k===0?3.14:k===5?19.3:11.21;
      const length=k===0?3:k===5?13:8;
      for(let n=0;n<22;n++){
        const x=length*(n/11-1),r=length/11;
        const sag=.28*sin(PI*(n%11)/11);
        if(k>=3) patch(x+r*.5,1.31-sag,s*limit,.08*sin(t*2+n),s*(.48+.08*sin(t*2+n)),r*.47,0,
          [coral,cream,teal,gold][n%4],.96,0);
        if(n%2===0) star(x,k===0?.05:1.27-sag,s*limit,.059+.039*sin(t*2+n),cream,.92);
      }
    }
    for(const p of movers) {
      if(!p.alive||p.stage!==k)continue;
      if(p.traffic){
        const v=p.body.getLinearVelocity().x;
        if(Math.abs(v)<.05)continue;
        for(let s=-1;s<=1;s+=2) {
          const x=p.x+Math.sign(v)*p.t.w*.48;
          patch(x,.033,p.y+s*.232,Math.sign(v)*1.12,s*.083,0,.053,0xffde8c,.35,4);
        }
      }else{
        for(let n=0;n<5;n++){
          const f=wrap(t*.46+n*.2,1);
          arc(p.x+.14*sin(t*2+n),p.t.height+f*.98,p.y+.22*sin(t+n),.07+.13*f,t+n,4,.027,cream,.75*(1-f),7);
        }
      }
    }
  }
  function landscape(t,k,hole) {
    if(k===6){
      sails(t,1.035,12.984);sails(t,-3.35,-12.984);
      for(let j=0;j<32;j++){
        const x=wrap(j*5.12+t*.56,17)-8.5,z=10.4*sin(j*6.91)+.19*cos(j+t);
        const dist=hypot(x-hole.x,z-hole.y);
        if(dist<hole.r+.24)continue;
        const a=t*2.1+j;
        patch(x,.073,z,.149*cos(a),.149*sin(a),-.038*sin(a),.038*cos(a),j%3?0xffef86:cream,.83,0);
      }
    } else {
      // Small schools turn away from the player's rim, below the bright surface.
      for(let n=0;n<21;n++){
        const shoal=Math.floor(n/7);
        const u=wrap(t*(.62+shoal*.14)+n*.437+shoal*5,16)-8;
        const v=6.27*sin(shoal*2.4+.69)+.89*sin(u*.71+shoal)+.53*sin(n*4);
        const dx=u-hole.x,dz=v-hole.y,d=hypot(dx,dz)||.01;
        const flee=Math.max(0,hole.r+1.43-d);
        const x=u+dx/d*flee,z=v+dz/d*flee;
        if(Math.abs(x)>8.53)continue;
        const tilt=.066*sin(t*8+n);
        patch(x,.027,z,.269,tilt,0,.057,0x103d65,.59,0);
        patch(x,.027,z,-.104,-tilt,0,.016,0x103d65,.48,4);
      }
      for(let n=0;n<42;n++){
        const x=8.39*sin(37*n),z=10.97*cos(n*4.71+n*.013);
        const phase=Math.max(0,sin(1.93*t+n*7.53));
        if(phase>.2)star(x,.038,z,.041+.101*phase,0xbdffff,phase*.84);
      }
      for(const p of movers)if(p.alive&&p.stage===k){
        const v=p.body.getLinearVelocity().x;
        if(Math.abs(v)>.048)for(let s=-1;s<=1;s+=2)for(let i=0;i<3;i++){
          const a=wrap(t*.94+i/3,1),d=1.14+a*.46;
          patch(p.x-Math.sign(v)*a,p.t.r*.03,p.y+s*d,-Math.sign(v)*.74,s*.28,.023,s*.049,cream,(1-a)*.87,0);
        }
      }
    }
    for(let n=0;n<5;n++){
      const x=wrap(t*.931+Math.abs(n-2)*.481+5,18)-9;
      wings(t*5+n,x,-2.65+.66*n+1.81*sin(.33*x+t*.09),.229+.032*sin(n),k===6?0x354943:cream,.87);
    }
  }
  function space(t,k,hole) {
    // Subtle drift behind the playfield. The final area spirals toward its singularity.
    const target=movers.find(p=>p.stage===k&&p.alive);
    const cx=k===17&&target?target.x:0,cz=k===17&&target?target.y:0;
    const hue=[ice,0x7ccaff,0xffbd88,gold,0xff95c2,0xa2a4ff,ice,coral][k-10];
    for(let n=0;n<92;n++){
      const f=wrap(n*.618-t*(k===17?.073:.012),1);
      const angle=2.39996*n+t*.047+(k===17?4.78*f:0);
      const x=k===17?cx+f*9*cos(angle):8.8*sin(angle);
      const z=k===17?cz+f*9*sin(angle):11.74*cos(4.18*n+t*.018);
      if(Math.abs(x)>8.83||Math.abs(z)>11.7)continue;
      const light=.55+.3*sin(t*1.81+n*3);
      if(n%7===0)star(x,.024,z,.121*light+.033,cream,light);
      else patch(x,.023,z,.053*sin(angle),.116*cos(angle),.026*cos(angle),-.026*sin(angle),hue,light,0);
    }
    for(let n=0;n<4;n++){
      const r=2.89+n*1.79;
      const a=t*(.1+.057*n)*(k%2?1:-1)+n*4.95;
      arc(cx,.027,cz,r,a,1.18,.013,hue,.47,25);
      star(cx+r*cos(a+1.18),.04,cz+r*sin(a+1.18),.124,cream,.83);
    }
    if(k===10||k===11){
      for(let n=0;n<6;n++){
        const x=wrap(t*.736+n*.51+1,16)-8;
        const z=-3.48+sin(x*.43)*2+n*.12;
        patch(x,.04,z,-.556,-.093,0,.048,0xc5e9ff,.53,0);
      }
    } else if(k<17){
      for(let n=0;n<3;n++){
        const f=wrap(t*.078+n*.328,1);
        const x=15*f-7,z=(n-1)*5+5*f-2.5;
        const a=.74*sin(f*PI)**3;
        patch(x,.056,z,-1.74,-.58,.018,-.051,hue,a,0);
        star(x,.061,z,.105,cream,a);
      }
    }
    // A faint rim current moves with the hole rather than obscuring its face.
    if(k>=14)arc(hole.x,.035,hole.y,hole.r+.16,t*1.14,2.22,.029,hue,.84);
  }
  function update(k,t,hole,open,reduced) {
    mesh.visible=open===1;
    if(!mesh.visible)return;
    cursor=0;
    const clock=reduced?0:t;
    if(k===0||k>=3&&k<=5)kitchen(clock,k);
    else if(k>=6&&k<=9)landscape(clock,k,hole);
    else if(k>=10)space(clock,k,hole);
    geometry.setDrawRange(0,cursor);
    mesh.visible=cursor>0;
    if(cursor){
      positions.clearUpdateRanges();colors.clearUpdateRanges();
      positions.addUpdateRange(0,cursor*3);colors.addUpdateRange(0,cursor*4);
      positions.needsUpdate=colors.needsUpdate=true;
    }
  }
  return {mesh,update};
}
