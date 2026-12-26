import assert from 'node:assert/strict'
import {advance,start} from '../../../play/brain-games/ports/hus.js'

export default function checkHus(){
  // These legal positions lost two and five seeds at the relay limit.
  for(const [move,own,rival] of [
    [6,[4,1,4,1,0,1,2,3,2,1,0,7,0,2,1,0],[0,2,2,1,0,0,0,1,0,2,2,0,1,2,5,1]],
    [15,[3,2,1,2,4,0,7,1,5,6,3,4,1,2,1,2],[0,0,0,0,0,0,0,0,0,0,1,0,0,0,2,1]],
  ]){
    const next=advance({...start('local'),sides:[own,rival]},move)
    assert.equal(next.turn,1)
    assert.equal(next.sides.flat().reduce((a,b)=>a+b,0),48)
  }
}
