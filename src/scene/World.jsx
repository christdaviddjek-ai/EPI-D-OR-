import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { store, seg, T, lerp, lowPower, reduced, cameraZ } from '../store'
import Grains from './Grains'
import Bread from './Bread'
import Oven from './Oven'

const NIGHT = new THREE.Color('#11120b')
const FLOUR = new THREE.Color('#ece2cd')
const LIME = new THREE.Color('#d3e21c')

/** Un petit studio de panneaux lumineux, pour que la croûte ait quelque chose à refléter. */
export function Studio() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const s = new THREE.Scene()
    const panel = (color, k, pos, size) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
      m.position.set(...pos)
      m.lookAt(0, 0, 0)
      s.add(m)
    }
    s.background = new THREE.Color('#3a332a')
    panel('#fff3dd', 9, [-5, 6, 4], [5, 4])
    panel('#ffd9a0', 4, [6, 2, 3], [2, 6])
    panel('#ffffff', 5, [0, 7, -4], [8, 2])
    const pm = new THREE.PMREMGenerator(gl)
    const rt = pm.fromScene(s, 0.04)
    scene.environment = rt.texture
    pm.dispose()
    return () => { scene.environment = null; rt.dispose() }
  }, [gl, scene])
  return null
}

/** « 06 ● 12 » : le pain sert de deux-points à l'heure de la fournée. */
function Hour() {
  const a = useRef()
  const b = useRef()
  const { size, camera } = useThree()
  const aspect = size.width / size.height
  const portrait = aspect < 0.85
  const tex = useMemo(() => ['06', '12'].map(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 820
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }), [])
  useEffect(() => {
    document.fonts.load('800 200px "Bricolage Grotesque Variable"', '0612').catch(() => {}).then(() => {
      ;['06', '12'].forEach((txt, i) => {
        const c = tex[i].image
        const g = c.getContext('2d')
        g.clearRect(0, 0, c.width, c.height)
        g.fillStyle = '#11120b'
        g.font = '800 860px "Bricolage Grotesque Variable", sans-serif'
        g.textAlign = 'center'
        g.fillText(txt, 512, 715, 1000)
        tex[i].needsUpdate = true
      })
    })
  }, [tex])
  useFrame(() => {
    const k = seg(store.p, T.ovenOut[0] + 0.045, T.ovenOut[1] + 0.025)
    a.current.visible = b.current.visible = store.warm > 0 || k > 0.001
    if (!a.current.visible) return
    const H = 2 * (camera.position.z + 1.6) * Math.tan((camera.fov * Math.PI) / 360)
    const W = H * aspect
    const w = portrait ? W * 0.62 : Math.min(W * 0.32, H * 0.95)
    for (const [m, s] of [[a.current, -1], [b.current, 1]]) {
      m.scale.set(w, w * 0.8, 1)
      if (portrait) m.position.set(s * W * 0.13, 0.55 - s * H * 0.225 - (1 - k) * H, -1.6)
      else m.position.set(s * (W * 0.5 - w * 0.53), 0.36 - (1 - k) * H * 1.1, -1.6)
    }
  })
  return (
    <>
      {[a, b].map((r, i) => (
        <mesh key={i} ref={r} visible={false}>
          <planeGeometry />
          <meshBasicMaterial map={tex[i]} transparent toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}

function Rig() {
  const { camera, scene, size } = useThree()
  const key = useRef()
  const fill = useRef()
  const bg = useMemo(() => new THREE.Color(NIGHT), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const sway = useMemo(() => ({ x: 0, y: 0 }), [])
  useEffect(() => { scene.background = bg }, [scene, bg])
  useFrame((_, dt) => {
    if (store.warm > 0) store.warm--
    store.p += (store.target - store.p) * (reduced ? 1 : 1 - Math.exp(-dt * 7))
    if (Math.abs(store.target - store.p) < 0.00002) store.p = store.target
    const p = store.p
    const flour = seg(p, 0.48, 0.535)
    const inOven = seg(p, T.ovenIn[0] + 0.05, T.ovenIn[1])
    const out = seg(p, ...T.ovenOut)
    bg.copy(NIGHT).lerp(FLOUR, flour)
    // Le changement de fond se fait pendant que le four remplit tout l'écran
    if (p > (T.bake[0] + T.bake[1]) / 2) bg.copy(LIME)

    const far = cameraZ(size.width / size.height) / 8
    const k = 1 - Math.exp(-dt * 3)
    sway.x += ((reduced ? 0 : store.pointer.x) - sway.x) * k
    sway.y += ((reduced ? 0 : store.pointer.y) - sway.y) * k
    const dive = inOven * (1 - out)
    const z = lerp(8, 6.3, dive) * far
    camera.position.set(sway.x * lerp(0.35, 0.18, dive), sway.y * 0.2 + dive * 0.75, z)
    camera.lookAt(look.set(0, dive * 0.22, 0))
    // Lumière du jour hors du four, lumière du feu dedans
    key.current.intensity = lerp(2.6, 0.35, dive)
    fill.current.intensity = lerp(0.6, 0.05, dive)
    scene.environmentIntensity = lerp(0.55, 0.12, dive)
  })
  return (
    <>
      <directionalLight ref={key} position={[-4, 6, 5]} color="#fff0d6" />
      <directionalLight ref={fill} position={[5, 1, -3]} color="#ffe0ae" />
    </>
  )
}

export default function World({ onReady }) {
  return (
    <>
      <Rig />
      <Studio />
      <Grains onReady={onReady} />
      <Bread />
      <Oven />
      <Hour />
      {!lowPower && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.65} luminanceThreshold={1} luminanceSmoothing={0.25} />
          <Vignette offset={0.32} darkness={0.42} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      )}
    </>
  )
}
