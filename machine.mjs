// Orthographic drawing: dimensions are in local conveyor coordinates.
const paper='#faf9f5', dark='#242521', light='#deded6'
const point=([x,y,z])=>[134+x-y,72+(x+y)*.45-z].join(',')
const path=(points,fill='none',extra='')=>'<path d="M'+points.map(point).join(' L')+(fill==='none'?'':' Z')+'" fill="'+fill+'" '+extra+'/>'
function box(x,y,z,w,d,h,top=paper,left=light,right=paper){
  const a=[x,y,z+h],b=[x+w,y,z+h],c=[x+w,y+d,z+h],e=[x,y+d,z+h]
  return path([a,b,c,e],top)+path([e,c,[x+w,y+d,z],[x,y+d,z]],left)+path([b,c,[x+w,y+d,z],[x+w,y,z]],right)
}
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
function parcel(){
  return box(130,12,0,82,78,77,'#ff703a','#fc4b13','#df370a')+
    path([[164,12,77],[178,12,77],[178,90,77],[164,90,77]],'#ffb18c')+
    path([[164,90,77],[178,90,77],[178,90,51],[164,90,51]],'#ff9464')+
    path([[212,30,60],[212,70,60],[212,70,31],[212,30,31]],paper)+
    repeat(12,i=>path([[212,34+i*2.8,55],[212,34+i*2.8,41]],'none','stroke-width="'+(i%3?1:2)+'"'))+
    repeat(2,i=>path([[141+i*7,90,13],[141+i*7,90,27],[138+i*7,90,22],[141+i*7,90,27],[144+i*7,90,22]]))
}
function scanner(){
  return box(49,1,0,24,8,105,paper,dark)+box(49,0,98,24,105,9)+box(49,96,0,24,9,98)+
    box(54,101,46,14,6,27,dark,dark)+box(57,107,62,8,1,4,'#ff551b','#ff551b')+
    repeat(5,i=>path([[52,105,83-i*2],[70,105,83-i*2]]))
}
function belt(){
 let out=path([[4,7,-52],[340,7,-52],[340,110,-52],[4,110,-52]],'url(#hatch)','stroke="none"')
 for(const x of [18,285]) for(const y of [8,89]) out+=box(x-4,y-3,-50,27,17,4)+box(x,y,-46,19,11,33,paper,dark)
 out+=box(0,0,-19,336,105,16,paper,dark,light)
 for(let x=4;x<332;x+=12){
   out+=path([[x,5,-1],[x,99,-1]],'none','stroke-width="10" stroke-linecap="round"')+
    path([[x,5,-1],[x,99,-1]],'none','stroke-width="7.6" stroke="url(#metal)" stroke-linecap="round"')
 }
 out+=box(0,101,-18,336,5,19)
 out+=repeat(14,i=>'<circle fill="'+paper+'" cx="'+(39+24*i)+'" cy="'+(133+24*i*.45)+'" r="2.2"/>')
 out+=repeat(7,i=>path([[238+i*6,106,-4],[244+i*6,106,-14]]))
 return out
}
export function draw(){
 const svg=(body,view='0 -20 500 347')=>'<svg viewBox="'+view+'" aria-hidden="true" fill="none" stroke="'+dark+'" stroke-width="1.45" stroke-linejoin="round"><defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#99998e" stroke-width=".9"/></pattern><linearGradient id="metal" x1="0" x2="3%" y1="0" y2="13%" spreadMethod="reflect"><stop stop-color="#faf9f5"/><stop offset="1" stop-color="#dadad3"/></linearGradient></defs>'+body+'</svg>'
 document.querySelector('#machine').innerHTML=svg(belt()+scanner()+'<g id="package">'+parcel()+'</g>'+
  '<g stroke-dasharray="4 4" stroke-width="1" stroke="#77776c"><path d="M269 65l36-36h38M103 177l-42 42H28"/></g><g fill="#f54b18" stroke="none"><circle cx="269" cy="65" r="3"/><circle cx="103" cy="177" r="3"/></g><g font-family="monospace" font-size="11" fill="#55564f" stroke="none"><text x="349" y="33">5bf46100</text><text x="27" y="235">WORKER 01</text></g>')
 const icons=[parcel(),repeat(3,i=>box(120,7,i*19,74,74,9,i===2?'#ff5b21':paper)),box(115,0,0,79,77,42)+box(130,15,42,49,47,36,'#ff6729','#fa4919'),repeat(5,i=>box(108+i*15,10,0,11,61,[19,39,74,51,30][i],paper,i===2?'#ff4c14':light))]
 document.querySelectorAll('.stamp').forEach((el,i)=>{
   el.innerHTML='<svg viewBox="'+['160 52 188 172','150 64 180 165','149 47 180 175','155 48 170 170'][i]+'" stroke="#20211f" stroke-width="3.4" stroke-linejoin="round">'+icons[i]+'</svg>'
 })
}
