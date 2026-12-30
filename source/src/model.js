// Procedural CAD model of the conveyor drive. The shafts run along Z: motor at -Z, output at +Z.
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GEARS as G, CASE } from './engineering.js'

const TAU = Math.PI * 2
const PA = (20 * Math.PI) / 180
export const AXES = { output: [0, 0], inter: [110, 0], input: [110 + 90 * Math.cos(0.4363), 90 * Math.sin(0.4363)] }

// ---- geometry helpers --------------------------------------------------------
export function volume(geo) {
  const p = geo.attributes.position, ix = geo.index
  const n = ix ? ix.count : p.count
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  let v = 0
  for (let i = 0; i < n; i += 3) {
    const k = (j) => (ix ? ix.getX(i + j) : i + j)
    a.fromBufferAttribute(p, k(0)); b.fromBufferAttribute(p, k(1)); c.fromBufferAttribute(p, k(2))
    v += a.dot(b.cross(c)) / 6
  }
  return v
}
// Outward winding on every solid, then smooth curves with sharp corners.
export function finish(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo
  if (volume(g) < 0) {
    const p = g.attributes.position.array
    for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) { const t = p[i + 3 + j]; p[i + 3 + j] = p[i + 6 + j]; p[i + 6 + j] = t }
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  return toCreasedNormals(g, 0.55)
}
export const arc = (r, x = 0, y = 0) => new THREE.Path().absarc(x, y, r, 0, TAU, true)
export const disc = (r, x = 0, y = 0) => new THREE.Shape().absarc(x, y, r, 0, TAU, false)
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
const polyHole = (pts) => new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y)))
export function ext(shape, z0, z1, { holes = [], bev = 0, seg = 40 } = {}) {
  shape.holes.push(...holes)
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * bev, curveSegments: seg, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, steps: 1 })
  return finish(g.translate(0, 0, z0 + bev))
}
// Turned part: profile as [radius, z] pairs. Closed when it has a bore.
export function turn(profile, closed = false, seg = 64) {
  const pts = profile.map(([r, z]) => new THREE.Vector2(r, z))
  if (closed) pts.push(pts[0].clone())
  return finish(new THREE.LatheGeometry(pts, seg).rotateX(Math.PI / 2))
}
export const ring = (ri, ro, z0, z1, c = 0.6) => turn([[ri, z0], [ro - c, z0], [ro, z0 + c], [ro, z1 - c], [ro - c, z1], [ri, z1]], true)
const at = (g, [x, y]) => g.translate(x, y, 0)
export const polar = (n, r, off = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(off + (i * TAU) / n), r * Math.sin(off + (i * TAU) / n)])

// Involute tooth form, 20 degree pressure angle, addendum 1.0 m, dedendum 1.25 m.
// Tooth 0 is centred on angle 0. Flanks are thinned slightly for backlash.
export function gearOutline(z, m) {
  const r = (z * m) / 2, rb = r * Math.cos(PA), ra = r + m, rf = r - 1.25 * m
  const inv = (a) => Math.tan(a) - a
  const half = (q) => Math.PI / (2 * z) - (0.035 * m) / r + inv(PA) - (q > rb ? inv(Math.acos(rb / q)) : 0)
  const start = Math.max(rb, rf + 0.15 * m)
  const radii = [0, 0.22, 0.45, 0.7, 0.92].map((k) => start + (ra - start) * k)
  const pts = []
  const add = (q, a) => pts.push([q * Math.cos(a), q * Math.sin(a)])
  for (let i = 0; i < z; i++) {
    const c = (i * TAU) / z, h0 = half(start)
    const root = Math.min(h0 + 0.12 * m / r + 0.004, Math.PI / z - 0.002)
    add(rf, c - root)
    radii.forEach((q) => add(q, c - half(q)))
    add(ra, c - half(ra) * 0.86); add(ra, c + half(ra) * 0.86)
    radii.slice().reverse().forEach((q) => add(q, c + half(q)))
    add(rf, c + root)
  }
  return pts
}

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (src) => { const h = []; for (const q of src) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q) } h.pop(); return h }
  return [...half(p), ...half(p.slice().reverse())]
}
export function outline(off) {
  const pts = []
  for (const [k, r] of [['output', CASE.rOut], ['inter', CASE.rInter], ['input', CASE.rInput]])
    for (let i = 0; i < 120; i++) { const a = (i * TAU) / 120; pts.push([AXES[k][0] + (r + off) * Math.cos(a), AXES[k][1] + (r + off) * Math.sin(a)]) }
  return hull(pts)
}
function alongOutline(off, n, phase) {
  const p = outline(off), seg = p.map((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) })
  const total = seg.reduce((a, b) => a + b, 0)
  return Array.from({ length: n }, (_, k) => {
    let d = (((k + phase) / n) % 1) * total, i = 0
    while (d > seg[i]) d -= seg[i++]
    const a = p[i], b = p[(i + 1) % p.length], t = d / seg[i]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  })
}
const lowerY = (x) => {
  const p = outline(0); let y = 0
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])) })
  return y
}

