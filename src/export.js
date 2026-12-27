import encoderURL from 'h264-mp4-encoder/embuild/dist/h264-mp4-encoder.web.js?url'
import { Stage } from './scene.js'
import ClipWorker from './clip.worker.js?worker&inline'
import { evacuated } from './model.js'

async function encoderModule() {
  if (!window.HME) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = encoderURL
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })
  }
  return window.HME
}
const width = 1280,
  height = 720,
  fps = 24
// Request one bitmap at a time. Back-pressure keeps memory independent
// of duration, and cancelling can interrupt even a slow software renderer.
function source(room, runs, signal) {
  let worker, stage
  if (typeof OffscreenCanvas !== 'undefined') {
    worker = new ClipWorker()
    worker.postMessage({ width, height, room, runs })
  }
  return {
    async draw(ctx, t) {
      if (worker) {
        try {
          const bitmap = await new Promise((resolve, reject) => {
            function abort() {
              reject(signal.reason)
            }
            signal.addEventListener('abort', abort, { once: true })
            worker.onmessage = (e) => {
              signal.removeEventListener('abort', abort)
              resolve(e.data)
            }
            worker.onerror = (e) => {
              e.preventDefault()
              signal.removeEventListener('abort', abort)
              reject(e)
            }
            worker.postMessage({ t })
          })
          ctx.drawImage(bitmap, 0, 0)
          bitmap.close()
          return
        } catch {
          worker.terminate()
          worker = null
          signal.throwIfAborted()
        }
      }
      if (!stage) {
        stage = new Stage(document.createElement('canvas'))
        stage.renderer.setSize(width, height, false)
        stage.roomChanged(room, false)
        stage.configure(width, height, true, 0, 103, 117)
      }
      stage.draw(runs, t, t)
      ctx.drawImage(stage.canvas, 0, 0)
    },
    close() {
      worker?.terminate()
      stage?.renderer.dispose()
      stage?.renderer.forceContextLoss()
    },
  }
}
async function frame(ctx, source, room, empty, best, seconds) {
  const duration = Math.max(empty.duration, best.duration)
  // Open at double speed, compress the tail, then hold the measured times
  // over a freeze-frame from the two runs, with an explicit results label.
  const results = seconds >= 8
  const t = seconds < 1 ? seconds * 2 : Math.min(duration, 2 + ((seconds - 1) * (duration - 2)) / 6.95)
  const shot = results ? 4.75 : t
  ctx.fillStyle = '#17191b'
  ctx.fillRect(0, 0, width, height)
  await source.draw(ctx, shot)
  ctx.fillStyle = '#393c3f'
  ctx.fillRect(640, 16, 1, 573)
  ctx.fillRect(24, 605, 1232, 1)
  const white = '#f5f4ef',
    orange = '#ff692e',
    cyan = '#61e6e8'
  function text(str, x, y, size, weight, color, align = 'left') {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = weight + ' ' + size + 'px Inter, sans-serif'
    ctx.fillText(str, x, y)
  }
  const type =
    best.layout.length === 1
      ? best.layout[0].angle == null
        ? '1 PILLAR'
        : '1 BAFFLE'
      : best.layout.length + ' OBSTACLES'
  for (const [i, run] of [empty, best].entries()) {
    const x = i * 640 + 35
    const count = evacuated(run, t)
    text(i ? type : 'EMPTY ROOM', x, 47, 26, 780, i ? orange : white)
    text(results ? 'FINAL TIME' : count + ' / 200 OUT', x, 78, 21, 570, '#b1b7b8')
    text(
      Math.min(t, run.duration).toFixed(2) + 's',
      x + 570,
      64,
      42,
      660,
      count === run.n ? cyan : white,
      'right',
    )
    ctx.fillStyle = '#404449'
    ctx.fillRect(x, 94, 570, 4)
    ctx.fillStyle = i ? orange : cyan
    ctx.fillRect(x, 94, (count / run.n) * 570, 4)
  }
  ctx.drawImage(document.querySelector('h1 img'), 34, 638, 46, 36)
  text('IN THE WAY', 94, 667, 32, 850, white)
  text(room.name, 36, 698, 22, 510, '#adb3b7')
  const diff = empty.duration - best.duration
  const percent = Math.abs((diff * 100) / empty.duration).toFixed(1)
  text((diff >= 0 ? '−' : '+') + Math.abs(diff).toFixed(2) + 's', 810, 678, 52, 720, white, 'right')
  text(
    diff === 0 ? 'MATCHED' : percent + '% ' + (diff > 0 ? 'FASTER' : 'SLOWER'),
    1244,
    678,
    45,
    820,
    diff >= 0 ? cyan : orange,
    'right',
  )
}
export async function exportClip(room, base, best, progress, signal) {
  const HME = await encoderModule()
  const encoder = await HME.createH264MP4Encoder()
  let capture
  try {
    encoder.width = width
    encoder.height = height
    encoder.frameRate = fps
    encoder.quantizationParameter = 18
    encoder.initialize()
    const composite = document.createElement('canvas')
    composite.width = width
    composite.height = height
    const ctx = composite.getContext('2d', { willReadFrequently: true, alpha: false })
    capture = source(room, [base, best], signal)
    let pixels
    for (let i = 0; i < fps * 10; i++) {
      signal.throwIfAborted()
      if (i <= 8 * fps) {
        await frame(ctx, capture, room, base, best, i / fps)
        pixels = ctx.getImageData(0, 0, width, height).data
      }
      encoder.addFrameRgba(pixels)
      progress((i + 1) / (fps * 10))
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    encoder.finalize()
    const bytes = encoder.FS.readFile(encoder.outputFilename)
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
    const download = document.createElement('a')
    download.href = url
    download.download = 'in-the-way-' + room.key + '.mp4'
    download.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } finally {
    encoder.delete()
    capture?.close()
  }
}
