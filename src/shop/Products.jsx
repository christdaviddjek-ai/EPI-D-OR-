import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { shop } from './shopStore'
import { reduced } from '../store'
import { baguette, croissant, finger, strawberry, macaron, scoop, cone, lathe, tartShell, crumbBump, smooth, hash } from './sculpt'

function Crust({ geo, rough = 0.6, bump = 1.2, coat = 0, ...props }) {
  const tex = useMemo(crumbBump, [])
  return (
    <mesh geometry={geo} castShadow receiveShadow {...props}>
      <meshPhysicalMaterial vertexColors roughness={rough} bumpMap={tex} bumpScale={bump} clearcoat={coat} clearcoatRoughness={0.25} side={THREE.DoubleSide} />
    </mesh>
  )
}

export function Instances({ geo, items, children }) {
  const ref = useRef()
  useLayoutEffect(() => {
    if (!ref.current) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.rotation.set(...(it.r || [0, 0, 0]))
      if (Array.isArray(it.s)) o.scale.set(...it.s)
      else o.scale.setScalar(it.s ?? 1)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      if (it.c) ref.current.setColorAt(i, c.set(it.c))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [items])
  if (!items.length) return null
  return (
    <instancedMesh key={items.length} ref={ref} args={[geo, null, items.length]} castShadow receiveShadow frustumCulled={false}>
      {children}
    </instancedMesh>
  )
}

/** Fait entrer un produit en tournant, le tient au centre, puis le laisse filer. */
function Turn({ index, tilt = [0.25, 0, 0], turn = 1, size = 1, children }) {
  const outer = useRef()
  const inner = useRef()
  const spin = useRef(0)
  useFrame((state, dt) => {
    const d = shop.s - index
    const g = outer.current
    g.visible = shop.warm > 0 || Math.abs(d) < 0.95
    if (!g.visible) return
    const { width, height } = state.size
    const portrait = width / height < 0.85
    const H = 2 * state.camera.position.z * Math.tan((state.camera.fov * Math.PI) / 360)
    const W = (H * width) / height
    const e = smooth(0.16, 0.92, Math.abs(d)) * Math.sign(d)
    const idle = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.8 + index) * 0.05
    g.position.set(portrait ? 0 : W * 0.225, (portrait ? H * 0.2 : 0) + e * H * 1.05 + idle, 0)
    g.scale.setScalar((portrait ? Math.min(0.74, W / 4.9) : Math.min(1.12, W / 7.6)) * size * (1 - Math.abs(e) * 0.35))
    if (!reduced) spin.current += Math.min(dt, 0.05) * 0.22 * turn
    g.rotation.set(tilt[0], 0, tilt[2] - e * 0.9)
    inner.current.rotation.y = tilt[1] + spin.current + d * 2.6 * (reduced ? 0 : 1)
  })
  return (
    <group ref={outer}>
      <group ref={inner}>{children}</group>
    </group>
  )
}

function Bread({ index }) {
  const [a, b, c] = useMemo(() => [baguette(0), baguette(5), baguette(12)], [])
  return (
    <Turn index={index} tilt={[0.55, 0.3, 0.5]}>
      <Crust geo={a} position={[0, 0.42, 0]} rotation={[0, 0.55, 0]} />
      <Crust geo={b} position={[0, -0.24, 0.42]} rotation={[0.1, -0.12, 0]} />
      <Crust geo={c} position={[0, -0.24, -0.42]} rotation={[-0.1, -0.3, 0]} />
    </Turn>
  )
}

function Vienna({ index }) {
  const g = useMemo(croissant, [])
  return (
    <Turn index={index} tilt={[-0.35, 0, 0.12]} turn={1.2}>
      <Crust geo={g} rough={0.42} coat={0.35} bump={0.8} />
    </Turn>
  )
}

