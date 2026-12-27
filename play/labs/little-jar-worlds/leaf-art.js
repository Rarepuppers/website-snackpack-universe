import * as T from "./vendor/three.module.min.js";
import {rise} from "./leaf-walk.js";

export function leafModels(B,defs,part){
  defs.curlslide={name:"Curled leaf slide",tags:["decor"],radius:.18,sound:"leaf"};
  defs.thimble={name:"Thimble pool",tags:["decor"],radius:.085,sound:"ceramic"};
  defs.podlamp={name:"Seedpod lantern",tags:["light"],radius:.082,sound:"soft",light:{color:"#ffae39",power:0,y:.115}};
  const oval=(L,c,x,y,z,sx,sy,sz,rz=0)=>part(L,new T.SphereGeometry(1,10,7),c,{x,y,z,sx,sy,sz,rz});
  const rim=(L,y,r,c)=>part(L,new T.TorusGeometry(r,.005,6,24),c,{y,rx:Math.PI/2});
  const vein=(L,a,b,c,r)=>part(L,new T.TubeGeometry(new T.CatmullRomCurve3(
    Array.from({length:9},(_,i)=>{
      const x=a+(b-a)*i/8,z=c*i/8;
      return new T.Vector3(x,rise(x)+.005+1.9*z*z,z);
    })),10,r,5),"#d5ed76");
  B.curlslide=L=>{
    // Bend a tapered, closed blade, preserving the lower surface for side views.
    const blade=new T.SphereGeometry(1,32,16),v=blade.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=.17*v.getX(i),z=.092*v.getZ(i)*(1-x*1.5);
      v.setXYZ(i,x,rise(x)+.007*v.getY(i)+1.9*z*z,z);
    }
    blade.computeVertexNormals();
    part(L,blade,"#3b934c");
    oval(L,"#50753c",-.07,.023,0,.092,.024,.052);
    vein(L,-.17,.17,0,.005);
    for(const side of [-1,1])for(const x of [-.132,-.082,-.032,.018,.068])
      vein(L,x,x+.062,side*(.06-.14*x),.0026);
  };
  B.thimble=(L,G)=>{
    part(L,new T.CylinderGeometry(.078,.056,.102,24),"#ba6141",{y:.051});
    for(const y of [.013,.082,.104])rim(L,y,y<.05?.062:.078,"#ffbd76");
    for(let i=0;i<14;i++)for(let row=0;row<3;row++){
      const a=(i+row*.5)*Math.PI/7,r=.062+row*.004;
      oval(L,"#803c32",Math.sin(a)*r,.03+row*.019,Math.cos(a)*r,.006,.006,.006);
    }
    oval(G,"#5abfd0",0,.104,0,.073,.005,.073);
    oval(G,"#efffff",-.029,.109,.018,.018,.002,.006);
  };
  B.podlamp=(L,G)=>{
    oval(L,"#9b4924",0,.102,0,.072,.097,.072);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a);
      for(const k of [-1,0,1]){
        const r=k?.064:.071;
        oval(G,"#ffbf49",x*r,.102+k*.043,z*r,.011,.015,.011);
      }
      oval(L,"#718b39",x*.034,.028,z*.034,.036,.027,.036);
    }
    oval(L,"#6b4825",.01,.202,0,.012,.041,.012,-.42);
    oval(L,"#95b944",.05,.221,0,.046,.009,.022,.32);
  };
}

export function inchModel(bead,merge){
  const g=new T.Group(),links=[];
  for(let i=0;i<=10;i++){
    const joint=new T.Group(),r=i===10?.02:.014;
    bead(joint,i===10?"#94c52c":"#8ecf26",0,0,0,r,r,r);
    for(const s of [-1,1]){
      bead(joint,"#fff2ae",0,-.002,s*r*.94,r,.003,.003);
      if(i===10){
        bead(joint,"#311e26",.009,.005,s*.016,.0045,.005,.004);
        bead(joint,"#fffef1",.011,.007,s*.019,.0016,.0016,.0016);
      }
      if(i===0||i===1||i===9)bead(joint,"#547931",0,-.014,s*.008,.005,.008,.005);
    }
    merge(joint);links.push(joint);g.add(joint);
  }
  const drop=bead(g,"#70e2fc",0,0,0,.017,.019,.017,true);
  bead(drop,"#ffffff",-.32,.62,.55,.24,.18,.22,true);
  g.userData={links,drop,wings:[]};
  return g;
}

export function poseInch(g,obj,pose,t,still){
  obj.updateWorldMatrix(true,false);
  obj.matrixWorld.decompose(g.position,g.quaternion,g.scale);
  const {links,drop}=g.userData;
  const phase=still?.42:((t%5)+5)%5,duck=pose==="drop"?Math.max(0,1-Math.abs(phase-.64)*10):0;
  const arch=(1-Math.cos(phase*4*Math.PI))*.5;
  const start=-.148+.125*Math.min(1,phase*1.25)+.044*arch;
  for(let i=0;i<links.length;i++){
    const u=i/10;
    let x=start+u*(.16-.088*arch),lift=Math.sin(u*Math.PI)*arch*.071;
    if(pose==="curl"){
      const a=Math.max(0,u-.32)*5;
      x=-.045+.046*(1-Math.cos(a));lift=Math.min(.074,u*.23)+.047*Math.sin(a);
    }
    links[i].position.set(x,rise(x)+.026+lift-(i>8?.006*duck:0),0);
    // Aim the cream stripe along the body even at the top of a tight curl.
    if(i){
      const a=links[i-1],b=links[i],dx=b.position.x-a.position.x,dy=b.position.y-a.position.y;
      a.rotation.z=Math.atan2(dy,dx);
      a.scale.x=Math.max(.91,Math.hypot(dx,dy)/.021);
    }
  }
  drop.visible=pose==="drop"&&(still||phase<.84);
  const x=still?.11:.153-.17*phase;
  drop.position.set(x,rise(x)+.029,.035);
}
