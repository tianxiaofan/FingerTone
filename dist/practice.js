'use strict';
const ftAssets={"steel":["banks/steel.c2b3e09b91cef1f9.js"],"meta":["banks/meta.9b5ff14c0f066a05.js","banks/meta.902e9f9750873ffa.js","banks/meta.bc87af8ba7a8fe97.js","banks/meta.636d38d3077baac3.js","banks/meta.e11d6173a5e6ef1e.js","banks/meta.4f5eed411d616592.js","banks/meta.406acf35a4eb67c8.js"]};
function compile(song){
 const {beats,bars,sections,capo=0,bpm}=song
 if(!Number.isInteger(beats)||beats<2||beats>6||!Number.isInteger(capo)||capo<0||capo>12||
   !Number.isInteger(bpm)||bpm<30||bpm>180||!bars.length||!sections.length)throw Error('曲谱参数有误')
 let first=1
 for(const [a,b,label] of sections){
  if(a!==first||!Number.isInteger(b)||b<a||!label)throw Error('段落需连续')
  first=b+1
 }
 if(first!==bars.length+1)throw Error('段落不完整')
 let tick=0,ordinal=0
 return bars.map(({tab,lengths,chords},j)=>{
  const bar=j+1,start=tick
  function check(ok){if(!ok)throw Error('第 '+bar+' 小节：请检查拍数、品位和换和弦位置')}
  const tokens=tab.trim().split(/\s+/)
  check(lengths.length===tokens.length&&chords[0]?.[0]===0)
  const grids=chords.map(([idx,name,frets,fingers],k)=>{
   check(Number.isInteger(idx)&&idx<tokens.length&&(!k||idx>chords[k-1][0])&&name&&/^[x0-9]{6}$/.test(frets)&&/^[0-4]{6}$/.test(fingers))
   return {idx,shape:[name,frets,fingers]}
  })
  const events=tokens.map((token,index)=>{
   const units=lengths[index],technique=token.match(/^[HPS]/)?.[0]
   check(Number.isInteger(units)&&units>0)
   const notes=token==='-'?[]:token.replace(/^[HPS]/,'').split('+').map(n=>{
    check(/^[1-6]:\d{1,2}$/.test(n))
    const [s,f]=n.split(':').map(Number)
    check(f<=24)
    return [s,f]
   })
   check(new Set(notes.map(n=>n[0])).size===notes.length)
   const event={index,bar,ordinal:ordinal++,tick,units,notes,technique,chord:grids.findLastIndex(g=>g.idx<=index)}
   tick+=units
   return event
  })
  check(tick-start===beats*4)
  return {start,end:tick,events,chords:grids}
 })
}

