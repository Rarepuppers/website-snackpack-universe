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
  for(const raceClass of ['100','150','mirror']) {
    const track=makeTrack(data,raceClass==='mirror');
    const seed=2042;
    const race=makeRace(track,{solo:true,seed,cc:raceClass==='150'?150:100});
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