function buildDish() {
  const grains = []
  for (let i = 0; i < 2600; i++) {
    const r = Math.sqrt(hash(i)) * 0.78
    const a = hash(i + 5000) * Math.PI * 2
    const h = 0.52 * Math.sqrt(Math.max(0, 1 - (r / 0.8) ** 2)) + 0.06 + hash(i + 900) * 0.045
    grains.push({ p: [Math.cos(a) * r - 0.32, h, Math.sin(a) * r - 0.18], r: [i, i * 2, 0], s: 0.7 + hash(i + 77) * 0.7, c: hash(i + 3) > 0.5 ? '#f7e9bd' : '#e9d08d' })
  }
  const alloco = Array.from({ length: 11 }, (_, i) => ({
    p: [0.72 + hash(i) * 0.42 - (i > 6 ? 0.12 : 0), 0.15 + Math.floor(i / 4) * 0.12, -0.62 + (i % 4) * 0.33 + hash(i + 9) * 0.1],
    r: [hash(i + 2) * 0.5 - 0.25, hash(i + 4) * 3, hash(i + 6) * 0.5 - 0.1],
    s: [0.28, 0.06, 0.16],
    c: hash(i + 8) > 0.5 ? '#d87a14' : '#f0a02c',
  }))
  // Rondelles de tomate et de concombre alternées, en arc au bord du plat : une peau, puis une chair plus claire
  const skin = []
  const flesh = []
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + i * 0.29
    const tomato = i % 2 === 0
    const r = tomato ? 0.21 : 0.185
    const at = [Math.cos(a) * 1.02 - 0.12, 0.15, Math.sin(a) * 1.02]
    const tilt = [-Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22]
    skin.push({ p: at, r: tilt, s: [r, 0.05, r], c: tomato ? '#c4200d' : '#4f8f2a' })
    flesh.push({ p: [at[0], at[1] + 0.006, at[2]], r: tilt, s: [r * 0.84, 0.05, r * 0.84], c: tomato ? '#f0603c' : '#d9edb0' })
    flesh.push({ p: [at[0], at[1] + 0.011, at[2]], r: tilt, s: [r * 0.42, 0.05, r * 0.42], c: tomato ? '#f7a074' : '#eef7d2' })
  }
  return { grains, alloco, skin, flesh }
}

/** La cloche se lève sur un plat d'attiéké, d'alloco et de crudités. */
function Restaurant({ index }) {
  const cloche = useRef()
  const plate = useMemo(() => lathe([[0, 0], [1.1, 0], [1.25, 0.05], [1.85, 0.2], [1.9, 0.24], [1.84, 0.26], [1.25, 0.11], [1.1, 0.07], [0, 0.07]]), [])
  const dome = useMemo(() => {
    const arc = Array.from({ length: 31 }, (_, i) => {
      const a = (i / 30) * (Math.PI / 2)
      return [Math.cos(a) * 1.42, Math.sin(a) * 1.15]
    })
    return lathe([[1.5, -0.02], [1.5, 0.03], ...arc])
  }, [])
  const grain = useMemo(() => new THREE.IcosahedronGeometry(0.034, 0), [])
  const slab = useMemo(() => new THREE.SphereGeometry(1, 28, 14), [])
  const disc = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 36), [])
  const dish = useMemo(buildDish, [])
  useFrame(() => {
    const k = smooth(-0.32, 0.02, shop.s - index)
    cloche.current.position.set(k * 0.5, 0.1 + k * 3.1, -k * 0.9)
    cloche.current.rotation.z = -k * 0.55
  })
  return (
    <Turn index={index} tilt={[0.72, 0.2, 0]} turn={0.7} size={0.9}>
      <group position={[0, -0.35, 0]}>
        <mesh geometry={plate} receiveShadow castShadow>
          <meshPhysicalMaterial color="#fffaf0" roughness={0.18} clearcoat={0.7} side={THREE.DoubleSide} />
        </mesh>
        <Instances geo={grain} items={dish.grains}><meshStandardMaterial roughness={0.75} /></Instances>
        <Instances geo={slab} items={dish.alloco}><meshPhysicalMaterial roughness={0.32} clearcoat={0.5} /></Instances>
        <Instances geo={disc} items={dish.skin}><meshPhysicalMaterial roughness={0.25} clearcoat={0.6} /></Instances>
        <Instances geo={disc} items={dish.flesh}><meshPhysicalMaterial roughness={0.35} clearcoat={0.4} /></Instances>
        <group ref={cloche}>
          <mesh geometry={dome} castShadow>
            <meshStandardMaterial color="#e9e4da" metalness={1} roughness={0.16} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 1.27, 0]} castShadow>
            <sphereGeometry args={[0.15, 24, 16]} />
            <meshStandardMaterial color="#d8b04a" metalness={1} roughness={0.2} />
          </mesh>
        </group>
      </group>
    </Turn>
  )
}

