import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import worker from './worker.mjs'

test('review authentication fails closed, rotates and never caches access',async()=>{
  const code=randomBytes(16).toString('hex')
  const digest=key=>createHash('sha256').update(key).digest('hex')
  const call=(body,hash,method='POST')=>worker.fetch(new Request('https://example.org/v1/session',{
    method,headers:{'content-length':String(body?.length ?? 0)},body
  }),{REVIEW_DIGEST:hash})
  assert.equal((await call(code)).status,503)
  assert.equal((await call(undefined,digest(code),'GET')).status,404)
  assert.equal((await call('short',digest(code))).status,403)
  assert.equal((await call(code,digest('rotated'))).status,403)
  const response=await call(code,digest(code))
  assert.equal(response.status,204)
  assert.equal(response.headers.get('cache-control'),'no-store')
})
