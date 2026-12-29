import './style.css'
import wasmURL from '../sim/model.wasm?url&inline'
import SimulationWorker from './simulation.worker.js?worker&inline'
import {
  Box,
  Grid2x2,
  Share2,
  Maximize,
  Volume2,
  VolumeX,
  ChevronDown,
  Timer,
  Users,
  RotateCw,
  Undo2,
  Trash2,
  Play,
  Pause,
  Pencil,
  SkipForward,
  Columns2,
  Download,
  RotateCcw,
} from 'lucide'
import { Stage } from './scene.js'
import { rooms, limit, prepare, evacuated, geometry, encode, decode, fits } from './model.js'
import { sound, murmur, hit } from './audio.js'

const $ = (id) => document.getElementById(id)
const icons = {
  Box,
  Grid2x2,
  Share2,
  Maximize,
  Volume2,
  VolumeX,
  ChevronDown,
  Timer,
  Users,
  RotateCw,
  Undo2,
  Trash2,
  Play,
  Pause,
  Pencil,
  SkipForward,
  Columns2,
  Download,
  RotateCcw,
}
const icon = (key) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  icons[key]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([a, b]) => a + '="' + b + '"')
          .join(' ') +
        '/>',
    )
    .join('') +
  '</svg>'
document.querySelectorAll('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)))
document.querySelectorAll('button[title]').forEach((b) => b.setAttribute('aria-label', b.title))
const pressed = (id, on) => $(id).setAttribute('aria-pressed', on)
const show = (id, on) => ($(id).hidden = !on)
const fmt = (t) => t.toFixed(2) + 's'
const signed = (t) => (t < 0 ? '−' : t > 0 ? '+' : '') + fmt(Math.abs(t))
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const snap = (v) => Math.round(v * 10) / 10
const canvas = $('scene')
let stage,
  room,
  layout = [],
  history = [],
  top = false,
  split = false,
  phase = 'edit',
  muted = true,
  drag = null
const records = new Map()
let sharedKey, challenge, module
let time = 0,
  rate = 1,
  base,
  run,
  preview,
  kernel,
  worker,
  baselineWorker,
  queued = false,
  noticeTimer,
  best,
  exporting = false
const edit = { selected: -1, tool: 'pillar', angle: 30, hover: null, stamp: 0, drop: -1 }
function message(text, ms = 2000) {
  clearTimeout(noticeTimer)
  $('notice').textContent = text
  show('notice', true)
  if (ms) noticeTimer = setTimeout(() => show('notice', false), ms)
}
// Keep only completed, immutable worker recordings. A worst-case run uses 4.8 MB.
const recent = new Map()
function requestRun(items, receive) {
  const key = encode(room, items)
  const cached = recent.get(key)
  if (cached) {
    recent.delete(key)
    recent.set(key, cached)
    receive(cached)
    return
  }
  const task = new SimulationWorker()
  task.onerror = () => message('Simulation unavailable. Reload to retry.', 0)
  task.onmessage = ({ data }) => {
    if (data.error) return message(data.error)
    if (!data.run.pending) {
      task.terminate()
      recent.set(key, data.run)
      if (recent.size > 6) recent.delete(recent.keys().next().value)
    }
    receive(data.run)
  }
  task.postMessage({ module, room, layout: items })
  return task
}
function resize() {
  if (!stage || !room) return
  needsFrame = true
  stage.resize(split)
  document.body.classList.toggle('stacked', stage.stacked)
  guide()
}
new ResizeObserver(resize).observe(canvas)
function camera(plan) {
  top = plan
  pressed('model', !plan)
  pressed('plan', plan)
  stage.roomChanged(room, top)
  resize()
}
function startRoom(next, items = [], shared = false) {
  sharedKey = shared ? encode(next, items) : null
  challenge = null
  show('challenge', false)
  drag = null
  if (!shared && location.hash)
    window.history.replaceState(null, '', location.pathname + location.search)
  room = next
  layout = items
  best = records.get(room.key) ?? null
  history = []
  rate = 1
  edit.selected = layout.length - 1
  edit.drop = -1
  edit.hover = null
  edit.tool = items.at(-1)?.angle == null ? 'pillar' : 'baffle'
  base = run = null
  $('empty').textContent = '…'
  $('name').textContent = room.name
  $('number').textContent = room.id
  Array.from($('menu').children).forEach((b, i) =>
    b.setAttribute('aria-current', room.key === rooms[i].key),
  )
  baselineWorker?.terminate()
  queued = false
  baselineWorker = requestRun([], (recording) => {
    base = recording
    if (!base.pending) $('empty').textContent = base.failed ? 'Blocked' : fmt(base.duration)
    if (!layout.length) run = base
    ready()
  })
  camera(top)
  planRun()
  back()
}
function planRun() {
  worker?.terminate()
  queued = false
  run = null
  prepare(kernel, room, layout)
  const n = kernel.population(),
    p = new Float64Array(kernel.memory.buffer, kernel.state(), n * 10)
  const frames = new Float32Array(n * 3)
  for (let j = 0; j < n; j++) {
    frames[j * 3] = p[j * 10]
    frames[j * 3 + 1] = p[j * 10 + 1]
  }
  preview = { frames, n, layout, times: new Float64Array(n).fill(Infinity) }
  if (layout.length === 0) run = base
  else {
    worker = requestRun(layout, (recording) => {
      run = recording
      ready()
    })
  }
  controls()
}
function ready() {
  if (
    run &&
    !run.pending &&
    sharedKey &&
    !challenge &&
    run.layout.length &&
    !run.failed &&
    encode(room, run.layout) === sharedKey
  ) {
    challenge = run.duration
    $('challenge').textContent =
      'Beat ' +
      fmt(challenge) +
      ' · ' +
      run.layout.length +
      (run.layout.length === 1 ? ' piece' : ' pieces')
    show('challenge', true)
  }
  if (queued && base && run) play(queued === 'split')
  else if (phase !== 'edit' && base && run) {
    needsFrame = true
    updateTimeline()
  }
}
function complete() {
  return !!base && !!run && !base.pending && !run.pending
}
function updateTimeline() {
  const track = $('track').firstElementChild
  const finished = complete()
  show('export', phase !== 'edit' && finished && !!best && layout.length > 0)
  track.disabled = !finished
  track.max = finished ? duration() : limit
  $('skip').disabled = !finished || phase === 'result'
}
function controls() {
  needsFrame = true
  const editing = phase === 'edit'
  document.body.classList.toggle('editing', editing)
  document.body.classList.toggle('split', split)
  show('edit', editing)
  show('playback', !editing)
  show('track', !editing)
  show('splitHeads', split)
  show('result', phase === 'result')
  show('compare', editing || layout.length > 0)
  $('compare').disabled = !layout.length
  $('undo').disabled = !history.length
  $('trash').disabled = !layout.length
  pressed('compare', split)
  for (const tool of ['pillar', 'baffle']) pressed(tool, edit.tool === tool)
  show('rotate', edit.tool === 'baffle' || layout[edit.selected]?.angle != null)
  $('play').innerHTML = queued ? 'Running…' : icon('Play') + 'PLAY'
  $('pause').classList.toggle('replay', phase === 'result')
  $('pause').innerHTML =
    phase === 'running'
      ? icon('Pause') + 'Pause'
      : phase === 'result'
        ? icon('RotateCcw') + 'Replay'
        : icon('Play') + 'Play'
  $('speed').textContent = rate + '×'
  updateTimeline()
  guide()
}
function guide() {
  const item = edit.hover ?? layout[edit.selected]
  if (phase !== 'edit' || !item || !stage?.camera) {
    show('guide', false)
    return
  }
  const [, ay, , by, r] = geometry(item)
  const [x, y] = stage.screen(item.x, Math.max(ay, by) + r, item.angle == null ? 1.24 : 0.77)
  const guide = $('guide')
  guide.textContent =
    Math.hypot(item.x, item.y).toFixed(1) + ' m' + (item.angle != null ? '  ·  ' + item.angle + '°' : '')
  guide.style.left = clamp(x, 72, canvas.clientWidth - 72) + 'px'
  guide.style.top = Math.max(0, y - 46) + 'px'
  edit.invalid = !fits(room, layout, item)
  guide.classList.toggle('invalid', edit.invalid)
  show('guide', true)
}
function back() {
  if (drag) canvas.onpointercancel()
  time = 0
  phase = 'edit'
  split = false
  queued = false
  edit.hover = null
  murmur(0)
  resize()
  controls()
}
function duration() {
  return split ? Math.max(base.duration, run.duration) : run.duration
}
function play(comparison = false) {
  if (drag) return
  if (!base || !run) {
    queued = comparison ? 'split' : 'play'
    controls()
    return
  }
  queued = false
  split = comparison
  phase = 'running'
  time = 0
  drag = null
  edit.hover = null
  resize()
  controls()
}
function pause() {
  if (phase === 'result') return play(split)
  phase = phase === 'running' ? 'paused' : 'running'
  controls()
}
function score() {
  const d = run.duration - base.duration
  const pct = Math.abs((d / base.duration) * 100).toFixed(1)
  const title = run.failed
    ? run.exits.length
      ? 'Time limit'
      : 'Exit blocked'
    : !layout.length
      ? 'Empty room'
      : d < 0
        ? pct + '% faster'
        : d > 0
          ? pct + '% slower'
          : 'Matched'
  const subtitle = run.failed
    ? run.n - run.exits.length + ' still inside'
    : layout.length
      ? signed(d) + ' vs empty room'
      : 'Baseline recorded'
  $('result').innerHTML =
    '<strong>' +
    title +
    '</strong><span class="' +
    (run.failed || d > 0 ? 'loss' : '') +
    '">' +
    subtitle +
    '</span>'
  if (
    !run.failed &&
    layout.length &&
    (!best ||
      best.duration > run.duration ||
      (best.duration === run.duration && layout.length < best.layout.length))
  ) {
    best = run
    records.set(room.key, best)
    const badge = $('menu').querySelector('[data-key="' + room.key + '"] small')
    if (badge) badge.textContent = fmt(run.duration)
  }
}
function finish() {
  if (!complete()) return
  time = duration()
  phase = 'result'
  score()
  controls()
  murmur(0)
  if (!run.failed) hit(1080, 0.58)
}
function track() {
  time = Number($('track').firstElementChild.value)
  if (time >= duration()) return finish()
  phase = 'paused'
  controls()
}
function hud() {
  const editing = phase === 'edit'
  const now = editing ? 0 : Math.min(time, run.duration)
  const count = editing ? 0 : evacuated(run, now)
  $('clock').textContent = now.toFixed(2)
  $('out').textContent = count
  $('meter').firstElementChild.style.width = count / 2 + '%'
  if (editing) return show('delta', false)
  const comparable = !base.pending || count <= base.exits.length
  const difference = count ? run.exits[count - 1] - (base.exits[count - 1] ?? base.duration) : 0
  show('delta', layout.length > 0 && comparable)
  $('delta').textContent =
    run.failed && now >= run.duration ? 'Blocked' : signed(difference) + ' vs empty room'
  $('delta').className = difference > 0 ? 'loss' : ''
  $('track').firstElementChild.value = time
  if (split) {
    for (const [i, r] of [base, run].entries()) {
      const t = Math.min(time, r.duration)
      const detail =
        fmt(t) + '　' + evacuated(r, t) + ' / 200' + (i && comparable ? '　' + signed(difference) : '')
      const label = i ? 'Your layout' : 'Empty room'
      $('splitHeads').children[i].innerHTML = label + '<small>' + detail + '</small>'
    }
  }
}
let last = 0,
  needsFrame = true
function animate(stamp) {
  requestAnimationFrame(animate)
  if ((phase === 'edit' || phase === 'result') && stamp - last < 33) return
  const dt = Math.min(0.65, (stamp - last) / 1000)
  last = stamp
  if (!preview || exporting || document.hidden) return
  if (!needsFrame && (phase === 'paused' || phase === 'result')) return
  needsFrame = false
  if (phase === 'running') {
    // Never outrun either worker or score an intermediate buffer.
    time = Math.min(
      time + dt * rate,
      run.pending ? run.duration : limit,
      base.pending ? base.duration : limit,
    )
    if (complete() && time >= duration()) finish()
  }
  const editing = phase === 'edit'
  const stress = stage.draw(
    editing ? [preview] : split ? [base, run] : [run],
    time,
    stamp / 1000,
    editing ? edit : null,
  )
  if (!muted) murmur(phase === 'running' ? 0.14 + stress : 0)
  hud()
}
function selectTool(tool) {
  edit.tool = tool
  edit.selected = -1
  edit.hover = null
  controls()
}
function commit() {
  if (location.hash) window.history.replaceState(null, '', location.pathname + location.search)
  edit.hover = null
  planRun()
  hit(115, 0.18)
}
function rotate() {
  const item = layout[edit.selected]
  edit.angle = (((item?.angle ?? edit.angle) + 15 + 90) % 180) - 90
  if (item?.angle != null) {
    history.push(structuredClone(layout))
    layout[edit.selected] = bounded({ ...item, angle: edit.angle })
    if (!fits(room, layout, layout[edit.selected])) {
      layout = history.pop()
      preview.layout = layout
      return message('No space to rotate')
    }
    commit()
  }
}
function remove() {
  if (!layout.length) return
  history.push(structuredClone(layout))
  layout.splice(edit.selected, 1)
  edit.selected = layout.length - 1
  commit()
}
function undo() {
  if (!history.length) return
  layout = history.pop()
  edit.selected = layout.length - 1
  commit()
}
function bounded(item) {
  const [a, b, c, d, r] = geometry(item)
  const halfX = Math.abs(c - a) / 2 + r,
    halfY = Math.abs(d - b) / 2 + r
  return {
    ...item,
    x: clamp(snap(item.x), -5 + halfX, 5 - halfX),
    y: clamp(snap(item.y), halfY, 10 - halfY),
  }
}
function pointer(e) {
  const box = canvas.getBoundingClientRect()
  const x = e.clientX - box.left,
    y = e.clientY - box.top
  const p = stage.floor(x, y)
  const inside = Math.abs(p.x) < 5 && p.y >= 0 && p.y <= 10
  const target = layout.findLastIndex((item) => {
    const [a, b, c, d, r] = geometry(item)
    const h = item.angle == null ? 1.24 : 0.77
    const threshold = Math.max(
      e.pointerType === 'touch' ? 18 : 8,
      Math.abs(stage.screen(a + r, b)[0] - stage.screen(a, b)[0]),
    )
    // Hit-test the projected length and height, including the two end caps.
    for (let j = 0; j <= 8; j++) {
      const u = a + ((c - a) * j) / 8,
        v = b + ((d - b) * j) / 8
      const [px, py] = stage.screen(u, v)
      const [, ty] = stage.screen(u, v, h)
      if (Math.hypot(x - px, y - clamp(y, ty, py)) < threshold) return true
    }
    return false
  })
  return { x, y, p, inside, target }
}
function candidate(p) {
  const hint = room.hint ?? { x: 0, y: 1.5 }
  const snapTarget = !layout.length && Math.hypot(hint.x - p.x, hint.y - p.y) < 0.16
  return bounded({ ...(snapTarget ? hint : p), angle: edit.tool === 'baffle' ? edit.angle : null })
}
canvas.onpointerdown = (e) => {
  if (phase !== 'edit' || drag || !preview || e.button !== 0) return
  const { x, y, p, inside, target } = pointer(e)
  if (!inside && target < 0) {
    edit.selected = -1
    edit.hover = null
    controls()
    return
  }
  if (target < 0 && layout.length >= room.slots)
    return message('Limit reached · Move or delete an obstacle')
  canvas.setPointerCapture(e.pointerId)
  const before = structuredClone(layout)
  if (target < 0) layout.push(candidate(p))
  edit.selected = target < 0 ? layout.length - 1 : target
  const item = layout[edit.selected]
  edit.tool = item.angle == null ? 'pillar' : 'baffle'
  edit.hover = null
  edit.drop = -1
  queued = false
  drag = {
    x,
    y,
    id: e.pointerId,
    before,
    dx: target < 0 ? 0 : item.x - p.x,
    dy: target < 0 ? 0 : item.y - p.y,
  }
  controls()
}
canvas.onpointermove = (e) => {
  if (phase !== 'edit' || !preview) return
  const { p, inside, target, x, y } = pointer(e)
  if (drag) {
    if (drag.id !== e.pointerId) return
    if (Math.hypot(x - drag.x, y - drag.y) > 3) {
      layout[edit.selected] = bounded({ ...layout[edit.selected], x: p.x + drag.dx, y: p.y + drag.dy })
    }
  } else {
    edit.hover =
      inside && target < 0 && layout.length < room.slots && e.pointerType === 'mouse'
        ? candidate(p)
        : null
    canvas.style.cursor = target >= 0 ? 'grab' : inside ? 'crosshair' : 'default'
  }
  guide()
}
canvas.onpointerleave = () => {
  edit.hover = null
  guide()
}
canvas.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const { before } = drag
  const { inside, x, y } = pointer(e)
  if (!inside && Math.hypot(x - drag.x, y - drag.y) > 30) {
    layout.splice(edit.selected, 1)
    edit.selected = -1
  }
  drag = null
  if (edit.selected >= 0 && !fits(room, layout, layout[edit.selected])) {
    layout = before
    edit.selected = -1
    planRun()
    return message('Obstacles overlap')
  }
  if (JSON.stringify(before) === JSON.stringify(layout)) {
    preview.layout = layout
    controls()
    return
  }
  history.push(before)
  edit.drop = edit.selected
  edit.stamp = performance.now() / 1000
  commit()
}
canvas.onpointercancel = () => {
  if (!drag) return
  layout = drag.before
  drag = null
  edit.selected = -1
  planRun()
}
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  if (phase !== 'edit' || drag) return
  const { target } = pointer(e)
  if (target >= 0) {
    edit.selected = target
    remove()
  }
}
function menu(on) {
  show('menu', on)
  $('rooms').setAttribute('aria-expanded', on)
}
rooms.forEach((r, i) => {
  const b = document.createElement('button')
  b.dataset.key = r.key
  b.innerHTML = '<span>' + r.id + '</span>' + r.name + '<small></small>'
  b.onclick = () => {
    menu(false)
    const record = records.get(r.key)
    startRoom(r, record ? structuredClone(record.layout) : [])
  }
  $('menu').append(b)
})
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#rooms,#menu')) menu(false)
})
$('rooms').onclick = () => menu($('menu').hidden)
$('model').onclick = () => camera(false)
$('plan').onclick = () => camera(true)
$('audio').innerHTML = icon('VolumeX')
$('audio').onclick = () => {
  muted = !muted
  sound(!muted)
  if (!muted) hit(560, 0.1)
  $('audio').innerHTML = icon(muted ? 'VolumeX' : 'Volume2')
  $('audio').title = muted ? 'Turn sound on' : 'Mute sound'
  $('audio').setAttribute('aria-label', $('audio').title)
}
$('fullscreen').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
$('pillar').onclick = () => selectTool('pillar')
$('baffle').onclick = () => selectTool('baffle')
$('rotate').onclick = rotate
$('undo').onclick = undo
$('trash').onclick = remove
$('play').onclick = () => play()
$('pause').onclick = pause
$('skip').onclick = finish
// Stop the clock as soon as the player grabs the thumb, even when
// pressing at its current position produces no range input event.
$('track').firstElementChild.onpointerdown = () => {
  if (phase === 'running') pause()
}
$('track').firstElementChild.oninput = track
$('speed').onclick = () => {
  rate = rate >= 8 ? 1 : rate * 2
  controls()
}
$('back').onclick = back
$('compare').onclick = () => {
  if (phase === 'edit' || phase === 'result') return play(!split)
  split = !split
  resize()
  controls()
  if (complete() && time >= duration()) finish()
}
document.addEventListener('keydown', (e) => {
  if (exporting || drag || e.target === $('link')) return
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ' && phase === 'edit') {
    e.preventDefault()
    undo()
    return
  }
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
  if (!stage || !room) return
  if (e.code === 'Escape') {
    if (!$('menu').hidden) menu(false)
    else back()
  } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    if (phase === 'edit') play()
    else pause()
  } else if (phase === 'edit') {
    if (e.key === 'Delete' || e.key === 'Backspace') remove()
    if (e.key.startsWith('Arrow') && layout[edit.selected]) {
      e.preventDefault()
      const item = layout[edit.selected]
      const x = item.x + (e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0)
      const y = item.y + (e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowDown' ? -0.1 : 0)
      const updated = bounded({ ...item, x, y })
      const before = structuredClone(layout)
      layout[edit.selected] = updated
      if (fits(room, layout, updated)) {
        history.push(before)
        commit()
      } else layout[edit.selected] = item
    }
    if (e.code === 'Enter' && e.target === canvas && layout.length < room.slots) {
      const item = edit.hover ?? candidate(room.hint ?? { x: 0, y: 1.5 })
      if (fits(room, layout, item)) {
        history.push(structuredClone(layout))
        edit.selected = layout.push(item) - 1
        commit()
      }
    }
    if (e.code === 'KeyR') rotate()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'running') pause()
})
function loadLink() {
  const decoded = decode(location.hash)
  if (decoded) startRoom(decoded.room, decoded.layout, true)
  else {
    if (location.hash) message('Invalid layout link')
    startRoom(rooms[0])
  }
}
$('share').onclick = async () => {
  if (!room || drag) return
  const url = new URL(location.href)
  url.hash = encode(room, layout)
  window.history.replaceState(null, '', url)
  try {
    await navigator.clipboard.writeText(url.href)
    message('Layout link copied')
  } catch {
    const field = $('link')
    field.value = url.href
    show('link', true)
    field.focus()
    field.select()
    field.onblur = () => show('link', false)
  }
}
async function init() {
  stage = new Stage(canvas)
  const response = await fetch(wasmURL)
  module = await WebAssembly.compile(await response.arrayBuffer())
  kernel = new WebAssembly.Instance(module).exports
  loadLink()
  window.addEventListener('hashchange', loadLink)
  requestAnimationFrame(animate)
}
init().catch((e) => {
  console.error(e)
  message('WebGL 2 and WebAssembly are required. Reload to retry.', 0)
})

$('export').onclick = async () => {
  if (exporting || !best) return
  if (phase === 'running') pause()
  exporting = true
  const controller = new AbortController()
  const box = $('render')
  $('cancel').onclick = () => controller.abort()
  box.oncancel = () => controller.abort()
  $('progress').textContent = 'Preparing clip…'
  box.showModal()
  try {
    const { exportClip } = await import('./export.js')
    await exportClip(
      room,
      base,
      best,
      (pct) => {
        $('progress').textContent = 'Exporting MP4 · ' + Math.round(100 * pct) + '%'
      },
      controller.signal,
    )
    message('10s clip exported')
  } catch (e) {
    if (!controller.signal.aborted) {
      console.error(e)
      message('Could not export clip. Please retry.')
    }
  } finally {
    box.close()
    exporting = false
  }
}
