// Original low-poly dioramas. Keep all scenery below the edible silhouettes.
const tau = Math.PI*2, cream="#fff6d4", gold="#ffbf42", coral="#ff6661", teal="#1aaa91";
const sky=["#9acc74","#29aec7","#439bc0","#2678b5","#194a88","#162d60",
  "#38274b","#182450","#452156","#211d52","#0e173d"];
const haze=["#3965aa","#784362","#334d88","#843a79","#503593","#2e477e"];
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
  } else if (i<5) {
    for(let n=0;n<70;n++) {
      const x=(n*7.21%17)-8.5,z=(n*5.71%23)-11.5;
      block(.28+n%4*.09,.012,.05,"#93e1ed",x,0,z);
    }
    if(i===2) for(let z=-10;z<=10;z+=5) block(18,.012,.035,"#77bed3",0,0,z);
    if(i>=3) for(let s of [-1,1]) for(let n=0;n<13;n++)
      disc(.78,.04,n%2 ? "#b6defc":cream,n*1.36-8.16,.01,s*(11.9-.4*Math.cos(n)),7);
    if(i===4) for(let r=8;r>0;r--) disc(r,.01,r%2 ? "#2366ae":"#246bb3",0,.006-r*.001,0,48);
  } else {
    // A different band of stardust threads each deep-space board.
    for(let n=0;n<64;n++){
      const t=n/64, a=5*t+i;
      const x=i===9 ? Math.cos(a)*t*8 : Math.sin(a)*4;
      const z=i===9 ? Math.sin(a)*t*8 : 20*t-10;
      disc(.7+.41*Math.cos(n*2),.008,haze[i-5],x+Math.sin(n*7)*1.5,-.005+n*.0001,z,10);
    }
    for(let n=0;n<240;n++){
      const x=17.7*((n*.75487766)%1)-8.85,z=23.7*((n*.56984029)%1)-11.85;
      const c=[cream,"#75ccff","#ba9bef","#ffe7af"][n%4];
      disc(n%13 ? .024 : .058,.008,c,x,.012,z,5);
      if(n%19===0) {
        block(.024,.008,.32,c,x,.012,z);
        block(.19,.008,.024,c,x,.012,z);
      }
    }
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
  const halo=(s,c,y=.7,tilt=.2)=>ring(s*r,.055*r,c,0,y*r,0,tilt);
  function land(c) {
    ball(.94,"#ffe294",0,.16,0,.18);
    for(let j=0;j<5;j++) ball(.54,c,.39*Math.sin(j*1.3),.29,.38*Math.cos(j*1.3),.34);
  }
  function hill(x,z,h=1) {
    peak(.48,h,"#705f86",x,.29+h/2,z);
    peak(.22,h*.46,cream,x,.29+h*.78,z);
  }
  function star(s,c,x=0,z=0) {
    ball(s,c,x,.78,z);
    for(let j=0;j<8;j++) ball(s*.18,cream,x+Math.sin(j*tau/8)*s*1.1,.78,z+Math.cos(j*tau/8)*s*1.1);
  }
  function spiral(s,x,z,c) {
    ball(.32*s,cream,x,.55,z);
    for(let n=0;n<36;n++) {
      const t=(n%12)/12,a=t*3.7+Math.floor(n/12)*tau/3;
      ball(s*(.16-t*.08),n%4 ? c : gold,x+s*t*Math.cos(a),.49,z+s*t*Math.sin(a),.72);
    }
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
  } else if(i===4) {
    if(k===0) for(let n=-1;n<=1;n++) ball(.54,cream,n*.5,.55,0);
    if(k===1) { land("#8d5249"); hill(0,0,1.2); ball(.29,coral,0,1.52,0); }
    if(k===2) { land("#a5eaff"); hill(-.25,0); hill(.28,0); }
    if(k===3) {
      ball(.94,"#268af9",0,.95);
      for(let j=0;j<7;j++) ball(.32,"#77d667",.57*Math.sin(j*2),1.58,.55*Math.cos(j*1.3),.72);
      ball(.31,cream,0,1.51,-.58);
    }
  } else if(i===5 && k<2) {
    box(.62,.69,.88,gold,0,.56,0);
    for(let s of [-1,1]) for(let n=-1;n<=1;n++) box(.56,.12,.31,"#448dff",s*.65,.62,n*.35);
    if(k) halo(.85,cream,.58,.62);
    ball(.26,cream,0,1,0);
  } else if(i<=6) {
    ball(.83,i===5 ? "#e5e8f4" : ["#8ce9ff","#bc9987","#d09c70","#79dfff"][k]);
    for(let n=0;n<4;n++) ball(.21,"#806d87",.47*Math.sin(n*2),1.44,.43*Math.cos(n*2),.45);
    if(k===3 && i===5) { halo(.98,gold); ball(.27,teal,0,1.6,0); }
    if(k===3 && i===6) for(let n=0;n<6;n++) ball(.35-n*.04,cream,.25*n,.78,.14*n);
  } else if(i===7) {
    ball(k===3 ? .65:.84,[coral,"#4fd6ff","#ef9154","#ffcf76"][k]);
    halo(k===3 ? .99:.8,cream,.91,k===3 ? .36:.12);
    if(k===3) halo(.85,coral,.91,.36);
    else ball(.25,gold,.28,1.44,.16);
  } else if(i===8 || (i===9 && k<2)) {
    if(k===3) { star(.48,coral,-.49); star(.43,"#75d6ff",.49); }
    else { star(.71,[coral,"#73cfff",gold][k]); if(i===9) halo(.94,cream); }
  } else if(i===10 && k===2) {
    spiral(.52,-.42,.26,"#66deff"); spiral(.52,.42,-.26,"#ff8ac3");
  } else {
    spiral(1,0,0,["#7ee8fe","#b095ff","#ff76ba","#ffad59"][k]);
    if(k===3) halo(.94,cream,.53,.27);
  }
};
