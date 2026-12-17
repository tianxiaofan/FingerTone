// A missing audio asset should not prevent practice with the synth.
function loadRecording(){
 try{
  if(globalThis.ftRecording?.length===16)return unpackAudio(globalThis.ftRecording.join(''))
 }catch{}
 finally{delete globalThis.ftRecording}
 return null
}
const original=loadRecording()
let pcm=original
function sequence(m,v){
 const len=m.wait+m.frames,result=new Float32Array(len*(m.alt?2:1))
 if(m.mode!=='silent'){
  let start=pcm?Math.round(m.start*hz/m.speed):0
  result.set(v.subarray(start,start+m.frames),m.wait)
  for(let i=0;i<100;i++){
   result[m.wait+i]*=i/100;result[len-1-i]*=i/100
  }
 }
 if(m.gap==='beat')for(let side=0;side<result.length;side+=len)
  for(let b=0;b<4;b++)for(let i=0;i<1600;i++)
   result[side+Math.round(m.wait*b/4)+i]=.38*Math.sin(i*(b?.23:.32))*Math.exp(-i/300)
 return result
}
const $=s=>document.querySelector(s),ui=new Proxy({},{get:(_,k)=>$('#'+k)})
const sections=[[1,4,'前奏'],[5,20,'主歌一'],[21,37,'副歌一'],[38,41,'间奏'],[42,45,'主歌二'],[46,62,'副歌二'],[63,67,'尾奏']]
const m=new Transport(),cache=new Map()
let notePick=false, points=[]
ui.first.innerHTML=render(bars.slice(0,4))
ui.second.innerHTML=sections.slice(1).map(([a,b,title])=>
 '<div class="row"><h2>'+title+'<small>'+String(a).padStart(2,'0')+' – '+b+'</small></h2><nav class="tools"><button data-section="'+a+'">循环'+title+'</button></nav></div><section>'+render(bars.slice(a-1,b),a-1)+'</section>').join('')
