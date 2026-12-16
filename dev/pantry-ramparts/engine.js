import { ARCANE_EFFECTS, availableBranches, BARK_CALL, branchFromTier, ELEMENTAL_MAGE, ENEMIES, HEROES, MOTH_LANDING, POWER, SAPPER_MARK, TOWERS, TWO_SPANS_HERO, contentRevision, entryKit, modeBattle, towerTier, waveAt } from './data/content.js';
import { distance, groundWalk, makePath, routeFor } from './paths.js';
import { PRIORITIES, targetAt } from './targeting.js';

export const HZ = 30;
const ticks = seconds => Math.round(seconds * HZ);
const inRange = (a,b,r) => distance(a,b)<=r;
const finitePoint = point => Number.isFinite(point?.x) && Number.isFinite(point?.z);
const alive = enemy => enemy.hp>0 && !enemy.escaped;

const rangedTower = tower => !['barracks','banquet','bark_tower'].includes(tower.tower);
const canFollowBark = tower => ['archer','mage'].includes(tower.tower) && tower.priority==='first' &&
  !towerTier(tower.tower,tower.tier,tower.branch).beam;

export function barkAngle(origin, point) {
  return Math.atan2(point.z-origin.z,point.x-origin.x);
}

function inArc(origin,target,facing,range,halfAngle) {
  return inRange(origin,target,range) && Math.cos(barkAngle(origin,target)-facing)>=Math.cos(halfAngle);
}

export function sigilCorners(tower,spec) {
  const x=Math.cos(tower.facing), z=Math.sin(tower.facing), half=spec.sigilWidth/2;
  return [[.12,-half],[spec.range,-half],[spec.range,half],[.12,half]].map(([forward,side])=>({
    x:tower.x+x*forward-z*side,z:tower.z+z*forward+x*side,
  }));
}

function inSigil(tower,target,spec) {
  const dx=target.x-tower.x, dz=target.z-tower.z;
  const x=Math.cos(tower.facing), z=Math.sin(tower.facing);
  const depth=dx*x+dz*z;
  return !target.flying && depth>=.12 && depth<=spec.range && Math.abs(dz*x-dx*z)<=spec.sigilWidth/2;
}

function inGroundCone(origin,target,facing,range,halfAngle) {
  return !target.flying && inArc(origin,target,facing,range,halfAngle);
}

function insideBark(source,target,spec) {
  return inGroundCone(source,target,source.facing,spec.range,spec.halfAngle??BARK_CALL.halfAngle);
}

export function firingAura(towers,tower,feast=null) {
  if (!rangedTower(tower)) return 0;
  let aura=feast&&inRange(feast,tower,feast.range)?feast.aura:0;
  for (const support of towers) {
    if (support.tower!=='banquet') continue;
    const buff=towerTier(support.tower,support.tier);
    if (inRange(support,tower,buff.range)) aura=Math.max(aura,buff.aura);
  }
  return aura;
}

function moveToward(position,target,step) {
  const gap = distance(position,target);
  const t = gap ? Math.min(1,step/gap) : 1;
  position.angle=Math.atan2(target.x-position.x,target.z-position.z);
  position.x+=(target.x-position.x)*t;
  position.z+=(target.z-position.z)*t;
  position.y+=(target.y-position.y)*t;
  return gap<=step;
}

