import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';
import { IconComponent } from '../../atoms/icon/icon.component';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

/**
 * Molécula · opción que se elige tocando una ficha con su dibujo, como los
 * servicios de un anuncio en Airbnb. Sustituye a la casilla cuando la opción
 * representa algo: un permiso, un rol, un alcance. Por dentro sigue siendo una
 * casilla (o un botón de radio con `radio`), así que el teclado y los lectores
 * de pantalla funcionan igual.
 *
 * Lleva un interruptor, para que se note que se toca y que es de prender y
 * apagar. Apagada pierde además el color del dibujo, porque es algo que no se
 * tiene. Entre opciones (`radio`) la marca es redonda y todas conservan el
 * color. `row` la acuesta en una línea.
 */
@Component({
  selector: 'app-pick-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, InkToolComponent],
  template: `
    <label class="tile group" [class.is-on]="checked()" [class.is-off]="!checked() && !radio()" [class.is-row]="row()" [class.is-locked]="disabled()">
      <input class="sr-only" [type]="radio() ? 'radio' : 'checkbox'" [attr.name]="group()" [checked]="checked()" [disabled]="disabled()" (change)="pick($event)" />
      <app-ink-tool class="art" [name]="ink()" [size]="row() ? 30 : 36" />
      <span class="text">{{ label() }}@if (hint()) { <small>{{ hint() }}</small> }</span>
      @if (disabled()) {
        <app-icon class="mark" name="lock" [size]="16" />
      } @else if (radio()) {
        <i class="mark is-round" aria-hidden="true">@if (checked()) { <app-icon name="check" [size]="13" /> }</i>
      } @else {
        <i class="mark is-switch" aria-hidden="true"></i>
      }
    </label>
  `,
  styles: `
    :host { display: grid; min-width: 0; }
    .tile { position: relative; display: flex; min-width: 0; flex-direction: column; gap: 12px; padding: 14px; border-radius: var(--radius-card); background: var(--color-surface);
      box-shadow: inset 0 0 0 1px rgb(var(--primary-rgb) / 0.2); cursor: pointer; user-select: none; transition: box-shadow var(--dur-fast), background-color var(--dur-fast); }
    .tile:hover { box-shadow: inset 0 0 0 1px rgb(var(--primary-rgb) / 0.55); }
    .tile.is-on { background: rgb(var(--primary-rgb) / 0.05); box-shadow: inset 0 0 0 2px var(--color-primary); }
    .tile:has(input:focus-visible) { outline: 2px solid var(--color-secondary); outline-offset: 2px; }
    .tile.is-locked { cursor: not-allowed; background: rgb(var(--primary-rgb) / 0.03); }
    .art { transition: filter var(--dur-base), opacity var(--dur-base); }
    .is-off .art { filter: grayscale(1); opacity: 0.55; }
    .text { font-size: 14px; line-height: 1.4; color: var(--color-text-body); }
    .is-on .text { font-weight: 700; color: var(--color-primary); }
    small { display: block; margin-top: 2px; font-size: 12.5px; font-weight: 400; color: var(--color-text-body); }
    .mark { position: absolute; top: 12px; right: 12px; color: var(--color-text-secondary); }
    .is-round { display: grid; width: 20px; height: 20px; place-items: center; border-radius: 50%; box-shadow: inset 0 0 0 1.5px rgb(var(--primary-rgb) / 0.3); color: #fff; }
    .is-on .is-round { background: var(--color-primary); box-shadow: none; }
    .is-switch { width: 40px; height: 24px; border-radius: 12px; background: rgb(var(--primary-rgb) / 0.42); transition: background-color var(--dur-fast); }
    .is-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 0.25); transition: transform var(--dur-fast) var(--ease-standard); }
    .is-on .is-switch { background: var(--color-primary); }
    .is-on .is-switch::after { transform: translateX(16px); }
    .is-row { flex-direction: row; align-items: center; min-height: 58px; padding: 10px 42px 10px 12px; }
    .is-row .is-round { top: calc(50% - 10px); }
    @media (prefers-reduced-motion: reduce) { .is-switch::after { transition: none; } }
  `,
})
export class PickTileComponent {
  readonly label = input.required<string>();
  readonly ink = input.required<InkToolName>();
  readonly hint = input<string | null>(null);
  readonly checked = input(false);
  readonly disabled = input(false);
  /** Una sola opción del grupo; `group` es el nombre que comparten. */
  readonly radio = input(false, { transform: booleanAttribute });
  readonly group = input<string | null>(null);
  readonly row = input(false, { transform: booleanAttribute });

  readonly picked = output<boolean>();

  protected pick(e: Event): void {
    this.picked.emit((e.target as HTMLInputElement).checked);
  }
}
