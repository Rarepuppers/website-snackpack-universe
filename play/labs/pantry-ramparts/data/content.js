export const REVISION = 'g1-2026-12-09.1';
export const DEMO_BATTLE_IDS = ['flourmill', 'oven-lane', 'bakery-bridge'];
export const BAKERY_IDS=[...DEMO_BATTLE_IDS,'cider-turn','granary','rat-king'];
export const HONEY_IDS=['honey-quay','lamp-shore','ferry-steps','barrel-yard','market-pier','gullbeak-road'];
export const BATTLE_IDS=[...BAKERY_IDS,...HONEY_IDS];
export const CAMPAIGN=[
  {id:'bakery',name:'Bakery Hills Shire',battles:BAKERY_IDS,names:['Flourmill','Oven Lane','Bakery Bridge','Cider Turn','Granary','Rat King']},
  {id:'honey',name:'Honey Harbour',battles:HONEY_IDS,names:['Honey Quay','Lamp Shore','Ferry Steps','Barrel Yard','Market Pier','Captain Gullbeak'],paid:true},
  {id:'ridge',name:'Chilli Ridge Hold',battles:[],names:[],paid:true},
];

export function kingdomFor(id) {
  return CAMPAIGN.find(region=>region.battles.includes(id));
}

export function campaignAccess(save,id) {
  const region=kingdomFor(id);
  if (!region) return 'In development';
  if (region.paid && (!save.stars['rat-king'] || !save.previewFullGame)) return 'Full Game';
  if (save.stars[id]) return 'Restored';
  const previous=BATTLE_IDS[BATTLE_IDS.indexOf(id)-1];
  return !previous || save.stars[previous] ? 'Under siege' : 'Locked';
}

export function heroUnlocked(save,hero,id) {
  if (hero==='corgi') return true;
  if (hero==='waffle') return id==='granary'||!!save.stars.granary;
  return hero==='bark' && save.previewFullGame && (id==='lamp-shore'||!!save.stars['lamp-shore']);
}

export const FULL_GAME={regions:['Honey Harbour','Chilli Ridge Hold'],battlesPerRegion:6,usdPrice:'US$2.99'};

export function contentRevision(id) {
  return HONEY_IDS.includes(id)?'phase3-honey-2026-12-09.1':id==='cider-turn' ? 'phase2-cider-2026-12-09.1' :
    ['granary','rat-king'].includes(id) ? 'phase2-finale-2026-12-09.1' : REVISION;
}

export const TOWERS = {
  archer: { name:'Archer Post', model:'archer_post_t1', cost:70, range:1.4, damage:12, rate:.48, tier2:{ model:'archer_post_t2',cost:90,range:1.55,damage:15 }, tier3:{model:'archer_post_t3',cost:120,range:1.68,damage:19 } },
  barracks: { name:'Barracks', model:'barracks_t1', cost:70, range:1.35, damage:7, rate:.48, soldiers:3, tier2:{ model:'barracks_t2',cost:90,range:1.45,damage:10 }, tier3:{model:'barracks_t3',cost:120,range:1.56,damage:13 } },
  bombard:{name:'Bombard',model:'bombard_t1',cost:120,range:1.62,damage:24,rate:1.44,splash:.62,
    tier2:{model:'bombard_t2',cost:150,range:1.76,damage:33,splash:.69},
    tier3:{model:'bombard_t3',cost:195,range:1.90,damage:45,splash:.76}},
  banquet:{name:'Banquet Hall',model:'banquet_t1',cost:90,range:1.12,aura:.10,
    tier2:{model:'banquet_t2',cost:115,range:1.22,aura:.15},
    tier3:{model:'banquet_t3',cost:150,range:1.31,aura:.20}},
  mage: { name:'Mage Tower', model:'mage_tower_t1', cost:100, range:1.42, damage:23, rate:.72,
    tier2:{ model:'mage_tower_t2',cost:130,range:1.58,damage:30 }, tier3:{model:'mage_tower_t3',cost:170,range:1.69,damage:39 } },
};

export const ARCHER_BRANCHES={
  repeater:{name:'Repeater Crossbow',model:'repeater_crossbow',cost:170,range:1.52,damage:16,rate:.32,exposure:true},
  longbow:{name:'Longbow Spire',model:'longbow_spire',cost:165,range:2.24,damage:38,rate:1.04},
};

