import { BATTLE_IDS, ENEMIES, HEROES, MODES, contentRevision } from './data/content.js';

const KEY='pantryramparts_save_v1';
const fresh=()=>({stars:{},heroic:false,iron:false,endless:0,seen:[],hero:'corgi',settings:{Music:true,Effects:true,Haptics:true,'Big text':false,'High graphics':true,'Patterned routes':true},battle:null});
export function readSave(storage) {
  const result=fresh();
  try {
    const saved=JSON.parse((storage??globalThis.localStorage).getItem(KEY));
    for (const id of BATTLE_IDS) {
      const stars=saved?.stars?.[id];
      if (Number.isInteger(stars) && stars>0 && stars<=3) result.stars[id]=stars;
    }
    result.heroic=saved?.heroic===true;
    result.iron=saved?.iron===true;
    if (Number.isSafeInteger(saved?.endless) && saved.endless>=0) result.endless=saved.endless;
    if (Array.isArray(saved?.seen)) result.seen=[...new Set(saved.seen.filter(key=>Object.hasOwn(ENEMIES,key)))];
    if (Object.hasOwn(HEROES,saved?.hero) && (saved.hero!=='waffle' || result.stars.granary)) result.hero=saved.hero;
    for (const key of Object.keys(result.settings)) {
      if (typeof saved?.settings?.[key]==='boolean') result.settings[key]=saved.settings[key];
    }
    if (saved?.battle && BATTLE_IDS.includes(saved.battle.id)) result.battle=saved.battle;
  } catch {
    // The game can still run when storage is unavailable.
  }
  return result;
}

export function writeSave(save, storage) {
  try {
    (storage??globalThis.localStorage).setItem(KEY,JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function compatible(checkpoint) {
  return BATTLE_IDS.includes(checkpoint?.id) && checkpoint.revision===contentRevision(checkpoint.id) &&
    MODES.includes(checkpoint.mode??'campaign') && Object.hasOwn(HEROES,checkpoint.hero??'corgi') &&
    (checkpoint.mode===undefined || checkpoint.mode==='campaign' || checkpoint.id==='bakery-bridge') &&
    Number.isSafeInteger(checkpoint.seed) && Number.isSafeInteger(checkpoint.tick) &&
    checkpoint.tick>=0 && checkpoint.tick<=(checkpoint.mode==='endless'?432000:108000) && Array.isArray(checkpoint.commands) &&
    checkpoint.commands.every((cmd,i,commands)=>cmd && Number.isInteger(cmd.tick) &&
      cmd.tick>=0 && cmd.tick<=checkpoint.tick && (i===0 || cmd.tick>=commands[i-1].tick));
}
