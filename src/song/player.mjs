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
