import {bars} from '../src/song/score.mjs'
import {Transport,selection} from '../src/song/transport.mjs'
import {synth,extractPCM} from '../src/song/sound.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
test('all attacks, chord changes and slide survive export',()=>{
 assert.equal(bars.length,67)
 assert.equal(bars.flatMap(b=>b.events).length,579)
 assert.equal(bars[54].events[4].technique,'S')
 const html=readFileSync('dist/qingtian.html','utf8')
 assert(html.length<180000)
 new vm.Script(html.match(/<script>([\s\S]+?)<\/script>/)[1])
})
test('only contiguous measures; 5th measure attack 7 through 6th measure attack 2',()=>{
 assert.deepEqual(selection(null,5),[5,5])
 assert.equal(selection([5,5],7),false)
 const m=new Transport()
 m.selectNotes(5,6,6,1)
 assert(Math.abs(m.end-m.start-1.826)<.00001)
 m.speed=.6
 assert.equal(m.position(m.period*10).round,10)
 assert(Math.abs(m.position(m.period*10).t-17.881)<.0001)
})
test('works without an audio download and rejects unrelated HTML',()=>{
 const wave=synth(1)
 assert(wave.subarray(7700,9000).some(x=>Math.abs(x)>.04))
 assert(wave.subarray(244100*24,244500*24).some(x=>Math.abs(x)>.04))
 assert.throws(()=>extractPCM('<script>throw Error()</script>'))
})
test('render a practice loop without allocating an entire recording',()=>{
 const m=new Transport()
 m.select(5,5);m.speed=.6
 const wave=synth(.6,m.start,m.end)
 assert.equal(wave.length,m.frames)
 assert(wave.slice(1200,2600).some(v=>Math.abs(v)>.05))
})
test('leaving a loop stops alternate playback and resets its count-in',()=>{
 for(const leave of [m=>m.seek(7),m=>{m.loop=false},m=>{m.loop=false;m.seek(1)}]){
  const m=new Transport()
  m.select(5,6);m.mode='alternate';m.gap='beat'
  assert(m.position(m.period+0.1).quiet)
  leave(m)
  assert.equal(m.mode,'listen')
  assert.equal(m.wait,0)
  assert.equal(m.loop,false)
 }
})

test('offline player starts with all the calibrated recording samples, in order',async()=>{
 const {createHash}=await import('node:crypto')
 const html=readFileSync('dist/qingtian.html','utf8')
 const context=vm.createContext({atob})
 for(const [,src] of html.matchAll(/<script src="([^"]+)"><\/script>/g)){
  vm.runInContext(readFileSync('dist/'+src,'utf8'),context)
 }
 const code=html.match(/<script>([\s\S]+?)<\/script>/)[1]
 vm.runInContext(code.slice(0,code.indexOf('function sequence(')),context)
 const audio=vm.runInContext('pcm',context)
 assert.equal(audio?.length,5924432)
 const bytes=Buffer.alloc(audio.length*2)
 audio.forEach((v,i)=>bytes.writeInt16LE(v*32768,i*2))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'df07b78556c2b4c045751a365c0bc26c9cd158063e8a508a403de9c16fa280ab')
})
