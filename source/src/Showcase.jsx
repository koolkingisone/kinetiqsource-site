import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Scan, Grid3x3, SquareSplitVertical, Play, Pause, RotateCw, Plus, Minus, Maximize, Tag } from 'lucide-react'
import { Viewer, massedBom } from './viewer.js'
import { VARIANTS } from './engineering.js'
import Inspect from './Inspect.jsx'
import Automate from './Automate.jsx'
import Monitor from './Monitor.jsx'

const TABS = [
  { id: 'visualize', no: '01.', name: 'VISUALIZE', sub: 'CAD and technical animation' },
  { id: 'automate', no: '02.', name: 'AUTOMATE', sub: 'Engineering workflow' },
  { id: 'monitor', no: '03.', name: 'MONITOR', sub: 'Telemetry and maintenance' },
]
const VIEWS = [
  { id: 'solid', name: 'Solid', long: 'Solid shaded', Icon: Box },
  { id: 'section', name: 'Section', long: 'Section through the housing', Icon: SquareSplitVertical },
  { id: 'xray', name: 'X-ray', long: 'X-ray, translucent housing', Icon: Scan },
  { id: 'wire', name: 'Edges', long: 'Wireframe, engineering edges', Icon: Grid3x3 },
]
const COLS = { visualize: 'lg:grid-cols-[minmax(0,1fr)_400px]', automate: 'lg:grid-cols-2', monitor: 'lg:grid-cols-[minmax(0,.72fr)_minmax(0,1fr)]' }

