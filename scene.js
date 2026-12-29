/* 3D story behind the first five screens: a cutaway gearbox, a globe, a load test.
   All models are drawn by this code. The dotted-sphere layout, the damped motion and the
   off-centre camera follow ideas from github.com/HasnainIrfan/3d-portfolio (MIT, see THIRD-PARTY.txt). */
import * as T from './assets/three.module.min.js';
import land from './assets/land.js';

const PI = Math.PI, TAU = PI * 2;
const stage = document.getElementById('stage'), story = document.getElementById('story'), tags = document.getElementById('tags');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const R = new T.WebGLRenderer({ canvas: document.getElementById('scene'), antialias: true, alpha: true });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const S = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60); cam.position.z = 13;

/* studio light: a room of soft boxes for the metal to reflect */
{
  const room = new T.Scene(); room.background = new T.Color(0x8a9296);
  const panel = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(0xffffff, 5, 8, 4, 0, 8, 2); panel(0xffffff, 3, 3, 8, -8, 1, 3); panel(0xffffff, 2.2, 2, 8, 8, 2, 4); panel(0x20262a, 1, 14, 6, 0, -7, 0); panel(0x15181a, 1, 3, 8, 3, 0, 9);
  const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(room, .03).texture; pm.dispose();
}
const sun = new T.DirectionalLight(0xffffff, 2.4); sun.position.set(-4, 7, 8); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 22 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
S.add(sun, new T.HemisphereLight(0xffffff, 0x7d888c, .5));

const metal = (color, roughness = .35, metalness = .85) => new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
const M = {
  shell: metal(0x59656b, .42, .7), steel: metal(0xc9d0d2, .24, .95), dark: metal(0x2c3336, .45, .6), gear: metal(0xaab3b6, .28, .95),
  copper: metal(0xc9753d, .32, .9), cut: new T.MeshStandardMaterial({ color: 0xe2351c, roughness: .6, side: T.DoubleSide }),
  ball: new T.MeshStandardMaterial({ color: 0xf0f3f3, roughness: .7 }), dot: new T.MeshStandardMaterial({ color: 0x3a4347, roughness: .7 }), crate: new T.MeshStandardMaterial({ color: 0xc08a4e, roughness: .7 })
};
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const group = p => { const g = new T.Group(); p.add(g); return g; };

/* ================= 1. gearbox. Built around Y, then tipped so that Y points at the viewer ================= */
const box = group(S), tip = group(box); tip.rotation.x = PI / 2;
const wedge = group(tip);                       // the quarter that lifts out
const L = { cap: group(tip), motor: group(tip), body: group(tip), gears: group(tip), front: group(tip) };
const W = { cap: group(wedge), motor: group(wedge), body: group(wedge), front: group(wedge) };

// Turn a profile [[radius, height]...] around Y: three quarters stay, one quarter goes on the wedge, cut faces are red.
function turned(name, profile, mat) {
  const pts = [...profile, profile[0]].map(p => new T.Vector2(...p)), face = new T.ShapeGeometry(new T.Shape(profile.map(p => new T.Vector2(...p))));
  // each edge gets its own points, so corners stay sharp
  const hard = []; for (let i = 0; i < pts.length - 1; i++) hard.push([pts[i], pts[i + 1]]);
  for (const [to, a, len, seg] of [[L[name], PI, PI * 1.5, 72], [W[name], PI / 2, PI / 2, 24]]) {
    for (const e of hard) add(to, new T.LatheGeometry(e, seg, a, len), mat);
    for (const end of [a, a + len]) add(to, face, M.cut).rotation.y = end - PI / 2;
  }
}
// housing with cooling ribs
{
  const p = [[1.3, -.95], [1.3, .62], [1.62, .62]]; p.push([1.62, .42]);
  for (let y = .34; y > -.8; y -= .19) p.push([1.46, y], [1.46, y - .09], [1.58, y - .09], [1.58, y - .19]);
  p.push([1.58, -.95]); turned('body', p, M.shell);
}
turned('cap', [[0, -1.2], [0, -1.08], [.3, -1.08], [.3, -.98], [1.58, -.98], [1.58, -1.12], [1.45, -1.2]], M.shell);
turned('front', [[.62, .66], [.62, 1.0], [1.35, 1.0], [1.62, .86], [1.62, .66]], M.shell);
turned('motor', [[.74, -.72], [.74, -.2], [1.28, -.2], [1.28, -.72]], M.steel);
const ring = (g, r, n, y, make) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; if (g.skip && a < PI / 2) continue; const o = make(a); o.position.set(r * Math.cos(a), y, -r * Math.sin(a)); o.rotation.y = a; } };
L.motor.skip = L.front.skip = true;
for (const y of [-.15, -.77]) { const coil = new T.CapsuleGeometry(.085, .3, 4, 10).rotateZ(PI / 2); ring(L.motor, 1.01, 16, y, () => add(L.motor, coil, M.copper)); }
const bolt = new T.CylinderGeometry(.075, .075, .08, 6); ring(L.front, 1.2, 12, 1.03, () => add(L.front, bolt, M.steel));
const rotor = group(L.motor); add(rotor, new T.CylinderGeometry(.68, .68, .56, 48), M.dark, 0, -.46);
for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = add(rotor, new T.BoxGeometry(.05, .5, .26), i % 2 ? M.steel : M.gear, .68 * Math.cos(a), -.46, -.68 * Math.sin(a)); o.rotation.y = a; }
add(rotor, new T.CylinderGeometry(.13, .13, 1.25, 24), M.steel, 0, -.2);

