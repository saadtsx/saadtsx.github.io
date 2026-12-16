// Render a four-bar loop once. Sample offsets keep the drums in time even
// when the browser is busy rendering the rest of the portfolio.
export function renderBeat(rate) {
  const beat = rate * 60 / 124
  const mix = new Float32Array(Math.round(16 * beat))
  const tau = 2 * Math.PI
  const hz = midi => 440 * 2 ** ((midi - 69) / 12)
  let seed = 31
  const noise = () => ((seed = Math.imul(seed,1664525) + 1013904223 | 0) / 2147483648)
  function sound(seconds, sample) {
    return Float32Array.from({length:Math.round(seconds * rate)}, (_,i) =>
      sample(i/rate) * Math.min(1,(seconds * rate - i) / (rate * .008)))
  }
  const kick = sound(.39,t => .4 * Math.sin(tau * (50*t + 2.8*(1-Math.exp(-54*t)))) * Math.exp(-11*t))
  const clap = sound(.18,t => noise() * .14 * Math.exp(-19*t) * (1 + .45*Math.cos(420*t)))
  let last = 0
  const hat = sound(.09,t => {
    const next = noise(), high = next - last
    last = next
    return .067 * high * Math.exp(-48*t)
  })
  const notes = [[62,65,69,76],[58,62,65,69],[60,64,67,72],[57,60,64,67]]
  const chords = notes.map(keys => sound(.82,t => keys.reduce((s,key) =>
    s + .051 * Math.sin(tau*hz(key)*t),0) * Math.min(1,t*120) * Math.exp(-5*t)))
  function add(sample, position, gain=1) {
    const start = Math.round(position * beat)
    for(let i=0;i<sample.length;i++) mix[(start+i)%mix.length] += sample[i]*gain
  }
  notes.forEach(([root],bar) => {
    const bass = sound(.32,t => .17*Math.sin(tau*hz(root-24)*t)*Math.min(1,t*65)*Math.exp(-6*t))
    for(let step=0;step<4;step++) {
      const time = bar*4+step
      add(kick,time)
      if(step%2) add(clap,time+.008)
      add(hat,time+.5)
      add(hat,time+.78,.37)
      add(bass,time+.48)
    }
    for(const offset of [0,1.5,2.75]) {
      add(chords[bar],bar*4+offset)
      add(chords[bar],bar*4+offset+.75,.23)
    }
  })
  return [mix,kick,clap,hat,chords[0]]
}