export const COVER_BOLTS = alongOutline(6.5, 10, 0.35)
const ADAPTER_BOLTS = polar(4, 54, Math.PI / 4)
const MOTOR_BOLTS = polar(4, 82.5, Math.PI / 4)

// ---- parts -------------------------------------------------------------------
function buildCase(v) {
  const br = v.D / 2, out = []
  const bores = [arc(br), arc(26, ...AXES.inter), arc(40, ...AXES.input)]
  out.push(ext(poly(outline(0)), 10, 20, { holes: bores }))
  out.push(ext(disc(br + 9), -6, 10, { holes: [arc(br)], bev: 1.2 }))
  out.push(ext(disc(35, ...AXES.inter), -6, 10, { holes: [arc(26, ...AXES.inter)], bev: 1.2 }))
  out.push(ext(disc(br), -5, 0)); out.push(ext(disc(26, ...AXES.inter), -5, 3))
  out.push(ext(disc(CASE.rInput, ...AXES.input), -6, 10, { holes: [arc(40, ...AXES.input), ...ADAPTER_BOLTS.map(([x, y]) => arc(4, x + AXES.input[0], y + AXES.input[1]))] }))
  out.push(ext(poly(outline(0)), CASE.z0, CASE.z1, { holes: [polyHole(outline(-CASE.wall))] }))
  out.push(ext(poly(outline(14)), 98, CASE.z1, { holes: [polyHole(outline(0)), ...COVER_BOLTS.map((p) => arc(4, ...p))], bev: 1 }))
  // feet
  for (const [x0, x1, px0, px1] of [[-58, -4, -84, 2], [104, 152, 98, 178]]) {
    const top = []
    for (let i = 0; i <= 8; i++) { const x = x1 + ((x0 - x1) * i) / 8; top.push([x, lowerY(x) + 4]) }
    out.push(ext(poly([[x0, -116], [x1, -116], ...top]), 24, 94))
    const hx = x0 < 0 ? -71 : 165
    const plate = new THREE.Shape([[px0, -14], [px1, -14], [px1, -104], [px0, -104]].map(([a, b]) => new THREE.Vector2(a, b)))
    plate.holes.push(arc(5.5, hx, -34), arc(5.5, hx, -84))
    const g2 = new THREE.ExtrudeGeometry(plate, { depth: 11, bevelEnabled: true, bevelSize: 1, bevelOffset: -1, bevelThickness: 0.5, bevelSegments: 1, curveSegments: 24 })
    out.push(finish(g2.rotateX(-Math.PI / 2).translate(0, -127.5, 0)))
  }
  // breather plug on top
  const plug = new THREE.CylinderGeometry(13, 15, 10, 40).translate(20, 104, 62)
  const hex = new THREE.CylinderGeometry(9.5, 9.5, 9, 6).translate(20, 113.5, 62)
  out.push(finish(plug), finish(hex))
  return out
}

