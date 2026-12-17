// Sculpt in unit-radius coordinates, then scale once to the physics footprint.
// Vary the surface directly on the sphere to keep continents and storms attached.
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
const cream="#fff9dc", gold="#ffb34e", cyan="#6af7ff", lilac="#cdb5ff";
export const celestial=(i,k,r)=>({raw:T,shape})=>{
  function add(g,c,x=0,y=0,z=0,rx=0,rz=0) {
    g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);g.scale(r,r,r);
    shape(g,c);
  }
  // Hundreds of tiny stars share one position/colour buffer. Their silhouettes
  // are only a few pixels wide, so use eight facets and radial normals.
  const stars=[],tints=[],normals=[];
  function bead(x,y,z,s,c) {
    const tint=new T.Color(c);
    const vertex=(u,v,w)=>{
      stars.push((x+u*s)*r,(y+v*s)*r,(z+w*s)*r);
      normals.push(u,v,w);tints.push(tint.r,tint.g,tint.b);
    };
    for(const side of [-1,1]) for(let n=0;n<4;n++) {
      const a=n*Math.PI/2,b=a-side*Math.PI/2;
      vertex(0,side,0);vertex(cos(a),0,sin(a));vertex(cos(b),0,sin(b));
    }
  }
  const sphere=(x,y,z,s,c,sy=1)=>add(new T.SphereGeometry(s,s<.36?12:20,s<.36?8:12).scale(1,sy,1),c,x,y,z);
  const hoop=(s,t,c,angle=.34,y=.84)=>add(new T.TorusGeometry(s,t,6,64),c,0,y,0,Math.PI/2+angle);
  const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  const vein=(points,w,c)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length>20?points.length:points.length*2,w,5,false),c);
  function globe(size,paint,rough=0) {
    const geo=new T.SphereGeometry(size,k===0?28:48,k===0?18:32).rotateX(Math.PI/2),pos=geo.attributes.position;
    const colors=[],color=new T.Color();
    for(let n=0;n<pos.count;n++) {
      const x=pos.getX(n)/size,y=pos.getY(n)/size,z=pos.getZ(n)/size;
      const f=sin(6*x+3*z+sin(9*y))+cos(7*z-4*x)+.42*sin(18*x+3*y)*cos(19*z)+.18*sin(41*z+17*x);
      const a=.74*z+.46*x+.48*y;
      color.set(paint(a,f,x,y,z)).multiplyScalar(1+.06*f);
      colors.push(color.r,color.g,color.b);
      if(rough) pos.setXYZ(n,x*size*(1+rough*f),y*size*(1+rough*f),z*size*(1+rough*f));
    }
    geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    add(geo,null,0,size+.02,0);
  }
  function sun(x,z,s,c) {
    // A granular photosphere and swept prominences instead of a flat white cap.
    const g=new T.SphereGeometry(s,24,16),pos=g.attributes.position,colors=[];
    const base=new T.Color(c),light=new T.Color(cream);
    for(let n=0;n<pos.count;n++){
      const u=pos.getX(n)/s,v=pos.getZ(n)/s;
      const heat=.31+.21*sin(19*u+cos(12*v))+.18*cos(24*v+6*u);
      const tint=base.clone().lerp(light,heat).multiplyScalar(.98+.25*pos.getY(n)/s);
      colors.push(tint.r,tint.g,tint.b);
    }
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    add(g,null,x,.78,z);
    for(let n=0;n<8;n++){
      const a=n*tau/8;
      const pts=Array.from({length:7},(_,j)=>{
        const t=j/6,radius=s*(.85+(n%2?.32:.52)*sin(t*Math.PI));
        return new T.Vector3(x+radius*cos(a+t*.52),.78+s*.15*sin(t*5),z+radius*sin(a+t*.52));
      });
      vein(pts,s*.048,n%2?cream:c);
    }
  }
  function spiral(x,z,s,c,arms) {
    const palette=[c,cream,"#fb9ebb",cyan];
    for(let j=0;j<arms;j++) {
      const points=[];
      for(let n=0;n<=24;n++) {
        const t=n/24,a=j*tau/arms+t*4.1,rad=s*(.1+.85*t);
        const px=x+rad*cos(a),pz=z+rad*sin(a);
        points.push(new T.Vector3(px,.5+.08*sin(a),pz));
        bead(px+.06*s*sin(46*n),.56+.08*sin(a),pz+.088*s*cos(29*n),s*(.069-.03*t),palette[n%4]);
      }
      vein(points,.048*s,c);
      // Offset a second dust lane so the arms stay legible at phone scale.
      vein(points.map(p=>new T.Vector3(x+(p.x-x)*.78,p.y+.047,z+(p.z-z)*.78)),.023*s,palette[(j+2)%4]);
      for(let n=0;n<20;n++) {
        const p=points[n+3];
        bead(p.x+.126*s*sin(27*n),p.y+.072,p.z+.106*s*cos(12*n),s*(.025+.022*cos(n)),palette[(n+j)%4]);
      }
    }
    sphere(x,.53,z,.37*s,c,.65);
    sphere(x,.62,z,.27*s,cream);
  }
  if(i===4) {
    if(k===0) {
      for(const [x,z,w] of [[-.5,.05,.43],[.47,.08,.48],[.16,-.29,.47],[-.11,.21,.59]])
        sphere(x,.55,z,w,cream);
      for(let n=0;n<3;n++) bead(n*.34-.34,.26,-.53,.09,cyan);
    } else if(k===1) {
      sphere(0,.23,0,.94,"#298778",.23);
      add(new T.CylinderGeometry(.29,.79,1.13,10),"#85403f",0,.91,0);
      hoop(.31,.073,gold,0,1.47);
      for(let j=0;j<5;j++) {
        const a=tau*j/5;
        vein([.28,.44,.64,.82].map((v,n)=>new T.Vector3(v*sin(a+n*.08),1.5-n*.375,v*cos(a+n*.08))),.036,"#ff602e");
      }
    } else if(k===2) {
      globe(.78,(a,f)=>f>1?cream:f>-.3?"#caefff":"#75cafa",.085);
      hoop(.94,.034,cyan);
    } else {
      globe(.95,(a,f,x,y,z)=>{
        if(Math.abs(a)>.91 || sin(17*a+1.1*f+x)>.95 && f<.6) return "#fffde9";
        if(f>.28) return f>1.44?"#d0c473":f>.8?"#38ad67":"#92df5b";
        return f>.04?"#3ad9dd":f>-.75?"#208cde":"#254cbe";
      });
      hoop(.963,.021,cyan,.03,.99);
    }
  } else if(i===5 && k<2) {
    box(0,.63,0,.5,.46,.85,gold);
    for(const side of [-1,1]){
      box(.62*side,.63,0,.72,.08,.97,"#93dfff");
      for(let a=0;a<2;a++) for(let b=-1;b<=1;b++)
        box((.45+a*.34)*side,.69,b*.31,.29,.06,.26,b ? "#2652ae":"#497cef");
    }
    add(new T.CylinderGeometry(.34,.08,.21,16),cream,0,1,0);
    bead(0,1.17,0,.086,"#ff5557");
    if(k===1) {
      hoop(.94,.066,cream,.48); hoop(.94,.02,cyan,.48,.94);
      for(let n=0;n<6;n++) {
        const a=n*tau/6;
        sphere(.94*cos(a),.84-.43*sin(a),.83*sin(a),.127,n%2?gold:cream);
      }
      for(const side of [-1,1]) box(0,.62,side*.59,.35,.32,.34,"#c7e5f2");
    }
  } else if(i===5 || i===6) {
    const icy=i===6 && (k===0 || k===3);
    globe(.79,(a,f)=>icy ? (f>0?"#a2fdff":"#65b6eb") : i===5 ?
      (f>0?"#fff3dd":"#c3c7ea") : (f>.6?"#efa376":f>-.8?"#b46b60":"#784772"),i===5?.015:.091);
    for(let j=0;j<5;j++){
      const a=j*2.4,rad=.22+j*.09;
      sphere(rad*cos(a),1.58-rad*rad*.66,rad*sin(a),.08+j*.025,icy?"#327ec0":"#846583",.36);
    }
    if(k===3 && i===5) {
      hoop(1,.043,gold);
      for(const [x,z,s] of [[.23,.12,.28],[-.22,-.22,.19],[-.24,.26,.14]]) {
        add(new T.CylinderGeometry(s,s*1.08,.14,16),cream,x,1.54,z);
        sphere(x,1.63,z,s,"#32cdeb",.8);
        sphere(x-.04,1.64+s*.69,z,s*.38,cream,.32);
      }
      box(.28,1.77,-.35,.027,.54,.027,"#344264");
      box(.38,1.98,-.35,.2,.125,.035,"#ec4a51");
    }
    if(i===6 && k===2) hoop(.93,.033,"#f59a64",.48);
    if(i===6 && k===0) for(let n=0;n<5;n++)
      add(new T.OctahedronGeometry(.23).scale(.73,1.88,.85),n%2?cream:cyan,.38*sin(n*2.4),1.39,.38*cos(n*2.4),.2,sin(n)*.48);
    if(k===3 && i===6) for(let j=-1;j<=1;j++)
      vein([0,.42,.95,1.42].map(v=>new T.Vector3(-.4*v,.78+.18*v*v,j*.21+v)),.09,j?cyan:cream);
  } else if(i===7) {
    const bands=[["#b63a33","#f06843","#ffad5e"],["#3975ce","#31bed6","#93fcff"],
      ["#c46948","#ffc275","#ffe3ba"],["#ce833f","#ebaa63","#fff1b6"]][k];
    if(k===0) globe(.85,(a,f)=>bands[f>.4?2:f>-.48?1:0],.031);
    else globe(k===3?.63:.84,(a,f)=>{
      const wind=sin(14*a+.44*f)+.25*cos(31*a+.27*f);
      return bands[wind>.53?2:wind>-.49?1:0];
    });
    if(k===1) {hoop(.93,.021,cyan,-.46);hoop(.99,.017,cream,-.46);}
    if(k===3) for(let j=0;j<5;j++)
      add(new T.TorusGeometry(.74+.067*j,j===2?.014:.035,6,64),[gold,cream,"#845f73",gold,cream][j],0,.68,0,Math.PI/2+.58,-.62);
    if(k===2) sphere(.33,1.55,-.18,.19,"#d04a35",.34);
  } else if(i===8 || (i===9 && k<2)) {
    if(i===9 && k===0) {
      for(let n=0;n<9;n++){
        const a=n*2.4,d=.23*Math.sqrt(n);
        sphere(d*sin(a),.56+.19*cos(a),d*cos(a),.13+.067*(n%3),[gold,cream,cyan][n%3]);
      }
    } else if(k===3) { sun(-.42,-.16,.43,"#fa7643"); sun(.43,.14,.36,cyan); hoop(.98,.026,lilac); }
    else {
      sun(0,0,.62,["#ff624e",cyan,gold][k]);
      if(i===9) {hoop(.94,.028,cream);sphere(.76,.83,.52,.16,"#ff774d");}
    }
  } else if(i===11){
    if(k===0) {
      for(let n=0;n<15;n++) {
        const a=n*2.4,d=.18*Math.sqrt(n);
        add(new T.OctahedronGeometry(n===0?.37:.09+n%3*.036),[cream,gold,lilac][n%3],d*sin(a),.57+.18*cos(a),d*cos(a));
      }
    }
    if(k===1) spiral(0,0,.9,"#ff7b48",2);
    if(k===2) { sun(0,0,.52,lilac);hoop(.94,.074,cyan);hoop(.87,.048,cream,1.2); }
    if(k===3) {
      sphere(0,.96,0,.63,"#08041c");
      // A thin bright photon ring with stratified, off-axis streams.
      for(let n=0;n<6;n++) {
        const pts=Array.from({length:24},(_,j)=>{
          const t=j/23,a=n*tau/6+t*2.3,d=.69+t*.31;
          return new T.Vector3(d*cos(a),.97+.35*sin(a)+.045*cos(3*a),d*sin(a));
        });
        vein(pts,.017,n%2?"#ff526e":"#fff5aa");
      }
      for(const [size,w,c,t] of [[.66,.045,cream,0],[.74,.05,gold,.34],[.85,.065,"#ff783a",.34],[.98,.028,"#ffa353",.34],[.68,.026,gold,1.46]])
        hoop(size,w,c,t,.96);
      for(let j=0;j<18;j++) bead(.94*sin(j*1.7),1+.27*cos(j*1.7),.94*cos(j*1.7),.039,cream);
    }
  } else if(i===9 && k===2) {
    for(let n=0;n<21;n++){
      const a=n*2.4,d=.16*Math.sqrt(n);
      sphere(d*sin(a),.59+.24*cos(a),d*cos(a),.34-d*.21,["#8a5add","#ce6ab8","#63ccef"][n%3],.72);
      bead(d*sin(a),.93+.24*cos(a),d*cos(a),.059,cream);
    }
    hoop(.91,.023,lilac);
  } else if(i===10 && k===3) {
    spiral(0,0,.86,"#fd96bf",5);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      add(new T.OctahedronGeometry(.117).scale(1,1.85,1),j%2?gold:cream,.88*sin(a),.64,.88*cos(a));
    }
    hoop(.89,.023,gold,0,.62);
  } else if(i===10 && k===2) {
    spiral(-.4,.23,.55,cyan,2);spiral(.4,-.23,.55,"#ff8db9",2);
  } else {
    spiral(0,0,1,[cyan,lilac,"#ff8bc7",gold][k],k===3?4:3);
    if(k===3) hoop(1,.025,cream,.24,.52);
  }
  if(stars.length){
    const g=new T.BufferGeometry();
    for(const [key,data] of [["position",stars],["normal",normals],["color",tints]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    shape(g,null);
  }
};
