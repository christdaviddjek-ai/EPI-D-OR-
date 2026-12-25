import * as THREE from 'three'
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js'

const perlin = new ImprovedNoise()
export const noise = (x, y, z) => perlin.noise(x + 31.4, y + 17.3, z + 9.2)
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const hash = (i) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

const C = (h) => new THREE.Color(h)
const TAU = Math.PI * 2

/** Surface paramétrée : fn(u, v, position, couleur). wrap = la surface se referme en v. */
export function surface(nu, nv, fn, wrap = true) {
  const n = (nu + 1) * (nv + 1)
  const pos = new Float32Array(n * 3)
  const col = new Float32Array(n * 3)
  const uv = new Float32Array(n * 2)
  const p = new THREE.Vector3()
  const c = new THREE.Color()
  const idx = []
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const k = i * (nv + 1) + j
      c.setRGB(1, 1, 1)
      fn(i / nu, j / nv, p, c)
      p.toArray(pos, k * 3)
      c.toArray(col, k * 3)
      uv[k * 2] = i / nu
      uv[k * 2 + 1] = j / nv
      if (i < nu && j < nv) idx.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // Les normales doivent sortir de la forme, sinon elle se fait de l'ombre à elle-même
  g.computeBoundingBox()
  const mid = g.boundingBox.getCenter(new THREE.Vector3())
  const nn = new THREE.Vector3()
  let out = 0
  for (let k = 0; k < n; k++) out += p.fromArray(pos, k * 3).sub(mid).dot(nn.fromBufferAttribute(g.attributes.normal, k))
  if (out < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]]
    g.setIndex(idx)
    g.computeVertexNormals()
  }
  if (wrap) {
    // Raccorde les normales de part et d'autre de la couture
    const N = g.attributes.normal
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    for (let i = 0; i <= nu; i++) {
      const k = i * (nv + 1)
      a.fromBufferAttribute(N, k).add(b.fromBufferAttribute(N, k + nv)).normalize()
      N.setXYZ(k, a.x, a.y, a.z)
      N.setXYZ(k + nv, a.x, a.y, a.z)
    }
  }
  return g
}

export function baguette(seed = 0) {
  const gold = C('#c9782a'), dark = C('#7c3a12'), pale = C('#f0c98a'), flour = C('#f3e4c8')
  return surface(260, 72, (u, v, p, c) => {
    const x = (u * 2 - 1) * 2.05
    const a = v * TAU
    const top = Math.cos(a)
    const side = Math.sin(a)
    const env = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / 2.05, 3.4)))
    const k = x * 1.55 - side * 0.75 + 0.5
    const f = k - Math.floor(k) - 0.5
    const on = smooth(0.25, 0.75, top) * smooth(1.85, 1.5, Math.abs(x))
    const cut = Math.exp(-f * f * 34) * on
    const lip = Math.exp(-((f - 0.27) ** 2) * 130) * on
    const n = noise(x * 2 + seed, side * 2, top * 2)
    const n2 = noise(x * 9, side * 5 + seed, top * 5)
    const r = env * (0.37 + cut * 0.02 + lip * 0.07 - Math.exp(-((f + 0.2) ** 2) * 200) * on * 0.035 + n * 0.025 + n2 * 0.008)
    p.set(x, top * r * 0.88, side * r * 1.08)
    c.copy(gold).lerp(dark, clamp(0.35 + n * 0.8 + lip * 0.8 + n2 * 0.4 - top * 0.1))
    c.lerp(pale, clamp(cut * 0.95))
    c.lerp(flour, clamp(smooth(0.05, 0.4, n2 + n * 0.5) * 0.4 * smooth(0, 0.5, top) * (1 - lip)))
  })
}

