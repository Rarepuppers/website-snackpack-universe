// Figure kit catalogue. Ids are stable: Codex replaces the meshes, not the ids.
export const BODIES = ['slim', 'round', 'child', 'tall', 'elderly', 'mascot'];
export const POSES = ['stand', 'wave', 'walk', 'sit', 'point', 'carry', 'peek', 'cheer'];
export const BASE_HEADS = ['short', 'long', 'bun', 'cap', 'chef', 'straw', 'party', 'beanie', 'topper', 'bow'];
export const BASE_HELD = ['none', 'balloon', 'apple', 'flag', 'basket'];
const headLabels = { short: 'short hair', long: 'long hair', bun: 'a bun', cap: 'a cap', chef: 'a chef hat',
  straw: 'a straw hat', party: 'a party hat', beanie: 'a beanie', topper: 'a top hat', bow: 'a big bow' };
const heldLabels = { balloon: 'a balloon', apple: 'a toffee apple', flag: 'a flag', basket: 'a basket' };
export const HEADS = [...BASE_HEADS, ...[1,2,3].flatMap(variant=>BASE_HEADS.map(head=>head+'-'+variant))];
export const HELD = [...BASE_HELD, ...[1,2,3,4,5,6].flatMap(variant=>BASE_HELD.slice(1).map(item=>item+'-'+variant)), 'lantern', 'lantern-1'];
export const HEAD_NAMES = Object.fromEntries(HEADS.map(id=>[id,headLabels[id.split('-')[0]]]));
export const HELD_NAMES = Object.fromEntries(HELD.filter(id=>id!=='none').map(id=>[id,heldLabels[id.split('-')[0]]??'a lantern']));
export const SHIRTS = [
  ['red', '#e2483d'], ['blue', '#3d7bd9'], ['yellow', '#f5c93b'], ['green', '#3fa35b'], ['orange', '#f08a2c'],
  ['purple', '#8c5cc4'], ['pink', '#f285ad'], ['white', '#f7f1e4'], ['teal', '#2fa7a0'], ['brown', '#8a5a3a'],
  ['rust','#b7604d'], ['oat','#e4caa1'], ['navy','#334d68'], ['mint','#87b5a2'], ['mustard','#c9963e'],
  ['berry','#963f54'], ['peach','#edb08c'], ['sage','#8ba16e'], ['plum','#635080'], ['cream','#f4e7b9'],
  ['rose','#c9798a'], ['cocoa','#795344'], ['denim','#678db0'], ['sky','#8cbbb9'],
];
export const SAFE_SHIRTS = [
  '#ae3e54','#477cb4','#ffe080','#b2d59b','#f2923d','#67518e','#ef9cc0','#fffdf6',
  '#43939d','#785744','#9b4f53','#ead4a9','#304765','#b3dad3','#d9a62c','#702e56',
  '#f5baa2','#bccb7a','#57446b','#f4e7b9','#c76c9b','#725041','#7e96b6','#aeddde',
];
export const LEGS = ['#39496b', '#5b4636', '#6f7a86', '#2f5d50', '#a4583f'];
export const SKINS = ['#f7d3b5', '#e8b48c', '#c68a5e', '#9a6240', '#6d432c'];
export const HAIRS = ['#33251f', '#6b4023', '#a9662e', '#e2b457', '#b9b4ad'];
export const ANIMALS = ['sheep', 'duck', 'cat', 'pig', 'goat', 'goose', 'kitten', 'hare', 'hen', 'calf', 'hedgehog', 'puppy'];
export const ANIMAL_COLOURS = [['white', '#f8f4ea'], ['brown', '#9a673f'], ['grey', '#8d8a96'], ['golden', '#e7b04a']];
export const OBJECTS = [
  { id: 'parcel', name: 'Lost parcel', clue: 'Brown paper, red ribbon' },
  { id: 'trophy', name: 'Fair trophy', clue: 'A silver cup with two handles' },
  { id: 'umbrella', name: 'Stripy umbrella', clue: 'Open, and nobody is under it' },
];
// Cast looks follow the character canon and the shared Mabel model notes.
export const CAST = [
  { id: 'corgi', name: 'Corgi-on-the-Cob', clue: 'Orange and cream, with corn-cob earmuffs', fur: '#e99a45', belly: '#fff3dc', ears: 'point' },
  { id: 'honey', name: 'Honey-Beats', clue: 'A little bear with a blue cap and striped tee', fur: '#a8692f', belly: '#e8c38a', ears: 'round' },
  { id: 'foxy', name: 'Foxy-Lox', clue: 'A red fox in blue overalls with a paintbrush', fur: '#d9572b', belly: '#fff4e8', ears: 'point' },
  { id: 'panda', name: 'Panda-Cake', clue: 'Black-and-white panda with a pancake body', fur: '#f6f3ee', belly: '#ffffff', ears: 'round' },
  { id: 'pork', name: 'Pork-ulele', clue: 'A pink pig with a ukulele', fur: '#f3a3b1', belly: '#fbcdd4', ears: 'flop' },
  { id: 'mabel', name: 'Granny Crumb', clue: 'Silver bun and a white apron', fur: '#f0c39f', belly: '#ffffff', ears: 'bun' },
  { id:'comb', name:'Captain Comb', clue:'Navy cap and a honey-gold beard', fur:'#dba676', belly:'#385c70', ears:'host' },
  { id:'pepper', name:'Pepper Pete', clue:'Striped waistcoat and a tiny chilli brooch', fur:'#c58e66', belly:'#7f4a52', ears:'host' },
  { id:'pam', name:'Postie Pam', clue:'Blue postal cap and a red satchel', fur:'#a96d50', belly:'#617b9b', ears:'host' },
];

// Each district selects a small interchangeable subset of the full asset kit.
// Keeping part IDs bounded keeps instanced draw calls predictable.
export function districtKit(index) {
  const i = Math.max(0,Math.min(3,index));
  const pickVariant = (part, variant) => variant ? part + '-' + variant : part;
  const classIndex = Math.min(2,i);
  return {
    bodies: [BODIES[classIndex*2], BODIES[classIndex*2+1]],
    poses: [
      ['stand','wave','walk'],['stand','sit','carry'],['stand','peek','point'],['stand','wave','cheer'],
    ][i],
    heads: BASE_HEADS.map(id=>pickVariant(id,i)),
    held: BASE_HELD.map(id=>id==='none'?id:pickVariant(id,i)),
    animals: [
      ['sheep','duck','cat','pig'],['goat','goose','kitten','hare'],
      ['calf','hen','hedgehog','puppy'],['sheep','duck','cat','pig'],
    ][i],
  };
}
