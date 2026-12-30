import { useEffect, useRef, useState } from 'react'
import { Copy, Check, Loader, Mail, X } from 'lucide-react'

export const EMAIL = 'momin@kinetiqsource.se'
const SEND_URL = 'https://forms.kinetiqsource.se/' // worker/contact.js
const EMPTY = { name: '', company: '', email: '', about: '', when: '', topic: 'Not sure yet' }
const saved = () => { try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem('audit-draft')) } } catch { return EMPTY } }

// The form says "sent" only after the server has confirmed it. If sending fails, the visitor
// gets the same text as an email to send themselves.
export default function Booking({ open, pick, onClose, packages }) {
  const ref = useRef(), [f, setF] = useState(saved), [step, setStep] = useState('form'), [copied, setCopied] = useState(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) { setStep((x) => (x === 'busy' ? x : 'form')); setCopied(null); if (pick) setF((x) => ({ ...x, topic: pick })); d.showModal() }
    if (!open && d.open) d.close()
  }, [open, pick])
  useEffect(() => { try { sessionStorage.setItem('audit-draft', JSON.stringify(f)) } catch { /* private mode */ } }, [f])
  const on = (k) => ({ id: 'audit-' + k, name: k, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const subject = `15-minute audit, ${f.company}`
  const body = `Hello,\n\nI would like to book a 15-minute audit.\n\nName: ${f.name}\nCompany: ${f.company}\nEmail: ${f.email}\nInterested in: ${f.topic}\nMachine or task: ${f.about || '-'}\nTimes that suit: ${f.when || '-'}\n`
  const send = async (e) => {
    e.preventDefault(); const website = e.currentTarget.elements.website.value; setStep('busy')
    try {
      const res = await fetch(SEND_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, website }), signal: AbortSignal.timeout(15000) })
      if (!res.ok || !(await res.json()).ok) throw new Error(String(res.status))
      setStep('sent'); setF({ ...EMPTY, name: f.name, company: f.company, email: f.email })
    } catch { setStep('failed') }
  }
  const mail = [['Open in Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`], ['Open in Outlook', `https://outlook.office.com/mail/deeplink/compose?to=${EMAIL}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`]]
  const copy = async () => { try { await navigator.clipboard.writeText(`To: ${EMAIL}\nSubject: ${subject}\n\n${body}`); setCopied('ok') } catch { setCopied('no') } }
  const label = 'block text-[15px] font-semibold'
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="book-title" className="w-[min(600px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-lg bg-white p-0 text-ink">
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id="book-title" className="text-[26px] leading-tight">{{ sent: 'Request sent', failed: 'We could not send it from here' }[step] ?? 'Book a 15\u2011minute audit'}</h2>
          <button onClick={onClose} aria-label="Close" className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded hover:bg-fog"><X size={20} /></button>
        </div>
        {step === 'sent' ? (
          <div className="rise mt-4" role="status">
            <p className="flex items-start gap-3 text-[17px]"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#d8f1e4] text-[#0f5c3a]"><Check size={17} /></span><span>Thank you, {f.name}. We will reply to <b className="[overflow-wrap:anywhere]">{f.email}</b> with a time for the call.</span></p>
            <button className="btn mt-6 bg-slate0 text-white hover:bg-[#243040]" onClick={onClose}>Close</button>
          </div>
        ) : step !== 'failed' ? (
          <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={send}>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0" />
            <label className={label}>Name<input className="field font-normal" required autoComplete="name" maxLength={120} {...on('name')} /></label>
            <label className={label}>Company<input className="field font-normal" required autoComplete="organization" maxLength={160} {...on('company')} /></label>
            <label className={`${label} sm:col-span-2`}>Work email<input className="field font-normal" type="email" required autoComplete="email" maxLength={200} {...on('email')} /></label>
            <label className={`${label} sm:col-span-2`}>Interested in<select className="field font-normal" {...on('topic')}>{['Not sure yet', ...packages].map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className={`${label} sm:col-span-2`}>Machine or task<textarea className="field font-normal" rows="3" placeholder="For example: we check bolt lists by hand for each conveyor variant" maxLength={3000} {...on('about')} /></label>
            <label className={`${label} sm:col-span-2`}>Times that suit you<input className="field font-normal" placeholder="For example: Tuesday or Thursday after 13:00" maxLength={300} {...on('when')} /></label>
            <div className="sm:col-span-2"><button disabled={step === 'busy'} className="btn w-full bg-safety text-white hover:bg-[#1d4fd0] disabled:bg-[#6f95ee]">{step === 'busy' && <Loader size={18} className="animate-spin" />}{step === 'busy' ? 'Sending' : 'Send request'}</button><p className="mt-3 text-[14px] text-soft">We use this only to answer you. <a className="underline underline-offset-4" href="/privacy.html">Privacy</a></p></div>
          </form>
        ) : (
          <div className="rise mt-4">
            <p className="text-soft">Your text is safe. Send it to <b className="text-ink">{EMAIL}</b> from your own email instead.</p>
            <pre className="mt-4 rounded bg-fog p-4 font-sans text-[15px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</pre>
            <div className="mt-5 flex flex-wrap gap-3">
              {mail.map(([t, h]) => <a key={t} className="btn border border-[#8996a3] hover:border-ink" href={h} target="_blank" rel="noreferrer"><Mail size={18} />{t}</a>)}
              <button className="btn border border-[#8996a3] hover:border-ink" onClick={copy}>{copied === 'ok' ? <><Check size={18} />Copied</> : <><Copy size={18} />Copy text</>}</button>
              <button className="btn px-3 text-soft hover:text-ink" onClick={() => setStep('form')}>Back to the form</button>
            </div>
            {copied === 'no' && <p className="mt-3 text-[15px]">Copying is blocked in this browser. Select the text above instead.</p>}
          </div>
        )}
      </div>
    </dialog>
  )
}
