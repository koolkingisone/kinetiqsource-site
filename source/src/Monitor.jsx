import { useEffect, useRef, useState } from 'react'
import { ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RotateCcw, Zap, TriangleAlert, OctagonAlert, Info } from 'lucide-react'
import { newSim, stepSim, LIMITS, BPFO, MIN_PER_SAMPLE } from './engineering.js'

const KEEP = 90 // points on screen, 3 simulated hours
const CHARTS = [
  { k: 'torque', name: 'Torque, output', unit: 'Nm', dom: [60, 120], ticks: [60, 90, 120], d: 0 },
  { k: 'vib', name: 'Vibration', unit: 'mm/s RMS', dom: [0, 8], ticks: [0, 4, 8], d: 1, lim: LIMITS.vib },
  { k: 'temp', name: 'Bearing temp', unit: '°C', dom: [40, 110], ticks: [40, 75, 110], d: 0, lim: LIMITS.temp },
  { k: 'rpm', name: 'RPM, input', unit: 'rpm', dom: [1430, 1490], ticks: [1430, 1460, 1490], d: 0 },
]
const clock = (min) => `${String(Math.floor(((min / 60) % 24 + 24) % 24)).padStart(2, '0')}:${String(Math.floor(((min % 60) + 60) % 60)).padStart(2, '0')}`
const fresh = () => { const s = newSim(); s.t = 8 * 60 - KEEP * MIN_PER_SAMPLE; return { s, data: Array.from({ length: KEEP }, () => stepSim(s)) } }
const level = (c, v) => (!c.lim ? 0 : v >= c.lim.alarm ? 2 : v >= c.lim.warn ? 1 : 0)
const COLOR = ['#7da7ff', '#f59e0b', '#f2554d'], TONE = ['text-white', 'text-[#ffc355]', 'text-[#ff8d86]']

