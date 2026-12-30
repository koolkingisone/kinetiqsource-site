// The process pump: EN 733 size 50-160, DN65 in, DN50 out. Solids come from tools/pump.mjs.
// The shaft runs along Z: water enters from +Z and leaves upwards, the motor sits at -Z.
import * as THREE from 'three'
import data from './pump.data.js'
import { finish, bearing, capScrew, polar } from './model.js'
import { DENSITY, KINDS } from './engineering.js'

const TAU = Math.PI * 2
const n = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

// Hot-water circulation at 80 °C. Pressures are gauge.
export const DUTY = { flow: 25, rpm: 2900, eff: 0.64, motorKW: 5.5, rho: 972, vapour: 0.474, inlet: 0.05, npshr: 3.0 }
const D = DUTY, bar = (m) => (m * D.rho * 9.81) / 1e5
export const VARIANTS = {
  base: { key: 'base', name: 'Released design', d2: 165, tongue: 90, head: 32 },
  change: { key: 'change', name: 'Design change', d2: 175, tongue: 90, head: 32 * (175 / 165) ** 2 },
}
VARIANTS.fixed = { ...VARIANTS.change, key: 'fixed', name: 'Design change with fix', tongue: 93.5 }
export const shaftPower = (v) => (D.rho * 9.81 * (D.flow / 3600) * v.head) / D.eff / 1000
export const torque = (v) => (shaftPower(v) * 9550) / D.rpm
// Pressure head left above boiling at the impeller eye. The inlet velocity adds v²/2g.
const VEL = (D.flow / 3600 / (Math.PI * 0.0325 ** 2)) ** 2 / 19.62
export const npsh = (inletBar) => ((1.013 + inletBar - D.vapour) * 1e5) / (D.rho * 9.81) + VEL - D.npshr

export function checks(v) {
  const row = (name, value, min, unit, parts, digits, o) => ({ name, value, min, unit, parts, digits, ok: value >= min, ...o })
  return [
    row('Wear ring running gap', 0.4, 0.3, 'mm', ['impeller', 'wear'], 1),
    row('Impeller front to casing wall', 2.5, 1.5, 'mm', ['impeller', 'casing'], 1),
    row('Impeller back to casing cover', 6, 3, 'mm', ['impeller', 'cover'], 1),
    row('Pressure margin against cavitation (NPSH)', npsh(D.inlet), 1, 'm', ['impeller', 'casing'], 1),
    row('Motor size against shaft power', D.motorKW / shaftPower(v), 1.25, '×', ['shaft', 'coupling'], 2),
    row('Impeller to volute tongue', (v.tongue / (v.d2 / 2) - 1) * 100, 6, '%', ['impeller', 'casing'], 1, { gap: true }),
  ]
}

