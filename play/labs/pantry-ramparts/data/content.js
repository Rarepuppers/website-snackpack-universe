export const REVISION = 'g1-2026-12-09.1';
export const BATTLE_IDS = ['flourmill', 'oven-lane', 'bakery-bridge'];

export const TOWERS = {
  archer: { name:'Archer Post', model:'archer_post_t1', cost:70, range:1.4, damage:12, rate:.48 },
  barracks: { name:'Barracks', model:'barracks_t1', cost:70, range:1.35, damage:7, rate:.48, soldiers:3 },
};

export const ENEMIES = {
  rat_raider: { name:'Rat Raider', hp:20, armour:0, magicResist:0, speed:.64, damage:4, gold:10, hearts:1 },
  rat_squire: { name:'Rat Squire', hp:44, armour:.29, magicResist:0, speed:.53, damage:7, gold:15, hearts:1 },
  ant_sapper: { name:'Ant Sapper', hp:27, armour:.02, magicResist:0, speed:.82, damage:6, gold:11, hearts:1 },
  wasp_rider: { name:'Wasp Rider', hp:24, armour:0, magicResist:.12, speed:.79, damage:0, gold:12, hearts:1, flying:true },
};

export const HERO = { hp:78, speed:1.4, damage:9, range:.44, rate:.66, cooldown:11 };
export const POWER = { damage:34, radius:1.05, cooldown:18 };
export const STATUSES = { 'flourmill':'Restored · Archer Post', 'oven-lane':'Restored · Barracks', 'bakery-bridge':'Gate reopened · Demo complete' };

export function entryKit(battle) {
  return { towers: battle.index===0 ? ['archer'] : ['archer','barracks'], trebuchet:battle.index===2, hero:'corgi' };
}
