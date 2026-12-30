// Puts the rendered page into the built HTML, so crawlers and slow connections get the text without JavaScript.
import fs from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
globalThis.matchMedia = () => ({ matches: false })
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
for (const [file, src] of [['index', 'App'], ['workflows', 'Workflows']]) {
  const page = (await server.ssrLoadModule(`/src/${src}.jsx`)).default, path = `dist/${file}.html`
  const html = fs.readFileSync(path, 'utf8'), out = html.replace(/<div id="root">.*<\/div>/, () => `<div id="root">${renderToStaticMarkup(createElement(page))}</div>`)
  if (out === html) throw new Error(`${path}: root element not found`)
  fs.writeFileSync(path, out)
}
await server.close()
