import {bars,locate} from './score.mjs'
const hz=24000
// null: empty selection, false: this tap would leave a gap.
export function selection(range,n){
 if(!range)return [n,n]
 const [lo,hi]=range
 if(n===lo-1)return [n,hi]
 if(n===hi+1)return [lo,n]
 if(n===lo)return lo===hi?null:[lo+1,hi]
 if(n===hi)return [lo,hi-1]
 return false
}
// Preserve the attack of each note. Extend the sustain by waveform-matched overlap/add.
export function stretch(input,rate){
 if(rate===1)return input
 const out=new Float32Array(Math.round(input.length/rate))
 const cuts=[0,...bars.flatMap(b=>b.events.map(e=>Math.round((e.time-.028)*hz))),input.length].filter(a=>a<=input.length)
 const win=480
 for(let n=1;n<cuts.length;n++){
  const anchor=u=>u===0||u===input.length?Math.round(u/rate):Math.round((u+672)/rate)-672
  const a=cuts[n-1],b=cuts[n],l=anchor(a),r=anchor(b)
  let count=Math.min(2160,b-a)
  out.set(input.subarray(a,a+count),l)
  if(l)for(let j=0;j<120;j++){
   out[l+j]*=j/120
   out[l-j-1]*=j/120
  }
  for(let x=l+count-win;x<r;x+=win){
   const limit=Math.min(win*2,r-x)
   let mid=Math.min(b-limit,Math.round((x-l)*rate)+a)
   let best=-Infinity,idx=mid
   for(let i=Math.max(a,mid-218);i<=Math.min(b-limit,mid+218);i+=3){
    let dot=0,energy=1e-10
    for(let j=0;j<Math.min(win,limit);j+=8){
     let v=input[i+j];dot+=v*out[x+j];energy+=v*v
    }
    const score=dot/Math.sqrt(energy)
    if(score>best){best=score;idx=i}
   }
   for(let j=0;j<limit;j++){
    const w=Math.min(1,j/win)
    out[x+j]+=w*(input[idx+j]-out[x+j])
   }
  }
 }
 return out
}
export class Transport{
 notes=null;range=null;_loop=false;speed=1;mode='listen';gap='0';t=bars[0].start;turn=0;playing=false
 get loop(){return this._loop}
 set loop(enabled){
  this._loop=enabled
  if(!enabled&&this.mode==='alternate'){
   this.mode='listen';this.gap='0';this.turn=0
  }
 }
 get bounds(){return this.loop&&this.range?this.range:[1,bars.length]}
 get start(){return this.loop&&this.notes?this.notes[0]:bars[this.bounds[0]-1].start}
 get end(){return this.loop&&this.notes?this.notes[1]:bars[this.bounds[1]-1].end}
 get frames(){return Math.round(this.end*hz/this.speed)-Math.round(this.start*hz/this.speed)}
 get wait(){
  let b=bars[this.bounds[0]-1]
  return Math.round(hz*(this.gap==='beat'?(b.end-b.start)/this.speed:Number(this.gap)))
 }
 get period(){return (this.frames+this.wait)/hz}
 get alt(){return this.mode==='alternate'&&this.loop}
 selectNotes(a,i,b,j){
  if(a>b||a===b&&i>j)return this.selectNotes(b,j,a,i)
  this.select(a,b)
  const next=bars[b-1].events[j+1]
  this.notes=[i?bars[a-1].events[i].time-.028:bars[a-1].start,next?next.time-.028:bars[b-1].end,i,j]
  this.t=this.start
 }
 select(a,b){this.notes=null;this.range=[Math.min(a,b),Math.max(a,b)];this.loop=true;this.turn=0;this.t=this.start}
 seek(bar,t=bars[bar-1].start){
  if(bar<this.bounds[0]||bar>this.bounds[1])this.loop=false
  this.t=this.loop?Math.max(this.start,Math.min(t,this.end-.0001)):t;this.turn=0
 }
 step(d){
  let [lo,hi]=this.bounds,i=locate(this.t).bar+d
  i=this.loop?(i<lo?hi:i>hi?lo:i):Math.max(lo,Math.min(hi,i))
  this.seek(i);return i
 }
 position(elapsed,startOffset=0){
  elapsed=Math.max(startOffset,elapsed)
  const f=Math.max(0,Math.round(elapsed*hz)),cycle=this.wait+this.frames
  const round=this.loop?Math.floor(f/cycle):0,frame=f-round*cycle
  const count=frame<this.wait?Math.ceil((this.wait-frame)/(this.gap==='beat'?this.wait/4:hz)):0
  return {round,count,period:this.period,quiet:this.mode==='silent'||(this.alt&&round%2===1),
   t:Math.min(this.end-.0001,this.start+Math.max(0,frame-this.wait)*this.speed/hz),done:!this.loop&&frame>=cycle}
 }
 toggle(){this.playing=!this.playing}
}
