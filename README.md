# KinetiqSource website

The one-page KinetiqSource site. Plain HTML, CSS and JavaScript, no build step. GitHub Pages publishes the `main` branch as it is.

- `index.html`: all the text
- `styles.css`: colours and layout
- `script.js`: cost chart, cross-section drawings and form
- `assets/`: demo video, icon and fonts (Barlow, SIL Open Font License)

Prices and case studies on the page are examples, not quotes or client jobs.

To turn on the contact form, set `FORM_ENDPOINT` in `script.js`, remove `hidden` from the form in `index.html`, and add the email address and a short privacy notice.

## The example study

`scene.js` draws the camera arm in 3D with three.js (`assets/three.module.min.js`) and calculates its mass and bending. No build step.
The example prices are in the `quotes` line of `script.js`. The table and text are in `index.html`. Credits and licences are in `THIRD-PARTY.txt`.

## Pages
- `index.html`: start page with the camera arm study
- `telemetry.html`: telemetry radio study. Prices and assumptions for its cost chart are in `script.js` (search for `#bands`); the table and text on the page repeat them, so change both.
- `privacy.html`, `404.html`, `robots.txt`, `sitemap.xml`
