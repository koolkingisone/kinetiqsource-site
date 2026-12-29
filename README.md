# KinetiqSource website

The one-page KinetiqSource site. Plain HTML, CSS and JavaScript, no build step. GitHub Pages publishes the `main` branch as it is.

- `index.html`: all the text
- `styles.css`: colours and layout
- `script.js`: calculator, seal demo, animations and form
- `assets/`: demo video, icon and fonts (Barlow, SIL Open Font License)

Prices and case studies on the page are examples, not quotes or client jobs.

To turn on the contact form, set `FORM_ENDPOINT` in `script.js`, remove `hidden` from the form in `index.html`, and add the email address and a short privacy notice.

## The 3D scenes

`scene.js` draws the gearbox, the globe and the load test with three.js (`assets/three.module.min.js`). No build step.
Example prices are in the `quotes` line of `script.js`. Credits and licences are in `THIRD-PARTY.txt`.
