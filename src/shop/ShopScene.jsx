import { useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { lowPower } from '../store'
import { Studio } from '../scene/World'
import { shop } from './shopStore'
import Products from './Products'
import Cake from './Cake'

const SHADOW = lowPower ? [1024, 1024] : [2048, 2048]

function Light() {
  const { scene } = useThree()
  useEffect(() => { scene.environmentIntensity = 0.8 }, [scene])
  useFrame(() => { if (shop.warm > 0) shop.warm-- })
  return (
    <>
      <directionalLight position={[-3.5, 6, 5]} intensity={2.7} color="#fff1dc" castShadow
        shadow-mapSize={SHADOW} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-4.5, 4.5, 4.5, -4.5, 0.5, 18]} />
      </directionalLight>
      <directionalLight position={[5, 2, -4]} intensity={1.3} color="#ffd9b0" />
    </>
  )
}

export default function ShopScene({ active, cake, step }) {
  return (
    <Canvas
      shadows="percentage"
      frameloop={active ? 'always' : 'never'}
      dpr={[1, lowPower ? 1.5 : 1.6]}
      camera={{ position: [0, 0, 16.2], fov: 18, near: 1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      style={{ pointerEvents: 'none' }}
    >
      <Studio />
      <Light />
      <Products />
      <Cake cake={cake} step={step} />
    </Canvas>
  )
}
