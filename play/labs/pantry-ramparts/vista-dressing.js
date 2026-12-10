const arrangements={
  single:[[0,0,1]],
  pair:[[-.34,.03,.88],[.35,0,1]],
  grove:[[-.56,0,.8],[0,-.17,.94],[.57,.06,.84]],
  forest:[
    [-1.25,-.45,.86],[-.64,-.62,1],[0,-.63,.86],[.63,-.57,.98],[1.25,-.43,.84],
    [-1.19,.02,.81],[-.58,-.09,.96],[0,-.08,.85],[.61,-.06,.98],[1.22,.07,.79],
  ],
};

const vistas={
  bakery:{
    trees:[['oak','forest',46,26,4.1],['poplar','pair',25,34,4.3],['birch','single',53,75,4.2]],
    houses:[[1,24,55],[2,71,35]],
    animals:[['sheep',77,80],['pig',17,76]],
  },
  honey:{
    trees:[['pine','grove',61,22,3.7],['oak','single',84,83,4],['poplar','pair',43,89,3.7]],
    houses:[[1,43,82],[2,82,85]],
    animals:[['sheep',49,87],['pig',75,86]],
  },
  ridge:{
    trees:[['birch','grove',38,32,3.6],['pine','pair',68,78,3.8],['oak','single',20,42,3.7]],
    houses:[[1,25,44],[2,71,52]],
    animals:[['sheep',14,46],['pig',77,76]],
  },
};

function prop(name,x,y,size,kind='') {
  return `<img class="vista-prop ${kind}" alt="" draggable="false" src="assets/art/vistas/${name}.webp"
    style="--px:${x}%;--py:${y}%;--size:${size}%">`;
}

export function vistaDressing(kingdom, high) {
  const {trees,houses,animals}=vistas[kingdom];
  const props=[
    ...trees.flatMap(([type,shape,x,y,size])=>arrangements[shape].map(([dx,dy,scale])=>
      [type,x+dx*size,y+dy*size*1.6,size*scale])),
    ...houses.map(([variant,x,y])=>[`${kingdom}-house-${variant}`,x,y,6.4]),
    ...animals.map(([type,x,y])=>[type,x,y,3.8,`vista-critter vista-${type}`]),
  ];
  return `<div class="vista-dressing${high?'':' vista-still'}" aria-hidden="true">${props.sort((a,b)=>a[2]-b[2])
    .map(args=>prop(...args)).join('')}</div>`;
}
