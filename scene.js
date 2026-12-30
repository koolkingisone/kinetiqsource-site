/* The example study in 3D: one camera arm, seen as the page scrolls.
   Mass, bending and stress come from the same beam formulas as the table. Models are drawn by this code.
   Damped scroll motion and the off-centre camera follow ideas from github.com/HasnainIrfan/3d-portfolio (MIT, see THIRD-PARTY.txt). */
import * as T from './assets/three.module.min.js';

const PI = Math.PI, stage = document.getElementById('stage'), story = document.getElementById('story'), tags = document.getElementById('tags');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---- the part: mm, N, MPa ---- */
const LEN = 120, LOAD = .35 * 9.81 * 10, U = 1 / 25, SHOWN = 20;      // 1 unit = 25 mm, bending drawn 20 times larger
function beam(h, tf, tw, E = 68900, G = 26000, rho = 2.7) {
  const b = 14, hi = h - 2 * tf, solid = hi <= .01, I = (b * h ** 3 - (b - tw) * hi ** 3) / 12, area = b * h - (b - tw) * hi;
  return { bend: LOAD * LEN ** 3 / (3 * E * I) + LOAD * LEN / (G * (solid ? area * 5 / 6 : tw * mix(h, hi, clamp((14 - tw) / 2)))), mass: area * LEN * rho / 1000 };
}

/* ---- renderer and light ---- */
const R = new T.WebGLRenderer({ canvas: document.getElementById('scene'), antialias: true, alpha: true });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const S = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 60); cam.position.z = 15.2;
{
  const room = new T.Scene(); room.background = new T.Color(0x9ca4a7);
  const panel = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(0xffffff, 4.5, 9, 4, 0, 8, 1); panel(0xffffff, 2.6, 3, 8, -8, 2, 3); panel(0xffffff, 1.8, 1.6, 8, 8, 2, 3); panel(0x15181a, 1, 14, 6, 0, -7, 0); panel(0x15181a, 1, 2.5, 8, 3, 0, 9);
  const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(room, .04).texture; pm.dispose();
}
const sun = new T.DirectionalLight(0xffffff, 2.2); sun.position.set(-3, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
S.add(sun, new T.HemisphereLight(0xffffff, 0x8d979b, .5));
const mat = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness });
const M = { black: mat(0x2b3033, .5, .25), body: mat(0x545d61, .42, .35), rim: mat(0xb9c0c2, .28, .95), screw: mat(0x7c8589, .32, .95), carbon: mat(0x24282a, .34, .3), glass: new T.MeshPhysicalMaterial({ color: 0x0b1c2b, roughness: .06, metalness: .1, clearcoat: 1 }), coat: new T.MeshPhysicalMaterial({ color: 0x31507a, roughness: .08, metalness: .6, clearcoat: 1 }), red: new T.MeshBasicMaterial({ color: 0xc62a13 }), ink: new T.MeshBasicMaterial({ color: 0x15181a }) };
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const group = p => { const g = new T.Group(); p.add(g); return g; };
function block(w, h, d, r = .08, bevel = .03) {          // box with rounded edges
  const s = new T.Shape(), a = w / 2 - bevel, b = h / 2 - bevel;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5);
  return new T.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -d / 2 + bevel);
}
const cyl = (r, h, n = 40, r2 = r) => new T.CylinderGeometry(r2, r, h, n);
const screw = (p, x, y, z, turn = 0, r = .085) => { const g = group(p); g.position.set(x, y, z); g.rotation.z = turn; add(g, cyl(r, .08, 28), M.screw, 0, .04); add(g, cyl(r * .5, .012, 6), M.black, 0, .081); };

