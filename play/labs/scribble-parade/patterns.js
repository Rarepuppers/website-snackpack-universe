// Patterns become ordinary pixels in the page layer. No global material overrides.
const labels = ['Solid', 'Candy stripes', 'Polka dots', 'Picnic checks', 'Harbour waves', 'Night stars'];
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
