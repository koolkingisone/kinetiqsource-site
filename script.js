'use strict';
/* Paste your form service URL here (Formspree, Basin, your own endpoint...).
   Empty = the form shows the visitor a ready-made text to email instead. */
const FORM_ENDPOINT = '';

const $ = (s, r = document) => r.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- theme ---------- */
$('#theme').addEventListener('click', () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ }
});

/* ---------- hero: a planetary stage with true involute teeth (module 1) ---------- */
{
  const Zs = 18, Zp = 27, Zr = 72, A = (Zs + Zp) / 2, TAU = Math.PI * 2, PA = Math.PI / 9;
  const inv = a => Math.tan(a) - a;
  // Outline of a gear with z teeth; tooth 0 is centred on angle 0.
  function gear(z, add = 1, ded = 1.25, play = 0.06) {
    const r = z / 2, rb = r * Math.cos(PA), ro = r + add, ri = r - ded, pts = [];
    const half = q => Math.PI / (2 * z) - play / r + inv(PA) - inv(Math.acos(Math.min(1, rb / q)));
    const flank = Array.from({ length: 6 }, (_, i) => Math.max(rb, ri) + (ro - Math.max(rb, ri)) * i / 5);
    const at = (q, a) => pts.push((q * Math.cos(a)).toFixed(3) + ' ' + (q * Math.sin(a)).toFixed(3));
    for (let k = 0; k < z; k++) {
      const c = k * TAU / z;
      at(ri, c - half(flank[0]));
      flank.forEach(q => at(q, c - half(q)));
      [...flank].reverse().forEach(q => at(q, c + half(q)));
      at(ri, c + half(flank[0]));
    }
    return 'M' + pts.join('L') + 'Z';
  }
  const circle = r => `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;
  const deg = a => a * 180 / Math.PI;
  const planets = [0, 1, 2].map(k => k * TAU / 3 - Math.PI / 2);
  // Tooth phases that make the wheels mesh when the sun is at angle 0.
  const planetPhase = planets.map(t => t + Math.PI - (Math.PI - Zs * t) / Zp);
  const ringPhase = planets[0] - Zp * (planets[0] - planetPhase[0]) / Zr;

  const bolts = Array.from({ length: 12 }, (_, i) => {
    const a = i * TAU / 12 + .26; return `<circle cx="${43.6 * Math.cos(a)}" cy="${43.6 * Math.sin(a)}" r="1.35" fill="var(--edge)"/>`;
  }).join('');
  const arm = planets.map(t => `${A * Math.cos(t)} ${A * Math.sin(t)}`).join('L');
  $('#gear').innerHTML = `
    <circle r="50" fill="var(--m3)"/><circle r="48.6" fill="var(--edge)"/>
    <g id="g-ring"><path fill="var(--cut)" fill-rule="evenodd" transform="rotate(${deg(ringPhase)})" d="${circle(47.6)}${gear(Zr, 1.25, 1, -.06)}"/>${bolts}</g>
    <g id="g-carrier"><path d="M${arm}Z" fill="var(--m2)" stroke="var(--m2)" stroke-width="15" stroke-linejoin="round"/></g>
    <g id="g-planets">${planets.map(() => `<g><path d="${gear(Zp)}" fill="var(--m1)" stroke="var(--edge)" stroke-width=".25"/>
      <circle r="9.6" fill="none" stroke="var(--m2)" stroke-width="1.6"/><circle r="4.6" fill="var(--edge)"/><circle r="3.6" fill="var(--m3)"/><path d="M0-3.6V-1.6" stroke="var(--edge)" stroke-width=".7"/></g>`).join('')}</g>
    <g id="g-sun"><path d="${gear(Zs)}" fill="var(--sun)" stroke="var(--edge)" stroke-width=".25"/><circle r="4" fill="var(--edge)"/><path d="M-3.2-1.1h6.4v2.2h-6.4z" fill="var(--m1)"/></g>
    <g id="g-load"></g><g id="g-play"></g>`;

  const scenes = [
    ['Drive', 'The small sun gear in the middle is driven by the motor.', ['sun']],
    ['Reduce', 'Three planets roll around inside the fixed ring. The carrier behind them turns five times slower than the motor.', ['planets', 'carrier', 'ring']],
    ['Load', 'Torque crosses six tooth contacts at once. Sharing the load is why the gearbox can be this small.', ['sun', 'planets', 'ring']],
    ['Backlash', 'Hold the motor still and the output can still rock by the gap between teeth. The movement is exaggerated here.', ['planets', 'carrier']]
  ];
  let scene = 0, angle = 0, last = 0, clock = 0, playing = false;
  $('#scenes').innerHTML = scenes.map((s, i) => `<button type="button" data-i="${i}">${s[0]}</button>`).join('');

  function show(i) {
    scene = i; clock = 0;
    $('#caption').textContent = scenes[i][1];
    document.querySelectorAll('#scenes button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    for (const p of ['ring', 'carrier', 'planets', 'sun']) $('#g-' + p).classList.toggle('dim', !scenes[i][2].includes(p));
    draw();
  }
  function draw() {
    // Carrier turns Zs/(Zs+Zr) = 1/5 of the sun; planets counter-rotate on it.
    const rock = scene === 3 ? Math.sin(clock * 3) * .03 : 0;
    const car = angle / 5 + rock, spin = -(angle * 4 / 5) * Zs / Zp;
    $('#g-sun').setAttribute('transform', `rotate(${deg(angle)})`);
    $('#g-carrier').setAttribute('transform', `rotate(${deg(car)})`);
    [...$('#g-planets').children].forEach((g, k) => {
      const t = planets[k] + car;
      g.setAttribute('transform', `translate(${A * Math.cos(t)} ${A * Math.sin(t)}) rotate(${deg(planetPhase[k] + angle / 5 + spin)})`);
    });
    $('#g-load').innerHTML = scene !== 2 ? '' : planets.map(t => {
      const a = t + car, p = (r, b) => `${r * Math.cos(b)} ${r * Math.sin(b)}`;
      return `<path d="M${p(9, a)}L${p(36, a)}" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.4 1.6"/>` +
        [9, 36].map(r => `<circle cx="${r * Math.cos(a)}" cy="${r * Math.sin(a)}" r="2.5" fill="#fff" stroke="var(--cut)" stroke-width="1.3"/>`).join('');
    }).join('');
    const w = .03, R = 32, b = -Math.PI / 2 + angle / 5;
    $('#g-play').innerHTML = scene !== 3 ? '' :
      `<path d="M0 0L${R * Math.cos(b - w)} ${R * Math.sin(b - w)}A${R} ${R} 0 0 1 ${R * Math.cos(b + w)} ${R * Math.sin(b + w)}Z" fill="var(--cut)" opacity=".55"/>
       <path d="M0 0L${R * Math.cos(b + rock)} ${R * Math.sin(b + rock)}" stroke="#fff" stroke-width=".9"/>`;
  }
  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (!playing) return;
    clock += dt;
    if (scene !== 3) angle += dt * .9;
    if (clock > 6) show((scene + 1) % 4); else draw();
    requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    playing = on; $('#play').textContent = on ? 'Pause' : 'Play';
    if (on) { last = performance.now(); requestAnimationFrame(tick); }
  }
  $('#play').addEventListener('click', () => setPlaying(!playing));
  $('#scenes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
  show(0); setPlaying(false);
  // Runs only while its case study is open.
  const box = $('#gear').closest('details');
  box.addEventListener('toggle', () => setPlaying(box.open && !still));
}

