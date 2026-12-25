import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import World from './scene/World'
import { Guard } from './Guard'
import Shop from './shop/Shop'
import Menu from './menu/Menu'
import City from './city/City'
import Footer from './Footer'
import { city } from './city/CityScene'
import { SERVICES, CAKE_HOUR } from './shop/data'
import { shop } from './shop/shopStore'
import { setSound } from './crackle'
import { MAPS_HREF, PHONE_HREF, PHONE_LABEL } from './info'
import { store, seg, T, lowPower, reduced, storyMinutes, formatMinutes } from './store'

gsap.registerPlugin(ScrollTrigger)

const Lines = ({ children }) =>
  children.map((l) => (
    <span className="line" key={l}>
      <span>{l}</span>
    </span>
  ))

export default function App() {
  const root = useRef()
  const clock = useRef()
  const temp = useRef()
  const [covered, setCovered] = useState(false)
  const [ready, setReady] = useState(false)
  const [sound, setSoundOn] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const lenis = reduced ? null : new Lenis({ lerp: 0.09, anchors: true })
    store.lenis = lenis
    const raf = (t) => lenis?.raf(t * 1000)
    lenis?.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '.track',
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (s) => (store.target = s.progress),
        },
      })
      gsap.utils.toArray('.chapter').forEach((el) => {
        const a = Number(el.dataset.in)
        const b = Number(el.dataset.out)
        const bits = el.querySelectorAll('.line > span')
        const rest = el.querySelectorAll('.soft')
        if (a > 0) {
          tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.008 }, a)
          if (bits.length) tl.fromTo(bits, { yPercent: 115, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 0.028, stagger: 0.006, ease: 'power3.out' }, a)
          if (rest.length) tl.fromTo(rest, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.02, stagger: 0.004 }, a + 0.016)
        }
        if (b < 1) {
          if (bits.length) tl.to(bits, { yPercent: -115, duration: 0.024, stagger: 0.004, ease: 'power2.in' }, b - 0.03)
          if (rest.length) tl.to(rest, { autoAlpha: 0, y: -20, duration: 0.016 }, b - 0.026)
          tl.to(el, { autoAlpha: 0, duration: 0.004 }, b)
        }
      })
      tl.to({}, { duration: 0.0001 }, 0.9999)
    }, root)

    let last = ''
    let hidden = false
    let away = false
    const shopEl = root.current.querySelector('.shop')
    const menuEl = root.current.querySelector('.menu')
    const cityEl = root.current.querySelector('.city')
    const endEl = root.current.querySelector('footer')
    const hud = () => {
      const p = store.p
      let light = (p > 0.508 && p < 0.685) || p > 0.908
      let minutes = storyMinutes(p)
      let inMenu = false
      // Après le lever du jour, l'horloge suit les métiers de la maison
      const top = shopEl.getBoundingClientRect().top
      if (top < 40) {
        const i = Math.max(0, Math.min(4, Math.floor(shop.s)))
        const from = SERVICES[i].hour
        const to = SERVICES[i + 1]?.hour ?? CAKE_HOUR
        const t = Math.max(0, Math.min(1, (shop.s - i - 0.3) / 0.4))
        minutes = Math.round((from + (to - from) * t) / 5) * 5
        light = !shopEl.classList.contains('dark')
        const m = menuEl.getBoundingClientRect()
        if (m.top < 40) {
          light = false
          inMenu = m.bottom > 40
          minutes = 20 * 60 + Math.round((Math.max(0, -m.top) / m.height) * 18) * 5
        }
        if (cityEl.getBoundingClientRect().top < 40) {
          // Minuit, puis les heures filent jusqu'à 04:00 : la boucle est bouclée
          minutes = Math.round((Math.max(0, city.q - 0.45) / 0.55) * 48) * 5
        }
        const end = endEl.getBoundingClientRect().top
        if (end < 40) {
          // Fin du récit : l'horloge passe à l'heure réelle (Abidjan est à l'heure UTC)
          const d = new Date()
          light = true
          minutes = d.getUTCHours() * 60 + d.getUTCMinutes()
        }
        // Pied de page plus haut que l'écran : la barre s'efface pour ne pas passer sur le texte
        if (end < -8 !== away) {
          away = !away
          root.current.classList.toggle('bar-away', away)
        }
      }
      // La première scène s'arrête dès que la boutique la recouvre
      const over = top <= 0
      if (over !== hidden) {
        hidden = over
        setCovered(over)
      }
      const key = `${minutes}|${light}|${inMenu}`
      if (key !== last) {
        last = key
        clock.current.textContent = formatMinutes(minutes)
        root.current.classList.toggle('on-light', light)
        root.current.classList.toggle('in-menu', inMenu)
      }
      temp.current.textContent = Math.round(28 + 212 * seg(p, T.ovenIn[0] + 0.05, T.bake[1] - 0.05))
    }
    gsap.ticker.add(hud)

    const move = (e) => {
      store.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      store.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
      store.pointer.seen = true
    }
    const down = (e) => { move(e); store.pointer.down = true }
    const up = (e) => {
      store.pointer.down = false
      if (e.pointerType === 'touch') store.pointer.x = store.pointer.y = 5
    }
    const on = { passive: true }
    window.addEventListener('pointermove', move, on)
    window.addEventListener('pointerdown', down, on)
    window.addEventListener('pointerup', up, on)
    window.addEventListener('pointercancel', up, on)
    return () => {
      ctx.revert()
      gsap.ticker.remove(raf)
      gsap.ticker.remove(hud)
      lenis?.destroy()
      store.lenis = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  return (
    <div ref={root} className={`app ${ready ? 'is-ready' : ''}`}>
      <div className="stage" aria-hidden="true">
        <Guard onFail={onReady}>
          <Canvas
            frameloop={covered ? 'never' : 'always'}
            flat={!lowPower}
            dpr={[1, lowPower ? 1.5 : 1.75]}
            camera={{ position: [0, 0, 8], fov: 35, near: 0.1, far: 140 }}
            gl={{ antialias: lowPower, powerPreference: 'high-performance' }}
          >
            <World onReady={onReady} />
          </Canvas>
        </Guard>
      </div>

      <header className="bar">
        <a className="brand" href="#top">L'épi d'or</a>
        <p className="clock"><span ref={clock}>04:00</span></p>
        <nav aria-label="Contact">
          <button type="button" aria-pressed={sound} onClick={() => { setSound(!sound); setSoundOn(!sound) }}>
            {sound ? 'Couper le son' : 'Activer le son'}
          </button>
          <a className="link" href="#carte">Ce qu'on vend</a>
          <a className="link" href="#menu">Le menu</a>
          <a className="pill" href="#gateau">Créer un gâteau</a>
        </nav>
      </header>

      <main id="top" className="track">
        <div className="copy">
          <section className="chapter hero" data-in="0" data-out="0.1">
            <h1><Lines>{['La ville dort.', "L'épi veille."]}</Lines></h1>
            <p className="soft">Boulangerie, pâtisserie, glacier et restaurant à Yamoussoukro. Ouvert jour et nuit.</p>
          </section>

          <section className="chapter middle" data-in="0.135" data-out="0.215">
            <h2><Lines>{['Tout part', "d'un grain."]}</Lines></h2>
          </section>

          <section className="chapter foot" data-in="0.29" data-out="0.385">
            <p className="hint soft">Passez la main dans les grains.</p>
          </section>

          <section className="chapter left" data-in="0.41" data-out="0.5">
            <h2><Lines>{['Le grain', 'devient', 'farine.']}</Lines></h2>
          </section>

          <section className="chapter split" data-in="0.535" data-out="0.65">
            <h2><Lines>{['Appuyez.']}</Lines></h2>
            <h2 className="end"><Lines>{['Elle respire.']}</Lines></h2>
            <p className="soft">La pâte lève. On ne la presse pas, sauf vous, juste là.</p>
          </section>

          <section className="chapter oven" data-in="0.735" data-out="0.885">
            <p className="degrees soft"><span ref={temp}>28</span>°</p>
            <h2><Lines>{['Écoutez,', 'la croûte chante.']}</Lines></h2>
          </section>

          <section className="chapter final" data-in="0.955" data-out="1">
            <h2><Lines>{['Il est chaud. Venez.']}</Lines></h2>
            <div className="actions soft">
              <a className="pill big" href={MAPS_HREF} target="_blank" rel="noreferrer">Voir l'itinéraire</a>
              <a className="plain" href={PHONE_HREF}>Appeler le {PHONE_LABEL}</a>
            </div>
          </section>
        </div>
      </main>
      <Shop canStart={ready} />
      <Menu />
      <City />
      <Footer />
    </div>
  )
}