function buildCover(v) {
  const br = v.D / 2, seal = v.sealD / 2, [ix, iy] = AXES.inter, [nx, ny] = AXES.input
  return [
    ext(poly(outline(14)), 118, 130, { holes: [arc(br), arc(26, ix, iy), arc(23.5, nx, ny), ...COVER_BOLTS.map((p) => arc(4.5, ...p))], bev: 1.2 }),
    ext(disc(br + 9), 130, 138, { holes: [arc(br)] }),
    ext(disc(br + 9), 138, 150, { holes: [arc(seal)], bev: 1.2 }),
    ext(disc(35, ix, iy), 130, 134, { holes: [arc(26, ix, iy)] }), ext(disc(35, ix, iy), 134, 141, { bev: 1.2 }),
    ext(disc(32, nx, ny), 130, 133, { holes: [arc(23.5, nx, ny)] }), ext(disc(32, nx, ny), 133, 140, { bev: 1.2 }),
  ]
}

const buildAdapter = () => [
  ext(disc(100), -34, -12, { holes: [arc(65), ...MOTOR_BOLTS.map((p) => arc(5, ...p))], bev: 1 }),
  ext(disc(65), -18, -6, { holes: [arc(24), ...ADAPTER_BOLTS.map((p) => arc(4.5, ...p))] }),
  ring(33, 39.9, -6, 1.6),
].map((g) => at(g, AXES.input))

const gearBody = (z, m, z0, z1, rim) => ext(poly(gearOutline(z, m)), z0, z1, { holes: [arc(rim)], bev: 0.5, seg: 64 })
const webDisc = (ri, ro, z0, z1, n, rHole) => ext(disc(ro), z0, z1, { holes: [arc(ri), ...polar(n, (ri + ro) / 2, 0.3).map((p) => arc(rHole, ...p))], bev: 0, seg: 48 })

function buildOutput(v) {
  const j = v.journal / 2, s = v.shoulder / 2, r = v.relief / 2, e = v.end / 2, seat = v.seat / 2
  const relief = r < s ? [[s, 23], [r, 24], [r, 57], [s, 58]] : []
  const shaft = turn([[0, 2], [j - 1, 2], [j, 3], [j, 20], [s, 20], ...relief, [s, 64], [seat, 64], [seat, 117], [j, 118], [j, 148], [e, 149], [e, 216.5], [e - 1.5, 218], [0, 218]])
  const key = ext(new THREE.Shape().moveTo(-v.keyW / 2, e - 5).lineTo(v.keyW / 2, e - 5).lineTo(v.keyW / 2, e - 5 + v.keyH).lineTo(-v.keyW / 2, e - 5 + v.keyH), 154, 210, { bev: 0.4 })
  return [shaft, key]
}
const buildInput = () => [
  turn([[12, -24], [18, -24], [19, -23], [19, 1], [20, 2], [20, 20], [24, 20], [24, 25], [16, 25], [16, 53], [14, 54], [14, 118], [10, 118], [10, 131], [9, 132], [0, 132], [0, 20], [12, 20]], true),
  ext(poly(gearOutline(G.z1, G.m1)), 27, 53, { holes: [arc(15.5)], bev: 0.5 }),
]
const buildInter = () => [
  turn([[0, 5], [11.5, 5], [12.5, 6], [12.5, 20], [15, 20], [15, 52], [19, 52], [19, 62], [16, 63], [16, 118], [12.5, 118], [12.5, 132], [11.5, 133], [0, 133]]),
  ext(poly(gearOutline(G.z3, G.m2)), 63, 105, { holes: [arc(15.5)], bev: 0.6 }),
]
const buildGear2 = () => [gearBody(G.z2, G.m1, 28, 52, 61), webDisc(25, 61, 35, 45, 6, 11), ring(15, 25, 20, 52)]
const buildGear4 = (v) => [gearBody(G.z4, G.m2, 64, 104, 70), webDisc(35, 70, 77, 91, 6, 12), ring(v.seat / 2, 35, 64, 118)]

