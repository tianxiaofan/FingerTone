// A score can supply [onset offset in ms, strength] for individual attacks.
// The fallback uses the score grid, not wall time: looping and BPM changes
// repeat the same gesture instead of randomising the student's reference.
export function touch(n,song){
 const j=n.tick%(song.beats*4),s=n.s
 const wave=Math.sin(n.tick*2.34+s*4.73)
 const accent=j===0?1.08:j%4===0?1.02:j%2===0?.88:.76
 const [ms,strength]=song.touch?.[n.tick+':'+s]??[
  (j?4+wave*2:0)+(n.upper?7:0)+(n.technique?2:0),
  (accent+.035*wave+.04*Math.sin(n.tick*.1))*(s<=2?1.08:s>=5?.91:1)*(n.technique?.79:1)
 ]
 const layer=n.technique||strength<.81?1:strength>(s===2?1.28:1.15)?3:2
 const gain=strength*[0,1,1.04,.89,.83,.87,1.09][s]*(s===2?10**(-3.5/20):1)
 const contact=s===2&&!n.technique&&!n.age?10**(-.8/20):1
 return {strength,layer,gain,contact,delay:n.at===0?0:Math.max(-n.at,ms/1000)}
}
// Requests for the two TimGM voices share the same decoded buffers.
export function toneStore(fetchBank){
 const banks={},pending=new Map()
 let serial=0
 async function request(tone){
  const token=++serial
  const key=tone==='meta'?'meta':'steel'
  if(!banks[key]){
   if(!pending.has(key)){
    pending.set(key,fetchBank(key).then(bank=>{banks[key]=bank}).finally(()=>pending.delete(key)))
   }
   try{await pending.get(key)}
   catch(error){if(token===serial)throw error}
  }
  return token===serial?tone:null
 }
 return {request,banks}
}

function injectBank(path){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  const timer=setTimeout(()=>finish(false),30000)
  function finish(ok){
   clearTimeout(timer)
   script.remove()
   if(ok)resolve()
   else reject(Error('无法载入音色，请重试'))
  }
  script.src=path
  script.onerror=()=>finish(false)
  script.onload=()=>finish(true)
  document.head.append(script)
 })
}
async function loadTone(ctx,name){
 const count=name==='meta'?60:10
 if(Object.keys(globalThis.ftBank?.[name]||{}).length!==count)
  await Promise.all(ftAssets[name].map(injectBank))
 const takes=Object.entries(globalThis.ftBank[name])
 if(takes.length!==count)throw Error('音色数据不完整')
 const bank=[]
 // Bound simultaneous decoders on phones.
 for(let i=0;i<takes.length;i+=4){
  const decoded=await Promise.all(takes.slice(i,i+4).map(async ([key,data])=>{
   const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))
   const buf=await ctx.decodeAudioData(bytes.buffer)
   if(name==='steel')return {midi:Number(key),buf}
   const [s,midi,layer]=key.split(':').map(Number)
   return {s,midi,layer,buf}
  }))
  bank.push(...decoded)
 }
 delete globalThis.ftBank[name]
 return bank
}
const toneNames=['steel','natural','meta']
export function selectTone(state,name){
 state.tone=toneNames.includes(name)?name:'natural'
}
export function sampleFor(banks,tone,n,layer){
 const bank=tone==='meta'?banks.meta.filter(v=>v.s===n.s&&v.layer===layer):banks.steel
 return bank.reduce((a,b)=>Math.abs(n.midi-a.midi)<=Math.abs(n.midi-b.midi)?a:b)
}
function pluck(ctx,bus,banks,n,time,level,tone,gesture){
 const meta=tone==='meta',expressive=tone!=='steel'
 const root=sampleFor(banks,tone,n,gesture.layer)
 const delay=expressive?gesture.delay:0
 time+=delay
 const src=ctx.createBufferSource(),amp=ctx.createGain()
 src.buffer=root.buf
 const ratio=2**((n.midi-root.midi)/12)
 const skip=(n.technique ? (meta?.045:.034) : 0)+n.age*ratio
 const len=Math.min(n.until-n.at-delay,(src.buffer.duration-.01-skip)/ratio)
 if(len<.012)return
 if(n.technique==='S'&&n.from!=null&&n.age===0){
  src.playbackRate.setValueAtTime(2**((n.from-root.midi)/12),time)
  src.playbackRate.exponentialRampToValueAtTime(ratio,time+Math.min(.09,len/2))
 }else src.playbackRate.value=ratio
 const accent=expressive?gesture.strength:n.technique ? .7 : n.tick%8===0?1.04:n.tick%4===0?.96:.84
 // Match the audition's relative loudness. Meta PCM has 0.1 RMS at the onset.
 const strength=level*(meta?gesture.gain:Math.exp(-.89*n.age)*accent*[0,1.1,1.18,.94,.98,.95,.86][n.s]*.392)
 const release=Math.min(len*.35,expressive?.056:.023)
 const attack=skip?.005:.001
 const contact=meta?gesture.contact:1
 amp.gain.setValueAtTime(0,time)
 amp.gain.linearRampToValueAtTime(strength*contact,time+attack)
 if(meta){
  if(contact<1){
   amp.gain.setValueAtTime(strength*contact,time+Math.min(.025,(len-release)/2))
   amp.gain.linearRampToValueAtTime(strength,time+Math.min(.085,len-release))
  }
  amp.gain.setValueAtTime(strength,time+len-release)
 }else amp.gain.exponentialRampToValueAtTime(strength*Math.exp(-len*.89),time+len-release)
 amp.gain.linearRampToValueAtTime(0,time+len)
 const pan=ctx.createStereoPanner()
 pan.pan.value=(3.6-n.s)*.05
 if(tone==='natural'||(meta&&n.technique)){
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.Q.value=-3
  filter.frequency.value=n.technique?2150:Math.max(2500,Math.min(9900,3700+(accent-.75)*9400))
  src.connect(filter).connect(amp)
 }else src.connect(amp)
 amp.connect(pan).connect(bus)
 src.start(time,skip);src.stop(time+len+.002)
 return src
}
function clickBeat(ctx,bus,t,down){
 const osc=ctx.createOscillator(),amp=ctx.createGain()
 osc.frequency.value=down?1300:920
 amp.gain.setValueAtTime(.18,t);amp.gain.exponentialRampToValueAtTime(.0001,t+.05)
 osc.connect(amp).connect(bus)
 osc.start(t);osc.stop(t+.055)
 return osc
}
