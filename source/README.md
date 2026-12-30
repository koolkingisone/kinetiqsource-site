# Source of the start page

React, Tailwind, Three.js, Recharts, Lucide. Run `npm install`, then `npm run build`. Copy `dist/index.html` over the `index.html` in the folder above.

- `src/engineering.js`: every engineering number, the checks and the telemetry simulation
- `src/model.js`: the gearbox geometry. `src/viewer.js`: rendering, camera, labels
- `src/Showcase.jsx` with `Inspect`, `Automate`, `Monitor`: the three tabs
- `src/App.jsx`: page sections. `src/Booking.jsx`: the request form, which writes an email and sends nothing
