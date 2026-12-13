// Dimensions and custom occupied cells share the game's [x,z,y] convention.
export const travel = {
  pillow: ['Travel pillow',[3,2,1],[[0,0,0],[2,0,0],[0,1,0],[1,1,0],[2,1,0]]],
  camera: ['Camera',[1,1,1]],
  wallet: ['Wallet',[2,1,1]],
  scarf: ['Scarf',[3,1,1]],
  shoes: ['Shoes',[3,2,1],[[1,0,0],[2,0,0],[0,1,0],[1,1,0]]],
  towel: ['Towel',[2,2,1]],
  tag: ['Luggage tag',[1,1,1]],
  flask: ['Flask',[1,1,2]],
  case: ['Camera case',[2,1,2],[[0,0,0],[1,0,0],[0,0,1]]],
  book: ['Book',[2,1,1]],
  headphones: ['Headphones',[3,2,1],[[0,0,0],[1,0,0],[2,0,0],[0,1,0]]],
  pouch: ['Pouch',[2,1,1]],
};
export const travelItems = Object.fromEntries(Object.entries(travel).map(([id,[,cells,shape=null]])=>
  [id,{cells,shape,material:'soft',tags:id==='tag'?['fragile']:['upright'],world:1}]));
