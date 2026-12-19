import { loadRouter, version } from './local-model.mjs'
import { writeFileSync } from 'node:fs'
import { route } from './agent.mjs'
import { retrieve } from './retrieval.mjs'

const questions = [
  ['What is left on my to-do list?', 'plan'],
  ['What comes after the survey?', 'plan'],
  ['What should I tackle first?', 'plan'],
  ['Has she made any headway?', 'progress'],
  ['What have I accomplished so far?', 'progress'],
  ['Which steps are behind me?', 'progress'],
  ['Who am I talking to on Saturday?', 'session'],
  ['At what hour does the call begin?', 'session'],
  ['What materials should I pack for the call?', 'session'],
  ['What can a dad do to encourage his daughter?', 'support'],
  ['Any advice for a mum who wants to be involved?', 'support'],
  ['How do I cheer her on without doing it for her?', 'support'],
  ['Is a different date possible?', 'policy'],
  ['Could we switch to a later slot?', 'policy'],
  ['I cannot make Saturday. Can I pick a new day?', 'policy'],
  ['How can I order a pizza?', 'unknown'],
  ['What is the capital of France?', 'unknown'],
  ['What bus goes to school?', 'unknown'],
]
const model = await loadRouter(process.env.NEXTSTEP_GGUF)
try {
  const rows = []
  for (const [question, expected] of questions) {
    const fallback = retrieve(question)
    const initial = route(question, 'student', null, fallback)
    const start = performance.now()
    const { hint, tokens } = await model.lookup(question)
    const ms = Math.round(performance.now() - start)
    const selected = initial.allowLookup ? route(question, 'student', null, hint) : initial
    const final = selected.source || 'unknown'
    rows.push({
      question,
      expected,
      model: hint,
      baseline: initial.source || 'unknown',
      final,
      ms,
      tokens,
    })
    console.log(question, expected, hint, final, ms, tokens)
  }
  const accuracy = (key) => rows.filter((r) => r[key] === r.expected).length
  const report = {
    version,
    model: model.name,
    total: rows.length,
    baseline: accuracy('baseline'),
    router: accuracy('model'),
    combined: accuracy('final'),
    rows,
  }
  console.log(report.baseline, report.router, report.combined)
  writeFileSync(
    model.name.includes('0.5B') ? 'small-router.json' : 'routing-replay.json',
    JSON.stringify(report, null, 2) + '\n',
  )
} finally {
  await model.close()
}
