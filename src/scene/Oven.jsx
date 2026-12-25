import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { store, seg, T, lowPower, reduced } from '../store'
import { NOISE } from './glsl'

const R = 3.1
const WALL = 0.7
const FLOOR = -0.92
const Z0 = -7
const Z1 = 13

const flameMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSeed: { value: 0 }, uPower: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime,uSeed,uPower; ${NOISE}
      void main(){
        vec2 q=vUv; float x=(q.x-.5)*2.;
        float t=uTime*1.5+uSeed*13.;
        float w=snoise(vec3(q.x*2.2,q.y*1.4-t*.8,t*.18+uSeed));
        float n=fbm(vec3(q.x*4.5+w*.35,q.y*2.1-t*1.15,t*.3+uSeed));
        float tongue=.52+.34*snoise(vec3(q.x*3.4,t*.45,uSeed*3.));
        float env=(1.-smoothstep(.55,1.,abs(x)));
        float f=clamp((tongue*env-q.y)*2.1+n*.75,0.,1.);
        f*=smoothstep(0.,.04,q.y)*env;
        vec3 c=mix(vec3(.7,.05,.0),vec3(2.4,.62,.06),smoothstep(.1,.55,f));
        c=mix(c,vec3(3.2,1.9,.6),smoothstep(.6,1.,f));
        gl_FragColor=vec4(c*uPower,f*f*(3.-2.*f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

function Bricks() {
  const vault = useRef()
  const floor = useRef()
  const arch = useRef()
  const layout = useMemo(() => {
    const cy = FLOOR + WALL
    const total = Math.PI * R + WALL * 2
    const rows = 29
    const h = total / rows
    const at = (s) => {
      if (s < WALL) return [R, FLOOR + s, Math.PI / 2]
      if (s > total - WALL) return [-R, FLOOR + (total - s), Math.PI / 2]
      const a = (s - WALL) / R
      return [Math.cos(a) * R, cy + Math.sin(a) * R, a + Math.PI / 2]
    }
    const L = 0.92
    const cols = Math.ceil((Z1 - Z0) / L)
    const bricks = []
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const [x, y, a] = at((r + 0.5) * h)
        bricks.push([x, y, Z0 + (c + (r % 2) * 0.5) * L, a])
      }
    const vous = []
    for (let r = 0; r < rows; r++) {
      const [x, y, a] = at((r + 0.5) * h)
      vous.push([x * 1.075, cy + (y - cy) * (y > cy ? 1.075 : 1), Z1 + 0.35, a])
    }
    const tiles = []
    for (let x = -4; x < 4; x++)
      for (let z = 0; z < Math.ceil((Z1 - Z0) / 0.95) + 1; z++) tiles.push([(x + 0.5) * 0.84, FLOOR - 0.1, Z0 + z * 0.95, 0])
    return { bricks, vous, tiles, h, L }
  }, [])

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    const fill = (ref, list, tone) => {
      list.forEach(([x, y, z, a], i) => {
        const r = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1
        const r2 = Math.abs(Math.sin(i * 37.1) * 9758.5) % 1
        o.position.set(x + (r - 0.5) * 0.06, y + (r2 - 0.5) * 0.05, z)
        o.rotation.set((r - 0.5) * 0.03, (r2 - 0.5) * 0.03, a)
        o.updateMatrix()
        ref.current.setMatrixAt(i, o.matrix)
        c.set(tone[0]).lerp(new THREE.Color(tone[1]), r2)
        ref.current.setColorAt(i, c)
      })
      ref.current.instanceMatrix.needsUpdate = true
      ref.current.instanceColor.needsUpdate = true
    }
    fill(vault, layout.bricks, ['#8a4a30', '#4a2418'])
    fill(arch, layout.vous, ['#7a4630', '#a8694a'])
    fill(floor, layout.tiles, ['#8d7561', '#5c493c'])
  }, [layout])

  return (
    <>
      <instancedMesh ref={vault} args={[null, null, layout.bricks.length]} frustumCulled={false}>
        <boxGeometry args={[layout.h * 0.93, 0.34, layout.L * 0.95]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={arch} args={[null, null, layout.vous.length]} frustumCulled={false}>
        <boxGeometry args={[layout.h * 1.22, 0.72, 0.7]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={floor} args={[null, null, layout.tiles.length]} frustumCulled={false}>
        <boxGeometry args={[0.82, 0.2, 0.93]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      {/* Coque sombre derrière les joints */}
      <mesh position={[0, FLOOR + WALL, (Z0 + Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[R + 0.12, R + 0.12, Z1 - Z0, 48, 1, true, Math.PI / 2, Math.PI]} />
        <meshBasicMaterial color="#070302" side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (R + 0.12), FLOOR + WALL / 2, (Z0 + Z1) / 2]}>
          <boxGeometry args={[0.02, WALL, Z1 - Z0]} />
          <meshBasicMaterial color="#070302" />
        </mesh>
      ))}
      <mesh position={[0, FLOOR - 0.12, (Z0 + Z1) / 2]}>
        <boxGeometry args={[R * 2, 0.02, Z1 - Z0]} />
        <meshBasicMaterial color="#070302" />
      </mesh>
      <mesh position={[0, FLOOR, Z0 - 0.1]}>
        <circleGeometry args={[R + WALL, 48, 0, Math.PI]} />
        <meshStandardMaterial color="#2a120a" roughness={1} />
      </mesh>
    </>
  )
}

