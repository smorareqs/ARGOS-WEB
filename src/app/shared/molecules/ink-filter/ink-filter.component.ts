import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { CountUpComponent } from '../../atoms/count-up/count-up.component';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

export interface InkFilterOption {
  readonly value: string;
  readonly ink: InkToolName;
  readonly label: string;
  readonly count: number;
  /** Pide atención: la cifra va en el color de aviso. */
  readonly hot?: boolean;
}

/**
 * Molécula · filtro con dibujos y cifras: cuántos hay de cada clase, y al tocar
 * una se queda solo esa (tocarla otra vez las trae todas). Pásale solo las que
 * tienen algo; una fila de ceros no le sirve a nadie.
 */
@Component({
  selector: 'app-ink-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountUpComponent, InkToolComponent],
  template: `
    <div class="strip" role="group" [attr.aria-label]="ariaLabel()">
      @for (o of options(); track o.value; let i = $index) {
        <button type="button" class="reveal" [class.is-on]="value() === o.value" [style.--i]="i" [style.--ink-d]="120 + i * 90 + 'ms'" [attr.aria-pressed]="value() === o.value" (click)="value.set(value() === o.value ? null : o.value)">
          <app-ink-tool class="ink-in" [name]="o.ink" [size]="42" />
          <span class="n" [class.is-hot]="o.hot"><app-count-up [value]="o.count" /></span>
          <span class="l">{{ o.label }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .strip { display: flex; overflow-x: auto; border-radius: var(--radius-hero); background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); scrollbar-width: none; }
    .strip::-webkit-scrollbar { display: none; }
    button { position: relative; display: grid; flex: 1 0 172px; grid-template-columns: auto 1fr; align-items: center; column-gap: 14px; padding: 16px 20px; text-align: left; transition: background var(--dur-fast); }
    button + button { border-left: 1px solid var(--color-divider); }
    button:hover { background: var(--color-surface-soft); }
    button:focus-visible { outline: 2px solid var(--color-primary); outline-offset: -3px; border-radius: 10px; }
    /* La elegida lleva el mismo subrayado que las pestañas. */
    button::after { content: ''; position: absolute; right: 20px; bottom: 0; left: 20px; height: 3px; border-radius: 3px 3px 0 0; background: var(--color-action); transform: scaleX(0); transition: transform var(--dur-base) var(--ease-enter); }
    .is-on::after { transform: none; }
    app-ink-tool { grid-row: span 2; }
    .n { align-self: end; font-family: var(--font-display); font-size: 24px; font-weight: 700; line-height: 1; color: var(--color-primary); }
    .n.is-hot { color: var(--color-attention); }
    .l { align-self: start; margin-top: 4px; font-size: 13px; line-height: 1.25; color: var(--color-text-body); }
    .is-on .l { font-weight: 700; color: var(--color-primary); }
    /* Con ancho de sobra se ven todas, en las filas que hagan falta. */
    @media (min-width: 900px) {
      .strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(148px, 1fr)); overflow: hidden; }
      button { padding-inline: 18px 12px; column-gap: 12px; }
      button + button { border-left: 0; }
      button { box-shadow: -1px 0 0 var(--color-divider), 0 -1px 0 var(--color-divider); }
    }
  `,
})
export class InkFilterComponent {
  readonly options = input.required<readonly InkFilterOption[]>();
  readonly value = model<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
}
