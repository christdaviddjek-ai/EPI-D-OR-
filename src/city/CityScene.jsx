import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lowPower, reduced, store } from '../store'
import { Instances } from '../shop/Products'
import { hash, smooth } from '../shop/sculpt'
import { SHOP, BASILICA, LAKES, ROADS_GLSL, houses, palms, lamps, palmGeometry, basilicaGeometry, shopFront, shopSign } from './cityData'

export const city = { q: 0, warm: 4 }

const U = {
  uTime: { value: 0 },
  uOff: { value: 0 },
  uFlood: { value: 1 },
  uPx: { value: 1 },
  uFlip: { value: 0 },
  uMirror: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uShop: { value: new THREE.Vector3(SHOP[0], 0.45, SHOP[2] + 0.75) },
}

// Tout l'éclairage est calculé ici : la lune, la lueur de la ville, et la boutique qui reste allumée.
const LIGHT = /* glsl */ `
uniform float uTime,uOff,uFlood,uFlip; uniform vec3 uShop;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float cityOn(vec2 p,float jit){
  float order=1.-clamp(length(p-uShop.xz)/27.,0.,1.);
  return 1.-smoothstep(-.03,.03,uOff*1.12-order-jit*.16);
}
vec3 night(vec3 a,vec3 n,vec3 p){
  vec3 c=a*(vec3(.030,.042,.095)+vec3(.13,.17,.33)*max(dot(n,normalize(vec3(-.55,.7,.4))),0.));
  c+=a*vec3(.34,.17,.05)*.55*cityOn(p.xz,0.);
  vec3 l=uShop-p; float d=length(l);
  c+=a*vec3(1.9,1.15,.34)*(max(dot(n,l/d),0.)*.8+.2)/(1.+d*d*1.5);
  return c;
}
// Même couleur pour la brume et le bas du ciel : l'horizon se fond
vec3 horizon(){return mix(vec3(.016,.026,.066),vec3(.080,.062,.092),(1.-uOff)*.8);}
vec3 halo(vec3 d){return vec3(.15,.10,.06)*exp(-(1.-dot(d,normalize(vec3(0.,1.6,-10.)-cameraPosition)))*34.)*uFlood;}
vec3 haze(vec3 c,vec3 p){
  float d=distance(p,cameraPosition);
  return mix(c,horizon()+halo(normalize((p-cameraPosition)*vec3(1.,uFlip>.5?-1.:1.,1.))),1.-exp(-d*d*.0013));
}`