ui.jump.innerHTML='<option value="">跳到段落</option>'+sections.map(([a,b,n])=>'<option value="'+a+'">'+n+' '+a+'–'+b+'</option>').join('')
ui.jump.onchange=()=>{
 const a=Number(ui.jump.value)
 ui.jump.value=''
 if(!a)return
 if(pick){list[a-1].scrollIntoView({block:'start'});return}
 change(()=>{m.loop=false;m.seek(a)},m.playing,true);follow(true)
}
document.querySelectorAll('[data-section]').forEach(el=>el.onclick=()=>range(...sections.find(([a])=>a===Number(el.dataset.section)).slice(0,2)))
const list=[...document.querySelectorAll('article')]
$('.track').innerHTML='<i><b></b></i>'.repeat(bars.length)
const tracks=[...document.querySelectorAll('.track b')]
let ctx,source,volume,epoch,prep=true,ended=false,pick=false,draft=null,browse=false,lastBar=0,quiet=false,count=0,displayT=m.t
let startOffset=0
const clock=()=>ctx.getOutputTimestamp?.().contextTime??ctx.currentTime
function level(){if(volume)volume.gain.value=ui.volume.value/100*(m.mode==='follow'?.36:1)}
function sync(){
 if(!source)return
 const dt=Math.max(startOffset,clock()-epoch),p=m.position(dt,startOffset)
 m.t=p.t;m.turn=p.round;count=p.count;quiet=p.quiet
 const shifted=m.position(dt-ui.offset.value/1000,startOffset)
 displayT=shifted.round===p.round?shifted.t:p.t
 if(p.done){source.disconnect();source=null;m.playing=false;ended=true;prep=true;buttons()}
}
function stop(){
 sync()
 if(source){source.stop();source.disconnect();source=null}
 m.playing=false;prep=count>0||ended;count=0;displayT=m.t
}
function play(){
 if(!ctx){
  ctx=new (window.AudioContext||window.webkitAudioContext)()
  volume=ctx.createGain();volume.connect(ctx.destination)
 }
 ctx.resume();level()
 if(ended){m.t=m.start;m.turn=0;prep=true;ended=false}
 const key=pcm?m.speed:[m.speed,m.start,m.end].join(':')
 if(!cache.has(key)){
   cache.clear()
   cache.set(key,pcm?stretch(pcm,m.speed):synth(m.speed,m.start,m.end))
 }
 const samples=sequence(m,cache.get(key))
 const buffer=ctx.createBuffer(1,samples.length,hz)
 buffer.copyToChannel(samples,0)
 source=ctx.createBufferSource();source.buffer=buffer;source.loop=m.loop;source.connect(volume)
 const side=m.alt?m.turn%2:0
 let offset=side*m.period+(prep&&m.t===m.start?0:m.wait/hz+(m.t-m.start)/m.speed)
 offset=Math.min(offset,buffer.duration-.00005)
 const when=ctx.currentTime+.012
 epoch=when-offset
 startOffset=offset
 source.start(when,offset)
 m.playing=true;prep=false;sync();buttons();show()
}
function change(fn,run=m.playing,reset=false){
 const was=prep
 stop();ended=false;fn()
 if(reset){prep=true;m.turn=0;browse=false}
 else prep=prep||was
 displayT=m.t
 if(run)play()
 else {buttons();show()}
}
function toggle(){
 if(pick){
  if(!draft)return
  commit()
 }
 if(m.playing){stop();buttons();show()}
 else{browse=false;play()}
}
function go(i,chord,run=true){
 change(()=>{
  const b=bars[i-1]
  m.seek(i,chord===1?b.events[b.chords[1].idx].time-.028:b.start)
 },run,true)
}
function step(d){change(()=>m.step(d),m.playing,true)}
function range(a,b){
 pick=false;draft=null
 change(()=>m.select(a,b),false,true)
 follow(true)
}
function cancel(){
 if(pick){pick=false;draft=null;buttons();return}
 change(()=>{m.loop=false;m.range=null;m.notes=null;m.turn=0})
}
function follow(force){
 const el=list[locate(displayT).bar-1],r=el.getBoundingClientRect()
 if(!browse&&(force||r.top<0||r.bottom>$('footer').getBoundingClientRect().top-50)){
  window.scrollTo({top:scrollY+r.top-18,behavior:'smooth'})
 }
}
function pickNote(i,ev){
 const el=ev.target.closest('[data-event]')
 if(!el){ui.message.textContent='请点六线谱上的数字';return}
 const ix=Number(el.dataset.event)
 points=points.length===1?[points[0],[i,ix]]:[[i,ix]]
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 draft=[points[0][0],points.at(-1)[0]]
 buttons()
}
function commit(){
 if(!notePick)return range(...draft)
 const [a,i]=points[0],[b,j]=points.at(-1)
 pick=false;draft=null
 change(()=>m.selectNotes(a,i,b,j),false,true)
 follow(true)
}
ui.unit.onclick=()=>{
 notePick=!notePick;draft=null;points=[];buttons()
}
function save(){
 try{localStorage.setItem('sun67',JSON.stringify({speed:m.speed,range:m.range,notes:m.notes,loop:m.loop}))}catch{}
}
function restore(){
 try{
  const v=JSON.parse(localStorage.getItem('sun67'))
  if(!v)return
  if([.5,.6,.7,.8,.9,1].includes(v.speed)){
   m.speed=v.speed;ui.rate.value=m.speed.toFixed(1)+'×'
  }
  if(v.range){
   const [a,b]=v.range
   if(!(bars[a-1]&&bars[b-1]&&a<=b))return
   if(v.notes&&bars[a-1].events[v.notes[2]]&&bars[b-1].events[v.notes[3]])m.selectNotes(a,v.notes[2],b,v.notes[3])
   else m.select(a,b)
  }
  m.loop=!!v.loop;displayT=m.t
 }catch{}
}
let wake,keep=false
async function light(){
 try{
  if(!keep){await wake?.release();wake=null}
  else if(!document.hidden){wake=await navigator.wakeLock.request('screen')
   wake.addEventListener('release',()=>{if(wake?.released){ui.awake.classList.remove('on');ui.awake.textContent='屏幕常亮'}})}
  ui.awake.textContent=keep?'已常亮':'屏幕常亮'
  ui.awake.classList.toggle('on',keep)
 }catch{keep=false;ui.awake.textContent='常亮不可用';ui.awake.classList.remove('on')}
}
if(navigator.wakeLock){
 ui.awake.hidden=false;ui.awake.onclick=()=>{keep=!keep;light()}
 document.addEventListener('visibilitychange',()=>{if(keep&&!document.hidden)light()})
}
function buttons(){
 save()
 ui.mode.value=m.mode
 ui.gap.value=m.gap
 ui.toggle.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(m.playing?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3v18l15-9z')+'"/></svg>'
 ui.toggle.setAttribute('aria-label',m.playing?'暂停':'播放')
 for(const el of document.querySelectorAll('.playback button'))el.disabled=pick&&!(draft&&el===ui.toggle)
 ui.unit.hidden=!pick
 ui.unit.classList.toggle('on',notePick)
 ui.unit.textContent=notePick?'按小节选':'按音选'
 document.body.classList.toggle('picking',pick&&notePick)
 const active=pick?draft:m.range
 const label=active?(active[0]===active[1]?String(active[0]):active.join('–')):'全部'
 const looping=pick?!!draft:m.loop
 ui.choose.textContent=pick?(draft?'完成':'取消'):'选段'
 ui.choose.classList.toggle('on',pick)
 ui.repeat.textContent=looping?(active?'循环第 '+label+' 节':'循环全部'):'循环关'
 ui.repeat.classList.toggle('on',looping)
 ui.repeat.disabled=pick
 list.forEach((el,i)=>{
  el.classList.toggle('selected',looping&&(!active||i+1>=active[0]&&i+1<=active[1]))
 })
 const partial=active&&(pick?notePick:m.notes)
 document.querySelectorAll('.chosen').forEach(el=>el.classList.remove('chosen'))
 if(partial&&looping){
  const [a,b]=active
  const lo=pick?points[0][1]:m.notes[2],hi=pick?points.at(-1)[1]:m.notes[3]
  for(let k=a;k<=b;k++)list[k-1].querySelectorAll('[data-event]').forEach((el,j)=>{
   if((k!==a||j>=lo)&&(k!==b||j<=hi))el.classList.add('chosen')
  })
  ui.repeat.textContent='选音循环'
 }
 ui.notice.hidden=!(pick||browse||m.range)
 ui.clear.hidden=!(pick||m.range)
 ui.clear.textContent=pick?'取消':'清除'
 ui.back.hidden=!browse
 ui.message.textContent=pick?(draft?'已选第 '+label+' 节，可播放或加选邻节':'点选要循环的小节'):m.range?(m.loop?'循环第 ':'已保留第 ')+label+' 节':''
 if(pick&&notePick)ui.message.textContent=!draft?'点数字选起音':points.length===1?'已选一音，可再点末音':'已连选，按播放循环'
 if(!pick&&partial)ui.message.textContent=(m.loop?'循环 ':'已保留 ')+active[0]+' 节第 '+(m.notes[2]+1)+' 音 → '+active[1]+' 节第 '+(m.notes[3]+1)+' 音'
}
function show(){
 let t=displayT
 if(m.notes&&m.loop&&t<m.start+.028)t=bars[m.range[0]-1].events[m.notes[2]].time
 let e=paint(t,count)
 if(e.bar!==lastBar){lastBar=e.bar;follow(false)}
 ui.state.textContent=ended?'已结束':!m.playing?'待播放':count?(m.gap==='beat'?'预备 ':'等待 ')+count:quiet?'你弹':m.mode==='follow'?'跟弹':'示范'
 ui.where.textContent='第 '+e.bar+' / 67 节 · '+bars[e.bar-1].chords[e.chord].shape[0]
 const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 ui.time.textContent=stamp(m.t-bars[0].start)+' / '+stamp(bars.at(-1).end-bars[0].start)
 tracks.forEach((b,i)=>b.style.width=Math.min(100,Math.max(0,100*(m.t-bars[i].start)/(bars[i].end-bars[i].start)))+'%')
}
function tick(){if(m.playing){sync();show()}requestAnimationFrame(tick)}
ui.toggle.onclick=toggle
ui.prev.onclick=()=>step(-1);ui.next.onclick=()=>step(1)
ui.again.onclick=()=>go(locate(m.t).bar)
ui.all.onclick=()=>{pick=false;draft=null;change(()=>{m.loop=false;m.range=null;m.notes=null;m.seek(1)},true,true)}
ui.intro.onclick=()=>range(1,4);ui.verse.onclick=()=>range(5,8)
ui.choose.onclick=()=>{
 if(pick)return draft?commit():cancel()
 stop();notePick=false;points=[];pick=true;draft=null;browse=false;buttons();show()
}
ui.repeat.onclick=()=>{if(pick)return cancel();change(()=>{
 m.loop=!m.loop
 if(m.loop&&(m.t<m.start||m.t>=m.end))m.t=m.start
},m.playing,true)}
ui.clear.onclick=cancel
ui.back.onclick=()=>{browse=false;follow(true);buttons()}
ui.mode.onchange=()=>change(()=>{
 const old=m.mode;m.mode=ui.mode.value
 if(m.mode==='alternate'){m.loop=true;m.t=m.start;m.turn=0;ui.gap.value=m.gap='beat'}
 else if(old==='alternate'){ui.gap.value=m.gap='0';m.turn=0}
},m.playing,ui.mode.value==='alternate')
ui.rate.onchange=()=>change(()=>m.speed=parseFloat(ui.rate.value))
ui.gap.onchange=()=>change(()=>{m.gap=ui.gap.value;if(!m.playing&&m.t===m.start)prep=true})
ui.volume.oninput=level
ui.help.onclick=()=>$('dialog').showModal();ui.close.onclick=()=>$('dialog').close()
try{ui.offset.value=localStorage.getItem('sunDelay')||0}catch{}
ui.offset.oninput=()=>{ui.ms.textContent=ui.offset.value+' ms';try{localStorage.setItem('sunDelay',ui.offset.value)}catch{}}
ui.reset.onclick=()=>{ui.offset.value=0;ui.offset.oninput()};ui.offset.oninput()
list.forEach((el,i)=>{
 let down=null,drag=false
 el.onpointerdown=ev=>{down=[ev.clientX,ev.clientY];drag=false}
 el.onpointermove=ev=>{if(down&&Math.hypot(ev.clientX-down[0],ev.clientY-down[1])>10)drag=true}
 el.onpointerup=()=>{down=null}
 el.onpointercancel=()=>{down=null;drag=true}
 el.onclick=ev=>{
  if(drag&&ev.detail)return
  if(pick){
   if(notePick)return pickNote(i+1,ev)
   const next=selection(draft,i+1)
   if(next===false){
    ui.message.textContent=i+1>draft[0]&&i+1<draft[1]?'不能从中间取消，请从两端缩短':'只能加选相邻小节，原选区已保留'
    return
   }
   draft=next;buttons()
  }else go(i+1,Number(ev.target.closest('[data-chord]')?.dataset.chord))
 }
 el.onkeydown=ev=>{if(ev.key==='Enter')ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
})
document.addEventListener('keydown',e=>{
 if($('dialog').open||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){cancel();return}
 if(pick&&e.key===' '){e.preventDefault();toggle();return}
 if(pick||e.target.matches('select,input'))return
 let action={' ':toggle,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),r:ui.again.onclick,Home:ui.all.onclick}[e.key]
 if(action){e.preventDefault();action()}
})
document.querySelectorAll('select,input').forEach(x=>x.addEventListener('change',()=>x.blur()))
for(const ev of ['wheel','touchmove'])window.addEventListener(ev,()=>{if(m.playing&&!browse){browse=true;buttons()}},{passive:true})
new ResizeObserver(()=>document.documentElement.style.setProperty('--dock',$('footer').offsetHeight+'px')).observe($('footer'))
function setTrack(track,label){
 change(()=>{pcm=track;cache.clear()},false)
 ui.trackName.textContent=label
 ui.useSynth.hidden=!pcm
 ui.useOriginal.hidden=!original||pcm===original
}
if(!original){
 ui.trackName.textContent='原声未载入 · 合成示范'
 ui.useSynth.hidden=true
}
ui.useOriginal.onclick=()=>setTrack(original,'教学原声')
ui.load.onclick=()=>ui.trackFile.click()
ui.trackFile.onchange=async()=>{
 const file=ui.trackFile.files[0]
 if(!file)return
 ui.trackFile.value=''
 const previous=ui.trackName.textContent
 ui.load.disabled=ui.useSynth.disabled=ui.useOriginal.disabled=true
 ui.trackName.textContent='正在本机读取…'
 try{
  const track=await decodeTrack(file)
  setTrack(track,'本地原声 · '+file.name)
 }catch(e){
  ui.trackName.textContent=previous.split(' · 无法读取')[0]+' · 无法读取，请选同版全曲 HTML 或音频。'
 }finally{ui.load.disabled=ui.useSynth.disabled=ui.useOriginal.disabled=false}
}
ui.useSynth.onclick=()=>setTrack(null,'合成示范')
window.addEventListener('pagehide',()=>{stop();buttons()})
restore();buttons();show();tick()
