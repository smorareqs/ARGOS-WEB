import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { EvalPerson } from '../../models/evaluation.model';
import { EvaluationListComponent } from '../evaluation-list/evaluation-list.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { dayKey } from '../../../../shared/utils/time';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Pestaña Evaluaciones de RRHH (fase07.md §4.8): las evaluaciones con su
 * resultado y, al lado y en pequeño, a quién le toca (quien lleva más tiempo
 * sin evaluación va primero; tocar a alguien abre el formulario con esa persona).
 */
@Component({
  selector: 'app-evaluations-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EvaluationListComponent, AvatarComponent, ButtonComponent, SelectComponent, CheckboxComponent, EmptyStateComponent],
  template: `
    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface">
        <app-empty-state kind="error" [title]="tr('No pudimos cargar las evaluaciones')" [message]="err"><app-button variant="secondary" (pressed)="store.load()">{{ tr('Reintentar') }}</app-button></app-empty-state>
      </div>
    } @else if (!store.list() || !store.templates()) {
      <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]"><div class="skeleton h-[380px] !rounded-card"></div><div class="skeleton h-[260px] !rounded-card"></div></div>
    } @else if (!store.templates()!.length && !store.list()!.length) {
      <div class="max-w-[560px] rounded-card border border-border-card bg-surface px-7 py-8">
        <h2 class="font-display text-[22px] font-semibold leading-tight text-primary">{{ tr('Empieza por un formato') }}</h2>
        @if (store.canManage()) {
          <p class="mt-2 text-[13.5px] leading-relaxed text-text-body">{{ tr('ARGOS trae plantillas de limpieza, lavandería, actitud y desempeño semanal. Copia una y ajústala, o arma la tuya.') }}</p>
          <app-button class="mt-5 block" variant="primary" (pressed)="formats.emit()">{{ tr('Ver las plantillas') }}</app-button>
        } @else {
          <p class="mt-2 text-[13.5px] leading-relaxed text-text-body">{{ tr('La administración de tu empresa todavía no ha creado formatos de evaluación.') }}</p>
        }
      </div>
    } @else {
      <div class="grid items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div class="min-w-0">
          <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-3">
            <app-select class="w-full sm:w-[210px]" [compact]="true" [options]="peopleOptions()" [value]="store.person()" (valueChange)="store.filterBy({ person: $event })" [ariaLabel]="tr('Filtrar por colaborador')" />
            <app-select class="w-full sm:w-[210px]" [compact]="true" [options]="templateOptions()" [value]="store.template()" (valueChange)="store.filterBy({ template: $event })" [ariaLabel]="tr('Filtrar por formato')" />
            <app-checkbox [checked]="store.pending()" (checkedChange)="store.filterBy({ pending: $event })">{{ tr('Esperando acuse') }}</app-checkbox>
          </div>
          @if (store.list()!.length) {
            <app-evaluation-list class="block transition-opacity" [class.opacity-60]="store.busy() === 'filter'" [evaluations]="store.list()!" (opened)="opened.emit($event)" />
            @if (store.next()) { <div class="mt-4 text-center"><app-button variant="tertiary" size="sm" [loading]="store.busy() === 'more'" (pressed)="store.more()">{{ tr('Ver más') }}</app-button></div> }
          } @else {
            <p class="rounded-card border border-dashed border-border-field px-5 py-9 text-center text-[13px] text-text-body">{{ filtered() ? tr('Nada con ese filtro. Prueba con otra persona u otro formato.') : tr('Aún no hay evaluaciones. Elige a alguien de tu equipo para hacer la primera.') }}</p>
          }
        </div>

        @if (due().length) {
          <aside>
            <h2 class="text-[13px] font-bold text-primary">{{ tr('Más tiempo sin evaluación') }}</h2>
            <ul class="mt-2">
              @for (p of due(); track p.employee_id) {
                <li>
                  <button type="button" class="due" (click)="evaluate.emit(p.employee_id)" [attr.aria-label]="tr('Evaluar a {0}', p.full_name)">
                    <app-avatar [initials]="p.full_name.slice(0, 1)" [name]="p.full_name" [size]="30" />
                    <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-semibold text-primary">{{ p.full_name }}</span><span class="block text-[12px] text-text-secondary">{{ since(p) }}</span></span>
                    <span class="go">{{ tr('Evaluar') }}</span>
                  </button>
                </li>
              }
            </ul>
          </aside>
        }
      </div>
    }
  `,
  styles: `
    .due { display: flex; width: 100%; align-items: center; gap: 10px; margin-inline: -8px; padding: 7px 8px; width: calc(100% + 16px); border-radius: var(--radius-field); text-align: left; transition: background-color var(--dur-fast); }
    .due:hover { background: rgb(var(--primary-rgb) / 0.05); }
    .due:focus-visible { outline: 2px solid var(--color-primary); }
    .go { font-size: 12px; font-weight: 700; color: var(--color-teal-muted); }
    .due:hover .go { color: var(--color-primary); text-decoration: underline; text-underline-offset: 3px; }
  `,
})
export class EvaluationsPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  readonly opened = output<string>();
  readonly evaluate = output<string>();
  readonly formats = output<void>();

  protected readonly filtered = computed(() => !!this.store.person() || !!this.store.template() || this.store.pending());
  protected readonly peopleOptions = computed(() => [{ value: '', label: tr('Todo el equipo') }, ...this.store.people().map((p) => ({ value: p.employee_id, label: p.full_name }))]);
  protected readonly templateOptions = computed(() => [{ value: '', label: tr('Todos los formatos') }, ...(this.store.templates() ?? []).map((t) => ({ value: t.id, label: t.name }))]);
  /** Sin formatos no se puede evaluar: la lista lateral no sale. */
  protected readonly due = computed(() =>
    this.store.templates()?.length ? [...this.store.people()].sort((a, b) => (a.last_evaluated ?? '').localeCompare(b.last_evaluated ?? '')).slice(0, 6) : [],
  );

  protected since(p: EvalPerson): string {
    if (!p.last_evaluated) return tr('Nunca');
    const days = Math.round((Date.parse(dayKey()) - Date.parse(p.last_evaluated)) / 86_400_000);
    return days <= 0 ? tr('Hoy') : days === 1 ? tr('Ayer') : tr('Hace {0}', plural(days, 'día', 'días'));
  }
}