const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`

const solidMaterial = (kind) =>
  new THREE.ShaderMaterial({
    uniforms: U,
    vertexColors: kind !== 'house',
    side: kind === 'palm' ? THREE.DoubleSide : THREE.FrontSide,
    defines: { [`IS_${kind.toUpperCase()}`]: 1 },
    vertexShader: /* glsl */ `
      varying vec3 vN,vP,vC,vL,vS,vLN; varying float vSeed; uniform float uFlip;
      #ifdef IS_STONE
        attribute float aK; varying float vK;
      #endif
      #ifdef IS_PALM
        varying vec2 vUv;
      #endif
      void main(){
        #ifdef IS_STONE
          vK=aK;
        #endif
        #ifdef IS_PALM
          vUv=uv;
        #endif
        vec3 c=vec3(1.);
        #ifdef USE_COLOR
          c*=color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          c*=instanceColor;
        #endif
        mat4 m=modelMatrix; vec3 s=vec3(1.); vSeed=0.;
        #ifdef USE_INSTANCING
          m=modelMatrix*instanceMatrix;
          s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vSeed=fract(instanceMatrix[3].x*7.31+instanceMatrix[3].z*3.17);
        #endif
        vC=c; vS=s; vL=position*s; vLN=normal;
        vN=normalize(mat3(m)*(normal/(s*s)));
        vec4 w=m*vec4(position,1.); vP=w.xyz;
        // Dans le reflet, la lumière se calcule comme à l'endroit
        if(uFlip>.5){vN.y=-vN.y;vP.y=-vP.y;}
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN,vP,vC,vL,vS,vLN; varying float vSeed; ${LIGHT}
      #ifdef IS_PALM
        varying vec2 vUv;
      #endif
      #ifdef IS_STONE
        varying float vK;
        vec3 ringLamp(vec3 p,vec3 n,vec2 c,float r,float y){
          vec2 q=p.xz-c; vec3 l=vec3(c+normalize(q+1e-4)*r,y).xzy-p; float d=length(l);
          return vec3(1.55,.98,.48)*(max(dot(n,l/d),0.)*.85+.15)/(1.+d*d*9.);
        }
      #endif
      void main(){
        #ifdef IS_PALM
          if(vUv.x>=0.){float e=abs(vUv.x*2.-1.); if(e>.1&&fract(vUv.y*19.-e*1.5)>.62) discard;}
        #endif
        vec3 n=normalize(vN);
        if(!gl_FrontFacing) n=-n;
        vec3 c=night(vC,n,vP);
        #ifdef IS_HOUSE
          if(abs(vLN.y)<.5){
            float u=(abs(vLN.x)>.5?vL.z:vL.x)+4.; float y=vL.y+vS.y*.5;
            vec2 g=vec2(u/.135,(y-.03)/.15); vec2 id=floor(g), f=fract(g);
            float w=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8)*step(y,vS.y-.03);
            float r=h21(id+vec2(vSeed*91.,abs(vLN.x)*7.+sign(vLN.x+vLN.z)));
            float on=step(.42,r)*cityOn(vP.xz,h21(id.yx+vSeed*37.)-.5);
            vec3 tone=mix(vec3(1.5,.72,.2),vec3(1.35,1.05,.62),h21(id+vSeed));
            c=mix(c,vec3(.012,.016,.03),w*.8)+tone*w*on;
          } else c*=.75;
        #endif
        #ifdef IS_STONE
          vec3 p=vL; float th=atan(p.x,p.z);
          vec3 warm=vec3(1.42,.92,.44);
          vec3 add=vec3(0.);
          if(vK<.5){
            // lampes sous les plafonds : elles éclairent les murs et découpent les colonnes
            add+=vC*ringLamp(p,n,vec2(0.),2.06,1.)*step(p.y,1.36)*2.6;
            add+=vC*ringLamp(p,n,vec2(0.,3.9),3.9,.86)*step(p.y,1.24)*1.35;
            // projecteurs posés au sol, visant vers le haut
            float d=length(p.xz); vec2 o=d<2.75?p.xz/max(d,.001):vec2(0.,1.);
            float face=max(dot(n,normalize(vec3(o.x,-.28,o.y))),0.);
            // deux spots par travée : la lumière monte en taches le long des fûts
            float bay=d<2.75?th*24.:atan(p.x,3.9-p.z)*22.;
            float spot=.55+.45*cos(bay);
            add+=vC*warm*(.05+face*face*1.05)*(.16+1.15*exp(-p.y*1.9)*(.45+.75*spot));
            // ombre portée sous les corniches
            add*=1.-.55*smoothstep(.86,1.08,p.y)*(1.-smoothstep(1.09,1.12,p.y))*step(d,2.75);
            // le tambour a ses propres projecteurs, sur la terrasse
            if(p.y>1.36&&d<1.75) add+=vC*warm*face*1.35*exp(-(p.y-1.38)*1.7);
            float grain=h21(floor(vec2(th*90.,p.y*52.)));
            add*=.93+.12*grain;
          } else if(vK<1.5||vK>3.5){
            // coupole : tôles claires, joints horizontaux, faisceaux qui s'épuisent vers le haut
            float small=step(3.5,vK);
            float h=small>.5?(p.y-1.5)/.6:(p.y-2.15)/1.9;
            float rows=small>.5?p.y*17.:p.y*30.;
            float px=fwidth(rows); float joint=smoothstep(.10+px,.10-px*.5,abs(fract(rows)-.5)*-1.+.5)*(1.-smoothstep(.25,.7,px));
            float tile=h21(vec2(floor(rows),floor((th/6.2832+.5)*24.)+small*9.));
            float beam=.62+.38*pow(.5+.5*cos(th*12.),2.);
            vec3 cool=mix(vec3(1.22,.92,.55),vec3(.60,.74,.95),smoothstep(0.,.9,h));
            float front=.45+.55*max(dot(n,normalize(vec3(-.35,.15,1.))),0.);
            add+=vC*cool*beam*front*(.13+1.2*exp(-h*2.1))*(.88+.2*tile)*(1.-joint*.42);
          } else if(vK<2.5){
            // vitraux : bleus et ors, éclairés de l'intérieur
            vec2 g=vec2(th*62.,p.y*30.); float r=h21(floor(g));
            vec3 gl=mix(vec3(.05,.22,.85),vec3(.10,.62,.95),step(.45,r)); gl=mix(gl,vec3(1.35,.72,.18),step(.78,r));
            float lead=step(.1,fract(g.x))*step(.1,fract(g.y));
            c*=.15; add+=gl*(.25+.55*r)*lead;
          } else {
            float s=pow(max(dot(n,normalize(vec3(-.2,-.25,1.))),0.),3.);
            add+=vC*vec3(1.35,.95,.42)*(.42+1.1*s);
          }
          c+=add*uFlood;
        #endif
        gl_FragColor=vec4(haze(c,vP),1.);
        ${OUT}
      }`,
  })

const groundMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: /* glsl */ `
      varying vec3 vP; uniform sampler2D uMirror; uniform vec2 uRes; ${LIGHT} ${ROADS_GLSL}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
      float pool(vec2 q,float gap){q.x=(fract(q.x/gap)-.5)*gap;return exp(-dot(q,q)*5.5);}
      void main(){
        vec2 p=vP.xz;
        float r=roads(p), lk=lakes(p);
        float n=h21(floor(p*22.));
        vec3 a=mix(vec3(.10,.125,.055),vec3(.17,.13,.075),h21(floor(p*1.2)))*(.8+n*.4);
        // esplanade de marbre et parvis de la boutique
        float plaza=1.-smoothstep(-.03,.03,length(p-vec2(0.,-6.1))-3.65);
        
        float court=1.-smoothstep(-.02,.02,max(abs(p.x-uShop.x)-1.15,abs(p.y-uShop.z-.15)-.5));
        a=mix(a,vec3(.36,.30,.23)*(.86+.14*step(.5,fract(p.x*4.))*step(.5,fract(p.y*4.))),court);
        float road=1.-smoothstep(-.02,.02,r);
        a=mix(a,vec3(.105,.105,.115)*(.92+n*.16),road);
        vec2 pc=p-vec2(0.,-6.1); float pr=length(pc);
        float slab=.86+.14*step(.5,fract(pr*3.2))-.10*smoothstep(.06,.0,abs(fract(atan(pc.x,pc.y)*3.82)-.5)*pr*.3);
        a=mix(a,vec3(.44,.37,.30)*slab*(.94+n*.1),plaza); road*=1.-plaza;
        float dash=step(abs(p.x),.02)*step(.5,fract(p.y*1.4))*step(-4.,p.y)+step(abs(p.y-7.6),.02)*step(.5,fract(p.x*1.4))*step(1.1,abs(p.x));
        a+=vec3(.38)*dash*road;
        vec3 c=night(a,vec3(0.,1.,0.),vP);
        float on=cityOn(p,0.);
        float glow=pool(vec2(p.y+3.2-.775+.775,abs(p.x)-1.0),1.55)*step(-1.9,p.y);
        glow+=pool(vec2(p.x+23.+.85,p.y-6.95),1.7)*step(1.4,abs(p.x));
        c+=(a+.03)*vec3(2.1,1.15,.4)*glow*on*(1.-plaza*.7);
        // la basilique éclaire son parvis
        float bd=length(p-vec2(0.,-10.));
        c+=a*vec3(1.25,.80,.42)*uFlood*(exp(-max(bd-2.9,0.)*1.1)*1.1+plaza*.22+exp(-abs(length(p-vec2(0.,-6.1))-3.9)*2.6)*.7);
        // les lacs
        float w=1.-smoothstep(-.03,.03,lk);
        if(w>0.){
          float dist=distance(vP,cameraPosition);
          vec2 q=p*vec2(2.6,7.); float t=uTime*.35;
          float wx=vn(q+vec2(t,-t))+.5*vn(q*2.3-vec2(t*1.3,t))-.75, wy=vn(q*1.4+vec2(-t,t*1.2)+7.)-.5;
          float amp=.028/(1.+dist*.16);
          vec2 uv=gl_FragCoord.xy/uRes+vec2(wx*amp*.55,wy*amp*2.2);
          vec3 v=normalize(cameraPosition-vP);
          float fres=.16+.84*pow(1.-max(v.y,0.),3.);
          vec3 wat=vec3(.006,.014,.032)+texture2D(uMirror,uv).rgb*fres*.92;
          wat+=vec3(.5,.62,.9)*.05*smoothstep(.62,1.,vn(q*3.1+t))*fres;
          c=mix(c,wat,w);
        }
        gl_FragColor=vec4(haze(c,vP),1.);
        ${OUT}
      }`,
  })

const skyMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vD; uniform float uFlip; void main(){vD=position;vec3 q=position;if(uFlip>.5)q.y=-q.y;vec4 p=projectionMatrix*viewMatrix*vec4(q+cameraPosition,1.);gl_Position=p.xyww;}',
    fragmentShader: /* glsl */ `
      varying vec3 vD; ${LIGHT}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
      float fbm(vec2 p){return vn(p)*.52+vn(p*2.1+3.)*.27+vn(p*4.3+9.)*.14+vn(p*8.7)*.07;}
      void main(){
        vec3 d=normalize(vD); float y=max(d.y,0.);
        vec3 low=horizon();
        vec3 c=mix(low,vec3(.010,.024,.088),smoothstep(0.,.36,y));
        // halo des projecteurs autour de la basilique
        c+=halo(d);
        // les étoiles sortent quand la ville s'éteint
        vec2 g=vec2(atan(d.x,-d.z)*46.,d.y*52.); vec2 id=floor(g); float r=h21(id);
        vec2 o=vec2(h21(id+3.),h21(id+9.))*.7+.15;
        float s=smoothstep(.12,.0,length(fract(g)-o))*step(.86,r);
        c+=vec3(.75,.85,1.1)*s*(.35+.65*uOff)*(.65+.35*sin(uTime*(1.+r*2.)+r*40.))*smoothstep(.02,.2,y);
        // nuages éclairés par la lune et, dessous, par la ville
        vec2 cp=d.xz/(y+.16)*1.15+vec2(uTime*.006,0.);
        float cl=smoothstep(.47,.86,fbm(cp))*smoothstep(.015,.16,y), edge=fbm(cp+vec2(-.16,.1));
        vec3 cloud=mix(vec3(.030,.042,.090),vec3(.17,.21,.34),smoothstep(.72,.35,edge))+vec3(.075,.045,.03)*(1.-uOff)*(1.-y);
        c=mix(c,cloud,cl*.8);
        // la lune
        vec3 mo=normalize(vec3(-.165,.262,-.95)); float md=distance(d,mo);
        c+=vec3(.92,.88,.76)*(.7+.3*vn((d.xy-mo.xy)*130.+4.))*smoothstep(.0165,.0145,md)*(1.-cl*.75)+vec3(.10,.13,.22)*exp(-md*9.);
        gl_FragColor=vec4(c,1.);
        ${OUT}
      }`,
  })

const VERT = lowPower ? 0.8 : 1

/** Réverbères, phares des voitures, et les yeux des crocodiles dans les lacs. */
function Glows() {
  const { geo, mat } = useMemo(() => {
    const pos = [], col = [], size = [], go = []
    lamps().forEach((p) => { pos.push(...p); col.push(1.9, 1.05, 0.36); size.push(0.3); go.push(0, 0) })
    for (let i = 0; i < 26; i++) {
      const dir = i % 2 ? 1 : -1
      const lane = i % 4 < 2
      const start = hash(i) * 30
      for (const s of [-0.055, 0.055]) {
        // vers nous : phares blancs ; en s'éloignant : feux rouges
        pos.push(lane ? dir * 0.45 + s : start, 0.09, lane ? start : 7.6 + dir * 0.32 + s)
        const red = lane && dir < 0
        col.push(...(red ? [1.8, 0.12, 0.05] : [1.9, 1.7, 1.3]))
        size.push(0.17)
        go.push(lane ? 1 : 2, dir * (0.9 + hash(i + 50) * 0.8))
      }
    }
    LAKES.slice(0, 2).forEach(([x, z, rx], k) => {
      for (let i = 0; i < 3; i++) {
        const ex = x + (hash(i + k * 5) - 0.5) * rx, ez = z + (hash(i + 20 + k * 5) - 0.3) * 1.2
        for (const s of [-0.035, 0.035]) { pos.push(ex + s, 0.045, ez); col.push(0.55, 1.4, 0.25); size.push(0.075); go.push(3, i + k * 1.7) }
      }
    })
    const g = new THREE.BufferGeometry()
    const set = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k))
    set('position', pos, 3); set('aCol', col, 3); set('aSize', size, 1); set('aGo', go, 2)
    const m = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aCol; attribute float aSize; attribute vec2 aGo; uniform float uPx; varying vec3 vC; ${LIGHT}
        void main(){
          vec3 p=position; float k=1.;
          if(aGo.x==1.){p.z=mod(p.z+uTime*aGo.y,20.)-4.; k=cityOn(p.xz,0.)*smoothstep(-2.2,-1.2,p.z)*smoothstep(16.,15.,p.z);}
          else if(aGo.x==2.){p.x=mod(p.x+uTime*aGo.y,40.)-20.; k=cityOn(p.xz,0.)*smoothstep(20.,18.,abs(p.x));}
          else if(aGo.x==3.) k=step(.06,fract(uTime*.17+aGo.y*.37))*uOff;
          else k=cityOn(p.xz,h21(p.xz)-.5);
          vC=aCol*k;
          vec4 mv=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=k<.01?0.:max(1.5,aSize*uPx*projectionMatrix[1][1]/-mv.z);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; void main(){float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*9.)*1.2+exp(-d*d*60.);
        gl_FragColor=vec4(vC,a*smoothstep(1.,.7,d)); ${OUT}}`,
    })
    return { geo: g, mat: m }
  }, [])
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

