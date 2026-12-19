export function selection(range,n){
 if(!range)return [n,n]
 const [a,b]=range
 if(n<a)return [n,b]
 if(n>b)return [a,n]
 if(a<b&&n===b)return [a,b-1]
 if(a<b&&n===a)return [a+1,b]
 return [n,n]
}
export function bounds(bars,range,indices){
 if(!range)return [0,bars.at(-1).end]
 const a=bars[range[0]-1],b=bars[range[1]-1]
 if(!indices)return [a.start,b.end]
 const left=a.events[indices[0]],right=b.events[indices[1]]
 return [left.tick,right.tick+right.units]
}
export function cycle(opts,start,end,round){
 const {bpm:base,target,ramp,gap,beats,mode}=opts
 const bpm=ramp?Math.min(Math.max(base,target),base+5*Math.floor(round/3)):base
 const unit=15/bpm,wait=gap==='beat'?beats*4*unit:Number(gap)
 const quiet=mode==='silent'||(mode==='alternate'&&round%2===1)
 return {bpm,unit,wait,quiet,duration:wait+(end-start)*unit}
}
// The same string cannot sustain two pitches. The next attack damps the last.
export function voices(events,start,end,bpm,capo,origin=start,previousBpm=bpm,previous=null){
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
export function progressValue(t,dragging,value){
 return dragging?value:Math.floor(t)
}
