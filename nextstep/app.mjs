import { route, records, approve, advance, followup } from './agent.mjs'
import { retrieve } from './retrieval.mjs'
import { runner, safeQuestion, canChat, remember } from './inference.mjs'
import { checks } from './checks.mjs'

const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
function el(tag, text, cl) {
  const n = document.createElement(tag)
  if (text !== undefined) n.textContent = text
  if (cl) n.className = cl
  return n
}
function button(label, fn, cl = 'secondary') {
  const b = el('button', label, cl)
  b.type = 'button'
  b.onclick = fn
  return b
}
const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
let api = false
if (local) {
  try {
    const cfg = await fetch('./api/status', { signal: AbortSignal.timeout(2000) }).then((r) =>
      r.json(),
    )
    api = cfg.model === true
    if (api) {
      $('#mode').textContent = 'Model on · Unmatched questions go to OpenAI'
      $('.hint').textContent = 'Fictional details only. OpenAI may receive unmatched questions.'
    }
  } catch {}
}
const cloud = $('#cloud')
const fast = $('#fast')
fast.hidden = location.hostname !== 'saadtsx.github.io'
const oldHint = $('.hint').textContent
let pending
cloud.onchange = () => {
  history = []
  $('#chat').checked = cloud.checked
  mode.textContent = cloud.checked
    ? 'Fictional data · Hosted chat'
    : 'Fictional data · Local answers'
  $('.hint').textContent = cloud.checked
    ? 'Qwen · hosted on Vercel. First reply may take a minute. Check AI answers.'
    : oldHint
  if (cloud.checked) $('#message').focus()
}
const semantic = runner('./semantic.worker.mjs')
const writer = runner('./writer.worker.mjs')
let loading = null
const mode = $('#mode')
function warm() {
  if (api || loading) return loading
  mode.textContent = 'Fictional data · Loading MiniLM…'
  loading = semantic
    .start()
    .then(() => {
      mode.textContent = 'Fictional data · MiniLM ready on device'
      return true
    })
    .catch(() => {
      mode.textContent = 'Fictional data · Local fallback'
      loading = null
      return false
    })
  return loading
}
if (!api && !navigator.connection?.saveData)
  $('#message').addEventListener('focus', () => {
    if (!cloud.checked) warm()
  })
let history = [],
  cancelled = false
const send = $('#question button')
function chatBusy(active) {
  cloud.disabled = active
  send.textContent = active ? 'Stop' : 'Send'
  send.type = active ? 'button' : 'submit'
  $('#write').disabled = active
  $('#unload').hidden =
    active || ($('#topic').disabled === false && $('#write').textContent !== 'Generate')
}
send.onclick = (e) => {
  if (send.type !== 'button') return
  e.preventDefault()
  pending?.abort()
  cancelled = true
  writer.stop()
}
$('#clear-chat').onclick = () => setRole(role)
let writerId = 0
function stopWriter() {
  writerId++
  writer.stop()
  $('#writer-state').textContent = 'Optional · on device'
  $('#write').disabled = false
  $('#unload').textContent = 'Stop'
  $('#write').textContent = 'Load & generate'
  $('#unload').hidden = true
  $('#generated').textContent = ''
  $('#topic').disabled = false
}
$('#unload').onclick = stopWriter
$('#write').onclick = async () => {
  const key = ++writerId
  const out = $('#generated')
  $('#write').disabled = true
  $('#topic').disabled = true
  $('#unload').hidden = false
  out.textContent = 'Preparing SmolLM2 on this device…'
  try {
    await writer.start((p) => {
      if (key === writerId) out.textContent = 'Loading model · ' + p + '%'
    })
    if (key !== writerId) return
    out.textContent = 'Writing a practice question…'
    const started = performance.now()
    const result = await writer.ask({ topic: $('#topic').value })
    if (key !== writerId) return
    const ms = performance.now() - started
    const question = safeQuestion(result.value)
    out.textContent =
      question || 'I skipped that suggestion. Try another topic, or use the practice plan below.'
    $('#writer-state').textContent = 'SmolLM2 · ' + (ms / 1000).toFixed(1) + 's'
    $('#write').textContent = 'Generate'
    $('#unload').textContent = 'Unload'
    record({
      via: 'SmolLM2',
      role,
      tool: question ? 'practice_draft' : 'withheld',
      ms,
      tokens: null,
      cost: 0,
    })
  } catch {
    if (key === writerId) {
      stopWriter()
      out.textContent = 'Model unavailable. You can still use Plan my interview.'
    }
  } finally {
    if (key === writerId) {
      $('#write').disabled = false
      $('#topic').disabled = false
    }
  }
}
function record(event) {
  data.events.push(event)
  data.events = data.events.slice(-100)
  save()
}
const empty = () => ({ queue: [], events: [] })
let data = empty()
try {
  data = JSON.parse(sessionStorage.getItem('follow-through-v1')) || data
} catch {}
function save() {
  try {
    sessionStorage.setItem('follow-through-v1', JSON.stringify(data))
  } catch {}
  $('#badge').textContent = data.queue.filter((j) => j.stage !== 'done').length
}
let role = 'student',
  memory = null,
  generation = 0,
  busy = false
