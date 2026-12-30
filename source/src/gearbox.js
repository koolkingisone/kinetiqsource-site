// The conveyor gearbox, described for the viewer, the workflow and the telemetry tab.
import * as M from './model.js'
import * as E from './engineering.js'

const n = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
const { AXES } = M, S = E.SHAFTS
const hours = (h) => n(Math.round(h / 100) * 100)

export default {
  id: 'gearbox', name: 'Conveyor gearbox', line: 'Conveyor drive, 1.5 kW, ratio 11.92.', file: 'conveyor-drive', title: 'conveyor drive',
  aria: '3D model of a two-stage conveyor gearbox with motor',
  AXES, LAYOUT: M.LAYOUT, HOUSING: ['case', 'cover', 'adapter'], CUT: ['case', 'cover', 'adapter', 'seal', 'm8'], LOWER: ['case', 'cover', 'gear4', 'output', 'brgOut', 'seal', 'm8'],
  colors: { motor: '#46525f', seal: '#2b333c' }, capColors: { seal: '#2b333c', m8: E.KINDS.fastener.color },
  density: (id) => (id === 'adapter' ? E.DENSITY.alu : ['case', 'cover'].includes(id) ? E.DENSITY.iron : id === 'seal' ? E.DENSITY.rubber : E.DENSITY.steel),
  variants: E.VARIANTS, bom: E.bom, ref: E.MOTOR, buildParts: M.buildParts, angles: M.shaftAngles,
  turn: ((1450 / 60) * Math.PI * 2) / 60, speedNote: 'Shafts turn 60 times slower than real speed.',
  views: ['solid', 'section', 'xray', 'wire'], monitorView: 'xray', massNote: 'without motor',
  planes: { section: { n: [0, -1, 0], from: 135, to: 1 } }, groundY: -128.5,
  look: { solid: [32, 22], section: [32, 33], exploded: [62, 20], gap: [24, 48], monitor: [36, 26], fault: [52, 30], selected: [38, 22] },
  // Rotation arrows. Shafts in mesh turn in opposite directions.
  arrows: [['input', 27, 76, 1], ['inter', 30, 112, -1], ['output', 36, 186, 1, true]],
  callouts: [
    { id: 'c-in', at: [AXES.input[0], AXES.input[1] + 14, 98], lay: [46, -70], a: `${n(S.input.rpm)} rpm`, b: `${n(S.input.torque, 1)} Nm in` },
    { id: 'c-mid', at: [AXES.inter[0] + 28, 4, 84], lay: [70, 60], a: `${n(S.inter.rpm)} rpm`, b: `${n(S.inter.torque, 1)} Nm`, wide: true },
    { id: 'c-out', at: [0, 17, 212], lay: [-60, 66], a: `${n(S.output.rpm)} rpm`, b: `${n(S.output.torque)} Nm out`, always: true },
  ],
  gapTag: { at: [35, 2, 40], lay: [-90, -96], text: (v) => `${v.toFixed(1)} mm clearance` },
  faultTag: { at: [AXES.input[0], AXES.input[1] + 38, 11], lay: [70, -84], a: 'Bearing 6208, item 9', b: 'Outer race damage' },
  faultPart: 'brgIn', faultFocus: ['adapter', 'cover', 'pinion1'], faultTint: 1, faultDim: true,

  checks(v) {
    const c = E.runChecks(v), rows = c.clearance.map((r, i) => ({ ...r, gap: i === 4 }))
    rows.push({ name: `Bearing ${v.brg} at ${(v.overhung / 1000).toFixed(1)} kN drum load, L10h`, value: Math.round(c.life.hours / 100) * 100, min: E.LIFE_TARGET, unit: 'h', digits: 0, ok: c.lifeOk, parts: ['brgOut'],
      after: v.key === 'base' ? null : `(6208 would give ${hours(E.bearingLife(32.5, v.overhung).hours)} h, too short, hence the larger shaft)` })
    return rows
  },
  groups: [['housing', ['case', 'cover', 'adapter']], ['torque path', ['pinion1', 'gear2', 'pinion3', 'gear4', 'output']], ['bearings and seal', ['brgIn', 'brgOut', 'brgSmall', 'seal']], ['fasteners', ['m8', 'm10']]],
  constraints: '3 shaft axes, 2 gear meshes, 6 bearing seats',
  holes: [['M8 screws', 'm8', M.COUNTS.coverHoles + M.COUNTS.adapterHoles], ['M10 screws', 'm10', M.COUNTS.motorHoles]],
  story: {
    change: 'The conveyor gets longer. Drum load on the output shaft rises from 3.2 to 4.0 kN, so the shaft goes from Ø40 to Ø50.',
    captions: { base: 'Released design: output shaft Ø40, bearings 6208.', change: 'Design change: output shaft Ø50, bearings 6210, shoulder Ø68.', fixed: 'Design change with fix: shoulder relieved to Ø62 beside gear z71.' },
    warning: (c) => `Gear z71 runs ${c} from the new Ø68 shoulder. The minimum is 5.0 mm.`,
    fix: 'Suggested fix: turn a Ø62 relief in the shoulder beside the gear. Clearance becomes 6.0 mm, and the bearing still seats against the full Ø68.',
  },
  facts(v, rows) {
    const c = rows.filter((r) => r.unit === 'mm').reduce((a, r) => (r.value < a.value ? r : a))
    return [['Smallest clearance', `${c.value.toFixed(1)} mm`, !c.ok], ['Output bearing life', `${n(rows.at(-1).value)} h`]]
  },

  telemetry: {
    charts: [
      { k: 'torque', name: 'Torque, output', unit: 'Nm', dom: [60, 120], ticks: [60, 90, 120], d: 0 },
      { k: 'vib', name: 'Vibration', unit: 'mm/s RMS', dom: [0, 8], ticks: [0, 4, 8], d: 1, lim: E.LIMITS.vib },
      { k: 'temp', name: 'Bearing temp', unit: '°C', dom: [40, 110], ticks: [40, 75, 110], d: 0, lim: E.LIMITS.temp },
      { k: 'rpm', name: 'RPM, input', unit: 'rpm', dom: [1430, 1490], ticks: [1430, 1460, 1490], d: 0 },
    ],
    newSim: E.newSim, stepSim: E.stepSim, limitsNote: 'Vibration limits: ISO 10816-1, class I',
    states: ['Running normally', 'Warning: bearing 6208, item 9', 'Alarm: bearing 6208, item 9'],
    inject: 'Inject Bearing Fault', active: 'Bearing Fault Active',
    started: { title: 'Demo: outer-race damage started on bearing item 9', text: 'Vibration should react first. Temperature follows later.' },
    cleared: { title: 'Demo reset: bearing as new', text: 'All values are returning to normal.' },
    alerts: [
      { when: (p) => p.vib > E.LIMITS.vib.warn, tone: 1, title: `Vibration above ${E.LIMITS.vib.warn} mm/s at the motor-side bearing`, text: `Peaks at ${E.BPFO.toFixed(0)} Hz and its multiples match the outer race of a 6208 at 1,450 rpm.`, act: 'Take a grease or oil sample and check again within 24 hours. Order one 6208.' },
      { when: (p) => p.temp > E.LIMITS.temp.warn, tone: 1, title: `Bearing temperature above ${E.LIMITS.temp.warn} °C`, text: 'Temperature rises hours after vibration. The damage is spreading.', act: 'Plan a stop. Replace bearing item 9 at the next shift change.' },
      { when: (p) => p.vib > E.LIMITS.vib.alarm, tone: 2, title: `Vibration above ${E.LIMITS.vib.alarm} mm/s, alarm`, text: 'Continued running can damage the Ø80 bore and the z19 pinion.', act: 'Stop the conveyor. Replace bearing item 9, then measure the bore (Ø80 H7) and inspect the pinion teeth.' },
    ],
  },
}
