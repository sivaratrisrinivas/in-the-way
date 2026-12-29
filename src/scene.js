import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { architecture, dispose, radial } from './architecture.js'
import { framesPerSecond as fps, geometry } from './model.js'

const cold = new T.Color('#44dfe9'),
  amber = new T.Color('#ffaf25'),
  red = new T.Color('#ff183d')
const mix = (a, b, f) => a + (b - a) * f
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi))
const point = new T.Vector3(),
  up = new T.Vector3(0, 1, 0),
  floor = new T.Plane(up, 0)
const matrix = new T.Matrix4(),
  dummy = new T.Object3D(),
  color = new T.Color()
const path = new T.Raycaster()
function peopleGeometry() {
  function part(g, x, y, z, w, h, d, shade) {
    g.scale(w, h, d)
    g.translate(x, y, z)
    const coords = g.attributes.position
    const colors = []
    for (let i = 0; i < coords.count; i++) {
      const value = shade * (0.63 + 0.37 * clamp((coords.getY(i) - y) / h + 0.6))
      colors.push(value, value, value)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    return g
  }
  return mergeGeometries([
    part(new T.CapsuleGeometry(1, 0.93, 2, 9), 0, 0.284, 0, 0.169, 0.154, 0.136, 0.82),
    part(new T.SphereGeometry(1, 10, 7), 0, 0.632, 0.012, 0.142, 0.15, 0.142, 1),
    ...[-1, 1].map((d) =>
      part(new T.CapsuleGeometry(1, 1, 1, 6), d * 0.073, 0.098, 0, 0.059, 0.065, 0.077, 0.42),
    ),
  ])
}
function crowd(scene) {
  const bodies = new T.InstancedMesh(
    peopleGeometry(),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x66686a }),
    200,
  )
  const shade = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: radial('#000000'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
    200,
  )
  const heat = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: radial('#ffffff'),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    200,
  )
  const meshes = [bodies, shade, heat]
  for (const mesh of meshes) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  shade.renderOrder = 1
  heat.renderOrder = 2
  return function update(run, t, now, top) {
    const { frames, n, times } = run
    const frame = Math.floor(t * fps),
      f = t * fps - frame,
      stride = n * 3
    const end = frames.length - stride
    const first = Math.min(frame * stride, end)
    let active = 0,
      hot = 0,
      total = 0
    for (let j = 0; j < n; j++) {
      if (t > times[j] + 0.34) continue
      const i = first + 3 * j,
        k = first === end ? i : i + stride
      let x = mix(frames[i], frames[k], f),
        y = mix(frames[i + 1], frames[k + 1], f)
      let load = mix(frames[i + 2], frames[k + 2], f)
      if (t >= times[j]) {
        y = -(t - times[j]) * 4
        load = 0
      }
      const dx = frames[k] - frames[i],
        dy = frames[k + 1] - frames[i + 1]
      const velocity = Math.hypot(dx, dy) * fps
      const gait = Math.sin(now * 13 + j * 312)
      const scale = (0.94 + 0.09 * Math.sin(j * 525)) * clamp((times[j] + 0.34 - t) * 10)
      const step = clamp(velocity * 0.65)
      dummy.position.set(x, step * 0.018 * Math.abs(gait), 5 - y)
      dummy.rotation.set(
        0.14 * step + 0.025 * Math.sin(j + now * 2),
        velocity > 0.24 ? Math.atan2(dx, -dy) : Math.atan2(-x, y),
        0.036 * gait * step,
        'YXZ',
      )
      dummy.scale.set(scale, scale * (1 + Math.sin(j * 51 + now * 2.7) * 0.018), scale)
      dummy.updateMatrix()
      bodies.setMatrixAt(active, dummy.matrix)
      color.copy(cold)
      if (load > 5600) color.lerp(amber, clamp((load - 5600) / 4800))
      const stress = clamp((load - 12500) / 10500)
      const pulse = 0.5 + 0.5 * Math.sin(now * 6)
      if (stress > 0) color.lerp(red, stress).multiplyScalar(1 + (pulse - 0.5) * 0.48 * stress)
      total += stress
      bodies.setColorAt(active, color)
      matrix.makeScale(0.86 * scale, 1, 0.75 * scale).setPosition(x + 0.047, 0.012, 5 - y + 0.025)
      shade.setMatrixAt(active++, matrix)
      if (stress > 0.1) {
        matrix.makeScale(1.12, 1, 1.12).setPosition(x, 0.014, 5 - y)
        heat.setMatrixAt(hot, matrix)
        heat.setColorAt(hot++, color.copy(red).multiplyScalar(stress * (0.5 + pulse)))
      }
    }
    bodies.count = shade.count = active
    heat.count = hot
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    return total / n
  }
}
function marker(scene) {
  const group = new T.Group()
  const mat = new T.MeshBasicMaterial({ color: 0xff7237, transparent: true, depthWrite: false })
  const circle = new T.Group(),
    bar = new T.Group()
  group.add(circle, bar)
  for (const side of [1, -1]) {
    for (let i = -5; i <= 5; i++) {
      const dash = new T.Mesh(new T.BoxGeometry(0.112, 0.012, 0.037), mat)
      dash.position.set(i * 0.167, 0, side * 0.213)
      bar.add(dash)
    }
    const end = new T.Mesh(new T.BoxGeometry(0.036, 0.012, 0.34), mat)
    end.position.x = side * 0.957
    bar.add(end)
  }
  for (let i = 0; i < 18; i++) {
    const mesh = new T.Mesh(new T.RingGeometry(0.59, 0.63, 6, 1, (i * Math.PI) / 9, 0.22), mat)
    mesh.rotation.x = -Math.PI / 2
    circle.add(mesh)
  }
  const plus = new T.Group()
  for (let i = 0; i < 2; i++) {
    const mesh = new T.Mesh(new T.BoxGeometry(0.37, 0.01, 0.053), mat)
    mesh.rotation.y = (i * Math.PI) / 2
    plus.add(mesh)
  }
  group.add(plus)
  group.traverse((obj) => (obj.renderOrder = 5))
  scene.add(group)
  return { group, mat, plus, circle, bar }
}
function cameraFor(w, h, top) {
  const aspect = w / h
  const cam = top
    ? new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    : new T.PerspectiveCamera(40, aspect, 0.1, 100)
  cam.position.set(0, top ? 20 : 16, top ? 0.001 : 13)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  const bounds = new T.Box3()
  for (const [x, y, z] of [
    [5.29, 1.37, -5.28],
    [5.29, -0.32, 5.28],
    [5.29, 1, 5.28],
    [0, -0.25, 6.42],
  ]) {
    bounds.expandByPoint(point.set(x, y, z).project(cam))
  }
  const scale = 0.946 / Math.max(bounds.max.x / (top ? aspect : 1), (bounds.max.y - bounds.min.y) / 2)
  if (top) {
    cam.left = -aspect
    cam.right = aspect
  }
  cam.zoom = scale
  cam.updateProjectionMatrix()
  const offset = (bounds.max.y + bounds.min.y) * 0.5 * scale
  cam.projectionMatrix.elements[top ? 13 : 9] += (top ? -1 : 1) * offset
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  return cam
}
export class Stage {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer.autoClear = false
    this.scene = new T.Scene()
    const key = new T.DirectionalLight(0xffefdb, 2.05)
    key.position.set(-5, 9, 3)
    const rim = new T.DirectionalLight(0xd9f6ff, 1.76)
    rim.position.set(2, 4, -6)
    this.scene.add(key, rim, new T.HemisphereLight(0xe5f1ff, 0xb2a491, 1.63))
    this.crowd = crowd(this.scene)
    this.marker = marker(this.scene)
    this.items = []
  }
  roomChanged(room, top) {
    if (this.building) dispose(this.building.group)
    this.items = []
    this.room = room
    this.top = top
    this.building = architecture(this.scene, room, top)
  }
  resize(split) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, 1800 / w))
    this.renderer.setSize(w, h, false)
    const small = window.matchMedia('(max-width:900px),(max-aspect-ratio:11/10)').matches
    const landscape = window.matchMedia('(max-height:620px) and (orientation:landscape)').matches
    const narrow = small && !landscape
    const gutter = split ? 0 : narrow ? 0 : Math.max(0, Math.min(w * 0.185, (w - 500) / 2))
    const top = split ? (landscape ? 42 : 78) : narrow ? 122 : 10
    const bottom = split ? 36 : narrow ? 78 : 16
    this.configure(w, h, split, gutter, top, bottom)
  }
  configure(w, h, split, gutter, top, bottom) {
    this.stacked = split && w < h
    const width = this.stacked ? w : split ? w / 2 : w - 2 * gutter
    if (this.stacked) {
      top = 37
      bottom = 18
    }
    const height = Math.max(1, (this.stacked ? h / 2 : h) - top - bottom)
    this.stepY = this.stacked ? h / 2 : 0
    this.viewport = { width, height, gutter, bottom, top }
    this.camera = cameraFor(width, height, this.top)
    this.renderer.setViewport(0, 0, w, h)
  }
  floor(x, y) {
    const v = this.viewport
    path.setFromCamera(
      { x: ((x - v.gutter) / v.width) * 2 - 1, y: 1 - ((y - v.top) / v.height) * 2 },
      this.camera,
    )
    path.ray.intersectPlane(floor, point)
    return { x: point.x, y: 5 - point.z }
  }
  screen(x, y, h = 0) {
    const v = this.viewport
    point.set(x, h, 5 - y).project(this.camera)
    return [v.gutter + (v.width * (1 + point.x)) / 2, v.top + (v.height * (1 - point.y)) / 2]
  }
  draw(runs, time, now, edit = null) {
    const { width, height, gutter, bottom } = this.viewport
    const renderer = this.renderer
    renderer.clear()
    const layout = runs.at(-1).layout
    while (this.items.length > layout.length) dispose(this.items.pop().group, this.building.materials)
    layout.forEach((item, i) => {
      const key = item.angle ?? 'p'
      if (this.items[i]?.key !== key) {
        if (this.items[i]) dispose(this.items[i].group, this.building.materials)
        this.items[i] = { key, group: this.building.obstacle(geometry(item)) }
      }
      const obj = this.items[i].group
      obj.position.set(item.x, 0, 5 - item.y)
      const fall = edit?.drop === i ? clamp(1 - (now - edit.stamp) / 0.19) : 0
      obj.position.y = fall * fall * 1.6
    })
    const { group, mat, plus, circle, bar } = this.marker
    group.visible = !!edit && (edit.selected >= 0 || layout.length === 0 || !!edit.hover)
    if (group.visible) {
      const item = edit.hover ?? layout[edit.selected] ?? this.room.hint ?? { x: 0, y: 1.5 }
      plus.visible = !layout[edit.selected] || !!edit.hover
      circle.visible = edit.tool === 'pillar'
      bar.visible = !circle.visible
      bar.rotation.y = ((item.angle ?? edit.angle) * Math.PI) / 180
      mat.color.setHex(edit.invalid && (edit.hover || edit.selected >= 0) ? 0xff2944 : 0xff7237)
      mat.opacity = 0.86 + 0.14 * Math.sin(now * 4)
      group.position.set(item.x, 0.025, 5 - item.y)
    }
    let stress
    for (let i = 0; i < runs.length; i++) {
      for (const obj of this.items) obj.group.visible = i === runs.length - 1
      const r = runs[i]
      stress = this.crowd(
        r,
        time >= r.duration && !r.pending && !r.failed ? time + 0.35 : time,
        now,
        this.top,
      )
      renderer.setViewport(
        gutter + (this.stacked ? 0 : i * width),
        bottom + (1 - i) * this.stepY,
        width,
        height,
      )
      renderer.render(this.scene, this.camera)
    }
    return stress
  }
}
