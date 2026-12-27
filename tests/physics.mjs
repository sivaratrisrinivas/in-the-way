import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const {
  instance: { exports: m },
} = await WebAssembly.instantiate(readFileSync('sim/model.wasm'))
const agents = new Float64Array(m.memory.buffer, m.state(), 200 * 10)

function test(x, y) {
  m.reset(10, 10, 1.2, 138)
  if (y) m.solid(x, y, x, y, 0.54)
  m.spawn()
  assert.equal(m.population(), 200)
  let i = 0,
    n = 200,
    last = 0,
    max = 0,
    pressure = 0,
    samples = 0
  const map = Array.from({ length: 20 }, () => new Float64Array(40))
  while (n > 0 && i < 40000) {
    const k = m.step()
    i++
    if (k !== n) {
      if (last > 0) max = Math.max(max, i - last)
      last = i
      n = k
    }
    if (i % 25) continue
    let inside = 0
    for (let j = 0; j < agents.length; j += 10) {
      const px = agents[j],
        py = agents[j + 1],
        load = agents[j + 5]
      assert(Number.isFinite(px + py + load))
      if (py < 0) {
        assert(Math.abs(px) < 0.6)
        continue
      }
      inside++
      if (i === 2500 && py < 5) map[Math.floor(py * 4)][Math.floor((px + 5) * 4)] = load
      if (i > 1500 && i < 6000 && py < 1 && Math.abs(px) < 0.6) {
        pressure += load
        samples++
      }
    }
    assert.equal(n, inside)
  }
  if (!y) {
    console.log('5 s   low · ░ ▒ ▓ █ high contact load')
    for (const row of map.reverse())
      console.log(
        Array.from(row, (v) => (v ? '·░▒▓█'[Math.min(4, Math.floor(v / 6500))] : ' ')).join(''),
      )
    console.log('─'.repeat(18) + '    ' + '─'.repeat(18))
  }
  const t = i / 500
  const mean = Math.round(pressure / samples)
  console.log(
    `(${x}, ${y})   ${t.toFixed(3)}s   ${n} left   ${mean} N near door   ${max / 500}s longest inter-exit gap`,
  )
  return { t, n, mean, max }
}
const base = test(0, 0)
assert(base.n === 0 && base.t >= 45 && base.t <= 55 && base.max >= 500)
let reference
for (const [x, y] of [
  [0, 1.5],
  [0, 1.4],
  [0, 1.6],
  [-0.2, 1.5],
  [0.2, 1.5],
  [0, 1.5],
]) {
  const run = test(x, y)
  const saved = 1 - run.t / base.t
  console.log(`  ${(saved * 100).toFixed(2)}% less time`)
  assert(run.n === 0 && saved >= 0.25 && saved <= 0.35 && run.mean < base.mean)
  if (!x && y === 1.5) {
    if (reference) assert.deepEqual(run, reference)
    reference = run
  }
}
assert.equal(test(0, 0.54).n, 200)
