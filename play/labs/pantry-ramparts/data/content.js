export const REVISION = 'g1-2026-12-09.1';
export const DEMO_BATTLE_IDS = ['flourmill', 'oven-lane', 'bakery-bridge'];
export const BATTLE_IDS = [...DEMO_BATTLE_IDS, 'cider-turn','granary','rat-king'];

export function contentRevision(id) {
  return id==='cider-turn' ? 'phase2-cider-2026-12-09.1' :
    ['granary','rat-king'].includes(id) ? 'phase2-finale-2026-12-09.1' : REVISION;
}

export const TOWERS = {
  archer: { name:'Archer Post', model:'archer_post_t1', cost:70, range:1.4, damage:12, rate:.48, tier2:{ model:'archer_post_t2',cost:90,range:1.55,damage:15 }, tier3:{model:'archer_post_t3',cost:120,range:1.68,damage:19 } },
  barracks: { name:'Barracks', model:'barracks_t1', cost:70, range:1.35, damage:7, rate:.48, soldiers:3, tier2:{ model:'barracks_t2',cost:90,range:1.45,damage:10 }, tier3:{model:'barracks_t3',cost:120,range:1.56,damage:13 } },
  mage: { name:'Mage Tower', model:'mage_tower_t1', cost:100, range:1.42, damage:23, rate:.72,
    tier2:{ model:'mage_tower_t2',cost:130,range:1.58,damage:30 }, tier3:{model:'mage_tower_t3',cost:170,range:1.69,damage:39 } },
};

export const ENEMIES = {
  rat_raider: { name:'Rat Raider', hp:20, armour:0, magicResist:0, speed:.64, damage:4, gold:10, hearts:1 },
  rat_squire: { name:'Rat Squire', hp:44, armour:.29, magicResist:0, speed:.53, damage:7, gold:15, hearts:1 },
  ant_sapper: { name:'Ant Sapper', hp:27, armour:.02, magicResist:0, speed:.82, damage:6, gold:11, hearts:1 },
  rat_king: { name:'Rat King', hp:310, armour:.44, magicResist:.26, speed:.31, damage:15, gold:32, hearts:20, boss:true },
  wasp_rider: { name:'Wasp Rider', hp:24, armour:0, magicResist:.12, speed:.79, damage:0, gold:12, hearts:1, flying:true },
};

export const HEROES = {
  corgi:{ name:'Corgi-on-the-Cob', short:'Corgi', skill:'Shield Charge', model:'corgi_shield_charge',
    hp:78, speed:1.4, damage:9, range:.44, rate:.66, cooldown:11 },
  waffle:{ name:'Belgian Waffle', short:'Waffle', skill:'Feather Volley', model:'hero_belgian-waffle',
    hp:54, speed:1.95, damage:8, range:.95, rate:.59, cooldown:12, flying:true },
};
export const POWER = { damage:34, radius:1.05, cooldown:18 };
export function towerTier(key,tier=1) {
  const data=TOWERS[key];
  return tier===3 ? {...data,...data.tier2,...data.tier3} : tier===2 ? {...data,...data.tier2} : data;
}

export function entryKit(battle,hero='corgi') {
  const towers=battle.index===0 ? ['archer'] : ['archer','barracks'];
  if (battle.index>=3) towers.push('mage');
  return {towers:towers.filter(tower=>tower!==battle.bannedTower),trebuchet:battle.index>=2,
    maxTier:battle.maxTier??(battle.index>=4?3:battle.index>=3?2:1),hero:HEROES[hero]?hero:'corgi'};
}

export const CHALLENGE_BOARD='bakery-bridge';
export const MODES=['campaign','heroic','iron','endless'];
export const MODE_LABELS={campaign:'Campaign',heroic:'Heroic',iron:'Iron',endless:'Endless'};
export const ENDLESS_MEDALS=[20,35,50];

export function modeUnlocked(save,id,mode) {
  if (mode==='campaign') return true;
  if (id!==CHALLENGE_BOARD || !save.stars['rat-king']) return false;
  if (mode==='heroic') return save.stars[id]===3;
  if (mode==='iron') return !!save.heroic;
  return mode==='endless';
}

export function modeBattle(battle,mode='campaign') {
  if (mode==='campaign') return battle;
  if (battle.id!==CHALLENGE_BOARD || !MODES.includes(mode)) throw new Error('Unavailable battle mode');
  const modeData={...battle,mode,maxTier:3};
  if (mode==='endless') return {...modeData,startGold:210};
  if (mode==='heroic') {
    return {...modeData,startGold:225,startHearts:1,waves:battle.waves.slice(0,6).map((wave,i)=>({
      delay:i===0?18:12,groups:wave.groups.map(group=>({...group,count:group.count+1,spacing:group.spacing*.84})),
    }))};
  }
  return {...modeData,startGold:250,startHearts:1,bannedTower:'barracks',waves:[{
    delay:18,groups:[
      {enemy:'rat_squire',count:13,path:'mill',useGate:true,spacing:1.12,at:0},
      {enemy:'ant_sapper',count:12,path:'mill',useGate:true,spacing:.72,at:8},
      {enemy:'wasp_rider',count:8,path:'air',spacing:.79,at:11},
    ],
  }]};
}

export function waveAt(battle,index) {
  if (battle.mode!=='endless') return battle.waves[index];
  if (!index) return {delay:15,groups:battle.waves[0].groups};
  const stride=Math.min(16,Math.floor(index/4));
  const health=Math.min(20,1+index*.024+Math.max(0,index-27)*.046);
  const group=(enemy,count,spacing,at,path='mill')=>({enemy,count,spacing,at,path,health,useGate:path!=='air'});
  const groups=[
    group('rat_squire',5+stride,Math.max(.35,1.25-index*.018),0),
    group('ant_sapper',4+stride,Math.max(.28,.95-index*.011),2.5),
  ];
  if (index>=2) groups.push(group('wasp_rider',3+Math.floor(stride*.8),.78,5,'air'));
  return {delay:Math.max(7,14-Math.floor(index/5)),groups};
}
