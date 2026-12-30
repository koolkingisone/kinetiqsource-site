// Three.js viewer. React hands it a plain state object through set(); it eases the model towards it.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildParts, volume, shaftAngles, LAYOUT, AXES } from './model.js'
import { VARIANTS, KINDS, DENSITY, SHAFTS, bom, runChecks } from './engineering.js'

const HOUSING = ['case', 'cover', 'adapter']
const CUT = ['case', 'cover', 'adapter', 'seal', 'm8']
const KIND = Object.fromEntries([...bom().map((p) => [p.id, p.kind]), ['motor', 'motor']])
const BASE = { ...Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.color])), motor: '#46525f' }
const C = { blue: new THREE.Color('#2563eb'), amber: new THREE.Color('#f59e0b'), red: new THREE.Color('#ef2b2b'), ink: new THREE.Color('#0b0f14'), line: new THREE.Color('#a9bdd4'), black: new THREE.Color(0) }
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const stroke = (id, t) => { const [a, b] = LAYOUT[id].win; return ease(clamp((t - a) / (b - a))) }
const dir = (az, el) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)) }
// Item balloons sit above or below the exploded view, whichever side the part is nearer to.
const LOWER = ['case', 'cover', 'gear4', 'output', 'brgOut', 'seal', 'm8']
const NUMBER = Object.fromEntries(bom().map((p) => [p.id, p.no]))
const density = (id) => (HOUSING.includes(id) ? (id === 'adapter' ? DENSITY.alu : DENSITY.iron) : id === 'seal' ? DENSITY.rubber : DENSITY.steel)

const cache = {}
function partsFor(key) {
  if (cache[key]) return cache[key]
  const raw = buildParts(VARIANTS[key]), out = {}
  for (const id in raw) {
    // Same motion and look: one mesh. Keeps draw calls low.
    const sets = new Map()
    let vol = 0, tris = 0
    for (const s of raw[id]) {
      vol += volume(s.geo); tris += s.geo.attributes.position.count / 3
      const off = s.off ?? LAYOUT[id].off, k = [off, s.spin, s.axis, s.rate, s.dark, s.ball, s.noEdge].join('|')
      if (!sets.has(k)) sets.set(k, { ...s, off, geos: [] })
      sets.get(k).geos.push(s.geo)
    }
    out[id] = { mass: (vol / 1e6) * density(id), tris, solids: raw[id].length, sets: [...sets.values()].map((s) => {
      const geo = mergeGeometries(s.geos); geo.computeBoundingBox()
      return { ...s, geos: null, geo, edges: s.noEdge ? null : new THREE.EdgesGeometry(geo, 24) }
    }) }
  }
  return (cache[key] = out)
}

// Parts list with mass taken from the model volumes (bearings from catalogue mass).
export function massedBom(key) {
  const parts = partsFor(key)
  return bom(VARIANTS[key]).map((p) => {
    const total = p.mass ?? (p.unitMass ? p.unitMass * p.qty : parts[p.id].mass)
    return { ...p, total, solids: parts[p.id].solids, tris: parts[p.id].tris }
  })
}