function Embers() {
  const n = lowPower ? 90 : 260
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const a = new Float32Array(n * 3)
    for (let i = 0; i < a.length; i++) a[i] = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime,uPx; varying float vL;
        void main(){
          vec3 r=position; float t=fract(r.y+uTime*(.05+r.x*.09)); vL=sin(t*3.1416);
          vec3 q=vec3((r.x-.5)*5.4+sin(uTime*.9+r.z*30.)*.35, ${FLOOR.toFixed(2)}+t*3.8, -6.+r.z*10.+t*1.5);
          vec4 mv=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=uPx*(10.+22.*fract(r.z*17.))/-mv.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float vL; void main(){float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.05,d)*vL;
        gl_FragColor=vec4(vec3(3.2,1.05,.16),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    return { geo: g, mat: m }
  }, [n])
  useFrame((s, dt) => {
    mat.uniforms.uTime.value += Math.min(dt, 0.05) * (reduced ? 0.2 : 1)
    mat.uniforms.uPx.value = s.gl.getPixelRatio()
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

export default function Oven() {
  const group = useRef()
  const l1 = useRef()
  const l2 = useRef()
  const flames = useMemo(
    () =>
      [
        { p: [0, 1.6, -6.2], s: [6.6, 5.2], r: 0 },
        { p: [-1.2, 1.0, -5.5], s: [4.2, 4.0], r: 0 },
        { p: [1.4, 0.8, -5.0], s: [3.6, 3.6], r: 0 },
        { p: [-2.0, -0.05, -2.8], s: [2.6, 1.9], r: 0.5 },
        { p: [2.0, -0.05, -2.8], s: [2.6, 1.9], r: -0.5 },
      ].map((f, i) => {
        const m = flameMat()
        m.uniforms.uSeed.value = i * 1.7
        return { ...f, m }
      }),
    [],
  )
  useFrame((s, dt) => {
    const p = store.p
    const g = group.current
    const inn = seg(p, ...T.ovenIn)
    const out = seg(p, ...T.ovenOut)
    // Garder le groupe monté mais invisible évite une recompilation au moment du plongeon
    g.visible = store.warm > 0 || (p > T.ovenIn[0] - 0.005 && out < 0.995)
    if (!g.visible) {
      l1.current.intensity = l2.current.intensity = 0
      return
    }
    const away = (1 - inn) ** 2 + out ** 2
    g.position.z = -away * 75
    g.position.y = -away * 0.4
    // La porte pousse depuis un point au lieu d'apparaître
    g.scale.setScalar(Math.min(seg(p, T.ovenIn[0], T.ovenIn[0] + 0.025), 1 - seg(p, T.ovenOut[1] - 0.02, T.ovenOut[1])) || 0.001)
    const t = s.clock.elapsedTime
    const fl = reduced ? 1 : 1 + 0.12 * Math.sin(t * 11) + 0.09 * Math.sin(t * 17.3 + 1) + 0.06 * Math.sin(t * 29)
    l1.current.position.z = -4.2 + g.position.z
    l2.current.position.z = 2.6 + g.position.z
    l1.current.intensity = 72 * fl
    l2.current.intensity = 34 * fl
    flames.forEach((f) => (f.m.uniforms.uTime.value += Math.min(dt, 0.05) * (reduced ? 0.25 : 1)))
  })
  // Les lumières restent hors du groupe : en changer le nombre recompilerait tous les matériaux
  return (
    <>
    <group ref={group}>
      <Bricks />
      {flames.map((f, i) => (
        <mesh key={i} position={f.p} rotation={[0, f.r, 0]} material={f.m}>
          <planeGeometry args={f.s} />
        </mesh>
      ))}
      <Embers />
    </group>
      <pointLight ref={l1} position={[0, 0.9, -4.2]} color="#ff8a3a" distance={24} decay={1.7} />
      <pointLight ref={l2} position={[-1.9, 1.3, 2.6]} color="#ffa04d" distance={14} decay={1.8} />
    </>
  )
}