/* ---------- delivered cost by origin ---------- */
{
  // Example inputs: [origin, unit price, freight per order, inspection per order, duty %]. Replace with real quotes.
  const quotes = [['China', 9, 600, 400, 6], ['Europe', 14.5, 80, 0, 0], ['US', 17, 450, 0, 0]], REJECTS = .02;
  const names = ['unit price', 'freight', 'inspection', 'duty'];
  $('#quotes').innerHTML = quotes.map((q, i) => `<tr><td>${q[0]}</td>${q.slice(1).map((v, k) =>
    `<td><input id="q-${i}-${k}" type="number" min="0" step="any" value="${v}" aria-label="${q[0]} ${names[k]}"></td>`).join('')}</tr>`).join('');
  const nice = n => n < 100 ? Math.round(n / 5) * 5 : n < 1000 ? Math.round(n / 50) * 50 : Math.round(n / 500) * 500;
  const eur = v => '€' + v.toFixed(2);
  function run() {
    const n = nice(10 * 1000 ** ($('#qty').value / 100));
    $('#qtyout').textContent = n.toLocaleString('en-GB') + ' parts';
    $('#qty').setAttribute('aria-valuetext', n + ' parts');
    const cost = quotes.map((q, i) => {
      const [p, f, c, d] = [0, 1, 2, 3].map(k => Math.max(0, +$(`#q-${i}-${k}`).value || 0));
      return ((p + f / n) * (1 + d / 100) + c / n) / (1 - REJECTS);
    });
    const low = Math.min(...cost), top = Math.max(...cost) || 1, k = cost.indexOf(low);
    const next = Math.min(...cost.filter((_, i) => i !== k));
    $('#winner').textContent = next - low < .005 ? 'It is a tie at this quantity.' : `${quotes[k][0] === 'US' ? 'The US' : quotes[k][0]} is cheapest at these prices, by ${eur(next - low)} a part.`;
    $('#landed').innerHTML = cost.map((c, i) => `<div class="cost"><span>${quotes[i][0]}</span><div class="b"><i class="${i === k ? 'k' : ''}" style="width:${c / top * 74}%"></i>${eur(c)}</div></div>`).join('');
  }
  $('#compare').addEventListener('input', run); run();
}