function Shop() {
  const front = useMemo(shopFront, [])
  const sign = useMemo(() => shopSign(), [])
  const wall = useMemo(() => {
    const m = solidMaterial('plain')
    m.vertexColors = false
    return m
  }, [])
  const awning = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 8
    const g = c.getContext('2d')
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fff6df' : '#c5d418'; g.fillRect(i * 32, 0, 32, 8) }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const badge = useRef()
  useFrame((_, dt) => { if (!reduced) badge.current.rotation.y += Math.min(dt, 0.05) * 0.7 })
  const ear = [[0, 0.12, 0], [-0.07, 0.03, 0.55], [0.07, 0.03, -0.55], [-0.07, -0.07, 0.55], [0.07, -0.07, -0.55]]
  return (
    <group position={SHOP}>
      <mesh material={wall} position={[0, 0.36, 0]}><boxGeometry args={[1.7, 0.72, 1]} /></mesh>
      <mesh position={[0, 0.27, 0.503]}><planeGeometry args={[1.62, 0.54]} /><meshBasicMaterial map={front} /></mesh>
      <mesh position={[0, 0.7, 0.53]}><boxGeometry args={[1.74, 0.2, 0.05]} /><meshBasicMaterial color="#d3e21c" /></mesh>
      <mesh position={[0, 0.7, 0.558]}><planeGeometry args={[1.08, 0.2]} /><meshBasicMaterial map={sign} /></mesh>
      <mesh position={[0, 0.535, 0.64]} rotation={[-1.05, 0, 0]}><planeGeometry args={[1.7, 0.27]} /><meshBasicMaterial map={awning} side={THREE.DoubleSide} /></mesh>
      <group ref={badge} position={[0, 1.07, 0.3]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.23, 0.23, 0.045, 40]} /><meshBasicMaterial color="#d3e21c" /></mesh>
        {[1, -1].map((s) => (
          <group key={s} position={[0, 0, s * 0.026]}>
            {ear.map(([x, y, r], i) => (
              <mesh key={i} position={[x, y, 0]} rotation={[0, 0, r]} scale={[0.034, 0.064, 0.008]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color="#11120b" /></mesh>
            ))}
            <mesh position={[0, -0.06, 0]}><boxGeometry args={[0.012, 0.26, 0.008]} /><meshBasicMaterial color="#11120b" /></mesh>
          </group>
        ))}
      </group>
      <mesh material={wall} position={[0, 0.79, 0.3]}><boxGeometry args={[0.03, 0.14, 0.03]} /></mesh>
      {/* Deux tables en terrasse */}
      {[-1.02, 1.02].map((x) => (
        <group key={x} position={[x, 0, 0.95]}>
          <mesh material={wall} position={[0, 0.17, 0]}><cylinderGeometry args={[0.11, 0.11, 0.015, 20]} /></mesh>
          <mesh material={wall} position={[0, 0.085, 0]}><cylinderGeometry args={[0.012, 0.03, 0.17, 8]} /></mesh>
          {[-0.17, 0.17].map((o) => <mesh key={o} material={wall} position={[o, 0.05, 0.02]}><cylinderGeometry args={[0.045, 0.045, 0.1, 12]} /></mesh>)}
        </group>
      ))}
    </group>
  )
}

