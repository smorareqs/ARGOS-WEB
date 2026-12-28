import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/**
 * Átomo · palomita de "listo". Con `draw`, el círculo se llena y la palomita se
 * traza: es para el momento en que algo acaba de quedar hecho, no para lo que ya
 * estaba así al entrar.
 */
@Component({
  selector: 'app-done-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" aria-hidden="true" [class.is-drawn]="draw()">
      <circle cx="12" cy="12" r="11" fill="var(--color-success)" />
      <path d="M7 12.6 10.6 16 17 8.6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" />
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex-shrink: 0; }
    .is-drawn circle { transform-origin: 12px 12px; animation: fill 360ms var(--ease-enter) both 200ms; }
    .is-drawn path { stroke-dasharray: 1; animation: draw 320ms var(--ease-standard) both 460ms; }
    @keyframes fill { from { opacity: 0; transform: scale(0.4); } }
    @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) { .is-drawn circle, .is-drawn path { animation: none; } }
  `,
})
export class DoneMarkComponent {
  readonly size = input<number>(24);
  readonly draw = input(false, { transform: booleanAttribute });
}
