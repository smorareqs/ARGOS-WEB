import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { EvaluationsStore } from '../../store/evaluations.store';
import { EvaluationFormComponent } from '../evaluation-form/evaluation-form.component';
import { EvaluationDetailComponent } from '../evaluation-detail/evaluation-detail.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { tr } from '../../../../core/i18n/i18n';

/** Qué panel está abierto: evaluar (a alguien o en blanco), ver una o corregirla. */
export interface EvaluationView {
  readonly kind: 'new' | 'detail' | 'edit';
  /** Colaborador en `new`; evaluación en `detail` y `edit`. */
  readonly id: string | null;
  readonly template?: string | null;
}

/** Los paneles laterales de evaluaciones, para RRHH y la ficha del colaborador. */
@Component({
  selector: 'app-evaluation-drawers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EvaluationFormComponent, EvaluationDetailComponent, DrawerComponent, EmptyStateComponent],
  template: `
    <app-drawer [open]="writing()" (openChange)="!$event && viewChange.emit(null)" [label]="tr('Evaluar')" [width]="720">
      @if (view(); as v) {
        @if (v.kind === 'new') {
          <app-evaluation-form [employeeId]="v.id" [templateId]="v.template ?? null" (saved)="show($event)" (cancel)="viewChange.emit(null)" />
        } @else if (v.kind === 'edit' && current(); as e) {
          <app-evaluation-form [editing]="e" (saved)="show($event)" (cancel)="show(e.id)" />
        }
      }
    </app-drawer>
    <app-drawer [open]="view()?.kind === 'detail'" (openChange)="!$event && viewChange.emit(null)" [label]="tr('Evaluación')" [width]="520">
      @if (view()?.kind === 'detail') {
        @if (current(); as e) {
          <app-evaluation-detail [evaluation]="e" (edit)="viewChange.emit({ kind: 'edit', id: $event })" (done)="viewChange.emit(null)" />
        } @else if (store.detailError(); as err) {
          <app-empty-state kind="error" [title]="tr('No pudimos abrirla')" [message]="err" />
        } @else {
          <div class="space-y-4 px-6 pt-8"><div class="skeleton h-12 w-2/3"></div><div class="skeleton h-24 w-full"></div><div class="skeleton h-64 w-full"></div></div>
        }
      }
    </app-drawer>
  `,
})
export class EvaluationDrawersComponent {
  protected readonly tr = tr;
  protected readonly store = inject(EvaluationsStore);
  readonly view = input<EvaluationView | null>(null);
  readonly viewChange = output<EvaluationView | null>();

  protected readonly writing = computed(() => this.view()?.kind === 'new' || (this.view()?.kind === 'edit' && !!this.current()));
  protected readonly current = computed(() => (this.store.detail()?.id === this.view()?.id ? this.store.detail() : null));

  constructor() {
    effect(() => {
      const v = this.view();
      untracked(() => {
        if (v && v.kind !== 'new' && v.id && this.store.detail()?.id !== v.id) void this.store.open(v.id);
      });
    });
  }

  protected show(id: string): void {
    this.viewChange.emit({ kind: 'detail', id });
  }
}