// Vol de la caméra : grand large, passage au-dessus des lacs, puis la boutique
const path = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
const EYE = path([[-3.35, 0.62, 6.75], [-2.7, 1.0, 1.4], [-4.6, 4.6, 5.6], [-3.0, 3.3, 13.0], [1.15, 0.72, 9.75]])
const AIM = path([[-0.55, 1.55, -10], [0, 2.0, -10], [0, 1.0, -5.5], [0.6, 0.9, 1], [1.45, 0.98, 5.6]])
const EYE_P = path([[-3.35, 0.7, 7.0], [-3.0, 1.1, 3.4], [-4.4, 6.0, 9.5], [-1.4, 4.0, 15.5], [2.1, 0.9, 10.6]])
const AIM_P = path([[-0.3, 1.2, -10], [0, 1.5, -10], [0, 0.6, -5.5], [1, 0.6, 1], [2.5, 0.28, 5.6]])

function Flight({ mirrored, hidden }) {
  const rt = useMemo(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }), [])
  useEffect(() => () => rt.dispose(), [rt])
  const aim = useMemo(() => new THREE.Vector3(), [])
  const eased = useRef(null)
  const sway = useRef([0, 0])
  useFrame((s, delta) => {
    const dt = Math.min(delta, 0.05)
    if (city.warm > 0) city.warm--
    if (eased.current === null || reduced) eased.current = city.q
    eased.current += (city.q - eased.current) * (1 - Math.exp(-dt * 6))
    const q = eased.current
    U.uTime.value += reduced ? 0 : dt
    U.uPx.value = s.size.height * s.gl.getPixelRatio() * 0.5 * VERT
    U.uOff.value = smooth(0.2, 0.74, q)
    U.uFlood.value = 1 - smooth(0.52, 0.7, q) * 0.97
    const portrait = s.size.width / s.size.height < 0.85
    const t = smooth(0.02, 0.92, q)
    const k = 1 - Math.exp(-dt * 3)
    sway.current[0] += ((reduced ? 0 : store.pointer.x) - sway.current[0]) * k
    sway.current[1] += ((reduced ? 0 : store.pointer.y) - sway.current[1]) * k
    const near = 1 - t * 0.75
    ;(portrait ? EYE_P : EYE).getPoint(t, s.camera.position)
    ;(portrait ? AIM_P : AIM).getPoint(t, aim)
    s.camera.position.x += sway.current[0] * 0.8 * near
    s.camera.position.y += sway.current[1] * 0.35 * near
    const fov = portrait ? 50 : 36
    if (s.camera.fov !== fov) { s.camera.fov = fov; s.camera.updateProjectionMatrix() }
    s.camera.lookAt(aim)

    // Reflet : la ville est retournée sous le sol et dessinée à part, tant que le lac est à l'image
    const dpr = s.gl.getPixelRatio()
    U.uRes.value.set(s.size.width * dpr, s.size.height * dpr)
    if (t < 0.82 || city.warm > 0) {
      const k2 = lowPower ? 0.4 : 0.5
      rt.setSize(Math.round(U.uRes.value.x * k2), Math.round(U.uRes.value.y * k2))
      const tone = s.gl.toneMapping
      s.gl.toneMapping = THREE.NoToneMapping
      U.uMirror.value = null
      U.uFlip.value = 1
      mirrored.current.scale.y = -1
      hidden.current.visible = false
      s.gl.setRenderTarget(rt)
      s.gl.render(s.scene, s.camera)
      s.gl.setRenderTarget(null)
      hidden.current.visible = true
      mirrored.current.scale.y = 1
      U.uFlip.value = 0
      s.gl.toneMapping = tone
    }
    U.uMirror.value = rt.texture
    s.gl.render(s.scene, s.camera)
  }, 1)
  return null
}

