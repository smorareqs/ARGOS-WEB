// Después de `ng build`: completa las precargas de index.html.
//   node scripts/precarga.mjs [carpeta]
// Angular solo anuncia diez archivos iniciales; los demás se descubrían al leer
// main.js, una vuelta más al servidor. También se anuncia la letra principal,
// que antes se pedía recién al aplicar los estilos.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'dist/argos-web/browser';
const page = join(root, 'index.html');
let html = readFileSync(page, 'utf8');

const first = /src="(main-[\w-]+\.js)"/.exec(html)?.[1];
if (!first) throw new Error(`No encontré main.js en ${page}`);
const initial = new Set();
(function follow(file) {
  for (const [, dep] of readFileSync(join(root, file), 'utf8').matchAll(/(?:from|import)\s*"\.\/([\w-]+\.js)"/g)) {
    if (!initial.has(dep)) {
      initial.add(dep);
      follow(dep);
    }
  }
})(first);

const links = [...initial].filter((f) => !html.includes(`href="${f}"`)).map((f) => `<link rel="modulepreload" href="${f}">`);

const css = readFileSync(join(root, readdirSync(root).find((f) => /^styles-.*\.css$/.test(f))), 'utf8');
const font = css.match(/@font-face\s*\{[^}]*\}/g)?.find((f) => /Plus Jakarta/.test(f) && /font-style:\s*normal/.test(f) && /U\+0000-00FF/i.test(f));
// Google da a veces ".woff2" y a veces "/l/font?kit=…&skey=…".
const url = font && /url\(["']?(https:[^"')]+)["']?\)\s*format\(["']?woff2/.exec(font)?.[1].replaceAll('&', '&amp;');
if (url && !html.includes('as="font"')) links.unshift(`<link rel="preload" as="font" type="font/woff2" href="${url}" crossorigin>`);

html = html.replace('</head>', `${links.join('')}</head>`);
writeFileSync(page, html);
console.log(`Precargas añadidas: ${links.length} (${url ? 'con' : 'sin'} la letra principal)`);
