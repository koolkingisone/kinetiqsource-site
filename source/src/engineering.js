// All engineering data for the demo drive lives here. The 3D model, the checks and
// the report read the same numbers, so changing a value here changes all of them.
// Units: mm, N, Nm, kg, rpm.

export const DUTY = { powerKW: 1.5, inputRpm: 1450, stageEfficiency: 0.98 }

export const GEARS = {
  z1: 19, z2: 71, m1: 2, b1: 24, a1: 90, // stage 1
  z3: 21, z4: 67, m2: 2.5, b2: 40, a2: 110, // stage 2
}
const G = GEARS
export const RATIO = (G.z2 / G.z1) * (G.z4 / G.z3)

const T1 = (9550 * DUTY.powerKW) / DUTY.inputRpm
const T2 = T1 * (G.z2 / G.z1) * DUTY.stageEfficiency
export const SHAFTS = {
  input: { rpm: DUTY.inputRpm, torque: T1 },
  inter: { rpm: (DUTY.inputRpm * G.z1) / G.z2, torque: T2 },
  output: { rpm: DUTY.inputRpm / RATIO, torque: T2 * (G.z4 / G.z3) * DUTY.stageEfficiency },
}

// Three states of the output shaft. "change" is the simulated design change,
// "fixed" is the same change with a relief turned into the shoulder.
export const VARIANTS = {
  base: { key: 'base', name: 'Released design', journal: 40, shoulder: 60, relief: 60, seat: 42, end: 35, keyW: 10, keyH: 8, brg: '6208', D: 80, B: 18, C: 32.5, sealD: 62, overhung: 3200 },
  change: { key: 'change', name: 'Design change', journal: 50, shoulder: 68, relief: 68, seat: 52, end: 45, keyW: 14, keyH: 9, brg: '6210', D: 90, B: 20, C: 37.1, sealD: 72, overhung: 4000 },
}
VARIANTS.fixed = { ...VARIANTS.change, key: 'fixed', name: 'Design change with fix', relief: 62 }

export const CASE = { rOut: 102, rInter: 88, rInput: 66, wall: 8, z0: 20, z1: 118 }

// Output bearing, cover side: worst case, overhung load and gear force in the same direction.
const SPAN = 116, OVERHANG = 56, GEAR_AT = 73
export function bearingLife(C, overhung) {
  const ft = (2000 * SHAFTS.output.torque) / (G.m2 * G.z4)
  const fr = ft * Math.tan((20 * Math.PI) / 180)
  const load = (overhung * (SPAN + OVERHANG)) / SPAN + (Math.hypot(ft, fr) * GEAR_AT) / SPAN
  return { load, hours: (((C * 1000) / load) ** 3 * 1e6) / (60 * SHAFTS.output.rpm) }
}

// Transverse contact ratio of a standard 20 degree spur pair.
export function contactRatio(za, zb, m) {
  const c = Math.cos((20 * Math.PI) / 180), s = Math.sin((20 * Math.PI) / 180)
  const part = (z) => Math.sqrt(((z * m) / 2 + m) ** 2 - (((z * m) / 2) * c) ** 2)
  return (part(za) + part(zb) - ((za + zb) / 2) * m * s) / (Math.PI * m * c)
}

export const LIFE_TARGET = 20000
export function runChecks(v) {
  const tip2 = (G.m1 * G.z2) / 2 + G.m1, tip4 = (G.m2 * G.z4) / 2 + G.m2
  const life = bearingLife(v.C, v.overhung)
  const row = (name, value, min, unit, parts, digits = 1) => ({ name, value, min, unit, parts, digits, ok: value >= min })
  return {
    clearance: [
      row('Mesh z19 / z71, contact ratio', contactRatio(G.z1, G.z2, G.m1), 1.2, '', ['pinion1', 'gear2'], 2),
      row('Mesh z21 / z67, contact ratio', contactRatio(G.z3, G.z4, G.m2), 1.2, '', ['pinion3', 'gear4'], 2),
      row('Gear z67 tip to case wall', CASE.rOut - CASE.wall - tip4, 5, 'mm', ['gear4', 'case']),
      row('Gear z71 tip to case wall', CASE.rInter - CASE.wall - tip2, 5, 'mm', ['gear2', 'case']),
      row('Gear z71 tip to output shaft shoulder', G.a2 - tip2 - v.relief / 2, 5, 'mm', ['gear2', 'output']),
    ],
    life,
    lifeOk: life.hours >= LIFE_TARGET,
  }
}

