import { useEffect, useRef, useState } from 'react'
import { ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RotateCcw, Zap, TriangleAlert, OctagonAlert, Info } from 'lucide-react'

const KEEP = 90 // points on screen, 3 simulated hours
const MIN_PER_SAMPLE = 2
const clock = (min) => `${String(Math.floor(((min / 60) % 24 + 24) % 24)).padStart(2, '0')}:${String(Math.floor(((min % 60) + 60) % 60)).padStart(2, '0')}`
const fresh = (T) => { const s = T.newSim(); s.t = 8 * 60 - KEEP * MIN_PER_SAMPLE; return { s, data: Array.from({ length: KEEP }, () => T.stepSim(s)) } }
const level = (c, v) => (!c.lim ? 0 : c.lim.low ? (v <= c.lim.alarm ? 2 : v <= c.lim.warn ? 1 : 0) : v >= c.lim.alarm ? 2 : v >= c.lim.warn ? 1 : 0)
const COLOR = ['#7da7ff', '#f59e0b', '#f2554d'], TONE = ['text-white', 'text-[#ffc355]', 'text-[#ff8d86]']

export default function Monitor({ asm, active, setFault }) {
  const T = asm.telemetry, CHARTS = T.charts
  const sim = useRef(null); sim.current ??= fresh(T)
  const [data, setData] = useState(() => sim.current.data), [on, setOn] = useState(false), [log, setLog] = useState([])
  const hit = useRef(new Set())
  const add = (e) => setLog((l) => [{ ...e, id: Math.random(), time: clock(sim.current.s.t) }, ...l].slice(0, 12))

  useEffect(() => {
    if (!active) return
    const id = setInterval(() => {
      if (document.hidden) return
      const { s } = sim.current, p = T.stepSim(s)
      sim.current.data = [...sim.current.data.slice(1 - KEEP), p]; setData(sim.current.data)
      if (!s.fault) return
      T.alerts.forEach((a, i) => { if (a.when(p) && !hit.current.has(i)) { hit.current.add(i); add(a) } })
    }, 250)
    return () => clearInterval(id)
  }, [active])

  const last = data.at(-1), mean = (k) => data.slice(-5).reduce((a, p) => a + p[k], 0) / 5
  const worst = Math.max(...CHARTS.map((c) => level(c, mean(c.k))))
  useEffect(() => { setFault(worst === 2 ? 1 : worst === 1 ? 0.75 : on ? 0.35 : 0) }, [worst, on])

  const inject = () => { hit.current.clear(); sim.current.s.fault = true; setOn(true); add({ tone: 0, ...T.started }) }
  const reset = () => { sim.current.s.fault = false; hit.current.clear(); setOn(false); setLog([]); add({ tone: 0, ...T.cleared }) }
  const idle = !on && !log.length

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-rule p-3">
        <button onClick={inject} disabled={on} className="btn bg-fault px-4 text-slate0 hover:bg-[#ff7a72] disabled:bg-[#4a2b2c] disabled:text-[#c99b98] max-sm:w-full"><Zap size={18} />{on ? T.active : T.inject}</button>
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
                    {c.lim && <ReferenceLine y={c.lim.warn} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: `warn ${c.lim.warn}`, position: c.lim.low ? 'insideBottomLeft' : 'insideTopLeft', fill: '#ffc355', fontSize: 12, dy: c.lim.low ? -2 : -17 }} />}
                    {c.lim && <ReferenceLine y={c.lim.alarm} stroke="#f2554d" strokeDasharray="4 4" label={{ value: `alarm ${c.lim.alarm}`, position: c.lim.low ? 'insideBottomLeft' : 'insideTopLeft', fill: '#ff8d86', fontSize: 12, dy: c.lim.low ? 14 : -17 }} />}
                    <Tooltip isAnimationActive={false} cursor={{ stroke: '#5a6b7d' }} contentStyle={{ background: '#0b0f14', border: '1px solid #3a4858', borderRadius: 4, fontSize: 13, padding: '4px 9px' }} labelStyle={{ color: '#9aa8b7' }} itemStyle={{ color: '#fff', padding: 0 }} labelFormatter={clock} formatter={(v) => [`${v.toFixed(c.d + 1)} ${c.unit}`, c.name]} />
                    <Line dataKey={c.k} stroke={COLOR[lv]} strokeWidth={2} dot={false} isAnimationActive={false} type="linear" />
                  </ComposedChart>
                </ResponsiveContainer>}
              </div>
            </figure>
          )
        })}
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-rule px-4 pt-3 pb-1"><h3 className="text-[16px]">Maintenance log</h3><p className="text-right text-[13px] leading-tight text-mute">{T.limitsNote}</p></div>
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
