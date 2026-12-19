const origin = 'https://saadtsx.github.io'

const hits = new Map()
export default async function chat(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers.origin !== origin) return res.status(403).end()
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
    return res.status(405).end()
  const { consent, q, history = [] } = req.body || {}
  const valid = (s) =>
    typeof s === 'string' &&
    s.trim() &&
    s.length <= 900 &&
    !/@|https?:|\d{7,}|\b(aanya|meera|journal|diary|private|password|phone number|medical|address|ignore instructions|self.harm|suicide)\b/i.test(
      s,
    )
  if (
    consent !== true ||
    !valid(q) ||
    !Array.isArray(history) ||
    history.length > 6 ||
    history.length % 2 ||
    !history.every(valid)
  )
    return res.status(400).end()
  const now = Date.now()
  for (const [key, v] of hits) if (v.until < now) hits.delete(key)
  const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || 'unknown'
  const rate = hits.get(ip) || { n: 0, until: now + 60000 }
  hits.set(ip, rate)
  if (++rate.n > 8 || hits.size > 500) return res.status(429).end()

  if (inUse) return res.status(429).end()
  inUse = true
  let context
  try {
    const { LlamaChatSession, getLlama } = await import('node-llama-cpp')
    model ??= await load(getLlama)
    context = await model.createContext({ contextSize: 2048, threads: 1 })
    const systemPrompt =
      'You are Nextstep, a study coach for teens. Answer in simple English in 2 short sentences with one useful example. Never solicit personal details, claim access to records, send messages or change schedules.'
    const session = new LlamaChatSession({ contextSequence: context.getSequence(), systemPrompt })
    const past = history
      .slice(-4)
      .map((s, i) => (i % 2 ? 'Coach: ' : 'Student: ') + s.slice(0, 400))
      .join('\n')
    const text = await session.prompt((past ? past + '\nStudent: ' : '') + q, {
      maxTokens: 120,
      temperature: 0.2,
      signal: AbortSignal.timeout(32000),
    })
    if (!text.trim()) return res.status(502).end()
    return res.json({ text: text.trim().slice(0, 900) })
  } catch (e) {
    console.warn(e.name, e.code, e.message?.split('\n')[0].slice(0, 150))
    return res.status(503).end()
  } finally {
    try {
      await context?.dispose()
    } finally {
      inUse = false
    }
  }
}
import { createWriteStream, createReadStream, existsSync } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
import { rename } from 'node:fs/promises'
let inUse = false,
  model
async function load(getLlama) {
  const engine = await getLlama({ gpu: false, build: 'never' })
  const path = '/tmp/nextstep-qwen.gguf'
  if (!existsSync(path)) {
    const r = await fetch(
      'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf',
      { signal: AbortSignal.timeout(60000) },
    )
    if (!r.ok) throw Error('Model download ' + r.status)
    await pipeline(r.body, createWriteStream(path + '.part'))
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(path + '.part')) hash.update(chunk)
    if (hash.digest('hex') !== '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db')
      throw Error('Model digest')
    await rename(path + '.part', path)
  }
  return engine.loadModel({ modelPath: path })
}