// ---- Bill of materials ------------------------------------------------------
export const DENSITY = { iron: 7.2, steel: 7.85, alu: 2.65, rubber: 1.25 } // g/cm3
export function bom(v = VARIANTS.base) {
  const changed = v.key !== 'base'
  return [
    { id: 'case', no: 1, name: 'Gear case', qty: 1, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: `Bearing bores Ø${v.D}, Ø80, Ø52 H7. Centres 90 and 110 ±0.03`, fn: 'Holds the three shafts parallel and carries the gear forces to the feet. Also the oil sump.' },
    { id: 'cover', no: 2, name: 'End cover', qty: 1, kind: 'housing', material: 'Grey cast iron EN-GJL-250', tolerance: `Bearing bores Ø${v.D}, Ø52, Ø47 H7. Joint face flat within 0.05`, fn: 'Closes the case and carries the second bearing of each shaft.' },
    { id: 'adapter', no: 3, name: 'Motor flange', qty: 1, kind: 'housing', material: 'Cast aluminium EN AC-43000', tolerance: 'Spigot bore Ø130 H7. Run-out 0.05', fn: 'Centres an IEC 90 motor (B5, Ø200 flange) on the input shaft and retains its bearing.' },
    { id: 'pinion1', no: 4, name: 'Input shaft, z19', qty: 1, kind: 'torque', material: '18CrNiMo7-6, case-hardened 58–62 HRC', tolerance: 'Journals Ø40 and Ø20 k6. Bore Ø24 H7. Teeth ISO 1328 class 7', fn: `Takes ${T1.toFixed(1)} Nm from the motor at 1,450 rpm. Module 2, 19 teeth cut on the shaft.` },
    { id: 'gear2', no: 5, name: 'Gear z71', qty: 1, kind: 'torque', material: '42CrMo4, quenched and tempered', tolerance: 'Bore Ø30 H7/s6. Teeth ISO 1328 class 7', fn: 'First reduction, 71:19 = 3.74. 19 and 71 share no factor, so wear spreads over every tooth pair.' },
    { id: 'pinion3', no: 6, name: 'Intermediate shaft, z21', qty: 1, kind: 'torque', material: '18CrNiMo7-6, case-hardened 58–62 HRC', tolerance: 'Journals Ø25 k6. Teeth ISO 1328 class 7', fn: `Carries ${T2.toFixed(0)} Nm between the stages at ${SHAFTS.inter.rpm.toFixed(0)} rpm. Module 2.5, 21 teeth.` },
    { id: 'gear4', no: 7, name: 'Gear z67', qty: 1, kind: 'torque', material: '42CrMo4, quenched and tempered', tolerance: `Bore Ø${v.seat} H7/s6. Teeth ISO 1328 class 7`, fn: 'Second reduction, 67:21 = 3.19. Total ratio 11.92.' },
    { id: 'output', no: 8, name: 'Output shaft with key', qty: 1, kind: 'torque', material: '42CrMo4, quenched and tempered', tolerance: `Journals Ø${v.journal} k6. Shaft end Ø${v.end} k6, key ${v.keyW}×${v.keyH}`, fn: `Drives the conveyor drum with ${SHAFTS.output.torque.toFixed(0)} Nm at ${SHAFTS.output.rpm.toFixed(0)} rpm.` },
    { id: 'brgIn', no: 9, name: 'Bearing 6208, input', qty: 1, kind: 'bearing', unitMass: 0.37, material: 'Bearing steel 100Cr6', tolerance: 'Ø40 k6 shaft, Ø80 H7 bore. ISO 492 class Normal', fn: 'Motor-side bearing of the fastest shaft. This is the one the monitoring demo watches.' },
    { id: 'brgOut', no: 10, name: `Bearing ${v.brg}, output`, qty: 2, kind: 'bearing', unitMass: changed ? 0.46 : 0.37, material: 'Bearing steel 100Cr6', tolerance: `Ø${v.journal} k6 shaft, Ø${v.D} H7 bore. ISO 492 class Normal`, fn: 'Carries the overhung drum load. The cover-side bearing sees the most force.' },
    { id: 'brgSmall', no: 11, name: 'Bearings 6205 (2), 6204 (1)', qty: 3, kind: 'bearing', mass: 0.13 * 2 + 0.11, material: 'Bearing steel 100Cr6', tolerance: 'Ø25 and Ø20 k6 shafts, Ø52 and Ø47 H7 bores', fn: 'Support the intermediate shaft and the free end of the input shaft.' },
    { id: 'seal', no: 12, name: `Shaft seal ${v.journal}×${v.sealD}×8`, qty: 1, kind: 'bearing', material: 'NBR on steel ring', tolerance: `Ø${v.journal} h11 running surface, Ra 0.2–0.8`, fn: 'Keeps oil in and dust out where the output shaft leaves the cover.' },
    { id: 'm8', no: 13, name: 'Cap screw M8×30', qty: 14, kind: 'fastener', material: 'Steel 8.8, ISO 4762', tolerance: 'Tighten to 25 Nm', fn: '10 hold the end cover, 4 hold the motor flange.' },
    { id: 'm10', no: 14, name: 'Hex screw M10×25', qty: 4, kind: 'fastener', material: 'Steel 8.8, ISO 4017', tolerance: 'Tighten to 49 Nm', fn: 'Hold the motor to its flange on a Ø165 bolt circle.' },
  ]
}
export const MOTOR = { id: 'motor', no: null, name: 'Motor IEC 90, 1.5 kW', qty: 1, kind: 'motor', material: 'Customer supply, not in the parts list', tolerance: 'B5 flange Ø200, shaft Ø24 × 50', fn: '4-pole motor, 1,450 rpm. Shown for reference.' }