export default function Monitor({ active, setFault }) {
  const sim = useRef(null); sim.current ??= fresh()
  const [data, setData] = useState(() => sim.current.data), [on, setOn] = useState(false), [log, setLog] = useState([])
  const hit = useRef(new Set())
  const add = (e) => setLog((l) => [{ ...e, id: Math.random(), time: clock(sim.current.s.t) }, ...l].slice(0, 12))

  useEffect(() => {
    if (!active) return
    const id = setInterval(() => {
      if (document.hidden) return
      const { s } = sim.current, p = stepSim(s)
      sim.current.data = [...sim.current.data.slice(1 - KEEP), p]; setData(sim.current.data)
      if (!s.fault) return
      const once = (k, yes, e) => { if (yes && !hit.current.has(k)) { hit.current.add(k); add(e) } }
      once('v1', p.vib > LIMITS.vib.warn, { tone: 1, title: `Vibration above ${LIMITS.vib.warn} mm/s at the motor-side bearing`, text: `Peaks at ${BPFO.toFixed(0)} Hz and its multiples match the outer race of a 6208 at 1,450 rpm.`, act: 'Take a grease or oil sample and check again within 24 hours. Order one 6208.' })
      once('t1', p.temp > LIMITS.temp.warn, { tone: 1, title: `Bearing temperature above ${LIMITS.temp.warn} °C`, text: 'Temperature rises hours after vibration. The damage is spreading.', act: 'Plan a stop. Replace bearing item 9 at the next shift change.' })
      once('v2', p.vib > LIMITS.vib.alarm, { tone: 2, title: `Vibration above ${LIMITS.vib.alarm} mm/s, alarm`, text: 'Continued running can damage the Ø80 bore and the z19 pinion.', act: 'Stop the conveyor. Replace bearing item 9, then measure the bore (Ø80 H7) and inspect the pinion teeth.' })
    }, 250)
    return () => clearInterval(id)
  }, [active])

  const last = data.at(-1), mean = (k) => data.slice(-5).reduce((a, p) => a + p[k], 0) / 5
  const worst = Math.max(...CHARTS.map((c) => level(c, mean(c.k))))
  useEffect(() => { setFault(worst === 2 ? 1 : worst === 1 ? 0.75 : on ? 0.35 : 0) }, [worst, on])

  const inject = () => { hit.current.clear(); sim.current.s.fault = true; setOn(true); add({ tone: 0, title: 'Demo: outer-race damage started on bearing item 9', text: 'Vibration should react first. Temperature follows later.' }) }
  const reset = () => { sim.current.s.fault = false; hit.current.clear(); setOn(false); setLog([]); add({ tone: 0, title: 'Demo reset: bearing as new', text: 'All values are returning to normal.' }) }
  const idle = !on && !log.length

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-rule p-3">
        <button onClick={inject} disabled={on} className="btn bg-fault px-4 text-slate0 hover:bg-[#ff7a72] disabled:bg-[#4a2b2c] disabled:text-[#c99b98] max-sm:w-full"><Zap size={18} />{on ? 'Bearing Fault Active' : 'Inject Bearing Fault'}</button>
        <button onClick={reset} disabled={idle} className="btn border border-[#4a5a6c] px-4 text-white hover:border-white disabled:opacity-45 max-sm:w-full"><RotateCcw size={17} />Reset Normal Operation</button>
        <p className="text-[14px] text-mute xl:ml-auto">Simulated. 1 second = 8 minutes.</p>
      </div>
      <div className="grid gap-px bg-rule sm:grid-cols-2">
        {CHARTS.map((c) => {
          const lv = level(c, mean(c.k))
          return (
            <figure key={c.k} className="m-0 bg-panel px-3 pt-2.5 pb-1">
              <figcaption className="flex items-baseline justify-between gap-2"><span className="text-[14px] text-[#c5d0db]">{c.name}</span><span className={`text-[22px] leading-none font-semibold transition-colors ${TONE[lv]}`}>{last[c.k].toFixed(c.d)} <span className="text-[13px] font-normal text-mute">{c.unit}</span></span></figcaption>
              <div className="mt-1.5 h-[118px]" role="img" aria-label={`${c.name} over the last three hours, now ${last[c.k].toFixed(c.d)} ${c.unit}`}>
                {active && <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
                    <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tickCount={4} tickFormatter={clock} tick={{ fill: '#8a99a9', fontSize: 12 }} axisLine={{ stroke: '#2a3542' }} tickLine={false} height={20} interval="preserveStartEnd" minTickGap={30} />
                    <YAxis domain={c.dom} ticks={c.ticks} allowDataOverflow width={36} tick={{ fill: '#8a99a9', fontSize: 12 }} axisLine={false} tickLine={false} />
                    {c.lim && <ReferenceLine y={c.lim.warn} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: `warn ${c.lim.warn}`, position: 'insideTopLeft', fill: '#ffc355', fontSize: 12, dy: -17 }} />}
                    {c.lim && <ReferenceLine y={c.lim.alarm} stroke="#f2554d" strokeDasharray="4 4" label={{ value: `alarm ${c.lim.alarm}`, position: 'insideTopLeft', fill: '#ff8d86', fontSize: 12, dy: -17 }} />}
                    <Tooltip isAnimationActive={false} cursor={{ stroke: '#5a6b7d' }} contentStyle={{ background: '#0b0f14', border: '1px solid #3a4858', borderRadius: 4, fontSize: 13, padding: '4px 9px' }} labelStyle={{ color: '#9aa8b7' }} itemStyle={{ color: '#fff', padding: 0 }} labelFormatter={clock} formatter={(v) => [`${v.toFixed(c.d + 1)} ${c.unit}`, c.name]} />
                    <Line dataKey={c.k} stroke={COLOR[lv]} strokeWidth={2} dot={false} isAnimationActive={false} type="linear" />
                  </ComposedChart>
                </ResponsiveContainer>}
              </div>
            </figure>
          )
        })}
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-rule px-4 pt-3 pb-1"><h3 className="text-[16px]">Maintenance log</h3><p className="text-right text-[13px] leading-tight text-mute">Vibration limits: ISO 10816-1, class I</p></div>
      <ul className="thin flex-1 overflow-y-auto px-4 pb-3 max-lg:h-[300px] lg:min-h-0" role="log" aria-label="Maintenance alerts" tabIndex={0}>
        {!log.length && <li className="py-2 text-[15px] text-[#c5d0db]">No alerts. All four values are inside their limits.</li>}
        {log.map((e) => {
          const I = [Info, TriangleAlert, OctagonAlert][e.tone]
          return (
            <li key={e.id} className="rise grid grid-cols-[20px_minmax(0,1fr)] gap-x-2.5 border-b border-rule py-2.5 text-[14px] leading-snug last:border-0">
              <I size={18} className={['text-sky1', 'text-warn', 'text-fault'][e.tone]} aria-hidden="true" />
              <div><p className="flex justify-between gap-3 text-[15px] font-semibold text-white"><span>{e.title}</span><time className="shrink-0 text-[13px] font-normal text-mute">{e.time}</time></p>
                <p className="text-[#b9c5d1]">{e.text}</p>{e.act && <p className="mt-1 text-white"><b>Action:</b> {e.act}</p>}</div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
