import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {botInput} from '../ai.js';
import {makeRace,stepRace} from '../engine.js';
import {makeTrack} from '../track.js';

const source=process.argv[2] ?? new URL('../data/tracks/',import.meta.url).pathname;
const output=process.argv[3] ?? new URL('../data/ghosts/',import.meta.url).pathname;
mkdirSync(output,{recursive:true});
for(const filename of readdirSync(source).filter(name=>name.endsWith('.json'))) {
  const data=JSON.parse(readFileSync(join(source,filename),'utf8'));
  const results={};
  const targetGoodRate = data.id==='watermelon-canyon' ? 0.28 : 0.30;
  for(const raceClass of ['100','150','mirror']) {
    const track=makeTrack(data,raceClass==='mirror');
    const cc=raceClass==='150'?150:100;
    const finishes=(seed, skill='good') => {
      const run=makeRace(track,{solo:true,seed,cc});
      while(!run.done) stepRace(run,botInput(track,run.player,run.tick,skill));
      return run.player.finish ?? Infinity;
    };
    const seeds=Array.from({length:100},(_,index)=>210+index*181);
    const training=seeds.map(seed=>({seed,finish:finishes(seed)}))
      .sort((left,right)=>left.finish-right.finish);
    const trials=Array.from({length:200},(_,index)=>38312+index*233);
    const good=trials.map(seed=>finishes(seed)).sort((left,right)=>left-right);
    const expert=trials.map(seed=>finishes(seed,'expert')).sort((left,right)=>left-right);
    const rank=(times,tick)=>times.filter(finish=>finish<tick).length/times.length;
    const benchmarks=training.map(entry=>({ ...entry,good:rank(good,entry.finish),expert:rank(expert,entry.finish) }));
    const eligible=benchmarks.filter(entry=>entry.good>=0.20 && entry.good<=0.40 && entry.expert>0.80);
    eligible.sort((left,right)=>Math.abs(left.good-targetGoodRate)-Math.abs(right.good-targetGoodRate));
    const benchmark=eligible[0] ?? benchmarks[32];
    const {seed}=benchmark;
    console.log(`${data.id} ${raceClass} ${benchmark.finish} good=${benchmark.good} expert=${benchmark.expert}`);
    if(raceClass==='100' && eligible.length===0) throw new Error(`No qualifying benchmark for ${data.id}`);
    const race=makeRace(track,{solo:true,seed,cc});
    const poses=[];
    const inputs=[];
    while(!race.done) {
      const control=botInput(track,race.player,race.tick,'good');
      const key=[control.steer,control.throttle,Number(control.drift)];
      if(inputs.at(-1)?.slice(1).every((part,index)=>part===key[index])) inputs.at(-1)[0]++;
      else inputs.push([1,...key]);
      stepRace(race,control);
      if(race.tick>=0 && race.tick%6===0) {
        const {x,y,z,heading}=race.player;
        poses.push([x,y,z,heading].map(value=>Math.round(value*1000)/1000));
      }
    }
    if(race.player.finish===null) throw new Error(`Developer ghost failed ${data.id} ${raceClass}`);
    results[raceClass]={ revision:2,rules:'g3-surface-v1',track:data.id,raceClass,mode:'time-trial',racer:0,seed,
      tick:race.player.finish,framesPerSecond:10,poses,inputs };
  }
  writeFileSync(join(output,filename),JSON.stringify(results)+'\n');
}
