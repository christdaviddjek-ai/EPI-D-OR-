import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { shop } from './shopStore'
import { reduced } from '../store'
import { describe } from './data'
import { Instances } from './Products'
import { surface, strawberry, macaron, crumbBump, hash, smooth, noise } from './sculpt'

const TAU = Math.PI * 2
const RADII = { 1: [1.28], 2: [1.32, 0.86], 3: [1.32, 0.92, 0.55] }
const HEIGHTS = [0.8, 0.68, 0.58]
const BEVEL = 0.09
const CUT = 1.02 // angle du milieu de la part
const HALF = 0.36
const MSG = -0.62 // angle du milieu du texte

const inSlice = (a) => {
  const d = ((((a - CUT + Math.PI) % TAU) + TAU) % TAU) - Math.PI
  return Math.abs(d) < HALF
}
const wedge = (slice) => (slice ? [CUT - HALF, HALF * 2] : [CUT + HALF, TAU - HALF * 2])

function bodyGeo(r, h, start, len) {
  const pts = [new THREE.Vector2(r, 0)]
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    pts.push(new THREE.Vector2(r - BEVEL + Math.cos(a) * BEVEL, h - BEVEL + Math.sin(a) * BEVEL))
  }
  pts.push(new THREE.Vector2(0.001, h))
  return new THREE.LatheGeometry(pts, Math.ceil(len * 20), start, len)
}

function faceGeo(r, h) {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(r, 0)
  s.lineTo(r, h - BEVEL)
  s.quadraticCurveTo(r, h, r - BEVEL, h)
  s.lineTo(0, h)
  const g = new THREE.ShapeGeometry(s, 8)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / r, uv.getY(i) / h)
  return g
}

/** Le coulis suit la même fonction d'angle sur le gâteau et sur la part : les gouttes se raccordent. */
function dripGeo(r, h, start, len, seed, calm) {
  const N = Math.round(r * 13)
  const drop = (a) => {
    const k = (((a / TAU) * N) % N + N) % N
    const i = Math.floor(k)
    // gouttes à bouts ronds ; elles raccourcissent au-dessus du texte
    const size = (0.1 + hash(i + seed) * 0.3) * (calm ? 1 - 0.85 * smooth(1.05, 0.75, Math.abs(a - MSG - (a > Math.PI ? TAU : 0))) : 1)
    return 0.06 + size * smooth(0.47, 0.17, Math.abs(k - i - 0.5))
  }
  const A = 0.3, B = 0.5, t = 0.028
  return surface(Math.ceil(len * 80), 34, (u, v, p) => {
    const a = start + u * len
    let rho, y
    if (v < A) {
      rho = (v / A) * (r - BEVEL)
      y = h + t
    } else if (v < B) {
      const k = ((v - A) / (B - A)) * (Math.PI / 2)
      rho = r - BEVEL + Math.sin(k) * (BEVEL + t)
      y = h - BEVEL + Math.cos(k) * (BEVEL + t)
    } else {
      const k = (v - B) / (1 - B)
      rho = r + t * Math.sqrt(Math.max(0, 1 - k ** 5)) + Math.sin(k * Math.PI) * 0.018 * k
      y = h - BEVEL - k * drop(a) * Math.min(1, h * 1.3)
    }
    p.set(Math.sin(a) * rho, y, Math.cos(a) * rho)
  }, false)
}

