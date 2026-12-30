import { MapPin, FileLock2, ReceiptText } from 'lucide-react'
import Booking, { EMAIL } from './Booking.jsx'

function Brand({ home }) {
  return (
    <a href={home ? "#top" : "/"} className="flex items-center gap-2.5 text-[18px] font-semibold text-white">
      <svg viewBox="0 0 32 32" className="w-6" aria-hidden="true"><path d="M16 2a14 14 0 1 0 14 14H16z" fill="currentColor" /><path d="M19 2.4A14 14 0 0 1 29.6 13H19z" fill="#2563eb" /></svg>
      KinetiqSource
    </a>
  )
}

export const PACKAGE_NAMES = ['Pilot Visual', 'Automation Sprint', 'Telemetry Retainer']
const LINKS = [['#demo', 'Demo'], ['/workflows.html', 'AI workflows'], ['#pipeline', 'Pipeline'], ['#packages', 'Packages']]

// Header, footer and booking dialog, shared by both pages. book: null, '' or a package name.
export default function Layout({ page, book, setBook, children }) {
  const home = page === 'home'
  return (
    <div id="top">
      <header className="sticky top-0 z-30 border-b border-rule bg-slate0 wrap">
        <div className="flex h-15 items-center gap-4 md:gap-7">
          <Brand home={home} />
          <nav aria-label="Main" className="ml-auto flex gap-7 text-[15px] text-[#c5d0db]">
            {LINKS.map(([h, t]) => {
              const here = !home && h.startsWith('/')
              return <a key={h} href={h.startsWith('#') && !home ? '/' + h : h} aria-current={here ? 'page' : undefined} className={`py-3 whitespace-nowrap hover:text-white ${h.startsWith('/') ? '' : 'hidden md:block'} ${here ? 'text-white underline decoration-safety decoration-2 underline-offset-8' : ''}`}>{t}</a>
            })}
          </nav>
          <button onClick={() => setBook('')} className="tool border border-[#4a5a6c] text-white max-[430px]:hidden">Book an audit</button>
        </div>
      </header>
      <main>{children}</main>
      <footer id="contact" className="bg-slate0 pt-16 pb-10 text-white wrap">
        <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div>
            <h2 className="max-w-[22ch] text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">Bring one assembly to a 15-minute audit</h2>
            <p className="mt-3 max-w-[56ch] text-[#c5d0db]">We look at the machine, name one task worth automating, and tell you if we are not the right fit. No CAD files are needed for the first call.</p>
          </div>
          <div className="lg:justify-self-end"><button onClick={() => setBook('')} className="btn bg-safety text-white hover:bg-[#1d4fd0]">Book a 15-Min Audit</button><p className="mt-3 text-[15px] text-mute">or write to <a className="text-white underline underline-offset-4" href={`mailto:${EMAIL}`}>{EMAIL}</a></p></div>
        </div>
        <ul className="mt-12 flex flex-wrap gap-x-9 gap-y-3 border-t border-rule pt-6 text-[15px]">
          {[[MapPin, 'Based in Sweden'], [FileLock2, 'NDA-ready for proprietary CAD & sensor data', '/agreements.html'], [ReceiptText, 'F-skatt ready']].map(([I, t, href]) => <li key={t} className="flex items-center gap-2.5"><I size={18} className="text-sky1" aria-hidden="true" />{href ? <a className="underline underline-offset-4" href={href}>{t}</a> : t}</li>)}
        </ul>
        <p className="mt-6 text-[14px] text-mute">© 2026 KinetiqSource. {home ? 'The gearbox, the pump, the check runs and the sensor values on this page are a demonstration, not a customer project.' : 'The pump, the AI steps and the sensor values on this page are a demonstration, not a customer project.'} <a className="text-white underline underline-offset-4" href="/agreements.html">Agreements (drafts)</a> · <a className="text-white underline underline-offset-4" href="/privacy.html">Privacy</a></p>
      </footer>
      <Booking open={book !== null} pick={book} onClose={() => setBook(null)} packages={PACKAGE_NAMES} />
    </div>
  )
}
