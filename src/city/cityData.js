import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hash } from '../shop/sculpt'

// Maquette libre de Yamoussoukro : la basilique, les larges avenues et les lacs, sans prétendre être un plan.
export const SHOP = [2.55, 0, 5.6]
export const BASILICA = [0, 0, -10]
const NS = [[0, 1.05], [-7, 0.45], [7, 0.45], [-14, 0.4], [14, 0.4]] // avenues nord-sud : x, demi-largeur
const EW = [[7.6, 0.75], [14, 0.4], [-19, 0.4]] // avenues est-ouest : z, demi-largeur
export const LAKES = [[-10.4, 3.9, 2.4, 2.1], [-3.75, 1.7, 2.45, 3.6], [10.6, -5.2, 2.4, 2.8]] // x, z, rx, rz

const inLake = (x, z, m = 0.45) => LAKES.some(([a, b, rx, rz]) => ((x - a) / (rx + m)) ** 2 + ((z - b) / (rz + m)) ** 2 < 1)
const onRoad = (x, z, m) => NS.some(([a, w]) => Math.abs(x - a) < w + m) || EW.some(([b, w]) => Math.abs(z - b) < w + m)
const nearBasilica = (x, z) => Math.hypot(x, z + 9) < 7.4
const nearView = (x, z) => x > -5.6 && x < -1 && z > 4.4 && z < 8 // la rive d'où l'on regarde
const nearShop = (x, z) => (Math.abs(x - SHOP[0]) < 1.5 && Math.abs(z - SHOP[2]) < 1.3) || (Math.abs(x) < 4.6 && z > 6.2 && z < 15)

const glsl = (rows) => rows.map(([a, w]) => [a.toFixed(2), w.toFixed(2)])
export const ROADS_GLSL = `
float roads(vec2 p){float d=1e3;
${glsl(NS).map(([a, w]) => `d=min(d,abs(p.x-(${a}))-${w});`).join('')}
${glsl(EW).map(([b, w]) => `d=min(d,abs(p.y-(${b}))-${w});`).join('')}
return d;}
float lakes(vec2 p){float d=1e3;
${LAKES.map((l) => { const [a, b, rx, rz] = l.map((v) => v.toFixed(2)); return `d=min(d,(length((p-vec2(${a},${b}))/vec2(${rx},${rz}))-1.)*${Math.min(l[2], l[3]).toFixed(2)});` }).join('')}
return d;}`

export function houses() {
  const out = []
  let i = 0
  for (let x = -24; x <= 24; x += 0.86)
    for (let z = -24; z <= 17; z += 0.86) {
      i++
      const px = x + (hash(i) - 0.5) * 0.22
      const pz = z + (hash(i + 7000) - 0.5) * 0.22
      if (onRoad(px, pz, 0.38) || inLake(px, pz) || nearBasilica(px, pz) || nearShop(px, pz) || nearView(px, pz) || hash(i + 300) > 0.8) continue
      const tall = hash(i + 90) > 0.94 && Math.abs(px) > 5 ? 0.75 : 0
      const h = 0.22 + hash(i + 40) * 0.3 + tall
      out.push({ p: [px, h / 2, pz], s: [0.42 + hash(i + 11) * 0.28, h, 0.42 + hash(i + 12) * 0.28], c: ['#c9b08c', '#b78f6c', '#d8cbb2', '#a89a8a', '#c07f5a'][i % 5] })
    }
  return out
}