const escapeLabel=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
function grid([name,frets,fingers],x,k){
 name=escapeLabel(name)
 const rows=Math.max(3,...[...frets].map(f=>+f||0)),step=Math.min(12,52/rows)
 return `<g data-chord="${k}" transform="translate(${Math.min(411,Math.max(48,x))} 0)" role="button" tabindex="0" aria-label="从 ${name} 开始"><rect x="-38" y="3" width="76" height="98" rx="9" class="box"/><text y="21" class="name">${name}</text>
 ${seq(rows+1,i=>`<path d="M-25 ${41+i*step}h50" stroke-width="${i?1:2}"/>`)}
 ${seq(6,i=>{
 let u=i*10-25,v=frets[i],y=41+(Number(v)-.5)*step
 return `<path d="M${u} 41v${step*rows}"/>`+(+v>0?`<circle cx="${u}" cy="${y}" r="5.35"/><text x="${u}" y="${y+3.2}" class="finger">${fingers[i]}</text>`:`<text x="${u}" y="36" class="open">${v==='x'?'×':'○'}</text>`)
 })}
 <path d="M0 ${44+step*rows}V96" stroke-dasharray="2 2"/></g>`
}
function render(bars,offset=0){
 return bars.map(({events,chords},j)=>{
 j+=offset
 const dx=404/events.length,X=i=>34+dx*i
 let beams='',i=0,n=0
 for(let beat=0;beat<events.reduce((n,e)=>n+e.units,0)/4;beat++){
  let a=i
  while(i<events.length&&n<4*(beat+1))n+=events[i++].units
  if(a===i)continue
  if(i===a+1&&events[a].units<4)beams+=`<path d="M${X(a)} 225h9" stroke-width="4"/>`
  beams+=`<path d="M${X(a)} 225H${X(i-1)}" stroke-width="4"/>`
  for(let k=a;k<i;k++)if(events[k].units===1){
   if(k+1<i&&events[k+1].units===1)beams+=`<path d="M${X(k)} 218H${X(k+1)}" stroke-width="3"/>`
   else if(k===a||events[k-1].units!==1)beams+=`<path d="M${X(k)} 218h${k===a?10:-10}" stroke-width="3"/>`
  }
 }
 return `<article data-bar="${j+1}" tabindex="0" aria-label="第 ${j+1} 小节">
 <svg viewBox="0 0 448 240">
 <text class="ordinal" x="424" y="24">${String(j+1).padStart(2,"0")}</text>
 ${chords.map(({shape,idx},k)=>grid(shape,X(idx),k)).join('')}
 ${seq(6,i=>`<path class="string" d="M6 ${120+15*i}H442" />`)}
 <path d="M6 120v75M442 120v75" stroke-width="1.7"/>${beams}
 ${events.map(({notes,technique,units},k)=>{
 if(!notes.length)return `<g data-event="${k}"><text x="${X(k)}" y="160">休</text></g>`
 let x=X(k),y=120+(notes[0][0]-1)*15
 return `<g data-event="${k}"><rect x="${x-dx/2}" y="112" width="${dx}" height="118" fill="transparent" class="zone"/><path d="M${x} ${Math.max(...notes.map(n=>105+15*n[0]))+10}V225" stroke-width="1.6"/>
 ${units===3||units===6?'<circle cx="'+(x+8)+'" cy="212" r="2.4"/>':''}
 ${units>=8?'<text x="'+(x+35)+'" y="219" class="tech">延音</text>':''}
 ${technique?`<text class="tech" x="${x-dx/2}" y="112">${technique}</text><path d="M${x-dx+9} ${y-5}q${dx/2-9} -17 ${dx-18} 0" stroke-width="2"/>`:''}
 ${notes.map(([s,f])=>`<g transform="translate(${x} ${105+15*s})"><circle r="10.6" class="disc"/><text y="6.6" class="num">${f}</text></g>`).join('')}</g>`
 }).join('')}</svg></article>`
 }).join('')
}
let last,lit
function paint(e,count){
 const active=!count
 if(last!==e||lit!==active){
  document.querySelectorAll('.current,.ring,.hit').forEach(x=>x.classList.remove('current','ring','hit'))
  let el=document.querySelector('[data-bar="'+e.bar+'"]')
  el.classList.add('current')
  el.querySelectorAll('[data-chord]')[e.chord].classList.add('ring')
  if(active)el.querySelectorAll('[data-event]')[e.index].classList.add('hit')
  lit=active
  last=e
 }
 return e
}