/* ---- the arm itself: 12-point section swept along its length, coloured by bending stress ---- */
const NS = 60, grey = [.60, .64, .66], hot = [.62, .03, .01];
function makeArm(p) {
  const n = NS * 12 * 6 + 36, g = new T.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
  const o = add(p, g, new T.MeshStandardMaterial({ vertexColors: true, metalness: .75, roughness: .36, side: T.DoubleSide })); o.frustumCulled = false;
  o.shape = (h, tf, tw, bend, heat) => {
    const H = h / 2, i = Math.max(.001, H - tf), w = tw / 2, b = 7, sec = [[-b, -H], [b, -H], [b, -i], [w, -i], [w, i], [b, i], [b, H], [-b, H], [-b, i], [-w, i], [-w, -i], [-b, -i]];
    const sag = u => bend * SHOWN * u * u * (3 - u) / 2, slope = u => bend * SHOWN * (3 * u - 1.5 * u * u) / LEN; let k = 0;
    const put = (u, [z, y], nz, ny, nx = 0) => {
      const s = slope(u), q = heat * clamp((1 - u) * Math.abs(y) / 4);
      P[k * 3] = (u * LEN + y * s) * U; P[k * 3 + 1] = (y - sag(u)) * U; P[k * 3 + 2] = z * U; N[k * 3] = nx + ny * s; N[k * 3 + 1] = ny; N[k * 3 + 2] = nz;
      for (let c = 0; c < 3; c++) C[k * 3 + c] = mix(grey[c], hot[c], q); k++;
    };
    for (let e = 0; e < 12; e++) {
      const a = sec[e], c = sec[(e + 1) % 12], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nz = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l;
      for (let j = 0; j < NS; j++) { const u = j / NS, v = (j + 1) / NS; for (const [t, q] of [[u, a], [v, a], [v, c], [u, a], [v, c], [u, c]]) put(t, q, nz, ny); }
    }
    for (const u of [0, 1]) for (const [z, y0, y1] of [[b, -H, -i], [w, -i, i], [b, i, H]]) for (const q of [[-z, y0], [z, y0], [z, y1], [-z, y0], [z, y1], [-z, y1]]) put(u, q, 0, 0, u * 2 - 1);
    for (const n of ['position', 'normal', 'color']) g.attributes[n].needsUpdate = true;
    o.tip = -sag(1) * U; o.tilt = -slope(1);
  };
  return o;
}

/* ---- assembly: drone frame tube, clamp, arm, camera ---- */
function makeCamera(p) {
  const c = group(p); add(c, cyl(.3, .16), M.black, 0, -.24); add(c, cyl(.31, .03), M.rim, 0, -.17); add(c, cyl(.25, .16), M.body, 0, -.4);
  const b = group(c); b.position.y = -1.13; b.rotation.y = .5;
  add(b, block(.16, .95, .5, .07), M.body, -.86, .1); add(b, block(1.8, .15, .5, .06), M.body, 0, .62); add(b, cyl(.2, .12).rotateZ(PI / 2), M.black, -.73, 0);
  add(b, block(1.36, 1.0, .95, .16, .05), M.black); add(b, block(1.37, .1, .96, .04, .02), M.body, 0, .27);
  const z = (r, h, m, d, r2) => add(b, cyl(r, h, 56, r2).rotateX(PI / 2), m, .12, -.06, d);
  z(.4, .3, M.body, .58); z(.42, .05, M.rim, .72); z(.36, .06, M.black, .75); z(.3, .02, M.coat, .785); z(.2, .025, M.glass, .79);
  add(b, cyl(.085, .05).rotateX(PI / 2), M.glass, -.48, .1, .48); add(b, cyl(.035, .03).rotateX(PI / 2), M.red, .52, .36, .47);
  return c;
}
function makeRig(p, full) {
  const g = group(p), arm = makeArm(g);
  if (full) { add(g, cyl(.42, 4.6, 56).rotateX(PI / 2), M.carbon, -.52, .02, -1.3); for (const z of [-1, 1]) add(g, cyl(.445, .1, 56).rotateX(PI / 2), M.rim, -.52, .02, z * .62); }
  add(g, block(full ? 1.15 : .5, full ? 1.15 : .95, 1.05, .12, .04), M.black, full ? -.5 : -.23, .02);
  for (const z of [-.33, .33]) if (full) for (const x of [-.8, -.2]) screw(g, x, .59, z);
  if (full) for (const x of [4.27, 4.57]) screw(g, x, .155, 0, 0, .065);
  return { g, arm, cam: makeCamera(g) };
}
const seat = r => { r.cam.position.set(4.42, r.arm.tip * .93, 0); r.cam.rotation.z = r.arm.tilt * .8; };
const hero = makeRig(S, true), trio = group(S), close = group(S);
const rigs = [1.62, 0, -1.62].map(y => { const r = makeRig(trio, false); r.g.position.y = y; r.cam.scale.setScalar(.56); return r; });
const cut = makeArm(close);

