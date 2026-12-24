import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AvatarStackComponent, StackPerson } from '../avatar-stack/avatar-stack.component';
import { IconComponent } from '../../atoms/icon/icon.component';
import { tr } from '../../../core/i18n/i18n';

/** Estado que muestra la ficha: punto de color + texto (nunca solo color). */
export interface UnitState {
  readonly label: string;
  /** Color del punto (token CSS). */
  readonly dot: string;
  /** warn y bad tiñen el texto; muted lo apaga. */
  readonly tone?: 'warn' | 'bad' | 'muted' | null;
}

/**
 * Molécula · ficha de unidad (2026-12-07). Una habitación, apartamento o casa
 * dentro de su edificio, como las grillas de habitaciones de Mews y
 * Cloudbeds: el número grande, el código debajo y el estado abajo a la
 * derecha, con el equipo asignado y el aviso de lo que falta.
 * Para sacar el número del nombre usa `unitLabel(nombre, edificio)`.
 */
@Component({
  selector: 'app-unit-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarStackComponent, IconComponent],
  template: `
    <button
      type="button"
      class="tile"
      [class.is-off]="off()"
      [class.is-current]="current()"
      [class.is-new]="fresh()"
      [attr.aria-label]="ariaLabel() || defaultLabel()"
      [attr.aria-current]="current() ? 'true' : null"
      (click)="pressed.emit()"
    >
      <span class="top">
        <span class="label" [class.is-long]="label().length > 9">{{ label() }}</span>
        @if (incidents()) {
          <span class="inc" [title]="incidents() === 1 ? tr('1 incidencia abierta') : tr('{0} incidencias abiertas', incidents())">
            <app-icon name="alert" [size]="11" />{{ incidents() }}
          </span>
        }
      </span>
      <span class="code" translate="no">{{ code() }}</span>
      @if (meta()) {
        <span class="meta">{{ meta() }}</span>
      }
      @if (people().length || state()) {
        <span class="foot">
          @if (people().length) {
            <app-avatar-stack [people]="people()" [size]="22" />
          } @else {
            <span></span>
          }
          @if (state(); as s) {
            <span class="state" [class]="s.tone ? 'is-' + s.tone : ''"><i [style.background]="s.dot"></i>{{ s.label }}</span>
          }
        </span>
      }
    </button>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .tile { display: flex; flex-direction: column; width: 100%; height: 100%; min-height: 116px; padding: 12px 12px 10px; text-align: left;
      border-radius: var(--radius-tile); border: 1px solid var(--color-border-card); background: var(--color-surface); box-shadow: var(--shadow-e1);
      transition: border-color var(--dur-fast), box-shadow var(--dur-base) var(--ease-standard), transform var(--spring-snappy-dur) var(--spring-snappy); }
    .tile:hover { border-color: var(--color-teal-muted); box-shadow: var(--shadow-e2); transform: translateY(-1px); }
    .tile:active { transform: scale(.98); }
    .tile:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .tile.is-current { border-color: var(--color-primary); box-shadow: inset 0 0 0 1px var(--color-primary), var(--shadow-e1); }
    .tile.is-off { background: var(--color-surface-soft); box-shadow: none; }
    .tile.is-off .label, .tile.is-off .code { color: var(--color-text-muted); }
    .tile.is-new { border-color: var(--color-secondary); animation: flash 2.4s var(--ease-standard); }
    @keyframes flash { 0%, 40% { box-shadow: 0 0 0 5px rgb(var(--secondary-rgb) / 0.22), var(--shadow-e2); } }
    .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
    .label { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-width: 0;
      font-family: var(--font-display); font-size: 21px; font-weight: 700; line-height: 1.15; letter-spacing: -0.4px;
      color: var(--color-primary); font-variant-numeric: tabular-nums; overflow-wrap: break-word; hyphens: auto; }
    .label.is-long { font-size: 15px; letter-spacing: -0.1px; line-height: 1.25; }
    .code { margin-top: 3px; font-family: var(--font-mono); font-size: 11px; font-weight: 700; letter-spacing: .02em; color: var(--color-teal-muted); }
    .meta { margin-top: 1px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 11.5px; color: var(--color-text-secondary); }
    .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 30px; margin-top: auto; padding-top: 10px; }
    .state { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      font-size: 11.5px; font-weight: 600; color: var(--color-text-body); }
    .state i { display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; vertical-align: 1px; }
    .state.is-warn { color: var(--color-warning); }
    .state.is-bad { color: var(--color-danger); }
    .state.is-muted { color: var(--color-text-muted); }
    .inc { display: inline-flex; flex-shrink: 0; align-items: center; gap: 3px; padding: 2px 6px; border-radius: var(--radius-xs);
      background: var(--color-danger); color: #fff; font-size: 10.5px; font-weight: 700; }
    @media (prefers-reduced-motion: reduce) { .tile { transition: none; } .tile:hover, .tile:active { transform: none; } .tile.is-new { animation: none; } }
  `,
})
export class UnitTileComponent {
  protected readonly tr = tr;
  readonly label = input.required<string>();
  readonly code = input.required<string>();
  readonly meta = input<string | null>(null);
  readonly state = input<UnitState | null>(null);
  readonly people = input<readonly StackPerson[]>([]);
  readonly incidents = input<number>(0);
  readonly off = input<boolean>(false);
  readonly current = input<boolean>(false);
  readonly fresh = input<boolean>(false);
  readonly ariaLabel = input<string | null>(null);
  readonly pressed = output<void>();

  protected defaultLabel(): string {
    const parts = [this.label(), this.code()];
    const s = this.state();
    if (s) parts.push(s.label);
    const n = this.incidents();
    if (n) parts.push(n === 1 ? tr('1 incidencia abierta') : tr('{0} incidencias abiertas', n));
    return parts.join(', ');
  }
}

const TRIM = /^[\s·,:–-]+|[\s·,:–-]+$/g;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Nombre corto de una unidad dentro de su edificio: "Torre Botánica 1102" en
 * Torre Botánica → "1102"; "Hostal Antigua · Hab. 3" → "Hab. 3"; "Cayalá 8C"
 * en Residencial Cayalá → "8C". Sin edificio, o si no queda nada, devuelve el
 * nombre completo.
 */
export function unitLabel(name: string, building: string | null | undefined): string {
  if (!building || name.trim().toLowerCase() === building.trim().toLowerCase()) return name;
  if (name.toLowerCase().startsWith(building.toLowerCase())) {
    const rest = name.slice(building.length).replace(TRIM, '');
    if (rest) return rest;
  }
  for (const word of building.split(/\s+/).filter((w) => w.length >= 4)) {
    const re = new RegExp(`(^|\\s)${escapeRe(word)}(?=\\s|$)`, 'i');
    if (re.test(name)) {
      const rest = name.replace(re, ' ').replace(/\s+/g, ' ').replace(TRIM, '');
      if (rest) return rest;
    }
  }
  return name;
}
