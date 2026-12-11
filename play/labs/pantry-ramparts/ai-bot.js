import { ENEMIES, POWER, TOWERS } from './data/content.js';
import { HZ } from './engine.js';
import { distance } from './paths.js';

function coverage(plot,path,range) {
  let score=0;
  for (let d=.15;d<path.length;d+=.15) {
    if (distance(plot,path.at(d))<=range) score+=1+d/path.length*.12;
  }
  return score;
}

function entryHero({id,index}) {
  if (id==='gullbeak-road') return 'waffle';
  if (id==='ember-market') return 'waffle';
  if (index>=12) return 'mabel';
  return id==='granary'?'waffle':'corgi';
}

export function runBot(battle,create,{seed,route,strategy='balanced',variant=0,idle=0,
  hero=entryHero(battle),mode='campaign',family='archer',stopWave=Infinity}={}) {
  const game=create(battle,seed,{mode,hero});
  const {state,kit,paths}=game;
  if (route) game.order({type:'route',route});
  const ground=paths[state.route];
  const air=Object.values(paths).find(path=>path.flying);
  const openings={mill:'p5',bridge:'p3'};
  const measures=[];
  const advanced=battle.index>=3 || mode==='endless';
  const roles=kit.towers.filter(key=>!['bark_tower','banquet'].includes(key));
  const score=(plot,key)=>{
    const range=TOWERS[key].range;
    const groundScore=coverage(plot,ground,range);
    const airScore=air?coverage(plot,air,range):0;
    return key==='archer' && air?groundScore+airScore*.75:
      key==='mage'?groundScore+airScore*.16:groundScore;
  };
  const ranks=Object.fromEntries(roles.map(key=>[key,[...battle.plots].sort((a,b)=>score(b,key)-score(a,key))]));
  const bestPlots=ranks.archer;
  function nextTower() {
    if (strategy==='specialist') {
      return kit.towers.includes('barracks') && family!=='barracks' && state.towers.length===2?'barracks':family;
    }
    if (!advanced) return state.towers.length===2 && roles.includes('barracks')?'barracks':'archer';
    const wave=game.preview();
    const strongest=wave.reduce((result,group)=>{
      const enemy=ENEMIES[group.enemy];
      result.air+=enemy.flying?group.count:0;
      result.armour+=enemy.armour>=.25?group.count:0;
      return result;
    },{air:0,armour:0});
    const order=strongest.armour>=5?['mage','archer']:['archer','mage'];
    if (roles.includes('bombard')) order.push('bombard');
    if (roles.includes('barracks')) order.push('barracks');
    order.push(strongest.armour>strongest.air?'mage':'archer','archer','mage');
    const have={};
    for (const tower of state.towers) have[tower.tower]=(have[tower.tower]??0)+1;
    for (const key of order) {
      if (!roles.includes(key)) continue;
      if (!have[key]) return key;
      have[key]--;
    }
    return 'archer';
  }
  function start() {
    if (strategy==='minimal' && state.towers.length>=2) return;
    const cap=kit.maxTier;
    const upgrade=state.towers.filter(tower=>tower.tier<cap &&
      (strategy!=='specialist'||tower.tower===family) &&
      (strategy==='best'||advanced||tower.tower==='mage'))
      .sort((a,b)=>a.tier-b.tier || Number(b.tower==='mage')-Number(a.tower==='mage'))[0];
    if (upgrade && (state.towers.length>=4 || (state.active && state.towers.length>=3))) {
      game.order({type:'upgrade',plotId:upgrade.plotId});
    }
    if (state.towers.length>=battle.plots.length) return;
    const tower=nextTower();
    if (!roles.includes(tower)) return;
    const vacant=ranks[tower].filter(plot=>!state.towers.some(item=>item.plotId===plot.id));
    const opening=!state.towers.length && strategy!=='specialist' && openings[route];
    const plot=opening?battle.plots.find(plot=>plot.id===opening):vacant[variant%Math.min(vacant.length,3)];
    if (game.order({type:'build',plotId:plot.id,tower}) && tower==='archer' && air &&
        state.towers.filter(item=>item.tower==='archer').length===1) {
      game.order({type:'priority',plotId:plot.id,priority:'fliers'});
    }
  }
  let lastWave=-1;
  const limit=(mode==='endless'?60:18)*60*HZ;
  while (state.status==='playing' && state.tick<limit && state.survived<stopWave) {
    if ((state.wave>idle || (state.wave===idle && !state.active)) && state.tick%15===0) {
      start();
      if (strategy!=='specialist' && (state.tick===0 || (lastWave!==state.wave && !state.active))) {
        const focus=state.towers.find(tower=>tower.tower==='archer') ?? bestPlots[0];
        game.order({type:'move-hero',point:ground.nearest(focus)});
        lastWave=state.wave;
      }
      const groundEnemies=state.enemies.filter(enemy=>!enemy.flying);
      if (strategy!=='specialist' && state.tick>=state.hero.charge && state.hero.hp>0) {
        if (hero==='waffle') {
          const wasps=state.enemies.filter(enemy=>enemy.flying);
          const flock=wasps.find(enemy=>wasps.filter(other=>distance(enemy,other)<=1.16).length>=3);
          if (flock) game.order({type:'charge',point:flock});
        } else if (groundEnemies.length>=3) {
          const nearby=groundEnemies.find(enemy=>distance(enemy,state.hero)<.7);
          if (nearby) game.order({type:'charge',point:ground.at(nearby.distance+.6)});
        }
      }
      if (strategy!=='specialist' && kit.trebuchet && state.tick>=state.powerReady && groundEnemies.length>=4) {
        const cluster=groundEnemies.find(enemy=>
          groundEnemies.filter(other=>distance(enemy,other)<=POWER.radius).length>=4);
        if (cluster) game.order({type:'trebuchet',point:cluster});
      }
    }
    game.step();
    for (const event of game.drainEvents()) {
      if (event.name==='keep-leak') measures.push({tick:state.tick,wave:state.wave,hearts:state.hearts});
    }
  }
  return {game,measures};
}
