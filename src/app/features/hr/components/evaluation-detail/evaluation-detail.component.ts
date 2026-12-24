import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EvaluationsStore } from '../../store/evaluations.store';
import { EvalAnswer, EvalItem, EvaluationDetail, TONE_COLOR, meaningOf, toAnswerMap } from '../../models/evaluation.model';
import { ScoreTrackComponent } from '../score-track/score-track.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Una evaluación hecha (drawer): el resultado arriba, las respuestas con el
 * formato que tenía ese día, y el acuse. Si es de quien la mira, desde aquí lo
 * da; si la hizo, la corrige o la borra mientras no haya acuse.
 */
@Component({
  selector: 'app-evaluation-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ScoreTrackComponent, AvatarComponent, ButtonComponent, IconComponent, FormFieldComponent],
  template: `
    @let e = evaluation();
    <div class="flex min-h-full flex-col">
      <header class="border-b border-divider bg-surface px-6 pb-5 pt-7">
        <div class="flex items-center gap-3 pr-10">
          <app-avatar [initials]="e.employee_name.slice(0, 1)" [name]="e.employee_name" [size]="44" />
          <div class="min-w-0">
            <h2 class="font-display text-[20px] font-semibold leading-tight text-primary">{{ e.employee_name }}</h2>
            <p class="text-[12.5px] text-text-body">{{ e.template_name }} · {{ asDate(e.evaluated_on) | date: 'd MMM y' }}</p>
          </div>
        </div>
        <div class="mt-5 flex items-end justify-between gap-4">
          <span class="tabular font-display text-[40px] font-semibold leading-none tracking-display text-primary">{{ e.score }}<span class="text-[18px] text-text-secondary">/{{ e.max_score }}</span></span>
          @if (e.result_label) {
            <span class="text-right"><b class="block text-[16px]" [style.color]="color()">{{ e.result_label }}</b>@if (band()?.detail) { <span class="text-[12px] text-text-body">{{ band()!.detail }}</span> }</span>
          }
        </div>
        <app-score-track class="mt-3" [percent]="e.percent" [tone]="e.result_tone" [bands]="e.definition.bands" />
        <p class="mt-3 text-[12.5px] text-text-secondary">
          @if (e.evaluator_name) { {{ tr('Evaluó {0}', e.evaluator_name) }} }@if (e.property_code) { · {{ e.property_code }} {{ e.property_name }} }
        </p>
      </header>

      <div class="flex-1 space-y-6 px-6 py-6">
        <section class="ack" [class.is-wait]="e.shared && !e.acknowledged_at">
          <app-icon [name]="!e.shared ? 'lock' : e.acknowledged_at ? 'check' : 'clock'" [size]="16" class="mt-0.5 shrink-0" />
          <div class="min-w-0">
            @if (!e.shared) { <b>{{ tr('Interna.') }}</b> {{ tr('{0} no la ve.', e.employee_name) }} }
            @else if (e.acknowledged_at) {
              <b>{{ tr('Acuse el {0}', (e.acknowledged_at | date: 'd MMM, HH:mm')) }}</b>
              @if (e.acknowledgement_note) { <p class="mt-0.5">“{{ e.acknowledgement_note }}”</p> }
            }
            @else if (e.can.acknowledge) { <b>{{ tr('Falta tu acuse.') }}</b> {{ tr('Confirma que la leíste; puedes dejar un comentario.') }} }
            @else { <b>{{ tr('Esperando su acuse.') }}</b> {{ tr('La ve en la app. Después ya no se puede cambiar.') }} }
          </div>
        </section>

        @for (sec of e.definition.sections; track sec.id) {
          <section>
            <h3 class="mb-1 text-[14px] font-bold text-primary">{{ sec.title }}</h3>
            <dl>
              @for (it of sec.items; track it.id) {
                @let a = answers()[it.id];
                <div class="ans" [class.is-text]="it.type === 'text'">
                  <dt>{{ it.label }}</dt>
                  <dd [class.is-low]="low(it, a)" [class.is-top]="top(it, a)">{{ value(it, a) }}</dd>
                  @if (it.type === 'rating' && meaning(it, a); as m) { <p class="more">{{ m }}</p> }
                  @if (a?.note) { <p class="more italic">“{{ a!.note }}”</p> }
                </div>
              }
            </dl>
          </section>
        }
      </div>

      @if (e.can.acknowledge) {
        <footer class="sticky bottom-0 space-y-3 border-t border-divider bg-surface-soft px-6 py-4">
          <app-form-field [label]="tr('Tu comentario')" for="ev-ack" [optional]="true" [error]="store.saveError()?.detail ?? null">
            <textarea id="ev-ack" rows="2" class="field-native" maxlength="2000" [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
          </app-form-field>
          <app-button variant="primary" [full]="true" [loading]="store.busy() === 'ack'" (pressed)="acknowledge()">{{ tr('Dar acuse') }}</app-button>
        </footer>
      } @else if (e.can.edit) {
        <footer class="material-glass sticky bottom-0 flex justify-between gap-2.5 border-t border-divider px-6 py-4">
          <app-button variant="ghost" [loading]="store.busy() === 'remove'" (pressed)="remove()"><app-icon name="trash" [size]="15" /> {{ tr('Borrar') }}</app-button>
          <app-button variant="secondary" (pressed)="edit.emit(e.id)"><app-icon name="pencil" [size]="15" /> {{ tr('Corregir') }}</app-button>
        </footer>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100%; }
    .ack { display: flex; gap: 9px; font-size: 13px; line-height: 1.45; color: var(--color-text-body); }
    .ack b { color: var(--color-primary); }
    .ack.is-wait, .ack.is-wait b { color: var(--color-warning-text); }
    .ans { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 16px; padding: 10px 0; border-bottom: 1px solid var(--color-divider); font-size: 13px; }
    .ans:last-child { border-bottom: 0; }
    .ans dt { color: var(--color-text-body); }
    .ans dd { font-weight: 700; color: var(--color-primary); text-align: right; max-width: 230px; }
    .ans dd.is-top { font-weight: 500; color: var(--color-text-secondary); }
    .ans dd.is-low { color: var(--color-danger); }
    .ans.is-text { grid-template-columns: 1fr; }
    .ans.is-text dd { max-width: none; text-align: left; font-weight: 500; white-space: pre-line; }
    .more { grid-column: 1 / -1; font-size: 12px; line-height: 1.45; color: var(--color-text-secondary); }
  `,
})
export class EvaluationDetailComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  private readonly confirm = inject(ConfirmService);
  readonly evaluation = input.required<EvaluationDetail>();
  readonly edit = output<string>();
  readonly done = output<void>();

  protected readonly note = signal('');
  protected readonly answers = computed(() => toAnswerMap(this.evaluation().answers));
  protected readonly band = computed(() => this.evaluation().definition.bands.find((b) => b.label === this.evaluation().result_label) ?? null);
  protected readonly color = computed(() => TONE_COLOR[this.evaluation().result_tone ?? 'success']);

  protected value(it: EvalItem, a: EvalAnswer | undefined): string {
    if (it.type === 'text') return a?.text || tr('Sin comentario');
    if (a?.value === null || a?.value === undefined) return it.type === 'rating' ? tr('No aplica') : '—';
    if (it.type === 'choice') return it.options[a.value] ?? '—';
    if (it.type === 'number') return tr('{0} de {1}', a.value, it.max);
    const label = this.evaluation().definition.scale.find((l) => l.points === a.value)?.label;
    return label ? `${label} · ${a.value}` : tr('{0} de {1}', a.value, this.evaluation().definition.scale[0].points);
  }
  protected meaning(it: EvalItem, a: EvalAnswer | undefined): string {
    return a?.value === null || a?.value === undefined ? '' : it.rubric.length ? meaningOf(this.evaluation().definition, it, a.value) : '';
  }
  /** El valor más bajo de la escala se marca para que salte a la vista. */
  protected low(it: EvalItem, a: EvalAnswer | undefined): boolean {
    return it.type === 'rating' && a?.value === this.evaluation().definition.scale.at(-1)?.points;
  }
  /** El valor más alto va en tono suave: lo que interesa es dónde bajó. */
  protected top(it: EvalItem, a: EvalAnswer | undefined): boolean {
    return it.type === 'rating' && a?.value === this.evaluation().definition.scale[0].points;
  }
  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }

  protected async acknowledge(): Promise<void> {
    await this.store.acknowledge(this.evaluation().id, this.note().trim() || null);
  }
  protected async remove(): Promise<void> {
    const e = this.evaluation();
    const ok = await this.confirm.ask({
      title: tr('Borrar la evaluación de {0}', e.employee_name),
      message: e.shared ? tr('La persona deja de verla en la app. Queda anotado en la bitácora.') : tr('Queda anotado en la bitácora.'),
      confirmLabel: tr('Borrar'),
      tone: 'danger',
    });
    if (ok && (await this.store.remove(e))) this.done.emit();
  }
}
