const root=document.querySelector('#cinema')
const scene=root.querySelector('.scene')
const videos=[...scene.querySelectorAll('video')]
const tabs=[...root.querySelectorAll('[data-place]')]
const motion=root.querySelector('#motion')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let active=0, playing=!reduced.matches && !navigator.connection?.saveData
let visible=false, rotation, lastFrame=0, animation, render
const clocks=['America/Los_Angeles','America/New_York'].map(timeZone=>
 new Intl.DateTimeFormat('en-GB',{timeZone,timeStyle:'medium',hourCycle:'h23'}))
function clock(){
 const now=new Date()
 const city=active?'NYC':'SF'
 root.querySelector('#localtime').textContent=city+' / '+clocks[active].format(now)
}
setInterval(clock,1000)
function tick(time){
 if(time-lastFrame>50){
  lastFrame=time
  render?.(time)
 }
 animation=requestAnimationFrame(tick)
}
function sync(){
 clearTimeout(rotation)
 cancelAnimationFrame(animation)
 motion.textContent=playing?'Ⅱ':'▶'
 motion.setAttribute('aria-label',playing?'Pause films and rotation':'Play films and rotate cities')
 const run=playing&&visible&&!document.hidden
 videos.forEach((video,i)=>{
   if(run&&i===active){
    video.muted=true
    video.play().catch(error=>{
      if(error.name!=='AbortError'&&i===active){playing=false;sync()}
    })
   }else video.pause()
 })
 if(run){
  rotation=setTimeout(()=>choose(1-active),11000)
  animation=requestAnimationFrame(tick)
 }else render?.(lastFrame)
}
function choose(index){

 active=index
 scene.dataset.city=tabs[index].dataset.place
 document.title='Abusaad Khan — '+(index?'New York':'San Francisco')+' · Backend & AI'
 tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
 root.querySelector('#number').textContent='0'+(index+1)
 clock()
 sync()
}
tabs.forEach((tab,i)=>tab.onclick=()=>choose(i))
motion.onclick=()=>{playing=!playing;sync()}
document.addEventListener('visibilitychange',sync)
reduced.addEventListener('change',()=>{playing=false;sync()})
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(root)
choose(0)

// A beveled glyph mask gives each pixel a surface normal. Build it once.
// A small sample of the visible film is enough for the warped reflections.
function glass(){
 const canvas=root.querySelector('canvas')
 const w=canvas.width=960,h=canvas.height=380
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.font='780 372px Public'
 ctx.letterSpacing='-26px'
 ctx.fillStyle='white'
 const metrics=ctx.measureText('Saad')
 const x=(w-metrics.actualBoundingBoxRight+metrics.actualBoundingBoxLeft)/2
 const y=(h+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2
 ctx.fillText('Saad',x,y)
 const frame=ctx.getImageData(0,0,w,h)
 ctx.filter='blur(13px)'
 const copy=document.createElement('canvas')
 copy.width=w;copy.height=h
 copy.getContext('2d').drawImage(canvas,0,0)
 ctx.clearRect(0,0,w,h);ctx.drawImage(copy,0,0)
 ctx.filter='none'
 const depth=ctx.getImageData(0,0,w,h).data
 const indices=[],offsets=[],lights=[],cols=[]
 for(let i=0;i<w*h;i++){
  const p=i*4+3
  if(!frame.data[p])continue
  const u=i%w,v=Math.floor(i/w)
  const dx=(depth[p+8]-depth[p-8])/30,dy=(depth[p+8*w]-depth[p-8*w])/30
  const edge=1-depth[p]/255
  const shine=dx*.49+dy*.86
  const glint=190*Math.pow(Math.abs(shine),5)+Math.max(0,edge-.33)*730
  const light=32+glint+shine*72+28*Math.sin((v+u*.24)*.027)
  const sx=Math.round((u+dx*92+Math.sin(v*.025)*20)/5)
  const sy=Math.round((h-v+dy*98)/5)
  indices.push(i*4);cols.push(u);lights.push(light)
  offsets.push(4*(Math.min(191,Math.max(0,sx))+192*Math.min(75,Math.max(0,sy))))
 }
 const sample=document.createElement('canvas')
 sample.width=192;sample.height=76
 const s=sample.getContext('2d',{willReadFrequently:true})
 const posters=videos.map(v=>{
   const img=new Image()
   img.onload=()=>render?.(lastFrame)
   img.src=v.poster
   return img
 })
 const sweep=new Float32Array(w)
 const pixels=frame.data
 const resize=()=>{if(!playing)render?.(lastFrame)}
 new ResizeObserver(resize).observe(root)
 return time=>{
  const video=videos[active]
  const source=video.readyState>=2?video:posters[active]
  const width=source.videoWidth||source.naturalWidth
  const height=source.videoHeight||source.naturalHeight
  if(!width)return
  const scale=Math.max(root.clientWidth/width,root.clientHeight/height)
  const sw=canvas.clientWidth/scale,sh=sw*h/w
  s.drawImage(source,(width-sw)/2,(height-sh)/2,sw,sh,0,0,192,76)
  const src=s.getImageData(0,0,192,76).data
  const phase=playing?(time%5500)/5500:0.4
  for(let j=0;j<w;j++)sweep[j]=62*Math.exp(-(((j-phase*1450+240)/90)**2))
  for(let j=0;j<indices.length;j++){
    const p=indices[j],q=offsets[j],light=lights[j]+sweep[cols[j]]
    pixels[p]=src[q]*.95+light
    pixels[p+1]=src[q+1]*.98+light+3
    pixels[p+2]=src[q+2]+light+7
  }
  ctx.putImageData(frame,0,0)
  root.classList.add('ready')
 }
}
document.fonts.load('780 372px Public').then(()=>{render=glass();render(lastFrame)})
