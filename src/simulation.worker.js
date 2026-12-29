import { simulate } from './model.js'
function send(run) {
  postMessage({ run }, [run.frames.buffer, run.times.buffer])
}
onmessage = ({ data: { room, layout, module } }) => {
  try {
    send(simulate(new WebAssembly.Instance(module).exports, room, layout, send))
  } catch (e) {
    postMessage({ error: e.message })
  }
}
