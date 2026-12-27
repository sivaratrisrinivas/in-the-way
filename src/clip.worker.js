import { Stage } from './scene.js'

let stage, runs
onmessage = ({ data }) => {
  if (data.room) {
    const { width, height, room } = data
    runs = data.runs
    stage = new Stage(new OffscreenCanvas(width, height))
    stage.renderer.setSize(width, height, false)
    stage.roomChanged(room, false)
    stage.configure(width, height, true, 0, 103, 117)
    return
  }
  stage.draw(runs, data.t, data.t)
  const bitmap = stage.canvas.transferToImageBitmap()
  postMessage(bitmap, [bitmap])
}