export function bom(v = VARIANTS.base) {
  return [
    { id: 'casing', no: 1, name: 'Volute casing', qty: 1, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: 'Cover spigot Ø196 H7. Flanges EN 1092-2, PN 16', fn: 'Collects the water around the impeller. The passage widens evenly, so speed turns into pressure.' },
    { id: 'cover', no: 2, name: 'Casing cover', qty: 1, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: 'Spigot Ø195.2 f7. Seal seat bore Ø46.4 H8', fn: 'Closes the casing behind the impeller and holds the fixed half of the shaft seal.' },
    { id: 'bracket', no: 3, name: 'Bearing bracket', qty: 1, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: 'Bearing bores Ø72 H7, coaxial within 0.03', fn: 'Holds both bearings. It pulls out with the shaft and impeller while the casing stays on the pipes.' },
    { id: 'impeller', no: 4, name: `Impeller Ø${v.d2}`, qty: 1, kind: 'torque', material: 'Stainless steel casting 1.4408', tolerance: 'Bore Ø24 H7. Balanced to ISO 21940, G6.3', fn: `Six backward-curved blades give the water ${n(v.head)} m of head at 2,900 rpm.` },
    { id: 'shaft', no: 5, name: 'Pump shaft', qty: 1, kind: 'torque', material: 'Stainless steel 1.4021', tolerance: 'Bearing seats Ø30 k6. Run-out 0.03 at the seal', fn: `Carries ${torque(v).toFixed(1)} Nm from the coupling to the impeller.` },
    { id: 'coupling', no: 6, name: 'Coupling hub', qty: 1, kind: 'torque', material: 'Grey cast iron EN-GJL-250', tolerance: 'Bore Ø24 H7, key 8×7', fn: 'Takes the torque from the motor through a flexible insert.' },
    { id: 'nut', no: 7, name: 'Impeller nut M16', qty: 1, kind: 'fastener', material: 'Stainless steel A4', tolerance: 'Tighten to 90 Nm', fn: 'Holds the impeller against the shaft shoulder. The domed end guides the water in.' },
    { id: 'wear', no: 8, name: 'Wear ring', qty: 1, kind: 'bearing', material: 'Bronze CuSn10', tolerance: 'Bore Ø72.4 H7. Running gap 0.4 on diameter', fn: 'Limits leakage from the pressure side back to the inlet. Cheap to replace when worn.' },
    { id: 'seal', no: 9, name: 'Mechanical seal Ø28', qty: 1, kind: 'bearing', mass: 0.18, material: 'Carbon on silicon carbide, EPDM', tolerance: 'Shaft Ø28 h6, Ra 0.2', fn: 'Two flat faces run on a thin film of water and keep the pump from leaking along the shaft.' },
    { id: 'brg', no: 10, name: 'Bearing 6306', qty: 2, kind: 'bearing', unitMass: 0.35, material: 'Bearing steel 100Cr6', tolerance: 'Ø30 k6 shaft, Ø72 H7 bore. ISO 492 class Normal', fn: 'Carry the weight of the rotor and the side thrust from the volute.' },
    { id: 'brgCover', no: 11, name: 'Bearing cover', qty: 2, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: 'Spigot Ø71.6 h8', fn: 'Holds the bearing in place and keeps the grease in.' },
    { id: 'm10', no: 12, name: 'Cap screw M10×40', qty: 8, kind: 'fastener', material: 'Steel 8.8, ISO 4762', tolerance: 'Tighten to 49 Nm', fn: 'Clamp bracket and cover to the casing. Remove these eight to pull the whole rotor out.' },
    { id: 'm6', no: 13, name: 'Cap screw M6×16', qty: 8, kind: 'fastener', material: 'Steel 8.8, ISO 4762', tolerance: 'Tighten to 10 Nm', fn: 'Four in each bearing cover.' },
    { id: 'foot', no: 14, name: 'Support foot', qty: 1, kind: 'housing', material: 'Steel S235', tolerance: 'Height 160 ±0.3', fn: 'Supports the bracket end so the coupling stays in line.' },
  ]
}

// ---- solids ----
const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer
const made = {}
function solid(name) {
  if (made[name]) return made[name]
  const v = new Int16Array(bytes(data[name].v)), g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v, (x) => x / 80), 3))
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(data[name].i)), 1))
  return (made[name] = finish(g))
}
const M10 = polar(8, 112, Math.PI / 8), M6 = polar(4, 42, Math.PI / 4)
const SPIN = { spin: 'shaft', axis: 'shaft' }
const LAYOUT = {
  casing: { off: 270, win: [0, 0.6] }, wear: { off: 145, win: [0.12, 0.68] }, nut: { off: 112, win: [0.2, 0.72] }, impeller: { off: 72, win: [0.24, 0.78] },
  seal: { off: 34, win: [0.3, 0.84] }, cover: { off: -12, win: [0.4, 0.9] }, m10: { off: -186, win: [0, 0.6] }, m6: { off: -590, win: [0.05, 0.6] }, brgCover: { off: -560, win: [0.12, 0.7] },
  bracket: { off: -92, win: [0.36, 0.9] }, foot: { off: -92, y: -46, win: [0.1, 0.62] }, brg: { off: -545, win: [0.3, 0.9] }, shaft: { off: -385, win: [0.42, 1] }, coupling: { off: -505, win: [0.08, 0.7] },
}
function buildParts(v) {
  const one = (name, o = {}) => ({ geo: solid(name), ...o })
  const screws = (d, L, pts, z, dir, off) => pts.flatMap(([x, y]) => capScrew(d, L, x, y, z, dir).map((geo) => ({ geo, off })))
  const brg = (z, off) => {
    const b = bearing(30, 72, 19, z, 8), cage = 0.5 * (1 - (0.3 * 42) / 51), o = { axis: 'shaft', off }
    return [{ geo: b.outer, ...o }, { geo: b.inner, ...o, ...SPIN }, { geo: b.cage, ...o, ...SPIN, rate: cage, dark: true }, ...b.balls.map((geo) => ({ geo, ...o, ...SPIN, rate: cage, noEdge: true, ball: true }))]
  }
  return {
    casing: [one(v.tongue > 90 ? 'casingFix' : 'casing')], cover: [one('cover')], bracket: [one('bracket')], foot: [one('foot')], wear: [one('wear', { axis: 'shaft' })],
    impeller: [one(v.d2 > 165 ? 'impellerBig' : 'impeller', SPIN)], shaft: [one('shaft', SPIN)], nut: [one('nut', SPIN)], coupling: [one('coupling', SPIN)],
    seal: [one('sealRing', { ...SPIN, ball: true }), one('sealHead', { ...SPIN, dark: true }), one('spring', { ...SPIN, ball: true, noEdge: true }), one('sealSeat', { axis: 'shaft' })],
    brg: [...brg(-118, -236), ...brg(-229, -545)],
    brgCover: [one('brgCoverF', { off: -22 }), one('brgCoverR', { off: -560 })],
    m10: screws(10, 40, M10, -54, -1), m6: [...screws(6, 16, M6, -88, 1, 6), ...screws(6, 16, M6, -240, -1, -590)],
  }
}

