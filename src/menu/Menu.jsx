import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { whatsapp } from '../info'
import { reduced, store } from '../store'
import { smooth } from '../shop/sculpt'
import { ALL, MENU, cartLines, formatPrice, mealText } from './data'

const N = ALL.length
const FROM = 0.03 // le défilement des cartes commence et finit un peu à l'intérieur de la section
const TO = 0.97
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const TINTS = ALL.map((d) => rgb(d.tint))
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const FIRST = MENU.map((_, g) => ALL.findIndex((d) => d.group === g))

function Card({ dish, i, qty, change, load, onFocus }) {
  return (
    <li className={qty ? 'card picked' : 'card'} data-i={i} onFocus={onFocus}>
      <div className="card-front">
        <div className="frame"><div className="photo">{load && <img src={`/menu/${dish.id}.webp`} alt={dish.name} width="880" height="1080" draggable="false" decoding="async" />}</div></div>
        <div className="legend">
          <div>
            <h3>{dish.name}</h3>
            <p>{dish.text}</p>
            {dish.price !== null && <p className="price">{formatPrice(dish.price)}</p>}
          </div>
          <div className="qty">
            {qty > 0 && (
              <>
                <button type="button" aria-label={`Retirer : ${dish.name}`} onClick={() => change(dish.id, -1)}>−</button>
                <output aria-label="Quantité">{qty}</output>
              </>
            )}
            <button type="button" aria-label={`Ajouter : ${dish.name}`} onClick={() => change(dish.id, 1)}>+</button>
          </div>
        </div>
      </div>
      <div className="card-back" aria-hidden="true"><span>L'épi d'or</span></div>
    </li>
  )
}

