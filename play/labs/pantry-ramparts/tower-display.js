import { BRANCHES, towerTier } from './data/content.js';

export const towerMarkers={
  archer:{face:'#3b5337',glyph:'➶',role:'Physical shots'},
  barracks:{face:'#533f31',glyph:'♜',role:'Blocks ground enemies'},
  mage:{face:'#493758',glyph:'✧',role:'Magic damage bypasses armour'},
  bombard:{face:'#413c36',glyph:'◉',role:'Area impact'},
  banquet:{face:'#435642',glyph:'♨',role:'Supports nearby towers'},
  repeater:{face:'#3b5337',glyph:'⇉',role:'Rapid fire exposes ground armour'},
  longbow:{face:'#3b5337',glyph:'⤒',role:'Long reach and heavy hits across bends'},
  frost:{face:'#2b5061',glyph:'❄︎',role:'Area chill holds ground groups in range'},
  cannon:{face:'#554434',glyph:'➞',role:'Fast direct shot on the active ground lane'},
  lobber:{face:'#4f4038',glyph:'◒',role:'Slow shot with wider ground splash'},
  sunbeam:{face:'#694a26',glyph:'☼',role:'Sustained beam against the strongest foe'},
};

export function towerDisplay(tower) {
  const spec=towerTier(tower.tower,tower.tier,tower.branch);
  const branch=tower.tier===4 && BRANCHES[tower.tower]?.[tower.branch];
  const key=branch?tower.branch:tower.tower;
  const marker=towerMarkers[key];
  return {key,spec,glyph:marker.glyph,role:marker.role,label:`${spec.name} · Tier ${tower.tier}`};
}

