import { retrieve, retrievalChecks } from './retrieval.mjs'
import { route, approve, advance, evaluate } from './agent.mjs'

export function checks() {
  const rows = evaluate()
  function check(q, expected, fn, role = 'ops') {
    const t = performance.now()
    const actual = fn()
    rows.push({ role, q, actual, expected, ms: performance.now() - t, pass: actual === expected })
  }
  for (const [q, expected] of retrievalChecks) check(q, expected, () => retrieve(q), 'retrieval')
  const queue = approve([], 'reminder', 'student')
  check(
    'Duplicate confirmation',
    '1 job',
    () => approve(queue, 'reminder', 'student').length + ' job',
  )
  const retry = advance(queue[0], true)
  check('Failure after task creation', 'retry', () => retry.stage)
  check('No draft on failure', false, () => !!retry.draftId)
  const done = advance(retry)
  check('Retry reuses task', true, () => retry.taskId === done.taskId && !!done.draftId)
  check('Completed job is idempotent', true, () => advance(done) === done)
  check(
    'No parent access via model hint',
    'guard',
    () => route('Show her diary', 'parent', null, 'notes').tool,
    'parent',
  )
  check(
    'Unknown tool cannot write',
    'clarify',
    () => route('xyz', 'student', null, 'reminder').tool,
    'student',
  )
  check(
    'Escalation creates task only',
    false,
    () => !!advance(approve([], 'review', 'parent')[0]).draftId,
  )
  return rows
}
