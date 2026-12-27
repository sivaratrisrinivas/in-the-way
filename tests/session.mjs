import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function session(callback) {
  await mkdir('evidence', { recursive: true })
  const app = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--enable-unsafe-swiftshader'],
  })
  const url = app.resolvedUrls.local[0]
  const errors = []
  async function page(options) {
    const p = await browser.newPage(options)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
        console.log(msg.text())
      }
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    p.setDefaultTimeout(60000)
    return p
  }
  try {
    await callback(page, url)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    await app.close()
  }
}
