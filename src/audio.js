// Filtered noise and short resonances, started only by a user gesture.
let ctx, volume, crowd, filter
export function sound(on) {
  if (!ctx && on) {
    ctx = new AudioContext()
    volume = ctx.createGain()
    volume.connect(ctx.destination)
    crowd = ctx.createGain()
    crowd.gain.value = 0
    crowd.connect(volume)
    const source = ctx.createBufferSource()
    source.buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const noise = source.buffer.getChannelData(0)
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1
    filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.3
    source.loop = true
    source.connect(filter).connect(crowd)
    source.start()
  }
  if (!ctx) return
  if (on) ctx.resume()
  volume.gain.setTargetAtTime(on ? 0.48 : 0, ctx.currentTime, 0.025)
}
export function murmur(level) {
  if (!ctx) return
  filter.frequency.setTargetAtTime(260 + level * 840, ctx.currentTime, 0.16)
  crowd.gain.setTargetAtTime(level * 0.35, ctx.currentTime, 0.2)
}
export function hit(frequency, duration) {
  if (!ctx) return
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.17, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(volume)
  osc.start()
  osc.stop(now + duration)
}
