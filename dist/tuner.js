let selected=6
const marker=byId('marker')
function choose(s){
  selected=s
  const n=FT.midi(s,0)
  byId('ref').textContent=s+' 弦 · '+FT.hz(n).toFixed(2)+' Hz'
  byId('target').textContent=FT.note(n)
  byId('result').textContent='等待拨弦'
  marker.style.display='none'
  byId('strings').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',s===6-i))
}
for(let s=6;s>=1;s--){
  const b=document.createElement('button')
  b.textContent=s+' 弦 '+FT.note(FT.midi(s,0))
  b.onclick=()=>choose(s)
  byId('strings').append(b)
}
choose(6)
byId('listen').onclick=()=>tone(FT.midi(selected,0))
micControl(f=>{
  const d=FT.cents(f,FT.midi(selected,0))
  marker.style.left=Math.max(0,Math.min(100,50+d))+'%'
  marker.style.display=Math.abs(d)>100?'none':'block'
  const label=Math.abs(d)>100?'差距较大，请核对弦号和八度':Math.abs(d)<=5?'音准合适':d<0?'偏低':'偏高'
  byId('result').textContent=f.toFixed(1)+' Hz · '+Math.round(d)+' 音分 · '+label
})
