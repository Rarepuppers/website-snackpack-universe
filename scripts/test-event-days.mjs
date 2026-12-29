import assert from 'node:assert/strict';
import {test} from 'node:test';
import {eventDays} from './event-days.mjs';

test('a one-day Sydney request covers the full calendar day',()=>{
  assert.deepEqual(eventDays('2026-12-28','2026-12-28'),{
    start:'2026-12-27T13:00:00Z',end:'2026-12-28T12:59:59Z'
  });
});
test('subranges meet exactly across daylight saving transitions',()=>{
  for(const [date,next,hours] of [['2026-04-05','2026-04-06',25],['2026-10-04','2026-10-05',23]]){
    const {start,end}=eventDays(date,date);
    assert.equal(Date.parse(end)+1000-Date.parse(start),hours*3600000);
    assert.equal(Date.parse(end)+1000,Date.parse(eventDays(next,next).start));
  }
});