/** L'intérieur de la part : génoise, crème, et le glaçage sur les bords. */
function layersTexture(flavor, icing) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = icing
  g.fillRect(0, 0, 512, 512)
  g.fillStyle = flavor.sponge
  g.fillRect(0, 34, 480, 478)
  const col = new THREE.Color()
  for (let i = 0; i < 4000; i++) {
    col.set(flavor.sponge).multiplyScalar(0.72 + hash(i) * 0.5)
    g.fillStyle = `#${col.getHexString()}`
    g.beginPath()
    g.ellipse(hash(i + 9000) * 476, 38 + hash(i + 300) * 474, 1 + hash(i + 40) * 3.4, 1 + hash(i + 50) * 2, 0, 0, TAU)
    g.fill()
  }
  g.fillStyle = flavor.cream
  for (const y of [150, 270, 390]) {
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= 484; x += 8) g.lineTo(x, y + noise(x * 0.02, y, 0) * 12)
    for (let x = 484; x >= 0; x -= 8) g.lineTo(x, y + 34 + noise(x * 0.02, y, 5) * 12)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function useMessageTexture(message, dark) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1536
    c.height = 360
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  useEffect(() => {
    let alive = true
    document.fonts.load('200px Pacifico', message || 'a').catch(() => {}).then(() => {
      if (!alive) return
      const g = tex.image.getContext('2d')
      g.clearRect(0, 0, 1536, 360)
      let size = 210
      g.font = `${size}px Pacifico, cursive`
      const w = g.measureText(message).width
      if (w > 1440) size *= 1440 / w
      g.font = `${size}px Pacifico, cursive`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = dark ? '#fff3dc' : '#3a180c'
      g.fillText(message, 768, 185)
      tex.needsUpdate = true
    })
    return () => { alive = false }
  }, [message, dark, tex])
  return tex
}

function Candle({ p, index }) {
  const flame = useRef()
  useFrame((s) => {
    const t = s.clock.elapsedTime * 9 + index * 4
    const k = reduced ? 1 : 1 + Math.sin(t) * 0.1 + Math.sin(t * 1.7) * 0.07
    flame.current.scale.set(0.036, 0.09 * k, 0.036)
  })
  return (
    <group position={p}>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.36, 12]} />
        <meshStandardMaterial color={['#d3e21c', '#ffffff', '#f59db0'][index % 3]} roughness={0.5} />
      </mesh>
      <mesh ref={flame} position={[0, 0.44, 0]}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshBasicMaterial color="#ffd66b" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Un étage : il tombe et rebondit à sa place. */
function Tier({ y, order, children }) {
  const ref = useRef()
  const st = useRef({ h: reduced ? 0 : 3.4, v: 0, wait: order * 0.13 })
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.03)
    const s = st.current
    if (shop.s > 4.4) {
      if (s.wait > 0) s.wait -= dt
      else if (s.h !== 0 || s.v !== 0) {
        s.v -= 19 * dt
        s.h += s.v * dt
        if (s.h < 0) {
          s.h = 0
          s.v = s.v < -1.4 ? -s.v * 0.26 : 0
        }
      }
    }
    ref.current.position.y = y + s.h
  })
  return <group ref={ref}>{children}</group>
}

function toppingsFor(tiers, i, slice, topping) {
  if (topping === 'aucun') return []
  const t = tiers[i]
  const next = tiers[i + 1]
  const rho = next ? (t.r + next.r) / 2 + 0.03 : t.r * 0.7
  const size = next ? Math.min(0.17, (t.r - next.r) * 0.42) : 0.17
  const n = Math.max(5, Math.floor((TAU * rho) / (size * (next ? 3.1 : 2.35))))
  const y = t.h + 0.03
  const out = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + i * 0.4
    if (inSlice(a) !== slice) continue
    const j = hash(k + i * 50)
    const x = Math.sin(a) * rho
    const z = Math.cos(a) * rho
    if (topping === 'macarons') out.push({ kind: `m${k % 3}`, p: [x, y + size * 0.6, z], r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], s: size })
    else if (topping === 'truffes') out.push({ kind: 'truffes', p: [x, y + size * 0.8, z], r: [j * 6, j * 9, 0], s: size * (0.85 + j * 0.25) })
    else if (k % 3 === 2) out.push({ kind: 'blue', p: [x, y + size * 0.55, z], s: size * 0.62 })
    else out.push({ kind: 'fruits', p: [x, y + size * 1.02, z], r: [(j - 0.5) * 0.4, j * 6, (hash(k + 5) - 0.5) * 0.4], s: size * 0.98 })
  }
  return out
}

