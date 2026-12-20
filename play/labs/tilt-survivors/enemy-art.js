// Shared, baked tabletop marks. One texture per shape, never per enemy.
import { paint, dot, line, arc, shape, star } from "./weapon-art.js";
const plum = "#45132f", cream = "#fff3bf", tau = Math.PI * 2;

function lane(solid, wide) {
  return paint(c => {
    c.lineCap = "butt";
    c.strokeStyle = "#fff";
    if (!solid) c.setLineDash([9,5]);
    c.lineWidth = wide ? 165 : 49;
    c.beginPath(); c.moveTo(-100,0); c.lineTo(wide ? 100 : 52,0); c.stroke();
    if (!wide) {
      c.fillStyle="white"; for (const x of [60,74,88]) c.fillRect(x,-20,6,40);
      if (solid) for (const x of [-52,-46]) c.fillRect(x,-90,2.6,180);
    }
  }, 512, 16);
}

export function enemyArt() {
  return {
    aim: lane(false,false), lock: lane(true,false), tracking: lane(false,true), charge: lane(true,true),
    curl: paint(c=>{
      arc(c,68,0.4,5.8,"#fff1a4",15);
      arc(c,42,0,4.9,"#fff1a4",12);
    }),
    icing: paint(c=>arc(c,65,0.1,1.3,"#ff92b8",35)),
    seal: paint(c=>{
      dot(c,0,0,84,plum); arc(c,71,0,tau,"#ec8a28",12);
      c.fillStyle=cream; c.fillRect(-40,-9,80,18);
    }),
    crest: paint(c=>{
      shape(c,"M-90 -46L-37 -12L0 -67L37 -12L90 -46L67 42H-67Z","#ffcd27",plum,15);
      dot(c,0,7,12,"#fffde0");
    }),
    pip: paint(c=>{ dot(c,0,0,81,"#ffe339"); line(c,plum,24); }),
    order: paint(c=>{
      shape(c,"M-60 -80H60V80L0 33L-60 80Z","#00bd9b",plum,12);
      star(c,0,-22,47,cream);
    }),
    crack: paint(c=>{
      c.beginPath(); c.moveTo(-48,-69); c.lineTo(-12,1); c.lineTo(50,-55);
      c.moveTo(-12,1); c.lineTo(15,28); c.lineTo(-12,78);
      line(c,cream,22); line(c,"#602019",12);
    }),
    shard: paint(c=>{
      shape(c,"M-56 -71L80 -14L44 54L-74 64Z","#ffcf7c","#632d1e",19);
      dot(c,-25,11,12,"#964825");
    }),
    dent: paint(c=>arc(c,63,0.6,1.97,"#4f154f",20)),
    gloss: paint(c=>arc(c,68,4.98,5.98,"#ffe1ff",14)),
    wing: paint(c=>{
      arc(c,82,-0.84,0.84,"#5e2213",18);
      shape(c,"M22 -17L65 0L22 17Z",cream,"#813411",5);
    }),
    entry: paint(c=>{
      c.setLineDash([14,9]); arc(c,91,0,tau,"#653043",14); arc(c,91,0,tau,"#fffce4",8);
    },256),
    live: paint(c=>arc(c,94,0,tau,"#a21744",6),256),
    jam: paint(c=>{dot(c,0,0,93,"#b42359bc"); arc(c,66,3.7,4.9,"#ffc7b4",11);}),
    impact: paint(c=>{star(c,0,0,92,cream);line(c,plum,6);}),
    crumb: paint(c=>{
      shape(c,"M-70 -35L-25 -76L51 -53L80 0L37 65L-42 60Z","#bc692c","#692614",12);
      for(const [x,y] of [[-21,-32],[20,12],[-31,21]]) dot(c,x,y,12,"#e9a862");
    }),
    shot: paint(c => {
      shape(c,"M-80 -47L-25 -43Q6 -101 65 -44Q103 18 42 63Q-11 88 -43 41L-80 44L-55 0Z","#ff6518",plum,21);
      shape(c,"M-12 -48L24 -10L-1 2L26 42L-35 1L-8 -13Z",cream,cream,5);
    }),
    blob: paint(c => {
      shape(c,"M-87 0Q20 -105 65 -42Q100 0 65 42Q20 105 -87 0Z","#d6500e",plum,18);
      arc(c,38,3.7,5.3,cream,13);
    }),
    point: paint(c => {
      shape(c,"M-78 -70L80 0L-78 70L-49 0Z","#ffad26",plum,14);
      shape(c,"M-43 -36L21 0L-43 36L-25 0Z",cream,cream,3);
    }),
    thawDirection: paint(c => {
      shape(c,"M-62 -82L79 0L-62 82L-31 0Z","#dbffff","#123c61",21);
    }),
    launch: paint(c => {
      for (const x of [-68,12]) {
        c.beginPath(); c.moveTo(x,-48); c.lineTo(x+47,0); c.lineTo(x,48);
        line(c,plum,23); line(c,cream,10);
      }
    }),
    fuse: paint(c => {
      for (let j=0;j<8;j++) {
        c.rotate(tau/8); dot(c,0,83,12,"#ff9b23"); line(c,plum,7);
      }
      c.beginPath(); c.moveTo(-27,-35); c.lineTo(6,-6); c.lineTo(-9,6); c.lineTo(24,31);
      line(c,plum,11);
    }),
    nozzle: paint(c => {
      shape(c,"M-75 -50H40V-64H78V64H40V50H-75Z","#e6a662",plum,17);
      c.fillStyle=cream; c.fillRect(-54,-32,74,15);
    }),
    chute: paint(c => {
      shape(c,"M-90 -34H-20L69 -66V66L-20 34H-90Z","#ffb326",plum,10);
      shape(c,"M46 -67H83V67H46Z","#dd3a1d",plum,10);
      c.fillStyle=cream; c.fillRect(-70,-20,94,12);
    }),
    lid: paint(c => {
      dot(c,0,0,88,"#571e2b"); arc(c,81,0,tau,"#f4b54c",9);
      for (let i=0;i<11;i++) {
        c.rotate(tau/11); dot(c,0,57,15,i%2?cream:"#ffa829");
      }
      for(const x of [-20,20]) { dot(c,x,-6,10,"white"); dot(c,x,0,6,plum); }
      arc(c,21,0.7,2.45,cream,5);
    }),
    landing: paint(c=>{
      arc(c,93,0,tau,plum,12); arc(c,93,0,tau,"#ff5362",7);
      for(let j=0;j<4;j++) {
        c.rotate(Math.PI/2); shape(c,"M-10 -91H10L0 -69Z",cream,plum,3);
      }
    },256),
    sticky: paint(c=>{
      dot(c,0,0,97,"#ce388666"); arc(c,95,0,tau,"#a32665",5);
      arc(c,86,3.6,4.6,"#fff0f5",5);
      for(let i=0;i<7;i++) { c.rotate(2.4); dot(c,0,54+i*4,5+i%3,"#ee7fad"); line(c,"#fff5f5",2); }
    }),
    float: paint(c=>{ dot(c,0,0,94,"#41274560"); arc(c,92,0,tau,"#fff7ee",5); }),
    noodle: paint(c=>dot(c,0,0,93,"#8e3f18")),
    turn: [1,-1].map(sign=>paint(c=>{
      c.scale(sign,1);
      arc(c,83,3.98,5.26,plum,14); arc(c,83,3.98,5.26,cream,6);
      shape(c,"M23 -87L67 -61L23 -45Z",cream,plum,6);
    },192)),
    reverse: paint(c=>{
      for(const x of [-25,25]) {
        c.beginPath(); c.moveTo(x-15,-26); c.lineTo(x+15,-8); line(c,plum,13);
      }
      dot(c,0,19,13,plum);
    })
  };
}
