// The map is painted once for each local board, including its miniature.
// Never use the gameplay RNG for scenery.

export function starfield(i,depth) {
  const tau=Math.PI*2;
  const canvas=document.createElement("canvas");
  canvas.width=900; canvas.height=1200;
  const ctx=canvas.getContext("2d");
  let seed=43219+i;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tones=[
    ["#073665","#1f85ba","#6de8e7"],["#061337","#21499c","#26b9ea"],
    ["#100d2e","#813a6e","#e38b70"],["#0b1335","#36307d","#4096db"],
    ["#200b38","#9e296e","#ed6c84"],["#0c1137","#3344b0","#b569d4"],
    ["#070d2b","#293e8e","#29bcca"],["#100921","#4c2044","#ed7843"]
  ][i-4];
  function circle(x,y,r,c) {
    ctx.fillStyle=c;
    ctx.beginPath(); ctx.arc(x,y,r,0,tau); ctx.fill();
  }
  function glow(x,y,r,c,alpha) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,c); g.addColorStop(1,c+"00");
    ctx.globalAlpha=alpha;
    ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.globalAlpha=1;
  }
  ctx.fillStyle=tones[0]; ctx.fillRect(0,0,900,1200);
  glow(520,750,720,tones[1],.64);
  ctx.globalCompositeOperation="screen";
  for(let n=0;n<125;n++) {
    const t=n/125, a=t*6.1+i;
    let x=445+Math.sin(a)*257, y=t*1270;
    if(i===9 || i===11) {
      x=450+t*480*Math.cos(a*1.8); y=600+t*540*Math.sin(a*1.8);
    }
    glow(x+(rnd()-.5)*168,y+(rnd()-.5)*180,28+rnd()*150,tones[1+n%2],.037+rnd()*.103);
  }
  for(let n=0;n<1700;n++){
    const x=rnd()*900,y=rnd()*1200,r=.28+Math.pow(rnd(),5)*1.56;
    const c=["#fff3c9","#afd5ff","#ffffff","#d7b6ff"][n%4];
    ctx.globalAlpha=.28+.6*rnd();
    circle(x,y,r,c);
    if(n%26===0){
      glow(x,y,6+r*7,c,.35);
      ctx.fillStyle=c;
      ctx.beginPath();
      for(let j=0;j<8;j++){
        const s=j%2 ? .8 : 2+r*2;
        ctx.lineTo(x+Math.cos(j*tau/8)*s,y+Math.sin(j*tau/8)*s);
      }
      ctx.fill();
    }
  }
  ctx.globalAlpha=1; ctx.globalCompositeOperation="source-over";
  if(i===4 || i===5) {
    // Sunlit planetary limb with a turquoise atmosphere and scalloped clouds.
    const cx=450,cy=i===4 ? 1110:2160,rr=i===4 ? 1240:1220;
    const ocean=ctx.createRadialGradient(cx,cy,rr*.67,cx,cy,rr+10);
    for(const [p,c] of [[0,"#082e65"],[.8,"#146b9e"],[.95,"#27bec9"],[.986,"#abfafa"],[1,"#80c8ff00"]]) ocean.addColorStop(p,c);
    circle(cx,cy,rr+10,ocean);
    for(let n=0;n<110;n++) {
      const x=rnd()*900,y=cy-Math.sqrt(rr**2-(x-cx)**2)+25+rnd()*320;
      ctx.fillStyle="#d3ffff30";
      ctx.beginPath();ctx.ellipse(x,y,rnd()*75+12,4+rnd()*11,.0008*(x-cx),0,tau);ctx.fill();
    }
  }
  // Thin orbital arcs and the gold flight path of the current prize.
  for(let n=0;n<4;n++) {
    ctx.strokeStyle="#bce8ff28";ctx.lineWidth=1.4;
    ctx.beginPath();ctx.ellipse(450,600,145+n*133,110+n*95,.35,0,tau);ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(450,600+50*depth,272.5,50*depth,0,0,tau);
  ctx.strokeStyle="#ffe3a3a8";ctx.lineWidth=3.4;ctx.setLineDash([3,12]);ctx.lineCap="round";ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle="#93deff90";ctx.lineWidth=6;ctx.strokeRect(3,3,894,1194);
  return canvas;
}
