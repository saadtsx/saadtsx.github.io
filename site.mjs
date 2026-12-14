import {draw} from './machine.mjs'
import {inspect} from './data/desk.mjs'
const $=s=>document.querySelector(s)
draw()
function openLink(){
 const section=document.getElementById(location.hash.slice(1))
 if(section?.matches('details')) section.open=true
}
openLink()
addEventListener('hashchange',openLink)
const read=async name=>{
 const r=await fetch('./data/'+name+'.json')
 if(!r.ok) throw Error(name)
 return r.json()
}
$('#replay').onclick=async()=>{
 const replay=$('#replay')
 replay.disabled=true
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 for(const [offset,label,delay] of [[84,'01 / Receipt saved',850],[84,'Worker crashed before reply',1200],[0,'Lease expired · retry',900],[70,'02 / Same event ID',950],[0,'2 requests · 1 receipt',0]]){
   $('#status').textContent=label
   if(!reduced) $('#package').style.cssText='transition: transform .65s ease; transform:translate('+offset+'px,'+(offset*.45)+'px)'
   await new Promise(done=>setTimeout(done,delay))
 }
 replay.disabled=false
}
function range(id,show){
 const input=$(id)
 input.oninput=()=>show(+input.value)
 input.oninput()
}
range('#micro',value=>{
 const stamp='09:00:00.123'+String(value).padStart(3,'0')
 $('#time').textContent=stamp
 const current='09:00:00.123500'
 const ms=s=>Date.parse('2026-12-14T'+s+'Z')
 const status=win=>win?'Out for delivery':'Delivered'
 $('#result').textContent='Millisecond comparison → '+status(ms(stamp)>=ms(current))+'\nMicrosecond comparison → '+status(stamp>=current)+(stamp===current?'\nEqual timestamps use the incoming row.':'')
})
read('run').then(run=>range('#day',n=>{
 const d=run.days[n-1]
 $('#daily').textContent=d.synthetic_date+' · '+d.events+' events · '+d.p95_ms+' ms p95'
})).catch(()=>$('#daily').textContent='Run unavailable. See the benchmark link.')
read('cases').then(rows=>{
 let index=0
 const state=r=>r.after==='fail'?'fail':r.before==='fail'?'fixed':'pass'
 const squares=rows.map(r=>{
   const square=document.createElement('span')
   square.className=state(r)
   $('#matrix').append(square)
   return square
 })
 function render(step){
   const filter=$('#filter').value
   const selected=rows.filter(r=>filter==='all'||state(r)===filter)
   index=(index+step+selected.length)%selected.length
   const row=selected[index]
   squares.forEach((s,i)=>s.classList.toggle('active',rows[i]===row))
   $('#question').textContent='#'+row.id+' · '+row.before+' → '+row.after+'\n'+row.question+'\nExpected '+row.expected+' · got '+row.actual+(row.errors.length?'\nFailed checks: '+row.errors.join(', '):'')
   $('#count').textContent=(index+1)+' / '+selected.length
 }
 $('#filter').onchange=()=>{index=0;render(0)}
 $('#prev').onclick=()=>render(-1)
 $('#next').onclick=()=>render(1)
 render(0)
}).catch(()=>$('#question').textContent='Cases unavailable. See the paired report.')
const model=read('model').catch(()=>null)
$('form').onsubmit=async e=>{
 e.preventDefault()
 const m=await model
 if(!m){$('#answer').textContent='Model unavailable. Open the full app.';return}
 const {field,answer}=inspect(m,$('#ask').value,{shippingInformation:'Ships in 2 weeks',warrantyInformation:'1 year warranty',returnPolicy:'30 day return policy',availabilityStatus:'In stock',minimumOrderQuantity:3})
 $('#answer').textContent=field+' → '+answer
}
