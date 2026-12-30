// Builds the solids of the process pump with boolean operations and writes src/pump.data.js.
// Run: node tools/pump.mjs. Main dimensions follow EN 733 size 50-160 (DN65 in, DN50 out).
// Units mm. The shaft runs along Z, suction at +Z, coupling at -Z.
import Module from 'manifold-3d'
import fs from 'node:fs'
const wasm = await Module(); wasm.setup()
const { Manifold: M, CrossSection: X } = wasm
const TAU = Math.PI * 2

const add = (...a) => M.union(a.flat())
const cyl = (r, z0, z1, r2 = r, n = 0) => M.cylinder(z1 - z0, r, r2, n).translate([0, 0, z0])
const box = (x0, x1, y0, y1, z0, z1) => M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])
// Turned part from [radius, z] pairs.
const turn = (p, n = 96) => { const a = p.reduce((s, q, i) => { const w = p[(i + 1) % p.length]; return s + q[0] * w[1] - w[0] * q[1] }, 0); return M.revolve(new X([a < 0 ? p.slice().reverse() : p]), n) }
const around = (n, r, f, a0 = 0) => Array.from({ length: n }, (_, i) => f(r * Math.cos(a0 + (i * TAU) / n), r * Math.sin(a0 + (i * TAU) / n)))
const holes = (n, pcd, d, z0, z1, a0) => add(around(n, pcd / 2, (x, y) => cyl(d / 2, z0, z1, d / 2, 28).translate([x, y, 0]), a0))

// Tube through a list of { c: [x, y, z], u: [ux, uy] in-plane normal, r }: hull of neighbours.
function sweep(st, seg = 28) {
  const slab = st.map(({ c, u, r }) => { // thin disc whose axis is the travel direction
    const ang = (Math.atan2(u[1], u[0]) * 180) / Math.PI
    return M.cylinder(0.1, r, r, seg, true).rotate([90, 0, 0]).rotate([0, 0, ang]).translate(c)
  })
  return add(slab.slice(1).map((s, i) => M.hull([slab[i], s])))
}

// ---- volute and discharge neck ----
export const R3 = 90, RV = 19.5, T0 = 30
const volute = (extra, r3) => sweep(Array.from({ length: 56 }, (_, i) => {
  const t = T0 + ((360 - T0) * i) / 55, a = (t * Math.PI) / 180, r = Math.max(2.5, RV * Math.sqrt((t - T0) / (360 - T0)))
  return { c: [(r3 + r) * Math.cos(a), (r3 + r) * Math.sin(a), 0], u: [Math.cos(a), Math.sin(a)], r: r + extra }
}))
const P = [[R3 + RV, 0], [125, 118], [16, 128], [0, 180]]
const bez = (t) => [0, 1].map((k) => (1 - t) ** 3 * P[0][k] + 3 * (1 - t) ** 2 * t * P[1][k] + 3 * (1 - t) * t * t * P[2][k] + t ** 3 * P[3][k])
const neck = (extra) => sweep(Array.from({ length: 30 }, (_, i) => {
  const t = i / 29, p = bez(t), q = bez(Math.min(1, t + 0.01)), w = bez(Math.max(0, t - 0.01)), d = Math.hypot(q[0] - w[0], q[1] - w[1])
  return { c: [p[0], p[1], 0], u: [(q[1] - w[1]) / d, -(q[0] - w[0]) / d], r: RV + (25 - RV) * t + extra }
}))
const up = (m, x, y) => m.rotate([-90, 0, 0]).translate([x, y, 0])

