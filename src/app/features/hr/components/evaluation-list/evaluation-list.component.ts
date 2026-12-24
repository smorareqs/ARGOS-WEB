import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Evaluation, TONE_COLOR } from '../../models/evaluation.model';
import { ScoreTrackComponent } from '../score-track/score-track.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { dayKey } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Lista de evaluaciones: persona, formato y resultado. `compact` oculta a la
 * persona (ya se sabe en su ficha) y pone el formato como título.
 */
@Component({
  selector: 'app-evaluation-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ScoreTrackComponent, AvatarComponent, IconComponent],
  template: `
    <ul class="overflow-hidden rounded-card border border-border-card bg-surface shadow-e1">
      @for (e of evaluations(); track e.id) {
        <li>
          <button type="button" class="row" (click)="opened.emit(e.id)">
            @if (!compact()) { <app-avatar [initials]="e.employee_name.slice(0, 1)" [name]="e.employee_name" [size]="40" /> }
            <span class="who">
              <span class="block truncate text-[14px] font-bold text-primary">{{ compact() ? e.template_name : e.employee_name }}</span>
              <span class="block text-[12.5px] leading-snug text-text-body">
                @if (!compact()) { {{ e.template_name }} · }{{ asDate(e.evaluated_on) | date: dateFormat(e.evaluated_on) }}@if (e.property_code) { · {{ e.property_code }} }@if (!e.shared) { <span class="text-text-secondary"> {{ tr('· interna') }}</span> }
              </span>
              @if (e.shared) {
                <span class="mt-0.5 flex items-center gap-1 text-[12px]" [class]="waiting(e) ? 'font-semibold text-warning-text' : 'text-text-secondary'">
                  <app-icon [name]="e.acknowledged_at ? 'check' : 'clock'" [size]="13" />
                  {{ e.acknowledged_at ? tr('Con acuse') : e.can.acknowledge ? tr('Falta tu acuse') : tr('Esperando acuse') }}
                </span>
              }
            </span>
            <span class="score">
              <span class="flex items-baseline justify-end gap-2">
                @if (e.result_label) { <b class="text-[12.5px]" [style.color]="color(e)">{{ e.result_label }}</b> }
                <span class="tabular font-display text-[18px] font-semibold text-primary">{{ e.score }}<span class="text-[12.5px] text-text-secondary">/{{ e.max_score }}</span></span>
              </span>
              <app-score-track class="mt-1.5" [percent]="e.percent" [tone]="e.result_tone" />
            </span>
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    li + li { border-top: 1px solid var(--color-divider); }
    .row { display: flex; width: 100%; align-items: center; gap: 14px; padding: 14px 18px; text-align: left; transition: background-color var(--dur-fast); }
    .row:hover { background: var(--color-surface-soft); }
    .row:focus-visible { outline: 2px solid var(--color-primary); outline-offset: -2px; }
    .who { min-width: 0; flex: 1; }
    .score { width: 168px; flex-shrink: 0; }
    @media (max-width: 639px) { .row { padding: 13px 14px; gap: 11px; } .score { width: 96px; } .score > :first-child { flex-direction: column-reverse; align-items: flex-end; gap: 0; } }
  `,
})
export class EvaluationListComponent {
  protected readonly tr = tr;
  readonly evaluations = input.required<readonly Evaluation[]>();
  readonly compact = input<boolean>(false);
  readonly opened = output<string>();
  private readonly year = dayKey().slice(0, 4);

  protected waiting(e: Evaluation): boolean {
    return e.shared && !e.acknowledged_at;
  }
  protected color(e: Evaluation): string {
    return e.result_tone ? TONE_COLOR[e.result_tone] : 'var(--color-primary)';
  }
  /** El año solo si no es el actual. */
  protected dateFormat(k: string): string {
    return k.startsWith(this.year) ? 'd MMM' : 'd MMM y';
  }
  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }
}