function selection(range,n){
 if(!range)return [n,n]
 const [a,b]=range
 if(n<a)return [n,b]
 if(n>b)return [a,n]
 if(a<b&&n===b)return [a,b-1]
 if(a<b&&n===a)return [a+1,b]
 return [n,n]
}
function bounds(bars,range,indices){
 if(!range)return [0,bars.at(-1).end]
 const a=bars[range[0]-1],b=bars[range[1]-1]
 if(!indices)return [a.start,b.end]
 const left=a.events[indices[0]],right=b.events[indices[1]]
 return [left.tick,right.tick+right.units]
}
function cycle(opts,start,end,round){
 const {bpm:base,target,ramp,gap,beats,mode}=opts
 const bpm=ramp?Math.min(Math.max(base,target),base+5*Math.floor(round/3)):base
 const unit=15/bpm,wait=gap==='beat'?beats*4*unit:Number(gap)
 const quiet=mode==='silent'||(mode==='alternate'&&round%2===1)
 return {bpm,unit,wait,quiet,duration:wait+(end-start)*unit}
}
// The same string cannot sustain two pitches. The next attack damps the last.
function voices(events,start,end,bpm,capo,origin=start,previousBpm=bpm,previous=null){
 const unit=15/bpm,strings=[],prior=[],out=[]
 for(const e of events){

  if(e.tick>=end)break
  const at=(e.tick-start)*unit
  if(!e.notes.length){
   for(const v of strings)if(v)v.until=Math.min(at,v.until)
   strings.length=prior.length=0
  }
  for(const [s,f] of e.notes){
   const midi=[0,64,59,55,50,45,40][s]+f+capo,from=prior[s]
   prior[s]=midi
   if(e.tick<origin)continue
   const prev=strings[s]
   if(prev)prev.until=Math.min(prev.until,at)
   const v={tick:e.tick,at,until:(end-start)*unit,midi,from,technique:e.technique,s,f}
   v.upper=e.notes.some(([other])=>other>s)
   if(f>0&&(s===4||s===5))v.until=Math.min(v.until,at+Math.max(8,e.units)*unit)
   strings[s]=v;out.push(v)
  }
 }
 return out.filter(v=>v.until>0).map(v=>{
  const held=previous&&v.tick<previous.from&&previous.notes.find(p=>p.s===v.s&&p.tick===v.tick)
  v.age=held?held.age+(start-previous.from)*15/previousBpm:Math.max(0,(start-v.tick)*15/previousBpm)
  v.at=Math.max(0,v.at)
  return v
 })
}
function progressValue(t,dragging,value){
 return dragging?value:Math.floor(t)
}