export function croissant() {
  const gold = C('#dd8a26'), dark = C('#8d420f'), pale = C('#f8cf85')
  const A = 1.62
  return surface(420, 84, (u, v, p, c) => {
    const t = u * 2 - 1
    const a = t * A
    const th = v * TAU
    const T = 0.7 * Math.pow(Math.max(0, Math.cos((t * Math.PI) / 2)), 0.72)
    // chaque tour de pâte forme une marche
    const seg = Math.abs(t) * 4.6 + 0.5
    const f = seg - Math.floor(seg)
    const step = smooth(0, 0.09, f) * (1 - f * 0.62)
    const layers = Math.sin(f * 46) * 0.006 * smooth(0.02, 0.3, f)
    const n = noise(a * 3, Math.cos(th) * 2, Math.sin(th) * 2)
    const n2 = noise(a * 11, Math.cos(th) * 7, Math.sin(th) * 7)
    const r = T * (0.8 + step * 0.27 + n * 0.05) + (layers + n2 * 0.008) * smooth(0, 0.2, T)
    const rr = 1.22 + Math.cos(th) * r
    p.set(Math.sin(a) * rr, Math.cos(a) * rr - 0.65, Math.sin(th) * r * 0.86)
    c.copy(gold).lerp(dark, clamp(step * 0.75 - 0.18 + n * 0.7 + n2 * 0.3))
    c.lerp(pale, clamp((1 - smooth(0, 0.16, f)) * 0.75 + Math.sin(f * 46) * 0.12 * (1 - step)))
  })
}

/** Forme allongée aux bouts ronds : l'éclair, et son glaçage. */
export function finger(L, R, color, glaze = false) {
  const base = C(color)
  const dark = C(color).multiplyScalar(0.62)
  return surface(150, 56, (u, v, p, c) => {
    const x = -Math.cos(u * Math.PI) * L
    const env = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / L, 5)))
    if (glaze) {
      const w = 1.12 + Math.sin(x * 7) * 0.07 + noise(x * 2.5, 3, 1) * 0.25
      const e = v * 2 - 1
      const r = env * (R + 0.012 + 0.05 * Math.sqrt(1 - Math.pow(Math.abs(e), 6)))
      p.set(x * 0.975, Math.cos(e * w) * r, Math.sin(e * w) * r * 1.05)
    } else {
      const a = v * TAU
      const n = noise(x * 2.5, Math.cos(a) * 2, Math.sin(a) * 2)
      const r = env * (R + n * 0.03 + Math.cos(a * 9) * 0.012)
      p.set(x, Math.cos(a) * r * 0.92, Math.sin(a) * r * 1.05)
      c.copy(base).lerp(dark, clamp(0.4 + n))
    }
  }, !glaze)
}

/** Fraise, pointe en haut comme posée sur un gâteau. */
export function strawberry() {
  const red = C('#cf1020'), deep = C('#8e0613'), seed = C('#f2c24a'), white = C('#f3b9a0')
  return surface(56, 48, (u, v, p, c) => {
    const a = v * TAU
    const body = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.62) * (0.5 + 0.5 * smooth(1.05, 0.1, u))
    const row = u * 11
    const col = v * 12 + (Math.floor(row) % 2) * 0.5
    const d = Math.hypot((row - Math.floor(row) - 0.5) * 1.2, (col - Math.floor(col) - 0.5) * 1.5)
    const pit = smooth(0.42, 0.1, d) * smooth(0.02, 0.14, u) * smooth(0.98, 0.85, u)
    const r = body * 0.98 - pit * 0.035 * smooth(0, 0.3, body)
    p.set(Math.cos(a) * r, (u * 2 - 1) * 1.15, Math.sin(a) * r)
    c.copy(red).lerp(deep, clamp(noise(Math.cos(a), u * 4, Math.sin(a)) * 0.6 + 0.2)).lerp(white, smooth(0.16, 0, u) * 0.7)
    if (d < 0.2) c.lerp(seed, 0.85 * smooth(0.02, 0.1, u))
  })
}

