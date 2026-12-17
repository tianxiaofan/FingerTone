const byId=id=>document.getElementById(id)
let engine, blockUntil=0
function audio(){
  if(!engine)engine=new (window.AudioContext||window.webkitAudioContext)()
  if(engine.state!=='running')engine.resume()
  return engine
}
function tone(n){
  const ac=audio(),t=ac.currentTime
  blockUntil=performance.now()+1500
  for(const [multiple,level] of [[1,.32],[2,.10],[3,.05],[4,.025]]){
    const o=ac.createOscillator(),g=ac.createGain()
    o.frequency.value=FT.hz(n)*multiple
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(level,t+.008)
    g.gain.exponentialRampToValueAtTime(.0001,t+1.35/Math.sqrt(multiple))
    o.connect(g).connect(ac.destination)
    o.start(t);o.stop(t+1.4)
  }
}
function micControl(read){
  const button=byId('mic'),info=byId('info')
  let stream,source,timer,version=0
  function stop(){
    version++
    clearInterval(timer)
    source?.disconnect()
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    button.disabled=false
    button.textContent='开启麦克风'
    info.textContent='麦克风已关闭，仍可手动练习。'
  }
  button.onclick=async()=>{
    if(stream)return stop()
    const id=++version
    button.disabled=true
    info.textContent='请允许使用麦克风…'
    try{
      const ac=audio()
      const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
      if(id!==version){s.getTracks().forEach(t=>t.stop());return}
      stream=s
      source=ac.createMediaStreamSource(s)
      const analyzer=ac.createAnalyser()
      analyzer.fftSize=4096
      source.connect(analyzer)
      const samples=new Float32Array(analyzer.fftSize)
      let stable=[],last=0
      button.disabled=false
      button.textContent='关闭麦克风'
      info.textContent='正在听，请单独拨一根弦。'
      s.getAudioTracks()[0].onended=()=>{if(version===id)stop()}
      timer=setInterval(()=>{
        if(performance.now()<blockUntil){stable=[];return}
        analyzer.getFloatTimeDomainData(samples)
        const f=FT.pitch(samples,ac.sampleRate)
        if(!f){stable=[];return}
        if(stable.length&&Math.abs(f/stable.at(-1)-1)>.018)stable=[]
        stable.push(f)
        if(stable.length>4)stable.shift()
        if(stable.length>=3&&performance.now()-last>180){
          last=performance.now()
          read(stable.reduce((a,b)=>a+b,0)/stable.length)
        }
      },55)
    }catch(e){
      if(id!==version)return
      stop()
      info.textContent='麦克风不可用，请检查浏览器权限和 HTTPS 连接，或使用手动练习。'
    }
  }
  window.addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
}
