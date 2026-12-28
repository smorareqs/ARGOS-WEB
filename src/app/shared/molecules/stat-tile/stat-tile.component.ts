import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CountUpComponent } from '../../atoms/count-up/count-up.component';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

export type StatTone = 'primary' | 'gold' | 'warning' | 'danger' | 'success';

/**
 * Molécula · cifra con su dibujo a tinta (stat-tile, ux-ui.md §2.6). El número
 * cuenta al aparecer; en cero se apaga, para que resalte lo que sí pide algo.
 * Va dentro de `app-stat-strip`.
 */
@Component({
  selector: 'app-stat-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountUpComponent, InkToolComponent],
  template: `
    <app-ink-tool class="ink-in" [name]="ink()" [size]="46" />
    <div class="min-w-0">
      <div class="num" [class.is-zero]="!value()" [class.is-hot]="value() && (tone() === 'warning' || tone() === 'danger')">
        <app-count-up [value]="value()" />@if (unit()) {<small>{{ unit() }}</small>}
        @if (total() !== null) {<small>/{{ total() }}</small>}
      </div>
      <div class="lab">{{ label() }}</div>
      @if (note()) { <p class="note">{{ note() }}</p> }
      @if (total() !== null) {
        <div class="mt-2 h-[5px] overflow-hidden rounded-pill bg-track"><div class="bar h-full rounded-pill bg-primary" [style.width.%]="percent()"></div></div>
      }
    </div>
  `,
  host: { class: 'group' },
  styles: `
    :host { display: flex; align-items: flex-start; gap: 12px; padding: 16px; background: var(--color-surface); }
    @media (min-width: 640px) { :host { gap: 16px; padding: 20px 22px; } }
    .num { font-family: var(--font-display); font-size: 30px; font-weight: 700; line-height: 1; letter-spacing: -0.8px; color: var(--color-primary); }
    .num small { margin-left: 3px; font-size: 15px; font-weight: 600; letter-spacing: 0; color: var(--color-text-secondary); }
    .num.is-zero { color: var(--color-text-muted); }
    .num.is-hot { color: var(--color-attention); }
    .lab { margin-top: 5px; font-size: 13.5px; font-weight: 600; line-height: 1.3; color: var(--color-primary); }
    .note { margin-top: 2px; font-size: 12px; line-height: 1.4; color: var(--color-text-secondary); }
    .bar { animation: argos-grow 700ms var(--ease-enter) both 150ms; transform-origin: left; }
  `,
})
export class StatTileComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly ink = input.required<InkToolName>();
  /** Va pegada al número: `%`, `min`, `h`. */
  readonly unit = input<string | null>(null);
  readonly total = input<number | null>(null);
  readonly tone = input<StatTone>('primary');
  readonly note = input<string | null>(null);

  protected readonly percent = computed(() => {
    const t = this.total();
    return t ? Math.round((this.value() / t) * 100) : 0;
  });
}
