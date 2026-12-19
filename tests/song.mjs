import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=()=>JSON.parse(fs.readFileSync('songs/qingtian.json'))
test('independent sheet contains all timed notes, not recording anchors',async()=>{
 assert.ok(fs.existsSync('songs/qingtian.json'),'missing song JSON')
 const {compile}=await import('../src/song/score.mjs')
 const bars=compile(read()),events=bars.flatMap(b=>b.events)
 assert.equal(bars.length,67)
 assert.equal(events.length,579)
 assert.equal(events.filter(e=>e.notes.length>1).length,59)
 assert.equal(events[6].tick,11)
 assert.equal(events[6].technique,'H')
 assert.deepEqual(bars[3].events.map(e=>e.tick),[48,50,52,54,56,57,58,60,61,62])
 assert.equal(bars[54].events[4].technique,'S')
 assert.deepEqual(bars[4].events[4].notes,[[3,0],[5,3]])
 assert.equal(bars[66].end,1072)
 const bad=read();bad.bars[0].lengths[0]=3
 assert.throws(()=>compile(bad),/第 1 小节/)
})
test('another song builds its own page and category without carrying over the first song',async()=>{
 assert.ok(fs.existsSync('songs/qingtian.json'),'missing song JSON')
 const {generate}=await import('../build.mjs')
 const s=read(), other={...s,id:'demo',title:'A&B',category:'练习曲',bars:s.bars.slice(0,1),sections:[[1,1,'主题']]}
 const output=generate([s,other])
 assert.match(output['index.html'],/href="demo.html"/)
 assert.match(output['index.html'],/练习曲/)
 assert.match(output['demo.html'],/A&amp;B/)
 assert(!output['demo.html'].includes('晴天'))
 assert.throws(()=>generate([s,s]))
 assert.throws(()=>generate([{...s,id:'tuner'}]))
})
