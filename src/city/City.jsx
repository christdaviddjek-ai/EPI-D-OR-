import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Guard } from '../Guard'
import { MAPS_HREF, PHONE_HREF, PHONE_LABEL } from '../info'
import { smooth } from '../shop/sculpt'
import CityScene, { city } from './CityScene'
import './city.css'

/** Minuit : la ville s'éteint quartier par quartier, et une seule vitrine reste allumée. */
export default function City() {
  const root = useRef()
  const [mounted, setMounted] = useState(false)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const el = root.current
    const first = el.querySelector('.midnight')
    const last = el.querySelector('.awake')
    let was = false
    let built = false
    const tick = () => {
      const r = el.getBoundingClientRect()
      const h = window.innerHeight
      // On construit la ville pendant que le visiteur lit le menu
      if (!built && r.top < h * 4) {
        built = true
        setMounted(true)
      }
      const on = built && r.bottom > 0 && (r.top < h * 1.1 || city.warm > 0)
      if (on !== was) {
        was = on
        setActive(on)
      }
      if (r.top > h || r.bottom < 0) return
      const q = Math.min(1, Math.max(0, -r.top / (r.height - h)))
      city.q = q
      const show = (node, o, y) => {
        node.style.opacity = o
        node.style.visibility = o < 0.01 ? 'hidden' : 'visible'
        node.style.transform = `translateY(${y}px)`
      }
      const a = 1 - smooth(0.2, 0.32, q)
      const b = smooth(0.78, 0.92, q)
      show(first, a, (a - 1) * 50)
      show(last, b, (1 - b) * 50)
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  return (
    <section ref={root} className="city" id="minuit">
      <div className="city-pin">
        <div className="city-stage" aria-hidden="true">
          {mounted && <Guard><CityScene active={active} /></Guard>}
        </div>
        <div className="midnight">
          <h2>Minuit.</h2>
          <p>Yamoussoukro éteint ses lampes, une par une.</p>
        </div>
        <div className="awake">
          <h2>La ville dort. L'épi veille.</h2>
          <div className="actions">
            <a className="pill big" href={MAPS_HREF} target="_blank" rel="noreferrer">Voir l'itinéraire</a>
            <a className="plain" href={PHONE_HREF}>Appeler le {PHONE_LABEL}</a>
          </div>
        </div>
      </div>
    </section>
  )
}
