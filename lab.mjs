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
const counts = document.querySelector('#pr-counts')
const more = document.querySelector('#more-pr')
let last = 0
let expanded = false

function render(rows, source) {
  const today = new Date()
  const from = new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-89)).toISOString().slice(0,10)
  const recent = rows.filter(row => row.created >= from)
  const links = recent.map(row => {
    const match = /^https:\/\/github\.com\/[\w.-]+\/([\w.-]+)\/pull\/(\d+)$/.exec(row.url)
    if (!match || !['merged','open','closed'].includes(row.state)) throw Error()
    const link = document.createElement('a')
    link.href = row.url
    link.className = row.state
    const repo = document.createElement('small')
    repo.textContent = row.created.slice(5) + ' · ' + match[1] + ' #' + match[2]
    const title = document.createElement('span')
    title.textContent = row.title
    const state = document.createElement('b')
    state.textContent = row.state + ' ↗'
    link.append(repo, title, state)
    return link
  })
  function draw() {
    activity.replaceChildren(...links.slice(0, expanded ? links.length : 3))
    more.hidden = links.length <= 3
    more.setAttribute('aria-expanded', String(expanded))
    more.textContent = expanded ? 'Show fewer' : 'Show all ' + links.length + ' pull requests'
  }
  more.onclick = () => { expanded = !expanded; draw() }
  draw()
  counts.hidden = false
  const tally = state => recent.filter(r => r.state === state).length
  counts.textContent = recent.length + ' submitted  /  ' + tally('merged') + ' merged  /  ' + tally('open') + ' open  /  ' + tally('closed') + ' closed without merge'
  status.textContent = source
}

async function read(url) {
  const res = await fetch(url, {signal: AbortSignal.timeout(9000)})
  if (!res.ok) throw Error()
  return res.json()
}

async function refresh() {
  if (document.hidden || Date.now() - last < 295000) return
  last = Date.now()
  read('https://api.github.com/repos/saadtsx/saadtsx.github.io/actions/workflows/replay.yml/runs?status=completed&per_page=1').then(data => {
    const run = data.workflow_runs[0]
    if (!run || !Number.isSafeInteger(run.id)) return
    const a = document.querySelector('#replay-run')
    a.href = 'https://github.com/saadtsx/saadtsx.github.io/actions/runs/' + run.id
    a.textContent = 'Replay · ' + run.updated_at.slice(0,10) + ' · ' + run.conclusion + ' ↗'
  }).catch(() => {})
  try {
    const data = await read('https://api.github.com/search/issues?q=author%3Asaadtsx+is%3Apr+is%3Apublic+-user%3Asaadtsx+draft%3Afalse&sort=created&order=desc&per_page=100')
    if (data.incomplete_results || !data.items.length) throw Error()
    const rows = data.items.map(item => ({
      url:item.html_url, created:item.created_at.slice(0,10), title:item.title,
      state:item.pull_request.merged_at ? 'merged' : item.state
    }))
    render(rows, 'Checked ' + new Date().toISOString().slice(11,16) + ' UTC')
  } catch {
    try {
      render(await read('https://raw.githubusercontent.com/saadtsx/saadtsx/main/activity.json'), 'Saved GitHub snapshot')
    } catch {
      status.textContent = 'Update unavailable'
    }
  }
}
refresh()
document.addEventListener('visibilitychange', refresh)
setInterval(refresh, 300000)
