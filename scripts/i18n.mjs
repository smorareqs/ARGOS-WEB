#!/usr/bin/env node
/**
 * Revisa el idioma del panel (docs/ARCHITECTURE.md, "Idiomas"):
 *
 *   npm run i18n              falla si a una frase le falta su traducción o cambió un hueco
 *   npm run i18n -- --todo    imprime lo que falta, por archivo, listo para traducir
 *
 * Revisa cada idioma por separado (DICTIONARIES).
 *
 * Las claves salen de `tr('…')` y de las dos palabras de `plural(n, '…', '…')`.
 * `API_TEXTS` son frases que manda el servidor y la web traduce con `tr(valor)`.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../src/app', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/y;

/** Literal que empieza en `at` (o null). */
function literal(src, at) {
  LITERAL.lastIndex = at;
  const m = LITERAL.exec(src);
  return m && { text: (m[1] ?? m[2]).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1'), end: LITERAL.lastIndex };
}

/** Frases de un archivo, en el orden en que aparecen. */
export function keysOf(src) {
  const out = [];
  for (const m of src.matchAll(/\btr\(\s*/g)) {
    const l = literal(src, m.index + m[0].length);
    if (l) out.push(l.text.trim());
  }
  for (const m of src.matchAll(/\bplural\(/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const words = [];
    while (i < src.length && depth) {
      const l = depth === 1 ? literal(src, i) : null;
      if (l) { words.push(l.text.trim()); i = l.end; continue; }
      if (src[i] === '(') depth++;
      if (src[i] === ')') depth--;
      i++;
    }
    out.push(...words.slice(-2));
  }
  return out.filter(Boolean);
}

export function collect() {
  const keys = new Map();
  for (const file of walk(ROOT)) {
    if (!/\.(ts|html)$/.test(file) || /spec\.ts$|\.mock\.ts$|core[\\/]i18n[\\/]|core[\\/]mocks[\\/](?!demo-seed)/.test(file)) continue;
    for (const k of keysOf(readFileSync(file, 'utf8'))) if (!keys.has(k)) keys.set(k, relative(ROOT, file).replaceAll('\\', '/'));
  }
  return keys;
}

const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join('');

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const DICTIONARIES = {
    en: (await import('../src/app/core/i18n/en.ts')).EN,
    fr: (await import('../src/app/core/i18n/fr.ts')).FR,
  };
  const { API_TEXTS } = await import('../src/app/core/i18n/api-texts.ts');
  const keys = collect();
  for (const t of API_TEXTS) if (!keys.has(t)) keys.set(t, 'core/i18n/api-texts.ts');
  for (const [lang, dict] of Object.entries(DICTIONARIES)) {
    const missing = [...keys].filter(([k]) => !(k in dict));
    const broken = [...keys].filter(([k]) => k in dict && holes(k) !== holes(dict[k]));
    const unused = Object.keys(dict).filter((k) => !keys.has(k));
    if (process.argv.includes('--todo')) {
      let last = '';
      if (missing.length) console.log(`## ${lang}`);
      for (const [k, f] of missing) { if (f !== last) console.log(`# ${(last = f)}`); console.log(k); }
    } else {
      for (const [k, f] of missing) console.log(`${lang} · falta: ${f}: ${k}`);
      for (const [k, f] of broken) console.log(`${lang} · huecos distintos: ${f}: ${k} → ${dict[k]}`);
      for (const k of unused) console.log(`${lang} · sin uso: ${k}`);
      console.log(`${lang} · ${keys.size} frases · faltan ${missing.length} · con huecos distintos ${broken.length} · sin uso ${unused.length}`);
      if (missing.length || broken.length || unused.length) process.exitCode = 1;
    }
  }
}