/* ---- dimension line and load arrow for the requirement ---- */
const dim = group(hero.g), bar = (len, r = .011) => cyl(r, len, 8);
add(dim, bar(4.8).rotateZ(PI / 2), M.ink, 2.4, 1.0); for (const x of [0, 4.8]) { add(dim, bar(.75), M.ink, x, .72); add(dim, new T.ConeGeometry(.05, .17, 16).rotateZ(x ? -PI / 2 : PI / 2), M.ink, x + (x ? -.085 : .085), 1.0); }
const force = group(hero.g); add(force, bar(.8, .035), M.red, 4.42, -2.55); add(force, new T.ConeGeometry(.13, .32, 24).rotateX(PI), M.red, 4.42, -3.05);
for (const g of [dim, force]) g.traverse(o => o.castShadow = o.receiveShadow = false);

/* ---- labels ---- */
const label = (parts, where, side = 0) => { const el = document.createElement('span'); for (const [t, c] of parts) { const b = document.createElement(c === 'soft' ? 'b' : 'i'); b.style.fontStyle = 'normal'; b.textContent = t; if (c === 'red') b.className = 'red'; el.append(b); } tags.append(el); return { el, where, side, v: new T.Vector3() }; };
const inside = (g, x, y, z = 0) => v => g.localToWorld(v.set(x, y, z));
const tLen = label([['120 mm']], inside(hero.g, 2.4, 1.0)), tLoad = label([['34 N ', 'red'], ['(0.35 kg at 10 g)', 'soft']], inside(hero.g, 4.42, -3.25), 1);
const tRigs = [['China ', '6061-T6', 68900, 2.7], ['Europe ', '6082-T6', 70000, 2.71], ['US ', '6061-T6', 68900, 2.7]].map(([n, a, E, rho], i) => {
  const b = beam(8, 4, 14, E, 26000, rho); rigs[i].bend = b.bend;
  return label([[n], [a + '  ', 'soft'], [b.bend.toFixed(2) + ' mm', 'red']], inside(rigs[i].g, 1.95, .22));
});
const tCut = label([['', ''], ['', 'soft']], inside(close, 4.8, -.32, 0), 1);
function put(t, o) {
  t.el.style.opacity = o < .02 ? 0 : o; if (o < .02) return;
  t.where(t.v).project(cam); const w = t.el.offsetWidth, x = clamp((t.v.x + 1) / 2 * W0 - w / 2, 10, W0 - w - 10);
  t.el.style.transform = `translate(${x.toFixed(1)}px,${((1 - t.v.y) / 2 * H0 + (t.side ? 8 : -30)).toFixed(1)}px)`;
}

