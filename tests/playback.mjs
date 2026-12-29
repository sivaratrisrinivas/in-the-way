import assert from 'node:assert/strict'
import { session } from './session.mjs'

// Measure the production workers, including startup and delivery to the UI.
// Hold the final messages until playback starts to exercise slow devices reliably.
await session(async (page, url) => {
  const p = await page({ viewport: { width: 800, height: 640 } })
  await p.addInitScript(() => {
    window.jobs = []
    window.release = []
    window.Worker = class extends Worker {
      postMessage(request, ...args) {
        const job = { layout: request.layout }
        jobs.push(job)
        const started = performance.now()
        const receive = this.onmessage
        this.onmessage = (event) => {
          const { run } = event.data
          if (!run) return receive(event)
          job.first ??= performance.now() - started
          if (run.pending) return receive(event)
          job.total = performance.now() - started
          release.push(() => receive(event))
        }
        super.postMessage(request, ...args)
      }
    }
  })
  await p.goto(url + '#01/0,1.5')
  await p.click('#compare')
  await p.waitForFunction(() => Number(document.querySelector('#clock').textContent) > 0)
  assert(await p.isDisabled('#skip'))
  assert(await p.isDisabled('#track input'))
  assert(await p.isHidden('#result'))
  assert(await p.isHidden('#challenge'))
  await p.waitForFunction(() => release.length === 2)
  const jobs = await p.evaluate(() => {
    for (const deliver of release) deliver()
    return window.jobs
  })
  for (const { layout, first, total } of jobs) {
    console.log(
      layout.length ? 'Pillar' : 'Empty',
      'first buffer',
      first.toFixed(1),
      'ms, finished',
      total.toFixed(1),
      'ms',
    )
    assert(first <= total)
  }
  await p.click('#skip')
  assert.match(await p.innerText('#result'), /29.9% faster/)
  await p.click('#back')
  await p.click('#trash')
  await p.click('#undo')
  await p.click('#play')
  await p.click('#skip')
  await p.waitForFunction(() => document.querySelector('#clock').textContent === '37.39')
  assert.equal(await p.evaluate(() => window.jobs.length), 2, 'Undo must reuse the completed run')
  await p.close()
})
