import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { store, seg, T, lowPower, reduced, cameraZ } from '../store'
import { buildEar, buildLogo, buildRandom } from './grainData'
import { NOISE } from './glsl'

const COUNT = lowPower ? 8000 : 20000

const vertex = /* glsl */ `
attribute vec3 aEar, aDir, aNor, aLogo;
attribute vec4 aRnd;
attribute float aKind;
uniform float uTime, uBurst, uLogo, uFlour, uGather, uSpin, uEarScale, uTouch, uSize, uTilt;
uniform vec3 uEarPos;
uniform vec2 uPointer;
uniform vec2 uSpread, uDrift;
varying vec3 vN, vV;
varying float vRnd, vFlour, vKind, vHeat;
${NOISE}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float stag(float t,float r){return smoothstep(0.,1.,clamp(t*1.6-r*.6,0.,1.));}
void main(){
  float b=stag(uBurst,aRnd.x), l=stag(uLogo,aRnd.y), f=stag(uFlour,aRnd.z), g=stag(uGather,aRnd.x);

  // 1. l'épi
  vec3 ear=aEar, dir=aDir, en=aNor;
  float sway=sin(uTime*.7+ear.y*.6)*.035*(ear.y+4.);
  ear.xz=rot(uSpin)*ear.xz; dir.xz=rot(uSpin)*dir.xz; en.xz=rot(uSpin)*en.xz;
  ear.x+=sway; 
  ear.xy=rot(uTilt)*ear.xy; dir.xy=rot(uTilt)*dir.xy; en.xy=rot(uTilt)*en.xy;
  ear=ear*uEarScale+uEarPos;

  // 2. l'explosion
  vec3 rd=normalize(aRnd.xyz*2.-1.+.001);
  vec3 cloud=vec3(rd.x*uSpread.x,rd.y*uSpread.y,rd.z*4.)*(.25+aRnd.w*.95);
  // on dégage le centre pour laisser respirer le titre
  vec2 hole=cloud.xy/(uSpread*vec2(.74,.42)); float hd=length(hole)+.001;
  cloud.xy+=normalize(hole)*uSpread*vec2(.74,.42)*max(0.,1.-hd)*.9;
  cloud+=vec3(sin(uTime*.3+aRnd.x*20.),cos(uTime*.25+aRnd.y*20.),sin(uTime*.2+aRnd.z*20.))*.25;
  vec3 pos=mix(ear,cloud,b);

  // 3. le nom
  vec3 logo=aLogo+vec3(0.,0.,sin(uTime*1.2+aLogo.x*1.4)*.06);
  pos=mix(pos,logo,l);
  pos.z+=sin(l*3.14159)*(aRnd.w-.3)*2.2;

  // 4. la farine, puis la boule
  float a=aRnd.x*6.2832+uTime*(.35+aRnd.y*.5)+g*7.;
  float yy=aRnd.z*2.-1.;
  float rr=mix(.5+aRnd.w*uSpread.x*.5,1.18*sqrt(max(0.,1.-yy*yy)),g);
  vec3 swirl=vec3(cos(a)*rr,mix(yy*uSpread.y*.75,yy*1.02,g),sin(a)*rr);
  swirl.xy+=uDrift*(1.-g);
  pos=mix(pos,swirl,f);

  // la main qui passe dans les grains
  vec2 dp=pos.xy-uPointer; float dd=length(dp);
  float push=uTouch*exp(-dd*dd*2.2)*(1.-f);
  pos.xy+=normalize(dp+.0001)*push*.75; pos.z+=push*(aRnd.w*2.2);
  vHeat=push;

  float loose=max(b*(1.-l*.75),f);
  float spin=uTime*(.4+aRnd.w)*loose+aRnd.x*6.28+push*4.;
  vec3 tumble=normalize(vec3(sin(spin),cos(spin*.8+aRnd.y*6.),sin(spin*.6+aRnd.z*6.))+.001);
  vec3 Y=normalize(mix(dir,tumble,clamp(b+f,0.,1.))+.0001);
  vec3 X=normalize(cross(Y,abs(Y.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.)));
  vec3 Z=cross(X,Y);

  float awn=smoothstep(.45,.55,aKind);
  float sc=uSize*(.7+aRnd.w*.6);
  vec3 shape=mix(vec3(.4,1.,.4),vec3(.13,1.5,.13),awn*(1.-b));
  shape=mix(shape,vec3(.24),f);
  sc*=1.-smoothstep(.82,1.,g);
  vec3 lp=position*shape*sc;
  vec3 world=pos+X*lp.x+Y*lp.y+Z*lp.z;
  vec3 gn=normalize(X*normal.x/shape.x+Y*normal.y/shape.y+Z*normal.z/shape.z);
  vN=normalize(mix(gn,en,.62*(1.-b)*(1.-l)));
  vec4 mv=viewMatrix*vec4(world,1.);
  vV=normalize(cameraPosition-world);
  vRnd=aRnd.w; vFlour=f; vKind=awn*(1.-b);
  gl_Position=projectionMatrix*mv;
}`