function casing(r3) {
  const outer = add(volute(7, R3), neck(6.5), cyl(104, -22, 22), cyl(58, 20, 40, 46), cyl(41, 30, 70), cyl(92.5, 62, 78), cyl(61, 78, 80),
    cyl(125, -30, -13), up(cyl(82.5, 0, 16), 0, 162), up(cyl(51, 0, 2), 0, 178),
    box(-46, 46, -148, -100, -13, 13), box(-80, 80, -160, -147, -30, 34))
  const cavity = add(volute(0, R3), neck(0), up(cyl(25, 0, 4), 0, 179), cyl(r3, -17, 16), cyl(98, -31, -17), cyl(41, 15, 36), cyl(32.5, 30, 81),
    holes(4, 145, 18, 60, 82, Math.PI / 4), holes(8, 224, 8.5, -31, -10, Math.PI / 8),
    ...around(4, 62.5, (x, z) => M.cylinder(24, 9, 9, 28).rotate([-90, 0, 0]).translate([x, 158, z]), Math.PI / 4),
    ...[-62, 62].map((x) => M.cylinder(20, 7, 7, 28).rotate([-90, 0, 0]).translate([x, -164, 2])))
  return outer.subtract(cavity)
}

// ---- impeller: closed, six backward-curved blades, outlet angle 25 degrees ----
function impeller(d) {
  const r2 = d / 2, r1 = 27, k = 1 / Math.tan((25 * Math.PI) / 180)
  const back = turn([[12, -14], [20, -14], [22, -11.5], [r2, -11], [r2, -7.5], [40, -7.5], [26, -4], [20, 3], [18, 4], [12, 4]])
  const front = turn([[r2, 5.5], [r2, 9], [58, 11], [44, 13.5], [36, 19], [36, 33], [31, 33], [31, 18], [34, 12], [44, 8], [60, 6.4]])
  const passage = turn([[19, 3.5], [27, -4.6], [40, -8], [r2, -8], [r2, 6], [60, 6.8], [44, 8.6], [34.5, 12.8], [31.5, 18]])
  const side = (o) => Array.from({ length: 26 }, (_, i) => { const r = r1 + ((r2 + 1 - r1) * i) / 25, a = -k * Math.log(r / r1) + (o * (1.4 + 0.9 * Math.sin((Math.PI * i) / 25))) / r; return [r * Math.cos(a), r * Math.sin(a)] })
  const blade = X.nonZero([[...side(-1), ...side(1).reverse()]]).extrude(40).translate([0, 0, -14])
  const blades = add(Array.from({ length: 6 }, (_, i) => blade.rotate([0, 0, 60 * i]))).intersect(passage)
  return add(back, front, blades)
}

const cover = add(turn([[26, -30], [26, -17], [97.6, -17], [97.6, -30], [125, -30], [125, -42], [42, -42], [36, -62], [16, -62], [16, -54], [23.2, -54], [23.2, -44], [26, -44]])).subtract(holes(8, 224, 11, -45, -28, Math.PI / 8))

const bracket = (() => {
  const body = turn([[98, -42], [125, -42], [125, -54], [104, -54], [54, -92], [48, -98], [48, -233], [36, -233], [36, -210], [30, -210], [30, -118], [36, -118], [36, -95], [44, -92], [92, -54]])
  const window = add(...[0, 180].map((a) => box(-200, 0, -34, 34, -89, -55).rotate([0, 0, a])))
  const nipple = up(cyl(6, 0, 12, 6, 6), 0, 46).translate([0, 0, -164])
  const pad = box(-26, 26, -58, -40, -205, -175)
  return add(body.subtract(window), nipple, pad.subtract(cyl(40, -210, -170))).subtract(holes(8, 224, 11, -56, -40, Math.PI / 8)).subtract(holes(4, 84, 5, -112, -90, Math.PI / 4)).subtract(holes(4, 84, 5, -240, -218, Math.PI / 4))
})()

const shaft = add(turn([[0, 23], [7, 23], [8, 22], [8, 4], [12, 4], [12, -14], [14, -14], [14, -96], [15, -97], [15, -118], [18, -118], [18, -210], [15, -210], [15, -231], [14, -232], [14, -300], [12, -301], [12, -359], [11, -360], [0, -360]], 72),
  box(-4, 4, 9, 15.2, -352, -310), box(-4, 4, 9, 15.2, -12, 2)).subtract(M.union([]))
