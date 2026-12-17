// Painted toy landscapes. Each sculpture is merged once and instanced per type.
const tau=Math.PI*2, cream="#fff0c7", gold="#ffb939", coral="#df4940", teal="#0b827d", ink="#323053";
export const sculpture=(i,k,r)=>({raw:T,shape})=>{
  function add(g,c,x,y,z,angle=0,tilt=0) {
    g.rotateZ(tilt);g.rotateY(angle);g.translate(x,y,z);g.scale(r,r,r);shape(g,c);
  }
  const ball=(x,y,z,s,c,h=1,w=1,a=0)=>add(new T.SphereGeometry(s,12,8).scale(w,h,1),c,x,y,z,a);
  const box=(x,y,z,w,h,d,c,a=0,t=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,a,t);
  const taper=(x,y,z,b,t,h,c,n=12)=>add(new T.CylinderGeometry(t,b,h,n),c,x,y,z);
  function island(x,z,s,c) {
    for(const [y,w,col] of [[.08,1,"#68e2dd"],[.15,.93,"#d88c4e"],[.23,.9,"#ffe594"],[.29,.76,c]])
      ball(x,y,z,s*w,col,.14,1.04);
  }
  function mountain(x,z,h) {
    taper(x,.36+h*.5,z,.43,.03,h,"#66577a",7);
    taper(x,.36+h*.56,z,.36,.025,h*.9,"#997899",7);
    taper(x,.36+h*.84,z,.18,0,h*.37,cream,7);
    for(let n=0;n<4;n++) ball(x+.13*Math.sin(n*1.57),.36+h*.7,z+.13*Math.cos(n*1.57),.071,"#fffcf0");
  }
  function tree(x,z,s,palm=false) {
    taper(x,.33+s*.44,z,s*.095,s*.054,s*.85,"#944735");
    for(let n=0;n<6;n++){
      const a=n*tau/6, v=palm?.27:.12;
      ball(x+v*s*Math.cos(a),.34+s*(.83+.09*(n%2)),z+v*s*Math.sin(a),s*(palm?.14:.24),
        ["#177a53","#50aa48","#95cb46"][n%3],palm?.44:1,palm?2.4:1,-a);
      if(n%2===0)ball(x+.19*s*Math.cos(a),.34+s*(palm?.78:1.02),z+.19*s*Math.sin(a),.085*s,palm?"#8a402d":coral);
    }
  }
  function cottage(x,z,s,c) {
    const b=(dx,y,dz,w,h,d,col,t=0)=>box(x+s*dx,.38+s*y,z+s*dz,s*w,s*h,s*d,col,0,t);
    b(0,.27,0,.68,.54,.83,cream);
    for(const side of [-1,1]){
      b(side*.19,.645,0,.49,.08,1,c,-side*.57);
      for(let n=-2;n<=2;n++) b(side*.19,.69,n*.19,.47,.024,.028,"#ffb469",-side*.57);
      b(side*.35,.25,.19,.04,.26,.22,teal);
      b(side*.35,.18,-.15,.04,.36,.21,"#803733");
    }
    b(-.19,.78,.26,.15,.3,.16,"#ac4632");
    b(-.19,.95,.26,.18,.06,.18,cream);
  }
  function lighthouse(x,z) {
    for(let n=0;n<5;n++) taper(x,.44+.155*n,z,.195-n*.02,.175-n*.02,.16,n%2?coral:cream);
    taper(x,1.16,z,.2,.2,.065,ink);
    taper(x,1.28,z,.126,.126,.19,gold);
    taper(x,1.44,z,.2,.015,.17,coral);
    ball(x,1.55,z,.042,cream);
  }
  if(i===0) {
    island(0,0,.96,"#8abd46");
    if(k===0) for(const [x,z,h] of [[-.36,.07,1.01],[.23,.32,.74],[.2,-.25,1.25]])
      for(let n=0;n<3;n++) taper(x,.55+h*(.16+n*.24),z,.4-.065*n,0,.58*h,["#095956","#118566","#49b76a"][n],9);
    if(k===1) {tree(-.35,0,1);tree(.28,.31,.69);tree(.27,-.28,.88);}
    if(k===2) {mountain(-.27,.21,.96);mountain(.22,-.17,1.24);}
    if(k===3) {
      cottage(0,-.13,1,coral);tree(-.44,.34,.67);
      for(let n=0;n<5;n++) box(.46,.52,n*.18-.38,.056,.31,.053,cream);
      for(let y of [.47,.59]) box(.46,y,0,.065,.043,.88,cream);
      for(let n=0;n<3;n++) ball(.08+n*.13,.44,.52,.083,gold);
    }
  } else if(i<3 && k===0) {
    for(let n=0;n<4;n++) ball(-.19*n,.055,0,.34,"#cbffff",.12,1.26);
    ball(0,.23,0,.43,coral,.58,2.18);
    ball(0,.34,0,.41,cream,.4,2.18);
    if(i===1){
      taper(0,1,0,.036,.036,1.32,ink);
      for(const s of [-1,1]) {
        const sail=new T.CylinderGeometry(.008,.33,s>0?1:.79,16).scale(1,.95,.29);
        add(sail,s>0?cream:gold,s*.28,s>0?1.04:.92,0,0,s*.39);
      }
      box(.17,1.59,0,.34,.14,.07,coral);
    } else {
      box(0,.57,0,1.28,.39,.62,cream);
      box(0,.78,0,1.36,.07,.65,teal);
      box(.22,.94,0,.62,.29,.52,cream);
      box(.22,1.09,0,.68,.05,.58,coral);
      taper(-.34,.97,0,.116,.116,.31,ink);
      for(let n=-2;n<=2;n++) for(let s of [-1,1]) box(n*.23,.6,s*.31,.16,.14,.035,"#236493");
    }
  } else if(i===3 && k===0) {
    for(const [x,z,s] of [[-.41,.31,.4],[.23,-.23,.58],[.52,.4,.29]]) island(x,z,s,"#7acc68");
    tree(.2,-.24,.65,true);
  } else if(i===3 && k===1) {
    for(let n=0;n<7;n++){
      const x=.53*Math.sin(n*tau/7),z=.53*Math.cos(n*tau/7),h=.27+.13*(n%3);
      taper(x,h/2,z,.44,.375,h,"#5ecedf",6);
      taper(x,h,z,.38,.32,.13,"#d7ffff",6);
    }
    taper(0,.47,0,.46,.22,.88,"#99e6ff",6);taper(0,.92,0,.23,.19,.07,"#fffaf2",6);
  } else {
    const grass=i===3?(k===2?"#57dea2":"#ff8461"):"#89c747";
    island(0,0,.82,grass);
    for(let n=0;n<5;n++){
      const a=n*tau/5+.67*k;
      island(.55*Math.sin(a),.55*Math.cos(a),.32+.12*Math.cos(n*2),grass);
    }
    if(i===1) {
      if(k===2){cottage(.21,-.24,.72,coral);cottage(-.24,.23,.63,teal);}
      else tree(-.17,-.14,1,true);
      if(k===3) { lighthouse(.27,.27); box(.48,.33,-.23,.78,.1,.21,"#a05732"); }
    } else if(i===2 && k===1) {
      ball(.09,.42,.06,.39,"#2598ce",.13,1.23);tree(-.38,-.36,.74);
    } else {
      mountain(-.26,.18,.8);mountain(.23,-.17,k===3?1.12:.65);
      if(i===2 && k===3) lighthouse(.42,.33);
      if(i===3) for(let n=0;n<4;n++) taper(.44,.52,.37-n*.24,.12,0,.41,teal,7);
    }
  }
};