// gears: 12-tooth sun, three 18-tooth planets, 48-tooth ring
const MOD = .05, Zs = 12, Zp = 18, Zr = 48, HUB = .75;
const tooth = (z, k, pts, r = z * MOD / 2, d = 1) => { const c = k * TAU / z, w = TAU / z; for (const [f, h] of [[-.36, -1.15], [-.14, .95], [.14, .95], [.36, -1.15]]) { const q = r + d * h * MOD, a = c + f * w; pts.push(new T.Vector2(q * Math.cos(a), q * Math.sin(a))); } };
function gear(z, hole, h) {
  const pts = []; for (let k = 0; k < z; k++) tooth(z, k, pts);
  const s = new T.Shape(pts); s.holes.push(new T.Path().absarc(0, 0, hole, 0, TAU, true));
  return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1, curveSegments: 20 }).rotateX(-PI / 2);
}
const sunG = group(L.gears); add(sunG, gear(Zs, .12, .34), M.steel, 0, .12);
const carrier = group(L.gears), planets = [0, 1, 2].map(k => {
  const g = group(carrier); g.position.set(HUB * Math.cos(k * TAU / 3), 0, -HUB * Math.sin(k * TAU / 3));
  add(g, gear(Zp, .2, .34), M.gear, 0, .12); add(g, new T.CylinderGeometry(.13, .13, .5, 20), M.dark, 0, .3); return g;
});
{ const s = new T.Shape(); s.absarc(0, 0, .56, 0, TAU); const h = new T.Path(); h.absarc(0, 0, .2, 0, TAU, true); s.holes.push(h);
  add(carrier, new T.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, curveSegments: 40 }).rotateX(-PI / 2), M.steel, 0, .62);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3, o = add(carrier, new T.BoxGeometry(.62, .08, .3), M.steel, .6 * Math.cos(a), .58, -.6 * Math.sin(a)); o.rotation.y = a; }
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; add(carrier, new T.CylinderGeometry(.05, .05, .03, 16), M.dark, .4 * Math.cos(a), 1.135, -.4 * Math.sin(a)); } }
{ const pts = []; for (let k = 12; k < 48; k++) tooth(Zr, k, pts, undefined, -1);
  const s = new T.Shape(); s.absarc(0, 0, 1.3, PI / 2, TAU, false); for (const p of pts.reverse()) s.lineTo(p.x, p.y);
  add(L.gears, new T.ExtrudeGeometry(s, { depth: .34, bevelEnabled: false, curveSegments: 60 }).rotateX(-PI / 2), M.gear, 0, .12);
  for (const a of [PI / 2, TAU]) add(L.gears, new T.PlaneGeometry(.07, .34), M.cut, 1.268 * Math.cos(a + (a > 4 ? .001 : -.001)), .29, -1.268 * Math.sin(a) + (a > 4 ? -.002 : 0)).rotation.y = a; }

