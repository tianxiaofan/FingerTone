import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import {compile} from '../src/song/score.mjs'
const song=JSON.parse(fs.readFileSync('songs/qingtian.json'))
const bars=compile(song),events=bars.flatMap(b=>b.events)
const engine=()=>import('../src/song/transport.mjs')
test('continuous range fills gaps in either direction and shortens ends',async()=>{
 const {selection}=await engine()
 for(const [range,n,expected] of [[null,5,[5,5]],[[5,5],9,[5,9]],[[9,9],5,[5,9]],[[5,9],9,[5,8]],[[5,9],5,[6,9]]]){
  assert.deepEqual(Array.from(selection(range,n)),expected)
 }
})
test('meter, selected boundaries, count-in and capped acceleration',async()=>{
 const {cycle,bounds}=await engine()
 assert.deepEqual(bounds(bars,[5,9]),[64,144])
 assert.deepEqual(bounds(bars,[5,6],[6,1]),[76,84])
 const settings={bpm:64,target:75,ramp:true,beats:4,gap:'0',mode:'listen'}
 assert.equal(cycle(settings,0,16,0).duration,3.75)
 assert.equal(cycle(settings,0,16,3).bpm,69)
 assert.equal(cycle(settings,0,16,9).bpm,75)
 const d=cycle({...settings,gap:'beat',mode:'alternate'},0,16,1)
 assert.equal(d.wait,3.75);assert(d.quiet)
})
test('BPM only changes onset spacing; preserves simultaneous strings and hammer pitch',async()=>{
 const {voices}=await engine()
 for(const bpm of [40,100]){
  const notes=voices(events,0,80,bpm,0)
  assert.deepEqual(notes.slice(0,3).map(n=>n.midi),[52,55,62])
  assert.equal(notes[1].at,30/bpm)
  assert.equal(notes[6].technique,'H')
  assert.equal(notes[6].midi,52)
  assert.deepEqual(notes.filter(n=>n.tick===72).map(n=>n.midi),[55,48])
 }
 assert.equal(voices(events,11,12,64,0).length,1)
 assert.equal(voices(events,0,1072,64,0).length,640)
})
test('no recording or file imports and player bundle can be parsed offline',()=>{
 const page=fs.readFileSync('dist/qingtian.html','utf8')
 assert.doesNotMatch(page,/type="file"|audio\/\d+\.js|教学原声/)
 new vm.Script(fs.readFileSync('dist/practice.js','utf8'))
 const ctx={}
 for(const path of JSON.parse(fs.readFileSync('src/samples.json')).steel)
  vm.runInNewContext(fs.readFileSync('dist/'+path,'utf8'),ctx)
 assert.deepEqual(Object.keys(ctx.ftBank.steel).map(Number),[42,43,48,50,52,55,59,62,64,69])
 for(const value of Object.values(ctx.ftBank.steel))assert.equal(Buffer.from(value,'base64').toString('ascii',0,3),'ID3')
})
test('resume during a sustained bass preserves its pitch, sample age and remaining time',async()=>{
 const {voices}=await engine()
 const last=voices(events,1057,1072,30,0,1056,64)
 assert.equal(last.length,1)
 assert.equal(last[0].midi,43)
 assert.equal(last[0].age,15/64)
 assert.equal(last[0].at,0)
 assert.equal(last[0].until,7.5)
})
test('two tempo changes keep real elapsed seconds on the same bass',async()=>{
 const {voices}=await engine()
 const bass=voices(events,1060,1072,120,0,1056,30)
 assert.equal(bass[0].age,2)
 const again=voices(events,1064,1072,64,0,1056,120,{from:1060,notes:bass})
 assert.equal(again[0].age,2.5)
 assert.equal(again[0].until,1.875)
})
test('slide loop begins on the preceding pitch without replaying the preceding attack',async()=>{
 const {voices}=await engine()
 const slide=voices(events,258,260,64,0)
 assert.equal(slide.length,1)
 assert.equal(slide[0].from,52)
 assert.equal(slide[0].midi,54)
})
test('rests never reopen the decay of a damped note',async()=>{
 const {voices}=await engine()
 const sound=voices([{notes:[[4,0]],tick:0,units:2},{notes:[],tick:2},{notes:[],tick:4}],0,8,60,0)
 assert.equal(sound[0].until,.5)
})
test('dragged progress is not overwritten by the audio clock',async()=>{
 const {progressValue}=await engine()
 assert.equal(progressValue(14.2,true,72),72)
 assert.equal(progressValue(14.2,false,72),14)
})
