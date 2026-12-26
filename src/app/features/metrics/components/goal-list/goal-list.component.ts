import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Goal } from '../../services/metrics-api.service';
import { goalProgress, goalRule } from '../../models/goal-metrics';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Metas de la empresa con su avance (W-K2). Quien lleva la nómina también las
 * crea y edita aquí, y ve abajo las que desactivó.
 */
@Component({
  selector: 'app-goal-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ButtonComponent, IconComponent],
  template: `
    <div class="mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 class="font-display text-[20px] font-semibold text-primary">{{ tr('Metas') }}</h2>
      @if (canManage() && active().length) {
        <app-button variant="primary" size="sm" (pressed)="create.emit()"><app-icon name="plus" [size]="15" /> {{ tr('Nueva meta') }}</app-button>
      }
    </div>
    <div class="space-y-3">
      @for (g of active(); track g.id; let i = $index) {
        @let pct = progress(g);
        <article class="reveal rounded-card border border-border-card bg-surface p-4 shadow-e1" [style.--i]="i">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="break-words text-[14px] font-bold text-primary">{{ g.title }}</h3>
              <p class="mt-0.5 text-[12px] text-text-body">{{ rule(g) }}</p>
              <p class="text-[12px] text-text-secondary">{{ tr('{0} · premio: {1}', g.scope, g.reward) }}</p>
            </div>
            <span class="tabular shrink-0 whitespace-nowrap font-display text-[20px] font-semibold text-primary">{{ g.has_data || g.comparator === '>=' ? g.current : '—' }}<span class="text-[13px] text-text-secondary">/{{ g.target }}{{ g.unit === '%' ? '%' : '' }}</span></span>
          </div>
          <div class="mt-3 h-[6px] overflow-hidden rounded-pill bg-track"><div class="h-full rounded-pill" [class]="pct >= 100 ? 'bg-success' : pct >= 70 ? 'bg-teal-muted' : 'bg-warning'" [style.width.%]="pct"></div></div>
          @if (g.met || canManage()) {
            <div class="mt-2 flex min-h-9 items-center justify-between gap-3">
              @if (g.met) {
                <p class="flex items-center gap-1.5 text-[12px] font-bold text-success"><app-icon name="check-circle" [size]="14" /> {{ g.comparator === '<=' ? tr('Dentro de la meta') : tr('Meta cumplida') }}</p>
              }
              @if (canManage()) {
                <app-button class="-mr-2 ml-auto" variant="ghost" size="sm" [ariaLabel]="tr('Editar {0}', g.title)" (pressed)="edit.emit(g)">{{ tr('Editar') }}</app-button>
              }
            </div>
          }
        </article>
      } @empty {
        <div class="rounded-card border border-border-card bg-surface shadow-e1">
          <app-empty-state kind="done" [title]="tr('Aún no hay metas')" [message]="canManage() ? tr('Pon una cifra a alcanzar y un premio. El avance sale solo de las tareas del equipo.') : tr('Cuando tu empresa cree una, verás aquí su avance.')">
            @if (canManage()) {
              <app-button variant="primary" (pressed)="create.emit()"><app-icon name="plus" [size]="16" /> {{ tr('Nueva meta') }}</app-button>
            }
          </app-empty-state>
        </div>
      }
    </div>
    @if (canManage() && inactive().length) {
      <h3 class="mb-2 mt-6 text-[13px] font-bold text-primary">{{ tr('Metas desactivadas') }}</h3>
      <ul class="divide-y divide-divider rounded-card border border-border-card bg-surface shadow-e1" [attr.aria-label]="tr('Metas desactivadas')">
        @for (g of inactive(); track g.id) {
          <li class="flex items-center justify-between gap-3 py-2 pl-4 pr-2">
            <div class="min-w-0">
              <div class="truncate text-[13px] font-bold text-text-body">{{ g.title }}</div>
              <div class="truncate text-[12px] text-text-secondary">{{ rule(g) }}</div>
            </div>
            <app-button variant="ghost" size="sm" [ariaLabel]="tr('Editar {0}', g.title)" (pressed)="edit.emit(g)">{{ tr('Editar') }}</app-button>
          </li>
        }
      </ul>
    }
  `,
  styles: `:host { display: block; }`,
})
export class GoalListComponent {
  protected readonly tr = tr;
  readonly goals = input.required<readonly Goal[]>();
  readonly canManage = input<boolean>(false);
  readonly create = output<void>();
  readonly edit = output<Goal>();

  protected readonly rule = goalRule;
  protected readonly progress = goalProgress;
  protected readonly active = computed(() => this.goals().filter((g) => g.active));
  protected readonly inactive = computed(() => this.goals().filter((g) => !g.active));
}
