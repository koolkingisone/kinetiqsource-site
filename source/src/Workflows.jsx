import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, FileInput, Cpu, UserCheck, FileOutput, Check, TriangleAlert, OctagonAlert, Wrench, Maximize, ArrowRight, Plus } from 'lucide-react'
import Layout from './Layout.jsx'
import { Viewer, massedBom } from './viewer.js'
import { show } from './Automate.jsx'
import pump, { curve, npsh } from './pump.js'

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t) }
const kg = (m) => (m < 0.1 ? `${Math.round(m * 1000)} g` : `${m.toFixed(m >= 9.95 ? 1 : 2)} kg`)

// Assembly order. Each step brings its parts in from the exploded position.
const STEPS = [
  { name: 'Press both bearings onto the shaft', ids: ['shaft', 'brg'], note: 'Warm the bearings to 80 °C' },
  { name: 'Slide the shaft into the bracket', ids: ['bracket', 'foot'], note: 'From the coupling side' },
  { name: 'Close the bearing covers', ids: ['brgCover', 'm6'], note: '8 × M6, 10 Nm' },
  { name: 'Fit cover and shaft seal', ids: ['cover', 'seal'], note: 'Keep the seal faces clean' },
  { name: 'Mount impeller and nut', ids: ['impeller', 'nut'], note: 'M16, 90 Nm' },
  { name: 'Bolt the rotor unit into the casing', ids: ['wear', 'casing', 'm10'], note: '8 × M10, 49 Nm, crosswise' },
  { name: 'Fit the coupling hub', ids: ['coupling'], note: 'Check run-out: 0.05 mm' },
]
const STEP_S = 2.5
const orderOf = Object.fromEntries(STEPS.flatMap((s, i) => s.ids.map((id) => [id, i])))
// Recognition order for the first chapter: one part line after the other.
const FOUND = ['casing', 'cover', 'bracket', 'impeller', 'shaft', 'coupling', 'nut', 'wear', 'seal', 'brg', 'brgCover', 'm10', 'm6', 'foot']
const found = (t) => FOUND.slice(0, Math.floor(clamp((t - 0.8) / 0.55, 0, 14)))

// The filter clogs between second 3 and 12. The engineer has it cleaned at 14.
const wear = (t) => (t < 14 ? smooth((t - 3) / 9) : 1 - smooth((t - 14) / 2.5))
const LIM = pump.telemetry.charts

const CH = [
  { id: 'read', name: 'Read the CAD', len: 12, flow: ['STEP file', 'Names every part', 'Confirms the list', 'Parts list'],
    who: (t) => (t < 0.8 ? 0 : t < 8.8 ? 1 : t < 10.4 ? 2 : 3),
    view: (t) => ({ tab: 'visualize', view: 'solid', explode: 1, seen: found(t), rotate: false }) },
  { id: 'check', name: 'Check the design', len: 17, flow: ['New revision', 'Measures every limit', 'Accepts the fix', 'Checked design'],
    who: (t) => (t < 0.8 ? 0 : t < 11 ? 1 : t < 14.4 ? 2 : 3),
    view: (t) => {
      const i = Math.floor((t - 1) / 1.1), c = pump.checks(pump.variants.change), variant = t < 13 ? 'change' : 'fixed'
      if (t < 1) return { tab: 'automate', view: 'section', variant, highlight: null }
      if (i < 5) return { tab: 'automate', view: 'section', variant, highlight: { ids: c[i].parts, color: 'blue' } }
      return { tab: 'automate', view: 'section', variant, highlight: { ids: c[5].parts, color: t < 13 ? 'amber' : 'blue', gap: true } }
    } },
  { id: 'build', name: 'Show the assembly', len: STEPS.length * STEP_S + 3, flow: ['Checked design', 'Orders the steps', 'Approves the order', 'Work instruction'],
    who: (t) => (t < STEPS.length * STEP_S ? 1 : t < STEPS.length * STEP_S + 1.4 ? 2 : 3),
    view: (t) => { const i = Math.floor(t / STEP_S); return { tab: 'automate', view: 'solid', posed: true, rotate: false, cam: [60, 20], pad: 0.8, highlight: i < STEPS.length ? { ids: STEPS[i].ids, color: 'blue', solid: true, dim: 0.9 } : null } } },
  { id: 'watch', name: 'Watch the machine', len: 18, flow: ['Sensor values', 'Finds the cause', 'Orders cleaning', 'Work order'],
    who: (t) => (t < 4 ? 0 : t < 11.5 ? 1 : t < 14 ? 2 : 3),
    view: (t) => { const w = wear(t), f = w > 0.62 ? 1 : w > 0.3 ? 0.55 : 0; return { tab: 'monitor', view: 'flow', fault: f, faultAt: 0.7, rotate: true, cam: [22, 12, ['impeller', 'casing']], pad: 1.5, show: [] } } },
  { id: 'learn', name: 'Learn for next time', len: 12, flow: ['Service event', 'Drafts a new check', 'Approves the check', 'Better next revision'],
    who: (t) => (t < 1.5 ? 0 : t < 6 ? 1 : t < 8.5 ? 2 : 3),
    view: (t) => (t < 5 ? { tab: 'automate', view: 'section', highlight: { ids: ['impeller', 'casing'], color: 'blue', focus: ['impeller', 'wear'] } } : { tab: 'visualize', view: 'section', rotate: true, notes: false }) },
]
const BLANK = { variant: 'base', explode: 0, highlight: null, seen: null, cam: null, fault: 0, faultAt: undefined, rotate: false, notes: false, pad: 1, posed: false, show: null, selected: null }

