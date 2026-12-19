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
export function render(bars,offset=0){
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
export function paint(e,count){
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
