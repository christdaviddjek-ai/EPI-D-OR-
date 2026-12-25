import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Guard } from '../Guard'
import { whatsapp } from '../info'
import { SERVICES, CAKE_BG, DEFAULT_CAKE } from './data'
import { shop } from './shopStore'
import ShopScene from './ShopScene'
import CakeForm from './CakeForm'

export default function Shop({ canStart }) {
  const root = useRef()
  const [mounted, setMounted] = useState(false)
  const [active, setActive] = useState(true)
  const [cake, setCake] = useState(DEFAULT_CAKE)
  const [step, setStep] = useState('taille')
  const set = (patch) => setCake((c) => ({ ...c, ...patch }))

  // La deuxième scène se prépare en coulisses, une fois la première affichée
  useEffect(() => {
    if (!canStart) return
    const t = setTimeout(() => setMounted(true), 1200)
    return () => clearTimeout(t)
  }, [canStart])

  useEffect(() => {
    const el = root.current
    const parts = [...el.querySelectorAll('.service, .atelier')]
    let was = true
    let color = -1
    const tick = () => {
      const r = el.getBoundingClientRect()
      const h = window.innerHeight
      const on = shop.warm > 0 || (r.top < h * 1.15 && r.bottom > 0)
      if (on !== was) {
        was = on
        setActive(on)
      }
      if (r.top > h * 1.2 || r.bottom < 0) return
      // s vaut exactement le rang d'un panneau quand celui-ci est centré à l'écran
      const mids = parts.map((p) => {
        const b = p.getBoundingClientRect()
        return b.top + b.height / 2 - h / 2
      })
      let s = 0
      if (mids[0] > 0) s = -mids[0] / (mids[1] - mids[0])
      else if (mids[5] <= 0) s = 5
      else {
        const i = mids.findIndex((m) => m > 0) - 1
        s = i + -mids[i] / (mids[i + 1] - mids[i])
      }
      shop.s = s
      parts.forEach((p, i) => {
        const o = 1 - Math.min(1, Math.max(0, (Math.abs(mids[i]) / h - 0.25) / 0.33))
        p.style.opacity = o
        p.style.visibility = o === 0 ? 'hidden' : 'visible'
      })
      const c = Math.max(0, Math.min(5, Math.round(s)))
      if (c !== color) {
        color = c
        el.style.setProperty('--bg', c === 5 ? CAKE_BG : SERVICES[c].bg)
        el.classList.toggle('dark', c === 5 || !SERVICES[c].light)
      }
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  const drag = useRef(null)
  const down = (e) => {
    drag.current = { x: e.clientX, t: e.timeStamp }
    shop.dragging = true
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.x
    const dt = Math.max(8, e.timeStamp - drag.current.t) / 1000
    shop.spin += dx * 0.009
    shop.spinVel = Math.max(-9, Math.min(9, (dx * 0.009) / dt))
    drag.current = { x: e.clientX, t: e.timeStamp }
  }
  const up = () => {
    drag.current = null
    shop.dragging = false
  }

  return (
      <div ref={root} className="shop" id="carte">
        <div className="shop-stage" aria-hidden="true">
          {mounted && <Guard><ShopScene active={active} cake={cake} step={step} /></Guard>}
        </div>
        <div className="shop-copy">
          {SERVICES.map((s) => (
            <section className="service" key={s.id} id={s.id}>
              <h2>{s.name}</h2>
              <p className="lead">{s.line}</p>
              <ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul>
              {s.id === 'restaurant'
                ? <a className="plain" href="#menu">Voir le menu</a>
                : <a className="plain" href={whatsapp(s.ask)} target="_blank" rel="noreferrer">Demander ce qu'il y a aujourd'hui</a>}
            </section>
          ))}
          <section className="atelier" id="gateau">
            <div className="turn" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true" />
            <div className="side">
              <h2>Votre gâteau, sous vos yeux.</h2>
              <CakeForm cake={cake} set={set} step={step} setStep={setStep} />
            </div>
          </section>
        </div>
      </div>
  )
}
