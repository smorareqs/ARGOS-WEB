import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { MetricsStore } from '../../store/metrics.store';
import { Goal, GoalChanges, GoalDraft, Incentive, MetricsRange, PersonMetrics } from '../../services/metrics-api.service';
import { GoalListComponent } from '../../components/goal-list/goal-list.component';
import { GoalFormComponent } from '../../components/goal-form/goal-form.component';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { StatStripComponent } from '../../../../shared/molecules/stat-strip/stat-strip.component';
import { StatTileComponent } from '../../../../shared/molecules/stat-tile/stat-tile.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { BarChartComponent, ChartDatum } from '../../../../shared/molecules/bar-chart/bar-chart.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { CellDefDirective, DataTableComponent, TableColumn } from '../../../../shared/organisms/data-table/data-table.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { downloadCsv } from '../../../../shared/utils/csv';
import { dayKey, gtq } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';
import { SessionStore } from '../../../../core/store/session.store';
import { PHOTOS } from '../../../../shared/media/photos';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';

/**
 * Screen · Métricas (W-K1 tablero por período, W-K2 metas e incentivos).
 * Como el panel de Stripe: selector de período arriba, cifras clave, un
 * gráfico de una sola serie y la tabla que explica el número.
 */
@Component({
  selector: 'app-metrics-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    DemoDataNoteComponent,
    TabsComponent,
    SegmentedComponent,
    StatStripComponent,
    StatTileComponent,
    EmptyStateComponent,
    BarChartComponent,
    DataTableComponent,
    CellDefDirective,
    ButtonComponent,
    IconComponent,
    AvatarComponent,
    BadgeComponent,
    CheckboxComponent,
    DrawerComponent,
    GoalListComponent,
    GoalFormComponent,
    ModuleStartComponent,
  ],
  providers: [MetricsStore],
  template: `
    @let t = store.totals();
    <app-page-header [title]="tr('Métricas')" [eyebrow]="tr('Equipo')" [subtitle]="store.loading() ? tr('Calculando…') : empty() ? null : tr('{0} limpiezas · {1} % a tiempo en {2}', t.cleanings, t.onTime, rangeLabel())">
      @if (tab() === 'tablero' && !starting()) {
        <app-segmented [options]="ranges" [value]="range()" (valueChange)="go({ periodo: $event === '30d' ? null : $event })" [ariaLabel]="tr('Período')" />
        @if (store.canExport()) {
          <app-button variant="tertiary" (pressed)="exportCsv()"><app-icon name="arrow-up-right" [size]="16" /> {{ tr('Exportar') }}</app-button>
        }
      }
      <app-tabs headerTabs [options]="tabs()" [value]="tab()" (valueChange)="go({ tab: $event === 'tablero' ? null : $event })" [ariaLabel]="tr('Secciones de métricas')" />
    </app-page-header>
    <app-demo-data-note module="metrics" [label]="tr('Métricas')" />

    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface shadow-e1">
        <app-empty-state kind="error" [title]="tr('No pudimos calcular las métricas')" [message]="err">
          <app-button variant="secondary" (pressed)="store.load(range())"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
        </app-empty-state>
      </div>
    } @else {
      <div>
        @if (store.loading()) {
          <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">@for (i of [0, 1, 2, 3]; track i) { <div class="skeleton h-[130px] !rounded-card"></div> }</div>
          <div class="skeleton mt-5 h-[300px] !rounded-card"></div>
        } @else if (tab() === 'tablero' && starting()) {
          <app-module-start
            [title]="tr('Cómo va tu equipo, sin preguntar')"
            [hint]="tr('Cuántas limpiezas hacen, cuánto tardan y cuántas salen a tiempo. Los números salen con las primeras tareas terminadas.')"
            [photo]="startPhoto"
            [steps]="startSteps"
            [ask]="canTasks ? null : tr('Los números aparecen cuando el equipo termine sus primeras limpiezas.')"
          >
            <app-button variant="primary" size="lg" (pressed)="addTask()"><app-icon name="plus" [size]="18" /> {{ tr('Programar una limpieza') }}</app-button>
          </app-module-start>
        } @else if (tab() === 'tablero') {
          <app-stat-strip class="grid-cols-2 lg:grid-cols-4">
            <app-stat-tile class="reveal" style="--i: 1" [label]="tr('Limpiezas')" [value]="t.cleanings" ink="broom" tone="primary" [note]="tr('Finalizadas y validadas')" />
            <app-stat-tile class="reveal" style="--i: 2" [label]="tr('A tiempo')" [value]="t.onTime" unit="%" ink="clock" [note]="tr('Terminadas a su hora')" />
            <app-stat-tile class="reveal" style="--i: 3" [label]="tr('Duración media')" [value]="t.avg" unit="min" ink="calendar" [note]="tr('Por limpieza')" />
            <app-stat-tile class="reveal" style="--i: 4" [label]="tr('Retrasos')" [value]="t.late" ink="cone" tone="warning" [note]="tr('Terminaron después de su hora')" />
          </app-stat-strip>
          <div class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
            <section class="rounded-card border border-border-card bg-surface p-5 shadow-e1">
              <h2 class="text-[13px] font-bold text-primary">{{ tr('Limpiezas por día') }}</h2>
              <p class="mb-4 text-[12px] text-text-secondary">{{ tr('El día de hoy va resaltado.') }}</p>
              <app-bar-chart [data]="perDay()" [height]="230" [showHighlightValue]="true" [ariaLabel]="tr('Limpiezas por día')" />
            </section>
            <section class="rounded-card border border-border-card bg-surface p-5 shadow-e1">
              <h2 class="text-[13px] font-bold text-primary">{{ tr('Duración media por propiedad') }}</h2>
              <p class="mb-4 text-[12px] text-text-secondary">{{ tr('Minutos; la más lenta va resaltada.') }}</p>
              <app-bar-chart [data]="byProperty()" [horizontal]="true" [format]="mins" [ariaLabel]="tr('Minutos promedio por propiedad')" />
            </section>
          </div>
          <h2 class="mb-3 mt-7 font-display text-[20px] font-semibold text-primary">{{ tr('Ranking del equipo') }}</h2>
          <app-data-table [label]="tr('Ranking del equipo')" [columns]="cols" [rows]="ranking()" [rowKey]="key">
            <ng-template appCell="name" let-p>
              <div class="flex items-center gap-2.5">
                <span class="tabular w-5 text-right text-[12px] font-bold text-text-muted">{{ rankOf(p) }}</span>
                <app-avatar [initials]="p.name.slice(0, 1)" [name]="p.name" [size]="30" />
                <div class="min-w-0"><div class="truncate text-[13px] font-bold text-primary">{{ p.name }}</div><div class="truncate text-[11.5px] text-text-secondary">{{ p.role }}</div></div>
              </div>
            </ng-template>
            <ng-template appCell="on_time" let-p>
              <div class="flex items-center justify-end gap-2.5">
                <span class="hidden h-[5px] w-20 overflow-hidden rounded-pill bg-track sm:block"><span class="block h-full rounded-pill" [class]="p.on_time >= 95 ? 'bg-success' : p.on_time >= 88 ? 'bg-teal-muted' : 'bg-warning'" [style.width.%]="p.on_time"></span></span>
                <span class="tabular w-10 text-right font-bold text-primary">{{ p.on_time }}%</span>
              </div>
            </ng-template>
            <ng-template appCell="avg" let-p><span class="tabular">{{ tr('{0} min', p.avg_minutes) }}</span></ng-template>
            <ng-template appCell="late" let-p><span class="tabular" [class.text-warning]="p.late > 2" [class.font-bold]="p.late > 2">{{ p.late }}</span></ng-template>
          </app-data-table>
          @if (idle().length) { <p class="mt-3 text-[13px] text-text-secondary">{{ tr('Sin limpiezas en estas fechas: {0}.', idle().join(', ')) }}</p> }
        } @else {
          <div class="grid grid-cols-1 gap-6" [class.xl:grid-cols-2]="store.canApprove()">
            <section>
              <app-goal-list [goals]="store.goals()" [canManage]="store.canApprove()" (create)="go({ meta: 'nueva' })" (edit)="go({ meta: $event.id })" />
            </section>
            @if (store.canApprove()) {
            <section>
              <div class="mb-3 flex min-h-9 items-center justify-between gap-3">
                <h2 class="font-display text-[20px] font-semibold text-primary">{{ tr('Incentivos por aprobar') }}</h2>
                @if (selected().size) {
                  <div class="flex gap-2">
                    <app-button variant="ghost" size="sm" [disabled]="store.busy()" (pressed)="decide('rejected')">{{ tr('Rechazar##incidencia') }}</app-button>
                    <app-button variant="primary" size="sm" [loading]="store.busy()" (pressed)="decide('approved')">{{ tr('Aprobar {0}', selected().size) }}</app-button>
                  </div>
                }
              </div>
              <div class="rounded-card border border-border-card bg-surface shadow-e1">
                @if (pending().length) {
                  <div class="border-b border-divider px-4 py-3"><app-checkbox [checked]="allSelected()" (checkedChange)="toggleAll($event)">{{ tr('Seleccionar todos ({0})', pending().length) }}</app-checkbox></div>
                }
                <ul class="divide-y divide-divider">
                  @for (inc of store.incentives(); track inc.id) {
                    <li class="flex items-center gap-3 px-4 py-3">
                      @if (inc.status === 'pending') {
                        <app-checkbox [checked]="selected().has(inc.id)" (checkedChange)="toggle(inc.id, $event)"><span class="sr-only">{{ tr('Seleccionar') }}</span></app-checkbox>
                      }
                      <app-avatar [initials]="inc.person_name.slice(0, 1)" [name]="inc.person_name" [size]="30" />
                      <div class="min-w-0 flex-1">
                        <div class="truncate text-[13px] font-bold text-primary">{{ inc.person_name }}</div>
                        <div class="truncate text-[12px] text-text-secondary">{{ inc.goal_title }}</div>
                      </div>
                      <span class="tabular text-[13px] font-bold text-primary">{{ money(inc.amount) }}</span>
                      @if (inc.status !== 'pending') {
                        <app-badge size="sm" [tone]="inc.status === 'approved' ? 'success' : 'muted'">{{ inc.status === 'approved' ? tr('Aprobado') : tr('Rechazado') }}</app-badge>
                      }
                    </li>
                  } @empty {
                    <li class="px-4 py-5 text-[13px] leading-relaxed text-text-secondary">{{ tr('Nada por aprobar. Al cerrar cada semana o mes aparece aquí quien cumplió una meta con su premio.') }}</li>
                  }
                </ul>
              </div>
            </section>
            }
          </div>
        }
      </div>
    }
    <app-drawer [open]="!!form()" (openChange)="!$event && go({ meta: null })" [label]="tr('Meta##formulario')" [width]="480">
      @if (form(); as f) {
        <app-goal-form [goal]="f.goal" [staff]="store.staff()" [roles]="store.roles()" [saving]="store.saving()" [serverError]="store.saveError()"
          (created)="createGoal($event)" (changed)="f.goal && updateGoal(f.goal, $event)" (cancel)="go({ meta: null })" />
      }
    </app-drawer>
  `,
})
export class MetricsComponent {
  protected readonly tr = tr;
  protected readonly store = inject(MetricsStore);
  private readonly router = inject(Router);

