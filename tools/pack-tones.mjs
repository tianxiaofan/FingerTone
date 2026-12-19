import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

// Encode to a seekable file so the MP3 encoder records its delay and padding.
const work=fs.mkdtempSync(path.join(os.tmpdir(),'ft-tone-'))
const tmp=path.join(work,'sample.mp3')
function encode(raw,rate){
 execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
  '-codec:a','libmp3lame','-b:a','96k','-write_xing','1',tmp],{input:raw})
 const out=fs.readFileSync(tmp)
 fs.unlinkSync(tmp)
 return out.toString('base64')
}
const files={steel:[],meta:[]}
fs.mkdirSync('dist/banks',{recursive:true})
function pack(name,items,rate){
 let chunk={},size=0
 function flush(){
  const js='globalThis.ftBank??={};Object.assign(globalThis.ftBank.'+name+'??={},'+JSON.stringify(chunk)+');\n'
  const hash=createHash('sha256').update(js).digest('hex').slice(0,16)
  const file='banks/'+name+'.'+hash+'.js'
  fs.writeFileSync('dist/'+file,js)
  files[name].push(file)
  chunk={};size=0
 }
 for(const [key,data] of items){
  const encoded=encode(data,rate)
  if(size+encoded.length>710000)flush()
  chunk[key]=encoded;size+=encoded.length
 }
 if(size)flush()
}
const steel=fs.readFileSync('steel.pcm')
if(steel.length!==2560000)throw Error('invalid steel bank')
pack('steel',[42,43,48,50,52,55,59,62,64,69].map((note,i)=>[note,steel.subarray(i*256000,(i+1)*256000)]),32000)
const meta=JSON.parse(fs.readFileSync('private/meta.json','utf8'))
pack('meta',Object.entries(meta).map(([key,data])=>[key,Buffer.from(data,'base64')]),24000)
fs.rmdirSync(work)
fs.writeFileSync('src/samples.json',JSON.stringify(files,null,2)+'\n')
