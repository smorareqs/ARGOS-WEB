import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { Goal, GoalAudience, GoalChanges, GoalDraft, GoalMetric, GoalPeriod } from '../../services/metrics-api.service';
import { GOAL_METRICS, GOAL_METRIC_OPTIONS, goalRule } from '../../models/goal-metrics';
import { tr } from '../../../../core/i18n/i18n';

const MAX = 1_000_000;

/**
 * Alta o edición de una meta (W-K2). Al editar no cambian ni lo que mide, ni
 * cada cuánto, ni a quién aplica: los incentivos ya ganados dependen de eso.
 */
@Component({
  selector: 'app-goal-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, SegmentedComponent, SelectComponent, CheckboxComponent],
  template: `
    @let g = goal();
    <app-form-sheet
      [eyebrow]="tr('Metas')"
      [title]="g ? tr('Editar meta') : tr('Nueva meta')"
      [subtitle]="g ? null : tr('El avance se calcula solo con las tareas del equipo.')"
      spot="compliance"
      [submitLabel]="g ? tr('Guardar cambios') : tr('Crear meta')"
      [saving]="saving()"
      [error]="generalError()"
      (submitted)="submit()"
      (cancel)="cancel.emit()"
    >
      <app-form-field [label]="tr('Nombre')" for="gf-name" [required]="true" [error]="nameError()">
        <input id="gf-name" class="field-native" maxlength="120" [placeholder]="tr('Ej.: 30 limpiezas al mes')" [attr.aria-invalid]="!!nameError()" [value]="name()" (input)="name.set($any($event.target).value)" />
      </app-form-field>

      @if (g) {
        <div class="rounded-field border border-border-card bg-surface px-4 py-3 text-[13px] leading-relaxed text-text-body">
          <b class="text-primary">{{ rule(g) }}</b><br />{{ g.scope }}
          <p class="mt-1 text-[12px] text-text-secondary">{{ tr('Para medir otra cosa o cambiar a quién aplica, desactiva esta y crea una nueva.') }}</p>
        </div>
      } @else {
        <app-form-field [label]="tr('Qué se mide')" for="gf-metric" [required]="true">
          <app-select selectId="gf-metric" [compact]="true" [options]="metrics" [value]="metric()" (valueChange)="metric.set($any($event))" />
        </app-form-field>
      }

      <app-form-field [label]="info().lower ? tr('Como máximo') : tr('Al menos')" for="gf-target" [required]="true" [hint]="info().hint" [error]="targetError()">
        <input id="gf-target" type="number" inputmode="decimal" min="0" step="any" class="field-native tabular" [attr.aria-invalid]="!!targetError()" [value]="target()" (input)="target.set($any($event.target).value)" />
      </app-form-field>

      @if (!g) {
        <div>
          <div class="mb-2 text-[10.5px] uppercase tracking-[1px] text-text-secondary">{{ tr('Se cumple cada') }}</div>
          <app-segmented [options]="periods" [value]="period()" (valueChange)="period.set($any($event))" [ariaLabel]="tr('Se cumple cada')" />
        </div>
        <div>
          <div class="mb-2 text-[10.5px] uppercase tracking-[1px] text-text-secondary">{{ tr('Aplica a') }}</div>
          <app-segmented [options]="audiences" [value]="audience()" (valueChange)="audience.set($any($event))" [ariaLabel]="tr('Aplica a')" />
        </div>
        @if (audience() === 'role') {
          <app-form-field [label]="tr('Rol')" for="gf-role" [required]="true" [error]="tried() && !role() ? tr('Elige un rol.') : (serverError()?.field('applies_role') ?? null)">
            <app-select selectId="gf-role" [compact]="true" [placeholder]="tr('Elige un rol')" [options]="roles()" [(value)]="role" />
          </app-form-field>
        } @else if (audience() === 'user') {
          <app-form-field [label]="tr('Persona')" for="gf-person" [required]="true" [error]="tried() && !person() ? tr('Elige a una persona.') : (serverError()?.field('applies_id') ?? null)" [hint]="staff().length ? null : tr('Aparecen quienes ya tienen ficha laboral.')">
            <app-select selectId="gf-person" [compact]="true" [placeholder]="tr('Elige a una persona')" [options]="staff()" [(value)]="person" />
          </app-form-field>
        }
      }

      <app-form-field [label]="tr('Premio en dinero')" for="gf-amount" [optional]="true" [error]="amountError()" [hint]="tr('Para cada persona que la cumpla. Lo apruebas antes de que entre a la nómina.')">
        <div class="flex items-center gap-2">
          <span class="text-[13.5px] font-bold text-text-secondary" aria-hidden="true">Q</span>
          <input id="gf-amount" type="number" inputmode="decimal" min="0" step="0.01" class="field-native tabular" [attr.aria-invalid]="!!amountError()" [value]="amount()" (input)="amount.set($any($event.target).value); amountBad.set($any($event.target).validity.badInput)" />
        </div>
      </app-form-field>
      <app-form-field [label]="tr('Otro premio')" for="gf-reward" [optional]="true" [error]="serverError()?.field('reward_text') ?? null">
        <input id="gf-reward" class="field-native" maxlength="120" [placeholder]="tr('Ej.: almuerzo de equipo')" [value]="reward()" (input)="reward.set($any($event.target).value)" />
      </app-form-field>

      @if (g) {
        <app-checkbox [(checked)]="active"><b class="text-primary">{{ tr('Meta activa') }}</b> · {{ tr('si la apagas deja de medirse; los incentivos ya ganados se quedan.') }}</app-checkbox>
      }
    </app-form-sheet>
  `,
})
export class GoalFormComponent {
  protected readonly tr = tr;
  /** null = meta nueva. */
  readonly goal = input<Goal | null>(null);
  readonly staff = input<readonly SelectOption[]>([]);
  readonly roles = input<readonly SelectOption[]>([]);
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly created = output<GoalDraft>();
  readonly changed = output<GoalChanges>();
  readonly cancel = output<void>();

