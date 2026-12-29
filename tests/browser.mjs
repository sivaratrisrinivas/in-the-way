import { session } from './session.mjs'
import assert from 'node:assert/strict'

const cases = [
  { name: 'desktop', width: 1440, height: 900, y: 556, offset: 71 },
  { name: 'mobile', width: 390, height: 844, y: 496, offset: 34 },
]
await session(async (page, url) => {
  const selected = process.env.DEVICE ? cases.filter((c) => c.name === process.env.DEVICE) : cases
  assert(selected.length)
  for (const { name, width, height, y, offset } of selected) {
    const mobile = name === 'mobile'
    const p = await page({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const text = (id) => p.locator('#' + id).innerText()
    const click = (id) => (mobile ? p.tap('#' + id) : p.click('#' + id))
    const shot = async (label) => {
      await p.screenshot({ path: 'evidence/' + name + '-' + label + '.png' })
      console.log(name, label, await text('clock'), await text('out'))
    }
    const ready = () =>
      p.waitForFunction(() => document.querySelector('#empty').textContent === '53.37s')
    const seek = async (seconds) => {
      const track = p.locator('#track input')
      await p.waitForSelector('#track input:enabled')
      const r = await track.boundingBox()
      const x = r.x + 8 + ((r.width - 16) * seconds) / Number(await track.getAttribute('max'))
      await p.mouse.click(x, r.y + r.height / 2)
      await p.waitForFunction(() => document.querySelector('#pause').innerText === 'Play')
      // A click on the thumb can leave it within its own width of the
      // target. Use the keyboard to reset before seeking the exact frame.
      await track.press('Home')
      await p.mouse.click(x, r.y + r.height / 2)
      await p.waitForFunction(
        (t) => Math.abs(Number(document.querySelector('#clock').innerText) - t) < 1,
        seconds,
      )
    }
    await p.goto(url)
    await ready()
    await shot('idle')
    await click('play')
    await p.waitForSelector('#pause')
    await p.waitForTimeout(1000)
    await shot('rush')
    await seek(5)
    await shot('jam')
    assert(Number(await text('out')) > 0 && Number(await text('out')) < 100)
    await click('skip')
    await p.waitForFunction(() => document.querySelector('#out').textContent === '200')
    await click('back')
    const x = width / 2
    if (mobile) await p.touchscreen.tap(x, y)
    else {
      await p.mouse.move(x + offset, y)
      await p.mouse.down()
      await p.mouse.move(x, y, { steps: 4 })
      await p.mouse.up()
      await p.mouse.move(0, 0)
    }
    assert.equal(await text('guide'), '1.5 m')
    await shot('placed')
    await click('share')
    assert.equal(new URL(p.url()).hash, '#01/0,1.5')
    await click('play')
    await p.waitForSelector('#pause')
    await seek(5)
    await shot('pillar')
    await click('compare')
    await shot('split')
    assert.match(await text('splitHeads'), /Empty room/)
    assert.match(await text('splitHeads'), /Your layout/)
    await click('skip')
    assert.match(await text('result'), /29.9% faster/)
    await shot('result')
    await click('back')
    await click('plan')
    await shot('blueprint')
    await click('trash')
    assert(await p.isDisabled('#trash'))
    await click('undo')
    assert(!(await p.isDisabled('#trash')))
    await click('trash')
    await click('baffle')
    if (mobile) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
    await click('rotate')
    assert.match(await text('guide'), /45°/)
    await shot('baffle')
    await click('rooms')
    await p.locator('#menu button').nth(1).click()
    await p.waitForFunction(() => document.querySelector('#empty').innerText === '57.48s')
    assert.equal(await text('name'), 'Subway Turnstiles')
    await click('model')
    await shot('subway')
    await p.close()
  }
})
