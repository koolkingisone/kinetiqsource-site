import { useEffect, useRef, useState } from 'react'
import { FileInput, Ruler, ListChecks, FileText, Play, Loader, Check, TriangleAlert, Wrench, Copy, RotateCcw } from 'lucide-react'
import { VARIANTS, runChecks, LIFE_TARGET, bearingLife, contactRatio } from './engineering.js'
import { massedBom } from './viewer.js'
import { COUNTS } from './model.js'

const NODES = [
  { name: 'Ingest CAD Geometry (STEP/DMU)', idle: 'Reads parts and constraints', Icon: FileInput },
  { name: 'Interference & Clearance Check', idle: 'Measures each mating interface', Icon: Ruler },
  { name: 'BOM Validation & Mass Roll-Up', idle: 'Compares the parts list with the model', Icon: ListChecks },
  { name: 'Generate Compliance & Assembly Report', idle: 'Collects the results for review', Icon: FileText },
]
const START = NODES.map((n) => ({ state: 'idle', note: n.idle, time: null, pct: 0 }))
const int = (n) => Math.round(n).toLocaleString('en-US')
const show = (c) => `${c.value.toFixed(c.digits)}${c.unit ? ' ' + c.unit : ''}`

export default function Automate({ active, variant, setVariant, setHighlight }) {
  const [nodes, setNodes] = useState(START), [log, setLog] = useState([]), [running, setRunning] = useState(false), [report, setReport] = useState(null)
  const [copied, setCopied] = useState(false)
  const token = useRef(0), term = useRef()
  useEffect(() => { const t = term.current, r = t.querySelector('article'); t.scrollTo({ top: r ? r.offsetTop - t.offsetTop - 10 : 1e6 }) }, [log, report])
  // Leaving the tab stops the run.
  useEffect(() => { if (!active && token.current % 2) { token.current++; setRunning(false); setNodes(START); setLog([]); setHighlight(null) } }, [active])
  useEffect(() => () => { token.current += 2 }, [])

  async function run(key) {
    const me = (token.current += token.current % 2 ? 2 : 1) // odd while running
    const v = VARIANTS[key], checks = runChecks(v), items = massedBom(key), t0 = performance.now()
    const wait = (ms) => new Promise((ok, stop) => setTimeout(() => (token.current === me ? ok() : stop('stopped')), ms))
    const node = (i, p) => setNodes((n) => n.map((x, k) => (k === i ? { ...x, ...p } : x)))
    const say = (text, tone = '') => setLog((l) => [...l, { t: ((performance.now() - t0) / 1000).toFixed(1), text, tone }])
    setRunning(true); setReport(null); setCopied(false); setNodes(START); setLog([]); setVariant(key)
    let step = 0
    const begin = (i) => { step = performance.now(); node(i, { state: 'run', pct: 4, note: 'Running' }) }
    const end = (i, state, note) => node(i, { state, note, pct: 100, time: ((performance.now() - step) / 1000).toFixed(1) + ' s' })
    try {
      begin(0); say(key === 'base' ? 'open conveyor-drive_revB.step' : `open conveyor-drive_revC${key === 'fixed' ? '1' : ''}.step`, 'cmd')
      const groups = [['housing', ['case', 'cover', 'adapter']], ['torque path', ['pinion1', 'gear2', 'pinion3', 'gear4', 'output']], ['bearings and seal', ['brgIn', 'brgOut', 'brgSmall', 'seal']], ['fasteners', ['m8', 'm10']]]
      for (const [i, [n, ids]] of groups.entries()) {
        setHighlight({ ids, color: 'blue' }); await wait(480)
        const g = items.filter((p) => ids.includes(p.id)); say(`${n}: ${g.reduce((a, p) => a + p.qty, 0)} pieces, ${int(g.reduce((a, p) => a + p.tris, 0))} faces`); node(0, { pct: 25 * (i + 1) })
      }
      say('constraints: 3 shaft axes, 2 gear meshes, 6 bearing seats'); await wait(350)
      end(0, 'ok', `${items.length} items, ${items.reduce((a, p) => a + p.qty, 0)} pieces`)

      begin(1); say('check clearances --min-from drawing', 'cmd')
      for (const [i, c] of checks.clearance.entries()) {
        const gap = i === checks.clearance.length - 1
        setHighlight({ ids: c.parts, color: c.ok ? 'blue' : 'amber', focus: gap ? c.parts : undefined, gap })
        await wait(gap ? 900 : 650)
        say(`${c.name}: ${show(c)}, min ${c.min.toFixed(1)}  ${c.ok ? 'OK' : 'WARNING'}`, c.ok ? 'ok' : 'warn'); node(1, { pct: ((i + 1) / 6) * 100 })
        if (gap) await wait(c.ok ? 500 : 1300)
      }
      setHighlight({ ids: ['brgOut'], color: 'blue' }); await wait(600)
      say(`Bearing ${v.brg} at ${(v.overhung / 1000).toFixed(1)} kN drum load: ${int(Math.round(checks.life.hours / 100) * 100)} h L10h, min ${int(LIFE_TARGET)} h  ${checks.lifeOk ? 'OK' : 'WARNING'}`, checks.lifeOk ? 'ok' : 'warn')
      if (key !== 'base') say(`(6208 would give ${int(Math.round(bearingLife(32.5, v.overhung).hours / 100) * 100)} h, too short, hence the larger shaft)`)
      const bad = checks.clearance.filter((c) => !c.ok)
      end(1, bad.length ? 'warn' : 'ok', bad.length ? `${bad.length} warning, 5 of 6 passed` : '6 of 6 passed')

      begin(2); say('validate parts-list', 'cmd'); setHighlight({ ids: ['m8', 'm10'], color: 'blue' }); await wait(700)
      const m8 = COUNTS.coverHoles + COUNTS.adapterHoles, ok8 = items.find((p) => p.id === 'm8').qty === m8, ok10 = items.find((p) => p.id === 'm10').qty === COUNTS.motorHoles
      say(`M8 screws ${items.find((p) => p.id === 'm8').qty}/${m8} holes  ${ok8 ? 'OK' : 'MISMATCH'}`, ok8 ? 'ok' : 'warn'); node(2, { pct: 40 }); await wait(500)
      say(`M10 screws ${items.find((p) => p.id === 'm10').qty}/${COUNTS.motorHoles} holes  ${ok10 ? 'OK' : 'MISMATCH'}`, ok10 ? 'ok' : 'warn'); node(2, { pct: 60 }); await wait(400)
      const matched = items.filter((p) => p.solids > 0).length
      say(`parts-list lines found in model ${matched}/${items.length}  OK`, 'ok'); node(2, { pct: 80 }); await wait(400)
      const mass = items.reduce((a, p) => a + p.total, 0), was = massedBom('base').reduce((a, p) => a + p.total, 0), d = mass - was
      say(`mass roll-up ${mass.toFixed(2)} kg without motor${key === 'base' ? '' : ` (${d >= 0 ? '+' : ''}${d.toFixed(2)} kg)`}`); await wait(250)
      end(2, ok8 && ok10 ? 'ok' : 'warn', `${matched}/${items.length} OK, ${mass.toFixed(1)} kg`)

      begin(3); say('write report', 'cmd'); setHighlight(bad.length ? { ids: bad[0].parts, color: 'amber', focus: bad[0].parts, gap: true } : null)
      for (const p of [35, 70]) { await wait(420); node(3, { pct: p }) }
      await wait(350); end(3, 'ok', bad.length ? 'Report ready, on hold' : 'Report ready')
      const total = ((performance.now() - t0) / 1000).toFixed(1)
      say(`done in ${total} s, ${bad.length ? '1 warning' : 'no warnings'}`, bad.length ? 'warn' : 'ok')
      setReport({ v, bad, mass, life: checks.life.hours, items: items.length, total, min: checks.clearance.filter((c) => c.unit).reduce((a, c) => (c.value < a.value ? c : a)) })
      token.current = me + 1; setRunning(false)
    } catch (e) { if (e !== 'stopped') { setRunning(false); throw e } }
  }

  const changed = variant !== 'base'
  const text = report && [`Assembly report: conveyor drive, ${report.v.name.toLowerCase()}`, `Result: ${report.bad.length ? 'HOLD, 1 clearance warning' : 'PASS'}`, `Smallest clearance: ${report.min.name}, ${show(report.min)} (min ${report.min.min.toFixed(1)} mm)`, `Contact ratio: ${contactRatio(19, 71, 2).toFixed(2)} and ${contactRatio(21, 67, 2.5).toFixed(2)}`, `Output bearing ${report.v.brg}: ${int(Math.round(report.life / 100) * 100)} h L10h`, `Parts list: ${report.items}/${report.items} lines, ${report.mass.toFixed(1)} kg without motor`, 'Demo output from a simulated workflow.'].join('\n')
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true) } catch { setCopied(false) } }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-rule p-3">
        <button className="btn bg-safety px-4 text-white hover:bg-[#1d4fd0] disabled:bg-[#28406f] max-sm:w-full" disabled={running} onClick={() => run(variant)}>{running ? <Loader size={18} className="animate-spin" /> : report ? <RotateCcw size={18} /> : <Play size={18} />}{running ? 'Running' : 'Run Automated Workflow'}</button>
        <button role="switch" aria-checked={changed} onClick={() => run(changed ? 'base' : 'change')} className="flex min-h-11 items-center gap-3 text-[15px] text-[#dbe3eb]">
          <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${changed ? 'bg-warn' : 'bg-[#3a4858]'}`}><span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white transition-transform ${changed ? 'translate-x-5' : ''}`} /></span>Simulate Design Change</button>
        {changed && <p className="w-full text-[14px] text-[#c5d0db]">The conveyor gets longer. Drum load on the output shaft rises from 3.2 to 4.0 kN, so the shaft goes from Ø40 to Ø50.</p>}
      </div>

      <ol className="px-4 pt-3">
        {nodes.map((n, i) => {
          const { name, Icon } = NODES[i]
          const ring = { idle: 'border-[#3a4858] text-mute', run: 'border-safety bg-safety text-white', ok: 'border-good text-good', warn: 'border-warn bg-warn text-slate0' }[n.state]
          return (
            <li key={name} className="relative flex gap-3.5 pb-3">
              {i < 3 && <span className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-[#2a3542]"><span className={`block w-full transition-[height] duration-500 ${n.state === 'warn' ? 'bg-warn' : 'bg-good'}`} style={{ height: ['ok', 'warn'].includes(n.state) ? '100%' : 0 }} /></span>}
              <span className={`z-1 grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 bg-panel transition-colors ${ring}`}>{n.state === 'ok' ? <Check size={18} /> : n.state === 'warn' ? <TriangleAlert size={17} /> : <Icon size={17} />}</span>
              <div className="flex-1">
                <div className="flex justify-between gap-3"><b className="text-[15px] leading-tight font-semibold">{name}</b><span className="text-[14px] text-mute">{n.time}</span></div>
                <p className={`text-[14px] leading-snug ${n.state === 'warn' ? 'text-[#ffc355]' : 'text-mute'}`}>{n.note}</p>
                <div className="mt-1 h-[3px] rounded bg-[#222c38]"><div className={`h-full rounded transition-[width] duration-300 ${n.state === 'warn' ? 'bg-warn' : n.state === 'ok' ? 'bg-good' : 'bg-safety'}`} style={{ width: n.pct + '%' }} /></div>
              </div>
            </li>
          )
        })}
      </ol>

      <div ref={term} className="thin flex-1 overflow-y-auto border-t border-rule bg-[#0a0e13] px-4 py-3 max-lg:h-[340px] lg:min-h-0" role="log" aria-label="Workflow log" tabIndex={0}>
        {!log.length && <p className="font-mono text-[13px] text-mute">Ready. The run is paced so you can follow it. File import is simulated; clearances, bearing life and mass are calculated from the 3D model.</p>}
        {log.map((l, i) => <p key={i} className={`grid grid-cols-[38px_minmax(0,1fr)] font-mono text-[13px] leading-[1.65] ${{ cmd: 'text-white', ok: 'text-[#a9d9c0]', warn: 'text-[#ffc355]' }[l.tone] ?? 'text-[#a7b4c2]'}`}><span className="text-[#718195]">{l.t}</span><span>{l.tone === 'cmd' ? '› ' : ''}{l.text}</span></p>)}
        {report && (
          <article className="rise mt-3 rounded bg-white p-4 text-ink">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h4 className="text-[17px] font-semibold">Assembly report</h4><p className="text-[14px] text-soft">Conveyor drive, {report.v.name.toLowerCase()}</p></div>
              <span className={`rounded px-2.5 py-1 text-[14px] font-semibold ${report.bad.length ? 'bg-warn text-slate0' : 'bg-[#d8f1e4] text-[#0f5c3a]'}`}>{report.bad.length ? 'Hold: 1 warning' : 'Pass'}</span>
            </div>
            {report.bad.length > 0 && (
              <div className="mt-3 border-t border-[#dfe4e9] pt-3 text-[15px] leading-snug">
                <p><b>Gear z71 runs {show(report.bad[0])} from the new Ø68 shoulder. The minimum is 5.0 mm.</b></p>
                <p className="mt-1">Suggested fix: turn a Ø62 relief in the shoulder beside the gear. Clearance becomes 6.0 mm, and the bearing still seats against the full Ø68.</p>
                <button onClick={() => run('fixed')} className="btn mt-3 bg-slate0 px-4 text-white hover:bg-[#243040]"><Wrench size={17} />Apply fix and run again</button>
              </div>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[14px] leading-tight">
              {[['Smallest clearance', show(report.min)], ['Output bearing life', `${int(Math.round(report.life / 100) * 100)} h`], ['Parts list', `${report.items}/${report.items} OK`], ['Mass without motor', `${report.mass.toFixed(1)} kg`]].map(([a, b]) => <div key={a}><dt className="text-soft">{a}</dt><dd className={`text-[18px] font-semibold ${a === 'Smallest clearance' && report.bad.length ? 'text-[#a35c00]' : ''}`}>{b}</dd></div>)}
            </dl>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe4e9] pt-2 text-[14px] text-soft"><p className="flex-1 basis-52 leading-snug">Input for your technical file. An engineer still signs the release.</p><button onClick={copy} className="flex min-h-10 items-center gap-2 font-semibold text-ink hover:text-safety">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Copy report'}</button></div>
          </article>
        )}
      </div>
    </div>
  )
}
