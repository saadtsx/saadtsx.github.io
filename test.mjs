import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {classify} from './data/desk.mjs'
import {renderBeat} from './beat.mjs'
test('Touchline renders four bars and four audible pads within full scale',()=>{
 for(const rate of [44100,48000]){
  const sounds=renderBeat(rate)
  assert.equal(sounds.length,5)
  assert.equal(sounds[0].length,Math.round(16*60*rate/124))
  for(const sound of sounds){
   assert(sound.every(x=>Math.abs(x)<=1))
   assert(sound.some(x=>Math.abs(x)>.02))
  }
 }
})
const read = name => JSON.parse(readFileSync('data/'+name+'.json'))
test('ParcelQueue trace and daily aggregates',()=>{
 const run=read('run')
 assert.equal(run.days.length,61)
 assert.equal(run.days.reduce((n,d)=>n+d.events,0),10000)
 assert.equal(run.events,run.receipts)
 assert.equal(run.hits['200'],10001)
 assert.equal(run.p95_ms,47.29)
 assert.equal(run.recovery_seconds,3.078)
 assert.deepEqual(run.trace.attempts.map(a=>a.outcome),['expired','200'])
})
test('Checklane baseline, candidate and paired cases',()=>{
 const cases=read('cases')
 assert.equal(new Set(cases.map(c=>c.id)).size,120)
 assert.equal(cases.filter(c=>c.before==='pass').length,89)
 assert.equal(cases.filter(c=>c.after==='pass').length,93)
 assert.equal(cases.filter(c=>c.before!==c.after).length,4)
})
test('Ajeeb recovery and stale data',()=>{
 const replay=read('order-replay')
 for(const field of ['recoveredFromQuery','duplicateRowsReplayed','staleRowsReplayed','finalDelivered','missedWhileDisconnected']) assert.equal(replay[field],500)
})
test('TraceDesk development questions',()=>{
 const model=read('model'), cases=read('results')
 assert.equal(cases.length,30)
 for(const c of cases) assert.equal(classify(model,c.question),c.expected,c.question)
})
test('TraceDesk limitation shown in the article',()=>{
 assert.equal(classify(read('model'),'What does the warranty exclude?'),'warrantyInformation')
})

test('HELM replay retains 537 published matches and recovers 237 more',()=>{
 const marks=JSON.parse(readFileSync(new URL('./data/helm.json',import.meta.url),'utf8'))
 assert.match(marks,/^[01+]{1000}$/)
 assert.equal([...marks].filter(m=>m==='1').length,537)
 assert.equal([...marks].filter(m=>m==='+').length,237)
})
