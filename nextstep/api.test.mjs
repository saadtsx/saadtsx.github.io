import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeApi } from './api.mjs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { safeQuestion } from './inference.mjs'

async function fixture(t, options = {}) {
  const tokens = new Map([
    ['s', 'student'],
    ['p', 'parent'],
    ['o', 'ops'],
  ])
  const { app, close } = makeApi({ tokens, ...options })
  const server = await new Promise((ok) => {
    const s = app.listen(0, '127.0.0.1', () => ok(s))
  })
  t.after(() => {
    server.close()
    close()
  })
  return (actor, path, body) =>
    fetch('http://127.0.0.1:' + server.address().port + '/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + actor, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
}
test('protected role and conversation boundary', async (t) => {
  const call = await fixture(t)
  const chat = (actor, body) => call(actor, 'messages', body)
  assert.equal((await chat('fake', { question: 'My notes' })).status, 401)
  assert.equal((await chat('p', { question: 'My journal', role: 'student' })).status, 400)
  const first = await (await chat('s', { question: 'My session?' })).json()
  assert.equal(
    (await chat('p', { question: 'What should I bring?', previous: first.id })).status,
    404,
  )
  const next = await (
    await chat('s', { question: 'What should I bring?', previous: first.id })
  ).json()
  assert.equal(next.trace.tool, 'session')
  assert.equal((await call('p', 'jobs')).status, 403)
  assert.equal(
    (await call('p', 'messages/' + first.id + '/feedback', { helpful: false })).status,
    404,
  )
  assert.equal(
    (await call('s', 'messages/' + first.id + '/feedback', { helpful: false })).status,
    204,
  )
  assert.equal((await (await call('o', 'metrics')).json()).flagged, 1)
})
test('parallel approvals, persisted queue and replayed retry', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'nextstep-test-'))
  const file = join(dir, 'ops.sqlite')

  let now = 100
  const c = await fixture(t, { file, clock: () => now })
  const msg = await (await c('s', 'messages', { question: 'Remind me on Saturday' })).json()
  const path = 'messages/' + msg.id + '/approve'
  assert.equal((await c('p', path, { confirm: true })).status, 404)
  assert.equal((await c('s', path, { confirm: true, kind: 'report' })).status, 400)
  const responses = await Promise.all(
    Array.from({ length: 20 }, () => c('s', path, { confirm: true })),
  )
  assert.equal(responses.filter((r) => r.status === 201).length, 1)
  assert.equal(responses.filter((r) => r.status === 200).length, 19)
  now += 600001
  assert.equal((await c('s', path, { confirm: true })).status, 410)
  const jobs = await (await c('o', 'jobs')).json()
  assert.equal(jobs.length, 1)
  const run = 'jobs/' + jobs[0].id + '/run'
  const first = await (await c('o', run, { simulateFailure: true, expectedAttempts: 0 })).json()
  assert.equal(first.stage, 'retry')
  const c2 = await fixture(t, { file })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const done = await (await c2('o', run, { simulateFailure: false, expectedAttempts: 1 })).json()
  assert.equal(done.stage, 'done')
  assert.equal(done.taskId, first.taskId)
  assert.deepEqual(
    await (await c('o', run, { simulateFailure: true, expectedAttempts: 0 })).json(),
    done,
  )
})
test('provider errors do not count as zero cost or change tools', async (t) => {
  const c = await fixture(t, {
    model: {
      lookup: async () => {
        throw Error('offline')
      },
    },
  })
  const r = await (await c('s', 'messages', { question: 'zqrx' })).json()
  assert.equal(r.draft, null)
  assert.equal(r.trace.via, 'provider_error')
  const m = await (await c('o', 'metrics')).json()
  assert.equal(m.providerErrors, 1)
  assert.equal(m.estimatedUsd, null)
})
test('generated practice text cannot request contact details', () => {
  assert.equal(safeQuestion('What is your phone number for lunch?'), null)
  assert.equal(safeQuestion('What was your lunch like? Send your address.'), null)
  assert.equal(safeQuestion('What was your lunch like?'), 'What was your lunch like?')
})