function turn(a) {                              // a = sun gear angle
  const c = a / 5; sunG.rotation.y = rotor.rotation.y = a; carrier.rotation.y = c;
  planets.forEach((g, k) => { const t = k * TAU / 3 + c; g.rotation.y = t + PI + (t - a) * Zs / Zp - PI / Zp - c; });
}
function openUp(lift, spread) {                 // lift: quarter slides out. spread: parts slide along the axis
  const k = { cap: -1.75, motor: -1.05, body: 0, gears: .95, front: 1.7 };
  for (const n in k) { L[n].position.y = k[n] * spread; if (W[n]) W[n].position.y = k[n] * spread; }
  wedge.position.set(lift * 1.05, lift * .5, -lift * 1.05); wedge.scale.setScalar(Math.max(.001, 1 - ease(lift, 1, 1.7))); wedge.visible = lift < 1.69;
}

/* ================= 2. globe, seen from above Sweden so that all three origins show ================= */
const globe = group(S), earth = group(globe), GR = 1.75;
const at = (lat, lon, r = GR) => { const a = lat * PI / 180, o = lon * PI / 180; return new T.Vector3(r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)); };
add(earth, new T.SphereGeometry(GR - .015, 64, 48), M.ball).castShadow = false;
{
  const dots = new T.InstancedMesh(new T.CylinderGeometry(.017, .021, .05, 6), M.dot, land.length / 2), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1);
  for (let i = 0; i < land.length; i += 2) { const p = at(land[i + 1] / 10, land[i] / 10); m.compose(p, q.setFromUnitVectors(up, p.clone().normalize()), one); dots.setMatrixAt(i / 2, m); }
  earth.add(dots);
}
const HOME = [59.3, 18], places = [['China', 31, 114], ['Europe', 46, 9], ['US', 40, -88]];
const pin = (lat, lon, r, m) => { const o = add(earth, new T.SphereGeometry(r, 20, 14), m); o.position.copy(at(lat, lon, GR + .04)); return o; };
const homePin = pin(...HOME, .085, M.dark);
const routes = places.map(([, lat, lon]) => {
  const a = at(lat, lon).normalize(), b = at(...HOME).normalize(), w = a.angleTo(b), pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(a.clone().multiplyScalar(Math.sin((1 - t) * w)).addScaledVector(b, Math.sin(t * w)).divideScalar(Math.sin(w)).multiplyScalar(GR + .04 + Math.sin(t * PI) * (.1 + w * .3))); }
  const c = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(c, 60, .02, 8), line = add(earth, g, M.cut);
  return { c, line, full: g.index.count, pin: pin(lat, lon, .085, M.cut), crate: add(earth, new T.BoxGeometry(.13, .13, .13), M.crate) };
});
const facing = new T.Quaternion().setFromUnitVectors(at(66, 6).normalize(), new T.Vector3(0, .12, 1).normalize());
{ // keep Greenwich upright: roll until the direction to the pole points up
  const n = at(90, 0).applyQuaternion(facing), z = new T.Vector3(0, .12, 1).normalize();
  facing.premultiply(new T.Quaternion().setFromAxisAngle(z, Math.atan2(n.x, n.y)));
}
earth.quaternion.copy(facing);

