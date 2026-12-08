import { POWER, TOWERS } from './data/content.js';
import { HZ } from './engine.js';
import { distance } from './paths.js';

function coverage(plot,path,range) {
  let score=0;
  for (let d=.15;d<path.length;d+=.15) {
    if (distance(plot,path.at(d))<=range) score+=1+d/path.length*.12;
  }
  return score;
}

export function runBot(battle,create,{seed,route,strategy='balanced',variant=0,idle=0,
  hero=battle.id==='granary'?'waffle':'corgi',mode='campaign',family='archer',stopWave=Infinity}={}) {
  const game=create(battle,seed,{mode,hero});
  const {state,kit,paths}=game;
  if (route) game.order({type:'route',route});
  const ground=paths[state.route];
  const openings={mill:'p5',bridge:'p3'};
  const bestPlots=[...battle.plots].sort((a,b)=>
    coverage(b,ground,TOWERS.archer.range)-coverage(a,ground,TOWERS.archer.range));
  const measures=[];
  const start=()=>{
    if (kit.towers.includes('mage') && strategy!=='specialist' && !state.towers.length) {
      game.order({type:'build',plotId:bestPlots[0].id,tower:'mage'});
    }
    const upgrade=state.towers.find(tower=>tower.tier<kit.maxTier&&(strategy==='best'||tower.tower==='mage'));
    if (upgrade && state.towers.length>=3) game.order({type:'upgrade',plotId:upgrade.plotId});
    if (openings[route] && !state.towers.length && strategy!=='specialist') {
      game.order({type:'build',plotId:openings[route],tower:'archer'});
    }
    const vacant=bestPlots.filter(plot=>!state.towers.some(tower=>tower.plotId===plot.id));
    if (!vacant.length || (strategy==='minimal' && state.towers.length>=2)) return;
    const plot=vacant[variant%Math.min(vacant.length,3)];
    const wantBarracks=kit.towers.includes('barracks') &&
      state.towers.length===2 && !state.towers.some(tower=>tower.tower==='barracks') &&
      coverage(plot,ground,TOWERS.barracks.range)>0;
    const tower=wantBarracks?'barracks':strategy==='specialist'?family:'archer';
    game.order({type:'build',plotId:plot.id,tower});
  };
  let lastWave=-1;
  const limit=(mode==='endless'?60:18)*60*HZ;
  while (state.status==='playing' && state.tick<limit && state.survived<stopWave) {
    if ((state.wave>idle || (state.wave===idle && !state.active)) && state.tick%15===0) {
      start();
      if (state.tick===0 || (lastWave!==state.wave && !state.active)) {
        const focus=state.towers.find(tower=>tower.tower==='archer') ?? bestPlots[0];
        game.order({type:'move-hero',point:ground.nearest(focus)});
        lastWave=state.wave;
      }
      const groundEnemies=state.enemies.filter(enemy=>!enemy.flying);
      if (state.tick>=state.hero.charge && state.hero.hp>0) {
        if (hero==='waffle') {
          const wasps=state.enemies.filter(enemy=>enemy.flying);
          const flock=wasps.find(enemy=>wasps.filter(other=>distance(enemy,other)<=1.16).length>=3);
          if (flock) game.order({type:'charge',point:flock});
        } else if (groundEnemies.length>=3) {
          const nearby=groundEnemies.find(enemy=>distance(enemy,state.hero)<.7);
          if (nearby) game.order({type:'charge',point:ground.at(nearby.distance+.6)});
        }
      }
      if (kit.trebuchet && state.tick>=state.powerReady && groundEnemies.length>=4) {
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