function beadsFor(t, slice) {
  const n = Math.round((TAU * t.r) / 0.135)
  const out = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU
    if (inSlice(a) === slice) out.push({ p: [Math.sin(a) * (t.r + 0.02), 0.055, Math.cos(a) * (t.r + 0.02)], s: [0.075, 0.07, 0.075] })
  }
  return out
}

function Wedge({ slice, cake, tiers, mats, geos }) {
  const [start, len] = wedge(slice)
  const hasText = cake.message.trim() !== ''
  const parts = useMemo(() => tiers.map((t, i) => ({
    body: bodyGeo(t.r, t.h, start, len),
    face: faceGeo(t.r, t.h),
    drip: dripGeo(t.r, t.h, start, len, i * 31, i === 0 && hasText),
  })), [tiers, start, len, hasText])
  const beads = useMemo(() => tiers.map((t) => beadsFor(t, slice)), [tiers, slice])
  const kinds = useMemo(() => tiers.map((_, i) => {
    const by = {}
    toppingsFor(tiers, i, slice, cake.topping).forEach((x) => (by[x.kind] ||= []).push(x))
    return Object.entries(by)
  }), [tiers, slice, cake.topping])

  const top = tiers.length - 1
  const candles = useMemo(() => {
    const n = cake.candles
    const r = tiers[top].r * (n < 2 ? 0 : 0.36)
    return Array.from({ length: n }, (_, i) => {
      const a = (i / Math.max(1, n)) * TAU + 0.3
      return { a, i, p: [Math.sin(a) * r, tiers[top].h, Math.cos(a) * r] }
    }).filter((c) => (n === 1 ? !slice : inSlice(c.a) === slice))
  }, [cake.candles, tiers, top, slice])

  return tiers.map((t, i) => (
    <Tier key={`${i}-${tiers.length}`} y={tiers.slice(0, i).reduce((a, x) => a + x.h, 0)} order={i}>
      <mesh geometry={parts[i].body} material={mats.icing} castShadow receiveShadow />
      {[start, start + len].map((a) => (
        <mesh key={a} geometry={parts[i].face} material={mats.layers} rotation={[0, a - Math.PI / 2, 0]} receiveShadow />
      ))}
      {cake.drip !== 'aucun' && <mesh geometry={parts[i].drip} material={mats.drip} castShadow receiveShadow />}
      <Instances geo={geos.bead} items={beads[i]}><primitive object={mats.icing} attach="material" /></Instances>
      {kinds[i].map(([kind, items]) => (
        <Instances key={kind} geo={geos[kind]} items={items}><primitive object={mats[kind]} attach="material" /></Instances>
      ))}
      {i === top && candles.map((c) => <Candle key={c.i} index={c.i} p={c.p} />)}
    </Tier>
  ))
}

