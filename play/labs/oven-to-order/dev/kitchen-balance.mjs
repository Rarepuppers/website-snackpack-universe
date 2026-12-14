import assert from 'node:assert/strict';
import {createGame,step} from '../engine.js';
import {createBot} from './bot.js';
import {deliveryOptions,deliver} from '../workshop.js';
import {menu,canMake,startJob,resolveJob} from '../kitchen.js';
import {shopOrder,shops} from '../data/shops.js';

// Compare matched ten-minute shifts after the first staff and menu unlocks.
for(const id of shopOrder){
  const results=[];
  for(const seed of [12,31,47,71,103]){
    for(const strategy of ['original','guests','supply','specials','crew','assist']){
      const s=createGame(seed,false,id),bot=createBot('focused');
      s.paid={bakery:16,diner:15,depot:12}[id];s.firstShift='complete';
      s.nextRush=90;
      const k=s.kitchen;
      if(strategy!=='original')k.book[menu(s)[0].id]=1;
      if(strategy==='assist'){s.assistEnabled=true;s.training=4;}
      let drops=0,empty=0,served=0;
      for(let tick=0;tick<18000;tick++){
        if(strategy==='supply'&&s.club.delivery){
          const drop=deliveryOptions(s).filter(o=>o.count).at(-1);
          if(drop&&deliver(s,drop.id,s.club.delivery))drops+=drop.count;
        }
        if(strategy==='specials'&&tick%30===0){
          if(k.job?.left===0&&resolveJob(s,k.job.serial,'serve'))served++;
          if(!k.job){
            const choice=menu(s).find(r=>canMake(s,r));
            if(choice)startJob(s,choice.id,k.serial);
          }
        }
        step(s,['crew','assist'].includes(strategy)?undefined:bot(s));
        if(tick%30===0)empty+=Object.values(s.stations).filter(t=>(t.sells||t.dispatch)&&!t.stock&&(t.pad??0)<=s.paid).length;
      }
      assert.ok(s.revenue>0&&Number.isFinite(s.wallet));
      assert.ok(s.paid<=shops[id].pads.length);
      results.push({strategy,seed,revenue:s.revenue,units:s.sold,empty,drops,served,pads:s.paid,lost:Object.values(s.lost).reduce((a,b)=>a+b,0)});
    }
  }
  const median=(strategy,key)=>results.filter(r=>r.strategy===strategy).map(r=>r[key]).sort((a,b)=>a-b)[2];
  const baseline=median('original','revenue');
  for(const strategy of ['guests','supply','specials']){
    const revenue=median(strategy,'revenue');
    assert.ok(revenue>=baseline*.95 && revenue<=baseline*1.25,id+' '+strategy+' revenue outside target');
  }
  for(const strategy of new Set(results.map(r=>r.strategy))){
    const sample=Object.fromEntries(['revenue','units','empty','drops','served','pads','lost'].map(key=>[key,median(strategy,key)]));
    console.log(id,strategy,JSON.stringify(sample));
  }
}
