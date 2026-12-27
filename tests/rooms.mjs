import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rooms, daily, encode, decode, simulate, prepare, fits, geometry } from '../src/model.js'
const {
  instance: { exports: m },
} = await WebAssembly.instantiate(readFileSync('sim/model.wasm'))
const pillar = (x, y) => ({ x, y, angle: null })
const examples = [
  [pillar(0, 1.5)],
  [pillar(0, 1.5)],
  [pillar(0.4, 1.6)],
  [pillar(-1.3, 1.6), pillar(1.3, 1.6)],
  [{ x: -1.2, y: 1.3, angle: -30 }],
  [pillar(0, 1.5)],
  [pillar(0, 1.5)],
]
for (const [i, room] of rooms.entries()) {
  const layout = examples[i]
  const decoded = decode(encode(room, layout))
  assert.deepEqual(decoded, { room, layout })
  const empty = simulate(m, room, [])
  const run = simulate(m, room, layout)
  console.log(room.name, room.key, empty.duration, run.duration, run.n - run.exits.length, 'left')
  for (const r of [empty, run]) {
    assert.equal(r.n, 200)
    assert.equal(r.failed, false)
    assert.equal(r.exits.length, 200)
    assert(r.frames.every(Number.isFinite))
    assert.equal(r.exits.at(-1), r.duration)
  }
  if (room.id !== 'D') assert(run.duration < empty.duration)
}
for (const hash of [
  '#01/0,1/0,1',
  '#01/NaN,4',
  '#01/0,1.5,23',
  '#01/42,5',
  '#04/0,1.5',
  '#01/-0.5,2,30/0.5,2,-30',
  '#01/1,2/2,3/3,4/4,5',
])
  assert.equal(decode(hash), null, hash)
assert.deepEqual(decode('#2026-12-26/0,1.5').room, daily('2026-12-26'))
for (let day = 0; day < 366; day++) {
  const room = daily(new Date(Date.UTC(2026, 0, day + 1)).toISOString().slice(0, 10))
  prepare(m, room, [])
  assert.equal(m.population(), 200)
}
const sandbox = rooms[6]
const field = Array.from({ length: 20 }, (_, i) =>
  pillar(((i % 5) - 2) * 1.8, 3 + Math.floor(i / 5) * 2),
)
for (const item of field) assert(fits(sandbox, field, item))
prepare(m, sandbox, field)
assert.equal(m.population(), 200)
const p = new Float64Array(m.memory.buffer, m.state(), 2000)
for (let i = 0; i < 2000; i += 10) {
  for (const item of field)
    assert(Math.hypot(p[i] - item.x, p[i + 1] - item.y) > geometry(item)[4] + p[i + 4])
}
console.log('366 daily spawns, 20-pillar start, seven invalid links rejected')