// Deep groove ball bearing. Returns races and balls so each can turn at its own speed.
export function bearing(d, D, B, z0, n) {
  const rp = (d + D) / 4, ball = 0.15 * (D - d), t = 0.17 * (D - d), zc = z0 + B / 2, z1 = z0 + B
  const g = ball * 0.8, ro = D / 2, ri = d / 2, c = 0.8, dip = ball * 0.3
  return {
    outer: turn([[ro - t, z0], [ro - c, z0], [ro, z0 + c], [ro, z1 - c], [ro - c, z1], [ro - t, z1], [ro - t, zc + g], [ro - t + dip, zc], [ro - t, zc - g]], true),
    inner: turn([[ri, z0], [ri + t, z0], [ri + t, zc - g], [ri + t - dip, zc], [ri + t, zc + g], [ri + t, z1], [ri, z1]], true),
    cage: ring(rp - ball * 0.28, rp + ball * 0.28, zc - ball * 0.45, zc + ball * 0.45, 0.1),
    balls: polar(n, rp).map(([x, y]) => finish(new THREE.SphereGeometry(ball, 20, 14).translate(x, y, zc))),
  }
}

export function capScrew(d, L, x, y, z, dir) { // head towards dir, bearing face at z
  const k = d, r = d / 2, hd = d * 0.8125
  const g = [turn([[0, 0], [hd, 0], [hd, k - 0.7], [hd - 0.7, k], [r * 0.75, k], [r * 0.7, k * 0.5], [0, k * 0.5]], false, 32), turn([[0, -L], [r - 0.8, -L], [r, -L + 0.8], [r, 0], [0, 0]], false, 24)]
  return g.map((q) => finish((dir < 0 ? q.rotateY(Math.PI) : q).translate(x, y, z)))
}
function hexScrew(d, L, af, k, x, y, z, dir) {
  const head = finish(new THREE.CylinderGeometry(af / Math.sqrt(3), af / Math.sqrt(3), k, 6).rotateX(Math.PI / 2).translate(0, 0, k / 2))
  const shank = turn([[0, -L], [d / 2 - 0.8, -L], [d / 2, -L + 0.8], [d / 2, 0], [0, 0]], false, 24)
  return [head, shank].map((q) => finish((dir < 0 ? q.rotateY(Math.PI) : q).translate(x, y, z)))
}

function buildMotor() {
  const fins = [], n = 40
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n, w = 0.026, r0 = 72, r1 = 82
    fins.push([r0 * Math.cos(a - w * 1.6), r0 * Math.sin(a - w * 1.6)], [r1 * Math.cos(a - w), r1 * Math.sin(a - w)], [r1 * Math.cos(a + w), r1 * Math.sin(a + w)], [r0 * Math.cos(a + w * 1.6), r0 * Math.sin(a + w * 1.6)])
  }
  const fixed = [
    ext(disc(100), -46, -34, { holes: MOTOR_BOLTS.map((p) => arc(6, ...p)), bev: 1 }),
    ext(disc(65), -34, -30, { holes: [arc(13)] }),
    turn([[0, -66], [80, -66], [80, -60], [68, -46], [0, -46]]),
    ext(poly(fins), -218, -66),
    turn([[0, -292], [62, -292], [80, -282], [84, -276], [84, -218], [0, -218]]),
    finish(new THREE.BoxGeometry(74, 34, 84).translate(0, 95, -126)),
    finish(new THREE.BoxGeometry(80, 6, 90).translate(0, 115, -126)),
    finish(new THREE.CylinderGeometry(9, 9, 16, 24).rotateZ(Math.PI / 2).translate(44, 94, -110)),
  ].map((g) => at(g, AXES.input))
  return { fixed, spin: [turn([[0, -46], [12, -46], [12, 15], [11, 16], [0, 16]])] }
}

// ---- assembly ----------------------------------------------------------------
// off: travel along Z when exploded. win: part of the explode stroke in which the part moves,
// so screws leave first and the shafts last.
export const LAYOUT = {
  m10: { off: -262, win: [0, 0.5] }, motor: { off: -192, win: [0.06, 0.62] }, m8: { off: 392, win: [0, 0.56] }, adapter: { off: -72, win: [0.2, 0.74] },
  brgIn: { off: -47, win: [0.32, 0.84] }, seal: { off: 372, win: [0.05, 0.6] }, cover: { off: 340, win: [0.1, 0.68] },
  case: { off: 0, win: [0, 1] }, pinion1: { off: 152, win: [0.34, 0.92] }, pinion3: { off: 176, win: [0.34, 0.92] }, gear2: { off: 118, win: [0.4, 0.98] },
  output: { off: 146, win: [0.38, 0.98] }, gear4: { off: 316, win: [0.26, 0.84] }, brgOut: { off: 318, win: [0.18, 0.76] }, brgSmall: { off: 0, win: [0.2, 0.78] },
}

