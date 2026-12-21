// node dev/verify-puzzles.mjs > /tmp/whos-hiding-puzzles.json
// Rules evidence only. Rendered and phone checks are deliberately separate.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {PLACES} from '../data/places.js';
import {makeHunt,cardFor,dailySeed} from '../crowd.js';
import {tourPlace,TOUR_COUNT} from '../grand-tour.js';
import {createHunt,tap,saveHunt} from '../engine.js';
import {uniqueProblems,spreadProblems} from '../fairness.js';
import {chapters} from '../storybook/chapters.js';
import {pickTarget} from '../storybook/targets.js';
import {errandFor} from '../errands.js';
import {windowsFor} from '../cuckoos.js';
import {existsSync} from 'node:fs';
import {pieces,trails,progress} from '../trails.js';
import {localSecrets} from '../data/secret-clues.js';
import {rowsFor} from '../finds.js';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const revision=git('rev-parse','HEAD:play/labs/whos-hiding')+(git('status','--porcelain','--','.')?'+dirty':'');
const rows=[];
function add(scene,access,id,name,clue,optional,other={}){
  assert.ok(name && clue,scene+' '+id);
  rows.push({scene,access,id,name,clue,optional,seed:0,requires:[],rules:'unchecked',visibility:'unchecked',
    zoom:'unchecked',touch:'unchecked',reward:'unchecked',resume:'unchecked',phone:'unchecked',...other});
}
function solve(scene,access,brief,targets){
  let hunt=createHunt(brief);
  for(const t of targets){
    const bonus=t.id===brief.golden || typeof t.id==='string';
    const event=tap(hunt,t.id,42,true);
    assert.equal(event.type,bonus?(typeof t.id==='string'?'gag':'golden'):'found');
    hunt=createHunt(brief,saveHunt(hunt));
    assert.equal(typeof t.id==='string'?hunt.gags.includes(t.id.slice(4)):bonus?hunt.goldenFound:hunt.found.includes(t.id),true);
    add(scene,access,t.id,t.name,t.clue,bonus,{rules:'pass',resume:'pass',requires:t.requires??[]});
  }
  assert.notEqual(hunt.doneAt,null);
}
for(const [i,p] of PLACES.entries()){
  const access=p.free?'free':'full';
  const rows=rowsFor(i,{regions:{},stickers:[],best:{}},null,0);
  assert.equal(rows.reduce((n,r)=>n+r.appearances.length,0),47);
  for(const id of [1,2,3,4,'tour']){
    const tour=id==='tour';
    const m=makeHunt(tour?tourPlace(p):p,id,0,tour?TOUR_COUNT:p.districts[id-1].count);
    assert.deepEqual(uniqueProblems(m.figures,[...m.targets,m.golden]),[]);
    solve(p.id+'/'+id,access,m,[...m.targets,m.golden].map(key=>({id:key,...cardFor(m.figures[key]),
      requires:!tour&&id>1?[id-1]:[]})));
  }
  for(const s of localSecrets(p,p.bounds,[]))add(p.id+'/secrets',access,s.id,s.look,s.clue,true);
  for(const [i,s] of errandFor(p).steps.entries())add(p.id+'/errand',access,i,s.name,s.clue,true,{requires:i?[i-1]:[]});
  for(const [i,s] of windowsFor(p).entries())add(p.id+'/choir',access,i,'Cuckoo',s.clue,true);
  for(const mode of ['daily','shuffle'])for(let i=0;i<(mode==='daily'?365:50);i++){
    const seed=mode==='daily'?dailySeed(new Date(Date.UTC(2026,11,21+i)).toISOString().slice(0,10)):i;
    const m=makeHunt(p,mode,seed,600);
    assert.deepEqual(uniqueProblems(m.figures,m.targets),[]);
    assert.deepEqual(spreadProblems(m.figures,m.targets,p.bounds),[]);
    add(p.id+'/'+mode,mode==='daily'?'free':access,seed,'Generated sample','Uniqueness and spread',false,{seed,rules:'pass'});
  }
}
for(const c of chapters){
  const cards=[...c.targets,c.golden,...c.secrets];
  for(const t of cards){
    const avg=i=>t.polygon.reduce((s,p)=>s+p[i],0)/t.polygon.length;
    assert.equal(pickTarget(cards,avg(0),avg(1),1200,600),t,c.title+' '+t.name);
  }
  solve('storybook/'+c.id,'free',{targets:c.targets.map(t=>t.id),golden:c.golden.id},cards);
}
for(const t of trails){
  const cards=pieces(t);
  assert.ok(existsSync('assets/trails/'+t.id+'.webp'));
  assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
  const found=[];
  for(const c of cards){
    assert.ok(c.x>=c.w/2 && c.x+c.w/2<=t.width && c.y>=c.h/2 && c.y+c.h/2<=t.height);
    for(const other of cards)if(c!==other)assert.ok(Math.abs(c.x-other.x)>(c.w+other.w)/2 ||
      Math.abs(c.y-other.y)>(c.h+other.h)/2,t.title+' '+c.name+' overlaps '+other.name);
    found.push(c.id);
    const status=progress(t,JSON.parse(JSON.stringify({found})));
    assert.equal(status.complete,found.length>=t.targets.length);
    assert.equal(status.rare,c.id===t.rare[0]);
    add(t.id,'full',c.id,c.name,c.clue,c.id===t.rare[0],{requires:[t.requires],rules:'pass',resume:'pass'});
  }
}
console.log(JSON.stringify({revision,count:rows.length,rows},null,2));
