import assert from 'node:assert/strict'
import test from 'node:test'
import '../dist/music.js'
const {pitch,midi,scale,beat,matches,roundOfNotes}=globalThis.FT
test('standard strings plus 5th fretboard C, all major keys',()=>{
 assert.equal(midi(5,3),48)
 assert.deepEqual([6,5,4,3,2,1].map(s=>midi(s,0)),[40,45,50,55,59,64])
 assert.deepEqual(scale(0),['C','D','E','F','G','A','B'])
 assert.deepEqual(scale(6),['F♯','G♯','A♯','B','C♯','D♯','E♯'])
 for(let k=0;k<12;k++)assert.equal(new Set(scale(k)).size,7)
 assert.equal(beat(120),0.5)
})
test('recognize six strings and reject silence and very weak hum',()=>{
 assert.equal(pitch(new Float32Array(4096),48000),null)
 for(const sr of [44100,48000])for(const f of [82.407,110,146.832,196,246.94,329.628]){
  const samples=Float32Array.from({length:4096},(_,i)=>.15*Math.sin(2*Math.PI*f*i/sr)+.08*Math.sin(4*Math.PI*f*i/sr))
  assert(Math.abs(pitch(samples,sr)-f)<.5)
  assert.equal(pitch(samples.map(x=>x*.005),sr),null)
 }
})
test('manual or microphone targets must include octave; no consecutive duplicates',()=>{
 assert(matches(130.81,48));assert(!matches(261.63,48))
 const q=roundOfNotes()
 assert.equal(q.length,100)
 assert(q.every((n,i)=>n!==q[i-1]&&[48,50,52,53,55,57,59,60].includes(n)))
})
test('higher octave sound waves cannot be folded into first-position answers',()=>{
 for(const sr of [44100,48000])for(const n of [...FT.beginner,64]){
  const f=FT.hz(n+12)
  const sample=Float32Array.from({length:4096},(_,i)=>.1*Math.sin(2*Math.PI*f*i/sr)+.05*Math.sin(4*Math.PI*f*i/sr))
  const measured=pitch(sample,sr)
  assert(!matches(measured,n),f+' detected as '+measured)
  assert(Math.abs(measured-f)<1)
 }
})
