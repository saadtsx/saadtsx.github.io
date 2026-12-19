import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { route, records, followup, advance } from './agent.mjs'
import { retrieve } from './retrieval.mjs'
import { classify } from './server.mjs'

// A loopback integration fixture for one fictional family. In the host app,
// replace the token map with its verified user + household membership lookup.
export function makeApi({ file = ':memory:', tokens, model = null, clock = Date.now }) {
  const app = express()
  const db = new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;')
  db.exec(
    'CREATE TABLE IF NOT EXISTS turns(id TEXT PRIMARY KEY, actor TEXT, source TEXT, tool TEXT, via TEXT, elapsed_ms REAL, tokens INTEGER, cost REAL, helpful INTEGER);' +
      'CREATE TABLE IF NOT EXISTS proposals(id TEXT PRIMARY KEY, actor TEXT, kind TEXT, expires INTEGER);' +
      'CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, payload TEXT NOT NULL);',
  )
  function atomic(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const value = fn()
      db.exec('COMMIT')
      return value
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const key = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
    const actor = key && tokens.get(key)
    if (!['student', 'parent', 'ops'].includes(actor)) return res.sendStatus(401)
    res.locals.actor = actor
    next()
  })
  app.use(express.json({ limit: '4kb' }))
  const ops = (req, res, next) => (res.locals.actor === 'ops' ? next() : res.sendStatus(403))
  const family = (req, res, next) => (res.locals.actor !== 'ops' ? next() : res.sendStatus(403))
  app.post('/v1/messages', family, async (req, res) => {
    const actor = res.locals.actor
    const { question, previous } = req.body || {}
    if (
      typeof question !== 'string' ||
      !question.trim() ||
      question.length > 350 ||
      Object.keys(req.body).some((k) => !['question', 'previous'].includes(k))
    )
      return res.sendStatus(400)
    let memory = null
    if (previous !== undefined) {
      if (typeof previous !== 'string') return res.sendStatus(400)
      const row = db.prepare('SELECT source FROM turns WHERE id=? AND actor=?').get(previous, actor)
      if (!row) return res.sendStatus(404)
      memory = row.source
    }
    const start = performance.now()
    let result = route(question, actor, memory),
      via = 'rules',
      tokensUsed = 0,
      cost = 0
    if (result.allowLookup) {
      via = 'retrieval'
      let hint = retrieve(question)
      if (hint === 'unknown' && model && !/@|\d{6,}|https?:/.test(question)) {
        try {
          const output = await model.lookup(question)
          via = model.name
          hint = output.hint
          tokensUsed = output.tokens
          cost = output.cost
        } catch {
          via = 'provider_error'
          cost = null
        }
      }
      result = route(question, actor, memory, hint)
    }
    const { source, tool, action, text } = result
    if (actor === 'parent' && (source === 'notes' || action === 'reminder'))
      return res.sendStatus(403)
    const id = randomUUID(),
      elapsedMs = performance.now() - start
    const draft = action ? followup(action) : null
    atomic(() => {
      db.prepare('INSERT INTO turns VALUES(?,?,?,?,?,?,?,?,NULL)').run(
        id,
        actor,
        source,
        tool,
        via,
        elapsedMs,
        tokensUsed,
        cost,
      )
      if (draft)
        db.prepare('INSERT INTO proposals VALUES(?,?,?,?)').run(id, actor, action, clock() + 600000)
    })
    res.json({
      id,
      text,
      source: source ? { key: source, title: records[source][0] } : null,
      draft,
      trace: { tool, via, elapsedMs, tokensUsed, cost },
    })
  })
  app.post('/v1/messages/:id/feedback', family, (req, res) => {
    if (typeof req.body?.helpful !== 'boolean') return res.sendStatus(400)
    const r = db
      .prepare('UPDATE turns SET helpful=? WHERE id=? AND actor=?')
      .run(+req.body.helpful, req.params.id, res.locals.actor)
    res.sendStatus(r.changes ? 204 : 404)
  })
  app.post('/v1/messages/:id/approve', family, (req, res) => {
    if (req.body?.confirm !== true || Object.keys(req.body).length !== 1) return res.sendStatus(400)
    const proposal = db
      .prepare('SELECT kind,expires FROM proposals WHERE id=? AND actor=?')
      .get(req.params.id, res.locals.actor)
    if (!proposal) return res.sendStatus(404)
    if (clock() >= proposal.expires) return res.sendStatus(410)
    const job = followup(proposal.kind)
    const r = db
      .prepare('INSERT INTO jobs VALUES(?,?) ON CONFLICT(id) DO NOTHING')
      .run(job.id, JSON.stringify(job))
    res.status(r.changes ? 201 : 200).json({ jobId: job.id, created: !!r.changes })
  })
  app.get('/v1/jobs', ops, (req, res) =>
    res.json(
      db
        .prepare('SELECT payload FROM jobs')
        .all()
        .map((r) => JSON.parse(r.payload)),
    ),
  )
  app.post('/v1/jobs/:id/run', ops, (req, res) => {
    if (
      typeof req.body?.simulateFailure !== 'boolean' ||
      !Number.isSafeInteger(req.body.expectedAttempts)
    )
      return res.sendStatus(400)
    const job = atomic(() => {
      const rec = db.prepare('SELECT payload FROM jobs WHERE id=?').get(req.params.id)
      if (!rec) return null
      const old = JSON.parse(rec.payload)
      if (old.attempts !== req.body.expectedAttempts || old.stage === 'done') return old
      const next = advance(old, req.body.simulateFailure)
      db.prepare('UPDATE jobs SET payload=? WHERE id=?').run(JSON.stringify(next), next.id)
      return next
    })
    if (!job) return res.sendStatus(404)
    res.json(job)
  })
  app.get('/v1/metrics', ops, (req, res) => {
    // Metadata only. Never expose the user's turn text or the journal.
    const aggregate = db
      .prepare(
        'SELECT count(*) AS turns, count(CASE WHEN helpful=0 THEN 1 END) AS flagged, count(CASE WHEN via=? THEN 1 END) AS providerErrors, coalesce(sum(tokens),0) AS tokens, CASE WHEN count(cost)=count(*) THEN coalesce(sum(cost),0) END AS estimatedUsd FROM turns',
      )
      .get('provider_error')
    const row = db
      .prepare('SELECT elapsed_ms FROM turns ORDER BY elapsed_ms LIMIT 1 OFFSET ?')
      .get(Math.max(0, Math.ceil(0.95 * aggregate.turns) - 1))
    res.json({ ...aggregate, p95Ms: row?.elapsed_ms ?? null })
  })
  app.use((err, req, res, next) =>
    res.sendStatus(err.status === 413 ? 413 : err.status === 400 ? 400 : 500),
  )
  return { app, close: () => db.close() }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tokens = new Map(['student', 'parent', 'ops'].map((role) => [randomUUID(), role]))
  const model = process.env.NEXTSTEP_GGUF
    ? await (await import('./local-model.mjs')).loadRouter(process.env.NEXTSTEP_GGUF)
    : process.env.USE_OPENAI === 'yes' && process.env.OPENAI_API_KEY
      ? { name: 'openai', lookup: (q) => classify(q) }
      : null
  const { app } = makeApi({ file: process.env.NEXTSTEP_DB || 'demo.sqlite', tokens, model })
  app.listen(4177, '127.0.0.1', () => {
    console.log('Loopback sandbox http://127.0.0.1:4177', model?.name || 'local retrieval only')
    for (const [token, role] of tokens)
      console.log(role + ' demo token (this process only): ' + token)
  })
}