/* ---------- column names for tables on phones ---------- */
document.querySelectorAll('.stack').forEach(t => [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach((c, i) => {
  c.dataset.l = c.colSpan > 1 ? 'All three' : t.tHead.rows[0].cells[i].textContent;
})));

/* ---------- O-ring cutaway: worst-case small cord 2.54 mm in a 2.00 mm groove ---------- */
{
  const K = 26, CORD = 2.54, DEPTH = 2.0, slider = $('#gap');
  function seal() {
    const gap = +slider.value, room = DEPTH + gap, h = Math.min(CORD, room), squeeze = Math.max(0, 1 - room / CORD);
    const area = Math.PI * CORD ** 2 / 4, w = h + (area - Math.PI * h * h / 4) / h;
    const top = 95, floor = top + DEPTH * K, lid = top - gap * K, leak = room >= CORD, ringX = 160 - w * K / 2;
    $('#seal').innerHTML = `
      <path d="M0 ${top}H113V${floor}H207V${top}H320V170H0Z" fill="var(--cut)"/>
      <rect y="18" width="320" height="${lid - 18}" fill="var(--m1)"/>
      <rect y="${lid}" width="${leak ? 320 : 113}" height="${Math.max(.1, gap * K)}" fill="var(--water)"/>
      ${`<rect x="113" y="${lid}" width="${leak ? 94 : Math.max(0, ringX + h * K / 2 - 113)}" height="${floor - lid}" fill="var(--water)"/>`}
      <rect x="${ringX}" y="${floor - h * K}" width="${w * K}" height="${h * K}" rx="${h * K / 2}" fill="var(--edge)" stroke="var(--bg)" stroke-width="1.5"/>
      <text x="10" y="40" style="font-size:12px;fill:#15181a">Lid</text><text x="10" y="160" style="font-size:12px;fill:#fff">Housing, cut through the groove</text>
      <text x="160" y="${floor - h * K / 2 + 4}" text-anchor="middle" style="font-size:12px;fill:#fff">O-ring</text>
      <text x="6" y="12" style="font-size:12px">Water side</text><text x="314" y="12" text-anchor="end" style="font-size:12px">Electronics side</text>`;
    $('#gapout').textContent = gap.toFixed(2) + ' mm';
    slider.setAttribute('aria-valuetext', gap.toFixed(2) + ' millimetres');
    const pc = Math.round(squeeze * 100);
    $('#verdict').textContent = leak ? 'No contact. Water walks straight in.'
      : squeeze >= .15 ? `Squeezed ${pc}%. Sealed, with margin.`
      : `Squeezed only ${pc}%. Below the 15% limit: it may pass a test today and leak after the rubber ages.`;
  }
  slider.addEventListener('input', seal); seal();
}

