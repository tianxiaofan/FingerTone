const {beginner,positions,note,midi,matches}=FT
let queue,index,locked
const board=byId('board')
board.innerHTML='<span></span><span>空弦</span><span>1 品</span><span>2 品</span><span>3 品</span>'
for(let s=2;s<=5;s++){
  const label=document.createElement('span')
  label.textContent=s+' 弦'
  board.append(label)
  for(let f=0;f<=3;f++){
    const b=document.createElement('button')
    b.setAttribute('aria-label',s+' 弦 '+f+' 品')
    b.id='pos'+s+f
    b.onclick=()=>answer(FT.hz(midi(s,f)),false)
    board.append(b)
  }
}
function present(){
  locked=false
  byId('progress').value=index
  byId('hint').hidden=true
  byId('help').textContent='查看按法'
  board.querySelector('.active')?.classList.remove('active')
  const done=index===100
  byId('result').textContent=done?'本轮已完成':'请弹奏或选择对应的弦和品位'
  byId('listen').disabled=byId('help').disabled=done
  byId('counter').textContent=done?'已完成 100 题':'第 '+(index+1)+' / 100 题'
  byId('target').textContent=done?'完成！':['哆','来','咪','发','唆','拉','西','高音哆'][beginner.indexOf(queue[index])]
  byId('note').textContent=done?'休息一下吧':note(queue[index])+' · '+['Do','Re','Mi','Fa','Sol','La','Si','Do'][beginner.indexOf(queue[index])]
}
function restart(){
  clearTimeout(locked);queue=FT.roundOfNotes();index=0;present()
}
function answer(f,live){
  if(locked||index===100)return
  const n=Math.round(69+12*Math.log2(f/440))
  const ok=matches(f,queue[index])
  const label=note(n)+(live?' · '+f.toFixed(1)+' Hz':'')
  byId('result').textContent=(ok?'正确！':'再试试：')+label
  if(ok){
    index++
    byId('progress').value=index
    locked=setTimeout(present,650)
  }
}
byId('reset').onclick=restart
byId('listen').onclick=()=>{if(!locked)tone(queue[index])}
byId('help').onclick=()=>{
  if(locked)return
  const [s,f]=positions[beginner.indexOf(queue[index])]
  const hint=byId('hint')
  hint.hidden=!hint.hidden
  hint.textContent=s+' 弦 · '+(f?f+' 品':'空弦')
  byId('pos'+s+f).classList.toggle('active',!hint.hidden)
  byId('help').textContent=hint.hidden?'查看按法':'隐藏按法'
}
restart()
micControl(f=>answer(f,true))
