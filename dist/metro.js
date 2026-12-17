const slider=byId('slider'),meter=byId('meter'),lights=byId('lights')
let timer=null,next,count,group,taps=[],gain,visual
function change(){
 const running=timer!==null
 if(running)stop()
 group=+meter.value[0]
 lights.innerHTML='<i></i>'.repeat(group)
 byId('unit').textContent=(group===6?'八分音符':'四分音符')+'为一拍 · 连续点击「点按测速」跟随你的节奏'
 byId('bpm').textContent=slider.value
 try{localStorage.setItem('ftTempo',slider.value);localStorage.setItem('ftMeter',meter.value)}catch{}
 if(running)start()
}
function stop(){
 clearInterval(timer);clearTimeout(visual);timer=null
 if(gain)gain.disconnect()
 lights.querySelector('.lit')?.classList.remove('lit')
 byId('start').textContent='开始'
}
function start(){
 const ac=audio()
 gain=ac.createGain()
 gain.connect(ac.destination)
 next=ac.currentTime+.045;count=0
 function schedule(){
  if(next<ac.currentTime)next=ac.currentTime+.01
  if(next>ac.currentTime+.1)return
  const k=count++%group,o=ac.createOscillator(),g=ac.createGain()
  o.frequency.value=k?780:1250
  g.gain.setValueAtTime(k?.25:.45,next)
  g.gain.exponentialRampToValueAtTime(.0001,next+.06)
  o.connect(g).connect(gain);o.start(next);o.stop(next+.07)
  visual=setTimeout(()=>[...lights.children].forEach((v,i)=>v.classList.toggle('lit',k===i)),(next-ac.currentTime)*1000)
  next+=FT.beat(+slider.value)
 }
 schedule();timer=setInterval(schedule,25);byId('start').textContent='停止'
}
byId('start').onclick=()=>timer===null?start():stop()
byId('tap').onclick=()=>{
 const t=performance.now()
 if(t-taps.at(-1)>2100)taps=[]
 taps.push(t);if(taps.length>6)taps.shift()
 if(taps.length>1){slider.value=Math.round(60000*(taps.length-1)/(t-taps[0]));change()}
}
byId('down').onclick=()=>{slider.stepDown();change()}
byId('up').onclick=()=>{slider.stepUp();change()}
slider.oninput=()=>byId('bpm').textContent=slider.value
meter.onchange=slider.onchange=change
slider.value=65
try{slider.value=localStorage.getItem('ftTempo')||65;meter.value=localStorage.getItem('ftMeter')||'4/4'}catch{}
change()
window.addEventListener('pagehide',stop)
