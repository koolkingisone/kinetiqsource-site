# KinetiqSource site source

`npm install`, then `npm run build` (it also writes the page text into the HTML, see `tools/prerender.mjs`). Copy everything in `dist/` to the root of the site and delete old files in `app/`.

- `index.html`, `src/App.jsx`: start page. `workflows.html`, `src/Workflows.jsx`: AI workflows page.
- `src/gearbox.js`, `src/pump.js`: one file per demo machine (parts, limits, story, telemetry). `src/viewer.js` draws either one.
- `src/engineering.js`, `src/model.js`: gearbox data and geometry. `src/pump.data.js` is written by `node tools/pump.mjs`.
- `src/Booking.jsx`: booking form. It posts to `worker/contact.js`, a Cloudflare Worker named `kinetiqsource-contact` at forms.kinetiqsource.se, which emails momin@kinetiqsource.se.