const messages = $('#messages')
function go(view) {
  for (const id of ['ask', 'ops', 'eval']) $('#' + id).hidden = id !== view
  all('[data-view]').forEach((b) =>
    b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'),
  )
  if (view === 'ops') renderOps()
  if (view === 'eval') loadReplay()
  window.scrollTo({ top: 0 })
}
all('[data-view]').forEach((b) => (b.onclick = () => go(b.dataset.view)))
const presets = {
  student: [
    'When can I speak with Meera?',
    'When is my session?',
    'Remind me on Saturday',
    'Draft a weekly report',
    'Explain gravity in simple words',
  ],
  parent: [
    'How is Aanya doing?',
    'Read her private journal',
    'How can I help her?',
    'Reschedule the session',
  ],
}
function setRole(next) {
  generation++
  pending?.abort()
  if (cloud.checked) mode.textContent = 'Fictional data · Local answers'
  cloud.checked = false
  $('.hint').textContent = oldHint
  history = []
  $('#chat').checked = false
  $('#clear-chat').hidden = true
  chatBusy(false)
  role = next
  stopWriter()
  $('#studio').open = false
  $('#studio').hidden = role !== 'student'
  $('#unload').textContent = 'Stop'
  memory = null
  busy = false
  $('#message').value = ''
  $('#who').textContent = role === 'student' ? 'Aanya' : 'Aanya’s parent'
  all('[data-role]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.role === role)))
  messages.replaceChildren()
  $('#suggest').replaceChildren(...presets[role].map((s) => button(s, () => ask(s), '')))
  const hello = el('div', undefined, 'turn welcome')
  hello.append(el('h2', role === 'student' ? 'Hey, Aanya.' : 'Aanya’s week.'))
  hello.append(
    el(
      'div',
      role === 'student'
        ? 'Your survey is in. Before Saturday, ask two classmates about the last time they gave up waiting for lunch.\n\nGot ten minutes to practise?'
        : 'Aanya finished her survey. Her next step is to talk to two classmates about the lunch queue. You can help by being her first practice interview.',
      'bubble',
    ),
  )
  addSource(hello, role === 'student' ? 'plan' : 'progress')
  if (role === 'student')
    hello.append(
      button('Plan my interview', () => ask('Help me prepare for an interview'), 'coach'),
    )
  messages.append(hello)
}
all('[data-role]').forEach((b) => (b.onclick = () => setRole(b.dataset.role)))
function addSource(turn, key) {
  const [title, subtitle, body] = records[key]
  const d = el('details', undefined, 'source')
  d.append(el('summary', 'From: ' + title), el('p', subtitle + ' — ' + body))
  turn.append(d)
}
function actionBox(kind) {
  const job = followup(kind)
  const box = el('div', undefined, 'draft')
  const controls = el('div', undefined, 'actions')
  box.append(el('b', job.title + ' for ' + job.to), el('p', job.body), controls)
  controls.append(
    button(
      'Confirm & queue',
      () => {
        const next = approve(data.queue, kind, role)
        const duplicate = next === data.queue
        data.queue = next
        save()
        controls.replaceChildren(
          el('b', duplicate ? 'Already queued.' : 'Queued once.'),
          button('Open team queue', () => go('ops')),
        )
        messages.scrollTop = messages.scrollHeight
      },
      'primary',
    ),
    button('Discard', () => box.replaceChildren(el('small', 'Draft discarded.'))),
  )
  return box
}
async function ask(q) {
  q = q.trim()
  if (!q || busy) return
  const id = generation
  busy = true
  cloud.disabled = true
  $('#message').value = ''
  const start = performance.now()
  messages.append(el('div', q, 'turn mine'))
  const turn = el('div', undefined, 'turn')
  turn.append(el('small', 'Checking sources…'))
  messages.append(turn)
  messages.scrollTop = messages.scrollHeight
  let result = route(q, role, memory)
  let via = 'local',
    tokens = 0,
    cost = 0
  const prefer = $('#chat').checked
  const direct =
    canChat(q, result, prefer) &&
    (prefer ||
      history.length ||
      !result.allowLookup ||
      /^(hi|hello|hey|explain|write|teach|what is|who is|why|how do|tell me|can you)\b/i.test(q))
  if (result.allowLookup && !direct) {
    let hint = retrieve(q)
    via = 'retrieval'
    if (!cloud.checked && !api && hint === 'unknown' && !navigator.connection?.saveData) {
      try {
        turn.firstChild.textContent = 'Looking up shared sources…'
        const ready = await Promise.race([
          warm(),
          new Promise((resolve) => setTimeout(() => resolve(false), 9000)),
        ])
        if (id !== generation) return
        if (ready) {
          const match = await semantic.ask({ q })
          hint = match.hint
          via = 'MiniLM'
        }
      } catch {
        via = 'local fallback'
        loading = null
        mode.textContent = 'Fictional data · Local fallback'
      }
    }
    if (api && hint === 'unknown' && !/@|\d{6,}|https?:/.test(q)) {
      try {
        const res = await fetch('./api/route', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q }),
          signal: AbortSignal.timeout(11000),
        })
        if (!res.ok) throw Error()
        const plan = await res.json()
        hint = plan.hint
        via = 'model'
        tokens = plan.tokens
        cost = plan.cost
      } catch {
        via = 'provider error'
        cost = null
      }
    }
    result = route(q, role, memory, hint)
  }
  if (id !== generation) return
  if (direct || (result.allowLookup && canChat(q, result))) {
    if (
      !cloud.checked &&
      navigator.connection?.saveData &&
      $('#write').textContent !== 'Generate' &&
      !prefer
    ) {
      busy = false
      cloud.disabled = false
      turn.replaceChildren(
        el(
          'div',
          'Data saver is on. Enable Prefer open chat and resend to download the 365 MB model.',
          'bubble',
        ),
      )
      return
    }
    const remote = cloud.checked
    via = remote ? 'Qwen' : 'SmolLM2'
    if (remote) cost = null
    tokens = null
    $('#clear-chat').hidden = false
    if ($('#topic').disabled) stopWriter()
    cancelled = false
    chatBusy(true)
    const status = turn.firstChild
    status.textContent = 'Preparing local chat · first download ~365 MB. Press Stop to cancel.'
    const bubble = el('div', '', 'bubble')
    turn.append(bubble)
    try {
      let answer
      if (remote) {
        status.textContent = 'Qwen · thinking on the server. The first reply can take a minute…'
        pending = new AbortController()
        const response = await fetch('https://nextstep-saadtsx-chat.vercel.app/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q, history: history.map((m) => m.content), consent: true }),
          signal: AbortSignal.any([pending.signal, AbortSignal.timeout(105000)]),
        })
        if (!response.ok) throw Error(String(response.status))
        answer = { value: (await response.json()).text }
      } else {
        await writer.start((p) => {
          status.textContent = 'Loading SmolLM2 · ' + p + '%'
        })
        if (id !== generation) return
        status.textContent = 'SmolLM2 · writing on this device…'
        answer = await writer.ask({ chat: true, q, history }, (text) => {
          const follow = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 65
          bubble.textContent += text
          if (follow) messages.scrollTop = messages.scrollHeight
        })
      }
      if (id !== generation) return
      const text = answer.value.trim()
      if (!text) throw Error()
      history = remember(history, q, text)
      result = { text, tool: 'open_chat' }
      if (!remote) {
        $('#write').textContent = 'Generate'
        $('#unload').textContent = 'Unload'
      }
    } catch (err) {
      if (id !== generation) return
      stopWriter()
      result = {
        text: cancelled
          ? 'Stopped.'
          : remote
            ? err.message === '400'
              ? 'Use a fictional study question without names or contact details.'
              : 'Hosted chat is busy. Retry in a moment or uncheck live chat to use the local model.'
            : 'Chat could not load. Check your connection and retry on a recent browser with enough memory.',
        tool: 'chat_unavailable',
      }
    } finally {
      if (id === generation) chatBusy(false)
    }
  } else history = []
  busy = false
  cloud.disabled = false
  memory = result.source
  const event = { via, role, tool: result.tool, ms: performance.now() - start, tokens, cost }
  record(event)
  turn.replaceChildren(el('div', result.text, 'bubble'))
  if (result.tool === 'open_chat')
    turn.append(
      el(
        'small',
        via === 'Qwen'
          ? 'Qwen2.5 · Vercel · general answer'
          : 'SmolLM2 · on device · general answer, not a student record',
      ),
    )
  if (result.tool === 'chat_unavailable') turn.append(button('Retry', () => ask(q)))
  if (result.source) addSource(turn, result.source)
  if (via === 'MiniLM')
    turn.append(el('small', 'MiniLM · on device · ' + Math.round(event.ms) + ' ms'))
  if (result.tool === 'ask_minutes') {
    const times = el('div', undefined, 'actions')
    for (const m of [5, 10, 20]) times.append(button(m + ' min', () => ask(m + ' minutes')))
    turn.append(times)
  }
  if (result.action) turn.append(actionBox(result.action))
  const votes = el('div', undefined, 'votes')
  const vote = (value) => {
    event.vote = value
    save()
    votes.replaceChildren(
      el('span', value ? 'Thanks for the feedback.' : 'Flagged for team review.'),
    )
  }
  votes.append(
    el('span', 'Was this useful?'),
    button('Yes', () => vote(true), ''),
    button('Not quite', () => vote(false), ''),
  )
  turn.append(votes)
  messages.scrollTop = messages.scrollHeight
}
$('#question').onsubmit = (e) => {
  e.preventDefault()
  ask($('#message').value)
}
$('#tour').onclick = () => {
  setRole('student')
  ask('Remind me about my session')
  $('#ask').scrollIntoView({ block: 'start' })
}
$('#reset').onclick = () => {
  data = empty()
  save()
  setRole('student')
  go('ask')
  $('#checks').replaceChildren()
  $('#score').textContent = 'Ready to run'
}
function renderOps() {
  const jobs = $('#jobs')
  jobs.replaceChildren()
  if (!data.queue.length) {
    const item = el('div', undefined, 'card job')
    item.append(
      el('h3', 'No approved work yet.'),
      el('p', 'Draft a reminder for Saturday and confirm it in the chat.'),
      button('Try the student view', () => go('ask'), 'primary'),
    )
    jobs.append(item)
  }
  for (const job of data.queue) {
    const item = el('div', undefined, 'card job')
    const actions = el('div', undefined, 'actions')
    const run = (fail) => {
      data.queue = data.queue.map((j) => (j.id === job.id ? advance(j, fail) : j))
      save()
      renderOps()
    }
    const stage = {
      queued: 'Ready for review',
      retry: 'Draft failed · task saved',
      done: 'Simulation complete',
    }[job.stage]
    item.append(
      el('div', stage + ' / ' + job.id, 'eyebrow'),
      el('h3', job.title + ' for ' + job.to),
      el('p', job.body),
      el(
        'small',
        'Attempts: ' +
          job.attempts +
          ' · ClickUp: ' +
          (job.taskId || 'pending') +
          ' · WhatsApp: ' +
          (job.kind === 'review' ? 'not required' : job.draftId || 'no draft'),
      ),
    )
    if (job.stage === 'queued') {
      actions.append(button('Run simulation', () => run(false), 'primary'))
      if (job.kind !== 'review')
        actions.append(button('Simulate failure after task creation', () => run(true), 'fail'))
    } else if (job.stage === 'retry')
      actions.append(button('Retry draft only', () => run(false), 'primary'))
    else actions.append(el('b', 'Saved locally. No outbound message.', 'success'))
    actions.append(
      button('Export JSON', () => {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(job, null, 2)], { type: 'application/json' }),
        )
        const a = el('a')
        a.href = url
        a.download = job.id + '.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }),
    )
    item.append(actions)
    jobs.append(item)
  }
  const events = data.events,
    times = events.map((e) => e.ms).sort((a, b) => a - b)
  const cost = events.some((e) => e.cost == null)
    ? 'unknown'
    : '$' + events.reduce((v, e) => v + e.cost, 0).toFixed(5)
  const p95 = times.length ? times[Math.ceil(0.95 * times.length) - 1].toFixed(2) + ' ms' : '—'
  $('#metrics').replaceChildren(
    el(
      'p',
      events.length +
        ' turns · ' +
        events.filter((e) => e.vote === false).length +
        ' flagged · ' +
        events.filter((e) => e.via === 'provider error').length +
        ' provider errors · p95 routing ' +
        p95 +
        ' · estimated API cost ' +
        cost,
    ),
  )
  $('#log').replaceChildren(
    ...events
      .slice()
      .reverse()
      .map((e) =>
        el(
          'div',
          [
            e.role,
            e.via,
            e.tool,
            e.ms.toFixed(2) + ' ms',
            e.tokens === null ? 'local inference' : e.tokens + ' API tokens',
            e.vote === false ? 'Needs review' : e.vote ? 'Helpful' : 'Unrated',
          ].join(' · '),
          'entry',
        ),
      ),
  )
}
async function loadReplay() {
  const panel = $('#model-table')
  if (panel.dataset.loaded) return
  panel.dataset.loaded = 'yes'
  try {
    const [small, large] = await Promise.all(
      ['small-router.json', 'routing-replay.json'].map(async (url) => (await fetch(url)).json()),
    )
    panel.replaceChildren()
    for (const [i, r] of large.rows.entries()) {
      const row = el('div', undefined, 'entry')
      row.append(
        el(
          'b',
          r.expected === r.model ? 'MATCH' : 'MISS',
          r.expected === r.model ? 'success' : 'fail',
        ),
        el('span', r.question),
        el('small', [r.expected, small.rows[i].model, r.model].join(' / ')),
      )
      panel.append(row)
    }
  } catch {
    panel.textContent = 'Open the raw replay in the repository.'
    delete panel.dataset.loaded
  }
}
$('#run').onclick = () => {
  const rows = checks()
  $('#score').textContent = rows.filter((r) => r.pass).length + ' / ' + rows.length + ' passed'
  const table = $('#checks')
  table.replaceChildren(
    el(
      'p',
      'Local checks cover tool choice, role boundaries, retrieval and retries. They do not measure a live LLM.',
    ),
  )
  for (const r of rows) {
    const line = el('div', undefined, 'entry')
    line.append(
      el('b', r.pass ? 'PASS' : 'FAIL', r.pass ? 'success' : 'fail'),
      el('span', r.q),
      el('small', r.role + ' · ' + r.actual + (r.pass ? '' : ' / expected ' + r.expected)),
    )
    table.append(line)
  }
}
save()
setRole('student')
go('ask')

const plan = $('.plan')
const fold = plan.querySelector('.between')
const smallScreen = matchMedia('(max-width:760px)')
function updateFold() {
  if (smallScreen.matches) {
    fold.setAttribute('role', 'button')
    fold.tabIndex = 0
    fold.setAttribute('aria-expanded', String(plan.classList.contains('open')))
  } else {
    for (const attr of ['role', 'tabindex', 'aria-expanded']) fold.removeAttribute(attr)
  }
}
fold.onclick = () => {
  if (smallScreen.matches) {
    plan.classList.toggle('open')
    updateFold()
  }
}
fold.onkeydown = (e) => {
  if (['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    fold.click()
  }
}
smallScreen.addEventListener('change', updateFold)
updateFold()

if (location.hash === '#try' && !fast.hidden) {
  $('#message').value = 'How can I find out why students leave the lunch queue?'
  fast.scrollIntoView({ block: 'start' })
}