/* ================= 3. three arms under the same load ================= */
const test = group(S), LEN = 2.7;
add(test, new T.BoxGeometry(.32, 3.7, 1.1), M.dark, -1.75, 0, 0);
const sections = {
  thin: [[-.2, -.05], [.2, -.05], [.2, .05], [-.2, .05]], solid: [[-.2, -.17], [.2, -.17], [.2, .17], [-.2, .17]],
  beam: [[-.2, -.17], [.2, -.17], [.2, -.1], [.045, -.1], [.045, .1], [.2, .1], [.2, .17], [-.2, .17], [-.2, .1], [-.045, .1], [-.045, -.1], [-.2, -.1]]
};
const arms = [['thin', 1.3, .62, 'Too weak'], ['solid', -.05, .06, 'Strong but heavy'], ['beam', -1.3, .08, 'Strong and light']].map(([k, y, sag, say]) => {
  const s = new T.Shape(sections[k].map(p => new T.Vector2(...p)));
  const g = new T.ExtrudeGeometry(s, { depth: LEN, steps: 36, bevelEnabled: false }).rotateY(PI / 2); g.translate(-1.6, 0, 0);
  const col = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .38, side: T.DoubleSide });
  const mesh = add(test, g, m, 0, y), load = group(test);
  add(load, new T.CylinderGeometry(.012, .012, .3, 8), M.dark, 0, -.15); add(load, new T.CylinderGeometry(.17, .2, .26, 32), M.copper, 0, -.4); add(load, new T.TorusGeometry(.05, .014, 8, 20), M.dark, 0, -.25);
  return { y, sag, say, load, mesh, base: g.attributes.position.array.slice(), h: k === 'thin' ? .05 : .17 };
});
const grey = [.62, .68, .7], hot = [.9, .05, .012];
let lastLoad = -1;
function press(f) {
  if (Math.abs(f - lastLoad) < .0005) return; lastLoad = f;
  for (const a of arms) {
    const P = a.mesh.geometry.attributes.position, C = a.mesh.geometry.attributes.color;
    for (let i = 0; i < P.count; i++) {
      const x = a.base[i * 3], y = a.base[i * 3 + 1], u = clamp((x + 1.6) / LEN), dy = a.sag * f * u * u * (3 - u) / 2, s = a.sag * f * (3 * u - 1.5 * u * u) / LEN;
      P.setXYZ(i, x + y * s - dy * dy * .25, y - dy, a.base[i * 3 + 2]);
      const h = clamp((1 - u) * Math.abs(y) / a.h * a.sag * f * 1.9); C.setXYZ(i, mix(grey[0], hot[0], h), mix(grey[1], hot[1], h), mix(grey[2], hot[2], h));
    }
    P.needsUpdate = C.needsUpdate = true; a.mesh.geometry.computeVertexNormals();
    a.load.position.set(.95 - (a.sag * f) ** 2 * .2, a.y - a.sag * f * .92 - a.h, 0);
  }
}

/* ================= labels that follow the models ================= */
const label = (text, hot, where) => { const el = document.createElement('span'); el.textContent = text; if (hot) el.className = 'hot'; tags.append(el); return { el, where, v: new T.Vector3() }; };
const inEarth = (lat, lon) => v => earth.localToWorld(v.copy(at(lat, lon, GR + .1)));
const placeTags = places.map(([n, la, lo]) => label(n, true, inEarth(la, lo))), homeTag = label('You', false, inEarth(...HOME));
const armTags = arms.map((a, i) => label(a.say, i === 2, v => test.localToWorld(v.set(-.55, a.y - a.sag * .12 * Math.max(0, lastLoad) + a.h + .04, .2))));
const partTags = [['Motor', L.motor, -.46], ['Housing', L.body, -.2], ['Gears', L.gears, .3], ['Cover', L.front, .85]].map(([n, g, y]) => label(n, false, v => { g.localToWorld(v.set(0, y, 0)); v.y += 1.75 * box.scale.x; return v; }));
function put(t, o, above = 1) {
  t.el.style.opacity = o < .02 ? 0 : o; if (o < .02) return;
  t.where(t.v).project(cam); const w = t.el.offsetWidth, x = clamp((t.v.x + 1) / 2 * W0 - w / 2, 6, W0 - w - 6), y = (1 - t.v.y) / 2 * H0;
  t.el.style.transform = `translate(${x}px,${y + (above ? -44 : 14)}px)`;
}

