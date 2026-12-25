import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { lowPower, reduced } from './store'

const TONES = ['#b3c212', '#97a60c', '#7a8807']
/** Un épi dessiné une fois par teinte, puis recopié : des paires de grains et leurs barbes. */
const ear = (tone) => {
  const c = document.createElement('canvas')
  c.width = 80
  c.height = 224
  const g = c.getContext('2d')
  g.scale(2, 2)
  g.translate(20, 98)
  g.strokeStyle = g.fillStyle = tone
  g.beginPath()
  for (let j = 0; j < 7; j++) {
    const r = 1 - j * 0.07
    for (const m of [-1, 1]) {
      g.moveTo(m * 4.6 * r, -j * 8.5)
      g.ellipse(m * 4.6 * r, -j * 8.5, 3.7 * r, 8 * r, m * 0.42, 0, 6.2832)
    }
  }
  g.moveTo(0, -61)
  g.ellipse(0, -61, 2.8, 7, 0, 0, 6.2832)
  g.fill()
  g.lineWidth = 1.1
  g.beginPath()
  for (let j = 1; j < 7; j++) for (const m of [-1, 1]) {
    g.moveTo(m * 5, -j * 8.5 - 5)
    g.lineTo(m * (13 - j * 0.6), -j * 8.5 - 33)
  }
  g.stroke()
  return c
}
const rand = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

/** Champ de blé qui pousse derrière le nom, ondule au vent et s'écarte sous la main. */
export default function WheatField() {
  const ref = useRef()

  useEffect(() => {
    const cv = ref.current
    const g = cv.getContext('2d')
    const ears = TONES.map(ear)
    let W = 0, H = 0, u = 1, stalks = [], seen = false, grow = reduced ? 1 : 0
    const hand = { x: -1e4, y: -1e4, v: 0 }

    const size = () => {
      const d = Math.min(devicePixelRatio, lowPower ? 1.5 : 2)
      W = cv.clientWidth
      H = cv.clientHeight
      cv.width = W * d
      cv.height = H * d
      g.setTransform(d, 0, 0, d, 0, 0)
      u = Math.min(1, W / 1100) * 0.45 + 0.55
      const top = H - 100 * u // la place de l'épi, pour ne jamais le couper
      const n = Math.min(lowPower ? 46 : 96, Math.round(W / 13))
      stalks = Array.from({ length: n }, (_, i) => {
        const row = i % 3
        return { row, x: ((i + rand(i, 1)) / n) * (W + 40) - 20, h: top * (0.74 + rand(i, 2) * 0.26), late: rand(i, 3) * 0.45, lean: (rand(i, 4) - 0.5) * 0.16, bend: 0, vel: 0 }
      }).sort((a, b) => a.row - b.row)
      if (reduced) draw(0)
    }

    const stalk = (s, t) => {
      const k = Math.max(0, Math.min(1, (grow - s.late) / 0.55))
      const up = 1 - (1 - k) ** 3
      if (!up) return
      const h = s.h * up
      const wind = reduced ? 0 : Math.sin(t * 1.15 - s.x * 0.0065) * 0.1 + Math.sin(t * 2.7 + s.x * 0.021) * 0.025
      const a = s.lean + wind + s.bend
      const tx = s.x + Math.sin(a) * h
      const ty = H - Math.cos(a) * h
      const cx = s.x
      const cy = H - h * 0.55
      g.strokeStyle = g.fillStyle = TONES[s.row]
      g.lineWidth = 2.4 * u
      g.beginPath()
      g.moveTo(s.x, H)
      g.quadraticCurveTo(cx, cy, tx, ty)
      g.stroke()
      // L'épi : des paires de grains, puis les barbes
      g.save()
      g.translate(tx, ty)
      g.rotate(Math.atan2(tx - cx, cy - ty) + a * 0.5)
      g.scale(u * up, u * up)
      g.drawImage(ears[s.row], -20, -98, 40, 112)
      g.restore()
    }

    const draw = (t) => {
      g.clearRect(0, 0, W, H)
      for (const s of stalks) stalk(s, t)
    }

    const tick = (t, ms) => {
      if (!seen) return
      const dt = Math.min(ms, 40) / 1000
      grow = Math.min(1, grow + dt / 1.9)
      for (const s of stalks) {
        const dx = s.x - hand.x
        const near = Math.max(0, 1 - Math.abs(dx) / 150) * (hand.y > -40 ? 1 : 0)
        const aim = near * near * Math.sign(dx || 1) * 0.42 + near * hand.v * 0.012
        s.vel += ((aim - s.bend) * 70 - s.vel * 7) * dt
        s.bend += s.vel * dt
      }
      hand.v *= 0.9
      draw(t)
    }
    const move = (e) => {
      const r = cv.getBoundingClientRect()
      const x = e.clientX - r.left
      hand.v = Math.max(-25, Math.min(25, hand.x < -1e3 ? 0 : x - hand.x))
      hand.x = x
      hand.y = e.clientY - r.top
    }
    const leave = () => { hand.x = hand.y = -1e4 }
    const lift = (e) => { if (e.pointerType === 'touch') leave() }

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (!seen && !reduced) grow = 0
    })
    const ro = new ResizeObserver(size)
    ro.observe(cv)
    io.observe(cv)
    if (!reduced) {
      gsap.ticker.add(tick)
      window.addEventListener('pointermove', move, { passive: true })
      window.addEventListener('pointerup', lift, { passive: true })
      window.addEventListener('pointercancel', lift, { passive: true })
      document.documentElement.addEventListener('pointerleave', leave)
    }
    return () => {
      ro.disconnect()
      io.disconnect()
      gsap.ticker.remove(tick)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', lift)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" />
}
