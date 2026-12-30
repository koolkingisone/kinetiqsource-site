import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { KINDS } from './engineering.js'

const kg = (m) => (m < 0.1 ? `${Math.round(m * 1000)} g` : `${m >= 9.95 ? m.toFixed(1) : m.toFixed(2)} kg`)

export default function Inspect({ asm, items, selected, onSelect }) {
  const part = items.find((p) => p.id === selected) ?? (selected && selected === asm.ref?.id ? asm.ref : null)
  const total = items.reduce((a, p) => a + p.total, 0), pieces = items.reduce((a, p) => a + p.qty, 0)
  const list = useRef()
  useEffect(() => {
    const row = list.current?.querySelector('[aria-pressed=true]'), box = list.current
    if (row && box) { const t = row.offsetTop - box.offsetTop; if (t < box.scrollTop || t + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({ top: t - 60, behavior: 'smooth' }) }
  }, [selected])
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-baseline justify-between px-4 pt-3.5 pb-2"><h3 className="text-[17px]">Parts list</h3><p className="text-[14px] text-mute">{pieces} pieces, {total.toFixed(1)} kg {asm.massNote}</p></div>
      <ul ref={list} className="thin border-y border-rule max-lg:max-h-[270px] lg:min-h-0 lg:flex-1 overflow-y-auto">
        {items.map((p) => (
          <li key={p.id}>
            <button aria-pressed={selected === p.id} onClick={() => onSelect(selected === p.id ? null : p.id)}
              className={`grid min-h-10 w-full grid-cols-[26px_10px_minmax(0,1fr)_34px_66px] items-center gap-2 px-4 py-1.5 text-left text-[15px] transition-colors ${selected === p.id ? 'bg-safety text-white' : 'text-[#dbe3eb] hover:bg-raise'}`}>
              <span className="text-right opacity-70">{p.no}</span><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: KINDS[p.kind].color }} /><span>{p.name}</span><span className="text-right opacity-80">×{p.qty}</span><span className="text-right whitespace-nowrap opacity-80">{kg(p.total)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="p-4 lg:h-[262px]" aria-live="polite">
        {part ? (
          <div key={part.id} className="rise">
            <div className="flex items-start justify-between gap-3"><h4 className="text-[18px] font-semibold">{part.name}</h4><button onClick={() => onSelect(null)} aria-label="Clear selection" className="-mt-1 grid h-9 w-9 shrink-0 place-items-center rounded text-mute hover:bg-raise hover:text-white"><X size={18} /></button></div>
            <p className="mt-0.5 text-[15px] leading-snug text-[#c5d0db]">{part.fn}</p>
            <dl className="mt-3 grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[14px] leading-snug">
              <dt className="text-mute">Material</dt><dd>{part.material}</dd>
              <dt className="text-mute">Tolerance</dt><dd>{part.tolerance}</dd>
              {part.total && <><dt className="text-mute">Mass</dt><dd>{kg(part.total / part.qty)}{part.qty > 1 ? ` each on average, ${kg(part.total)} in all` : ''}</dd></>}
            </dl>
          </div>
        ) : (
          <div>
            <p className="text-[15px] text-[#c5d0db]">Select a part in the list or on the model to see its material, tolerance, mass and function.</p>
            <ul className="mt-4 grid grid-cols-2 gap-y-2 text-[14px] text-[#c5d0db]">{Object.values(KINDS).map((k) => <li key={k.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: k.color }} />{k.label}</li>)}</ul>
            <p className="mt-4 text-[14px] text-mute">Masses come from the volume of the 3D model. Bearing masses are catalogue values.</p>
          </div>
        )}
      </div>
    </div>
  )
}
