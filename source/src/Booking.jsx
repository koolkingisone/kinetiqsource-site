import { useEffect, useRef, useState } from 'react'
import { Copy, Check, Mail, X } from 'lucide-react'

export const EMAIL = 'momin@kinetiqsource.se'
const EMPTY = { name: '', company: '', email: '', about: '', when: '', topic: 'Not sure yet' }
const saved = () => { try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem('audit-draft')) } } catch { return EMPTY } }

// There is no server behind this page. The form writes an email that the visitor sends
// themselves, and it never claims that anything was sent.
export default function Booking({ open, pick, onClose, packages }) {
  const ref = useRef(), [f, setF] = useState(saved), [done, setDone] = useState(false), [copied, setCopied] = useState(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) { setDone(false); setCopied(null); if (pick) setF((x) => ({ ...x, topic: pick })); d.showModal() }
    if (!open && d.open) d.close()
  }, [open, pick])
  useEffect(() => { try { sessionStorage.setItem('audit-draft', JSON.stringify(f)) } catch { /* private mode */ } }, [f])
  const on = (k) => ({ id: 'audit-' + k, name: k, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const subject = `15-minute audit, ${f.company}`
  const body = `Hello,\n\nI would like to book a 15-minute audit.\n\nName: ${f.name}\nCompany: ${f.company}\nEmail: ${f.email}\nInterested in: ${f.topic}\nMachine or task: ${f.about || '-'}\nTimes that suit: ${f.when || '-'}\n`
  const copy = async () => { try { await navigator.clipboard.writeText(`To: ${EMAIL}\nSubject: ${subject}\n\n${body}`); setCopied('ok') } catch { setCopied('no') } }
  const label = 'block text-[15px] font-semibold'
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="book-title" className="w-[min(600px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-lg bg-white p-0 text-ink">
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id="book-title" className="text-[26px] leading-tight">{done ? 'Your request is ready to send' : 'Book a 15\u2011minute audit'}</h2>
          <button onClick={onClose} aria-label="Close" className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded hover:bg-fog"><X size={20} /></button>
        </div>
        {!done ? (
          <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setDone(true) }}>
            <label className={label}>Name<input className="field font-normal" required autoComplete="name" {...on('name')} /></label>
            <label className={label}>Company<input className="field font-normal" required autoComplete="organization" {...on('company')} /></label>
            <label className={`${label} sm:col-span-2`}>Work email<input className="field font-normal" type="email" required autoComplete="email" {...on('email')} /></label>
            <label className={`${label} sm:col-span-2`}>Interested in<select className="field font-normal" {...on('topic')}>{['Not sure yet', ...packages].map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className={`${label} sm:col-span-2`}>Machine or task<textarea className="field font-normal" rows="3" placeholder="For example: we check bolt lists by hand for each conveyor variant" {...on('about')} /></label>
            <label className={`${label} sm:col-span-2`}>Times that suit you<input className="field font-normal" placeholder="For example: Tuesday or Thursday after 13:00" {...on('when')} /></label>
            <div className="sm:col-span-2"><button className="btn w-full bg-safety text-white hover:bg-[#1d4fd0]">Write the email</button><p className="mt-3 text-[14px] text-soft">This writes an email for you to send. This page sends nothing.</p></div>
          </form>
        ) : (
          <div className="rise mt-4">
            <p className="text-soft">Nothing has been sent yet. Send this to <b className="text-ink">{EMAIL}</b> from your own email.</p>
            <pre className="mt-4 rounded bg-fog p-4 font-sans text-[15px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</pre>
            <div className="mt-5 flex flex-wrap gap-3">
              <a className="btn bg-safety text-white hover:bg-[#1d4fd0]" href={`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Mail size={18} />Open in email app</a>
              <button className="btn border border-[#8996a3] hover:border-ink" onClick={copy}>{copied === 'ok' ? <><Check size={18} />Copied</> : <><Copy size={18} />Copy text</>}</button>
              <button className="btn px-3 text-soft hover:text-ink" onClick={() => setDone(false)}>Edit</button>
            </div>
            {copied === 'no' && <p className="mt-3 text-[15px]">Copying is blocked in this browser. Select the text above instead.</p>}
          </div>
        )}
      </div>
    </dialog>
  )
}
