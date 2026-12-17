import {bars} from './score.mjs'
const sampleRate=24000
const lengthPCM=5924432

// Only read the known inline audio payload. Never evaluate the selected file.
export function extractPCM(html){
 const prefix="const pcm=unpack('",p=html.indexOf(prefix)
 if(p<0)throw Error('未找到全曲音频')
 const i=p+prefix.length,j=html.indexOf("')",i)
 if(j-i!==Math.ceil(2*lengthPCM/3)*4)throw Error('音轨长度不符')
 return unpackAudio(html.slice(i,j))
}

export function unpackAudio(base64){
 const s=atob(base64)
 if(s.length!==lengthPCM*2)throw Error('音轨不完整')
 const wave=new Float32Array(lengthPCM)
 for(let k=0;k<wave.length;k++)wave[k]=((s.charCodeAt(k*2)+(s.charCodeAt(k*2+1)<<8))<<16>>16)/32768
 return wave
}

export async function decodeTrack(file){
 if(file.size>120*1024*1024)throw Error('请选择 120 MB 以内的文件')
 if(/\.html?$/i.test(file.name))return extractPCM(await file.text())
 const ac=new OfflineAudioContext(1,1,sampleRate)
 const buffer=await ac.decodeAudioData(await file.arrayBuffer())
 if(Math.abs(buffer.duration-lengthPCM/sampleRate)>.5)throw Error('请选择同版全曲（约 4:07）')
 const wave=new Float32Array(lengthPCM)
 for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c)
   for(let k=0;k<Math.min(wave.length,data.length);k++)wave[k]+=data[k]/buffer.numberOfChannels
 }
 return wave
}

// Render matched attacks without transposing the guitar when practice speed changes.
export function synth(speed,from=0,to=lengthPCM/sampleRate){
 const frame=t=>Math.round(t*sampleRate/speed)
 const wave=new Float32Array(frame(to)-frame(from))
 const plucks=new Map()
 const open=[0,64,59,55,50,45,40]
 const until=Array(7).fill(wave.length)
 for(const e of bars.flatMap(b=>b.events).reverse()){
  if(e.time<from||e.time>=to)continue
  const start=frame(e.time)-frame(from)
  for(const [s,f] of e.notes){
   const stop=Math.min(until[s],start+sampleRate*2.1)
   until[s]=start
   const hzNote=440*2**((open[s]+f-69)/12)
   const cycle=2*Math.PI*hzNote/sampleRate
   const gain=(e.technique ? .17 : .23)/Math.sqrt(e.notes.length)
   const key=hzNote+(e.technique==="S"?"slide":"normal")
   if(!plucks.has(key)){
   const pluck=new Float32Array(sampleRate*2.1)
   let phase=0,env=1,bright=1
   const decay=Math.exp(-2.4/sampleRate)
   for(let k=0;k<pluck.length;k++){
    phase+=cycle*(e.technique==='S'?1-.11*Math.max(0,1-k/1300):1)
    pluck[k]=env*Math.min(1,k/85)*(Math.sin(phase)+bright*(.44*Math.sin(phase*2)+.24*Math.sin(phase*3)+.10*Math.sin(phase*5)))
    bright*=.99981
    env*=decay
   }
   plucks.set(key,pluck)
   }
   const sample=plucks.get(key)
   for(let i=start;i<stop;i++)wave[i]+=sample[i-start]*gain*Math.min(1,(stop-i)/360)
  }
 }
 for(let i=0;i<wave.length;i++)wave[i]=wave[i]*1.35/(1+Math.abs(wave[i])*.65)
 return wave
}
