# KinetiqSource website

GitHub Pages publishes the `main` branch as it is. `index.html`, `workflows.html` and `app/` are built files, so change them in `source/` and build again (see `source/README.md`).

- `index.html`: start page. `workflows.html`: AI workflows page. `app/`: their scripts, styles and fonts
- `source/`: the code both pages are built from, and the form handler (`source/worker/`)
- `privacy.html`, `404.html`, `robots.txt`, `sitemap.xml`
- `telemetry.html` with `styles.css`, `script.js` and `assets/`: earlier study of telemetry radios. It is not linked from the start page.

The gearbox, the pump, the checks and the sensor values on the start page are a demonstration, not a customer project. The earlier start page is in commit `4c0501a`. Credits and licences are in `THIRD-PARTY.txt`.

`agreements.html` lists the draft contracts in `agreements/`. The PDFs are made from the Word originals, which are not in this repository, with `source/tools/agreements.py`. They are drafts: do not remove the marking before a lawyer has reviewed them.
