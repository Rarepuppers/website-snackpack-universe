export const REVISION = 'g1-2026-12-09.1';
export const DEMO_BATTLE_IDS = ['flourmill', 'oven-lane', 'bakery-bridge'];
export const BAKERY_IDS=[...DEMO_BATTLE_IDS,'cider-turn','granary','rat-king'];
export const HONEY_IDS=['honey-quay','lamp-shore','ferry-steps','barrel-yard','market-pier','gullbeak-road'];
export const RIDGE_IDS=['pepper-terraces','drawbridge-pass','ember-market','spire-quarry','baron-outpost','baron-hold'];
export const BATTLE_IDS=[...BAKERY_IDS,...HONEY_IDS,...RIDGE_IDS];
export const CAMPAIGN=[
  {id:'bakery',name:'Bakery Hills Shire',battles:BAKERY_IDS,names:['Flourmill','Oven Lane','Bakery Bridge','Cider Turn','Granary','Rat King']},
  {id:'honey',name:'Honey Harbour',battles:HONEY_IDS,names:['Honey Quay','Lamp Shore','Ferry Steps','Barrel Yard','Market Pier','Captain Gullbeak'],paid:true},
  {id:'ridge',name:'Chilli Ridge Hold',battles:RIDGE_IDS,names:['Pepper Terraces','Drawbridge Pass','Ember Market','Spire Quarry','Baron Outpost','Stale Baron'],paid:true},
];

export function kingdomFor(id) {
  return CAMPAIGN.find(region=>region.battles.includes(id));
}

export function campaignAccess(save,id) {
  const region=kingdomFor(id);
  if (!region) return 'In development';
  if (region.paid && (!save.stars['rat-king'] || !save.previewFullGame)) return 'Full Game';
  if (region.id==='ridge' && !save.stars['gullbeak-road']) return 'Locked';
  if (save.stars[id]) return 'Restored';
  const previous=BATTLE_IDS[BATTLE_IDS.indexOf(id)-1];
  return !previous || save.stars[previous] ? 'Under siege' : 'Locked';
}

export function heroUnlocked(save,hero,id) {
  if (hero==='corgi') return true;
  if (hero==='waffle') return id==='granary'||!!save.stars.granary;
  if (hero==='bark') return save.previewFullGame && (id==='lamp-shore'||!!save.stars['lamp-shore']);
  return hero==='mabel' && save.previewFullGame && !!save.stars['gullbeak-road'] && (id==='pepper-terraces'||!!save.stars['pepper-terraces']);
}

export const FULL_GAME={regions:['Honey Harbour','Chilli Ridge Hold'],battlesPerRegion:6,usdPrice:'US$2.99'};

const rebalancedBoards=new Set([...BAKERY_IDS.slice(1),...HONEY_IDS,...RIDGE_IDS]);

export function contentRevision(id,mode) {
  if (id===RIDGE_CHALLENGE && mode==='two-spans') return 'two-spans-8';
  if (rebalancedBoards.has(id)) return 'campaign-balance-2026-12-11.1';
  return RIDGE_IDS.includes(id)?'phase3-ridge-2026-12-09.1':HONEY_IDS.includes(id)?'phase3-honey-2026-12-09.1':id==='cider-turn' ? 'phase2-cider-2026-12-09.1' :
    ['granary','rat-king'].includes(id) ? 'phase2-finale-2026-12-09.1' : REVISION;
}

