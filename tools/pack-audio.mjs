// Pack mono signed 16-bit little-endian PCM at 24 kHz into static assets.
// Classic scripts keep the score usable from file:// without a fetch server.
import fs from 'node:fs'
const data=fs.readFileSync(process.argv[2])
if(data.length!==5924432*2)throw Error('Expected 5924432 mono samples at 24 kHz')
fs.mkdirSync('dist/audio',{recursive:true})
const size=750000
for(let start=0;start<data.length;start+=size){
 const id=String(start/size).padStart(2,'0')
 const chunk=data.subarray(start,start+size).toString('base64')
 fs.writeFileSync('dist/audio/'+id+'.js',"(globalThis.ftRecording??=[]).push('"+chunk+"')\n")
}
