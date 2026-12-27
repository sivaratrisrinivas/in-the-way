import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function texture(w, h, draw) {
  const canvas =
    typeof document === 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 1
  return map
}
function grain(ctx, w, h, strength) {
  const pixels = ctx.getImageData(0, 0, w, h)
  let seed = 407
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const s = (seed / 4294967296 - 0.5) * strength
    for (let j = 0; j < 3; j++) pixels.data[i + j] += s
  }
  ctx.putImageData(pixels, 0, 0)
}
function floorMap(room, blueprint) {
  return texture(1536, 1536, (ctx, w, h) => {
    const s = w / room.width
    ctx.fillStyle = blueprint ? '#173957' : '#41474b'
    ctx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.translate(w / 2, h)
    ctx.scale(s, s)
    for (let i = -room.width / 2; i <= room.width / 2; i += 0.5) {
      ctx.strokeStyle =
        i % 1 === 0 ? (blueprint ? '#a8dfff77' : '#bfcfda33') : blueprint ? '#a8dfff33' : '#bfcfda0e'
      ctx.lineWidth = 0.012
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, -10)
      ctx.moveTo(-5, i - 5)
      ctx.lineTo(5, i - 5)
      ctx.stroke()
    }
    ctx.strokeStyle = '#ffffff55'
    ctx.lineWidth = 0.016
    for (let i = -4; i <= 4; i++)
      for (let j = -9; j < 0; j++) {
        ctx.beginPath()
        ctx.moveTo(i - 0.05, j)
        ctx.lineTo(i + 0.05, j)
        ctx.moveTo(i, j - 0.05)
        ctx.lineTo(i, j + 0.05)
        ctx.stroke()
      }
    ctx.strokeStyle = '#ffffff44'
    ctx.lineWidth = 0.028
    ctx.setLineDash([0.12, 0.09])
    ctx.beginPath()
    ctx.arc(0, 0, 1.5, Math.PI, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#ffffff55'
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      for (const j of [1, 3, 5, 7, 9]) {
        ctx.fillRect(4.63, -j, 0.32, 0.025)
      }
      ctx.strokeStyle = '#ffffff40'
      ctx.lineWidth = 0.045
      for (const j of [0, 1, 2]) {
        ctx.beginPath()
        ctx.moveTo(3.8, -1.5 - j * 0.18)
        ctx.lineTo(3.6, -1.38 - j * 0.18)
        ctx.lineTo(3.4, -1.5 - j * 0.18)
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.restore()
    if (!blueprint) {
      const wash = ctx.createRadialGradient(w * 0.5, h, 0, w * 0.5, h, s * 1.4)
      wash.addColorStop(0, '#35ffad88')
      wash.addColorStop(1, '#35ffad00')
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 4; i++) {
        ctx.translate(w, 0)
        ctx.rotate(Math.PI / 2)
        const g = ctx.createLinearGradient(0, 0, 0, s * 0.75)
        g.addColorStop(0, '#000000d0')
        g.addColorStop(0.2, '#00000064')
        g.addColorStop(1, '#00000000')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, s * 0.75)
        if (i % 2 === 0)
          for (let k = 1; k < 5; k++) {
            const p = ctx.createRadialGradient((w * k) / 5, 0, 0, (w * k) / 5, 0, s * 0.96)
            p.addColorStop(0, '#ffeac479')
            p.addColorStop(1, '#ffeac400')
            ctx.fillStyle = p
            ctx.fillRect(0, 0, w, s)
          }
      }
      grain(ctx, w, h, 14)
    }
  })
}
function concrete() {
  return texture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d6cfc2'
    ctx.fillRect(0, 0, w, h)
    let n = 53
    function random() {
      n = (n * 16807) % 2147483647
      return n / 2147483647
    }
    for (let j = 0; j < 16000; j++) {
      ctx.fillStyle = 'rgba(60,53,48,' + random() * 0.075 + ')'
      ctx.fillRect(random() * w, random() * h, random() * 4, random() ** 3 * 24)
    }
    grain(ctx, w, h, 36)
  })
}
function basic(color, map = null) {
  return new T.MeshBasicMaterial({ color, map, transparent: !!map })
}
function lambert(color, map = null) {
  return new T.MeshLambertMaterial({ color, map })
}
function shape(parent, geo, mat, x, y, z) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
function box(parent, mat, x, y, z, w, h, d, r = 0) {
  return shape(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    mat,
    x,
    y,
    z,
  )
}
function label(parent, text, x, y, z, w, h, color, bg, flat = false) {
  const tex = texture(512, 160, (ctx, W, H) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = color
    ctx.font = '900 147px Arial,sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, W * 0.5, H * 0.56, W * 0.94)
  })
  const plane = shape(parent, new T.PlaneGeometry(w, h), basic(0xffffff, tex), x, y, z)
  if (flat) plane.rotation.x = -Math.PI / 2
  return plane
}
export function radial(color) {
  return texture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, color + 'ff')
    g.addColorStop(0.4, color + '80')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
}
function shadow(group, x, z, w, d, opacity = 0.86) {
  const mat = basic(0xffffff, radial('#000000'))
  mat.depthWrite = false
  mat.opacity = opacity
  const plane = shape(group, new T.PlaneGeometry(w, d), mat, x, 0.004, z)
  plane.rotation.x = -Math.PI / 2
}
// The room never moves. Batch the concrete panels, form ties, trim and
// lights by material so a second viewport costs only a few extra draws.
function batch(room) {
  const batches = new Map()
  room.updateMatrixWorld(true)
  room.traverse((obj) => {
    if (!obj.isMesh || obj.material.transparent) return
    if (!batches.has(obj.material)) batches.set(obj.material, [])
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry
    batches.get(obj.material).push(geo.applyMatrix4(obj.matrixWorld))
  })
  for (const child of [...room.children]) {
    const remove = []
    child.traverse((obj) => {
      if (obj.isMesh && !obj.material.transparent) remove.push(obj)
    })
    remove.forEach((o) => {
      o.geometry.dispose()
      o.removeFromParent()
    })
  }
  for (const [material, parts] of batches) {
    room.add(new T.Mesh(mergeGeometries(parts), material))
  }
}
export function architecture(scene, room, blueprint) {
  const group = new T.Group()
  scene.add(group)
  const stone = lambert(0xffffff, concrete())
  const edge = lambert(0x373b3c),
    dark = lambert(0x1b2023)
  const ivory = basic(0xfff4db),
    green = basic(0x43ffb1)
  const orange = basic(0xff6a2b)
  const half = room.door / 2,
    wall = blueprint ? basic(0xc4e6f4) : stone
  const line = blueprint ? basic(0x71bada) : edge
  const ground = texture(256, 256, (ctx) => {
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 15
    ctx.fillRect(30, 30, 196, 196)
    ctx.shadowBlur = 7
    ctx.fillRect(36, 36, 184, 184)
  })
  const contact = basic(0xffffff, ground)
  contact.depthWrite = false
  contact.opacity = 0.72
  shape(group, new T.PlaneGeometry(13.3, 13.3), contact, 0, -0.36, 0.04).rotation.x = -Math.PI / 2
  box(group, dark, 0, -0.16, 0, 10.54, 0.3, 10.54, 0.065)
  const floor = shape(
    group,
    new T.PlaneGeometry(10, 10),
    basic(0xffffff, floorMap(room, blueprint)),
    0,
    0,
    0,
  )
  floor.rotation.x = -Math.PI / 2
  // Recessed concrete panels, tied through the forms at four points.
  for (let side = -1; side <= 1; side++) {
    const panels = new T.Group()
    group.add(panels)
    panels.rotation.y = (side * Math.PI) / 2
    const height = side ? 1.04 : 1.35
    box(panels, line, 0, height * 0.48, -5.14, 10.18, height * 0.96, 0.21)
    for (let i = -2; i <= 2; i++) {
      const x = i * 2.04
      box(panels, wall, x, height * 0.5, -5.135, 2.032, height, 0.27, 0.018)
      if (blueprint) continue
      for (const y of [0.24, height - 0.22])
        for (const offset of [-0.79, 0.79]) {
          shape(panels, new T.CircleGeometry(0.028, 9), edge, x + offset, y, -4.998)
        }
      if (!side && i === 0) {
        label(panels, room.id, 0, 0.77, -4.99, 1.27, 0.84, '#464747', 'transparent')
      }
      if (side && i !== 2) {
        const sign = box(panels, dark, x + 1, 0.79, -4.98, 0.12, 0.47, 0.08)
        box(panels, ivory, sign.position.x, 0.8, -4.932, 0.058, 0.38, 0.02)
      }
    }
    box(panels, line, 0, 0.07, -4.988, 10, 0.14, 0.04)
    if (!side && !blueprint)
      for (const dir of [-1, 1]) {
        box(panels, dark, dir * 3.08, 1.02, -4.962, 1.44, 0.145, 0.08)
        box(panels, ivory, dir * 3.08, 1.022, -4.913, 1.28, 0.07, 0.03)
      }
  }
  for (const side of [-1, 1]) {
    const span = 5.26 - half
    const x = side * (half + span / 2)
    const height = 0.44
    box(group, wall, side * 5.13, 0.52, 5.035, 0.27, 1.04, 0.16, 0.018)
    box(group, wall, side * 5.13, 0.675, -5.13, 0.27, 1.35, 0.27, 0.018)
    box(group, line, x, 0.21, 5.135, span, 0.42, 0.24)
    for (let i = 0; i < 3; i++) {
      box(
        group,
        wall,
        x + (span / 3) * (i - 1),
        height / 2,
        5.135,
        span / 3 - 0.012,
        height,
        0.27,
        0.015,
      )
    }
    box(group, dark, side * (half + 0.09), 0.28, 5.13, 0.18, 0.57, 0.32, 0.015)
    box(group, green, side * (half + 0.065), 0.57, 5.13, 0.12, 0.02, 0.31)
    box(group, green, side * (half + 0.065), 0.3, 5.295, 0.105, 0.52, 0.012)
    for (let i = 0; i < 5; i++) {
      const band = box(group, orange, side * (half + 0.42 + i * 0.125), 0.21, 5.276, 0.066, 0.29, 0.008)
      band.rotation.z = -0.38
    }
  }
  box(group, dark, 0, -0.115, 5.68, room.door + 0.02, 0.21, 1.4, 0.03)
  box(group, green, 0, 0.001, 5.32, room.door, 0.01, 0.038)
  label(group, 'EXIT', 0, 0.012, 5.77, 1.02, 0.41, '#99ffd2', '#125642', true)
  for (const dir of [-1, 1]) {
    const chevron = box(group, green, dir * 0.12, 0.01, 6.15, 0.29, 0.01, 0.05)
    chevron.rotation.y = dir * 0.47
  }
  batch(group)
  const solids = new T.Group()
  group.add(solids)
  function obstacle([x, y, x2, y2, r], fixed = false) {
    const obj = new T.Group()
    obj.position.set((x + x2) / 2, 0, 5 - (y + y2) / 2)
    obj.rotation.y = Math.atan2(y2 - y, x2 - x)
    const span = Math.hypot(x2 - x, y2 - y)
    const h = span ? 0.77 : 1.24
    const trim = fixed ? edge : orange
    shadow(obj, 0.04, 0.04, span * 1.6 + r * 3.7, r * 3.8)
    if (span) {
      box(obj, wall, 0, h / 2, 0, span + 2 * r, h, r * 2, 0.045)
      box(obj, trim, 0, h, 0, span + 2 * r - 0.08, 0.022, r * 1.42)
    } else {
      for (const [radius, height, at, mat] of [
        [r, h, h / 2, wall],
        [r + 0.004, 0.102, h - 0.16, trim],
        [r + 0.01, 0.065, 0.04, edge],
      ]) {
        shape(obj, new T.CylinderGeometry(radius, radius, height, 48), mat, 0, at, 0)
      }
      const ring = shape(obj, new T.RingGeometry(r * 0.74, r * 0.79, 48), trim, 0, h + 0.004, 0)
      ring.rotation.x = -Math.PI / 2
      for (let i = -1; i <= 1; i++) {
        const bar = box(obj, trim, 0.124 * i, h + 0.006, 0, 0.075, 0.01, 0.31)
        bar.rotation.y = -0.31
      }
    }
    solids.add(obj)
    return obj
  }
  room.fixed.forEach((o) => obstacle(o, true))
  return { group, obstacle, materials: [wall, orange, edge] }
}
export function dispose(group, keep = []) {
  group.traverse((o) => {
    if (!o.geometry) return
    o.geometry.dispose()
    if (!keep.includes(o.material)) {
      o.material.map?.dispose()
      o.material.dispose()
    }
  })
  group.removeFromParent()
}
