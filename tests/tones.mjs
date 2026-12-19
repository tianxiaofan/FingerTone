import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {compile} from '../src/song/score.mjs'
import {voices} from '../src/song/transport.mjs'
import * as sound from '../src/song/sound.mjs'
const song=JSON.parse(fs.readFileSync('songs/qingtian.json'))
const events=compile(song).flatMap(b=>b.events)
const notes=voices(events,0,1072,64,0)
test('selecting a tone preserves the active loop, tempo and cursor; legacy nylon defaults to natural',()=>{
 assert.equal(typeof sound.selectTone,'function')
 for(const tone of ['steel','meta','natural','nylon',undefined]){
  const state={tone:'natural',tick:75.5,bpm:54,range:[5,7],round:2}
  sound.selectTone(state,tone)
  assert.deepEqual(state,{tone:tone==='steel'||tone==='meta'?tone:'natural',tick:75.5,bpm:54,range:[5,7],round:2})
 }
})
test('Meta selects the correct string and dynamic; other tones share original roots',()=>{
 assert.equal(typeof sound.sampleFor,'function')
 const banks={steel:[{midi:59},{midi:62}],meta:[{s:1,midi:62,layer:2},{s:2,midi:62,layer:1},{s:2,midi:62,layer:2}]}
 for(const tone of ['steel','natural','meta']){
  const take=sound.sampleFor(banks,tone,notes[2],2)
  assert.equal(take,tone==='meta'?banks.meta[2]:banks.steel[1])
 }
})

test('all strings across 67 bars have three distinct real Meta takes',()=>{
 const ctx={}
 for(const path of JSON.parse(fs.readFileSync('src/samples.json')).meta)
  vm.runInNewContext(fs.readFileSync('dist/'+path,'utf8'),ctx)
 const bank=ctx.ftBank.meta
 for(const position of new Set(notes.map(n=>n.s+':'+n.midi))){
  const takes=[1,2,3].map(v=>bank[position+':'+v])
  assert.equal(new Set(takes).size,3,position)
  for(const take of takes){
   const mp3=Buffer.from(take,'base64')
   assert.ok(mp3.length>=12000,position)
   assert.equal(mp3.toString('ascii',0,3),'ID3',position)
  }
 }
})
test('softened B-string attack and dynamics match the approved audition',()=>{
 assert.equal(typeof sound.touch,'function')
 const b=sound.touch(notes[2],song)
 assert.ok(b.strength>1 && b.strength<1.13)
 assert.equal(b.layer,2)
 assert.ok(Math.abs(b.gain/b.strength-.695)<.002)
 assert.ok(Math.abs(b.contact-.912)<.002)
 assert.equal(sound.touch(notes[6],song).layer,1)
})
test('touch is repeatable across speeds and stays inside a one-note loop',()=>{
 assert.equal(typeof sound.touch,'function')
 for(const n of notes){
  const a=sound.touch(n,song)
  assert.ok(a.strength>0 && a.delay>=-.005 && n.at+a.delay>=0 && a.delay<.023)
  assert.ok([1,2,3].includes(a.layer))
 }
 const short=voices(events,11,12,180,0)[0]
 assert.equal(sound.touch(short,song).strength,sound.touch(notes[6],song).strength)
 assert.equal(sound.touch(short,song).delay,0)
})
test('early bass follows the audition but never anticipates the selected loop',()=>{
 assert.equal(sound.touch(notes[4],song).delay,-.00221)
 assert.equal(sound.touch(voices(events,8,10,64,0)[0],song).delay,0)
})
