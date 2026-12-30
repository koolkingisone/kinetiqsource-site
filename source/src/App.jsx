import { useState } from 'react'
import { ArrowRight, MapPin, FileLock2, ReceiptText } from 'lucide-react'
import Showcase from './Showcase.jsx'
import Booking, { EMAIL } from './Booking.jsx'

function Brand() {
  return (
    <a href="#top" className="flex items-center gap-2.5 text-[18px] font-semibold text-white">
      <svg viewBox="0 0 32 32" className="w-6" aria-hidden="true"><path d="M16 2a14 14 0 1 0 14 14H16z" fill="currentColor" /><path d="M19 2.4A14 14 0 0 1 29.6 13H19z" fill="#2563eb" /></svg>
      KinetiqSource
    </a>
  )
}

// Small drawings for the pipeline cards.
const ART = {
  visualize: (
    <g fill="none" stroke="#131a22" strokeWidth="1.5">
      <path d="M8 45h264" stroke="#2563eb" strokeDasharray="12 4 2 4" />
      <path d="M22 17h10v56H22zM32 27h9v36h-9z" />
      <path d="M74 23h12v44H74zM74 34h12M74 56h12" /><circle cx="80" cy="28.5" r="3.6" /><circle cx="80" cy="61.5" r="3.6" />
      <path d="M116 9h16v72h-16zM116 15h16M116 75h16M116 36h16M116 54h16" fill="#fff" />
      <path d="M160 39h16v-6h30v6h22v12h-22v6h-30v-6h-16z" fill="#fff" />
      <path d="M252 13h8v64h-8zM260 29h7v32h-7z" />
    </g>
  ),
  automate: (
    <g fill="none" stroke="#131a22" strokeWidth="1.5">
      <path d="M64 45h28M152 45h28" /><path d="M86 41l6 4-6 4M174 41l6 4-6 4" />
      <path d="M12 19h38l14 14v38H12zM50 19v14h14" fill="#fff" /><path d="M22 44h30M22 54h30M22 62h18" />
      <rect x="92" y="19" width="60" height="52" rx="4" fill="#fff" /><path d="M102 34l4 4 7-8M102 54l4 4 7-8" stroke="#2563eb" strokeWidth="2" /><path d="M120 35h22M120 55h22" />
      <rect x="180" y="13" width="84" height="64" rx="4" fill="#fff" /><path d="M192 28h34M192 40h58M192 50h58M192 60h40" /><circle cx="246" cy="27" r="5" fill="#2563eb" stroke="none" />
    </g>
  ),
  monitor: (
    <g fill="none" stroke="#131a22" strokeWidth="1.5">
      <path d="M14 10v66h254" /><path d="M14 30h254" stroke="#f59e0b" strokeDasharray="5 4" />
      <path d="M14 62l12-3 12 4 12-5 12 4 12-3 12 3 12-4 12 3 12-3 12 2 12-5 12 1 12-7 12-3 12-8 12-6 12-10" stroke="#2563eb" strokeWidth="2" />
      <circle cx="218" cy="30" r="5" fill="#f59e0b" stroke="none" />
    </g>
  ),
}

const STEPS = [
  { key: 'visualize', name: 'Visualize', text: 'Your STEP file becomes an interactive model. Every part has a name, a material and a place in the assembly order.', out: 'The part structure and mating faces are the input to the automated checks.' },
  { key: 'automate', name: 'Automate', text: 'The checks your engineers repeat for each revision run on the same model: clearances, parts list, mass, report.', out: 'The checked limits and bearing data become the alarm limits for the machine.' },
  { key: 'monitor', name: 'Monitor', text: 'Sensor values are shown on the part they belong to. An alert names the bearing, the likely cause and the next action.', out: 'What fails in service goes back into the next design revision.' },
]

const PACKAGES = [
  { name: 'Pilot Visual', time: '1–2 weeks', kind: 'Entry', what: 'One assembly as an interactive 3D breakdown or a technical animation.', send: 'A STEP file and one hour with the responsible engineer', get: ['Exploded view, section view and part data', 'Runs in a browser, no CAD licence needed', 'Files are yours to use in sales, service and training'] },
  { name: 'Automation Sprint', time: '2–4 weeks', kind: 'Core', what: 'One repetitive CAD, parts list or verification task, automated.', send: 'The task as you do it today, with two or three past examples', get: ['A workflow that runs on each new revision', 'Pass, warning and fail limits set by your engineers', 'A report for each run, tested against your past examples'] },
  { name: 'Telemetry Retainer', time: 'Monthly', kind: 'Ongoing', what: 'Your machine logs read automatically and checked for change.', send: 'Log export or a read-only data connection', get: ['Automatic log ingestion', 'Anomaly alerts with a recommended action', 'A monthly health report for each machine'] },
]

