// MIDI note numbers use concert A4 = 440 Hz.
globalThis.FT = (() => {
  const tuning=[null,64,59,55,50,45,40]
  const midi=(s,f)=>tuning[s]+f
  const roots='C D♭ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')
  const steps=[0,2,4,5,7,9,11]
  const names='CDEFGAB'
  function scale(k) {
    const start=names.indexOf(roots[k][0])
    return steps.map((offset,i)=>{
      const letter=(i+start)%7
      const distance=(k+offset-steps[letter]+12)%12
      return names[letter]+(distance===11?'♭':distance===1?'♯':'')
    })
  }
  const hz=n=>440*2**((n-69)/12)
  const note=n=>roots[n%12]+(Math.floor(n/12)-1)
  const cents=(freq,n)=>1200*Math.log2(freq/hz(n))
  const matches=(freq,n)=>Math.abs(cents(freq,n))<40
  const positions=[[5,3],[4,0],[4,2],[4,3],[3,0],[3,2],[2,0],[2,1]]
  const beginner=positions.map(p=>midi(...p))
  function roundOfNotes(){
    const q=[]
    while(q.length<100){
      const n=beginner[Math.floor(Math.random()*8)]
      if(n!==q.at(-1))q.push(n)
    }
    return q
  }
  const beat=bpm=>60/bpm
  // Cumulative mean normalized difference. Refine the first strong valley.
  function pitch(x,sr){
    let energy=0
    for(const v of x)energy+=v*v
    if(Math.sqrt(energy/x.length)<.004)return null
    const end=Math.min(x.length>>1,Math.ceil(sr/67))
    const curve=new Float32Array(end+1)
    let total=0
    for(let tau=1;tau<=end;tau++){
      let d=0
      for(let j=0;j<x.length-end;j+=3)d+=(x[j]-x[j+tau])**2
      total+=d
      curve[tau]=total?d*tau/total:1
      const a=curve[tau-2],b=curve[tau-1],c=curve[tau]
      if(tau>=3&&b<.15&&a>b&&c>=b){
        // Check the first period before filtering, never a later subharmonic.
        const f=sr/(tau-1+.5*(a-c)/(a-2*b+c))
        return f<=1400?f:null
      }
    }
    return null
  }
  return {midi,roots,steps,scale,hz,note,cents,matches,positions,beginner,roundOfNotes,beat,pitch}
})()
