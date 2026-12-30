// Cloudflare Worker behind https://forms.kinetiqsource.se. It turns the booking form into one
// email to the site mailbox. Nothing is stored. Bindings: EMAIL (send_email, that address only).
const TO = 'momin@kinetiqsource.se'
const FROM = { email: 'booking@forms.kinetiqsource.se', name: 'KinetiqSource website' }
const SITES = ['https://kinetiqsource.se', 'https://www.kinetiqsource.se']
const FIELDS = { name: 120, company: 160, email: 200, topic: 60, about: 3000, when: 300 }
const seen = new Map() // visitor address -> times, kept in memory only

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? ''
    const headers = { 'Access-Control-Allow-Origin': SITES.includes(origin) ? origin : SITES[0], 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin', 'Cache-Control': 'no-store' }
    const answer = (status, body) => Response.json(body, { status, headers })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return answer(405, { ok: false, error: 'method' })
    if (!SITES.includes(origin)) return answer(403, { ok: false, error: 'origin' })

    let data
    try {
      const raw = await request.text()
      if (raw.length > 8000) return answer(413, { ok: false, error: 'size' })
      data = JSON.parse(raw)
    } catch { return answer(400, { ok: false, error: 'json' }) }
    if (!data || typeof data !== 'object') return answer(400, { ok: false, error: 'json' })
    if (data.website) return answer(400, { ok: false, error: 'fields' }) // a field people never see

    const f = {}
    for (const [k, max] of Object.entries(FIELDS)) {
      const text = String(data[k] ?? '').trim()
      if (text.length > max) return answer(400, { ok: false, error: k })
      f[k] = k === 'about' ? text.replace(/[^\S\n]+/g, ' ') : text.replace(/\s+/g, ' ')
    }
    if (!f.name || !f.company || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(f.email)) return answer(400, { ok: false, error: 'fields' })

    const ip = request.headers.get('CF-Connecting-IP') ?? '', now = Date.now()
    const recent = (seen.get(ip) ?? []).filter((t) => now - t < 6e5)
    if (recent.length >= 5) return answer(429, { ok: false, error: 'rate' })
    if (seen.size > 5000) seen.clear()
    seen.set(ip, [...recent, now])

    try {
      await env.EMAIL.send({
        to: TO, from: FROM, replyTo: { email: f.email, name: f.name }, subject: `Audit request: ${f.company}`,
        text: `Name: ${f.name}\nCompany: ${f.company}\nEmail: ${f.email}\nInterested in: ${f.topic || '-'}\nTimes that suit: ${f.when || '-'}\n\nMachine or task:\n${f.about || '-'}\n\n--\nSent from the booking form on kinetiqsource.se. Reply to this email to answer ${f.name}.\n`,
      })
      return answer(200, { ok: true })
    } catch (e) {
      console.error('send failed', e.code ?? e.name)
      return answer(502, { ok: false, error: 'send' })
    }
  },
}
