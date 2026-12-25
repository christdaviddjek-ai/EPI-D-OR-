// État partagé entre le scroll, la 3D et le son. Volontairement hors de React : il change à chaque image.
export const store = {
  target: 0, // progression du scroll, 0 → 1
  p: 0, // la même, lissée
  warm: 4, // images de préchauffage : tout est dessiné une fois, caché, pour compiler les shaders d'avance
  pointer: { x: 0, y: 0, down: false, seen: false },
}

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const lowPower =
  Math.min(window.innerWidth, window.innerHeight) < 700 ||
  (navigator.hardwareConcurrency || 8) <= 4 ||
  Boolean(navigator.connection?.saveData)

export const clamp01 = (v) => Math.min(1, Math.max(0, v))
export const lerp = (a, b, t) => a + (b - a) * t
/** Progression adoucie de p entre a et b */
export const seg = (p, a, b) => {
  const t = clamp01((p - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Recul de la caméra pour que tout tienne sur un écran vertical */
export const cameraZ = (aspect) => 8 * Math.max(1, Math.min(1.42, 1.02 / aspect))

/** Le découpage du récit, en fraction du scroll */
export const T = {
  burst: [0.07, 0.165],
  logo: [0.2, 0.3],
  flour: [0.37, 0.46],
  gather: [0.43, 0.54],
  proof: [0.54, 0.64],
  ovenIn: [0.63, 0.73],
  bake: [0.73, 0.87],
  ovenOut: [0.88, 0.95],
}

const CLOCK = [
  [0, 240], [0.3, 262], [0.37, 300], [0.62, 338], [0.73, 345], [0.87, 370], [0.95, 372], [1, 372],
]
/** Heure du récit (minutes depuis minuit) : 04:00 → 06:12 */
export function storyMinutes(p) {
  for (let i = 1; i < CLOCK.length; i++) {
    const [p1, m1] = CLOCK[i]
    const [p0, m0] = CLOCK[i - 1]
    if (p <= p1) return Math.round(lerp(m0, m1, (p - p0) / (p1 - p0)))
  }
  return 372
}
export const formatMinutes = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
