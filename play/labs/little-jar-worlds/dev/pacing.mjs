import assert from 'node:assert/strict';
import {gardenPacing} from '../pacing.js';

for(const hz of [60,90,120]){
  for(const covered of [true,false]){
    const idle=gardenPacing(0);
    let updates=0;
    for(let i=0;i<2*hz;i++){
      const t=7000+i*1000/hz;
      if(idle.draw(t,false,covered)&&idle.refreshShadow(t))updates++;
    }
    assert.equal(updates,covered?20:30);
    assert.ok(idle.draw(8999,true,covered)&&idle.refreshShadow(8999));
    assert.ok(idle.draw(12000,false,covered)&&idle.refreshShadow(12000));
  }
  const phone=gardenPacing(0);
  let idleFrames=0,shadowFrames=0;
  for(let i=0;i<10*hz;i++){
    const now=7000+i*1000/hz;
    if(phone.draw(now,false,false,true)){
      idleFrames++;
      if(phone.refreshShadow(now))shadowFrames++;
    }
  }
  assert.equal(idleFrames,200);
  assert.equal(shadowFrames,100);
  assert.ok(phone.draw(16990,true,false,true));
  assert.ok(!phone.limited);
  phone.wake(17000);
  for(let i=0;i<hz;i++)assert.ok(phone.draw(17000+i*1000/hz,false,false,true));
  const reduced=gardenPacing(0);
  let ticks=0,paints=0;
  for(let i=0;i<2*hz;i++){
    const now=7000+i*1000/hz;
    if(reduced.draw(now,false,false)){
      ticks++;
      if(reduced.paint(now,true))paints++;
    }
  }
  assert.equal(ticks,60);
  assert.equal(paints,10);
  assert.ok(reduced.draw(9000,false,false)&&reduced.paint(9000,true));
  assert.ok(reduced.paint(9001,false));
  reduced.wake(9002);
  assert.ok(reduced.draw(9002,false,false)&&reduced.paint(9002,true));
  const clock=gardenPacing(0);
  const count=(start,seconds,interactive=false,covered=false)=>{
    let draws=0;
    for(let i=0;i<hz*seconds;i++)
      if(clock.draw(start+i*1000/hz,interactive,covered))draws++;
    return draws;
  };
  assert.equal(count(0,7),7*hz);
  assert.equal(count(7000,10),300);
  assert.equal(count(17000,10,false,true),200);
  assert.equal(clock.limited,true);
  clock.wake(27000);
  assert.equal(count(27000,1),hz);
  assert.equal(clock.limited,false);
  assert.equal(count(28000,4,true),4*hz);
  assert.equal(clock.draw(32000,false,false),true);
  assert.equal(clock.draw(32004,false,false),false);
  assert.equal(clock.draw(32005,true,false),true);
  assert.equal(clock.draw(35000,false,false),true);
  assert.equal(clock.draw(50000,false,false),true);
  assert.equal(clock.draw(50004,false,false),false);
  console.log(hz+' Hz startup, idle, overlay, wake, interaction and stall passed');
}