export function macaron(color) {
  const shell = C(color)
  const foot = C(color).lerp(C('#ffffff'), 0.25)
  const cream = C('#fff3df')
  return surface(64, 64, (u, v, p, c) => {
    const a = v * TAU
    const half = Math.abs(u * 2 - 1) // 0 au milieu de la crème, 1 aux pôles
    const s = u < 0.5 ? -1 : 1
    let r, y
    if (half < 0.16) {
      r = 0.88
      y = half * 0.95
      c.copy(cream)
    } else if (half < 0.34) {
      r = 0.99 + noise(Math.cos(a) * 9, Math.sin(a) * 9, u * 20) * 0.07
      y = 0.15 + (half - 0.16) * 0.75
      c.copy(foot)
    } else {
      const k = ((half - 0.34) / 0.66) * (Math.PI / 2)
      r = Math.cos(k)
      y = 0.285 + Math.sin(k) * 0.32
      c.copy(shell)
    }
    p.set(Math.cos(a) * r, y * s, Math.sin(a) * r)
  })
}

export function scoop(color, seed) {
  const base = C(color)
  const light = C(color).lerp(C('#ffffff'), 0.4)
  return surface(90, 110, (u, v, p, c) => {
    const ph = u * Math.PI
    const a = v * TAU
    const x = Math.sin(ph) * Math.cos(a), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(a)
    const n = noise(x * 2.2 + seed, y * 2.2, z * 2.2)
    const streak = noise(x * 2.5, y * 13 + seed, z * 2.5)
    const n2 = noise(x * 12, y * 12, z * 12 + seed)
    const skirt = Math.exp(-((y + 0.52) ** 2) * 42) * (0.17 + noise(Math.cos(a) * 4, seed, Math.sin(a) * 4) * 0.22)
    const r = 0.68 * (1 + n * 0.05 + streak * 0.03 + n2 * 0.022 + skirt)
    p.set(x * r, Math.max(y, -0.66) * r, z * r)
    c.copy(base).lerp(light, clamp(streak * 0.9 + n2 * 0.6 + 0.12))
  })
}

export function cone() {
  const hi = C('#e0a04c'), lo = C('#9d5a1c')
  return surface(160, 180, (u, v, p, c) => {
    const a = v * TAU
    const g = Math.min(Math.abs(Math.sin(a * 6 + u * 17)), Math.abs(Math.sin(a * 6 - u * 17)))
    const ridge = 1 - smooth(0, 0.32, g)
    const r = 0.05 + (1 - u) * 0.6 + ridge * 0.022
    p.set(Math.cos(a) * r, -u * 1.95, Math.sin(a) * r)
    c.copy(lo).lerp(hi, 0.35 + ridge * 0.65)
  })
}

export function lathe(points, seg = 96) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg)
}

/** Fond de tartelette cannelé */
export function tartShell() {
  const hi = C('#d9984a'), lo = C('#a8642a')
  const pts = [[0, 0], [0.82, 0], [1.02, 0.42], [0.93, 0.42], [0.88, 0.32], [0, 0.32]]
  return surface(40, 200, (u, v, p, c) => {
    const a = v * TAU
    const flute = 1 + Math.cos(a * 26) * 0.022
    const k = u * (pts.length - 1)
    const i = Math.min(pts.length - 2, Math.floor(k))
    const r = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (k - i)
    const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k - i)
    p.set(Math.sin(a) * r * flute, y, Math.cos(a) * r * flute)
    c.copy(lo).lerp(hi, clamp(0.4 + noise(Math.cos(a) * 3, y * 6, Math.sin(a) * 3) + y))
  })
}

/** Petit relief granuleux partagé par les croûtes et les crèmes */
let bump
export function crumbBump() {
  if (bump) return bump
  const N = 256
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d')
  const img = g.createImageData(N, N)
  const at = (a, b, k) => noise(Math.cos(a) * k, Math.sin(a) * k + Math.cos(b) * k, Math.sin(b) * k)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const a = (x / N) * TAU, b = (y / N) * TAU
      const k = (y * N + x) * 4
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 128 + (at(a, b, 5) + 0.5 * at(a, b, 13)) * 110
      img.data[k + 3] = 255
    }
  g.putImageData(img, 0, 0)
  bump = new THREE.CanvasTexture(c)
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping
  bump.repeat.set(6, 3)
  return bump
}
