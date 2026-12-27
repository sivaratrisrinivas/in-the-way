import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rooms, simulate } from '../src/model.js'

const {
  instance: { exports: m },
} = await WebAssembly.instantiate(readFileSync('sim/model.wasm'))
const room = rooms[0]
const base = simulate(m, room, [])
assert.equal(base.failed, false)
console.log('Nightclub, seed', room.seed, 'empty', base.duration, 's')
console.log('y (m)    x=−0.2    x=−0.1     x=0.0    x=+0.1   x=+0.2  (s)')
const times = []
for (const y of [1.3, 1.4, 1.5, 1.6, 1.7, 1.8]) {
  const row = []
  for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
    const run = simulate(m, room, [{ x, y }])
    assert.equal(run.n, 200)
    row.push(run.failed ? 'DNF' : run.duration.toFixed(3))
    times.push(run.duration)
  }
  console.log(y.toFixed(1) + '   ' + row.map((v) => v.padStart(10)).join(''))
}
times.sort((a, b) => a - b)
const faster = times.filter((t) => t < base.duration).length
console.log('Faster:', faster, 'of', times.length)
console.log(
  '25–35% less time:',
  times.filter((t) => t >= base.duration * 0.65 && t <= base.duration * 0.75).length,
  'of',
  times.length,
)
const median = (times[14] + times[15]) / 2
console.log(
  'Median',
  median.toFixed(3),
  's,',
  ((1 - median / base.duration) * 100).toFixed(2),
  '% less time',
)
assert.equal(faster, 30)
assert(median <= base.duration * 0.75 && median >= base.duration * 0.65)