export const KINDS = {
  housing: { label: 'Housing', color: '#7f8d9b' },
  torque: { label: 'Torque path', color: '#d3dae0' },
  bearing: { label: 'Bearings and seal', color: '#5f8fe8' },
  fastener: { label: 'Fasteners', color: '#e0a94a' },
}

// ---- Telemetry simulation ----------------------------------------------------
// 6208 has 9 balls of 12 mm on a 60 mm pitch circle: outer-race defect frequency.
export const BPFO = (9 / 2) * (DUTY.inputRpm / 60) * (1 - 12 / 60)
export const LIMITS = { vib: { warn: 1.8, alarm: 4.5 }, temp: { warn: 80, alarm: 95 } }
export const MIN_PER_SAMPLE = 2 // simulated minutes between points

export function newSim() { return { t: 0, sev: 0, temp: 54, fault: false } }
const noise = (a) => (Math.random() + Math.random() - 1) * a
export function stepSim(s) {
  // Damage grows while the fault is on. Vibration answers at once, temperature lags.
  s.sev = s.fault ? Math.min(1, s.sev + 0.0135) : Math.max(0, s.sev - 0.09)
  const target = 54 + 48 * s.sev ** 1.3
  s.temp += (target - s.temp) * (s.fault ? 0.09 : 0.14)
  s.t += MIN_PER_SAMPLE
  return {
    t: s.t,
    torque: 86 + 5.5 * s.sev + noise(1.6 + 3 * s.sev),
    vib: 1.1 + 4.7 * s.sev ** 1.6 + noise(0.09 + 0.35 * s.sev),
    temp: s.temp + noise(0.35),
    rpm: 1461 - 7 * s.sev + noise(1.6 + 2 * s.sev),
  }
}