export const TOWERS = {
  archer: { name:'Archer Post', model:'archer_post_t1', cost:70, range:1.4, damage:12, rate:.48, tier2:{ model:'archer_post_t2',cost:90,range:1.55,damage:15 }, tier3:{model:'archer_post_t3',cost:120,range:1.68,damage:19 } },
  barracks: { name:'Barracks', model:'barracks_t1', cost:70, range:1.35, damage:7, rate:.48, soldiers:3, tier2:{ model:'barracks_t2',cost:90,range:1.45,damage:10 }, tier3:{model:'barracks_t3',cost:120,range:1.56,damage:13 } },
  bombard:{name:'Bombard',model:'bombard_t1',cost:120,range:1.62,damage:24,rate:1.44,splash:.62,
    tier2:{model:'bombard_t2',cost:150,range:1.76,damage:33,splash:.69},
    tier3:{model:'bombard_t3',cost:195,range:1.90,damage:45,splash:.76}},
  bark_tower:{name:'Bark Tower',model:'bark_tower',cost:85,range:1.65,rate:7,
    tier2:{name:'Watchdog Woof',model:'watchdog_woof',cost:75,range:1.72}},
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

export const PHYSICAL_ARCHER={
  longbow_watch:{name:'Longbow Watch',model:'longbow_watch',cost:170,range:2.65,damage:39,rate:1.04,watchAngle:.46},
  metal_tip:{name:'Metal-Tip Bolts',model:'metal_tip',cost:170,range:1.52,damage:19,rate:.36,penetrates:true},
};

export const MAGE_BRANCHES={
  frost:{name:'Frost Obelisk',model:'frost_obelisk',cost:225,range:1.56,damage:28,rate:.78,chill:.25,chillRadius:.61},
  sunbeam:{name:'Sunbeam Spire',model:'sunbeam_spire',cost:230,range:1.82,damage:32,rate:.54,beam:true},
};
export const BOMBARD_BRANCHES={
  cannon:{name:'Siege Cannon',model:'siege_cannon',cost:155,range:2.18,damage:54,rate:1.12,activeLane:true},
  lobber:{name:'Stone Lobber',model:'stone_lobber',cost:155,range:1.80,damage:38,rate:1.85,splash:1.05,travel:.82},
};
export const BARK_BRANCHES={
  bulldog:{name:'Bulldog Boom',model:'bulldog_boom',cost:105,range:1.72,rate:9,halfAngle:.76,stagger:true},
  shepherd:{name:'Shepherd Call',model:'shepherd_call',cost:105,range:1.85,rate:7,escort:true},
};
export const ELEMENTAL_MAGE={
  frost_patch:{name:'Frost Patch',model:'frost_patch',cost:225,range:1.65,damage:18,rate:2.65,ground:true,
    strip:1.14,zoneSeconds:2.3,limit:5},
  flash_freeze:{name:'Flash Freeze',model:'flash_freeze',cost:225,range:1.66,damage:25,rate:2.25,ground:true,
    hold:.70},
  ember_brand:{name:'Ember Brand',model:'ember_brand',cost:225,range:1.77,damage:16,rate:1.35,
    burn:8,burnTicks:4},
  oven_flare:{name:'Oven Flare',model:'oven_flare',cost:225,range:1.34,damage:10,rate:1.34,ground:true,
    burn:4,burnTicks:3,halfAngle:.50,limit:4},
  storm_bolt:{name:'Storm Bolt',model:'storm_bolt',cost:225,range:2.05,damage:66,rate:1.45,
    windup:.62},
  forked_spark:{name:'Forked Spark',model:'forked_spark',cost:225,range:1.60,damage:24,rate:.88,
    hops:[.65,.39],gap:.69},
};
export const ARCANE_MAGE={
  sunbeam_focus:{name:'Sunbeam Focus',model:'sunbeam_focus',cost:225,range:1.66,damage:29,rate:.61,beam:true,
    focusCeiling:1.2,focusDelay:.75,focusRamp:2.25},
  sigil_lens:{name:'Sigil Lens',model:'sigil_lens',cost:225,range:1.64,damage:21,rate:.89,
    sigilWidth:.44,sigilLimit:4},
  marked:{name:'Marked',model:'marked',cost:190,range:1.54,damage:20,rate:.82,markSeconds:3,curseRate:5},
  quiet_bell:{name:'Quiet Bell',model:'quiet_bell',cost:190,range:1.70,damage:21,rate:.87,bell:true,curseRate:7},
};
export const ARCANE_EFFECTS={magicReduction:.20,markedBonus:.15,drumWindup:.85,drumBeat:2.4,drumRest:1.3};

export const ELEMENT_GROUPS={
  standard:{name:'Classic',keys:['frost','sunbeam']},
  cold:{name:'Cold',keys:['frost_patch','flash_freeze']},
  fire:{name:'Fire',keys:['ember_brand','oven_flare']},
  lightning:{name:'Lightning',keys:['storm_bolt','forked_spark']},
  magic:{name:'Magic',keys:['sunbeam_focus','sigil_lens']},
  curses:{name:'Curses',keys:['marked','quiet_bell']},
};
export const BRANCHES={archer:{...ARCHER_BRANCHES,...PHYSICAL_ARCHER},mage:{...MAGE_BRANCHES,...ELEMENTAL_MAGE,...ARCANE_MAGE},bombard:BOMBARD_BRANCHES,bark_tower:BARK_BRANCHES};
export function availableBranches(kit,key) {
  if (!kit[`${key}Branches`]) return null;
  if (key==='mage' && !kit.elementalMage) return MAGE_BRANCHES;
  if (key==='archer' && !kit.physicalArcher) return ARCHER_BRANCHES;
  return BRANCHES[key];
}
export const branchFromTier=key=>key==='bark_tower'?2:3;
export const BARK_CALL={halfAngle:.55,allyRange:2.30,seconds:1.5,staggerTicks:8,staggerImmunity:3};

export const ENEMIES = {
  rat_raider: { name:'Rat Raider', hp:20, armour:0, magicResist:0, speed:.64, damage:4, gold:10, hearts:1 },
  rat_squire: { name:'Rat Squire', hp:44, armour:.55, magicResist:0, speed:.53, damage:7, gold:15, hearts:1 },
  ant_sapper: { name:'Ant Sapper', hp:27, armour:.02, magicResist:0, speed:.82, damage:6, gold:11, hearts:1 },
  ant_shieldwall:{name:'Ant Shieldwall',hp:63,armour:.75,magicResist:.03,speed:.51,damage:10,gold:20,hearts:2},
  lantern_sapper:{name:'Lantern Sapper',hp:74,armour:.16,magicResist:.04,speed:.60,damage:6,gold:25,hearts:2,sapper:true},
  crumb_moth:{name:'Crumb Moth',hp:30,armour:.04,magicResist:.12,speed:.86,damage:4,gold:10,hearts:1,flying:true,lands:true},
  moth_swarm:{name:'Moth Swarm',hp:15,armour:.02,magicResist:.70,speed:1.03,damage:0,gold:8,hearts:1,flying:true},
  captain_gullbeak:{name:'Captain Gullbeak',hp:369,armour:.16,magicResist:.26,speed:.33,damage:0,gold:35,hearts:20,boss:true,flying:true},
  mouldy_bread_brute:{name:'Mouldy Bread Brute',hp:112,armour:.59,magicResist:.04,speed:.40,damage:13,gold:25,hearts:2},
  burnt_toast_knight:{name:'Burnt Toast Knight',hp:91,armour:.17,magicResist:.59,speed:.55,damage:12,gold:23,hearts:2},
  crow_drummer:{name:'Crow Drummer',hp:43,armour:.12,magicResist:.16,speed:.61,damage:5,gold:16,hearts:1,haste:.18},
  stale_baron:{name:'Stale Baron',hp:510,armour:.36,magicResist:.34,speed:.29,damage:19,gold:42,hearts:20,boss:true},
  rat_king: { name:'Rat King', hp:310, armour:.44, magicResist:.26, speed:.31, damage:15, gold:32, hearts:20, boss:true },
  wasp_rider: { name:'Wasp Rider', hp:24, armour:0, magicResist:.70, speed:.79, damage:0, gold:12, hearts:1, flying:true },
};

export const HEROES = {
  corgi:{ name:'Corgi-on-the-Cob', short:'Corgi', skill:'Shield Charge', model:'corgi_shield_charge',
    hp:78, speed:1.4, damage:9, range:.44, rate:.66, cooldown:11 },
  bark:{name:'Bark-B-Q',short:'Bark-B-Q',skill:'Grill Bomb',model:'bark_b_q',
    hp:82,speed:1.32,damage:11,range:.50,rate:.69,cooldown:13,bomb:true},
  mabel:{name:'Mabel Crumb',short:'Mabel',skill:'Feast',model:'mabel_crumb',
    hp:62,speed:1.46,damage:7,range:.79,rate:.71,cooldown:17,support:true },
  waffle:{ name:'Belgian Waffle', short:'Waffle', skill:'Feather Volley', model:'hero_belgian-waffle',
    hp:54, speed:1.95, damage:8, range:.95, rate:.59, cooldown:12, flying:true },
};
export const POWER = { damage:34, radius:1.05, cooldown:18 };
export function towerTier(key,tier=1,branch=null) {
  const data=TOWERS[key];
  const evolution=tier===branchFromTier(key)+1?BRANCHES[key]?.[branch]:null;
  if (evolution) return {...data,...evolution};
  return tier===3 ? {...data,...data.tier2,...data.tier3} : tier===2 ? {...data,...data.tier2} : data;
}

export function entryKit(battle,hero='corgi') {
  const towers=battle.index===0 ? ['archer'] : ['archer','barracks'];
  if (battle.index>=3) towers.push('mage');
  if (battle.index>=9) towers.push('bombard');
  if (battle.index>=10) towers.push('banquet');
  if (battle.mode==='two-spans') towers.push('bark_tower');
  return {towers:towers.filter(tower=>tower!==battle.bannedTower),trebuchet:battle.index>=2,
    vanguard:battle.index>=8,archerBranches:battle.index>=6,physicalArcher:battle.mode==='two-spans',mageBranches:battle.index>=15||battle.mode==='two-spans',elementalMage:battle.mode==='two-spans',
    bombardBranches:battle.mode==='two-spans',bark_towerBranches:battle.mode==='two-spans',maxTier:battle.maxTier??(battle.index>=4?3:battle.index>=3?2:1),hero:HEROES[hero]?hero:'corgi'};
}

export const CHALLENGE_BOARD='bakery-bridge';
export const HONEY_CHALLENGE='ferry-steps';
export const RIDGE_CHALLENGE='drawbridge-pass';
export const CHALLENGE_BOARDS=[CHALLENGE_BOARD,HONEY_CHALLENGE,RIDGE_CHALLENGE];
export function challengeRecord(save,id,mode) {
  const region=kingdomFor(id)?.id;
  const names={honey:{heroic:'honeyHeroic',iron:'honeyIron'},ridge:{heroic:'ridgeHeroic',iron:'ridgeIron'}};
  return save[names[region]?.[mode]??mode];
}
export const MODES=['campaign','heroic','iron','endless','two-spans'];
export const MODE_LABELS={campaign:'Campaign',heroic:'Heroic',iron:'Iron',endless:'Endless','two-spans':'Two Spans'};
export const ENDLESS_MEDALS=[20,35,50];
export const TWO_SPANS_HERO='mabel';
export const TWO_SPANS_HEARTS=10;
export const TWO_SPANS_GOAL=8;

const ridgeGroup=(enemy,count,spacing,at)=>({enemy,count,path:'ridge',useGate:true,spacing,at});
export const MOTH_LANDING={
  route:'ridge',warnAt:1.72,landAt:2.48,airHeight:.54,groundSpeed:.46,groundSeconds:2.4,liftSeconds:.38,
};

export const SAPPER_MARK={searchAt:1.55,range:1.14,warningSeconds:2.2,jamSeconds:3};

const crumbMoths=(count,at)=>({enemy:'crumb_moth',count,path:MOTH_LANDING.route,spacing:1.25,at});
const twoSpansWaves=[
  {delay:19,groups:[ridgeGroup('ant_sapper',8,1.12,0),ridgeGroup('mouldy_bread_brute',4,1.4,7)]},
  {delay:15,groups:[ridgeGroup('burnt_toast_knight',6,1.4,0),crumbMoths(3,8),{enemy:'moth_swarm',count:2,path:'air',spacing:1.1,at:9}]},
  {delay:15,groups:[{enemy:'crow_drummer',count:2,path:'ridge',spacing:2.3,at:0},ridgeGroup('lantern_sapper',1,1,2),ridgeGroup('mouldy_bread_brute',6,1.01,3)]},
  {delay:15,groups:[ridgeGroup('burnt_toast_knight',8,1.1,0),ridgeGroup('ant_sapper',8,.92,8),crumbMoths(4,12),{enemy:'moth_swarm',count:2,path:'air',spacing:1,at:14}]},
];

export function modeUnlocked(save,id,mode) {
  if (mode==='campaign') return true;
  if (mode==='two-spans') return id===RIDGE_CHALLENGE && save.previewFullGame &&
    !!save.stars['baron-hold'] && !!save.stars[RIDGE_CHALLENGE];
  if (id===RIDGE_CHALLENGE && save.previewFullGame && save.stars['baron-hold']) {
    return mode==='heroic'?save.stars[id]===3:mode==='iron'&&!!challengeRecord(save,id,'heroic');
  }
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
  if (mode==='two-spans') {
    if (battle.id!==RIDGE_CHALLENGE) throw new Error('Two Spans is exclusive to Drawbridge Pass');
    return {...battle,mode,startGold:280,startHearts:TWO_SPANS_HEARTS,maxTier:3,waves:twoSpansWaves};
  }
  if (!CHALLENGE_BOARDS.includes(battle.id) || !MODES.includes(mode) ||
      (mode==='endless' && battle.id!==CHALLENGE_BOARD)) throw new Error('Unavailable battle mode');
  const modeData={...battle,mode,maxTier:3};
  if (mode==='endless') return {...modeData,startGold:210};
  if (mode==='heroic') {
    return {...modeData,startGold:225,startHearts:1,waves:battle.waves.slice(0,6).map((wave,i)=>({
      delay:i===0?18:12,groups:wave.groups.map(group=>({...group,count:group.count+1,spacing:group.spacing*.84})),
    }))};
  }
  if (battle.id===RIDGE_CHALLENGE) {
    return {...modeData,startGold:330,startHearts:1,bannedTower:'barracks',waves:[{
      delay:20,groups:[
        {enemy:'mouldy_bread_brute',count:7,path:'ridge',useGate:true,spacing:1.44,at:0},
        {enemy:'burnt_toast_knight',count:8,path:'ridge',useGate:true,spacing:1.24,at:10},
        {enemy:'crow_drummer',count:2,path:'ridge',useGate:true,spacing:2.1,at:12},
      ],
    }]};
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
  const stride=Math.min(8,Math.floor(index/5));
  const health=Math.min(20,1+index*.003);
  const group=(enemy,count,spacing,at,path='mill')=>({enemy,count,spacing,at,path,health,useGate:path!=='air'});
  const groups=[
    group('rat_squire',5+stride,Math.max(.35,1.25-index*.018),0),
    group('ant_sapper',4+stride,Math.max(.28,.95-index*.011),2.5),
  ];
  if (index>=2) groups.push(group('wasp_rider',3+Math.floor(stride*.8),.78,5,'air'));
  return {delay:Math.max(7,14-Math.floor(index/5)),groups};
}