// ---- water ----
const R1 = 27, K = 1 / Math.tan((25 * Math.PI) / 180), RV = 19.5, T0 = Math.PI / 6
const P = [[109.5, 0], [125, 118], [16, 128], [0, 180]]
const bez = (t) => [0, 1].map((k) => (1 - t) ** 3 * P[0][k] + 3 * (1 - t) ** 2 * t * P[1][k] + 3 * (1 - t) * t * t * P[2][k] + t ** 3 * P[3][k])
const LOW = new THREE.Color('#2a62ff'), HIGH = new THREE.Color('#8ff2ff'), WHITE = new THREE.Color('#ffffff')
function sprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), f = g.createRadialGradient(26, 24, 2, 32, 32, 31)
  f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.45, 'rgba(255,255,255,.88)'); f.addColorStop(0.9, 'rgba(255,255,255,.55)'); f.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = f; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
// Each drop runs inlet, impeller, volute, outlet. Speeds are chosen to be readable, not to scale.
class Water {
  constructor(count = 1900, bubbles = 150) {
    const cloud = (num, size) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(num * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(num * 4), 4))
      const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: this.map, vertexColors: true, transparent: true, depthWrite: false })); p.frustumCulled = false; p.renderOrder = 4; p.raycast = () => {}
      return p
    }
    this.map = sprite(); this.drops = cloud(count, 21); this.foam = cloud(bubbles, 1)
    this.foam.material.size = 27
    this.object = new THREE.Group(); this.object.add(this.drops, this.foam)
    this.seen = 0; this.list = Array.from({ length: count }, () => this.birth({}, true))
    this.bub = Array.from({ length: bubbles }, (_, i) => ({ blade: i % 6, r: R1 + 3 + 17 * Math.random() ** 1.5, z: Math.random() * 13, life: Math.random(), rate: 0.7 + Math.random() }))
    for (let i = 0; i < 260; i++) for (const d of this.list) this.step(d, 0.03, i * 0.03 * 2.53, 2.53, 1)
  }
  birth(d) { d.stage = 0; d.a = Math.random() * TAU; d.q = Math.sqrt(Math.random()); d.z = 150 + Math.random() * 60; d.c = Math.random() * TAU; d.s = 0.78 * Math.sqrt(Math.random()); d.e = 1; d.v = 0.9 + 0.2 * Math.random(); d.fade = 0; return d }
  step(d, dt, angle, rate, flow) {
    const go = dt * flow * d.v
    if (d.stage === 0) { // suction pipe
      d.z -= go * 95; d.r = d.q * 30; d.k = 0; d.fade = Math.min(1, (190 - d.z) / 50)
      if (d.z < 26) { d.r = d.q * 30 + (26 - d.z) * 0.25; d.a += dt * rate * (26 - d.z) / 26 }
      d.x = d.r * Math.cos(d.a); d.y = d.r * Math.sin(d.a)
      if (d.z < 3) {
        d.stage = 1; d.r = Math.max(R1, d.r)
        const slot = TAU / 6, rel = (((d.a - angle) % slot) + slot) % slot
        d.want = rel < 0.16 ? 0.16 - rel : rel > slot - 0.16 ? slot - 0.16 - rel : 0
      }
    } else if (d.stage === 1) { // impeller: outwards along the blade while the blade turns
      const dr = go * 62; d.a += dt * rate - (K * dr) / d.r + d.want * Math.min(1, dt * 9); d.want *= 1 - Math.min(1, dt * 9); d.r += dr
      d.z += (-1 + 4 * Math.sin(d.c) * (1 - d.r / 130) - d.z) * Math.min(1, dt * 8); d.k = (0.55 * (d.r - R1)) / 56; d.x = d.r * Math.cos(d.a); d.y = d.r * Math.sin(d.a)
      if (d.r > 86) { d.stage = 2; d.a = ((d.a % TAU) + TAU) % TAU; if (d.a < T0 + 0.05) d.a = T0 + 0.05; d.ox = d.x; d.oy = d.y; d.oz = d.z; d.e = 1 }
    }
    if (d.stage >= 2) {
      let cx, cy, ux, uy, r
      if (d.stage === 2) { // volute, wider with every degree
        r = RV * Math.sqrt(Math.max(0.02, (d.a - T0) / (TAU - T0))); const m = 90 + r; d.a += (go * 235) / m; ux = Math.cos(d.a); uy = Math.sin(d.a); cx = m * ux; cy = m * uy; d.k = 0.55 + 0.25 * (d.a / TAU)
        if (d.a >= TAU) { d.stage = 3; d.t = 0 }
      } else { // outlet
        const p = bez(Math.min(1, d.t)), q = bez(Math.min(1, d.t + 0.01)), w = bez(Math.max(0, Math.min(1, d.t) - 0.01)), l = Math.hypot(q[0] - w[0], q[1] - w[1]) || 1
        ux = (q[1] - w[1]) / l; uy = -(q[0] - w[0]) / l; r = RV + (25 - RV) * Math.min(1, d.t); cx = p[0]; cy = p[1] + Math.max(0, d.t - 1) * 215; d.t += (go * 170) / 215; d.k = 0.8 + 0.2 * Math.min(1, d.t); d.fade = Math.min(1, (1.32 - d.t) / 0.25)
        if (d.t > 1.32) return this.birth(d)
      }
      const o = d.s * r; let x = cx + o * Math.cos(d.c) * ux, y = cy + o * Math.cos(d.c) * uy, z = o * Math.sin(d.c)
      if (d.e > 0.01) { d.e *= Math.exp(-dt * 7); if (d.stage === 2) { const turn = d.a - Math.atan2(d.oy, d.ox), c = Math.cos(turn), s = Math.sin(turn), e = d.e; x += (d.ox * c - d.oy * s - x) * e; y += (d.ox * s + d.oy * c - y) * e; z += (d.oz - z) * e } }
      d.x = x; d.y = y; d.z = z
    }
    return d
  }
  update(dt, { angle, rate, fault, plane, on, front }) {
    this.seen += ((on ? 1 : 0) - this.seen) * (1 - Math.exp(-dt * 5)); this.object.visible = this.seen > 0.02
    if (!this.object.visible) return
    this.drops.material.clippingPlanes = this.foam.material.clippingPlanes = plane ? [plane] : null
    const flow = rate ? 1 - 0.3 * fault : 0, p = this.drops.geometry.attributes.position, c = this.drops.geometry.attributes.color, col = new THREE.Color()
    this.list.forEach((d, i) => {
      if (rate) this.step(d, dt, angle, rate, flow * (fault > 0.5 ? 0.82 + 0.18 * Math.sin(angle * 9 + d.c) : 1))
      p.setXYZ(i, d.x, d.y, d.z); col.copy(LOW).lerp(HIGH, d.k * (1 - 0.25 * fault)); c.setXYZW(i, col.r, col.g, col.b, Math.max(0, d.fade) * 0.92 * this.seen * (front ? 1 : Math.min(1, Math.max(0, (70 - d.z) / 45))))
    })
    p.needsUpdate = c.needsUpdate = true
    // Cavitation: vapour bubbles grow on the back of the blades near the eye and collapse further out.
    const bp = this.foam.geometry.attributes.position, bc = this.foam.geometry.attributes.color, f = Math.max(0, (fault - 0.3) / 0.7)
    this.foam.visible = f > 0.01
    if (this.foam.visible) {
      this.bub.forEach((b, i) => {
        b.life += dt * b.rate; if (b.life > 1) { b.life = 0; b.r = R1 + 2 + 20 * Math.random() ** 1.6; b.z = -4 + Math.random() * 12 }
        const r = b.r + b.life * 9, a = angle + (b.blade * TAU) / 6 - K * Math.log(r / R1) - 0.1 - 0.12 * ((i * 7) % 10) / 10
        bp.setXYZ(i, r * Math.cos(a), r * Math.sin(a), b.z); bc.setXYZW(i, WHITE.r, WHITE.g, WHITE.b, i / this.bub.length < f ? Math.sin(Math.PI * b.life) * this.seen : 0)
      })
      bp.needsUpdate = bc.needsUpdate = true
    }
  }
}

