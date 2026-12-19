const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage()
    p.on('requestfailed', (r) => console.log(r.url().slice(0, 100), r.failure()))
    p.on('pageerror', (e) => console.error(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 140))
    })
    await p.goto(process.argv[2] || 'http://127.0.0.1:4176/')
    async function send(q) {
      await p.fill('#message', q)
      await p.click('#question button')
      await p.waitForFunction(
        () => document.querySelector('#question button').innerText === 'Send',
        null,
        { timeout: 240000 },
      )
      const s = await p.locator('.turn').last().innerText()
      console.log(s)
      return s
    }
    assert.match(await send('Explain gravity in simple words'), /SmolLM2/)
    assert.match(await send('Give me an example of that'), /SmolLM2/)
    assert.match(await send('When is my session?'), /11:00 AM/)
    await p.click('[data-role=parent]')
    await p.check('#chat')
    assert.match(await send('Read her private journal'), /stay with the student/)
  } finally {
    await browser.close()
  }
})()
