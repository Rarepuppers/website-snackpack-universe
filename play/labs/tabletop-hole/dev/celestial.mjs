// Sculpt in unit-radius coordinates, then scale once to the physics footprint.
// Vary the surface directly on the sphere to keep continents and storms attached.
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
const cream="#fff9dc", gold="#ffb34e", cyan="#6af7ff", lilac="#cdb5ff";
export const celestial=(i,k,r)=>({raw:T,shape})=>{
  function add(g,c,x=0,y=0,z=0,rx=0,rz=0) {
    g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);g.scale(r,r,r);
    shape(g,c);
  }
  const bead=(x,y,z,s,c)=>add(new T.IcosahedronGeometry(s,0),c,x,y,z);
  const sphere=(x,y,z,s,c,sy=1)=>add(new T.SphereGeometry(s,20,12).scale(1,sy,1),c,x,y,z);
  const hoop=(s,t,c,angle=.34,y=.84)=>add(new T.TorusGeometry(s,t,6,64),c,0,y,0,Math.PI/2+angle);
  const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  const vein=(points,w,c)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,w,5,false),c);
  function globe(size,paint,rough=0) {
    const geo=new T.SphereGeometry(size,48,32).rotateX(Math.PI/2),pos=geo.attributes.position;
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
    sphere(x,.78,z,s,c);
    sphere(x,.78+s*.74,z,s*.62,cream,.5);
    for(let n=0;n<12;n++){
      const a=n*tau/12;
      add(new T.ConeGeometry(.076*s,(n%3 ? .26:.51)*s,5),n%2?cream:c,
        x+cos(a)*s*1.16,.77,z+sin(a)*s*1.16,Math.PI/2,a-Math.PI/2);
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
      vein(points,.042*s,c);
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
    if(k===1) {hoop(.94,.066,cream,.48); hoop(.94,.02,cyan,.48,.94);}
  } else if(i===5 || i===6) {
    const icy=i===6 && (k===0 || k===3);
    globe(.79,(a,f)=>icy ? (f>0?"#a2fdff":"#65b6eb") : i===5 ?
      (f>0?"#fff3dd":"#c3c7ea") : (f>.6?"#efa376":f>-.8?"#b46b60":"#784772"),i===5?.015:.091);
    for(let j=0;j<5;j++){
      const a=j*2.4,rad=.22+j*.09;
      sphere(rad*cos(a),1.58-rad*rad*.66,rad*sin(a),.08+j*.025,icy?"#327ec0":"#846583",.36);
    }
    if(k===3 && i===5) { hoop(1,.043,gold); sphere(.26,1.56,.12,.28,cyan); }
    if(k===3 && i===6) for(let j=-1;j<=1;j++)
      vein([0,.42,.95,1.42].map(v=>new T.Vector3(v,.78+.18*v*v,j*.21+.13*v*v)),.09,j?cyan:cream);
  } else if(i===7) {
    const bands=[["#b63a33","#f06843","#ffad5e"],["#3975ce","#31bed6","#93fcff"],
      ["#c46948","#ffc275","#ffe3ba"],["#ce833f","#ebaa63","#fff1b6"]][k];
    globe(k===3?.63:.84,(a,f)=>bands[Math.floor((sin(19*a+.45*f)+1)*1.49)]);
    if(k===3) for(let j=0;j<5;j++) hoop(.74+.067*j,j===2?.014:.035,[gold,cream,"#845f73",gold,cream][j],.47);
    if(k===2) sphere(.33,1.55,-.18,.19,"#d04a35",.34);
  } else if(i===8 || (i===9 && k<2)) {
    if(k===3) { sun(-.42,-.16,.43,"#fa7643"); sun(.43,.14,.36,cyan); hoop(.98,.026,lilac); }
    else {
      sun(0,0,.62,["#ff624e",cyan,gold][k]);
      if(i===9) {hoop(.94,.028,cream);sphere(.76,.83,.52,.16,"#ff774d");}
    }
  } else if(i===11){
    if(k===0) sun(0,0,.56,cream);
    if(k===1) spiral(0,0,.9,"#ff7b48",2);
    if(k===2) { sun(0,0,.52,lilac);hoop(.94,.074,cyan);hoop(.87,.048,cream,1.2); }
    if(k===3) {
      sphere(0,.96,0,.63,"#08041c");
      for(const [size,w,c,t] of [[.66,.045,cream,0],[.74,.05,gold,.34],[.85,.065,"#ff783a",.34],[.98,.028,"#ffa353",.34],[.68,.026,gold,1.46]])
        hoop(size,w,c,t,.96);
      for(let j=0;j<18;j++) bead(.94*sin(j*1.7),1+.27*cos(j*1.7),.94*cos(j*1.7),.039,cream);
    }
  } else if(i===10 && k===2) {
    spiral(-.4,.23,.55,cyan,2);spiral(.4,-.23,.55,"#ff8db9",2);
  } else {
    spiral(0,0,1,[cyan,lilac,"#ff8bc7",gold][k],k===3?4:3);
    if(k===3) hoop(1,.025,cream,.24,.52);
  }
};