// ---- telemetry: the suction filter clogs, inlet pressure falls, the water starts to boil at the impeller ----
const noise = (a) => (Math.random() + Math.random() - 1) * a
export const curve = (sev, v = VARIANTS.base) => ({ inlet: D.inlet - 0.45 * sev, flow: D.flow - 6.5 * sev ** 1.7, outlet: D.inlet + bar(v.head) - 0.45 * sev - 0.45 * sev ** 3, vib: 1.4 + 5.2 * sev ** 2.4 })
const LIM = { vib: { warn: 3.2, alarm: 5.1 }, inlet: { warn: -0.1, alarm: -0.25, low: true } }
const telemetry = {
  charts: [
    { k: 'inlet', name: 'Inlet pressure', unit: 'bar', dom: [-0.5, 0.3], ticks: [-0.5, -0.1, 0.3], d: 2, lim: LIM.inlet },
    { k: 'flow', name: 'Flow', unit: 'm³/h', dom: [10, 30], ticks: [10, 20, 30], d: 1 },
    { k: 'vib', name: 'Vibration', unit: 'mm/s RMS', dom: [0, 8], ticks: [0, 4, 8], d: 1, lim: LIM.vib },
    { k: 'outlet', name: 'Outlet pressure', unit: 'bar', dom: [1.5, 3.5], ticks: [1.5, 2.5, 3.5], d: 2 },
  ],
  newSim: () => ({ t: 0, sev: 0, fault: false }),
  stepSim(s) {
    s.sev = s.fault ? Math.min(1, s.sev + 0.0125) : Math.max(0, s.sev - 0.07); s.t += 2
    const c = curve(s.sev)
    return { t: s.t, inlet: c.inlet + noise(0.008 + 0.012 * s.sev), flow: c.flow + noise(0.25 + 0.6 * s.sev), vib: c.vib + noise(0.1 + 0.45 * s.sev), outlet: c.outlet + noise(0.02 + 0.06 * s.sev) }
  },
  limitsNote: 'Vibration limits: ISO 10816-7, category II',
  states: ['Running normally', 'Warning: inlet pressure falling', 'Alarm: impeller, item 4, cavitating'],
  inject: 'Block Suction Filter', active: 'Suction Filter Blocked',
  started: { title: 'Demo: suction filter starts to clog', text: 'Inlet pressure should fall first. Vibration follows when the water boils at the impeller.' },
  cleared: { title: 'Demo reset: filter clean', text: 'All values are returning to normal.' },
  alerts: [
    { when: (p) => p.inlet < LIM.inlet.warn, tone: 1, title: 'Inlet pressure below -0.10 bar', text: `The margin against cavitation is down from ${npsh(D.inlet).toFixed(1)} to ${npsh(-0.1).toFixed(1)} m. The pump itself is still healthy.`, act: 'Clean the suction filter at the next stop. No pump parts are needed.' },
    { when: (p) => p.inlet < LIM.inlet.alarm, tone: 2, title: 'Inlet pressure below -0.25 bar, alarm', text: `Only ${npsh(-0.25).toFixed(1)} m of margin is left. Vapour bubbles collapse on the blades of item 4.`, act: 'Stop the pump and clean the filter now. Check that the inlet valve is fully open.' },
    { when: (p) => p.vib > LIM.vib.alarm, tone: 2, title: 'Vibration above 5.1 mm/s, alarm', text: 'Continued running pits the impeller blades and wears seal item 9.', act: 'After cleaning, look at the blade inlets for pitting. Order one mechanical seal Ø28.' },
  ],
}

