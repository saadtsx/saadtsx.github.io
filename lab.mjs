const chart = document.querySelector('#marks')
const controls = document.querySelector('#lab-switch')

async function plot() {
  const marks = await (await fetch('data/helm.json')).json()
  if (!/^[01+]{1000}$/.test(marks)) throw Error('Unexpected replay')
  const dots = document.createDocumentFragment()
  for (const [i, mark] of [...marks].entries()) {
    const dot = document.createElementNS(chart.namespaceURI, 'rect')
    dot.setAttribute('x', i % 50 * 8)
    dot.setAttribute('y', Math.floor(i / 50) * 8)
    dot.setAttribute('width', 6)
    dot.setAttribute('height', 6)
    if (mark === '1') dot.classList.add('hit')
    if (mark === '+') {
      dot.classList.add('gain')
      dot.style.setProperty('--delay', (i % 50 * 9) + 'ms')
    }
    dots.append(dot)
  }
  chart.append(dots)
  const buttons = [...controls.querySelectorAll('button')]
  function show(index) {
    chart.classList.toggle('after', index === 1)
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
    const matches = [...marks].filter(m => m === '1' || (m === '+' && index === 1)).length
    document.querySelector('#lab-score').textContent = (matches / 10).toFixed(1) + '%'
  }
  buttons.forEach((button, index) => button.onclick = () => show(index))
  controls.hidden = false
  show(1)
}

plot().catch(() => { chart.style.display = 'none' })

const activity = document.querySelector('#wire-items')
const status = document.querySelector('#wire-status')
let last = 0
async function refresh() {
  if (document.hidden || Date.now() - last < 295000) return
  last = Date.now()
  try {
    const response = await fetch('https://api.github.com/search/issues?q=author%3Asaadtsx+is%3Apr+is%3Apublic+-user%3Asaadtsx&sort=updated&order=desc&per_page=3', {signal: AbortSignal.timeout(9000)})
    if (!response.ok) throw Error()
    const {items} = await response.json()
    const rows = items.map(item => {
      const match = /^https:\/\/github\.com\/[^/]+\/([^/]+)\/pull\/(\d+)$/.exec(item.html_url)
      if (!match) throw Error()
      const link = document.createElement('a')
      link.href = item.html_url
      const repo = document.createElement('small')
      repo.textContent = match[1] + ' #' + match[2]
      const title = document.createElement('span')
      title.textContent = item.title
      const state = document.createElement('b')
      state.textContent = (item.pull_request.merged_at ? 'merged' : item.state) + ' ↗'
      link.append(repo, title, state)
      return link
    })
    if (!rows.length) throw Error()
    activity.replaceChildren(...rows)
    status.textContent = 'Checked ' + new Date().toISOString().slice(11,16) + ' UTC'
  } catch {
    status.textContent = 'Live update unavailable'
  }
}
refresh()
document.addEventListener('visibilitychange', refresh)
setInterval(refresh, 300000)
