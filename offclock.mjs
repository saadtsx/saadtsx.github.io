import {renderBeat} from './beat.mjs'

const deck = document.querySelector('.deck')
const spin = deck.querySelector('#spin')
const cue = deck.querySelector('.cue')
const Audio = window.AudioContext || window.webkitAudioContext
let ctx, output, samples, loop
function stop() {
  loop?.stop()
  loop = null
  deck.classList.remove('playing')
  spin.textContent = '▶ Play loop'
}
function play(index) {
  try {
    if (!ctx) {
      ctx = new Audio()
      output = ctx.createDynamicsCompressor()
      output.connect(ctx.destination)
      samples = renderBeat(ctx.sampleRate).map(data => {
        const buffer = ctx.createBuffer(1,data.length,ctx.sampleRate)
        buffer.copyToChannel(data,0)
        return buffer
      })
    }
    if (ctx.state !== 'running') ctx.resume().catch(unavailable)
    const voice = ctx.createBufferSource()
    voice.buffer = samples[index]
    voice.loop = index === 0
    voice.connect(output)
    voice.start()
    return voice
  } catch { unavailable() }
}
function unavailable() {
  stop()
  cue.textContent = 'Audio unavailable in this browser.'
}
if (Audio) {
  spin.disabled = false
  spin.onclick = () => {
    if (loop) return stop()
    loop = play(0)
    if (loop) {
      spin.textContent = '■ Stop loop'
      deck.classList.add('playing')
    }
  }
  deck.querySelectorAll('.pads button').forEach((pad,i) => {
    pad.disabled = false
    pad.onclick = () => {
      play(i+1)
      pad.classList.add('hit')
      setTimeout(()=>pad.classList.remove('hit'),120)
    }
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()})
  window.addEventListener('pagehide',stop)
} else unavailable()

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const section = document.querySelector('#offclock')
const disc = deck.querySelector('.disc')
const ball = section.querySelector('.ball')
const lap = section.querySelector('#lap')
function transition() {
  if (reduced.matches || !ball.animate) return
  ball.getAnimations().forEach(animation=>animation.cancel())
  disc.getAnimations().filter(animation=>animation.id==='landing').forEach(animation=>animation.cancel())
  const box = section.getBoundingClientRect()
  const center = disc.getBoundingClientRect()
  const matrix = lap.getScreenCTM()
  if (!matrix) return
  const length = lap.getTotalLength()
  const x = center.left + center.width/2
  const y = center.top + center.height/2
  const frames = []
  function frame(px,py,t,size,opacity) {
    frames.push({offset:t,opacity,transform:'translate('+(px-box.left-9)+'px,'+(py-box.top-9)+'px) rotate('+(t*1080)+'deg) scale('+size+')'})
  }
  for (let i=0;i<=80;i++) {
    const t=i/80
    const point=lap.getPointAtLength(t*length).matrixTransform(matrix)
    frame(point.x,point.y,t*.64,.7,Math.min(t*12,1))
  }
  const end=lap.getPointAtLength(length).matrixTransform(matrix)
  for (let i=1;i<=32;i++) {
    const t=i/32
    const arc=4*t*(1-t)
    frame(end.x+(x-end.x)*t,end.y+(y-end.y)*t-68*arc,.64+.36*t,.7+.95*arc,1)
  }
  ball.animate(frames,{duration:2050})
  disc.animate([{scale:'1'},{scale:'.91',offset:.24},{scale:'1.06',offset:.55},{scale:'1'}],
    {id:'landing',delay:2010,duration:460,easing:'ease-out'})
}
const replay = section.querySelector('.retrace')
replay.onclick = transition
replay.disabled = reduced.matches
reduced.addEventListener('change',()=>{ replay.disabled = reduced.matches })
if ('IntersectionObserver' in window) {
  const entry = new IntersectionObserver(([event])=>{
    if (!event.isIntersecting) return
    transition()
    entry.unobserve(section)
  },{threshold:.38})
  entry.observe(section)
}
window.addEventListener('resize',()=>ball.getAnimations?.().forEach(animation=>animation.cancel()))
