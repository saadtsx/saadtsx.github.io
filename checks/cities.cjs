// Run with a local Playwright install against the served site.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {})
 try {
  const errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.on('pageerror',error=>errors.push(error.message))
  const url=process.argv[2]||'http://127.0.0.1:8073/'
  await page.goto(url)
  await page.waitForSelector('#cinema.ready')
  await page.click('button[data-place="ny"]')
  await page.waitForFunction(()=>document.querySelectorAll('video')[1].currentTime>0)
  await page.setViewportSize({width:390,height:850})
  await page.waitForSelector('.scene[data-city="sf"]',{timeout:16000})
  await page.click('#motion')
  assert(await page.evaluate(()=>[...document.querySelectorAll('video')].every(v=>v.paused)))
  await page.click('a[href="#experience"]')
  await page.click('a[href="#checklane"]')
  await page.waitForSelector('#checklane[open]',{timeout:4000})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(url)
  await page.waitForSelector('#cinema.ready')
  assert(await page.evaluate(()=>[...document.querySelectorAll('video')].every(v=>v.paused)))
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('Playback, rotation, pause, role link and reduced motion passed')
 } finally {await browser.close()}
})()