function makeMaterials() {
  const bump = crumbBump()
  const mac = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })
  return {
    icing: new THREE.MeshPhysicalMaterial({ color: '#f59db0', roughness: 0.48, sheen: 0.4, sheenRoughness: 0.5, bumpMap: bump, bumpScale: 0.35, side: THREE.DoubleSide }),
    drip: new THREE.MeshPhysicalMaterial({ color: '#2c120a', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
    layers: new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    fruits: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15, side: THREE.DoubleSide }),
    blue: new THREE.MeshPhysicalMaterial({ color: '#2b3568', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#8fa0e0') }),
    truffes: new THREE.MeshStandardMaterial({ color: '#4a2414', roughness: 0.95, bumpMap: bump, bumpScale: 2 }),
    m0: mac, m1: mac, m2: mac,
  }
}

function makeGeometries() {
  const bead = new THREE.SphereGeometry(1, 16, 12)
  return {
    bead, blue: bead,
    fruits: strawberry(),
    truffes: new THREE.IcosahedronGeometry(1, 3),
    m0: macaron('#d3e21c'), m1: macaron('#ee6f88'), m2: macaron('#fff0d4'),
  }
}

export default function Cake({ cake, step }) {
  const outer = useRef()
  const turn = useRef()
  const slice = useRef()
  const st = useRef({ open: 0, scale: 1, goal: null })
  const d = describe(cake)
  const tiers = useMemo(() => RADII[cake.size].map((r, i) => ({ r, h: HEIGHTS[i] })), [cake.size])
  const geos = useMemo(makeGeometries, [])
  const mats = useMemo(makeMaterials, [])
  const aim = useMemo(() => ({ icing: new THREE.Color(d.icing.color), drip: new THREE.Color(d.drip.color || '#2c120a') }), [d.icing.color, d.drip.color])

  const layers = useMemo(() => layersTexture(d.flavor, d.icing.color), [d.flavor, d.icing.color])
  useEffect(() => {
    const first = !mats.layers.map
    mats.layers.map = layers
    if (first) mats.layers.needsUpdate = true
  }, [layers, mats])

  const text = cake.message.trim()
  const msgTex = useMessageTexture(text, cake.icing === 'cacao')

  // Chaque étape tourne le gâteau vers ce qu'on est en train de choisir
  useEffect(() => {
    const face = { parfum: 1.2 - CUT, message: 0.1 - MSG }[step]
    st.current.goal = face === undefined ? null : face + Math.round((shop.spin - face) / TAU) * TAU
  }, [step, text])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = st.current
    const g = outer.current
    const k = shop.s - 5
    g.visible = shop.warm > 0 || k > -0.75
    if (!g.visible) return
    const { width, height } = state.size
    const portrait = width / height < 0.85
    const H = 2 * state.camera.position.z * Math.tan((state.camera.fov * Math.PI) / 360)
    const W = (H * width) / height
    const total = tiers.reduce((a, t) => a + t.h, 0)
    const ease = 1 - Math.exp(-dt * 6)
    const fit = portrait ? Math.min(0.68, W / 4.4) : Math.min(1.06, W / 7.6)
    s.scale += (fit * [0, 1.2, 1.06, 0.92][tiers.length] - s.scale) * ease
    const enter = 1 - smooth(-0.7, -0.1, k)
    g.scale.setScalar(s.scale)
    g.position.set(portrait ? 0 : -W * 0.22, (portrait ? H * 0.2 : -0.05) - (total * s.scale) / 2 - enter * H * 0.95, 0)
    g.rotation.x = 0.32

    if (shop.dragging) s.goal = null
    else if (s.goal !== null) {
      shop.spin += (s.goal - shop.spin) * (1 - Math.exp(-dt * 4))
      shop.spinVel = 0
    } else {
      shop.spin += shop.spinVel * dt + (reduced ? 0 : 0.12 * dt)
      shop.spinVel *= Math.exp(-dt * 2.4)
    }
    turn.current.rotation.y = shop.spin

    s.open += ((step === 'parfum' ? 0.62 : 0) - s.open) * (1 - Math.exp(-dt * 5))
    slice.current.position.set(Math.sin(CUT) * s.open, 0, Math.cos(CUT) * s.open)
    mats.icing.color.lerp(aim.icing, ease)
    mats.drip.color.lerp(aim.drip, ease)
  })

  const r0 = tiers[0].r
  return (
    <group ref={outer}>
      <group ref={turn}>
        <mesh position={[0, -0.06, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.86, 1.82, 0.1, 96]} />
          <meshPhysicalMaterial color="#d9a63c" metalness={0.75} roughness={0.32} />
        </mesh>
        <Wedge slice={false} cake={cake} tiers={tiers} mats={mats} geos={geos} />
        <group ref={slice}>
          <Wedge slice cake={cake} tiers={tiers} mats={mats} geos={geos} />
        </group>
        {text && (
          <Tier key={`msg-${tiers.length}`} y={0} order={0}>
            <mesh position={[0, 0.34, 0]} renderOrder={2}>
              <cylinderGeometry args={[r0 + 0.052, r0 + 0.052, 0.4, 64, 1, true, MSG - 0.64, 1.28]} />
              <meshPhysicalMaterial map={msgTex} transparent roughness={0.3} clearcoat={0.5} depthWrite={false} />
            </mesh>
          </Tier>
        )}
      </group>
    </group>
  )
}
