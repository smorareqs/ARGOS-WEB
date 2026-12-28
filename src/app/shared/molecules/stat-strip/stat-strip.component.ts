import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Molécula · fila de cifras (`app-stat-tile`) en una sola superficie partida por
 * filetes, no una tarjeta por cifra. Las columnas las pone quien la usa, con
 * clases de grid en el propio elemento.
 */
@Component({
  selector: 'app-stat-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid gap-px overflow-hidden rounded-hero' },
  template: `<ng-content />`,
  styles: `
    :host { background: var(--color-divider); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
  `,
})
export class StatStripComponent {}
