// Source illustration pixels. Converts to fractional scene coordinates for hit testing and saves.
export const WIDTH = 1672;
export const HEIGHT = 941;

export const target = (id, name, clue, points, width=WIDTH, height=HEIGHT) => ({
  id, name, clue, polygon:points.map(([x,y])=>[x/width,y/height]),
  bounds:{
    left:Math.min(...points.map(([x])=>x)), right:Math.max(...points.map(([x])=>x)),
    top:Math.min(...points.map(([,y])=>y)), bottom:Math.max(...points.map(([,y])=>y)),
  },
});

export const targets = [
  target(1,'Granny Crumb','Silver bun, white apron and a basket of rolls.',[[262,389],[283,361],[330,365],[357,394],[350,445],[395,452],[402,505],[357,514],[370,548],[275,554],[262,524]]),
  target(2,'Corgi-on-the-Cob','Orange and cream fur, with corn-cob earmuffs.',[[610,624],[649,599],[648,569],[671,537],[709,533],[747,560],[753,608],[745,641],[738,685],[682,699],[633,690],[610,670]]),
  target(3,'Panda-Cake','Black and white, tucked into a stack of pancakes.',[[590,343],[614,323],[666,323],[689,350],[692,395],[710,425],[690,451],[603,452],[579,429],[583,397]]),
  target(4,'Honey-Beats','Blue cap and broad stripes across his shirt.',[[1350,344],[1370,322],[1418,315],[1463,328],[1479,353],[1466,385],[1478,443],[1456,471],[1477,496],[1451,510],[1405,501],[1365,503],[1350,473],[1359,425],[1342,398]]),
  target(5,'Dotted umbrella','Plum fabric with bright yellow dots.',[[1297,180],[1315,155],[1357,130],[1394,124],[1429,140],[1457,167],[1465,184],[1422,182],[1395,189],[1359,187],[1326,195]]),
  target(6,'Tied parcel','Square brown paper box with a red ribbon.',[[153,732],[173,718],[190,707],[230,705],[268,729],[276,757],[253,777],[206,785],[158,769]]),
  target(7,'Watering can','A long spout and a pale leaf motif.',[[1117,683],[1133,668],[1151,681],[1165,709],[1179,681],[1211,671],[1231,683],[1243,716],[1229,758],[1198,768],[1169,758],[1153,738],[1137,711]]),
  target(8,'Pennant carrier','A wide plum bow and a red-and-cream striped pennant.',[[883,176],[915,153],[947,166],[970,149],[1004,112],[1022,113],[1010,168],[993,207],[980,243],[975,282],[944,297],[903,293],[892,275],[901,234],[881,203]]),
  target(9,'Blue-bow goose','A white bird with a blue bow, swimming by the bridge.',[[1074,483],[1090,478],[1117,493],[1119,467],[1113,450],[1124,437],[1142,436],[1152,448],[1155,464],[1143,474],[1158,492],[1150,511],[1126,520],[1094,514],[1075,503]]),
  target(10,'Silver trophy','Two curved handles and a dark base.',[[476,93],[491,91],[498,84],[513,75],[534,83],[541,97],[546,112],[534,127],[530,139],[531,155],[490,156],[487,145],[497,131],[478,114]]),
];

export const golden = target(101,'Golden snack','Look for a golden croissant in the bakery window.',
  [[191,376],[198,363],[212,358],[228,364],[234,377],[224,384],[199,384]]);
export const secret = target('gag:waterwheel','Waterwheel','The stream turns the bakery’s wooden wheel.',
  [[10,339],[31,292],[62,275],[106,280],[134,312],[149,354],[144,405],[111,439],[62,449],[22,428],[6,395]]);

// Measure against real edges in screen space. Never guess between two neighbours.
export function pickTarget(items, u, v, width, height) {
  const exact=items.find(item=>contains(item.polygon,u,v));
  if (exact || u<0 || v<0 || u>1 || v>1) return exact;
  const nearby=items.filter(({polygon})=>polygon.some(([ax,ay],i)=>{
    const [bx,by]=polygon[(i+1)%polygon.length];
    const dx=(bx-ax)*width, dy=(by-ay)*height;
    const x=(u-ax)*width, y=(v-ay)*height;
    const t=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(x-t*dx,y-t*dy)<=Math.min(8,width/200)+1e-7;
  }));
  return nearby.length===1 ? nearby[0] : undefined;
}

export function contains(polygon, x, y) {
  let inside = false;
  for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [ax,ay]=polygon[i], [bx,by]=polygon[j];
    if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
  }
  return inside;
}
