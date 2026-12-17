// The map is painted once for each local board, including its miniature.
// Never use the gameplay RNG for scenery.

export function starfield(i,depth) {
  const tau=Math.PI*2;
  const canvas=document.createElement("canvas");
  canvas.width=720; canvas.height=960;
  const ctx=canvas.getContext("2d");
  ctx.scale(.8,.8);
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
  // Layer deterministic wisps of illuminated dust. Paint them in the bake,
  // never in the WebView. Keep the prize's path readable over the brightest band.
  const lattice=Float32Array.from({length:65536},rnd);
  function noise(x,y) {
    const a=Math.floor(x),b=Math.floor(y);
    const smooth=t=>t*t*(3-2*t);
    const u=smooth(x-a),v=smooth(y-b);
    const at=(dx,dy)=>lattice[((b+dy)&255)*256+((a+dx)&255)];
    return (1-v)*(at(0,0)*(1-u)+at(1,0)*u)+v*(at(0,1)*(1-u)+at(1,1)*u);
  }
  const dust=ctx.getImageData(0,0,720,960);
  for(let py=0;py<960;py++) for(let px=0;px<720;px++){
    const x=(px-360)/360,y=(py-480)/360,d=Math.hypot(x,y),a=Math.atan2(y,x);
    const u=x+noise(x*2,y*2)*.4,v=y+noise(y*2,x*2)*.3;
    let f=0;
    for(let n=2;n<=128;n*=2) f+=(noise(u*n,v*n)-.5)/Math.pow(n,.56);
    const band=i===9||i===11 ? Math.cos(3*a+d*(i===9?9:16)+f*6)*.38+d-.62 :
      u*.86+v*.46+Math.sin(v*3+i)*.26-.18+f*.41;
    const glow=Math.exp(-6*band*band)*Math.max(0,.24+f)*.61;
    const base=(py*720+px)*4;
    for(let k=0;k<3;k++){
      const tint=parseInt(tones[f>.19?2:1].slice(1+2*k,3+2*k),16);
      dust.data[base+k]=dust.data[base+k]*(.91+f*.31)+tint*glow;
    }
  }
  ctx.putImageData(dust,0,0);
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
    const cx=450,cy=i===4 ? 1500:2160,rr=i===4 ? 1240:1220;
    const ocean=ctx.createRadialGradient(cx,cy,rr*.67,cx,cy,rr+10);
    for(const [p,c] of [[0,"#082e65"],[.8,"#146b9e"],[.95,"#27bec9"],[.986,"#abfafa"],[1,"#80c8ff00"]]) ocean.addColorStop(p,c);
    circle(cx,cy,rr+10,ocean);
    if(i===4) {
      ctx.save();ctx.beginPath();ctx.arc(cx,cy,rr-22,0,tau);ctx.clip();
      ctx.globalAlpha=.21;
      ctx.drawImage(earthMap(),-135,220,1160,1150);
      ctx.restore();
    }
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

// Orthographic miniature, projected onto the lit sphere by the game.
export function earthMap() {
  const c=document.createElement("canvas");
  c.width=c.height=512;
  const g=c.getContext("2d");
  const ocean=g.createRadialGradient(178,136,15,256,256,260);
  for(const [p,color] of [[0,"#40cfff"],[.62,"#147ee7"],[.9,"#1645ac"],[1,"#51c9ff"]]) ocean.addColorStop(p,color);
  g.fillStyle=ocean;g.fillRect(0,0,512,512);
  const land=new Path2D("M0 150 L40 84 113 37 175 35 153 59 181 96 134 97 146 133 105 139 99 172 66 191 85 219 118 236 107 258 63 230 52 197 18 169Z M97 258 L134 234 173 244 183 270 232 291 205 346 181 356 139 417 149 444 128 424 113 325 82 299Z M179 38 L226 11 262 27 228 69 195 85Z M288 108 L329 67 395 59 453 95 520 173 508 268 460 256 440 215 406 225 393 255 366 207 347 197 352 175 325 164 305 179 275 151 250 165 241 144 277 124Z M217 213 L264 175 299 189 316 206 351 220 372 264 341 281 329 327 295 370 267 350 270 305 249 279 209 262 202 236Z M393 347 L453 311 474 366 423 400 388 384Z");
  g.lineJoin="round";
  g.strokeStyle="#56e9db";g.lineWidth=13;g.stroke(land);
  g.strokeStyle="#f8e388";g.lineWidth=6;g.stroke(land);
  g.fillStyle="#72d456";g.fill(land);
  g.save();g.clip(land);
  for(let n=0;n<130;n++) {
    const x=n*139%512,y=n*67%512;
    g.fillStyle=y>190&&y<237 ? "#efbf59" : n%3 ? "#309e66":"#b4df55";
    g.beginPath();g.ellipse(x,y,12+n%27,9+n%17,n*.6,0,Math.PI*2);g.fill();
  }
  g.restore();
  g.fillStyle="#e4ffff";
  g.fill(new Path2D("M101 21 Q241 -12 384 40 L343 55 286 27 225 42 209 18 126 56Z M40 421 Q250 522 470 430 L450 500 254 550 80 500Z"));
  g.fillStyle="#ffffffd9";
  for(const [x,y,w] of [[70,121,94],[244,190,54],[386,138,96],[80,312,83],[202,366,63],[360,273,112],[340,407,74],[175,89,63]]) {
    g.beginPath();g.moveTo(x-w,y+23);
    g.bezierCurveTo(x-w*.5,y-6,x+w*.3,y-23,x+w,y);
    g.bezierCurveTo(x+w*.5,y-2,x-w*.35,y+11,x-w,y+23);
    g.fill();
    g.beginPath();g.ellipse(x+16,y+18,w*.5,4,-.13,0,Math.PI*2);g.fill();
  }
  return c;
}