export function palms() {
  const out = []
  const add = (x, z) => {
    // On garde la vue libre depuis la rive sud jusqu'à la basilique
    if (x > -5.2 && x < -0.9 && (z > 4.3 || z < -0.6 || x > -2.6) && z < 8) return
    if (x > 0 && z > 4.4) return // le couloir de la caméra devant la boutique
    if (nearBasilica(x, z) || inLake(x, z, 0.1) || Math.hypot(x - SHOP[0], z - SHOP[2]) < 1.25) return
    const k = out.length
    out.push({ p: [x, 0, z], r: [0, hash(k) * 6, (hash(k + 9) - 0.5) * 0.16], s: 0.75 + hash(k + 3) * 0.45, c: hash(k + 5) > 0.5 ? '#3f5c30' : '#2f4c2a' })
  }
  for (let z = -3.2; z < 15; z += 1.55) for (const s of [-1, 1]) if (Math.abs(z - 7.6) > 1.1) add(s * 1.32, z)
  LAKES.forEach(([a, b, rx, rz]) => {
    for (let k = 0; k < 15; k++) {
      const t = (k / 15) * 6.283
      add(a + Math.cos(t) * (rx + 0.25), b + Math.sin(t) * (rz + 0.25))
    }
  })
  return out
}

/** Réverbères et phares. order : les plus loin de la boutique s'éteignent d'abord (calculé dans le shader). */
export function lamps() {
  const p = []
  for (let z = -3.2; z < 16; z += 1.55) p.push([-1.12, 0.62, z + 0.77], [1.12, 0.62, z + 0.77])
  for (const [a, w] of NS.slice(1)) for (let z = -23; z < 17; z += 1.7) p.push([a + w, 0.5, z])
  for (const [b, w] of EW) for (let x = -23; x < 24; x += 1.7) if (Math.abs(x) > 1.4) p.push([x, 0.5, b - w])
  return p.filter(([x, , z]) => !nearBasilica(x, z) && Math.hypot(x - SHOP[0], z - SHOP[2]) > 2.1)
}

function bag(keep = []) {
  const parts = []
  const o = new THREE.Object3D()
  const b = { k: 0 } // k : matière (0 pierre, 1 coupole, 2 vitrail, 3 dorure)
  b.add = (geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    o.position.set(...pos)
    o.rotation.set(...rot)
    o.scale.set(...scale)
    o.updateMatrix()
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(o.matrix)
    const n = g.attributes.position.count
    const c = new THREE.Color(color)
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(a, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(b.k), 1))
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aK', ...keep].includes(k)) g.deleteAttribute(k)
    parts.push(g)
  }
  b.done = () => mergeGeometries(parts)
  return b
}

/** Palmier : tronc courbé et palmes retombantes ; les folioles sont découpées dans le shader avec les uv. */
export function palmGeometry() {
  const b = bag(['uv'])
  const trunk = new THREE.CylinderGeometry(0.014, 0.027, 0.86, 7, 6)
  const T = trunk.attributes.position
  for (let i = 0; i < T.count; i++) { const h = (T.getY(i) + 0.43) / 0.86; T.setXYZ(i, T.getX(i) + h * h * 0.09, h * 0.86, T.getZ(i)) }
  trunk.computeVertexNormals()
  trunk.attributes.uv.array.fill(-1)
  b.add(trunk, '#7d6a50')
  for (let k = 0; k < 15; k++) {
    const len = 0.4 + hash(k) * 0.12
    const lift = k % 3 === 0 ? 0.26 : 0.1 - (k % 3) * 0.05
    const leaf = new THREE.PlaneGeometry(1, 1, 2, 7)
    const P = leaf.attributes.position
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i) * 2, t = P.getY(i) + 0.5
      const w = 0.085 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.6 + 0.004
      P.setXYZ(i, u * w, t * lift * 2 - t * t * (lift + 0.27) - Math.abs(u) * w * 0.75, t * len)
    }
    leaf.computeVertexNormals()
    b.add(leaf, '#ffffff', [0.09, 0.86, 0], [0, (k / 15) * 6.283 + hash(k + 4) * 0.3, 0])
  }
  return b.done()
}

/**
 * Notre-Dame de la Paix, modelée d'après des photos : portique circulaire de colonnes groupées, tambour percé
 * de baies en arc, coupole de 24 panneaux avec deux rangs de hublots, couronne et lanternon dorés,
 * et deux bras de quatre rangs de colonnes ponctués de petits dômes.
 */
