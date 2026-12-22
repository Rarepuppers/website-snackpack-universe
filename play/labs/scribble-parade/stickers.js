import { image } from "./assets.js";
export const STICKERS = [];
export async function loadStickers() {
  const names = ["star","heart","flower","sun","moon","cloud","drop","leaf","cookie","bubble"];
  const loaded = await Promise.all(names.map(async id => {
    const art = await image("stickers", id + ".webp");
    return { id, art, src: art.src };
  }));
  STICKERS.push(...loaded,...extraStickers());
}

// Small die-cut stamps, drawn locally so printed pages and toys use identical artwork.
function extraStickers(){
  const stamps=[];
  for(const id of ["rainbow","paw","crown","cherry","strawberry","butterfly","fish","carrot","bow","mushroom","planet","ice cream","balloon","tulip"]){
    const art=document.createElement("canvas");art.width=art.height=240;
    const g=art.getContext("2d");g.scale(2.4,2.4);g.lineWidth=3;g.lineJoin=g.lineCap="round";g.strokeStyle="#643620";
    const pink="#ff879c",gold="#ffce49",mint="#66d8ac",sky="#81d8fa",purple="#ae91fc",red="#ff6261",cream="#fff4cc";
    const fill=(p,c,edge=true)=>{g.fillStyle=c;g.fill(p);if(edge)g.stroke(p)};
    const shape=(d,c)=>fill(new Path2D(d),c);
    const dot=(x,y,r,c,h=r,a=0,edge=true)=>{const p=new Path2D();p.ellipse(x,y,r,h,a,0,7);fill(p,c,edge)};
    const line=d=>g.stroke(new Path2D(d));
    const smile=(x,y)=>{for(const dx of [-11,11]){dot(x+dx,y,2.8,"#502816",3.6,0,false);dot(x+dx*1.32,y+6,4,"#ff9b8d",2,0,false)}
      line("M"+(x-4)+" "+(y+3)+"q4 6 8 0")};
    switch(id){
      case "rainbow":
        [red,gold,mint,sky,purple].forEach((c,i)=>{g.strokeStyle=c;g.lineWidth=8;g.beginPath();g.arc(50,63,38-7*i,Math.PI,Math.PI*2);g.stroke()});
        g.strokeStyle="#643620";g.lineWidth=3;
        for(const x of [25,75]){dot(x,65,17,cream,12);smile(x,63)}break;
      case "paw":
        for(const [x,y,a] of [[17,42,-.4],[37,25,-.2],[63,25,.2],[83,42,.4]])dot(x,y,9,pink,13,a);
        shape("M50 42C34 42 13 73 25 83Q33 90 50 84Q67 90 75 83C87 73 66 42 50 42Z",pink);smile(50,64);break;
      case "crown":
        shape("M20 77L11 28L35 48L50 19L65 48L89 28L80 77Z",gold);
        for(const [x,y] of [[12,28],[50,19],[88,28]])dot(x,y,7,pink);
        smile(50,58);break;
      case "cherry":
        line("M28 64Q58 38 52 17Q70 39 70 65");shape("M52 17Q27 4 19 31Q41 37 52 17Z",mint);
        for(const x of [30,70]){dot(x,66,21,red);smile(x,65)}break;
      case "strawberry":
        shape("M50 89C28 84 0 36 30 28Q50 21 70 28C100 36 72 84 50 89Z",red);
        shape("M50 28Q25 2 24 32L40 34L50 41L60 34L76 32Q75 2 50 28Z",mint);
        smile(50,51);for(const x of [39,50,61])dot(x,x===50?75:67,2,gold,3,0,false);break;
      case "butterfly":
        for(const d of [-1,1]){dot(50+d*21,38,18,purple,27,d*.6);dot(50+d*19,70,15,pink,18,d*.55);dot(50+d*24,36,7,gold)}
        dot(50,52,9,gold,24);line("M46 31L39 16M54 31L61 16");break;
      case "fish":
        shape("M62 51L89 27V75Z",gold);dot(41,51,31,sky,25);smile(37,49);break;
      case "carrot":
        for(const a of [-.6,0,.6])dot(69+12*a,27,7,mint,18,a);
        shape("M14 86Q17 70 40 35C54 12 89 45 68 60Q39 81 14 86Z","#ff994a");smile(48,49);break;
      case "bow":
        shape("M50 44Q5 0 12 52Q6 98 50 58Q94 98 88 52Q95 0 50 44Z",pink);
        line("M28 47L50 52L72 47");dot(50,52,12,gold);break;
      case "mushroom":
        dot(50,65,23,cream,23);smile(50,64);
        shape("M12 50C11 0 89 0 88 50Q50 60 12 50Z",red);
        for(const x of [28,50,72])dot(x,x===50?26:40,7,cream,7,0,false);break;
      case "planet":
        dot(50,50,32,purple);g.strokeStyle=gold;g.lineWidth=7;line("M18 51C-24 98 124 49 82 37");g.strokeStyle="#643620";g.lineWidth=3;smile(48,38);break;
      case "ice cream":
        shape("M26 48L50 92L74 48Z",gold);dot(50,38,29,pink,25);dot(50,15,7,red);smile(50,37);break;
      case "balloon":
        line("M50 65Q35 78 53 91");shape("M42 76L50 62L58 76Z",gold);dot(50,39,27,sky,30);smile(50,38);break;
      case "tulip":
        line("M50 50V90");dot(34,75,17,mint,8,.55);dot(66,75,17,mint,8,-.55);
        shape("M20 15L36 28L50 12L64 28L80 15C88 84 12 84 20 15Z",pink);smile(50,39);break;
    }
    const white=document.createElement("canvas");white.width=white.height=240;
    const w=white.getContext("2d");w.drawImage(art,0,0);w.globalCompositeOperation="source-in";w.fillStyle="white";w.fillRect(0,0,240,240);
    g.globalCompositeOperation="destination-over";
    for(let i=0;i<20;i++)g.drawImage(white,4*Math.cos(i*.314),4*Math.sin(i*.314),100,100);
    stamps.push({id,art,src:art.toDataURL()});
  }
  return stamps;
}