const fragment = /* glsl */ `
varying vec3 vN, vV;
varying float vRnd, vFlour, vKind, vHeat;
uniform float uDay;
void main(){
  vec3 n=normalize(vN), v=normalize(vV);
  vec3 L=normalize(vec3(-.55,.75,.65)), R=normalize(vec3(.9,.15,-.55));
  float d=max(dot(n,L),0.), r=pow(max(dot(n,R),0.),1.4);
  float s=pow(max(dot(n,normalize(L+v)),0.),38.);
  vec3 gold=mix(vec3(.60,.22,.022),vec3(1.,.50,.075),vRnd);
  gold=mix(gold,vec3(1.,.62,.18),vKind*.5);
  vec3 c=gold*(.07+d*1.05)+vec3(1.,.78,.4)*s*.8+vec3(.95,.62,.10)*r*.6;
  c+=vec3(1.,.55,.12)*vHeat*.7;
  vec3 flour=mix(vec3(.72,.60,.43),vec3(1.05,.97,.84),vRnd)*(.5+.5*d+.25*r);
  c=mix(c,flour,vFlour);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export default function Grains({ onReady }) {
  const mesh = useRef()
  const { viewport, size, camera } = useThree()
  const aspect = size.width / size.height
  const portrait = aspect < 0.85

  const { geometry, material } = useMemo(() => {
    const base = new THREE.SphereGeometry(1, lowPower ? 5 : 7, lowPower ? 4 : 5)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    g.setAttribute('normal', base.attributes.normal)
    const ear = buildEar(COUNT)
    const inst = (a, n) => new THREE.InstancedBufferAttribute(a, n)
    g.setAttribute('aEar', inst(ear.pos, 3))
    g.setAttribute('aDir', inst(ear.dir, 3))
    g.setAttribute('aNor', inst(ear.nor, 3))
    g.setAttribute('aKind', inst(ear.kind, 1))
    g.setAttribute('aRnd', inst(buildRandom(COUNT), 4))
    g.setAttribute('aLogo', inst(new Float32Array(COUNT * 3), 3))
    g.instanceCount = COUNT
    const u = (v) => ({ value: v })
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: u(0), uBurst: u(0), uLogo: u(0), uFlour: u(0), uGather: u(0), uSpin: u(0),
        uEarScale: u(1), uTouch: u(0), uSize: u(0.05), uTilt: u(0.2), uEarPos: u(new THREE.Vector3()),
        uPointer: u(new THREE.Vector2(99, 99)), uSpread: u(new THREE.Vector2(6, 4)), uDrift: u(new THREE.Vector2()),
      },
    })
    return { geometry: g, material: m }
  }, [])

  // Le nom dépend de la police et du format d'écran
  useEffect(() => {
    let alive = true
    const h = 2 * cameraZ(aspect) * Math.tan((camera.fov * Math.PI) / 360)
    const w = h * aspect
    document.fonts
      .load('800 200px "Bricolage Grotesque Variable"', "L'ÉPI D'OR")
      .catch(() => {})
      .then(() => {
        if (!alive) return
        geometry.attributes.aLogo.array.set(buildLogo(COUNT, Math.min(w * 0.88, 9), portrait))
        geometry.attributes.aLogo.needsUpdate = true
        onReady?.()
      })
    material.uniforms.uSpread.value.set(Math.max(w * 0.62, 2.4), h * 0.62)
    // la farine tourbillonne à l'écart du titre
    material.uniforms.uDrift.value.set(portrait ? 0 : w * 0.24, portrait ? h * 0.2 : 0)
    material.uniforms.uEarPos.value.set(portrait ? w * 0.26 : w * 0.2, portrait ? h * 0.15 : 0.05, 0)
    material.uniforms.uTilt.value = portrait ? -0.03 : 0.2
    material.uniforms.uEarScale.value = portrait ? 0.98 : 1.12
    material.uniforms.uSize.value = lowPower ? 0.062 : 0.048
    return () => { alive = false }
  }, [aspect, portrait, geometry, material, camera, onReady])

  const ray = useMemo(() => ({ r: new THREE.Raycaster(), pl: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), v: new THREE.Vector3(), n: new THREE.Vector2() }), [])

  useFrame((state, dt) => {
    const p = store.p
    const u = material.uniforms
    mesh.current.visible = store.warm > 0 || p < T.gather[1] + 0.005
    if (!mesh.current.visible) return
    u.uTime.value += Math.min(dt, 0.05) * (reduced ? 0.15 : 1)
    u.uSpin.value = u.uTime.value * 0.18 + p * 9
    u.uBurst.value = seg(p, ...T.burst)
    u.uLogo.value = seg(p, ...T.logo)
    u.uFlour.value = seg(p, ...T.flour)
    u.uGather.value = seg(p, ...T.gather)
    if (store.pointer.seen) {
      ray.n.set(store.pointer.x, store.pointer.y)
      ray.r.setFromCamera(ray.n, state.camera)
      if (ray.r.ray.intersectPlane(ray.pl, ray.v)) {
        const k = 1 - Math.exp(-dt * 9)
        if (u.uPointer.value.x > 90) u.uPointer.value.set(ray.v.x, ray.v.y)
        u.uPointer.value.x += (ray.v.x - u.uPointer.value.x) * k
        u.uPointer.value.y += (ray.v.y - u.uPointer.value.y) * k
        u.uTouch.value += (1 - u.uTouch.value) * k
      }
    }
  })

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} />
}