// Returns, for one design variant, the solids of each part. spin names the shaft a solid turns with.
export function buildParts(v) {
  const P = {}
  const solid = (geo, o = {}) => ({ geo, ...o })
  const fixed = (list) => list.map((g) => solid(g))
  const spin = (list, shaft, axis) => list.map((g) => solid(g, { spin: shaft, axis }))
  P.case = fixed(buildCase(v)); P.cover = fixed(buildCover(v)); P.adapter = fixed(buildAdapter())
  P.pinion1 = spin(buildInput(), 'input', 'input')
  P.gear2 = spin(buildGear2(), 'inter', 'inter')
  P.pinion3 = spin(buildInter(), 'interPinion', 'inter')
  P.gear4 = spin(buildGear4(v), 'output', 'output')
  P.output = spin(buildOutput(v), 'output', 'output')
  const brg = (spec, axis, shaft, off) => {
    const b = bearing(...spec), k = spec[1] - spec[0], cage = 0.5 * (1 - (0.3 * k) / ((spec[0] + spec[1]) / 2))
    return [solid(b.outer, { axis, off }), solid(b.inner, { axis, spin: shaft, off }), solid(b.cage, { axis, spin: shaft, rate: cage, off, dark: true }), ...b.balls.map((g) => solid(g, { axis, spin: shaft, rate: cage, off, noEdge: true, ball: true }))]
  }
  P.brgIn = brg([40, 80, 18, 2, 9], 'input', 'input')
  const big = [v.journal, v.D, v.B]
  P.brgOut = [...brg([...big, 20 - v.B, v.key === 'base' ? 9 : 10], 'output', 'output', 120), ...brg([...big, 118, v.key === 'base' ? 9 : 10], 'output', 'output', 318)]
  P.brgSmall = [...brg([25, 52, 15, 5, 9], 'inter', 'interPinion', 112), ...brg([25, 52, 15, 118, 9], 'inter', 'interPinion', 206), ...brg([20, 47, 14, 118, 8], 'input', 'input', 190)]
  P.seal = [solid(ring(v.journal / 2, v.sealD / 2, 140, 148), { axis: 'output' })]
  P.m8 = [
    ...COVER_BOLTS.flatMap(([x, y]) => capScrew(8, 30, x, y, 130, 1).map((g) => solid(g, { off: 392 }))),
    ...ADAPTER_BOLTS.flatMap(([x, y]) => capScrew(8, 30, x + AXES.input[0], y + AXES.input[1], -18, -1).map((g) => solid(g, { off: -112 }))),
  ]
  P.m10 = MOTOR_BOLTS.flatMap(([x, y]) => hexScrew(10, 25, 16, 6.4, x + AXES.input[0], y + AXES.input[1], -46, -1).map((g) => solid(g)))
  const m = buildMotor()
  P.motor = [...fixed(m.fixed), ...spin(m.spin, 'input', 'input')]
  return P
}

// Hole counts from the model, used by the parts-list check.
export const COUNTS = { coverHoles: COVER_BOLTS.length, adapterHoles: ADAPTER_BOLTS.length, motorHoles: MOTOR_BOLTS.length }

// ---- gear phasing ------------------------------------------------------------
// Given the angle of gear A, the angle of gear B that puts a tooth of A in a gap of B.
function meshAngle(alpha, za, zb, from, to) {
  const phi = Math.atan2(AXES[to][1] - AXES[from][1], AXES[to][0] - AXES[from][0])
  return phi + Math.PI - (Math.PI - (phi - alpha) * za) / zb
}
export function shaftAngles(input) {
  const inter = meshAngle(input, G.z1, G.z2, 'input', 'inter')
  return { input, inter, interPinion: inter, output: meshAngle(inter, G.z3, G.z4, 'inter', 'output') }
}
