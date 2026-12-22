// Patterns become ordinary pixels in the page layer. No global material overrides.
const labels = ['Solid', 'Candy stripes', 'Polka dots', 'Picnic checks', 'Harbour waves', 'Night stars', 'Hearts', 'Daisies', 'Leopard', 'Zebra', 'Rainbow'];
let selected = 0;
const panel = document.createElement('dialog');
panel.id = 'prints';
panel.setAttribute('aria-label','Fill patterns');
const launcher = document.createElement('button');
launcher.id = 'printsButton';
launcher.setAttribute('aria-label','Choose fill pattern');
launcher.className = 'small';
document.getElementById('play').before(launcher);
document.body.append(panel);

function tile(style, colour) {
  const c=document.createElement('canvas');
  c.width=c.height=108;
  const ctx=c.getContext('2d');
  ctx.fillStyle=colour;ctx.fillRect(0,0,108,108);
  const [r,g,b]=colour.slice(1).match(/../g).map(hex=>parseInt(hex,16));
  const contrast = (r*299 + g*587 + b*114) > 170000 ? '#693a58' : '#fff1c6';
  ctx.strokeStyle=ctx.fillStyle=contrast;
  if(style===1){
    ctx.lineWidth=32;
    for(let i=0;i<=2;i++){ctx.beginPath();ctx.moveTo(-54,i*108+54);ctx.lineTo(162,i*108-162);ctx.stroke()}
  }
  if(style===2){
    for(const a of [27,81]){ctx.beginPath();ctx.arc(a,a,18,0,Math.PI*2);ctx.fill()}
  }
  if(style===3){
    ctx.globalAlpha=.49;ctx.fillRect(0,0,54,108);ctx.fillRect(0,0,108,54);
  }
  if(style===4){
    ctx.lineWidth=21;
    for(const y of [27,81]){
      ctx.beginPath();
      for(let x=-2;x<=110;x++)ctx.lineTo(x,y+12*Math.sin(x*Math.PI/54));
      ctx.stroke();
    }
  }
  if(style===5){
    ctx.lineJoin='round';ctx.lineWidth=7;ctx.beginPath();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5-Math.PI/2,r=i%2?17:40;
      ctx.lineTo(54+r*Math.cos(a),54+r*Math.sin(a));
    }
    ctx.closePath();ctx.fill();ctx.stroke();
  }
  if(style===6) ctx.fill(new Path2D("M54 92C-28 35 29 -3 54 32C79 -3 136 35 54 92"));
  if(style===7){
    ctx.translate(54,54);
    for(let i=0;i<7;i++){
      ctx.rotate(Math.PI*2/7);ctx.beginPath();ctx.ellipse(0,26,12,21,0,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle="#ffb323";ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill();
  }
  if(style===8){
    ctx.strokeStyle="#44252a";ctx.lineCap="round";ctx.lineWidth=10;
    for(const [x,y,a] of [[27,28,.6],[80,81,-1],[82,22,1.7],[24,82,3]]){
      ctx.beginPath();ctx.ellipse(x,y,19,13,a,0,4.7);ctx.stroke();
      ctx.fillStyle="#d37834";ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fill();
    }
  }
  if(style===9){
    ctx.fillStyle=contrast;
    ctx.fill(new Path2D("M0 5C55 5 41 38 108 5V25C52 57 49 25 0 25ZM0 62Q34 49 81 68Q36 64 0 89ZM108 62Q76 87 37 91Q73 95 108 89Z"));
  }
  if(style===10) [colour,"#ff8b47","#ffe66e","#63d69b","#6db8ff","#b385ed"].forEach((c,i)=>{
    ctx.fillStyle=c;ctx.fillRect(0,i*18,108,18);
  });
  return c;
}
function update(colour){
  launcher.replaceChildren(tile(selected || 1,colour));
  launcher.dataset.pattern=labels[selected];
  launcher.setAttribute('aria-pressed',selected>0 && document.querySelector('[data-tool=bucket]').ariaPressed==='true');
}
export function setPrintColour(colour,choose){
  update(colour);
  launcher.onclick=()=>{
    const heading=document.createElement('h2');heading.textContent='Pick a pattern';
    const grid=document.createElement('div');
    labels.forEach((label,n)=>{
      const b=document.createElement('button');
      b.append(tile(n,colour),label);
      b.setAttribute('aria-pressed',n===selected);
      b.onclick=()=>{selected=n;panel.close();choose();update(colour)};
      grid.append(b);
    });
    const back=document.createElement('button');back.textContent='Back';back.onclick=()=>panel.close();
    panel.replaceChildren(heading,grid,back);panel.showModal();
  };
}
export function printInk(ctx, colour) {
  return selected===0 ? colour : ctx.createPattern(tile(selected,colour),'repeat');
}
