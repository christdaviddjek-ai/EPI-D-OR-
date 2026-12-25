import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { store, seg, T, lowPower, reduced, lerp } from '../store'
import { NOISE } from './glsl'

// Une seule matière va de la pâte crue à la croûte. La grigne dessine un épi : la signature de la maison.
const COMMON = /* glsl */ `
uniform float uTime, uBake, uGrow, uPress, uGlow;
uniform samplerCube uCrust;
uniform vec3 uPressN;
varying vec3 vP;
${NOISE}
float line(float d,float w){return 1.-smoothstep(w*.35,w,d);}
// x : fond de l'entaille, y : lèvres soulevées
vec2 score(vec3 n){
  if(n.y<.05) return vec2(0.);
  vec2 q=n.xz; float az=abs(q.y);
  float body=1.-smoothstep(.56,.66,abs(q.x));
  float reach=.40*sqrt(max(0.,1.-q.x*q.x*2.1));
  float pitch=.235;
  float lx=abs(mod(q.x-az*.95+pitch*.5,pitch)-pitch*.5)*.72;
  float leaf=(1.-smoothstep(reach-.05,reach,az))*smoothstep(.035,.09,az)*body;
  float w=.05*(1.-az*.9);
  float stem=line(az,.034)*(1.-smoothstep(.68,.78,abs(q.x)));
  float core=max(line(lx,w)*leaf,stem);
  float lip=max(line(abs(lx-w*1.15),w*.8)*leaf,line(abs(az-.05),.03)*body*.6);
  float top=smoothstep(.05,.3,n.y);
  return vec2(core,lip*(1.-core))*top;
}`

const SHAPE = /* glsl */ `
vec3 shape(vec3 n){
  float r=1.2*uGrow;
  float wob=snoise(n*1.25+vec3(0.,uTime*.22,0.))*.055*(1.-uBake);
  float lump=snoise(n*1.7+7.)*.022*uBake+snoise(n*7.)*.008*uBake;
  vec3 p=n*(r+wob+lump);
  p.y*=mix(.86,.70,uBake); p.xz*=mix(1.,1.1,uBake);
  vec2 s=score(n)*smoothstep(.12,.75,uBake);
  p+=n*(-.085*s.x+.062*s.y);
  float d=distance(n,uPressN);
  p-=uPressN*exp(-d*d*5.5)*uPress*.62;
  p+=n*exp(-pow(d-.72,2.)*12.)*uPress*.09;
  float fl=-.70*uGrow; p.y=p.y<fl?mix(p.y,fl,.8):p.y;
  return p;
}`

/** Le grain de la croûte est calculé une seule fois dans une cube map : plus net et bien plus léger. */
function bakeCrust(gl) {
  const rt = new THREE.WebGLCubeRenderTarget(lowPower ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam = new THREE.CubeCamera(0.1, 10, rt)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD; ${NOISE}
      void main(){vec3 n=normalize(vD); float b=fbm(n*9.);
      gl_FragColor=vec4(fbm(n*2.4),b,snoise(n*34.)*.7+snoise(n*71.)*.3,snoise(n*3.4+b*.35));}`,
  })
  const scene = new THREE.Scene()
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat)
  scene.add(box)
  cam.update(gl, scene)
  mat.dispose()
  box.geometry.dispose()
  return rt
}

function makeMaterial(crust) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff1d8') })
  const u = {
    uTime: { value: 0 }, uBake: { value: 0 }, uGrow: { value: 1 }, uPress: { value: 0 }, uGlow: { value: 0 }, uCrust: { value: crust },
    uPressN: { value: new THREE.Vector3(0, 0, 1) },
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${SHAPE}`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec3 n0=normalize(position);
        vec3 t1=normalize(cross(n0,abs(n0.x)<.8?vec3(1.,0.,0.):vec3(0.,0.,1.)));
        vec3 t2=cross(n0,t1);
        const float E=.011;
        vec3 P0=shape(n0);
        vec3 P1=shape(normalize(n0+t1*E));
        vec3 P2=shape(normalize(n0+t2*E));
        vec3 objectNormal=normalize(cross(P1-P0,P2-P0));
        if(dot(objectNormal,n0)<0.) objectNormal=-objectNormal;
        vP=n0;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=P0;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;\n${COMMON}`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 bn=normalize(vP);
        vec2 sc=score(bn);
        float open=smoothstep(.12,.75,uBake);
        vec4 tx=textureCube(uCrust,bn);
        float n1=tx.r, n2=tx.g, n3=tx.b;
        vec3 raw=vec3(.86,.70,.48)+n2*.03;
        vec3 gold=vec3(.66,.285,.065), brown=vec3(.245,.075,.018), pale=vec3(.88,.56,.24);
        float dark=clamp(.38+n1*.55+n2*.28+sc.y*.55-bn.y*.12,0.,1.);
        vec3 crust=mix(gold,brown,dark);
        crust*=1.+n3*.10;
        // farine restée dans les creux du banneton
        float rings=smoothstep(-.1,.75,sin(length(bn.xz)*46.+n1*1.6));
        float dust=rings*smoothstep(-.35,.35,n2+.12)*smoothstep(-.05,.45,bn.y)*(1.-sc.y*.8);
        crust=mix(crust,vec3(.88,.77,.61),dust*.52);
        crust=mix(crust,pale*(.86+n2*.35),sc.x*.92);
        // la coloration avance par plaques, comme au four
        float front=smoothstep(0.,1.,clamp(uBake*1.55-.35+n1*.35+sc.y*.2,0.,1.));
        vec3 mid=vec3(.86,.53,.19);
        vec3 col=front<.5?mix(raw,mid,front*2.):mix(mid,crust,front*2.-1.);
        diffuseColor.rgb=mix(col,mix(raw,pale,uBake),sc.x*open*.35);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(.62,mix(.5,.82,clamp(dust+sc.x,0.,1.)),front);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 t1=normalize(cross(bn,abs(bn.x)<.8?vec3(1.,0.,0.):vec3(0.,0.,1.))), t2=cross(bn,t1);
          const float E=.006;
          vec2 k=vec2(.017*front,.0055*front+sc.x*.012*open+.0006);
          float h0=dot(tx.gb,k);
          float h1=dot(textureCube(uCrust,bn+t1*E).gb,k), h2=dot(textureCube(uCrust,bn+t2*E).gb,k);
          normal=normalize(normal-normalMatrix*(t1*(h1-h0)+t2*(h2-h0))/E);
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float crack=1.-smoothstep(0.,.05,abs(tx.a));
        crack*=smoothstep(.0,.5,n1+.25);
        totalEmissiveRadiance+=vec3(3.2,.75,.08)*(crack*.55+sc.x*.5)*uGlow*(.75+.25*sin(uTime*7.+n1*9.));`)
  }
  m.userData.u = u
  return m
}

