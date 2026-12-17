// Edible silhouettes and scenery share the game's vertex-colour geometry builder.
// Coordinates are in local table units, with Y vertical.
const cream="#fff1ca", teal="#227a78", red="#df5547", cocoa="#804037", gold="#f8b434", ink="#27384b";
export function plate({block,disc}) {
  block(6,.12,6,"#da685c",0,-.13,0);
  for (let n=-3;n<=3;n++) {
    block(.32,.01,6,"#f5917e",n*.85,-.066,0);
    block(6,.01,.32,"#f5917e",0,-.064,n*.85);
    for(let i=-3;i<=3;i++) block(.32,.01,.32,"#ffd4af",i*.85,-.062,n*.85);
  }
  for (const [r,c,y] of [[3,teal,-.05],[2.92,cream,-.04],[2.74,gold,-.03],[2.67,cream,-.02],[2.4,"#fff8e6",-.01]])
    disc(r,.02,c,0,y,0,64);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    for(let j=-1;j<=1;j++) disc(j?.04:.07,.012,j?gold:teal,Math.cos(a+.049*j)*2.54,-.004,Math.sin(a+.049*j)*2.54,10);
  }
  for(let i=0;i<40;i++) disc(.044,.01,teal,Math.cos(i*Math.PI/20)*2.84,-.023,Math.sin(i*Math.PI/20)*2.84);
}
export function bakery({block,disc}) {
  block(16,.3,22,"#873e34",0,-.16,0);
  for(let i=0;i<8;i++) for(let j=0;j<11;j++)
    block(1.98,.03,1.98,(i+j)%2?"#f3c799":"#fce6c1",i*2-7,-.015,j*2-10);
  for (const s of [-1,1]) {
    block(.7,.8,22,teal,s*8.34,.3,0);
    block(.92,.1,22,gold,s*8.34,.75,0);
    for(let i=-9;i<11;i+=3) block(.09,.56,2.75,"#72b6a5",s*8,.29,i);
  }
  for(let x=-6;x<=6;x+=2)for(let z=-9;z<=9;z+=2){
    disc(.19,.016,"#cd8360",x,.004,z,4);
    disc(.117,.018,"#ffffd8",x,.006,z,4);
  }
  // Proscenium of striped canvas and bread shelves beyond the playable edge.
  block(17,2.6,.38,teal,0,1.25,-11.36);
  for(let i=-7;i<=7;i++) {
    block(1,1.4,.15,"#582f29",i,1.1,-11.1);
    for(const y of [.65,1.28]) {
      block(1,.08,.65,"#e79350",i,y,-10.98);
      for(const x of [-.2,.2]) disc(.17,.24,"#ffbe61",i+x,y+.15,-10.93);
    }
  }
  for(let i=-8;i<=8;i++) {
    block(1,.16,1.42,i%2?red:cream,i,2.44,-10.78);
    block(1,.42,.1,i%2?red:cream,i,2.19,-10.1);
    disc(.48,.12,i%2?red:cream,i,2.12,-10.1,16,0,Math.PI/2);
    disc(.12,.14,gold,i,1.89,-10.06,12,0,Math.PI/2);
  }
}
export function city({block,disc}) {
  block(26,.45,38,"#70b795",0,-.24,0);
  for (const x of [-9.5,-3.5,3.5,9.5]) for(const [z,h] of [[-12.8,11.6],[2,10.5],[14.7,7.5]]) {
    block(5.6,.05,h,"#ecceaa",x,-.032,z);
    block(5.1,.045,h-.5,z>10?"#a0cd87":"#e5b58c",x,-.025,z);
  }
  for(const x of [-6.6,6.6]){
    block(1.85,.04,38,"#647182",x,-.022,0);
    for(let n=-18;n<=18;n+=2)block(.068,.012,1,cream,x,.004,n);
  }
  for(const x of [-9.5,-3.5,3.5,9.5]){
    for(const z of [-12.8,2,14.7]){
      for(let n=-2;n<=2;n++){
        block(4.69,.012,.042,"#d19c77",x,.004,z+n*1.38);
        if(z!==14.7)block(.042,.012,6.53,"#d19c77",x+n,.004,z);
      }
      for(const side of [-1,1])block(.16,.024,5.2,"#9dc25f",x+side*2.15,.016,z);
    }
  }
  for(const z of [-5,9]) {
    block(26,.05,3.1,cream,0,-.021,z);
    block(26,.05,2.78,"#48556b",0,-.019,z);
    for(let x=-12;x<=12;x+=2) block(1,.012,.085,gold,x,.012,z);
    for(const x of [-7.95,7.95]) for(let i=-3;i<=3;i++) block(.69,.014,.18,cream,x,.015,z+i*.36);
  }
  for(const s of [-1,1]) {
    block(.4,.6,38,teal,s*13.15,-.08,0);
    for(let i=-18;i<=18;i+=2) disc(.19,.62,gold,s*13.15,.08,i);
  }
}
function tower(height,w,d,paint,glass,clock=false) {
  return ({block,disc}) => {
    block(w,.27,d,ink,0,.135,0);
    block(w*.92,height-.62,d*.92,paint,0,(height-.62)/2+.25,0);
    for(const s of [-1,1]) for(let j=0;j<(clock?4:Math.floor((height-.5)/.53));j++) {
      const y=.58+j*.5;
      for(let i=-1;i<=1;i++) {
        const pane=(i+j)%3===0?cream:glass;
        block(.06,.29,d*.19,pane,s*w*.465,y,i*d*.26);
        block(w*.19,.29,.06,pane,i*w*.26,y,s*d*.465);
      }
    }
    block(w,.18,d,cream,0,height-.37,0);
    block(w*.84,.16,d*.84,paint,0,height-.21,0);
    if(clock) {
      for(const s of [-1,1]) {
        disc(.91,.14,gold,s*w*.47,3.61,0,24,Math.PI/2);
        disc(.78,.16,cream,s*w*.48,3.61,0,24,Math.PI/2);
        block(.1,.56,.09,ink,s*w*.516,3.87,0);
        block(.1,.09,.44,ink,s*w*.516,3.61,.2);
      }
      disc(.72,.27,teal,0,height,0);
      disc(.55,.35,gold,0,height+.19,0,24);
      disc(.45,.39,cream,0,height+.22,0,24);
      block(.065,.05,.36,ink,0,height+.44,-.14);
      block(.24,.05,.064,ink,.11,height+.44,0);
      for(let i=0;i<12;i++)disc(.031,.04,cocoa,.38*Math.sin(i*Math.PI/6),height+.43,.38*Math.cos(i*Math.PI/6),8);
    } else {
      block(.54,.19,.57,cream,.18,height-.08,.14);
      for(let n=-2;n<=2;n++)block(.39,.048,.046,glass,.18,height+.034,.14+n*.085);
      disc(.16,.46,ink,-.43,height,.32);
      disc(.19,.055,gold,-.43,height+.25,.32);
    }
  };
}
function vehicle(tram) {
  return ({block,disc}) => {
    const w=tram?2.4:1.36,d=tram ? .94 : .72,h=tram ? .94 : .67;
    block(w,h*.43,d,tram?red:gold,0,h*.42,0);
    block(w*.74,h*.42,d*.88,ink,0,h*.74,0);
    block(w*.8,.085,d*.95,cream,0,h,0);
    for(const s of [-1,1]){
      for(const x of [-w*.31,w*.31]) disc(.15,.09,ink,x,.15,s*d*.48,12,0,Math.PI/2);
      for(const z of [-d*.3,d*.3]) block(.04,.12,.13,cream,s*w*.5,h*.45,z);
      if(tram) for(let x=-3;x<=3;x++) block(.035,.38,.05,cream,x*.25,h*.74,s*d*.44);
    }
    for(const side of [-1,1]){
      block(w,.065,.04,cream,0,h*.34,side*d*.51);
      for(const x of [-w*.31,w*.31]) disc(.075,.11,gold,x,.15,side*d*.5,10,0,Math.PI/2);
    }
    if(tram){
      for(const x of [-.57,.57]){
        block(.42,.086,.53,teal,x,h+.08,0);
        for(let n=-1;n<=1;n++)block(.048,.04,.39,ink,x+.097*n,h+.14,0);
      }
      disc(.135,.14,gold,0,h+.14,0,16);
    }
    if(!tram) block(.35,.11,.19,gold,0,h+.1,0);
  };
}
export const sketch={
  mint_tower:tower(4.4,2.08,1.84,teal,"#8be1da"),
  berry_tower:tower(3.15,1.82,1.72,red,"#722f50"),
  clock_tower:tower(5.5,2.55,2.42,cocoa,"#57a997",true),
  tram:vehicle(true),taxi:vehicle(false)
};