function Player() {
  const host = useRef(), layer = useRef(), viewer = useRef(), clock = useRef({ ch: 0, t: 0 }), stage = useRef(), sent = useRef('')
  const [now, setNow] = useState({ ch: 0, t: 0 }), [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [failed, setFailed] = useState(false)
  const { ch, t } = now, chapter = CH[ch]

  useEffect(() => {
    try { viewer.current = new Viewer(host.current, layer.current, pump, {}) } catch (e) { console.error(e); setFailed(true) }
    return () => { viewer.current?.dispose(); viewer.current = null; sent.current = '' }
  }, [])
  // One clock drives the model and the panel, so they cannot drift apart.
  useEffect(() => {
    const push = () => {
      const { ch, t } = clock.current, s = CH[ch].view(t), key = ch + JSON.stringify(s)
      if (key !== sent.current && viewer.current) {
        sent.current = key
        const pose = s.posed ? (id) => { const at = clock.current.t / STEP_S - orderOf[id]; return 1 - clamp(at / 0.72) } : null
        viewer.current.set({ ...BLANK, ...s, pose })
      }
      setNow({ ch, t })
    }
    push()
    if (!playing) return
    let last = performance.now(), shown = 0, id, seen = true
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting }); io.observe(stage.current)
    const tick = (n) => {
      const dt = Math.min(0.1, Math.max(0, n - last) / 1000) // the first frame can carry an earlier time than the click
     ; last = n
      if (seen) {
        const c = clock.current; c.t += dt
        if (c.t >= CH[c.ch].len) { c.ch = (c.ch + 1) % CH.length; c.t = 0; viewer.current?.resetView() }
        if (n - shown > 66 || c.t === 0) { shown = n; push() }
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); io.disconnect() }
  }, [playing, now.jump])
  const go = (i, at = 0) => { clock.current = { ch: i, t: at }; viewer.current?.resetView(); setNow({ ch: i, t: at, jump: Math.random() }) }
  const who = chapter.who(t), Panel = PANELS[chapter.id]

  return (
    <div ref={stage} className="flex flex-col overflow-hidden rounded-lg border border-rule bg-panel">
      <div className="grid lg:h-[640px] lg:grid-cols-[minmax(0,1fr)_430px]">
        <div className="relative h-[clamp(320px,48vh,440px)] bg-[radial-gradient(ellipse_at_50%_35%,#25313e,#10161d_75%)] lg:h-auto">
          <div ref={host} className="absolute inset-0 overflow-hidden" />
          <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden" />
          {failed && <p className="absolute inset-0 grid place-items-center p-8 text-center text-[#c5d0db]">This browser has 3D graphics switched off, so the model can't be drawn. The steps beside it still work.</p>}
          <button className="tool absolute top-2 right-2 px-2.5" title="Reset the view" aria-label="Reset the view" onClick={() => viewer.current?.resetView()}><Maximize size={16} /></button>
        </div>
        <div className="flex min-h-[480px] flex-col border-rule max-lg:border-t lg:min-h-0 lg:border-l">
          <Flow labels={chapter.flow} at={who} />
          <div key={chapter.id} className="rise flex min-h-0 flex-1 flex-col p-4 sm:p-5"><Panel t={t} /></div>
        </div>
      </div>
      <div className="flex items-stretch border-rule max-lg:order-first max-lg:border-b lg:border-t">
        <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'} className="grid w-14 shrink-0 place-items-center border-r border-rule text-white hover:bg-raise sm:w-16">{playing ? <Pause size={20} /> : <Play size={20} />}</button>
        <ol className="grid flex-1 grid-cols-5">
          {CH.map((c, i) => (
            <li key={c.id} className="not-first:border-l border-rule">
              <button onClick={() => go(i)} aria-current={i === ch ? 'step' : undefined} aria-label={`${i + 1}. ${c.name}`} className={`relative flex min-h-14 w-full items-center gap-2.5 px-2 text-left text-[15px] font-semibold transition-colors max-md:justify-center md:px-4 ${i === ch ? 'bg-raise text-white' : 'text-mute hover:bg-raise/60 hover:text-white'}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[14px] ${i === ch ? 'bg-safety text-white' : 'bg-[#222c38]'}`}>{i + 1}</span><span className="max-md:hidden">{c.name}</span>
                <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-safety" style={{ transform: `scaleX(${i === ch ? t / c.len : 0})` }} />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="order-[-1] border-b border-rule px-4 py-2.5 text-[17px] font-semibold text-white md:hidden">{ch + 1}. {chapter.name}</p>
    </div>
  )
}

const ICONS = [FileInput, Cpu, UserCheck, FileOutput], ROLES = ['In', 'AI', 'Engineer', 'Out']
function Flow({ labels, at }) {
  return (
    <div className="border-b border-rule px-4 pt-4 pb-3 sm:px-5">
      <ol className="flex items-center">
        {ICONS.map((I, i) => (
          <li key={i} className={`flex items-center ${i ? 'flex-1' : ''}`}>
            {i > 0 && <span className="mx-1.5 h-0.5 flex-1 overflow-hidden rounded bg-[#2a3542]"><span className="block h-full origin-left bg-sky1 transition-transform duration-500" style={{ transform: `scaleX(${at >= i ? 1 : 0})` }} /></span>}
            <span className="flex items-center gap-1.5"><span className={`grid h-9 w-9 place-items-center rounded-full border-2 transition-colors duration-300 ${at === i ? (i === 2 ? 'border-warn bg-warn text-slate0' : 'border-safety bg-safety text-white') : at > i ? 'border-sky1 text-sky1' : 'border-[#3a4858] text-mute'}`}><I size={17} /></span></span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-[16px]" aria-live="off"><b className={at === 2 ? 'text-[#ffc355]' : 'text-sky1'}>{ROLES[at]}</b><span className="ml-2 text-white">{labels[at]}</span></p>
    </div>
  )
}

const Verdict = ({ on, by = 'Engineer', children }) => (
  <div className="mt-auto pt-4"><p className={`flex items-center gap-2.5 rounded-md px-3.5 py-3 text-[15px] font-semibold transition-all duration-400 ${on ? 'bg-[#173a2b] text-[#b7ecd1]' : 'translate-y-1 bg-raise text-mute opacity-0'}`}><UserCheck size={18} className="shrink-0" /><span>{by} {children}</span></p></div>
)

function Read({ t }) {
  const items = useMemo(() => massedBom(pump, 'base'), []), ids = found(t), total = items.filter((p) => ids.includes(p.id)).reduce((a, p) => a + p.total, 0)
  return (
    <>
      <ul className="grid gap-px">
        {FOUND.map((id) => items.find((p) => p.id === id)).map((p) => (
          <li key={p.id} className={`grid grid-cols-[24px_minmax(0,1fr)_32px_64px] items-center gap-2 text-[14px] leading-[25px] transition-all duration-400 ${ids.includes(p.id) ? 'text-white' : 'translate-x-2 opacity-0'}`}><span className="text-right text-mute">{p.no}</span><span className="truncate">{p.name}</span><span className="text-right text-mute">×{p.qty}</span><span className="text-right text-mute">{kg(p.total)}</span></li>
        ))}
      </ul>
      <p className="mt-2 mb-3 flex justify-between border-t border-rule pt-2 text-[16px] font-semibold"><span className="text-white">{ids.length} of 14 lines</span><span className="text-white">{total.toFixed(1)} kg</span></p>
      <Verdict on={t > 10.4}>confirms the parts list</Verdict>
    </>
  )
}

function CheckPanel({ t }) {
  const rows = pump.checks(pump.variants[t < 13 ? 'change' : 'fixed']), done = clamp(Math.floor((t - 1) / 1.1 + 0.35), 0, 6)
  return (
    <>
      <ul className="grid gap-[15px]">
        {rows.map((c, i) => {
          const on = i < done, top = 2.6, w = clamp(c.value / c.min / top)
          return (
            <li key={c.name} className="text-[15px]">
              <p className="flex justify-between gap-3"><span className={on ? 'text-white' : 'text-mute'}>{c.name}</span><b className={!on ? 'text-transparent' : c.ok ? 'text-white' : 'text-[#ffc355]'}>{show(c)}</b></p>
              <div className="relative mt-1.5 h-2 rounded-full bg-[#222c38]"><div className={`h-full rounded-full transition-[width,background-color] duration-700 ${c.ok ? 'bg-good' : 'bg-warn'}`} style={{ width: on ? w * 100 + '%' : 0 }} /><span className="absolute -top-1 h-4 w-0.5 bg-white" style={{ left: 100 / top + '%' }} /></div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2.5 flex items-center gap-2 text-[14px] text-mute"><span className="h-3.5 w-0.5 bg-white" />Minimum set by the engineer</p>
      {t < 14.4 ? <p className={`mt-auto flex gap-2.5 rounded-md bg-[#3a2a0c] px-3.5 py-3 text-[15px] text-[#ffdc9a] transition-opacity duration-400 ${t > 8.6 ? '' : 'opacity-0'}`}><Wrench size={18} className="mt-0.5 shrink-0" /><span><b>AI suggests:</b> cut the volute tongue back by 3.5 mm. The gap becomes 6.9%.</span></p>
        : <Verdict on>accepts the fix</Verdict>}
    </>
  )
}

function Build({ t }) {
  const i = Math.floor(t / STEP_S)
  return (
    <>
      <ol className="grid">
        {STEPS.map((s, k) => {
          const on = k === i, done = k < i
          return (
            <li key={s.name} className={`relative flex gap-3.5 rounded-md px-2.5 py-2 transition-colors duration-300 ${on ? 'bg-safety text-white' : ''}`}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${on ? 'bg-white text-safety' : done ? 'bg-[#173a2b] text-good' : 'bg-[#222c38] text-mute'}`}>{done ? <Check size={16} /> : k + 1}</span>
              <div className="text-[15px] leading-snug"><p className={`font-semibold ${on || done ? 'text-white' : 'text-mute'}`}>{s.name}</p><p className={on ? 'text-white' : 'text-mute'}>{s.note}</p></div>
            </li>
          )
        })}
      </ol>
      <Verdict on={t > STEPS.length * STEP_S + 1.2}>approves the order</Verdict>
    </>
  )
}

// Same values as the monitoring demo, drawn as a function of time so that a pause holds them still.
const wobble = (x, a) => a * (Math.sin(x * 9.1) + Math.sin(x * 23.7 + 1) + Math.sin(x * 41.3 + 2)) / 3
const valueAt = (k, x) => { const w = wear(x), c = curve(w); return c[k] + wobble(x + (k === 'vib' ? 3 : 0), k === 'vib' ? 0.12 + 0.5 * w : k === 'inlet' ? 0.01 + 0.012 * w : 0.3) }
function Trace({ k, t }) {
  const c = LIM.find((q) => q.k === k), [lo, hi] = c.dom, W = 360, H = 76, y = (v) => H - ((v - lo) / (hi - lo)) * H, v = valueAt(k, t)
  const lv = !c.lim ? 0 : c.lim.low ? (v <= c.lim.alarm ? 2 : v <= c.lim.warn ? 1 : 0) : v >= c.lim.alarm ? 2 : v >= c.lim.warn ? 1 : 0
  const pts = []; for (let x = 0; x <= t; x += 0.12) pts.push(`${((x / 18) * W).toFixed(1)},${y(clamp(valueAt(k, x), lo, hi)).toFixed(1)}`)
  return (
    <figure className="m-0">
      <figcaption className="flex items-baseline justify-between text-[14px] text-[#c5d0db]">{c.name}<span className={`text-[22px] leading-none font-semibold ${['text-white', 'text-[#ffc355]', 'text-[#ff8d86]'][lv]}`}>{v.toFixed(c.d)} <span className="text-[13px] font-normal text-mute">{c.unit}</span></span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-1.5 h-[76px] w-full overflow-visible border-b border-rule" aria-hidden="true">
        {c.lim && <><path d={`M0 ${y(c.lim.warn)}H${W}`} stroke="#f59e0b" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /><path d={`M0 ${y(c.lim.alarm)}H${W}`} stroke="#f2554d" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /></>}
        <polyline points={pts.join(' ')} fill="none" stroke={['#7da7ff', '#f59e0b', '#f2554d'][lv]} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  )
}
function Watch({ t }) {
  const w = wear(t), alarm = w > 0.62 && t < 15
  return (
    <>
      <div className="grid gap-4"><Trace k="inlet" t={t} /><Trace k="vib" t={t} /></div>
      <div className={`mt-4 rounded-md border px-3.5 py-3 text-[15px] leading-snug transition-all duration-400 ${w > 0.3 || t > 10 ? '' : 'translate-y-1 opacity-0'} ${t >= 15 ? 'border-[#2f6b4d]' : alarm ? 'border-fault' : 'border-warn'}`}>
        {t >= 15 ? <p className="flex gap-2.5 text-[#b7ecd1]"><Check size={18} className="mt-0.5 shrink-0" /><span><b>Filter cleaned.</b> Pressure and vibration are back to normal. No parts were replaced.</span></p>
          : <div className="flex gap-2.5">{alarm ? <OctagonAlert size={18} className="mt-0.5 shrink-0 text-fault" /> : <TriangleAlert size={18} className="mt-0.5 shrink-0 text-warn" />}<div><p className="font-semibold text-white">{alarm ? 'Impeller, item 4, is cavitating' : 'Inlet pressure is falling'}</p><p className="text-[#c5d0db]">Likely cause: clogged suction filter</p><p className="text-white"><b>Next:</b> clean the filter{alarm ? ' now' : ' at the next stop'}</p></div></div>}
      </div>
      <Verdict on={t > 12}>orders the filter cleaning</Verdict>
    </>
  )
}

function Learn({ t }) {
  const rows = pump.checks(pump.variants.base), bad = npsh(-0.25)
  return (
    <>
      <p className="flex items-center gap-2.5 text-[15px] text-[#c5d0db]"><OctagonAlert size={18} className="shrink-0 text-fault" />From service: cavitation with a clogged filter</p>
      <h3 className="mt-5 text-[16px] text-white">Checks for the next revision</h3>
      <ul className="mt-2 grid text-[15px]">
        {rows.map((c) => <li key={c.name} className="flex items-center gap-2.5 border-b border-rule py-[7px] text-mute"><Check size={16} className="shrink-0 text-good" />{c.name}</li>)}
        <li className={`mt-2 rounded-md bg-safety px-3 py-2.5 text-white transition-all duration-500 ${t > 2.4 ? '' : '-translate-y-2 opacity-0'}`}>
          <p className="flex items-center gap-2.5 font-semibold"><Plus size={17} className="shrink-0" />Margin with a clogged filter</p>
          <p className={`mt-1 pl-7 transition-opacity duration-400 ${t > 4 ? '' : 'opacity-0'}`}>{bad.toFixed(1)} m today, minimum 1.0 m. The design now fails this check before it is built.</p>
        </li>
      </ul>
      <Verdict on={t > 7}>approves the new check</Verdict>
    </>
  )
}
const PANELS = { read: Read, check: CheckPanel, build: Build, watch: Watch, learn: Learn }

const ROLESPLIT = [
  ['CAD', 'Names and counts every part', 'Confirms the list'],
  ['Checks', 'Measures each limit on each revision', 'Sets the limits, accepts the fix'],
  ['Assembly', 'Drafts the steps and the animation', 'Approves the order'],
  ['Machine', 'Watches the signals, names the part', 'Decides when to stop'],
  ['Learning', 'Drafts a new check', 'Approves or rejects it'],
]
const AIM = [
  { name: 'You can see it here today', color: '#4cc38a', items: ['Parts list from the model', 'Design checks with pass and warning', 'Animated assembly steps', 'Alerts that name a part'], note: 'On our demo machines, with simulated data' },
  { name: 'Next, in a pilot with you', color: '#2563eb', items: ['Your own STEP files', 'Limits set by your engineers', 'Logs from one of your machines'], note: 'One machine, one workflow' },
  { name: 'What we aim for', color: '#f59e0b', items: ['Each fault in service becomes a check in the next design'], note: 'Your engineer still approves every change' },
]

function Loop() {
  const N = [['Design', 150, 40], ['Build', 260, 150], ['Run', 150, 260], ['Learn', 40, 150]]
  return (
    <svg viewBox="-10 -10 320 320" className="mx-auto w-full max-w-[340px]" role="img" aria-label="Loop: design, build, run, learn, and back to design">
      <circle cx="150" cy="150" r="110" fill="none" stroke="#cfd6dd" strokeWidth="10" />
      <path d="M150 260A110 110 0 0 1 40 150A110 110 0 0 1 150 40" fill="none" stroke="#f59e0b" strokeWidth="10" strokeDasharray="3 13" strokeLinecap="round" />
      <circle r="9" fill="#2563eb"><animateMotion dur="9s" repeatCount="indefinite" path="M150 40A110 110 0 0 1 260 150A110 110 0 0 1 150 260A110 110 0 0 1 40 150A110 110 0 0 1 150 40" /></circle>
      {N.map(([n, x, y], i) => <g key={n}><circle cx={x} cy={y} r="40" fill={i === 3 ? '#fff7e6' : '#0b0f14'} stroke={i === 3 ? '#f59e0b' : 'none'} strokeWidth="2" /><text x={x} y={y + 6} textAnchor="middle" fontSize="18" fontWeight="650" fill={i === 3 ? '#131a22' : '#fff'}>{n}</text></g>)}
    </svg>
  )
}

export default function Workflows() {
  const [book, setBook] = useState(null)
  return (
    <Layout page="workflows" book={book} setBook={setBook}>
      <section className="bg-slate0 pt-8 pb-14 text-white wrap md:pt-10">
        <h1 className="max-w-[24ch] text-[clamp(2rem,3.4vw,3rem)] leading-[1.06] tracking-[-.022em]">Five AI workflows on one pump</h1>
        <p className="mt-3 mb-6 max-w-[60ch] text-[#c5d0db]">Follow one machine from CAD file to service and back. AI does the repetitive work, and an engineer decides at every step.</p>
        <Player />
        <p className="mt-3 text-[14px] text-mute">Demonstration. The checks and masses are calculated from the pump data. The AI steps and the sensor values are simulated.</p>
      </section>

      <section className="bg-fog py-16 wrap md:py-20">
        <h2 className="text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">What AI does, and what stays with your engineer</h2>
        <ul className="mt-9 grid gap-3">
          {ROLESPLIT.map(([n, a, b]) => (
            <li key={n} className="grid items-stretch gap-y-2 md:grid-cols-[130px_minmax(0,1fr)_40px_minmax(0,1fr)]">
              <h3 className="self-center text-[18px]">{n}</h3>
              <p className="flex items-center gap-3 rounded-md bg-slate0 px-4 py-3.5 text-white"><Cpu size={19} className="shrink-0 text-sky1" aria-label="AI" />{a}</p>
              <ArrowRight size={20} className="place-self-center text-safety max-md:hidden" aria-hidden="true" />
              <p className="flex items-center gap-3 rounded-md border border-[#cfd6dd] bg-white px-4 py-3.5"><UserCheck size={19} className="shrink-0 text-[#b86e00]" aria-label="Engineer" />{b}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="aim" className="bg-white py-16 wrap md:py-20">
        <h2 className="text-[clamp(1.7rem,2.8vw,2.4rem)] leading-tight tracking-[-.015em]">What we aim to do: close the loop</h2>
        <div className="mt-9 grid items-center gap-10 lg:grid-cols-[380px_minmax(0,1fr)]">
          <Loop />
          <ol className="grid gap-6">
            {AIM.map((a) => (
              <li key={a.name} className="border-t-4 pt-3.5" style={{ borderColor: a.color }}>
                <h3 className="text-[20px]">{a.name}</h3>
                <ul className="mt-2.5 flex flex-wrap gap-2">{a.items.map((x) => <li key={x} className="rounded-md bg-fog px-3 py-1.5 text-[16px]">{x}</li>)}</ul>
                <p className="mt-2 text-[15px] text-soft">{a.note}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-11 flex flex-wrap gap-3"><button onClick={() => setBook('Automation Sprint')} className="btn bg-safety text-white hover:bg-[#1d4fd0]">Discuss a pilot</button><a href="/#demo" className="btn border border-[#8996a3] hover:border-ink">Try the demo yourself</a></div>
      </section>
    </Layout>
  )
}