  /** `incentivos` llega de avisos antiguos: es la misma pestaña. */
  readonly tab = input<string, string | undefined>('tablero', { transform: (v) => (v === 'metas' || v === 'incentivos' ? 'metas' : 'tablero') });
  readonly periodo = input<string | undefined>();
  /** Formulario abierto: `nueva` o el id de la meta que se edita. */
  readonly meta = input<string | undefined>();

  protected readonly money = (v: number) => gtq(v, 0);
  protected readonly mins = (v: number) => tr('{0} min', v);
  protected readonly ranges = [
    { value: '7d', label: tr('7 días') },
    { value: '30d', label: tr('30 días') },
    { value: 'month', label: tr('Este mes') },
  ];
  protected readonly range = computed<MetricsRange>(() => (this.periodo() === '7d' || this.periodo() === 'month' ? this.periodo() as MetricsRange : '30d'));
  protected readonly rangeLabel = computed(() => ({ '7d': tr('los últimos 7 días'), '30d': tr('los últimos 30 días'), month: tr('este mes') })[this.range()]);
  protected readonly tabs = computed(() => [
    { value: 'tablero', ink: 'chart' as const, label: tr('Tablero##métricas') },
    { value: 'metas', ink: 'flag' as const, label: this.store.canApprove() ? tr('Metas e incentivos') : tr('Metas'), count: this.pending().length || null, attention: true },
  ]);
  protected readonly empty = computed(() => !this.store.totals().cleanings && !(this.store.board()?.people.length));
  /** Sin nada en 30 días: va el arranque en vez de gráficas vacías. */
  protected readonly starting = computed(() => !this.store.loading() && !this.store.error() && this.empty() && this.range() === '30d');
  protected readonly canTasks = inject(SessionStore).can('tasks.manage');
  protected readonly startPhoto = PHOTOS.cleaning;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'phone', title: tr('Empieza y termina en la app'), text: tr('Así se sabe cuánto tardó, sin apuntar nada.') },
    { ink: 'clock', title: tr('Se compara con su hora'), text: tr('Ves quién sale a tiempo y qué propiedad tarda más.') },
    { ink: 'star', title: tr('Premias a quien cumple'), text: tr('Pones una meta y apruebas el incentivo con un toque.') },
  ];
  protected readonly perDay = computed<ChartDatum[]>(() => {
    const today = dayKey();
    const days = this.store.board()?.per_day ?? [];
    return days.map((d) => ({ label: days.length > 14 ? d.date.slice(8).replace(/^0/, '') : d.date.slice(8), value: d.count, highlight: d.date === today }));
  });
  protected readonly byProperty = computed<ChartDatum[]>(() => {
    const list = [...(this.store.board()?.properties ?? [])].sort((a, b) => b.avg_minutes - a.avg_minutes);
    return list.map((p, i) => ({ label: p.name || p.code, value: p.avg_minutes, highlight: i === 0 }));
  });
  /** Sin limpiezas no hay puntualidad que comparar: esas personas van en una línea aparte. */
  protected readonly idle = computed(() => (this.store.board()?.people ?? []).filter((p) => !p.cleanings).map((p) => p.name));
  protected readonly ranking = computed(() => (this.store.board()?.people ?? []).filter((p) => p.cleanings > 0).sort((a, b) => b.cleanings * b.on_time - a.cleanings * a.on_time));
  protected readonly cols: TableColumn<PersonMetrics>[] = [
    { key: 'name', label: tr('Colaborador'), sortable: true, value: (p) => p.name },
    { key: 'cleanings', label: tr('Limpiezas'), sortable: true, align: 'right', value: (p) => p.cleanings },
    { key: 'on_time', label: tr('A tiempo'), sortable: true, align: 'right', value: (p) => p.on_time },
    { key: 'avg', label: tr('Duración'), sortable: true, align: 'right', priority: 'md', value: (p) => p.avg_minutes },
    { key: 'late', label: tr('Retrasos'), sortable: true, align: 'right', priority: 'md', value: (p) => p.late },
    { key: 'returned', label: tr('Devueltas'), sortable: true, align: 'right', priority: 'lg', value: (p) => p.returned },
  ];
  protected readonly key = (p: PersonMetrics) => p.id;

  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly pending = computed(() => this.store.incentives().filter((i: Incentive) => i.status === 'pending'));
  protected readonly allSelected = computed(() => this.pending().length > 0 && this.pending().every((i) => this.selected().has(i.id)));

  protected readonly form = computed<{ readonly goal: Goal | null } | null>(() => {
    const id = this.meta();
    if (!id || !this.store.canApprove()) return null;
    if (id === 'nueva') return { goal: null };
    const goal = this.store.goals().find((g) => g.id === id);
    return goal ? { goal } : null;
  });

  constructor() {
    effect(() => {
      const r = this.range();
      untracked(() => void this.store.load(r));
    });
    effect(() => {
      if (this.meta() && this.store.canApprove()) untracked(() => void this.store.loadAudience());
    });
  }

  protected addTask(): void {
    void this.router.navigate(['/itinerario'], { queryParams: { nueva: '1' } });
  }

  protected go(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected rankOf(p: PersonMetrics): number {
    return this.ranking().indexOf(p) + 1;
  }

  protected async createGoal(draft: GoalDraft): Promise<void> {
    if (await this.store.createGoal(draft)) this.go({ meta: null });
  }

  protected async updateGoal(goal: Goal, changes: GoalChanges): Promise<void> {
    if (await this.store.updateGoal(goal, changes)) this.go({ meta: null });
  }

  protected toggle(id: string, on: boolean): void {
    this.selected.update((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  protected toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.pending().map((i) => i.id)) : new Set());
  }

  protected async decide(status: 'approved' | 'rejected'): Promise<void> {
    if (await this.store.decide([...this.selected()], status)) this.selected.set(new Set());
  }

  protected exportCsv(): void {
    downloadCsv(
      `metricas-${this.range()}.csv`,
      [tr('Colaborador'), tr('Rol'), tr('Limpiezas'), tr('A tiempo (%)'), tr('Duración media (min)'), tr('Retrasos'), tr('Devueltas')],
      this.ranking().map((p) => [p.name, p.role, p.cleanings, p.on_time, p.avg_minutes, p.late, p.returned]),
    );
  }
}