/* ---------- case study charts (numbers from tools/case_study_numbers.py) ---------- */
{
  const bar = (v, max, text, key) => `<div class="b"><i class="${key ? 'k' : ''}" style="width:${v / max * 66}%"></i>${text}</div>`;
  $('#bars').innerHTML = [
    ['6061, solid 14 × 8 mm (original)', 36.3, 100], ['Carbon nylon, same shape', 16.1, 12],
    ['Carbon nylon, I-section 14 × 20 mm', 16.6, 104], ['7075, I-section 14 × 10 mm', 18.9, 139], ['6061, I-section 14 × 10 mm', 18.1, 134]
  ].map(([n, m, s]) => `<div class="row"><span>${n}</span><div>${bar(m, 140, m.toFixed(1) + ' g')}${bar(s, 140, s + '% stiffness', 1)}</div></div>`).join('');
  $('#lash').innerHTML = [['0.04 mm play per mesh', 7.6, 1.5, 9.2, '0.8'], ['0.10 mm play per mesh', 19.1, 3.8, 22.9, '2.0']]
    .map(([n, o, f, t, tip]) => `<div class="row"><span>${n}<br>${t} arcmin total, ${tip} mm at the arm tip</span><div>${bar(o, 22, o + ' output stage', 1)}${bar(f, 22, f + ' first stage')}</div></div>`).join('');
  $('#ranges').innerHTML = [['Supplier A, groove ±0.05 mm', 17.3, 27.8], ['Supplier B, groove ±0.15 mm', 7.5, 31.5]]
    .map(([n, a, b]) => `<div class="row"><span>${n}<br>${a}% to ${b}%</span><div class="track"><i class="${a < 15 ? 'k' : ''}" style="left:${a * 2.5}%;width:${(b - a) * 2.5}%"></i></div></div>`).join('')
    + '<div class="row"><span></span><div class="scale"><span style="left:18.75%">under 15%: at risk</span><span style="left:75%">30%</span></div></div>';
}

