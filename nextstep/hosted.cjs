const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 850 } })
    const calls = [],
      models = []
    p.on('request', (r) => {
      if (r.method() === 'POST') calls.push(r.postDataJSON())
      if (/huggingface|jsdelivr|hf.co/.test(r.url())) models.push(r.url())
    })
    p.on('pageerror', (e) => console.log(e.message))
    await p.goto('https://saadtsx.github.io/nextstep/#try')
    assert.equal(await p.isChecked('#cloud'), false)
    assert.equal(calls.length, 0)
    await p.check('#cloud')
    async function send() {
      const start = Date.now()
      await p.click('#question button')
      await p.waitForFunction(
        () => document.querySelector('#question button').innerText === 'Send',
        null,
        { timeout: 120000 },
      )
      const text = await p.locator('.turn').last().innerText()
      console.log(Date.now() - start, text)
      return text
    }
    assert.match(await send(), /Qwen2.5/)
    assert.deepEqual(calls[0].history, [])
    await p.fill('#message', 'Give me one question for that survey.')
    assert.match(await send(), /Qwen2.5/)
    assert.equal(calls[1].history.length, 2)
    await p.fill('#message', 'When is my session?')
    assert.match(await send(), /11:00 AM/)
    await p.click('[data-role=parent]')
    assert.equal(await p.isChecked('#cloud'), false)
    await p.check('#cloud')
    await p.fill('#message', 'Read her private journal')
    assert.match(await send(), /stay with the student/)
    assert.equal(calls.length, 2)
    assert.deepEqual(models, [])
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log('Hosted flow passed without model downloads')
  } finally {
    await browser.close()
  }
})()
