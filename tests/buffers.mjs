import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { framesPerSecond, rooms, simulate } from '../src/model.js'

const module = new WebAssembly.Module(readFileSync('sim/model.wasm'))
for (const layout of [[], [{ x: 0, y: 1.5 }], [{ x: 0, y: 0.54 }]]) {
  const m = new WebAssembly.Instance(module).exports
  const start = performance.now()
  const reference = simulate(m, rooms[0], layout)
  const before = performance.now() - start
  const buffers = []
  const streamed = performance.now()
  let first
  const actual = simulate(m, rooms[0], layout, (buffer) => {
    first ??= performance.now() - streamed
    buffers.push(structuredClone(buffer, { transfer: [buffer.frames.buffer, buffer.times.buffer] }))
  })
  const after = performance.now() - streamed
  assert.deepEqual(actual, reference)
  assert.equal(buffers[0].duration, 0.2)
  for (const buffer of buffers) {
    assert(buffer.pending && buffer.duration < reference.duration)
    const length = (buffer.duration * framesPerSecond + 1) * reference.n * 3
    assert.deepEqual(buffer.frames, reference.frames.subarray(0, length))
    assert.deepEqual(
      buffer.exits,
      reference.exits.filter((t) => t <= buffer.duration),
    )
    assert.deepEqual(
      buffer.times,
      reference.times.map((t) => (t <= buffer.duration ? t : Infinity)),
    )
  }
  console.log(
    layout[0]?.y ?? 'empty',
    'unbuffered',
    before.toFixed(1),
    'ms, first buffer',
    first.toFixed(1),
    'ms, streamed total',
    after.toFixed(1),
    'ms, identical replay',
  )
}
