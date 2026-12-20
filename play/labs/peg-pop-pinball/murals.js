// Screen-printed scenic inserts under the hardware. Coordinates are board units.
// One texture per active insert, drawn only at a stage change.
import * as THREE from './vendor/three.module.min.js';

const palettes = {
  harbour: ['#171733','#453456','#bd6858','#164962','#091e37'],
  bakery: ['#422032','#884348','#e58f59','#793834','#391725'],
  ridge: ['#221945','#653665','#d55647','#7e283a','#231730'],
  cellar: ['#161626','#383060','#946998','#342847','#180f24'],
};

function paint(world) {
  const canvas = document.createElement('canvas');
  canvas.width = 500; canvas.height = 900;
  const g = canvas.getContext('2d');
  const [night, dusk, amber, shade, ink] = palettes[world];
  const glint = '#ffce7d';
  function rect(x,y,w,h,c) { g.fillStyle = c; g.fillRect(x,y,w,h); }
  function oval(x,y,w,h,c) {
    g.fillStyle = c; g.beginPath(); g.ellipse(x,y,w,h,0,0,Math.PI*2); g.fill();
  }
  function path(d,c,width = 0) {
    const shape = new Path2D(d);
    if (!width) { g.fillStyle = c; g.fill(shape); }
    else { g.strokeStyle = c; g.lineWidth = width; g.stroke(shape); }
  }
  function glow(x,y,r,c) {
    const light = g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,c); light.addColorStop(1,c.slice(0,7)+'00');
    oval(x,y,r,r,light);
  }
  const sky = g.createLinearGradient(0,0,0,900);
  [night,dusk,amber,shade,ink].forEach((c,i) => sky.addColorStop([0,.23,.45,.55,1][i],c));
  rect(0,0,500,900,sky);
  for (let i=1; i<=65; i++) {
    const x = i*317%500, y = i*i*19%240;
    rect(x,y,i%4===0?2:1,2,'#ffeeb3a0');
  }
  glow(300,338,178,'#ffc85d99');
  oval(300,338,65,65,'#ffc681');
  for (let i=0;i<7;i++) {
    const x = (i*191)%500, y = 180+i*27;
    oval(x,y,72,4,'#ffe1a333'); oval(x+20,y-5,30,5,'#ffe1a32b');
  }
  if (world === 'harbour') {
    path('M0 405L48 380L90 390L162 365L247 409L430 374L500 359V490H0Z',dusk);
    rect(0,413,500,480,ink);
    for (let i=0;i<13;i++) {
      const y=420+i*37;
      path('M0 '+y+' q25 -14 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0', '#5494a4',3);
    }
    for(let i=0;i<35;i++) rect(276+16*Math.sin(i*5),418+i*4,22+i*1.2,2,amber);
    path('M0 385L45 374L82 344L131 339L173 369L215 380L258 430H0Z',ink);
    path('M85 358L102 205H138L155 358Z','#f4ba83');
    path('M99 229L142 250L145 280L96 257Z M91 299L150 328L154 354L88 322Z',shade);
    rect(97,176,46,33,ink); rect(104,180,32,21,glint);
    path('M87 176L120 150L153 176Z M88 204H152V212H88Z',ink);
    path('M121 191L500 78V214Z','#fff2b53d');
    glow(120,191,74,'#ffe297bb');
    for(const [x,y] of [[350,269],[378,253],[398,278]]) {
      g.save();g.translate(x,y);path('M-11 -3Q-3 -4 0 2Q3 -4 11 -3',ink,3);g.restore();
    }
  } else if (world === 'bakery') {
    // Tiled roofs, chimney steam and shop awnings.
    for(let i=0;i<8;i++) {
      const x=i*74-38,y=310+(i*67)%116;
      rect(x,y,74,550,ink);rect(x+45,y-65,15,60,shade);
      rect(x+42,y-66,21,8,ink);
      path('M'+x+' '+y+' l37 -54 37 54Z',shade);
      for(let j=0;j<3;j++) for(let k=0;k<2;k++)
        rect(x+12+k*31,y+17+j*42,17,24,j===0?amber:dusk);
      g.save();g.translate(x+52,y-70);
      path('M0 0C-26 -26 26 -36 -4 -66S34 -97 28 -122','#ffdead69',5);g.restore();
    }
    for(let j=0;j<10;j++) {
      rect(j*50,545,50,32,j%2?dusk:amber);
      oval(j*50+25,577,25,16,j%2?dusk:amber);
    }
    for(const x of [65,435]) {
      g.save();g.translate(x,716); g.rotate(x<250?-.45:.45);
      path('M0 78V-80',amber,4);
      for(let j=0;j<6;j++) for(const side of [-1,1]){
        g.save();g.translate(side*10,20-j*19);g.rotate(side*.67);oval(0,0,6,16,amber);g.restore();
      }
      g.restore();
    }
  } else if (world === 'ridge') {
    path('M0 320L62 310L79 251H135L151 307L174 312L185 369L275 404L375 332L418 225H475L500 302V900H0Z',dusk);
    path('M0 333L65 413L149 375L222 434L361 369L422 401L500 341V900H0Z',shade);
    path('M0 470Q105 420 275 501T500 446V900H0Z',ink);
    path('M284 431C30 547 550 584 129 815L330 836C595 554 87 548 284 431',shade);
    g.lineCap='round';
    for(const [x,y,s] of [[94,614,1],[408,507,.65],[362,580,.39]]) {
      g.save();g.translate(x,y);g.scale(s,s);
      path('M0 0V-218M0 -91Q-48 -88 -48 -124V-163M0 -132Q41 -132 41 -164V-185',ink,23);
      path('M-6 -45V-216M-53 -125V-160',dusk,3);g.restore();
    }
  } else {
    for(let j=0;j<18;j++)for(let i=-1;i<7;i++)
      rect(i*85+j%2*42,10+j*50,81,46,j%3===0?shade:ink);
    for(const x of [125,375]) {
      g.save();g.translate(x,225);
      const arch='M-81 280V0A81 81 0 0 1 81 0V280Z';
      path(arch,dusk,24);path(arch,sky);
      rect(-5,-78,10,363,ink);rect(-81,44,162,10,ink);
      path('M-81 44L81 184L-32 280M81 44L-81 184L32 280',ink,6);
      glow(0,170,128,'#e5a4ffa0');g.restore();
    }
    for(let i=0;i<5;i++) {
      const x=42+105*i;
      oval(x,682,50,50,ink);oval(x,682,40,40,dusk);oval(x,682,36,36,shade);
      rect(x-3,653,6,58,ink);rect(x-29,679,58,6,ink);
    }
  }
  // Recessed gilt line and corner tooling.
  for (const sx of [-1,1]) for (const sy of [-1,1]) {
    g.save();g.translate(sx<0?500:0,sy<0?900:0);g.scale(sx,sy);
    path('M15 390V81Q15 15 81 15H230M23 148V90Q23 23 90 23H148',glint,2);
    path('M30 75Q42 42 75 30Q65 65 30 75Z',glint);g.restore();
  }
  rect(0,0,500,900,'#0e132665');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function addMural(group, stage) {
  if (!palettes[stage.world] || !(stage.n >= (stage.world === 'cellar' ? 4 : 7))) return;
  const mat = new THREE.MeshBasicMaterial({
    map:paint(stage.world), transparent:true, opacity:0.58, depthWrite:false, toneMapped:false,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.98,8.98),mat);
  panel.name = 'Scenic insert';
  panel.rotation.x = -Math.PI/2;
  panel.position.y = 0.002;
  panel.renderOrder = -10;
  group.add(panel);
  return {
    bakery: [1.22, 0.69, 0.53], harbour: [0.47, 0.62, 1.22],
    ridge: [1.12, 0.54, 0.85], cellar: [0.62, 0.52, 1.32],
  }[stage.world];
}
