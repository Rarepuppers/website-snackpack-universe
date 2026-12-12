import { BATTLE_IDS } from '../data/content.js';
import { createBattle } from '../engine.js';
import { showBoard } from '../render3d.js';

const select=document.querySelector('#battle');
const canvas=document.querySelector('#preview');
const status=document.querySelector('#gallery-status');
let board,token=0;
async function show() {
  const id=++token;
  status.textContent='Loading the diorama…';
  board?.dispose();
  const response=await fetch(`../data/battles/${select.value}.json`);
  if (!response.ok) throw new Error('Battle unavailable');
  const game=createBattle(await response.json(),11);
  game.order({type:'build',plotId:game.battle.plots[2].id,tower:'archer'});
  game.order({type:'build',plotId:game.battle.plots[4].id,tower:'barracks'});
  const live=await showBoard(canvas,game,{
    high:true,patterns:true,fallback(){},base:'../',
    onFallback(){status.textContent='WebGL rendering unavailable on this device.'},
  });
  if(id!==token) {
    live.dispose();
    return;
  }
  board=live;
  board.draw(game.state,null);
  if (board.metrics) {
    const result=board.metrics();
    status.textContent=`${result.triangles.toLocaleString()} triangles · ${result.calls} draw calls`;
  }
}
select.innerHTML=BATTLE_IDS.map(id=>`<option>${id}</option>`).join('');
select.addEventListener('change',()=>void show());
await show();
