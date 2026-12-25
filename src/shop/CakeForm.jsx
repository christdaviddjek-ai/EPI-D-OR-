import { useMemo, useRef } from 'react'
import { whatsapp } from '../info'
import { SIZES, FLAVORS, ICINGS, DRIPS, TOPPINGS, orderText } from './data'

const STEPS = [
  ['taille', 'Taille'], ['parfum', 'Parfum'], ['glacage', 'Glaçage'], ['decor', 'Décor'], ['message', 'Message'],
]

function Choice({ legend, name, options, value, onChange, swatch }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div>
        {options.map((o) => (
          <label key={o.id}>
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span>
              {swatch?.(o) && <i style={{ background: swatch(o) }} />}
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function CakeForm({ cake, set, step, setStep }) {
  const tabs = useRef([])
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), [])
  const at = STEPS.findIndex(([id]) => id === step)
  const go = (i) => {
    const n = (i + STEPS.length) % STEPS.length
    setStep(STEPS[n][0])
    tabs.current[n].focus()
  }
  const key = (e) => {
    if (e.key === 'ArrowRight') go(at + 1)
    if (e.key === 'ArrowLeft') go(at - 1)
  }
  return (
    <form className="maker" onSubmit={(e) => e.preventDefault()}>
      <div className="tabs" role="tablist" aria-label="Étapes du gâteau" onKeyDown={key}>
        {STEPS.map(([id, label], i) => (
          <button key={id} ref={(b) => { tabs.current[i] = b }} type="button" role="tab" id={`tab-${id}`} aria-controls="maker-panel"
            aria-selected={step === id} tabIndex={step === id ? 0 : -1} onClick={() => setStep(id)}>{label}</button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id="maker-panel" aria-labelledby={`tab-${step}`}>
        {step === 'taille' && <Choice legend="On monte à combien ?" name="size" options={SIZES} value={cake.size} onChange={(v) => set({ size: v })} />}
        {step === 'parfum' && (
          <Choice legend="Et à l'intérieur ?" name="flavor" options={FLAVORS} value={cake.flavor} onChange={(v) => set({ flavor: v })}
            swatch={(o) => `linear-gradient(${o.sponge} 50%, ${o.cream} 50%)`} />
        )}
        {step === 'glacage' && (
          <>
            <Choice legend="La couleur" name="icing" options={ICINGS} value={cake.icing} onChange={(v) => set({ icing: v })} swatch={(o) => o.color} />
            <Choice legend="Le coulis" name="drip" options={DRIPS} value={cake.drip} onChange={(v) => set({ drip: v })} swatch={(o) => o.color} />
          </>
        )}
        {step === 'decor' && (
          <>
            <Choice legend="On pose quoi dessus ?" name="topping" options={TOPPINGS} value={cake.topping} onChange={(v) => set({ topping: v })} />
            <div className="count">
              <span id="candles">Bougies</span>
              <div role="group" aria-labelledby="candles">
                <button type="button" aria-label="Une bougie de moins" disabled={cake.candles === 0} onClick={() => set({ candles: cake.candles - 1 })}>−</button>
                <output>{cake.candles}</output>
                <button type="button" aria-label="Une bougie de plus" disabled={cake.candles === 9} onClick={() => set({ candles: cake.candles + 1 })}>+</button>
              </div>
            </div>
          </>
        )}
        {step === 'message' && (
          <>
            <label className="field">Le texte sur le gâteau
              <input type="text" maxLength={20} value={cake.message} placeholder="Joyeux anniversaire" autoComplete="off" onChange={(e) => set({ message: e.target.value })} />
            </label>
            <label className="field">Pour quel jour ?
              <input type="date" min={today} value={cake.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
          </>
        )}
      </div>
      <div className="send">
        <a className="pill big" href={whatsapp(orderText(cake))} target="_blank" rel="noreferrer">Commander sur WhatsApp</a>
        {at < STEPS.length - 1 && <button type="button" className="plain" onClick={() => setStep(STEPS[at + 1][0])}>Suivant : {STEPS[at + 1][1].toLowerCase()}</button>}
      </div>
      <p className="note">Votre composition part dans le message. La maison vous répond avec le prix.</p>
    </form>
  )
}
