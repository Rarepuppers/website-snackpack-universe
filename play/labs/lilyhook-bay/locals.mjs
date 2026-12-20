// Shared vector badges. Export as standalone SVG for the public Codex.
const crew=[
 ["maple-pier","Maple","#ffd693","#d97c38","#c44d35"],
 ["captain-brine","Captain Brine","#92ddd2","#95bed7","#176874"],
 ["old-juniper","Old Juniper","#ffbfba","#efd9a7","#963961"],
 ["professor-pip","Professor Pip","#b8b5ef","#ffd668","#6347ac"],
 ["captain-comb","Captain Comb","#ffd485","#ffbf81","#215184"],
 ["tansy-tackle","Tansy Tackle","#b1dfbe","#a85f42","#157d75"],
 ["maris-post","Maris","#86dfdb","#c37d5d","#ffbf45"]
];
const ink="#253750",gold="#ffc551",cream="#fff4da";
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const oval=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`;
const line=(d,c=ink,w=3)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
function badge([id,name,bg,skin,coat],i){
  const sailor=i===1||i===4;
  let s=circle(52,52,51,ink)+circle(52,52,48,cream)+circle(52,52,45,bg);
  s+=circle(24,48,7,"#ffffff66")+circle(79,28,4,"#ffffff77")+circle(15,60,3,cream);
  s+=path("M19 82Q52 48 85 82Q52 112 19 82",coat);
  if(i>=5)for(const x of [28,44,62,76])s+=circle(x,53,16,i===6?"#413785":"#382938");
  if(i<4)for(const x of [30,74]){
    s+=oval(x,37,9,i===2?21:10,coat)+oval(x,37,5,i===2?14:6,"#ffab94");
  }
  s+=oval(52,54,31,26,skin);
  if(i===4)s+=path("M21 51Q13 80 38 82Q50 98 67 83Q86 80 83 51Q56 81 21 51","#db812f");
  if(i===6)s+=path("M19 53C8 16 55 9 71 27Q94 42 79 53Q64 51 56 34Q42 51 19 53","#413785")+line("M28 37Q38 21 54 26","#7964c6",5);
  if(i===3){
    s+=line("M52 30L59 17","#285678",4)+circle(60,17,7,"#e2fff9");
    for(const x of [38,66])s+=circle(x,51,14,"#285678")+circle(x,51,10,cream);
  }
  for(const x of [38,66])s+=circle(x,52,4.1,ink)+circle(x-1,50,1.35,"white")+oval(x+(x<50?-6:6),61,4.5,2.4,"#f58b79");
  if(i<4)s+=oval(52,63,11,8,cream)+oval(52,59,4.5,3,ink);
  if(i===4)s+=path("M33 66Q37 57 52 61Q69 57 72 66Q63 73 52 66Q41 73 33 66",gold);
  s+=line(i===4?"M48 71Q52 74 56 71":"M47 64Q52 69 57 64",ink,2.4);
  if(i===0)s+=path("M31 39L31 32C10 31 24 8 40 19C42 5 64 5 66 19C83 9 94 33 73 32L73 39Z",cream)+line("M35 33H69","#ecc897");
  if(sailor)s+=oval(52,29,34,14,i===4?"#224775":cream)+oval(52,38,28,6,ink)+circle(52,27,7,gold)+circle(52,27,3,coat);
  if(i===2||i===6){
    if(i===2)s+=line("M25 40Q52 31 79 40",coat,5);
    for(let j=0;j<5;j++)s+=circle(30+7*Math.cos(j*1.257),35+7*Math.sin(j*1.257),5,i===2?"#e35179":"#ffde86");
    s+=circle(30,35,4,i===2?gold:"#ee7460");
  }
  if(i===5)s+=path("M24 39L34 16Q52 10 71 16L81 39Z","#d89132")+line("M32 30H73",coat,6)+oval(52,37,38,6,gold)+circle(68,26,6,cream)+path("M62 26a6 6 0 0 1 12 0Z","#d44534");
  s+=i===6?path("M39 79H65V92H39Z",cream)+line("M39 79L52 87L65 79","#c45f41",2):circle(52,87,4,gold);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><title>${name}</title>${s}</svg>`;
}
export const badges=Object.fromEntries(crew.map((c,i)=>[c[0],badge(c,i)]));
export const locals=Object.fromEntries(crew.map(([id,name])=>[id,name]));
export function tip(id,text){
  return `<div class="neighbour"><img width="52" height="52" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(badges[id])}"><div><b>${locals[id]}</b><br>${text}</div></div>`;
}
