import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EvalTone, ResultBand, TONE_COLOR } from '../../models/evaluation.model';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Barra de puntaje: cuánto se llevó del máximo, en el color del nivel, con una
 * marca donde empieza cada nivel. Sin niveles va en el color de la marca.
 */
@Component({
  selector: 'app-score-track',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="img" [attr.aria-label]="tr('{0} % del puntaje', percent())">
      <span class="fill" [style.width.%]="percent()" [style.background]="color()"></span>
      @for (c of cuts(); track $index) { <i class="cut" [style.left.%]="c"></i> }
    </div>
  `,
  styles: `
    :host { display: block; }
    .track { position: relative; height: 6px; border-radius: 99px; background: var(--color-track); overflow: hidden; }
    .fill { position: absolute; inset: 0 auto 0 0; border-radius: 99px; transition: width var(--dur-slow) var(--ease-enter), background-color var(--dur-base); }
    .cut { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--color-surface); }
    @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
  `,
})
export class ScoreTrackComponent {
  protected readonly tr = tr;
  readonly percent = input.required<number>();
  readonly tone = input<EvalTone | null>(null);
  readonly bands = input<readonly ResultBand[]>([]);

  protected readonly color = computed(() => (this.tone() ? TONE_COLOR[this.tone()!] : 'var(--color-primary)'));
  protected readonly cuts = computed(() => this.bands().map((b) => b.min_percent).filter((p) => p > 0 && p < 100));
}
