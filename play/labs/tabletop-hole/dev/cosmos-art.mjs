// Original low-poly dioramas. Keep all scenery below the edible silhouettes.
const tau = Math.PI*2, cream="#fff6d4", gold="#ffbf42", coral="#ff6661", teal="#1aaa91";
const sky=["#9acc74","#29aec7","#439bc0","#2678b5","#194a88","#162d60",
  "#38274b","#182450","#452156","#211d52","#0e173d"];
export const landscape = (i,depth) => ({block,disc}) => {
  block(18,.3,24,sky[i],0,-.16,0);
  if (i===0) {
    for(let n=0;n<6;n++) for(let m=0;m<8;m++) {
      const x=n*3-7.5,z=m*3-10.5;
      block(2.92,.012,2.92,["#bada77","#f5cf62","#86be60"][(n+2*m)%3],x,-.012,z);
      for(let j=-2;j<=2;j++) block(.09,.009,2.7,"#f2e095",x+j*.54,-.004,z);
    }
    block(18,.02,1.3,"#f8d59c",0,0,0);
    block(18,.02,.84,"#bf905c",0,.003,0);
  } else {
    for(let n=0;n<70;n++) {
      const x=(n*7.21%17)-8.5,z=(n*5.71%23)-11.5;
      block(.28+n%4*.09,.012,.05,"#93e1ed",x,0,z);
    }
    if(i===2) for(let z=-10;z<=10;z+=5) block(18,.012,.035,"#77bed3",0,0,z);
    if(i>=3) for(let s of [-1,1]) for(let n=0;n<13;n++)
      disc(.78,.04,n%2 ? "#b6defc":cream,n*1.36-8.16,.01,s*(11.9-.4*Math.cos(n)),7);
  }
  // Dotted tracks mark the real path of the moving prize.
  for(let j=0;j<(depth ? 64 : 32);j++){
    const a=tau*j/64;
    disc(.055,.015,cream,depth ? 5.45*Math.sin(a) : j*.35-5.45,.021,depth*(1-Math.cos(a)),6);
  }
};

export const sculpture = (i,k,r) => ({orb,block,cone,ring}) => {
  const ball=(s,c,x=0,y=.8,z=0,flat=1)=>orb(s*r,c,x*r,y*r,z*r,flat);
  const box=(w,h,d,c,x,y,z)=>block(w*r,h*r,d*r,c,x*r,y*r,z*r);
  const peak=(s,h,c,x,y,z)=>cone(s*r,h*r,c,x*r,y*r,z*r);
  function land(c) {
    ball(.94,"#ffe294",0,.16,0,.18);
    for(let j=0;j<5;j++) ball(.54,c,.39*Math.sin(j*1.3),.29,.38*Math.cos(j*1.3),.34);
  }
  function hill(x,z,h=1) {
    peak(.48,h,"#705f86",x,.29+h/2,z);
    peak(.22,h*.46,cream,x,.29+h*.78,z);
  }
  if(i===0) {
    land("#64ab52");
    if(k===2) { hill(-.32,.13); hill(.28,-.2,1.55); }
    else if(k===3) {
      box(1.18,.8,.88,coral,0,.75,0);
      peak(.95,.66,"#553859",0,1.4,0);
      box(.4,.54,.08,cream,0,.65,.46);
    } else for(const x of [-.36,.28]) {
      box(.18,.77,.18,"#965535",x,.7,0);
      if(k===0) peak(.54,1.26,"#127965",x,1.19,x*.52);
      else { ball(.51,"#20894f",x,1,0); ball(.18,coral,x,1.37,.25); }
    }
  } else if((i===1 || i===2) && k===0) {
    box(1.58,.36,.72,coral,0,.23,0);
    if(i===1) { box(.09,1.3,.09,gold,0,.98,0); peak(.55,1.1,cream,.11,1,0); }
    else { box(1.2,.55,.62,cream,0,.66,0); box(.67,.23,.5,"#2776af",0,1,0); }
  } else if(i<4) {
    land([teal,"#89cf64","#58b967","#fa8b64"][k]);
    if(i===1 && k===2) for(const x of [-.36,.32]) {
      box(.51,.54,.5,cream,x,.62,x*.6);
      peak(.5,.55,coral,x,1.12,x*.6);
    } else if(i===1) {
      box(.16,.98,.16,"#8a542f",0,.9,0);
      for(let j=0;j<6;j++) ball(.43,teal,.41*Math.sin(j),1.35,.41*Math.cos(j),.4);
    } else if(i===3 && k===1) ball(.83,cream,0,.42,0,.4);
    else if(i===2 && k===1) ball(.53,"#48cfff",0,.47,0,.17);
    else { hill(-.26,.18,.86); hill(.23,-.17,k===3 ? 1.15:.65); }
  }
};