const SCOOPS = [[-0.4, 0.28, 0.08], [0.42, 0.3, -0.02], [0.02, 1.02, 0]]

function IceCream({ index }) {
  const g = useMemo(() => [scoop('#f7dfa4', 1), scoop('#ef7f95', 7), scoop('#6b3a20', 13), cone()], [])
  const scoops = useRef([])
  useFrame(() => {
    const d = shop.s - index
    scoops.current.forEach((m, i) => {
      if (!m) return
      const k = smooth(-0.55 + i * 0.14, -0.2 + i * 0.14, d)
      const [x, y, z] = SCOOPS[i]
      m.position.set(x, y + (1 - k) * 2.6, z)
      const sq = Math.sin(k * Math.PI) * 0.1
      m.scale.set(1 + sq, 1 - sq, 1 + sq)
    })
  })
  return (
    <Turn index={index} tilt={[0.12, 0, -0.16]} turn={1.3} size={0.86}>
      <group position={[0, 0.05, 0]}>
        {SCOOPS.map((_, i) => (
          <group key={i} ref={(m) => { scoops.current[i] = m }}>
            <Crust geo={g[i]} rough={0.5} bump={0.7} coat={0.12} />
          </group>
        ))}
        <Crust geo={g[3]} position={[0, 0.02, 0]} scale={[1.18, 1, 1.18]} bump={0.5} />
      </group>
    </Turn>
  )
}

function Pastry({ index }) {
  const g = useMemo(() => ({
    choux: finger(1.35, 0.37, '#cf8a3e'),
    glaze: finger(1.35, 0.37, '#ffffff', true),
    berry: strawberry(),
    tart: tartShell(),
    m1: macaron('#cfdc2a'),
    m2: macaron('#e9637d'),
    m3: macaron('#8a4b2b'),
  }), [])
  const berries = useMemo(() => [
    { p: [0, 0.6, 0], s: 0.25 },
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2
      return { p: [Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55], r: [Math.sin(a) * 0.35, i, -Math.cos(a) * 0.35], s: 0.235 }
    }),
  ], [])
  return (
    <Turn index={index} tilt={[0.5, 0, 0]} turn={0.9}>
      <group position={[0, -0.2, 0]}>
        <group position={[0.15, 0.05, 1.05]} rotation={[0, 0.12, 0]}>
          <Crust geo={g.choux} bump={0.8} />
          <mesh geometry={g.glaze} castShadow receiveShadow>
            <meshPhysicalMaterial color="#3a180c" roughness={0.22} clearcoat={1} clearcoatRoughness={0.08} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <group position={[-0.95, -0.25, -0.5]}>
          <Crust geo={g.tart} bump={0.6} />
          <mesh position={[0, 0.33, 0]} scale={[0.88, 0.1, 0.88]} receiveShadow>
            <sphereGeometry args={[1, 40, 16]} />
            <meshPhysicalMaterial color="#ffeab8" roughness={0.45} />
          </mesh>
          <Instances geo={g.berry} items={berries}>
            <meshPhysicalMaterial vertexColors roughness={0.25} clearcoat={0.8} clearcoatRoughness={0.15} side={THREE.DoubleSide} />
          </Instances>
        </group>
        <group position={[1.1, 0, -0.45]}>
          <Crust geo={g.m1} scale={0.56} bump={0.25} rough={0.55} />
          <Crust geo={g.m2} scale={0.56} position={[0.06, 0.68, 0.03]} rotation={[0.06, 1, -0.05]} bump={0.25} rough={0.55} />
          <Crust geo={g.m3} scale={0.56} position={[-0.03, 1.36, 0]} rotation={[-0.05, 2, 0.08]} bump={0.25} rough={0.55} />
        </group>
      </group>
    </Turn>
  )
}

export default function Products() {
  return (
    <>
      <Bread index={0} />
      <Vienna index={1} />
      <Restaurant index={2} />
      <IceCream index={3} />
      <Pastry index={4} />
    </>
  )
}