const nut = add(cyl(15, 4, 14, 15, 6), M.sphere(12.4, 48).scale([1, 1, 0.8]).translate([0, 0, 14]).intersect(cyl(20, 13.5, 40))).subtract(cyl(8, 3, 22))
const wear = turn([[36.2, 20], [40.9, 20], [40.9, 35], [36.2, 35]])
const sealRot = [turn([[14, -20], [21, -20], [21, -23], [14, -23]]), turn([[14, -34], [22, -34], [22, -40], [20, -44], [16, -44], [14, -42]])]
const spring = (() => { const n = 90, st = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU * 4; st.push(M.sphere(1.3, 10).translate([18 * Math.cos(a), 18 * Math.sin(a), -24 - (9 * i) / n])) } return add(st.slice(1).map((s, i) => M.hull([st[i], s]))) })()
const sealSeat = turn([[15.6, -54], [23, -54], [23, -47], [20, -47], [20, -44], [15.6, -44]])
const brgCover = (z, s) => turn([[16, z], [35.8, z], [35.8, z + s * 4], [47, z + s * 4], [47, z + s * 11], [16, z + s * 11]]).subtract(holes(4, 84, 6.6, Math.min(z, z + s * 12) - 1, Math.max(z, z + s * 12) + 1, Math.PI / 4))
const coupling = add(turn([[12, -308], [24, -308], [24, -320], [40, -322], [40, -358], [38, -360], [12, -360]]), ...around(3, 0, () => null).map((_, i) => X.nonZero([[[19, -8], [39, -14], [39, 14], [19, 8]]]).extrude(13).translate([0, 0, -373]).rotate([0, 0, 120 * i]))).subtract(box(-4.1, 4.1, 8, 15.4, -374, -300))
const foot = add(box(-60, 60, -160, -152, -222, -158), box(-24, 24, -153, -58, -194, -186), X.nonZero([[[-8, 0], [30, 0], [-8, 90]]]).extrude(8).rotate([0, -90, 0]).translate([4, -153, -186])).subtract(add(...[-44, 44].map((x) => M.cylinder(20, 6, 6, 28).rotate([-90, 0, 0]).translate([x, -164, -190]))))

const solids = { casing: casing(90), casingFix: casing(93.5), impeller: impeller(165), impellerBig: impeller(175), cover, bracket, shaft, nut, wear, sealRing: sealRot[0], sealHead: sealRot[1], spring, sealSeat, brgCoverF: brgCover(-99, 1), brgCoverR: brgCover(-229, -1), coupling, foot }
const out = {}
for (const [k, s0] of Object.entries(solids)) {
  const s = s0.simplify ? s0.simplify(0.02) : s0
  const m = s.getMesh(), n = m.vertProperties.length / m.numProp
  const v = new Int16Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) v[i * 3 + j] = Math.round(m.vertProperties[i * m.numProp + j] * 80)
  if (n > 65535) throw new Error(k)
  out[k] = { v: Buffer.from(v.buffer).toString('base64'), i: Buffer.from(new Uint16Array(m.triVerts).buffer).toString('base64'), vol: Math.round(s.volume()) }
  console.log(k.padEnd(12), 'tris', m.triVerts.length / 3, 'cm3', (s.volume() / 1000).toFixed(1), 'pieces', s.decompose().length, s.status?.() ?? '')
}
// Tongue: smallest distance from the axis to the casing in the plane of the impeller, 0 to 30 degrees.
fs.writeFileSync(new URL('../src/pump.data.js', import.meta.url), '// Written by tools/pump.mjs. Do not edit. Vertices are Int16 in 1/80 mm.\nexport default ' + JSON.stringify(out) + '\n')
console.log(fs.statSync(new URL('../src/pump.data.js', import.meta.url)).size)
