import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 730 }, offline: true })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  p.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url())
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 200))
  })
  const url = pathToFileURL('evidence/in-the-way.html').href
  await p.goto(url + '#01/0,1.5')
  await p.waitForSelector('#challenge', { timeout: 45000 })
  console.log('Offline', await p.innerText('#challenge'))
  await p.click('#play')
  await p.click('#skip')
  assert.match(await p.innerText('#result'), /29.9% faster/)
  await p.click('#export')
  await p.waitForFunction(() => document.querySelector('#progress').textContent.includes('%'), null, {
    timeout: 45000,
  })
  await p.click('#cancel')
  await p.waitForSelector('#render', { state: 'hidden' })
  await p.click('#back')
  await p.click('#audio')
  assert.equal(await p.getAttribute('#audio', 'title'), 'Mute sound')
  await p.click('#rooms')
  await p.locator('#menu button').nth(4).click()
  await p.waitForFunction(() => document.querySelector('#empty').textContent === '59.20s')
  await p.screenshot({ path: 'evidence/offline.png' })
  assert.deepEqual(errors, [])
  console.log('Offline scoring, encoder, controls and room switch passed')
} finally {
  await browser.close()
}
