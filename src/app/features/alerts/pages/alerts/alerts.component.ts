import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AlertsStore } from '../../store/alerts.store';
import { Alert, AlertType, Severity, alertLink } from '../../services/alerts-api.service';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { BadgeComponent, BadgeTone } from '../../../../shared/atoms/badge/badge.component';
import { InkToolComponent, InkToolName } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { InkFilterComponent, InkFilterOption } from '../../../../shared/molecules/ink-filter/ink-filter.component';
import { RelativeDatePipe } from '../../../../shared/pipes/relative-date.pipe';
import { plural } from '../../../../shared/utils/plural';
import { tr } from '../../../../core/i18n/i18n';

const TYPES: Record<AlertType, { label: string; ink: InkToolName }> = {
  asset_failure: { label: tr('Activos con falla'), ink: 'wrench' },
  maintenance_overdue: { label: tr('Preventivos vencidos'), ink: 'calendar' },
  task_late: { label: tr('Tareas retrasadas'), ink: 'broom' },
  low_stock: { label: tr('Poco inventario'), ink: 'box' },
  discrepancy_open: { label: tr('Diferencias'), ink: 'scale' },
  checkout_alarm_unattended: { label: tr('Check-out sin atender'), ink: 'suitcase' },
};

const SEV: Record<Severity, { label: string; tone: BadgeTone; color: string; rank: number }> = {
  high: { label: tr('Alta'), tone: 'danger', color: 'var(--color-danger)', rank: 0 },
  medium: { label: tr('Media'), tone: 'warning', color: 'var(--color-warning)', rank: 1 },
  low: { label: tr('Baja'), tone: 'muted', color: 'var(--color-text-muted)', rank: 2 },
};

/**
 * Screen · Alertas (W-L1): qué hay pendiente, por tipo y en lista, con "Yo la
 * atiendo", Resolver y Ver (lleva a la entidad). Sin nada pendiente no hay seis
 * ceros: se dice que todo está tranquilo y de qué avisa. Datos de la API
 * real (fase 3): las tareas e inventario las levanta el módulo de Persona B.
 */
@Component({
  selector: 'app-alerts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    DemoDataNoteComponent,
    FilterChipsComponent,
    SegmentedComponent,
    EmptyStateComponent,
    ButtonComponent,
    IconComponent,
    BadgeComponent,
    InkToolComponent,
    InkFilterComponent,
    RelativeDatePipe,
  ],
  providers: [AlertsStore],
  template: `
    <app-page-header [title]="tr('Alertas')" [eyebrow]="tr('Control')" [subtitle]="store.loading() ? tr('Revisando…') : calm() ? null : subtitle()" />
    <app-demo-data-note module="alerts" [label]="tr('Alertas')" />

    @if (store.error(); as err) {
      <div class="rounded-card border border-border-card bg-surface shadow-e1">
        <app-empty-state kind="error" [title]="tr('No pudimos cargar las alertas')" [message]="err">
          <app-button variant="secondary" (pressed)="store.load()"><app-icon name="refresh" [size]="16" /> {{ tr('Reintentar') }}</app-button>
        </app-empty-state>
      </div>
    } @else {
      @if (calm()) {
        <section class="calm">
          <app-empty-state kind="done" [title]="tr('Todo tranquilo')" [message]="tr('No hay nada que atender. Si algo pasa, lo ves aquí y en la campana.')" />
          <h2>{{ tr('Te avisamos de') }}</h2>
          <ul>
            @for (t of watched; track t.label; let i = $index) {
              <li class="reveal" [style.--i]="6 + i"><app-ink-tool [name]="t.ink" [size]="38" />{{ t.label }}</li>
            }
          </ul>
        </section>
      } @else {
        <app-ink-filter class="mt-6" [options]="types()" [value]="tipo() ?? null" (valueChange)="go({ tipo: $event })" [ariaLabel]="tr('Filtrar por tipo')" />
      }

      <div class="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        @if (byStatus().length) {
          <app-filter-chips [options]="sevChips()" [value]="sev() ?? 'all'" (valueChange)="go({ sev: $event === 'all' ? null : $event })" [ariaLabel]="tr('Severidad')" />
        } @else { <span></span> }
        <app-segmented [options]="statusOptions" [value]="estado() ?? 'open'" (valueChange)="go({ estado: $event === 'open' ? null : $event })" [compact]="true" [ariaLabel]="tr('Estado')" />
      </div>

      <div class="mt-4 space-y-2.5">
        @if (store.loading()) {
          @for (i of [0, 1, 2, 3]; track i) { <div class="skeleton h-[88px] !rounded-card"></div> }
        } @else {
          @for (a of list(); track a.id; let i = $index) {
            <article animate.leave="row-out" class="arow reveal flex flex-col gap-3 rounded-card border border-border-card bg-surface py-4 pl-5 pr-4 shadow-e1 md:flex-row md:items-center" [style.--i]="i" [style.--sev]="sevColor(a)" [class.is-done]="a.status === 'resolved'">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <app-badge size="sm" [tone]="sevTone(a)">{{ sevLabel(a) }}</app-badge>
                  <span class="text-[11.5px] text-text-secondary">{{ typeLabel(a) }}@if (a.property_code) { · <span class="font-mono">{{ a.property_code }}</span> } · {{ a.created_at | relativeDate }}</span>
                  @if (a.status === 'acknowledged') { <app-badge size="sm" tone="neutral" icon="eye">{{ tr('La atiende {0}', a.acknowledged_by_name) }}</app-badge> }
                </div>
                <h3 class="mt-1.5 text-[14.5px] font-bold text-primary">{{ a.message }}</h3>
                @if (a.status === 'resolved') {
                  <p class="mt-0.5 text-[12.5px] text-text-secondary">{{ a.resolved_by_name ? tr('La resolvió {0}', a.resolved_by_name) : tr('Se resolvió sola cuando se corrigió la causa') }} · {{ a.resolved_at | relativeDate }}</p>
                } @else if (a.property_name) {
                  <p class="mt-0.5 text-[12.5px] text-text-secondary">{{ a.property_name }}</p>
                }
              </div>
              <div class="flex shrink-0 flex-wrap gap-2">
                <app-button variant="ghost" size="sm" (pressed)="open(a)">{{ tr('Ver') }} <app-icon name="arrow-right" [size]="14" /></app-button>
                @if (store.canManage() && a.status === 'active') {
                  <app-button variant="tertiary" size="sm" [disabled]="store.busy() === a.id" (pressed)="store.acknowledge(a)">{{ tr('Yo la atiendo') }}</app-button>
                }
                @if (store.canManage() && a.status !== 'resolved') {
                  <app-button variant="secondary" size="sm" [disabled]="store.busy() === a.id" (pressed)="store.resolve(a)"><app-icon name="check" [size]="15" /> {{ tr('Resolver') }}</app-button>
                }
              </div>
            </article>
          } @empty {
            @if (!calm()) {
              <div class="rounded-hero bg-surface"><app-empty-state kind="done" [title]="tr('Nada por aquí')" [message]="estado() === 'resolved' ? tr('Lo que resuelvas queda guardado en esta lista.') : tr('Ninguna alerta coincide con lo que elegiste.')" /></div>
            }
          }
        }
      </div>
    }
  `,
  styles: `
    .calm { margin-top: 24px; padding-bottom: 26px; border-radius: var(--radius-hero); background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 10px 30px -14px rgb(var(--primary-rgb) / 0.14); }
    .calm h2 { padding: 22px 24px 0; border-top: 1px solid var(--color-divider); font-size: 14px; font-weight: 600; color: var(--color-primary); }
    .calm ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px 20px; padding: 16px 24px 0; }
    .calm li { display: flex; align-items: center; gap: 12px; font-size: 14px; color: var(--color-text-body); }
    .arow { position: relative; overflow: hidden; }
    .arow::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--sev); }
    .arow.is-done { opacity: 0.6; }
  `,
})
export class AlertsComponent {
  protected readonly tr = tr;
  protected readonly store = inject(AlertsStore);
  private readonly router = inject(Router);

