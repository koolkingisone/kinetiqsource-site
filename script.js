'use strict';
/* Paste your form service URL here (Formspree, Basin, your own endpoint...).
   Empty = the form shows the visitor a ready-made text to email instead. */
const FORM_ENDPOINT = '';

const $ = (s, r = document) => r.querySelector(s);

/* ---------- theme ---------- */
$('#theme').addEventListener('click', () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ }
});

/* ---------- film button ---------- */
$('#playfilm').addEventListener('click', e => { e.preventDefault(); const v = $('#demo'); v.scrollIntoView({ block: 'center' }); v.play().catch(() => {}); });

/* ---------- delivered cost by origin ---------- */
{
  // Example inputs: [origin, unit price, freight per order, inspection per order, duty %]. Replace with real quotes.
  const quotes = [['China', 9, 600, 400, 6], ['Europe', 14.5, 80, 0, 0], ['US', 17, 450, 0, 0]], REJECTS = .02;
  const nice = n => n < 100 ? Math.round(n / 5) * 5 : n < 1000 ? Math.round(n / 50) * 50 : Math.round(n / 500) * 500;
  const eur = v => '€' + v.toFixed(2);
  function run() {
    const n = nice(10 * 1000 ** ($('#qty').value / 100));
    $('#qtyout').textContent = n.toLocaleString('en-GB') + ' parts';
    $('#qty').setAttribute('aria-valuetext', n + ' parts');
    const parts = quotes.map(([, p, f, c, d]) => [p, f / n, (p + f / n) * d / 100 + c / n].map(v => v / (1 - REJECTS)));
    const cost = parts.map(q => q[0] + q[1] + q[2]), low = Math.min(...cost), top = Math.max(...cost), k = cost.indexOf(low);
    const next = Math.min(...cost.filter((_, i) => i !== k)), who = quotes[k][0] === 'US' ? 'The US' : quotes[k][0];
    $('#winner').textContent = next - low < .005 ? 'A tie at this quantity.' : `${who} is cheapest here, by ${eur(next - low)} a part.`;
    $('#landed').innerHTML = parts.map((q, i) => `<div class="cost${i === k ? ' k' : ''}"><span>${quotes[i][0]}</span><div>${q.map(v => `<i style="width:${v / top * 100}%"></i>`).join('')}</div><b>${eur(cost[i])}</b></div>`).join('');
  }
  $('#qty').addEventListener('input', run); run();
}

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

/* ---------- storyboard frames, 160 × 100 ---------- */
{
  const arrow = (x1, y1, x2, y2, c = 'var(--cut)', w = 2.5) => {
    const a = Math.atan2(y2 - y1, x2 - x1), p = d => `${x2 - 7 * Math.cos(a + d)} ${y2 - 7 * Math.sin(a + d)}`;
    return `<path d="M${x1} ${y1}L${x2 - 4 * Math.cos(a)} ${y2 - 4 * Math.sin(a)}" stroke="${c}" stroke-width="${w}"/><path d="M${x2} ${y2}L${p(.45)}L${p(-.45)}Z" fill="${c}"/>`;
  };
  const T = (x, y, s, a = 'middle', c = 'var(--ink)') => `<text x="${x}" y="${y}" text-anchor="${a}" style="fill:${c}">${s}</text>`;
  const cog = (x, y, r, n, fill) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i + .5) * Math.PI / (2 * n), q = i % 4 < 2 ? r : r * .84; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return `<path d="${d}Z" fill="${fill}"/>`; };

  const F = {
    b4: () => '<path d="M26 60l22-22h34l-22 22z" fill="var(--m1)"/><path d="M60 60l22-22v18L60 78z" fill="var(--m2)"/><path d="M26 60h34v18H26z" fill="var(--cut)"/>' +
      '<path d="M92 34l20-20h34l-20 20z" fill="var(--m1)"/><path d="M126 34l20-20v7l-20 20zM126 72l20-20v7l-20 20z" fill="var(--m2)"/><path d="M112 41h14l20-20v31l-20 20h-14z" fill="var(--m3)"/><path d="M92 34h34v7h-13v31h13v7H92v-7h13V41H92z" fill="var(--cut)"/>' + T(43, 92, 'solid') + T(109, 92, 'I-section'),
    g3: () => '<path d="M34 72L142 24v24z" fill="var(--cut)" opacity=".35"/><g transform="rotate(-20 34 72)"><path d="M34 66h112v12H34z" fill="var(--m1)"/></g>' + cog(34, 72, 21, 12, 'var(--m3)') + '<circle cx="34" cy="72" r="6" fill="var(--edge)"/>' + '<path d="M148 22q6 14 0 28" fill="none" stroke="var(--cut)" stroke-width="2.500"/>' + T(118, 70, '2.0 mm wobble') + T(118, 81, 'or 0.8 mm'),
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