function Town() {
  const m = useMemo(() => ({
    box: new THREE.BoxGeometry(1, 1, 1), palm: palmGeometry(), basilica: basilicaGeometry(), sky: new THREE.SphereGeometry(50, 32, 20),
    house: solidMaterial('house'), leaf: solidMaterial('palm'), stone: solidMaterial('stone'), ground: groundMaterial(), air: skyMaterial(),
    houses: houses(), palms: palms(),
  }), [])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose?.()), [m])
  const mirrored = useRef()
  const hidden = useRef()
  return (
    <>
      <group ref={mirrored}>
      <mesh geometry={m.sky} material={m.air} frustumCulled={false} renderOrder={-1} />
      <Instances geo={m.box} items={m.houses}><primitive object={m.house} attach="material" /></Instances>
      <Instances geo={m.palm} items={m.palms}><primitive object={m.leaf} attach="material" /></Instances>
      <mesh geometry={m.basilica} material={m.stone} position={BASILICA} />
      </group>
      <group ref={hidden}>
        <mesh material={m.ground} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[140, 140]} /></mesh>
        <Shop />
        <Glows />
      </group>
      <Flight mirrored={mirrored} hidden={hidden} />
    </>
  )
}

export default function CityScene({ active }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, lowPower ? 1.5 : 1.6]}
      camera={{ position: [0, 6.4, 17.5], fov: 36, near: 0.1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      style={{ pointerEvents: 'none' }}
    >
      <Town />
    </Canvas>
  )
}
