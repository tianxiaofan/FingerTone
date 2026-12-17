const key=byId('key'),series=byId('series'),neck=byId('neck')
const sol=['哆','来','咪','发','唆','拉','西','哆']
let numbers=false,autoplay
FT.roots.forEach((r,i)=>key.add(new Option(r+' 大调',i)))
function stop(){
  clearTimeout(autoplay);autoplay=null
  byId('play').textContent='播放音阶'
  series.querySelector('.active')?.classList.remove('active')
}
function show(){
  stop()
  const k=+key.value,names=FT.scale(k)
  series.replaceChildren()
  neck.innerHTML='<small>弦</small>'+Array.from({length:9},(_,i)=>'<small>'+i+'</small>').join('')
  function sound(n,d,where=''){
    tone(n)
    byId('detail').textContent=where+sol[d]+' · '+names[d%7]+' · '+FT.hz(n).toFixed(1)+' Hz'
  }
  for(let i=0;i<8;i++){
    const b=document.createElement('button')
    b.innerHTML=names[i%7]+'<span>'+sol[i]+'</span>'
    b.onclick=()=>{stop();sound(48+k+(i===7?12:FT.steps[i]),i)}
    series.append(b)
  }
  for(let s=1;s<=6;s++){
    const label=document.createElement('small')
    label.textContent=s+'弦';neck.append(label)
    for(let f=0;f<=8;f++){
      const n=FT.midi(s,f),d=FT.steps.indexOf((n-k)%12)
      if(d===-1){neck.append(document.createElement('i'));continue}
      const b=document.createElement('button')
      b.textContent=numbers?d+1:names[d]
      const where=s+' 弦 '+f+' 品 · '
      b.setAttribute('aria-label',where+names[d])
      if(!d)b.className='root'
      b.onclick=()=>{stop();sound(n,d,where)}
      neck.append(b)
    }
  }
  byId('detail').textContent=names[0]+' 大调 · 1 = '+names[0]
  byId('play').onclick=()=>{
    if(autoplay)return stop()
    byId('play').textContent='停止'
    function step(i){
      if(i===8)return stop()
      ;[...series.children].forEach((el,j)=>el.classList.toggle('active',i===j))
      sound(48+k+(i===7?12:FT.steps[i]),i)
      autoplay=setTimeout(()=>step(i+1),550)
    }
    step(0)
  }
}
byId('label').onclick=()=>{
  numbers=!numbers
  byId('label').textContent=numbers?'切换到音名':'切换到简谱'
  show()
}
key.onchange=show
show()
window.addEventListener('pagehide',stop)
