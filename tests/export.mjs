import { session } from './session.mjs'
import assert from 'node:assert/strict'
await session(async (page, url) => {
  const p = await page({ viewport: { width: 1280, height: 800 } })
  await p.goto(url + '#01/0,1.5')
  await p.waitForSelector('#challenge')
  console.log('Loaded challenge', await p.innerText('#challenge'))
  await p.click('#play')
  await p.click('#skip')
  const result = await p.innerText('#result')
  console.log(result)
  assert.match(result, /29.9% faster/)
  await p.screenshot({ path: 'evidence/result.png' })
  const download = p.waitForEvent('download', { timeout: 900000 })
  await p.click('#export')
  await p.waitForSelector('#render')
  const monitor = setInterval(
    async () => console.log(await p.textContent('#progress').catch(() => '')),
    15000,
  )
  try {
    await p.waitForSelector('#render', { state: 'hidden', timeout: 900000 })
    console.log(await p.innerText('#notice'))
    assert.match(await p.innerText('#notice'), /exported/)
    await (await download).saveAs('evidence/in-the-way.mp4')
  } finally {
    clearInterval(monitor)
  }
})
