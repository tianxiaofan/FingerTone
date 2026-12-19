export function compile(song){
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