export default function Bread() {
  const group = useRef()
  const gl = useThree((s) => s.gl)
  const material = useMemo(() => makeMaterial(bakeCrust(gl).texture), [gl])
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(1, lowPower ? 180 : 340, lowPower ? 120 : 220)
    return g
  }, [])
  const tmp = useMemo(() => ({
    r: new THREE.Raycaster(), n: new THREE.Vector2(), s: new THREE.Sphere(new THREE.Vector3(), 1.15),
    hit: new THREE.Vector3(), press: 0, vel: 0, spin: 0,
  }), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.04)
    const p = store.p
    const g = group.current
    const u = material.userData.u
    g.visible = store.warm > 0 || p > T.gather[0] + 0.03
    if (!g.visible) return

    const born = seg(p, T.gather[0] + 0.045, T.gather[1])
    const proof = seg(p, ...T.proof)
    const bake = seg(p, ...T.bake)
    const out = seg(p, ...T.ovenOut)
    const portrait = state.size.width / state.size.height < 0.85

    u.uTime.value += dt * (reduced ? 0.2 : 1)
    u.uBake.value = bake
    u.uGrow.value = lerp(0.9, 1.06, proof)
    u.uGlow.value = Math.sin(Math.PI * seg(p, T.bake[0] + 0.02, T.ovenOut[1])) ** 1.5

    tmp.spin += dt * (reduced ? 0 : 0.16) * (0.35 + out)
    // Four : le pain bascule vers nous pour montrer sa grigne
    const tilt = lerp(lerp(0.1, 0.62, seg(p, T.ovenIn[0], T.bake[0] + 0.05)), portrait ? 1.0 : 0.95, out)
    g.rotation.set(tilt, 0, 0)
    g.children[0].rotation.y = tmp.spin + p * 3.2
    g.scale.setScalar(Math.max(0.001, born) * lerp(1, portrait ? 0.86 : 1.0, out))
    g.position.y = lerp(0, portrait ? 0.55 : 0.32, out)

    // La pâte s'enfonce sous le doigt et revient en ressort
    let want = 0
    if (store.pointer.seen && born > 0.9 && bake < 0.25) {
      tmp.n.set(store.pointer.x, store.pointer.y)
      tmp.r.setFromCamera(tmp.n, state.camera)
      if (tmp.r.ray.intersectSphere(tmp.s, tmp.hit)) {
        want = (store.pointer.down ? 1 : 0.42) * (1 - bake * 4)
        g.children[0].worldToLocal(tmp.hit).normalize()
        const k = tmp.press < 0.05 ? 1 : 1 - Math.exp(-dt * 12)
        u.uPressN.value.lerp(tmp.hit, k).normalize()
      }
    }
    tmp.vel += ((want - tmp.press) * 95 - tmp.vel * 8.5) * dt
    tmp.press += tmp.vel * dt
    u.uPress.value = tmp.press
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
    </group>
  )
}
