import { simulate } from './model.js'
onmessage = ({ data: { room, layout, module } }) => {
  try {
    const run = simulate(new WebAssembly.Instance(module).exports, room, layout)
    postMessage({ run }, [run.frames.buffer, run.times.buffer])
  } catch (e) {
    postMessage({ error: e.message })
  }
}
