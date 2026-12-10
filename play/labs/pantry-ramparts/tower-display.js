import { BRANCHES, branchFromTier, towerTier } from './data/content.js';

export const towerMarkers={
  archer:{face:'#3b5337',glyph:'➶',role:'Physical shots'},
  barracks:{face:'#533f31',glyph:'♜',role:'Blocks ground enemies'},
  mage:{face:'#493758',glyph:'✧',role:'Magic damage bypasses armour'},
  bombard:{face:'#413c36',glyph:'◉',role:'Area impact'},
  bark_tower:{face:'#34524b',glyph:'☙',role:'Focuses nearby Archers and Mages'},
  bulldog:{face:'#733d30',glyph:'≋',role:'Briefly staggers up to three ground enemies'},
  shepherd:{face:'#385775',glyph:'⚑',role:'Focuses fire and guides idle Barracks'},
  banquet:{face:'#435642',glyph:'♨',role:'Supports nearby towers'},
  repeater:{face:'#3b5337',glyph:'⇉',role:'Rapid fire exposes ground armour'},
  longbow_watch:{face:'#325548',glyph:'⌖',role:'Long reach inside an aimed arc · nothing outside it'},
  metal_tip:{face:'#4b5657',glyph:'➤',role:'Bolts ignore 55% of armour · no team exposure'},
  longbow:{face:'#3b5337',glyph:'⤒',role:'Long reach and heavy hits across bends'},
  frost_patch:{face:'#265567',glyph:'≋',role:'Persistent chill strip on one ground lane'},
  flash_freeze:{face:'#264c74',glyph:'◇',role:'Briefly holds one ground foe · no area effect'},
  ember_brand:{face:'#813c29',glyph:'♨',role:'Strong burn on one durable foe'},
  oven_flare:{face:'#8b5130',glyph:'⊿',role:'Short ground cone burns up to four foes'},
  storm_bolt:{face:'#544571',glyph:'ϟ',role:'Heavy single strike after a lock-on warning'},
  forked_spark:{face:'#524476',glyph:'⋔',role:'Fast strike can jump to two nearby foes'},
  frost:{face:'#2b5061',glyph:'❄︎',role:'Area chill holds ground groups in range'},
  cannon:{face:'#554434',glyph:'➞',role:'Fast direct shot on the active ground lane'},
  lobber:{face:'#4f4038',glyph:'◒',role:'Slow shot with wider ground splash'},
  sunbeam_focus:{face:'#765227',glyph:'☀',role:'Builds power while locked onto one foe'},
  sigil_lens:{face:'#286567',glyph:'◈',role:'Aimed strip lowers ground foes’ magic resistance for allies'},
  marked:{face:'#713D68',glyph:'◇',role:'Curses one target to take more damage'},
  quiet_bell:{face:'#47446f',glyph:'♩',role:'Interrupts an incoming drumbeat or tower jam'},
  sunbeam:{face:'#694a26',glyph:'☼',role:'Sustained beam against the strongest foe'},
};

export function towerDisplay(tower) {
  const spec=towerTier(tower.tower,tower.tier,tower.branch);
  const branch=tower.tier===branchFromTier(tower.tower)+1 && BRANCHES[tower.tower]?.[tower.branch];
  const key=branch?tower.branch:tower.tower;
  const marker=towerMarkers[key];
  const name=tower.tower==='bark_tower' && tower.tier===1?'Corgi Alert':spec.name;
  return {key,spec,glyph:marker.glyph,role:marker.role,label:`${name} · Tier ${tower.tier}`};
}