export class Viewer {
  constructor(host, overlay, on = {}) {
    this.host = host; this.on = on
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.state = { tab: 'visualize', view: 'section', selected: null, explode: 0, rotate: true, variant: 'base', highlight: null, fault: 0, notes: true, playing: false }
    this.t = 0; this.cut = 1; this.angle = 0; this.auto = true; this.userDir = false; this.awake = 0; this.fault = 0
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }))
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.localClippingEnabled = true
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
    host.append(r.domElement)
    Object.assign(r.domElement.style, { display: 'block', width: '100%', height: '100%' })
    r.domElement.setAttribute('role', 'img')
    r.domElement.setAttribute('aria-label', '3D model of a two-stage conveyor gearbox with motor')

    this.scene = new THREE.Scene()
    const pm = new THREE.PMREMGenerator(r)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.42
    pm.dispose()
    this.camera = new THREE.PerspectiveCamera(26, 1, 20, 9000)
    this.lights()
    this.controls = new OrbitControls(this.camera, r.domElement)
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 160, maxDistance: 4500, maxPolarAngle: 1.75, enableZoom: false, zoomSpeed: 0.8 })
    // Vertical swipes keep scrolling the page; the wheel zooms only after a click in the view.
    r.domElement.style.touchAction = 'pan-y'
    this.controls.addEventListener('start', () => { this.auto = false; this.userDir = true; this.zoomTo = null; this.wake() })
    this.controls.addEventListener('change', () => this.wake())
    this.pointer()

    this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 200)
    this.root = new THREE.Group(); this.scene.add(this.root)
    this.parts = {}
    for (const id in LAYOUT) this.parts[id] = this.makePart(id)
    this.load('base')
    this.arrows = this.makeArrows()
    this.overlay(overlay)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host)
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake() }); this.io.observe(host)
    this.resize(); this.snap()
    this.last = performance.now()
    r.setAnimationLoop((now) => this.frame(now))
  }

  lights() {
    const key = new THREE.DirectionalLight('#ffffff', 2.1), fill = new THREE.DirectionalLight('#c9dcf5', 0.75), rim = new THREE.DirectionalLight('#ffffff', 1.1)
    key.position.set(-420, 820, 640); fill.position.set(700, 260, 520); rim.position.set(200, 420, -800)
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.8
    Object.assign(key.shadow.camera, { left: -720, right: 720, top: 620, bottom: -620, near: 100, far: 2400 })
    this.scene.add(key, fill, rim)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.ShadowMaterial({ opacity: 0.42 }))
    ground.rotation.x = -Math.PI / 2; ground.position.y = -128.5; ground.receiveShadow = true
    const grid = new THREE.GridHelper(2400, 24, '#33465c', '#22303f')
    grid.position.y = -129; grid.material.transparent = true; grid.material.opacity = 0.5
    this.scene.add(ground, grid)
    this.ground = [ground, grid]
  }

  makePart(id) {
    const cut = CUT.includes(id), base = new THREE.Color(BASE[KIND[id]])
    const clippingPlanes = cut ? [this.plane] : null
    const std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness, transparent: false, clippingPlanes, clipShadows: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    const housing = HOUSING.includes(id)
    const mats = { main: std(base, housing ? 0.15 : id === 'motor' ? 0.25 : 0.55, housing ? 0.62 : 0.4) }
    if (id === 'seal') mats.main.color.set('#2b333c')
    if (KIND[id] === 'bearing' && id !== 'seal') { mats.dark = std('#38506f', 0.3, 0.6); mats.ball = std('#eef3f8', 0.85, 0.18) }
    const edge = new THREE.LineBasicMaterial({ color: C.ink.clone(), transparent: true, opacity: 0.7, clippingPlanes })
    let cap = null
    if (cut) {
      // Inside faces seen through the cut are drawn flat and hatched, which reads as a filled section.
      cap = new THREE.MeshBasicMaterial({ color: id === 'seal' || id === 'm8' ? base : '#5f7389', side: THREE.BackSide, clippingPlanes })
      cap.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n float h = fract((gl_FragCoord.x + gl_FragCoord.y) / ${(9 * this.renderer.getPixelRatio()).toFixed(1)}); gl_FragColor.rgb *= h < 0.16 ? 0.55 : 1.0;`) }
    }
    const group = new THREE.Group(); this.root.add(group)
    return { id, group, mats, edge, cap, base: Object.fromEntries(Object.entries(mats).map(([k, m]) => [k, m.color.clone()])), glow: C.black.clone(), alpha: 1, edgeAlpha: 0.7, meshes: [] }
  }

  load(key) {
    const data = partsFor(key)
    for (const id in this.parts) {
      const p = this.parts[id]
      if (p.data === data[id]) continue
      p.data = data[id]; p.group.clear()
      p.meshes = data[id].sets.map((s) => {
        const m = new THREE.Mesh(s.geo, p.mats[s.ball ? 'ball' : s.dark ? 'dark' : 'main'])
        m.castShadow = m.receiveShadow = true; m.userData = { ...s, id }
        if (s.axis) m.position.set(...AXES[s.axis], 0)
        if (s.edges) m.add(new THREE.LineSegments(s.edges, p.edge))
        if (p.cap) { const c = new THREE.Mesh(s.geo, p.cap); c.raycast = () => {}; c.userData.cap = true; m.add(c) }
        p.group.add(m)
        return m
      })
    }
    this.variant = key
  }

  makeArrows() {
    const list = []
    // Rotation arrows. Shafts in mesh turn in opposite directions.
    for (const [k, r, z, s] of [['input', 27, 76, 1], ['inter', 30, 112, -1], ['output', 36, 186, 1]]) {
      const mat = new THREE.MeshBasicMaterial({ color: '#5b93ff', transparent: true, opacity: 0 })
      const g = new THREE.Group(), span = 4.1, a0 = 0.2
      const tube = new THREE.Mesh(new THREE.TorusGeometry(r, 1.9, 10, 60, span), mat); tube.rotation.z = a0
      const cone = new THREE.Mesh(new THREE.ConeGeometry(5.6, 14, 24), mat), end = s > 0 ? a0 + span : a0
      cone.position.set(r * Math.cos(end), r * Math.sin(end), 0); cone.rotation.z = end + (s > 0 ? 0 : Math.PI)
      g.add(tube, cone); g.position.set(...AXES[k], z); this.scene.add(g)
      list.push({ mat, g })
    }
    return list
  }

  // ---- overlay: leader lines, callouts, balloons ----
  overlay(el) {
    this.el = el
    const NS = 'http://www.w3.org/2000/svg'
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('class', 'leaders'); el.append(this.svg)
    this.tags = {}
    const tag = (id, cls, anchor) => {
      const line = document.createElementNS(NS, 'polyline'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 2.5)
      this.svg.append(line, dot)
      const div = document.createElement(cls === 'balloon' ? 'button' : 'div'); div.className = cls; el.append(div)
      return (this.tags[id] = { id, line, dot, div, anchor, op: 0, cls })
    }
    const V = (x, y, z) => new THREE.Vector3(x, y, z), n = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
    const text = (t, a, b) => { t.div.replaceChildren(); const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; t.div.append(x, y) }
    this.text = text
    text(tag('shaft-input', 'callout', V(AXES.input[0], AXES.input[1] + 14, 98)), `${n(SHAFTS.input.rpm)} rpm`, `${n(SHAFTS.input.torque, 1)} Nm in`)
    text(tag('shaft-inter', 'callout', V(AXES.inter[0] + 28, 4, 84)), `${n(SHAFTS.inter.rpm)} rpm`, `${n(SHAFTS.inter.torque, 1)} Nm`)
    text(tag('shaft-output', 'callout', V(0, 17, 212)), `${n(SHAFTS.output.rpm)} rpm`, `${n(SHAFTS.output.torque)} Nm out`)
    tag('focus', 'callout strong', V(0, 0, 0)); tag('gap', 'callout amber', V(35, 2, 40)); text(tag('fault', 'callout red', V(AXES.input[0], AXES.input[1] + 38, 11)), 'Bearing 6208, item 9', 'Outer race damage')
    for (const id in NUMBER) {
      const t = tag('b-' + id, 'balloon', null); t.part = id; t.div.textContent = NUMBER[id]; t.div.type = 'button'
      t.div.setAttribute('aria-label', `Item ${NUMBER[id]}`); t.div.onclick = () => this.on.select?.(id)
    }
  }

  project(v) { const p = v.clone().project(this.camera); return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.h] }

  drawOverlay(k) {
    const s = this.state, inspect = !!s.selected, wide = this.w > 520, T = this.tags
    const show = {}
    const running = s.rotate && s.notes && !inspect && !s.highlight && this.t < 0.02 && s.tab === 'visualize'
    show['shaft-input'] = running && s.view !== 'solid'; show['shaft-inter'] = running && s.view !== 'solid' && wide; show['shaft-output'] = running
    show.focus = inspect; show.fault = s.tab === 'monitor' && this.fault > 0.25
    show.gap = s.variant !== 'base' && s.tab === 'automate' && !!s.highlight?.gap
    const balloons = s.tab === 'visualize' && this.t > 0.96 && !inspect && this.w > 460
    for (const id in NUMBER) show['b-' + id] = balloons
    if (inspect) {
      const b = this.box([s.selected]), t = T.focus
      t.anchor = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * 0.82, (b.min.z + b.max.z) / 2)
    }
    const rows = { up: [], low: [] }
    for (const id in T) {
      const t = T[id]; t.op += ((show[id] ? 1 : 0) - t.op) * k
      const on = t.op > 0.02
      t.div.style.display = t.line.style.display = t.dot.style.display = on ? '' : 'none'
      if (!on) continue
      if (t.part) { const b = this.box([t.part], true); t.anchor = new THREE.Vector3((b.min.x + b.max.x) / 2, LOWER.includes(t.part) ? b.min.y : CUT.includes(t.part) ? Math.min(b.max.y, this.plane.constant) : b.max.y, (b.min.z + b.max.z) / 2) }
      const [ax, ay] = this.project(t.anchor)
      t.div.style.opacity = t.line.style.opacity = t.dot.style.opacity = t.op
      if (t.part) { (LOWER.includes(t.part) ? rows.low : rows.up).push({ t, ax, ay, x: ax }); continue }
      const bw = t.div.offsetWidth, bh = t.div.offsetHeight
      const lay = { 'shaft-input': [46, -70], 'shaft-inter': [70, 60], 'shaft-output': [-60, 66], focus: [70, -80], gap: [-90, -96], fault: [70, -84] }[id]
      const f = clamp(this.w / 760, 0.45, 1)
      const ex = clamp(ax + lay[0] * f, lay[0] > 0 ? 8 : bw + 8, lay[0] > 0 ? this.w - bw - 8 : this.w - 8), ey = clamp(ay + lay[1] * f, bh / 2 + 8, this.h - bh / 2 - 8)
      t.div.style.transform = `translate(${lay[0] > 0 ? ex : ex - bw}px,${ey - bh / 2}px)`
      t.line.setAttribute('points', `${ax},${ay} ${ex},${ey}`); t.dot.setAttribute('cx', ax); t.dot.setAttribute('cy', ay)
      t.line.setAttribute('class', t.cls); t.dot.setAttribute('class', t.cls)
    }
    for (const side in rows) {
      const r = rows[side].sort((a, b) => a.ax - b.ax), gap = 34
      for (let i = 1; i < r.length; i++) r[i].x = Math.max(r[i].x, r[i - 1].x + gap)
      let lim = this.w - 20
      for (let i = r.length - 1; i >= 0; i--) { r[i].x = Math.min(r[i].x, lim); lim = r[i].x - gap }
      const y = side === 'up' ? 24 : this.h - 24
      for (const { t, ax, ay, x } of r) {
        t.div.style.transform = `translate(${x - 14}px,${y - 14}px)`
        t.line.setAttribute('points', `${ax},${ay} ${x},${side === 'up' ? y + 14 : y - 14}`); t.dot.setAttribute('cx', ax); t.dot.setAttribute('cy', ay)
      }
    }
  }

  // ---- input ----
  pointer() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), m = new THREE.Vector2()
    let down = null
    const pick = (e) => {
      const r = el.getBoundingClientRect(); m.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
      ray.setFromCamera(m, this.camera)
      const meshes = Object.values(this.parts).filter((p) => p.alpha > 0.3 || this.state.view === 'wire' && !HOUSING.includes(p.id)).flatMap((p) => p.meshes)
      return ray.intersectObjects(meshes, false).find((h) => !CUT.includes(h.object.userData.id) || h.point.y < this.plane.constant)?.object.userData.id
    }
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; this.controls.enableZoom = true; this.on.zoomReady?.(true) })
    el.addEventListener('pointerleave', (e) => {
      // Releasing a drag also fires this event, so check that the pointer really left.
      const r = el.getBoundingClientRect()
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) return
      this.controls.enableZoom = false; this.on.zoomReady?.(false); el.style.cursor = 'grab' })
    el.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return
      if (this.state.tab === 'visualize') this.on.select?.(pick(e) ?? null)
    })
    let wait = 0
    el.addEventListener('pointermove', (e) => {
      if (e.buttons || e.timeStamp - wait < 80) return
      wait = e.timeStamp; el.style.cursor = this.state.tab === 'visualize' && pick(e) ? 'pointer' : 'grab'
    })
  }

  // ---- state ----
  set(next) {
    const prev = this.state; this.state = { ...prev, ...next }
    const s = this.state, diff = (k) => prev[k] !== s[k]
    if (prev.fault > 0 !== s.fault > 0) this.auto = true
    if (diff('variant')) this.load(s.variant)
    if (diff('tab')) this.userDir = false
    if (['tab', 'selected', 'explode', 'highlight', 'view'].some(diff)) this.auto = true
    if (diff('selected') && s.selected) {
      const p = bom(VARIANTS[s.variant]).find((q) => q.id === s.selected)
      this.text(this.tags.focus, p ? p.name : 'Motor IEC 90', p ? p.material.split(',')[0] : 'Reference only')
    }
    if (diff('variant')) {
      const c = runChecks(VARIANTS[s.variant]).clearance.at(-1)
      this.text(this.tags.gap, `${c.value.toFixed(1)} mm clearance`, `minimum ${c.min.toFixed(1)} mm`)
      this.tags.gap.cls = c.ok ? 'callout strong' : 'callout amber'; this.tags.gap.div.className = this.tags.gap.cls
    }
    if (diff('playing') && s.playing) this.playDir = this.t > 0.98 ? -1 : 1
    this.wake()
  }
  wake() { this.awake = performance.now() + 2400 }
  resetView() { this.auto = true; this.userDir = false; this.wake() }
  zoom(f) { this.auto = false; const v = this.camera.position.clone().sub(this.controls.target); v.setLength(clamp(v.length() * f, 160, 4500)); this.zoomTo = v.length(); this.wake() }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.w = w; this.h = h
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    if (this.svg) { this.svg.setAttribute('width', w); this.svg.setAttribute('height', h) }
    this.wake()
    if (this.last) this.render(1)
  }

  // ---- framing ----
  box(ids, first) {
    const out = new THREE.Box3(), b = new THREE.Box3()
    for (const id of ids) for (const m of first ? this.parts[id].meshes.slice(0, 1) : this.parts[id].meshes) {
      const g = m.geometry.boundingBox
      if (m.userData.axis) { const r = Math.max(g.max.x, g.max.y); b.set(new THREE.Vector3(-r, -r, g.min.z), new THREE.Vector3(r, r, g.max.z)) } else b.copy(g)
      out.union(b.translate(m.position))
    }
    return out
  }
  goal() {
    const s = this.state, ids = s.selected ? [s.selected] : s.fault > 0 ? ['adapter', 'cover', 'pinion1'] : s.highlight?.focus
    const box = this.box(ids ?? Object.keys(this.parts)), centre = box.getCenter(new THREE.Vector3())
    let d
    if (this.userDir) d = this.camera.position.clone().sub(this.controls.target).normalize()
    else if (s.highlight?.gap) d = dir(24, 48)
    else if (s.tab === 'monitor') d = s.fault > 0 ? dir(52, 30) : dir(36, 26)
    else if (s.selected) d = dir(38, 22)
    else d = dir(32, s.view === 'section' ? 33 : 22).lerp(dir(62, 20), ease(this.t)).normalize()
    // Smallest distance that keeps all corners of the box in view.
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), up = new THREE.Vector3().crossVectors(d, right)
    const th = Math.tan((this.camera.fov * Math.PI) / 360), pad = this.t > 0.5 && !ids && this.w > 460 ? 0.94 : ids ? 0.62 : 1.12
    let dist = ids ? 420 : 0
    const c = new THREE.Vector3()
    for (let i = 0; i < 8; i++) {
      c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centre)
      const z = c.dot(d)
      dist = Math.max(dist, Math.abs(c.dot(up)) / (th * pad) + z, Math.abs(c.dot(right)) / (th * this.camera.aspect * Math.max(pad, 0.86) * (ids ? 0.75 : 1)) + z)
    }
    return { centre, d, dist }
  }
  snap() { const g = this.goal(); this.controls.target.copy(g.centre); this.camera.position.copy(g.centre).addScaledVector(g.d, g.dist); this.controls.update() }

  // ---- frame ----
  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now
    if (this.visible === false) return
    const s = this.state
    if (s.playing) {
      if (this.hold > 0) this.hold -= dt
      else {
        const t = clamp(this.t + (this.playDir * dt) / 5.5)
        if (t !== this.t && (t === 0 || t === 1)) { this.hold = 1.4; this.playDir = t === 1 ? -1 : 1 }
        this.t = t; this.on.explode?.(t)
        if (!this.userDir) this.auto = true
      }
      this.wake()
    } else {
      const d = s.explode - this.t
      this.t = Math.abs(d) < 0.0005 ? s.explode : this.t + d * (1 - Math.exp(-dt * 9))
    }
    if (s.rotate) { this.angle += dt * ((1450 / 60) * Math.PI * 2) / 60; this.wake() }
    if (now > this.awake) return
    this.render(dt)
  }

  render(dt) {
    const s = this.state, k = this.reduced ? 1 : 1 - Math.exp(-dt * 6), now = performance.now()
    this.fault += (s.fault - this.fault) * (1 - Math.exp(-dt * 3))
    this.cut += ((s.view === 'section' && s.tab !== 'monitor' ? 1 : 0) - this.cut) * (this.reduced ? 1 : 1 - Math.exp(-dt * 4))
    this.plane.constant = this.cut < 0.003 ? 1000 : 135 + (1 - 135) * this.cut
    const ang = shaftAngles(this.angle), view = s.tab === 'monitor' ? 'xray' : s.view
    for (const id in this.parts) {
      const p = this.parts[id], st = stroke(id, this.t), housing = HOUSING.includes(id)
      for (const m of p.meshes) {
        const u = m.userData
        m.position.z = u.off * st
        if (u.spin) m.rotation.z = u.rate ? ang[u.spin] * u.rate : ang[u.spin]
      }
      // look
      let a = 1, e = 0.75, line = C.ink, glow = C.black, tint = null, amount = 0
      if (view === 'xray') { if (housing) { a = 0.13; e = 0.42; line = C.line } else if (id === 'motor') { a = 0.3; e = 0.3; line = C.line } }
      if (view === 'wire') { a = 0.05; e = housing || id === 'motor' ? 0.4 : 0.75; line = housing || id === 'motor' ? C.line : p.base.main }
      const hot = s.selected ? s.selected === id : s.highlight ? s.highlight.ids.includes(id) : null
      if (hot === false) { a = Math.min(a, s.selected ? 0.07 : 0.12); e = 0.12; line = C.line }
      if (hot === true) {
        a = housing && s.highlight ? 0.3 : 1; e = 0.9; line = housing && s.highlight ? C.line : C.ink
        tint = s.highlight?.color === 'amber' ? C.amber : C.blue; amount = KIND[id] === 'fastener' ? 0.92 : s.selected ? 0.42 : 0.6
      }
      if (id === 'brgIn' && this.fault > 0.02) { tint = C.red; amount = this.fault * (0.8 + 0.2 * Math.sin(now / 160)); a = 1; if (this.fault > 0.1) { line = C.ink; e = 0.8 } }
      if (s.tab === 'monitor' && this.fault > 0.3 && id !== 'brgIn') { a = Math.min(a, 0.22); e = Math.min(e, 0.32); line = C.line }
      p.alpha += (a - p.alpha) * k; p.edgeAlpha += (e - p.edgeAlpha) * k
      p.tint = (p.tint ?? 0) + ((tint ? amount : 0) - (p.tint ?? 0)) * k
      if (tint) p.tintColor = tint
      const solid = p.alpha > 0.985
      for (const n in p.mats) {
        const m = p.mats[n]
        if (m.transparent === solid) { m.transparent = !solid; m.needsUpdate = true }
        m.opacity = solid ? 1 : p.alpha; m.depthWrite = p.alpha > 0.6
        m.color.copy(p.base[n]); if (p.tint > 0.003) m.color.lerp(p.tintColor, p.tint)
        m.emissive.copy(p.tint > 0.003 ? p.tintColor : C.black).multiplyScalar(p.tint * 0.45)
      }
      p.edge.color.lerp(line, k); p.edge.opacity = p.edgeAlpha
      const caps = this.cut > 0.003 && p.alpha > 0.6
      for (const m of p.meshes) { m.castShadow = p.alpha > 0.5; m.renderOrder = p.alpha < 0.6 ? (housing ? 3 : 2) : 0; if (p.cap) m.children.at(-1).visible = caps }
    }
    const arrows = s.rotate && s.notes && !s.selected && !s.highlight && this.t < 0.02 && s.tab !== 'monitor'
    this.arrows.forEach((q, i) => {
      // A pulse runs input, intermediate, output: the direction the torque flows.
      const pulse = 0.62 + 0.38 * Math.sin(now / 420 - i * 1.1), seen = arrows && (i === 2 || view !== 'solid')
      q.mat.opacity += ((seen ? pulse : 0) - q.mat.opacity) * k; q.g.visible = q.mat.opacity > 0.02
    })
    if (this.auto) {
      const g = this.goal(), c = this.camera.position, kt = this.reduced ? 1 : 1 - Math.exp(-dt * 3.6), v = c.clone().sub(this.controls.target)
      const len = v.length() + (g.dist - v.length()) * kt
      v.normalize().lerp(g.d, kt).normalize()
      this.controls.target.lerp(g.centre, kt); c.copy(this.controls.target).addScaledVector(v, len)
    } else if (this.zoomTo) {
      const v = this.camera.position.clone().sub(this.controls.target), len = v.length() + (this.zoomTo - v.length()) * k
      this.camera.position.copy(this.controls.target).add(v.setLength(len)); if (Math.abs(len - this.zoomTo) < 1) this.zoomTo = null
    }
    this.controls.update()
    this.camera.updateMatrixWorld()
    for (const g of this.ground) g.visible = this.camera.position.y > -100
    this.renderer.render(this.scene, this.camera)
    this.drawOverlay(k)
  }

  dispose() { this.renderer.setAnimationLoop(null); this.ro.disconnect(); this.io.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); this.el.replaceChildren() }
}
