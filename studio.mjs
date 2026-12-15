const sheet = document.querySelector('#sheet')
for (const link of document.querySelectorAll('[data-resume]')) {
  link.addEventListener('click', event => {
    if (!sheet.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    sheet.showModal()
    sheet.scrollTop = 0
  })
}
sheet.querySelector('button').onclick = () => sheet.close()
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return
  const box = sheet.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) sheet.close()
})

// Model only the two spellings from Taskdesk #3131.
const panel = document.querySelector('.console')
const units = document.querySelector('#units')
const patch = document.querySelector('#patch')
const duration = document.querySelector('#duration')
let fixed = false, short = false
function render() {
  panel.dataset.fixed = String(fixed)
  panel.dataset.short = String(short)
  units.textContent = short ? '820ms' : '820 milliseconds'
  patch.textContent = fixed ? 'Undo fix ↶' : 'Apply fix ↗'
  patch.setAttribute('aria-pressed', String(fixed))
  document.querySelector('#revision').textContent = fixed ? 'After fix' : 'Before fix'
  duration.textContent = fixed || short ? '00:00:00.820' : '13:40:00.000'
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    duration.animate([{transform:'rotateX(-60deg)',opacity:.3},{transform:'rotateX(0)',opacity:1}],{duration:300,easing:'ease-out'})
  }
}
units.onclick = () => { short = !short; render() }
patch.onclick = () => { fixed = !fixed; render() }
