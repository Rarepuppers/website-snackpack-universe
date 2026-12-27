// Procedural pieces use the same cell convention and portrait renderer as luggage.
export const cafeProps = {
  cup: ['Café cup',[1,1,1]],
  server: ['Cake server',[2,2,1],[[0,0,0],[0,1,0],[1,1,0]]],
  tart: ['Berry tart',[1,1,1]],
};
export const cafeItems = Object.fromEntries(Object.entries(cafeProps).map(([id,[,cells,shape=null]])=>
  [id,{cells,shape,material:id==='server'?'wood':'soft',tags:id==='tart'?['upright','fragile']:['upright'],world:1}]));

export const counter = [
  ['Window Seat Café','Mabel needs a cup beside the sandwiches. Work around the notch.',
    'ss#q/ggmt/wwwa','qt','sg'],
  ['Across the Counter','Turn the croissant to reach around the divider.',
    'ssl#q/lllgg/wwwat','lg','at'],
  ['A Slice to Share','Nest the cup inside the elbow of the cake server.',
    'vqtT/vvss/wwwa','vq','vs'],
  ['Tea for Two','Which way should the servers face to keep the cups together?',
    'vvVV/vqQV/ssgg/wwwa','vq','qq'],
  ['Milk Run','Start with the tall milk cartons. Rest the sandwiches on top.',
    ['hHq/www','hH./ss.','hH./gg.','SS./...'],'hs','hg'],
  ['The Last Tart','Tip the cereal carton. Leave the space above the berry tart clear.',
    ['jjjt/wwwa','jjj./ssq.'],'jt','sq'],
  ['Opening Delivery','Lift the bread off the parcels. Leave room for the bread.',
    ['bbp/bbh','ss./..h'],'bp','bh'],
  ['Saturday Service','Keep milk in the cold bay. Stage one crate at a time.',
    ['kkmbb/kkMbb','..mpp/..Mss'],'km','ps'],
  ['Terrace Tea','Mabel has two tarts for the terrace. Leave both tops clear.',
    ['vqtT/vvcc/sscc','gg../lllQ/lwww'],'lg','vs'],
  ['The Early Shift','Tip the cereal. Leave room for tea on top.',
    ['hjjj/Hssn','hjjj/Hggn','hlll/Hlqt'],'lq','ng'],
];

export const isCafeDelivery = n => n===7 || n===8;

export function finishCafe(board) {
  const {n,container} = board;
  board.fullGame = n>2;
  if (n<5) return board;
  const delivery = isCafeDelivery(n);
  // The two specials follow Saturday Service without moving the postcard goal.
  if (n>8) board.special = true;
  if (n===10) board.host = 'farmer_dot';
  board.world = delivery ? 3 : 2;
  board.rules = ['fit','support','heavy','fragile','upright'];
  container.id = delivery ? 'crate' : 'pantry';
  if (!delivery) return board;
  board.sideTable = [2,2];
  // [piece index, x, z, height] in the incoming crate, bottom to top.
  const cargo = n===7 ?
    [[3,0,0,0],[2,2,1,0],[1,2,0,0],[0,0,0,1]] :
    [[4,0,0,0],[5,0,1,0],[2,0,0,1],[1,2,0,0],[3,2,1,0],[0,3,0,0]];
  board.inbound = {size:[n===7?3:5,2,2],layout:cargo.map(([id,x,z,y])=>({id,x,z,y,rotation:0}))};
  if (n===8) container.zones = [{x:0,width:3,category:'cold'},{x:3,width:2,category:'dry'}];
  return board;
}
