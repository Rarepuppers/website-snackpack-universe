// A collection is shared across jars. Nothing expires or spends a reward.
export const ranks = ["New Gardener","Moss Keeper","Pond Explorer","Tiny Naturalist",
  "Habitat Builder","Creature Friend","Plant Collector","Ecosystem Keeper",
  "Master Naturalist","Keeper of Little Worlds"];
export const finishes = [
  ["Birch","#f3dfbb","#b97c4e"],["Sage","#d9e9c9","#769061"],
  ["Lagoon","#bee4de","#4e8c91"],["Honey","#f9dfa0","#ce8a35"],
  ["Rosewood","#efd1c6","#ad6656"],["Periwinkle","#d8dcfa","#747cad"],
  ["Fern","#b9debf","#408470"],["Amber","#f8c38e","#a55538"],
  ["Twilight","#e3c9eb","#855d97"],["Moonstone","#c7e4f5","#577398"],
];
export const specimens = [
  ["First leaf","Plant something in any jar","🌱"],
  ["Fern’s seal","Finish the first Woodland letter","✉"],
  ["Pond pearl","Inspect a tiny neighbour","◉"],
  ["Pressed fern","Grow a plant to maturity","❧"],
  ["Visitor print","Save a visitor photograph","🐾"],
  ["Little spoon","Discover a recipe","🥄"],
  ["Friendship knot","Share a favourite with a resident","♥"],
  ["Botanist’s page","Grow four different plants to maturity","☘"],
  ["Silk cocoon","Watch a leaf nursery reach the moth stage","🦋"],
  ["Woodland seal","Finish Fern’s six letters","★"],
  ["Amber dust","Let a pollinator visit flowers","✦"],
  ["Pocket lens","Inspect all three tiny neighbours","⌕"],
];
export function collect(state, plants, isMature, isMoth) {
  const book = state.naturalist ||= {grown:[],finds:[]};
  const jars = state.jars;
  const tiny = Object.keys(state.tiny||{}).length;
  const grown = new Set(book.grown);
  let planted = false;
  for(const {rec} of plants) {
    if(!rec.mists) continue;
    planted=true;
    if(isMature(rec)) grown.add(rec.t);
  }
  book.grown = [...grown];
  const found = new Set(book.finds);
  const eligible = [planted,jars[0].stamps.length>0,tiny>0,grown.size>0,
    Object.keys(state.journal).length>0,jars.some(j=>j.recipes?.length),
    jars.some(j=>j.friendship?.length),grown.size>=4,
    jars.some(j=>j.broods?.length || (j.cycle && isMoth(j.cycle))),
    jars[0].stamps.length===6,jars.some(j=>j.pollinated),tiny>=3];
  eligible.forEach((ok,i)=>{if(ok)found.add(i);});
  book.finds=[...found];
  return book;
}
export const level = book => Math.min(ranks.length-1,book.finds.length);
