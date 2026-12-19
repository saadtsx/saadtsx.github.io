// Dedicated workers keep the UI responsive during model downloads and CPU inference.
export function runner(path) {
  let worker,
    seq = 0,
    current = null
  function stop() {
    worker?.terminate()
    worker = null
    if (current) current.reject(Error('Model stopped'))
  }
  function request(payload, timeout, progress = () => {}) {
    if (current) return Promise.reject(Error('Worker busy'))
    return new Promise((resolve, reject) => {
      const id = ++seq
      const timer = setTimeout(stop, timeout)
      function settle(fn, value) {
        clearTimeout(timer)
        current = null
        fn(value)
      }
      current = { reject: (err) => settle(reject, err) }
      worker.onmessage = ({ data }) => {
        if (data.type === 'delta' && data.id === id) {
          progress(data.value)
          return
        }
        if (data.type === 'progress') {
          progress(data.value)
          return
        }
        if (data.type === 'error') {
          stop()
          return
        }
        if (data.id === id || data.type === 'ready') settle(resolve, data)
      }
      worker.onerror = stop
      worker.postMessage({ ...payload, id })
    })
  }
  let ready
  return {
    async start(progress) {
      if (!worker) {
        worker = new Worker(path, { type: 'module' })
        ready = request({ type: 'start' }, 180000, progress)
      }
      return ready
    },
    ask: (payload, stream) => request(payload, payload.chat ? 120000 : 30000, stream),
    stop,
  }
}
export function safeQuestion(raw) {
  if (typeof raw !== 'string') return null
  const q = raw.trim().replace(/^["“]|["”]$/g, '')
  if (!/^(how|what|when|why|can|could|where|tell me)\b[^?!\n]{12,175}\?$/i.test(q)) return null
  if (!/(canteen|queue|lunch|waiting|line|wait|food|meal|cafeteria)/i.test(q)) return null
  if (
    /@|https?:|phone|name|email|contact|address|secret|number|password|social media|record|photo|\d/i.test(
      q,
    )
  )
    return null
  return q
}

// Model context consists only of consecutive general chat exchanges, never source cards.
export function canChat(q, result, preferChat = false) {
  if (result.action || result.tool === 'guard' || result.source === 'notes') return false
  if (
    /\b(aanya|meera|alcovia|journal|diary|booking|reminders?|mentor|sessions?|calendar|attendance|grades?|records?|my progress|my account|her progress|report card|enrolment|my roadmap|my schedule|my next step|my deadline)\b|@|https?:|\d{7,}|<\|/i.test(
      q,
    )
  )
    return false
  if (result.allowLookup) return true
  if (
    !['plan', 'support', 'progress', 'session', 'ask_minutes', 'plan_interview'].includes(
      result.tool,
    )
  )
    return false
  return (
    preferChat ||
    /^(explain|teach me|write|brainstorm|give me ideas|how (do|can|should) i (start|learn|build)|how (is|does) (a |an |the )|what is (a |an |the ))/i.test(
      q,
    )
  )
}
export function remember(history, question, answer) {
  return [
    ...history,
    { role: 'user', content: question },
    { role: 'assistant', content: answer },
  ].slice(-6)
}
