// Genera src/app/shared/atoms/ink-icon (componente + CSS global) a partir de
// shapes.mjs y render.mjs. Uso: node emit.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NAMES, renderIcon } from './render.mjs';
import { ICONS } from './shapes.mjs';

const web = fileURLToPath(new URL('../../../../../', import.meta.url)).split('\\').join('/');

const cases = NAMES.map((n) => `        @case ('${n}') {\n          ${renderIcon(n, 'ink')}\n        }`).join('\n');
const colors = NAMES.map((n) => `  ${n}: '${ICONS[n].c}',`).join('\n');

const ts = `// Generado por .claude/skills/argos-redesign/scripts/ink-icons/emit.mjs: no editar a mano.
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type InkIconName =
${NAMES.map((n) => `  | '${n}'`).join('\n')};

/** Color de la mancha de cada dibujo (el menú lo usa para el trazo de marcador). */
export const INK_COLORS: Record<InkIconName, string> = {
${colors}
};

/**
 * Átomo · íconos dibujados a tinta (pedido del cliente tras la demo del
 * 2026-12-04): trazo de pluma de grosor variable con una mancha de color
 * corrida, como una impresión riso. Se usan en la navegación.
 *
 * Al pasar el cursor (sobre el ícono o una fila \`.group\`) la mancha vuelve a
 * su registro y la pieza de cada dibujo hace su gesto: los rayos giran, las
 * ruedas ruedan, la campana suena.
 */
@Component({
  selector: 'app-ink-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ink', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  template: \`
    <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">
      @switch (name()) {
${cases}
      }
    </svg>
  \`,
  // Estilos globales en ink-icon.css (importado desde styles.css).
})
export class InkIconComponent {
  readonly name = input.required<InkIconName>();
  readonly size = input<number>(32);
}
`;

const css = `/* Generado por scripts/ink-icons/emit.mjs (global: lo importa styles.css). */
.ink { display: inline-block; flex: none; line-height: 0; }
.ink svg { overflow: visible; }
.ink :is(.ink-color, .ink-line g) { transition: transform var(--spring-snappy-dur, 245ms) var(--spring-snappy, ease-out), fill var(--dur-fast, 150ms); }
.ink .ink-line g { transform-box: fill-box; transform-origin: center; }
:is(.ink:hover, .group:hover .ink, .group:focus-visible .ink) .ink-color { transform: translate(-0.9px, -0.8px); }
:is(.ink:hover, .group:hover .ink, .group:focus-visible .ink) .ink-spin { transform: rotate(45deg); }
.ink .ink-line .ink-spin { transform-box: view-box; transform-origin: 20px 20px; }
:is(.ink:hover, .group:hover .ink) .ink-glow path[fill='#fff'] { fill: #f2c46b; }
:is(.ink:hover, .group:hover .ink) .ink-tick { transform: scale(1.18); }
:is(.ink:hover, .group:hover .ink) .ink-tape { transform: translate(1px, .4px); }
:is(.ink:hover, .group:hover .ink) .ink-swing { transform: rotate(-14deg); }
:is(.ink:hover, .group:hover .ink) .ink-hop { transform: translateY(-1.6px); }
.ink .ink-line .ink-sway { transform-origin: 50% 100%; }
:is(.ink:hover, .group:hover .ink) .ink-sway { transform: rotate(-7deg); }
:is(.ink:hover, .group:hover .ink) .ink-roll { transform: rotate(200deg); }
:is(.ink:hover, .group:hover .ink) .ink-pop { transform: translate(.8px, -1.6px); }
:is(.ink:hover, .group:hover .ink) .ink-nod { transform: translateY(-1.2px); }
.ink .ink-line .ink-grow { transform-origin: 50% 100%; }
:is(.ink:hover, .group:hover .ink) .ink-grow { transform: scaleY(1.14); }
.ink .ink-line .ink-ring { transform-origin: 50% 0; }
:is(.ink:hover, .group:hover .ink) .ink-ring { animation: ink-ring 620ms ease-in-out; }
@keyframes ink-ring { 20% { transform: rotate(12deg); } 45% { transform: rotate(-10deg); } 70% { transform: rotate(5deg); } }
:is(.ink:hover, .group:hover .ink) .ink-write { transform: translate(-1.4px, 1.2px) rotate(-6deg); }
@media (prefers-reduced-motion: reduce) {
  .ink * { transition: none !important; animation: none !important; transform: none !important; }
}
`;

const dir = web + 'src/app/shared/atoms/ink-icon/';
mkdirSync(dir, { recursive: true });
writeFileSync(dir + 'ink-icon.component.ts', ts);
writeFileSync(dir + 'ink-icon.css', css);

const styles = web + 'src/styles.css';
const s = readFileSync(styles, 'utf8');
if (!s.includes('ink-icon/ink-icon.css')) {
  writeFileSync(styles, s.replace("@import './app/shared/atoms/dim-icon/dim-icon.css';", "@import './app/shared/atoms/dim-icon/dim-icon.css';\n@import './app/shared/atoms/ink-icon/ink-icon.css';"));
}
console.log('ok', NAMES.length);
