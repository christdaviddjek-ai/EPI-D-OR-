import * as THREE from 'three'

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Un épi de blé : quatre rangs d'épillets, leurs barbes, et la tige. */
export function buildEar(count) {
  const rand = rng(7)
  const pos = new Float32Array(count * 3)
  const dir = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const kind = new Float32Array(count)

  const spine = (y) => 0.05 * (y + 0.6) ** 2 * Math.sign(y + 0.6)
  const spikes = []
  const LEVELS = 17
  for (let l = 0; l < LEVELS; l++) {
    const k = l / (LEVELS - 1)
    const y = -0.75 + k * 2.75
    const fat = Math.pow(Math.sin(Math.PI * (0.16 + k * 0.74)), 0.7)
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + (l % 2) * (Math.PI / 4)
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
      const axis = out.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 1, 0)).normalize()
      spikes.push({
        axis,
        out,
        fat,
        c: out.clone().multiplyScalar(0.2 * fat).add(new THREE.Vector3(spine(y), y, 0)),
      })
    }
  }

  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  const d = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const r = rand()
    const s = spikes[Math.floor(rand() * spikes.length)]
    if (r < 0.76) {
      const z = rand() * 2 - 1
      const a = rand() * Math.PI * 2
      const w = Math.sqrt(1 - z * z)
      n.set(w * Math.cos(a), z, w * Math.sin(a))
      q.setFromUnitVectors(up, s.axis)
      v.set(n.x * 0.125 * s.fat, n.y * 0.29, n.z * 0.125 * s.fat).applyQuaternion(q).add(s.c)
      n.applyQuaternion(q)
      d.copy(s.axis)
      kind[i] = 0
    } else if (r < 0.93) {
      const t = rand()
      d.copy(s.axis).addScaledVector(s.out, 0.1 + t * 0.25).normalize()
      v.copy(s.c).addScaledVector(s.axis, 0.25).addScaledVector(d, t * 1.25)
      n.copy(s.out)
      kind[i] = 0.5 + t * 0.5
    } else {
      const y = -4.6 + rand() * 4
      const a = rand() * Math.PI * 2
      n.set(Math.cos(a), 0, Math.sin(a))
      v.set(spine(y) * 0.35 + n.x * 0.045, y, n.z * 0.045)
      d.set(0, 1, 0)
      kind[i] = 0.4
    }
    v.toArray(pos, i * 3)
    d.toArray(dir, i * 3)
    n.toArray(nor, i * 3)
  }
  return { pos, dir, nor, kind }
}

/** Échantillonne le nom de la maison dans un canvas 2D et le rend en points 3D. */
export function buildLogo(count, width, stacked) {
  const rand = rng(21)
  const W = 1400
  const H = stacked ? 1200 : 420
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  const lines = stacked ? ["L'ÉPI", "D'OR"] : ["L'ÉPI D'OR"]
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  const font = (s) => `800 ${s}px "Bricolage Grotesque Variable", sans-serif`
  g.font = font(200)
  const widest = Math.max(...lines.map((l) => g.measureText(l).width))
  const size = (200 * W * 0.98) / widest
  const fit = Math.min(size, stacked ? 580 : 330)
  g.font = font(fit)
  lines.forEach((l, i) => g.fillText(l, W / 2, stacked ? 510 + i * fit * 0.98 : 350))
  const data = g.getImageData(0, 0, W, H).data
  const hits = []
  let minY = H, maxY = 0
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2)
      if (data[(y * W + x) * 4 + 3] > 128) {
        hits.push(x, y)
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
  const out = new Float32Array(count * 3)
  const k = width / W
  const cy = (minY + maxY) / 2
  for (let i = 0; i < count; i++) {
    const h = Math.floor(rand() * (hits.length / 2)) * 2
    out[i * 3] = (hits[h] + rand() * 2 - W / 2) * k
    out[i * 3 + 1] = -(hits[h + 1] + rand() * 2 - cy) * k
    out[i * 3 + 2] = (rand() - 0.5) * 0.28
  }
  return out
}

export function buildRandom(count) {
  const rand = rng(99)
  const out = new Float32Array(count * 4)
  for (let i = 0; i < out.length; i++) out[i] = rand()
  return out
}
