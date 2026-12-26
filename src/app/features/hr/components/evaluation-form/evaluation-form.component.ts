import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { AnswerMap, EvalDefinition, EvaluationDetail, TONE_COLOR, gradeOf, maxScore, missingOf, toAnswerMap, toAnswers } from '../../models/evaluation.model';
import { EvaluationFieldsComponent } from '../evaluation-fields/evaluation-fields.component';
import { ScoreTrackComponent } from '../score-track/score-track.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { dayKey } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Evaluar a alguien (drawer ancho): a quién, con qué formato y cuándo; las
 * preguntas; y el puntaje con su nivel siempre a la vista en el pie, que se
 * mueve con cada respuesta. Con `editing` corrige una ya hecha, con el formato
 * que tenía.
 */
@Component({
  selector: 'app-evaluation-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EvaluationFieldsComponent, ScoreTrackComponent, FormFieldComponent, SelectComponent, ButtonComponent, IconComponent],
  template: `
    <form novalidate class="flex min-h-full flex-col" (submit)="submit($event)">
      <header class="px-6 pb-1 pr-16 pt-7">
        <h2 class="font-display text-[26px] font-semibold leading-tight tracking-display text-primary">{{ editing() ? tr('Corregir evaluación') : tr('Evaluar') }}</h2>
        @if (editing(); as e) { <p class="mt-1 text-[13px] text-text-body">{{ e.employee_name }} · {{ e.template_name }}</p> }
      </header>

      <div class="flex-1 px-6 py-5">
        <div class="grid gap-4 sm:grid-cols-2">
          @if (!editing()) {
            <app-form-field [label]="tr('Colaborador')" [required]="true" [error]="tried() && !person() ? tr('Elige a quién evalúas.') : fieldError('employee_id')">
              <app-select [compact]="true" [placeholder]="tr('Elige a una persona')" [options]="peopleOptions()" [(value)]="person" [ariaLabel]="tr('Colaborador')" />
            </app-form-field>
            <app-form-field [label]="tr('Formato')" [required]="true" [error]="tried() && !template() ? tr('Elige un formato.') : null">
              <app-select [compact]="true" [placeholder]="tr('Elige un formato')" [options]="templateOptions()" [(value)]="template" [ariaLabel]="tr('Formato')" />
            </app-form-field>
          }
          <app-form-field [label]="tr('Fecha')" for="ev-date" [required]="true" [error]="fieldError('evaluated_on')">
            <input id="ev-date" type="date" class="field-native !h-11" [max]="today" [value]="date()" (input)="date.set($any($event.target).value)" />
          </app-form-field>
          @if (definition()?.asks_property) {
            <app-form-field [label]="tr('Unidad revisada')" [optional]="true" [error]="fieldError('property_id')">
              <app-select [compact]="true" [options]="unitOptions()" [(value)]="unit" [ariaLabel]="tr('Unidad revisada')" />
            </app-form-field>
          }
        </div>

        @if (definition(); as d) {
          <div class="guide">
            @if (d.instructions) { <p>{{ d.instructions }}</p> }
            @if (legend(); as l) { <p class="mt-1 text-text-secondary">{{ l }}</p> }
            <p class="mt-1 flex items-center gap-1.5 font-semibold text-primary"><app-icon [name]="d.share_with_employee ? 'bell' : 'lock'" [size]="14" /> {{ d.share_with_employee ? tr('La persona la verá en la app y dará su acuse.') : tr('Interna: la persona no la ve.') }}</p>
          </div>
          <app-evaluation-fields class="mt-6" [definition]="d" [(answers)]="answers" [errors]="errors()" />
        } @else {
          <p class="mt-8 rounded-card border border-dashed border-border-field px-5 py-10 text-center text-[13px] text-text-body">{{ tr('Elige un formato y aquí aparecen sus preguntas.') }}</p>
        }
        @if (generalError(); as err) { <p class="mt-5 rounded-field bg-danger-soft px-4 py-3 text-[13px] text-danger" role="alert">{{ err }}</p> }
      </div>

      <footer class="material-glass sticky bottom-0 z-[3] flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-divider px-6 py-3.5">
        <div class="min-w-[120px] flex-1 sm:min-w-[180px]" aria-live="polite">
          @if (definition(); as d) {
            @let r = result();
            <div class="flex items-baseline gap-2">
              <span class="tabular font-display text-[22px] font-semibold leading-none text-primary">{{ r.score }}<span class="text-[14px] text-text-secondary">/{{ r.max || max() }}</span></span>
              @if (left()) { <span class="whitespace-nowrap text-[12px] text-text-secondary">{{ left() === 1 ? tr('falta 1') : tr('faltan {0}', left()) }}<span class="max-sm:hidden">{{ left() === 1 ? tr(' respuesta') : tr(' respuestas') }}</span></span> }
              @else if (r.band) { <b class="text-[13px]" [style.color]="toneColor(r.band.tone)">{{ r.band.label }}</b> }
            </div>
            <app-score-track class="mt-2 max-w-[260px]" [percent]="left() ? partial() : r.percent" [tone]="left() ? null : (r.band?.tone ?? null)" [bands]="d.bands" />
          }
        </div>
        <div class="flex gap-2.5">
          <app-button class="max-sm:hidden" variant="tertiary" (pressed)="cancel.emit()">{{ tr('Cancelar') }}</app-button>
          <app-button variant="primary" type="submit" [loading]="store.busy() === 'evaluation'"><span>{{ tr('Guardar') }}<span class="max-sm:hidden">{{ editing() ? tr(' cambios##guardar') : tr(' evaluación##guardar') }}</span></span></app-button>
        </div>
      </footer>
    </form>
  `,
  styles: `
    :host { display: block; min-height: 100%; }
    .guide { margin-top: 18px; padding-left: 14px; border-left: 3px solid var(--color-border-field); font-size: 12.5px; line-height: 1.5; color: var(--color-text-body); }
  `,
})
export class EvaluationFormComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  readonly employeeId = input<string | null>(null);
  readonly templateId = input<string | null>(null);
  readonly editing = input<EvaluationDetail | null>(null);
  readonly saved = output<string>();
  readonly cancel = output<void>();

  protected readonly today = dayKey();
  protected readonly person = signal('');
  protected readonly template = signal('');
  protected readonly date = signal(dayKey());
  protected readonly unit = signal('');
  protected readonly answers = signal<AnswerMap>({});
  protected readonly tried = signal(false);

  protected readonly peopleOptions = computed(() => {
    const list = this.store.people();
    // El puesto solo hace falta si dos personas se llaman igual.
    return list.map((p) => ({ value: p.employee_id, label: list.some((o) => o !== p && o.full_name === p.full_name) ? `${p.full_name} · ${p.position}` : p.full_name }));
  });
  protected readonly templateOptions = computed(() => (this.store.templates() ?? []).map((t) => ({ value: t.id, label: t.name })));
  protected readonly unitOptions = computed(() => [{ value: '', label: tr('Sin unidad') }, ...this.store.units().map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))]);

  protected readonly definition = computed<EvalDefinition | null>(() => this.editing()?.definition ?? (this.store.templates() ?? []).find((t) => t.id === this.template())?.definition ?? null);
  protected readonly max = computed(() => (this.definition() ? maxScore(this.definition()!) : 0));
  protected readonly result = computed(() => gradeOf(this.definition()!, this.answers()));
  private readonly missing = computed(() => (this.definition() ? missingOf(this.definition()!, this.answers()) : []));
  protected readonly left = computed(() => this.missing().length);
  /** Mientras falten respuestas, la barra avanza sobre el máximo del formato. */
  protected readonly partial = computed(() => (this.max() ? (this.result().score * 100) / this.max() : 0));
  /** Qué significa cada número, si el formato no lo describe punto por punto. */
  protected readonly legend = computed(() => {
    const levels = this.definition()?.scale.filter((l) => l.label || l.description) ?? [];
    if (this.definition()?.sections.every((s) => s.items.every((i) => i.type !== 'rating' || i.rubric.length))) return null;
    if (levels.length) return levels.map((l) => `${l.points} ${l.label || l.description}`).join(' · ');
    const pts = this.definition()?.scale.map((l) => l.points) ?? [];
    return pts.length ? tr('{0} es lo más bajo y {1} lo más alto.', Math.min(...pts), Math.max(...pts)) : null;
  });

  protected readonly errors = computed<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    if (this.tried()) for (const it of this.missing()) out[it.id] = it.type === 'text' ? tr('Escribe una respuesta.') : tr('Falta responder.');
    for (const e of this.store.saveError()?.errors ?? []) if (e.location.startsWith('body.answers.')) out[e.location.slice(13)] = e.message;
    return out;
  });
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    if (!e) return null;
    return e.rest('employee_id', 'evaluated_on', 'property_id', ...e.errors.map((x) => x.location.slice(5)).filter((f) => f.startsWith('answers.')));
  });

  constructor() {
    this.store.saveError.set(null);
    void this.store.loadUnits();
    effect(() => {
      const e = this.editing();
      const employee = this.employeeId();
      const template = this.templateId();
      untracked(() => {
        this.answers.set(e ? toAnswerMap(e.answers) : {});
        this.date.set(e?.evaluated_on ?? dayKey());
        this.unit.set(e?.property_id ?? '');
        if (employee) this.person.set(employee);
        if (template) this.template.set(template);
      });
    });
    // Con un solo formato no hay nada que elegir.
    effect(() => {
      const list = this.store.templates();
      untracked(() => {
        if (list?.length === 1 && !this.template()) this.template.set(list[0].id);
      });
    });
  }

  protected toneColor(t: keyof typeof TONE_COLOR): string {
    return TONE_COLOR[t];
  }
  protected fieldError(name: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === `body.${name}`)?.message ?? null;
  }

  protected async submit(ev: Event): Promise<void> {
    ev.preventDefault();
    this.tried.set(true);
    const d = this.definition();
    const cur = this.editing();
    if (!d || (!cur && !this.person())) return;
    if (this.missing().length) {
      document.getElementById(`ev-${this.missing()[0].id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const content = { evaluated_on: this.date(), property_id: d.asks_property ? this.unit() || null : null, answers: toAnswers(d, this.answers()) };
    const done = cur ? await this.store.update(cur.id, content) : await this.store.create({ ...content, template_id: this.template(), employee_id: this.person() }, d.share_with_employee);
    if (done) this.saved.emit(done.id);
  }
}
