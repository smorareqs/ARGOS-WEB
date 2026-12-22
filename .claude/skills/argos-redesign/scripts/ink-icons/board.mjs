// Tablero de comparación del menú con íconos dibujados.
//   node board.mjs <salida.html>
import { writeFileSync } from 'node:fs';
import { NAMES, renderIcon } from './render.mjs';
import { ICONS } from './shapes.mjs';

const out = process.argv[2] ?? 'tablero-tinta.html';

const NAV = [
  [null, [['Inicio', 'sun']]],
  ['Operación', [['Propiedades', 'house'], ['Itinerario', 'clipboard'], ['Inventario', 'box'], ['Mantenimiento', 'wrench'], ['Reservas', 'suitcase'], ['Áreas comunes', 'umbrella'], ['Chat', 'chat']]],
  ['Equipo', [['Colaboradores', 'people'], ['RRHH', 'badge'], ['Métricas', 'chart']]],
  ['Control', [['Alertas', 'bell'], ['Bitácora', 'notebook'], ['Configuración', 'gear']]],
];

const svg = (name, variant, size, uid) =>
  `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${renderIcon(name, variant, uid)}</svg>`;

let n = 0;
function list(variant, active = 'Itinerario') {
  return NAV.map(([label, items]) => `
    ${label ? `<div class="g">${label}</div>` : ''}
    ${items.map(([t, ic]) => `<a class="row ${t === active ? 'on' : ''}" style="--c:${ICONS[ic].c}">
      ${t === active ? `<svg class="swash" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="M4 22C30 9 90 6 150 8s44 6 46 13-20 14-70 14S8 36 4 22z" fill="var(--c)" opacity=".55"/></svg>` : ''}
      ${svg(ic, variant, 30, `${variant}${n++}`)}<span>${t}</span></a>`).join('')}`).join('');
}

function tiles(variant) {
  return NAV.map(([label, items]) => `
    ${label ? `<div class="g">${label}</div>` : ''}
    <div class="tiles">${items.map(([t, ic]) => `<a class="tile ${t === 'Itinerario' ? 'on' : ''}" style="--c:${ICONS[ic].c}">${svg(ic, variant, 36, `${variant}t${n++}`)}<span>${t}</span></a>`).join('')}</div>`).join('');
}

const OPTIONS = [
  ['A · Tinta y color (recomendada)', 'Pluma de grosor variable y mancha de color corrida, como impresión riso. La activa lleva un trazo de marcador.', list('ink')],
  ['B · Plumón', 'Trazo grueso parejo, relleno exacto y sombra dura. Más limpio, menos "a mano".', list('marker')],
  ['C · Lápiz', 'Doble pasada fina y rayado de color. Muy de boceto; a 24 px se ensucia.', list('pencil')],
  ['A en mosaicos', 'El mismo dibujo en la cuadrícula actual, para comparar.', tiles('ink')],
];

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  body { margin: 0; padding: 36px 40px 48px; background: #f4f1ea; font-family: 'Plus Jakarta Sans', sans-serif; color: #003841; }
  h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: -.02em; } .sub { margin: 0 0 28px; color: #5a5a52; font-size: 14px; }
  .opts { display: grid; grid-template-columns: repeat(4, 300px); gap: 28px; align-items: start; }
  .opt h2 { margin: 0 0 4px; font-size: 15px; } .opt p { margin: 0 0 12px; font-size: 12.5px; color: #5a5a52; min-height: 34px; }
  .panel { background: #fff; border-radius: 16px; padding: 12px; box-shadow: 0 0 0 1px rgba(0,56,65,.06), 0 18px 48px rgba(0,56,65,.18); }
  .g { padding: 12px 8px 6px; font-size: 10.5px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #7d7d72; }
  .row { position: relative; display: flex; align-items: center; gap: 12px; height: 42px; padding: 0 10px; border-radius: 10px; font-size: 14px; font-weight: 600; }
  .row svg:not(.swash) { position: relative; flex: none; } .row span { position: relative; }
  .row.on { font-weight: 700; } .swash { position: absolute; inset: 2px 0; width: 100%; height: 38px; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .tile { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px 9px; border-radius: 14px; background: color-mix(in srgb, var(--c) 30%, #fff); font-size: 11.5px; font-weight: 700; }
  .tile.on { box-shadow: inset 0 0 0 2px #003841; }
  .sizes { margin-top: 40px; display: flex; gap: 40px; flex-wrap: wrap; }
  .sizes section { background: #fff; border-radius: 14px; padding: 16px 20px; }
  .sizes h3 { margin: 0 0 10px; font-size: 12px; color: #7d7d72; font-weight: 700; }
  .strip { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; max-width: 1220px; }
</style></head><body>
<h1>Menú del panel · íconos dibujados</h1>
<p class="sub">Sin barra de íconos arriba: la navegación vive solo en el menú. Mismos dibujos en tres técnicas; "Itinerario" está activo.</p>
<div class="opts">${OPTIONS.map(([t, d, body]) => `<div class="opt"><h2>${t}</h2><p>${d}</p><div class="panel">${body}</div></div>`).join('')}</div>
<div class="sizes">
  ${[24, 32, 48, 72].map((s) => `<section><h3>A · ${s} px</h3><div class="strip">${NAMES.map((nm) => svg(nm, 'ink', s, `s${s}${nm}`)).join('')}</div></section>`).join('')}
</div>
</body></html>`;

writeFileSync(out, html);
console.log(`Tablero: ${out}`);