export const ENEMIES = {
  rat_raider: { name:'Rat Raider', hp:20, armour:0, magicResist:0, speed:.64, damage:4, gold:10, hearts:1 },
  rat_squire: { name:'Rat Squire', hp:44, armour:.29, magicResist:0, speed:.53, damage:7, gold:15, hearts:1 },
  ant_sapper: { name:'Ant Sapper', hp:27, armour:.02, magicResist:0, speed:.82, damage:6, gold:11, hearts:1 },
  ant_shieldwall:{name:'Ant Shieldwall',hp:63,armour:.52,magicResist:.03,speed:.51,damage:10,gold:20,hearts:2},
  moth_swarm:{name:'Moth Swarm',hp:15,armour:.02,magicResist:.18,speed:1.03,damage:0,gold:8,hearts:1,flying:true},
  captain_gullbeak:{name:'Captain Gullbeak',hp:369,armour:.16,magicResist:.26,speed:.33,damage:0,gold:35,hearts:20,boss:true,flying:true},
  rat_king: { name:'Rat King', hp:310, armour:.44, magicResist:.26, speed:.31, damage:15, gold:32, hearts:20, boss:true },
  wasp_rider: { name:'Wasp Rider', hp:24, armour:0, magicResist:.12, speed:.79, damage:0, gold:12, hearts:1, flying:true },
};

export const HEROES = {
  corgi:{ name:'Corgi-on-the-Cob', short:'Corgi', skill:'Shield Charge', model:'corgi_shield_charge',
    hp:78, speed:1.4, damage:9, range:.44, rate:.66, cooldown:11 },
  bark:{name:'Bark-B-Q',short:'Bark-B-Q',skill:'Grill Bomb',model:'bark_b_q',
    hp:82,speed:1.32,damage:11,range:.50,rate:.69,cooldown:13,bomb:true},
  waffle:{ name:'Belgian Waffle', short:'Waffle', skill:'Feather Volley', model:'hero_belgian-waffle',
    hp:54, speed:1.95, damage:8, range:.95, rate:.59, cooldown:12, flying:true },
};
export const POWER = { damage:34, radius:1.05, cooldown:18 };
export function towerTier(key,tier=1,branch=null) {
  const data=TOWERS[key];
  if (key==='archer' && tier===4 && ARCHER_BRANCHES[branch]) return {...data,...ARCHER_BRANCHES[branch]};
  return tier===3 ? {...data,...data.tier2,...data.tier3} : tier===2 ? {...data,...data.tier2} : data;
}

export function entryKit(battle,hero='corgi') {
  const towers=battle.index===0 ? ['archer'] : ['archer','barracks'];
  if (battle.index>=3) towers.push('mage');
  if (battle.index>=9) towers.push('bombard');
  if (battle.index>=10) towers.push('banquet');
  return {towers:towers.filter(tower=>tower!==battle.bannedTower),trebuchet:battle.index>=2,
    vanguard:battle.index>=8,archerBranches:battle.index>=6,
    maxTier:battle.maxTier??(battle.index>=4?3:battle.index>=3?2:1),hero:HEROES[hero]?hero:'corgi'};
}

export const CHALLENGE_BOARD='bakery-bridge';
export const HONEY_CHALLENGE='ferry-steps';
export const MODES=['campaign','heroic','iron','endless'];
export const MODE_LABELS={campaign:'Campaign',heroic:'Heroic',iron:'Iron',endless:'Endless'};
export const ENDLESS_MEDALS=[20,35,50];

export function modeUnlocked(save,id,mode) {
  if (mode==='campaign') return true;
  if (id===HONEY_CHALLENGE && save.previewFullGame && save.stars['gullbeak-road']) {
    return mode==='heroic'?save.stars[id]===3:mode==='iron'&&!!save.honeyHeroic;
  }
  if (id!==CHALLENGE_BOARD || !save.stars['rat-king']) return false;
  if (mode==='heroic') return save.stars[id]===3;
  if (mode==='iron') return !!save.heroic;
  return mode==='endless';
}

export function modeBattle(battle,mode='campaign') {
  if (mode==='campaign') return battle;
  if (![CHALLENGE_BOARD,HONEY_CHALLENGE].includes(battle.id) || !MODES.includes(mode) ||
      (mode==='endless' && battle.id!==CHALLENGE_BOARD)) throw new Error('Unavailable battle mode');
  const modeData={...battle,mode,maxTier:3};
  if (mode==='endless') return {...modeData,startGold:210};
  if (mode==='heroic') {
    return {...modeData,startGold:225,startHearts:1,waves:battle.waves.slice(0,6).map((wave,i)=>({
      delay:i===0?18:12,groups:wave.groups.map(group=>({...group,count:group.count+1,spacing:group.spacing*.84})),
    }))};
  }
  if (battle.id===HONEY_CHALLENGE) {
    return {...modeData,startGold:275,startHearts:1,bannedTower:'barracks',waves:[{
      delay:20,groups:[
        {enemy:'ant_shieldwall',count:13,path:'ground',spacing:1,at:0},
        {enemy:'moth_swarm',count:14,path:'air',spacing:.62,at:7},
      ],
    }]};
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
