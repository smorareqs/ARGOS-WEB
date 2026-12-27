// Arma el SVG interior de cada ícono dibujado. `variant`:
//   ink    → tinta de pincel + mancha de color desplazada (el que se usa)
//   marker → plumón de grosor fijo + relleno exacto con sombra dura
//   pencil → lápiz de doble pasada + rayado de color
import { blob, brush, centerline, exact, rng, samples } from './ink.mjs';
import { ICONS, TOOLS } from './shapes.mjs';

export const INK = '#003841';

const color = (icon, key) => (key === 'c2' ? icon.c2 ?? icon.c : icon.c);

export function renderIcon(name, variant = 'ink', uid = name) {
  const icon = ICONS[name] ?? TOOLS[name];
  if (!icon) throw new Error(`No existe el ícono ${name}`);
  const rand = rng(`${name}:${variant}`);
  const blobs = [];
  const top = [];
  const defs = [];

  icon.parts.forEach((part, i) => {
    const fills = part.fill === 'c' || part.fill === 'c2';
    const piece = [];
    if (variant === 'ink') {
      if (fills) blobs.push(`<path fill="${color(icon, part.fill)}" d="${blob(part, rand)}"/>`);
      if (part.fill === 'w') piece.push(`<path fill="#fff" d="${exact(part)}"/>`);
      if (part.ink !== false) piece.push(`<path fill="${INK}" d="${brush(samples(part, rand), rand, part.w ?? 2.3)}"/>`);
    } else if (variant === 'marker') {
      if (fills) blobs.push(`<path fill="${color(icon, part.fill)}" d="${exact(part)}"/>`);
      if (part.fill === 'w') piece.push(`<path fill="#fff" d="${exact(part)}"/>`);
      if (part.ink !== false) {
        piece.push(`<path fill="none" stroke="${INK}" stroke-width="${((part.w ?? 2.3) * 1.05).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" d="${centerline(samples(part, rand, 0.4))}"/>`);
      }
    } else {
      if (fills) {
        const id = `${uid}-h${i}`;
        defs.push(`<clipPath id="${id}"><path d="${exact(part)}"/></clipPath>`);
        const lines = [];
        for (let k = -40; k < 40; k += 2.6) lines.push(`M${k} 40L${k + 40} 0`);
        blobs.push(`<path clip-path="url(#${id})" stroke="${color(icon, part.fill)}" stroke-width="1.5" d="${lines.join('')}"/>`);
      }
      if (part.fill === 'w') piece.push(`<path fill="#fff" d="${exact(part)}"/>`);
      if (part.ink !== false) {
        for (let pass = 0; pass < 2; pass++) {
          piece.push(`<path fill="none" stroke="${INK}" stroke-width="${pass ? 0.8 : 1.15}" stroke-linecap="round" opacity="${pass ? 0.7 : 1}" d="${centerline(samples(part, rand, 1.3))}"/>`);
        }
      }
    }
    if (!piece.length) return;
    top.push(part.move ? `<g class="ink-${part.move}">${piece.join('')}</g>` : piece.join(''));
  });

  const shadow = variant === 'marker' ? `<g transform="translate(1.6 1.6)" opacity=".18">${blobs.join('').replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${INK}"`)}</g>` : '';
  return `${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${shadow}<g class="ink-color">${blobs.join('')}</g><g class="ink-line">${top.join('')}</g>`;
}

export const NAMES = Object.keys(ICONS);
export const TOOL_NAMES = Object.keys(TOOLS);