export function basilicaGeometry() {
  const b = bag()
  const stone = '#c0a78e', pale = '#d6c2a8', shade = '#9c8068', dome = '#cfd8d8', rib = '#e6ebe6', gold = '#c98a35'
  const V = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y))
  const ring = (pts, color, seg = 96) => b.add(new THREE.LatheGeometry(V(pts), seg), color)
  // Fût cannelé : douze pans vifs suffisent à cette échelle
  const shaft = new THREE.CylinderGeometry(0.052, 0.064, 1, 12, 1, true).toNonIndexed()
  shaft.computeVertexNormals()
  const block = new THREE.BoxGeometry(1, 1, 1)
  const column = (x, z, y, h, w = 1, turn = 0) => {
    b.add(shaft, pale, [x, y + h / 2, z], [0, turn, 0], [w, h - 0.07 * w, w])
    b.add(block, pale, [x, y + h - 0.022 * w, z], [0, turn, 0], [0.155 * w, 0.045 * w, 0.155 * w])
    b.add(block, stone, [x, y + 0.018 * w, z], [0, turn, 0], [0.155 * w, 0.036 * w, 0.155 * w])
  }
  const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r]

  // Emmarchement
  ring([[2.95, 0], [2.95, 0.03], [2.88, 0.03], [2.88, 0.06], [2.81, 0.06], [2.81, 0.09], [0, 0.09]], stone)
  // Mur intérieur et grandes verrières bleues
  ring([[1.78, 0.09], [1.78, 1.1]], shade)
  b.k = 2
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2
    const [x, z] = polar(a, 1.785)
    b.add(new THREE.PlaneGeometry(0.3, 0.86), '#ffffff', [x, 0.55, z], [0, a, 0])
  }
  b.k = 0
  // Portique : douze avancées de trois colonnes, et des colonnes simples entre elles
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    for (const o of [-0.095, 0, 0.095]) { const [x, z] = polar(a + o, 2.5); column(x, z, 0.09, 1, 1, a) }
    for (const o of [-0.075, 0.075]) { const [x, z] = polar(a + Math.PI / 12 + o * 0.9, 2.24); column(x, z, 0.09, 1, 1, a) }
    const [x, z] = polar(a, 2.36)
    b.add(block, stone, [x, 1.2, z], [0, a, 0], [0.72, 0.24, 0.5])
    b.add(block, pale, [x, 1.34, z], [0, a, 0], [0.78, 0.05, 0.56])
    b.add(block, pale, [x, 1.11, z], [0, a, 0], [0.75, 0.03, 0.53])
  }
  ring([[1.78, 1.09], [2.36, 1.09], [2.36, 1.12], [2.33, 1.12], [2.33, 1.31], [2.39, 1.33], [2.39, 1.37], [1.6, 1.37]], stone)

  // Tambour : baies en arc et panneaux pleins, séparés par des colonnes jumelées
  ring([[1.53, 1.37], [1.53, 2.0]], stone)
  const arch = new THREE.Shape()
  arch.moveTo(-0.085, 0); arch.lineTo(0.085, 0); arch.lineTo(0.085, 0.3); arch.absarc(0, 0.3, 0.085, 0, Math.PI); arch.lineTo(-0.085, 0)
  const frame = new THREE.Shape()
  frame.moveTo(-0.125, 0); frame.lineTo(0.125, 0); frame.lineTo(0.125, 0.3); frame.absarc(0, 0.3, 0.125, 0, Math.PI); frame.lineTo(-0.125, 0)
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2
    const [x, z] = polar(a, 1.537)
    if (k % 2 === 0) {
      b.add(new THREE.ShapeGeometry(frame, 10), pale, [x, 1.46, z], [0, a, 0])
      const [x2, z2] = polar(a, 1.545)
      b.k = 2; b.add(new THREE.ShapeGeometry(arch, 10), '#ffffff', [x2, 1.48, z2], [0, a, 0]); b.k = 0
    } else b.add(block, pale, [x, 1.7, z], [0, a, 0], [0.24, 0.4, 0.02])
    const h = a + Math.PI / 24
    for (const o of [-0.03, 0.03]) { const [cx, cz] = polar(h + o, 1.62); column(cx, cz, 1.4, 0.55, 0.62, h) }
    const [ex, ez] = polar(h, 1.6)
    b.add(block, pale, [ex, 1.99, ez], [0, h, 0], [0.2, 0.09, 0.2])
  }
  ring([[1.5, 1.95], [1.62, 1.95], [1.62, 2.02], [1.67, 2.05], [1.67, 2.09], [1.55, 2.12], [1.55, 2.17], [1.48, 2.17]], pale)

  // Coupole
  const R = 1.5, H = 1.92, Y = 2.15
  const prof = (t, r = R) => [r * Math.cos(t), Y + (H + r - R) * Math.sin(t)]
  const top = Math.acos(0.29 / R)
  b.k = 1
  b.add(new THREE.LatheGeometry(V(Array.from({ length: 41 }, (_, i) => prof((i / 40) * top))), 96), dome)
  b.k = 0
  for (let k = 0; k < 24; k++) {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => new THREE.Vector3(...prof((i / 13) * top, R + 0.004), 0)))
    b.add(new THREE.TubeGeometry(curve, 22, 0.016, 5), rib, [0, 0, 0], [0, ((k + 0.5) / 24) * Math.PI * 2, 0])
  }
  for (let k = 0; k < 12; k++)
    for (const [t, w] of [[0.44, 1], [0.92, 0.72]]) {
      const a = (k / 12) * Math.PI * 2
      const [r, y] = prof(t, R + 0.012)
      const [x, z] = polar(a, r)
      const tilt = -Math.atan2(Math.sin(t) * R, Math.cos(t) * H)
      const e = new THREE.Euler(tilt, a, 0, 'YXZ')
      const xyz = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(e))
      b.add(new THREE.TorusGeometry(0.062 * w, 0.02 * w, 8, 20), rib, [x, y, z], [xyz.x, xyz.y, xyz.z])
      b.k = 2; b.add(new THREE.CircleGeometry(0.052 * w, 16), '#ffffff', [x, y, z], [xyz.x, xyz.y, xyz.z]); b.k = 0
    }

  // Couronne, lanternon, boule et croix
  b.k = 3
  const c = Y + H * Math.sin(top)
  for (const [y, r, s] of [[0, 0.29, 0.052], [0.085, 0.25, 0.05], [0.165, 0.2, 0.044]])
    for (let k = 0; k < 20; k++) { const [x, z] = polar(((k + (y ? 0.5 : 0)) / 20) * Math.PI * 2, r); b.add(new THREE.SphereGeometry(1, 8, 6), gold, [x, c + y, z], [0, 0, 0], [s, 0.058, s]) }
  b.add(new THREE.CylinderGeometry(0.17, 0.28, 0.2, 24), gold, [0, c + 0.1, 0])
  for (let k = 0; k < 8; k++) { const [x, z] = polar((k / 8) * Math.PI * 2, 0.095); b.add(new THREE.CylinderGeometry(0.012, 0.014, 0.3, 8), pale, [x, c + 0.34, z]) }
  b.add(new THREE.CylinderGeometry(0.13, 0.12, 0.03, 20), gold, [0, c + 0.5, 0])
  b.add(new THREE.SphereGeometry(0.115, 24, 16), gold, [0, c + 0.6, 0])
  const cross = (x, y, z, s) => {
    b.add(block, gold, [x, y + 0.16 * s, z], [0, 0, 0], [0.022 * s, 0.32 * s, 0.022 * s])
    b.add(block, gold, [x, y + 0.21 * s, z], [0, 0, 0], [0.15 * s, 0.022 * s, 0.022 * s])
  }
  cross(0, c + 0.7, 0, 1)
  b.k = 0

  // Les deux bras qui embrassent l'esplanade
  const A0 = 0.66, A1 = 2.34
  for (const side of [-1, 1]) {
    for (let k = 0; k <= 21; k++) {
      const a = A0 + (k / 21) * (A1 - A0)
      for (const r of [3.58, 3.74, 4.06, 4.22]) column(side * Math.sin(a) * r, 3.9 - Math.cos(a) * r, 0.05, 0.9, 0.82, side * a)
    }
    const deck = new THREE.LatheGeometry(V([[3.48, 0.94], [4.32, 0.94], [4.32, 1.0], [4.29, 1.0], [4.29, 1.17], [4.35, 1.19], [4.35, 1.23], [3.45, 1.23], [3.45, 1.19], [3.51, 1.17], [3.51, 1.0], [3.48, 1.0], [3.48, 0.94]]), 64, Math.PI - A1, A1 - A0)
    b.add(deck, stone, [0, 0, 3.9], [0, side > 0 ? 0 : 2 * Math.PI - (Math.PI - A1) * 2 - (A1 - A0), 0])
    const floor = new THREE.LatheGeometry(V([[4.42, 0], [4.42, 0.05], [3.38, 0.05], [3.38, 0]]), 64, Math.PI - A1, A1 - A0)
    b.add(floor, stone, [0, 0, 3.9], [0, side > 0 ? 0 : 2 * Math.PI - (Math.PI - A1) * 2 - (A1 - A0), 0])
    for (const a of [A0 + 0.06, 1.5, A1 - 0.06]) {
      const x = side * Math.sin(a) * 3.9, z = 3.9 - Math.cos(a) * 3.9
      b.add(new THREE.CylinderGeometry(0.34, 0.36, 1.42, 8), stone, [x, 0.71, z], [0, side * a, 0])
      b.add(new THREE.CylinderGeometry(0.39, 0.37, 0.06, 8), pale, [x, 1.43, z], [0, side * a, 0])
      b.k = 4
      b.add(new THREE.LatheGeometry(V(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * 1.42; return [0.35 * Math.cos(t), 1.46 + 0.47 * Math.sin(t)] })), 8), dome, [x, 0, z], [0, side * a, 0])
      b.k = 3
      b.add(new THREE.SphereGeometry(0.045, 12, 8), gold, [x, 1.96, z])
      cross(x, 1.99, z, 0.7)
      b.k = 0
    }
  }
  return b.done()
}