export default function Menu() {
  const root = useRef()
  const nav = useRef({})
  const [cart, setCart] = useState({})
  const [mode, setMode] = useState('place')
  const [group, setGroup] = useState(0)
  const [load, setLoad] = useState(false)
  const change = (id, by) => setCart((c) => ({ ...c, [id]: clamp((c[id] || 0) + by, 0, 20) }))
  const count = Object.values(cart).reduce((a, b) => a + b, 0)

  useEffect(() => {
    const el = root.current
    const deck = el.querySelector('.deck')
    const cards = [...el.querySelectorAll('.card')]
    const fronts = cards.map((c) => c.querySelector('.photo'))
    const legends = cards.map((c) => c.querySelector('.legend'))
    const title = el.querySelector('h2')
    const s = { deal: 0, pos: 0, drag: 0, tx: 0, ty: 0, seen: false, group: 0 }

    const goTo = (i) => {
      const r = el.getBoundingClientRect()
      if (reduced) return cards[i].scrollIntoView({ inline: 'center', block: 'nearest' })
      const y = window.scrollY + r.top + (FROM + (clamp(i, 0, N - 1) / (N - 1)) * (TO - FROM)) * (r.height - window.innerHeight)
      if (store.lenis) store.lenis.scrollTo(y, { duration: 1.1 })
      else window.scrollTo(0, y)
    }
    nav.current.goTo = goTo
    nav.current.focus = (i) => { if (Math.round(s.pos) !== i && cards[i].querySelector(':focus-visible')) goTo(i) }

    const tick = (_, ms) => {
      const r = el.getBoundingClientRect()
      const h = window.innerHeight
      if (!s.seen && r.top < h * 3) { s.seen = true; setLoad(true) }
      if (r.top > h || r.bottom < 0 || reduced) return
      const dt = Math.min(ms / 1000, 0.05)
      // Le paquet se distribue tout seul quand la section arrive, et se range si l'on remonte
      s.deal = clamp(s.deal + (r.top < h * 0.45 ? dt / 1.9 : -dt / 1.2), 0, 1)
      const raw = clamp((-r.top / (r.height - h) - FROM) / (TO - FROM), 0, 1) * (N - 1)
      const base = Math.min(Math.floor(raw), N - 2)
      const want = base + smooth(0.2, 0.8, raw - base) // chaque carte marque un temps d'arrêt au centre
      s.pos += (want - s.pos) * (1 - Math.exp(-dt * 11))
      if (!drag.on) s.drag *= Math.exp(-dt * 5)
      const pos = clamp(s.pos + s.drag, -0.35, N - 0.65)
      const k = 1 - Math.exp(-dt * 5)
      s.tx += (clamp(store.pointer.x, -1, 1) - s.tx) * k
      s.ty += (clamp(store.pointer.y, -1, 1) - s.ty) * k

      const W = cards[0].offsetWidth
      const wide = window.innerWidth > 860
      const t = performance.now() / 1000
      cards.forEach((c, i) => {
        const d = i - pos
        const a = Math.abs(d)
        const g = smooth(0, 1, clamp(s.deal * 1.75 - 0.12 - Math.min(a, 6) * 0.09, 0, 1))
        // Éventail fermé, dos visible
        const f = i - (N - 1) / 2
        const open = smooth(0, 0.35, s.deal)
        const fx = f * W * 0.1 * open + (wide ? W * 0.62 : 0), fy = f * f * 3.2 * open + h * 0.03, fr = f * 4.6 * open
        // Ruban courbe autour du visiteur
        const near = Math.max(0, 1 - a)
        const x = Math.sign(d) * (Math.min(a, 1) * (wide ? 1.02 : 0.93) + Math.max(0, a - 1) * 0.74) * W
        const y = Math.min(a, 4) ** 2 * h * 0.008 - near * h * 0.012 - Math.sin(g * Math.PI) * h * 0.12
        const z = -Math.min(a, 5) * W * 0.34 + near * W * 0.16
        const ry = clamp(-d * 24, -58, 58) + near * s.tx * 7
        const show = g < 0.98 || a < 5
        c.style.visibility = show ? 'visible' : 'hidden'
        if (!show) return
        c.style.transform = `translate3d(${mix(fx, x, g)}px,${mix(fy, y, g)}px,${mix(i * 1.5, z, g)}px) rotateZ(${mix(fr, d * 1.6, g)}deg) rotateY(${mix(180, ry, g)}deg) rotateX(${near * g * s.ty * 5}deg)`
        c.style.zIndex = g < 0.35 ? i : 100 - Math.round(a * 8)
        c.classList.toggle('dealt', g > 0.98)
        // La photo glisse dans son cadre et respire quand elle est au centre
        fronts[i].style.transform = `translate3d(${clamp(-d * 7, -11, 11)}%,0,0) scale(${1.25 - near * 0.13 + near * Math.sin(t * 0.7) * 0.02})`
        legends[i].style.transform = `translateY(${(1 - near) * 14}px)`
      })

      const lo = clamp(Math.floor(pos), 0, N - 1)
      const hi = Math.min(lo + 1, N - 1)
      const m = clamp(pos - lo, 0, 1)
      const tint = `rgb(${TINTS[lo].map((v, j) => Math.round(mix(v, TINTS[hi][j], m))).join(' ')})`
      if (tint !== s.tint) el.style.backgroundColor = s.tint = tint

      const at = ALL[clamp(Math.round(pos), 0, N - 1)].group
      if (at !== s.group) { s.group = at; setGroup(at) }
      // Le titre accueille, puis laisse la place aux cartes
      const o = wide ? 1 - smooth(0.15, 0.7, pos) : 1 - smooth(0.25, 0.5, s.deal)
      title.style.opacity = o
      title.style.visibility = o < 0.01 ? 'hidden' : 'visible'
      title.style.transform = `translate3d(${wide ? -Math.max(0, pos) * W * 0.9 : 0}px,0,0)`
    }

    // Glisser au doigt ou à la souris
    const drag = { on: false, x: 0, y: 0, moved: false, id: 0 }
    const down = (e) => {
      if (reduced || e.button || e.target.closest('button')) return
      Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, last: e.clientX, v: 0 })
    }
    const move = (e) => {
      if (!drag.on || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      if (!drag.moved && Math.abs(dx) > 8) { drag.moved = true; deck.setPointerCapture(drag.id); deck.classList.add('grab') }
      if (!drag.moved) return
      drag.v = e.clientX - drag.last
      drag.last = e.clientX
      s.drag = -dx / (cards[0].offsetWidth * 0.95)
    }
    const up = (e) => {
      if (!drag.on) return
      drag.on = false
      deck.classList.remove('grab')
      if (drag.moved) {
        const here = Math.round(s.pos)
        let to = Math.round(s.pos + s.drag - clamp(drag.v / 14, -0.6, 0.6))
        if (to === here && Math.abs(s.drag) > 0.18) to += Math.sign(s.drag)
        goTo(to)
      } else if (e.type === 'pointerup') {
        const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.card')
        if (c && Number(c.dataset.i) !== Math.round(s.pos)) goTo(Number(c.dataset.i))
      }
    }
    deck.addEventListener('pointerdown', down)
    deck.addEventListener('pointermove', move)
    deck.addEventListener('pointerup', up)
    deck.addEventListener('pointercancel', up)
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      deck.removeEventListener('pointerdown', down)
      deck.removeEventListener('pointermove', move)
      deck.removeEventListener('pointerup', up)
      deck.removeEventListener('pointercancel', up)
    }
  }, [])

  return (
    <section ref={root} className={reduced ? 'menu still' : 'menu'} id="menu" aria-labelledby="menu-title">
      <div className="menu-pin">
        <h2 id="menu-title">Passez à table.</h2>
        <ul className="deck">
          {ALL.map((d, i) => <Card key={d.id} dish={d} i={i} qty={cart[d.id] || 0} change={change} load={load} onFocus={() => nav.current.focus?.(i)} />)}
        </ul>
        <div className="meal-bar">
          <div className="parts" role="group" aria-label="Parties de la carte">
            {MENU.map((m, g) => (
              <button key={m.id} type="button" aria-pressed={group === g} onClick={() => nav.current.goTo(FIRST[g])}>{m.name}</button>
            ))}
          </div>
          <p className="ticket" aria-live="polite">{cartLines(cart).join(', ')}</p>
          <div className="order">
            {count > 0 && (
              <fieldset className="mode">
                <legend>Vous mangez où ?</legend>
                {[['place', 'Sur place'], ['emporter', 'À emporter']].map(([id, label]) => (
                  <label key={id}>
                    <input type="radio" name="mode" checked={mode === id} onChange={() => setMode(id)} />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <a className="pill big" href={whatsapp(mealText(cart, mode))} target="_blank" rel="noreferrer">
              {count ? `Commander (${count}) sur WhatsApp` : 'Réserver une table'}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
