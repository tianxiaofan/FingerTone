import {extension} from './part.mjs'
import {timesByBar} from './times.mjs'
// Milliseconds in original recording. One column per onset, string/fret pairs.
const intro='42 30 23 30 53 40 H42 23 30'
const verse='60 23 23 30 30+53 40 32 20'
const shapes={
 a:['Em7','xx203x','002040'],b:['Cmaj7','x3003x','030040'],
 g:['G','3x003x','300040'],d:['D/F♯','2xxx3x','100040'],
 e:['Em7','0xx03x','000040'],c:['Cmaj7','x300x0','030000'],
 f:['D/F♯','2xx2xx','100200'],h:['G','3x0x0x','300000'],i:['D/F♯','2xxx1x','200010']
}
const moreShapes={
 i:['Em','0xx00x','000000'],j:['C','x3xx1x','030010'],k:['G','3xxx0x','300000'],
 l:['Em','0x20xx','002000'],m:['Cmaj7','x3x0xx','030000'],n:['G','3xx0xx','300000'],
 o:['G','3x0xxx','300000'],p:['D/F♯','2xx0xx','100000'],q:['D','xx0232','000132'],
 r:['G','3xx20x','300200'],s:['D/F♯','2xxx32','100043'],t:['Em7','0xx032','000031'],
 u:['Cadd9','x30xx0','030000'],v:['G','3xx20x','300200'],w:['B','x2xx0x','010000'],
 x:['Em7','0x00x5','000004'],y:['Cadd9','x3xx33','020034'],z:['Am7','x0xx1x','000010'],
 A:['D','xx00x0','000000'],B:['Dsus4','xx00xx','000000'],C:['G','3x02xx','300200'],
 D:['D','xx02xx','000200'],E:['G','3xxxxx','300000'],F:['C','x3xx3x','030040'],
 H:['Em7','0xxx3x','000040'],K:['D/F♯','2xx20x','100200']
}
const raw=[
 [intro,'ab',4,[312,803,1255,1751,2192,2661,2877,3119,3592]],
 ['63 40 23 30 63 23 62 23','gd',6,[4026,4494,4961,5449,5921,6388,6884,7328]],
 [intro,'ab',4,[7795,8290,8761,9226,9662,10125,10342,10576,11045]],
 ['63 40 23 30 63 30 23 62 30 23','gd',7,[11496,11933,12370,12829,13289,13528,13754,14206,14440,14697]],
 [verse,'ec',4,[15152,15628,16111,16558,17004,17451,17909,18337]],
 ['63 23 23 30 30+53 32 20 32+62 P30 40','gf',7,[18801,19276,19735,20209,20671,21124,21350,21592,21805,22055]],
 [verse,'ec',4,[22523,23015,23496,23952,24420,24863,25316,25788]],
 ['63 20 40 32 20 21+62 P20 32 21 20 30','hi',5,[26212,26705,27162,27623,27865,28092,28300,28534,28776,29026,29469]]
]
for(const [i,[str,keys,at,units]] of extension.entries()){
 const [line,ids,change]=str?[str,keys,at]:raw[keys-1]
 raw.push([line,ids,change,timesByBar[i],units])
}
export const bars=raw.map(([line,ids,change,times,durations],j)=>{
 const events=line.split(' ').map((token,i)=>({
 time:times[i]/1000,notes:token.replace(/[HPS]/,'').split('+').map(s=>[+s[0],+s[1]]),
 technique:token.match(/[HPS]/)?.[0],index:i,bar:j+1,chord:i>=change?1:0,
 units:durations?parseInt(durations[i],17):(times[i+1]??raw[j+1]?.[3][0]??246879)-times[i]<355?1:2}))
 return {start:(times[0]-28)/1000,end:((raw[j+1]?.[3][0]??246879)-28)/1000,
 chords:[...ids].map((key,i)=>({shape:(j>=8&&moreShapes[key])||shapes[key],idx:i?change:0})),events}
})
export function locate(t){
 const b=bars.find(b=>t<b.end)||bars.at(-1)
 return b.events.findLast(e=>e.time<=t)||b.events[0]
}
