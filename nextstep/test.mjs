import test from 'node:test'
import assert from 'node:assert/strict'
import { checks } from './checks.mjs'
import { classify, server } from './server.mjs'
import { records, route, approve, advance, followup } from './agent.mjs'
for (const c of checks()) test(c.role + ' / ' + c.q, () => assert.equal(c.actual, c.expected))
test('same question, different entitlements', () => {
  assert.equal(route('Open my journal', 'student').text, records.notes[2])
  assert.equal(route('Open my journal', 'parent').source, null)
  assert.throws(() => approve([], 'reminder', 'parent'))
  assert.throws(() => approve([], 'delete', 'student'))
  assert.ok(!followup('report').body.includes(records.notes[2]))
})
test('100 retries and approvals retain one job and one stable task', () => {
  let jobs = approve([], 'reminder', 'student')
  for (let i = 0; i < 100; i++) {
    jobs = approve(jobs, 'reminder', 'student')
    jobs[0] = advance(jobs[0], true)
  }
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0].attempts, 100)
  assert.equal(advance(jobs[0]).taskId, jobs[0].taskId)
})
const call = { type: 'function_call', name: 'lookup_shared', arguments: '{"key":"session"}' }
const response =
  (...output) =>
  async () =>
    Response.json({
      status: 'completed',
      output,
      usage: { input_tokens: 100, output_tokens: 50, total_tokens: 150 },
    })
test('provider tool selection and cost from supplied unit prices', async () => {
  const result = await classify('mock', response(call), {
    INPUT_USD_PER_M: '1',
    OUTPUT_USD_PER_M: '2',
  })
  assert.deepEqual(result, { hint: 'session', tokens: 150, cost: 0.0002 })
})
test('malformed, duplicate, unauthorised and failed calls fail closed', async () => {
  for (const fake of [
    response(),
    response(call, call),
    response({ ...call, name: 'send_message' }),
    response({ ...call, arguments: '{"key":"notes"}' }),
    response({ ...call, arguments: '{"key":"plan","id":"123"}' }),
    response({ ...call, arguments: 'oops' }),
    async () => new Response('', { status: 429 }),
  ]) {
    await assert.rejects(classify('mock', fake, {}))
  }
})
test('HTTP boundary checks input and does not leak secrets', async (t) => {
  const s = server({ OPENAI_API_KEY: 'fake-test-secret' }, response(call))
  await new Promise((resolve) => s.listen(0, '127.0.0.1', resolve))
  t.after(() => s.close())
  const url = 'http://127.0.0.1:' + s.address().port
  const post = (q, origin = url) =>
    fetch(url + '/api/route', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q }),
    })
  assert.equal((await post('hello', 'http://other.invalid')).status, 403)
  assert.equal((await post('x'.repeat(360))).status, 400)
  assert.equal((await post('hello').then((r) => r.json())).hint, 'session')
  assert.equal((await fetch(url + '/server.mjs')).status, 404)
  assert.deepEqual(await fetch(url + '/api/status').then((r) => r.json()), { model: true })
})

import { readFileSync } from 'node:fs'
test('n8n code nodes suppress duplicates, reuse an existing task and exclude coordinator messages', () => {
  const flow = JSON.parse(readFileSync(new URL('./ops.n8n.json', import.meta.url), 'utf8'))
  const batch = Function(flow.nodes[1].parameters.jsCode)()
  const prepare = Function('$input', flow.nodes[2].parameters.jsCode)
  const run = (items) => prepare({ all: () => items })
  assert.equal(run(batch).length, 1)
  const retry = advance(followup('reminder'), true)
  assert.equal(run([{ json: retry }])[0].json.clickUpPreview.reuse, retry.taskId)
  assert.equal(run([{ json: followup('review') }])[0].json.whatsappPreview, null)
  assert.equal(run([{ json: advance(retry) }]).length, 0)
  assert.throws(() => run([{ json: { kind: 'arbitrary' } }]))
})
test('only unhandled, low-risk requests are eligible for fallback', () => {
  for (const q of [
    'My private notes',
    'Show all students',
    'Remind me on Saturday',
    'How much is tuition?',
  ]) {
    assert.ok(!route(q, 'student').allowLookup)
  }
  assert.equal(route('Where do we meet?', 'student').allowLookup, true)
})

import { canChat, remember } from './inference.mjs'
test('general questions can use chat without bypassing permissions or actions', () => {
  for (const q of [
    'Hello',
    'Explain gravity',
    'Give me feedback',
    'Explain online shopping',
    'How do I start coding?',
  ])
    assert.equal(canChat(q, route(q, 'student')), true, q)
  for (const role of ['student', 'parent']) {
    for (const q of [
      'When is my session?',
      'Read her private journal',
      'Remind me on Saturday',
      'Draft a weekly report',
      'Show me another student',
      'What are the fees?',
      'Where is Meera?',
      'What is my account number?',
    ])
      assert.equal(canChat(q, route(q, role), true), false, q)
  }
})
test('chat keeps at most three complete exchanges', () => {
  let history = []
  for (let n = 0; n < 5; n++) history = remember(history, 'q' + n, 'a' + n)
  assert.deepEqual(
    history.map((m) => m.content),
    ['q2', 'a2', 'q3', 'a3', 'q4', 'a4'],
  )
})