export default function App() {
  const [book, setBook] = useState(null) // null or the preselected package
  return (
    <div id="top">
      <header className="sticky top-0 z-30 border-b border-rule bg-slate0 wrap">
        <div className="flex h-15 items-center gap-7">
          <Brand />
          <nav aria-label="Main" className="ml-auto hidden gap-7 text-[15px] text-[#c5d0db] md:flex">
            {[['#demo', 'Demo'], ['#pipeline', 'Pipeline'], ['#packages', 'Packages']].map(([h, t]) => <a key={h} href={h} className="py-3 hover:text-white">{t}</a>)}
          </nav>
          <button onClick={() => setBook('')} className="tool ml-auto border border-[#4a5a6c] text-white md:ml-0">Book an audit</button>
        </div>
      </header>

      <main>
        <section className="bg-slate0 pt-8 pb-14 text-white wrap md:pt-10">
          <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-[1.35fr_1fr]">
            <h1 className="text-[clamp(2rem,3.7vw,3.25rem)] leading-[1.06] tracking-[-.022em]">Turn Static CAD into Automated Workflows &amp; Live Monitoring.</h1>
            <div>
              <p className="max-w-[52ch] text-[#c5d0db]">We build interactive 3D models, automated design checks and machine monitoring for Swedish manufacturers, all from the CAD you already have.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href="#demo" className="btn bg-safety text-white hover:bg-[#1d4fd0]">Explore Interactive Demo</a>
                <button onClick={() => setBook('')} className="btn border border-[#4a5a6c] text-white hover:border-white">Book a 15-Min Audit</button>
              </div>
            </div>
          </div>
          <Showcase />
        </section>

        <section id="pipeline" className="bg-fog py-16 wrap md:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">Each step uses what the one before it produced</h2>
          <ol className="mt-10 grid gap-5 lg:grid-cols-3 lg:gap-0">
            {STEPS.map((s, i) => (
              <li key={s.key} className={`relative flex flex-col border border-[#cfd6dd] bg-white p-6 md:p-7 ${i ? 'lg:border-l-0' : ''}`}>
                <svg viewBox="0 0 280 90" className="h-24 w-full max-w-[300px]" aria-hidden="true">{ART[s.key]}</svg>
                <h3 className="mt-6 text-[22px]">{s.name}</h3>
                <p className="mt-2 mb-5 text-soft">{s.text}</p>
                <p className="mt-auto flex gap-2.5 border-t border-[#dfe4e9] pt-4 text-[15px]"><ArrowRight size={18} className="mt-0.5 shrink-0 text-safety" aria-hidden="true" /><span>{s.out}</span></p>
              </li>
            ))}
          </ol>
        </section>

        <section id="packages" className="bg-white py-16 wrap md:py-24">
          <h2 className="text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">Start with one assembly</h2>
          <p className="mt-3 max-w-[60ch] text-soft">Each package stands on its own. You can stop after any of them and keep what was built.</p>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {PACKAGES.map((p, i) => (
              <article key={p.name} className={`flex flex-col rounded-lg p-6 md:p-7 ${i === 1 ? 'bg-slate0 text-white' : 'bg-fog'}`}>
                <h3 className="text-[23px]">{p.name}</h3>
                <p className={`mt-1 ${i === 1 ? 'text-sky1' : 'text-safety'} font-semibold`}>{p.kind}, {p.time === 'Monthly' ? 'monthly' : `about ${p.time}`}</p>
                <p className="mt-4">{p.what}</p>
                <dl className="mt-5 text-[16px]">
                  <dt className="font-semibold">You send</dt><dd className={i === 1 ? 'text-[#c5d0db]' : 'text-soft'}>{p.send}</dd>
                  <dt className="mt-4 font-semibold">You get</dt>
                  {p.get.map((g) => <dd key={g} className={`mt-1.5 flex gap-2.5 ${i === 1 ? 'text-[#c5d0db]' : 'text-soft'}`}><span aria-hidden="true" className={`mt-[.62em] h-1.5 w-1.5 shrink-0 ${i === 1 ? 'bg-sky1' : 'bg-safety'}`} />{g}</dd>)}
                </dl>
                <div className="mt-auto pt-7"><button onClick={() => setBook(p.name)} className={`btn w-full ${i === 1 ? 'bg-safety text-white hover:bg-[#1d4fd0]' : 'border border-[#8996a3] hover:border-ink hover:bg-white'}`}>Discuss {p.name}</button></div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer id="contact" className="bg-slate0 pt-16 pb-10 text-white wrap">
        <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div>
            <h2 className="max-w-[22ch] text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">Bring one assembly to a 15-minute audit</h2>
            <p className="mt-3 max-w-[56ch] text-[#c5d0db]">We look at the machine, name one task worth automating, and tell you if we are not the right fit. No CAD files are needed for the first call.</p>
          </div>
          <div className="lg:justify-self-end"><button onClick={() => setBook('')} className="btn bg-safety text-white hover:bg-[#1d4fd0]">Book a 15-Min Audit</button><p className="mt-3 text-[15px] text-mute">or write to <a className="text-white underline underline-offset-4" href={`mailto:${EMAIL}`}>{EMAIL}</a></p></div>
        </div>
        <ul className="mt-12 flex flex-wrap gap-x-9 gap-y-3 border-t border-rule pt-6 text-[15px]">
          {[[MapPin, 'Based in Sweden'], [FileLock2, 'NDA-ready for proprietary CAD & sensor data'], [ReceiptText, 'F-skatt ready']].map(([I, t]) => <li key={t} className="flex items-center gap-2.5"><I size={18} className="text-sky1" aria-hidden="true" />{t}</li>)}
        </ul>
        <p className="mt-6 text-[14px] text-mute">© 2026 KinetiqSource. The gearbox, the check run and the sensor values on this page are a demonstration, not a customer project. <a className="text-white underline underline-offset-4" href="/privacy.html">Privacy</a></p>
      </footer>
      <Booking open={book !== null} pick={book} onClose={() => setBook(null)} packages={PACKAGES.map((p) => p.name)} />
    </div>
  )
}