/* ---- scroll position p = 0..3 drives everything ---- */
let W0 = 1, H0 = 1, narrow = false, p = 0, goal = 0, last = 0, awake = false, seen = false, mx = 0, my = 0, tx = 0, ty = 0, mids = [];
const steps = [...story.querySelectorAll('.step')];
function size() {
  W0 = stage.clientWidth; H0 = stage.clientHeight; narrow = W0 <= 820;
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W0, H0, false); cam.aspect = W0 / H0;
  cam.setViewOffset(W0, H0, narrow ? 0 : -W0 * .22, narrow ? H0 * .2 : 0, W0, H0);
  mids = steps.map(s => s.offsetTop + s.offsetHeight / 2); mids[0] = H0 / 2; track();
}
function track() {
  const y = scrollY - story.offsetTop + H0 / 2 + 60; let i = 0; if (scrollY < 4) { goal = 0; return; }
  while (i < mids.length - 2 && y >= mids[i + 1]) i++;
  goal = i + clamp((y - mids[i]) / (mids[i + 1] - mids[i]));
}
function frame(now) {
  if (!awake) return;
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  p = still ? Math.round(goal) : Math.abs(goal - p) < .0004 ? goal : p + (goal - p) * (1 - Math.exp(-dt * 8));
  tx += (mx - tx) * Math.min(1, dt * 4); ty += (my - ty) * Math.min(1, dt * 4);
  const fit = narrow ? Math.min(W0 / H0 * 1.12, .62) : Math.min(1, W0 / H0 * .56);

  const a = 1 - ease(p, 1.36, 1.6), q = ease(p, .35, .9); hero.g.visible = a > .004;           // steps 0 and 1: the product, then its loads
  if (hero.g.visible) {
    const s = fit * a * mix(.86, .8, q); hero.g.scale.setScalar(Math.max(.001, s)); hero.g.rotation.set(mix(.34, .12, q) + ty * .06, mix(-.62, -.3, q) + tx * .12, 0);
    hero.g.position.set(mix(-1.75, -2.35, q) * s, mix(.62, .85, q) * s, 0);
    hero.arm.shape(8, 4, 14, 0, 0); seat(hero); dim.visible = force.visible = p > .7;
  }
  const b = ease(p, 1.42, 1.66) * (1 - ease(p, 2.34, 2.56)); trio.visible = b > .004;            // step 2: three origins, same load
  if (trio.visible) {
    trio.scale.setScalar(fit * b * .84); trio.position.set(-1.95 * fit * b, .35 * fit, 0); trio.rotation.set(.16 + ty * .05, -.34 + tx * .1, 0);
    const f = ease(p, 1.66, 1.95); for (const r of rigs) { r.arm.shape(8, 4, 14, r.bend * f, 0); seat(r); }
  }
  const c = ease(p, 2.4, 2.62), m = ease(p, 2.72, 2.96); close.visible = c > .004;               // step 3: cut section, solid bar becomes I-section
  if (close.visible) {
    const h = mix(8, 10, m), tf = mix(4, 1.5, m), tw = mix(14, 2, m), s = fit * c * (narrow ? 1.75 : 2.1), r = beam(h, tf, tw, 70000, 26000, 2.71);
    close.scale.setScalar(s); close.rotation.set(.3 + ty * .05, -.98 + tx * .08, 0); cut.shape(h, tf, tw, 0, ease(p, 2.5, 2.7) * .95);
    close.position.set(0, 0, 0); close.updateMatrixWorld(); const v = close.localToWorld(new T.Vector3(3.9, 0, 0)); close.position.set(-v.x, -v.y + .2, -v.z);
    tCut.el.children[0].textContent = r.mass.toFixed(1) + ' g '; tCut.el.children[1].textContent = 'bends ' + r.bend.toFixed(2) + ' mm';
  }
  S.updateMatrixWorld();
  const d = ease(p, .75, .92) * (1 - ease(p, 1.2, 1.34)); put(tLen, d); put(tLoad, d);
  tRigs.forEach(t => put(t, ease(p, 1.78, 1.94) * (1 - ease(p, 2.2, 2.34)))); put(tCut, ease(p, 2.62, 2.74));
  R.render(S, cam);
  if (still || (p === goal && Math.abs(mx - tx) + Math.abs(my - ty) < .004)) return void (awake = false);   // nothing moves: stop drawing
  requestAnimationFrame(frame);
}
const wake = () => { if (!awake && seen) { awake = true; last = performance.now(); requestAnimationFrame(frame); } };
addEventListener('scroll', () => { track(); wake(); }, { passive: true });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !still) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; wake(); } }, { passive: true });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? wake() : awake = false; }).observe(stage);
new ResizeObserver(() => { size(); wake(); }).observe(stage);
size(); p = goal; stage.classList.add('live');