const HOUSING = ['casing', 'cover', 'bracket', 'brgCover', 'foot']
export default {
  id: 'pump', name: 'Process pump', line: `Hot-water pump 50-160, 25 m³/h, ${n(bar(32), 1)} bar.`, file: 'process-pump', title: 'process pump',
  aria: '3D model of a process pump with water flowing through it',
  AXES: { shaft: [0, 0] }, LAYOUT, HOUSING, CUT: ['casing', 'cover', 'bracket', 'brgCover', 'impeller', 'wear', 'seal', 'm10', 'm6'], LOWER: ['cover', 'm10', 'foot', 'brg', 'brgCover', 'casing', 'coupling'],
  colors: { casing: '#61758a', cover: '#8b98a5', bracket: '#7f8d9b', brgCover: '#97a3ae', wear: '#c8964f', seal: '#c9b9a0' },
  capColors: { casing: '#7b93ab', cover: '#77828f', bracket: '#5f7389', brgCover: '#8391a0', impeller: '#c2ccd6', wear: '#b17f3a', seal: '#8d7f69', m10: KINDS.fastener.color, m6: KINDS.fastener.color },
  density: (id) => (['casing', 'cover', 'bracket', 'brgCover', 'coupling'].includes(id) ? DENSITY.iron : id === 'wear' ? 8.8 : DENSITY.steel),
  variants: VARIANTS, bom, buildParts, angles: (a) => ({ shaft: a }),
  turn: ((2900 / 60) * TAU) / 120, speedNote: 'The shaft turns 120 times slower than real speed. Water speed is not to scale.',
  views: ['solid', 'section', 'flow', 'xray', 'wire'], monitorView: 'flow', massNote: 'without motor',
  planes: { section: { n: [-1, 0, 0], from: 130, to: 0.5 }, flow: { n: [0, 0, -1], from: 84, to: -1 }, gap: { n: [0, 0, -1], from: 84, to: -1 } }, groundY: -160,
  look: { solid: [52, 18], section: [66, 14], flow: [24, 12], exploded: [60, 20], gap: [14, 12], monitor: [24, 12], fault: [18, 12], selected: [48, 20] },
  arrows: [['shaft', 32, -276, 1, true]],
  callouts: [
    { id: 'c-in', at: [0, -22, 84], lay: [60, 66], a: `${D.flow} m³/h in`, b: `${n(D.inlet, 2)} bar`, always: true },
    { id: 'c-out', at: [0, 184, 0], lay: [76, 4], a: `${n(D.inlet + bar(32), 1)} bar out`, b: '32 m head', always: true },
    { id: 'c-shaft', at: [0, 14, -292], lay: [-46, -74], a: '2,900 rpm', b: `${n(torque(VARIANTS.base), 1)} Nm`, always: true, wide: true, not: 'flow' },
  ],
  gapFocus: { at: [72, 38, 0], size: 74 },
  gapTag: { at: [77, 46, 0], lay: [84, -60], text: (v) => `${v.toFixed(1)}% tongue gap` },
  faultTag: { at: [-20, 30, 0], lay: [-90, -90], a: 'Impeller, item 4', b: 'Water boils at the inlet' },
  faultPart: 'impeller', faultFocus: ['impeller', 'wear'], faultTint: 0.55, faultDim: false,
  makeWater: () => new Water(),

  checks,
  groups: [['housing', ['casing', 'cover', 'bracket', 'brgCover', 'foot']], ['rotor', ['impeller', 'shaft', 'nut', 'coupling']], ['bearings and seal', ['brg', 'seal', 'wear']], ['fasteners', ['m10', 'm6']]],
  constraints: '1 shaft axis, 2 pipe flanges, 2 bearing seats, 1 seal',
  holes: [['M10 screws', 'm10', M10.length], ['M6 screws', 'm6', M6.length * 2]],
  story: {
    change: 'The customer needs more pressure. Head rises from 32 to 36 m, so the impeller goes from Ø165 to Ø175.',
    captions: { base: 'Released design: impeller Ø165, 32 m head.', change: 'Design change: impeller Ø175, 36 m head.', fixed: 'Design change with fix: volute tongue cut back 3.5 mm.' },
    warning: (c) => `The new impeller passes the volute tongue with a gap of ${c}. The minimum is 6.0%.`,
    fix: 'At 2.9% each blade hits the tongue with a pressure pulse, 290 times a second. Suggested fix: cut the tongue back by 3.5 mm. The gap becomes 6.9%.',
  },
  facts(v, rows) { const g = rows.at(-1); return [['Gap at the tongue', `${g.value.toFixed(1)}%`, !g.ok], ['Shaft power', `${n(shaftPower(v), 1)} kW`]] },
  telemetry,
}