export function createBattle(definition, seed, {mode='campaign',hero='corgi'}={}) {
  const battle=modeBattle(definition,mode);
  if (mode==='two-spans') hero=TWO_SPANS_HERO;
  const heroSpec=HEROES[hero]??HEROES.corgi;
  const paths=Object.fromEntries(battle.paths.map(path=>[path.id,makePath(path)]));
  const plots=new Map(battle.plots.map(plot=>[plot.id,plot]));
  const kit=entryKit(battle,hero);
  const initialRoute=battle.routingGate?.initial ?? battle.paths[0].id;
  const initialHero={...battle.heroSpawn,y:heroSpec.flying?.54:.04,angle:0,hp:heroSpec.hp,attack:0,charge:0,xp:0,level:1,respawn:0};
  const state={
    tick:0, wave:0, nextAt:ticks(waveAt(battle,0).delay), route:initialRoute, waveRoute:null, active:false,
    gold:battle.startGold, hearts:battle.startHearts??20, survived:0, towers:[], enemies:[], projectiles:[], queued:[], hero:{...initialHero},
    powerReady:0, vanguardReady:0, vanguard:null, feast:null, status:'playing', stars:0, log:[], spawns:[], waves:[], events:[],
    peakEnemies:0, peakProjectiles:0, kills:0, leaked:0,
    ...(kit.elementalMage?{frostStrips:[],elementCues:[]}:{}),
  };
  let serial=0;
  let randomSeed=seed>>>0;

  function random() {
    randomSeed=(randomSeed+0x6D2B79F5)>>>0;
    let value=Math.imul(randomSeed ^ randomSeed>>>15, randomSeed | 1);
    value^=value+Math.imul(value ^ value>>>7,value | 61);
    return ((value ^ value>>>14)>>>0)/4294967296;
  }

  function event(name, position) {
    state.events.push({name,x:position?.x,z:position?.z,tick:state.tick});
  }

  function preview() {
    const next=waveAt(battle,state.wave);
    return next?.groups.map(group=>({...group,route:routeFor(group,state.route)})) ?? [];
  }

  function canSwitch() {
    return state.status==='playing' && !!battle.routingGate && !state.active && !!waveAt(battle,state.wave);
  }

  function begin(early) {
    if (early) state.gold+=Math.max(0,Math.floor((state.nextAt-state.tick)/HZ));
    state.waveRoute=state.route;
    state.queued=preview().flatMap(group=>Array.from({length:group.count},(_,i)=>({
      enemy:group.enemy,route:group.route,health:group.health,at:state.tick+ticks(group.at+i*group.spacing),
    }))).sort((a,b)=>a.at-b.at);
    state.wave++;
    state.waves.push({wave:state.wave,tick:state.tick,route:state.waveRoute});
    state.active=true;
    event('wave-call');
  }

  function nearestGround(position) {
    return Object.values(paths).filter(path=>!path.flying)
      .map(path=>path.nearest(position)).reduce((best,next)=>next.gap<best.gap?next:best);
  }

  function defaultRally(plot, route) {
    const path=paths[route];
    const near=path.nearest(plot);
    return {x:near.x,z:near.z,y:near.y};
  }

  function hit(enemy, damage, kind='physical', hero=false) {
    if (!alive(enemy)) return;
    const stats=ENEMIES[enemy.type];
    const armour=Math.max(0,stats.armour-((enemy.exposedUntil??0)>state.tick ? .15 : 0));
    const hex=enemy.hex?.until>state.tick?enemy.hex.kind:null;
    const magicResist=kind==='magic' && hex==='sigil'?Math.max(0,stats.magicResist-ARCANE_EFFECTS.magicReduction):stats.magicResist;
    const resistance=kind==='true'?0:(kind==='magic'||kind==='sigil')?magicResist:kind==='piercing'?armour*.45:armour;
    const bonus=hex==='marked' && kind!=='true'?ARCANE_EFFECTS.markedBonus:0;
    enemy.hp-=damage*(1-resistance)*(1+bonus);
    if (stats.boss && !enemy.rallied && enemy.hp>0 && enemy.hp<=enemy.maxHP/2) {
      enemy.rallied=true;
      enemy.rallyTick=state.tick;
      for (const gap of [.26,.56,.86]) {
        const path=paths[enemy.route], progress=Math.max(0,enemy.distance-gap);
        const escort=enemy.flying?'moth_swarm':enemy.type==='stale_baron'?'burnt_toast_knight':'rat_raider';
        const ally=ENEMIES[escort];
        state.enemies.push({...path.at(progress),id:++serial,type:escort,route:enemy.route,
          hp:ally.hp,maxHP:ally.hp,flying:!!ally.flying,distance:progress,routeLength:path.length,offset:0,attack:0,stunned:0});
        state.spawns.push({wave:state.wave,tick:state.tick,type:escort,route:enemy.route});
      }
      event('boss-rally',enemy);
    }
    if (enemy.hp<=0) {
      state.gold+=ENEMIES[enemy.type].gold;
      state.kills++;
      if (hero || inRange(state.hero,enemy,1.45)) {
        state.hero.xp++;
        state.hero.level=Math.min(5,1+Math.floor(state.hero.xp/4));
      }
      event('crumb-poof',enemy);
    }
  }

  function order(input) {
    if (!input || state.status!=='playing') return false;
    const {type,plotId,tower,route,point,priority,branch}=input;
    const plot=plots.get(plotId);
    const placed=state.towers.find(item=>item.plotId===plotId);
    switch (type) {
      case 'build': {
        if (!plot || placed || !kit.towers.includes(tower) || TOWERS[tower].cost>state.gold) return false;
        const spec=TOWERS[tower];
        const rally=spec.soldiers ? defaultRally(plot,state.route) : null;
        const soldiers=rally ? Array.from({length:spec.soldiers},(_,i)=>({
          id:++serial,x:rally.x+(i-1)*.10,z:rally.z,y:rally.y,hp:40,attack:0,respawn:0,block:null,
        })) : [];
        const facing=tower==='bark_tower'?barkAngle(plot,paths[state.route].nearest(plot)):null;
        state.towers.push({...plot,plotId,tower,tier:1,investment:spec.cost,built:state.tick,attack:0,priority:'first',rally,soldiers,
          ...(facing===null?{}:{facing,barkPriority:'first'})});
        state.gold-=spec.cost;
        event('tower-place',plot);
        break;
      }
      case 'upgrade': {
        if (!placed || placed.tier>=kit.maxTier) return false;
        const nextTier=placed.tier+1;
        const next=towerTier(placed.tower,nextTier);
        if (!TOWERS[placed.tower][`tier${nextTier}`] || state.gold<next.cost) return false;
        state.gold-=next.cost;
        placed.tier=nextTier;
        placed.investment+=next.cost;
        event('tower-place',placed);
        break;
      }
      case 'specialise': {
        const options=placed && availableBranches(kit,placed.tower);
        const spec=options&&Object.hasOwn(options,branch)?options[branch]:null;
        if (!spec || placed.tier!==branchFromTier(placed.tower) || state.gold<spec.cost) return false;
        placed.tier++;
        delete placed.barkCall;
        delete placed.barkPulse;
        placed.branch=branch;
        if (spec.watchAngle || spec.sigilWidth) placed.facing=barkAngle(placed,paths[state.route].nearest(placed));
        placed.investment+=spec.cost;
        state.gold-=spec.cost;
        event('tower-place',placed);
        break;
      }
      case 'sell':
        if (!placed) return false;
        state.towers=state.towers.filter(item=>item!==placed);
        for (const enemy of state.enemies) {
          if (enemy.sapperMark?.plotId===plotId) delete enemy.sapperMark;
        }
        state.gold+=Math.floor(placed.investment*(state.tick-placed.built<ticks(3)?1:.7));
        break;
      case 'priority':
        if (!placed || !rangedTower(placed) || towerTier(placed.tower,placed.tier,placed.branch).beam || !PRIORITIES.includes(priority)) return false;
        placed.priority=priority;
        break;
      case 'bark-aim':
        if (placed?.tower!=='bark_tower' || !finitePoint(point) || distance(placed,point)<.05) return false;
        placed.facing=barkAngle(placed,point);
        delete placed.barkCall;
        delete placed.barkPulse;
        break;
      case 'watch-aim':
      case 'sigil-aim':
        if (placed?.branch!==(type==='watch-aim'?'longbow_watch':'sigil_lens') ||
            !finitePoint(point) || distance(placed,point)<.05) return false;
        placed.facing=barkAngle(placed,point);
        break;
      case 'bark-priority':
        if (placed?.tower!=='bark_tower' || placed.tier<2 || placed.branch==='bulldog' ||
            !['first','strongest'].includes(priority)) return false;
        placed.barkPriority=priority;
        break;
      case 'route':
        if (!canSwitch() || ![battle.routingGate.groundPathA,battle.routingGate.groundPathB].includes(route)) return false;
        if (state.route!==route) event('gate-thunk');
        state.route=route;
        break;
      case 'wave':
        if (state.active || !waveAt(battle,state.wave)) return false;
        begin(true);
        break;
      case 'rally':
        if (placed?.tower!=='barracks' || !finitePoint(point) ||
            !inRange(placed,point,towerTier(placed.tower,placed.tier).range)) return false;
        placed.rally={x:point.x,z:point.z,y:nearestGround(point).y};
        for (const source of state.towers) {
          if (source.barkCall?.squadPlot===plotId) delete source.barkCall.squadPlot;
        }
        break;
      case 'move-hero':
        if (state.hero.hp<=0 || !finitePoint(point)) return false;
        state.hero.walk=heroSpec.flying ? [{
          x:Math.max(-4.25,Math.min(4.25,point.x)),z:Math.max(-2.8,Math.min(2.8,point.z)),y:.54,
        }] : groundWalk(paths,state.hero,point);
        break;
      case 'charge':
        if (state.hero.hp<=0 || state.tick<state.hero.charge || state.hero.dash || !finitePoint(point)) return false;
        state.hero.charge=state.tick+ticks(heroSpec.cooldown);
        if (heroSpec.flying) {
          const targets=state.enemies.filter(enemy=>alive(enemy) && inRange(point,enemy,1.16))
            .sort((a,b)=>Number(b.flying)-Number(a.flying)||b.distance-a.distance).slice(0,5);
          for (const target of targets) state.projectiles.push({
            id:++serial,type:'feather',x:state.hero.x,z:state.hero.z,y:state.hero.y,target:target.id,damage:22,
          });
          event('archer-shot',state.hero);
        } else if (heroSpec.support) {
          const location=nearestGround(point);
          state.feast={x:location.x,z:location.z,y:location.y,range:1.24,aura:.15,expires:state.tick+ticks(5)};
          const allies=state.towers.flatMap(tower=>tower.soldiers);
          if (state.vanguard) allies.push(...state.vanguard.soldiers);
          for (const soldier of allies) {
            if (soldier.hp>0 && inRange(state.feast,soldier,state.feast.range)) soldier.hp=Math.min(40,soldier.hp+22);
          }
          if (inRange(state.feast,state.hero,state.feast.range)) state.hero.hp=Math.min(heroSpec.hp,state.hero.hp+24);
          event('feast',location);
        } else if (heroSpec.bomb) {
          const target=nearestGround(point);
          state.projectiles.push({id:++serial,type:'trebuchet',x:target.x,z:target.z,y:1.35,
            land:state.tick+ticks(.48),radius:.87,damage:38});
        } else {
          state.hero.dash={walk:groundWalk(paths,state.hero,point),until:state.tick+ticks(.85),hit:[]};
          delete state.hero.walk;
          event('shield-charge-windup',state.hero);
        }
        break;
      case 'vanguard': {
        if (!kit.vanguard || state.tick<state.vanguardReady || !finitePoint(point)) return false;
        const rally=nearestGround(point);
        state.vanguardReady=state.tick+ticks(30);
        state.vanguard={tower:'barracks',tier:1,rally,until:state.tick+ticks(11),
          soldiers:Array.from({length:3},(_,i)=>({
            id:++serial,x:rally.x+(i-1)*.09,z:rally.z,y:rally.y,hp:40,attack:0,respawn:Infinity,block:null,
          }))};
        event('wave-call',rally);
        break;
      }
      case 'trebuchet':
        if (!kit.trebuchet || state.tick<state.powerReady || !finitePoint(point)) return false;
        state.powerReady=state.tick+ticks(POWER.cooldown);
        state.projectiles.push({id:++serial,type:'trebuchet',x:point.x,z:point.z,y:1.5,land:state.tick+ticks(.55)});
        break;
      default:
        return false;
    }
    const record={type,tick:state.tick};
    if (plotId!==undefined) record.plotId=plotId;
    if (tower!==undefined) record.tower=tower;
    if (route!==undefined) record.route=route;
    if (priority!==undefined) record.priority=priority;
    if (branch!==undefined) record.branch=branch;
    if (point!==undefined) record.point={x:point.x,z:point.z};
    state.log.push(record);
    return true;
  }

  function spawn() {
    while (state.queued[0]?.at<=state.tick) {
      const {enemy,route,health}=state.queued.shift();
      const stats=ENEMIES[enemy], path=paths[route];
      const offset=(random()-.5)*.13;
      const hp=stats.hp*(health??1);
      const pose=path.at(0);
      if (stats.lands) pose.y+=MOTH_LANDING.airHeight;
      state.enemies.push({
        ...pose, id:++serial,type:enemy,route,hp,maxHP:hp,
        ...(stats.lands?{mothPhase:'air'}:{}),
        flying:!!stats.flying,distance:0,routeLength:path.length,offset,attack:0,stunned:0,
        ...(kit.elementalMage && stats.haste?{nextBeat:state.tick}:{}),
      });
      state.spawns.push({wave:state.wave,tick:state.tick,type:enemy,route});
    }
  }

  function liveBarkTarget(source) {
    const call=source.barkCall;
    if (!call || state.tick>=call.until) return;
    const enemy=state.enemies.find(enemy=>enemy.id===call.targetId);
    if (enemy && alive(enemy) && insideBark(source,enemy,towerTier(source.tower,source.tier,source.branch))) return enemy;
  }

  function callFor(tower, eligible) {
    let best, nearest=Infinity, bestPlot;
    for (const source of state.towers) {
      const enemy=liveBarkTarget(source);
      const gap=distance(tower,source);
      if (!enemy || gap>BARK_CALL.allyRange || gap>nearest ||
          (gap===nearest && source.plotId>=bestPlot) || !eligible(source,enemy)) continue;
      best=enemy;
      nearest=gap;
      bestPlot=source.plotId;
    }
    return best;
  }

  function advanceBarkTowers() {
    const posts=state.towers.filter(tower=>tower.tower==='bark_tower');
    if (!posts.length) return;
    const troops=state.vanguard?[...state.towers,state.vanguard]:state.towers;
    const groundIds=new Set(state.enemies.filter(enemy=>alive(enemy) && !enemy.flying).map(enemy=>enemy.id));
    const engaged=new Set(troops.flatMap(tower=>tower.soldiers.filter(soldier=>soldier.hp>0 && groundIds.has(soldier.block))
      .map(soldier=>soldier.block)));
    for (const source of posts) {
      if (source.barkCall && !liveBarkTarget(source)) delete source.barkCall;
      if (state.tick<source.attack) continue;
      const spec=towerTier(source.tower,source.tier,source.branch);
      const threats=state.enemies.filter(enemy=>alive(enemy) && !engaged.has(enemy.id) && insideBark(source,enemy,spec));
      if (spec.stagger) {
        const targets=threats.filter(enemy=>!ENEMIES[enemy.type].boss && state.tick>=enemy.stunned &&
          state.tick>=(enemy.hardControlUntil??0))
          .sort((a,b)=>b.distance/b.routeLength-a.distance/a.routeLength).slice(0,3);
        if (!targets.length) continue;
        for (const enemy of targets) {
          enemy.stunned=state.tick+BARK_CALL.staggerTicks;
          enemy.barkStaggerUntil=enemy.stunned;
          enemy.hardControlUntil=enemy.stunned+ticks(BARK_CALL.staggerImmunity);
        }
        source.barkPulse={kind:'stagger',until:state.tick+ticks(.45)};
      } else {
        const allies=state.towers.filter(tower=>inRange(source,tower,BARK_CALL.allyRange));
        const shooters=allies.filter(tower=>canFollowBark(tower) && state.tick>=(tower.jamUntil??0));
        const squads=spec.escort?allies.filter(tower=>tower.tower==='barracks' &&
          tower.soldiers.some(soldier=>soldier.hp>0 && !engaged.has(soldier.block)) &&
          !callFor(tower,post=>post.barkCall.squadPlot===tower.plotId)):[];
        const reaches=(tower,target)=>inRange(tower,target,towerTier(tower.tower,tower.tier,tower.branch).range);
        const insideWatch=(tower,target)=>{
          const spec=towerTier(tower.tower,tower.tier,tower.branch);
          return !spec.watchAngle || inArc(tower,target,tower.facing,spec.range,spec.watchAngle);
        };
        const reachable=threats.filter(target=>shooters.some(tower=>reaches(tower,target) && insideWatch(tower,target)) || squads.some(tower=>reaches(tower,target)));
        const target=targetAt(source,reachable,spec.range,source.barkPriority,true);
        if (!target) continue;
        const squad=squads.find(tower=>reaches(tower,target));
        const until=state.tick+ticks(BARK_CALL.seconds);
        source.barkCall={targetId:target.id,until,squadPlot:squad?.plotId};
        source.barkPulse={kind:squad?'rally':'focus',until};
      }
      source.attack=state.tick+ticks(spec.rate);
      event(`bark-${source.barkPulse.kind==='focus'?'alert':source.barkPulse.kind}`,source);
    }
  }

  function fightSoldiers() {
    const blockers=new Map();
    if (state.vanguard && state.tick>=state.vanguard.until) state.vanguard=null;
    const troops=state.vanguard?[...state.towers,state.vanguard]:state.towers;
    for (const tower of troops) {
      if (tower.tower!=='barracks') continue;
      const spec=towerTier(tower.tower,tower.tier);
      for (const soldier of tower.soldiers) {
        if (soldier.hp<=0) {
          if (state.tick<soldier.respawn) continue;
          Object.assign(soldier,tower.rally,{hp:40,block:null});
        }
        const current=state.enemies.find(enemy=>enemy.id===soldier.block && alive(enemy) && !enemy.flying);
        const called=!current && tower.plotId && kit.bark_towerBranches?callFor(tower,(source,enemy)=>
          source.barkCall.squadPlot===tower.plotId && !blockers.has(enemy.id) && inRange(tower,enemy,spec.range)):null;
        const target=current ?? called ?? targetAt(tower.rally,state.enemies.filter(enemy=>!blockers.has(enemy.id)),.41,'first',true);
        if (!target) {
          soldier.block=null;
          moveToward(soldier,tower.rally,.065);
          continue;
        }
        const close=moveToward(soldier,target,.072);
        if (!close && !inRange(soldier,target,.18)) continue;
        soldier.block=target.id;
        blockers.set(target.id,soldier);
        if (!current) event('barracks-block',target);
        if (state.tick>=soldier.attack) {
          hit(target,spec.damage);
          soldier.attack=state.tick+ticks(spec.rate);
        }
        if (alive(target) && state.tick>=target.attack) {
          soldier.hp-=ENEMIES[target.type].damage;
          target.attack=state.tick+ticks(.7);
          if (soldier.hp<=0) {
            soldier.respawn=tower===state.vanguard?Infinity:state.tick+ticks(10);
            soldier.block=null;
            blockers.delete(target.id);
          }
        }
      }
    }
    return blockers;
  }

  function fightHero() {
    const hero=state.hero;
    if (hero.hp<=0) {
      if (state.tick>=hero.respawn) {
        delete hero.walk;
        delete hero.dash;
        Object.assign(hero,initialHero,{xp:hero.xp,level:hero.level});
      }
      return;
    }
    if (hero.dash) {
      const dash=hero.dash;
      if (dash.walk.length && moveToward(hero,dash.walk[0],.16)) dash.walk.shift();
      for (const enemy of state.enemies) {
        if (!alive(enemy) || enemy.flying || dash.hit.includes(enemy.id) || !inRange(hero,enemy,.42)) continue;
        dash.hit.push(enemy.id);
        hit(enemy,20,'true',true);
        if (state.tick>=(enemy.hardControlUntil??0)) {
          enemy.stunned=state.tick+ticks(.7);
          if (kit.bark_towerBranches) enemy.hardControlUntil=enemy.stunned+ticks(BARK_CALL.staggerImmunity);
        }
        event('shield-charge-hit',enemy);
      }
      if (!dash.walk.length || state.tick>=dash.until) delete hero.dash;
      return;
    }
    if (hero.walk?.length && moveToward(hero,hero.walk[0],heroSpec.speed/HZ)) hero.walk.shift();
    const enemy=targetAt(hero,state.enemies,heroSpec.range,heroSpec.flying?'fliers':'first',!heroSpec.flying);
    if (!enemy) return;
    if (state.tick>=hero.attack) {
      const damage=heroSpec.damage+hero.level*1.4;
      if (heroSpec.flying || heroSpec.support) {
        state.projectiles.push({id:++serial,type:heroSpec.support?'spell':'feather',x:hero.x,z:hero.z,y:hero.y,target:enemy.id,damage});
        if (!heroSpec.support) event('archer-shot',hero);
      } else hit(enemy,damage,'physical',true);
      hero.attack=state.tick+ticks(heroSpec.rate);
    }
    if ((!heroSpec.flying || enemy.flying) && alive(enemy) && state.tick>=enemy.attack) {
      hero.hp-=enemy.flying?6:ENEMIES[enemy.type].damage;
      enemy.attack=state.tick+ticks(.75);
      if (hero.hp<=0) hero.respawn=state.tick+ticks(15);
    }
  }

  function applyChill(enemy,strength,duration) {
    const slow=Math.min(strength,ENEMIES[enemy.type].boss?.25:.60);
    if ((enemy.chillUntil??0)<=state.tick || slow>=(enemy.chill??0)) {
      const until=state.tick+ticks(duration);
      enemy.chillUntil=slow===enemy.chill?Math.max(enemy.chillUntil??0,until):until;
      enemy.chill=slow;
    }
  }

  function applyBurn(enemy,spec) {
    if (!alive(enemy) || (enemy.burn?.damage??0)>spec.burn) return;
    enemy.burn={damage:spec.burn,remaining:spec.burnTicks,next:enemy.burn?.next??state.tick+ticks(.6)};
  }

  function pointForCue({x,y=.1,z}) {
    return {x,y,z};
  }

  function elementCue(kind,shape) {
    state.elementCues.push({kind,...shape,until:state.tick+ticks(.35)});
  }

  function resolveElementHit(shot,target) {
    const spec=ELEMENTAL_MAGE[shot.element];
    if (spec.burn) {
      applyBurn(target,spec);
      elementCue('ember',{origin:pointForCue(target)});
      event('element-fire',target);
      return;
    }
    if (target.flying) return;
    if (spec.strip) {
      const path=paths[target.route];
      const start=Math.max(0,Math.min(target.distance-.16,path.length-spec.strip));
      elementCue('frost',{origin:pointForCue(target)});
      state.frostStrips=state.frostStrips.filter(strip=>strip.plotId!==shot.plotId);
      state.frostStrips.push({plotId:shot.plotId,route:target.route,start,end:start+spec.strip,
        until:state.tick+ticks(spec.zoneSeconds),limit:spec.limit});
    } else if (alive(target)) {
      if (ENEMIES[target.type].boss || state.tick<target.stunned || state.tick<(target.hardControlUntil??0)) {
        applyChill(target,.25,1.5);
      } else {
        target.stunned=state.tick+ticks(spec.hold);
        target.freezeUntil=target.stunned;
        elementCue('frost',{origin:pointForCue(target)});
        target.hardControlUntil=target.stunned+ticks(BARK_CALL.staggerImmunity);
      }
    }
    event('element-cold',target);
  }

  function canHex(enemy,kind) {
    return (enemy.exposedUntil??0)<=state.tick &&
      (!(enemy.hex?.until>state.tick) || enemy.hex.kind===kind);
  }

  function traceSigils() {
    for (const tower of state.towers) {
      if (tower.branch!=='sigil_lens' || state.tick<(tower.jamUntil??0)) continue;
      const spec=towerTier(tower.tower,tower.tier,tower.branch);
      const targets=state.enemies.filter(enemy=>alive(enemy) && canHex(enemy,'sigil') && inSigil(tower,enemy,spec))
        .sort((a,b)=>b.distance/b.routeLength-a.distance/a.routeLength || a.id-b.id).slice(0,spec.sigilLimit);
      const entered=targets.some(enemy=>enemy.hex?.kind!=='sigil' || enemy.hex.until<state.tick);
      for (const enemy of targets) enemy.hex={kind:'sigil',until:state.tick+2};
      if (entered && state.tick>=(tower.sigilCueAt??0)) {
        event('sigil-chime',tower);
        tower.sigilCueAt=state.tick+ticks(1.2);
      }
    }
  }

  function advanceElementEffects() {
    state.elementCues=state.elementCues.filter(cue=>cue.until>state.tick);
    state.frostStrips=state.frostStrips.filter(strip=>strip.until>state.tick);
    traceSigils();
    for (const enemy of state.enemies) {
      const burn=enemy.burn;
      if (!burn || !alive(enemy) || state.tick<burn.next) continue;
      hit(enemy,burn.damage,'magic');
      if (--burn.remaining===0) delete enemy.burn;
      else burn.next+=ticks(.6);
    }
    for (const strip of state.frostStrips) {
      const targets=state.enemies.filter(enemy=>alive(enemy) && !enemy.flying && enemy.route===strip.route &&
        enemy.distance>=strip.start && enemy.distance<=strip.end)
        .sort((a,b)=>b.distance-a.distance).slice(0,strip.limit);
      for (const enemy of targets) applyChill(enemy,.25,.20);
    }
  }

  function fireElement(tower,target,spec) {
    if (spec.halfAngle) {
      const facing=barkAngle(tower,target);
      const group=[target,...state.enemies.filter(enemy=>enemy!==target && alive(enemy) &&
        inGroundCone(tower,enemy,facing,spec.range,spec.halfAngle))].slice(0,spec.limit);
      for (const enemy of group) {
        hit(enemy,spec.damage,'magic');
        applyBurn(enemy,spec);
      }
      elementCue('fire',{origin:pointForCue(tower),facing,range:spec.range,halfAngle:spec.halfAngle});
      event('element-fire',target);
    } else if (spec.hops) {
      const struck=new Set([target.id]);
      const points=[{...pointForCue(tower),y:.73},pointForCue(target)];
      hit(target,spec.damage,'magic');
      let previous=target;
      for (const multiplier of spec.hops) {
        let nearest, gap=spec.gap;
        for (const enemy of state.enemies) {
          if (!alive(enemy) || struck.has(enemy.id)) continue;
          const distanceToHop=distance(previous,enemy);
          if (distanceToHop>gap || (distanceToHop===gap && nearest && enemy.id>nearest.id)) continue;
          nearest=enemy;
          gap=distanceToHop;
        }
        if (!nearest) break;
        struck.add(nearest.id);
        points.push(pointForCue(nearest));
        hit(nearest,spec.damage*multiplier,'magic');
        previous=nearest;
      }
      elementCue('spark',{points});
      event('element-lightning',target);
    } else {
      state.projectiles.push({id:++serial,type:spec.ground?'ice':'spell',x:tower.x,z:tower.z,y:.7,
        target:target.id,damage:spec.damage,element:tower.branch,plotId:tower.plotId});
    }
  }

  function castCurse(tower,spec,blockers) {
    if (state.tick<(tower.curseReady??0)) return;
    if (spec.bell) {
      const within=enemy=>alive(enemy) && inRange(tower,enemy,spec.range);
      const sapper=state.enemies.find(enemy=>within(enemy) && enemy.sapperMark &&
        !blockers.has(enemy.id) && enemy.stunned<=state.tick);
      const target=sapper??state.enemies.find(enemy=>within(enemy) && enemy.beatAt!==undefined);
      if (!target) return;
      if (sapper) delete target.sapperMark;
      else {
        delete target.beatAt;
        target.nextBeat=state.tick+ticks(ARCANE_EFFECTS.drumBeat+ARCANE_EFFECTS.drumRest);
      }
      target.silencedUntil=state.tick+ticks(.70);
      elementCue('bell',{origin:pointForCue(target)});
      event('quiet-bell',target);
    } else {
      const eligible=state.enemies.filter(enemy=>alive(enemy) && canHex(enemy,'marked') && !(enemy.hex?.until>state.tick));
      const target=targetAt(tower,eligible,spec.range,tower.priority);
      if (!target) return;
      target.hex={kind:'marked',until:state.tick+ticks(spec.markSeconds)};
      elementCue('mark',{origin:pointForCue(target)});
      event('curse-mark',target);
    }
    tower.curseReady=state.tick+ticks(spec.curseRate);
  }

  function signalDrummers() {
    for (const enemy of state.enemies) {
      if (!alive(enemy) || enemy.nextBeat===undefined || state.tick<enemy.nextBeat || enemy.beatAt!==undefined) continue;
      enemy.beatAt=state.tick+ticks(ARCANE_EFFECTS.drumWindup);
      event('drum-windup',enemy);
    }
  }

  function fireRangedTowers(blockers) {
    for (const tower of state.towers) {
      if (!rangedTower(tower) || state.tick<(tower.jamUntil??0)) continue;
      const mage=tower.tower==='mage';
      const artillery=tower.tower==='bombard';
      const spec=towerTier(tower.tower,tower.tier,tower.branch);
      const element=kit.elementalMage && Object.hasOwn(ELEMENTAL_MAGE,tower.branch);
      if (spec.curseRate) castCurse(tower,spec,blockers);
      if (tower.stormCharge) {
        const charge=tower.stormCharge;
        const locked=state.enemies.find(enemy=>enemy.id===charge.target && alive(enemy) && inRange(tower,enemy,spec.range));
        if (locked && state.tick<charge.resolves) continue;
        delete tower.stormCharge;
        if (locked) {
          hit(locked,spec.damage,'magic');
          elementCue('spark',{points:[{...pointForCue(tower),y:.80},pointForCue(locked)]});
          event('element-lightning',locked);
        }
        tower.attack=state.tick+ticks(locked?spec.rate:.52);
        continue;
      }
      let tracked;
      if (spec.beam && tower.focusId!==undefined) {
        tracked=state.enemies.find(enemy=>enemy.id===tower.focusId && alive(enemy) && inRange(tower,enemy,spec.range));
        if (!tracked) {
          delete tower.focusId;
          delete tower.focusSince;
        }
      }
      if (tower.attack>state.tick) continue;
      const canWatch=enemy=>!spec.watchAngle || inArc(tower,enemy,tower.facing,spec.range,spec.watchAngle);
      const enemies=spec.activeLane?state.enemies.filter(enemy=>enemy.route===state.waveRoute):
        spec.watchAngle?state.enemies.filter(canWatch):state.enemies;
      const called=kit.bark_towerBranches && canFollowBark(tower)?callFor(tower,(_source,enemy)=>
        inRange(tower,enemy,spec.range) && canWatch(enemy)):null;
      const target=tracked??called??targetAt(tower,enemies,spec.range,spec.beam?'strongest':tower.priority,artillery||!!spec.chill||!!spec.ground);
      if (!target) continue;
      if (spec.windup) {
        tower.stormCharge={target:target.id,resolves:state.tick+ticks(spec.windup)};
        event('element-charge',tower);
        continue;
      }
      if (element) fireElement(tower,target,spec);
      else if (spec.beam) {
        if (!tracked) {
          tower.focusId=target.id;
          tower.focusSince=state.tick;
        }
        const ceiling=spec.focusCeiling??.70;
        const duration=Math.max(0,state.tick-tower.focusSince-ticks(spec.focusDelay??0));
        const focus=Math.min(ceiling,duration/ticks(spec.focusRamp??3)*ceiling);
        hit(target,spec.damage*(1+focus),'magic');
        event('spell-hit',target);
      } else if (artillery) {
        if (spec.activeLane) {
          hit(target,spec.damage,'physical');
          event('armour-contact',target);
        } else {
          const flight=spec.travel??.48;
          const aim=paths[target.route].at(target.distance+ENEMIES[target.type].speed*flight);
          state.projectiles.push({id:++serial,type:'trebuchet',x:aim.x,z:aim.z,y:1.2,
            land:state.tick+ticks(flight),radius:spec.splash,damage:spec.damage,physical:true});
        }
      } else {
        state.projectiles.push({
          id:++serial,type:spec.chill?'ice':mage?'spell':'arrow',x:tower.x,z:tower.z,y:.7,target:target.id,
          damage:spec.damage,exposure:spec.exposure,penetrates:spec.penetrates,sigil:!!spec.sigilWidth,chill:spec.chill,chillRadius:spec.chillRadius,
        });
      }
      const aura=firingAura(state.towers,tower,state.feast);
      tower.attack=state.tick+ticks(spec.rate/(1+aura));
      if (!mage && !artillery) event('archer-shot',tower);
    }
  }

  function moveProjectiles() {
    const pending=[];
    for (const shot of state.projectiles) {
      if (shot.type==='trebuchet') {
        if (state.tick>=shot.land) {
          for (const enemy of state.enemies) if (!enemy.flying && inRange(shot,enemy,shot.radius??POWER.radius)) hit(enemy,shot.damage??POWER.damage,shot.physical?'physical':'true');
          event('trebuchet-impact',shot);
        } else {
          shot.y=Math.max(.08,(shot.land-state.tick)/HZ*2.8);
          pending.push(shot);
        }
        continue;
      }
      const target=state.enemies.find(enemy=>enemy.id===shot.target);
      if (!target || !alive(target)) continue;
      const magic=shot.type==='spell'||shot.type==='ice';
      const done=moveToward(shot,{...target,y:target.y+.20},magic?.19:.26);
      if (done) {
        const armourContact=!magic && ENEMIES[target.type].armour>
          ((target.exposedUntil??0)>state.tick?.15:0);
        if (shot.element && ELEMENTAL_MAGE[shot.element].ground && target.flying) continue;
        hit(target,shot.damage,(shot.type==='feather'||shot.penetrates)?'piercing':shot.sigil?'sigil':magic?'magic':'physical');
        if (shot.element) {
          resolveElementHit(shot,target);
          continue;
        }
        if (shot.penetrates) elementCue('pierce',{origin:pointForCue(target)});
        if (shot.exposure && !target.flying && alive(target) && !(target.hex?.until>state.tick)) {
          target.exposedUntil=state.tick+ticks(3);
        }
        if (shot.chill) {
          for (const enemy of state.enemies) {
            if (!alive(enemy) || enemy.flying || !inRange(enemy,target,shot.chillRadius)) continue;
            applyChill(enemy,shot.chill,2);
          }
        }
        event(shot.chill?'frost-impact':magic?'spell-hit':armourContact?'armour-contact':'arrow-hit',target);
      } else pending.push(shot);
    }
    state.projectiles=pending;
  }

  function advanceMoths() {
    for (const enemy of state.enemies) {
      if (!enemy.mothPhase) continue;
      if (enemy.mothPhase==='air' && enemy.distance>=MOTH_LANDING.warnAt) {
        enemy.mothPhase='descending';
        event('moth-dive',enemy);
      }
      if (enemy.mothPhase==='descending' && enemy.distance>=MOTH_LANDING.landAt) {
        enemy.mothPhase='grounded';
        enemy.flying=false;
        enemy.takeoffAt=state.tick+ticks(MOTH_LANDING.groundSeconds);
        enemy.y=paths[enemy.route].at(enemy.distance).y;
      } else if (enemy.mothPhase==='grounded' && state.tick>=enemy.takeoffAt) {
        enemy.mothPhase='lifting';
        enemy.flying=true;
        enemy.chillUntil=0;
        enemy.stunned=0;
        enemy.freezeUntil=0;
      } else if (enemy.mothPhase==='lifting' && state.tick>=enemy.takeoffAt+ticks(MOTH_LANDING.liftSeconds)) {
        enemy.mothPhase='departed';
      }
    }
  }

  function mothHeight(enemy) {
    if (enemy.mothPhase==='grounded') return 0;
    if (enemy.mothPhase==='descending') {
      return MOTH_LANDING.airHeight*Math.max(0,
        (MOTH_LANDING.landAt-enemy.distance)/(MOTH_LANDING.landAt-MOTH_LANDING.warnAt));
    }
    if (enemy.mothPhase==='lifting') {
      return MOTH_LANDING.airHeight*(state.tick-enemy.takeoffAt)/ticks(MOTH_LANDING.liftSeconds);
    }
    return MOTH_LANDING.airHeight;
  }

  function advanceSappers(blockers) {
    for (const enemy of state.enemies) {
      if (!ENEMIES[enemy.type].sapper || !alive(enemy)) continue;
      const blocked=blockers.has(enemy.id) || state.tick<enemy.stunned;
      const mark=enemy.sapperMark;
      if (mark) {
        if (blocked) {
          delete enemy.sapperMark;
        } else if (state.tick>=mark.resolveAt) {
          const tower=state.towers.find(item=>item.plotId===mark.plotId);
          // Towers have already fired this tick. Suppress the next full three seconds.
          tower.jamUntil=state.tick+ticks(SAPPER_MARK.jamSeconds)+1;
          delete tower.focusId;
          delete tower.focusSince;
          delete tower.stormCharge;
          delete enemy.sapperMark;
        }
        continue;
      }
      if (enemy.sapperSpent || blocked || enemy.distance<SAPPER_MARK.searchAt) continue;
      let target, nearest=SAPPER_MARK.range;
      for (const tower of state.towers) {
        if (!rangedTower(tower)) continue;
        const gap=distance(enemy,tower);
        if (gap>=nearest) continue;
        target=tower;
        nearest=gap;
      }
      if (!target) continue;
      enemy.sapperSpent=true;
      enemy.sapperMark={plotId:target.plotId,resolveAt:state.tick+ticks(SAPPER_MARK.warningSeconds)};
      event('sapper-warning',target);
    }
  }

  function moveEnemies(blockers) {
    const drummers=state.enemies.filter(enemy=>alive(enemy) && ENEMIES[enemy.type].haste &&
      (enemy.nextBeat===undefined || state.tick<(enemy.hasteUntil??0)));
    for (const enemy of state.enemies) {
      if (!alive(enemy) || enemy.sapperMark || blockers.has(enemy.id) || state.tick<enemy.stunned) continue;
      const path=paths[enemy.route], stats=ENEMIES[enemy.type];
      const chill=(enemy.chillUntil??0)>state.tick?enemy.chill:0;
      const following=enemy.flying?0:drummers.reduce((strongest,drummer)=>
        enemy!==drummer && inRange(enemy,drummer,.86)?Math.max(strongest,ENEMIES[drummer.type].haste):strongest,0);
      const speed=enemy.mothPhase==='grounded'?MOTH_LANDING.groundSpeed:stats.speed;
      enemy.distance+=speed*(1-chill)*(1+following)/HZ;
      if (enemy.distance>=path.length) {
        enemy.escaped=true;
        state.hearts=Math.max(0,state.hearts-stats.hearts);
        state.leaked+=stats.hearts;
        event('keep-leak',enemy);
        continue;
      }
      const pose=path.at(enemy.distance);
      if (enemy.mothPhase) pose.y+=mothHeight(enemy);
      Object.assign(enemy,pose,{x:pose.x+Math.cos(pose.angle)*enemy.offset,z:pose.z-Math.sin(pose.angle)*enemy.offset});
    }
  }

  function step() {
    if (state.status!=='playing') return;
    state.tick++;
    if (state.feast && state.tick>=state.feast.expires) state.feast=null;
    if (!state.active && state.tick>=state.nextAt) begin(false);
    spawn();
    advanceMoths();
    if (kit.elementalMage) {
      advanceElementEffects();
      signalDrummers();
    }
    if (kit.bark_towerBranches) advanceBarkTowers();
    state.peakEnemies=Math.max(state.peakEnemies,state.enemies.length);
    const blockers=fightSoldiers();
    fightHero();
    fireRangedTowers(blockers);
    if (kit.elementalMage) {
      for (const enemy of state.enemies) {
        if (enemy.beatAt===undefined || enemy.beatAt>state.tick) continue;
        delete enemy.beatAt;
        enemy.hasteUntil=state.tick+ticks(ARCANE_EFFECTS.drumBeat);
        enemy.nextBeat=enemy.hasteUntil+ticks(ARCANE_EFFECTS.drumRest);
      }
    }
    state.peakProjectiles=Math.max(state.peakProjectiles,state.projectiles.length);
    moveProjectiles();
    if (mode==='two-spans') advanceSappers(blockers);
    moveEnemies(blockers);
    state.enemies=state.enemies.filter(alive);
    if (!state.hearts) {
      state.status='lost';
      event('battle-lost');
    } else if (state.active && !state.enemies.length && !state.queued.length) {
      state.active=false;
      state.survived=state.wave;
      const next=waveAt(battle,state.wave);
      if (!next) {
        state.status='won';
        state.stars=mode!=='campaign'?1:state.hearts>=18?3:state.hearts>=10?2:1;
        event('town-restored');
      } else state.nextAt=state.tick+ticks(next.delay);
    }
  }

  function checkpoint() {
    return {revision:contentRevision(battle.id,mode),id:battle.id,mode,hero:kit.hero,seed,tick:state.tick,commands:state.log.map(command=>({...command}))};
  }

  function drainEvents() {
    return state.events.splice(0);
  }

  return {state,battle,kit,paths,preview,canSwitch,step,order,checkpoint,drainEvents};
}

export function replay(battle, checkpoint) {
  const game=createBattle(battle,checkpoint.seed,{mode:checkpoint.mode,hero:checkpoint.hero});
  let next=0;
  for (let tick=0;tick<=checkpoint.tick;tick++) {
    if (game.state.tick!==tick) throw new Error('Replay continued past its result');
    while (checkpoint.commands[next]?.tick===tick) {
      if (!game.order(checkpoint.commands[next++])) throw new Error('Saved command rejected');
    }
    if (tick<checkpoint.tick) game.step();
    game.drainEvents();
  }
  if (next!==checkpoint.commands.length) throw new Error('Unapplied replay commands');
  return game;
}
