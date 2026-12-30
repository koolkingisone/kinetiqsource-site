'use strict';
/* Paste your form service URL here (Formspree, Basin, your own endpoint...).
   Empty = the form shows the visitor a ready-made text to email instead. */
const FORM_ENDPOINT = '';

const $ = (s, r = document) => r.querySelector(s);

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
    $('#winner').textContent = next - low < .005 ? 'The two cheapest cost the same.' : `${who} is cheapest at ${n.toLocaleString('en-GB')} parts, by ${eur(next - low)} each.`;
    $('#landed').innerHTML = parts.map((q, i) => `<div class="cost${i === k ? ' k' : ''}"><span>${quotes[i][0]}</span><div>${q.map(v => `<i style="width:${v / top * 100}%"></i>`).join('')}</div><b>${eur(cost[i])}</b></div>`).join('');
  }
  $('#qty').addEventListener('input', run); run();
}

/* ---------- cross-sections, drawn to scale: 1 mm = 12 units ---------- */
{
  const K = 12, line = (d, w = 1) => `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="${w}"/>`;
  const text = (x, y, s, a = 'middle', c = '') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
  const tick = (x, y) => line(`M${x - 4} ${y + 4}L${x + 4} ${y - 4}`, 1.3);
  const across = (x1, x2, y, from, s) => line(`M${x1} ${from}V${y + 6}M${x2} ${from}V${y + 6}M${x1 - 6} ${y}H${x2 + 6}`, .8) + tick(x1, y) + tick(x2, y) + text((x1 + x2) / 2, y - 6, s);
  const up = (y1, y2, x, from, s) => line(`M${from} ${y1}H${x + 6}M${from} ${y2}H${x + 6}M${x} ${y1 - 6}V${y2 + 6}`, .8) + tick(x, y1) + tick(x, y2) + text(x + 12, (y1 + y2) / 2 + 5, s, 'start');
  function section(cx, cy, h, tf, tw, id, color) {
    const b = 7 * K, H = h * K / 2, i = H - tf * K, w = tw * K / 2;
    const d = tw === 14 ? `M${cx - b} ${cy - H}h${2 * b}v${2 * H}h${-2 * b}z` : `M${cx - b} ${cy - H}H${cx + b}V${cy - i}H${cx + w}V${cy + i}H${cx + b}V${cy + H}H${cx - b}V${cy + i}H${cx - w}V${cy - i}H${cx - b}Z`;
    return `<path d="${d}" fill="url(#${id})" stroke="${color}" stroke-width="2"/>`;
  }
  const hatch = (id, c) => `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="${c}" stroke-width="1.4"/></pattern>`;
  const cx = 94, cy = 80;
  $('#draw1').innerHTML = `<defs>${hatch('h1', '#434c50')}</defs>` + section(cx, cy, 8, 4, 14, 'h1', '#15181a') + across(cx - 84, cx + 84, 180, cy + 52, '14') + up(cy - 48, cy + 48, cx + 108, cx + 88, '8');
  $('#draw2').innerHTML = `<defs>${hatch('h2', '#c62a13')}</defs>` + section(cx, cy, 10, 1.5, 2, 'h2', '#c62a13') + across(cx - 84, cx + 84, 180, cy + 64, '14') + up(cy - 60, cy + 60, cx + 142, cx + 88, '10')
    + up(cy - 60, cy - 42, cx + 104, cx + 88, '1.5') + line(`M${cx - 60} ${cy}H${cx - 12}M${cx + 12} ${cy}H${cx + 46}`, .8) + tick(cx - 12, cy) + tick(cx + 12, cy) + text(cx + 52, cy + 5, '2', 'start');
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