// A score can supply [onset offset in ms, strength] for individual attacks.
// The fallback uses the score grid, not wall time: looping and BPM changes
// repeat the same gesture instead of randomising the student's reference.
function touch(n,song){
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
function toneStore(fetchBank){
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
function selectTone(state,name){
 state.tone=toneNames.includes(name)?name:'natural'
}
function sampleFor(banks,tone,n,layer){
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

const $=s=>document.querySelector(s),ui=new Proxy({},{get:(_,k)=>$('#'+k)})
const song=JSON.parse(ui.music.textContent),bars=compile(song),events=bars.flatMap(b=>b.events)
const total=bars.at(-1).end,barTicks=song.beats*4,key='ft:score:'+song.id
const state={bpm:song.bpm,target:Math.min(180,song.bpm+20),beats:song.beats,tone:'natural',gap:'0',mode:'listen',metro:false,ramp:false}
const channels={}
const tones=toneStore(name=>loadTone(ctx,name))
let audible='natural',toneVersion=0
let tick=0,round=0,range=null,indices=null,selecting='',anchor=null,browse=false
let ctx,bus,playing=false,loading=false,version=0,queue=[],timer,err='',lastBar=0
const live=new Set()
let scrubbing=false,resumeFrom=null,previousBpm=song.bpm,heldNotes=null
const limits=()=>bounds(bars,range,indices)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const locate=t=>bars[clamp(Math.floor(t/barTicks),0,bars.length-1)].events.findLast(e=>e.tick<=t)||events[0]
const timeLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
function save(){
 try{localStorage.setItem(key,JSON.stringify({range,indices,bpm:state.bpm,tone:state.tone,toneVersion:1}))}catch{}
}
function restore(){
 try{
  let p=JSON.parse(localStorage.getItem(key))
  if(!p&&song.id==='qingtian'){
   const old=JSON.parse(localStorage.getItem('sun67'))
   if(old)p={range:old.loop?old.range:null,indices:old.notes?.slice(2),bpm:Math.round(old.speed*song.bpm)}
  }
  if(!p)return
  if(Number.isInteger(p.bpm))state.bpm=clamp(p.bpm,30,180)
  if(p.toneVersion===1)selectTone(state,p.tone)
  if(!Array.isArray(p.range)||p.range.length!==2)return
  const [a,b]=p.range
  if(!p.range.every(n=>Number.isInteger(n)&&bars[n-1])||b<a)return
  range=[a,b];selecting='bar'
  if(Array.isArray(p.indices)&&p.indices.length===2&&p.indices.every(Number.isInteger)){
   const [i,j]=p.indices
   if(bars[a-1].events[i]&&bars[b-1].events[j]&&(a<b||i<=j)){
    indices=[i,j];selecting='note'
   }
  }
  tick=limits()[0]
 }catch{}
}
restore()
function drawTone(){
 for(const btn of document.querySelectorAll('[data-tone]')){
  const name=btn.dataset.tone,active=name===audible
  btn.setAttribute('aria-pressed',name===state.tone)
  // Crossfade without interrupting active strings, loops or the clock.
  if(channels[name])channels[name].gain.setTargetAtTime(active?1:0,ctx.currentTime,.009)
 }
}
function scheduleNote(n,time,name){
 const level=state.mode==='follow'?.36:1
 trackSource(pluck(ctx,channels[name],tones.banks,n,time,level,name,touch(n,song)))
}
// A first-time Meta download may finish in the middle of ringing strings.
// Add only the notes already queued, including their elapsed sample offsets.
function joinMeta(){
 const now=ctx.currentTime+.008
 for(const q of queue){
  for(let i=0;i<q.cursor;i++){
   const {time,n}=q.items[i]
   if(!n)continue
   const age=Math.max(0,now-time)
   if(n.until-n.at<=age)continue
   if(!age)scheduleNote(n,time,'meta')
   else scheduleNote({...n,at:0,until:n.until-n.at-age,age:n.age+age},now,'meta')
  }
 }
}
async function activateTone(){
 const id=++toneVersion
 const tone=state.tone
 ui.toneInfo.textContent=''
 if(tone==='meta'&&!tones.banks.meta){
  ui.toneInfo.textContent='正在加载 Meta 音色，当前音色继续播放…'
  try{
   if(!await tones.request(tone))return
   if(playing&&!loading)joinMeta()
  }catch{
   if(id!==toneVersion)return
   selectTone(state,audible)
   ui.toneInfo.textContent='Meta 音色加载失败，点 Meta 版重试'
   drawTone();save();return
  }
 }
 if(id!==toneVersion)return
 ui.toneInfo.textContent=''
 audible=tone
 drawTone()
}
for(const btn of document.querySelectorAll('[data-tone]'))btn.onclick=()=>{
 if(state.tone===btn.dataset.tone)return
 selectTone(state,btn.dataset.tone)
 drawTone();save()
 if(playing&&!loading)activateTone()
 else{++toneVersion;ui.toneInfo.textContent=''}
}
drawTone()
ui.score.innerHTML=song.sections.map(([a,b,title],i)=>
 '<div class="row"><h2>'+escapeLabel(title)+'<small>'+String(a).padStart(2,'0')+' – '+String(b).padStart(2,'0')+'</small></h2><nav class="tools">'+
 (i?'':'<button id="all">从头播放</button>')+'<button data-section="'+i+'">循环'+escapeLabel(title)+'</button></nav></div><section>'+render(bars.slice(a-1,b),a-1)+'</section>').join('')
ui.jump.add(new Option('跳到段落',''))
for(const [a,b,title] of song.sections)ui.jump.add(new Option(title+' '+a+'–'+b,a))
const list=[...document.querySelectorAll('article')]
ui.seek.max=total-1
function follow(force=false){
 const el=list[locate(tick).bar-1],rect=el.getBoundingClientRect()
 if(!browse&&(force||rect.top<0||rect.bottom>$('footer').getBoundingClientRect().top-10))
  el.scrollIntoView({block:'start',behavior:'smooth'})
}
function show(n=locate(tick),bpm=state.bpm,status='待播放',waiting=false){
 paint(n,waiting)
 if(lastBar!==n.bar){lastBar=n.bar;if(playing&&!loading)follow()}
 ui.where.textContent='第 '+n.bar+' / '+bars.length+' 节 · '+bars[n.bar-1].chords[n.chord].shape[0]
 ui.state.textContent=loading?'加载中':status
 ui.time.textContent=timeLabel(tick*15/bpm)+' / '+timeLabel(total*15/bpm)
 const progress=progressValue(tick,scrubbing,ui.seek.value)
 if(!scrubbing)ui.seek.value=progress
 ui.bpm.textContent=bpm
}
function refresh(){
 save()
 ui.toggle.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(playing?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3v18l15-9z')+'"/></svg>'
 ui.toggle.setAttribute('aria-label',playing?'暂停':'播放')
 ui.repeat.classList.toggle('on',!!selecting)
 ui.repeat.setAttribute('aria-pressed',!!selecting)
 ui.back.hidden=!browse
 const [start,end]=limits()
 const label=range?(range[0]===range[1]?range[0]:range.join('–')):''
 let message=''
 if(selecting==='bar')message=range?'循环第 '+label+' 节 · 点另一节扩展或缩短':'点一个小节开始循环'
 if(selecting==='note')message=indices?'循环 '+range[0]+' 节第 '+(indices[0]+1)+' 音'+(anchor?' · 可再点末音':' 至 '+range[1]+' 节第 '+(indices[1]+1)+' 音'):'点谱上数字，选择起音'
 ui.hint.textContent=err||message;ui.hint.hidden=!ui.hint.textContent
 list.forEach((el,i)=>el.classList.toggle('selected',!!range&&i+1>=range[0]&&i+1<=range[1]))
 for(const el of document.querySelectorAll('.chosen'))el.classList.remove('chosen')
 if(indices)for(const e of events)if(e.tick>=start&&e.tick<end)
  list[e.bar-1].querySelectorAll('[data-event]')[e.index].classList.add('chosen')
 ui.mode.value=state.mode;ui.gap.value=state.gap
 ui.metro.checked=state.metro;ui.ramp.checked=state.ramp
 ui.target.min=state.bpm;state.target=Math.max(state.target,state.bpm)
 ui.target.value=state.target;ui.limit.textContent=state.target
 ui.targetRow.hidden=ui.rampText.hidden=!state.ramp
 ui.slider.value=state.bpm;ui.value.textContent=state.bpm+' BPM'
 show()
}
function makeCycle(at,from,turn,prep,origin=from,oldBpm=state.bpm,previous=null){
 const end=limits()[1]
 const data=cycle({...state,gap:prep?state.gap:'0'},from,end,turn)
 const {wait,bpm,unit,quiet,duration}=data
 const items=[]
 if(!quiet)for(const n of voices(events,from,end,bpm,song.capo||0,origin,oldBpm,previous))items.push({time:at+wait+n.at,n})
 if(wait&&state.gap==='beat')for(let j=0;j<song.beats;j++)items.push({time:at+j*4*unit,down:j===0})
 if(state.metro)for(let t=Math.ceil(from/4)*4;t<end;t+=4)
  items.push({time:at+wait+(t-from)*unit,down:t%barTicks===0})
 items.sort((a,b)=>a.time-b.time)
 return {...data,at,from,end,turn,origin,items,cursor:0,until:at+duration}
}
function trackSource(src){
 if(src){live.add(src);src.onended=()=>live.delete(src)}
}
function pump(){
 const now=ctx.currentTime,horizon=now+.23
 if(range)while(queue.at(-1).until<horizon){
  const prev=queue.at(-1)
  queue.push(makeCycle(prev.until,limits()[0],prev.turn+1,true))
 }
 for(const q of queue){
  while(q.cursor<q.items.length&&q.items[q.cursor].time<horizon){
   const {time,n,down}=q.items[q.cursor++]
   if(time<now-.06)continue
   if(!n){trackSource(clickBeat(ctx,bus,time,down));continue}
   for(const name of toneNames)if(name!=='meta'||tones.banks.meta)scheduleNote(n,time,name)
  }
 }
}
function sync(boundary){
 if(!queue.length)return
 const t=boundary??(ctx.getOutputTimestamp?.().contextTime||ctx.currentTime)
 while(queue.length>1&&queue[1].at<=t)queue.shift()
 const q=queue[0]
 if(!range&&t>=q.until){stop(false);resumeFrom=null;tick=0;refresh();show(events[0],state.bpm,'已结束');return}
 const elapsed=t-q.at-q.wait
 tick=clamp(q.from+elapsed/q.unit,q.from,q.end-.00001);round=q.turn
 const visual=clamp(tick-ui.offset.value/1000/q.unit,q.from,q.end-.00001)
 const waiting=elapsed<0&&q.wait>0
 const text=waiting?'预备 '+Math.ceil(-elapsed/(state.gap==='beat'?4*q.unit:1)):q.quiet?'你弹':state.mode==='follow'?'跟弹':'示范'
 show(locate(visual),q.bpm,text,waiting)
}
function stop(snapshot=true,boundary){
 if(snapshot&&queue.length){
  sync(boundary)
  if(queue.length){
   const q=queue[0]
   resumeFrom=q.origin;previousBpm=q.bpm
   heldNotes={from:q.from,notes:q.items.filter(i=>i.n?.age>0).map(i=>i.n)}
  }
 }
 ++version;clearInterval(timer);queue=[];playing=loading=false
 ++toneVersion;ui.toneInfo.textContent=''
 for(const src of live)src.stop(boundary??0)
 live.clear()
}
async function play(boundary){
 if(playing)return
 const id=++version
 playing=true;loading=true;err='';browse=false;refresh()
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)()
   bus=ctx.createGain();bus.connect(ctx.destination)
   for(const name of toneNames){
    const gain=channels[name]=ctx.createGain()
    gain.gain.value=audible===name?1:0
    gain.connect(bus)
   }
  }
  bus.gain.value=ui.volume.value/100
  await Promise.all([ctx.resume(),tones.banks.steel||tones.request('natural')])
  if(id!==version)return
  loading=false
  activateTone()
  const [a,b]=limits()
  if(tick<a||tick>=b-.001)tick=a
  const startAt=Math.max(ctx.currentTime,boundary??(ctx.currentTime+.018))
  queue=[makeCycle(startAt,tick,round,tick===a,resumeFrom??tick,previousBpm,resumeFrom===null?null:heldNotes)]
  resumeFrom=null
  pump();timer=setInterval(pump,45)
  refresh();follow()
 }catch(e){
  if(id!==version)return
  stop(false);err='无法开始播放，请刷新后重试。';refresh()
 }
}
function frame(){if(playing&&!loading)sync();requestAnimationFrame(frame)}
function change(fn,run=playing,carry=false){
 const boundary=carry&&queue.length&&run?ctx.currentTime+.012:undefined
 stop(true,boundary);if(!carry)resumeFrom=null
 err='';fn();round=0;refresh();if(run)play(boundary)
}
function clearRange(){
 selecting='';range=indices=anchor=null
 if(state.mode==='alternate')state.mode='listen'
}
function choose(a,b,notes=null){
 change(()=>{range=[a,b];indices=notes;selecting=notes?'note':'bar';tick=limits()[0];browse=false},true)
}
function jump(t,run=playing){
 change(()=>{
  const [a,b]=limits()
  if(t<a||t>=b)clearRange()
  tick=clamp(t,0,total-1);browse=false
 },run)
 follow()
}
function step(d){
 const [a,b]=limits(),n=locate(tick).bar+d
 if(range&&(n<range[0]||n>range[1]))return jump(d<0?Math.max(a,bars[range[1]-1].start):a)
 jump(Math.max(a,bars[clamp(n,1,bars.length)-1].start))
}
function toggle(){if(playing){stop();refresh()}else play()}

ui.toggle.onclick=toggle
ui.prev.onclick=()=>step(-1);ui.next.onclick=()=>step(1)
ui.repeat.onclick=()=>{
 if(selecting)change(clearRange)
 else change(()=>{selecting='bar'},false)
}
ui.jump.onchange=()=>{
 const n=Number(ui.jump.value);ui.jump.value=''
 if(n){
  change(()=>{clearRange();tick=bars[n-1].start;browse=false})
  follow(true)
 }
}
ui.seek.oninput=()=>{scrubbing=true}
ui.seek.onpointercancel=ui.seek.onblur=()=>{scrubbing=false}
ui.seek.onchange=()=>{
 const target=Number(ui.seek.value);scrubbing=false
 jump(locate(target).tick)
}
ui.all.onclick=()=>{stop();clearRange();jump(0,true)}
for(const btn of document.querySelectorAll('[data-section]'))btn.onclick=()=>{
 const [a,b]=song.sections[btn.dataset.section];anchor=null;choose(a,b);follow(true)
}
list.forEach((el,i)=>{
 el.onclick=ev=>{
  const n=i+1
  if(selecting==='note'){
   const target=ev.target.closest('[data-event]')
   if(!target)return
   const note=bars[i].events[Number(target.dataset.event)]
   const pair=anchor?[anchor,note].sort((a,b)=>a.tick-b.tick):[note,note]
   anchor=anchor?null:note
   choose(pair[0].bar,pair[1].bar,[pair[0].index,pair[1].index])
  }else if(selecting==='bar'){
   choose(...selection(range,n))
  }else{
   const c=ev.target.closest('[data-chord]')
   jump(c?bars[i].events[bars[i].chords[c.dataset.chord].idx].tick:bars[i].start,true)
  }
 }
 el.onkeydown=e=>{if(e.key==='Enter')e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
})
ui.byNote.onclick=()=>{ui.prefs.close();change(()=>{clearRange();selecting='note'},false)}
ui.help.onclick=()=>ui.guide.showModal()
ui.settings.onclick=()=>ui.prefs.showModal()
ui.tempo.onclick=()=>ui.speed.showModal()
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
for(const d of document.querySelectorAll('dialog'))d.onclick=e=>{if(e.target===d){
 const r=d.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
}}
function setBpm(n){change(()=>{state.bpm=clamp(n,30,180)},playing,true)}
ui.slider.oninput=()=>ui.value.textContent=ui.slider.value+' BPM'
ui.slider.onchange=()=>setBpm(+ui.slider.value)
ui.less.onclick=()=>setBpm(state.bpm-1)
ui.more.onclick=()=>setBpm(state.bpm+1)
ui.resetRate.onclick=()=>setBpm(song.bpm)
for(const id of ['gap','mode','metro','ramp','target'])ui[id].onchange=()=>change(()=>{
 const input=ui[id]
 state[id]=input.type==='checkbox'?input.checked:id==='target'?+input.value:input.value
 if(id==='mode'&&state.mode==='alternate'){
  if(!range){range=[1,bars.length];selecting='bar'}
  tick=limits()[0];state.gap='beat'
 }
},playing,id!=='mode')
ui.target.oninput=()=>ui.limit.textContent=ui.target.value
ui.volume.oninput=()=>{if(bus)bus.gain.value=ui.volume.value/100}
ui.offset.oninput=()=>{ui.ms.textContent=ui.offset.value+' ms';try{localStorage.setItem('sunDelay',ui.offset.value)}catch{}}
try{ui.offset.value=localStorage.getItem('sunDelay')||0;ui.offset.oninput()}catch{}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select'))return
 const action={' ':toggle,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),r:()=>jump(Math.max(limits()[0],bars[locate(tick).bar-1].start),true),Escape:()=>change(clearRange),Home:ui.all.onclick}[e.key]
 if(typeof action==='function'){e.preventDefault();action()}
})
for(const el of document.querySelectorAll('footer input,footer select'))el.addEventListener('change',()=>el.blur())
for(const ev of ['wheel','touchmove'])window.addEventListener(ev,e=>{
 if(playing&&!browse&&!e.target.closest('dialog,footer')){browse=true;ui.back.hidden=false}
},{passive:true})
ui.back.onclick=()=>{browse=false;ui.back.hidden=true;follow(true)}
new ResizeObserver(()=>document.documentElement.style.setProperty('--dock',$('footer').offsetHeight+'px')).observe($('footer'))
window.addEventListener('pagehide',()=>{stop();refresh()})
let wake,keep=false
async function light(){
 try{
  if(!keep){await wake?.release();wake=null}
  else if(!document.hidden){
   wake=await navigator.wakeLock.request('screen')
   wake.addEventListener('release',()=>{if(wake?.released){ui.awake.classList.remove('on');ui.awake.textContent='屏幕常亮'}})
  }
  ui.awake.textContent=keep?'已常亮':'屏幕常亮';ui.awake.classList.toggle('on',keep)
 }catch{keep=false;ui.awake.textContent='常亮不可用';ui.awake.classList.remove('on')}
}
if(!navigator.wakeLock){ui.awake.disabled=true;ui.awake.textContent='常亮不可用'}
ui.awake.onclick=()=>{keep=!keep;light()}
document.addEventListener('visibilitychange',()=>{if(keep&&!document.hidden)light()})
refresh();frame()
