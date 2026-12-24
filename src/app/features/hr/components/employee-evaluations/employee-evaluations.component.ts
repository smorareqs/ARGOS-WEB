import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { EvaluationListComponent } from '../evaluation-list/evaluation-list.component';
import { EvaluationDrawersComponent, EvaluationView } from '../evaluation-drawers/evaluation-drawers.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { tr } from '../../../../core/i18n/i18n';

/** Evaluaciones de un colaborador en su ficha (W-D2), con "Evaluar". */
@Component({
  selector: 'app-employee-evaluations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EvaluationListComponent, EvaluationDrawersComponent, ButtonComponent, IconComponent, EmptyStateComponent],
  providers: [EvaluationsStore],
  template: `
    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="error" [title]="tr('No pudimos cargar')" [message]="err" /></div>
    } @else if (store.list(); as list) {
      @if (canEvaluateThis()) {
        <div class="mb-4 flex justify-end"><app-button variant="secondary" size="sm" (pressed)="view.set({ kind: 'new', id: employeeId() })"><app-icon name="plus" [size]="15" /> {{ tr('Evaluar') }}</app-button></div>
      }
      @if (list.length) {
        <app-evaluation-list [evaluations]="list" [compact]="true" (opened)="view.set({ kind: 'detail', id: $event })" />
        @if (store.next()) { <div class="mt-4 text-center"><app-button variant="tertiary" size="sm" [loading]="store.busy() === 'more'" (pressed)="store.more()">{{ tr('Ver más') }}</app-button></div> }
      } @else {
        <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="done" [title]="tr('Sin evaluaciones')" [message]="tr('Aquí queda su historial, con el resultado de cada una.')" /></div>
      }
    } @else {
      <div class="skeleton h-[220px] w-full !rounded-card"></div>
    }
    <app-evaluation-drawers [view]="view()" (viewChange)="view.set($event)" />
  `,
})
export class EmployeeEvaluationsComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  readonly employeeId = input.required<string>();
  protected readonly view = signal<EvaluationView | null>(null);

  constructor() {
    effect(() => {
      const id = this.employeeId();
      untracked(() => {
        this.store.person.set(id);
        void this.store.load();
      });
    });
  }

  protected canEvaluateThis(): boolean {
    return !!this.store.templates()?.length && this.store.people().some((p) => p.employee_id === this.employeeId());
  }
}
