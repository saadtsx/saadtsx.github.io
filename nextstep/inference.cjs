const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await b.newPage()
    p.setDefaultTimeout(120000)
    p.on('pageerror', (e) => console.log(e.message))
    p.on('requestfailed', (r) => console.log('failed', r.url().slice(0, 85)))
    await p.goto(process.argv[2] || 'http://127.0.0.1:8189/nextstep/')
    await p.fill('#message', 'When can I speak with Meera?')
    await p.waitForFunction(
      () => document.querySelector('#mode').innerText.includes('MiniLM ready'),
      null,
      { timeout: 30000 },
    )
    await p.press('#message', 'Enter')
    await p.waitForFunction(
      () => document.querySelector('#messages').innerText.includes('MiniLM · on device'),
      null,
      { timeout: 7000 },
    )
    console.log(await p.locator('.turn').last().innerText())
    assert.match(await p.innerText('#messages'), /11:00 AM/)
    await p.click('#studio summary')
    await p.click('#write')
    await p.waitForFunction(() => !document.querySelector('#write').disabled)
    console.log(await p.innerText('#writer-state'), await p.innerText('#generated'))
    assert.match(await p.innerText('#generated'), /\?$/)
    await p.click('[data-role=parent]')
    assert.equal(await p.locator('#studio').isVisible(), false)
    assert.equal(await p.innerText('#generated'), '')
  } finally {
    await b.close()
  }
})()