  protected readonly rule = goalRule;
  protected readonly metrics = GOAL_METRIC_OPTIONS;
  protected readonly periods = [
    { value: 'weekly', label: tr('Semana') },
    { value: 'monthly', label: tr('Mes') },
  ];
  protected readonly audiences = [
    { value: 'all', label: tr('Todo el equipo') },
    { value: 'role', label: tr('Un rol') },
    { value: 'user', label: tr('Una persona') },
  ];
  protected readonly name = signal('');
  protected readonly metric = signal<GoalMetric>('cleanings_done');
  protected readonly target = signal('');
  protected readonly period = signal<GoalPeriod>('monthly');
  protected readonly audience = signal<GoalAudience>('all');
  protected readonly role = signal('');
  protected readonly person = signal('');
  protected readonly amount = signal('');
  /** El navegador deja vacío un número mal escrito: así no se pierde en silencio. */
  protected readonly amountBad = signal(false);
  protected readonly reward = signal('');
  protected readonly active = signal(true);
  protected readonly tried = signal(false);

  protected readonly info = computed(() => GOAL_METRICS[this.metric()]);
  private readonly nameInvalid = computed(() => (this.name().trim().length < 3 ? tr('Ponle un nombre de al menos 3 letras.') : null));
  private readonly targetInvalid = computed(() => {
    const n = Number(this.target());
    if (this.target() === '' || !Number.isFinite(n) || n < 0) return tr('Escribe la cifra a alcanzar.');
    if (this.info().percent && n > 100) return tr('Un porcentaje no pasa de 100.');
    if (!this.info().lower && n === 0) return tr('Debe ser mayor que cero.');
    return n > MAX ? tr('Es una cifra demasiado alta.') : null;
  });
  private readonly amountInvalid = computed(() => {
    const n = Number(this.amount());
    if (this.amountBad() || !Number.isFinite(n) || n < 0) return tr('Escribe un monto válido.');
    return n > MAX ? tr('Es una cifra demasiado alta.') : null;
  });
  protected readonly nameError = computed(() => (this.tried() ? this.nameInvalid() : null) ?? this.serverError()?.field('name') ?? null);
  protected readonly targetError = computed(() => (this.tried() ? this.targetInvalid() : null) ?? this.serverError()?.field('target') ?? null);
  protected readonly amountError = computed(() => (this.tried() ? this.amountInvalid() : null) ?? this.serverError()?.field('incentive_amount') ?? null);
  protected readonly generalError = computed(() => this.serverError()?.rest('name', 'target', 'incentive_amount', 'reward_text', 'applies_id', 'applies_role') ?? null);

  constructor() {
    effect(() => {
      const g = this.goal();
      untracked(() => {
        if (!g) return;
        this.name.set(g.title);
        this.metric.set(g.metric);
        this.target.set(String(g.target));
        this.amount.set(g.incentive_amount ? String(g.incentive_amount) : '');
        this.reward.set(g.reward_text ?? '');
        this.active.set(g.active);
      });
    });
  }

  protected submit(): void {
    this.tried.set(true);
    if (this.nameInvalid() || this.targetInvalid() || this.amountInvalid()) return;
    const name = this.name().trim();
    const target = Number(this.target());
    const amount = Number(this.amount());
    const reward = this.reward().trim();
    if (this.goal()) {
      this.changed.emit({ name, target, incentive_amount: amount, reward_text: reward, active: this.active() });
      return;
    }
    const audience = this.audience();
    if ((audience === 'role' && !this.role()) || (audience === 'user' && !this.person())) return;
    this.created.emit({
      name,
      metric: this.metric(),
      target,
      period_kind: this.period(),
      applies_to: audience,
      ...(audience === 'role' ? { applies_role: this.role() } : {}),
      ...(audience === 'user' ? { applies_id: this.person() } : {}),
      ...(amount ? { incentive_amount: amount } : {}),
      ...(reward ? { reward_text: reward } : {}),
    });
  }
}
