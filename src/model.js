export const radius = 0.54
export const framesPerSecond = 25
export const limit = 80
const baseRoom = { width: 10, depth: 10, door: 1.2, fixed: [], slots: 3 }
const campaigns = [
  { name: 'Nightclub', id: '01', seed: 138 },
  {
    name: 'Subway Turnstiles',
    id: '02',
    seed: 777,
    fixed: [-3.3, -1.1, 1.1, 3.3].map((x) => [x, 3.6, x, 4.65, 0.19]),
  },
  {
    name: 'Stadium Tunnel',
    id: '03',
    seed: 20,
    fixed: [
      [-3.8, 1.2, -1.55, 4.9, 0.16],
      [3.8, 1.2, 1.55, 4.9, 0.16],
    ],
  },
  {
    name: 'Two-Stream Merge',
    id: '04',
    seed: 20,
    fixed: [[0, 1.35, 0, 9.8, 0.2]],
    hint: { x: 1.5, y: 2 },
  },
  {
    name: 'The Crush',
    id: '05',
    seed: 20,
    door: 1.12,
    fixed: [
      [-2.6, 3, -2.6, 3, 0.74],
      [2.6, 3, 2.6, 3, 0.74],
      [-1.4, 6, 1.4, 6, 0.19],
      [0, 1.8, 0, 1.8, 0.35],
    ],
    hint: { x: -1.5, y: 1.5 },
  },
].map((r) => ({ ...baseRoom, ...r, key: r.id }))

export function daily(date = new Date().toISOString().slice(0, 10)) {
  const seed = Number(date.replaceAll('-', ''))
  const spacing = 1.5 + (seed % 10) / 10
  const y = 3 + (seed % 7) * 0.3
  return {
    ...baseRoom,
    name: 'Daily Puzzle',
    id: 'D',
    key: date,
    seed,
    slots: 2,
    fixed: [
      [-spacing, y, -spacing, y, 0.46],
      [spacing, y, spacing, y, 0.46],
    ],
  }
}
export const rooms = [
  ...campaigns,
  daily(),
  { ...baseRoom, name: 'Open Sandbox', seed: 138, id: '∞', key: 'sandbox', slots: 20 },
]

export function encode(room, layout) {
  return (
    '#' +
    [
      room.key,
      ...layout.map(({ x, y, angle }) => [x, y, angle].filter((v) => v != null).join(',')),
    ].join('/')
  )
}
export function decode(hash) {
  const [key, ...pieces] = hash.slice(1).split('/')
  const room = /^\d{4}-\d\d-\d\d$/.test(key) ? daily(key) : rooms.find((r) => r.key === key)
  if (!room || pieces.length > room.slots) return null
  const layout = []
  for (const piece of pieces) {
    const fields = piece.split(',')
    if (fields.length < 2 || fields.length > 3 || fields.some((v) => !v || !Number.isFinite(Number(v))))
      return null
    const [x, y, angle = null] = fields.map(Number)
    if (angle != null && (Math.abs(angle) > 90 || angle % 15 !== 0)) return null
    const item = { x, y, angle }
    if (!fits(room, layout, item)) return null
    layout.push(item)
  }
  return { room, layout }
}

function distance(x, y, [a, b, c, d]) {
  const dx = c - a,
    dy = d - b
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a - t * dx, y - b - t * dy)
}
function overlaps(s, t) {
  const [x, y, u, v, r] = s,
    [a, b, c, d, w] = t
  const det = (u - x) * (d - b) - (v - y) * (c - a)
  const p = ((a - x) * (d - b) - (b - y) * (c - a)) / det
  const q = ((a - x) * (v - y) - (b - y) * (u - x)) / det
  if (p >= 0 && p <= 1 && q >= 0 && q <= 1) return true
  return (
    Math.min(distance(x, y, t), distance(u, v, t), distance(a, b, s), distance(c, d, s)) < r + w - 1e-7
  )
}
export function fits(room, layout, item) {
  const s = geometry(item)
  const [a, b, c, d, r] = s
  if (
    Math.max(Math.abs(a), Math.abs(c)) + r > 5.000001 ||
    Math.min(b, d) < r - 1e-6 ||
    Math.max(b, d) + r > 10.000001
  )
    return false
  return (
    !room.fixed.some((t) => overlaps(s, t)) &&
    !layout.some((other) => other !== item && overlaps(s, geometry(other)))
  )
}

export function geometry({ x, y, angle }) {
  if (angle == null) return [x, y, x, y, radius]
  const a = (angle * Math.PI) / 180,
    dx = 0.78 * Math.cos(a),
    dy = 0.78 * Math.sin(a)
  return [x - dx, y - dy, x + dx, y + dy, 0.12]
}

export function prepare(m, room, layout) {
  m.reset(room.width, room.depth, room.door, room.seed)
  for (const item of room.fixed) m.solid(...item)
  for (const item of layout) m.solid(...geometry(item))
  m.spawn()
}

// Sample positions at 25 Hz. Scores and crossing times retain 500 Hz precision.
export function simulate(m, room, layout, onBuffer) {
  prepare(m, room, layout)
  const n = m.population(),
    people = new Float64Array(m.memory.buffer, m.state(), n * 10)
  const frames = new Float32Array((limit * framesPerSecond + 1) * n * 3)
  const exits = [],
    times = new Float64Array(n).fill(Infinity)
  let nextBuffer = 100 // Five replay intervals, or 200 ms of motion.
  let tick = 0,
    remaining = n,
    cursor = 0
  function sample() {
    for (let i = 0; i < n; i++) {
      const j = i * 10
      frames[cursor++] = people[j]
      frames[cursor++] = people[j + 1] < 0 ? Math.max(-1.5, (times[i] - tick / 500) * 4) : people[j + 1]
      frames[cursor++] = people[j + 5]
    }
  }
  sample()
  while (remaining > 0 && tick < 500 * limit) {
    const k = m.step()
    tick++
    if (k !== remaining) {
      for (let i = 0; i < n; i++)
        if (people[i * 10 + 1] < 0 && times[i] === Infinity) {
          times[i] = tick / 500
          exits.push(times[i])
        }
      remaining = k
    }
    if (tick % 20 === 0) sample()
    // Geometrically spaced snapshots keep total copying linear in replay length.
    // Copy the live arrays so a worker can transfer ownership without stopping the solver.
    if (onBuffer && remaining && tick === nextBuffer) {
      onBuffer({
        layout,
        n,
        frames: frames.slice(0, cursor),
        exits: exits.slice(),
        times: times.slice(),
        duration: tick / 500,
        pending: true,
      })
      nextBuffer *= 2
    }
  }
  if (tick % 20) sample()
  return {
    layout,
    n,
    frames: frames.slice(0, cursor),
    exits,
    times,
    duration: tick / 500,
    failed: remaining > 0,
  }
}

export function evacuated(run, t) {
  let i = 0
  while (i < run.exits.length && run.exits[i] <= t) i++
  return i
}