/* ---------- storyboard frames, 160 × 100 ---------- */
{
  const arrow = (x1, y1, x2, y2, c = 'var(--cut)', w = 2.5) => {
    const a = Math.atan2(y2 - y1, x2 - x1), p = d => `${x2 - 7 * Math.cos(a + d)} ${y2 - 7 * Math.sin(a + d)}`;
    return `<path d="M${x1} ${y1}L${x2 - 4 * Math.cos(a)} ${y2 - 4 * Math.sin(a)}" stroke="${c}" stroke-width="${w}"/><path d="M${x2} ${y2}L${p(.45)}L${p(-.45)}Z" fill="${c}"/>`;
  };
  const wall = '<path d="M0 14h20v72H0z" fill="var(--m3)"/><circle cx="12" cy="34" r="3" fill="var(--edge)"/><circle cx="12" cy="66" r="3" fill="var(--edge)"/>';
  const cam = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-3-6h6v8h-6z" fill="var(--m2)"/><rect x="-14" y="0" width="28" height="22" rx="3" fill="var(--edge)"/><circle cy="11" r="8" fill="var(--m1)"/><circle cy="11" r="5" fill="var(--edge)"/><circle cx="-1.6" cy="9.2" r="1.5" fill="#fff"/></g>`;
  const T = (x, y, s, a = 'middle', c = 'var(--ink)') => `<text x="${x}" y="${y}" text-anchor="${a}" style="fill:${c}">${s}</text>`;
  const cog = (x, y, r, n, fill) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i + .5) * Math.PI / (2 * n), q = i % 4 < 2 ? r : r * .84; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return `<path d="${d}Z" fill="${fill}"/>`; };
  const groove = (x, h, lift) => `<path d="M${x} 56h20v22h26v-22h20v34h-66z" fill="var(--cut)"/><path d="M${x} 28h66v${28 - lift}h-66z" fill="var(--m1)"/><rect x="${x + 33 - 300 / h}" y="${78 - h}" width="${600 / h}" height="${h}" rx="${h / 2}" fill="var(--edge)" stroke="var(--bg)"/>`;

  const F = {
    b1: () => wall + '<path d="M20 38h108v14H20z" fill="var(--m1)"/><path d="M20 38h108v3H20z" fill="var(--m2)" opacity=".5"/>' + cam(118, 54) + arrow(146, 26, 146, 66) + T(146, 20, '10 g'),
    b2: () => wall + '<path d="M20 34h118v30H20z" fill="var(--m1)"/><path d="M20 34H138L20 47zM20 64H138L20 51z" fill="var(--cut)"/>' + T(66, 27, 'pulled') + T(66, 78, 'pushed') + T(104, 52, 'idle', 'middle', '#15181a') + arrow(138, 22, 138, 44),
    b3: () => wall + '<path d="M20 42h110" stroke="var(--m1)" stroke-width="3" stroke-dasharray="5 4"/><path d="M20 35Q82 36 130 60L126 73Q80 50 20 49z" fill="var(--edge)" stroke="var(--m1)"/>' + cam(122, 70) + arrow(142, 42, 142, 62) + T(98, 30, '4.0 mm sag') ,
    b4: () => '<path d="M26 60l22-22h34l-22 22z" fill="var(--m1)"/><path d="M60 60l22-22v18L60 78z" fill="var(--m2)"/><path d="M26 60h34v18H26z" fill="var(--cut)"/>' +
      '<path d="M92 34l20-20h34l-20 20z" fill="var(--m1)"/><path d="M126 34l20-20v7l-20 20zM126 72l20-20v7l-20 20z" fill="var(--m2)"/><path d="M112 41h14l20-20v31l-20 20h-14z" fill="var(--m3)"/><path d="M92 34h34v7h-13v31h13v7H92v-7h13V41H92z" fill="var(--cut)"/>' + T(43, 92, 'solid') + T(109, 92, 'I-section'),
    h1: () => '<path d="M40 20l80 0 12-9H52z" fill="var(--m1)"/><path d="M40 20h80v9H40z" fill="var(--m2)"/><path d="M120 20l12-9v9l-12 9z" fill="var(--m3)"/><path d="M46 45h68l10-7H56z" fill="none" stroke="var(--edge)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M40 62h80l12-9H52z" fill="var(--m1)"/><path d="M50 60.500h64l7-5H57z" fill="var(--edge)"/><path d="M120 62l12-9v28l-12 9z" fill="var(--m3)"/><path d="M40 62h80v28H40z" fill="var(--cut)"/><path d="M48 62h64v20H48z" fill="var(--edge)"/><path d="M56 72h48v3H56z" fill="var(--water)"/><path d="M64 66h10v6H64zM84 68h12v4H84z" fill="var(--m1)"/>' + '<path d="M30 14v72" stroke="var(--ink)" stroke-dasharray="3 3"/>',
    h2: () => groove(8, 21, 0) + groove(86, 25, 4) + T(41, 18, 'A: 17% or more') + T(119, 18, 'B: down to 7.5%'),
    h3: () => '<path d="M34 34h92v52H34z" fill="var(--cut)"/><path d="M42 42h76v36H42z" fill="var(--bg)"/><path d="M34 26h92v8H34z" fill="var(--m1)"/>' + [48, 80, 112].map(x => `<path d="M${x} 4q5 8 0 12q-5-4 0-12z" fill="var(--water)"/>`).join('') + arrow(8, 38, 40, 38, 'var(--water)') + arrow(152, 38, 120, 38, 'var(--water)') + T(80, 58, '−14 kPa') + T(80, 70, 'inside'),
    h4: () => [[6, 106, 0], [86, 59, 1]].map(([x, t, p]) => `<path d="M${x} 24h68v60H${x}z" fill="var(--m1)"/><path d="M${x + 7} 31h54v46h-54z" fill="var(--bg)"/><path d="M${x + 14} 46h40v5h-40z" fill="${p ? 'var(--m2)' : 'var(--cut)'}"/><path d="M${x + 26} 38h16v8h-16z" fill="var(--edge)"/>` + (p ? `<path d="M${x + 24} 51h20v26h-20z" fill="var(--cut)"/>` + arrow(x + 34, 56, x + 34, 74, '#fff', 2) : '') + T(x + 34, 94, p ? 'thermal pad' : 'air gap') + T(x + 34, 17, t + ' °C')).join(''),
    g1: () => '<path d="M6 50h148" stroke="var(--ink)" stroke-dasharray="6 3 1 3"/>' + '<rect x="8" y="30" width="34" height="40" rx="3" fill="var(--m3)"/><path d="M14 30v40M20 30v40M26 30v40" stroke="var(--m2)" stroke-width="2"/><path d="M42 46h9v8h-9z" fill="var(--m1)"/>' +
      [60, 92].map(x => `<path d="M${x} 24h20v9h-20zM${x} 67h20v9h-20z" fill="var(--cut)"/><path d="M${x + 3} 33h14v12h-14zM${x + 3} 55h14v12h-14z" fill="var(--m1)"/><path d="M${x + 3} 45h14v10h-14z" fill="var(--m3)"/>`).join('') +
      '<path d="M124 36h9V28h9v44h-9v-8h-9z" fill="var(--m2)"/>' + T(25, 88, 'motor') + T(86, 88, 'two stages') + T(135, 88, 'flange'),
    g2: () => '<path d="M0 100V74h20L36 34q8-6 16 0L68 74h28l16-40q8-6 16 0l16 40h16v26z" fill="var(--cut)"/><path d="M0 0v18h48l0 0 12 0L75 58q7 5 14 0L104 18h56V0z" fill="var(--m1)"/><path d="M75 58L61 21l-6 14L69 72z" fill="var(--bg)" opacity=".9"/>' + arrow(26, 10, 54, 10, 'var(--edge)') + T(130, 14, 'driving gear', 'middle', '#15181a') + T(30, 94, 'driven gear', 'middle', '#fff') + arrow(30, 50, 60, 46, 'var(--ink)', 1.5) + T(20, 52, 'gap'),
    g3: () => '<path d="M34 72L142 24v24z" fill="var(--cut)" opacity=".35"/><g transform="rotate(-20 34 72)"><path d="M34 66h112v12H34z" fill="var(--m1)"/></g>' + cog(34, 72, 21, 12, 'var(--m3)') + '<circle cx="34" cy="72" r="6" fill="var(--edge)"/>' + '<path d="M148 22q6 14 0 28" fill="none" stroke="var(--cut)" stroke-width="2.500"/>' + T(118, 70, '2.0 mm wobble') + T(118, 81, 'or 0.8 mm'),
    g4: () => '<circle cx="58" cy="50" r="40" fill="var(--m2)"/><circle cx="54" cy="50" r="40" fill="var(--m1)"/><circle cx="54" cy="50" r="28" fill="none" stroke="var(--ink)" stroke-dasharray="4 3"/><circle cx="54" cy="50" r="14" fill="var(--m3)"/>' + [45, 135, 225, 315].map(a => { const r = a * Math.PI / 180; return `<circle cx="${54 + 28 * Math.cos(r)}" cy="${50 + 28 * Math.sin(r)}" r="5" fill="var(--cut)"/><circle cx="${54 + 28 * Math.cos(r)}" cy="${50 + 28 * Math.sin(r)}" r="2.6" fill="var(--edge)"/>`; }).join('') + T(128, 46, '4 × M6') + T(128, 58, 'on 50 mm')
  };
  document.querySelectorAll('[data-draw]').forEach(s => { s.innerHTML = F[s.dataset.draw](); });
}

/* ---------- contact form ---------- */
{
  const form = $('#form'), status = $('#status'), box = $('#copytext'), copy = $('#copy');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = [...form.elements].filter(el => { const no = el.willValidate && !el.checkValidity(); if (el.id && el.name) el.setAttribute('aria-invalid', no); return no; });
    if (bad.length) { status.textContent = 'Please fill in your name, a valid work email and the part description.'; bad[0].focus(); return; }
    const data = new FormData(form);
    if (data.get('_gotcha')) return;
    if (FORM_ENDPOINT) {
      status.textContent = 'Sending…';
      try {
        const r = await fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(r.status);
        form.reset(); status.textContent = 'Thank you. Your request has been sent.'; return;
      } catch { status.textContent = 'That did not go through. Copy your request below and email it to us instead.'; }
    } else status.textContent = 'Online sending is not set up yet. Copy your request below and email it to us.';
    box.value = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\nCompany: ${data.get('company')}\nQuantity: ${data.get('quantity')}\n\n${data.get('requirement')}`;
    box.hidden = copy.hidden = false;
  });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(box.value); copy.textContent = 'Copied'; } catch { box.focus(); box.select(); }
  });
}
