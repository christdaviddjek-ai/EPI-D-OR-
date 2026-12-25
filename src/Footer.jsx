import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import WheatField from './WheatField'
import { MAPS_HREF, PHONE_HREF, PHONE_LABEL, whatsapp } from './info'
import { reduced } from './store'
import './footer.css'

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' })
const NAME = "L'épi d'or"

export default function Footer() {
  const root = useRef()
  const [now, setNow] = useState(() => time.format(new Date()))

  useEffect(() => {
    const id = setInterval(() => setNow(time.format(new Date())), 1000)
    return () => clearInterval(id)
  }, [])

  // Le nom sort de terre lettre par lettre, puis chaque lettre saute au passage de la souris
  useEffect(() => {
    if (reduced) return
    const letters = root.current.querySelectorAll('.sign i')
    const ctx = gsap.context(() => {
      gsap.from(letters, {
        yPercent: 110, rotate: 8, duration: 1.1, ease: 'back.out(1.5)', stagger: 0.055,
        scrollTrigger: { trigger: '.sign', start: 'top 92%', toggleActions: 'play none none reset' },
      })
    }, root)
    const hop = (e) => {
      const l = e.target.closest('.sign i')
      if (!l || gsap.isTweening(l)) return
      gsap.timeline()
        .to(l, { yPercent: -9, rotate: -3, duration: 0.18, ease: 'power2.out' })
        .to(l, { yPercent: 0, rotate: 0, duration: 0.7, ease: 'elastic.out(1, .4)' })
    }
    const el = root.current
    el.addEventListener('pointerover', hop)
    return () => { el.removeEventListener('pointerover', hop); ctx.revert() }
  }, [])

  return (
    <footer ref={root} className="site-foot">
      <div className="foot-top">
        <div className="foot-call">
          <h2>Il est <time>{now}</time>.<br />C'est ouvert.</h2>
          <div className="foot-actions">
            <a className="foot-btn" href={whatsapp("Bonjour L'épi d'or !")} target="_blank" rel="noreferrer">Écrire sur WhatsApp</a>
            <a className="foot-tel" href={PHONE_HREF}>{PHONE_LABEL}</a>
          </div>
        </div>
        <nav className="foot-cols" aria-label="Pied de page">
          <div>
            <h3>La maison</h3>
            <ul>
              <li><a href="#carte">Ce qu'on vend</a></li>
              <li><a href="#menu">Le menu</a></li>
              <li><a href="#gateau">Créer un gâteau</a></li>
            </ul>
          </div>
          <div>
            <h3>Nous trouver</h3>
            <ul>
              <li>Yamoussoukro, Côte&nbsp;d'Ivoire</li>
              <li>Ouvert jour et nuit</li>
              <li><a href={MAPS_HREF} target="_blank" rel="noreferrer">Voir l'itinéraire</a></li>
            </ul>
          </div>
          <div>
            <h3>Nous suivre</h3>
            <ul>
              <li><a href="https://www.instagram.com/lepidoryamoussoukro/" target="_blank" rel="noreferrer">Instagram</a></li>
              <li><a href="https://www.facebook.com/lepidorYamoussoukro225" target="_blank" rel="noreferrer">Facebook</a></li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="foot-field">
        <WheatField />
        <p className="sign" aria-label={NAME}>
          {[...NAME].map((c, i) => (c === ' ' ? ' ' : <i key={i} aria-hidden="true">{c}</i>))}
        </p>
      </div>
      <div className="foot-base">
        <p>© {new Date().getFullYear()} L'épi d'or</p>
        <p className="trades">Boulangerie, pâtisserie, glacier, restaurant</p>
        <a href="#top">Retour en haut</a>
      </div>
    </footer>
  )
}
