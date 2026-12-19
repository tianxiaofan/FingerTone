import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
import * as sound from '../src/song/sound.mjs'

test('hash-named banks retain 10 steel roots and 60 Meta takes in compressed form',()=>{
 assert.ok(fs.existsSync('src/samples.json'),'no compressed sample index')
 const assets=JSON.parse(fs.readFileSync('src/samples.json'))
 for(const [name,count,limit] of [['steel',10,800000],['meta',60,5000000]]){
  let total=0
  const ctx={}
  for(const file of assets[name]){
   const source=fs.readFileSync('dist/'+file)
   const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
   assert.ok(file.startsWith('banks/')&&file.endsWith('.'+hash+'.js'))
   total+=source.length
   vm.runInNewContext(source.toString(),ctx)
  }
  assert.equal(Object.keys(ctx.ftBank[name]).length,count)
  assert.ok(total<limit,name+' request budget: '+total)
 }
})
test('default, repeat and rapid Meta requests share downloads and ignore stale results',async()=>{
 assert.equal(typeof sound.toneStore,'function')
 const calls=[]
 let done
 const store=sound.toneStore(async name=>{
  calls.push(name)
  if(name==='meta')await new Promise(resolve=>{done=resolve})
  return [name]
 })
 assert.equal(calls.length,0)
 assert.equal(await store.request('natural'),'natural')
 assert.equal(await store.request('steel'),'steel')
 assert.deepEqual(calls,['steel'])
 const first=store.request('meta'),second=store.request('meta')
 assert.equal(await store.request('natural'),'natural')
 done()
 assert.equal(await first,null)
 assert.equal(await second,null)
 assert.equal(await store.request('meta'),'meta')
 assert.deepEqual(calls,['steel','meta'])
})
test('failed Meta download allows retry and keeps the basic bank playable',async()=>{
 assert.equal(typeof sound.toneStore,'function')
 let failed=false
 const store=sound.toneStore(async name=>{
  if(name==='meta'&&!failed){failed=true;throw Error('network')}
  return [name]
 })
 await store.request('natural')
 await assert.rejects(store.request('meta'),/network/)
 assert.deepEqual(store.banks.steel,['steel'])
 assert.equal(await store.request('meta'),'meta')
})