/** Façade de la boutique, peinte : vitrine, étagères de pains, porte. */
export function shopFront() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 400
  const g = c.getContext('2d')
  g.fillStyle = '#17150e'
  g.fillRect(0, 0, 1024, 400)
  const pane = (x, w) => {
    const l = g.createLinearGradient(0, 20, 0, 400)
    l.addColorStop(0, '#fff0b8')
    l.addColorStop(1, '#f2a13a')
    g.fillStyle = l
    g.fillRect(x, 26, w, 340)
  }
  pane(30, 350)
  pane(410, 204)
  pane(644, 350)
  g.fillStyle = '#17150e'
  g.fillRect(506, 26, 12, 340)
  g.fillRect(488, 190, 6, 70)
  g.fillRect(530, 190, 6, 70)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const img = new Image()
  img.onload = () => {
    const half = img.width / 2
    for (const [k, x] of [[0, 30], [1, 644]]) {
      g.drawImage(img, k * half, 0, half, img.height, x, 26, 350, 340)
      // reflet du néon sur la vitre
      const l = g.createLinearGradient(x, 26, x + 350, 366)
      l.addColorStop(0, 'rgb(255 236 180 / .34)')
      l.addColorStop(0.45, 'rgb(255 236 180 / 0)')
      g.fillStyle = l
      g.fillRect(x, 26, 350, 340)
    }
    t.needsUpdate = true
  }
  img.src = '/menu/vitrine.webp'
  return t
}

export function shopSign(onReady) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 190
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  document.fonts.load('800 100px "Bricolage Grotesque Variable"', "L'ÉPI D'OR").catch(() => {}).then(() => {
    const g = c.getContext('2d')
    g.fillStyle = '#d3e21c'
    g.fillRect(0, 0, 1024, 190)
    g.fillStyle = '#11120b'
    g.font = '800 150px "Bricolage Grotesque Variable", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText("L'ÉPI D'OR", 512, 104, 960)
    t.needsUpdate = true
    onReady?.()
  })
  return t
}
