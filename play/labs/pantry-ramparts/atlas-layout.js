// Map art, region anchors and travel edges can be revised independently.
// Anchors and route points are percentages of their panel artwork.
export const atlasPanels = [
  {id:'bay', art:'assets/art/pantry-ramparts-atlas.webp'},
];
export const atlasRegions = [
  {id:'bakery', panel:'bay', name:'Bakery Hills Shire', symbol:'✿', x:19, y:52,
    action:'map', shortName:'Bakery'},
  {id:'harbour', panel:'bay', name:'Honey Harbour', symbol:'⚓', x:55, y:59,
    action:'harbour', shortName:'Harbour'},
  {id:'ridge', panel:'bay', name:'Chilli Ridge Hold', symbol:'▲', x:85, y:52,
    action:'ridge', shortName:'Ridge'},
];
export const atlasEdges = [
  {panel:'bay', from:'bakery', to:'harbour', type:'ferry', bends:[[28,57],[38,63],[47,64]]},
  {panel:'bay', from:'harbour', to:'ridge', type:'road', bends:[[64,59],[71,54],[78,49]]},
];
