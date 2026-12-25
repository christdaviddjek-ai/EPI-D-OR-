import { store, seg, T } from './store'

// Le crépitement du four et de la croûte, entièrement synthétisé : aucun fichier audio.
let ctx, master, fire, timer

function start() {
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  fire = ctx.createGain()
  fire.gain.value = 0
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420
  src.connect(lp).connect(fire).connect(master)
  src.start()
}

function pop(loud) {
  const t = ctx.currentTime
  const len = 0.004 + Math.random() * 0.018
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3
  const s = ctx.createBufferSource()
  s.buffer = b
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 1400 + Math.random() * 4200
  const g = ctx.createGain()
  g.gain.value = loud * (0.2 + Math.random() * 0.8)
  s.connect(f).connect(g).connect(master)
  s.start(t)
}

function tick() {
  const p = store.p
  const hot = seg(p, ...T.ovenIn) * (1 - seg(p, ...T.ovenOut))
  const crust = seg(p, T.bake[0] + 0.06, T.bake[1])
  fire.gain.setTargetAtTime(hot * 0.5, ctx.currentTime, 0.2)
  if (Math.random() < hot * 0.35 + crust * 0.4) pop(0.35 + crust * 0.35)
  timer = setTimeout(tick, 40 + Math.random() * 90)
}

export function setSound(on) {
  if (on && !ctx) start()
  if (!ctx) return
  clearTimeout(timer)
  if (on) {
    ctx.resume()
    tick()
  }
  master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.15)
}