export default function Showcase() {
  const host = useRef(), layer = useRef(), viewer = useRef()
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState('visualize')
  const [view, setView] = useState('section')
  const [selected, setSelected] = useState(null)
  const [explode, setExplode] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [rotate, setRotate] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [notes, setNotes] = useState(true)
  const [variant, setVariant] = useState('base')
  const [highlight, setHighlight] = useState(null)
  const [fault, setFault] = useState(0)
  const [zoomReady, setZoomReady] = useState(false)
  const items = useMemo(() => massedBom(variant), [variant])

  useEffect(() => {
    try { viewer.current = new Viewer(host.current, layer.current, { select: setSelected, explode: setExplode, zoomReady: setZoomReady }) } catch (e) { console.error(e); setFailed(true) }
    return () => { viewer.current?.dispose(); viewer.current = null }
  }, [])
  useEffect(() => {
    viewer.current?.set({ tab, view, playing: playing && tab === 'visualize', notes, variant, fault: tab === 'monitor' ? fault : 0,
      selected: tab === 'visualize' ? selected : null, explode: tab === 'visualize' ? explode : 0, rotate: tab === 'monitor' || (rotate && tab === 'visualize'), highlight: tab === 'automate' ? highlight : null })
  }, [tab, view, selected, explode, playing, rotate, notes, variant, highlight, fault])

  const go = (id) => {
    if (id === tab) return
    setPlaying(false); setSelected(null); setTab(id)
    if (id === 'automate') setView('section')
  }
  const keys = (e) => {
    const i = TABS.findIndex((t) => t.id === tab), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 2 }[e.key]
    if (n === undefined) return
    e.preventDefault(); const t = TABS[(n + 3) % 3]; go(t.id); document.getElementById('tab-' + t.id).focus()
  }
  // Parts are easier to recognise whole, so leaving 0% switches the section off.
  const whole = () => { if (view === 'section' && explode === 0) setView('solid') }
  const slide = (v) => { setPlaying(false); whole(); setExplode(v) }
  const v = viewer.current
  const pickVariant = useCallback((k) => setVariant(k), [])

  return (
    <section id="demo" aria-label="Interactive demo" className="mt-8 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="text-[19px]">One assembly, three capabilities</h2>
        <p className="text-[14px] text-mute">Conveyor drive, 1.5 kW, ratio 11.92. Demo model with simulated data.</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-rule bg-panel">
        <div role="tablist" aria-label="Pipeline stage" onKeyDown={keys} className="grid grid-cols-3 border-b border-rule">
          {TABS.map((t) => (
            <button key={t.id} id={'tab-' + t.id} role="tab" aria-selected={tab === t.id} aria-controls="stage" tabIndex={tab === t.id ? 0 : -1} onClick={() => go(t.id)}
              className={`relative min-h-14 border-rule px-2 py-2.5 text-center transition-colors not-first:border-l sm:px-5 sm:text-left ${tab === t.id ? 'bg-raise text-white' : 'text-mute hover:bg-raise/60 hover:text-white'}`}>
              <span className="block text-[13px] font-semibold sm:text-[16px]"><span className="mr-1.5 max-sm:hidden">{t.no}</span>{t.name}</span>
              <span className="hidden text-[14px] text-mute sm:block">{t.sub}</span>
              <span className={`absolute inset-x-0 bottom-0 h-[3px] origin-left bg-safety transition-transform duration-300 ${tab === t.id ? 'scale-x-100' : 'scale-x-0'}`} />
            </button>
          ))}
        </div>

        <div id="stage" role="tabpanel" aria-labelledby={'tab-' + tab} className={`grid lg:h-[730px] ${COLS[tab]}`}>
          <div className="flex flex-col lg:min-h-0">
            <div className="relative flex flex-wrap items-center gap-1 border-b border-rule p-1.5">
              {tab !== 'monitor' ? (
                <div role="radiogroup" aria-label="Display style" className="flex gap-1 max-sm:w-full">
                  {VIEWS.map(({ id, name, long, Icon }) => <button key={id} role="radio" aria-checked={view === id} title={long} aria-label={long} onClick={() => setView(id)} className="tool max-sm:flex-1 max-sm:px-1"><Icon size={16} className="max-sm:hidden" aria-hidden="true" />{name}</button>)}
                </div>
              ) : <MachineState fault={fault} />}
              <div className="ml-auto flex gap-0.5 max-sm:absolute max-sm:top-full max-sm:right-1 max-sm:z-10 max-sm:pt-1">
                {tab === 'visualize' && <button className="tool px-2.5" aria-pressed={notes} title="Speed and torque labels" aria-label="Speed and torque labels" onClick={() => setNotes(!notes)}><Tag size={16} /></button>}
                <button className="tool px-2.5" title="Zoom in" aria-label="Zoom in" onClick={() => v?.zoom(0.78)}><Plus size={17} /></button>
                <button className="tool px-2.5" title="Zoom out" aria-label="Zoom out" onClick={() => v?.zoom(1.28)}><Minus size={17} /></button>
                <button className="tool px-2.5" title="Reset the view" aria-label="Reset the view" onClick={() => { setSelected(null); v?.resetView() }}><Maximize size={16} /></button>
              </div>
            </div>
            <div className="relative h-[clamp(330px,52vh,480px)] bg-[radial-gradient(ellipse_at_50%_35%,#25313e,#10161d_75%)] lg:h-auto lg:min-h-0 lg:flex-1">
              <div ref={host} className="absolute inset-0 overflow-hidden" />
              <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden [&_button]:pointer-events-auto" />
              {failed && <p className="absolute inset-0 grid place-items-center p-8 text-center text-[#c5d0db]">This browser has 3D graphics switched off, so the model can't be drawn. The parts list, checks and telemetry still work.</p>}
            </div>
            <div className="border-t border-rule px-3 py-2.5">
              {tab === 'visualize' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button onClick={() => { setSelected(null); if (!playing) whole(); setPlaying(!playing) }} className="tool bg-raise max-sm:flex-1" aria-pressed={playing}>{playing ? <Pause size={16} /> : <Play size={16} />}{playing ? 'Pause' : 'Play'} assembly</button>
                  <button onClick={() => setRotate(!rotate)} className="tool bg-raise max-sm:flex-1" aria-pressed={rotate}><RotateCw size={16} />Drive rotation</button>
                  <label className="flex min-w-[220px] flex-1 items-center gap-3 text-[14px] text-[#c5d0db]">Explode
                    <input type="range" min="0" max="1" step="0.005" value={explode} style={{ '--p': explode * 100 + '%' }} onChange={(e) => slide(+e.target.value)} aria-valuetext={Math.round(explode * 100) + ' percent exploded'} />
                    <output className="w-11 text-right text-white tabular-nums">{Math.round(explode * 100)}%</output></label>
                </div>
              )}
              {tab === 'automate' && <p className="py-2 text-[14px] text-[#c5d0db]">{variant === 'base' ? 'Released design: output shaft Ø40, bearings 6208.' : variant === 'change' ? 'Design change: output shaft Ø50, bearings 6210, shoulder Ø68.' : 'Design change with fix: shoulder relieved to Ø62 beside gear z71.'}</p>}
              {tab === 'monitor' && <p className="py-2 text-[14px] text-[#c5d0db]">Shafts are shown 60 times slower than real speed.</p>}
              {tab !== 'monitor' && <p className="mt-1 text-[13px] text-mute">{matchMedia('(pointer: coarse)').matches ? 'Swipe sideways to orbit, pinch to zoom, tap a part to inspect it.' : zoomReady ? 'Scroll to zoom, right-drag to pan.' : 'Drag to orbit. Click the model, then scroll to zoom.'}{tab === 'visualize' && rotate ? ' Shafts turn 60 times slower than real speed.' : ''}</p>}
            </div>
          </div>
          <div className="border-rule max-lg:border-t lg:min-h-0 lg:border-l">
            {tab === 'visualize' && <Inspect items={items} selected={selected} onSelect={(id) => { setPlaying(false); setSelected(id) }} />}
            <div hidden={tab !== 'automate'} className="h-full"><Automate active={tab === 'automate'} variant={variant} setVariant={pickVariant} setHighlight={setHighlight} /></div>
            <div hidden={tab !== 'monitor'} className="h-full"><Monitor active={tab === 'monitor'} setFault={setFault} /></div>
          </div>
        </div>
      </div>
    </section>
  )
}

function MachineState({ fault }) {
  const s = fault >= 1 ? ['bg-fault', 'Alarm: bearing 6208, item 9'] : fault > 0 ? ['bg-warn', 'Warning: bearing 6208, item 9'] : ['bg-good', 'Running normally']
  return <p role="status" className="flex min-h-9.5 items-center gap-2.5 px-2.5 text-[15px] font-semibold text-white"><span className={`h-2.5 w-2.5 rounded-full ${s[0]}`} />{s[1]}</p>
}