/* ================= film: scroll position p = 0..4 drives everything ================= */
let W0 = 1, H0 = 1, narrow = false, p = 0, goal = 0, open = 0, angle = 0, last = 0, awake = false, mx = 0, my = 0, tx = 0, ty = 0, clock = 0;
const steps = [...story.querySelectorAll('.step')]; let mids = [];
function size() {
  W0 = stage.clientWidth; H0 = stage.clientHeight; narrow = W0 <= 760;
  R.setPixelRatio(Math.min(devicePixelRatio, narrow ? 2 : 1.75)); R.setSize(W0, H0, false); cam.aspect = W0 / H0;
  cam.setViewOffset(W0, H0, narrow ? 0 : -W0 * .22, narrow ? H0 * .2 : 0, W0, H0);
  mids = steps.map(s => s.offsetTop + s.offsetHeight / 2); mids[0] = 0; track();
}
function track() {
  const y = scrollY - story.offsetTop + H0 / 2; let i = 0; if (scrollY < 4) { goal = 0; return; }
  const first = H0 / 2; const m = [first, ...mids.slice(1)];
  while (i < m.length - 2 && y >= m[i + 1]) i++;
  goal = i + clamp((y - m[i]) / (m[i + 1] - m[i]));
}
// how present model k is around its own step; models hand over halfway between steps
const show = (k, a = .5) => ease(p, k - a - .14, k - a + .14) * (1 - ease(p, k + a - .14, k + a + .14));
function frame(now) {
  if (!awake) return;
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt;
  p = still ? Math.round(goal) : p + (goal - p) * (1 - Math.exp(-dt * 7));
  open = still ? 1 : Math.min(1, open + dt / 1.7); angle += still ? 0 : dt * 1.5;
  tx += (mx - tx) * Math.min(1, dt * 4); ty += (my - ty) * Math.min(1, dt * 4);
  const fit = narrow ? Math.min(W0 / H0 * 1.32, .7) : Math.min(1.2, W0 / H0 * .7), swing = still ? 0 : Math.sin(clock * .5) * .07;

  // gearbox: opens on arrival, comes back in step 3 and slides apart
  const g0 = 1 - ease(p, .36, .62), g3 = show(3), far = ease(p, 2.55, 3.05) * (1 - ease(p, 3.4, 3.62));
  box.visible = g0 + g3 > .004;
  if (box.visible) {
    turn(angle); openUp(p > 1.5 ? 2 : ease(open, .15, 1) * 1.7, far);
    box.scale.setScalar(Math.max(.001, fit * (p < 1.5 ? g0 : g3) * mix(1.12, .6, far)));
    box.rotation.set(mix(.36, .3, far) + ty * .12, mix(-.62, -1.12, far) + tx * .22 + swing, 0);
  }
  // globe: step 1 draws every route, step 4 keeps one
  const e1 = show(1), e4 = ease(p, 3.36, 3.62), e = Math.max(e1, e4); globe.visible = e > .004;
  if (globe.visible) {
    globe.scale.setScalar(Math.max(.001, fit * e * mix(1.12, 1.22, e4))); globe.rotation.set(ty * .1, tx * .2 + swing, 0);
    routes.forEach((r, i) => {
      const grow = p < 2.5 ? ease(p, .45 + i * .06, .78 + i * .06) : 1, on = p < 2.5 || i === 0;
      r.line.geometry.setDrawRange(0, Math.floor(r.full * grow / 48) * 48); r.line.visible = on; r.pin.visible = on;
      r.crate.visible = on && grow > .98; const t = still ? .5 : (clock * .22 + i * .33) % 1; r.c.getPointAt(t, r.crate.position); r.crate.lookAt(globe.position); r.crate.scale.setScalar((p > 2.5 ? 1.35 : 1) * ease(t, 0, .12) * (1 - ease(t, .88, 1)) + .001);
    });
    homePin.scale.setScalar(1 + (still ? 0 : Math.sin(clock * 3) * .12));
  }
  const a = show(2); test.visible = a > .004;
  if (test.visible) { test.scale.setScalar(Math.max(.001, fit * a)); test.rotation.set(.22 + ty * .08, -.42 + tx * .18, 0); press(ease(p, 1.62, 1.98)); }

  S.updateMatrixWorld();
  placeTags.forEach((t, i) => put(t, p < 2.5 ? ease(p, .72, .9) * e1 : 0, i !== 1)); put(homeTag, Math.max(ease(p, .72, .9) * e1, ease(p, 3.62, 3.8)));
  armTags.forEach(t => put(t, ease(p, 1.8, 1.95) * a)); partTags.forEach((t, i) => put(t, ease(p, 2.82, 2.98) * (1 - ease(p, 3.15, 3.35))));
  R.render(S, cam);
  if (still && p === Math.round(goal)) return void (awake = false);
  requestAnimationFrame(frame);
}
const wake = () => { if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(frame); } };
addEventListener('scroll', () => { track(); if (seen) wake(); }, { passive: true });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
let seen = false;
new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? wake() : awake = false; }).observe(stage);
new ResizeObserver(() => { size(); if (seen) wake(); }).observe(stage);
size(); p = goal; stage.classList.add('live');
