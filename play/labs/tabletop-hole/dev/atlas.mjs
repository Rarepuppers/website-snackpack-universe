// Original overhead paintings in board coordinates. The moving prize travels on the dotted line.
export function atlas(i,depth) {
  const canvas=document.createElement("canvas"), c=canvas.getContext("2d");
  canvas.width=720; canvas.height=960; c.scale(.8,.8);
  let seed=336+i;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tau=2*Math.PI;
  const wash=c.createLinearGradient(0,0,880,1200);
  const palette=[
    ["#789856","#64964c","#a4b756"],["#0f87ae","#28bdbe","#067ca3"],
    ["#21588d","#298fb5","#235388"],["#163666","#256da4","#183b76"]
  ][i];
  palette.forEach((col,n)=>wash.addColorStop(n/2,col));
  c.fillStyle=wash;c.fillRect(0,0,900,1200);
  c.lineCap="round"; c.lineJoin="round";
  function stroke(col,w) {c.strokeStyle=col;c.lineWidth=w;c.stroke();}
  function fill(col) {c.fillStyle=col;c.fill();}
  function oval(x,y,w,h,col,a=0) {
    c.beginPath(); c.ellipse(x,y,w,h,a,0,tau);fill(col);
  }
  if(!i) {
    // Hedge shadows between stitched fields. Crop rows follow the local slope.
    for(let row=0;row<7;row++)for(let col=-1;col<4;col++) {
      const x=col*245+(row%2)*113,y=180*row;
      c.beginPath();c.roundRect(x+4,y+4,237,172,13);
      fill(["#9cc659","#f4be5f","#8aba68","#d9d96d","#b6cf68"][(row*3+col+1)%5]);
      stroke("#4a804957",5);
      c.save();c.clip();c.translate(x+122,y+90);c.rotate((row+col)%3*.88);
      for(let k=-10;k<=10;k++){
        c.fillStyle="#6d703730";c.fillRect(k*17,-190,5,380);
        c.fillStyle="#fff8b63d";c.fillRect(k*17+5,-190,3,380);
      }
      c.restore();
      for(let n=0;n<18;n++) oval(x+rand()*228,y+rand()*166,2,3,"#fffbcb78");
    }
    c.beginPath();c.moveTo(94,-10);c.bezierCurveTo(320,388,-185,748,187,1210);
    stroke("#42645588",86);stroke("#ffe398",72);stroke("#479dac",57);stroke("#71d3d8",43);
    c.beginPath();c.moveTo(-5,600);c.lineTo(905,600);
    stroke("#7e703b85",86);stroke("#ffde9a",73);stroke("#d5a56c",58);
    for(const y of [584,616]) {
      c.beginPath();c.moveTo(0,y);c.lineTo(900,y);stroke("#99644459",5);
    }
    for(let x=6;x<120;x+=10){
      c.fillStyle="#743b35";c.fillRect(x,555,10,90);
      c.fillStyle="#c87b50";c.fillRect(x,558,8,84);
    }
  } else {
    // Shelves of progressively shallower water, foam and sandy fringes.
    for(let k=0;k<12;k++) {
      const x=k%2 ? 931:-32,y=rand()*1200,r=70+rand()*118;
      c.beginPath();
      for(let n=0;n<96;n++){
        const a=n*tau/96, s=r*(1+.14*Math.cos(5*a+k)+.055*Math.sin(11*a));
        c.lineTo(x+s*Math.cos(a),y+s*.67*Math.sin(a));
      }
      c.closePath();stroke("#87fbed13",94);stroke("#8cfbf823",52);
      stroke("#93fff43f",29);stroke("#cefffbb0",8);
      fill(i===3?"#86cee3":i===2?"#43c6bb":"#49dace");
      if(k%3===0){
        c.save();c.clip();
        oval(x,y,r*.77,r*.44,i===3?"#def6fe":"#ffda8e");
        oval(x,y,r*.63,r*.35,i===3?"#faffff":"#86c878");c.restore();
      }
    }
    if(i>1) {
      for(let n=-5;n<=5;n++){
        c.beginPath();c.moveTo(450+n*148,-10);c.quadraticCurveTo(450+n*205,600,450+n*148,1210);stroke("#b9efff36",2);
        c.beginPath();c.moveTo(0,600+n*154);c.quadraticCurveTo(450,600+n*128,900,600+n*154);stroke("#b9efff36",2);
      }
      // Gilt wind rose aligned with the landscape camera.
      c.save();c.translate(230,286);
      for(const r of [74,82]){c.beginPath();c.arc(0,0,r,0,tau);stroke("#fff4cb60",2);}
      for(let k=0;k<8;k++){
        c.rotate(tau/8);
        for(const s of [-1,1]){
          c.beginPath();c.moveTo(0,0);c.lineTo(s*13,13);c.lineTo(0,k%2?107:54);fill(s>0?"#fff4c575":"#95f7ff45");
        }
      }
      c.restore();
    }
    for(let n=0;n<490;n++){
      const x=rand()*900,y=rand()*1200,s=3+rand()*13;
      c.beginPath();c.moveTo(x,y-s);c.quadraticCurveTo(x+5,y-s*.5,x,y);
      c.quadraticCurveTo(x+5,y+s*.5,x,y+s);stroke(n%7?"#afffff36":"#e1ffff99",1+rand()*2);
    }
  }
  c.beginPath();
  if(depth) c.ellipse(450,600+50*depth,272.5,50*depth,0,0,tau);
  else {c.moveTo(177.5,600);c.lineTo(722.5,600);}
  c.setLineDash([2,15]);stroke("#61433250",7);stroke("#fff8d3",4);
  c.setLineDash([]);c.strokeStyle="#fff5bcac";c.lineWidth=5;c.strokeRect(5,5,890,1190);
  return canvas;
}