  readonly tipo = input<string | undefined>();
  readonly sev = input<string | undefined>();
  readonly estado = input<string | undefined>();

  protected readonly statusOptions = [
    { value: 'open', label: tr('Pendientes') },
    { value: 'resolved', label: tr('Resueltas') },
    { value: 'all', label: tr('Todas') },
  ];

  protected readonly subtitle = computed(() => {
    const open = this.store.open();
    const high = open.filter((a) => a.severity === 'high').length;
    return `${plural(open.length, 'alerta pendiente', 'alertas pendientes')} · ${plural(high, 'alta', 'altas')} · ${plural(open.filter((a) => a.status === 'active').length, 'sin atender', 'sin atender')}`;
  });
  protected readonly watched = Object.values(TYPES);
  /** Solo los tipos con algo pendiente, con la cifra en rojo si alguno es grave. */
  protected readonly types = computed<InkFilterOption[]>(() =>
    (Object.keys(TYPES) as AlertType[])
      .map((type) => {
        const open = this.store.open().filter((a) => a.type === type);
        return { value: type, ink: TYPES[type].ink, label: TYPES[type].label, count: open.length, hot: open.some((a) => a.severity === 'high') };
      })
      .filter((t) => t.count || t.value === this.tipo()),
  );
  /** Nada abierto y viendo lo pendiente. */
  protected readonly calm = computed(() => !this.store.loading() && !this.store.open().length && (this.estado() ?? 'open') === 'open');
  protected readonly byStatus = computed(() => {
    const e = this.estado() ?? 'open';
    return this.store.items().filter((a) => (e === 'all' ? true : e === 'resolved' ? a.status === 'resolved' : a.status !== 'resolved') && (!this.tipo() || a.type === this.tipo()));
  });
  protected readonly sevChips = computed(() => [
    { value: 'all', label: tr('Todas'), count: this.byStatus().length },
    ...(Object.keys(SEV) as Severity[]).map((s) => ({ value: s, label: SEV[s].label, dot: SEV[s].color, count: this.byStatus().filter((a) => a.severity === s).length })),
  ]);
  protected readonly list = computed(() =>
    this.byStatus()
      .filter((a) => !this.sev() || a.severity === this.sev())
      .sort((a, b) => SEV[a.severity].rank - SEV[b.severity].rank || b.created_at.localeCompare(a.created_at)),
  );

  constructor() {
    void this.store.load();
    effect(() => {
      if ((this.estado() ?? 'open') !== 'open') untracked(() => void this.store.loadResolved());
    });
  }

  protected go(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected open(a: Alert): void {
    const link = alertLink(a);
    void this.router.navigate([link.path], { queryParams: link.query });
  }

  protected sevLabel(a: Alert): string {
    return SEV[a.severity].label;
  }
  protected sevTone(a: Alert): BadgeTone {
    return SEV[a.severity].tone;
  }
  protected sevColor(a: Alert): string {
    return SEV[a.severity].color;
  }
  protected typeLabel(a: Alert): string {
    return TYPES[a.type].label;
  }
}
